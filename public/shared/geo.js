// Geografia della superficie: forma del continente, rilievi, fiumi, clima.
// Regola importante: solo operazioni che danno lo stesso risultato su ogni motore JavaScript
// (+ - * / sqrt floor min max). Niente sin, pow, exp, hypot: client e server devono coincidere casella per casella.
import { OVER_W as W, MAP_H as H, hash2 } from './const.js';

const { floor, sqrt, min, max, abs } = Math;
export const CELL = 6;                                  // una cella della griglia grossa = 6x6 caselle
export const GW = W / CELL + 1, GH = H / CELL + 1;      // vertici della griglia grossa

// Il disegno è in unità proprie (2432 x 1722): `U` converte dalle caselle al disegno.
const U = 2432 / W;

// --- Forma ------------------------------------------------------------------------------------------
// Ogni voce è un tratto [x0, y0, raggio0, x1, y1, raggio1]: l'unione morbida dei tratti dà la massa continentale.
const LAND = [
  [480, 470, 215, 930, 430, 275], [930, 430, 275, 1330, 570, 260], [1330, 570, 245, 1830, 470, 210], // scudo settentrionale
  [1830, 450, 185, 2080, 350, 140],                                                                   // estremo nord-est
  [1170, 740, 240, 1090, 1000, 222], [1090, 1000, 222, 1230, 1300, 128], [1230, 1300, 128, 1340, 1550, 44], // cono meridionale
  [560, 640, 170, 360, 850, 132],                                                                     // penisola occidentale
  [1240, 300, 90, 1570, 135, 72],                                                                     // penisola del nord
  [1560, 660, 100, 1700, 870, 62], [1700, 870, 60, 1870, 1090, 46], [1870, 1090, 34, 1800, 1150, 28],  // stivale
  [2030, 440, 130, 2150, 720, 78], [2150, 720, 70, 2090, 880, 36],                                    // penisola orientale
];
const ISLES = [
  [520, 1230, 92, 650, 1440, 112], [330, 1130, 22, 360, 1180, 26],                                     // grande isola di sud-ovest
  [150, 210, 34, 235, 330, 46], [120, 420, 18, 170, 460, 14],                                         // arcipelago di nord-ovest
  [2230, 960, 30, 2215, 1060, 40], [2190, 1130, 34, 2120, 1240, 44], [2060, 1320, 26, 1990, 1370, 30], [1880, 1450, 34, 1810, 1490, 22], // arco insulare
  [1500, 1330, 24, 1540, 1360, 18], [1610, 1240, 16, 1625, 1255, 14], [880, 1390, 20, 905, 1450, 26], [1010, 1560, 16, 1050, 1570, 20],
  [1700, 1380, 14, 1712, 1392, 12], [820, 90, 26, 905, 80, 20], [2290, 180, 18, 2320, 230, 22],
];
const SEAS = [
  [760, 40, 60, 800, 215, 44], [800, 215, 40, 865, 300, 20],                                          // baia del nord
  [1330, 250, 34, 1660, 262, 60],                                                                     // golfo dietro la penisola del nord
  [1440, 900, 95, 1580, 1010, 120], [1360, 1000, 60, 1440, 900, 80],                                  // mare interno a ovest dello stivale
  [1880, 780, 110, 1990, 900, 130], [1905, 640, 40, 1880, 780, 80],                                   // golfo orientale
  [620, 860, 70, 760, 960, 120], [430, 960, 60, 620, 900, 70],                                        // golfo occidentale
  [205, 640, 40, 120, 700, 70],
];
// Catene montuose: linee spezzate con larghezza e forza.
const RANGES = [
  { w: 62, h: 1.0, p: [[330, 560], [420, 400], [560, 290], [700, 260]] },
  { w: 58, h: 1.05, p: [[760, 560], [930, 610], [1090, 560], [1260, 640], [1420, 610], [1540, 520]] },
  { w: 54, h: 1.0, p: [[1000, 830], [975, 980], [1050, 1130], [1150, 1290], [1262, 1430]] },
  { w: 46, h: 0.95, p: [[1720, 290], [1760, 420], [1735, 560]] },
  { w: 34, h: 0.9, p: [[1640, 760], [1735, 905], [1810, 1010]] },
  { w: 40, h: 0.95, p: [[2060, 440], [2130, 580], [2140, 720]] },
  { w: 34, h: 0.85, p: [[1400, 215], [1510, 160]] },
  { w: 40, h: 0.95, p: [[560, 1290], [630, 1400]] },
  { w: 44, h: 0.85, p: [[330, 760], [390, 850]] },
];

