// Stato di movimento di ogni figura: posizione levigata, svolte graduali, velocità, fase dei passi, scelta dell'animazione.
import { ITEMS } from '../shared/items.js';
import { hash2 } from '../shared/const.js';
import { KEYS, GESTURES } from './rig.js';
import { strideAt } from './locomotion.js';
import { legsOf } from './beasts.js';
import { DEATHS, IDLES } from './moves.js';
import { SIZE } from './bones.js';
export { SIZE };

const { min, max, abs, exp, floor, hypot } = Math;
const TAU_POS = 46, TAU_VEL = 58; // costanti di tempo in ms: quanto basta per smussare gli angoli senza sentire ritardo

export const place = (o, x, y) => { o.px = o.fx = o.rx = x; o.py = o.fy = o.ry = y; o.v = o.acc = 0; o.dur = 1; };
export const slide = (o, now, dur) => { o.fx = o.px ?? o.rx; o.fy = o.py ?? o.ry; o.mt0 = now; o.dur = dur; };

export function move(m, now, dt) {
  if (m.px === undefined) { m.px = m.rx; m.py = m.ry; } if (m.ph === undefined) { m.v = m.acc = 0; m.ph = (m.id % 97) / 97; m.vd = m.d * 2; }
  const k = min(1, (now - m.mt0) / m.dur); m.px = m.fx + (m.x - m.fx) * k; m.py = m.fy + (m.y - m.fy) * k;
  const s = 1 - exp(-dt / TAU_POS), ox = m.rx, oy = m.ry; m.rx += (m.px - m.rx) * s; m.ry += (m.py - m.ry) * s; if (k >= 1 && abs(m.rx - m.x) < 0.004 && abs(m.ry - m.y) < 0.004) { m.rx = m.x; m.ry = m.y; }
  const d = hypot(m.rx - ox, m.ry - oy), v0 = m.v; m.v += (d / max(1, dt) * 1000 - m.v) * (1 - exp(-dt / TAU_VEL)); if (m.v < 0.02) m.v = 0; m.moving = m.v > 0.35; m.acc += (((m.v - v0) / max(1, dt)) * 1000 - m.acc) * (1 - exp(-dt / 80)); // spinta e frenata: il busto le sente
  // svolta: una molla senza rimbalzo, per la via più corta. turn: quanto manca alla nuova direzione, spin: velocità di rotazione (sedicesimi di giro)
  let e = (m.d * 2 - m.vd) % 16; if (e > 8) e -= 16; else if (e < -8) e += 16; const T = dt / 1000, rid = m.mt?.r === 'veh' && m.f & 8 ? m.mt : m.b.r === 'veh' ? m.b : null, W = rid ? (rid.cab ? 10 : 13) : m.moving ? 21 : 15; if (abs(e) < 0.01 && abs(m.spin || 0) < 0.2) { m.vd = m.d * 2; m.spin = 0; e = 0; } else { const c = -e, q = ((m.spin || 0) + W * c) * T, x = exp(-W * T); const n = (c + q) * x; m.spin = ((m.spin || 0) - W * q) * x; m.vd = (m.d * 2 + n + 32) % 16; e = -n; } m.turn = e;
  if (rid) { const a = (m.vd * Math.PI) / 8; m.roll = ((m.roll || 0) + ((m.rx - ox) * Math.sin(a) - (m.ry - oy) * Math.cos(a) < 0 ? -d : d)) % 1000; }
  // i piedi avanzano con il terreno percorso davvero
  // passo o corsa: conta il ritmo delle caselle, non la distanza, così in diagonale non si cambia andatura
  const beat = 1000 / max(60, m.dur || 1); if (m.legs === undefined || m.legB !== m.b) { m.legB = m.b; m.legs = m.b.r === 'human' ? 1 : legsOf(m.b).ls || 0; } if (m.legs) { const go = m.moving && (m.run ? m.v > 1 : beat > 3 && m.v > 2.6) ? 1 : m.moving ? 0 : m.rb || 0; if (!m.was && m.moving) { m.rb = go; m.ph = m.side ? 0.62 : 0.12; } m.rb = (m.rb || 0) + (go - (m.rb || 0)) * (1 - exp(-dt / 110)); m.was = m.moving; m.gait = m.rb > 0.5 ? 'run' : 'walk'; } else m.gait = m.v > 3.3 || (m.run && m.v > 2.2) ? 'run' : 'walk';
  m.st = stride(m); m.ph = (m.ph + d / m.st) % 1;
}
function stride(m) {
  const b = m.b, s = (b.s || 1) * 1.1, run = m.gait === 'run'; if (m.legs) return strideAt(max(m.v, 0.8), m.rb || 0, (b.s || 1) * m.legs); const L = legsOf(b, run); if (L.st) return L.st * SIZE * (b.s || 1);
  if (b.r === 'snake') return s * 0.9; return s * (run ? 1.75 : 1.12);
}

