// Dopo la trama: operazioni nei sotterranei da soli e in gruppo, e le conseguenze dei tre finali.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot } from './helpers.js';
import { OPS, AFTER, PATRON } from '../public/shared/ops.js';
import { MOBS } from '../public/shared/mobs.js';
import { DUNGEONS } from '../public/shared/map.js';
import { HEROES, STORY } from '../public/shared/lore.js';

const party = (w, ...L) => {
  w.parties = [{ ids: L.map((b) => b.m.id) }];
};
const ending = (w, m, e) => {
  m.story = { i: STORY.length, end: e, on: 1 };
  w.fateC = null;
};
// svolge l'operazione abbattendo tutto ciò che compare
const play = (w, O, L) => {
  const kill = () => {
    for (const i of [...O.mobs]) if (i !== O.bid && w.mobs.has(i)) w.damage(w.mobs.get(i), 9999, L[0].m, 'melee');
  };
  for (const p of [...O.pts]) {
    for (const b of L) b.at(p.x + 1, p.y);
    w.run(1500);
    kill();
    w.run(8000);
  }
  assert.equal(O.step, 1, 'nodi spenti');
  for (const b of L) b.at(O.pts[0].x, O.pts[0].y);
  w.run(1500);
  assert.equal(O.mobs.size, O.need);
  kill();
  w.run(1500);
  assert.equal(O.step, 2, 'squadra eliminata');
  for (const b of L) b.at(O.pts[0].x, O.pts[0].y);
  w.run(1500);
  return w.mobs.get(O.bid);
};

test('dati: ogni sotterraneo ha la sua operazione, con un capo che esiste, e ogni finale ha i suoi testi', () => {
  assert.deepEqual(OPS.map((o) => o.d).sort(), DUNGEONS.map((d) => d.id).sort());
  for (const o of OPS) assert.ok(MOBS[o.boss[0]], o.n);
  for (const e of ['wake', 'free', 'sell']) {
    assert.deepEqual(Object.keys(AFTER[e].hero).sort(), Object.keys(HEROES).sort());
    assert.ok(AFTER[e].crowd.length > 2 && AFTER[e].air.length > 2 && PATRON[e].length === 3);
  }
});

test('operazioni: ogni sotterraneo dall’inizio alla fine, da soli', () => {
  const w = makeWorld();
  w.quiet();
  const A = new Bot(w, 'Sola');
  A.god();
  for (const o of OPS) {
    A.at(1845, 1160);
    A.m.hits = A.m.maxHits = 1e6;
    const O = w.opStart(A.m, o);
    assert.equal(O.pts.length, 3, o.n);
    for (const p of O.pts) assert.equal(w.map.levelAt(p.x, p.y)?.d.id, o.d);
    w.run(1100);
    assert.deepEqual(A.last('job').to, [DUNGEONS.find((d) => d.id === o.d).ex, DUNGEONS.find((d) => d.id === o.d).ey]);
    const b = play(w, O, [A]);
    assert.equal(b?.name, o.boss[1]);
    const cr = w.credits(A.m);
    w.damage(b, 99999, A.m, 'melee');
    w.run(1500);
    assert.equal(A.m.ctr, null);
    assert.ok(w.credits(A.m) - cr >= 500 + o.lv * 650, o.n);
    assert.equal(w.ops.size, 0);
    assert.ok(![...w.mobs.values()].some((m) => m.op) && ![...w.items.values()].some((i) => i.t === 'opnode'));
  }
  assert.equal(A.m.opN, OPS.length);
  assert.deepEqual(w.errors, []);
});

test('operazioni in gruppo: nemici e paga crescono, chi è altrove non incassa, chi lascia non ferma gli altri', () => {
  const w = makeWorld();
  w.quiet();
  const L = ['Ada', 'Bea', 'Cira', 'Dora'].map((n) => new Bot(w, n)),
    [A, B, C, D] = L;
  for (const b of L) {
    b.god();
    b.m.hits = b.m.maxHits = 1e6;
  }
  party(w, ...L);
  w.bountyBoard(A.m);
  const g = A.gump('o0');
  assert.ok(g.el.some((e) => /Operazioni/.test(e.x)));
  w.run(100);
  A.gump('go');
  const O = [...w.ops.values()][0];
  assert.equal(O.size, 4);
  assert.ok(L.every((b) => b.m.ctr.op === O.id));
  assert.ok(O.need === 3 && w.opScale(O, 5) === 12);
  w.endJob(D.m, 0);
  assert.equal(O.who.length, 3);
  w.disconnect(D.s);
  const b = play(w, O, [A, B]);
  C.at(1845, 1160);
  const cr = [A, B, C].map((q) => w.credits(q.m));
  w.damage(b, 99999, A.m, 'melee');
  w.run(1500);
  assert.ok(w.credits(A.m) > cr[0] + 1000 && w.credits(B.m) > cr[1] + 1000);
  assert.equal(w.credits(C.m), cr[2]);
  assert.equal(C.m.ctr, null);
  assert.deepEqual(w.errors, []);
});

