// Mini renderer software: trasforma solidi semplici (sfere, capsule, scatole, cilindri) in sprite pixel art
// con ombreggiatura a gradini, luce di contorno magenta/ciano e bordo scuro. Nessuna immagine esterna.
export const TW = 44, TH = 22;            // tile a rombo
const UNIT = 22 * Math.SQRT2;              // pixel per unità di mondo (1 unità = 1 tile)
const R2 = Math.SQRT1_2, C30 = Math.sqrt(3) / 2;
export const ZPX = UNIT * C30;             // pixel per unità di altezza

const DXN = [0, R2, 1, R2, 0, -R2, -1, -R2], DYN = [-1, -R2, 0, R2, 1, R2, 0, -R2];

export function newCanvas(w, h) { const c = document.createElement('canvas'); c.width = Math.max(1, w); c.height = Math.max(1, h); return c; }
export const rgb = (h) => [(h >> 16) & 255, (h >> 8) & 255, h & 255];
export const hex = (h) => '#' + (h & 0xffffff).toString(16).padStart(6, '0');
export function mix(a, b, t) { const A = rgb(a), B = rgb(b); return (Math.round(A[0] + (B[0] - A[0]) * t) << 16) | (Math.round(A[1] + (B[1] - A[1]) * t) << 8) | Math.round(A[2] + (B[2] - A[2]) * t); }

// Rampa a 6 toni: le ombre virano al viola, le luci si scaldano appena.
const ramps = new Map();
function ramp(h) {
  let r = ramps.get(h); if (r) return r; const c = rgb(h); r = [];
  for (const k of [0.3, 0.48, 0.68, 0.88, 1.08, 1.32]) { const s = k < 0.7 ? (0.7 - k) * 0.55 : 0, l = k > 1 ? (k - 1) * 0.35 : 0; r.push([c[0] * k * (1 - s) + 46 * s + 255 * l, c[1] * k * (1 - s) + 18 * s + 240 * l, c[2] * k * (1 - s) + 78 * s + 255 * l].map((v) => Math.max(0, Math.min(255, Math.round(v))))); }
  if (ramps.size > 4000) ramps.clear(); ramps.set(h, r); return r;
}

// Costruttore di modelli. Coordinate locali: x = destra, y = avanti, z = alto.
export class Model {
  constructor(dir = 3, scale = 1) { this.p = []; this.s = scale; this.fx = DXN[dir & 7]; this.fy = DYN[dir & 7]; this.pre = null; }
  // locale -> spazio vista (u destra, v alto, w verso chi guarda)
  pt(x, y, z) {
    if (this.pre) [x, y, z] = this.pre(x, y, z); const s = this.s; x *= s; y *= s; z *= s;
    const wx = -this.fy * x + this.fx * y, wy = this.fx * x + this.fy * y, q = (wx + wy) * R2; return [(wx - wy) * R2, z * C30 - q * 0.5, q * C30 + z * 0.5];
  }
  vec(x, y, z) { const a = this.pt(0, 0, 0), b = this.pt(x, y, z); return [b[0] - a[0], b[1] - a[1], b[2] - a[2]]; }
  sph(x, y, z, r, c, o) { const q = this.pt(x, y, z); this.p.push({ k: 0, c: q, r: r * this.s, h: c, ...o }); return this; }
  // capsula fra due punti, anche rastremata
  cap(a, b, ra, rb, c, o) { const A = this.pt(...a), B = this.pt(...b), l = Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]), m = Math.max(0.015, Math.min(ra, rb) * this.s), n = Math.min(26 * (this.q || 1), Math.max(1, Math.ceil(l / (m * 0.55 / (this.q || 1))))); for (let i = 0; i <= n; i++) { const t = i / n; this.p.push({ k: 0, c: [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t], r: (ra + (rb - ra) * t) * this.s, h: c, ...o }); } return this; }
  axes(rot) { let X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1]; if (rot) { const [rx, ry, rz] = rot, f = (v) => { let [x, y, z] = v, t; if (rx) { t = y * Math.cos(rx) - z * Math.sin(rx); z = y * Math.sin(rx) + z * Math.cos(rx); y = t; } if (ry) { t = x * Math.cos(ry) + z * Math.sin(ry); z = -x * Math.sin(ry) + z * Math.cos(ry); x = t; } if (rz) { t = x * Math.cos(rz) - y * Math.sin(rz); y = x * Math.sin(rz) + y * Math.cos(rz); x = t; } return [x, y, z]; }; X = f(X); Y = f(Y); Z = f(Z); } return [X, Y, Z].map((v) => { const q = this.vec(...v), l = Math.hypot(...q) || 1; return [q[0] / l, q[1] / l, q[2] / l]; }); }
  // scatola: centro, semi-lati, rotazione
  box(x, y, z, hx, hy, hz, c, o = {}) { const e = this.axes(o.rot); this.p.push({ k: 1, c: this.pt(x, y, z), e, d: [hx * this.s, hy * this.s, hz * this.s], h: c, ...o }); return this; }
  ell(x, y, z, a, b, d, c, o = {}) { const e = this.axes(o.rot); this.p.push({ k: 2, c: this.pt(x, y, z), e, d: [a * this.s, b * this.s, d * this.s], h: c, ...o }); return this; }
  // cilindro lungo l'asse z locale (ruotabile)
  cyl(x, y, z, r, hh, c, o = {}) { const e = this.axes(o.rot); this.p.push({ k: 3, c: this.pt(x, y, z), e, d: [r * this.s, (o.r2 || r) * this.s, hh * this.s], h: c, ...o }); return this; }
  render(opt) { return rasterize(this.p, opt); }
}

