// Generazione deterministica del mondo: client e server ottengono la stessa mappa dallo stesso seme.
import { MAP_W, MAP_H, OVER_W, WORLD_SEED, mulberry, hash2 } from './const.js';
import { G, GBLOCK, S, STATICS as st, CITIES, BTYPES, STAFF, DUNGEONS, REGIONS } from './atlas.js';
import { geography } from './geo.js';
import { paintLand, paintRivers, buildRoads, plant, places, pads, populate } from './terrain.js';

export * from './atlas.js';

const idx = (x, y) => y * MAP_W + x;

export class GameMap {
  constructor() {
    this.ground = new Uint8Array(MAP_W * MAP_H);
    this.stat = new Uint8Array(MAP_W * MAP_H);
    this.bld = new Uint16Array(MAP_W * MAP_H);
    this.buildings = [null];
    this.tele = new Map();
    this.gates = []; this.npcs = []; this.cars = new Map(); this.zones = []; this.doors = []; this.chests = []; this.levels = [];
    this.houses = new Map(); this.hmap = new Map();
  }
  g(x, y) { return x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? 0 : this.ground[idx(x, y)]; }
  s(x, y) { return x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? 0 : this.stat[idx(x, y)]; }
  b(x, y) { return x < 0 || y < 0 || x >= MAP_W || y >= MAP_H ? 0 : this.bld[idx(x, y)]; }
  setG(x, y, v) { if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) this.ground[idx(x, y)] = v; }
  setS(x, y, v) { if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H) this.stat[idx(x, y)] = v; }

  blocked(x, y) {
    if (x < 1 || y < 1 || x >= MAP_W - 1 || y >= MAP_H - 1) return true;
    const i = idx(x, y);
    if (GBLOCK[this.ground[i]]) return true;
    const s = this.stat[i];
    if (s && st[s].blk) return true;
    const h = this.hmap.get(i);
    return h ? this.houseWall(this.houses.get(h), x, y) : false;
  }
  opaque(x, y) {
    if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) return true;
    const i = idx(x, y);
    if (this.ground[i] === G.ROCK) return true;
    const s = this.stat[i];
    if (s && st[s].opq) return true;
    const h = this.hmap.get(i);
    return h ? this.houseWall(this.houses.get(h), x, y) : false;
  }
  // --- Case dei giocatori: un rettangolo di muri con la porta a sud ---
  houseWall(h, x, y) {
    const lx = x - h.x, ly = y - h.y;
    if (lx === h.dx && ly === h.h - 1) return false;
    if (lx === 0 || ly === 0 || lx === h.w - 1 || ly === h.h - 1) return true;
    return !!h.inner && h.inner(lx, ly);
  }
  addHouse(h) {
    h.inner = HOUSE_TYPES[h.type].inner; this.houses.set(h.id, h);
    for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w; x++) { if (this.stat[idx(h.x + x, h.y + y)]) this.tow(h.x + x, h.y + y); this.hmap.set(idx(h.x + x, h.y + y), h.id); }
  }
  // l'auto che occupa questa casella, e come toglierla di mezzo
  carAt(x, y) { for (let b = 0; b < 4; b++) for (let a = 0; a < 4; a++) { const c = this.cars.get(idx(x - a, y - b)); if (c && x < c.x + c.w && y < c.y + c.h) return c; } return null; }
  tow(x, y) { const c = this.carAt(x, y); if (!c) return; for (let b = 0; b < c.h; b++) for (let a = 0; a < c.w; a++) this.stat[idx(c.x + a, c.y + b)] = 0; this.cars.delete(idx(c.x, c.y)); }
  // rimette al suo posto un'auto parcheggiata
  untow(c) { if (this.cars.has(idx(c.x, c.y))) return; for (let b = 0; b < c.h; b++) for (let a = 0; a < c.w; a++) this.stat[idx(c.x + a, c.y + b)] = c.wear ? S.wreckb : S.carb; this.stat[idx(c.x, c.y)] = c.wear ? S.wreck : S.car; this.cars.set(idx(c.x, c.y), { ...c }); }
  removeHouse(id) {
    const h = this.houses.get(id); if (!h) return;
    for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w; x++) this.hmap.delete(idx(h.x + x, h.y + y));
    this.houses.delete(id);
  }
  houseAt(x, y) { const h = this.hmap.get(idx(x, y)); return h ? this.houses.get(h) : null; }

  cityAt(x, y) {
    for (const c of CITIES) if (x >= c.x - 3 && y >= c.y - 3 && x < c.x + c.w + 3 && y < c.y + c.h + 3) return c;
    return null;
  }
  levelAt(x, y) { if (x < OVER_W) return null; const A = this.hall; if (A && x >= A.x && y >= A.y && x < A.x + A.w && y < A.y + A.h) return A; for (const l of this.levels) if (x >= l.x && y >= l.y && x < l.x + l.w && y < l.y + l.h) return l; return null; }
  guarded(x, y) { const c = this.cityAt(x, y); return !!(c && c.guard); }
  regionName(x, y) {
    const c = this.cityAt(x, y); if (c) return c.n;
    const l = this.levelAt(x, y); if (l) return l === this.hall ? l.d.n : `${l.d.n}, liv. ${l.lv + 1}`;
    let n = REGIONS[0][2], bd = 1e9; for (const r of REGIONS) { const dx = x - r[0], dy = y - r[1], d2 = dx * dx + dy * dy; if (d2 < bd) { bd = d2; n = r[2]; } } return n;
  }
  // Vista con gli stessi terreni ma case proprie: in solitaria client e motore condividono la memoria.
  view() { const v = Object.create(GameMap.prototype); Object.assign(v, this); v.houses = new Map(); v.hmap = new Map(); return v; }
  near(x, y, key, r = 2) {
    for (let yy = y - r; yy <= y + r; yy++) for (let xx = x - r; xx <= x + r; xx++) {
      const s = this.s(xx, yy); if (s && (st[s].near === key || st[s][key])) return true;
    }
    return false;
  }
  los(x0, y0, x1, y1, doorBlocks) {
    let dx = Math.abs(x1 - x0), dy = Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1, err = dx - dy, x = x0, y = y0, n = 0;
    while ((x !== x1 || y !== y1) && n++ < 60) {
      const e2 = err * 2;
      if (e2 > -dy) { err -= dy; x += sx; }
      if (e2 < dx) { err += dx; y += sy; }
      if (x === x1 && y === y1) return true;
      if (this.opaque(x, y) || (doorBlocks && doorBlocks(x, y))) return false;
    }
    return true;
  }
  canPlaceHouse(type, x, y) {
    const t = HOUSE_TYPES[type];
    if (x < 8 || y < 8 || x + t.w > OVER_W - 8 || y + t.h > MAP_H - 8) return 'Fuori dai confini edificabili.';
    for (let yy = y - 1; yy < y + t.h + 3; yy++) for (let xx = x - 1; xx < x + t.w + 1; xx++) {
      const g = this.g(xx, yy);
      if (this.cityAt(xx, yy)) return 'Non puoi costruire in città.';
      if (GBLOCK[g] || g === G.ASPHALT || g === G.LINE_H || g === G.LINE_V || g === G.BRIDGE || g === G.SWAMP || g === G.SHALLOW) return 'Il terreno non è adatto.';
      if (this.s(xx, yy) || this.b(xx, yy)) return 'Qualcosa ostruisce il terreno.';
      if (this.hmap.has(idx(xx, yy))) return 'C’è già una casa.';
    }
    for (const d of DUNGEONS) if (Math.abs(d.ex - x) < 14 && Math.abs(d.ey - y) < 14) return 'Troppo vicino a un ingresso.';
    return null;
  }
}

