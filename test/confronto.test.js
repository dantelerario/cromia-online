// Gli interventi nati dal confronto con Ultima Online T2A (docs/CONFRONTO.md): ritmo della caccia, saccheggio dei corpi,
// omicidi con memoria, ladri in città, cacciatori rossi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot, clearing } from './helpers.js';
import { BALANCE, tune } from '../public/shared/balance.js';
import { MOBS } from '../public/shared/mobs.js';
import { CITIES } from '../public/shared/map.js';

const X = 400,
  Y = 300,
  field = (cfg) => {
    const w = makeWorld(cfg);
    w.quiet();
    clearing(w, X, Y, 40);
    return w;
  };
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// --- 1. Il ritmo della caccia ------------------------------------------------------------------------------------
// secondi medi per abbattere una creatura con le formule e la tabella armi dell'epoca
function classic([lo, hi, spd], v, T) {
  const PART = [
      [0.07, 0.07],
      [0.14, 0.07],
      [0.28, 0.14],
      [0.43, 0.15],
      [0.65, 0.22],
      [1, 0.35],
    ],
    N = 1500;
  let sum = 0;
  for (let i = 0; i < N; i++) {
    let hp = (T.hits[0] + T.hits[1]) / 2;
    while (hp > 0) {
      sum += 15000 / Math.floor((v + 100) * spd);
      if (Math.random() >= (v + 50) / ((T.sk.wrestling + 50) * 2)) continue;
      let d = rnd(lo, hi);
      d += d * ((v - 50) / 100);
      d += d * (v / 250);
      const r = Math.random(),
        q = T.va * PART.find((p) => r < p[0])[1];
      hp -= Math.max(1, Math.floor(d) - rnd(Math.floor(q / 2), Math.floor(q)));
    }
  }
  return sum / N;
}
function mine(w, b, weapon, v, tp, n = 40) {
  const m = b.m;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    for (const l of ['rh', 'lh']) if (w.eq(m, l)) w.del(w.eq(m, l));
    Object.assign(m, { str: v, dex: v, int: 25, slock: { str: 2, dex: 2, int: 2 } });
    for (const k in m.skills) m.skills[k] = 0;
    for (const k of ['swords', 'tactics', 'anatomy']) {
      m.skills[k] = v;
      m.locks[k] = 2;
    }
    w.recalc(m);
    w.equip(m, w.item(weapon), true);
    b.at(X, Y);
    const o = w.spawnMob(tp, X + 1, Y);
    b.send({ t: 'atk', id: o.id });
    const t0 = w.now;
    while (!o.dead && !o.gone && w.now - t0 < 400000) {
      o.nextThink = Infinity;
      m.hits = m.maxHits;
      m.stam = m.maxStam;
      w.run(50);
    }
    sum += w.now - t0;
    for (const c of [...w.itemsNear(X, Y, 5)]) w.del(c);
  }
  return sum / n / 1000;
}
test('contro le creature comuni uno scontro dura quanto nell’originale, entro un terzo', () => {
  const w = field(),
    b = new Bot(w, 'Cacciatore');
  for (const [weapon, T2A] of [
    ['katana', [5, 26, 58]],
    ['halberd', [5, 49, 25]],
  ])
    for (const [v, tp] of [
      [50, 'orc'],
      [100, 'ogre'],
      [100, 'dragon'],
    ]) {
      const a = classic(T2A, v, MOBS[tp]),
        c = mine(w, b, weapon, v, tp, tp === 'dragon' ? 12 : 40);
      assert.ok(
        c > a * 0.67 && c < a * 1.33,
        `${weapon} ${v} contro ${tp}: ${a.toFixed(1)} s allora, ${c.toFixed(1)} adesso`,
      );
    }
  assert.deepEqual(w.errors, []);
});
test('capi, simulacri e infestazioni reggono come prima; fra giocatori il danno resta la metà', () => {
  const w = field(),
    b = new Bot(w, 'Metro');
  assert.equal(w.temper(b.m, true), 2);
  for (const o of [{ boss: 1 }, { op: 1 }, { sw: 'x' }, { turf: 'x' }, { holo: 1 }]) {
    assert.equal(w.temper(o, false), 1.65);
    assert.equal(w.temper(o, true), 1.85);
  }
  assert.ok(w.temper({}, false) < 1.2);
});
test('i numeri stanno nella configurazione, e il server ne cambia uno senza toccare gli altri', () => {
  const w = field({ balance: { hunt: { credits: [0, [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6]] } } }),
    c = w.item('corpse', {});
  w.fillLoot({ tp: 'dragon' }, c);
  const cr = [...c.items].map((i) => w.items.get(i)).find((i) => i.t === 'credit');
  assert.equal(cr.n, 6);
  assert.equal(w.bal.hunt.one, BALANCE.hunt.one);
  assert.deepEqual(tune(null), BALANCE);
  assert.notEqual(BALANCE.hunt.credits[6][1], 6);
});
test('«Prendi tutto» dice quanti crediti si sono presi', () => {
  const w = field(),
    b = new Bot(w, 'Contabile'),
    c = w.item('corpse', {});
  b.at(X, Y);
  w.putIn(w.item('credit', { n: 72 }), c);
  w.putIn(w.item('gem', { n: 1 }), c);
  w.ground(c, X, Y);
  w.lootAll(b.m, c.id, b.s);
  w.flush(b.s);
  assert.ok(b.said(/Prendi un oggetto e 72 crediti/));
});

