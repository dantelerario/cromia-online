// Stato di movimento di ogni figura: posizione levigata, svolte graduali, velocità, fase dei passi, scelta dell'animazione.
import { ITEMS } from '../shared/items.js';
import { hash2 } from '../shared/const.js';
import { ANIM, STRIDE } from './actor.js';
import { FRAMES } from './models.js';

const { max, min, abs, exp, floor, hypot } = Math;
const TAU_POS = 46, TAU_VEL = 58; // costanti di tempo in ms: quanto basta per smussare gli angoli senza sentire ritardo
const FLOAT = /drone|eye|ghost|wisp|blades|vortex|slime|bike/; // chi galleggia o pulsa si muove sempre
const QUAD = new Set(['rat', 'cat', 'dog', 'bear']);

export const place = (o, x, y) => { o.px = o.fx = o.rx = x; o.py = o.fy = o.ry = y; o.v = 0; o.dur = 1; };
export const slide = (o, now, dur) => { o.fx = o.px ?? o.rx; o.fy = o.py ?? o.ry; o.mt0 = now; o.dur = dur; };

export function move(m, now, dt) {
  if (m.px === undefined) { m.px = m.rx; m.py = m.ry; m.v = 0; m.ph = (m.id % 97) / 97; m.vd = m.d * 2; }
  const k = min(1, (now - m.mt0) / m.dur); m.px = m.fx + (m.x - m.fx) * k; m.py = m.fy + (m.y - m.fy) * k;
  const s = 1 - exp(-dt / TAU_POS), ox = m.rx, oy = m.ry; m.rx += (m.px - m.rx) * s; m.ry += (m.py - m.ry) * s; if (k >= 1 && abs(m.rx - m.x) < 0.004 && abs(m.ry - m.y) < 0.004) { m.rx = m.x; m.ry = m.y; }
  const d = hypot(m.rx - ox, m.ry - oy); m.v += (d / max(1, dt) * 1000 - m.v) * (1 - exp(-dt / TAU_VEL)); if (m.v < 0.02) m.v = 0; m.moving = m.v > 0.35;
  // svolta: un sedicesimo di giro per volta, per la via più corta
  let e = (m.d * 2 - m.vd) % 16; if (e > 8) e -= 16; else if (e < -8) e += 16; const r = (dt / 1000) * (abs(e) > 4 ? 60 : 38); m.vd = abs(e) <= r ? m.d * 2 : (m.vd + (e > 0 ? r : -r) + 16) % 16;
  // i piedi avanzano con il terreno percorso davvero
  m.gait = m.v > 3.3 || (m.run && m.v > 2.2) ? 'run' : 'walk'; m.ph = (m.ph + d / stride(m)) % 1;
}
function stride(m) {
  const b = m.b, s = b.s || 1, run = m.gait === 'run'; if (b.r === 'human') return STRIDE[run ? 'run' : 'walk'] * (b.s || 1) * (m.v < (run ? 3 : 1.4) ? 0.7 : 1);
  if (QUAD.has(b.r)) return s * (run ? 1.35 : 0.72) * (b.r === 'bear' ? 1.15 : 1); if (b.r === 'spider') return s * (run ? 1.1 : 0.7); if (b.r === 'snake') return s * 0.9; if (b.r === 'dragon') return s * (run ? 1.3 : 0.88); return s * (run ? 1.75 : 1.12);
}

// Che gesto fare per un colpo: dipende dall'arma, e i colpi si alternano.
export function gesture(m, a) {
  if (m.b.r !== 'human' || a === 'cast' || a === 'hit' || a === 'die' || a === 'shoot') return a; m.combo = (m.combo || 0) + 1; let w = null; for (const [l, t] of m.q) if ((l === 'rh' || l === 'lh') && ITEMS[t].wp) w = ITEMS[t];
  const alt = m.combo & 1; if (a === 'atk2') return w?.two ? 'heavy' : 'chop'; if (!w) return alt ? 'punch' : 'punch2'; if (w.wp.skill === 'fencing') return w.id === 'knife' && alt ? 'slash2' : 'thrust'; if (w.two) return w.wp.skill === 'swords' && !alt ? 'chop' : 'heavy'; return w.wp.skill === 'maces' ? (alt ? 'chop' : 'slash') : alt ? 'slash' : 'slash2';
}

// Restituisce [animazione, fotogramma, fotogrammi totali].
export function animation(m, now) {
  const man = m.b.r === 'human', T = man ? ANIM : FRAMES, riding = m.f & 8, loop = (a, ms) => [a, floor(now / ms + (m.id % 31)) % T[a], T[a]];
  if (m.an && now < m.anT + m.anD) { const a = T[m.an] ? m.an : 'atk', n = T[a]; if (riding && man && a !== 'die' && a !== 'cast' && !['atk', 'shoot', 'slash', 'slash2', 'chop', 'thrust', 'heavy', 'punch', 'punch2'].includes(a)) return loop('ride', 120); if (a === 'cast') return [a, floor((now - m.anT) / 95) % n, n]; return [a, min(n - 1, floor(((now - m.anT) / m.anD) * n)), n]; }
  if (riding && man) return loop(m.v > 1.2 ? 'rideM' : 'ride', m.v > 1.2 ? 80 : 150);
  if (FLOAT.test(m.b.r)) return ['walk', floor(now / 90 + m.id) % T.walk, T.walk];
  if (m.moving) { const a = man && m.v < (m.gait === 'run' ? 3 : 1.4) ? m.gait + '1' : m.gait, n = T[a]; return [a, floor(m.ph * n) % n, n]; }
  if (m.f & 1 && man && !m.b.ghost) return loop('war', 110);
  if (man && !m.b.ghost) { const slot = floor((now + m.id * 777) / 8600), t = (now + m.id * 777) % 8600, h = hash2(m.id, slot, 9); if (t < 2700 && h < 0.42) { const a = h < 0.28 ? 'look' : 'wrist'; return [a, min(11, floor((t / 2700) * 12)), 12]; } }
  return loop('stand', man ? 320 : 210);
}
