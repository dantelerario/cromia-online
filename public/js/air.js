// L'aria fra la camera e il terreno: ombre di nuvole, banchi di nebbia, raggi fra gli alberi, aurora, foglie, cenere. Tutto si muove col mondo, non con lo schermo.
import { newCanvas } from './raster.js';
import { hash2 } from '../shared/const.js';
const { sin, floor, max, min } = Math, wrap = (v, m) => ((v % m) + m) % m;

// trama morbida che si ripete senza giunte: tre ottave di rumore su una griglia chiusa
function haze(n, sd, lo, hi, col) {
  const c = newCanvas(n, n), g = c.getContext('2d'), I = g.createImageData(n, n), a = I.data, sm = (t) => t * t * (3 - 2 * t), v = (x, y, p, o) => { const X = (x / n) * p, Y = (y / n) * p, i = floor(X), j = floor(Y), u = sm(X - i), w = sm(Y - j), H = (q, r) => hash2(q % p, r % p, sd + o); return (H(i, j) * (1 - u) + H(i + 1, j) * u) * (1 - w) + (H(i, j + 1) * (1 - u) + H(i + 1, j + 1) * u) * w; };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const k = v(x, y, 3, 1) * 0.55 + v(x, y, 6, 2) * 0.3 + v(x, y, 13, 3) * 0.15, o = (y * n + x) * 4; a[o] = col[0]; a[o + 1] = col[1]; a[o + 2] = col[2]; a[o + 3] = 255 * sm(max(0, min(1, (k - lo) / (hi - lo)))); } g.putImageData(I, 0, 0); return c;
}
// per ambiente: colore della nebbia, quanta di giorno, di notte, all'alba e al tramonto
const FOG = { swamp: [[150, 210, 150], 0.2, 0.34, 0.4], forest: [[170, 200, 220], 0.03, 0.2, 0.3], jungle: [[170, 220, 190], 0.08, 0.22, 0.3], snow: [[225, 235, 255], 0.14, 0.16, 0.2], peak: [[210, 215, 235], 0.18, 0.2, 0.26], sea: [[190, 215, 235], 0.05, 0.16, 0.3], desert: [[235, 190, 130], 0.1, 0.03, 0.16], ash: [[150, 90, 90], 0.2, 0.22, 0.24], plain: [[190, 180, 210], 0.02, 0.1, 0.18], city: [[150, 110, 200], 0.05, 0.13, 0.15] };