export const HOUSE_TYPES = {
  small: { n: 'Modulo abitativo', w: 7, h: 7, dx: 3, price: 43800, lock: 60, sec: 2, fl: G.FL_METAL, floors: 1, st: 'panel' },
  brick: { n: 'Casa in mattoni', w: 9, h: 8, dx: 4, price: 68500, lock: 100, sec: 3, fl: G.FL_WOOD, floors: 1, st: 'brick' },
  loft: { n: 'Loft panoramico', w: 11, h: 10, dx: 5, price: 132000, lock: 180, sec: 5, fl: G.FL_CARPET, floors: 2, st: 'glass', inner: (x, y) => x === 6 && y !== 4 && y !== 5 },
  shop: { n: 'Negozio su strada', w: 12, h: 9, dx: 6, price: 152000, lock: 200, sec: 5, fl: G.FL_TILE, floors: 1, st: 'clean', inner: (x, y) => y === 4 && x !== 6 },
  tower: { n: 'Torre residenziale', w: 14, h: 14, dx: 7, price: 366500, lock: 400, sec: 10, fl: G.FL_TILE, floors: 4, st: 'glass', inner: (x, y) => (y === 7 && x !== 3 && x !== 10) || (x === 7 && y < 7 && y !== 3) },
  keep: { n: 'Fortezza corporativa', w: 19, h: 18, dx: 9, price: 665000, lock: 700, sec: 16, fl: G.FL_METAL, floors: 3, st: 'panel', inner: (x, y) => (y === 9 && x !== 4 && x !== 9 && x !== 14) || ((x === 6 || x === 12) && y < 9 && y !== 4) },
};