// --- 2. Chi ti uccide ti fruga -------------------------------------------------------------------------------------
const worth = (w, pred) => [...w.items.values()].filter(pred).reduce((a, i) => a + i.n, 0);
const ITEM = (w, m, l) => w.eq(m, l)?.t;
function robbed(w, tp, o = {}) {
  const b = new Bot(w, o.name || 'Derubato'),
    m = b.m;
  m.yg = 0;
  b.at(X, Y);
  w.give(m, 'gem', 5);
  w.equip(m, w.item('kev_torso'), true);
  for (let i = 0; i < (o.n || 1); i++) w.active.add(w.spawnMob(tp, X + 2, Y + i).id);
  const k = [...w.mobsNear(X, Y, 6)].find((q) => q.tp === tp);
  w.damage(m, 999, k);
  w.run(100);
  return { b, m, k, corpse: () => [...w.items.values()].find((i) => i.t === 'corpse' && i.player === m.id) };
}
test('un bruto svuota il corpo di chi ha ucciso, e chi lo abbatte ritrova tutto e si riveste', () => {
  const w = field(),
    { b, m, corpse } = robbed(w, 'orc', { n: 2 }),
    cr0 = worth(w, (i) => i.t === 'credit');
  assert.equal(corpse().items.length, 4, 'crediti, razioni, cristalli, giubbotto');
  w.run(2500);
  assert.equal(corpse().items.length, 4, 'un corpo appena caduto resta intatto per qualche secondo');
  w.run(30000);
  assert.equal(corpse().items.length, 0);
  assert.equal(
    worth(w, (i) => i.t === 'credit'),
    cr0,
    'i crediti cambiano mano ma non spariscono',
  );
  assert.ok(b.said(/ha preso la tua roba/));
  const l = b.last('swag').l;
  assert.ok(l.length >= 1 && l.reduce((a, q) => a + q[3], 0) === 1000);
  w.resurrect(m);
  b.god(100, 100);
  for (const [, , , , , id] of l) {
    const o = w.mobs.get(id);
    w.damage(o, 9999, m);
    w.run(100);
    const c = [...w.itemsNear(o.x, o.y, 1)].find((i) => i.t === 'corpse' && i.swag);
    assert.ok(c, 'i resti contengono la roba');
    b.at(o.x, o.y);
    w.lootAll(m, c.id, b.s);
  }
  assert.ok(w.credits(m) >= 1000);
  assert.equal(ITEM(w, m, 'torso'), 'kev_torso', 'il giubbotto torna addosso da solo');
  assert.notEqual(ITEM(w, m, 'over'), 'shroud');
  w.run(6000);
  assert.equal(b.last('swag').l.length, 0);
  assert.deepEqual(w.errors, []);
});
test('animali e cablati non frugano; il corpo di un novizio è sigillato', () => {
  for (const tp of ['wolf', 'zombie']) {
    const w = field(),
      { corpse } = robbed(w, tp),
      n = corpse().items.length;
    w.run(40000);
    assert.equal(corpse().items.length, n, tp);
  }
  const w = field(),
    b = new Bot(w, 'Novizio');
  b.at(X, Y);
  b.m.yg = 1;
  w.active.add(w.spawnMob('orc', X + 1, Y).id);
  w.damage(b.m, 999, null);
  w.run(40000);
  const c = [...w.items.values()].find((i) => i.t === 'corpse' && i.player === b.m.id);
  assert.ok(c.items.length >= 2);
});
test('dopo venti minuti la roba è dal ricettatore, che la rivende; i crediti sono spesi', () => {
  const w = field(),
    { b, m } = robbed(w, 'thug', { n: 2 });
  w.run(40000);
  w.resurrect(m);
  w.run(21 * 60000);
  const L = w.fenced[m.id];
  assert.deepEqual(L.map((q) => q.it.t).sort(), ['gem', 'kev_torso', 'ration']);
  assert.equal(w.credits(m), 0);
  const v = [...w.mobs.values()].find((q) => q.vt === 'fence');
  b.at(v.x, v.y + 1);
  w.give(m, 'credit', 5000);
  assert.ok(w.extraMenu(m, v).some((q) => q[0] === 'mine'));
  const i = L.findIndex((q) => q.it.t === 'kev_torso'),
    p = L[i].p;
  assert.ok(p < 128, 'meno di un giubbotto nuovo');
  w.fenceGump(m, v);
  b.gump('b' + i);
  assert.equal(w.credits(m), 5000 - p);
  assert.ok(w.find(m, 'kev_torso') || ITEM(w, m, 'torso') === 'kev_torso');
  assert.equal(w.fenced[m.id].length, 2);
  assert.deepEqual(w.errors, []);
});
test('la roba rubata sopravvive a un riavvio del server, senza doppioni', () => {
  // quello che sta nel corpo, nelle sacche di chi l'ha preso e, dopo il riavvio, nei sacchi rimasti a terra
  const goods = (q) => {
    const L = [];
    for (const c of q.items.values())
      if ((c.t === 'corpse' && c.player) || c.nm === 'sacco abbandonato') L.push(...q.deep(c));
    for (const id of q.carriers) L.push(...q.deep(q.items.get(q.mobs.get(id).equip.pack)));
    return L.map((i) => `${i.t} ${i.n}`).sort();
  };
  const w = field();
  robbed(w, 'orc', { n: 2 });
  while (!w.carriers.size) w.run(200);
  w.run(1000);
  const a = goods(w),
    d = JSON.parse(JSON.stringify(w.toJSON())),
    z = field();
  assert.deepEqual(a, ['credit 1000', 'gem 5', 'kev_torso 1', 'ration 3']);
  z.load(d);
  z.run(100);
  assert.deepEqual(goods(z), a);
  assert.ok([...z.items.values()].some((i) => i.nm === 'sacco abbandonato' && i.gnd && i.items.length));
  assert.equal(new Set(d.items.map((i) => i.id)).size, d.items.length, 'nessun numero ripetuto');
  assert.deepEqual(goods(w), a, 'salvare non cambia niente');
  assert.deepEqual(z.errors, []);
});

