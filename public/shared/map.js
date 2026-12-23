// Generazione deterministica del mondo: client e server ottengono la stessa mappa dallo stesso seme.
import { MAP_W, MAP_H, OVER_W, WORLD_SEED, mulberry, hash2 } from './const.js';

// --- Terreni ---------------------------------------------------------------------------------------
export const G = {
  VOID: 0, ASPHALT: 1, LINE_V: 2, LINE_H: 3, SIDEWALK: 4, CONCRETE: 5, WASTE: 6, GRASS: 7, ASH: 8, SWAMP: 9, WATER: 10, ROCK: 11,
  FL_METAL: 12, FL_TILE: 13, FL_WOOD: 14, FL_CARPET: 15, D_GRATE: 16, D_CONC: 17, D_HEX: 18, D_FLESH: 19, COOLANT: 20, SAND: 21, PLAZA: 22, BRIDGE: 23, JUNK: 24,
};
export const GBLOCK = new Uint8Array(32);
for (const g of [G.VOID, G.WATER, G.ROCK, G.COOLANT]) GBLOCK[g] = 1;

// --- Elementi fissi ---------------------------------------------------------------------------------
const st = [null];
export const S = {};
const ds = (key, o = {}) => { S[key] = st.length; st.push({ key, g: key, blk: 1, ...o }); };
ds('wall', { opq: 1 }); ds('tower', { opq: 1 }); ds('dwall', { opq: 1 });
ds('boulder', { n: 'macerie', mine: 1 }); ds('treedead', { n: 'albero morto', chop: 1 }); ds('treeneon', { n: 'albero sintetico', chop: 1, lt: [3, 0xff4ad8, 0.5] });
ds('pylon', { n: 'traliccio', chop: 1, lt: [2, 0xff3a3a, 0.4] }); ds('scrap', { n: 'cumulo di rottami', mine: 1 }); ds('wreck', { n: 'carcassa d’auto', mine: 1 });
ds('streetlamp', { n: 'lampione', lt: [6, 0xffb868, 0.95] }); ds('holo', { n: 'ologramma pubblicitario', lt: [6, 0x40f0ff, 0.8] }); ds('vending', { n: 'distributore automatico', lt: [3, 0xff4a8a, 0.8], use: 'vending' });
ds('bench', { n: 'panchina', blk: 0 }); ds('dumpster', { n: 'cassonetto' }); ds('barrel', { n: 'bidone' }); ds('barrier', { n: 'transenna' });
ds('forge', { n: 'fornace', lt: [5, 0xff7a2a, 1], near: 'forge', heat: 1 }); ds('anvil', { n: 'banco da fabbro', near: 'anvil' }); ds('workbench', { n: 'banco da lavoro' });
ds('bankterm', { n: 'terminale bancario', lt: [3, 0xffe14d, 0.7], use: 'bank' }); ds('clinicpod', { n: 'capsula di clonazione', lt: [4, 0x5affc0, 0.9], use: 'res' });
ds('fountain', { n: 'fontana olografica', lt: [7, 0x5a8aff, 0.9] }); ds('antenna', { n: 'antenna', lt: [2, 0xff3a3a, 0.5] }); ds('crates', { n: 'casse' }); ds('server', { n: 'rack di server', lt: [2, 0x40f0ff, 0.6] });
ds('table', { n: 'tavolo' }); ds('chair', { n: 'sedia', blk: 0 }); ds('bed', { n: 'capsula letto' }); ds('plant', { n: 'pianta sintetica' }); ds('monitor', { n: 'parete di monitor', lt: [4, 0x5aa8ff, 0.8] });
ds('counter', { n: 'bancone' }); ds('shelf', { n: 'scaffale' }); ds('stove', { n: 'piastra da cucina', lt: [3, 0xff6a3a, 0.7], heat: 1 }); ds('gate', { n: 'portale quantico', blk: 0, lt: [6, 0x8a5aff, 1], use: 'gate' });
ds('stairsdown', { n: 'scala verso il basso', blk: 0 }); ds('stairsup', { n: 'scala verso l’alto', blk: 0, lt: [4, 0xa0d0ff, 0.8] }); ds('neonpole', { n: 'insegna al neon', lt: [5, 0xff3ad0, 0.9] });
ds('arcade', { n: 'cabinato arcade', lt: [3, 0xa04aff, 0.8], use: 'arcade' }); ds('jukebox', { n: 'jukebox', lt: [4, 0xff8a3a, 0.8], use: 'jukebox' }); ds('sofa', { n: 'divano' }); ds('bush', { n: 'cespuglio di fibre', blk: 0 });
ds('crystal', { n: 'cristalli di dati', lt: [4, 0x40f0ff, 0.8] }); ds('pipes', { n: 'tubature' }); ds('vat', { n: 'vasca chimica', lt: [4, 0x7dff3a, 0.8] }); ds('bounty', { n: 'terminale delle taglie', lt: [3, 0xff3a5a, 0.8], use: 'bounty' });
ds('dummy', { n: 'manichino da allenamento', use: 'dummy' }); ds('cables', { n: 'cavi', blk: 0 }); ds('bones', { n: 'resti', blk: 0 }); ds('cactus', { n: 'cactus fluorescente', lt: [2, 0x7dff5a, 0.5] }); ds('reactor', { n: 'reattore', lt: [7, 0x40ff9a, 1] });
ds('loom', { n: 'telaio automatico' }); ds('target', { n: 'bersaglio da tiro', use: 'dummy' }); ds('altar', { n: 'nodo profano', lt: [5, 0xff2a4a, 0.9] });
export const STATICS = st;

