// Colori delle auto parcheggiate: gli stessi per la carrozzeria lungo la strada e per il mezzo che si guida.
export const PAINT = [0x8a3c3c, 0x3c6488, 0x7c7a62, 0x5c4a80, 0x3e7a6a, 0xa8743a, 0x8c90a0, 0x2e3040], CARNEON = [0xff4ad8, 0x40f0ff, 0xa04aff, 0xffb03a, 0x7dff5a, 0xff3a5a];
export const rng = (s) => { let a = (s * 7919 + 13) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; };
// [vernice, neon] di un'auto parcheggiata
export const carColors = (v, dir) => { const r = rng(v * 97 + dir * 13 + 1), a = PAINT[Math.floor(r() * 8)]; return [a, CARNEON[Math.floor(r() * 6)]]; };