// --- 3. Omicidi con memoria --------------------------------------------------------------------------------------
const H = 3600000;
// fa passare le ore di gioco una alla volta
const play = (w, m, h) => {
  for (let i = 0; i < h; i++) {
    m.played += H;
    w.murderDecay(m);
  }
};
test('due conteggi: gli esempi di UO Second Age tornano, ora per ora', () => {
  const w = field(),
    { m } = new Bot(w, 'Sicario');
  m.yg = 0;
  m.played = 100 * H;
  for (let i = 0; i < 5; i++) w.murder(m);
  assert.deepEqual([m.short, m.kills, w.isRed(m)], [5, 5, true]);
  assert.ok(w.murderLoss(m) > 0);
  assert.equal(w.murderBlue(m) / H, 40);
  play(w, m, 9);
  assert.deepEqual(
    [m.short, m.kills, w.isRed(m)],
    [4, 5, true],
    'dopo 8 ore si può morire senza perdere, ma si resta rossi',
  );
  assert.equal(w.murderLoss(m), 0);
  w.murder(m);
  assert.deepEqual([m.short, m.kills], [5, 6]);
  assert.ok(Math.abs(w.murderBlue(m) / H - 72) <= 1, 'altre 72 ore per il nome blu');
  play(w, m, 73);
  assert.equal(w.isRed(m), false);
  assert.equal(m.reds, 1);
});
test('alla quinta ricaduta si resta rossi per sempre', () => {
  const w = field(),
    { m } = new Bot(w, 'Recidivo');
  for (let k = 0; k < 5; k++) {
    while (!w.isRed(m)) w.murder(m);
    assert.equal(m.reds, k + 1);
    play(w, m, 300);
    assert.equal(m.kills, 0);
    assert.equal(w.isRed(m), k === 4);
  }
  assert.ok(m.perma);
  assert.equal(w.murderBlue(m), 0);
});
test('tornare in vita costa solo con cinque omicidi recenti, e di più a chi ne ha tanti', () => {
  let k = 0;
  const w = field(),
    loss = (n, h = 0) => {
      const b = new Bot(w, `Reo ${'abcdefgh'[k++]}a`);
      b.at(X, Y);
      b.god(80, 80);
      for (let i = 0; i < n; i++) w.murder(b.m);
      play(w, b.m, h);
      w.damage(b.m, 999, null, 'guard');
      w.resurrect(b.m);
      return [b.m.skills.swords, b.m.str];
    };
  assert.deepEqual(loss(4), [80, 80]);
  assert.deepEqual(loss(5), [72, 72]);
  assert.deepEqual(loss(5, 9), [80, 80]);
  assert.deepEqual(loss(30), [64, 64]);
  assert.deepEqual(w.errors, []);
});
test('a un assassino cadono anche gli oggetti personali, che restano invendibili; agli altri no', () => {
  const w = field();
  for (const red of [0, 1]) {
    const b = new Bot(w, red ? 'Rosso' : 'Azzurro'),
      m = b.m;
    m.yg = 0;
    b.at(X, Y + red * 5);
    if (red) for (let i = 0; i < 5; i++) w.murder(m);
    const arm = w.weapon(m);
    assert.ok(arm.bl);
    w.damage(m, 999, null, 'guard');
    const c = [...w.items.values()].find((i) => i.t === 'corpse' && i.player === m.id);
    assert.equal(arm.c === c.id, !!red);
    assert.equal(arm.bl, 1);
  }
});
test('la fedina si legge dalla frase di sempre, e i vecchi salvataggi hanno un conteggio solo', () => {
  const w = field(),
    b = new Bot(w, 'Pentito');
  w.murder(b.m);
  b.send({ t: 'say', x: 'devo riflettere sui miei peccati' });
  w.run(100);
  assert.ok(b.said(/Omicidi recenti: 1. In archivio: 1/));
  assert.ok(b.gumps.some((g) => g.key === 'sins'));
  const d = JSON.parse(JSON.stringify(w.toJSON())),
    p = d.mobs.find((q) => q.name === 'Pentito'),
    z = field();
  delete p.short;
  p.kills = 6;
  z.load(d);
  const m = [...z.players.values()][0];
  assert.deepEqual([m.kills, m.short, m.reds], [6, 6, 1]);
  assert.deepEqual([...w.errors, ...z.errors], []);
});