export const CITIES = [
  { id: 0, n: 'Cromia', x: 258, y: 270, kx: 5, ky: 4, guard: 1, music: 'city', floor: G.CONCRETE,
    needs: ['bank:w', 'clinic:w', 'smith:w', 'arms:s', 'armor:s', 'tailor:s', 'chem:s', 'hacker:w', 'provision:s', 'tinker:s', 'estate:w', 'bar:w', 'garage:w', 'carpenter:s', 'jeweler:s', 'noodle:s', 'music:s', 'guild:w', 'hotel:l', 'police:w', 'gym:l', 'arcade:w', 'home:s', 'home:s', 'home:s', 'home:s', 'home:s', 'home:s'] },
  { id: 1, n: 'Porto Ruggine', x: 72, y: 455, kx: 3, ky: 2, guard: 1, music: 'port', floor: G.CONCRETE,
    needs: ['bank:w', 'clinic:s', 'fisher:s', 'provision:s', 'smith:w', 'bar:w', 'tailor:s', 'carpenter:s', 'garage:w', 'home:s', 'home:s', 'home:s'] },
  { id: 2, n: 'Nodo Zero', x: 455, y: 80, kx: 3, ky: 2, guard: 1, music: 'node', floor: G.CONCRETE,
    needs: ['bank:w', 'clinic:s', 'hacker:w', 'chem:s', 'tinker:s', 'provision:s', 'library:l', 'jeweler:s', 'noodle:s', 'tailor:s', 'home:s', 'home:s'] },
  { id: 3, n: 'Altoforno', x: 505, y: 455, kx: 3, ky: 2, guard: 1, music: 'port', floor: G.CONCRETE,
    needs: ['bank:w', 'clinic:s', 'smith:w', 'arms:s', 'armor:s', 'tinker:s', 'bar:w', 'provision:s', 'gym:l', 'garage:w', 'home:s', 'home:s'] },
  { id: 4, n: 'Covo dei Senza Nome', x: 95, y: 95, kx: 2, ky: 2, guard: 0, music: 'den', floor: G.WASTE,
    needs: ['bank:w', 'clinic:s', 'fence:s', 'bar:w', 'arms:s', 'chem:s', 'provision:s', 'hacker:s', 'home:s'] },
];
for (const c of CITIES) { c.w = c.kx * 24 + 5; c.h = c.ky * 24 + 5; c.cx = c.x + (c.w >> 1); c.cy = c.y + (c.h >> 1); }

