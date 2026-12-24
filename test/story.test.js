// La trama, le memorie, gli eventi del mondo e le notizie; e la vita minuta disegnata dal client.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot } from './helpers.js';
import { cheb } from '../public/shared/const.js';
import { HEROES, VOICES, STORY, ENDS, MEMORIES } from '../public/shared/lore.js';
import { BANK } from '../public/js/bank.js';
import { Sound } from '../public/js/audio.js';
import { Life } from '../public/js/life.js';

const clean = (w) => assert.deepEqual(w.errors, []);
const near = (b, o) => { b.at(o.x, o.y + 1); if (cheb(b.m.x, b.m.y, o.x, o.y) > 3) b.at(o.x + 1, o.y); };
const hero = (w, n) => { const b = new Bot(w, n); b.god(90, 100); b.m.maxHits = b.m.hits = 9000; b.m.gm = 1; return b; };
const slay = (w, b, ids) => { for (const id of ids || []) { const o = w.mobs.get(id); if (o) w.damage(o, 99999, b.m, 'x'); } };
// porta avanti la trama un passo alla volta, come farebbe un giocatore
function play(w, b, end, stop = 99) {
  let guard = 0; while (w.stage(b.m) && b.m.story.i < stop && guard++ < 60) {
    const S = w.stage(b.m), i = b.m.story.i; if (S.t === 'talk') { const o = w.heroes[S.h]; near(b, o); b.send({ t: 'use', id: o.id }); w.run(100); } else if (S.t === 'radio' || S.t === 'choice') w.run(2500);
    else { const p = w.stagePoint(S, b.m); assert.ok(p, S.n); assert.ok(!w.map.blocked(p[0], p[1]), `${S.n}: punto raggiungibile`); b.at(...p); w.run(1500); slay(w, b, b.m.story.mobs); for (let k = 0; k < 30 && b.m.story.i === i; k++) w.run(1000); }
    for (let k = 0; k < 24 && b.m.story.i === i; k++) { const L = b.last('gump')?.el.find((e) => e.k === 'menu')?.l; assert.ok(L, `passo ${i}: nessun dialogo`); b.gump((S.t === 'choice' && L.find((q) => q[0] === end) || L.at(-1))[0]); w.run(60); }
    assert.equal(b.m.story.i, i + 1, `passo ${i} (${S.t} ${S.n || S.h}) bloccato`);
  }
}

test('testi: ogni passo ha chi parla, dove andare e che cosa dire', () => {
  for (const S of STORY) { if (S.h) assert.ok(HEROES[S.h] || VOICES[S.h], S.h); if (['talk', 'radio'].includes(S.t)) assert.ok(S.by || S.d.every(([x, r]) => x && Array.isArray(r)), S.n); if (S.n) assert.ok(S.x, S.n); if (['reach', 'kill'].includes(S.t)) assert.ok(S.at && S.on, S.n); }
  assert.equal(new Set(MEMORIES.map((q) => q[0])).size, MEMORIES.length, 'titoli unici'); for (const [n, x, y, t] of MEMORIES) assert.ok(x > 0 && y > 0 && t.length > 40, n); const C = STORY.find((s) => s.t === 'choice'); for (const [k] of C.c) assert.ok(ENDS[k], k);
});

test('trama: dalla prima chiamata alla scelta finale, con ognuno dei tre finali', () => {
  for (const end of Object.keys(ENDS)) {
    const w = makeWorld(), b = hero(w, 'Ascolta'); for (const k in HEROES) assert.ok(w.heroes[k], `${k} ha un posto`); w.run(26000); assert.equal(b.m.story.on, 1, 'la radio chiama da sola'); assert.ok(b.last('chapter')); assert.ok(b.last('story').to);
    play(w, b, end); assert.equal(b.m.story.end, end); assert.equal(b.m.deed, ENDS[end][0]); assert.ok(w.find(b.m, 'keytar'), 'il registratore di Iride'); assert.equal(b.last('story').n, undefined, 'nessuna tappa in sospeso'); assert.ok(w.newsL.some((q) => q.x.includes('Ascolta')), 'se ne parla'); assert.ok(w.fameOf(b.m)); assert.ok(b.last('mob')?.ti !== undefined || w.fullTitle(b.m).includes(ENDS[end][0])); clean(w);
  }
});

