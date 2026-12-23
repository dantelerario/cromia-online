// Scena isometrica: terreno a blocchi, ordinamento in profondità, luci moltiplicative, bagliore, pioggia.
import { MAP_W, MAP_H, OVER_W, clamp, hash2, cheb } from '../shared/const.js';
import { G, GBLOCK, S, STATICS, HOUSE_TYPES, DUNGEONS } from '../shared/map.js';
import { ITEMS } from '../shared/items.js';
import { newCanvas, rgb, ZPX } from './raster.js';
import { human, creature, itemModel, FRAMES } from './models.js';
import { Model } from './raster.js';
import { CH, paintChunk, buildingSprite, rockSprite, wallSprite, dwallSprite, doorSprite, HW, HH } from './tiles.js';
import { FX } from './fx.js';

const HUES = { chair: 0x9a5ad8, table: 0x5a6a88, shelf: 0x7a6a8a, bed: 0x4a8ad8, sofa: 0xc83a7a, arcade: 0x8a3aff, jukebox: 0xff8a3a, monitor: 0x40f0ff, plant: 0x3ad87a };
class LRU { constructor(n) { this.n = n; this.m = new Map(); } get(k) { const v = this.m.get(k); if (v !== undefined) { this.m.delete(k); this.m.set(k, v); } return v; } set(k, v) { this.m.set(k, v); if (this.m.size > this.n) this.m.delete(this.m.keys().next().value); return v; } }

export class Renderer {
  constructor(game, view, overlay) {
    this.g = game; this.view = view; this.ov = overlay; this.vc = view.getContext('2d', { alpha: false }); this.oc = overlay.getContext('2d');
    this.world = newCanvas(8, 8); this.em = newCanvas(8, 8); this.b1 = newCanvas(4, 4); this.b2 = newCanvas(2, 2); this.lm = newCanvas(2, 2); this.lmc = this.lm.getContext('2d', { alpha: false }); this.w = this.world.getContext('2d', { alpha: false }); this.e = this.em.getContext('2d', { alpha: false });
    this.chunks = new LRU(170); this.blds = new LRU(46); this.mobC = new LRU(3600); this.itC = new LRU(900); this.stC = new Map(); this.glows = new Map(); this.fx = new FX(this); this.zoom = 2; this.list = []; this.picks = []; this.amb = [90, 80, 120]; this.shake = 0; this.frame = 0; this.opt = game.opt; this.resize();
  }
  resize() {
    const dpr = window.devicePixelRatio || 1, W = window.innerWidth, H = window.innerHeight; const auto = Math.max(W >= 900 ? 2 : 1, Math.min(5, Math.round(W / 780))); this.zoom = this.opt.zoom || auto; this.cw = W; this.chh = H;
    this.vw = Math.ceil(W / this.zoom); this.vh = Math.ceil(H / this.zoom); for (const c of [this.view, this.world, this.em]) { c.width = this.vw; c.height = this.vh; } this.view.style.width = this.vw * this.zoom + 'px'; this.view.style.height = this.vh * this.zoom + 'px'; this.b1.width = Math.ceil(this.vw / 4); this.b1.height = Math.ceil(this.vh / 4); this.b2.width = Math.ceil(this.vw / 12); this.b2.height = Math.ceil(this.vh / 12); this.lm.width = Math.ceil(this.vw / 3); this.lm.height = Math.ceil(this.vh / 3);
    this.ov.width = W * dpr; this.ov.height = H * dpr; this.ov.style.width = W + 'px'; this.ov.style.height = H + 'px'; this.oc.setTransform(dpr, 0, 0, dpr, 0, 0); for (const c of [this.w, this.e, this.vc]) c.imageSmoothingEnabled = false;
  }
  reset() { this.chunks = new LRU(170); this.fx.clear(); }
  // --- coordinate ---
  sx(x, y) { return Math.round((x - y) * HW - this.cx + this.vw / 2); } sy(x, y) { return Math.round((x + y) * HH - this.cy + this.vh / 2); }
  toTile(mx, my) { const a = (mx / this.zoom - this.vw / 2 + this.cx) / HW, b = (my / this.zoom - this.vh / 2 + this.cy) / HH; return [Math.floor((a + b) / 2), Math.floor((b - a) / 2)]; }
  toScreen(x, y, z = 0) { return [((x - y) * HW - this.cx + this.vw / 2) * this.zoom, ((x + y) * HH - this.cy + this.vh / 2 - z) * this.zoom]; }

