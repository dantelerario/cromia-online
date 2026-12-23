// Personaggi umani: scheletro con cinematica inversa, pose a fotogrammi chiave, corpo, volto, vestiti, corazze, armi.
// Coordinate del modello: x = destra, y = avanti, z = alto. Un personaggio è alto circa 1,7 caselle.
import { Model, mix, METAL, SKIN, HAIR, GLOSS } from './raster.js';
import { ITEMS } from '../shared/items.js';
import { weapon, shield, RANGED } from './models.js';
import { foot, joint } from './gait.js';

const { sin, cos, PI, abs, max, min, hypot } = Math, TAU = PI * 2;
const DK = 0x23212f, GL = { em: 1 }, LEG = 0.375, UARM = 0.27, FARM = 0.25, HIP = 0.815, SHO = 1.335;
const shade = (h, k) => mix(h, k < 0 ? 0x0c0616 : 0xffffff, abs(k)), lerp = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);

// ------------------------------------------------------------------------------------------------ tabella delle animazioni
export const ANIM = { stand: 8, look: 12, wrist: 12, walk: 12, walk1: 12, run: 12, run1: 12, war: 8, slash: 10, slash2: 10, chop: 10, thrust: 10, heavy: 10, punch: 8, punch2: 8, shoot: 8, cast: 8, hit: 4, die: 10, ride: 6, rideM: 6 };
// Quanto terreno copre un ciclo di passi, in caselle: lega i piedi al movimento vero.
export const STRIDE = { walk: 1.72, run: 2.85 };

// ------------------------------------------------------------------------------------------------ pose
const REST = { sx: 0, sy: 0, sz: 0, ln: 0.02, tw: 0, hy: 0, hp: 0, hw: 0, Ly: 0.035, Lz: 0, Lp: 0, Lx: 0.012, Ry: -0.035, Rz: 0, Rp: 0, Rx: 0.012, lp: 0.06, lr: 0.14, le: 0.24, li: 0.12, rp: 0.06, rr: 0.14, re: 0.24, ri: 0.12, wp: 1.95, wy: 0, drag: 0, wv: 0, fall: 0 };
const ARMED = { rp: 0.16, rr: 0.16, re: 0.75, ri: 0.1, wp: 1.95, wy: -0.1 };
const GUARD = { sz: -0.05, ln: 0.1, tw: -0.28, hy: -0.2, hw: 0.2, Ly: 0.2, Lx: 0.03, Ry: -0.22, Rx: 0.05, Rp: 0.25, lp: 0.55, lr: 0.22, le: 1.35, li: 0.5, rp: 0.5, rr: 0.32, re: 1.15, ri: 0.15, wp: 2.3, wy: -0.15 };
// Attacchi: [istante, variazioni]. Caricamento, colpo, accompagnamento, ritorno.
const KEYS = {
  slash: [[0, GUARD], [0.3, { sz: -0.03, ln: -0.04, tw: 0.62, hy: 0.25, hw: -0.4, Ly: 0.2, Ry: -0.24, rp: 2.35, rr: 0.75, re: 1.25, ri: -0.2, wp: 3.9, wy: 0.5, lp: 0.9, le: 0.9 }], [0.52, { sz: -0.09, ln: 0.2, tw: -0.45, hy: -0.2, hw: 0.25, Ly: 0.34, Ry: -0.26, Rp: 0.5, rp: 1.25, rr: 0.05, re: 0.18, ri: 0.45, wp: 1.55, wy: -0.55, lp: -0.35, lr: 0.5, le: 0.8 }], [0.7, { sz: -0.09, ln: 0.24, tw: -0.72, hy: -0.25, hw: 0.35, Ly: 0.34, Ry: -0.26, Rp: 0.55, rp: 0.7, rr: -0.2, re: 0.3, ri: 0.8, wp: 1.05, wy: -1.25, lp: -0.5, lr: 0.5, le: 0.7 }], [1, GUARD]],
  slash2: [[0, GUARD], [0.3, { sz: -0.06, ln: 0.1, tw: -0.75, hy: -0.25, hw: 0.4, Ly: 0.22, Ry: -0.22, rp: 0.95, rr: -0.25, re: 1.1, ri: 1.1, wp: 1.7, wy: -1.7, lp: 0.4, le: 1 }], [0.52, { sz: -0.08, ln: 0.14, tw: 0.3, hy: 0.1, hw: -0.1, Ly: 0.32, Ry: -0.26, Rp: 0.45, rp: 1.35, rr: 0.35, re: 0.15, ri: -0.1, wp: 1.65, wy: 0.35, lp: -0.3, lr: 0.45, le: 0.9 }], [0.7, { sz: -0.07, ln: 0.1, tw: 0.62, hy: 0.2, hw: -0.35, Ly: 0.3, Ry: -0.24, Rp: 0.45, rp: 1.4, rr: 0.85, re: 0.25, ri: -0.3, wp: 1.9, wy: 1.3, lp: -0.3, lr: 0.4, le: 0.9 }], [1, GUARD]],
  chop: [[0, GUARD], [0.36, { sz: 0, ln: -0.14, tw: 0.3, hy: 0.1, hw: -0.2, Ly: 0.16, Ry: -0.22, rp: 2.85, rr: 0.25, re: 0.75, ri: 0, wp: 4.2, wy: 0, lp: 1.2, le: 0.7 }], [0.56, { sz: -0.12, ln: 0.36, tw: -0.25, hy: -0.15, hw: 0.1, hp: -0.2, Ly: 0.34, Ry: -0.26, Rp: 0.55, rp: 1.05, rr: 0.05, re: 0.12, ri: 0.3, wp: 1.45, wy: -0.1, lp: 0.1, lr: 0.4, le: 0.8 }], [0.74, { sz: -0.13, ln: 0.4, tw: -0.3, hy: -0.15, hw: 0.1, hp: -0.2, Ly: 0.34, Ry: -0.26, Rp: 0.55, rp: 0.72, rr: 0, re: 0.12, ri: 0.3, wp: 0.95, wy: -0.1, lp: 0, lr: 0.4, le: 0.8 }], [1, GUARD]],
  thrust: [[0, GUARD], [0.34, { sz: -0.08, sy: -0.05, ln: 0.02, tw: 0.75, hy: 0.35, hw: -0.55, Ly: 0.12, Ry: -0.26, Rp: 0.1, rp: -0.45, rr: 0.35, re: 1.85, ri: 0, wp: 1.62, wy: -0.55, lp: 1.2, lr: 0.1, le: 0.4 }], [0.55, { sz: -0.15, sy: 0.12, ln: 0.26, tw: -0.5, hy: -0.25, hw: 0.35, Ly: 0.46, Ry: -0.3, Rp: 0.75, rp: 1.42, rr: 0.02, re: 0.05, ri: 0.1, wp: 1.6, wy: 0.35, lp: -0.6, lr: 0.4, le: 0.6 }], [0.7, { sz: -0.15, sy: 0.12, ln: 0.26, tw: -0.5, hy: -0.25, hw: 0.35, Ly: 0.46, Ry: -0.3, Rp: 0.75, rp: 1.4, rr: 0.02, re: 0.05, ri: 0.1, wp: 1.6, wy: 0.35, lp: -0.6, lr: 0.4, le: 0.6 }], [1, GUARD]],
  heavy: [[0, { ...GUARD, rp: 0.7, re: 0.9, wp: 2.4 }], [0.36, { sz: -0.02, ln: -0.12, tw: 0.8, hy: 0.35, hw: -0.55, Ly: 0.2, Ry: -0.26, rp: 2.3, rr: 0.35, re: 1.15, ri: 0.35, wp: 3.9, wy: 0.35 }], [0.56, { sz: -0.13, ln: 0.3, tw: -0.4, hy: -0.2, hw: 0.2, Ly: 0.38, Ry: -0.28, Rp: 0.6, rp: 1.3, rr: 0, re: 0.2, ri: 0.35, wp: 1.5, wy: -0.35 }], [0.74, { sz: -0.13, ln: 0.36, tw: -0.8, hy: -0.3, hw: 0.4, Ly: 0.38, Ry: -0.28, Rp: 0.65, rp: 0.8, rr: -0.1, re: 0.35, ri: 0.7, wp: 1, wy: -1 }], [1, { ...GUARD, rp: 0.7, re: 0.9, wp: 2.4 }]],
  punch: [[0, GUARD], [0.3, { sz: -0.05, ln: 0.06, tw: 0.55, hy: 0.25, hw: -0.4, Ly: 0.2, Ry: -0.22, rp: 0.1, rr: 0.3, re: 2, ri: 0, lp: 1, le: 1.5 }], [0.55, { sz: -0.09, ln: 0.2, tw: -0.62, hy: -0.3, hw: 0.45, Ly: 0.3, Ry: -0.26, Rp: 0.7, rp: 1.55, rr: 0, re: 0.05, ri: 0.15, lp: 0.5, le: 1.9 }], [1, GUARD]],
  punch2: [[0, GUARD], [0.28, { sz: -0.05, ln: 0.08, tw: -0.5, hy: -0.2, hw: 0.35, Ly: 0.2, Ry: -0.22, lp: 0.2, le: 1.9, rp: 0.8, re: 1.7 }], [0.52, { sz: -0.08, ln: 0.18, tw: 0.4, hy: 0.15, hw: -0.25, Ly: 0.32, Ry: -0.24, Rp: 0.4, lp: 1.55, lr: 0, le: 0.05, li: 0.15, rp: 0.6, re: 1.9 }], [1, GUARD]],
};
const mixP = (a, b, t) => { const r = { ...REST }; for (const k in REST) r[k] = lerp(a[k] ?? REST[k], b[k] ?? REST[k], t); return r; };
function keyed(l, t) { let i = 0; while (i < l.length - 2 && t > l[i + 1][0]) i++; const [t0, a] = l[i], [t1, b] = l[i + 1]; const k = max(0, min(1, (t - t0) / (t1 - t0))); return mixP(a, b, i === 1 ? k * k * (3 - 2 * k) : ease(k)); }