export const BTYPES = {
  bank: { n: 'Banca Cromia', fl: G.FL_TILE, sign: 0xffe14d, st: 'glass' }, clinic: { n: 'Clinica Reboot', fl: G.FL_TILE, sign: 0x5affc0, st: 'clean' }, smith: { n: 'Officina Metallurgica', fl: G.FL_METAL, sign: 0xff7a2a, st: 'brick' },
  arms: { n: 'Armeria', fl: G.FL_METAL, sign: 0xff3a5a, st: 'panel' }, armor: { n: 'Corazze e Scudi', fl: G.FL_METAL, sign: 0x7ac8ff, st: 'panel' }, tailor: { n: 'Sartoria Trama', fl: G.FL_WOOD, sign: 0xff4ad8, st: 'panel' },
  chem: { n: 'Laboratorio Chimico', fl: G.FL_TILE, sign: 0x7dff3a, st: 'clean' }, hacker: { n: 'Emporio del Netrunner', fl: G.FL_CARPET, sign: 0x40f0ff, st: 'glass' }, provision: { n: 'Forniture Generali', fl: G.FL_WOOD, sign: 0xffb03a, st: 'brick' },
  tinker: { n: 'Riparazioni Elettroniche', fl: G.FL_METAL, sign: 0x3ac8e0, st: 'panel' }, estate: { n: 'Agenzia Immobiliare Orizzonte', fl: G.FL_CARPET, sign: 0x40f0ff, st: 'glass' }, bar: { n: 'Bar Frequenza', fl: G.FL_WOOD, sign: 0xff3ad0, st: 'brick' },
  garage: { n: 'Garage Droni', fl: G.FL_METAL, sign: 0xffb03a, st: 'panel' }, carpenter: { n: 'Assemblaggi e Arredi', fl: G.FL_WOOD, sign: 0xe0a03a, st: 'brick' }, jeweler: { n: 'Cristalli e Gioielli', fl: G.FL_CARPET, sign: 0x8a7aff, st: 'glass' },
  noodle: { n: 'Noodles 24 Ore', fl: G.FL_TILE, sign: 0xff5a3a, st: 'brick' }, music: { n: 'Negozio di Sintetizzatori', fl: G.FL_WOOD, sign: 0xff4ad8, st: 'panel' }, guild: { n: 'Registro delle Gilde', fl: G.FL_CARPET, sign: 0xff4ad8, st: 'glass' },
  hotel: { n: 'Capsule Hotel', fl: G.FL_CARPET, sign: 0xa04aff, st: 'panel' }, police: { n: 'Comando CromiaSec', fl: G.FL_TILE, sign: 0x3a7aff, st: 'clean' }, gym: { n: 'Palestra Pugno di Ferro', fl: G.FL_METAL, sign: 0xff3a3a, st: 'brick' },
  arcade: { n: 'Sala Giochi Pixel', fl: G.FL_CARPET, sign: 0xa04aff, st: 'panel' }, home: { n: 'Appartamento', fl: G.FL_WOOD, sign: 0, st: 'brick' }, fisher: { n: 'Pescheria del Molo', fl: G.FL_WOOD, sign: 0x3aa0ff, st: 'panel' },
  library: { n: 'Archivio Centrale', fl: G.FL_CARPET, sign: 0x40f0ff, st: 'glass' }, fence: { n: 'Ricettatore', fl: G.FL_METAL, sign: 0xb04aff, st: 'brick' }, tower: { n: 'Torre', fl: 0, sign: 0, st: 'tower' },
};
// Chi sta dietro al bancone, per tipo di edificio.
export const STAFF = {
  bank: ['banker', 'banker'], clinic: ['healer'], smith: ['smith', 'smith'], arms: ['arms'], armor: ['armor'], tailor: ['tailor'], chem: ['chem'], hacker: ['hacker'], provision: ['provision'], tinker: ['tinker'],
  estate: ['estate'], bar: ['bar'], garage: ['garage'], carpenter: ['carpenter'], jeweler: ['jeweler'], noodle: ['noodle'], music: ['music'], guild: ['guild'], hotel: ['hotel'], gym: ['trainer'], fisher: ['fisher'], library: ['hacker'], fence: ['fence'],
};

