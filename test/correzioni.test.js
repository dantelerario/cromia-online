// Difetti trovati nell'analisi della 2.3.0: ognuno ha qui la prova che non può tornare.
import test from 'node:test';
import assert from 'node:assert/strict';
import { World } from '../public/shared/engine/world.js';
import { makeWorld, Bot, clearing } from './helpers.js';
import { VEH, vehFitter, vehSteer } from '../public/shared/vehicles.js';
import { ITEMS } from '../public/shared/items.js';
import { RECIPES, recipeName } from '../public/shared/craft.js';
import { SHOPS } from '../public/shared/engine/npc.js';
import { BEST, recipeCost } from '../public/shared/engine/economy.js';
import { DX, DY, NOTO } from '../public/shared/const.js';

const HOUR = 3600000,
  X = 400,
  Y = 300;
// un account che si collega e resta nella schermata dei personaggi
const lobby = (w, acct) => {
  const log = [],
    s = w.connect((l) => log.push(...l));
  w.accountReady(s, acct);
  return {
    s,
    log,
    send: (m) => w.recv(s, m),
    out: () => {
      w.logout(s);
      w.run(90000);
    },
  };
};

test('1: creare e cancellare personaggi non dà crediti senza fine, e la dotazione torna col tempo', () => {
  const w = makeWorld();
  w.quiet();
  const make = (i) => {
    const q = lobby(w, 'furbo'),
      name = `Prova ${String.fromCharCode(97 + (i % 26))}${String.fromCharCode(97 + Math.floor(i / 26))}`;
    q.send({ t: 'create', name, skills: { smith: 50, tactics: 50 } });
    const m = q.s.mob,
      had = w.credits(m),
      pack = [...w.deep(w.pack(m))];
    q.out();
    const z = lobby(w, 'furbo');
    z.send({ t: 'delchar', id: m.id });
    assert.ok(!w.players.has(m.id), 'si può ancora eliminare');
    w.disconnect(z.s);
    return { had, pack, log: q.log };
  };
  const L = Array.from({ length: 12 }, (_, i) => make(i));
  assert.deepEqual(
    L.map((q) => q.had),
    [1000, 1000, 1000, 1000, 1000, 0, 0, 0, 0, 0, 0, 0],
  );
  // chi comincia con il minimo ha solo cose personali, e gli viene detto perché
  assert.ok(L[6].pack.length && L[6].pack.every((i) => i.bl && i.n <= 10));
  assert.ok(L[6].log.some((m) => m.t === 'sys' && /una dotazione completa al giorno/.test(m.x)));
  // la memoria del conto sopravvive al riavvio
  const v = new World({ map: w.map, events: false, extras: false });
  v.load(JSON.parse(JSON.stringify(w.toJSON())));
  assert.equal(v.starterKit('furbo'), false);
  assert.equal(v.starterKit('nuovo'), true);
  assert.equal(v.starterKit('__proto__'), true);
  assert.equal({}.n, undefined);
  v.now += 25 * HOUR;
  assert.equal(v.starterKit('furbo'), true, 'dopo un giorno ne torna una');
  assert.equal(v.starterKit('furbo'), false);
  assert.deepEqual(w.errors, []);
});

test('3: in ogni città un mezzo comprato arriva dove tenendo una direzione si parte, anche con i mezzi in mostra', () => {
  const w = makeWorld(),
    D = [...w.mobs.values()].filter((o) => o.vt === 'dealer');
  assert.equal(D.length, 7);
  for (const v of D)
    for (const k of ['trottola', 'mulo', 'cometa', 'zaffiro', 'lama'])
      for (let n = 0, made = []; n < 2; n++) {
        const p = w.vehOut(v, VEH[k]);
        assert.ok(p, `${VEH[k].n} a ${v.x},${v.y}: nessun posto`);
        assert.equal(w.vehRoom(VEH[k], ...p, 1), 2, `${VEH[k].n} consegnata in ${p}: non riesce a partire`);
        made.push(w.newVeh(k, ...p, { vown: 0, col: VEH[k].c }));
        if (n) for (const o of made) w.deleteMob(o);
      }
  // e una sacca si riconosce: fra i due distributori di Cromia, dove le auto restavano chiuse
  assert.equal(w.vehRoom(VEH.trottola, 1792, 1162, 2), 0);
  assert.deepEqual(w.errors, []);
});

