// Il suono si calcola tutto in codice: qui si controlla che ogni nome usato dal gioco esista e che niente sia muto, rotto o distorto.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { BANK, render } from '../public/js/bank.js';
import { BEDS, renderBed } from '../public/js/bankfx.js';
import { layers } from '../public/js/audio.js';
import { TRACKS } from '../public/js/tracks.js';
import { parse, Deck } from '../public/js/music.js';
import { biome, musicFor, bedsFor, shotsFor, roomFor, surface, GAIT } from '../public/js/ambience.js';
import { strike, shotSound, material, bulletHit, castSound } from '../public/shared/sounds.js';
import { CITIES, DUNGEONS, G } from '../public/shared/atlas.js';
import { ITEMS } from '../public/shared/items.js';
import { MOBS } from '../public/shared/mobs.js';
import { CRAFTS } from '../public/shared/craft.js';

const has = (k) => assert.ok(layers(k).length > 0 && layers(k).every((q) => BANK[q]), `suono sconosciuto: ${k}`);
test('effetti: ogni variante ha un segnale pulito', () => {
  for (const k in BANK) { const d = render(k, BANK[k].n - 1); let p = 0, s = 0; for (const v of d) { assert.ok(Number.isFinite(v), k); p = Math.max(p, Math.abs(v)); s += v; } assert.ok(p > 0.004 && p <= 1, `${k}: picco ${p}`); assert.ok(Math.abs(s / d.length) < 0.01, `${k}: continua`); assert.ok(Math.abs(d[d.length - 1]) < 0.01, `${k}: finisce di colpo`); }
});
test('effetti: nomi usati da armi, creature, mestieri e motore', () => {
  for (const id in ITEMS) if (ITEMS[id].wp) { if (ITEMS[id].wp.ammo) has(shotSound(id)); else { const [a, b] = strike(id); has('sw_' + a); for (const m of ['flesh', 'armor', 'metal', 'energy', 'slime', 'stone']) assert.equal(layers(`h_${b}_${m}`).length, 2, `${id} su ${m}`); } }
  for (const tp in MOBS) { const [a, b] = strike(0, tp), m = material(tp); has('sw_' + a); has(`h_${b}_${m}`); has(bulletHit(m)); has(shotSound(0, tp)); has('mob_' + MOBS[tp].snd); has('die_' + MOBS[tp].snd); assert.ok(GAIT[MOBS[tp].body.r] || ['drone', 'eye', 'wisp', 'bladeswarm', 'tesla', 'bike', 'holo', 'gunship', 'jet', 'aicore', 'veh', 'reaper', 'tentacle', 'serpent', 'swim'].includes(MOBS[tp].body.r), tp); }
  for (const c in CRAFTS) has(CRAFTS[c].snd); for (let c = 1; c <= 8; c++) has(castSound(c)); for (const k in G) has('st_' + surface({ g: () => G[k] }, 0, 0));
  const src = ['scavenge', 'murder', 'thieves', 'hunters', 'actions', 'ai', 'brain', 'citizens', 'combat', 'contracts', 'events', 'housing', 'magic', 'npc', 'party', 'story', 'world', 'sea', 'social', 'trades', 'wild', 'vehicles', 'moves', 'classic', 'swarm'].map((f) => fs.readFileSync(new URL(`../public/shared/engine/${f}.js`, import.meta.url), 'utf8')).join('\n'), cl = ['game', 'life', 'render', 'ui', 'main', 'drive', 'classicui'].map((f) => fs.readFileSync(new URL(`../public/js/${f}.js`, import.meta.url), 'utf8')).join('\n');
  for (const [, k] of src.matchAll(/\bsnd\([^,()]+(?:\{[^}]*\})?, '([a-z_0-9A-Z]+)'(?! \+)/g)) has(k); for (const [, k] of src.matchAll(/bolt\('\w+', '(\w+)'/g)) has(k); for (const [, k] of cl.matchAll(/(?:sfx|\.fx)\('([a-z_0-9]+)'(?! \+)/g)) has(k);
});
test('sottofondi: si chiudono ad anello senza scatti', () => { for (const k in BEDS) { const { d } = renderBed(k); let p = 0, j = 0; for (let i = 1; i < d.length; i++) { assert.ok(Number.isFinite(d[i]), k); p = Math.max(p, Math.abs(d[i])); j = Math.max(j, Math.abs(d[i] - d[i - 1])); } assert.ok(p > 0.01 && p < 0.9, `${k}: ${p}`); assert.ok(Math.abs(d[0] - d[d.length - 1]) <= j * 1.5 + 0.01, `${k}: scatto`); } });
test('brani: accordi, melodie, timbri e giri completi', () => {
  for (const k in TRACKS) {
    const T = parse(TRACKS[k]), n = T.prog.length * 16; for (const c of T.chords) assert.ok(c.length === 4 && c.every(Number.isFinite), k); if (k !== 'dungeon') assert.equal(T.L.len, n, `${k}: melodia`); if (T.C) assert.equal(T.C.len, n, `${k}: controcanto`);
    for (const [q, m, l] of [...T.L.n, ...(T.C?.n || [])]) assert.ok(Number.isFinite(m) && l > 0 && q < n, k); for (const p of [T.kick, T.snare, T.clap, T.hat, ...Object.values(T.perc || {})]) if (p) assert.equal(p.length, 16, k); for (const v of [T.lv, T.av, T.pv, ...Object.keys(T.perc || {})]) if (v) assert.equal(typeof Deck.prototype[v], 'function', `${k}: ${v}`);
  }
});
test('ambienti: ogni luogo ha brano, sottofondo, suoni sparsi e riverbero', () => {
  const ok = (sc, n) => { for (const st of [{}, { fight: 'orc' }, { fight: 'dragon' }, { fight: 'thug' }, { fight: 'pl' }, { dead: 1 }]) assert.ok(TRACKS[musicFor(sc, st)], `${n}: brano ${musicFor(sc, st)}`); for (const k in bedsFor(sc)) assert.ok(BEDS[k], `${n}: sottofondo ${k}`); const l = shotsFor(sc); assert.ok(l.length, n); for (const [k] of l) assert.ok(BANK['a_' + k], `${n}: a_${k}`); assert.ok(['open', 'street', 'valley', 'room', 'cave'].includes(roomFor(sc))); };
  for (const night of [false, true]) for (const rain of [false, true]) { for (const city of CITIES) for (const inside of [false, true]) ok({ city, biome: 'plain', inside, room: inside ? 'bar' : null, night, rain, water: 4 }, city.n); for (const b of ['plain', 'sea', 'snow', 'desert', 'forest', 'jungle', 'swamp', 'peak', 'ash']) ok({ biome: b, night, rain, water: 99 }, b); }
  for (const d of DUNGEONS) ok({ level: { d }, water: 99 }, d.n); assert.equal(musicFor({ biome: 'plain' }, { fight: 'dragon' }), 'boss'); assert.equal(musicFor({ city: CITIES[0] }, { fight: 'thug' }), 'city'); assert.equal(biome({ g: () => G.SNOW }, 0, 0), 'snow');
});
