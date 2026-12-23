// Dalla geografia alle caselle: coste, biomi, fiumi, strade, vegetazione, luoghi d'interesse, popolamento.
// Come in geo.js, solo aritmetica esatta: il risultato deve essere identico su server e browser.
import { MAP_W, MAP_H as H, OVER_W as W, hash2 } from './const.js';
import { G, GBLOCK, S, CITIES, DUNGEONS, ROADS, isWater } from './atlas.js';
import { Heap, CELL, GW, GH } from './geo.js';

const { floor, sqrt, min, max, abs } = Math;
const at = (x, y) => y * MAP_W + x;
export const RIVER = 230; // acqua raccolta (in celle) oltre la quale nasce un fiume visibile

// Rumore 256x256 che si ripete senza giunture: dà il dettaglio fine a costo quasi nullo.
function tile(seed, scale, oct) {
  const f = new Float32Array(65536); let amp = 1, tot = 0, sc = scale;
  for (let o = 0; o < oct; o++) {
    const n = 256 / sc;
    for (let y = 0; y < 256; y++) { const gy = y / sc, y0 = floor(gy), y1 = (y0 + 1) % n; let ty = gy - y0; ty = ty * ty * (3 - 2 * ty); for (let x = 0; x < 256; x++) { const gx = x / sc, x0 = floor(gx), x1 = (x0 + 1) % n; let tx = gx - x0; tx = tx * tx * (3 - 2 * tx); const a = hash2(x0, y0, seed + o), b = hash2(x1, y0, seed + o), c = hash2(x0, y1, seed + o), d = hash2(x1, y1, seed + o), t = a + (b - a) * tx; f[y * 256 + x] += amp * (t + (c + (d - c) * tx - t) * ty); } }
    tot += amp; amp *= 0.5; sc /= 2;
  }
  for (let i = 0; i < 65536; i++) f[i] = f[i] / tot - 0.5; return f;
}

// ------------------------------------------------------------------------------------------------ terreno naturale
export function paintLand(m, geo, seed) {
  const T1 = tile(seed + 300, 32, 4), T2 = tile(seed + 340, 8, 3), ind = new Float32Array(GW * GH), g = m.ground;
  for (const [id, r, k] of [[0, 330, 0.95], [3, 460, 1.15], [1, 230, 0.9], [4, 200, 0.8]]) { const c = CITIES[id]; for (let j = max(0, floor((c.cy - r) / CELL)); j <= min(GH - 1, (c.cy + r) / CELL); j++) for (let i = max(0, floor((c.cx - r) / CELL)); i <= min(GW - 1, (c.cx + r) / CELL); i++) { const dx = i * CELL - c.cx, dy = j * CELL - c.cy, q = k * (1 - sqrt(dx * dx + dy * dy) / r); if (q > ind[j * GW + i]) ind[j * GW + i] = q; } }
  const row = [geo.land, geo.mtn, geo.wet, geo.tmp, ind].map((a) => [a, new Float32Array(GW)]), [rl, rm, rw, rt, ri] = row.map((r) => r[1]);
  for (let y = 0; y < H; y++) {
    const j = floor(y / CELL), ty = (y - j * CELL) / CELL, k0 = j * GW; for (const [a, r] of row) for (let i = 0; i < GW; i++) { const v = a[k0 + i]; r[i] = v + (a[k0 + i + GW] - v) * ty; }
    const n1r = (y & 255) << 8, n2r = ((y + 77) & 255) << 8; let o = y * MAP_W;
    for (let i = 0; i < GW - 1; i++) {
      const l0 = rl[i], l1 = rl[i + 1] - l0; if (l0 < -46 && l0 + l1 < -46) { for (let q = 0; q < CELL; q++) g[o++] = G.DEEP; continue; }
      for (let q = 0; q < CELL; q++, o++) {
        const x = i * CELL + q, f = q / CELL, n1 = T1[n1r | (x & 255)], n2 = T2[n2r | ((x + 131) & 255)], e = l0 + l1 * f + n1 * 34 + n2 * 13, t = rt[i] + (rt[i + 1] - rt[i]) * f + n1 * 0.05;
        if (e <= 0) { g[o] = e < -17 ? G.DEEP : t < 0.13 && e > -9 ? G.SNOW : e < -3.4 ? G.WATER : G.SHALLOW; continue; }
        const mt = rm[i] + (rm[i + 1] - rm[i]) * f, mm = mt + n1 * 0.42 + n2 * 0.18; if (mm > 0.58) { g[o] = G.ROCK; continue; }
        if (e < 4 + (n1 + 0.4) * 9 && mt < 0.25) { g[o] = t < 0.2 ? G.TUNDRA : G.SAND; continue; }
        const w = rw[i] + (rw[i + 1] - rw[i]) * f + n1 * 0.13 + n2 * 0.07, q2 = ri[i] + (ri[i + 1] - ri[i]) * f;
        if (q2 > 0 && q2 + n1 * 1.1 > 0.42) { g[o] = n2 > 0.13 ? G.ASH : n2 < -0.12 ? G.WASTE : G.JUNK; continue; }
        if (mm > 0.5) { g[o] = t < 0.3 ? G.SNOW : t > 0.6 ? G.DESERT : n2 > 0 ? G.ASH : G.WASTE; continue; }
        g[o] = t < 0.19 ? G.SNOW : t < 0.29 ? (n1 + n2 * 0.7 > 0.06 ? G.SNOW : w > 0.62 ? G.FOREST : G.TUNDRA)
          : t < 0.6 ? (w > 0.76 && e < 90 && n2 > 0.02 ? G.SWAMP : w > 0.6 ? G.FOREST : w > 0.38 ? G.GRASS : w > 0.24 ? G.WASTE : G.ASH)
            : w > 0.6 ? (w > 0.7 && n2 > 0.1 ? G.SWAMP : G.JUNGLE) : w > 0.43 ? G.GRASS : w > 0.33 ? G.WASTE : w > 0.02 || n1 < 0.02 ? G.DESERT : G.SALT;
      }
    }
  }
  m.nz = { T1, T2 };
}

