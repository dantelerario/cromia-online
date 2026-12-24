// Movimento dei personaggi umani: pose continue nel tempo, fusione tra un'animazione e l'altra, scheletro a 32 ossa.
// x = destra, y = avanti, z = alto. Una persona è alta circa 1,75 caselle.
import { Bones, ID, Rx, Ry, Rz, mul, app, limb, aim, lerp, clamp, ease, norm, add, sub, dot, cross, mix3 } from './bones.js';
import { joint } from './gait.js';
import { gait, toe, LEG } from './locomotion.js';
import { MOVES, more } from './moves.js';

const { sin, cos, PI, max, min, abs, hypot } = Math, TAU = PI * 2;
export const B = { pel: 0, abd: 1, che: 2, nek: 3, hea: 4, lua: 5, lfa: 6, lha: 7, rua: 8, rfa: 9, rha: 10, lth: 11, lsh: 12, lft: 13, lto: 14, rth: 15, rsh: 16, rft: 17, rto: 18, tai: 19, ck1: 20, ck2: 21, ck3: 22, bkl: 23, bkr: 24, frl: 25, frr: 26, wpr: 27, wpl: 28, fxr: 29, fxl: 30, hol: 31 };
// misure a riposo
export const Z = { hip: 0.85, knee: 0.465, ank: 0.088, waist: 0.98, che: 1.1, neck: 1.405, head: 1.475, sho: 1.315, elb: 1.06, wri: 0.815 };
export const LOOPS = new Set(['stand', 'look', 'wrist', 'walk', 'run', 'war', 'ride', 'rideM', 'cast', 'medit', 'sit']);
// Quanto terreno copre un ciclo di passi, in caselle: lega i piedi al movimento vero.
export const STRIDE = { walk: 1.86, run: 3.42 };

