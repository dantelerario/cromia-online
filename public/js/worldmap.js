// Mappa del mondo e radar: rilievo ombreggiato, profondità del mare, coste al neon, strade, nomi. Si trascina e si ingrandisce.
import { MAP_W, MAP_H, OVER_W, NOTO_COLOR } from '../shared/const.js';
import { G, S, CITIES, DUNGEONS, REGIONS } from '../shared/map.js';
import { CELL, GW } from '../shared/geo.js';
import { newCanvas, rgb, hex } from './raster.js';
import { tr } from '../shared/lang.js';

const COL = {
  [G.VOID]: 0x05030a, [G.ASPHALT]: 0x4a4a66, [G.LINE_H]: 0x5a5a78, [G.LINE_V]: 0x5a5a78, [G.SIDEWALK]: 0x6a6888, [G.CONCRETE]: 0x4c4964, [G.WASTE]: 0x6e5444, [G.GRASS]: 0x2f7a58, [G.ASH]: 0x4c4452, [G.SWAMP]: 0x4c6430, [G.WATER]: 0x12425c, [G.DEEP]: 0x0a2438, [G.SHALLOW]: 0x2a7f92, [G.ROCK]: 0x54425e,
  [G.SAND]: 0xb0966e, [G.PLAZA]: 0x5a48a8, [G.BRIDGE]: 0xc8a8c0, [G.JUNK]: 0x5e504c, [G.SNOW]: 0xc8d4e6, [G.DESERT]: 0xc89a5c, [G.FOREST]: 0x1a5a42, [G.SALT]: 0xd8d0cc, [G.TUNDRA]: 0x7e7a78, [G.JUNGLE]: 0x147048, [G.D_GRATE]: 0x3c4458, [G.D_CONC]: 0x44504e, [G.D_HEX]: 0x32287a, [G.D_FLESH]: 0x6a2a40, [G.COOLANT]: 0x2cc878,
};
const LUT = Array.from({ length: 64 }, (_, i) => rgb(COL[i] ?? 0x5a5a78));
const wet = (g) => g === G.WATER || g === G.DEEP || g === G.SHALLOW;

// Dipinge una finestra di mappa: un pixel ogni `step` caselle.
export function paintMap(m, x0, y0, w, h, step) {
  const c = newCanvas(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data, geo = m.geo;
  for (let py = 0; py < h; py++) for (let px = 0; px < w; px++) {
    const x = x0 + px * step, y = y0 + py * step, j = (py * w + px) * 4; d[j + 3] = 255; if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) { d[j] = 5; d[j + 1] = 3; d[j + 2] = 10; continue; }
    const i = y * MAP_W + x, gr = m.ground[i], s = m.stat[i], b = m.bld[i]; let q = LUT[gr], k = 1;
    if (b) { const B = m.buildings[b]; q = B.tower ? [48, 38, 92] : rgb(s === S.wall || step > 1 ? B.sign || 0x8a84b0 : 0x3a3054); if (step > 1 && !B.tower) k = 0.8; } else if (s === S.dwall) q = [12, 8, 22];
    else if (x < OVER_W) {
      const cx = Math.min(GW - 2, x / CELL | 0), K = (y / CELL | 0) * GW + cx; if (gr === G.DEEP || gr === G.WATER) k = Math.max(0.55, 1.15 + geo.land[K] / 190); else { k = 1 + (geo.mtn[K] - geo.mtn[K + 1] + geo.mtn[K] - (geo.mtn[K + GW] || 0)) * -1.5; if (gr === G.ROCK) k *= 0.75 + geo.mtn[K] * 0.7; k = Math.max(0.6, Math.min(1.5, k)); if (s && step === 1) k *= 0.72; }
      if (gr === G.SHALLOW || gr === G.WATER) { if (!wet(m.g(x + step, y)) || !wet(m.g(x - step, y)) || !wet(m.g(x, y + step)) || !wet(m.g(x, y - step))) { q = [70, 220, 235]; k = geo.land[K] > 30 ? 0.62 : 0.95; } }
    }
    d[j] = q[0] * k; d[j + 1] = q[1] * k; d[j + 2] = q[2] * k;
  }
  g.putImageData(im, 0, 0); return c;
}