  // --- sprite ---
  chunk(cx, cy, force) { const k = cx * 1000 + cy; let c = this.chunks.get(k); if (!c && (force || this.budget > 0)) { const t = performance.now(); c = this.chunks.set(k, paintChunk(this.g.map, cx, cy)); this.budget -= performance.now() - t; } return c; }
  dirtyChunks() { this.chunks = new LRU(170); }
  glow(col) { let c = this.glows.get(col); if (c) return c; c = newCanvas(128, 128); const g = c.getContext('2d'), r = g.createRadialGradient(64, 64, 0, 64, 64, 64), k = rgb(col); const s = (a) => `rgba(${k.join()},${a})`; r.addColorStop(0, s(1)); r.addColorStop(0.18, s(0.72)); r.addColorStop(0.45, s(0.3)); r.addColorStop(0.75, s(0.08)); r.addColorStop(1, s(0)); g.fillStyle = r; g.fillRect(0, 0, 128, 128); this.glows.set(col, c); return c; }
  itemSprite(g, h, dir = 4, zoom = 1) { const k = `${g}|${h}|${dir}|${zoom}`; return this.itC.get(k) || this.itC.set(k, itemModel(g, h, dir).render({ zoom })); }
  staticSprite(s, x, y) { const T = STATICS[s]; let v = 0; if (T.key === 'treeneon' || T.key === 'wreck' || T.key === 'neonpole') v = Math.floor(hash2(x, y, 61) * 4); const dir = T.key === 'wreck' ? [2, 4, 3, 5][v] : T.key === 'treedead' || T.key === 'boulder' || T.key === 'scrap' ? Math.floor(hash2(x, y, 62) * 8) : T.key === 'streetlamp' && (this.g.map.g(x + 1, y) === G.ASPHALT || this.g.map.g(x + 1, y) === G.LINE_V) ? 2 : 4; const k = s * 64 + v * 8 + dir; let q = this.stC.get(k); if (!q) { const hue = T.key === 'treeneon' ? [0xff4ad8, 0x40d8ff, 0xa04aff, 0x5affa0][v] : T.key === 'wreck' ? [0x7a3a3a, 0x3a5a7a, 0x6a6a5a, 0x4a3a6a][v] : HUES[T.key]; q = itemModel(T.g, hue, dir).render(); this.stC.set(k, q); } return q; }
  building(b, key) { const k = key || 'b' + b.id; return this.blds.get(k) || (this.budget > 0 ? (() => { const t = performance.now(), s = this.blds.set(k, buildingSprite(b)); this.budget -= performance.now() - t; return s; })() : null); }
  small(k, fn) { let q = this.stC.get(k); if (!q) { q = fn(); this.stC.set(k, q); } return q; }
  mobSprite(m, anim, f) {
    const F = FRAMES[anim] || 1; f = f % F; const mt = m.f & 8, a = mt && anim !== 'die' && anim !== 'cast' && anim !== 'atk' && anim !== 'shoot' && anim !== 'atk2' ? 'ride' : anim; const k = `${m.lk}|${m.d}|${a}|${a === 'ride' ? 0 : f}`; let s = this.mobC.get(k); if (s) { m.ls = s; return s; } if (this.budget < 0 && m.ls) return m.ls; const t = performance.now();
    const M = m.b.r === 'human' ? human(m.b, m.q, m.d, a, a === 'ride' ? 0 : f, a === 'ride' ? 1 : F, { castHue: m.castHue }) : creature(m.b, m.d, a, f, F); if (mt && m.mt && a === 'ride') { const B = creature(m.mt, m.d, 'stand', 0, 2); M.p.push(...B.p); } s = this.mobC.set(k, M.render({ alpha: m.b.ghost ? 0.75 : 1 })); this.budget -= performance.now() - t; m.ls = s; return s;
  }

  get gateId() { return S.gate; }
  fieldWall(k, c) { const M = new Model(4); if (k === 'energy') M.box(0, 0, 0.7, 0.48, 0.48, 0.7, c, { em: 1, a: 0.5 }); else { M.box(0, 0, 0.6, 0.48, 0.3, 0.6, 0x6a6488); M.box(0, 0.3, 0.6, 0.3, 0.01, 0.03, 0x40f0ff, { em: 1 }); } return M.render(); }

