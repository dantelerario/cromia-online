// Luci di scena preparate una volta sola: riflessi al neon sull'asfalto, chiazze davanti a porte e vetrine, coni dei lampioni, vignettatura.
import { newCanvas, rgb } from './raster.js';
import { hash2 } from '../shared/const.js';

const { min, floor, ceil, sin, PI } = Math;

// Quello che un edificio fa alla strada. q: immagine con la sua luce propria (e, eox, eoy: angolo nord-ovest a terra), w e h in caselle.
// rf: la facciata capovolta, sfocata e spezzata come su un asfalto bagnato. sp: la luce di porte e vetrine che si allarga sul marciapiede.
export function groundLight(q, w, h) {
  const E = q.e, ew = E.width, eh = E.height, px = E.getContext('2d').getImageData(0, 0, ew, eh).data, H = 132, x0 = -h * 22, x1 = w * 22, W = x1 - x0, bend = (w - h) * 22, base = (X) => (X < bend ? h * 11 + (X + h * 22) / 2 : (w + h) * 11 - (X - bend) / 2);
  const top = floor(min(h, w) * 11) - 2, RH = (w + h) * 11 - top + H, rf = newCanvas(W, RH), g = rf.getContext('2d'), I = g.createImageData(W, RH), a = I.data, at = (X, Y, c) => { X += q.eox; Y += q.eoy; return X < 0 || Y < 0 || X >= ew || Y >= eh ? 0 : px[(Y * ew + X) * 4 + c]; };
  for (let i = 0; i < W; i++) { // una colonna alla volta: più ci si allontana dal muro, più il riflesso si allunga e svanisce
    const X = x0 + i, b = base(X + 0.5); let s0 = 0, s1 = 0, s2 = 0; for (let z = 1; z < H - 4; z++) { const wob = sin(z * 0.55 + X * 0.06) * (0.6 + z * 0.018) + (hash2(floor(X / 5), floor(z / 3), 41) - 0.5) * 1.6, S = Math.round(X + wob), y = floor(b - z), k = 0.2 / (1 + z * 0.012); s0 += (at(S, y, 0) - s0) * k; s1 += (at(S, y, 1) - s1) * k; s2 += (at(S, y, 2) - s2) * k; const Y = floor(b + z) - top; if (Y < 0 || Y >= RH) continue; const f = (1 - z / H) ** 1.3 * (0.72 + 0.28 * hash2(floor((X + z * 2) / 7), floor((z * 2 - X) / 7), 43)), o = (Y * W + i) * 4; a[o] = s0 * f; a[o + 1] = s1 * f; a[o + 2] = s2 * f; a[o + 3] = 255; }
  }
  g.putImageData(I, 0, 0);
  // quanta luce esce da ogni ottavo di casella della facciata, ad altezza d'uomo
  const N = 8, face = (n, X, sg) => { const L = new Float32Array((n * N + 1) * 3); for (let i = 0; i <= n * N; i++) { const S = floor(X + (i / N) * 22), b = floor(base(S + 0.5)); for (let c = 0; c < 3; c++) { let v = 0; for (let z = 3; z < 78; z += 3) v += at(S, b - z, c); L[i * 3 + c] = v / 25; } } void sg; return { n, L }; }, SO = face(w, x0), EA = face(h, bend);
  const K = 3, D = 3.4, mg = 72, SW = ceil((W + mg * 2) / K), st = top - 10, SH = ceil(((w + h) * 11 - st + D * 24) / K), sp = newCanvas(SW, SH), G = sp.getContext('2d'), J = G.createImageData(SW, SH), d = J.data;
  for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) {
    const X = x * K + x0 - mg, Y = y * K + st, tx = (X / 22 + Y / 11) / 2, ty = (Y / 11 - X / 22) / 2, o = (y * SW + x) * 4; let r = 0, g0 = 0, b = 0;
    const add = ({ n, L }, u, dist) => { if (dist < 0 || dist > D || u < -1.5 || u > n + 1.5) return; const R = 0.22 + dist * 0.55, f = (1 - dist / D) ** 1.7; let sw = 0, q0 = 0, q1 = 0, q2 = 0; for (let j = -4; j <= 4; j++) { const v = u + (j / 4) * R, p = Math.round(v * N), wt = 1 - (j / 4.6) ** 2; sw += wt; if (p < 0 || p > n * N) continue; q0 += L[p * 3] * wt; q1 += L[p * 3 + 1] * wt; q2 += L[p * 3 + 2] * wt; } const m = (f * 1.9) / sw; r += q0 * m; g0 += q1 * m; b += q2 * m; };
    add(SO, tx, ty - h); add(EA, h - ty, tx - w); d[o] = min(255, r); d[o + 1] = min(255, g0); d[o + 2] = min(255, b); d[o + 3] = 255;
  }
  G.putImageData(J, 0, 0); return { rf, rx: x0, ry: top, sp, sx: x0 - mg, sy: st, k: K };
}

// ombra di un edificio a terra: la pianta trascinata nella direzione delle ombre. Aggiunge un poligono al tracciato
export function shade(c, X, Y, w, h, H) { const u = H * 0.62, v = -H * 0.3, P = [[0, 0], [w * 22, w * 11], [(w - h) * 22, (w + h) * 11], [-h * 22, h * 11]].map(([a, b]) => [X + a, Y + b]); const go = (L) => { c.moveTo(L[0][0], L[0][1]); for (let i = 1; i < L.length; i++) c.lineTo(L[i][0], L[i][1]); c.closePath(); }; go([P[3], P[0], [P[0][0] + u, P[0][1] + v], [P[1][0] + u, P[1][1] + v], [P[2][0] + u, P[2][1] + v], P[2]]); }

// cono di luce nell'aria sotto un lampione: h altezza in pixel, r raggio a terra
export function cone(col, h, r) { const W = ceil(r * 2) + 8, H = ceil(h + r * 0.5) + 6, c = newCanvas(W, H), g = c.getContext('2d'), k = rgb(col).join(), m = W / 2, G = g.createLinearGradient(0, 0, 0, h + 8); G.addColorStop(0, `rgba(${k},.55)`); G.addColorStop(0.25, `rgba(${k},.2)`); G.addColorStop(1, `rgba(${k},.02)`); for (const [q, a] of [[1, 0.42], [0.74, 0.5], [0.46, 0.6]]) { g.globalAlpha = a; g.fillStyle = G; g.beginPath(); g.moveTo(m - 3, 2); g.lineTo(m + 3, 2); g.lineTo(m + r * q, h); g.ellipse(m, h, r * q, r * q * 0.5, 0, 0, PI); g.lineTo(m - 3, 2); g.fill(); } return { c, e: c, ox: m, oy: h, w: W, h: H, add: 1 }; }

// vignettatura leggera, moltiplicata sulla mappa delle luci
export function vignette() { const c = newCanvas(64, 64), g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 16, 32, 32, 46); r.addColorStop(0, '#fff'); r.addColorStop(0.55, '#e9e4f2'); r.addColorStop(1, '#8a80a8'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return c; }