test('operazioni: il tempo scade, e un riavvio del server le chiude senza lasciare incarichi appesi', () => {
  const w = makeWorld();
  w.quiet();
  const A = new Bot(w, 'Lenta');
  const O = w.opStart(A.m, OPS[0]);
  O.end = w.now + 2000;
  w.run(4000);
  assert.equal(A.m.ctr, null);
  assert.ok(A.said(/Tempo scaduto/));
  w.opStart(A.m, OPS[1]);
  const w2 = makeWorld();
  w2.load(JSON.parse(JSON.stringify(w.toJSON())));
  const s = w2.connect(() => {});
  w2.accountReady(s, 'Lenta', false);
  w2.recv(s, { t: 'play', id: A.m.id });
  w2.run(500);
  assert.equal(w2.players.get(A.m.id).ctr, null);
  assert.deepEqual([...w.errors, ...w2.errors], []);
});

test('finali: chi ha liberato MADRE, chi l’ha venduta, chi ha riaperto il cielo', () => {
  const w = makeWorld();
  w.quiet();
  const F = new Bot(w, 'Libera'),
    S = new Bot(w, 'Socio'),
    C = new Bot(w, 'Cielo');
  assert.equal(w.endOf(F.m), null);
  ending(w, F.m, 'free');
  ending(w, S.m, 'sell');
  ending(w, C.m, 'wake');
  assert.equal(w.fate().top, null, 'uno pari: non prevale nessuno');
  // libera: distributore e droni
  const FOOD = ['noodles', 'pizza', 'ration', 'beer'],
    food = () => FOOD.reduce((n, t) => n + w.count(F.m, t), 0),
    n = food();
  w.vending(F.m);
  assert.equal(food(), n + 1);
  F.gumps.length = 0;
  w.vending(F.m);
  w.run(50);
  assert.equal(F.gumps.at(-1).key, 'vend', 'il secondo giro si paga');
  F.m.yg = S.m.yg = 0;
  const o = w.spawnMob('turretbot', F.m.x + 3, F.m.y);
  assert.equal(w.hostile(o, F.m), false);
  assert.equal(w.hostile(o, S.m), true);
  o.combatant = F.m.id;
  assert.equal(w.hostile(o, F.m), true, 'se lo attacchi risponde');
  // socio: un dividendo al giorno
  w.run(6000);
  assert.equal(w.bankCredits(S.m), 300);
  w.run(12000);
  assert.equal(w.bankCredits(S.m), 300);
  S.m.divD = 'ieri';
  w.run(6000);
  assert.equal(w.bankCredits(S.m), 600);
  // cielo: ricarica più svelta di notte all'aperto
  C.at(400, 300);
  C.m.med = 1;
  w.rain = false;
  w.daylight = () => 0.1;
  const v = w.manaMs(C.m);
  w.daylight = () => 0.9;
  assert.ok(v < w.manaMs(C.m));
  assert.equal(C.last('end').k ?? null, null, 'il client lo sa dal prossimo accesso');
  // la maggioranza dà il tono agli altoparlanti
  const E = new Bot(w, 'Altro cielo');
  ending(w, E.m, 'wake');
  assert.equal(w.fate().top, 'wake');
  w.spkT = 0;
  w.run(6000);
  assert.ok(F.log.some((m) => m.t === 'say' && m.n === 'Altoparlanti' && AFTER.wake.air.includes(m.x)));
  w.diary(F.m);
  assert.ok(F.gump('').el.some((e) => /Prevale: il cielo riaperto/.test(e.x)));
  assert.deepEqual(w.errors, []);
});
