// Mini renderer software: trasforma solidi semplici (sfere, capsule, scatole, cilindri) in sprite pixel art
// con ombreggiatura a gradini, luce di contorno magenta/ciano e bordo scuro. Nessuna immagine esterna.
import { hash2 } from '../shared/const.js';

export const TW = 44, TH = 22;            // tile a rombo
export const UNIT = 22 * Math.SQRT2;              // pixel per unità di mondo (1 unità = 1 tile)
const R2 = Math.SQRT1_2, C30 = Math.sqrt(3) / 2;
export const ZPX = UNIT * C30;             // pixel per unità di altezza

export function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }
export const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export const hex = (h) => '#' + (h & 0xffffff).toString(16).padStart(6, '0');
export function mix(a, b, t) { const A = rgb(a), B = rgb(b); return (Math.round(A[0] + (B[0] - A[0]) * t) << 16) | (Math.round(A[1] + (B[1] - A[1]) * t) << 8) | Math.round(A[2] + (B[2] - A[2]) * t); }

// Rampa a 8 toni: le ombre virano al viola, le luci si scaldano appena.
const ramps = new Map(), TONES = [0.26, 0.38, 0.52, 0.67, 0.82, 0.97, 1.13, 1.32];
function ramp(h) {
  let r = ramps.get(h); if (r) return r; const c = rgb(h); r = new Float32Array(24);
  TONES.forEach((k, i) => { const s = k < 0.7 ? (0.7 - k) * 0.6 : 0, l = k > 1 ? (k - 1) * 0.4 : 0, q = [c[0] * k * (1 - s) + 46 * s + 255 * l, c[1] * k * (1 - s) + 18 * s + 240 * l, c[2] * k * (1 - s) + 82 * s + 255 * l]; for (let j = 0; j < 3; j++) r[i * 3 + j] = Math.max(0, Math.min(255, q[j])); });
  if (ramps.size > 4000) ramps.clear(); ramps.set(h, r); return r;
}

// Costruttore di modelli. Coordinate locali: x = destra, y = avanti, z = alto.
export class Model {
  // la direzione può essere frazionaria: serve a far girare i personaggi senza scatti
  constructor(dir = 3, scale = 1, tall = 1) { const a = (dir * Math.PI) / 4; this.p = []; this.s = scale; this.tl = tall; this.fx = Math.sin(a); this.fy = -Math.cos(a); this.pre = null; }
  // locale -> spazio vista (u destra, v alto, w verso chi guarda)
  pt(x, y, z) {
    if (this.pre) [x, y, z] = this.pre(x, y, z); const s = this.s; x *= s; y *= s; z *= s * this.tl;
    const wx = -this.fy * x + this.fx * y, wy = this.fx * x + this.fy * y, q = (wx + wy) * R2; return [(wx - wy) * R2, z * C30 - q * 0.5, q * C30 + z * 0.5];
  }
  vec(x, y, z) { const a = this.pt(0, 0, 0), b = this.pt(x, y, z); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; }
  sph(x, y, z, r, c, o) { const q = this.pt(x, y, z); this.p.push({ k: 0, c: q, r: r * this.s, h: c, ...o }); return this; }
  // capsula fra due punti, anche rastremata
  cap(a, b, ra, rb, c, o) { const A = this.pt(...a), B = this.pt(...b); this.p.push({ k: 4, c: A, b: B, r: ra * this.s, r2: rb * this.s, h: c, ...o }); return this; }
  axes(rot) { let X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1]; if (rot) { const [rx, ry, rz] = rot, f = (v) => { let [x, y, z] = v, t; if (rx) { t = y * Math.cos(rx) - z * Math.sin(rx); z = y * Math.sin(rx) + z * Math.cos(rx); y = t; } if (ry) { t = x * Math.cos(ry) + z * Math.sin(ry); z = -x * Math.sin(ry) + z * Math.cos(ry); x = t; } if (rz) { t = x * Math.cos(rz) - y * Math.sin(rz); y = x * Math.sin(rz) + y * Math.cos(rz); x = t; } return [x, y, z]; }; X = f(X); Y = f(Y); Z = f(Z); } this.k3 = [1, 1, 1]; return [X, Y, Z].map((v, i) => { const q = this.vec(...v), l = Math.hypot(...q) || 1; this.k3[i] = l; return [q[0] / l, q[1] / l, q[2] / l]; }); }
  // scatola: centro, semi-lati, rotazione
  box(x, y, z, hx, hy, hz, c, o = {}) { const e = this.axes(o.rot); this.p.push({ k: 1, c: this.pt(x, y, z), e, d: [hx * this.k3[0], hy * this.k3[1], hz * this.k3[2]], h: c, ...o }); return this; }
  ell(x, y, z, a, b, d, c, o = {}) { const e = this.axes(o.rot); this.p.push({ k: 2, c: this.pt(x, y, z), e, d: [a * this.k3[0], b * this.k3[1], d * this.k3[2]], h: c, ...o }); return this; }
  // cilindro lungo l'asse z locale (ruotabile)
  cyl(x, y, z, r, hh, c, o = {}) { const e = this.axes(o.rot); this.p.push({ k: 3, c: this.pt(x, y, z), e, d: [(r * (this.k3[0] + this.k3[1])) / 2, ((o.r2 || r) * (this.k3[0] + this.k3[1])) / 2, hh * this.k3[2]], h: c, ...o }); return this; }
  render(opt) { return rasterize(this.p, opt); }
}