export const REST = { sx: 0, sy: 0, sz: -0.008, ln: 0.02, tw: 0, hy: 0, hp: 0, hw: 0, hr: 0, Ly: 0.035, Lz: 0, Lp: 0, Lx: 0.02, La: 0.16, Ry: -0.035, Rz: 0, Rp: 0, Rx: 0.02, Ra: 0.16, lp: 0.06, lr: 0.16, le: 0.24, li: 0.12, rp: 0.06, rr: 0.16, re: 0.24, ri: 0.12, wp: 1.95, wy: 0, drag: 0, wv: 0, fall: 0, br: 0, ride: 0, rein: 0, orb: 0, holo: 0, con: 0, flash: 0, grip: 0, yaw: 0, bk: 0, roll: 0, kn: 0, sway: 0, pr: 0, cr: 0, pp: 0, lw: 0, rw: 0 };
const ARMED = { blade: { rp: 0.1, rr: 0.2, re: 0.55, ri: 0.05, wp: 1.12, wy: -0.08 }, long: { rp: 0.42, rr: 0.34, re: 0.95, ri: 0, wp: 3.0, wy: 0 }, heavy: { rp: 0.4, rr: 0.24, re: 1.8, ri: 0.3, wp: 4.16, wy: 0.12 }, rifle: { rp: 0.16, rr: 0.26, re: 1.68, ri: 0.42, wp: 1.0, wy: -0.75 } };
const READY = { sz: -0.06, ln: 0.1, tw: -0.5, hy: -0.25, hw: 0.24, Ly: 0.22, Ry: -0.22, Lx: 0.04, Rx: 0.06, Rp: 0.2, rp: 0.62, rr: 0.42, re: 1.45, ri: 0.72, wp: 1.38, wy: -0.5, grip: 1 };
const GUARD = { sz: -0.06, ln: 0.12, tw: -0.28, hy: -0.2, hw: 0.2, Ly: 0.21, Lx: 0.04, Ry: -0.23, Rx: 0.06, Rp: 0.25, lp: 0.55, lr: 0.24, le: 1.35, li: 0.5, rp: 0.5, rr: 0.34, re: 1.15, ri: 0.15, wp: 2.3, wy: -0.15, grip: 1 };
// Attacchi: [istante, variazioni]. Caricamento, colpo, accompagnamento, ritorno.
export const KEYS = {
  slash: [[0, GUARD], [0.3, { sz: -0.03, ln: -0.04, tw: 0.62, hy: 0.25, hw: -0.4, Ly: 0.2, Ry: -0.24, rp: 2.35, rr: 0.75, re: 1.25, ri: -0.2, wp: 3.9, wy: 0.5, lp: 0.9, le: 0.9 }], [0.52, { sz: -0.09, ln: 0.2, tw: -0.45, hy: -0.2, hw: 0.25, Ly: 0.34, Ry: -0.26, Rp: 0.5, rp: 1.25, rr: 0.05, re: 0.18, ri: 0.45, wp: 1.55, wy: -0.55, lp: -0.35, lr: 0.5, le: 0.8 }], [0.7, { sz: -0.09, ln: 0.24, tw: -0.72, hy: -0.25, hw: 0.35, Ly: 0.34, Ry: -0.26, Rp: 0.55, rp: 0.7, rr: -0.2, re: 0.3, ri: 0.8, wp: 1.05, wy: -1.25, lp: -0.5, lr: 0.5, le: 0.7 }], [1, GUARD]],
  slash2: [[0, GUARD], [0.3, { sz: -0.06, ln: 0.1, tw: -0.75, hy: -0.25, hw: 0.4, Ly: 0.22, Ry: -0.22, rp: 0.95, rr: -0.25, re: 1.1, ri: 1.1, wp: 1.7, wy: -1.7, lp: 0.4, le: 1 }], [0.52, { sz: -0.08, ln: 0.14, tw: 0.3, hy: 0.1, hw: -0.1, Ly: 0.32, Ry: -0.26, Rp: 0.45, rp: 1.35, rr: 0.35, re: 0.15, ri: -0.1, wp: 1.65, wy: 0.35, lp: -0.3, lr: 0.45, le: 0.9 }], [0.7, { sz: -0.07, ln: 0.1, tw: 0.62, hy: 0.2, hw: -0.35, Ly: 0.3, Ry: -0.24, Rp: 0.45, rp: 1.4, rr: 0.85, re: 0.25, ri: -0.3, wp: 1.9, wy: 1.3, lp: -0.3, lr: 0.4, le: 0.9 }], [1, GUARD]],
  chop: [[0, GUARD], [0.36, { sz: 0, ln: -0.14, tw: 0.3, hy: 0.1, hw: -0.2, Ly: 0.16, Ry: -0.22, rp: 2.75, rr: 0.25, re: 0.75, ri: 0, wp: 4.2, wy: 0, lp: 1.2, le: 0.7 }], [0.56, { sz: -0.12, ln: 0.36, tw: -0.25, hy: -0.15, hw: 0.1, hp: 0.2, Ly: 0.34, Ry: -0.26, Rp: 0.55, rp: 1.05, rr: 0.05, re: 0.12, ri: 0.3, wp: 1.45, wy: -0.1, lp: 0.1, lr: 0.4, le: 0.8 }], [0.74, { sz: -0.13, ln: 0.4, tw: -0.3, hy: -0.15, hw: 0.1, hp: 0.2, Ly: 0.34, Ry: -0.26, Rp: 0.55, rp: 0.72, rr: 0, re: 0.12, ri: 0.3, wp: 0.95, wy: -0.1, lp: 0, lr: 0.4, le: 0.8 }], [1, GUARD]],
  thrust: [[0, GUARD], [0.34, { sz: -0.08, sy: -0.05, ln: 0.02, tw: 0.75, hy: 0.35, hw: -0.55, Ly: 0.12, Ry: -0.26, Rp: 0.1, rp: -0.45, rr: 0.35, re: 1.85, ri: 0, wp: 1.62, wy: -0.55, lp: 1.2, lr: 0.1, le: 0.4 }], [0.55, { sz: -0.15, sy: 0.12, ln: 0.26, tw: -0.5, hy: -0.25, hw: 0.35, Ly: 0.46, Ry: -0.3, Rp: 0.75, rp: 1.42, rr: 0.02, re: 0.05, ri: 0.1, wp: 1.6, wy: 0.35, lp: -0.6, lr: 0.4, le: 0.6 }], [0.7, { sz: -0.15, sy: 0.12, ln: 0.26, tw: -0.5, hy: -0.25, hw: 0.35, Ly: 0.46, Ry: -0.3, Rp: 0.75, rp: 1.4, rr: 0.02, re: 0.05, ri: 0.1, wp: 1.6, wy: 0.35, lp: -0.6, lr: 0.4, le: 0.6 }], [1, GUARD]],
  heavy: [[0, { ...GUARD, rp: 0.7, re: 0.9, wp: 2.4 }], [0.36, { sz: -0.02, ln: -0.12, tw: 0.8, hy: 0.35, hw: -0.55, Ly: 0.2, Ry: -0.26, rp: 2.3, rr: 0.35, re: 1.15, ri: 0.35, wp: 3.9, wy: 0.35 }], [0.56, { sz: -0.13, ln: 0.3, tw: -0.4, hy: -0.2, hw: 0.2, Ly: 0.38, Ry: -0.28, Rp: 0.6, rp: 1.3, rr: 0, re: 0.2, ri: 0.35, wp: 1.5, wy: -0.35 }], [0.74, { sz: -0.13, ln: 0.36, tw: -0.8, hy: -0.3, hw: 0.4, Ly: 0.38, Ry: -0.28, Rp: 0.65, rp: 0.8, rr: -0.1, re: 0.35, ri: 0.7, wp: 1, wy: -1 }], [1, { ...GUARD, rp: 0.7, re: 0.9, wp: 2.4 }]],
  punch: [[0, GUARD], [0.3, { sz: -0.05, ln: 0.06, tw: 0.55, hy: 0.25, hw: -0.4, Ly: 0.2, Ry: -0.22, rp: 0.1, rr: 0.3, re: 2, ri: 0, lp: 1, le: 1.5 }], [0.55, { sz: -0.09, ln: 0.2, tw: -0.62, hy: -0.3, hw: 0.45, Ly: 0.3, Ry: -0.26, Rp: 0.7, rp: 1.55, rr: 0, re: 0.05, ri: 0.15, lp: 0.5, le: 1.9 }], [1, GUARD]],
  punch2: [[0, GUARD], [0.28, { sz: -0.05, ln: 0.08, tw: -0.5, hy: -0.2, hw: 0.35, Ly: 0.2, Ry: -0.22, lp: 0.2, le: 1.9, rp: 0.8, re: 1.7 }], [0.52, { sz: -0.08, ln: 0.18, tw: 0.4, hy: 0.15, hw: -0.25, Ly: 0.32, Ry: -0.24, Rp: 0.4, lp: 1.55, lr: 0, le: 0.05, li: 0.15, rp: 0.6, re: 1.9 }], [1, GUARD]],
};
Object.assign(KEYS, more(GUARD));
export const GESTURES = Object.keys(MOVES);
// Un colpo è un movimento solo, non pose in fila: ogni articolazione passa per le chiavi senza fermarsi (curva di Hermite monotona),
// e il gesto risale la catena del corpo: prima bacino e busto, poi braccio, per ultimo il polso con l'arma.
const LEAD = { hy: 0.035, sy: 0.03, Ly: 0.03, Lp: 0.03, Ry: 0.02, Rp: 0.02, tw: 0.022, ln: 0.015, sz: 0.02, lp: -0.01, le: -0.015, re: -0.008, ri: -0.012, wp: -0.02, wy: -0.026, hp: -0.02 }, PLAN = new WeakMap();
function plan(l) { let q = PLAN.get(l); if (q) return q; q = {}; const n = l.length, T = l.map((k) => k[0]); for (const c in REST) { const V = l.map((k) => k[1][c] ?? REST[c]), D = V.map((v, i) => { if (!i || i === n - 1) return 0; const a = (v - V[i - 1]) / (T[i] - T[i - 1]), b = (V[i + 1] - v) / (T[i + 1] - T[i]); return a * b <= 0 ? 0 : Math.sign(a) * min(3 * min(Math.abs(a), Math.abs(b)), Math.abs(a + b) / 2); }); if (V.some((v) => v !== V[0])) q[c] = [T, V, D, V[0]]; else q[c] = [null, V]; } PLAN.set(l, q); return q; }
function keyed(l, t) { const Q = plan(l), r = {}, w = min(1, min(t, 1 - t) * 8); for (const c in Q) { const [T, V, D] = Q[c]; if (!T) { r[c] = V[0]; continue; } const u = clamp(t + (LEAD[c] || 0) * w, 0, 1); let i = 0; while (i < T.length - 2 && u > T[i + 1]) i++; const h = T[i + 1] - T[i], s = clamp((u - T[i]) / h, 0, 1), s2 = s * s, s3 = s2 * s; r[c] = (2 * s3 - 3 * s2 + 1) * V[i] + (s3 - 2 * s2 + s) * h * D[i] + (3 * s2 - 2 * s3) * V[i + 1] + (s3 - s2) * h * D[i + 1]; } r.grip = 1; return r; }
const curve = (l, t) => { const x = clamp(t, 0, 1) * (l.length - 1), i = min(l.length - 2, Math.floor(x)); return lerp(l[i], l[i + 1], x - i); };