// ------------------------------------------------------------------------------------------------ fiumi
export function paintRivers(m, geo, seed) {
  const { acc, to, land, flat } = geo, g = m.ground, node = (k) => { const i = k % GW, j = floor(k / GW); return [i * CELL + (hash2(i, j, seed + 401) - 0.5) * 8, j * CELL + (hash2(i, j, seed + 402) - 0.5) * 8]; };
  for (let k = 0; k < acc.length; k++) {
    if (acc[k] < RIVER || land[k] <= -4 || to[k] < 0 || flat[k] > 0.72) continue; const [x0, y0] = node(k), [x1, y1] = node(to[k]), r = min(4.6, 0.95 + sqrt(acc[k] / RIVER - 1) * 0.62), l = sqrt((x1 - x0) * (x1 - x0) + (y1 - y0) * (y1 - y0)), n = max(1, floor(l / 0.8)), ford = hash2(k >> 2, 7, seed) < 0.13;
    for (let s = 0; s <= n; s++) { const x = x0 + ((x1 - x0) * s) / n, y = y0 + ((y1 - y0) * s) / n, R = r + 1.6; for (let b = floor(y - R); b <= y + R; b++) for (let a = floor(x - R); a <= x + R; a++) { if (a < 2 || b < 2 || a >= W - 2 || b >= H - 2) continue; const d = sqrt((a - x) * (a - x) + (b - y) * (b - y)), i = at(a, b), c = g[i]; if (c === G.WATER || c === G.DEEP) continue; if (d < r - 0.75 && r > 1.35 && !ford) g[i] = G.WATER; else if (d < r) g[i] = G.SHALLOW; else if (c === G.ROCK && d < R) g[i] = G.WASTE; } }
  }
}

