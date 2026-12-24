// Il mondo grande: misure, raggiungibilità, zone che dormono, conversione dei salvataggi vecchi.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { makeWorld, Bot, genWorld } from './helpers.js';
import { MAP_W, MAP_H, OVER_W } from '../public/shared/const.js';
import { G, S, GBLOCK, CITIES, DUNGEONS, isWater, MAP_VER } from '../public/shared/map.js';

const m = genWorld();

test('il continente è almeno dieci volte quello della versione 1.0', () => {
  let land = 0, walk = 0; for (let y = 0; y < MAP_H; y++) for (let x = 0; x < OVER_W; x++) { const g = m.ground[y * MAP_W + x]; if (isWater(g)) continue; land++; if (!m.blocked(x, y)) walk++; }
  assert.ok(land >= 339270 * 10, `terraferma ${land}`); assert.ok(walk >= 291078 * 10, `calpestabili ${walk}`);
});

test('città, sotterranei, pedane e capsule si raggiungono a piedi', () => {
  const seen = new Uint8Array(MAP_W * MAP_H), q = new Int32Array(MAP_W * MAP_H); let h = 0, e = 0; const add = (i) => { if (!seen[i]) { seen[i] = 1; q[e++] = i; } }; add((CITIES[0].plaza.y + 14) * MAP_W + CITIES[0].plaza.x + 9);
  while (h < e) { const i = q[h++], t = m.tele.get(i); if (t) add(t.y * MAP_W + t.x); for (const d of [1, -1, MAP_W, -MAP_W]) if (!seen[i + d] && !m.blocked((i + d) % MAP_W, Math.floor((i + d) / MAP_W))) add(i + d); }
  const ok = (x, y) => seen[y * MAP_W + x]; for (const c of CITIES) assert.ok(ok(c.plaza.x + 9, c.plaza.y + 14), c.n); for (const d of DUNGEONS) { assert.ok(ok(d.ex, d.ey + 2), d.n); for (const l of m.levels) if (l.d === d) assert.ok(ok(l.up[0], l.up[1] + 1), `${d.n} ${l.lv}`); }
  for (const [x, y] of m.pads) assert.ok(ok(x, y + 1), `pedana ${x},${y}`); for (const d of m.doors) assert.ok(ok(d.x, d.y), `porta ${d.x},${d.y}`); const cl = m.pois.filter((p) => p.t === 'clinic'); assert.ok(cl.length >= 25); for (const p of cl) assert.ok(ok(p.x, p.y), `capsula ${p.x},${p.y}`);
  for (const c of m.chests) assert.ok(!m.blocked(c.x, c.y), `forziere murato ${c.x},${c.y}`);
});

test('la generazione è identica a ogni esecuzione', () => {
  const n = genWorld(), h = (a) => { let k = 0; for (let i = 0; i < a.length; i += 7) k = (Math.imul(k, 31) + a[i]) | 0; return k; }; assert.equal(h(m.ground), h(n.ground)); assert.equal(h(m.stat), h(n.stat)); assert.equal(m.npcs.length, n.npcs.length); assert.ok(GBLOCK[G.DEEP] && S.pad);
});

test('le zone vivono solo vicino ai giocatori', () => {
  const w = makeWorld(), wild = () => [...w.mobs.values()].filter((q) => !q.pl && !q.npc && !q.veh).length; assert.equal(wild(), 0, 'nessuno in giro, nessuna creatura'); const b = new Bot(w, 'Esploratore'); b.god(); b.m.gm = 1; b.at(2060, 1300); w.run(1500); const a = wild(); assert.ok(a > 10 && a < 400, `creature ${a}`); assert.ok([...w.items.values()].some((i) => i.ns && i.gnd && i.t !== 'door' && i.t !== 'chest'), 'materiali a terra');
  const far = [...w.mobs.values()].filter((q) => !q.pl && !q.npc && !q.veh).map((q) => q.id); b.at(700, 1600); w.run(1500); assert.ok(wild() > a * 0.5); w.run(6 * 60000); assert.ok(far.filter((id) => w.mobs.has(id)).length < far.length * 0.1, 'le zone lontane si svuotano'); assert.ok(wild() < 400); assert.deepEqual(w.errors, []);
});

test('un salvataggio della versione 1.0 si converte senza perdere nulla', () => {
  const w = makeWorld(); w.load(JSON.parse(fs.readFileSync(new URL('./fixtures/salvataggio-v1.json', import.meta.url), 'utf8'))); w.run(200); assert.deepEqual(w.errors, []); const v = [...w.players.values()].find((p) => p.name === 'Veterano'), a = [...w.players.values()].find((p) => p.name === 'Assassina');
  assert.equal(w.map.cityAt(v.x, v.y)?.n, 'Cromia'); assert.equal(w.map.cityAt(a.x, a.y)?.id, 4, 'chi è ricercato va al Covo'); assert.ok(!w.map.blocked(v.x, v.y)); assert.equal(w.houses.size, 0); const bank = [...w.deep(w.items.get(v.bank))], n = (t) => bank.filter((i) => i.t === t).reduce((q, i) => q + i.n, 0);
  assert.equal(bank.find((i) => i.t === 'housedeed')?.ht, 'small'); assert.equal(n('ingot'), 250); assert.equal(n('gem'), 9); assert.ok(n('credit') >= 5000 + 1200, `crediti ${n('credit')}`); assert.ok(w.find(v, 'katana')); let q = null; const s = w.connect((l) => { q = l; }); w.accountReady(s, 'solo', false); w.recv(s, { t: 'play', id: v.id }); w.run(200); assert.equal(w.pets(v).length, 1, 'il drone torna'); assert.ok(q); assert.equal(w.toJSON().map, MAP_VER);
  const w2 = makeWorld(); w2.load(JSON.parse(JSON.stringify(w.toJSON()))); const v2 = [...w2.players.values()].find((p) => p.name === 'Veterano'); assert.deepEqual([v2.x, v2.y], [v.x, v.y], 'la conversione avviene una volta sola');
});

test('gli oggetti speciali e i droni con i vecchi nomi si aggiornano al caricamento', () => {
  const w = makeWorld(), b = new Bot(w, 'Collezionista'); b.god(); const k = w.item('katana', { mg: { d: 3 }, idd: 1, of: 'di Forza' }), c = w.item('cmp_torso', { mg: { a: 5 }, idd: 0, ofn: 'di Invulnerabilità' }); w.giveItem(b.m, k); w.giveItem(b.m, c);
  const d = w.spawnMob('wolf', b.m.x + 1, b.m.y); Object.assign(d, { owner: b.m.id, tamed: 1, name: 'un lupo di latta' }); const e = w.spawnMob('wolf', b.m.x + 2, b.m.y); Object.assign(e, { owner: b.m.id, tamed: 1, name: 'Fido' });
  const w2 = makeWorld(); w2.load(JSON.parse(JSON.stringify(w.toJSON()))); const all = [...w2.items.values()]; assert.ok(all.some((i) => i.t === 'katana' && i.of === 'di grado militare')); assert.ok(all.some((i) => i.t === 'cmp_torso' && i.ofn === 'serie Omega')); const n = [...w2.mobs.values(), ...w2.limbo.values()].filter((m) => m.tp === 'wolf' && m.owner).map((m) => m.name); assert.ok(n.includes('un lupo sintetico') && n.includes('Fido'), n.join());
});