// ================================================================================================
export function genWorld(seed = WORLD_SEED) {
  const m = new GameMap(), R = mulberry(seed), ri = (a, b) => a + Math.floor(R() * (b - a + 1));

  // 1. Terreno naturale, fiumi, strade
  const geo = (m.geo = geography(seed, CITIES, DUNGEONS)); paintLand(m, geo, seed); paintRivers(m, geo, seed); buildRoads(m, geo, seed);

  // 3. Città
  const placeBuilding = (city, type, x, y, w, h, floors) => {
    const T = BTYPES[type], b = { id: m.buildings.length, type, n: T.n, x, y, w, h, floors, st: T.st, sign: T.sign, fl: T.fl, city: city.id, seed: ri(0, 1e6), tower: type === 'tower' };
    m.buildings.push(b);
    for (let yy = y; yy < y + h; yy++) for (let xx = x; xx < x + w; xx++) {
      m.bld[idx(xx, yy)] = b.id; m.setS(xx, yy, 0);
      if (b.tower) { m.setS(xx, yy, S.tower); m.setG(xx, yy, G.CONCRETE); continue; }
      m.setG(xx, yy, T.fl);
      if (xx === x || yy === y || xx === x + w - 1 || yy === y + h - 1) m.setS(xx, yy, S.wall);
    }
    if (!b.tower) {
      b.dx = w > 12 ? w >> 1 : ri(2, w - 3); b.door = [x + b.dx, y + h - 1]; m.setS(b.door[0], b.door[1], 0);
      m.doors.push({ x: b.door[0], y: b.door[1], b: b.id });
      furnish(m, b, R, ri); (STAFF[type] || []).forEach((v, k) => m.npcs.push({ v, x: x + (w >> 1) + (k ? 3 : 0) - (w > 12 ? 3 : 0), y: y + 2, b: b.id, city: city.id }));
    }
    return b;
  };
  const doorstep = (x, y) => m.doors.some((d) => Math.abs(d.x - x) <= 1 && y > d.y && y <= d.y + 2);
  for (const c of CITIES) {
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const lx = x % 24, ly = y % 24, rx = lx < 5, ry = ly < 5; let g;
      if (rx || ry) {
        const ax = lx > 0 && lx < 4 && rx, ay = ly > 0 && ly < 4 && ry;
        g = ax || ay ? G.ASPHALT : G.SIDEWALK;
        if (g === G.ASPHALT && ax !== ay) { if (ax && lx === 2 && ly % 4 < 2) g = G.LINE_V; if (ay && ly === 2 && lx % 4 < 2) g = G.LINE_H; }
        if (c.id === 4 && hash2(x, y, 5) < 0.35) g = g === G.SIDEWALK ? G.WASTE : G.ASPHALT;
      } else g = c.floor;
      m.setG(c.x + x, c.y + y, g); m.setS(c.x + x, c.y + y, 0);
    }
    // blocchi ordinati per distanza dal centro
    const bl = [];
    for (let by = 0; by < c.ky; by++) for (let bx = 0; bx < c.kx; bx++) bl.push({ x: c.x + bx * 24 + 5, y: c.y + by * 24 + 5, d: Math.abs(bx - (c.kx - 1) / 2) + Math.abs(by - (c.ky - 1) / 2) + bx * 0.01 });
    bl.sort((a, b) => a.d - b.d);
    const plaza = bl.shift(); makePlaza(m, c, plaza, R, ri); c.plaza = plaza;
    const need = { s: [], w: [], l: [] };
    for (const n of c.needs) { const [t, s] = n.split(':'); need[s].push(t); }
    bl.forEach((b, i) => {
      const deco = []; let lit = 'p';
      if (need.l.length && i % 3 === 1) {
        placeBuilding(c, need.l.shift(), b.x, b.y, 19, 13, ri(1, 3)); deco.push([b.x + 1, b.y + 15], [b.x + 17, b.y + 15], [b.x + 5, b.y + 17], [b.x + 13, b.y + 17]);
      } else if (need.w.length && (i % 2 === 0 || !need.s.length)) {
        placeBuilding(c, need.w.shift(), b.x, b.y, 19, 8, ri(1, 3));
        if (need.w.length) placeBuilding(c, need.w.shift(), b.x, b.y + 11, 19, 8, ri(1, 2));
        else { for (const ox of [0, 11]) need.s.length ? placeBuilding(c, need.s.shift(), b.x + ox, b.y + 11, 8, 8, ri(1, 2)) : placeBuilding(c, 'tower', b.x + ox, b.y + 11, 8, 8, ri(3, 5)); }
      } else if (need.s.length) {
        for (const [ox, oy] of [[0, 11], [11, 11], [0, 0], [11, 0]]) {
          if (need.s.length) placeBuilding(c, need.s.shift(), b.x + ox, b.y + oy, 8, 8, ri(1, 3)); else placeBuilding(c, 'tower', b.x + ox, b.y + oy, 8, 8, ri(3, 6));
        }
      } else if ((lit = c.lit[ri(0, c.lit.length - 1)]) === 't') {
        const k = c.id === 0 ? ri(0, 2) : ri(1, 2);
        if (k === 0) placeBuilding(c, 'tower', b.x + 2, b.y + 2, 15, 15, ri(8, 11));
        else if (k === 1) for (const [ox, oy] of [[0, 0], [11, 0], [0, 11], [11, 11]]) placeBuilding(c, 'tower', b.x + ox, b.y + oy, 8, 8, c.id === 0 ? ri(4, 8) : ri(2, 5));
        else { placeBuilding(c, 'tower', b.x, b.y, 19, 9, c.id === 0 ? ri(6, 9) : ri(3, 5)); placeBuilding(c, 'tower', b.x, b.y + 12, 10, 7, ri(3, 5)); deco.push([b.x + 13, b.y + 14], [b.x + 16, b.y + 16]); }
      } else if (lit === 'h') { for (const [ox, oy] of [[0, 0], [11, 0], [0, 11], [11, 11]]) placeBuilding(c, 'home', b.x + ox, b.y + oy, 8, 8, ri(1, 2)); } else makePark(m, b, R, ri);
      for (const [x, y] of deco) if (!m.s(x, y)) m.setS(x, y, [S.vending, S.plant, S.holo, S.crates, S.bench][ri(0, 4)]);
      // vicoli: qualche ingombro lungo i muri, mai davanti alle porte
      for (let k = 0; k < 5; k++) {
        const x = b.x + ri(0, 18), y = b.y + ri(8, 10);
        if (!m.s(x, y) && !m.b(x, y) && !doorstep(x, y)) m.setS(x, y, [S.dumpster, S.barrel, S.crates, S.vending, S.pipes][ri(0, 4)]);
      }
    });
    // lampioni e insegne sui marciapiedi
    for (let y = 0; y < c.h; y++) for (let x = 0; x < c.w; x++) {
      const lx = x % 24, ly = y % 24, X = c.x + x, Y = c.y + y;
      if (m.g(X, Y) !== G.SIDEWALK || m.s(X, Y) || doorstep(X, Y)) continue;
      if ((lx === 0 || lx === 4) && ly % 8 === 6) m.setS(X, Y, S.streetlamp);
      else if ((ly === 0 || ly === 4) && lx % 8 === 6) m.setS(X, Y, hash2(X, Y, 3) < 0.25 ? S.neonpole : S.streetlamp);
      else if (hash2(X, Y, 9) < 0.012) m.setS(X, Y, [S.vending, S.bench, S.plant, S.barrier][Math.floor(hash2(X, Y, 10) * 4)]);
    }
    // cittadini a passeggio
    for (let k = 0; k < c.kx * c.ky * 2; k++) m.npcs.push({ v: 'citizen', x: c.x + ri(0, c.kx - 1) * 24 + 2, y: c.y + ri(4, c.h - 6), city: c.id, w: 12 });
    m.npcs.push({ v: 'escort', x: c.plaza.x + 3, y: c.plaza.y + 16, city: c.id, w: 5 });
    if (c.guard) for (let k = 0; k < 2 + (c.id === 0 ? 3 : 0); k++) m.npcs.push({ v: 'patrol', x: c.x + ri(0, c.kx) * 24 + 2, y: c.y + ri(0, c.ky) * 24 + 2, city: c.id, w: 14 });
  }

  // 4. Portali quantici, uno per città
  CITIES.forEach((c) => {
    const x = c.plaza.x + 9, y = c.plaza.y + 16; m.setS(x, y, S.gate);
    for (const [ax, ay] of [[-1, 0], [1, 0], [0, 1], [0, -1]]) m.setS(x + ax, y + ay, 0);
    m.gates.push({ x, y, n: c.n, city: c.id });
  });

  // 5. Vegetazione e luoghi d'interesse
  for (const d of DUNGEONS) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) m.setG(d.ex + x, d.ey + y, G.CONCRETE);
  plant(m); places(m, seed); pads(m);

  // 6. Sotterranei: 8 per 3 livelli, collegati da scale
  DUNGEONS.forEach((d, di) => {
    const exits = []; d.lv.forEach((mobs, li) => {
      const L = { x: OVER_W + 6 + li * 83, y: 8 + di * 158, w: 78, h: 148, d, lv: li, light: d.light - li * 0.05 };
      m.levels.push(L); exits.push(genLevel(m, L, mobs, R, ri, li === d.lv.length - 1));
    });
    // ingresso in superficie
    for (let y = -3; y <= 3; y++) for (let x = -3; x <= 3; x++) { m.setS(d.ex + x, d.ey + y, 0); m.setG(d.ex + x, d.ey + y, G.CONCRETE); }
    for (const [x, y] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) m.setS(d.ex + x, d.ey + y, S.streetlamp);
    for (const [x, y] of [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0]]) m.setS(d.ex + x, d.ey + y, S.barrier);
    m.setS(d.ex, d.ey, S.stairsdown); const link = (ax, ay, bx, by) => m.tele.set(idx(ax, ay), { x: bx, y: by });
    link(d.ex, d.ey, exits[0].up[0], exits[0].up[1] + 1); link(exits[0].up[0], exits[0].up[1], d.ex, d.ey + 2);
    for (let i = 0; i < exits.length - 1; i++) { link(exits[i].down[0], exits[i].down[1], exits[i + 1].up[0], exits[i + 1].up[1] + 1); link(exits[i + 1].up[0], exits[i + 1].up[1], exits[i].down[0], exits[i].down[1] + 1); }
    d.exits = exits;
  });

  parkCars(m); arenaHall(m);

  // 7. Popolazione della superficie
  m.chests = m.chests.filter((c) => !m.blocked(c.x, c.y)); populate(m, seed); m.nz = null;
  const roadPts = m.roads.flatMap((r) => r.p.slice(6, -6)); for (let k = 0; k < 34; k++) { const [x, y] = roadPts[ri(0, roadPts.length - 1)]; m.npcs.push({ v: 'wanderhealer', x: Math.floor(x), y: Math.floor(y), city: -1, w: 20, free: 1 }); }
  // folla: più fitta attorno alla piazza, sparsa nelle strade lontane
  for (const c of CITIES) { const px = c.plaza ? c.plaza.x + 9 : c.cx, py = c.plaza ? c.plaza.y + 9 : c.cy, N = 10 + Math.round(c.kx * c.ky * 1.1); for (let k = 0, i = 0; k < N && i < N * 6; i++) { const h = (s) => hash2(c.id * 97 + i, s, 47), R = i % 5 < 3 ? 26 : 200, x = Math.round(px + (h(1) - 0.5) * 2 * R), y = Math.round(py + (h(2) - 0.5) * 2 * R); if (x < c.x + 1 || y < c.y + 1 || x >= c.x + c.w - 1 || y >= c.y + c.h - 1 || m.blocked(x, y) || m.bld[idx(x, y)]) continue; k++; m.npcs.push({ v: 'citizen', x, y, city: c.id, w: 12 }); } }
  return m;
}

