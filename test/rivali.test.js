// Territori e arena: conquista, assedi, rendita, cassa; duelli senza conseguenze, simulacri, torneo, stagioni.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot, clearing } from './helpers.js';
import { TURFS, LADDER } from '../public/shared/rivals.js';
import { NOTO } from '../public/shared/const.js';
import { clockAt, within } from '../public/shared/engine/clock.js';

const guild = (w, id, name, ...bots) => {
  const g = {
    id,
    name,
    abbr: name.slice(0, 3),
    leader: bots[0].m.id,
    members: [],
    cands: [],
    wars: [],
    decl: [],
    allies: [],
    motto: '',
    kills: {},
  };
  w.guilds.set(id, g);
  for (const b of bots) {
    b.m.guild = id;
    b.m.yg = 0;
    g.members.push(b.m.id);
  }
  return g;
};
const near = (b, T, dx = 2, dy = 2) => b.at(T.x + dx, T.y + dy);

test('orologio: ora italiana ovunque giri il server, anche a cavallo della mezzanotte', () => {
  const c = clockAt(Date.UTC(2026, 11, 27, 17, 30));
  assert.deepEqual([c.h, c.wd, c.day, c.month], [18.5, 0, '2026-12-27', '2026-12']);
  assert.equal(clockAt(Date.UTC(2026, 6, 1, 22, 0)).h, 0, 'ora legale');
  assert.ok(within(23.5, [22, 1]) && within(0.5, [22, 1]) && !within(12, [22, 1]));
});

test('antenne: sei, raggiungibili, lontane da città e nodi; ci si può arrivare e non costruirci sopra', () => {
  const w = makeWorld();
  assert.equal(w.turf.length, TURFS.length);
  for (const T of w.turf) {
    assert.ok(!w.map.cityAt(T.x, T.y) && !w.nearTown(T.x, T.y, 40), T.n);
    assert.ok(
      [...w.itemsNear(T.x, T.y, 0)].some((i) => i.t === 'relay'),
      T.n,
    );
  }
  const w2 = makeWorld();
  assert.deepEqual(
    w.turf.map((T) => [T.x, T.y]),
    w2.turf.map((T) => [T.x, T.y]),
    'sempre negli stessi posti',
  );
});

test('una gilda abbatte la guarnigione, prende l’antenna, incassa; senza cure la perde', () => {
  const w = makeWorld({ siege: false });
  w.quiet();
  const T = w.turf[0],
    A = new Bot(w, 'Capo');
  clearing(w, T.x, T.y, 18);
  w.turfRaise(T);
  const g = guild(w, 900, 'Lupi', A);
  A.god();
  near(A, T);
  A.m.gm = 0;
  w.run(1500);
  assert.ok(T.gar.size >= 3, 'arriva la guarnigione');
  assert.match(A.last('turf').x, /Guarnigione: \d da abbattere/);
  A.m.hits = A.m.maxHits = 5000;
  w.run(15000);
  assert.ok(A.m.hits < 5000, 'e difende il posto');
  for (const i of [...T.gar]) w.damage(w.mobs.get(i), 999, A.m, 'melee');
  A.m.hits = 5000;
  w.run(60000);
  assert.ok(T.p > 40 && T.p < 80, `a metà: ${T.p}`);
  A.at(T.x + 12, T.y);
  w.run(10000);
  assert.ok(T.p < 55, 'se ci si allontana si perde terreno');
  near(A, T);
  w.run(90000);
  assert.equal(T.own, 'g900');
  assert.equal(g.sp, 10);
  assert.ok(A.said(/Ricompensa per la conquista: 400/));
  // un'ora di server acceso: sessanta crediti
  T.due = 3600000 - 6000;
  w.run(12000);
  assert.equal(g.cr, 60);
  w.guildCash(A.m, g, () => {});
  A.gump('get', { n: '50' });
  assert.equal(g.cr, 10);
  // salvataggio
  const w2 = makeWorld({ siege: false });
  w2.load(JSON.parse(JSON.stringify(w.toJSON())));
  assert.equal(w2.turf[0].own, 'g900');
  assert.equal(
    [...w2.items.values()].filter((i) => i.t === 'relay').length,
    TURFS.length,
    'un’antenna per posto anche dopo il caricamento',
  );
  // nessuno passa più
  A.at(1845, 1160);
  T.left = 6000;
  w.run(12000);
  assert.equal(T.own, T.base);
  assert.ok(A.m.mbox.some((q) => /è persa/.test(q.x)));
  assert.deepEqual(w.errors, []);
});