// ------------------------------------------------------------------------------------------------ strade: cercano da sole valichi e strettoie
export function buildRoads(m, geo, seed) {
  const N = GW * GH, { land, mtn, acc } = geo, base = new Float32Array(N), road = new Uint8Array(N), g = m.ground, inCity = (x, y) => { for (const c of CITIES) if (x >= c.x && y >= c.y && x < c.x + c.w && y < c.y + c.h) return true; return false; };
  for (let k = 0; k < N; k++) base[k] = (land[k] <= 2 ? 11 : 1 + (mtn[k] > 0.5 ? 9 : mtn[k] > 0.34 ? 2.5 : 0) + (acc[k] > RIVER ? 3 : 0)) + hash2(k % GW, floor(k / GW), seed + 500) * 0.9;
  const cell = (x, y) => floor(y / CELL + 0.5) * GW + floor(x / CELL + 0.5); m.roads = [];
  const go = (x0, y0, x1, y1, r) => {
    const a = cell(x0, y0), b = cell(x1, y1), bi = b % GW, bj = floor(b / GW), cost = new Float32Array(N).fill(1e9), from = new Int32Array(N).fill(-1), hp = new Heap(4096); cost[a] = 0; hp.push(0, a);
    while (hp.n) { const k = hp.pop(); if (k === b) break; const i = k % GW, j = floor(k / GW), c0 = cost[k]; for (let dj = -1; dj <= 1; dj++) for (let di = -1; di <= 1; di++) { if (!di && !dj) continue; const p = i + di, q = j + dj; if (p < 4 || q < 4 || p >= GW - 4 || q >= GH - 4) continue; const t = q * GW + p, c = c0 + (road[t] ? 0.45 : base[t]) * (di && dj ? 1.41421 : 1); if (c < cost[t] - 1e-4) { cost[t] = c; from[t] = k; const dx = abs(p - bi), dy = abs(q - bj); hp.push(c + (max(dx, dy) + 0.41421 * min(dx, dy)) * 0.8, t); } } }
    if (from[b] < 0) return; const cells = []; for (let k = b; k >= 0; k = from[k]) { cells.push(k); road[k] = 1; if (k === a) break; } cells.reverse();
    // punti radi e curva di Catmull-Rom: niente spigoli
    const P = [[x0, y0]]; for (let i = 3; i < cells.length - 2; i += 3) P.push([(cells[i] % GW) * CELL, floor(cells[i] / GW) * CELL]); P.push([x1, y1]); const line = []; let run = 0, side = 1;
    for (let i = 0; i < P.length - 1; i++) {
      const p0 = P[max(0, i - 1)], p1 = P[i], p2 = P[i + 1], p3 = P[min(P.length - 1, i + 2)], n = max(2, floor((abs(p2[0] - p1[0]) + abs(p2[1] - p1[1])) / 0.7));
      for (let s = 0; s < n; s++) {
        const t = s / n, t2 = t * t, t3 = t2 * t, cr = (u) => 0.5 * (2 * p1[u] + (p2[u] - p0[u]) * t + (2 * p0[u] - 5 * p1[u] + 4 * p2[u] - p3[u]) * t2 + (3 * p1[u] - p0[u] - 3 * p2[u] + p3[u]) * t3), x = cr(0), y = cr(1); line.push([x, y]);
        for (let v = floor(y - r - 2); v <= y + r + 2; v++) for (let u = floor(x - r - 2); u <= x + r + 2; u++) { if (u < 3 || v < 3 || u >= W - 3 || v >= H - 3) continue; const d = sqrt((u - x) * (u - x) + (v - y) * (v - y)), k = at(u, v), c = g[k]; if (d <= r) { if (isWater(c) || c === G.BRIDGE) { if (d <= r - 0.25) g[k] = G.BRIDGE; } else g[k] = G.ASPHALT; } else if (d < r + 1.8 && (c === G.ROCK)) g[k] = G.WASTE; }
      }
    }
    // lampioni e cartelloni lungo la carreggiata
    for (let i = 1; i < line.length; i++) { const [x, y] = line[i], dx = x - line[i - 1][0], dy = y - line[i - 1][1], l = sqrt(dx * dx + dy * dy); if (!l) continue; run += l; if (run < 19) continue; run = 0; side = -side; const q = r + 1.4, X = floor(x - (dy / l) * q * side + 0.5), Y = floor(y + (dx / l) * q * side + 0.5), c = m.g(X, Y); if (inCity(X, Y) || isWater(c) || c === G.BRIDGE || c === G.ASPHALT || c === G.ROCK) continue; m.lamps.push([X, Y, hash2(X, Y, 511) < 0.09 ? S.billboard : S.streetlamp]); }
    m.roads.push({ r, p: line.filter((_, i) => i % 6 === 0 || i === line.length - 1) });
  };
  m.lamps = []; for (const [a, b] of ROADS) { const A = CITIES[a], B = CITIES[b]; go(A.cx, A.cy, B.cx, B.cy, 2.3); } for (const d of DUNGEONS) { const c = CITIES[d.from]; go(c.cx, c.cy, d.ex, d.ey + 3, 1.5); }
}