export class Air {
  constructor() { this.tx = new Map(); this.k = {}; this.sky = 0; }
  tex(k, f) { let c = this.tx.get(k); if (!c) this.tx.set(k, c = f()); return c; }
  tile(X, c, cx, cy, size, vw, vh) { const x0 = -wrap(cx, size), y0 = -wrap(cy, size * 0.5); for (let y = y0; y < vh; y += size * 0.5) for (let x = x0; x < vw; x += size) X.drawImage(c, x, y, size, size * 0.5); }
  // sc: luogo; day 0..1; sulla mappa delle luci, prima di moltiplicarla
  shade(E, r, sc, day, now) {
    const dt = min(400, now - (this.at || now)); this.at = now; this.q = 1 - Math.exp(-dt / 2600); if (!sc || sc.level || sc.inside) return; const t = now * 0.001; E.imageSmoothingEnabled = true;
    if (day > 0.15 && !r.g.rain) { E.globalCompositeOperation = 'source-over'; E.globalAlpha = 0.34 * min(1, (day - 0.15) * 2) * (sc.city ? 0.6 : 1); this.tile(E, this.tex('cl', () => haze(192, 11, 0.5, 0.78, [40, 34, 84])), r.cx + t * 13, r.cy + t * 5, 1500, r.vw, r.vh); E.globalAlpha = 1; }
    const A = this.aur = (this.aur || 0) + (((r.g.skyOn ? 1 : sc.biome === 'snow' || sc.biome === 'peak' ? (1 - day) * 0.55 : 0) - (this.aur || 0)) * this.q); if (A > 0.02) { // aurora: due tende di luce che scorrono sul terreno
      E.globalCompositeOperation = 'lighter'; const c = this.tex('au1', () => haze(160, 23, 0.46, 0.74, [50, 255, 160])), d = this.tex('au2', () => haze(160, 29, 0.48, 0.76, [170, 80, 255])); E.globalAlpha = A * (0.5 + 0.18 * sin(t * 0.7)); this.tile(E, c, r.cx + t * 26, r.cy - t * 6 + sin(t * 0.4) * 40, 900, r.vw, r.vh); E.globalAlpha = A * (0.42 + 0.16 * sin(t * 0.5 + 2)); this.tile(E, d, r.cx - t * 19, r.cy + t * 8, 1150, r.vw, r.vh); E.globalAlpha = 1; } E.globalCompositeOperation = 'source-over';
  }
  // sopra a tutto: nebbia bassa, raggi, foglie e cenere
  front(W, r, sc, day, now) {
    if (!sc || sc.level || sc.inside) return; const t = now * 0.001, B = sc.city ? 'city' : sc.biome, F = FOG[B] || FOG.plain, dusk = 4 * day * (1 - day), want = (F[1] * day + F[2] * (1 - day)) * (1 - dusk) + F[3] * dusk, vw = r.vw, vh = r.vh; for (const k in FOG) this.k[k] = (this.k[k] || 0) + ((k === B ? want * (r.g.rain ? 1.35 : 1) : 0) - (this.k[k] || 0)) * this.q * 1.6;
    W.imageSmoothingEnabled = true; W.globalCompositeOperation = 'screen'; for (const k in FOG) { const a = this.k[k]; if (a < 0.012) continue; const c = this.tex('fg' + k, () => haze(192, 5, 0.34, 0.95, FOG[k][0].map((v) => floor(v * 0.8)))); W.globalAlpha = a * (0.55 + 0.45 * max(day, 0.35)); this.tile(W, c, r.cx * 1.03 + t * 9, r.cy * 1.03 + t * 2, 1100, vw, vh); W.globalAlpha *= 0.7; this.tile(W, c, r.cx * 1.12 - t * 14 + 300, r.cy * 1.12 + 200, 700, vw, vh); } W.globalAlpha = 1;
    if ((B === 'forest' || B === 'jungle') && day > 0.2 && !r.g.rain) { // raggi di sole fra le chiome
      const R = this.tex('ray', () => { const c = newCanvas(64, 128), g = c.getContext('2d'), l = g.createLinearGradient(0, 0, 0, 128); l.addColorStop(0, 'rgba(255,240,190,0)'); l.addColorStop(0.25, 'rgba(255,236,180,.8)'); l.addColorStop(1, 'rgba(255,220,150,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(40, 0); g.lineTo(58, 0); g.lineTo(34, 128); g.lineTo(0, 128); g.fill(); return c; }); W.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 9; i++) { const p = sin(t * 0.13 + i * 2.1), x = wrap(hash2(i, 1, 31) * 3000 - r.cx * 1.05, vw + 400) - 200, y = wrap(hash2(i, 2, 31) * 2400 - r.cy * 1.05, vh + 500) - 300; if (p < 0) continue; W.globalAlpha = 0.17 * p * min(1, day * 1.4); W.drawImage(R, x, y, 150 + hash2(i, 3, 31) * 120, 330); } W.globalAlpha = 1; }
    W.globalCompositeOperation = 'source-over'; if (r.g.rain) return;
    const bits = (n, sd, f) => { for (let i = 0; i < n; i++) { const s = hash2(i, 1, sd), x = wrap(hash2(i, 4, sd) * 4000 - r.cx + f.vx * t * (0.6 + s) + sin(t * (0.7 + s) + i) * f.sw, vw + 40) - 20, y = wrap(hash2(i, 3, sd) * 4000 - r.cy + f.vy * t * (0.6 + s) + sin(t * 1.3 + i * 2) * f.sw * 0.3, vh + 40) - 20; f.d(i, s, x, y); } W.globalAlpha = 1; };
    if (B === 'forest' || B === 'jungle') bits(floor((vw * vh) / 26000), 41, { vx: 9, vy: 15, sw: 26, d: (i, s, x, y) => { const a = t * (1 + s * 2) + i; W.globalAlpha = 0.75; W.fillStyle = (B === 'jungle' ? ['#6af0a0', '#d0f070', '#ff9ad8'] : ['#c87a3a', '#7ab04a', '#d8b04a'])[i % 3]; W.save(); W.translate(x, y); W.rotate(a); W.scale(1, 0.35 + 0.65 * Math.abs(sin(a * 1.7))); W.fillRect(-1.8, -1, 3.6, 2); W.restore(); } });
    else if (B === 'ash') bits(floor((vw * vh) / 9000), 43, { vx: 12, vy: -9, sw: 12, d: (i, s, x, y) => { const h = i % 5 === 0; W.globalAlpha = h ? 0.5 + 0.5 * sin(t * 5 + i) : 0.4; W.fillStyle = h ? '#ff7a3a' : '#a8a0a8'; W.fillRect(x, y, h ? 1.4 : 1 + s, h ? 1.4 : 1); } });
    else if (B === 'city') bits(floor((vw * vh) / 90000), 47, { vx: 34, vy: 11, sw: 18, d: (i, s, x, y) => { const a = t * 2 + i * 2; W.globalAlpha = 0.6 * (0.45 + 0.55 * day); W.fillStyle = ['#d8d4e8', '#e8c8d8', '#c0d8e0'][i % 3]; W.save(); W.translate(x, y); W.rotate(a); W.scale(1, 0.3 + 0.7 * Math.abs(sin(a))); W.fillRect(-2.6, -1.8, 5.2, 3.6); W.restore(); } });
    if (this.aur > 0.02) { W.globalCompositeOperation = 'screen'; W.globalAlpha = this.aur * (r.g.skyOn ? 0.3 : 0.12); this.tile(W, this.tx.get('au1'), r.cx * 0.6 + t * 22, r.cy * 0.6 + sin(t * 0.4) * 30, 1000, vw, vh); W.globalAlpha *= 0.8; this.tile(W, this.tx.get('au2'), r.cx * 0.55 - t * 16, r.cy * 0.55, 1300, vw, vh); W.globalAlpha = 1; W.globalCompositeOperation = 'source-over'; }
    if (this.aur > 0.3 && r.g.skyOn) { W.globalCompositeOperation = 'lighter'; bits(floor((vw * vh) / 7000), 53, { vx: 0, vy: 0, sw: 0, d: (i, s, x, y) => { W.globalAlpha = this.aur * (0.25 + 0.6 * max(0, sin(t * (1 + s * 2) + i * 3))); W.fillStyle = i % 4 ? '#e8f4ff' : '#ffe0f4'; const z = s > 0.9 ? 1.8 : 1; W.fillRect(x, y, z, z); if (s > 0.94) { W.globalAlpha *= 0.4; W.fillRect(x - 3, y + z / 2 - 0.3, 6 + z, 0.6); W.fillRect(x + z / 2 - 0.3, y - 3, 0.6, 6 + z); } } }); W.globalCompositeOperation = 'source-over'; }
  }
}