// Luce da sinistra, dall'alto, verso chi guarda.
const LX = -0.42, LY = 0.66, LZ = 0.62, HL = Math.hypot(LX, LY, LZ + 1), HX = LX / HL, HY = LY / HL, HZ = (LZ + 1) / HL;
let cap = 0, D, R_, G_, B_, F_;
const scratch = (n) => { if (n > cap) { cap = Math.ceil(n * 1.4); D = new Float32Array(cap); R_ = new Float32Array(cap); G_ = new Float32Array(cap); B_ = new Float32Array(cap); F_ = new Uint8Array(cap); } D.fill(-1e9, 0, n); F_.fill(0, 0, n); };
// materiali: 0 stoffa, 1 metallo, 2 pelle umana, 3 capelli, 4 lucido
export const METAL = { m: 1 }, SKIN = { m: 2 }, HAIR = { m: 3, tex: (x, y) => 0.8 + 0.42 * hash2(Math.floor(x + y * 0.35), Math.floor(y / 5), 4) }, GLOSS = { m: 4 };

export function rasterize(prims, { zoom = 1, outline = true, rim = 1, pad = 2, flat = false, alpha = 1, crease = 0.12, ss = zoom > 1.5 ? 1 : 2 } = {}) {
  const Z = zoom * ss, U = UNIT * Z; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of prims) {
    if (p.k === 4) { const { c, b, r, r2 } = p; p.x0 = Math.min(c[0] - r, b[0] - r2); p.x1 = Math.max(c[0] + r, b[0] + r2); p.y0 = Math.min(-c[1] - r, -b[1] - r2); p.y1 = Math.max(-c[1] + r, -b[1] + r2); } else { const R = p.k === 0 ? p.r : p.k === 3 ? Math.hypot(Math.max(p.d[0], p.d[1]), p.d[2]) : Math.hypot(p.d[0], p.d[1], p.d[2]); p.x0 = p.c[0] - R; p.x1 = p.c[0] + R; p.y0 = -p.c[1] - R; p.y1 = -p.c[1] + R; }
    if (p.x0 < x0) x0 = p.x0; if (p.x1 > x1) x1 = p.x1; if (p.y0 < y0) y0 = p.y0; if (p.y1 > y1) y1 = p.y1;
  }
  if (x1 < x0) return { c: newCanvas(1, 1), e: newCanvas(1, 1), ox: 0, oy: 0, w: 1, h: 1, hit: new Uint8Array(1) };
  // dal più vicino al più lontano: i pixel coperti si scartano prima di calcolarne il colore
  const key = (p) => (p.a ?? 1) < 0.98 ? -9 : p.k === 4 ? Math.max(p.c[2] + p.r, p.b[2] + p.r2) : p.c[2] + (p.k ? Math.min(p.d[0], p.d[1], p.d[2]) : p.r); for (const p of prims) p.o = key(p); prims = prims.slice().sort((a, b) => b.o - a.o);
  const u1 = UNIT * zoom, ox = Math.ceil(-x0 * u1) + pad, oy = Math.ceil(-y0 * u1) + pad, W = ox + Math.ceil(x1 * u1) + pad, H = oy + Math.ceil(y1 * u1) + pad, w2 = W * ss, h2 = H * ss, OX = ox * ss, OY = oy * ss; scratch(w2 * h2);
  for (const p of prims) {
    const k = p.k, cx = p.c[0], cy = p.c[1], cz = p.c[2] + (p.zb || 0), px0 = Math.max(0, Math.floor(p.x0 * U + OX)), px1 = Math.min(w2 - 1, Math.ceil(p.x1 * U + OX)), py0 = Math.max(0, Math.floor(p.y0 * U + OY)), py1 = Math.min(h2 - 1, Math.ceil(p.y1 * U + OY)), R = ramp(p.h), E = p.em ? rgb(p.h) : null, al = Math.round(255 * (p.a ?? 1)), mt = p.m || 0;
    let bx, by, bz, dr, qa, qe, blob; if (k === 4) { bx = p.b[0] - cx; by = p.b[1] - cy; bz = p.b[2] - p.c[2]; dr = p.r2 - p.r; qa = dr * dr - bx * bx - by * by; qe = qa - bz * bz; blob = qa > -1e-5; }
    for (let py = py0; py <= py1; py++) for (let px = px0; px <= px1; px++) {
      const u = (px + 0.5 - OX) / U - cx, v = -(py + 0.5 - OY) / U - cy; let t, nx, ny, nz;
      if (k === 0) { const d = p.r * p.r - u * u - v * v; if (d <= 0) continue; t = Math.sqrt(d); nx = u / p.r; ny = v / p.r; nz = t / p.r; }
      else if (k === 4) { // capsula rastremata: il punto più vicino a chi guarda si trova in forma chiusa
        const qb = p.r * dr + u * bx + v * by, qc = p.r * p.r - u * u - v * v; let s;
        if (blob) { const F1 = qa + 2 * qb + qc, z0 = qc > 0 ? Math.sqrt(qc) : -1e9, z1 = F1 > 0 ? bz + Math.sqrt(F1) : -1e9; if (z0 < -1e8 && z1 < -1e8) continue; s = z0 >= z1 ? 0 : 1; }
        else { const ds = qa * qc - qb * qb; if (ds >= 0) continue; s = (-qb - bz * Math.sqrt(ds / qe)) / qa; s = s < 0 ? 0 : s > 1 ? 1 : s; }
        const F = qa * s * s + 2 * qb * s + qc; if (F <= 0) continue; const f = Math.sqrt(F), r = p.r + dr * s; t = bz * s + f; if (cz + t <= D[py * w2 + px]) continue; nx = (u - bx * s) / r; ny = (v - by * s) / r; nz = f / r;
      }
      else if (k === 1) { const e = p.e, h = p.d; let far = 1e9, near = -1e9, ax = 0, sg = 1; for (let i = 0; i < 3; i++) { const o = u * e[i][0] + v * e[i][1], d = e[i][2]; if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h[i]) { far = -1e9; break; } continue; } let a1 = (-h[i] - o) / d, a2 = (h[i] - o) / d; const s = d > 0 ? 1 : -1; if (a1 > a2) { const q = a1; a1 = a2; a2 = q; } if (a2 < far) { far = a2; ax = i; sg = s; } if (a1 > near) near = a1; } if (near > far || far < -1e8) continue; t = far; nx = e[ax][0] * sg; ny = e[ax][1] * sg; nz = e[ax][2] * sg; }
      else if (k === 2) { const e = p.e, h = p.d; let A = 0, B = 0, C = -1, o0 = 0, o1 = 0, o2 = 0, d0 = 0, d1 = 0, d2 = 0; o0 = (u * e[0][0] + v * e[0][1]) / h[0]; d0 = e[0][2] / h[0]; o1 = (u * e[1][0] + v * e[1][1]) / h[1]; d1 = e[1][2] / h[1]; o2 = (u * e[2][0] + v * e[2][1]) / h[2]; d2 = e[2][2] / h[2]; A = d0 * d0 + d1 * d1 + d2 * d2; B = o0 * d0 + o1 * d1 + o2 * d2; C += o0 * o0 + o1 * o1 + o2 * o2; const q = B * B - A * C; if (q <= 0) continue; t = (-B + Math.sqrt(q)) / A; if (cz + t <= D[py * w2 + px]) continue; const g0 = (o0 + t * d0) / h[0], g1 = (o1 + t * d1) / h[1], g2 = (o2 + t * d2) / h[2]; nx = g0 * e[0][0] + g1 * e[1][0] + g2 * e[2][0]; ny = g0 * e[0][1] + g1 * e[1][1] + g2 * e[2][1]; nz = g0 * e[0][2] + g1 * e[1][2] + g2 * e[2][2]; const l = Math.sqrt(nx * nx + ny * ny + nz * nz) || 1; nx /= l; ny /= l; nz /= l; }
      else { const e = p.e, r = p.d[0], h = p.d[2], kk = (p.d[1] - r) / (2 * h), o1 = u * e[0][0] + v * e[0][1], o2 = u * e[1][0] + v * e[1][1], o3 = u * e[2][0] + v * e[2][1], d1 = e[0][2], d2 = e[1][2], d3 = e[2][2]; const rm = r + kk * h, A = d1 * d1 + d2 * d2 - kk * kk * d3 * d3, B = o1 * d1 + o2 * d2 - kk * d3 * (rm + kk * o3), C = o1 * o1 + o2 * o2 - (rm + kk * o3) * (rm + kk * o3); let far = 1e9, near = -1e9, lid = false; if (Math.abs(A) > 1e-7) { const q = B * B - A * C; if (q <= 0) continue; const s = Math.sqrt(q); far = (-B + s) / A; near = (-B - s) / A; if (near > far) { const z = near; near = far; far = z; } } else if (C > 0) continue; if (Math.abs(d3) > 1e-6) { let a1 = (-h - o3) / d3, a2 = (h - o3) / d3; if (a1 > a2) { const q = a1; a1 = a2; a2 = q; } if (a2 < far) { far = a2; lid = true; } if (a1 > near) near = a1; } else if (Math.abs(o3) > h) continue; if (near > far) continue; t = far; if (lid) { const s = d3 > 0 ? 1 : -1; nx = e[2][0] * s; ny = e[2][1] * s; nz = e[2][2] * s; } else { const a1 = o1 + t * d1, a2 = o2 + t * d2, l = Math.sqrt(a1 * a1 + a2 * a2) || 1; nx = (a1 * e[0][0] + a2 * e[1][0]) / l; ny = (a1 * e[0][1] + a2 * e[1][1]) / l; nz = (a1 * e[0][2] + a2 * e[1][2]) / l; } }
      const z = cz + t, i = py * w2 + px; if (z <= D[i]) continue;
      if (E) { if (al < 250 && F_[i]) { const q = al / 255; R_[i] += (E[0] - R_[i]) * q; G_[i] += (E[1] - G_[i]) * q; B_[i] += (E[2] - B_[i]) * q; F_[i] = 3; continue; } D[i] = z; const b = 0.75 + 0.35 * nz, w = 40 * nz * nz; R_[i] = E[0] * b + w; G_[i] = E[1] * b + w; B_[i] = E[2] * b + w; F_[i] = al < 250 ? 4 : 2; continue; }
      D[i] = z; let l = flat ? 0.75 : 0.24 + 0.76 * Math.max(0, nx * LX + ny * LY + nz * LZ); if (mt === 2) l = l * 0.86 + 0.14; if (p.tex) l *= p.tex(px / ss, py / ss);
      let q = l * 7.2; q = q < 0 ? 0 : q > 6.999 ? 6.999 : q; const q0 = q | 0, fr = (q - q0) < 0.5 ? 0 : (q - q0 - 0.5) * 2, j = q0 * 3; let r = R[j] + (R[j + 3] - R[j]) * fr, g = R[j + 1] + (R[j + 4] - R[j + 1]) * fr, b = R[j + 2] + (R[j + 5] - R[j + 2]) * fr;
      if (mt && mt !== 2) { let s = nx * HX + ny * HY + nz * HZ; if (s > 0.6) { s *= s; s *= s; const s8 = s * s; if (mt === 1) { const w = s8 * s8 * 190 + s * 26; r += w; g += w; b += w * 1.06; } else if (mt === 3) { const w = s8 * 70; r += w; g += w; b += w; } else { const w = s8 * s * 120; r += w; g += w; b += w; } } if (mt === 1 && ny < -0.15) { const w = (-0.15 - ny) * 60; r += w * 0.7; b += w; } }
      if (rim) { const e = 1 - nz, m = (nx < -0.5 ? -nx - 0.5 : 0) * e * rim, c = (nx > 0.45 ? nx - 0.45 : 0) * e * rim; r += 130 * m; g += 16 * m + 86 * c; b += 100 * m + 128 * c; }
      R_[i] = r; G_[i] = g; B_[i] = b; F_[i] = 1;
    }
  }
  // ombre proprie: si cammina verso la luce sulla mappa di profondità
  if (!flat) { const st = [0.045, 0.09, 0.15, 0.23, 0.33].map((t) => [Math.round(LX * t * U), -Math.round(LY * t * U), LZ * t]).filter(([a, b]) => a || b); for (let y = 0; y < h2; y++) for (let x = 0; x < w2; x++) { const i = y * w2 + x; if (F_[i] !== 1) continue; const z = D[i]; for (let q = 0; q < st.length; q++) { const s = st[q], X = x + s[0], Y = y + s[1]; if (X < 0 || Y < 0 || Y >= h2) break; const d = D[Y * w2 + X] - z - s[2]; if (d > 0.018 && d < 0.55) { const k = q < 2 ? 0.7 : 0.77; R_[i] = R_[i] * k + 5; G_[i] *= k * 0.97; B_[i] = B_[i] * k + 9; break; } } } }
  // riduzione alla griglia finale: i dettagli più piccoli di un pixel diventano sfumature
  const N = W * H, out = new Uint8ClampedArray(N * 4), em = new Uint8ClampedArray(N * 4), dep = new Float32Array(N), hit = new Uint8Array(N), need = ss === 1 ? 1 : 2, A = Math.round(255 * alpha); let anyE = false;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    let n = 0, ne = 0, gh = 0, r = 0, g = 0, b = 0, er = 0, eg = 0, eb = 0, d = -1e9; for (let v = 0; v < ss; v++) for (let u = 0; u < ss; u++) { const i = (y * ss + v) * w2 + x * ss + u, f = F_[i]; if (!f) continue; n++; r += R_[i]; g += G_[i]; b += B_[i]; if (D[i] > d) d = D[i]; if (f > 1) { ne++; if (f === 4) gh++; er += R_[i]; eg += G_[i]; eb += B_[i]; } }
    const i = y * W + x, j = i * 4; dep[i] = d; if (n < need && !(ne && n)) continue; out[j] = r / n; out[j + 1] = g / n; out[j + 2] = b / n; out[j + 3] = gh * 2 > n ? A * 0.6 : A; hit[i] = 1; em[j + 3] = out[j + 3]; if (ne) { const k = 1 / (ss * ss); em[j] = er * k; em[j + 1] = eg * k; em[j + 2] = eb * k; anyE = true; }
  }
  // contorno scuro che prende il colore di ciò che racchiude, e pieghe interne
  if (outline) {
    const lim = crease; for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, j = i * 4;
      if (!hit[i]) { let k = -1; if (y < H - 1 && hit[i + W]) k = i + W; else if (x < W - 1 && hit[i + 1]) k = i + 1; else if (x > 0 && hit[i - 1]) k = i - 1; else if (y > 0 && hit[i - W]) k = i - W; if (k < 0) continue; k *= 4; if (out[k + 3] < 200 && alpha === 1) continue; out[j] = out[k] * 0.2 + 7; out[j + 1] = out[k + 1] * 0.17 + 3; out[j + 2] = out[k + 2] * 0.24 + 13; out[j + 3] = Math.round(238 * alpha); em[j + 3] = out[j + 3]; }
      else if (!em[j] && !em[j + 1] && !em[j + 2]) { const z = dep[i]; if ((x < W - 1 && hit[i + 1] && dep[i + 1] - z > lim) || (y < H - 1 && hit[i + W] && dep[i + W] - z > lim) || (x > 0 && hit[i - 1] && dep[i - 1] - z > lim)) { out[j] *= 0.62; out[j + 1] *= 0.57; out[j + 2] *= 0.68; } }
    }
    for (let i = 0; i < N; i++) if (out[i * 4 + 3]) hit[i] = 1;
  }
  const c = newCanvas(W, H); c.getContext('2d').putImageData(new ImageData(out, W, H), 0, 0); const e = newCanvas(W, H); e.getContext('2d').putImageData(new ImageData(em, W, H), 0, 0);
  return { c, e, ox, oy, w: W, h: H, lit: anyE, hit };
}

// Ombra portata a terra: la sagoma dello sprite inclinata nella direzione opposta alla luce.
const SX = 0.62, SY = 0.3;
export function shadowOf(q) {
  if (q.sh) return q.sh; const up = q.oy, W = q.w + Math.ceil(up * SX) + 2, H = Math.ceil(up * SY) + Math.min(6, q.h - up) + 3, im = new ImageData(W, H), d = im.data, base = Math.ceil(up * SY) + 1;
  for (let y = 0; y < q.h; y++) { const z = up - y, sx = z > 0 ? z * SX : 0, sy = z > 0 ? base - z * SY : base - z; if (sy >= H) break; const Y = Math.floor(sy) * W; for (let x = 0; x < q.w; x++) if (q.hit[y * q.w + x]) { const j = (Y + Math.floor(x + sx)) * 4; d[j] = 6; d[j + 1] = 2; d[j + 2] = 18; d[j + 3] = 255; } }
  const c = newCanvas(W, H); c.getContext('2d').putImageData(im, 0, 0); return (q.sh = { c, ox: q.ox, oy: base });
}