// ------------------------------------------------------------------------------------------------ vegetazione e detriti
export function plant(m) {
  const { T1 } = m.nz, g = m.ground, st = m.stat;
  for (let y = 4; y < H - 4; y++) for (let x = 4; x < W - 4; x++) {
    const i = at(x, y), c = g[i]; if (c === G.DEEP || c === G.WATER || c === G.ROCK || st[i] || m.bld[i]) continue;
    const h = hash2(x, y, 77), n = T1[(((y + 40) & 255) << 8) | ((x + 90) & 255)], k = hash2(x, y, 78); let s = 0;
    switch (c) {
      case G.GRASS: { const d = 0.014 + max(0, n) * 0.3; s = h < d ? (k < 0.45 ? S.oak : k < 0.7 ? S.birch : k < 0.9 ? S.treeneon : S.treedead) : h < d + 0.014 ? S.bush : h > 0.9988 ? S.boulder : 0; break; }
      case G.FOREST: { const d = 0.085 + n * 0.16; s = h < d ? (k < (y < H * 0.36 ? 0.8 : 0.3) ? S.pine : k < 0.86 ? S.oak : S.treeneon) : h < d + 0.05 ? S.fern : h < d + 0.057 ? S.mushroom : h > 0.997 ? S.boulder : 0; break; }
      case G.JUNGLE: { const d = 0.09 + n * 0.16; s = h < d ? (k < 0.66 ? S.jungle : k < 0.92 ? S.palm : S.treeneon) : h < d + 0.075 ? S.fern : h < d + 0.084 ? S.mushroom : 0; break; }
      case G.SWAMP: s = h < 0.045 ? S.treedead : h < 0.12 ? S.reed : h < 0.13 ? S.mushroom : 0; break;
      case G.SNOW: { const d = max(0, n - 0.04) * 0.45; s = h < d ? S.pine : h < d + 0.006 ? S.snowrock : h < d + 0.009 ? S.iceshard : h > 0.9993 ? S.wreck : 0; break; }
      case G.TUNDRA: s = h < 0.008 + max(0, n - 0.05) * 0.25 ? S.pine : h > 0.992 ? S.boulder : h > 0.985 ? S.treedead : h > 0.975 ? S.bush : 0; break;
      case G.DESERT: s = h < 0.008 ? S.cactus : h < 0.015 ? S.redrock : h < 0.0175 ? S.bones : h > 0.9992 ? S.wreck : 0; break;
      case G.SALT: s = h < 0.007 ? S.crystal : h < 0.01 ? S.bones : 0; break;
      case G.SAND: s = h < 0.016 && y > H * 0.52 ? S.palm : h > 0.998 ? S.boulder : h > 0.9975 ? S.wreck : 0; break;
      case G.WASTE: s = h < 0.012 ? S.treedead : h < 0.018 ? S.cactus : h < 0.024 ? S.boulder : h < 0.027 ? S.bones : 0; break;
      case G.ASH: s = h < 0.012 ? S.boulder : h < 0.018 ? S.crystal : h < 0.025 ? S.bones : 0; break;
      case G.JUNK: s = h < 0.03 ? S.scrap : h < 0.042 ? S.wreck : h < 0.05 ? S.barrel : h < 0.056 ? S.crates : h > 0.9985 ? S.pylon : 0; break;
      case G.ASPHALT: s = hash2(x >> 3, y >> 3, 5) < 0.03 && h < 0.025 && !m.cityAt(x, y) ? S.wreck : 0; break;
      default:
    }
    if (s) st[i] = s;
  }
  for (const [x, y, s] of m.lamps) if (!m.b(x, y)) st[at(x, y)] = s;
  // via gli scogli isolati di una o due caselle
  for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { const i = at(x, y); if (g[i] !== G.ROCK) continue; let n = 0; for (let b = -MAP_W; b <= MAP_W; b += MAP_W) for (let a = -1; a <= 1; a++) if (g[i + a + b] === G.ROCK) n++; if (n < 4) g[i] = G.WASTE; }
}