  // --- fotogramma ---
  draw(now) {
    const g = this.g, me = g.me; if (!me) return; this.frame++; this.now = now; const map = g.map, W = this.w, E = this.e, vw = this.vw, vh = this.vh; this.budget = this.frame < 3 ? 400 : 7;
    let kx = 0, ky = 0; if (this.shake > 0.3) { kx = (Math.random() - 0.5) * this.shake; ky = (Math.random() - 0.5) * this.shake; this.shake *= 0.9; } this.cx = Math.round((me.rx - me.ry) * HW + kx); this.cy = Math.round((me.rx + me.ry + 1) * HH - 20 + ky);
    W.globalCompositeOperation = E.globalCompositeOperation = 'source-over'; W.globalAlpha = E.globalAlpha = 1; W.fillStyle = '#05030a'; W.fillRect(0, 0, vw, vh); E.fillStyle = '#000'; E.fillRect(0, 0, vw, vh);
    // terreno
    const x0 = (this.cx - vw / 2) / HW, x1 = (this.cx + vw / 2) / HW, y0 = (this.cy - vh / 2) / HH, y1 = (this.cy + vh / 2) / HH; const tx0 = Math.floor((x0 + y0) / 2 / CH), tx1 = Math.floor((x1 + y1) / 2 / CH), ty0 = Math.floor((y0 - x1) / 2 / CH), ty1 = Math.floor((y1 - x0) / 2 / CH);
    for (let cy = Math.max(0, ty0); cy <= Math.min(MAP_H / CH - 1, ty1); cy++) for (let cx = Math.max(0, tx0); cx <= Math.min(MAP_W / CH - 1, tx1); cx++) { const px = this.sx(cx * CH, cy * CH) - CH * HW, py = this.sy(cx * CH, cy * CH); if (px > vw || py > vh || px + CH * 44 < 0 || py + CH * 22 < 0) continue; const c = this.chunk(cx, cy); if (c) { W.drawImage(c.c, px, py); if (c.e) E.drawImage(c.e, px, py); } }
    this.collect(now, x0, x1, y0, y1); const L = this.list; L.sort((a, b) => a[0] - b[0]); let ga = 1;
    for (let i = 0; i < L.length; i++) { const q = L[i], a = q[4]; if (a !== ga) { W.globalAlpha = E.globalAlpha = a; ga = a; } if (q[5] !== undefined) { W.drawImage(q[1], q[5], 0, 22, q[6], q[2], q[3], 22, q[6]); E.drawImage(q[7], q[5], 0, 22, q[6], q[2], q[3], 22, q[6]); } else { W.drawImage(q[1].c, q[2], q[3]); E.drawImage(q[1].e, q[2], q[3]); } } W.globalAlpha = E.globalAlpha = 1;
    // bagliore: copia rimpicciolita della mappa emissiva
    const B1 = this.b1.getContext('2d'), B2 = this.b2.getContext('2d'); if (this.opt.bloom) { B1.imageSmoothingEnabled = B2.imageSmoothingEnabled = true; B1.drawImage(this.em, 0, 0, this.b1.width, this.b1.height); B2.drawImage(this.b1, 0, 0, this.b2.width, this.b2.height); }
    // luce ambiente e lampade
    this.ambient(); E.globalCompositeOperation = 'lighter'; E.fillStyle = `rgb(${this.amb.map(Math.round).join()})`; E.fillRect(0, 0, vw, vh); { // le lampade si sommano su una mappa a un terzo della risoluzione: stesso aspetto, un nono dei pixel
      const M = this.lmc, k = 1 / 3; M.globalCompositeOperation = 'source-over'; M.globalAlpha = 1; M.fillStyle = '#000'; M.fillRect(0, 0, this.lm.width, this.lm.height); M.globalCompositeOperation = 'lighter'; for (const l of this.lights) { const r = l[2] * 44 * k; M.globalAlpha = Math.min(1, l[4]); M.drawImage(this.glow(l[3]), l[0] * k - r, l[1] * k - r * 0.62, r * 2, r * 1.24); }
      E.imageSmoothingEnabled = true; E.drawImage(this.lm, 0, 0, this.lm.width * 3, this.lm.height * 3); E.imageSmoothingEnabled = false; }
    W.globalCompositeOperation = 'multiply'; W.drawImage(this.em, 0, 0); W.globalCompositeOperation = 'lighter';
    if (this.opt.bloom) { W.imageSmoothingEnabled = true; W.globalAlpha = 0.34; W.drawImage(this.b1, 0, 0, vw, vh); W.globalAlpha = 0.42; W.drawImage(this.b2, 0, 0, vw, vh); W.globalAlpha = 1; W.imageSmoothingEnabled = false; }
    this.fx.draw(W, now); if (g.rain && !this.inside && !this.level && this.opt.rain) this.drawRain(W, now); W.globalCompositeOperation = 'source-over'; if (g.st?.dead) { W.globalCompositeOperation = 'saturation'; W.fillStyle = '#777'; W.fillRect(0, 0, vw, vh); W.globalCompositeOperation = 'source-over'; }
    this.drawCursor(W, now); this.vc.drawImage(this.world, 0, 0); this.overlay(now);
  }
  ambient() {
    const g = this.g, me = g.me, l = g.map.levelAt(me.x, me.y); this.level = l; let t; const d = g.daylight(); if (l) { const k = (l.light + 0.13) * 255; t = l.d.id === 'silo' ? [k * 1.15, k * 0.72, k * 0.8] : l.d.id === 'deadnet' ? [k * 0.75, k * 0.8, k * 1.2] : [k * 0.85, k * 0.9, k]; } else if (this.inside) t = [128, 118, 138]; else t = [70 + 92 * d, 62 + 86 * d, 112 + 62 * d]; if (g.rain && !l && !this.inside) t = t.map((v) => v * 0.88); if (g.st?.night) t = t.map((v) => Math.min(215, v + 78)); if (g.st?.dead) t = [150, 150, 165]; const k = clamp(this.opt.gamma || 1, 0.6, 1.8); for (let i = 0; i < 3; i++) this.amb[i] += (Math.min(235, t[i] * k) - this.amb[i]) * 0.06;
  }
  push(d, s, x, y, a = 1) { this.list.push([d, s, x - s.ox, y - s.oy, a]); }
  light(x, y, r, c, i, z = 0) { const px = this.sx(x + 0.5, y + 0.5), py = this.sy(x + 0.5, y + 0.5) - z, R = r * 44; if (px > -R && px < this.vw + R && py > -R && py < this.vh + R) this.lights.push([px, py, r, c, i]); }