const seg = (x, y, s) => { // raggio interpolato meno distanza dal tratto
  const dx = s[3] - s[0], dy = s[4] - s[1], l = dx * dx + dy * dy; let t = l ? ((x - s[0]) * dx + (y - s[1]) * dy) / l : 0; t = t < 0 ? 0 : t > 1 ? 1 : t;
  const a = x - s[0] - dx * t, b = y - s[1] - dy * t; return s[2] + (s[5] - s[2]) * t - sqrt(a * a + b * b);
};
const smax = (a, b, k) => { const h = max(k - abs(a - b), 0) / k; return max(a, b) + h * h * k * 0.25; };

// Rumore a valori su griglia di vertici, interpolato: veloce e identico ovunque.
export function field(w, h, step, scale, oct, seed) {
  const f = new Float32Array(w * h); let amp = 1, tot = 0, sc = scale;
  for (let o = 0; o < oct; o++) {
    const nx = floor((w * step) / sc) + 3, ny = floor((h * step) / sc) + 3, g = new Float32Array(nx * ny); for (let y = 0; y < ny; y++) for (let x = 0; x < nx; x++) g[y * nx + x] = hash2(x, y, seed + o);
    for (let y = 0; y < h; y++) {
      const gy = (y * step) / sc, y0 = floor(gy); let ty = gy - y0; ty = ty * ty * (3 - 2 * ty); const r0 = y0 * nx, r1 = r0 + nx;
      for (let x = 0; x < w; x++) { const gx = (x * step) / sc, x0 = floor(gx); let tx = gx - x0; tx = tx * tx * (3 - 2 * tx); const a = g[r0 + x0], b = g[r0 + x0 + 1], c = g[r1 + x0], d = g[r1 + x0 + 1], t = a + (b - a) * tx; f[y * w + x] += amp * (t + (c + (d - c) * tx - t) * ty); }
    }
    tot += amp; amp *= 0.5; sc *= 0.5;
  }
  for (let i = 0; i < f.length; i++) f[i] = f[i] / tot - 0.5; return f;
}

// Coda di priorità su array tipizzati (chiave Float32, valore Int32).
export class Heap {
  constructor(n) { this.k = new Float32Array(n + 1); this.v = new Int32Array(n + 1); this.n = 0; }
  push(k, v) { if (this.n >= this.k.length) { const a = new Float32Array(this.k.length * 2), b = new Int32Array(this.k.length * 2); a.set(this.k); b.set(this.v); this.k = a; this.v = b; } let i = this.n++; const K = this.k, V = this.v; while (i > 0) { const p = (i - 1) >> 1; if (K[p] <= k) break; K[i] = K[p]; V[i] = V[p]; i = p; } K[i] = k; V[i] = v; }
  pop() { const K = this.k, V = this.v, r = V[0]; this.key = K[0]; const n = --this.n; if (n > 0) { const k = K[n], v = V[n]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && K[c + 1] < K[c]) c++; if (K[c] >= k) break; K[i] = K[c]; V[i] = V[c]; i = c; } K[i] = k; V[i] = v; } return r; }
}