// ------------------------------------------------------------------------------------------------ luoghi d'interesse
export function places(m, seed) {
  const g = m.ground, st = m.stat, B = 72; m.pois = [];
  const flatAt = (x, y, r) => { for (let b = -r; b <= r; b += 2) for (let a = -r; a <= r; a += 2) { const c = m.g(x + a, y + b); if (GBLOCK[c] || c === G.SHALLOW || c === G.ASPHALT || c === G.BRIDGE || m.b(x + a, y + b)) return false; } return true; };
  const wipe = (x, y, r, gr) => { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { const i = at(x + a, y + b); st[i] = 0; if (gr != null && a * a + b * b <= r * r + 1) g[i] = gr; } }, put = (x, y, s) => { st[at(x, y)] = s; };
  const MAKE = {
    camp(x, y) { wipe(x, y, 5, G.WASTE); put(x, y, S.campfire); for (const [a, b] of [[-3, -2], [3, -2], [-3, 2]]) put(x + a, y + b, S.tent); put(x + 3, y + 2, S.crates); put(x + 4, y + 2, S.barrel); put(x, y - 4, S.neonpole); return [['thug', 3], ['gunner', 1]]; },
    ruin(x, y) { wipe(x, y, 7); for (let b = -5; b <= 5; b++) for (let a = -5; a <= 5; a++) { const h = hash2(x + a, y + b, seed + 600), e = abs(a) === 5 || abs(b) === 5 || (a === 1 && b < 1); if (h > 0.18) g[at(x + a, y + b)] = G.CONCRETE; if (e && h > 0.4 && !(b === 5 && abs(a) < 2)) put(x + a, y + b, S.ruin); else if (h < 0.05) put(x + a, y + b, h < 0.02 ? S.bones : S.scrap); } m.chests.push({ x: x - 2, y: y - 2, lv: 0 }); return [['skeleton', 3], ['zombie', 2]]; },
    mast(x, y) { wipe(x, y, 4, G.CONCRETE); put(x, y, S.bigmast); for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) put(x + a, y + b, S.barrier); put(x + 2, y, S.server); return [['turretbot', 2], ['mongbat', 2]]; },
    solar(x, y) { wipe(x, y, 7, G.CONCRETE); for (let b = -6; b <= 6; b += 3) for (let a = -6; a <= 6; a += 2) put(x + a, y + b, S.solar); put(x + 1, y + 1, S.server); return [['spider', 3]]; },
    crash(x, y) { wipe(x, y, 6, G.ASH); put(x, y, S.wreck); put(x + 2, y, S.wreck); put(x - 1, y + 2, S.scrap); put(x + 3, y + 2, S.campfire); put(x - 3, y - 1, S.scrap); put(x + 1, y - 2, S.crates); m.chests.push({ x: x - 2, y: y + 3, lv: 0 }); return [['skeleton', 2], ['turretbot', 1]]; },
    graves(x, y) { wipe(x, y, 6); for (let b = -4; b <= 4; b += 2) for (let a = -4; a <= 4; a += 2) if (hash2(x + a, y + b, seed + 601) > 0.2) put(x + a, y + b, S.tomb); return [['zombie', 3], ['skeleton', 3], ['ghoul', 1]]; },
    oasis(x, y) { wipe(x, y, 8); for (let b = -8; b <= 8; b++) for (let a = -8; a <= 8; a++) { const d = a * a + b * b + (hash2(x + a, y + b, 8) - 0.5) * 14; g[at(x + a, y + b)] = d < 12 ? G.WATER : d < 22 ? G.SHALLOW : d < 62 ? G.GRASS : g[at(x + a, y + b)]; if (d >= 26 && d < 60 && hash2(x + a, y + b, 9) < 0.13) put(x + a, y + b, S.palm); } return [['strider', 2], ['snake', 2]]; },
    wind(x, y) { wipe(x, y, 7); for (const [a, b] of [[-5, -4], [0, 0], [5, 4], [5, -5], [-5, 5]]) put(x + a, y + b, S.turbine); return [['mongbat', 3]]; },
    crystals(x, y) { wipe(x, y, 5, G.ASH); for (let b = -4; b <= 4; b++) for (let a = -4; a <= 4; a++) if (a * a + b * b < 18 && hash2(x + a, y + b, 11) < 0.22) put(x + a, y + b, S.crystal); return [['earthele', 2]]; },
    clinic(x, y) { wipe(x, y, 4); for (let b = -3; b <= 3; b++) for (let a = -3; a <= 3; a++) g[at(x + a, y + b)] = G.PLAZA; put(x, y - 1, S.clinicpod); for (const [a, b] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) put(x + a, y + b, S.streetlamp); put(x - 2, y - 2, S.neonpole); put(x + 2, y, S.bench); put(x + 2, y - 2, S.vending); return []; },
    station(x, y) { wipe(x, y, 5, G.CONCRETE); put(x - 2, y, S.pump); put(x + 1, y, S.pump); put(x + 4, y - 2, S.vending); put(x - 4, y - 3, S.neonpole); put(x + 4, y + 3, S.streetlamp); put(x - 4, y + 3, S.streetlamp); put(x + 3, y - 3, S.crates); return [['dog', 1], ['strider', 2]]; },
  };
  const by = { [G.DESERT]: ['camp', 'ruin', 'solar', 'oasis', 'oasis', 'crash', 'wind'], [G.SNOW]: ['mast', 'crash', 'ruin', 'graves', 'wind'], [G.TUNDRA]: ['mast', 'camp', 'ruin', 'wind'], [G.FOREST]: ['camp', 'ruin', 'graves', 'mast'], [G.JUNGLE]: ['ruin', 'camp', 'graves', 'crash'], [G.GRASS]: ['camp', 'ruin', 'wind', 'solar', 'mast', 'graves'], [G.JUNK]: ['crash', 'mast', 'camp'], [G.ASH]: ['crystals', 'crash', 'graves'], [G.WASTE]: ['camp', 'ruin', 'crash', 'solar', 'wind'], [G.SALT]: ['crystals', 'solar'] };
  // capsule di clonazione e stazioni di ricarica: a distanze regolari lungo le strade
  const near = (x, y, d) => m.pois.some((p) => abs(p.x - x) < d && abs(p.y - y) < d) || CITIES.some((c) => x > c.x - 40 && y > c.y - 40 && x < c.x + c.w + 40 && y < c.y + c.h + 40);
  for (const r of m.roads) for (let i = 4; i < r.p.length - 4; i++) { const [px, py] = r.p[i], X = floor(px + (hash2(i, 1, seed) < 0.5 ? -9 : 9)), Y = floor(py + (hash2(i, 2, seed) < 0.5 ? -8 : 8)); if (near(X, Y, 110) || !flatAt(X, Y, 5)) continue; const t = m.pois.length % 3 === 2 ? 'station' : 'clinic'; m.pois.push({ t, x: X, y: Y, mobs: MAKE[t](X, Y) }); }
  for (let j = 0; j < H / B - 1; j++) for (let i = 0; i < W / B - 1; i++) {
    if (hash2(i, j, seed + 610) > 0.78) continue; const X = floor(i * B + 14 + hash2(i, j, seed + 611) * (B - 28)), Y = floor(j * B + 14 + hash2(i, j, seed + 612) * (B - 28)), l = by[m.g(X, Y)]; if (!l || near(X, Y, 34) || DUNGEONS.some((d) => abs(d.ex - X) < 24 && abs(d.ey - Y) < 24) || !flatAt(X, Y, 9)) continue;
    const t = l[floor(hash2(i, j, seed + 613) * l.length)]; m.pois.push({ t, x: X, y: Y, mobs: MAKE[t](X, Y) });
  }
}