// Che gesto fare per un colpo: dipende dall'arma, e i colpi si alternano.
const COMBO = { fist: ['punch', 'punch2', 'hook', 'punch2', 'kick'], claw: ['slash', 'hook', 'slash2', 'upper', 'spin'], knife: ['thrust', 'slash2', 'lunge', 'slash'], fork: ['thrust', 'lunge', 'thrust', 'upper'], spear: ['thrust', 'sweep', 'lunge'], blade: ['slash', 'slash2', 'chop', 'upper'], quick: ['slash', 'slash2', 'upper', 'spin', 'thrust'], mace: ['chop', 'slash2', 'slash', 'smash'], axe: ['heavy', 'sweep', 'smash'], pole: ['sweep', 'heavy', 'thrust'], hammer: ['smash', 'heavy', 'sweep'], staff: ['heavy', 'thrust', 'sweep', 'smash'] };
const STYLE = { knuckles: 'fist', armblade: 'claw', knife: 'knife', stiletto: 'knife', prod: 'fork', harpoon: 'spear', spear: 'spear', katana: 'quick', mono: 'quick', thermo: 'quick', glaive: 'pole', discsaw: 'axe', breach: 'axe', chainsword: 'axe', axe: 'axe', hammer: 'hammer', staff: 'staff', taserstaff: 'staff' };
const pickOf = (l, m) => l[floor(hash2(m.id, (m.gn = (m.gn || 0) + 1), 5) * l.length)];
export function gesture(m, a) {
  if (m.b.r !== 'human') return (a === 'hit' || a === 'atk') && hash2(m.id, (m.gn = (m.gn || 0) + 1), 3) < 0.45 ? (a === 'hit' ? 'hitl' : 'atk2') : a; if (a === 'hit') return pickOf(['hit', 'hitl', 'hitr'], m); if (a !== 'atk' && a !== 'atk2') return a;
  let w = null; for (const [l, t] of m.q) if ((l === 'rh' || l === 'lh') && ITEMS[t]?.wp) w = ITEMS[t]; const L = COMBO[!w ? 'fist' : STYLE[w.wp.kind] || (w.two ? 'axe' : w.wp.skill === 'maces' ? 'mace' : 'blade')]; m.combo = ((m.combo ?? m.id) + 1) % L.length; return L[m.combo];
}
// come cade chi muore: lo decide il posto, così anche il corpo a terra lo sa
export const deathOf = (x, y) => DEATHS[floor(hash2(x, y, 77) * DEATHS.length)];

// ampiezza dei passi: chi parte o si ferma fa passi più corti
export const amp = (m) => max(0.35, min(1, m.v / (m.gait === 'run' ? 4 : 2)));
// quello che serve a pose() per i passi di una persona
export const paces = (m) => ({ run: m.rb || 0, st: (m.st || 1) / (SIZE * (m.b.s || 1)) });
const CYCLE = { stand: 2560, war: 1180, ride: 1100, rideM: 520, cast: 760, medit: 4300, sit: 5200 }, HUMAN = new Set([...Object.keys(KEYS), ...GESTURES, 'shoot', 'cast', 'hit', 'die']), BEAST = new Set(['atk', 'atk2', 'shoot', 'cast', 'hit', 'hitl', 'hith', 'roar', 'dodge', ...DEATHS]), IDLE_W = IDLES.reduce((s, q) => s + q[2], 0);
// Restituisce { a: animazione, t: frazione del ciclo o avanzamento, A: ampiezza, once: gesto che si fa una volta }
export function animation(m, now) {
  const man = m.b.r === 'human', riding = m.f & 8, loop = (a) => ({ a, t: ((now + m.id * 131) % CYCLE[a]) / CYCLE[a], A: 1 });
  if (m.hs) { if (now < m.hs[0]) now = m.hs[0]; now = now < m.hs[0] + m.hs[1] ? m.hs[0] : now - m.hs[1]; if (now > m.anT + m.anD) m.hs = null; } // il colpo che arriva si «inchioda» un istante
  if (m.an && now < m.anT + m.anD) { const S = man ? HUMAN : BEAST, a = S.has(m.an) ? m.an : man ? 'slash' : 'atk'; if (KEYS[a]) { const u = max(0, min(1, (now - m.anT) / m.anD)); return { a, t: u < 0.4 ? u * 1.3 : 0.52 + (u - 0.4) * 0.8, A: 1, once: 1 }; } return a === 'cast' ? { a, t: ((now - m.anT) % 760) / 760, A: 1, once: 1 } : { a, t: max(0, min(1, (now - m.anT) / m.anD)), A: 1, once: 1 }; }
  if (riding && man) return m.mt?.v === 'cormorano' ? loop('stand') : loop(m.v > 1.2 && m.mt?.r !== 'veh' ? 'rideM' : 'ride');
  if (m.b.r === 'veh') return loop('stand');
  if (m.moving) return { a: m.gait, t: m.ph, A: m.legs ? paces(m) : amp(m) };
  if (man && !m.b.ghost) { if (m.f & 512) return loop('medit'); if (m.sit && !(m.f & 1)) return loop('sit'); }
  if (m.f & 1 && !m.b.ghost) return loop('war');
  if (man && !m.b.ghost) { const q = now + m.id * 777, slot = floor(q / 8600), u = q % 8600, h = hash2(m.id, slot, 9); if (h < 0.52) { let w = (h / 0.52) * IDLE_W; for (const [a, d, k] of IDLES) if ((w -= k) <= 0) return u < d ? { a, t: u / d, A: 1 } : loop('stand'); } }
  else if (!man && !m.b.ghost) { const q = now + m.id * 911, u = q % 9400; if (u < 2400 && hash2(m.id, floor(q / 9400), 4) < 0.34) return { a: 'sniff', t: u / 2400, A: 1 }; }
  return loop('stand');
}