test('trama: si salva a metà e riprende, e chiudere un dialogo non la perde', () => {
  const w = makeWorld(), b = hero(w, 'Meta'); w.run(26000); play(w, b, 'free', 3); const s = JSON.parse(JSON.stringify(b.m.story)); assert.equal(s.i, 3); near(b, w.heroes.tazio); b.send({ t: 'use', id: w.heroes.tazio.id }); w.run(100); b.gump(''); w.run(200); assert.equal(b.m.story.i, 3); b.send({ t: 'use', id: w.heroes.tazio.id }); w.run(100); assert.equal(b.last('gump').key, 'dlg'); clean(w);
  b.m.mem = [1, 2, 9]; b.m.deed = 'Prova'; const q = makeWorld(); q.load(JSON.parse(JSON.stringify(w))); const m = [...q.players.values(), ...q.limbo.values()].find((o) => o.name === 'Meta'); assert.equal(m.story.i, 3); assert.deepEqual(m.mem, [1, 2, 9]); assert.equal(m.deed, 'Prova'); assert.equal([...q.items.values()].filter((i) => i.t === 'memory').length, MEMORIES.length, 'nessuna memoria doppia'); assert.equal([...q.mobs.values()].filter((o) => o.hero).length, Object.keys(HEROES).length);
});

test('memorie: ventiquattro schermi, tutti raggiungibili, il diario le conserva', () => {
  const w = makeWorld(), b = hero(w, 'Archivio'); assert.equal(w.mems.filter(Boolean).length, MEMORIES.length); for (const p of w.mems) { b.at(...p); w.run(50); const it = w.itemsNear(b.m.x, b.m.y, 2).find((q) => q.t === 'memory'); assert.ok(it); b.send({ t: 'use', id: it.id }); w.run(60); assert.equal(b.last('gump').key, 'mem'); b.send({ t: 'pick', id: it.id }); w.run(50); assert.ok(it.gnd, 'non si portano via'); }
  assert.equal(b.m.mem.length, MEMORIES.length); assert.ok(b.m.deed); b.send({ t: 'diary' }); w.run(60); assert.equal(b.last('gump').key, 'diary'); b.gump('mems'); w.run(60); assert.equal(b.last('gump').el.find((e) => e.k === 'list').l.length, MEMORIES.length); b.gump('r3'); w.run(60); assert.equal(b.last('gump').ti, MEMORIES[3][0]); clean(w);
});

test('eventi: ognuno parte, si conclude, paga chi ha partecipato e fa notizia', () => {
  const w = makeWorld(), b = hero(w, 'Pronto'); for (const k of ['pod', 'blackout', 'big', 'raid', 'market', 'sky']) {
    b.at(...(k === 'blackout' || k === 'market' ? [1836, 1150] : [1700, 1000])); w.run(200); const N = w.newsL?.length || 0; let ok = false; for (let i = 0; i < 12 && !ok; i++) ok = w.startEvent(k, b.m); assert.ok(ok, k); w.run(60); const E = w.ev, ev = b.last('ev'); assert.equal(ev.k, k); assert.ok(ev.n && ev.left > 0, k); assert.ok(w.newsL.length > N || w.newsL.length === 30, `${k}: notizia`); w.run(2000);
    if (k === 'pod') { const c = w.items.get(E.item); b.at(c.x + 1, c.y + 1); b.send({ t: 'use', id: c.id }); w.run(100); assert.ok(b.last('open').items.length > 3); assert.equal(b.last('ev').to, null); }
    if (['blackout', 'big', 'raid'].includes(k)) { const cr = w.credits(b.m) + w.bankCredits(b.m); for (let r = 0; r < 4 && w.ev === E; r++) { slay(w, b, [...E.mobs]); w.run(6000); } assert.notEqual(w.ev, E, `${k}: concluso`); assert.ok(w.credits(b.m) + w.bankCredits(b.m) > cr, `${k}: ricompensa`); }
    w.endEvent(0); w.run(100); assert.equal(b.last('ev').k, undefined); for (const i of E.mobs) { const o = w.mobs.get(i); if (o && !o.dead) assert.ok(o.combatant, `${k}: resta solo chi combatte`); }
  } clean(w);
});