// --- 4. Ladri in piazza --------------------------------------------------------------------------------------------
const plaza = (w, name, bal) => {
  const b = new Bot(w, name || 'Passante');
  b.m.yg = 0;
  w.wakeAt(b.m.x, b.m.y);
  w.run(200);
  Object.assign(w.bal.thieves, { success: 1, seen: 1, notice: 1, trip: 0, ...bal });
  return b;
};
const crook = (w, b) => {
  let m = null;
  for (let i = 0; i < 40 && !m; i++) m = w.sendThief(b.m);
  assert.ok(m, 'il ladro trova la strada');
  return m;
};
const until = (w, f, ms) => {
  for (let t = 0; t < ms; t += 100) {
    if (f()) return true;
    w.run(100);
  }
  return false;
};
test('un ladro si avvicina, guarda, ruba e scappa: le guardie arrivano solo se si grida', () => {
  const w = makeWorld(),
    b = plaza(w);
  w.del(w.find(b.m, 'ration')); // così interessano solo i crediti
  const m = crook(w, b);
  assert.equal(w.noto(b.m, m), 1, 'finché non ruba è un passante qualunque');
  assert.ok(
    until(w, () => m.swag, 45000),
    'arriva e ruba',
  );
  w.flush(b.s);
  assert.ok(b.said(/sta cercando di guardare nel tuo zaino/));
  assert.ok(b.said(/ti ha sfilato \d+ crediti/));
  const took = 1000 - w.credits(b.m);
  assert.ok(took >= 60 && took <= 160, `${took} crediti`);
  assert.equal(w.noto(b.m, m), 3, 'adesso chiunque può attaccarlo');
  assert.ok(b.last('cry').ms > 40000);
  w.run(1500);
  assert.ok(!m.dead && !m.gone, 'da sole le guardie non si muovono, se non lo vedono');
  b.send({ t: 'say', x: 'Guardie!' });
  w.run(1500);
  assert.ok(m.gone);
  const c = [...w.items.values()].find((i) => i.t === 'corpse' && i.swag);
  assert.ok(c, 'i resti del ladro');
  b.at(c.x, c.y);
  w.lootAll(b.m, c.id, b.s);
  assert.ok(w.credits(b.m) >= 1000);
  assert.equal(b.m.kills, 0);
  assert.equal(w.isCrim(b.m), false);
  assert.deepEqual(w.errors, []);
});
test('chi si scansa in tempo non viene derubato; chi lo rincorre lo può abbattere senza colpe', () => {
  const w = makeWorld(),
    b = plaza(w, 'Lesto', { peek: 4000 }),
    m = crook(w, b);
  assert.ok(until(w, () => m.thief.st === 'peek', 45000));
  for (let i = 0; i < 3; i++) {
    const p = w.freeNear(b.m.x + 8, b.m.y, 4);
    b.at(...p);
    if (!until(w, () => m.thief.st === 'peek' || m.gone, 30000)) break;
  }
  b.at(...w.freeNear(b.m.x + 8, b.m.y, 4));
  w.run(6000);
  assert.equal(w.credits(b.m), 1000);
  const z = makeWorld(),
    c = plaza(z, 'Corridore'),
    k = crook(z, c);
  assert.ok(until(z, () => k.swag, 45000));
  c.god(100, 100);
  const karma = c.m.karma;
  z.damage(k, 999, c.m);
  z.run(100);
  assert.ok(k.gone);
  assert.equal(c.m.kills, 0);
  assert.ok(c.m.karma >= karma);
  assert.deepEqual([...w.errors, ...z.errors], []);
});
test('se il ladro sparisce, la roba finisce dal ricettatore; novizi, fuorilegge e chi è fuori città non interessano', () => {
  const w = makeWorld(),
    b = plaza(w, 'Sfortunato'),
    pk = w.pack(b.m);
  for (const i of [...pk.items]) w.del(w.items.get(i));
  w.give(b.m, 'gem', 8);
  w.give(b.m, 'housedeed', 1, { ht: 'small', bl: 1 });
  const m = crook(w, b);
  assert.ok(until(w, () => m.swag, 45000));
  assert.ok(
    until(w, () => m.gone, 60000),
    'prima o poi sparisce',
  );
  assert.equal(w.fenced[b.m.id].length, 1);
  assert.equal(w.fenced[b.m.id][0].it.t, 'gem');
  assert.equal(w.crooks.size, 0);
  assert.ok(w.find(b.m, 'housedeed'));
  w.give(b.m, 'credit', 500);
  assert.ok(w.markable(b.m));
  b.m.yg = 1;
  assert.ok(!w.markable(b.m));
  b.m.yg = 0;
  b.m.crim = w.now + 5000;
  assert.ok(!w.markable(b.m));
  b.m.crim = 0;
  b.at(X, Y);
  assert.ok(!w.markable(b.m));
  assert.deepEqual(w.errors, []);
});
test('i ladri si contano sui minuti passati in città, e si possono spegnere', () => {
  for (const on of [true, false]) {
    const w = makeWorld({ extras: true, balance: { thieves: { on, first: 1 } } }),
      b = plaza(w, 'Turista');
    let n = 0;
    const send = w.sendThief;
    w.sendThief = function (p) {
      n++;
      return send.call(this, p);
    };
    w.run(50000);
    assert.equal(n, 0);
    w.run(20000);
    assert.equal(n > 0, on, `${n} tentativi`);
    assert.deepEqual(w.errors, []);
    assert.ok(b.m);
  }
});

