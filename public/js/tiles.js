// Terreno, edifici, muri e rocce: texture calcolate pixel per pixel, con mappa emissiva per i neon.
import { newCanvas, rgb, TW, TH, mix } from './raster.js';
import { G, BTYPES, HOUSE_TYPES } from '../shared/map.js';
import { hash2 } from '../shared/const.js';

export const CH = 8; // lato di un blocco di terreno in tile
const HW = TW / 2, HH = TH / 2, BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map((v) => (v + 0.5) / 16 - 0.5);
const P = (s) => s.split(' ').map((h) => rgb(parseInt(h, 16)));
const PAL = {
  [G.VOID]: P('05030a 05030a 07050e 07050e'), [G.ASPHALT]: P('1a1928 22212f 2a293c 33324a'), [G.SIDEWALK]: P('3a384c 46445a 524f68 605d78'), [G.CONCRETE]: P('2d2b3c 373549 413e55 4c4962'), [G.WASTE]: P('3c2b30 4e393a 624842 785a4b'),
  [G.GRASS]: P('142628 1b3835 244e44 2f6853'), [G.ASH]: P('28242f 35303d 443e4c 564e5e'), [G.SWAMP]: P('1a261c 263c20 385524 547a2c'), [G.WATER]: P('08202c 0b2c3c 103e52 185870'), [G.ROCK]: P('241e2a 2e2634 3a3040 463a4c'),
  [G.FL_METAL]: P('343a4c 40475c 4d556d 5c6580'), [G.FL_TILE]: P('545a72 686f8a 7c84a0 949cb8'), [G.FL_WOOD]: P('3a2832 4c343a 604242 76524c'), [G.FL_CARPET]: P('3a1a48 4c225c 602c72 76388a'), [G.D_GRATE]: P('1c202c 272c3a 343a4a 444c5e'), [G.D_CONC]: P('24282c 30363a 3d454a 4c565c'),
  [G.D_HEX]: P('120e26 1a1436 241c48 30265e'), [G.D_FLESH]: P('2c1220 3e1a28 522434 6a3040'), [G.COOLANT]: P('0c5a38 158a50 2cc878 86ffb8'), [G.SAND]: P('4c3c44 665250 826a5e 9c826c'), [G.PLAZA]: P('1c1830 241f3e 2d274e 383162'), [G.BRIDGE]: P('3a3440 4c4452 625866 7a6e7c'), [G.JUNK]: P('2e2a30 403a3c 564c48 6c5e52'),
};
PAL[G.LINE_V] = PAL[G.LINE_H] = PAL[G.ASPHALT];
const NATURAL = new Set([G.WASTE, G.GRASS, G.ASH, G.SAND, G.JUNK, G.SWAMP, G.ROCK]), WET = new Set([G.ASPHALT, G.LINE_H, G.LINE_V, G.SIDEWALK, G.CONCRETE, G.PLAZA]);
const smooth = (t) => t * t * (3 - 2 * t);
function vn(x, y, s) { const X = Math.floor(x), Y = Math.floor(y), u = smooth(x - X), v = smooth(y - Y), a = hash2(X, Y, s), b = hash2(X + 1, Y, s), c = hash2(X, Y + 1, s), d = hash2(X + 1, Y + 1, s); return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v; }