test('3: guidando non si finisce mai in un punto da cui non si esce', () => {
  const w = makeWorld(),
    v = [...w.mobs.values()].find((o) => o.vt === 'dealer'),
    V = VEH.trottola,
    from = w.vehOut(v, V),
    R = 34,
    solid = (a, b) => w.vehSolid(a, b),
    seen = new Map(),
    back = new Map(),
    Q = [],
    push = (q, k0) => {
      const k = q.join();
      if (k0) back.set(k, [...(back.get(k) || []), k0]);
      if (!seen.has(k)) Q.push((seen.set(k, q), k));
    };
  push([...from, 0, 0, 0]);
  // tutte le pose raggiungibili nel quartiere, tenendo una direzione qualsiasi a ogni passo
  for (let i = 0; i < Q.length; i++) {
    const [x, y, d, rev, side, back] = seen.get(Q[i]);
    if (Math.max(Math.abs(x - from[0]), Math.abs(y - from[1])) >= R) continue;
    for (let u = 0; u < 8; u++) {
      const S = { g: 0, rev, side, back },
        dir = (e, r) => (r ? (e + 4) & 7 : e),
        fit = vehFitter(V, w.map, solid, x, y),
        q = vehSteer(V, fit, d, { d: u, run: 1 }, S);
      if (!q || (q.hit && !q.rev)) continue;
      const m = dir(q.d, q.rev);
      push(
        q.spin
          ? [x, y, q.d, S.rev | 0, S.side | 0, S.back | 0]
          : [x + DX[m], y + DY[m], q.d, S.rev | 0, S.side | 0, S.back | 0],
        Q[i],
      );
    }
  }
  const ok = new Set([Q[0]]);
  for (const k of ok) for (const p of back.get(k) || []) ok.add(p);
  // chi arriva al bordo del riquadro è già uscito
  const shut = [...seen].filter(
    ([k, q]) => !ok.has(k) && Math.max(Math.abs(q[0] - from[0]), Math.abs(q[1] - from[1])) < R - 6,
  );
  assert.ok(seen.size > 20000, `${seen.size} pose`);
  assert.deepEqual(
    shut.map((q) => q[0]),
    [],
  );
});

test('3: tenendo una direzione sola i lampioni si scansano e nessuna manovra va avanti e indietro per sempre', () => {
  const w = makeWorld(),
    solid = (a, b) => w.vehSolid(a, b),
    // quanta strada si fa, e se si ripassa dalla stessa posa
    hold = (V, x, y, d, u, far = 40) => {
      const S = { g: 0 },
        seen = new Set(),
        from = [x, y];
      for (let i = 0; i < 200; i++) {
        const k = [x, y, d, S.rev | 0, S.side | 0, S.back | 0].join();
        if (seen.has(k)) return { loop: k };
        seen.add(k);
        const q = vehSteer(V, vehFitter(V, w.map, solid, x, y), d, { d: u, run: 1 }, S);
        if (!q || (q.hit && !q.rev)) break;
        d = q.d;
        if (q.spin) continue;
        const m = q.rev ? (d + 4) & 7 : d;
        x += DX[m];
        y += DY[m];
        if (Math.max(Math.abs(x - from[0]), Math.abs(y - from[1])) >= far) break;
      }
      return { n: Math.max(Math.abs(x - from[0]), Math.abs(y - from[1])) };
    };
  // la via dei lampioni a Cromia: uno ogni otto caselle, e un'auto passa solo in mezzo
  for (const u of [1, 2, 3]) assert.ok(hold(VEH.trottola, 1795, 1173, 2, u).n >= 10, `direzione ${u}`);
  let n = 0;
  const loops = [];
  for (const v of [...w.mobs.values()].filter((o) => o.vt === 'dealer'))
    for (let a = -48; a <= 48; a += 6)
      for (let b = -48; b <= 48; b += 6)
        for (const k of ['trottola', 'lama']) {
          const x = v.x + a,
            y = v.y + b,
            d = (((a + b) / 6) & 3) * 2;
          if (!vehFitter(VEH[k], w.map, solid, x, y, true)(d, 0)) continue;
          for (let u = 0; u < 8; u++, n++) {
            const r = hold(VEH[k], x, y, d, u);
            if (r.loop) loops.push(`${k} ${x},${y},${d} verso ${u}: ${r.loop}`);
          }
        }
  assert.ok(n > 4000, `${n} prove`);
  assert.deepEqual(loops, []);
});