// --- 5. Cacciatori rossi -------------------------------------------------------------------------------------------
const outlaw = (w, name, v = 60) => {
  const b = new Bot(w, name),
    m = b.m;
  m.yg = 0;
  for (const k of ['swords', 'tactics', 'anatomy']) m.skills[k] = v;
  Object.assign(m, { str: 80, dex: 80, movedAt: w.now });
  w.recalc(m);
  m.hits = m.maxHits;
  b.at(X, Y);
  m.lastFight = 0;
  const h = w.sendHunter(m);
  assert.ok(h, 'il cacciatore trova la strada');
  return { b, m, h, Q: h.hunt, key: w.bountyKey(h.hunt.h) };
};
test('un cacciatore segue, chiede il pizzo e se si paga se ne va', () => {
  const w = field(),
    { b, m, h, Q } = outlaw(w, 'Pagante');
  assert.equal(w.noto(m, h), 6, 'nome rosso');
  assert.ok(until(w, () => Q.st === 'ask', 40000));
  assert.equal(m.hits, m.maxHits, 'finché tratta non colpisce');
  const g = b.gump('pay');
  assert.match(g.el[0].x, /vuole 250 crediti/);
  assert.equal(w.credits(m), 750);
  assert.equal(Q.st, 'leave');
  assert.equal(b.last('gumpx').key, 'toll');
  assert.ok(until(w, () => h.gone, 40000));
  assert.equal(m.hits, m.maxHits);
  assert.equal(w.packs.size, 0);
  assert.deepEqual(w.errors, []);
});
test('chi rifiuta combatte; chi muore perde tutto, la taglia sale e la roba è nel nascondiglio', () => {
  const w = field(),
    { b, m, h, Q, key } = outlaw(w, 'Vittima', 45),
    v0 = w.bounties[key].v;
  assert.ok(until(w, () => Q.st === 'ask', 40000));
  b.gump('no');
  assert.equal(Q.st, 'attack');
  assert.ok(
    until(w, () => m.dead, 90000),
    'da fermi, senza difendersi, si perde',
  );
  assert.equal(Q.h.kills, 1);
  assert.ok(w.bounties[key].v > v0);
  assert.ok(until(w, () => Q.st === 'hide', 45000));
  assert.ok(h.swag.of[m.id].cr >= 1000);
  assert.ok(b.last('swag').l.length);
  w.run(12000);
  assert.ok(Math.max(Math.abs(h.x - Q.den[0]), Math.abs(h.y - Q.den[1])) < 45);
  // la rivincita: si torna, lo si abbatte, si riprende tutto e si incassa la taglia
  w.resurrect(m);
  b.god(100, 100);
  b.at(h.x + 1, h.y);
  const pay = w.bounties[key].v;
  w.damage(h, 999, m);
  w.run(100);
  const c = [...w.itemsNear(m.x, m.y, 4)].find((i) => i.t === 'corpse' && i.hx);
  b.at(c.x, c.y);
  w.lootAll(m, c.id, b.s);
  assert.ok(w.credits(m) >= 1000);
  const head = w.headsOf(m);
  assert.equal(head.length, 1);
  w.bountyBoard(m);
  const cr = w.credits(m);
  b.gump(`h${head[0].id}`);
  assert.equal(w.credits(m), cr + pay);
  assert.equal(w.bounties[key], undefined);
  assert.ok(Q.h.out > Date.now(), 'per un po’ non torna');
  assert.equal(m.kills, 0);
  assert.deepEqual(w.errors, []);
});
test('in città lasciano perdere; novizi, chi è fermo, in casa o vicino alle mura non li incontra', () => {
  const w = field(),
    { b, m, Q } = outlaw(w, 'Fuggiasco');
  assert.ok(until(w, () => Q.st === 'ask', 40000));
  b.gump('run');
  w.run(3000);
  assert.equal(Q.st, 'attack', 'scappare dà un paio di secondi');
  const c = CITIES[0];
  b.at(c.plaza.x + 9, c.plaza.y + 14);
  w.run(6000);
  assert.notEqual(Q.st, 'attack');
  assert.ok(!w.huntable(m));
  b.at(X, Y);
  Object.assign(m, { movedAt: w.now, lastFight: 0 });
  assert.ok(w.huntable(m));
  for (const o of [{ yg: 1 }, { hidden: 1 }, { movedAt: w.now - 200000 }, { lastFight: w.now }, { mount: 1 }]) {
    const old = Object.fromEntries(Object.keys(o).map((k) => [k, m[k]]));
    Object.assign(m, o);
    assert.ok(!w.huntable(m), Object.keys(o)[0]);
    Object.assign(m, old);
  }
  assert.deepEqual(w.errors, []);
});
test('il tempo fuori città conta anche combattendo, ma il cacciatore aspetta la fine dello scontro', () => {
  const w = field({ extras: true, events: false, balance: { hunters: { first: 1, every: [600, 600] } } });
  w.packs.clear();
  const b = new Bot(w, 'Occupata'),
    m = b.m;
  m.yg = 0;
  b.at(X, Y);
  for (let i = 0; i < 90; i++) {
    Object.assign(m, { lastFight: w.now, hits: m.maxHits });
    w.run(1000);
  }
  assert.equal(w.packs.size, 0, 'nessuno si intromette in uno scontro');
  assert.ok(w.huntT.get(m.id).ms >= 60000, 'intanto il tempo è passato');
  m.lastFight = 0;
  m.movedAt = w.now;
  w.run(6000);
  assert.equal(w.packs.size, 1);
  assert.deepEqual(w.errors, []);
});
test('la forza segue l’abilità del bersaglio, e i cacciatori si ricordano dopo un riavvio', () => {
  const w = field(),
    { m, Q } = outlaw(w, 'Memoria', 30),
    F = (v) => {
      for (const k of ['swords', 'tactics']) m.skills[k] = v;
      return w.hunterPower(m);
    };
  let was = 0;
  for (const v of [0, 30, 50, 70, 90, 100]) {
    const f = F(v);
    assert.ok(f.skill >= was && f.skill <= 100);
    was = f.skill;
  }
  assert.equal(F(100).mates, 1);
  assert.equal(F(50).mates, 0);
  w.hunterWon(Q, m);
  const z = field();
  z.load(JSON.parse(JSON.stringify(w.toJSON())));
  assert.equal(z.hunters[Q.h.i].kills, 1);
  assert.equal(z.hunters[Q.h.i].met[m.id], 1);
  assert.equal(z.bounties[w.bountyKey(Q.h)].k, 1);
  assert.deepEqual([...w.errors, ...z.errors], []);
});