// ------------------------------------------------------------------------------------------------ terreno
export function paintChunk(map, cx, cy) {
  const W = CH * TW, H = CH * TH, c = newCanvas(W, H), e = newCanvas(W, H), img = new ImageData(W, H), em = new ImageData(W, H), o = img.data, q = em.data, ox = CH * HW; let lit = false;
  for (let py = 0; py < H; py++) for (let px = 0; px < W; px++) {
    const a = (px + 0.5 - ox) / HW, b = (py + 0.5) / HH, lx = (a + b) / 2, ly = (b - a) / 2; if (lx < 0 || ly < 0 || lx >= CH || ly >= CH) continue;
    const gx = cx * CH + lx, gy = cy * CH + ly; let tx = Math.floor(gx), ty = Math.floor(gy), t = map.g(tx, ty); if (map.houses.size) { const hs = map.houseAt(tx, ty); if (hs) t = HOUSE_TYPES[hs.type].fl; } const fx = gx - tx, fy = gy - ty, j = (py * W + px) * 4;
    if (NATURAL.has(t)) { const n = vn(gx * 1.7, gy * 1.7, 5) - 0.5, m = vn(gx * 1.7, gy * 1.7, 6) - 0.5, k = map.g(Math.floor(gx + n * 1.5), Math.floor(gy + m * 1.5)); if (NATURAL.has(k)) t = k; }
    let foam = false; if (t === G.WATER || t === G.SAND || t === G.SWAMP) { const n = vn(gx * 1.3, gy * 1.3, 5) - 0.5, m = vn(gx * 1.3, gy * 1.3, 6) - 0.5, U = gx + n * 0.9, V = gy + m * 0.9, k = map.g(Math.floor(U), Math.floor(V)); if ((k === G.WATER) !== (t === G.WATER) && (NATURAL.has(k) || k === G.WATER) && map.g(tx, ty) !== G.BRIDGE) t = k; if (t === G.WATER) for (const [a1, b1] of [[0.16, 0], [-0.16, 0], [0, 0.16], [0, -0.16]]) { const z = map.g(Math.floor(U + a1), Math.floor(V + b1)); if (z !== G.WATER && z !== G.BRIDGE) foam = true; } }
    const L = PAL[t] || PAL[G.WASTE]; let v = 1.5, ec = null, col = null, ek = 1; const n = vn(gx * 2.3, gy * 2.3, 1), f = vn(gx * 7, gy * 7, 2), g = hash2(px + cx * 991, py + cy * 773, 3), edge = Math.min(fx, fy, 1 - fx, 1 - fy);
    switch (t) {
      case G.ASPHALT: case G.LINE_H: case G.LINE_V: { v = 0.8 + n * 1.2 + (g > 0.9 ? 0.9 : g < 0.08 ? -0.8 : 0); if (Math.abs(vn(gx * 0.9, gy * 0.9, 21) - 0.5) < 0.012) v = 0; if (t === G.LINE_V && Math.abs(fx - 0.5) < 0.07 && f > 0.25) { col = [224, 196, 92]; ec = [90, 76, 26]; } if (t === G.LINE_H && Math.abs(fy - 0.5) < 0.07 && f > 0.25) { col = [224, 196, 92]; ec = [90, 76, 26]; } break; }
      case G.SIDEWALK: v = 1.4 + n * 1.1 + (g > 0.94 ? 0.7 : 0); if (edge < 0.05) v = 0.2; else if (fx < 0.09 || fy < 0.09) v += 0.7; break;
      case G.CONCRETE: { const X = gx / 2 - Math.floor(gx / 2), Y = gy / 2 - Math.floor(gy / 2); v = 1 + n * 1.5 + (f - 0.5) * 0.7; if (X < 0.022 || Y < 0.022) v = 0; if (g > 0.985) v += 1; break; }
      case G.PLAZA: { v = 0.8 + n * 0.9 + (f > 0.7 ? 0.4 : 0); const X = gx / 3 - Math.floor(gx / 3), Y = gy / 3 - Math.floor(gy / 3); if (X < 0.018 || Y < 0.018) { col = (Math.floor(gx / 3) + Math.floor(gy / 3)) & 1 ? [255, 74, 216] : [64, 224, 255]; ec = col; ek = 0.75; } else if (edge < 0.03) v = 0; break; }
      case G.WASTE: v = n * 2.4 + (f - 0.5) * 1.6 + 0.3; if (g > 0.985) v = 3; if (Math.abs(vn(gx * 1.3, gy * 1.3, 31) - 0.5) < 0.014) v = 0; break; case G.SAND: v = 1 + n * 1.6 + Math.sin((gx + gy) * 5 + n * 6) * 0.4; break; case G.ASH: v = n * 2 + (f - 0.4) * 1.8 + 0.4; if (g > 0.9985) { col = [255, 120, 70]; ec = col; ek = 0.7; } break;
      case G.GRASS: v = n * 2 + (f - 0.4) * 2 + 0.3; if (((px * 7 + py * 3) % 11 === 0) && f > 0.45) v += 1; if (g > 0.9965) { col = f > 0.5 ? [90, 255, 170] : [255, 110, 220]; ec = col; ek = 0.8; } break; case G.JUNK: v = n * 1.8 + (f - 0.4) * 2 + 0.5; if (g > 0.982) v = 3.4; if (hash2(Math.floor(gx * 5), Math.floor(gy * 5), 8) > 0.93) v += 1.2; break;
      case G.SWAMP: { const w = vn(gx * 1.2, gy * 1.2, 12); v = n * 2 + (f - 0.4) * 1.6 + 0.4; if (w > 0.56) { v = 2 + (w - 0.56) * 6 + (Math.sin(gx * 9 + gy * 4) > 0.7 ? 0.7 : 0); ec = [46, 90, 20]; ek = 0.5; } break; } case G.WATER: { v = 0.7 + vn(gx * 1.1, gy * 1.9, 14) * 1.7 + (Math.sin(gx * 3 + gy * 7 + n * 9) > 0.86 ? 1 : 0); if (foam && f > 0.25) { col = [90, 210, 200]; ec = [20, 70, 60]; } break; }
      case G.ROCK: v = n * 2 + (f - 0.4) * 1.5 + 0.4; break; case G.BRIDGE: { const k = Math.floor(gx * 4); v = 1 + hash2(k, Math.floor(gy / 2), 4) * 1.4 + (f - 0.5) * 0.6; if (gx * 4 - k < 0.12) v = 0; break; }
      case G.FL_METAL: v = 1.3 + n * 0.6; if (edge < 0.04) v = 0; else if (edge < 0.09) v = 2.7; else if (Math.abs(fx - 0.5) > 0.36 && Math.abs(fy - 0.5) > 0.36 && Math.abs(fx - 0.5) < 0.43 && Math.abs(fy - 0.5) < 0.43) v = 3; else if ((Math.floor(fx * 9) + Math.floor(fy * 9)) % 3 === 0) v += 0.4; break; case G.FL_TILE: v = ((Math.floor(gx * 2) + Math.floor(gy * 2)) & 1 ? 2.2 : 1.1) + n * 0.4; if (gx * 2 - Math.floor(gx * 2) < 0.06 || gy * 2 - Math.floor(gy * 2) < 0.06) v = 0.2; break;
      case G.FL_WOOD: { const k = Math.floor(gy * 4); v = 0.9 + hash2(k, Math.floor(gx * 0.7 + k * 0.37), 6) * 1.5 + Math.sin(gx * 14 + k * 5 + f * 3) * 0.3; if (gy * 4 - k < 0.13) v = 0; break; } case G.FL_CARPET: { v = 1.2 + (f - 0.5) * 0.6; const X = Math.abs(fx - 0.5) + Math.abs(fy - 0.5); if (Math.abs(X - 0.38) < 0.045) v = 3; else if (X < 0.13) v = 2.5; break; }
      case G.D_GRATE: v = 1.2 + n * 0.8; if (((Math.floor(fx * 8) + Math.floor(fy * 8)) & 1)) v -= 0.8; if (edge < 0.05) v = 2.8; if (edge < 0.02) v = 0; if (n > 0.78) { col = [150, 80, 40]; } break; case G.D_CONC: v = 0.7 + n * 1.7 + (f - 0.5); if (edge < 0.03) v = 0; if (vn(gx * 0.6, gy * 0.6, 15) > 0.64) { v = 1.5 + f; col = [38 + f * 20, 64 + f * 26, 36]; } break;
      case G.D_HEX: { v = 0.8 + n; const s = 1.15, r = [1, 1.732], h2 = [0.5, 0.866], U = gx * s, V = gy * s, am = [U - r[0] * Math.floor(U / r[0]) - h2[0], V - r[1] * Math.floor(V / r[1]) - h2[1]], bx = U - h2[0], by = V - h2[1], bm = [bx - r[0] * Math.floor(bx / r[0]) - h2[0], by - r[1] * Math.floor(by / r[1]) - h2[1]], gv = am[0] * am[0] + am[1] * am[1] < bm[0] * bm[0] + bm[1] * bm[1] ? am : bm, d = Math.max(Math.abs(gv[0]), Math.abs(gv[0]) * 0.5 + Math.abs(gv[1]) * 0.866); if (d > 0.462) { const k = vn(gx * 0.3, gy * 0.3, 17); if (k > 0.52) { col = [64, 220, 255]; ec = [40, 160, 200]; ek = Math.min(1, (k - 0.48) * 4); } else v = 0; } break; }
      case G.D_FLESH: { const k = Math.abs(vn(gx * 1.4, gy * 1.4, 18) - 0.5); v = 0.7 + n * 1.6 + (f - 0.5); if (k < 0.02) { col = [255, 70, 90]; ec = [190, 30, 50]; ek = 0.8; } else if (k < 0.05) v = 0; break; } case G.COOLANT: v = vn(gx * 1.3, gy * 2.1, 19) * 3.2 + (f > 0.8 ? 0.8 : 0); ek = 0.85; break; default:
    }
    // pozzanghere con riflessi verticali dei neon
    if (WET.has(t) && !ec) { const w = vn(gx * 0.55, gy * 0.55, 41) + (f - 0.5) * 0.06; if (w > 0.66) { const k = hash2(Math.floor((px + cx * 176 - cy * 176) / 3), 0, 43), z = vn((px + cx * 176) * 0.11, (py + cy * 88) * 0.05, 44); const R = k > 0.66 ? [230, 70, 190] : k > 0.4 ? [60, 170, 230] : [110, 90, 210], m = Math.min(1, (w - 0.66) * 7) * z * z * 1.3; col = [22 + R[0] * m * 0.3, 24 + R[1] * m * 0.3, 44 + R[2] * m * 0.32]; ec = R; ek = m * 0.18; } else if (w > 0.645) v = 0; }
    if (!col) { v += BAYER[(py & 3) * 4 + (px & 3)] * 0.9; const i = v < 0 ? 0 : v > 3 ? 3 : Math.floor(v + 0.5) > 3 ? 3 : Math.floor(v + 0.5); col = L[i]; } if (t === G.COOLANT) ec = col;
    let s = 1; // ombra di contatto vicino ai muri
    if (fx < 0.35 && map.opaque(tx - 1, ty)) s = Math.min(s, 0.55 + fx * 1.2); if (fy < 0.35 && map.opaque(tx, ty - 1)) s = Math.min(s, 0.55 + fy * 1.2); if (fx > 0.7 && map.opaque(tx + 1, ty)) s = Math.min(s, 0.6 + (1 - fx) * 1.2); if (fy > 0.7 && map.opaque(tx, ty + 1)) s = Math.min(s, 0.6 + (1 - fy) * 1.2);
    o[j] = col[0] * s; o[j + 1] = col[1] * s; o[j + 2] = col[2] * s; o[j + 3] = 255; if (ec) { q[j] = ec[0] * ek; q[j + 1] = ec[1] * ek; q[j + 2] = ec[2] * ek; q[j + 3] = 255; lit = true; }
  }
  c.getContext('2d').putImageData(img, 0, 0); if (lit) e.getContext('2d').putImageData(em, 0, 0); return { c, e: lit ? e : null };
}