export function pose(anim, f, n, g) {
  const t = n > 1 ? f / (n - 1) : 0, c = n > 0 ? f / n : 0, w = c * TAU, P = { ...REST, ...(g.w ? ARMED : null) };
  switch (anim) {
    case 'walk': case 'walk1': case 'run': case 'run1': {
      const run = anim[0] === 'r', A = anim.endsWith('1') ? 0.5 : 1, S = (run ? 0.47 : 0.39) * A, duty = run ? 0.38 : 0.58, L = foot(c, S, duty, (run ? 0.27 : 0.12) * A), R = foot(c + 0.5, S, duty, (run ? 0.27 : 0.12) * A), sw = cos(w + (run ? 0.25 : 0)) * A; // sw > 0: gamba sinistra avanti
      [P.Ly, P.Lz, P.Lp] = L; [P.Ry, P.Rz, P.Rp] = R; P.Lx = P.Rx = run ? -0.03 : -0.015; P.sx = -sin(w) * (run ? 0.012 : 0.022) * A; P.sz = run ? (-0.055 + 0.05 * cos(2 * w - 2.2)) * A : (-0.028 + 0.02 * -cos(2 * w)) * A; P.ln = run ? 0.27 * A : 0.07; P.hp = run ? 0.16 : 0.03; P.hy = sw * (run ? 0.22 : 0.16); P.tw = -sw * (run ? 0.36 : 0.22); P.hw = sw * 0.14;
      const am = run ? 0.95 : 0.52; P.lp = -sw * am + (run ? 0.08 : 0.04); P.le = run ? 1.45 - sw * 0.3 : 0.32 + max(0, -sw) * 0.3; P.li = run ? 0.4 : 0.16; P.lr = run ? 0.2 : 0.13; if (g.w) { P.rp = sw * am * 0.45 + 0.12; P.re = run ? 1.05 : 0.8; P.ri = 0.12; P.rr = 0.18; P.wp = run ? 1.85 + sw * 0.12 : 1.95 + sw * 0.06; P.wy = -0.12; } else { P.rp = sw * am + (run ? 0.08 : 0.04); P.re = run ? 1.45 + sw * 0.3 : 0.32 + max(0, sw) * 0.3; P.ri = run ? 0.4 : 0.16; P.rr = run ? 0.2 : 0.13; }
      P.drag = run ? A : 0.42 * A; P.wv = w; break;
    }
    case 'stand': case 'look': case 'wrist': {
      const b = sin(w), k = anim === 'stand' ? 0 : ease(min(1, min(c, 1 - c) * 5)); P.sz = -0.006 + 0.006 * b; P.br = b; P.sx = 0.012; P.Rx = 0.03; P.Ly = 0.05; P.Ry = -0.04; P.lr += 0.02 * b; P.rr += 0.02 * b; P.ln = 0.015 + 0.012 * b; P.wv = w; P.drag = 0.02;
      if (anim === 'look') { P.hw = sin(c * TAU) * 0.95 * k; P.tw = P.hw * 0.25; P.hp = 0.06 * k; } if (anim === 'wrist') { P.lp = lerp(P.lp, 0.75, k); P.le = lerp(P.le, 1.55, k); P.li = lerp(P.li, 0.85, k); P.hp = -0.3 * k; P.hw = -0.3 * k; P.holo = k > 0.8; } break;
    }
    case 'war': { Object.assign(P, GUARD, g.w ? null : { rp: 0.7, re: 1.6, ri: 0.4 }); const b = sin(w); P.sz += 0.012 * b; P.br = b; P.lp += 0.05 * b; P.rp += 0.04 * b; P.wp += 0.06 * b; P.wv = w; break; }
    case 'shoot': { const r = [0, 0, 1, 0.75, 0.45, 0.22, 0.08, 0][min(7, f)]; Object.assign(P, { sz: -0.05, sy: -0.02 * r, ln: 0.08 - 0.12 * r, tw: g.two ? 0.5 : 0.12, hy: 0.2, hw: g.two ? -0.5 : -0.12, Ly: 0.2, Ry: -0.2, Rx: 0.05, Rp: 0.2, rp: 1.47 + r * 0.14, rr: g.two ? 0.35 : 0, re: g.two ? 0.05 - r * 0.1 : 0.1 + r * 0.2, ri: g.two ? 0.55 : 0.32, lp: 1.42 + r * 0.12, lr: 0, le: 0.12, li: 0.42, wp: PI / 2 + r * 0.16, wy: g.two ? -0.5 : -0.12 }); P.flash = f === 2 ? 1 : f === 3 ? 0.5 : 0; break; }
    case 'cast': { const b = sin(w), q = cos(w); Object.assign(P, { sz: -0.035 + 0.01 * b, ln: 0.02, Ly: 0.13, Ry: -0.13, Lx: 0.03, Rx: 0.03, hp: 0.05, lp: 1.35 + 0.16 * b, lr: 0.32 + 0.08 * q, le: 0.65, li: 0.3, rp: 1.35 - 0.16 * b, rr: 0.32 - 0.08 * q, re: 0.65, ri: 0.3, wp: 2.6 }); P.cast = 1; P.wv = w; P.drag = 0.25; break; }
    case 'hit': { const k = [0.55, 1, 0.7, 0.3][min(3, f)]; Object.assign(P, { sy: -0.09 * k, sz: -0.07 * k, ln: -0.42 * k, tw: 0.45 * k, hp: 0.4 * k, hw: 0.3 * k, Ly: 0.12, Ry: -0.2, lp: -0.25 * k, lr: 0.5 * k + 0.1, le: 0.9, rp: 0.3 - 0.4 * k, rr: 0.5 * k + 0.1, re: 0.9, wp: 1.6 }); break; }
    case 'die': { const a = ease(min(1, t / 0.42)), b = ease(max(0, min(1, (t - 0.3) / 0.7))); Object.assign(P, { sz: -0.3 * a * (1 - b), ln: 0.3 * a * (1 - b), hp: lerp(-0.4 * a, 0.25, b), hw: 0.5 * b, Ly: 0.08, Ry: -0.1 - 0.1 * b, Rp: 0.8 * a * (1 - b), Lx: 0.03 + 0.09 * b, Rx: 0.03 + 0.05 * b, Rz: 0.12 * b, lp: 0.2 + 0.9 * b, lr: 0.3 + 0.75 * b, le: 0.5, li: 0, rp: 0.2 + 0.5 * b, rr: 0.3 + 1.0 * b, re: 0.7, ri: 0 }); P.fall = b; break; }
    case 'ride': case 'rideM': { const m = anim === 'rideM', b = sin(w); Object.assign(P, { ride: 1, ln: m ? 0.52 : 0.26, sz: 0.005 * b, hp: m ? 0.4 : 0.16, Ly: 0.13, Ry: 0.13, Lz: 0.2, Rz: 0.2, Lx: 0.12, Rx: 0.12, Lp: 0.12, Rp: 0.12, lp: m ? 1.0 : 1.12, lr: 0.16, le: 0.22, li: 0.1, rp: m ? 1.0 : 1.12, rr: 0.16, re: 0.22, ri: 0.1 }); P.drag = m ? 1 : 0.05; P.wv = w; break; }
    default: if (KEYS[anim]) { Object.assign(P, keyed(KEYS[anim], t)); P.strike = t; P.drag = 0.3; P.wv = t * 5; }
  }
  return P;
}