// Automobili vere, lunghe quattro caselle: le carcasse si allargano dove c'è spazio, in città qualcuna è parcheggiata lungo la strada.
// Il giro attorno deve restare percorribile: un'auto non chiude mai un passaggio.
function parkCars(m) {
  const busy = new Set([...m.npcs, ...m.chests, ...m.gates].map((q) => idx(q.x, q.y))); for (const d of m.doors) for (let y = 0; y < 4; y++) for (let x = -1; x < 2; x++) busy.add(idx(d.x + x, d.y + y)); for (const c of CITIES) if (c.plaza) for (let y = -1; y < 20; y++) for (let x = -1; x < 20; x++) busy.add(idx(c.plaza.x + x, c.plaza.y + y));
  const free = (x, y, own) => { const i = idx(x, y), s = m.stat[i]; return x > 1 && y > 1 && x < OVER_W - 2 && y < MAP_H - 2 && !GBLOCK[m.ground[i]] && !m.bld[i] && (i === own || !s || !st[s].blk); };
  const fits = (x0, y0, w, h, own) => {
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = idx(x0 + x, y0 + y); if (!free(x0 + x, y0 + y, own) || busy.has(i) || (i !== own && m.stat[i]) || m.ground[i] === G.SHALLOW || m.ground[i] === G.BRIDGE) return false; }
    const ring = []; for (let x = -1; x <= w; x++) ring.push(free(x0 + x, y0 - 1)); for (let y = 0; y < h; y++) ring.push(free(x0 + w, y0 + y)); for (let x = w; x >= -1; x--) ring.push(free(x0 + x, y0 + h)); for (let y = h - 1; y >= 0; y--) ring.push(free(x0 - 1, y0 + y)); let arcs = 0; for (let i = 0; i < ring.length; i++) if (ring[i] && !ring[(i + ring.length - 1) % ring.length]) arcs++; return arcs <= 1 && ring.some(Boolean);
  };
  const put = (x0, y0, w, h, k, wear) => { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) m.setS(x0 + x, y0 + y, wear ? S.wreckb : S.carb); m.setS(x0, y0, wear ? S.wreck : S.car); m.cars.set(idx(x0, y0), { x: x0, y: y0, w, h, v: Math.floor(k * 64), dir: (w === 4 ? 0 : 1) + (Math.floor(k * 1000) & 1) * 2, wear }); };
  const L = []; for (let i = 0, n = m.stat.length; i < n; i++) if (m.stat[i] === S.wreck) L.push(i);
  for (const i of L) {
    if (m.stat[i] !== S.wreck) continue; const x = i % MAP_W, y = (i / MAP_W) | 0, k = hash2(x, y, 61); let ok = false; if (x < OVER_W && !m.bld[i] && hash2(x, y, 63) > 0.06) for (let q = 0; q < 4 && !ok; q++) { const hor = (k < 0.5) === q < 2, w = hor ? 4 : 2, h = hor ? 2 : 4, x0 = x - (q & 1 ? w - 1 : 0), y0 = y - (q & 1 ? h - 1 : 0); if (fits(x0, y0, w, h, i)) { put(x0, y0, w, h, k, 1); ok = true; } } if (!ok) m.stat[i] = S.moto;
  }
  for (const c of CITIES) for (let by = 0; by <= c.ky; by++) for (let bx = 0; bx <= c.kx; bx++) for (const hor of [true, false]) {
    const k = hash2(c.x + bx * 24, c.y + by * 24, hor ? 81 : 82); if (k > 0.5 || (hor ? bx >= c.kx : by >= c.ky)) continue; const a = 7 + Math.floor(k * 22), lane = 1 + (Math.floor(k * 4000) & 1), x0 = c.x + bx * 24 + (hor ? a : lane), y0 = c.y + by * 24 + (hor ? lane : a), w = hor ? 4 : 2, h = hor ? 2 : 4; if (fits(x0, y0, w, h, -1)) put(x0, y0, w, h, (k * 7.13) % 1, c.id === 4 ? 1 : 0);
  }
}

