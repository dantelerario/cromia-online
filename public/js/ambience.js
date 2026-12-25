// Che posto è questo? Dal terreno attorno al giocatore ricava brano, sottofondi, suoni sparsi e tipo di eco.
import { G, S, CITIES } from '../shared/atlas.js';
import { MOBS } from '../shared/mobs.js';

const KIND = { [G.SNOW]: 'snow', [G.TUNDRA]: 'snow', [G.DESERT]: 'desert', [G.SALT]: 'desert', [G.FOREST]: 'forest', [G.JUNGLE]: 'jungle', [G.SWAMP]: 'swamp', [G.COOLANT]: 'swamp', [G.ROCK]: 'peak', [G.ASH]: 'ash', [G.WATER]: 'sea', [G.DEEP]: 'sea', [G.SHALLOW]: 'sea', [G.SAND]: 'sea', [G.GRASS]: 'plain', [G.WASTE]: 'plain', [G.JUNK]: 'plain' };
const NEED = { sea: 0.24, peak: 0.26, ash: 0.3 }; // quota minima di caselle perché un ambiente «particolare» prenda il sopravvento
export function biome(map, x, y) {
  const n = {}; let t = 0; for (let dy = -12; dy <= 12; dy += 4) for (let dx = -12; dx <= 12; dx += 4) { const k = KIND[map.g(x + dx, y + dy)] || 'plain', w = Math.abs(dx) + Math.abs(dy) < 12 ? 2 : 1; n[k] = (n[k] || 0) + w; t += w; }
  let b = 'plain', v = 0; for (const k in n) { const q = n[k] / t; if (NEED[k] ? q < NEED[k] : false) continue; const s = q * (k === 'sea' ? 1.7 : k === 'peak' ? 1.5 : k === 'plain' ? 0.8 : 1); if (s > v) { v = s; b = k; } } return b;
}

// brano di giorno; di notte lo stesso brano si spoglia, tranne dove ce n'è uno apposta
const MUSIC = { plain: 'wild', sea: 'coast', snow: 'snow', desert: 'desert', forest: 'forest', jungle: 'jungle', swamp: 'swamp', peak: 'peak', ash: 'ash' }, FIGHTS = { desert: 'combatw', jungle: 'combatw', forest: 'combatw', swamp: 'combatd', ash: 'combatd' };
export const BOSS = 230;
// sc: luogo (vedi scene). st: { dead, fight: id della creatura affrontata, juke }
export function musicFor(sc, st = {}) {
  if (st.dead) return 'death'; if (st.fight && !(sc.city?.guard)) { const hp = MOBS[st.fight]?.hits; if (hp && hp[1] >= BOSS) return 'boss'; return sc.level ? 'combatd' : sc.city || MOBS[st.fight]?.human || st.fight === 'pl' ? 'combatc' : FIGHTS[sc.biome] || 'combat'; }
  if (st.juke) return st.juke; if (sc.room === 'bar') return 'bar'; if (sc.level) return sc.level.d.music; if (sc.city) return sc.night && sc.city.music === 'city' ? 'cityn' : sc.city.music; return sc.biome === 'plain' && (sc.night || sc.rain) ? 'wild2' : MUSIC[sc.biome];
}