// Calcola le griglie grosse. `cities` serve a tenere città e ingressi all'asciutto e in piano.
export function geography(seed, cities, spots) {
  const N = GW * GH, S = CELL * U, F = (sc, oct, k) => field(GW, GH, S, sc, oct, seed + k);
  const wx = F(330, 6, 1), wy = F(330, 6, 31), cst = F(120, 5, 61), rn = F(105, 4, 91), hn = F(170, 4, 121), mo = F(430, 4, 151), tn = F(260, 4, 181), br = F(64, 3, 211), fj = F(44, 4, 241);
  const land = new Float32Array(N), mtn = new Float32Array(N), hgt = new Float32Array(N), wet = new Float32Array(N), tmp = new Float32Array(N), flat = new Float32Array(N);
  const near = (l, x, y) => { let e = -999; for (const q of l) { const d = seg(x, y, q); if (d > e - 60) e = smax(e, d, 60); } return e; };
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) {
    const k = j * GW + i, X = i * CELL, Y = j * CELL, x = X * U, y = Y * U, px = x + wx[k] * 250, py = y + wy[k] * 250; let s = -999, is = -999;
    let e = near(LAND, px, py); for (const q of SEAS) s = max(s, seg(px, py, q)); for (const q of ISLES) is = max(is, seg(x + wx[k] * 130, y + wy[k] * 130, q));
    e = min(e, -s) + cst[k] * 118 + fj[k] * 62 + 21; e = max(e, is + cst[k] * 60 + fj[k] * 44) / U; const ed = min(X, Y, W - X, H - Y); if (ed < 90) e = min(e, ed - 62 + cst[k] * 40);
    // sotto le città e gli ingressi il terreno è sempre buono
    let f = 0; for (const c of cities) { const dx = max(c.x - X, 0, X - c.x - c.w), dy = max(c.y - Y, 0, Y - c.y - c.h); if (dx > 60 || dy > 60) continue; const d = sqrt(dx * dx + dy * dy); if (d < 56) f = max(f, 1 - max(0, d - 12) / 44); }
    for (const c of spots) { const dx = abs(c.ex - X), dy = abs(c.ey - Y); if (dx > 40 || dy > 40) continue; const d = sqrt(dx * dx + dy * dy); if (d < 36) f = max(f, 1 - max(0, d - 12) / 24); }
    flat[k] = f; if (f > 0) e = max(e, -10 + f * 30); land[k] = e;
    let m = 0; for (const r of RANGES) for (let q = 1; q < r.p.length; q++) { const a = r.p[q - 1], b = r.p[q], w = r.w * (1.5 + hn[k] * 1.6), d = -seg(x + wx[k] * 190, y + wy[k] * 190, [a[0], a[1], 0, b[0], b[1], 0]); if (d < w) m = max(m, r.h * (1 - d / w)); }
    const rg = 1 - abs(rn[k]) * 4.4; m = m * (0.55 + 0.66 * rg + br[k] * 0.9) + max(0, hn[k] - 0.17) * (1.2 + br[k] * 2); m *= min(1, max(0, e - 10) / 40) * (1 - f); mtn[k] = m; hgt[k] = e > 0 ? 2 + min(e, 220) * 0.4 + m * 150 + hn[k] * 40 + f * 70 : e;
  }
  // Fiumi: riempimento delle conche dal mare verso l'interno, poi accumulo dell'acqua lungo la discesa.
  const to = new Int32Array(N).fill(-1), fill = new Float32Array(N).fill(1e9), acc = new Float32Array(N), ord = new Int32Array(N); let no = 0; const hp = new Heap(N), NB = [1, -1, GW, -GW, GW + 1, GW - 1, -GW + 1, -GW - 1];
  for (let j = 0; j < GH; j++) for (let i = 0; i < GW; i++) { const k = j * GW + i; if (land[k] <= 0 || i === 0 || j === 0 || i === GW - 1 || j === GH - 1) { fill[k] = land[k]; hp.push(-1000, k); to[k] = -2; } }
  while (hp.n) { const k = hp.pop(); ord[no++] = k; const i = k % GW, j = floor(k / GW); for (let q = 0; q < 8; q++) { const t = k + NB[q], a = t % GW; if (t < 0 || t >= N || abs(a - i) > 1 || to[t] !== -1) continue; to[t] = k; fill[t] = max(hgt[t] + hash2(t, 5, seed) * 5, fill[k] + 0.01); hp.push(fill[t], t); } void j; }
  for (let k = 0; k < N; k++) { const d = fill[k] - hgt[k]; if (d > 9 && d < 900 && land[k] > 46 && flat[k] === 0 && mtn[k] < 0.4) land[k] = max(-26, 6 - (d - 9) * 2.4); }
  for (let i = no - 1; i >= 0; i--) { const k = ord[i], t = to[k]; if (t < 0) continue; acc[k] += 1 + max(0, mo[k] + 0.25) * 1.6 + mtn[k] * 2.5; acc[t] += acc[k]; }
  // Clima: latitudine, quota, umidità con ombra pluviometrica dietro le montagne (vento da ovest).
  for (let j = 0; j < GH; j++) {
    let dry = 0; const lat = (j * CELL) / H, arid = max(0, 1 - abs(lat - 0.53) / 0.16) * 0.17, trop = max(0, lat - 0.7) * 0.7;
    for (let i = 0; i < GW; i++) { const k = j * GW + i, e = land[k]; if (e <= 0) dry = max(0, dry - 0.06); else dry = min(1, max(0, dry - 0.006) + mtn[k] * 0.05); tmp[k] = 0.05 + lat * 1.0 + tn[k] * 0.42 - max(0, mtn[k] - 0.25) * 0.2; wet[k] = 0.52 + mo[k] * 1.3 + tn[(k + 977) % N] * 0.25 + max(0, 1 - e / 150) * 0.15 - dry * 0.3 - arid + trop; }
  }
  return { land, mtn, hgt, wet, tmp, flat, acc, to };
}