// t: frazione del ciclo (animazioni continue) o avanzamento 0..1 (gesti). g: { w: armato, two, gun }. A: ampiezza dei passi
export function pose(anim, t, g, A = 1) {
  const w = t * TAU, H = g.w ? ARMED[g.gun ? (g.two ? 'rifle' : 'blade') : g.carry || 'blade'] : null, P = { ...REST, ...H };
  switch (anim) {
    // A: ampiezza (numero) oppure { st: lunghezza del ciclo, run: 0 passo .. 1 corsa }
    case 'walk': case 'run': { const n = typeof A === 'number', r = anim === 'run' ? 1 : 0, z = g.Z || Z; gait(P, t, { run: n ? r : A.run, st: (n ? (STRIDE[anim] / 1.16) * A * (g.Z ? (z.hip - z.ank) / LEG : 1) : A.st), ls: (z.hip - z.ank) / LEG, hx: g.hx, H, carry: g.carry, gun: g.gun, two: g.two }); break; }
    case 'stand': case 'look': case 'wrist': {
      const b = sin(w), k = anim === 'stand' ? 0 : ease(min(1, min(t, 1 - t) * 5)), q = anim === 'stand' ? b : sin(w * 2); P.sz = -0.012 + 0.006 * q; P.br = q; P.sx = 0.012; P.Rx = 0.04; P.Ly = 0.05; P.Ry = -0.04; P.lr += 0.02 * q; P.rr += 0.02 * q; P.ln = 0.015 + 0.012 * q; P.wv = w; P.drag = 0.02;
      if (anim === 'look') { P.hw = sin(w) * 0.95 * k; P.tw = P.hw * 0.25; P.hp = 0.06 * k; } if (anim === 'wrist') { P.lp = lerp(P.lp, 0.75, k); P.le = lerp(P.le, 1.55, k); P.li = lerp(P.li, 0.85, k); P.hp = -0.3 * k; P.hw = 0.25 * k; P.holo = clamp(k * 4 - 3, 0, 1); } break;
    }
    case 'war': { Object.assign(P, g.gun && g.two ? READY : GUARD, g.gun && !g.two ? { rp: 1.1, rr: 0.05, re: 0.45, ri: 0.3, wp: 1.45, wy: -0.28, lp: 1.0, le: 0.7, li: 0.55 } : g.w ? null : { rp: 0.7, re: 1.6, ri: 0.4 }); const b = sin(w), c = sin(w * 2 + 0.6), d = cos(w); P.sz += 0.014 * c - 0.006; P.sy += 0.022 * b; P.sx = 0.016 * d; P.br = b; P.ln += 0.02 * b; P.tw += 0.05 * d; P.hw -= 0.04 * d; P.hr = 0.015 * d; P.Rp += 0.1 * max(0, b); P.lp += 0.06 * b; P.le += 0.07 * c; P.rp += 0.05 * d; P.re -= 0.05 * b; P.wp += 0.1 * b; P.wy += 0.07 * d; P.wv = w; break; }
    case 'shoot': { const n = g.burst ? 3 : 1, u = n > 1 ? min(0.999, t * 1.9) : t, r = n > 1 && u < 0.999 ? 0.35 + 0.5 * curve([1, 0.5, 0.15, 0], (u * n) % 1) : curve([0.3, 1, 0.75, 0.5, 0.3, 0.16, 0.06, 0], t); Object.assign(P, READY, g.two ? { sy: -0.03 * r, ln: 0.08 - 0.1 * r, rp: 0.74 + r * 0.1, re: 1.36 - r * 0.05, wp: PI / 2 + r * 0.1, wy: -0.5 } : { sy: -0.02 * r, ln: 0.08 - 0.12 * r, tw: 0.12, hy: 0.2, hw: -0.05, rp: 1.47 + r * 0.14, rr: 0, re: 0.1 + r * 0.2, ri: 0.32, wp: PI / 2 + r * 0.16, wy: 0.12, lp: 1.42 + r * 0.12, lr: 0, le: 0.12, li: 0.42 }); P.flash = n > 1 ? (u < 0.999 ? max(0, 1 - ((u * n) % 1) * 1.8) : 0) : t < 0.24 ? 1 - t * 4 : 0; break; }
    // si programma: tastiera e schermo olografici davanti al petto, dita che battono
    case 'cast': { const b = sin(w), q = cos(w), k1 = max(0, sin(w * 5)) * 0.13, k2 = max(0, sin(w * 5 + 2.4)) * 0.13; Object.assign(P, { sz: -0.05 + 0.008 * b, ln: 0.07, Ly: 0.13, Ry: -0.13, Lx: 0.05, Rx: 0.05, hp: -0.16 + 0.03 * q, hw: 0.08 * b, lp: 0.72 + k1 + 0.05 * q, lr: 0.06 + 0.05 * b, le: 1.12 - k1 * 0.6, li: 0.42, rp: 0.72 + k2 - 0.05 * q, rr: 0.06 - 0.05 * b, re: 1.12 - k2 * 0.6, ri: 0.42, wp: 2.6, orb: 0.8, con: 1 }); P.wv = w; P.drag = 0.18; break; }
    case 'hit': { const k = curve([0.2, 1, 0.75, 0.35, 0], t); Object.assign(P, { sy: -0.09 * k, sz: -0.01 - 0.07 * k, ln: -0.42 * k, tw: 0.45 * k, hp: -0.4 * k, hw: 0.3 * k, Ly: 0.12, Ry: -0.2, lp: -0.25 * k, lr: 0.5 * k + 0.12, le: 0.9, rp: 0.3 - 0.4 * k, rr: 0.5 * k + 0.12, re: 0.9, wp: 1.6 }); break; }
    case 'die': { const a = ease(min(1, t / 0.42)), b = ease(clamp((t - 0.3) / 0.7, 0, 1)), bo = b > 0.98 ? 0 : max(0, sin(clamp((t - 0.85) / 0.15, 0, 1) * PI)) * 0.03; Object.assign(P, { sz: -0.3 * a * (1 - b) + bo, ln: 0.3 * a * (1 - b) - 0.08 * b, hp: lerp(-0.4 * a, 0.12, b), hw: 0.55 * b, hr: 0.25 * b, Ly: 0.08, Ry: -0.1 - 0.02 * b, Rp: 0.8 * a * (1 - b) - 0.35 * b, Lp: -0.4 * b, Lx: 0.03 + 0.11 * b, Rx: 0.03 + 0.07 * b, Rz: 0.16 * b, La: 0.16 + 0.4 * b, Ra: 0.16 + 0.5 * b, lp: 0.2 - 0.25 * b, lr: 0.3 + 0.85 * b, le: 0.5, li: -0.35 * b, rp: 0.2 - 0.25 * b, rr: 0.3 + 0.6 * b, re: 0.7 - 0.3 * b, ri: 0 }); P.fall = b; break; }
    case 'ride': case 'rideM': { const m = anim === 'rideM', b = sin(w); Object.assign(P, { ride: 1, rein: 1, ln: m ? 0.48 : 0.22, sy: -0.2, sz: -0.3 + 0.004 * b, hp: m ? 0.32 : 0.1, Ly: 0.1, Ry: 0.1, Lz: 0.27, Rz: 0.27, Lx: 0.1, Rx: 0.1, Lp: 0.1, Rp: 0.1, La: 0.05, Ra: 0.05 }); if (!g.w) Object.assign(P, { lp: 0.9, rp: 0.9, le: 0.5, re: 0.5 }); P.drag = m ? 1 : 0.05; P.wv = w; break; }
    default: if (KEYS[anim]) { Object.assign(P, keyed(KEYS[anim], t)); P.strike = t; P.drag = 0.3; P.wv = t * 5; } else if (MOVES[anim]) { MOVES[anim](t, P, g); P.wv = t * 6; P.drag = max(P.drag, 0.06); }
  }
  return P;
}