test('3: fra due lampioni ci si gira sul posto, e il server lo permette solo di un ottavo di giro alla volta', () => {
  const w = makeWorld();
  w.quiet();
  clearing(w, X, Y);
  const b = new Bot(w, 'Pilota'),
    m = b.m;
  b.at(X, Y);
  const o = w.newVeh('trottola', X, Y, 2, { vown: m.id, col: VEH.trottola.c });
  w.enterVeh(m, o);
  assert.ok(m.mount);
  w.run(1500);
  m.d = 2;
  const turn = (d) => {
    b.log.length = 0;
    w.recv(b.s, { t: 'walk', d, z: 1, s: 1 });
    w.run(600);
    return b.log.find((q) => q.t === 'ok' || q.t === 'pos')?.t;
  };
  assert.equal(turn(3), 'ok');
  assert.equal(turn(4), 'ok');
  assert.equal(turn(0), 'pos', 'mezzo giro in un colpo no');
  assert.deepEqual([m.x, m.y, m.d], [X, Y, 4]);
  assert.deepEqual(w.errors, []);
});

test('4: gli effetti a tempo non diventano permanenti con un riavvio, nemmeno quelli rimasti nei vecchi salvataggi', () => {
  const w = makeWorld();
  w.quiet();
  const { m } = new Bot(w, 'Mascherato');
  Object.assign(m, { fake: 'Dario', shape: 'wolf', arBonus: 5 });
  const d = JSON.parse(JSON.stringify(w.toJSON())),
    old = d.mobs.find((o) => o.id === m.id);
  for (const k of ['fake', 'shape', 'arBonus']) assert.ok(!(k in old), k);
  Object.assign(old, { fake: 'Dario', shape: 'wolf', arBonus: 5 });
  const v = new World({ map: w.map, events: false, extras: false });
  v.load(d);
  const n = v.players.get(m.id);
  assert.equal(v.nameOf(n), 'Mascherato');
  assert.ok(!n.shape && !n.arBonus);
});

test('5: in negozio si paga solo quello che si riceve', () => {
  const w = makeWorld();
  w.quiet();
  const b = new Bot(w, 'Cliente'),
    v = [...w.mobs.values()].find((o) => o.vt === 'provision'),
    st = w.stockOf(v);
  b.at(v.x, v.y + 1);
  w.bankPut(b.m, 50000);
  st.torch = { ...st.torch, n: 300 };
  const n0 = w.count(b.m, 'torch'),
    c0 = w.credits(b.m) + w.bankCredits(b.m);
  w.buyItems(b.m, v.id, [['torch', 100]]);
  const got = [...w.items.values()].filter((i) => i.t === 'torch' && (w.root(i) === b.m || i.gnd)).length - n0;
  assert.equal(got, 60);
  assert.equal(c0 - w.credits(b.m) - w.bankCredits(b.m), 60 * w.price('torch'));
  assert.equal(st.torch.n, 240);
  w.run(100);
  assert.ok(b.log.some((q) => /Più di 60 pezzi per volta/.test(q.x || '')));
});