// ------------------------------------------------------------------------------------------------ scheletro
function skeleton(P, F, sw, hx) {
  const cl = cos(P.ln), sl = sin(P.ln), ride = P.ride ? 0.06 : 0;
  // `up` porta un punto del busto (a riposo) nella posa: torsione crescente dal bacino alle spalle, poi inclinazione
  const turn = (x, y, a) => { const c = cos(a), s = sin(a); return [x * c - y * s, x * s + y * c]; };
  const up = (x, y, z) => { const k = max(0, min(1, (z - 0.84) / 0.34)); [x, y] = turn(x, y, lerp(P.hy, P.tw, k)); const h = z - HIP; return [x + P.sx, y * cl + h * sl + P.sy, HIP + h * cl - y * sl + P.sz + ride]; };
  const dir = (x, y, z) => { [x, y] = turn(x, y, P.tw); return [x, y * cl + z * sl, z * cl - y * sl]; };
  const S = { up, dir, leg: {}, arm: {} };
  for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
    const [hxx, hyy] = turn(s * hx, 0, P.hy), hip = [hxx + P.sx, hyy + P.sy, HIP - 0.015 + P.sz + ride], fp = P[k + 'p'], ank = [s * (hx + P[k + 'x']), P[k + 'y'] - max(0, fp) * 0.045, 0.075 + P[k + 'z'] + max(0, fp) * 0.075], [kn, an] = joint(hip, ank, LEG, LEG, [s * (P.ride ? 0.7 : 0.08), 1, 0.05]);
    S.leg[k] = { hip, kn, an, toe: [an[0] + s * 0.012, an[1] + cos(fp) * 0.115, max(0.022, an[2] - 0.045 - sin(fp) * 0.115)], heel: [an[0], an[1] - 0.03, max(0.026, an[2] - 0.045 + max(0, fp) * 0.02)] };
    const p = P[k === 'L' ? 'lp' : 'rp'], r = P[k === 'L' ? 'lr' : 'rr'], e = P[k === 'L' ? 'le' : 're'], i = P[k === 'L' ? 'li' : 'ri'], sh = up(s * sw, 0, SHO - 0.03 + (P.br || 0) * 0.006), d1 = dir(s * sin(r), sin(p) * cos(r), -cos(p) * cos(r)), r2 = r * 0.5 - i, d2 = dir(s * sin(r2), sin(p + e) * cos(r2), -cos(p + e) * cos(r2)), el = [0, 1, 2].map((q) => sh[q] + d1[q] * UARM), hd = [0, 1, 2].map((q) => el[q] + d2[q] * FARM); S.arm[k] = { sh, el, hd };
  }
  S.wd = dir(sin(P.wy) * sin(P.wp), cos(P.wy) * sin(P.wp), -cos(P.wp)); return S;
}

