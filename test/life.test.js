// La vita del mondo: auto e carcasse, gente per strada, tattica dei nemici, incarichi, gruppi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot, clearing, genWorld } from './helpers.js';
import { MAP_W, dist, cheb } from '../public/shared/const.js';
import { S, STATICS, CITIES } from '../public/shared/map.js';
import { ITEMS } from '../public/shared/items.js';

const m = genWorld();

test('auto e carcasse: ingombro intero, giro libero, niente sopra porte e persone', () => {
  assert.ok(m.cars.size > 1500, `auto ${m.cars.size}`); const own = new Map();
  for (const c of m.cars.values()) for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) { const k = (c.y + y) * MAP_W + c.x + x, s = m.stat[k]; assert.ok(!own.has(k)); own.set(k, c); assert.ok([S.wreck, S.wreckb, S.car, S.carb].includes(s), STATICS[s]?.key); assert.ok(m.blocked(c.x + x, c.y + y)); assert.equal(m.carAt(c.x + x, c.y + y), c); }
  for (const d of m.doors) for (const y of [0, 1]) assert.ok(!own.has((d.y + y) * MAP_W + d.x), 'porta ostruita'); for (const n of m.npcs) assert.ok(!own.has(n.y * MAP_W + n.x) || n.v === 'patrol' || n.v === 'wanderhealer', n.v);
  const c = [...m.cars.values()][0]; let free = 0; for (let x = -1; x <= c.w; x++) for (const y of [-1, c.h]) if (!m.blocked(c.x + x, c.y + y)) free++; assert.ok(free > 0);
});

test('i cittadini hanno da fare: vanno in giro, si siedono, parlano, scappano dagli spari', () => {
  const w = makeWorld(), b = new Bot(w, 'Osservatore', { admin: true }), c = CITIES[0]; b.m.gm = 1; b.at(c.plaza.x + 9, c.plaza.y + 14); const L = [...w.mobs.values()].filter((o) => o.tp === 'npc' && !o.vendor && o.city === 0), P = new Map(L.map((o) => [o.id, [o.x, o.y]])), did = new Set();
  for (let i = 0; i < 150; i++) { w.run(1000); for (const o of L) if (o.job && !o.job.go) did.add(o.job.k); else if (o.talk) did.add('talk'); }
  assert.ok(did.size >= 5, [...did].join()); assert.ok(L.filter((o) => cheb(o.x, o.y, ...P.get(o.id)) > 6).length > 12); for (const o of L) assert.ok(!w.map.blocked(o.x, o.y));
  const o = L.find((q) => w.active.has(q.id) && !w.map.b(q.x, q.y)); w.lastNoise = null; b.at(o.x + 1, o.y); w.snd(b.m, 'g_assault', 20); assert.ok([...w.mobsNear(b.m.x, b.m.y, 9)].some((q) => q.flee > w.now || q.nextMove > w.now + 2000)); w.run(20000); assert.deepEqual(w.errors, []);
});

test('i nemici si avvisano, accerchiano, tengono la distanza e cercano chi si nasconde', () => {
  const w = makeWorld(), b = new Bot(w, 'Preda'); w.quiet(); const [x, y] = clearing(w, 1330, 800, 20); b.god(60, 100); b.m.maxHits = b.m.hits = 9000; b.at(x, y);
  const L = ['orc', 'orc', 'orc', 'orccap'].map((t, i) => w.spawnMob(t, x + 9, y - 2 + i)); w.run(9000); assert.ok(L.every((o) => o.combatant === b.m.id), 'tutti in allarme'); assert.ok(L.filter((o) => dist(o, b.m) === 1).length >= 3, 'accerchiato'); assert.equal(new Set(L.map((o) => `${o.x},${o.y}`)).size, 4);
  for (const o of L) w.removeMob(o); const g = w.spawnMob('gunner', x + 2, y); w.run(9000); assert.ok(dist(g, b.m) >= 3, `distanza ${dist(g, b.m)}`); b.m.hidden = 1; w.mobChanged(b.m); w.run(1200); assert.equal(g.combatant, 0); assert.ok(g.lure, 'cerca'); b.m.hidden = 0; w.run(7000); assert.equal(g.combatant, b.m.id);
  w.removeMob(g); const h = w.spawnMob('orc', x + 3, y), f = w.spawnMob('orccap', x + 12, y); f.nextMove = w.now + 3000; h.combatant = b.m.id; h.hits = 5; h.skills.wrestling = 0; b.m.war = 0; b.m.combatant = 0; w.run(1300); assert.ok(h.flee > w.now, 'ritirata'); let came = false; for (let i = 0; i < 60 && !came; i++) { w.run(250); came = f.combatant === b.m.id; } assert.ok(came, 'il compagno accorre'); assert.deepEqual(w.errors, []);
});