const LX = -0.42, LY = 0.66, LZ = 0.62;
export function rasterize(prims, { zoom = 1, outline = true, rim = 1, pad = 2, flat = false, alpha = 1 } = {}) {
  const U = UNIT * zoom; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (const p of prims) { const r = p.k === 0 ? p.r : p.k === 3 ? Math.hypot(Math.max(p.d[0], p.d[1]), p.d[2]) : Math.hypot(p.d[0], p.d[1], p.d[2]); p.R = r; const u = p.c[0], v = -p.c[1]; if (u - r < x0) x0 = u - r; if (u + r > x1) x1 = u + r; if (v - r < y0) y0 = v - r; if (v + r > y1) y1 = v + r; }
  if (x1 < x0) return { c: newCanvas(1, 1), e: newCanvas(1, 1), ox: 0, oy: 0, w: 1, h: 1, hit: new Uint8Array(1) };
  const ox = Math.ceil(-x0 * U) + pad, oy = Math.ceil(-y0 * U) + pad, W = ox + Math.ceil(x1 * U) + pad, H = oy + Math.ceil(y1 * U) + pad, N = W * H;
  const D = new Float32Array(N).fill(-1e9), out = new Uint8ClampedArray(N * 4), em = new Uint8ClampedArray(N * 4); let anyE = false;
  for (const p of prims) {
    const cx = p.c[0], cy = p.c[1], cz = p.c[2], px0 = Math.max(0, Math.floor((cx - p.R) * U + ox)), px1 = Math.min(W - 1, Math.ceil((cx + p.R) * U + ox)), py0 = Math.max(0, Math.floor((-cy - p.R) * U + oy)), py1 = Math.min(H - 1, Math.ceil((-cy + p.R) * U + oy)), R = ramp(p.h), E = p.em ? rgb(p.h) : null, a = Math.round(255 * (p.a ?? 1) * alpha);
    for (let py = py0; py <= py1; py++) for (let px = px0; px <= px1; px++) {
      const u = (px + 0.5 - ox) / U - cx, v = -(py + 0.5 - oy) / U - cy; let t, nx, ny, nz;
      if (p.k === 0) { const d = p.r * p.r - u * u - v * v; if (d <= 0) continue; t = Math.sqrt(d); nx = u / p.r; ny = v / p.r; nz = t / p.r; }
      else if (p.k === 1) { const e = p.e, h = p.d; let far = 1e9, near = -1e9, ax = 0, sg = 1; for (let i = 0; i < 3; i++) { const o = u * e[i][0] + v * e[i][1], d = e[i][2]; if (Math.abs(d) < 1e-6) { if (Math.abs(o) > h[i]) { far = -1e9; break; } continue; } let a1 = (-h[i] - o) / d, a2 = (h[i] - o) / d, s = d > 0 ? 1 : -1; if (a1 > a2) { const q = a1; a1 = a2; a2 = q; } if (a2 < far) { far = a2; ax = i; sg = s; } if (a1 > near) near = a1; } if (near > far || far < -1e8) continue; t = far; nx = e[ax][0] * sg; ny = e[ax][1] * sg; nz = e[ax][2] * sg; }
      else if (p.k === 2) { const e = p.e, h = p.d; let A = 0, B = 0, C = -1; const o = [0, 0, 0], d = [0, 0, 0]; for (let i = 0; i < 3; i++) { o[i] = (u * e[i][0] + v * e[i][1]) / h[i]; d[i] = e[i][2] / h[i]; A += d[i] * d[i]; B += o[i] * d[i]; C += o[i] * o[i]; } const q = B * B - A * C; if (q <= 0) continue; t = (-B + Math.sqrt(q)) / A; nx = ny = nz = 0; for (let i = 0; i < 3; i++) { const g = (o[i] + t * d[i]) / h[i]; nx += g * e[i][0]; ny += g * e[i][1]; nz += g * e[i][2]; } const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l; }
      else { const e = p.e, r = p.d[0], h = p.d[2], k = (p.d[1] - r) / (2 * h), o1 = u * e[0][0] + v * e[0][1], o2 = u * e[1][0] + v * e[1][1], o3 = u * e[2][0] + v * e[2][1], d1 = e[0][2], d2 = e[1][2], d3 = e[2][2]; const rm = r + k * h, A = d1 * d1 + d2 * d2 - k * k * d3 * d3, B = o1 * d1 + o2 * d2 - k * d3 * (rm + k * o3), C = o1 * o1 + o2 * o2 - (rm + k * o3) * (rm + k * o3); let far = 1e9, near = -1e9, cap = false; if (Math.abs(A) > 1e-7) { const q = B * B - A * C; if (q <= 0) continue; const s = Math.sqrt(q); far = (-B + s) / A; near = (-B - s) / A; if (near > far) { const z = near; near = far; far = z; } } else if (C > 0) continue; if (Math.abs(d3) > 1e-6) { let a1 = (-h - o3) / d3, a2 = (h - o3) / d3; if (a1 > a2) { const q = a1; a1 = a2; a2 = q; } if (a2 < far) { far = a2; cap = true; } if (a1 > near) near = a1; } else if (Math.abs(o3) > h) continue; if (near > far) continue; t = far; if (cap) { const s = d3 > 0 ? 1 : -1; nx = e[2][0] * s; ny = e[2][1] * s; nz = e[2][2] * s; } else { const a1 = o1 + t * d1, a2 = o2 + t * d2, l = Math.hypot(a1, a2) || 1; nx = (a1 * e[0][0] + a2 * e[1][0]) / l; ny = (a1 * e[0][1] + a2 * e[1][1]) / l; nz = (a1 * e[0][2] + a2 * e[1][2]) / l; } }
      const z = cz + t + (p.zb || 0), i = py * W + px; if (z <= D[i]) continue; D[i] = z; const j = i * 4;
      if (E) { const b = 0.75 + 0.35 * nz; out[j] = E[0] * b + 40 * nz * nz; out[j + 1] = E[1] * b + 40 * nz * nz; out[j + 2] = E[2] * b + 40 * nz * nz; out[j + 3] = a; em[j] = out[j]; em[j + 1] = out[j + 1]; em[j + 2] = out[j + 2]; em[j + 3] = 255; anyE = true; continue; }
      let l = flat ? 0.75 : 0.26 + 0.74 * Math.max(0, nx * LX + ny * LY + nz * LZ); if (p.tex) l *= p.tex(px, py); let q = l * 5.4 + ((px + py) & 1 ? 0.07 : -0.07); q = q < 0 ? 0 : q > 5 ? 5 : Math.floor(q); const c = R[q]; let r = c[0], g = c[1], b = c[2];
      if (rim) { const m = Math.max(0, -nx - 0.55) * (1 - nz) * 1.3 * rim, k = Math.max(0, nx - 0.5) * (1 - nz) * 1.3 * rim; r += 150 * m; g += 20 * m + 90 * k; b += 110 * m + 130 * k; }
      out[j] = r; out[j + 1] = g; out[j + 2] = b; out[j + 3] = a; em[j + 3] = 0;
    }
  }
  // contorno e pieghe
  if (outline) {
    const src = out.slice();
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
      const i = y * W + x, j = i * 4;
      if (!src[j + 3]) { if ((x > 0 && src[j - 1]) || (x < W - 1 && src[j + 7]) || (y > 0 && src[j - W * 4 + 3]) || (y < H - 1 && src[j + W * 4 + 3])) { out[j] = 12; out[j + 1] = 7; out[j + 2] = 22; out[j + 3] = Math.round(235 * alpha); } }
      else if (!em[j + 3]) { const lim = 0.13; if ((x < W - 1 && src[j + 7] && D[i + 1] - D[i] > lim) || (y < H - 1 && src[j + W * 4 + 3] && D[i + W] - D[i] > lim) || (x > 0 && src[j - 1] && D[i - 1] - D[i] > lim)) { out[j] *= 0.55; out[j + 1] *= 0.5; out[j + 2] *= 0.62; } }
    }
  }
  const c = newCanvas(W, H); c.getContext('2d').putImageData(new ImageData(out, W, H), 0, 0); let e = null;
  // mappa emissiva: sagoma nera opaca, pixel luminosi a colori (serve a occludere le luci dietro)
  { for (let i = 0; i < N; i++) { const j = i * 4; if (out[j + 3] && !em[j + 3]) em[j + 3] = out[j + 3]; } e = newCanvas(W, H); e.getContext('2d').putImageData(new ImageData(em, W, H), 0, 0); }
  const hit = new Uint8Array(N); for (let i = 0; i < N; i++) hit[i] = out[i * 4 + 3] ? 1 : 0;
  return { c, e, ox, oy, w: W, h: H, lit: anyE, hit };
}