// ------------------------------------------------------------------------------------------------ carattere 3x5 per le insegne
const FONT = { A: '010101111101101', B: '110101110101110', C: '011100100100011', D: '110101101101110', E: '111100110100111', F: '111100110100100', G: '011100101101011', H: '101101111101101', I: '111010010010111', J: '001001001101010', K: '101101110101101', L: '100100100100111', M: '101111111101101', N: '101111111111101', O: '010101101101010', P: '110101110100100', Q: '010101101111011', R: '110101110101101', S: '011100010001110', T: '111010010010010', U: '101101101101111', V: '101101101101010', W: '101101111111101', X: '101101010101101', Y: '101101010010010', Z: '111001010100111', 0: '111101101101111', 1: '010110010010111', 2: '110001010100111', 3: '110001010001110', 4: '101101111001001', 5: '111100110001110', 6: '011100110101010', 7: '111001010010010', 8: '010101010101010', 9: '010101011001110', ' ': '000000000000000', '-': '000000111000000', '.': '000000000000010' };
export const textBits = (s) => { const u = s.toUpperCase().normalize('NFD').replace(/[^A-Z0-9 .-]/g, ''), w = u.length * 4, r = Array.from({ length: 5 }, () => new Uint8Array(w)); [...u].forEach((ch, i) => { const f = FONT[ch] || FONT[' ']; for (let y = 0; y < 5; y++) for (let x = 0; x < 3; x++) r[y][i * 4 + x] = f[y * 3 + x] === '1' ? 1 : 0; }); return { w, r }; };