// Arena Zero: una sala con due fosse e le gradinate attorno. Sta nello spazio vuoto sotto i sotterranei, quindi non sposta niente di ciò che c'era.
export const HALL = { x: OVER_W + 70, y: 1420, w: 70, h: 40, pits: [{ x: 9, y: 12, w: 22, h: 17 }, { x: 39, y: 12, w: 22, h: 17 }], door: [35, 34] };
function arenaHall(m) {
  const { x: X, y: Y, w: W, h: H } = HALL, put = (x, y, s) => m.setS(X + x, Y + y, s), C = CITIES[0];
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { m.setG(X + x, Y + y, G.FL_METAL); put(x, y, x === 0 || y === 0 || x === W - 1 || y === H - 1 ? S.dwall : 0); }
  for (const P of HALL.pits) {
    for (let y = -1; y <= P.h; y++) for (let x = -1; x <= P.w; x++) { const e = x < 0 || y < 0 || x === P.w || y === P.h; m.setG(X + P.x + x, Y + P.y + y, e ? G.CONCRETE : G.D_HEX); if (e) put(P.x + x, P.y + y, S.barrier); }
    for (const [x, y] of [[-2, -2], [P.w + 1, -2], [-2, P.h + 1], [P.w + 1, P.h + 1]]) put(P.x + x, P.y + y, S.streetlamp);
    // due pilastri per parte: un riparo per chi spara e per chi scappa
    for (const [x, y] of [[6, 5], [6, P.h - 6], [P.w - 7, 5], [P.w - 7, P.h - 6]]) put(P.x + x, P.y + y, S.crates);
    for (let x = 1; x < P.w; x += 3) { put(P.x + x, P.y - 4, S.bench); put(P.x + x, P.y + P.h + 3, S.bench); }
  }
  for (const x of [4, 20, 35, 50, 65]) { put(x, 2, x === 35 ? S.jukebox : S.holo); if (x !== 35) put(x, H - 3, S.neonpole); }
  put(30, 2, S.vending); put(40, 2, S.vending);
  m.hall = { hall: 1, x: X, y: Y, w: W, h: H, lv: 0, light: 0.62, d: { id: 'arena', n: 'Arena Zero', ex: C.plaza.x + 9, ey: C.plaza.y + 12, music: 'd_bunk' } };
}

