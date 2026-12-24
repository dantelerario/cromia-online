// Passo e corsa delle figure a due gambe. Il ciclo comincia quando il piede sinistro tocca terra; il destro è mezzo ciclo dopo.
// Il piede in appoggio resta fermo sul terreno e rotola: tallone, pianta, punta. Il resto del corpo segue i tempi di una corsa vera:
// bacino basso a metà appoggio e alto in volo, spalle opposte al bacino, gomiti e polsi in leggero ritardo.
const { sin, cos, PI, min, max, sqrt, floor } = Math, TAU = PI * 2;
const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t);
const wave = (ph, k) => cos(TAU * (ph - k)); // 1 quando la fase vale k

export const LEG = 0.762; // coscia più gamba nel corpo di base
// Piede: caviglia a 0.088 da terra, tallone dietro, avampiede e punta davanti. Le dita si piegano quando il tallone si alza.
const HEEL = -0.058, BALL = 0.085, BZ = 0.03, TIP = 0.168, AZ = 0.088;
export const toe = (p) => (p > 0 ? p * p * 0.3 : p);
// dove va la caviglia, rispetto al piede piatto, se il piede si inclina di p (positivo: tallone su)
export function roll(p) {
  if (p <= 0) { const c = cos(p), s = sin(p); return [HEEL - HEEL * c + AZ * s, HEEL * s + AZ * c - AZ]; }
  const q = toe(p), cq = cos(q), sq = sin(q), c = cos(p), s = sin(p), y1 = BALL - TIP, y2 = -BALL, z2 = AZ - BZ; return [TIP + y1 * cq + BZ * sq + y2 * c + z2 * s, -y1 * sq + BZ * cq - y2 * s + z2 * c - AZ];
}

// Due modi di andare. tr: strada coperta in appoggio; fr: quanta ne sta davanti al bacino; swing: [istante, avanti, alto, inclinazione] del piede in volo
const WALK = { tr: 0.86, d0: 0.47, d1: 0.64, fr: 0.395, p0: -0.3, p1: 1.02, k1: 0.16, k2: 0.5, q: 1.7, ref: 1.6, swing: [[0.26, -0.38, 0.135, 0.92], [0.52, -0.02, 0.09, 0.36], [0.78, 0.3, 0.045, -0.18]] };
const RUN = { tr: 0.8, d0: 0.2, d1: 0.35, fr: 0.355, p0: -0.1, p1: 1.16, k1: 0.12, k2: 0.38, q: 1.35, ref: 2.93, swing: [[0.2, -0.5, 0.25, 1.38], [0.42, -0.28, 0.365, 1.1], [0.63, 0.13, 0.28, 0.48], [0.83, 0.37, 0.135, 0.0]] };

function stance(K, st, du, A, u) { const p0 = K.p0 * A, p1 = K.p1 * (0.35 + 0.65 * A), p = u < K.k1 ? p0 * (1 - ease(u / K.k1)) : u < K.k2 ? 0 : p1 * ((u - K.k2) / (1 - K.k2)) ** K.q, r = roll(p); return [st * du * (K.fr - u) + r[0], r[1], p]; }
// posizione di un piede: [avanti, alto, inclinazione]; curva continua anche nella velocità
function step(K, ph, st, A) {
  ph -= floor(ph); const du = clamp(K.tr / st, K.d0, K.d1); if (ph < du) return stance(K, st, du, A, ph / du);
  const e = 0.004, a = stance(K, st, du, A, 1), a1 = stance(K, st, du, A, 1 - e), b = stance(K, st, du, A, 0), b1 = stance(K, st, du, A, e), W = 1 - du, S = (st * du) / K.tr, up = 0.25 + 0.75 * A, k = [[0, ...a], ...K.swing.map(([t, y, z, p]) => [t, y * S, z * up, p * (0.4 + 0.6 * A)]), [1, ...b]], u = (ph - du) / W; let i = 0; while (i < k.length - 2 && u > k[i + 1][0]) i++;
  const h = k[i + 1][0] - k[i][0], t = (u - k[i][0]) / h, t2 = t * t, t3 = t2 * t, out = [0, 0, 0, min(u, 1 - u)];
  const tan = (j, c) => { if (j === 0) return ((a[c - 1] - a1[c - 1]) / (e * du)) * W * (c === 1 ? 1 : 0.55); if (j === k.length - 1) return ((b1[c - 1] - b[c - 1]) / (e * du)) * W * (c === 1 ? 0.8 : 0.4); const h0 = k[j][0] - k[j - 1][0], h1 = k[j + 1][0] - k[j][0]; return (((k[j][c] - k[j - 1][c]) / h0) * h1 + ((k[j + 1][c] - k[j][c]) / h1) * h0) / (h0 + h1); };
  for (let c = 1; c < 4; c++) out[c - 1] = (2 * t3 - 3 * t2 + 1) * k[i][c] + (t3 - 2 * t2 + t) * h * tan(i, c) + (3 * t2 - 2 * t3) * k[i + 1][c] + (t3 - t2) * h * tan(i + 1, c); return out;
}