// ------------------------------------------------------------------------------------------------ facciate
const FL = 44; // altezza di un piano in pixel
const WALLS = { brick: P('3a2430 4e2f38 643c42 7a4a4c'), panel: P('2c3044 3a4058 4a516c 5c6582'), glass: P('182238 20304c 2a4264 38587e'), clean: P('565c74 6c738c 848ca6 a0a8c0'), tower: P('1e1c34 292644 343056 423c6a') };
const LITS = [[255, 206, 120], [255, 170, 90], [120, 226, 255], [255, 120, 210], [150, 255, 210], [255, 240, 200]];
function wallTex(st, U, z, seed) { // U in pixel lungo la facciata
  const X = Math.floor(U), n = hash2(X, z, seed) - 0.5; if (st === 'brick') { const r = Math.floor(z / 4), k = (X + (r & 1) * 4) % 8; return z % 4 === 0 || k === 0 ? 0 : 1.2 + hash2(Math.floor((X + (r & 1) * 4) / 8), r, seed) * 1.5 + n * 0.3; } if (st === 'panel') return X % 22 === 0 || z % 15 === 0 ? 0 : X % 22 === 1 || z % 15 === 14 ? 2.6 : 1.4 + n * 0.5 + hash2(Math.floor(X / 22), Math.floor(z / 15), seed) * 0.7;
  if (st === 'glass') return X % 11 === 0 ? 3 : z % 22 === 0 ? 2.6 : 0.8 + ((X * 2 + z) % 37 < 9 ? 1 : 0) + n * 0.3; if (st === 'clean') return X % 44 === 0 || z % 22 === 0 ? 0.6 : 2 + n * 0.35 + (z % 22 > 19 ? 0.7 : 0); return X % 22 === 0 ? 0.3 : 1.2 + n * 0.5 + (z % FL < 3 ? -0.9 : 0);
}
export function buildingSprite(b) {
  const w = b.w, h = b.h, floors = b.tower ? b.floors : Math.max(1, b.floors || 1), H = floors * FL + 6, top = 34, W = (w + h) * HW, HT = (w + h) * HH + H + top, c = newCanvas(W, HT), e = newCanvas(W, HT), img = new ImageData(W, HT), em = new ImageData(W, HT), o = img.data, q = em.data, st = WALLS[b.st] ? b.st : 'panel', L = WALLS[st], sd = b.seed || 1, sign = b.sign || [0xff4ad8, 0x40f0ff, 0xa04aff, 0xffb03a][sd % 4], sc = rgb(sign), alt = rgb([0xff4ad8, 0x40f0ff, 0xffe14d, 0x7dff5a][(sd >> 3) % 4]);
  const set = (x, y, col, ec, ek = 1) => { if (x < 0 || y < 0 || x >= W || y >= HT) return; const j = (y * W + x) * 4; o[j] = col[0]; o[j + 1] = col[1]; o[j + 2] = col[2]; o[j + 3] = 255; q[j] = ec ? ec[0] * ek : 0; q[j + 1] = ec ? ec[1] * ek : 0; q[j + 2] = ec ? ec[2] * ek : 0; q[j + 3] = 255; };
  // tetto
  for (let py = 0; py < (w + h) * HH; py++) for (let px = 0; px < W; px++) {
    const a = (px + 0.5 - h * HW) / HW, r = (py + 0.5) / HH, x = (a + r) / 2, y = (r - a) / 2; if (x < 0 || y < 0 || x >= w || y >= h) continue; const ed = Math.min(x, y, w - x, h - y); let v = 0.7 + vn(x * 1.3, y * 1.3, sd) * 1.2 + (hash2(px, py, sd) > 0.95 ? 0.8 : 0), ec = null, col = null, ek = 1;
    if (ed < 0.28) v = 2.6; else if (ed < 0.36) { if (b.tower || floors > 1) { col = sc; ec = sc; ek = 0.7; } else v = 0; } else { const X = Math.floor(x / 2.4), Y = Math.floor(y / 2.4), k = hash2(X, Y, sd + 5), u = x / 2.4 - X, t = y / 2.4 - Y; if (k > 0.72 && u > 0.2 && u < 0.8 && t > 0.2 && t < 0.8) { v = u < 0.26 || t < 0.26 ? 3 : 2.1; if ((Math.floor(u * 22) & 1) && t > 0.36) v = 0.2; } else if (k < 0.14 && u > 0.25 && u < 0.75 && t > 0.25 && t < 0.75) { col = [60, 90, 130]; ec = [70, 130, 180]; ek = 0.45; } }
    set(px, py + top, col || PAL[G.CONCRETE][Math.max(0, Math.min(3, Math.round(v + BAYER[(py & 3) * 4 + (px & 3)] * 0.8)))], ec, ek);
  }
  // facciate sud ed est
  const name = b.n && !b.tower ? textBits(b.n) : null, sw = w * HW, scale = name && name.w * 2 + 6 < sw && !b.tower ? 1 : 1, tx0 = name ? Math.round((sw - name.w * scale) / 2) : 0;
  for (let px = 0; px < W; px++) {
    const S = px < sw, U = S ? px : px - sw, base = S ? h * HH + px / 2 : (w + h) * HH - U / 2, len = S ? w : h, tile = Math.floor(U / HW), fu = U - tile * HW, sh = S ? 1 : 0.72, by = Math.floor(base) + top + H;
    for (let z = 0; z < H; z++) {
      const y = by - z - 1, f = Math.floor(z / FL), fz = z - f * FL; let v = wallTex(st, U, z, sd), col = null, ec = null, ek = 1; const door = S && !b.tower && tile === b.dx && z < 38;
      if (z >= floors * FL) { v = 2.8; if (z === floors * FL) v = 0; } else if (door) { if (fu < 2 || fu > 19 || z > 35) { v = 3; col = [sc[0] * 0.6 + 40, sc[1] * 0.6 + 40, sc[2] * 0.6 + 40]; ec = sc; ek = 0.8; } else { const g = 0.55 + 0.35 * (1 - z / 38); col = [250 * g, 190 * g, 120 * g]; ec = col; ek = 0.8; } }
      else if (f === 0 && !b.tower) { // piano terra: vetrine
        if (z < 5) v = 0.4; else if (z > 8 && z < 27 && tile > 0 && tile < len - 1 && !(S && Math.abs(tile - b.dx) < 1)) { const m = fu < 1.5 || z === 9 || z === 26; if (m) v = 0.2; else { const k = hash2(tile, S ? 1 : 2, sd), T = LITS[Math.floor(k * 6)], s = 0.5 + 0.35 * vn(U * 0.22, z * 0.22, sd) + ((U + z) % 23 < 4 ? 0.12 : 0), shelf = z % 7 === 2 || (z < 16 && hash2(Math.floor(U / 3), Math.floor(z / 7), sd + 9) > 0.55); col = shelf ? [T[0] * s * 0.35, T[1] * s * 0.3, T[2] * s * 0.4] : [T[0] * s, T[1] * s, T[2] * s]; ec = col; ek = 0.9; } } else if (z === 31 || z === 32) { col = sc; ec = sc; }
        if (S && name && z >= 34 && z < 43) { const X = U - tx0; if (X >= -4 && X < name.w + 3) { const r = 40 - z, on = r >= 0 && r < 5 && X >= 0 && X < name.w && name.r[r][X]; if (on) { col = [255, 255, 255].map((q2, i) => (q2 + sc[i]) / 2); ec = [255, 255, 255].map((q2, i) => (q2 + sc[i] * 2) / 3); } else { col = [16, 10, 26]; if (z === 34 || z === 42) { col = sc.map((q2) => q2 * 0.6); ec = sc; ek = 0.5; } } } }
      } else { // piani alti: finestre
        const k = hash2(tile, f, sd + (S ? 0 : 77)), wl = st === 'glass' ? 1 : 4, wr = st === 'glass' ? 20 : 17, z0 = b.tower && st === 'tower' && k > 0.5 ? 10 : 13, z1 = 32; if (fu >= wl && fu <= wr && fz >= z0 && fz <= z1) { const fr = fu === wl || Math.floor(fu) === wr || fz === z0 || fz === z1 || Math.floor(fu) === 11; if (fr) v = 0; else if (k > 0.52) { const T = LITS[Math.floor(hash2(tile, f, sd + 3) * 6)], s = 0.55 + 0.3 * hash2(Math.floor(U / 5), f, sd) - (fz < 20 ? 0.12 : 0), man = hash2(tile, f, sd + 21) > 0.86 && Math.abs(fu - 8) < 2.4 && fz < 25; col = man ? [30, 18, 40] : T.map((q2) => q2 * s); ec = man ? null : col; ek = 0.95; } else col = (U + z) % 19 < 4 ? [52, 66, 98] : [20, 22, 42]; } if (fz === FL - 1 && f % 3 === 2 && b.tower) { col = f % 2 ? sc : alt; ec = col; ek = 0.9; }
        if (b.tower && sd % 3 === 0 && (S ? px >= sw - 3 : U < 3)) { col = sc; ec = sc; } if (b.tower && S && sd % 5 < 2 && tile >= 1 && tile <= Math.min(3, w - 2) && f >= 1 && f <= Math.min(floors - 1, 4)) { const X = U - HW, Y = z - FL, wd = Math.min(3, w - 2) * HW, ht = Math.min(floors - 1, 4) * FL; if (X < 2 || Y < 2 || X > wd - 3 || Y > ht - 3) { col = alt; ec = alt; } else { const g = Math.sin(X * 0.13 + sd) + Math.cos(Y * 0.09 + sd * 2), R = Math.hypot(X - wd / 2, Y - ht * 0.58); col = R < wd * 0.3 ? (Math.floor(Y / 4) % 3 === 0 ? [40, 10, 60] : [255, 190 - R * 3, 90 + R * 4]) : g > 0.4 ? [130, 30, 130] : [50, 20, 100]; ec = col; ek = 0.85; } }
      }
      if (!col) { const i = Math.max(0, Math.min(3, Math.round(v + BAYER[(y & 3) * 4 + (px & 3)] * 0.5))); col = L[i]; const g = 0.75 + 0.25 * Math.min(1, z / 40); col = [col[0] * sh * g, col[1] * sh * g, col[2] * sh * g]; } else if (!S && !ec) col = col.map((q2) => q2 * sh); set(px, y, col, ec, ek);
    }
  }
  c.getContext('2d').putImageData(img, 0, 0); e.getContext('2d').putImageData(em, 0, 0); return { c, e, W, HT, top, H, w, h };
}