// ------------------------------------------------------------------------------------------------ figura completa
export function human(b, q, dir, anim, f, n, opt = {}) {
  const M = new Model(dir, opt.scale || b.s || 1), E = {}; for (const [l, t, h, , m] of q || []) E[l] = { t: ITEMS[t], id: t, h, m };
  const F = b.f, gh = b.ghost, rh = E.rh, lh = E.lh, arm = rh && (rh.t.wp || rh.id === 'deck') ? rh : lh && lh.t.two ? lh : null, two = !!(arm && arm.t.two), gun = arm && RANGED.has(arm.t.g), gear = { w: !!arm, two };
  const P = pose(anim, f, n, gear), sw = F ? 0.15 : 0.178, hx = F ? 0.078 : 0.08, S = skeleton(P, F, sw, hx), up = S.up;
  if (P.fall) { const a = P.fall * PI * 0.5, s = sin(a), c = cos(a); M.pre = (x, y, z) => [x, y * c - z * s + 0.8 * s, z * c + y * s + 0.115 * s]; }
  const sk = gh ? 0x9ae0ff : b.sk ?? 0xd8a080, X = gh ? { a: 0.55 } : null, skin = { ...SKIN, ...X };
  const cap = (a, c, ra, rb, h, e) => M.cap(a, c, ra, rb, h, { ...e, ...X }), ell = (x, y, z, a, c, d, h, e) => { const p = up(x, y, z); M.ell(p[0], p[1], p[2], a, c, d, h, { rot: [-P.ln, 0, lerp(P.hy, P.tw, max(0, min(1, (z - 0.84) / 0.34)))], ...e, ...X }); };
  if (gh) { ghost(M, P, S, sk, up, cap); return M; }

  // --- cosa copre cosa ---
  const over = E.over, tor = E.torso, shi = E.shirt, pan = E.pants, leg = E.legs, feet = E.feet, set = (o) => o?.t.ar?.set, tank = shi?.id === 'tank', long = shi?.id === 'fancyshirt', skirt = pan?.id === 'skirt', shorts = pan?.id === 'shorts', cargo = pan?.id === 'cargo', coat = over && over.id !== 'jacket', hard = (o) => ['esoscheletro', 'composito', 'fibra'].includes(set(o));
  const mat = (o) => (hard(o) ? METAL : set(o) === 'pelle' ? GLOSS : null), under = 0x3a3648;
  const cT = over ? over.h : tor ? tor.h : shi ? shi.h : sk, mT = over ? (over.id === 'jacket' ? GLOSS : null) : tor ? mat(tor) : shi ? null : skin;
  const cTh = leg ? leg.h : pan && !skirt ? pan.h : skirt ? sk : under, mTh = leg ? mat(leg) : skirt ? skin : null, cSh = leg ? leg.h : pan && !skirt && !shorts ? pan.h : pan ? sk : under, mSh = leg ? mat(leg) : skirt || shorts ? skin : null;

  // --- gambe ---
  for (const k of ['L', 'R']) {
    const s = k === 'L' ? -1 : 1, { hip, kn, an, toe, heel } = S.leg[k], mid = (a, c, t) => [0, 1, 2].map((i) => lerp(a[i], c[i], t)), calf = mid(kn, an, 0.36); calf[1] -= 0.016;
    cap(hip, kn, F ? 0.084 : 0.08, 0.054, cTh, mTh); cap(kn, calf, 0.053, 0.055, cSh, mSh); cap(calf, an, 0.055, 0.037, cSh, mSh); if (cargo) M.ell(...mid(hip, kn, 0.62).map((v, i) => v + (i === 0 ? s * 0.055 : 0)), 0.026, 0.04, 0.055, shade(pan.h, -0.18)); if (pan && !skirt && !leg) cap(mid(kn, an, 0.86), an, 0.045, 0.046, shade(pan.h, -0.22)); if (shorts && !leg) { const m = mid(hip, kn, 0.86); cap(mid(hip, kn, 0.5), m, 0.079, 0.078, pan.h); }
    if (hard(leg)) { const m = mid(kn, an, 0.5); M.ell(kn[0], kn[1] + 0.028, kn[2], 0.052, 0.045, 0.058, shade(leg.h, 0.22), METAL); cap([m[0], m[1] + 0.03, m[2] + 0.1], [m[0], m[1] + 0.025, m[2] - 0.08], 0.036, 0.028, shade(leg.h, 0.12), METAL); cap(mid(hip, kn, 0.25).map((v, i) => (i === 1 ? v + 0.035 : v)), mid(hip, kn, 0.8).map((v, i) => (i === 1 ? v + 0.032 : v)), 0.058, 0.044, shade(leg.h, 0.06), METAL); if (set(leg) === 'esoscheletro') cap([m[0] + s * 0.02, m[1] + 0.058, m[2] + 0.07], [m[0] + s * 0.018, m[1] + 0.05, m[2] - 0.05], 0.011, 0.011, 0x40f0ff, GL); }
    const boot = feet?.id === 'boots', cF = feet ? feet.h : sk, mF = feet ? (boot ? GLOSS : null) : skin; if (boot) { cap(mid(kn, an, 0.52), an, 0.057, 0.05, cF, GLOSS); cap(mid(kn, an, 0.5), mid(kn, an, 0.56), 0.061, 0.061, shade(cF, 0.2), GLOSS); } cap(heel, toe, feet ? 0.043 : 0.036, feet ? 0.037 : 0.029, cF, mF); cap(an, [an[0], an[1] + 0.035, an[2] - 0.02], feet ? 0.044 : 0.036, feet ? 0.04 : 0.032, cF, mF);
    if (feet) { const so = boot ? 0x14121c : 0xf4f4ff, e = [heel[0], heel[1] - 0.012, max(0.014, heel[2] - 0.026)], g = [toe[0], toe[1] + 0.008, max(0.014, toe[2] - 0.022)]; cap(e, g, 0.03, 0.028, so, boot ? null : { zb: 0.002 }); if (!boot) cap([heel[0], heel[1] - 0.04, heel[2] + 0.02], [heel[0], heel[1] - 0.04, heel[2] + 0.035], 0.012, 0.012, 0x40f0ff, GL); }
  }

  // --- bacino e busto ---
  const br = (P.br || 0) * 0.004, hw2 = F ? 0.126 : 0.12; ell(0, -0.004, 0.845, hw2, 0.092, 0.085, skirt ? pan.h : cTh, skirt ? null : mTh); if (F) for (const s of [-1, 1]) ell(s * 0.052, -0.045, 0.83, 0.066, 0.056, 0.068, skirt ? pan.h : cTh, skirt ? null : mTh);
  ell(0, 0, 1.0, F ? 0.098 : 0.116, F ? 0.078 : 0.086, 0.15, cT, mT); ell(0, 0.004, 1.2, (F ? 0.132 : 0.158) + br, (F ? 0.09 : 0.102) + br, 0.145, cT, mT); if (F) for (const s of [-1, 1]) ell(s * 0.052, 0.068, 1.195, 0.058, 0.052, 0.056, cT, mT); else for (const s of [-1, 1]) ell(s * 0.066, 0.056, 1.235, 0.074, 0.054, 0.058, cT, mT);
  for (const s of [-1, 1]) cap(up(s * 0.03, -0.012, 1.375), up(s * (sw - 0.02), -0.008, SHO - 0.012), 0.05, 0.048, tank && !tor && !over ? sk : cT, tank && !tor && !over ? skin : mT); // trapezio: le spalle scendono dal collo
  if (!coat) { const cB = tor && hard(tor) ? shade(tor.h, -0.35) : 0x1c1a28; ell(0, 0, 0.905, F ? 0.112 : 0.121, 0.09, 0.024, cB, GLOSS); ell(0, 0.088, 0.905, 0.022, 0.012, 0.018, 0xd8c070, METAL); }
  if (shi && !tor && !over) { ell(0, 0, 0.935, F ? 0.108 : 0.12, 0.088, 0.03, shade(shi.h, -0.12)); if (long) { cap(up(0, 0.09, 0.98), up(0, 0.1, 1.28), 0.012, 0.012, shade(shi.h, 0.4)); } else if (!tank) { ell(0, 0.012, 1.355, 0.066, 0.06, 0.02, shade(shi.h, -0.28)); cap(up(-0.05, 0.106, 1.21), up(0.05, 0.106, 1.21), 0.012, 0.012, shade(shi.h, 0.55)); } }
  if (tor && !over) {
    if (hard(tor)) { ell(0, 0.03, 1.215, F ? 0.136 : 0.158, 0.098, 0.125, shade(tor.h, 0.1), METAL); for (const [z, k] of [[1.06, 0.115], [0.99, 0.11]]) ell(0, 0.018, z, k, 0.088, 0.042, shade(tor.h, -0.08), METAL); if (set(tor) === 'esoscheletro') { cap(up(-0.045, 0.133, 1.25), up(0, 0.14, 1.2), 0.013, 0.013, 0x40f0ff, GL); cap(up(0.045, 0.133, 1.25), up(0, 0.14, 1.2), 0.013, 0.013, 0x40f0ff, GL); cap(up(0, -0.1, 1.0), up(0, -0.105, 1.3), 0.026, 0.03, shade(tor.h, 0.25), METAL); } else if (set(tor) === 'composito') cap(up(0, 0.122, 1.12), up(0, 0.128, 1.3), 0.011, 0.011, 0xffb03a, GL); }
    else { ell(0, 0.022, 1.17, F ? 0.132 : 0.156, 0.098, 0.15, shade(tor.h, 0.06), mat(tor)); for (const s of [-1, 1]) cap(up(s * 0.085, 0.07, 1.33), up(s * 0.07, 0.108, 1.1), 0.018, 0.018, shade(tor.h, -0.3), GLOSS); if (set(tor) === 'kevlar') for (const s of [-1, 1]) ell(s * 0.055, 0.098, 1.02, 0.036, 0.022, 0.034, shade(tor.h, -0.2)); }
  }
  if (skirt) { const g = P.drag * 0.05; for (let i = 0; i < 7; i++) { const a = (i / 7) * TAU, lg = sin(a) >= 0 ? 1 : 0; cap(up(cos(a) * 0.07, sin(a) * 0.05, 0.86), [cos(a) * 0.135 + P.sx, sin(a) * 0.105 + (cos(a) < 0 ? P.Ly : P.Ry) * 0.3 - g + sin(P.wv * 2 + i) * 0.012 * P.drag, 0.55 + lg * 0.012], 0.064, 0.06, i % 2 ? pan.h : shade(pan.h, -0.1)); } }

  // --- giacca, cappotto, mantello, grembiule: seguono il corpo in ritardo ---
  if (over) jacket(M, over, P, S, up, cap, ell, F, coat, shi);
  if (E.waist) { cap(up(0, 0.075, 0.96), [P.sx, 0.1 + max(P.Ly, P.Ry) * 0.35, 0.53], 0.082, 0.088, E.waist.h); cap(up(-0.1, 0.06, 0.94), up(0.1, 0.06, 0.94), 0.016, 0.016, shade(E.waist.h, -0.35)); }
  if (E.cloak) { const c = E.cloak.h, d = P.drag, L = 0.98; for (let i = 0; i < 5; i++) { const s = (i - 2) / 2, wv = sin(P.wv * 1 + i * 1.1) * (0.012 + 0.05 * d), t = up(s * 0.135, -0.085 - (1 - s * s) * 0.02, SHO - 0.02), m = [t[0] * 1.15, t[1] - 0.05 - d * 0.16 + wv * 0.5, t[2] - L * 0.46 + d * 0.03], e = [s * 0.2 + P.sx, m[1] - 0.05 - d * 0.34 + wv, max(0.09, m[2] - L * 0.46 + d * 0.2)], h = shade(c, i % 2 ? -0.13 : 0); cap(t, m, 0.05, 0.058, h); cap(m, e, 0.058, 0.066, h); } cap(up(-0.12, 0.02, SHO + 0.015), up(0.12, 0.02, SHO + 0.015), 0.045, 0.045, shade(c, 0.12)); ell(0, 0.095, 1.33, 0.024, 0.012, 0.024, 0xffd84a, GL); }

  // --- braccia ---
  const A = S.arm, cUA = E.arms ? E.arms.h : over ? over.h : shi && !tank ? shi.h : sk, mUA = E.arms ? mat(E.arms) : over ? (coat ? null : GLOSS) : shi && !tank ? null : skin, sleeve = E.arms || over || long, cFA = E.arms ? E.arms.h : over ? over.h : long ? shi.h : sk, mFA = E.arms ? mat(E.arms) : over ? (coat ? null : GLOSS) : long ? null : skin, cH = E.hands ? E.hands.h : sk, mH = E.hands ? mat(E.hands) || GLOSS : skin;
  let wd = S.wd, grip = A.R.hd; const free = P.fall < 0.35 && arm, half = two && free && !gun && !['walk', 'walk1', 'run', 'run1', 'ride', 'rideM', 'stand', 'look', 'wrist'].includes(anim);
  if (free && gun && anim !== 'shoot' && anim !== 'war') wd = two ? S.dir(-0.62, 0.5, -0.6) : S.dir(-0.06, 0.62, -0.78); if (free && (half || (two && gun))) { const k = gun ? 0.27 : -0.24, t = [0, 1, 2].map((i) => grip[i] + wd[i] * k + (gun && i === 2 ? -0.03 : 0)); const [el, hd] = joint(A.L.sh, t, UARM, FARM, [-0.6, -0.25, -1]); A.L.el = el; A.L.hd = hd; }
  for (const k of ['L', 'R']) {
    const s = k === 'L' ? -1 : 1, { sh, el, hd } = A[k], m = (a, c, t) => [0, 1, 2].map((i) => lerp(a[i], c[i], t)); M.sph(sh[0], sh[1], sh[2], over ? 0.062 : 0.057, tank && !over && !E.arms ? sk : cUA, tank && !over && !E.arms ? skin : mUA);
    if (!sleeve && shi && !tank) { cap(sh, m(sh, el, 0.62), 0.058, 0.057, shi.h); cap(m(sh, el, 0.5), el, 0.046, 0.041, sk, skin); } else cap(sh, el, over ? 0.057 : 0.052, over ? 0.05 : 0.042, cUA, mUA);
    const fm = m(el, hd, 0.35); cap(el, fm, over ? 0.049 : 0.042, over ? 0.048 : 0.043, cFA, mFA); cap(fm, m(el, hd, 0.94), over ? 0.048 : 0.043, over ? 0.043 : 0.03, cFA, mFA); if (over || long) cap(m(el, hd, 0.86), m(el, hd, 0.95), over ? 0.046 : 0.038, over ? 0.046 : 0.038, shade(cFA, -0.28));
    const d = [0, 1, 2].map((i) => (hd[i] - el[i]) / FARM), fist = [0, 1, 2].map((i) => hd[i] + d[i] * 0.025); cap(hd, fist, 0.036, 0.034, cH, mH); cap([hd[0] - s * 0.022, hd[1] + 0.018, hd[2]], [fist[0] - s * 0.03, fist[1] + 0.03, fist[2] - 0.004], 0.014, 0.012, cH, mH); if (E.hands && hard(E.hands)) cap(m(el, hd, 0.72), m(el, hd, 0.98), 0.044, 0.046, shade(cH, 0.15), METAL);
    if (hard(E.arms)) { M.ell(sh[0] + s * 0.018, sh[1], sh[2] + 0.026, 0.078, 0.08, 0.066, shade(E.arms.h, 0.14), { ...METAL, rot: [0, s * 0.35, 0] }); cap(m(el, hd, 0.15), m(el, hd, 0.7), 0.05, 0.045, shade(E.arms.h, 0.05), METAL); M.sph(el[0], el[1], el[2], 0.048, shade(E.arms.h, -0.15), METAL); if (set(E.arms) === 'esoscheletro') cap(up(s * (sw + 0.035), 0.055, SHO + 0.02), up(s * (sw + 0.05), -0.01, SHO + 0.045), 0.011, 0.011, 0x40f0ff, GL); } else if (tor && !over && hard(tor)) M.ell(sh[0] + s * 0.008, sh[1], sh[2] + 0.018, 0.068, 0.07, 0.056, shade(tor.h, -0.06), METAL);
    if (k === 'L' && !E.arms) { const w = m(el, hd, 0.8); cap(w, m(el, hd, 0.86), over ? 0.05 : 0.036, over ? 0.05 : 0.036, 0x2a2e40, GLOSS); M.sph(w[0] + s * 0.03, w[1] + 0.012, w[2] + 0.022, 0.013, 0x40f0ff, GL); if (P.holo) M.box(w[0] + 0.02, w[1] + 0.09, w[2] + 0.1, 0.075, 0.004, 0.05, 0x40f0ff, { em: 1, a: 0.6, rot: [0.5, 0, 0] }); }
    if (P.cast) { const c = opt.castHue || 0x40f0ff; M.sph(hd[0], hd[1] + 0.06, hd[2] + 0.07, 0.05 + 0.014 * sin(f * 1.6 + s), c, GL); for (let i = 0; i < 3; i++) { const a = P.wv * s + (i * TAU) / 3; M.box(hd[0] + cos(a) * 0.12, hd[1] + 0.06 + sin(a) * 0.05, hd[2] + 0.07 + sin(a) * 0.1, 0.016, 0.004, 0.022, c, { em: 1, a: 0.85 }); } }
  }

  head(M, b, E, P, S, up, cap, ell, sk, skin, F);

  // --- armi, scudi, scia del colpo ---
  if (free) {
    const g = arm.t.g, d = wd, x = S.dir(1, 0, 0); let e = [d[1] * x[2] - d[2] * x[1], d[2] * x[0] - d[0] * x[2], d[0] * x[1] - d[1] * x[0]]; const l = hypot(...e); e = l < 0.25 ? S.dir(0, 0, 1) : e.map((v) => v / l); if (gun && e[2] < 0) e = e.map((v) => -v); weapon(M, g, arm.h, grip, d, e);
    if (P.flash) { const L = { pistol: 0.24, smg: 0.42, shotgun: 0.54, rifle: 0.62, railgun: 0.72 }[g] || 0.4, t = [0, 1, 2].map((i) => grip[i] + d[i] * L); M.sph(...t, 0.075 * P.flash, 0xfff2c0, GL); M.cap(t, [0, 1, 2].map((i) => t[i] + d[i] * 0.2 * P.flash), 0.05, 0.008, g === 'rifle' || g === 'railgun' ? arm.h : 0xffb04a, GL); }
    if (!gun && P.strike > 0.36 && P.strike < 0.82 && KEYS[anim]) { const L = { knife: 0.24, kryss: 0.4, saber: 0.56, broad: 0.52, mace: 0.48, club: 0.42, maul: 0.46, hammer: 0.56, axe: 0.46, axe2: 0.48, pole: 0.86, halberd: 0.9, spear: 0.84, staff: 0.62 }[g] || 0.62, col = arm.h !== 0x9aa4b8 ? mix(arm.h, 0xffffff, 0.35) : 0xd8ecff; let p = null, o = null; for (let i = 0; i <= 7; i++) { const s = skeleton(pose(anim, (P.strike - i * 0.026) * (n - 1), n, gear), F, sw, hx), t = [0, 1, 2].map((q) => s.arm.R.hd[q] + s.wd[q] * L * 0.97), u = [0, 1, 2].map((q) => s.arm.R.hd[q] + s.wd[q] * L * 0.72); if (p) { M.cap(p, t, 0.036 * (1 - (i - 1) / 7), 0.036 * (1 - i / 7) + 0.003, col, { em: 1, a: 0.7 - i * 0.07 }); if (i < 5) M.cap(o, u, 0.03 * (1 - (i - 1) / 5), 0.03 * (1 - i / 5) + 0.002, col, { em: 1, a: 0.4 - i * 0.06 }); } p = t; o = u; } }
  }
  if (lh && !lh.t.two && P.fall < 0.35) { const h = A.L.hd; if (lh.t.shield) shield(M, lh.t.g, lh.h, [h[0] - 0.045, h[1] + 0.045, h[2] + 0.05]); else weapon(M, lh.t.g, lh.h, h, [0, 0.45, 0.89], [0, 0.89, -0.45]); }
  return M;
}