// Quanto terreno copre un ciclo, in caselle, alla velocità v (caselle al secondo): chi va più forte allunga il passo più di quanto lo affretti.
export const strideAt = (v, run, s = 1) => max(0.25, v / (lerp(0.665 + 0.27 * v, 0.975 + 0.097 * v, run) / sqrt(s)));

const FOOT = ['Ly', 'Lz', 'Lp', 'Ry', 'Rz', 'Rp'];
// P: posa da riempire. o: { run 0..1, st: lunghezza del ciclo in misure del modello, k: { scala gamba, H: portamento dell'arma, carry, two, gun } }
export function gait(P, ph, o) {
  const run = o.run, ls = o.ls || 1, st = o.st / ls, cyc = (K, R) => {
    const A = clamp(st / K.ref, 0.12, 1.12), a = min(1, A), F = { A }, w = R ? 0.05 : 0.027, du = clamp(K.tr / st, K.d0, K.d1), hi = du / 2 + 0.25, am = 0.036 * clamp((0.5 - du) / 0.23, 0.6, 1.1);
    const L = step(K, ph, st, a), Q = step(K, ph + 0.5, st, a); F.Ly = L[0] * ls; F.Lz = L[1] * ls; F.Lp = L[2]; F.Ry = Q[0] * ls; F.Rz = Q[1] * ls; F.Rp = Q[2]; F.fl = (L[3] || 0) * 0.9; F.fr = (Q[3] || 0) * 0.9;
    F.sz = (R ? -0.022 - max(0, 0.036 - am) * 0.9 - am + am * cos(2 * TAU * (ph - hi)) : -0.05 + 0.019 * cos(2 * TAU * (ph - 0.32))) * ls * lerp(0.4, 1, a); F.sx = -(R ? 0.012 : 0.024) * wave(ph, 0.24) * a; F.sy = (R ? 0.01 : 0.006) * cos(2 * TAU * (ph - 0.42)) * a;
    F.hy = -(R ? 0.17 : 0.13) * wave(ph, R ? 0.94 : 0.0) * A; F.tw = (R ? 0.3 : 0.17) * wave(ph, R ? 0.965 : 0.025) * A; F.pr = (R ? 0.085 : 0.075) * wave(ph, R ? 0.13 : 0.13) * a; F.cr = -(R ? 0.075 : 0.05) * wave(ph, 0.17) * a;
    F.ln = (R ? 0.235 * a + 0.02 : 0.055) + (R ? 0.03 : 0.012) * cos(2 * TAU * (ph - 0.2)) * a; F.pp = (R ? 0.05 : 0.02) * cos(2 * TAU * (ph - 0.33)) * a; F.out = w * a;
    const arm = (s, t) => { const c = wave(t, R ? 0.965 : 0.02), c2 = cos(2 * TAU * (t - (R ? 0.965 : 0.02))), e = wave(t, R ? 0.03 : 0.1), f = wave(t, R ? 0.07 : 0.14); return R // c = 1: la gamba dello stesso lato è avanti, il braccio è dietro
      ? { p: (-0.1 - 0.62 * c - 0.07 * c2) * a + 0.05, e: lerp(0.6, 1.62, a) - 0.24 * e * a, r: 0.2 + 0.07 * c, i: 0.34 - 0.2 * c, w: 0.22 * f * a } : { p: 0.03 - 0.4 * c * A, e: 0.34 - 0.2 * e * a, r: 0.13 + 0.025 * c, i: 0.16 - 0.06 * c, w: 0.2 * f * a }; };
    F.l = arm(-1, ph); F.r = arm(1, ph + 0.5); return F;
  };
  const W = run < 0.999 ? cyc(WALK, 0) : null, U = run > 0.001 ? cyc(RUN, 1) : null, F = !W ? U : !U ? W : (() => { const r = { l: {}, r: {} }; for (const k in W) if (k !== 'l' && k !== 'r') r[k] = lerp(W[k], U[k], run); for (const k in W.l) { r.l[k] = lerp(W.l[k], U.l[k], run); r.r[k] = lerp(W.r[k], U.r[k], run); } return r; })();
  // il bacino non sta mai più in alto di quanto la gamba in appoggio possa arrivare
  const hx = o.hx || 0.09, top = (s, y, z) => { const n = y - (s * hx * sin(F.hy) + F.sy), L = LEG * ls * 0.994; return z + sqrt(max(0.05, L * L - n * n - 0.002)) - LEG * ls; }; let lim = 1;
  for (const [s, y, z, u] of [[-1, F.Ly, F.Lz, F.fl], [1, F.Ry, F.Rz, F.fr]]) lim = min(lim, top(s, y, z) + u); { const k = 0.02, h = clamp(0.5 + (0.5 * (lim - F.sz)) / k, 0, 1); F.sz = lerp(lim, F.sz, h) - k * h * (1 - h); }
  for (const k of FOOT) P[k] = F[k]; P.Ly += max(0, P.Lp) * 0.045; P.Lz -= max(0, P.Lp) * 0.075; P.Ry += max(0, P.Rp) * 0.045; P.Rz -= max(0, P.Rp) * 0.075; // humanBones aggiunge da sé una parte del rotolamento
  P.sx = F.sx; P.sy = F.sy; P.sz = F.sz; P.Lx = -F.out + F.sx * 0.3; P.Rx = -F.out - F.sx * 0.3; P.La = P.Ra = lerp(0.09, 0.045, run); P.hy = F.hy; P.tw = F.tw; P.pr = F.pr; P.cr = F.cr; P.pp = F.pp; P.ln = F.ln;
  P.hw = -F.tw * 0.42; P.hp = F.ln * 0.45 - lerp(0.03, 0.05, run); P.hr = -F.cr * 0.3; P.drag = lerp(0.4, 1, run) * min(1, F.A); P.wv = ph * TAU;
  const H = o.H, set = (K, a) => { P[K + 'p'] = a.p; P[K + 'e'] = a.e; P[K + 'r'] = a.r; P[K + 'i'] = a.i; P[K + 'w'] = a.w; }; set('l', F.l); if (!H) { set('r', F.r); return P; }
  // con un'arma in pugno il braccio oscilla meno e l'arma rimbalza appena in ritardo
  const q = o.carry === 'blade' || o.gun ? 0.45 : 0.16, sw = F.r.p - (run ? -0.05 : 0.03), b = cos(2 * TAU * (ph - 0.2)) * min(1, F.A); P.rp = H.rp + sw * q; P.re = H.re + (q > 0.2 ? 0.45 * run : 0) - 0.05 * b; P.rr = H.rr + 0.04 * run; P.ri = H.ri; P.rw = 0; P.wp = H.wp + sw * 0.1 + run * (o.carry === 'long' ? -0.42 : o.carry === 'heavy' ? 0 : 0.25) + 0.05 * b; if (o.two && o.gun) { P.tw *= 0.55; P.hw *= 0.55; } return P;
}
