// Costanti condivise da client, server e modalità solo.
export const VERSION = '2.3.0';
export const GAME_NAME = 'CROMIA ONLINE';

// Mondo: a sinistra la superficie, a destra (x >= OVER_W) i sotterranei.
export const MAP_W = 3712;
export const MAP_H = 2448;
export const OVER_W = 3456;
export const WORLD_SEED = 1987;

// Direzioni come in UO: 0 = nord, poi in senso orario.
export const DX = [0, 1, 1, 1, 0, -1, -1, -1];
export const DY = [-1, -1, 0, 1, 1, 1, 0, -1];
export const VIEW = 22;          // raggio di aggiornamento in tile
export const SECTOR = 16;

export const WALK_MS = 400;
export const RUN_MS = 200;
export const MWALK_MS = 200;
export const MRUN_MS = 100;

export const NOTO = { INNOCENT: 1, ALLY: 2, GRAY: 3, CRIMINAL: 4, ENEMY: 5, MURDERER: 6, INVUL: 7 };
export const NOTO_COLOR = { 1: '#4fb4ff', 2: '#46e07a', 3: '#b9b9c6', 4: '#b9b9c6', 5: '#ff9a3c', 6: '#ff3355', 7: '#ffe14d' };

export const STAT_CAP = 225;
export const STAT_MAX = 100;
export const SKILL_CAP = 700;
export const PACK_MAX = 125;

// Strati di equipaggiamento (stesso principio dei layer di UO).
export const LAYERS = ['mount', 'cloak', 'feet', 'pants', 'legs', 'shirt', 'torso', 'arms', 'hands', 'neck', 'waist', 'over', 'head', 'ring', 'wrist', 'ear', 'lh', 'rh'];
export const LAYER_NAMES = {
  mount: 'Veicolo', cloak: 'Mantella', feet: 'Piedi', pants: 'Pantaloni', legs: 'Gambe', shirt: 'Maglia', torso: 'Busto',
  arms: 'Braccia', hands: 'Mani', neck: 'Collo', waist: 'Cintura', over: 'Sopra', head: 'Testa', ring: 'Anello', wrist: 'Polso', ear: 'Orecchie', lh: 'Mano sinistra', rh: 'Mano destra',
};

export const DAY_MS = 24 * 60 * 1000; // un giorno di gioco = 24 minuti reali

export const cheb = (ax, ay, bx, by) => Math.max(Math.abs(ax - bx), Math.abs(ay - by));
export const dist = (a, b) => Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
export const chance = (p) => Math.random() < p;
export const pick = (a) => a[Math.floor(Math.random() * a.length)];

export function dirTo(ax, ay, bx, by) {
  const dx = Math.sign(bx - ax), dy = Math.sign(by - ay);
  const adx = Math.abs(bx - ax), ady = Math.abs(by - ay);
  if (!dx && !dy) return 0;
  if (adx > ady * 2) return dx > 0 ? 2 : 6;
  if (ady > adx * 2) return dy > 0 ? 4 : 0;
  if (dx > 0) return dy > 0 ? 3 : dy < 0 ? 1 : 2;
  if (dx < 0) return dy > 0 ? 5 : dy < 0 ? 7 : 6;
  return dy > 0 ? 4 : 0;
}

// Generatore pseudo-casuale deterministico (stesso mondo su ogni macchina).
export function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function hash2(x, y, s = 0) {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 2147483647 ^ 0x5bd1e995);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
