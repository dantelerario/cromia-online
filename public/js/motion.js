// Stato di movimento di ogni figura: posizione levigata, svolte graduali, velocità, fase dei passi, scelta dell'animazione.
import { ITEMS } from '../shared/items.js';
import { hash2 } from '../shared/const.js';
import { KEYS, STRIDE } from './rig.js';

const { min, max, abs, exp, floor, hypot } = Math;
const TAU_POS = 46, TAU_VEL = 58; // costanti di tempo in ms: quanto basta per smussare gli angoli senza sentire ritardo
const QUAD = new Set(['rat', 'cat', 'dog', 'bear']);

export const place = (o, x, y) => { o.px = o.fx = o.rx = x; o.py = o.fy = o.ry = y; o.v = 0; o.dur = 1; };
export const slide = (o, now, dur) => { o.fx = o.px ?? o.rx; o.fy = o.py ?? o.ry; o.mt0 = now; o.dur = dur; };

export function move(m, now, dt) {
  if (m.px === undefined) { m.px = m.rx; m.py = m.ry; m.v = 0; m.ph = (m.id % 97) / 97; m.vd = m.d * 2; }
  const k = min(1, (now - m.mt0) / m.dur); m.px = m.fx + (m.x - m.fx) * k; m.py = m.fy + (m.y - m.fy) * k;
  const s = 1 - exp(-dt / TAU_POS), ox = m.rx, oy = m.ry; m.rx += (m.px - m.rx) * s; m.ry += (m.py - m.ry) * s; if (k >= 1 && abs(m.rx - m.x) < 0.004 && abs(m.ry - m.y) < 0.004) { m.rx = m.x; m.ry = m.y; }
  const d = hypot(m.rx - ox, m.ry - oy); m.v += (d / max(1, dt) * 1000 - m.v) * (1 - exp(-dt / TAU_VEL)); if (m.v < 0.02) m.v = 0; m.moving = m.v > 0.35;
  // svolta: un sedicesimo di giro per volta, per la via più corta
  let e = (m.d * 2 - m.vd) % 16; if (e > 8) e -= 16; else if (e < -8) e += 16; const r = (dt / 1000) * (abs(e) > 4 ? 60 : 38); m.vd = abs(e) <= r ? m.d * 2 : (m.vd + (e > 0 ? r : -r) + 16) % 16; m.turn = (m.turn || 0) + (e - (m.turn || 0)) * (1 - exp(-dt / 90));
  // i piedi avanzano con il terreno percorso davvero
  m.gait = m.v > 3.3 || (m.run && m.v > 2.2) ? 'run' : 'walk'; m.ph = (m.ph + d / stride(m)) % 1;
}
function stride(m) {
  const b = m.b, s = (b.s || 1) * 1.1, run = m.gait === 'run'; if (b.r === 'human') return STRIDE[run ? 'run' : 'walk'] * (b.s || 1) * (0.55 + 0.45 * amp(m));
  if (QUAD.has(b.r)) return s * (run ? 1.35 : 0.72) * (b.r === 'bear' ? 1.15 : 1); if (b.r === 'spider') return s * (run ? 1.1 : 0.7); if (b.r === 'snake') return s * 0.9; if (b.r === 'dragon') return s * (run ? 1.3 : 0.88); return s * (run ? 1.75 : 1.12);
}

// Che gesto fare per un colpo: dipende dall'arma, e i colpi si alternano.
export function gesture(m, a) {
  if (m.b.r !== 'human' || a === 'cast' || a === 'hit' || a === 'die' || a === 'shoot') return a; m.combo = (m.combo || 0) + 1; let w = null; for (const [l, t] of m.q) if ((l === 'rh' || l === 'lh') && ITEMS[t].wp) w = ITEMS[t];
  const alt = m.combo & 1; if (a === 'atk2') return w?.two ? 'heavy' : 'chop'; if (!w) return alt ? 'punch' : 'punch2'; if (w.wp.skill === 'fencing') return w.id === 'knife' && alt ? 'slash2' : 'thrust'; if (w.two) return w.wp.skill === 'swords' && !alt ? 'chop' : 'heavy'; return w.wp.skill === 'maces' ? (alt ? 'chop' : 'slash') : alt ? 'slash' : 'slash2';
}

// ampiezza dei passi: chi parte o si ferma fa passi più corti
export const amp = (m) => max(0.35, min(1, m.v / (m.gait === 'run' ? 4 : 2)));
const CYCLE = { stand: 2560, war: 900, ride: 1100, rideM: 520, cast: 760 }, HUMAN = new Set([...Object.keys(KEYS), 'shoot', 'cast', 'hit', 'die']), BEAST = new Set(['atk', 'atk2', 'shoot', 'cast', 'hit', 'die']);
// Restituisce { a: animazione, t: frazione del ciclo o avanzamento, A: ampiezza, once: gesto che si fa una volta }
export function animation(m, now) {
  const man = m.b.r === 'human', riding = m.f & 8, loop = (a) => ({ a, t: ((now + m.id * 131) % CYCLE[a]) / CYCLE[a], A: 1 });
  if (m.an && now < m.anT + m.anD) { const S = man ? HUMAN : BEAST, a = S.has(m.an) ? m.an : man ? 'slash' : 'atk'; return a === 'cast' ? { a, t: ((now - m.anT) % 760) / 760, A: 1, once: 1 } : { a, t: max(0, min(1, (now - m.anT) / m.anD)), A: 1, once: 1 }; }
  if (riding && man) return loop(m.v > 1.2 ? 'rideM' : 'ride');
  if (m.moving) return { a: m.gait, t: m.ph, A: amp(m) };
  if (m.f & 1 && !m.b.ghost) return loop('war');
  if (man && !m.b.ghost) { const q = now + m.id * 777, slot = floor(q / 8600), t = q % 8600, h = hash2(m.id, slot, 9); if (t < 2700 && h < 0.42) return { a: h < 0.28 ? 'look' : 'wrist', t: t / 2700, A: 1 }; }
  return loop('stand');
}