test('le antenne dei giocatori si attaccano solo durante gli assedi, e lì ci si batte senza crimini', () => {
  const w = makeWorld({ siege: false, garrison: false });
  w.quiet();
  const T = w.turf[1],
    A = new Bot(w, 'Attacco'),
    D = new Bot(w, 'Difesa'),
    P = new Bot(w, 'Passante');
  clearing(w, T.x, T.y, 18);
  w.turfRaise(T);
  guild(w, 901, 'Rossi', A);
  const gd = guild(w, 902, 'Blu', D);
  P.m.yg = 0;
  T.own = 'g902';
  near(A, T);
  w.run(20000);
  assert.equal(T.p, 0, 'fuori orario è schermata');
  assert.match(A.last('turf').x, /Schermata/);
  assert.equal(w.noto(A.m, D.m), NOTO.INNOCENT);
  w.cfg.siege = true;
  w.run(20000);
  assert.ok(T.p > 10);
  D.at(T.x - 2, T.y);
  P.at(T.x, T.y - 3);
  const p = T.p;
  w.run(5000);
  assert.equal(T.p, p, 'con un difensore presente non si avanza');
  assert.equal(w.noto(A.m, D.m), NOTO.ENEMY);
  assert.equal(w.noto(A.m, P.m), NOTO.INNOCENT, 'chi non ha una parte resta fuori');
  assert.ok(w.harmful(A.m, D.m) && !w.isCrim(A.m));
  D.at(1845, 1160);
  assert.equal(w.noto(A.m, D.m), NOTO.INNOCENT, 'lontano dall’antenna tornano le regole normali');
  w.run(140000);
  assert.equal(T.own, 'g901');
  assert.ok(D.m.mbox.some((q) => /passata a Rossi/.test(q.x)));
  w.disband(w.guilds.get(901));
  assert.equal(T.own, T.base, 'la gilda sciolta non tiene niente');
  void gd;
  assert.deepEqual(w.errors, []);
});

test('duello: conferma, posta, niente morte né crimini, si torna al proprio posto con la propria vita', () => {
  const w = makeWorld({ young: true, extras: true });
  w.quiet();
  const A = new Bot(w, 'Sfidante'),
    B = new Bot(w, 'Sfidato'),
    C = new Bot(w, 'Pubblico');
  for (const b of [A, B, C]) b.god();
  A.m.yg = 1; // anche un novizio può battersi in arena
  A.at(1845, 1160);
  B.at(1700, 1300);
  A.m.hits = 40;
  const bank = (b) => w.bankCredits(b.m) + w.credits(b.m),
    m0 = [bank(A), bank(B)],
    from = [B.m.x, B.m.y];
  A.send({ t: 'say', x: '/sfida Sfidato 300' });
  B.gump('ok');
  w.run(1000);
  assert.ok(w.inHall(A.m) && w.inHall(B.m));
  assert.equal(A.m.hits, A.m.maxHits, 'si parte alla pari');
  assert.equal(w.harmful(A.m, B.m, true), false, 'prima del segnale no');
  assert.ok(A.last('duel').a[0] === 'Sfidante');
  w.run(5000);
  assert.ok(w.harmful(A.m, B.m, true));
  w.arenaIn(C.m);
  assert.equal(w.harmful(C.m, A.m, true), false, 'dalla tribuna non si colpisce');
  assert.equal(w.beneficial(C.m, A.m), false, 'e non si cura');
  C.at(A.m.x + 1, A.m.y);
  w.run(1000);
  assert.ok(Math.abs(C.m.x - A.m.x) > 3, 'chi guarda non sta nella fossa');
  const gear = Object.keys(B.m.equip).length;
  w.damage(B.m, 999, A.m, 'melee');
  assert.equal(B.m.dead || 0, 0);
  assert.ok(!w.isCrim(A.m) && !(A.m.kills > 0));
  w.damage(B.m, 999, A.m, 'melee');
  assert.equal(B.m.dead || 0, 0, 'nemmeno dopo la fine');
  w.run(5000);
  assert.deepEqual([B.m.x, B.m.y], from);
  assert.equal(Object.keys(B.m.equip).length, gear);
  assert.ok(A.m.hits >= 40 && A.m.hits < 60, `la vita è quella di prima: ${A.m.hits}`);
  assert.deepEqual([bank(A), bank(B)], [m0[0] + 300, m0[1] - 300]);
  assert.equal(A.m.ar, undefined, 'le sfide fra amici non contano per la classifica');
  assert.deepEqual(w.errors, []);
});

test('chi perde la linea perde l’incontro; la posta rimasta in sospeso torna al rientro', () => {
  const w = makeWorld();
  w.quiet();
  const A = new Bot(w, 'Uno'),
    B = new Bot(w, 'Due');
  w.duelAsk(A.m, B.m, 200);
  B.gump('ok');
  w.run(6000);
  assert.equal(A.m.stk, 200);
  const save = JSON.parse(JSON.stringify(w.toJSON()));
  w.disconnect(B.s);
  w.run(8000);
  assert.equal([...w.duels.values()][0].st, 'fight', 'dieci secondi per rientrare');
  w.run(8000);
  assert.equal(w.duels.size, 0);
  assert.equal(w.bankCredits(A.m), 400);
  // il server si ferma a metà dell'incontro
  const w2 = makeWorld();
  w2.load(save);
  const s = w2.connect(() => {});
  w2.accountReady(s, 'Uno', false);
  w2.recv(s, { t: 'play', id: A.m.id });
  w2.run(200);
  const m = w2.players.get(A.m.id);
  assert.ok(!w2.inHall(m), 'non si resta chiusi in arena');
  assert.equal(w2.bankCredits(m), 200);
  assert.equal(m.stk, 0);
  assert.deepEqual([...w.errors, ...w2.errors], []);
});