// sottofondi: nome -> volume. shots: [nome, peso, n = solo notte / d = solo giorno]
const DUN = { sewer: 'wet', factory: 'factory', deadnet: 'net', silo: 'silo', mine: 'mine', crypt: 'ice', hive: 'hive', bunker: 'bunker', arena: 'bar' };
const SHOTS = {
  city: [['pass', 5], ['ad', 3], ['siren', 1.4], ['pa', 1], ['radio', 1.6], ['neon', 2.4], ['steam', 1.4], ['laugh', 1, 'n'], ['train', 1], ['glass', 0.4, 'n'], ['rotor', 2], ['carhorn', 1.6], ['shutter', 0.8], ['bark', 0.7, 'n']], town: [['pass', 1.6], ['radio', 1.4], ['neon', 1.6], ['hammer', 1, 'd'], ['steam', 1], ['laugh', 0.8], ['creak', 1], ['bark', 1.6], ['bell', 0.8], ['shutter', 0.7], ['rotor', 0.8]],
  plain: [['gust', 3], ['crow', 1.4, 'd'], ['train', 0.8], ['spark', 1.4], ['cricket', 4, 'n'], ['howl', 1.2, 'n'], ['creak', 1], ['geiger', 1], ['bark', 0.6]], sea: [['gull', 4, 'd'], ['horn', 0.8], ['buoy', 1.6], ['wave', 2.4], ['gust', 1.6], ['cricket', 1, 'n']], snow: [['gust', 4], ['ice', 1.6], ['howl', 1.4, 'n']], desert: [['gust', 4], ['crow', 1, 'd'], ['howl', 1.2, 'n'], ['cricket', 1.6, 'n']],
  forest: [['bird', 7, 'd'], ['crow', 1, 'd'], ['owl', 3, 'n'], ['cricket', 5, 'n'], ['creak', 1.4], ['gust', 1.4], ['howl', 1, 'n'], ['peck', 2.2, 'd'], ['leaves', 3], ['twig', 1.4]], jungle: [['exotic', 5], ['leaves', 2], ['twig', 1.4], ['bird', 3, 'd'], ['frog', 3, 'n'], ['cricket', 3, 'n']], swamp: [['frog', 6], ['exotic', 0.8], ['moan', 0.6, 'n'], ['cricket', 2, 'n']], peak: [['gust', 6], ['crow', 1, 'd'], ['rumble', 1], ['howl', 0.8, 'n'], ['slide', 1.6]], ash: [['geiger', 2.4],['gust', 3], ['rumble', 1.4], ['spark', 1.4], ['crow', 1.4], ['moan', 0.5, 'n']],
  sewer: [['drip', 9], ['skitter', 2], ['clang', 1.4], ['moan', 0.8]], factory: [['steam', 4], ['clang', 3], ['spark', 3], ['chain', 1.6]], deadnet: [['whisper', 4], ['spark', 2], ['radio', 2], ['moan', 1]], silo: [['rumble', 3], ['moan', 2], ['chain', 1.6], ['whisper', 1.4], ['clang', 1.4]], mine: [['drip', 4], ['hammer', 1.6], ['rumble', 2.4], ['clang', 1.6], ['creak', 2]], crypt: [['ice', 4], ['drip', 2], ['whisper', 1.6], ['moan', 1.4]], hive: [['skitter', 7], ['drip', 2], ['moan', 0.8]], bunker: [['radio', 3], ['clang', 1.6], ['pa', 1.6], ['chain', 1], ['spark', 1]], arena: [['laugh', 4], ['glass', 2], ['pa', 2.4], ['radio', 1]],
};
export function bedsFor(sc) {
  if (sc.level) return { [DUN[sc.level.d.id] || 'wet']: 1 }; const b = {};
  if (sc.inside) { b[sc.room === 'bar' ? 'bar' : 'indoor'] = 1; if (sc.city) b.city = 0.12; else b.wind = 0.15; if (sc.rain) b.rainin = 1; return b; }
  if (sc.city) { b[sc.city.kx > 5 ? 'city' : 'village'] = 1; if (sc.biome === 'snow') b.snow = 0.5; if (sc.night && sc.city.kx <= 5) b.night = 0.4; } else { b[{ plain: 'waste', sea: 'wind' }[sc.biome] || sc.biome] = sc.biome === 'sea' ? 0.6 : 1; if (sc.night && !['snow', 'peak', 'jungle', 'ash', 'desert'].includes(sc.biome)) b.night = 0.9; }
  if (sc.water < 11) b.sea = Math.max(0.12, 1 - sc.water / 11); if (sc.rain) b.rain = 1; return b;
}
const OUT = [['siren', 4], ['glass', 3], ['laugh', 1.6], ['bark', 2.4], ['shutter', 2], ['radio', 1.4]]; // città al buio
export const shotsFor = (sc) => (sc.dark && !sc.inside ? OUT : sc.level ? SHOTS[sc.level.d.id] || SHOTS.sewer : sc.inside ? (sc.room === 'bar' ? [['laugh', 3], ['glass', 4]] : [['neon', 1], ['creak', 1]]) : sc.city ? SHOTS[sc.city.kx > 5 ? 'city' : 'town'] : SHOTS[sc.biome]).filter((q) => !q[2] || (q[2] === 'n') === !!sc.night);
export const roomFor = (sc) => (sc.level ? 'cave' : sc.inside ? 'room' : sc.city ? 'street' : ['peak', 'snow'].includes(sc.biome) ? 'valley' : 'open');