// ------------------------------------------------------------------------------------------------ blocchi: rocce, muri interni, pareti dei sotterranei
export function blockSprite(H, topFn, faceFn) {
  const c = newCanvas(TW, TH + H), e = newCanvas(TW, TH + H), img = new ImageData(TW, TH + H), em = new ImageData(TW, TH + H), o = img.data, q = em.data; const set = (x, y, r) => { const j = (y * TW + x) * 4, [col, ec] = r; o[j] = col[0]; o[j + 1] = col[1]; o[j + 2] = col[2]; o[j + 3] = 255; if (ec) { q[j] = ec[0]; q[j + 1] = ec[1]; q[j + 2] = ec[2]; } q[j + 3] = 255; };
  for (let py = 0; py < TH; py++) for (let px = 0; px < TW; px++) { const a = (px + 0.5 - HW) / HW, b = (py + 0.5) / HH, x = (a + b) / 2, y = (b - a) / 2; if (x >= 0 && y >= 0 && x < 1 && y < 1) set(px, py, topFn(x, y, px, py)); }
  for (let px = 0; px < TW; px++) { const S = px < HW, base = S ? HH + (px + 0.5) / 2 : TH - (px + 0.5 - HW) / 2; for (let z = 0; z < H; z++) { const y = Math.floor(base) + H - z - 1; if (y >= 0 && y < TH + H) set(px, y, faceFn(S, S ? px : px - HW, z)); } }
  c.getContext('2d').putImageData(img, 0, 0); e.getContext('2d').putImageData(em, 0, 0); return { c, e, ox: HW, oy: H, w: TW, h: TH + H };
}
const pal = (L, v, px, py, k = 1) => { const i = Math.max(0, Math.min(3, Math.round(v + BAYER[(py & 3) * 4 + (px & 3)] * 0.7))); return [L[i][0] * k, L[i][1] * k, L[i][2] * k]; };
const ROCKP = P('2e2634 41364a 584a60 74627a');
export const rockSprite = (v, H) => blockSprite(H, (x, y, px, py) => [pal(ROCKP, 1.4 + vn(x * 4 + v * 9, y * 4, 3) * 1.8, px, py)], (S, u, z) => [pal(ROCKP, (S ? 1.1 : 0.4) + vn(u * 0.25 + v * 7 + (S ? 0 : 9), z * 0.16, 7) * 2 - 0.5 - (1 - z / H) * 0.5, u, z)]);
export const wallSprite = (st, H, inside, hue = 0x40f0ff) => { const L = WALLS[st] || WALLS.panel, h = rgb(hue); return blockSprite(H, (x, y, px, py) => (H < 20 ? [pal(L, 2.4, px, py)] : [[16, 12, 26]]), (S, u, z) => { if (inside && H > 20 && (z === 6 || z === 7)) return [h.map((q) => q * 0.8), h.map((q) => q * 0.7)]; if (inside && H > 20 && z < 6) return [pal(L, 0.5, u, z, S ? 1 : 0.8)]; return [pal(L, (inside ? 1.2 : 0.6) + wallTex(st === 'tower' ? 'panel' : st, u, z, 3) * 0.7, u, z, S ? 1 : 0.78)]; }); };
const DW = { sewer: { L: P('242c2c 324040 425654 566e68'), g: [90, 220, 90] }, factory: { L: P('26293a 353a4e 484f68 5e6684'), g: [255, 150, 60] }, deadnet: { L: P('100c22 1a1434 261e4a 342a62'), g: [64, 230, 255] }, silo: { L: P('2a101c 3e1828 54223a 6e304c'), g: [255, 60, 90] } };
export const dwallSprite = (id, v, H) => { const D = DW[id], L = D.L; return blockSprite(H, (x, y, px, py) => [H > 20 ? [8, 5, 14] : pal(L, 1.4 + vn(x * 3 + v, y * 3, 2), px, py, 0.8)], (S, u, z) => {
  const k = S ? 1 : 0.72, U = u + (S ? 0 : 22) + v * 44; if (id === 'sewer') { const r = Math.floor(z / 6), b = (U + (r & 1) * 6) % 12; const s = v === 1 && z < 24 + vn(U * 0.2, 0, 5) * 14 && vn(U * 0.3, z * 0.08, 6) > 0.62; if (s) return [[60 * k, 120 * k, 50 * k], [16, 46, 12]]; return [pal(L, z % 6 === 0 || b === 0 ? 0 : 1 + hash2(Math.floor((U + (r & 1) * 6) / 12), r, 3) * 1.7, u, z, k)]; }
  if (id === 'factory') { if (z === 20 || z === 21) return [D.g.map((q) => q * k), v === 2 ? null : D.g.map((q) => q * 0.8)]; if (v === 1 && z > 24 && z < 40 && u > 5 && u < 17) return [(z & 2) ? [18, 18, 28] : pal(L, 2.6, u, z, k)]; return [pal(L, U % 22 === 0 || z % 11 === 0 ? 0 : 1.3 + hash2(Math.floor(U / 11), Math.floor(z / 11), 4), u, z, k)]; }
  if (id === 'deadnet') { const c = hash2(Math.floor(U / 4), 0, 8 + v); if (c > 0.6 && U % 4 < 1) { const on = hash2(Math.floor(U / 4), Math.floor(z / 5), 9 + v) > 0.35; return on ? [D.g.map((q) => q * 0.9 * k), D.g.map((q) => q * 0.75)] : [L[1]]; } return [pal(L, z % 14 === 0 ? 0 : 0.9 + hash2(U, z, 5) * 0.7, u, z, k)]; }
  const q = Math.abs(vn(U * 0.12, z * 0.09, 10 + v) - 0.5); return q < 0.03 ? [[230 * k, 60 * k, 80 * k], [170, 30, 50]] : [pal(L, 0.6 + vn(U * 0.2, z * 0.2, 11) * 2, u, z, k)]; }); };