// Pedane di trasferimento verso le isole senza ponti: ci sali sopra e arrivi dall'altra parte.
const PADS = [[3090, 1120, 3140, 1400], [3150, 1500, 3040, 1690], [3030, 1760, 2660, 2030], [1900, 2240, 1500, 2250], [1590, 1880, 1300, 2020], [470, 660, 215, 610], [3060, 330, 3250, 320], [2440, 1560, 2290, 1770]];
export function pads(m) {
  const find = (x, y) => { for (let r = 0; r < 220; r += 3) for (let b = -r; b <= r; b += 3) for (let a = -r; a <= r; a += 3) { if (max(abs(a), abs(b)) !== r) continue; const X = x + a, Y = y + b; if (X < 12 || Y < 12 || X > W - 12 || Y > H - 12) continue; let ok = !m.cityAt(X, Y); for (let v = -3; v <= 3 && ok; v++) for (let u = -3; u <= 3; u++) { const c = m.g(X + u, Y + v); if (GBLOCK[c] || c === G.SHALLOW || m.b(X + u, Y + v)) { ok = false; break; } } if (ok) return [X, Y]; } return null; };
  m.pads = []; for (const [ax, ay, bx, by] of PADS) {
    const A = find(ax, ay), B = find(bx, by); if (!A || !B) continue;
    for (const [[x, y], [u, v]] of [[A, B], [B, A]]) { for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) { m.stat[at(x + a, y + b)] = 0; m.ground[at(x + a, y + b)] = G.PLAZA; } m.stat[at(x, y)] = S.pad; m.stat[at(x - 2, y - 2)] = S.neonpole; m.stat[at(x + 2, y - 2)] = S.neonpole; m.tele.set(at(x, y), { x: u, y: v + 1 }); m.pads.push([x, y]); }
  }
}