// fuochi, macchine e acqua vicini
const NEAR = { [S.campfire]: 'fire', [S.forge]: 'fire', [S.stove]: 'fire', [S.gate]: 'hum', [S.pad]: 'hum', [S.reactor]: 'hum', [S.server]: 'hum', [S.clinicpod]: 'hum', [S.holo]: 'hum' };
export function nearby(map, x, y) { const r = {}; let w = 99; for (let dy = -7; dy <= 7; dy++) for (let dx = -7; dx <= 7; dx++) { const k = NEAR[map.s(x + dx, y + dy)]; if (k) { const d = Math.max(Math.abs(dx), Math.abs(dy)); if (d < (r[k] ?? 99)) r[k] = d; } } for (let q = 1; q <= 11 && w > 90; q += 2) for (let a = 0; a < 8; a++) { const g = map.g(x + [q, q, 0, -q, -q, -q, 0, q][a], y + [0, q, q, q, 0, -q, -q, -q][a]); if (g === G.WATER || g === G.DEEP || g === G.SHALLOW) { w = q; break; } } r.water = w; return r; }

export function scene(map, x, y, o = {}) {
  const level = map.levelAt(x, y), city = level ? null : map.cityAt(x, y), id = map.b(x, y), b = id && map.buildings[id], h = map.houseAt?.(x, y); return { level, city: city && (city.kx ? city : CITIES[city.id]), biome: level ? null : biome(map, x, y), inside: !!(b || h) && !level, room: b?.type || (h ? 'home' : null), night: !!o.night && !level, rain: !!o.rain && !level, water: level ? 99 : nearby(map, x, y).water };
}

// superficie sotto i piedi
const STEP = { [G.ASPHALT]: 'hard', [G.LINE_V]: 'hard', [G.LINE_H]: 'hard', [G.SIDEWALK]: 'hard', [G.CONCRETE]: 'hard', [G.PLAZA]: 'tile', [G.WASTE]: 'grav', [G.GRASS]: 'grass', [G.ASH]: 'sand', [G.SWAMP]: 'mud', [G.WATER]: 'water', [G.SHALLOW]: 'water', [G.DEEP]: 'water', [G.ROCK]: 'grav', [G.FL_METAL]: 'metal', [G.FL_TILE]: 'tile', [G.FL_WOOD]: 'wood', [G.FL_CARPET]: 'soft', [G.D_GRATE]: 'metal', [G.D_CONC]: 'hard', [G.D_HEX]: 'tile', [G.D_FLESH]: 'flesh', [G.COOLANT]: 'mud', [G.SAND]: 'sand', [G.BRIDGE]: 'wood', [G.JUNK]: 'grav', [G.SNOW]: 'snow', [G.DESERT]: 'sand', [G.FOREST]: 'grass', [G.SALT]: 'sand', [G.TUNDRA]: 'grav', [G.JUNGLE]: 'grass' };
export const surface = (map, x, y) => STEP[map.g(x, y)] || 'hard';
// passo di ogni creatura: [suono proprio, volume, quota del suono del terreno, tremolio della camera]
export const GAIT = { human: [null, 1, 1], rat: ['paw', 0.5, 0], cat: ['paw', 0.4, 0], dog: ['paw', 1, 0.35], bear: ['big', 0.4, 0.6], brute: ['big', 0.34, 0.8], scav: [null, 1, 0.7], wired: [null, 1, 0.8], shell: ['big', 0.26, 0.8], android: ['servo', 1, 0.3], wardroid: ['servo', 1.3, 0.5, 0.6], psycho: ['big', 0.5, 0.6, 0.9], spider: ['claw', 1, 0], nano: ['slime', 1, 0], snake: ['slime', 0.35, 0.2], mech: ['mech', 1, 0.3, 1.4], golem: ['mech', 0.8, 0.5, 1], hoof: ['paw', 1.1, 0.4], gator: ['slime', 0.5, 0.3], fowl: ['claw', 0.4, 0] };