export const dims = (F) => (F ? { sw: 0.158, hx: 0.084 } : { sw: 0.19, hx: 0.09 });
const GRIP = 0.062;

// Riempie lo scheletro. k = { F, w, two, gun, shield, off, len }. Restituisce i punti utili alla scena
export function humanBones(P, k, out = new Bones(32)) {
  const { sw, hx } = k.sw ? k : dims(k.F), D = k.Z || Z, UA = D.sho - D.elb, FA = D.elb - D.wri, TH = D.hip - D.knee, SH = D.knee - D.ank, S = out, ln = P.ln, dr = P.drag, wv = P.wv, up0 = P.ride * 0.06;
  const bk = P.bk, Ap = mul(Ry(bk * 0.4 + P.pr), Rx(ln * 0.4 + P.pp), Rz(P.hy)), Aa = mul(Ry(bk * 0.75 + (P.pr + P.cr) * 0.5), Rx(ln * 0.75 + P.pp * 0.4), Rz(lerp(P.hy, P.tw, 0.45))), Ac = mul(Ry(bk + P.cr), Rx(ln * 1.12), Rz(P.tw)), An = mul(Rx(ln * 0.8 - P.hp * 0.4), Rz(P.tw * 0.7 + P.hw * 0.4)), Ah = mul(Rz(P.tw * 0.45 + P.hw), Rx(ln * 0.45 - P.hp), Ry(P.hr));
  const o0 = [0, 0, D.hip], p0 = [P.sx, P.sy, D.hip + P.sz + up0], go = (o, A, p, q) => add(p, app(A, [q[0] - o[0], q[1] - o[1], q[2] - o[2]]));
  const oa = [0, 0, D.waist - 0.02], pa = go(o0, Ap, p0, oa), oc = [0, 0, D.che], pc = go(oa, Aa, pa, oc), on = [0, -0.012, D.neck - 0.02], pn = go(oc, Ac, pc, on), oh = [0, 0.004, D.head], ph = go(on, An, pn, oh);
  S.set(0, o0, Ap, p0); S.set(1, oa, Aa, pa); S.set(2, oc, Ac, pc, 1 + P.br * 0.004); S.set(3, on, An, pn); S.set(4, oh, Ah, ph); S.p = { hea: ph };
  // coda di capelli: resta indietro
  { const o = [0, -0.1, 1.66], p = go(oh, Ah, ph, o); S.set(19, o, mul(Rz(P.tw * 0.45 + P.hw), Rx(ln * 0.3 + dr * 0.85 + sin(wv * 2) * 0.12 * (0.2 + dr)), Ry(sin(wv) * 0.16 * (0.25 + dr) + P.sway * 0.8)), p); }
  // gambe
  const leg = {};
  for (const [s, i] of [[-1, 11], [1, 15]]) {
    const K = s < 0 ? 'L' : 'R', oH = [s * hx, 0, D.hip], pH = go(o0, Ap, p0, oH), fp = P[K + 'p'], an = [s * (hx + P[K + 'x']) + P.sx * 0.3, P[K + 'y'] - max(0, fp) * 0.045, D.ank + P[K + 'z'] + max(0, fp) * 0.075], [kn, a2] = joint(pH, an, TH, SH, [s * (P.ride ? 0.7 : 0.1 + P.kn * 1.5) + sin(s * P[K + 'a']) * 0.6, 1 - P.kn * 0.7, 0.05 + P.kn * 0.35]);
    const gx = norm(add(Ap[0], [0, 0, 0])), d1 = add(kn, pH, -1), d2 = add(a2, kn, -1), G = P.ride ? norm([Ap[0][0], Ap[0][1], -0.2 * s]) : gx, A1 = limb(d1, G), A2 = limb(d2, A1[0]); S.set(i, oH, A1, pH); S.set(i + 1, [s * hx, 0, D.knee], A2, kn);
    const ya = -s * P[K + 'a'] + P.hy * 0.15, Af = mul(Rz(ya), Rx(fp)), oF = [s * hx, 0, D.ank]; S.set(i + 2, oF, Af, a2); const oT = [s * hx, 0.085, 0.03], pT = go(oF, Af, a2, oT); S.set(i + 3, oT, mul(Rz(ya), Rx(toe(fp))), pT); leg[K] = Math.atan2(d1[1], -d1[2]);
  }
  // braccia
  const arm = {}, right = Ac[0], dir = (x, y, z) => app(Ac, [x, y, z]);
  for (const s of [-1, 1]) {
    const K = s < 0 ? 'l' : 'r', p = P[K + 'p'], r = P[K + 'r'], e = P[K + 'e'], q = P[K + 'i'], oS = [s * sw, -0.006, D.sho], rise = max(0, p - 1.1) * 0.022 + max(0, r - 0.5) * 0.03, sh = go(oc, Ac, pc, [s * (sw - rise * 0.6), -0.006 + max(0, p - 0.6) * 0.012, D.sho + rise]), d1 = dir(s * sin(r), sin(p) * cos(r), -cos(p) * cos(r)), r2 = r * 0.5 - q, d2 = dir(s * sin(r2), sin(p + e) * cos(r2), -cos(p + e) * cos(r2)); arm[K] = { s, oS, sh, el: add(sh, d1, UA), hd: add(add(sh, d1, UA), d2, FA) };
  }
  // in sella le mani libere stanno sul manubrio
  if (P.rein > 0.5) for (const H of [arm.l, arm.r]) { if (H.s > 0 ? k.w : k.off || (k.w && k.two)) continue; const [el, hd] = joint(H.sh, [H.s * 0.205, 0.14, 0.775], UA, FA, [H.s * 0.8, -0.3, -0.7]); H.el = el; H.hd = hd; }
  // arma: direzione e taglio
  let wd = dir(sin(P.wy) * sin(P.wp), cos(P.wy) * sin(P.wp), -cos(P.wp)); wd = norm(wd); const up = abs(P.fall) < 0.35 && abs(P.roll) < 0.35, R = arm.r, L = arm.l, on2 = up && k.w;
  const hand = (H, o, d, held) => { // mano: chiusa sull'impugnatura oppure morbida
    const f = norm(add(H.hd, H.el, -1)), s = H.s; let A; if (held) { const c = abs(dot(f, d)), z = norm(add([-f[0] * (1.05 - c), -f[1] * (1.05 - c), -f[2] * (1.05 - c)], Ac[2], c * c * 0.8)); A = aim(d, z); A = [cross(A[2], norm(add(z, A[2], -dot(z, A[2])))), A[2], A[1]]; } else A = mul(limb(f, right), Rx(-0.12 + (s < 0 ? P.lw : P.rw)), Rz(s * 0.35)); return A; };
  let edge = cross(wd, right); edge = hypot(...edge) < 0.3 ? dir(0, 0, -1) : norm(edge); if (k.gun && edge[2] < 0) edge = [-edge[0], -edge[1], -edge[2]];
  const AR = hand(R, null, k.gun ? edge : wd, on2 && k.w), gR = add(R.hd, AR[2], -GRIP); 
  const Aw = aim(wd, edge), two = k.two && on2 && (P.grip > 0.5 || k.gun); if (two) { let hd, q = k.gun ? 0.3 : -0.24; for (; ; q -= 0.03) { const t = add(gR, wd, q); hd = add(t, k.gun ? [0, 0, -1] : AR[2], k.gun ? GRIP * 0.55 : GRIP); if (!k.gun || q < 0.13 || hypot(...sub(hd, L.sh)) < UA + FA - 0.004) break; } const [el, h2] = joint(L.sh, hd, UA, FA, [-0.6, -0.25, -1]); L.el = el; L.hd = h2; }
  for (const [H, i] of [[L, 5], [R, 8]]) { const A1 = limb(add(H.el, H.sh, -1), right), A2 = limb(add(H.hd, H.el, -1), mix3(right, A1[0], 0.5)), s = H.s; S.set(i, H.oS, A1, H.sh); S.set(i + 1, [s * sw, -0.006, D.elb], A2, H.el); H.A = A2; }
  S.set(10, [sw, -0.006, D.wri], AR, R.hd); const AL = hand(L, null, two ? wd : k.off ? dir(0, 0.45, 0.89) : wd, two || (k.off && up) || k.shield); S.set(7, [-sw, -0.006, D.wri], AL, L.hd);
  if (on2) S.set(27, [0, 0, 0], Aw, gR); else S.hide(27); S.p.tip = on2 ? add(gR, wd, k.len || 0.6) : null; S.p.mid = on2 ? add(gR, wd, (k.len || 0.6) * 0.45) : null; if (k.fa && up) { const f = norm(add(R.hd, R.el, -1)); S.p.tip = add(R.hd, f, 0.46); S.p.mid = add(R.hd, f, 0.16); } S.p.gR = gR;
  if (k.shield && up) { const m = mix3(L.el, L.hd, 0.62), c = clamp((P.lp + P.le) / 1.5, 0, 1), n = norm(mix3(dir(-1, 0.25, 0), dir(-0.35, 1, 0.05), c)); S.set(28, [0, 0, 0], aim(dir(0, 0.05, 1), n), add(m, n, 0.055)); } else if (k.off && up) S.set(28, [0, 0, 0], aim(dir(0, 0.45, 0.89), dir(0, 0.89, -0.45)), add(L.hd, AL[2], -GRIP)); else S.hide(28);
  // mantello e falde
  { const a1 = max(ln * 1.1, ln * 1.1 + 0.03) + dr * 0.42 + sin(wv) * 0.03 * (0.3 + dr), a2 = max(a1 * 0.55, max(0, -min(leg.L, leg.R)) * 0.5) + dr * 0.55 + sin(wv + 1.2) * 0.1 * (0.12 + dr), a3 = a2 * 0.75 + dr * 0.3 + sin(wv * 2 + 2) * 0.12 * (0.1 + dr), Zy = Rz(P.tw * 0.7), o1 = [0, -0.1, 1.36], q1 = go(oc, Ac, pc, o1), o2 = [0, -0.125, 0.96], o3 = [0, -0.125, 0.55], sy = P.sway, A1 = mul(Rx(a1), Zy, Ry(sy * 0.4 + bk * 0.5)), A2 = mul(Rx(a2), Zy, Ry(sin(wv) * 0.03 + sy)), A3 = mul(Rx(a3), Zy, Ry(sin(wv + 0.8) * 0.05 + sy * 1.5)), q2 = go(o1, A1, q1, o2), q3 = go(o2, A2, q2, o3); S.set(20, o1, A1, q1); S.set(21, o2, A2, q2); S.set(22, o3, A3, q3); }
  for (const [i, s, f] of [[23, -1, 0], [24, 1, 0], [25, -1, 1], [26, 1, 1]]) { const l = leg[s < 0 ? 'L' : 'R'], sp = P.ride ? 0.5 : 0.045, a = f ? -max(l * 0.92, l * 0.25) + dr * 0.06 : -min(l * 0.85, l * 0.2) + dr * 0.3 + sin(wv * 2 + s) * 0.05 * dr, o = [s * 0.08, f ? 0.06 : -0.06, D.waist - 0.04]; S.set(i, o, mul(Ap, Rx(a - ln * 0.4), Ry(-s * sp)), go(o0, Ap, p0, o)); }
  // effetti: vampa o frammenti di interfaccia nelle mani, schermo al polso o davanti al petto
  if (P.flash > 0.02 && on2) S.set(29, [0, 0, 0], Aw, add(gR, wd, k.len || 0.4), 0.5 + P.flash * 0.7); else if (P.orb > 0.05) S.set(29, [0, 0, 0], mul(Rz(wv), Rx(wv * 2)), add(R.hd, dir(0, 0.09, 0.07)), P.orb * (0.9 + 0.15 * sin(wv * 3))); else S.hide(29);
  if (P.orb > 0.05) S.set(30, [0, 0, 0], mul(Rz(-wv), Rx(wv * 2)), add(L.hd, dir(0, 0.09, 0.07)), P.orb * (0.9 + 0.15 * cos(wv * 3))); else S.hide(30);
  if (P.con > 0.05) S.set(31, [0, 0, 0], mul(Ac, Rx(-0.3)), go(oc, Ac, pc, [0, 0.47, 1.27]), P.con * 1.9); else if (P.holo > 0.05) S.set(31, [0, 0, 0], mul(Ac, Rx(-0.42)), add(mix3(L.el, L.hd, 0.85), dir(0.02, 0.07, 0.15)), P.holo); else S.hide(31);
  if (P.fall) { const a = P.fall * PI * 0.5, s = sin(a), c = cos(a), A = [[1, 0, 0], [0, c, s], [0, -s, c]]; S.whole(A, [0, 0.8 * s, 0.13 * abs(s)]); }
  if (P.roll) { const a = P.roll * PI * 0.5, s = sin(a), c = cos(a); S.whole([[c, 0, -s], [0, 1, 0], [s, 0, c]], [-0.62 * s, 0, 0.19 * abs(s)]); }
  if (P.yaw) S.whole(Rz(P.yaw), [0, 0, 0]);
  return S;
}
export { ID };