// Piazza centrale: fontana, terminali, panchine
function makePlaza(m, c, b, R, ri) {
  for (let y = 0; y < 19; y++) for (let x = 0; x < 19; x++) m.setG(b.x + x, b.y + y, G.PLAZA);
  const put = (x, y, s) => m.setS(b.x + x, b.y + y, s);
  put(9, 8, S.fountain);
  for (const [x, y] of [[1, 1], [17, 1], [1, 17], [17, 17]]) put(x, y, S.treeneon);
  for (const [x, y] of [[5, 1], [13, 1]]) put(x, y, S.holo);
  put(9, 1, S.bounty); for (const [x, y] of [[4, 8], [14, 8], [9, 4], [9, 12]]) put(x, y, S.bench);
  put(1, 6, S.vending); put(1, 8, S.vending); put(17, 6, S.streetlamp); put(17, 12, S.streetlamp); put(1, 12, S.streetlamp);
  if (c.id === 4) { put(9, 8, S.forge); put(8, 8, S.anvil); }
}
function makePark(m, b, R, ri) {
  for (let y = 0; y < 19; y++) for (let x = 0; x < 19; x++) m.setG(b.x + x, b.y + y, (x === 9 || y === 9) ? G.SIDEWALK : G.GRASS);
  for (let k = 0; k < 26; k++) { const x = ri(0, 18), y = ri(0, 18); if (x !== 9 && y !== 9) m.setS(b.x + x, b.y + y, R() < 0.7 ? S.treeneon : S.bush); }
  for (const [x, y] of [[7, 9], [11, 9], [9, 7], [9, 11]]) m.setS(b.x + x, b.y + y, S.bench);
}