test('incarichi: caccia, nido, consegna e fornitura si accettano, avanzano e pagano', () => {
  const w = makeWorld(), b = new Bot(w, 'Mercenaria'), c = CITIES[0], base = () => b.at(c.plaza.x + 9, c.plaza.y + 3); b.god(90, 100); b.m.maxHits = b.m.hits = 9000; b.m.gm = 1; let n = 0;
  for (const kind of ['hunt', 'nest', 'run', 'need']) {
    base(); let o; for (let i = 0; i < 60 && !o; i++) { b.m.offers = null; o = w.offers(b.m, c).find((q) => q.k === kind); } assert.ok(o, kind); if (kind !== 'run') assert.ok(!w.tileBlocked(...o.to), kind); w.bountyBoard(b.m); assert.ok(b.gump('t' + b.m.offers.l.indexOf(o))); assert.equal(b.m.ctr.k, kind); const cr = w.credits(b.m), pay = b.m.ctr.pay; w.run(1200); assert.equal(b.last('job').n, o.n);
    if (kind === 'hunt') { b.at(...o.to); for (let i = 0; i < o.need; i++) { const q = w.spawnMob(o.tp, b.m.x + 1, b.m.y); w.damage(q, 9999, b.m, 'x'); } } else if (kind === 'nest') { b.at(...o.to); w.run(2500); const L = b.m.ctr.mobs.map((i) => w.mobs.get(i)); assert.equal(L.length, o.need); assert.ok(L.some((q) => q.boss)); for (const q of L) w.damage(q, 9999, b.m, 'x'); } else if (kind === 'run') { assert.ok(w.find(b.m, 'parcel')); b.at(o.to[0], o.to[1] + 2); w.run(3000); assert.ok(!w.find(b.m, 'parcel')); } else { w.give(b.m, o.it, o.need); base(); w.run(1200); w.bountyBoard(b.m); b.gump('give'); }
    w.run(200); assert.equal(b.m.ctr, null, kind); assert.equal(b.m.ctrN, ++n); assert.ok(w.credits(b.m) >= cr + pay, `${kind}: ${w.credits(b.m) - cr} su ${pay}`);
  }
  base(); b.m.offers = null; w.bountyBoard(b.m); b.gump('t0'); assert.ok(b.m.ctr); const d = new Bot(makeWorld(), 'Altra').w; d.fromJSON?.(JSON.parse(JSON.stringify(w.toJSON()))); w.bountyBoard(b.m); b.gump('drop'); assert.equal(b.m.ctr, null); assert.deepEqual(w.errors, []);
});

test('gruppo e «prendi tutto»', () => {
  const w = makeWorld(), a = new Bot(w, 'Ada'), b = new Bot(w, 'Bea'), [x, y] = clearing(w, 1330, 800, 10); w.quiet(); a.god(90, 100); a.at(x, y); b.at(x + 1, y); a.send({ t: 'party' }); a.gump('inv'); assert.ok(a.target({ mob: b.m.id })); b.gump('ok'); w.run(1600); assert.equal(a.last('pty').l[0][1], 'Bea'); a.send({ t: 'say', x: '/p ci sei?' }); assert.ok(b.said(/\[Gruppo\] Ada: ci sei\?/) || (w.run(100), b.said(/\[Gruppo\] Ada: ci sei\?/)));
  b.m.ctr = { k: 'hunt', n: 'Caccia', x: '', tp: 'orc', need: 2, have: 0, to: [x, y], pay: 50, lv: 1 }; const o = w.spawnMob('orc', x, y + 1); w.damage(o, 9999, a.m, 'x'); w.run(100); assert.equal(b.m.ctr.have, 1, 'avanza anche il compagno');
  const k = [...w.itemsNear(x, y, 3)].find((i) => i.t === 'corpse'); w.putIn(w.item('ammo', { n: 7 }), k); const n = k.items.length; a.send({ t: 'use', id: k.id }); w.run(50); assert.equal(a.last('open').out, 1); a.send({ t: 'lootall', id: k.id }); w.run(50); assert.equal(k.items.length, 0); assert.ok(n > 0 && w.find(a.m, 'ammo')); b.send({ t: 'party' }); b.gump('out'); w.run(1600); assert.deepEqual(a.last('pty').l, []); assert.ok(ITEMS.parcel); assert.deepEqual(w.errors, []);
});