// ------------------------------------------------------------------------------------------------ popolamento: zone di 64x64, vive solo quando c'è qualcuno vicino
export const ZONE = 64;
const FAUNA = { // per terreno: tre fasce di pericolo, dalla città alle terre remote
  town: [['rat', 2], ['cat', 1], ['dog', 1], ['pigeon', 2], ['mongbat', 2], ['headless', 1], ['slime', 1], ['strider', 1], ['boar', 1]],
  [G.GRASS]: [[['strider', 2], ['boar', 2], ['snake', 1], ['headless', 2], ['zombie', 1], ['mongbat', 2], ['mule', 1]], [['wolf', 3], ['orc', 3], ['strider', 1], ['snake', 2], ['mule', 1], ['panther', 1], ['zombie', 2]], [['orc', 4], ['orcmage', 1], ['orccap', 1], ['ettin', 2], ['troll', 1], ['bear', 2], ['strider2', 1], ['wisp', 1]]],
  [G.FOREST]: [[['wolf', 2], ['boar', 2], ['snake', 2], ['spider', 1], ['mongbat', 2]], [['spider', 3], ['wolf', 3], ['bear', 2], ['orc', 2], ['panther', 1]], [['spider', 3], ['orc', 3], ['orcmage', 1], ['orccap', 1], ['bear', 2], ['eye', 1], ['wisp', 1], ['gargoyle', 1]]],
  [G.JUNGLE]: [[['snake', 3], ['slime', 2], ['spider', 1], ['strider', 1], ['boar', 2]], [['lizard', 3], ['snake', 2], ['panther', 2], ['spider', 2], ['slime', 1]], [['lizard', 4], ['panther', 2], ['orcmage', 1], ['gargoyle', 1], ['spider', 2], ['drake', 0.25]]],
  [G.SWAMP]: [[['snake', 3], ['slime', 3], ['mongbat', 2]], [['lizard', 3], ['slime', 3], ['snake', 2], ['ghoul', 1]], [['lizard', 4], ['slime', 2], ['ghoul', 2], ['waterele', 1]]],
  [G.SNOW]: [[['wolf', 2], ['strider', 1], ['mongbat', 2], ['headless', 1]], [['wolf', 3], ['bear', 3], ['skeleton', 2], ['zombie', 1]], [['bear', 2], ['waterele', 1], ['ghoul', 2], ['troll', 1], ['gargoyle', 1], ['eye', 1], ['lich', 0.4]]],
  [G.TUNDRA]: [[['wolf', 2], ['boar', 1], ['strider', 1], ['mongbat', 2], ['mule', 1]], [['wolf', 3], ['skeleton', 3], ['bear', 2], ['strider2', 1]], [['skeleton', 2], ['troll', 2], ['ettin', 2], ['bear', 2], ['eye', 1], ['thug', 2]]],
  [G.DESERT]: [[['snake', 3], ['strider', 2], ['headless', 1], ['spider', 1]], [['snake', 2], ['spider', 2], ['thug', 3], ['skeleton', 2], ['strider2', 1]], [['gunner', 2], ['predator', 1], ['fireele', 1], ['earthele', 2], ['ogre', 1], ['strider2', 1], ['drake', 0.25]]],
  [G.WASTE]: [[['headless', 2], ['zombie', 2], ['strider', 2], ['snake', 1], ['mongbat', 1]], [['thug', 3], ['skeleton', 2], ['zombie', 2], ['wolf', 2], ['strider', 1]], [['ettin', 2], ['ogre', 1], ['thug', 3], ['gunner', 2], ['predator', 1], ['troll', 1], ['strider2', 1]]],
  [G.ASH]: [[['headless', 2], ['zombie', 2], ['skeleton', 1], ['rat', 2]], [['skeleton', 4], ['zombie', 2], ['ratman', 2], ['eye', 1]], [['fireele', 1], ['gargoyle', 2], ['ghoul', 2], ['runner', 1], ['skeleton', 2], ['daemon', 0.2]]],
  [G.JUNK]: [[['rat', 3], ['slime', 2], ['zombie', 2], ['mongbat', 2], ['dog', 1]], [['ratman', 3], ['skeleton', 3], ['spider', 2], ['turretbot', 1], ['zombie', 1]], [['ettin', 2], ['turretbot', 2], ['earthele', 2], ['ratman', 3], ['troll', 1], ['sentinel', 0.25]]],
};
FAUNA[G.SAND] = FAUNA[G.WASTE]; FAUNA[G.SALT] = FAUNA[G.DESERT]; FAUNA[G.ROCK] = FAUNA[G.TUNDRA];
const HERBS = { [G.GRASS]: ['biogel', 'radice', 'fibra', 'isolante'], [G.FOREST]: ['radice', 'fibra', 'neurotox', 'biogel'], [G.JUNGLE]: ['neurotox', 'biogel', 'radice', 'nanofluid'], [G.SWAMP]: ['neurotox', 'nanofluid', 'biogel'], [G.SNOW]: ['silic', 'nanofluid', 'litio'], [G.TUNDRA]: ['silic', 'isolante', 'radice'], [G.DESERT]: ['silic', 'litio', 'isolante'], [G.SALT]: ['litio', 'silic'], [G.WASTE]: ['isolante', 'silic', 'fibra', 'litio'], [G.ASH]: ['litio', 'neurotox', 'silic'], [G.JUNK]: ['isolante', 'nanofluid', 'fibra', 'litio'] };