export const DUNGEONS = [
  { id: 'sewer', n: 'Fogne di Cromia', ex: 345, ey: 392, fl: G.D_CONC, liq: G.WATER, light: 0.30, music: 'dungeon', lv: [
    [['rat', 6], ['slime', 5], ['zombie', 5], ['headless', 4], ['snake', 3]], [['ratman', 8], ['lizard', 5], ['zombie', 5], ['spider', 3]], [['ratman', 6], ['lizard', 8], ['eye', 2], ['waterele', 3]]] },
  { id: 'factory', n: 'Fabbrica Omega', ex: 590, ey: 425, fl: G.D_GRATE, liq: G.COOLANT, light: 0.38, music: 'dungeon2', lv: [
    [['skeleton', 10], ['mongbat', 6], ['spider', 4]], [['skeleton', 6], ['ettin', 5], ['turretbot', 4], ['earthele', 3]], [['ogre', 5], ['troll', 5], ['sentinel', 3], ['fireele', 3]]] },
  { id: 'deadnet', n: 'Rete Morta', ex: 548, ey: 60, fl: G.D_HEX, liq: G.VOID, light: 0.34, music: 'dungeon', lv: [
    [['skeleton', 8], ['ghoul', 6], ['zombie', 5]], [['ghoul', 7], ['eye', 4], ['runner', 4], ['lich', 2]], [['lich', 7], ['lichlord', 2], ['ghoul', 5], ['wisp', 1]]] },
  { id: 'silo', n: 'Silo Nove', ex: 182, ey: 212, fl: G.D_FLESH, liq: G.COOLANT, light: 0.28, music: 'dungeon2', lv: [
    [['gargoyle', 6], ['orc', 6], ['orcmage', 3], ['drake', 1]], [['gargoyle', 5], ['daemon', 3], ['drake', 4], ['fireele', 4]], [['daemon', 5], ['dragon', 3], ['drake', 3], ['balron', 1]]] },
];

const idx = (x, y) => y * MAP_W + x;

// Rumore su griglia grossa con interpolazione: veloce e identico ovunque.
function noiseField(seed, scale, oct) {
  const f = new Float32Array(OVER_W * MAP_H);
  let amp = 1, tot = 0, sc = scale;
  for (let o = 0; o < oct; o++) {
    for (let y = 0; y < MAP_H; y++) {
      const gy = y / sc, y0 = Math.floor(gy); let ty = gy - y0; ty = ty * ty * (3 - 2 * ty);
      let px = -1, a = 0, b = 0, c = 0, d = 0;
      for (let x = 0; x < OVER_W; x++) {
        const gx = x / sc, x0 = Math.floor(gx); let tx = gx - x0; tx = tx * tx * (3 - 2 * tx);
        if (x0 !== px) { px = x0; a = hash2(x0, y0, seed + o); b = hash2(x0 + 1, y0, seed + o); c = hash2(x0, y0 + 1, seed + o); d = hash2(x0 + 1, y0 + 1, seed + o); }
        const t = a + (b - a) * tx, u = c + (d - c) * tx;
        f[y * OVER_W + x] += amp * (t + (u - t) * ty);
      }
    }
    tot += amp; amp *= 0.5; sc /= 2;
  }
  for (let i = 0; i < f.length; i++) f[i] /= tot;
  return f;
}