test('classificata: coda, conferma, punteggio, cinque incontri al giorno fra gli stessi due', () => {
  const w = makeWorld();
  w.quiet();
  const A = new Bot(w, 'Ernesto'),
    B = new Bot(w, 'Fulvia');
  for (let i = 0; i < 6; i++) {
    A.gumps.length = B.gumps.length = 0;
    w.queueJoin(A.m);
    w.queueJoin(B.m);
    w.run(2600);
    A.gump('ok');
    B.gump('ok');
    w.run(6000);
    w.damage(B.m, 999, A.m, 'melee');
    w.run(5000);
  }
  assert.deepEqual([A.m.ar.w, B.m.ar.l], [5, 5]);
  assert.ok(A.m.ar.r > 1060 && A.m.ar.r + B.m.ar.r === 2000);
  assert.ok(A.said(/cinque volte oggi/));
  // fine del mese: premi, albo, ripartenza
  const g = guild(w, 903, 'Vette', A);
  g.sp = 40;
  w.season.k = '2026-11';
  w.seasonTick();
  assert.equal(g.cr, 10000);
  assert.equal(w.season.past[0].l[0][0], 'Ernesto');
  assert.equal(w.bankCredits(A.m), 5000);
  assert.match(w.fullTitle(A.m), /Campione di novembre/);
  assert.equal(A.m.ar.w, 0);
  w.ranksGump(A.m, 'al');
  assert.match(A.gump('').el.find((e) => e.k === 'list').l[0].x, /novembre 2026/);
  assert.deepEqual(w.errors, []);
});

test('torneo: iscrizioni, tabellone dispari, premi; con pochi iscritti si annulla e si rimborsa', () => {
  const w = makeWorld();
  w.quiet();
  const L = Array.from({ length: 5 }, (_, i) => new Bot(w, `Gladiatore ${'ABCDE'[i]}`, { acct: `g${i}` }));
  assert.ok(w.cupOpen(1));
  for (const b of L.slice(0, 2)) w.cupJoin(b.m);
  w.run(66000);
  assert.equal(w.cup, null);
  assert.equal(w.bankCredits(L[0].m), 200, 'quota restituita');
  w.cupOpen(1);
  for (const b of L) w.cupJoin(b.m);
  w.run(66000);
  assert.equal(w.cup.st, 'run');
  const home = L.map((b) => b.m.arBack || [b.m.x, b.m.y]);
  for (let k = 0; k < 600 && w.cup; k++) {
    for (const D of w.duels.values())
      if (D.st === 'fight') {
        const [a, b] = w.duelMen(D);
        w.damage(b, 999, a, 'melee');
      }
    w.run(500);
  }
  assert.equal(w.cup, null, 'il torneo finisce');
  w.run(8000);
  const champ = w.players.get(w.season.champ);
  assert.ok(champ && /Campione di Arena Zero/.test(w.fullTitle(champ)));
  assert.equal(
    L.reduce((s, b) => s + w.bankCredits(b.m), 0),
    2 * 200 + 5 * 450,
    'due quote rimborsate e tutto il montepremi',
  );
  L.forEach((b, i) => assert.ok(!w.inHall(b.m), `${b.m.name} è tornato: ${home[i]}`));
  assert.deepEqual(w.errors, []);
});

test('simulacri: otto gradini, premio una volta sola, si combattono davvero', () => {
  const w = makeWorld();
  w.quiet();
  const A = new Bot(w, 'Allievo');
  A.god();
  for (let i = 0; i < LADDER.length; i++) {
    A.gumps.length = 0;
    w.holoGump(A.m);
    A.gump('h' + i);
    w.run(9000);
    const D = [...w.duels.values()][0],
      o = w.mobs.get(D.mob);
    assert.ok(o, LADDER[i][1]);
    w.damage(o, 9999, A.m, 'melee');
    w.run(5000);
    assert.equal(w.duels.size, 0);
  }
  assert.equal(A.m.sim, 8);
  assert.equal(
    w.bankCredits(A.m),
    LADDER.reduce((s, q) => s + q[3], 0),
  );
  assert.ok(w.find(A.m, 'pchip'));
  assert.ok(![...w.mobs.values()].some((o) => o.holo) && ![...w.items.values()].some((i) => i.t === 'corpse'));
  // e senza far niente si perde, ma non si muore
  A.m.hits = A.m.maxHits;
  A.gumps.length = 0;
  w.holoGump(A.m);
  A.gump('h2');
  w.run(1000);
  assert.ok(w.inHall(A.m));
  w.run(250000);
  assert.equal(A.m.dead || 0, 0);
  assert.ok(!w.inHall(A.m));
  assert.deepEqual(w.errors, []);
});