export function populate(m, seed) {
  const nx = Math.ceil(W / ZONE), ny = Math.ceil(H / ZONE), grid = new Int16Array(nx * ny).fill(-1); m.zw = nx; m.zgrid = grid; m.surface0 = m.zones.length;
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const X = i * ZONE, Y = j * ZONE, cnt = {}; let land = 0, best = 0, bn = 0; for (let b = 3; b < ZONE; b += 6) for (let a = 3; a < ZONE; a += 6) { const c = m.g(X + a, Y + b); if (GBLOCK[c] || c === G.SHALLOW || !FAUNA[c] || m.b(X + a, Y + b)) continue; land++; cnt[c] = (cnt[c] || 0) + 1; if (cnt[c] > bn) { bn = cnt[c]; best = c; } } if (land < 9) continue;
    let d = 1e9; for (const c of CITIES) if (c.guard) { const dx = max(c.x - X - 32, 0, X + 32 - c.x - c.w), dy = max(c.y - Y - 32, 0, Y + 32 - c.y - c.h); d = min(d, max(dx, dy)); }
    const F = FAUNA[best], r = hash2(i, j, seed + 700), tier = d < 26 ? -1 : d < 120 + r * 60 ? 0 : d < 300 + r * 160 ? 1 : 2, list = tier < 0 ? FAUNA.town : F[tier], mobs = [], fill = land / 121; let k = 0;
    for (const [t, n] of list) { const h = hash2(i * 31 + k++, j, seed + 701), v = n < 1 ? (h < n ? 1 : 0) : n * (h < 0.28 ? 0 : h > 0.8 ? 1.5 : 1) * fill * 1.15, q = floor(v + hash2(i, j * 17 + k, seed + 702)); if (q > 0) mobs.push([t, q]); }
    const hb = HERBS[best] || [], items = []; for (let q = 0; q < min(3, hb.length); q++) if (hash2(i * 7 + q, j, seed + 703) < 0.62 * fill + 0.2) items.push([hb[q], 1 + floor(hash2(i, j * 5 + q, seed + 704) * 3), 3]);
    grid[j * nx + i] = m.zones.length; m.zones.push({ x: X, y: Y, w: ZONE, h: ZONE, mobs, items, sec: 90, tier });
  }
  for (const p of m.pois) { const z = grid[floor(p.y / ZONE) * nx + floor(p.x / ZONE)]; if (z >= 0 && p.mobs.length) (m.zones[z].camps = m.zones[z].camps || []).push(p); }
}