export class GameMap {
  constructor() {
    this.ground = new Uint8Array(MAP_W * MAP_H);
    this.stat = new Uint8Array(MAP_W * MAP_H);
    this.bld = new Uint16Array(MAP_W * MAP_H);
    this.buildings = [null];
    this.tele = new Map();
    this.gates = []; this.npcs = []; this.spawns = []; this.itemSpawns = []; this.doors = []; this.chests = []; this.levels = [];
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
    for (let y = 0; y < h.h; y++) for (let x = 0; x < h.w; x++) this.hmap.set(idx(h.x + x, h.y + y), h.id);
  }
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
  levelAt(x, y) { if (x < OVER_W) return null; for (const l of this.levels) if (x >= l.x && y >= l.y && x < l.x + l.w && y < l.y + l.h) return l; return null; }
  guarded(x, y) { const c = this.cityAt(x, y); return !!(c && c.guard); }
  regionName(x, y) {
    const c = this.cityAt(x, y); if (c) return c.n;
    const l = this.levelAt(x, y); if (l) return `${l.d.n}, liv. ${l.lv + 1}`;
    if (y < 200) return x < 320 ? 'Terre Senza Segnale' : 'Altopiano delle Antenne';
    if (x < 230) return 'Costa Acida';
    if (x > 440) return 'Distretto delle Scorie';
    return 'Periferia';
  }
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
      if (GBLOCK[g] || g === G.ASPHALT || g === G.LINE_H || g === G.LINE_V || g === G.BRIDGE || g === G.SWAMP) return 'Il terreno non è adatto.';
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
  const el = noiseField(seed + 11, 90, 4), bi = noiseField(seed + 57, 70, 3), de = noiseField(seed + 91, 14, 2);

  // 1. Terreno naturale
  for (let y = 0; y < MAP_H; y++) for (let x = 0; x < OVER_W; x++) {
    const i = y * OVER_W + x, edge = Math.min(x, y, OVER_W - 1 - x, MAP_H - 1 - y);
    let e = el[i] + (edge < 40 ? (edge - 40) / 110 : 0) - (x < 90 && y > 330 ? (90 - x) / 260 : 0);
    let d = 9; for (const c of CITIES) { const dx = Math.max(c.x - x, 0, x - c.x - c.w), dy = Math.max(c.y - y, 0, y - c.y - c.h); d = Math.min(d, Math.max(dx, dy) / 8); }
    if (d < 2.5) e = 0.5 + (e - 0.5) * Math.max(0, d - 1) / 1.5;
    let g;
    if (e < 0.34) g = G.WATER; else if (e < 0.365) g = G.SAND; else if (e > 0.655) g = G.ROCK;
    else {
      const b = bi[i], k = de[i];
      g = b < 0.36 ? (k > 0.62 && e < 0.46 ? G.SWAMP : G.GRASS) : b < 0.5 ? (k > 0.66 ? G.ASH : G.WASTE) : b < 0.62 ? (k > 0.6 ? G.JUNK : G.WASTE) : k > 0.55 ? G.ASH : G.JUNK;
    }
    m.ground[idx(x, y)] = edge < 2 ? G.WATER : g;
  }