// Arredo degli interni: fila di fondo (nord) e lato ovest, bancone davanti al commerciante
function furnish(m, b, R, ri) {
  const x0 = b.x + 1, y0 = b.y + 1, w = b.w - 2, h = b.h - 2, x1 = x0 + w - 1, y1 = y0 + h - 1;
  const put = (x, y, s) => { if (x >= x0 && x <= x1 && y >= y0 && y <= y1 && !(x === b.x + b.dx && y >= y1 - 1)) m.setS(x, y, s); };
  const back = (arr, step = 1) => { for (let i = 0, k = 0; x0 + i <= x1; i += step, k++) put(x0 + i, y0, arr[k % arr.length]); };
  const cx = b.x + (b.w >> 1), counter = () => { for (let x = cx - 2; x <= cx + 1; x++) put(x, y0 + 2, S.counter); };
  const row = (y, list, step = 2) => { for (let i = 0, k = 0; x0 + i <= x1; i += step, k++) put(x0 + i, y, list[k % list.length]); };
  switch (b.type) {
    case 'bank': back([S.bankterm, S.server], 2); for (let x = x0 + 2; x <= x1 - 2; x++) if (x % 5) put(x, y0 + 2, S.counter); put(x0, y1, S.plant); put(x1, y1, S.plant); break;
    case 'clinic': back([S.clinicpod, S.shelf], 2); put(x0, y1, S.plant); if (w > 10) row(y0 + 3, [S.bed], 4); break;
    case 'smith': put(x0, y0, S.forge); put(x0 + 2, y0, S.anvil); put(x1, y0, S.forge); put(x1 - 2, y0, S.anvil); put(x0 + 6, y0, S.crates); put(x0, y1, S.barrel); put(x1, y1 - 1, S.workbench); put(cx, y0 + 3, S.anvil); put(cx + 1, y0 + 3, S.forge); break;
    case 'arms': case 'armor': case 'provision': case 'fence': back([S.shelf, S.shelf, S.crates]); counter(); break;
    case 'tailor': back([S.shelf, S.loom, S.shelf], 1); counter(); put(x1, y1, S.dummy); break;
    case 'chem': back([S.vat, S.shelf], 1); counter(); break;
    case 'hacker': case 'library': back([S.server, S.monitor]); counter(); if (h > 8) for (let y = y0 + 5; y <= y1 - 2; y += 3) row(y, [S.server, S.server, S.table, S.chair], 2); break;
    case 'tinker': back([S.workbench, S.monitor, S.shelf]); counter(); break;
    case 'estate': case 'guild': back([S.monitor, S.plant, S.shelf], 2); counter(); put(x0 + 1, y1 - 1, S.sofa); put(x1 - 1, y1 - 1, S.sofa); break;
    case 'bar': back([S.shelf]); for (let x = x0 + 2; x <= x1 - 4; x++) put(x, y0 + 2, S.counter); put(x1, y0, S.jukebox); row(y1 - 1, [S.table, S.chair, 0, S.chair], 1); put(x0, y1, S.neonpole); break;
    case 'noodle': back([S.stove, S.shelf]); for (let x = x0 + 1; x <= x1 - 1; x++) put(x, y0 + 2, S.counter); row(y1 - 1, [S.chair, S.table], 2); break;
    case 'garage': back([S.crates, S.barrel, S.workbench], 2); put(x0, y1, S.barrel); put(x1, y1, S.wreck); break;
    case 'carpenter': back([S.workbench, S.crates]); counter(); break;
    case 'jeweler': back([S.crystal, S.shelf]); counter(); break;
    case 'music': back([S.monitor, S.jukebox, S.shelf], 2); counter(); break;
    case 'hotel': row(y0, [S.bed], 2); row(y0 + 4, [S.bed], 3); row(y0 + 8, [S.sofa, S.plant], 4); break;
    case 'police': back([S.monitor, S.server], 1); for (let x = x0 + 4; x <= x1 - 4; x++) put(x, y0 + 2, S.counter); put(x0, y1, S.bounty); break;
    case 'gym': row(y0, [S.target], 3); row(y0 + 4, [S.dummy], 3); row(y0 + 7, [S.dummy], 4); break;
    case 'arcade': back([S.arcade]); row(y0 + 3, [S.arcade, S.arcade, 0], 1); put(x1, y1, S.jukebox); break;
    case 'fisher': back([S.barrel, S.crates]); counter(); break;
    case 'home': put(x0, y0, S.bed); put(x1, y0, S.shelf); put(x1 - 1, y0, S.monitor); put(x0, y1 - 1, S.table); put(x0 + 1, y1 - 1, S.chair); put(x1, y1, S.plant); put(x0 + 2, y0, S.stove); break;
    default:
  }
}