test('6: non si elimina un personaggio che ha casa, venditori o aste; droni e mezzi se ne vanno con lui', () => {
  const w = makeWorld();
  w.quiet();
  const b = new Bot(w, 'Padrone'),
    m = b.m;
  w.houses.set(9, { id: 9, owner: m.id, x: 0, y: 0, w: 1, h: 1 });
  w.lots.push({ id: 1, own: m.id });
  const car = w.newVeh('lama', X, Y, 2, { vown: m.id, col: VEH.lama.c }),
    pet = w.spawnMob('dog', X + 3, Y, { owner: m.id, tamed: 1, limbo: null });
  w.toLimbo(car, 'garage');
  w.logout(b.s);
  w.run(90000);
  const q = lobby(w, 'Padrone');
  q.send({ t: 'delchar', id: m.id });
  assert.ok(w.players.has(m.id));
  assert.match(q.log.at(-1).x, /ha ancora una casa e un’asta aperta/);
  w.houses.delete(9);
  w.lots.length = 0;
  q.send({ t: 'delchar', id: m.id });
  assert.ok(!w.players.has(m.id));
  assert.ok(!w.limbo.has(car.id) && !w.mobs.has(car.id) && !w.limbo.has(pet.id) && !w.mobs.has(pet.id));
  assert.deepEqual(w.errors, []);
});

test('8 e 9: con un pacco, l’assistenza fa saltare la consegna e il portale non si usa nemmeno a menu aperto', () => {
  const w = makeWorld();
  w.quiet();
  const b = new Bot(w, 'Corriere'),
    m = b.m,
    g = w.map.gates[0],
    job = () => {
      m.offers = { t: w.now, l: [] };
      w.takeJob(m, { k: 'run', lv: 2, n: 'Consegna', x: '', v: 'bar', pay: 1300, to: [g.x + 300, g.y], city: 1 });
    };
  b.at(g.x, g.y);
  w.gateMenu(m, g.x, g.y);
  w.run(100);
  job();
  b.gump(String(w.map.gates[1].city));
  assert.ok(Math.abs(m.x - g.x) < 5 && Math.abs(m.y - g.y) < 5, 'il portale non lo ha spostato');
  m.lastFight = 0;
  w.helpStuck(m);
  w.run(50);
  assert.match(JSON.stringify(b.gumps.at(-1)), /l’incarico salta/);
  b.gump('go');
  assert.ok(m.ctr, 'finché non si parte la consegna resta');
  w.run(21000);
  assert.equal(m.ctr, null);
  assert.equal(w.count(m, 'parcel'), 0);
  // senza pacco il portale funziona come prima
  b.at(g.x, g.y);
  w.gateMenu(m, g.x, g.y);
  b.gump(String(w.map.gates[1].city));
  assert.ok(Math.hypot(m.x - w.map.gates[1].x, m.y - w.map.gates[1].y) < 6);
  assert.deepEqual(w.errors, []);
});

test('10: nessuna ricetta rende, nemmeno con lo sconto abituale e la corporazione insieme', () => {
  const w = makeWorld(),
    buys = new Set(Object.values(SHOPS).flatMap((s) => s.buy || [])),
    bad = [];
  let n = 0;
  for (const r of Object.values(RECIPES)) {
    if (!buys.has(r.out)) continue;
    const T = ITEMS[r.out],
      fine = r.ex && (T.wp || T.ar || T.cloth || T.furn),
      cost = recipeCost(r) * BEST;
    if (cost === Infinity) continue;
    n++;
    for (const q of fine ? [0, 1] : [0]) {
      const it = { t: r.out, n: 1, q, sp: r.spell },
        p = w.sellPrice(it),
        get = p + w.guildShare(it, p);
      if (get >= cost) bad.push(`${recipeName(r)}: costa ${cost.toFixed(2)}, rende ${get.toFixed(2)}`);
    }
  }
  assert.ok(n > 180, `${n} ricette`);
  assert.deepEqual(bad, []);
  // su ciò che si trova in giro la quota resta un decimo intero
  assert.equal(w.guildShare({ t: 'gem', n: 1 }, 30), 3);
});