  collect(now, x0, x1, y0, y1) {
    const g = this.g, map = g.map, me = g.me, L = (this.list = []); this.lights = []; this.picks = []; const px = Math.round(me.rx), py = Math.round(me.ry), bi = map.b(px, py), b0 = bi && !map.buildings[bi].tower ? bi : 0, h0 = map.houseAt(px, py); this.inside = b0 || h0 ? 1 : 0; this.inB = b0; this.inH = h0?.id || 0; const lv = map.levelAt(px, py), pd = me.rx + me.ry + 1;
    const s0 = Math.floor(y0) - 1, s1 = Math.ceil(y1) + 9, d0 = Math.floor(x0) - 2, d1 = Math.ceil(x1) + 2;
    for (let s = s0; s <= s1; s++) for (let d = d0 + ((d0 + s) & 1); d <= d1; d += 2) {
      const x = (s + d) / 2, y = (s - d) / 2; if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue; const i = y * MAP_W + x, gr = map.ground[i], st = map.stat[i];
      if (gr === G.ROCK) { const back = map.g(x - 1, y - 1) !== G.ROCK || map.g(x - 1, y) !== G.ROCK || map.g(x, y - 1) !== G.ROCK, h = hash2(x >> 1, y >> 1, 71), H = back ? 7 + Math.floor(h * 6) : 16 + Math.floor(h * 3) * 9, v = Math.floor(hash2(x, y, 72) * 3), q = this.small(`r${v}${H}`, () => rockSprite(v, H)); this.push(s + 0.9, q, this.sx(x, y), this.sy(x, y)); continue; }
      if (!st) continue; if (st === S.tower || st === S.wall) continue;
      if (st === S.dwall) { let near = false; for (let b = -1; b <= 1 && !near; b++) for (let a = -1; a <= 1; a++) { const z = map.s(x + a, y + b); if (z !== S.dwall && map.g(x + a, y + b)) { near = true; break; } } if (!near) continue; const fl = (a, b) => map.s(x + a, y + b) !== S.dwall && map.g(x + a, y + b), back = fl(-1, -1) || fl(-1, 0) || fl(0, -1), id = lv ? lv.d.id : 'sewer', v = Math.floor(hash2(x, y, 73) * 3), H = back ? 8 : 44, q = this.small(`d${id}${v}${H}`, () => dwallSprite(id, v, H)); this.push(s + 0.9, q, this.sx(x, y), this.sy(x, y)); continue; }
      const bb = map.bld[i]; if (bb && bb !== b0) continue; const T = STATICS[st], q = this.staticSprite(st, x, y), X = this.sx(x, y), Y = this.sy(x, y) + 11; const flat = T.key === 'stairsdown' || T.key === 'cables' || T.key === 'bones'; this.push(s + (flat ? 0.4 : 1), q, X, Y); if (T.use || T.mine || T.chop) this.picks.push({ q, x: X - q.ox, y: Y - q.oy, st, tx: x, ty: y, d: s + 1 }); if (T.lt) { let k = T.lt[2]; if (T.key === 'neonpole' && hash2(x, y, 74) > 0.6) k *= Math.sin(now * 0.02 + x) > -0.6 ? 1 : 0.25; if (T.key === 'forge') k *= 0.85 + 0.15 * Math.sin(now * 0.013 + x); this.light(x, y, T.lt[0], T.key === 'treeneon' ? [0xff4ad8, 0x40d8ff, 0xa04aff, 0x5affa0][Math.floor(hash2(x, y, 61) * 4)] : T.lt[1], k * (T.key === 'streetlamp' ? 0.85 : 0.8), T.key === 'streetlamp' ? 6 : 10); }
    }
    // edifici e case: a fette verticali, così si ordinano bene con i personaggi
    if (!lv) { for (let i = 1; i < map.buildings.length; i++) this.drawBuilding(map.buildings[i], 'b' + i, i === b0, pd); for (const h of map.houses.values()) { const T = HOUSE_TYPES[h.type]; this.drawBuilding({ x: h.x, y: h.y, w: h.w, h: h.h, floors: T.floors, st: T.st, sign: h.sign, seed: h.seed, dx: h.dx, n: '', id: h.id }, `h${h.id}|${h.sign}`, h.id === this.inH, pd, h); } }
    // oggetti a terra
    for (const it of g.items.values()) { if (it.c) continue; const s = it.x + it.y; if (s < s0 || s > s1 || it.x - it.y < d0 || it.x - it.y > d1) continue; if (it.i === 'door') { this.drawDoor(it, s); continue; } const b = map.b(it.x, it.y); if (b && b !== b0) continue; const hh = map.houseAt(it.x, it.y); if (hh && hh.id !== this.inH) continue; this.drawItem(it, s, now); }
    // creature e giocatori
    for (const m of g.mobs.values()) { if (m.hideM) continue; const s = m.rx + m.ry; if (s < s0 || s > s1 || m.rx - m.ry < d0 - 1 || m.rx - m.ry > d1 + 1) continue; const rx = Math.round(m.rx), ry = Math.round(m.ry), b = map.b(rx, ry), hh = map.houseAt(rx, ry); m.vis = !((b && b !== b0) || (hh && hh.id !== this.inH)); if (!m.vis && m !== me) continue; this.drawMob(m, s, now); }
    const T = g.eqLight ? 6.5 : lv ? 5 : 2.6; this.light(me.rx, me.ry, T, g.eqLight ? 0xffffff : 0xb0a8d8, g.eqLight ? 0.75 : lv ? 0.55 : 0.4); if (g.eqLight) this.light(me.rx, me.ry, 4, g.eqLight, 0.5); this.fx.collect(this, now);
  }
  drawBuilding(b, key, inside, pd, house) {
    const X = this.sx(b.x, b.y) - b.h * HW, Yg = this.sy(b.x, b.y), W = (b.w + b.h) * HW; if (X > this.vw || X + W < 0 || Yg - 560 > this.vh || Yg + (b.w + b.h) * HH < -20) return;
    if (inside) return this.drawInterior(b, house); const q = this.building(b, key); if (!q) return; const Y = Yg - q.H - q.top; if (Y > this.vh || Y + q.HT < 0) return; const me = this.g.me;
    // trasparente quando copre il giocatore
    let a = 1; { const mx = this.sx(me.rx + 0.5, me.ry + 0.5) - X, my = this.sy(me.rx + 0.5, me.ry + 0.5), k = Math.floor(mx / 22); if (k >= 0 && k < b.w + b.h) { const sl = k < b.w ? b.x + k + b.y + b.h - 1 : b.x + b.w - 1 + b.y + b.h - 1 - (k - b.w); if (pd < sl + 0.9 && my - 12 > Y + q.top) a = 0.22; } if (b.fa === undefined) b.fa = 1; const F = (this.fades = this.fades || {}); a = F[key] = (F[key] ?? a) + (a - (F[key] ?? a)) * 0.18; if (a > 0.98) a = 1; }
    for (let k = 0; k < b.w + b.h; k++) { const px = X + k * 22; if (px > this.vw || px + 22 < 0) continue; const sum = k < b.w ? b.x + k + b.y + b.h - 1 : b.x + b.w - 1 + b.y + b.h - 1 - (k - b.w); this.list.push([sum + 0.9, q.c, px, Y, a, k * 22, q.HT, q.e]); }
    const lc = b.sign || [0xff4ad8, 0x40f0ff, 0xa04aff, 0xffb03a][(b.seed || 1) % 4]; if (!b.tower) this.light(b.x + b.dx, b.y + b.h + 0.4, 4.5, lc, 0.6 * a, 12); else { this.light(b.x + b.w / 2, b.y + b.h + 1, 5, lc, 0.4 * a); this.light(b.x + b.w + 1, b.y + b.h / 2, 5, lc, 0.3 * a); }
  }
  drawInterior(b, house) {
    const st = b.st, hue = b.sign || 0xffb868, full = this.small(`wf${st}${hue}`, () => wallSprite(st, 46, true, hue)), low = this.small(`wl${st}`, () => wallSprite(st, 8, false)), P = (x, y, q) => this.push(x + y + 0.9, q, this.sx(x, y), this.sy(x, y));
    for (let x = 0; x < b.w; x++) { P(b.x + x, b.y, full); if (x !== b.dx) P(b.x + x, b.y + b.h - 1, low); } for (let y = 1; y < b.h - 1; y++) { P(b.x, b.y + y, full); P(b.x + b.w - 1, b.y + y, low); } if (house?.inner) for (let y = 1; y < b.h - 1; y++) for (let x = 1; x < b.w - 1; x++) if (house.inner(x, y)) P(b.x + x, b.y + y, low); this.light(b.x + b.w / 2 - 0.5, b.y + b.h / 2 - 0.5, Math.max(b.w, b.h) * 0.62, 0xffe0c0, 0.6);
  }
  drawDoor(it, s) { const h = it.h, q = this.small(`door${it.o ? 1 : 0}${h}`, () => doorSprite(it.o, h)); const X = this.sx(it.x, it.y), Y = this.sy(it.x, it.y) + 11; this.push(s + 0.95, q, X, Y); q.hit = q.hit || new Uint8Array(q.w * q.h).fill(1); this.picks.push({ q, x: X - q.ox, y: Y - q.oy, it, d: s + 0.95 }); }
  drawItem(it, s, now) {
    const T = ITEMS[it.i]; if (!T) return; const X = this.sx(it.x, it.y), Y = this.sy(it.x, it.y) + 11; let q;
    if (it.i === 'field') return this.fx.field(it, X, Y, s, now, this); if (it.i === 'corpse') { q = this.corpse(it); this.push(s + 0.7, q, X, Y); this.picks.push({ q, x: X - q.ox, y: Y - q.oy, it, d: s + 0.7 }); return; }
    q = this.itemSprite(T.g, it.h, 4); const big = T.furn || T.blk || T.cont, off = big ? 0 : ((it.id * 7) % 5) - 2; this.push(s + (T.flat ? 0.2 : 0.98), q, X + off * 2, Y + (big ? 0 : (it.id % 3) - 1)); this.picks.push({ q, x: X + off * 2 - q.ox, y: Y - q.oy, it, d: s + 0.98 }); if (T.lt) this.light(it.x, it.y, T.lt, it.h, 0.75, 12);
  }
  corpse(it) { const k = `c${it.id}`; return this.itC.get(k) || this.itC.set(k, (it.cb.b.r === 'human' ? human({ ...it.cb.b, ghost: 0 }, it.cb.q, it.d, 'die', 4, 5) : creature(it.cb.b, it.d, 'die', 4, 5)).render()); }
  drawMob(m, s, now) {
    const X = this.sx(m.rx, m.ry), Y = this.sy(m.rx, m.ry) + 11; let an = 'stand', f = Math.floor(now / 700 + m.id) & 1; if (m.an && now < m.anT + m.anD) { an = m.an; f = Math.min((FRAMES[an] || 1) - 1, Math.floor(((now - m.anT) / m.anD) * (FRAMES[an] || 1))); if (an === 'cast') f = Math.floor((now - m.anT) / 120) % 4; } else if (m.moving) { an = m.run ? 'run' : 'walk'; f = Math.floor((m.dist || 0) * (m.run ? 1.6 : 2.2)) % 6; } else if (m.f & 1 && m.b.r === 'human' && !m.b.ghost) an = 'war'; else if (/drone|eye|bike|ghost|wisp|blades|vortex|slime|lich|winged/.test(m.b.r)) f = Math.floor(now / 180 + m.id) % 6; if (an === 'stand' && f > 1) an = 'walk';
    if (/drone|eye|ghost|wisp|blades|vortex|slime/.test(m.b.r) && (an === 'stand' || an === 'walk')) { an = 'walk'; f = Math.floor(now / 110 + m.id) % 6; } const q = this.mobSprite(m, an, f), hid = m.f & 2, a = hid ? 0.35 : m.b.ghost ? 0.7 : 1; this.push(s + 1.02, q, X, Y + (m.f & 8 ? Math.round(Math.sin(now * 0.006) * 1.2) : 0), a);
    if (m !== this.g.me || true) this.picks.push({ q, x: X - q.ox, y: Y - q.oy, m, d: s + 1.02 }); if (m.lt) this.light(m.rx, m.ry, m.lt, m.b.c?.[2] || 0xffa040, 0.7, 14); if (m.f & 8) this.light(m.rx, m.ry, 2, m.mt?.c?.[2] || 0x40f0ff, 0.5); m.topY = q.oy; if (m.f & 16) this.fx.poison(X, Y, now, m);
  }
  drawCursor(W, now) {
    const g = this.g; if (g.placing && g.tgt) { const T = HOUSE_TYPES[g.tgt.ht], [tx, ty] = this.toTile(g.mx, g.my), x = tx - T.dx, y = ty - T.h + 1, ok = !g.map.canPlaceHouse(g.tgt.ht, x, y); W.globalAlpha = 0.4; for (let b = 0; b < T.h; b++) for (let a = 0; a < T.w; a++) { const X = this.sx(x + a, y + b), Y = this.sy(x + a, y + b), wall = a === 0 || b === 0 || a === T.w - 1 || b === T.h - 1; W.fillStyle = ok ? (a === T.dx && b === T.h - 1 ? '#ffe14d' : wall ? '#40f0ff' : '#1a6a8a') : '#ff3a5a'; W.beginPath(); W.moveTo(X, Y); W.lineTo(X + 22, Y + 11); W.lineTo(X, Y + 22); W.lineTo(X - 22, Y + 11); W.fill(); } W.globalAlpha = 1; return; }
    const t = g.mobs.get(g.combat); if (t && t.vis !== false) { const X = this.sx(t.rx, t.ry), Y = this.sy(t.rx, t.ry) + 11, r = 13 + Math.sin(now * 0.008) * 1.5; W.strokeStyle = '#ff3a5a'; W.lineWidth = 1; W.globalAlpha = 0.8; W.beginPath(); W.ellipse(X + 0.5, Y + 0.5, r, r / 2, 0, 0, 7); W.stroke(); W.globalAlpha = 1; }
  }
  drawRain(W, now) { W.globalAlpha = 0.3; W.fillStyle = '#8ab0ff'; const n = Math.floor((this.vw * this.vh) / 2600), t = now * 0.001; for (let i = 0; i < n; i++) { const s = hash2(i, 1, 5), sp = 330 + hash2(i, 2, 5) * 260, x = (((s * 4000 + t * -46 - this.cx * 0.9) % (this.vw + 40)) + this.vw + 40) % (this.vw + 40) - 20, y = (((hash2(i, 3, 5) * 4000 + t * sp - this.cy) % (this.vh + 40)) + this.vh + 40) % (this.vh + 40) - 20; W.fillRect(x | 0, y | 0, 1, 7); if (i % 3 === 0) { const p = (t * 2.4 + s) % 1, X = (hash2(i, Math.floor(t * 2.4 + s), 6) * this.vw) | 0, Y = (hash2(i, Math.floor(t * 2.4 + s), 7) * this.vh) | 0; W.fillRect(X - p * 3, Y, 1, 1); W.fillRect(X + p * 3, Y, 1, 1); } } W.globalAlpha = 1; }