export class WorldMap {
  constructor(game) { this.g = game; this.z = 1; this.cx = OVER_W / 2; this.cy = MAP_H / 2; this.loc = null; }
  image() { return (this.img = this.img || paintMap(this.g.map, 0, 0, OVER_W / 2, MAP_H / 2, 2)); }
  // riquadro dettagliato intorno al giocatore, ridisegnato solo quando ci si allontana dal suo centro
  local(x, y) { const L = this.loc; if (L && Math.abs(x - L.x - 100) < 38 && Math.abs(y - L.y - 100) < 38) return L; const X = Math.round(x) - 100, Y = Math.round(y) - 100; return (this.loc = { x: X, y: Y, c: paintMap(this.g.map, X, Y, 200, 200, 1) }); }
  attach(c, W, H, dp) {
    this.c = c; this.W = W; this.H = H; this.dp = dp; let p = null; const me = this.g.me; if (this.z > 1 && me && me.x < OVER_W) { this.cx = me.x; this.cy = me.y; }
    c.addEventListener('wheel', (e) => { e.preventDefault(); e.stopPropagation(); const r = c.getBoundingClientRect(); this.zoom(e.deltaY < 0 ? 1.35 : 1 / 1.35, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
    c.addEventListener('dblclick', (e) => { const r = c.getBoundingClientRect(), me2 = this.g.me; if (!me2 || me2.x >= OVER_W) return; const k = this.scale(), a = Math.round(this.cx + (e.clientX - r.left - this.W / 2) / k), b = Math.round(this.cy + (e.clientY - r.top - this.H / 2) / k), w = this.g.way; this.g.setWay(w && Math.hypot(w[0] - a, w[1] - b) * k < 14 ? null : [a, b]); this.draw(); });
    c.addEventListener('pointerdown', (e) => { e.stopPropagation(); p = { x: e.clientX, y: e.clientY, cx: this.cx, cy: this.cy }; c.setPointerCapture(e.pointerId); }); c.addEventListener('pointermove', (e) => { if (!p) return; const k = this.scale(); this.cx = p.cx - (e.clientX - p.x) / k; this.cy = p.cy - (e.clientY - p.y) / k; this.draw(); }); const up = () => { p = null; }; c.addEventListener('pointerup', up); c.addEventListener('pointercancel', up);
  }
  scale() { return Math.min(this.W / OVER_W, this.H / MAP_H) * this.z; }
  zoom(f, mx = this.W / 2, my = this.H / 2) { const k0 = this.scale(), wx = this.cx + (mx - this.W / 2) / k0, wy = this.cy + (my - this.H / 2) / k0; this.z = Math.max(1, Math.min(14, this.z * f)); const k = this.scale(); this.cx = wx - (mx - this.W / 2) / k; this.cy = wy - (my - this.H / 2) / k; this.draw(); }
  center() { const me = this.g.me; if (me && me.x < OVER_W) { this.cx = me.x; this.cy = me.y; if (this.z < 4) this.z = 4; } this.draw(); }
  draw() {
    const { c, W, H, dp } = this, x = c.getContext('2d'), g = this.g, me = g.me; if (!me) return; const l = g.map.levelAt(me.x, me.y); x.setTransform(dp, 0, 0, dp, 0, 0); x.fillStyle = '#05030a'; x.fillRect(0, 0, W, H); x.textAlign = 'center'; x.lineJoin = 'round';
    const T = (s, X, Y, col, f = '600 13px', a = 1) => { x.globalAlpha = a; x.font = `${f} "Chakra Petch",sans-serif`; x.lineWidth = 3.5; x.strokeStyle = 'rgba(8,4,18,.9)'; x.strokeText(s, X, Y); x.fillStyle = col; x.fillText(s, X, Y); x.globalAlpha = 1; };
    let f; if (l) {
      if (this.lv !== l) { this.lv = l; this.lvc = paintMap(g.map, l.x, l.y, l.w, l.h, 1); } const k = Math.min(W / l.w, H / l.h), ox = (W - l.w * k) / 2; x.imageSmoothingEnabled = false; x.drawImage(this.lvc, ox, 0, l.w * k, l.h * k); f = (a, b) => [ox + (a + 0.5 - l.x) * k, (b + 0.5 - l.y) * k];
      for (const [p, n] of [[l.up, 'salita'], [l.down, 'discesa']]) if (p) { const [X, Y] = f(...p); x.fillStyle = '#40f0ff'; x.fillRect(X - 4, Y - 4, 8, 8); T(tr(n), X, Y - 9, '#40f0ff'); }
    } else {
      const k = this.scale(), hw = W / 2 / k, hh = H / 2 / k; this.cx = hw * 2 >= OVER_W ? OVER_W / 2 : Math.max(hw, Math.min(OVER_W - hw, this.cx)); this.cy = hh * 2 >= MAP_H ? MAP_H / 2 : Math.max(hh, Math.min(MAP_H - hh, this.cy)); f = (a, b) => [(a - this.cx) * k + W / 2, (b - this.cy) * k + H / 2];
      const im = this.image(), [X0, Y0] = f(0, 0); x.imageSmoothingEnabled = k < 1; x.drawImage(im, X0, Y0, OVER_W * k, MAP_H * k); const on = (X, Y, m = 30) => X > -m && Y > -m && X < W + m && Y < H + m;
      x.lineCap = 'round'; for (const [w, col] of [[Math.max(2.6, k * 6), 'rgba(12,6,24,.75)'], [Math.max(1.1, k * 3), 'rgba(255,190,110,.85)']]) { x.lineWidth = w; x.strokeStyle = col; for (const r of g.map.roads) { x.beginPath(); r.p.forEach((p, i) => { if (i % 3 && i !== r.p.length - 1) return; const [X, Y] = f(p[0], p[1]); if (i) x.lineTo(X, Y); else x.moveTo(X, Y); }); x.stroke(); } }
      if (this.z >= 2) for (const p of g.map.pois) if (p.t === 'clinic' || p.t === 'station') { const [X, Y] = f(p.x, p.y); if (!on(X, Y)) continue; const cl = p.t === 'clinic'; x.fillStyle = '#0a0614'; x.beginPath(); x.arc(X, Y, 5, 0, 7); x.fill(); x.fillStyle = cl ? '#5affc0' : '#ffe14d'; if (cl) { x.fillRect(X - 1, Y - 3.5, 2, 7); x.fillRect(X - 3.5, Y - 1, 7, 2); } else { x.beginPath(); x.arc(X, Y, 2.6, 0, 7); x.fill(); } }
      for (const [a, b] of g.map.pads) { const [X, Y] = f(a, b); if (!on(X, Y)) continue; x.strokeStyle = '#40c8ff'; x.lineWidth = 2; x.beginPath(); x.arc(X, Y, this.z < 2 ? 2.4 : 4.5, 0, 7); x.stroke(); }
      // antenne contese: rombo del colore di chi le tiene, con il nome quando si ingrandisce
      for (const [a, b, n, o, c, hot] of g.turfs || []) { const [X, Y] = f(a, b); if (!on(X, Y, 60)) continue; const r = this.z < 2 ? 5 : 7; x.fillStyle = '#0a0614'; x.beginPath(); x.moveTo(X, Y - r - 2); x.lineTo(X + r + 2, Y); x.lineTo(X, Y + r + 2); x.lineTo(X - r - 2, Y); x.fill(); x.fillStyle = hex(c); x.beginPath(); x.moveTo(X, Y - r); x.lineTo(X + r, Y); x.lineTo(X, Y + r); x.lineTo(X - r, Y); x.fill(); if (hot) { x.strokeStyle = '#fff'; x.lineWidth = 1.5; x.stroke(); } if (this.z >= 1.8) T(this.z >= 3 ? `${tr(n)}: ${tr(o)}` : tr(n), X, Y - r - 6, '#ffffff', '600 12px'); }
      for (const h of g.map.houses.values()) { const [X, Y] = f(h.x, h.y); x.fillStyle = '#40f0ff'; x.fillRect(X, Y, Math.max(3, h.w * k), Math.max(3, h.h * k)); }
      if (this.z >= 1.8 && this.z < 9) { const seen = new Set(); for (const [a, b, n] of REGIONS) { if (seen.has(n) || CITIES.some((q) => q.n === n)) continue; const [X, Y] = f(a, b + 46); if (on(X, Y, 80)) { seen.add(n); T(tr(n).toUpperCase(), X, Y, '#e8dcff', '500 11px', 0.62); } } }
      for (const d of DUNGEONS) { const [X, Y] = f(d.ex, d.ey); if (!on(X, Y, 90)) continue; x.fillStyle = '#ff3a5a'; x.beginPath(); x.moveTo(X, Y + 5); x.lineTo(X - 5, Y - 4); x.lineTo(X + 5, Y - 4); x.fill(); if (this.z >= 1.5 || W > 700) T(tr(d.n), X, Y + 17, '#ff9ab0', '500 11px'); }
      for (const q of CITIES) { const [X, Y] = f(q.cx, q.y); if (on(X, Y, 90)) T(tr(q.n), X, Y - 6, q.guard ? '#ffe14d' : '#ff5a7a', q.id === 0 ? '700 15px' : '600 13px'); }
    }
    this.f = f; for (const [a, b, col, n] of g.goals()) { const [X, Y] = f(a, b); x.fillStyle = '#0a0614'; x.beginPath(); x.arc(X, Y, 7, 0, 7); x.fill(); x.fillStyle = col; x.beginPath(); x.moveTo(X, Y + 6); x.lineTo(X - 5, Y - 3); x.arc(X, Y - 3, 5, Math.PI, 0); x.fill(); if (n) T(n, X, Y - 11, col, '600 12px'); }
    for (const [, k, a, b, n] of g.vehs || []) { const [X, Y] = f(a, b); x.fillStyle = '#0a0614'; x.fillRect(X - 6, Y - 5, 12, 10); x.fillStyle = '#5affc0'; x.fillRect(X - 4.5, Y - 1, 9, 3.4); x.fillRect(X - 2.6, Y - 3.4, 5.2, 2.6); if (this.z >= 2) T(tr(n), X, Y - 9, '#5affc0', '600 11px'); void k; }
    const [X, Y] = f(me.x, me.y), t = performance.now() / 500; x.strokeStyle = '#fff'; x.lineWidth = 2; x.beginPath(); x.arc(X, Y, 7 + Math.sin(t) * 1.5, 0, 7); x.stroke(); x.fillStyle = '#ff3ad0'; x.beginPath(); x.arc(X, Y, 3.4, 0, 7); x.fill();
  }
  radar(cv) {
    const g = this.g, c = cv.getContext('2d'), me = g.me; if (!me) return; const x = me.x, y = me.y, L = this.local(x, y), k = 1.35; c.setTransform(1, 0, 0, 1, 0, 0); c.imageSmoothingEnabled = false; c.fillStyle = '#05030a'; c.fillRect(0, 0, 152, 152); c.setTransform(k, k, -k, k, 76 - (x - y) * k, 76 - (x + y) * k);
    const l = g.map.levelAt(x, y); if (l) { c.save(); c.beginPath(); c.rect(l.x, l.y, l.w, l.h); c.clip(); } c.drawImage(L.c, L.x, L.y); if (l) c.restore(); for (const h of g.map.houses.values()) { c.fillStyle = hex(h.sign || 0x40f0ff); c.fillRect(h.x, h.y, h.w, h.h); } c.setTransform(1, 0, 0, 1, 0, 0);
    const P = (a, b, col, r) => { const X = 76 + (a - x - (b - y)) * k, Y = 76 + (a - x + (b - y)) * k; c.fillStyle = col; c.fillRect(X - r, Y - r, r * 2, r * 2); }; for (const m of g.mobs.values()) if (m !== me) P(m.x, m.y, NOTO_COLOR[m.no], m.f & 128 ? 2 : 1.2); P(x, y, '#fff', 2);
    for (const [, , a, b] of g.vehs || []) { const u = (a - x - (b - y)) * k, v = (a - x + (b - y)) * k; if (Math.max(Math.abs(u), Math.abs(v)) > 72) continue; c.fillStyle = '#0a0614'; c.fillRect(73 + u, 73 + v, 6, 6); c.fillStyle = '#5affc0'; c.fillRect(74 + u, 74 + v, 4, 4); }
    for (const [a, b, col] of g.goals()) { let u = (a - x - (b - y)) * k, v = (a - x + (b - y)) * k; const q = Math.max(Math.abs(u), Math.abs(v)) / 69; if (q > 1) { u /= q; v /= q; } c.fillStyle = '#0a0614'; c.beginPath(); c.arc(76 + u, 76 + v, 5, 0, 7); c.fill(); c.fillStyle = col; c.beginPath(); c.arc(76 + u, 76 + v, 3.2, 0, 7); c.fill(); }
  }
}