test('11: lo scudo di fazione è uno solo, anche disertando e tornando', () => {
  const w = makeWorld();
  w.quiet();
  const b = new Bot(w, 'Voltagabbana'),
    m = b.m,
    v = [...w.mobs.values()].find((o) => o.vt === 'recorder');
  b.at(v.x, v.y + 1);
  const ask = (k) => {
    w.facMenu(m, v);
    b.gump(k);
  };
  for (let i = 0; i < 3; i++) for (const k of ['in', 'sh', 'sh', 'out']) ask(k);
  assert.equal(w.count(m, 'sh_order'), 1);
  assert.deepEqual(w.errors, []);
});

test('12: un mezzo si rivende a metà prezzo, meno i danni; prima va svuotato', () => {
  const w = makeWorld();
  w.quiet();
  const b = new Bot(w, 'Venditore'),
    m = b.m,
    v = [...w.mobs.values()].find((o) => o.vt === 'dealer'),
    p = w.vehOut(v, VEH.trottola),
    o = w.newVeh('trottola', ...p, { vown: m.id, col: VEH.trottola.c }),
    sell = () => {
      w.sellVehGump(m, v);
      b.gump(String(o.id));
      b.gump('ok');
    };
  b.at(v.x, v.y + 1);
  assert.equal(w.sellVehs(m, v)[0][3], 7000);
  o.hits = o.maxHits / 2;
  assert.equal(w.sellVehs(m, v)[0][3], 4900);
  const junk = w.item('torch');
  w.putIn(junk, w.items.get(o.equip.pack));
  sell();
  assert.ok(w.mobs.has(o.id), 'con il bagagliaio pieno non si vende');
  w.del(junk);
  const c = w.credits(m) + w.bankCredits(m);
  sell();
  assert.ok(!w.mobs.has(o.id));
  assert.equal(w.credits(m) + w.bankCredits(m) - c, 4900);
  assert.deepEqual(w.errors, []);
});

test('13: se il server si ferma a torneo iniziato, chi è ancora in gara riprende la quota', () => {
  const w = makeWorld();
  w.quiet();
  const B = ['Uno', 'Due', 'Tre', 'Quattro'].map((n) => new Bot(w, `Atleta ${n}`));
  for (const b of B) w.bankPut(b.m, 1000);
  w.cupOpen(0.1);
  for (const b of B) w.cupJoin(b.m);
  w.run(11000);
  assert.equal(w.cup.st, 'run');
  const total = (z, m) => z.credits(m) + z.bankCredits(m),
    before = B.map((b) => total(w, b.m));
  const v = new World({ map: w.map, events: false, extras: false });
  v.load(JSON.parse(JSON.stringify(w.toJSON())));
  B.forEach((b, i) => {
    const q = lobby(v, `Atleta ${['Uno', 'Due', 'Tre', 'Quattro'][i]}`);
    q.send({ t: 'play', id: b.m.id });
    assert.equal(total(v, v.players.get(b.m.id)) - before[i], 200);
    assert.equal(v.players.get(b.m.id).stk, 0);
  });
});

