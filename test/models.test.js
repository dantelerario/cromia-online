// Ogni creatura, ogni oggetto indossabile e ogni animazione devono produrre modelli validi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { MOBS } from '../public/shared/mobs.js';
import { ITEMS } from '../public/shared/items.js';
import { humanMesh, humanSpec } from '../public/js/people.js';
import { beastMesh, beastBones, kindOf, BEAST } from '../public/js/beasts.js';
import { pose, humanBones, KEYS, GESTURES } from '../public/js/rig.js';
import { DEATHS } from '../public/js/moves.js';
import { itemSolid } from '../public/js/solid.js';

const finite = (a) => { for (let i = 0; i < a.length; i++) if (!Number.isFinite(a[i])) return false; return true; };
const valid = (m, n) => { assert.ok(m.n > 0 && m.n % 3 === 0, `${n}: modello vuoto`); assert.ok(m.n / 3 < 14000, `${n}: troppi triangoli (${m.n / 3})`); const f = new Float32Array(m.buf), u = new Uint8Array(m.buf); for (let i = 0; i < m.n; i++) { for (let k = 0; k < 3; k++) assert.ok(Math.abs(f[i * 8 + k]) < 4, `${n}: vertice fuori misura`); assert.ok(u[i * 32 + 24] < 32 && u[i * 32 + 25] < 32, `${n}: osso inesistente`); } };
const MAN = { r: 'human', f: 0, sk: 0xd8a080, hr: 1, hc: 0x4a3020, bd: 0 }, ANIMS = ['stand', 'look', 'wrist', 'walk', 'run', 'war', 'ride', 'rideM', 'shoot', 'cast', 'hit', 'die', ...Object.keys(KEYS), ...GESTURES];

test('creature: un modello per ciascuna, tutte le animazioni', () => {
  for (const id in MOBS) { const b = MOBS[id].body; if (b.r === 'human') continue; if (b.v) assert.ok(BEAST[b.v], `${id}: variante ${b.v} sconosciuta`); assert.ok(BEAST[kindOf(b)]); valid(beastMesh(b), id); for (const a of ['stand', 'walk', 'run', 'war', 'atk', 'atk2', 'shoot', 'cast', 'hit', 'hitl', 'hith', 'roar', 'sniff', 'dodge', ...DEATHS]) for (const t of [0, 0.3, 0.55, 0.999]) assert.ok(finite(beastBones(b, a, t, { now: 5000 * t + 77, id: 5, v: 3, turn: 0.4 }).m), `${id} ${a} ${t}`); }
});
test('persone: capelli, barbe, ogni oggetto indossabile e ogni posa', () => {
  for (let f = 0; f < 2; f++) { for (let hr = 0; hr < 8; hr++) valid(humanMesh({ ...MAN, f, hr }, humanSpec({}, [])), `capelli ${hr}`); valid(humanMesh({ ...MAN, f, ghost: 1 }, humanSpec({ ghost: 1 }, [])), 'fantasma'); } for (let bd = 1; bd < 4; bd++) valid(humanMesh({ ...MAN, bd }, humanSpec({}, [])), `barba ${bd}`);
  for (const T of Object.values(ITEMS)) { if (!T.ly || T.ly === 'pack') continue; const q = [[T.ly, T.id, T.h || 0x888888, 1, 0]], sp = humanSpec({}, q); for (const f of [0, 1]) valid(humanMesh({ ...MAN, f }, sp), T.id); for (const a of T.ly === 'rh' || T.ly === 'lh' ? ANIMS : ['walk']) for (const t of [0, 0.34, 0.6, 1]) assert.ok(finite(humanBones(pose(a, t, sp.k), sp.k).m), `${T.id} ${a} ${t}`); }
});
test('oggetti: icona e modello a terra per ciascuno, vestiti compresi', () => {
  for (const T of Object.values(ITEMS)) { if (!T.g || ['bankbox', 'corpse', 'door', 'field'].includes(T.id)) continue; for (const ico of [true, false]) valid(itemSolid(T.g, T.h || 0x888888, 3, ico, T.id), `${T.id} ${ico ? 'icona' : 'a terra'}`); }
});

test('edifici e auto: modelli completi, in scala con una persona alta due unità', async () => {
  const { buildingMesh, carMesh, floorsOf, FLOOR, DOOR } = await import('../public/js/city.js'), { bakeData } = await import('../public/js/stage.js'), { genWorld } = await import('../public/shared/map.js'), m = genWorld(), seen = new Set();
  assert.ok(DOOR > 2.2 && FLOOR > DOOR + 0.4); const fin = (q, n) => { assert.ok(q && q.n > 60, n); const f = new Float32Array(q.buf); for (let i = 0; i < q.n; i++) for (let k = 0; k < 3; k++) assert.ok(Number.isFinite(f[i * 8 + k]), n); assert.ok(q.box.every(Number.isFinite) && q.zs > 0, n); };
  for (const b of m.buildings) { if (!b) continue; const k = `${b.st}${b.tower ? 't' + (b.seed % 4) : b.type}`; if (seen.has(k)) continue; seen.add(k); const q = buildingMesh(b); fin(q, k); assert.ok(q.box[3] - q.box[2] > floorsOf(b) * FLOOR * 0.8, k); } assert.ok(seen.size > 20);
  globalThis.ImageData = globalThis.ImageData || class { constructor(w, h) { this.width = w; this.height = h; this.data = new Uint8ClampedArray(w * h * 4); } };
  for (let v = 0; v < 8; v++) for (let d = 0; d < 4; d++) for (const [w, f] of [[0, 0], [1, 0], [0, 1]]) { const q = carMesh(v, d, w, f); fin(q, `auto ${v}${d}${w}${f}`); if (d === 0) { const P = bakeData(q); assert.ok(P.hit.some(Boolean) && P.a.length === P.w * P.h * 4); } }
});
