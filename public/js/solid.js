// Oggetti, arredi e piante: gli stessi solidi degli sprite, trasformati in poligoni per il motore 3D.
import { Mesh } from './mesh.js';
import { Model } from './raster.js';
import { gear, offhand, isGun, WEAPONS } from './arms.js';
import { humanMesh, humanSpec } from './people.js';
import { ITEMS } from '../shared/items.js';
import { itemModel } from './models.js';

const { hypot, sin, cos } = Math, MT = ['cloth', 'metal', 'skin', 'hair', 'paint'];
// M: Model con i suoi solidi già in spazio vista. leaf: chiome sfaccettate
export function solid(M, leaf) {
  const G = new Mesh(); G.jit = leaf ? 0.06 : 0.025; let i = 0; for (const p of M.p) {
    const c = [p.c[0], p.c[1], p.c[2] + (p.zb || 0)], o = { b: 0, m: p.em ? 'glow' : MT[p.m || 0], a: p.a ?? 1 }, big = (p.r || (p.d ? Math.max(p.d[0], p.d[1], p.d[2]) : 0.1)) > 0.09; i++; const f = leaf && !p.em && big, n = f ? 8 : big ? 12 : 8, m2 = f ? 5 : big ? 7 : 5, k = p.em ? 1 : f ? 0.22 : 0.85;
    if (p.k === 0) { const a = i * 2.4; G.frame(c, [cos(a), 0, sin(a)], [0, 1, 0], [-sin(a), 0, cos(a)]); G.ball(0, 0, 0, p.r, p.r, p.r, p.h, { ...o, n, m2, k }); }
    else if (p.k === 1) { G.frame(c, ...p.e); G.box(0, 0, 0, p.d[0], p.d[1], p.d[2], p.h, { ...o, bev: Math.min(p.d[0], p.d[1], p.d[2]) > 0.03 ? 0.12 : 0.04 }); }
    else if (p.k === 2) { G.frame(c, ...p.e); G.ball(0, 0, 0, p.d[0], p.d[1], p.d[2], p.h, { ...o, n, m2, k }); }
    else if (p.k === 3) { G.frame(c, ...p.e); const [r, q, h] = p.d, e = Math.min(0.012, h * 0.3); G.loft([[-h, r * 0.94], [-h + e, r], [h - e, q], [h, q * 0.94]].map(([z, a]) => ({ z, a: Math.max(0.001, a), f: Math.max(0.001, a) })), { ...o, n: Math.max(r, q) > 0.08 ? 14 : 8, c: p.h, k: 0.5 }); }
    else { const b = [p.b[0], p.b[1], p.b[2] + (p.zb || 0)], d = [b[0] - c[0], b[1] - c[1], b[2] - c[2]], L = hypot(...d) || 1e-4, u = d.map((v) => v / L), at = (q, s) => [q[0] + u[0] * s, q[1] + u[1] * s, q[2] + u[2] * s]; G.frame(null); if (L < 0.004) { G.frame(c); G.ball(0, 0, 0, p.r, p.r, p.r, p.h, { ...o, n: 8, m2: 5, k: 0.85 }); } else G.tube([at(c, -p.r * 0.86), at(c, -p.r * 0.5), c, b, at(b, p.r2 * 0.5), at(b, p.r2 * 0.86)], [p.r * 0.5, p.r * 0.87, p.r, p.r2, p.r2 * 0.87, Math.max(0.001, p.r2 * 0.5)], p.h, { ...o, n: f ? 7 : Math.max(p.r, p.r2) > 0.07 ? 10 : 7, k: f ? 0.2 : 0.8 }); }
    G.frame(null);
  }
  return pack(G);
}
function pack(G) {
  if (!G.n) return null; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let j = 0; j < G.n * 16; j += 16) { const x = G.v[j], y = G.v[j + 1]; if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } const m = G.build(); m.box = [x0, x1, y0, y1]; return m;
}
const ARM = new Set(WEAPONS);
// le armi usano lo stesso modello che si vede in mano: coricate a terra oppure in posa per l'icona
function weaponSolid(g, h, dir, ico) {
  const probe = new Mesh(); probe.on(27); gear(probe, g, h); let a = 1e9, b = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < probe.n * 16; i += 16) { a = Math.min(a, probe.v[i + 2]); b = Math.max(b, probe.v[i + 2]); y0 = Math.min(y0, probe.v[i + 1]); y1 = Math.max(y1, probe.v[i + 1]); }
  const k = ico ? 0.74 / Math.max(0.42, b - a) : 1, mid = (a + b) / 2, my = (y0 + y1) / 2, M = new Mesh(), V = new Model(dir), r = 0.7071; const up = ico && isGun(g) ? -1 : 1; M.warp = ico ? ([x, y, z]) => { z = (z - mid) * k; y = (y - my) * k * up; x *= up; return [z * r + y * r, z * r - y * r + 0.3, x * k]; } : ([x, y, z]) => V.pt(y - my, z - mid, x + 0.04); M.on(27); gear(M, g, h); return pack(M);
}
const SHIELD = new Set(['buckler', 'riot', 'poly', 'energyshield', 'roundsh', 'woodsh', 'heatersh', 'chaossh']);
export const WEAR = new Set(['head', 'neck', 'torso', 'arms', 'hands', 'legs', 'shirt', 'pants', 'over', 'cloak', 'waist', 'feet']), JEWEL = new Set(['necklace', 'bracelet', 'earrings']);
const span = (G) => { const b = [1e9, -1e9, 1e9, -1e9, 1e9, -1e9]; for (let i = 0; i < G.n * 16; i += 16) for (let a = 0; a < 3; a++) { const v = G.v[i + a]; if (v < b[a * 2]) b[a * 2] = v; if (v > b[a * 2 + 1]) b[a * 2 + 1] = v; } return b; };
// posa: in piedi di tre quarti per l'icona, distesa per ciò che sta a terra
function laid(make, dir, ico, size) {
  const probe = make(); if (!probe.n) return null; const [x0, x1, y0, y1, z0, z1] = span(probe), mx = (x0 + x1) / 2, my = (y0 + y1) / 2, mz = (z0 + z1) / 2, k = ico ? size / Math.max(0.16, z1 - z0, (x1 - x0) * 0.95) : 0.82, a = 0.42, V = new Model(dir), S = sin(a), K = cos(a), P = 0.94, Q = 0.34;
  return pack(make(ico ? ([x, y, z]) => { x = (x - mx) * k; y = (y - my) * k; z = (z - mz) * k; const u = -(x * K - y * S), w = x * S + y * K; return [u, z * P - w * Q + 0.3, w * P + z * Q]; } : ([x, y, z]) => V.pt((x - mx) * k, (z - mz) * k, (y - y0) * k * 0.55 + 0.02)));
}
const wearSolid = (T, h, dir, ico) => laid((warp) => { const b = { r: 'human', f: 0, nude: 1, icon: 1, raw: 1, nohead: T.ly !== 'head', sk: 0x1c1828, warp }; return humanMesh(b, humanSpec(b, [[T.ly, T.id, h, 0, 0]])); }, dir, ico, T.ly === 'head' || T.ly === 'neck' ? 0.5 : 0.62);
const shieldSolid = (g, h, dir, ico) => laid((warp) => { const M = new Mesh(); M.on(28); M.warp = warp; offhand(M, g, h); return M; }, dir, ico, 0.6);
// id: serve per vestiti e corazze, che hanno ciascuno il proprio taglio
export const itemSolid = (g, h, dir = 4, ico = false, id) => { const T = ITEMS[id]; return (T && WEAR.has(T.ly) && !JEWEL.has(id) && !T.wp && !T.shield && wearSolid(T, h, dir, ico)) || (SHIELD.has(g) ? shieldSolid(g, h, dir, ico) : ARM.has(g) && g !== 'deck' ? weaponSolid(g, h, dir, ico) : solid(itemModel(g, h, dir))); };