test('14: due gilde si alleano, si riconoscono e una guerra scioglie l’alleanza', () => {
  const w = makeWorld();
  w.quiet();
  const a = new Bot(w, 'Capo Primo'),
    b = new Bot(w, 'Capo Secondo'),
    found = (q, name, abbr) => {
      const g = {
        id: w.id(),
        name,
        abbr,
        leader: q.m.id,
        members: [q.m.id],
        cands: [],
        wars: [],
        decl: [],
        allies: [], // come in un salvataggio della 2.3.0: senza le proposte
        kills: {},
        motto: '',
      };
      w.guilds.set(g.id, g);
      q.m.guild = g.id;
      return g;
    },
    G = found(a, 'Prima', 'PRI'),
    H = found(b, 'Seconda', 'SEC');
  assert.equal(w.noto(a.m, b.m), NOTO.INNOCENT);
  w.guildAllies(a.m, G, () => {});
  a.gump('a' + H.id);
  assert.equal(w.noto(a.m, b.m), NOTO.INNOCENT, 'una proposta non basta');
  w.guildAllies(b.m, H, () => {});
  b.gump('y' + G.id);
  assert.equal(w.noto(a.m, b.m), NOTO.ALLY);
  assert.equal(w.noto(b.m, a.m), NOTO.ALLY);
  w.guildAllies(a.m, G, () => {});
  a.gump('x' + H.id);
  assert.equal(w.noto(a.m, b.m), NOTO.INNOCENT);
  // dal terminale: dichiarare guerra a un alleato rompe l'alleanza, e una gilda sciolta sparisce dagli elenchi
  G.allies = [H.id];
  H.allies = [G.id];
  const st = w.item('guildstone', { gid: G.id, nd: 1 });
  w.ground(st, a.m.x, a.m.y);
  w.guildGump(a.m, st);
  a.gump('war');
  a.gump(String(H.id));
  assert.deepEqual([G.allies, H.allies, G.decl], [[], [], [H.id]]);
  G.allies = [H.id];
  H.allies = [G.id];
  w.disband(H);
  assert.deepEqual(G.allies, []);
  assert.deepEqual(w.errors, []);
});

test('15: un mezzo creato dall’amministratore ha la batteria carica', () => {
  const w = makeWorld();
  w.quiet();
  clearing(w, X, Y);
  assert.equal(w.spawnMob('lama', X, Y).fuel, 100);
  assert.equal(w.newVeh('lama', X + 4, Y, 2, { fuel: 30 }).fuel, 30);
});

test('messaggi malformati non fanno errori e non creano niente', () => {
  const w = makeWorld();
  w.quiet();
  const b = new Bot(w, 'Pasticcione'),
    m = b.m,
    bank = [...w.mobs.values()].find((o) => o.vendor === 'banker'),
    shop = [...w.mobs.values()].find((o) => o.vt === 'provision'),
    odd = [null, NaN, -1, 1.5, 1e308, 'abc', '__proto__', 'constructor', {}, [], [1], true, 'x'.repeat(500)],
    sum = () => [...w.items.values()].reduce((a, i) => a + (i.t === 'credit' ? i.n : 0), 0);
  w.bankPut(m, 5000);
  const had = sum();
  for (const v of [bank, shop]) {
    b.at(v.x, v.y + 1);
    for (const t of [
      '__proto__',
      'constructor',
      'look',
      'use',
      'usetype',
      'pick',
      'drop',
      'equip',
      'cast',
      'skill',
      'lock',
    ])
      for (const o of odd) b.send({ t, id: o, k: o, i: o, n: o, sp: o, x: o, y: o, c: o, v: o });
    for (const t of ['buy', 'sell'])
      for (const o of odd)
        for (const l of [o, [o], [[o, o]], [[w.find(m, 'credit').id, o]]]) b.send({ t, id: v.id, l });
    // ogni finestra con una risposta che non è una voce
    for (const o of odd)
      for (const open of [w.contacts, w.marketGump, w.partyMenu, w.arenaGump]) {
        open.call(w, m);
        w.flush(b.s);
        b.send({ t: 'gump', id: b.gumps.at(-1).id, b: o, v: o });
        open.call(w, m);
        w.flush(b.s);
        b.send({ t: 'gump', id: b.gumps.at(-1).id, b: 'ok', v: { t: o, k: o, max: o, n: o } });
      }
    w.run(1000);
  }
  assert.deepEqual(w.errors, []);
  assert.ok(sum() <= had, `${had} → ${sum()}`);
  assert.ok([...w.items.values()].every((i) => Number.isInteger(i.n) && i.n > 0));
});