// Livello sotterraneo: stanze più corridoi, sempre connesso
function genLevel(m, L, mobs, R, ri, last) {
  const { x: X, y: Y, w: W, h: H, d } = L;
  for (let y = -4; y < H + 4; y++) for (let x = -3; x < W + 2; x++) { m.setG(X + x, Y + y, G.VOID); if (x >= 0 && y >= 0 && x < W && y < H) m.setS(X + x, Y + y, S.dwall); }
  const rooms = [];
  const carve = (x, y) => { if (x > 0 && y > 0 && x < W - 1 && y < H - 1) { m.setG(X + x, Y + y, d.fl); m.setS(X + x, Y + y, 0); } };
  for (let t = 0; t < 900 && rooms.length < 22; t++) {
    const w = ri(7, 15), h = ri(7, 14), x = ri(2, W - w - 2), y = ri(2, H - h - 2);
    if (rooms.some((r) => x < r.x + r.w + 2 && x + w + 2 > r.x && y < r.y + r.h + 2 && y + h + 2 > r.y)) continue;
    rooms.push({ x, y, w, h, cx: x + (w >> 1), cy: y + (h >> 1) });
  }
  rooms.sort((a, b) => a.cy - b.cy);
  for (const r of rooms) for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) carve(x, y);
  const corridor = (a, b) => {
    let x = a.cx, y = a.cy; const hz = R() < 0.5;
    const stepX = () => { while (x !== b.cx) { x += Math.sign(b.cx - x); for (let k = 0; k < 3; k++) carve(x, y + k - 1); } };
    const stepY = () => { while (y !== b.cy) { y += Math.sign(b.cy - y); for (let k = 0; k < 3; k++) carve(x + k - 1, y); } };
    if (hz) { stepX(); stepY(); } else { stepY(); stepX(); }
  };
  for (let i = 1; i < rooms.length; i++) {
    let best = 0, bd = 1e9; for (let j = 0; j < i; j++) { const q = Math.abs(rooms[i].cx - rooms[j].cx) + Math.abs(rooms[i].cy - rooms[j].cy); if (q < bd) { bd = q; best = j; } }
    corridor(rooms[i], rooms[best]);
    if (R() < 0.3) corridor(rooms[i], rooms[ri(0, i - 1)]);
  }
  const first = rooms[0], end = rooms[rooms.length - 1];
  // pozze di liquido e arredi, lasciando libero il centro delle stanze
  for (const r of rooms) {
    if (r === first || r === end) continue;
    if (R() < 0.35 && r.w > 9 && r.h > 9) for (let y = r.y + 2; y < r.y + r.h - 2; y++) for (let x = r.x + 2; x < r.x + r.w - 2; x++) if (Math.abs(x - r.cx) > 1 && Math.abs(y - r.cy) > 1 && hash2(x >> 1, y >> 1, X) < 0.6) m.setG(X + x, Y + y, d.liq);
    const deco = { sewer: ['pipes', 'barrel', 'cables', 'bones'], factory: ['crates', 'vat', 'pipes', 'workbench', 'server'], deadnet: ['server', 'monitor', 'crystal', 'cables'], silo: ['altar', 'bones', 'reactor', 'crystal'], mine: ['scrap', 'crates', 'crystal', 'boulder'], crypt: ['iceshard', 'vat', 'server', 'crystal'], hive: ['mushroom', 'vat', 'bones', 'cables'], bunker: ['crates', 'barrel', 'workbench', 'campfire'] }[d.id];
    for (let k = 0; k < 6; k++) {
      const side = ri(0, 3), x = side === 0 ? r.x : side === 1 ? r.x + r.w - 1 : ri(r.x, r.x + r.w - 1), y = side === 2 ? r.y : side === 3 ? r.y + r.h - 1 : ri(r.y, r.y + r.h - 1);
      const nearDoor = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const xx = x + a, yy = y + b; return (xx < r.x || yy < r.y || xx >= r.x + r.w || yy >= r.y + r.h) && !m.s(X + xx, Y + yy); });
      if (!nearDoor && !m.s(X + x, Y + y)) m.setS(X + x, Y + y, S[deco[ri(0, deco.length - 1)]]);
    }
    if (R() < 0.28 && !m.s(X + r.cx, Y + r.cy)) m.chests.push({ x: X + r.cx, y: Y + r.cy, lv: L.lv + (d.id === 'sewer' ? 0 : 1) });
  }
  m.setS(X + first.cx, Y + first.cy, S.stairsup); let down = null;
  if (!last) { m.setS(X + end.cx, Y + end.cy, S.stairsdown); down = [X + end.cx, Y + end.cy]; }
  m.zones.push({ x: X, y: Y, w: W, h: H, dungeon: 1, sy: Y + first.y + first.h, mobs: mobs.map(([t, n]) => [t, n]), items: [], sec: 120 });
  L.up = [X + first.cx, Y + first.cy]; L.down = down;
  return { up: L.up, down };
}