  // --- selezione col mouse ---
  pick(mx, my, opt = {}) {
    const x = Math.floor(mx / this.zoom), y = Math.floor(my / this.zoom); let best = null; for (const p of this.picks) { if (opt.mobs && !p.m) continue; if (opt.items && !p.it) continue; if (best && best.d > p.d) continue; const lx = x - p.x, ly = y - p.y, q = p.q; if (lx < -2 || ly < -2 || lx >= q.w + 2 || ly >= q.h + 2) continue; let h = false; const pad = p.m || (p.it && p.it.i !== 'door') ? 2 : 0; for (let b = -pad; b <= pad && !h; b++) for (let a = -pad; a <= pad; a++) { const X = lx + a, Y = ly + b; if (X >= 0 && Y >= 0 && X < q.w && Y < q.h && q.hit?.[Y * q.w + X]) { h = true; break; } } if (h) best = p; } return best;
  }

  // --- testi sopra le teste ---
  overlay(now) {
    const c = this.oc, g = this.g, Z = this.zoom; c.clearRect(0, 0, this.cw, this.chh); c.textAlign = 'center'; c.lineJoin = 'round'; const text = (s, x, y, col, font = '600 13px "Chakra Petch",sans-serif') => { c.font = font; c.lineWidth = 3.5; c.strokeStyle = 'rgba(6,3,14,.88)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); };
    const hov = g.hover; for (const m of g.mobs.values()) {
      if (m.vis === false && m !== g.me) { m.say = m.say?.filter((q) => now < q.t); continue; } const [X, Y] = this.toScreen(m.rx, m.ry); let y = Y + (11 - (m.topY || 44)) * Z - 4; if (X < -200 || X > this.cw + 200) continue;
      if (this.opt.bars && (m.h < 100 || g.combat === m.id) && !m.b.ghost) { const w = 34, bx = X - w / 2, by = Y + 24 * Z; c.fillStyle = 'rgba(6,3,14,.8)'; c.fillRect(bx - 1, by - 1, w + 2, 5); c.fillStyle = m.f & 16 ? '#7dff5a' : m.no === 6 ? '#ff3355' : '#40e0ff'; c.fillRect(bx, by, (w * m.h) / 100, 3); }
      const show = g.allNames || hov?.m === m || now < (m.lblT || 0) || (this.opt.names && m.f & 128 && m !== g.me); if (show) { const l = (now < (m.lblT || 0) && m.lbl) || m.n; for (const s of l.split('\n').reverse()) { text(s, X, y, g.notoColor(m)); y -= 15; } if (m.ti && !l.includes(m.ti) && (hov?.m === m || g.allNames)) { text(m.ti, X, Y + 22 * Z + 14, '#b8b0d8', '500 11px "Chakra Petch",sans-serif'); } }
      if (m.say?.length) { m.say = m.say.filter((q) => now < q.t); for (let i = m.say.length - 1; i >= 0; i--) { const q = m.say[i]; for (const s of q.l.slice().reverse()) { c.globalAlpha = Math.min(1, (q.t - now) / 400); text(s, X, y, q.c, q.f); y -= 16; } } c.globalAlpha = 1; }
    }
    for (const it of g.items.values()) if (!it.c && it.lbl && now < it.lblT) { const [X, Y] = this.toScreen(it.x, it.y); let y = Y - 6 * Z; for (const s of it.lbl.split('\n').reverse()) { text(s, X, y, '#e8e4ff'); y -= 15; } }
    for (const d of g.dmgs) { const k = (now - d.t) / 900; if (k > 1) continue; const m = d.m, [X, Y] = this.toScreen(m.rx, m.ry); c.globalAlpha = 1 - k * k; text(d.n, X + d.o, Y + (11 - (m.topY || 44)) * Z - 14 - k * 34, d.c, '700 15px "Chakra Petch",sans-serif'); c.globalAlpha = 1; } g.dmgs = g.dmgs.filter((d) => now - d.t < 900);
    if (g.track) { const [X, Y] = this.toScreen(g.track[0], g.track[1]), a = Math.atan2(Y - this.chh / 2, X - this.cw / 2), r = 70; c.save(); c.translate(this.cw / 2 + Math.cos(a) * r, this.chh / 2 + Math.sin(a) * r); c.rotate(a); c.fillStyle = '#ffe14d'; c.beginPath(); c.moveTo(14, 0); c.lineTo(-7, -8); c.lineTo(-3, 0); c.lineTo(-7, 8); c.fill(); c.restore(); }
  }
}
export { ZPX, GBLOCK, DUNGEONS, OVER_W, cheb };