// Il disconnesso: solo testa, mani e un velo che sfuma.
function ghost(M, P, S, sk, up, cap) {
  const w = P.wv; for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; cap(up(cos(a) * 0.07, sin(a) * 0.05, 1.2), [cos(a) * 0.17 + sin(w + i) * 0.03, sin(a) * 0.13 - P.drag * 0.16, 0.16 + (i % 2) * 0.07], 0.09, 0.03, i % 2 ? sk : 0xc8f4ff); } M.ell(...up(0, 0, 1.22), 0.16, 0.1, 0.15, sk, { a: 0.55 }); for (const k of ['L', 'R']) { const { sh, el, hd } = S.arm[k]; cap(sh, el, 0.05, 0.042, sk); cap(el, hd, 0.042, 0.024, sk); }
  const h = up(0, 0.015, 1.56); M.ell(...h, 0.1, 0.112, 0.125, sk, { a: 0.55 }); for (const s of [-1, 1]) M.sph(h[0] + s * 0.042, h[1] + 0.1, h[2] + 0.005, 0.02, 0xffffff, GL);
}

function jacket(M, o, P, S, up, cap, ell, F, coat, shi) {
  const h = o.h, d = P.drag, dark = shade(h, -0.25);
  ell(0, -0.008, 1.19, F ? 0.148 : 0.174, 0.112, 0.16, h, coat ? null : GLOSS); ell(0, -0.004, 1.0, F ? 0.12 : 0.136, 0.102, 0.13, h, coat ? null : GLOSS); for (const s of [-1, 1]) cap(up(s * 0.05, -0.03, 1.385), up(s * 0.066, 0.06, 1.33), 0.032, 0.026, shade(h, 0.16), coat ? null : GLOSS);
  if (o.id === 'jacket') { const c = shi ? shi.h : 0x2a2838; ell(0, 0.062, 1.16, 0.034, 0.066, 0.185, c); for (const s of [-1, 1]) cap(up(s * 0.045, 0.1, 1.33), up(s * 0.04, 0.115, 0.95), 0.017, 0.014, shade(h, 0.28), GLOSS); ell(0, -0.002, 0.9, F ? 0.124 : 0.136, 0.1, 0.035, dark); cap(up(-0.07, -0.118, 1.24), up(0.07, -0.118, 1.24), 0.013, 0.013, 0xff4ad8, GL); return; }
  const lo = o.id === 'trench' ? 0.36 : 0.13, n = 9, flow = (i, a) => sin(P.wv + i * 1.3) * (0.008 + 0.035 * d); // falde
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU + 0.2, x = cos(a), y = sin(a); if (o.id === 'trench' && y > 0.9) continue; const lg = (x < 0 ? P.Ly : P.Ry) * (y > 0 ? 0.55 : 0.3), t = up(x * 0.085, y * 0.058, 0.93), e = [x * (P.ride ? 0.2 : 0.155) + P.sx, y * 0.115 + lg - d * (y < 0 ? 0.2 : 0.09) + flow(i, a), (P.ride ? 0.5 : lo) + d * (y < 0 ? 0.09 : 0.03)], m = [(t[0] + e[0]) / 2 * 1.08, (t[1] + e[1]) / 2, (t[2] + e[2]) / 2], c = shade(h, i % 2 ? -0.12 : 0.02); cap(t, m, 0.062, 0.062, c); cap(m, e, 0.062, 0.06, c); }
  ell(0, 0, 0.925, F ? 0.118 : 0.13, 0.1, 0.022, dark, GLOSS); if (o.id === 'trench') { for (const s of [-1, 1]) cap(up(s * 0.035, 0.108, 1.3), up(s * 0.03, 0.112, 0.96), 0.02, 0.016, shade(h, 0.2)); cap(up(0, -0.125, 1.02), up(0, -0.122, 1.3), 0.012, 0.012, 0x40f0ff, GL); } else { cap(up(0, 0.118, 0.96), up(0, 0.118, 1.3), 0.014, 0.014, o.id === 'robe' ? 0x40f0ff : shade(h, -0.4), o.id === 'robe' ? GL : null); }
}