  // 2. Strade fra le città
  const road = (x0, y0, x1, y1) => {
    let x = x0, y = y0, n = 0, bias = 0;
    while ((Math.abs(x - x1) > 1 || Math.abs(y - y1) > 1) && n++ < 3000) {
      if (n % 14 === 0) bias = R() - 0.5;
      const dx = x1 - x, dy = y1 - y, horiz = Math.abs(dx) / (Math.abs(dx) + Math.abs(dy) + 0.01) + bias * 0.7 > R();
      if ((horiz && dx) || !dy) x += Math.sign(dx); else y += Math.sign(dy);
      for (let yy = -1; yy <= 1; yy++) for (let xx = -1; xx <= 1; xx++) {
        const g = m.g(x + xx, y + yy);
        if (g === G.WATER || g === G.BRIDGE || g === G.SWAMP) m.setG(x + xx, y + yy, G.BRIDGE); else m.setG(x + xx, y + yy, G.ASPHALT);
      }
    }
  };
  const [C0, C1, C2, C3, C4] = CITIES;
  road(C0.x, C0.cy, C1.x + C1.w, C1.y + 2); road(C0.cx, C0.y, C2.x, C2.cy); road(C0.x + C0.w, C0.cy, C3.x, C3.cy); road(C0.x, C0.y + 10, C4.x + C4.w, C4.cy);
  road(C2.cx, C2.y + C2.h, C3.cx, C3.y); road(C1.cx, C1.y, C4.cx, C4.y + C4.h);
  const cityEdge = { sewer: [C0.x + 87, C0.y + C0.h], factory: [C3.x + C3.w, C3.y + 10], deadnet: [C2.x + C2.w, C2.y + 10], silo: [C0.x, C0.y + 10] };
  for (const d of DUNGEONS) road(cityEdge[d.id][0], cityEdge[d.id][1], d.ex, d.ey);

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
      const deco = [];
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
      } else if (c.id === 0 && R() < 0.75) {
        const k = ri(0, 2);
        if (k === 0) placeBuilding(c, 'tower', b.x + 2, b.y + 2, 15, 15, ri(8, 11));
        else if (k === 1) for (const [ox, oy] of [[0, 0], [11, 0], [0, 11], [11, 11]]) placeBuilding(c, 'tower', b.x + ox, b.y + oy, 8, 8, ri(4, 8));
        else { placeBuilding(c, 'tower', b.x, b.y, 19, 9, ri(6, 9)); placeBuilding(c, 'tower', b.x, b.y + 12, 10, 7, ri(3, 5)); deco.push([b.x + 13, b.y + 14], [b.x + 16, b.y + 16]); }
      } else makePark(m, b, R, ri);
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

  // 5. Vegetazione sintetica, rottami, carcasse
  for (let y = 4; y < MAP_H - 4; y++) for (let x = 4; x < OVER_W - 4; x++) {
    const i = idx(x, y), g = m.ground[i]; if (m.stat[i] || m.bld[i] || m.cityAt(x, y)) continue;
    const h = hash2(x, y, 77), k = bi[y * OVER_W + x]; let s = 0;
    if (g === G.GRASS) s = h < 0.055 ? S.treeneon : h < 0.085 ? S.treedead : h < 0.1 ? S.bush : 0;
    else if (g === G.WASTE) s = h < 0.012 ? S.treedead : h < 0.02 ? S.cactus : h < 0.026 ? S.boulder : h < 0.029 ? S.bones : 0;
    else if (g === G.ASH) s = h < 0.012 ? S.boulder : h < 0.022 ? S.crystal : h < 0.03 ? S.bones : 0;
    else if (g === G.JUNK) s = h < 0.03 ? S.scrap : h < 0.042 ? S.wreck : h < 0.05 ? S.barrel : h < 0.056 ? S.crates : 0;
    else if (g === G.SWAMP) s = h < 0.05 ? S.treedead : h < 0.08 ? S.bush : 0;
    else if (g === G.ASPHALT && hash2(x >> 3, y >> 3, 5) < 0.04 && h < 0.03) s = S.wreck;
    if (!s && k > 0.4 && h > 0.9992 && g !== G.ASPHALT && g !== G.ROCK && g !== G.WATER) s = S.pylon;
    if (s) m.stat[i] = s;
  }
  // corridoio libero intorno agli incroci e ai bordi delle strade
  for (let y = 2; y < MAP_H - 2; y++) for (let x = 2; x < OVER_W - 2; x++) if (m.ground[idx(x, y)] === G.ROCK) {
    let n = 0; for (let d = -1; d <= 1; d++) for (let e = -1; e <= 1; e++) if (m.g(x + d, y + e) === G.ROCK) n++;
    if (n < 3) m.ground[idx(x, y)] = G.WASTE;
  }

  // 6. Sotterranei: 4 per 3 livelli, collegati da scale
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

  // 7. Popolazione della superficie
  const zone = (x, y, w, h, list) => { for (const [t, n] of list) m.spawns.push({ x, y, w, h, t, n, sec: 90 }); };
  zone(230, 240, 190, 170, [['rat', 14], ['cat', 10], ['dog', 12], ['pigeon', 10], ['mongbat', 14], ['strider', 8]]);
  zone(200, 200, 260, 230, [['headless', 12], ['zombie', 10], ['slime', 8], ['snake', 8], ['boar', 10]]);
  zone(20, 330, 200, 280, [['strider', 10], ['wolf', 10], ['snake', 8], ['mongbat', 10], ['boar', 10], ['orc', 10], ['lizard', 8], ['slime', 8], ['mule', 6]]);
  zone(30, 20, 230, 220, [['thug', 14], ['gunner', 7], ['predator', 4], ['wolf', 10], ['skeleton', 10], ['panther', 6], ['strider2', 5], ['runner', 4]]);
  zone(270, 20, 340, 210, [['orc', 14], ['orcmage', 4], ['orccap', 4], ['eye', 4], ['gargoyle', 4], ['strider', 8], ['bear', 6], ['wisp', 2], ['pigeon', 10], ['mongbat', 10], ['spider', 7]]);
  zone(420, 220, 210, 200, [['ettin', 6], ['orc', 10], ['skeleton', 10], ['earthele', 5], ['strider', 8], ['wolf', 8], ['spider', 8], ['turretbot', 4]]);
  zone(400, 420, 230, 210, [['ogre', 5], ['troll', 4], ['thug', 10], ['gunner', 5], ['strider2', 5], ['bear', 6], ['earthele', 6], ['mule', 6], ['zombie', 8]]);
  zone(230, 400, 180, 210, [['ratman', 10], ['lizard', 8], ['snake', 8], ['strider', 8], ['headless', 8], ['panther', 5], ['cat', 6], ['troll', 2]]);
  const regs = ['silic', 'biogel', 'isolante', 'nanofluid', 'radice', 'neurotox', 'fibra', 'litio'];
  regs.forEach((r) => m.itemSpawns.push({ x: 30, y: 30, w: 580, h: 580, t: r, n: 45, amt: 3 }));
  for (let k = 0; k < 9; k++) m.npcs.push({ v: 'wanderhealer', x: ri(60, 580), y: ri(60, 580), city: -1, w: 20, free: 1 });
  return m;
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
    const deco = { sewer: ['pipes', 'barrel', 'cables', 'bones'], factory: ['crates', 'vat', 'pipes', 'workbench', 'server'], deadnet: ['server', 'monitor', 'crystal', 'cables'], silo: ['altar', 'bones', 'reactor', 'crystal'] }[d.id];
    for (let k = 0; k < 6; k++) {
      const side = ri(0, 3), x = side === 0 ? r.x : side === 1 ? r.x + r.w - 1 : ri(r.x, r.x + r.w - 1), y = side === 2 ? r.y : side === 3 ? r.y + r.h - 1 : ri(r.y, r.y + r.h - 1);
      const nearDoor = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => { const xx = x + a, yy = y + b; return (xx < r.x || yy < r.y || xx >= r.x + r.w || yy >= r.y + r.h) && !m.s(X + xx, Y + yy); });
      if (!nearDoor && !m.s(X + x, Y + y)) m.setS(X + x, Y + y, S[deco[ri(0, deco.length - 1)]]);
    }
    if (R() < 0.28) m.chests.push({ x: X + r.cx, y: Y + r.cy, lv: L.lv + (d.id === 'sewer' ? 0 : 1) });
  }
  m.setS(X + first.cx, Y + first.cy, S.stairsup); let down = null;
  if (!last) { m.setS(X + end.cx, Y + end.cy, S.stairsdown); down = [X + end.cx, Y + end.cy]; }
  for (const [t, n] of mobs) m.spawns.push({ x: X, y: Y + first.y + first.h, w: W, h: H - first.y - first.h, t, n, sec: 120, dungeon: 1 });
  L.up = [X + first.cx, Y + first.cy]; L.down = down;
  return { up: L.up, down };
}