test('regia: da soli partono dopo qualche minuto, e si possono spegnere', () => {
  const w = makeWorld({ events: true }), b = hero(w, 'Attesa'); b.at(1700, 1000); let n = 0; for (let i = 0; i < 90 && !w.ev; i++) { w.run(5000); n++; } assert.ok(w.ev, 'nessun evento in sette minuti'); assert.ok(n > 20, 'non subito'); const q = makeWorld(), c = hero(q, 'Pace'); c.at(1700, 1000); q.run(60000 * 6); assert.equal(q.ev || null, null); clean(w); clean(q);
});

test('parlato: ogni frase diventa sillabe, con voce maschile o femminile', () => {
  const S = new Sound({ sfx: 1 }), L = []; S.ctx = {}; S.one = (k, dx, dy, o) => { L.push([k, o]); return 1; }; for (const [x, f] of [['Ciao, come va?', 0], ['Guardia! Al ladro!', 1], ['…', 0], ['Hmm.', 1]]) { L.length = 0; S.spk = []; const n = S.speak({ b: { f }, id: 7 }, x, 1, 0); assert.equal(n, L.length); assert.ok(n <= 12); let t = -1; for (const [k, o] of L) { assert.equal(k, f ? 'sy_f' : 'sy_m'); assert.ok(o.i >= 0 && o.i < BANK[k].n); assert.ok(o.at > t); t = o.at; assert.ok(o.r > 0.6 && o.r < 1.7); } } S.opt.voices = false; assert.equal(S.speak({ b: { f: 0 }, id: 1 }, 'Zitto.', 0, 0), 0);
});

test('vita di strada: ogni animale nasce, si muove e si disegna senza misure impossibili', () => {
  const w = makeWorld(), pen = new Proxy({}, { get: (t, k) => (k in t ? t[k] : (...a) => { for (const v of a) if (typeof v === 'number') assert.ok(Number.isFinite(v), `${String(k)}: ${a}`); if (k === 'ellipse') assert.ok(a[2] >= 0 && a[3] >= 0, `raggio ${a}`); if (k === 'arc') assert.ok(a[2] >= 0); }), set: (t, k, v) => { t[k] = v; return true; } });
  const seen = new Set(), me = { rx: 0, ry: 0, x: 0, y: 0 }, r = { vw: 1200, vh: 800, list: [], sx: (x, y) => (x - y - me.x + me.y) * 22 + 600, sy: (x, y) => (x + y - me.x - me.y) * 11 + 400, light() {}, fx: { part() {}, burst() {} }, g: { me, map: w.map, mobs: new Map([[1, me]]), rain: false, sfx(k) { assert.ok(BANK[k], k); } } }, L = new Life(r), st = globalThis.setTimeout; globalThis.setTimeout = (f) => { f(); }; let now = 1000;
  try { for (const [x, y, sc, day] of [[1836, 1132, { city: 1, biome: 'plain', water: 99 }, 0.9], [1836, 1132, { city: 1, biome: 'plain', water: 99 }, 0.1], [1220, 700, { biome: 'forest', water: 4 }, 0.9], [700, 1300, { biome: 'sea', water: 2 }, 0.9], [2172, 990, { level: 1, water: 99 }, 0]]) { Object.assign(me, { x, y, rx: x, ry: y }); L.clear(); for (let i = 0; i < 2400; i++) { now += 50; if (i % 400 === 399) { me.rx += 3; } L.step(now, sc, day); r.list.length = 0; L.collect(now); for (const o of L.L) seen.add(o.k); for (const q of r.list) q[1].fn(pen, pen); assert.ok(L.L.length < 60); } for (let b = -12; b < 12; b++) for (let a = -12; a < 12; a++) L.street(pen, x + a, y + b, now, 0.5); } } finally { globalThis.setTimeout = st; }
  assert.deepEqual([...seen].sort(), ['fish', 'flk', 'fly', 'pig', 'post', 'rat']);
});