function head(M, b, E, P, S, up, cap, ell, sk, skin, F) {
  // la testa ha un giro proprio e resta dritta anche quando il busto si piega
  const nk = up(0, 0.004, 1.455), a = P.tw * 0.45 + P.hw, pt = P.ln * 0.55 - P.hp, ca = cos(a), sa = sin(a), cp = cos(pt), sp = sin(pt), at = (x, y, z) => { const z0 = z + 0.115, y1 = y * cp + z0 * sp, z1 = z0 * cp - y * sp; return [nk[0] + x * ca - y1 * sa, nk[1] + 0.012 + x * sa + y1 * ca, nk[2] + z1]; }, rot = [-pt, 0, a], el = (x, y, z, q, c, d, h, e) => M.ell(...at(x, y, z), q, c, d, h, { rot, ...e }), cp2 = (p, q, r1, r2, h, e) => M.cap(at(...p), at(...q), r1, r2, h, e);
  const hd = E.head, id = hd?.id, full = ['plt_head', 'cmp_head', 'lea_head', 'hood'].includes(id), hc = b.hc ?? 0x4a3020;
  cap(up(0, -0.004, 1.35), nk, F ? 0.042 : 0.05, F ? 0.038 : 0.045, E.neck ? E.neck.h : sk, E.neck ? GLOSS : skin); if (E.neck) ell(0, 0.004, 1.385, 0.074, 0.07, 0.036, E.neck.h, E.neck.t.ar?.set === 'esoscheletro' ? METAL : GLOSS);
  el(0, 0, 0.012, 0.092, 0.106, 0.112, sk, skin); el(0, 0.026, -0.055, F ? 0.06 : 0.07, 0.072, 0.056, sk, skin); // cranio e mascella
  if (!full) {
    for (const s of [-1, 1]) el(s * 0.092, -0.008, -0.008, 0.014, 0.02, 0.026, sk, skin); cp2([0, 0.1, 0.012], [0, 0.116, -0.022], 0.011, 0.015, shade(sk, 0.1), skin);
    if (id !== 'shades' && id !== 'visor') for (const s of [-1, 1]) { el(s * 0.038, 0.09, 0.008, 0.022, 0.016, 0.017, 0xf4f0f4); el(s * 0.036, 0.1, 0.006, 0.013, 0.012, 0.016, 0x1a1428); cp2([s * 0.02, 0.1, 0.037], [s * 0.058, 0.088, 0.036], 0.009, 0.007, b.hr === 0 ? shade(sk, -0.5) : shade(hc, -0.3)); }
    cp2([-0.022, 0.096, -0.058], [0.022, 0.096, -0.058], 0.008, 0.008, F ? mix(sk, 0xd83a5a, 0.5) : shade(sk, -0.35));
    if (b.bd) { if (b.bd !== 2) { el(0, 0.036, -0.075, 0.07, 0.07, b.bd === 3 ? 0.085 : 0.045, hc, HAIR); for (const s of [-1, 1]) cp2([s * 0.082, 0.02, -0.01], [s * 0.06, 0.06, -0.06], 0.02, 0.026, hc, HAIR); } cp2([-0.036, 0.1, -0.042], [0.036, 0.1, -0.042], 0.013, 0.013, hc, HAIR); }
    hair(el, cp2, b, F, hc, id === 'cap' || id === 'bandana', P);
  }
  if (!hd) return; const h = hd.h;
  if (id === 'shades') { cp2([-0.07, 0.092, 0.012], [0.07, 0.092, 0.012], 0.023, 0.023, h, GL); for (const s of [-1, 1]) cp2([s * 0.075, 0.075, 0.014], [s * 0.096, -0.02, 0.012], 0.01, 0.009, DK); }
  else if (id === 'visor') { cp2([-0.078, 0.082, 0.014], [0.078, 0.082, 0.014], 0.029, 0.029, h, GL); for (const s of [-1, 1]) cp2([s * 0.098, -0.02, 0.014], [s * 0.088, 0.062, 0.014], 0.024, 0.024, DK, GLOSS); }
  else if (id === 'cap') { el(0, -0.006, 0.055, 0.104, 0.116, 0.08, h); el(0, 0.12, 0.042, 0.07, 0.072, 0.014, shade(h, -0.25)); el(0, 0.108, 0.075, 0.02, 0.012, 0.018, 0xffffff, GL); }
  else if (id === 'bandana') { el(0, -0.002, 0.052, 0.102, 0.114, 0.076, h); const w = sin(P.wv) * 0.02; cp2([0, -0.105, 0.02], [0.03, -0.17 - P.drag * 0.05, -0.05 + P.drag * 0.05 + w], 0.024, 0.012, h); cp2([0, -0.105, 0.02], [-0.03, -0.16 - P.drag * 0.05, -0.07 + P.drag * 0.06 - w], 0.022, 0.01, shade(h, -0.15)); }
  else if (id === 'hood' || id === 'lea_head') { el(0, -0.02, 0.014, 0.118, 0.124, 0.138, h, id === 'lea_head' ? GLOSS : null); el(0, 0.07, -0.012, 0.074, 0.05, 0.082, mix(sk, 0x100820, 0.55)); for (const s of [-1, 1]) M.sph(...at(s * 0.034, 0.116, 0.002), 0.011, 0xe8f8ff, GL); if (id === 'hood') { cap(up(-0.09, 0.02, 1.36), up(0.09, 0.02, 1.36), 0.055, 0.055, h); el(0, -0.12, 0.03, 0.05, 0.05, 0.07, shade(h, -0.12)); } }
  else { const p = id === 'plt_head', v = p ? 0xff3a5a : 0x40f0ff; el(0, 0, 0.01, 0.112, 0.124, 0.134, h, METAL); el(0, 0.05, -0.066, 0.08, 0.076, 0.054, shade(h, -0.18), METAL); cp2([-0.066, 0.1, 0.014], [0.066, 0.1, 0.014], p ? 0.022 : 0.017, p ? 0.022 : 0.017, v, GL); if (p) { cp2([0, -0.1, 0.13], [0, 0.08, 0.142], 0.02, 0.018, shade(h, 0.3), METAL); for (const s of [-1, 1]) el(s * 0.108, 0.0, 0.0, 0.022, 0.045, 0.045, shade(h, 0.15), METAL); } }
}
function hair(el, cp, b, F, c, capped, P) {
  const k = b.hr ?? 1; if (!k) return; const d = P.drag || 0, w = sin(P.wv || 0) * (0.008 + 0.03 * d), D = shade(c, -0.18), H = HAIR; if (k === 3) { el(0, -0.022, 0.03, 0.096, 0.106, 0.104, shade(c, -0.55), H); } else { const s = capped ? 0.94 : 1; el(0, -0.026, 0.04, 0.104 * s, 0.11 * s, 0.1 * s, c, H); if (!capped) { cp([-0.07, 0.06, 0.09], [0.05, 0.082, 0.095], 0.036, 0.04, c, H); cp([-0.085, 0.02, 0.05], [-0.09, 0.03, 0], 0.026, 0.014, D, H); cp([0.085, 0.02, 0.05], [0.09, 0.03, 0], 0.026, 0.014, D, H); } }
  if (k === 2 || k === 6) { const L = k === 6 ? -0.34 : -0.16; for (const x of [-0.062, 0, 0.062]) cp([x, -0.082, 0.02], [x * 1.15, -0.1 - d * 0.14 + w, L + d * 0.08], 0.05, 0.034, x ? c : D, H); for (const s of [-1, 1]) cp([s * 0.088, -0.02, 0.03], [s * 0.094, -0.03 - d * 0.05 + w, -0.12], 0.032, 0.02, c, H); }
  else if (k === 3 && !capped) for (let i = 0; i < 7; i++) { const t = i / 6, y = 0.088 - t * 0.2; cp([0, y, 0.105 - t * t * 0.05], [0, y - 0.02 - d * 0.03, 0.105 - t * t * 0.05 + 0.085 * sin(PI * (0.25 + t * 0.6))], 0.03, 0.012, i % 2 ? D : c, H); }
  else if (k === 4) { el(0, -0.13, 0.07, 0.04, 0.04, 0.04, D, H); cp([0, -0.15, 0.06], [w, -0.19 - d * 0.1, -0.06 + d * 0.06], 0.036, 0.04, c, H); cp([w, -0.19 - d * 0.1, -0.06 + d * 0.06], [w * 2, -0.2 - d * 0.2, -0.22 + d * 0.16], 0.04, 0.014, c, H); }
  else if (k === 5 && !capped) for (const [x, y, z] of [[-0.075, 0.02, 0.07], [0.075, 0.02, 0.07], [0, 0.07, 0.1], [0, -0.02, 0.125], [-0.055, -0.07, 0.08], [0.055, -0.07, 0.08], [-0.05, 0.05, 0.11], [0.05, 0.05, 0.11]]) cp([x, y, z], [x * 1.75, y * 1.6 - d * 0.03, z + 0.075], 0.036, 0.006, x > 0 ? c : D, H);
  else if (k === 7) { for (const s of [-1, 1]) cp([s * 0.09, -0.01, 0.045], [s * 0.1, 0.004 - d * 0.03, -0.1], 0.034, 0.032, c, H); cp([0, -0.09, 0.02], [0, -0.1, -0.09], 0.075, 0.066, D, H); cp([-0.06, 0.084, 0.07], [0.06, 0.084, 0.07], 0.03, 0.03, c, H); }
  if (F && k === 1) { cp([0, -0.085, 0.02], [0, -0.09, -0.05], 0.07, 0.05, D, H); }
}