// Porta scorrevole sul lato sud del tile
export function doorSprite(open, hue) {
  const W = 22, HD = 36, c = newCanvas(W, HD + 12), e = newCanvas(W, HD + 12), g = c.getContext('2d'), k = e.getContext('2d'), h = rgb(hue), hs = (m) => `rgb(${h.map((q) => Math.round(q * m)).join()})`;
  for (let x = 2; x < 20; x++) { if (open && x > 4) break; const y0 = Math.floor(x / 2), P0 = (z, col, em) => { const y = y0 + HD - z; g.fillStyle = col; g.fillRect(x, y, 1, 1); k.fillStyle = em || '#000'; k.fillRect(x, y, 1, 1); }; for (let z = 0; z < 35; z++) { const m = x === 2 || x === 19 || z < 2 || z > 32, s = !open && (x === 10 || x === 11), l = !open && z === 18 && x > 13 && x < 18; if (l) P0(z, hs(1), hs(1)); else if (s) P0(z, '#0c0a16'); else P0(z, m ? '#5a6078' : (z % 9 === 0 ? '#2a2e42' : x < 11 ? '#3a4058' : '#434a64')); } }
  return { c, e, ox: 22, oy: HD, w: W, h: HD + 12 };
}
export const FLOOR_H = FL; export { HW, HH, mix, BTYPES };
