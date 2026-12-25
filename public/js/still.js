// Quello che sta fermo si disegna una volta sola: terreno, segni sull'asfalto, ombre degli edifici, riflessi, luci e ombre dell'arredo.
// Finisce su tre tele un po' più grandi dello schermo (colore, luce propria, lampade); a ogni fotogramma se ne copia il pezzo che si vede.
// Si rifanno quando ci si sposta oltre il margine, cambia l'ora, piove, arriva un blocco di terreno o un edificio nuovo.
import { MAP_W, MAP_H } from '../shared/const.js';
import { G, S, STATICS } from '../shared/map.js';
import { newCanvas, shadowOf } from './raster.js';
import { groundLight, shade } from './light.js';
import { CH, HW, HH } from './tiles.js';

const { floor, ceil, round, abs, min, max } = Math;
const MX = 176,
  MY = 110; // margine attorno allo schermo, in punti di scena: otto e dieci caselle
const LAMP = 1 / 3; // le luci stanno su una mappa a un terzo della risoluzione
const SKIP = new Set([S.tower, S.wall, S.wreckb, S.carb, S.dwall]); // si disegnano per conto loro
// di quanto può cambiare un valore prima di ridisegnare: meno di due livelli di colore su 255
const TOL = { day: 0.016, wet: 0.02, lk: 0.03 };

export class Still {
  constructor(r) {
    this.r = r;
    this.W = newCanvas(1, 1);
    this.E = newCanvas(1, 1);
    this.L = newCanvas(1, 1);
    this.has = new Map(); // blocco di terreno -> tela con cui è stato disegnato
    this.lit = new Map(); // edificio -> riflessi con cui è stato disegnato
    this.near = []; // edifici nel riquadro
    this.soft = new Map(); // blocco -> ci crescono ciuffi o ci sono onde
    this.k = null;
    this.n = 0; // quante volte si è ridisegnato
  }
  size() {
    const r = this.r,
      w = r.vw + MX * 2,
      h = r.vh + MY * 2,
      D = r.D;
    if (this.w === w && this.h === h && this.D === D) return;
    Object.assign(this, { w, h, D, k: null });
    for (const [c, a] of [
      [this.W, D],
      [this.E, 1],
      [this.L, LAMP],
    ]) {
      c.width = ceil(w * a);
      c.height = ceil(h * a);
    }
    this.wc = this.W.getContext('2d', { alpha: false });
    this.ec = this.E.getContext('2d', { alpha: false });
    this.lc = this.L.getContext('2d', { alpha: false });
  }
  // Ciuffi e onde si muovono e stanno sopra il terreno: lì riflessi e ombre vanno disegnati ogni volta, dopo di loro
  wild(x, y) {
    const cx = x >> 3,
      cy = y >> 3,
      k = cx * 1000 + cy;
    let v = this.soft.get(k);
    if (v === undefined) {
      v = false;
      for (let b = 0; b < CH && !v; b++) for (let a = 0; a < CH && !v; a++) v = this.r.moves(cx * CH + a, cy * CH + b);
      this.soft.set(k, v);
    }
    return v;
  }
  // tutta la strada toccata da ombra e riflessi di un edificio è senza ciuffi né onde
  paved(b, H) {
    if (b.bare === undefined) {
      b.bare = true;
      const y0 = floor(b.y - H * 0.028) - 1;
      for (let y = y0; y <= b.y + b.h + 6 && b.bare; y += 4)
        for (let x = b.x - 1; x <= b.x + b.w + 6 && b.bare; x += 4)
          if (x >= 0 && y >= 0 && x < MAP_W && y < MAP_H && this.wild(x, y)) b.bare = false;
    }
    return b.bare;
  }
  // blocchi che toccano un riquadro largo m, n oltre lo schermo
  blocks(m, n, f) {
    const { cx, cy, vw, vh } = this.r,
      x0 = (cx - vw / 2 - m) / HW,
      x1 = (cx + vw / 2 + m) / HW,
      y0 = (cy - vh / 2 - n) / HH,
      y1 = (cy + vh / 2 + n) / HH;
    for (let b = max(0, floor((y0 - x1) / 2 / CH)); b <= min(MAP_H / CH - 1, floor((y1 - x0) / 2 / CH)); b++)
      for (let a = max(0, floor((x0 + y0) / 2 / CH)); a <= min(MAP_W / CH - 1, floor((x1 + y1) / 2 / CH)); a++) {
        const X = (a - b) * CH * HW - cx + vw / 2,
          Y = (a + b) * CH * HH - cy + vh / 2;
        if (X - CH * HW > vw + m || Y > vh + n || X + CH * HW < -m || Y + CH * HW < -n) continue;
        f(a, b, a * 1000 + b);
      }
  }
  state() {
    const r = this.r;
    let homes = r.g.map.houses.size;
    if (homes) for (const h of r.g.map.houses.values()) homes += h.id * 7 + h.x;
    return {
      day: min(1, r.g.daylight() * 1.7),
      wet: r.wetK ?? (r.g.rain ? 1 : 0),
      lk: r.lk,
      at: `${r.inside || 0}|${r.inB || 0}|${r.inH || 0}|${r.level?.d.id || ''}|${r.level?.n ?? ''}|${homes}|${r.street}|${!!r.stage.gl}`,
    };
  }
  // da chiamare all'inizio del fotogramma: prepara ciò che manca e, se serve, ridisegna
  update() {
    const r = this.r,
      n = this.state(),
      o = this.k;
    this.size();
    let old =
      !this.k ||
      !o ||
      this.src !== r.chunks ||
      n.at !== o.at ||
      abs(n.day - o.day) > TOL.day ||
      abs(n.wet - o.wet) > TOL.wet ||
      abs(n.lk - o.lk) > TOL.lk ||
      abs(r.cx - this.cx) > MX - 4 ||
      abs(r.cy - this.cy) > MY - 4;
    if (this.due && r.now > this.due) old = true;
    let seen = 0;
    this.blocks(0, 0, (a, b, k) => {
      seen++;
      const c = r.chunk(a, b);
      if (c && this.has.get(k) !== c) old = true;
    });
    r.chunks.n = max(170, seen * 3);
    for (const s of r.sites) if (s.still && s.q?.gl && this.lit.get(s.key) !== s.q.gl) old = true;
    if (old) this.bake(n);
    else this.ahead();
  }
  // con il tempo che avanza si preparano i blocchi e i riflessi appena fuori dallo schermo
  ahead() {
    const r = this.r;
    if (r.budget < 4 || r.frame & 1) return;
    let todo = null;
    this.blocks(MX, MY, (a, b, k) => {
      if (!todo && !r.chunks.m.has(k)) todo = [a, b];
    });
    if (todo) r.chunk(...todo);
    else
      for (const [b, key] of this.near)
        if (this.glow(key, b)) {
          this.due ||= r.now + 400; // arrivano uno dopo l'altro: si ridisegna una volta per tutti
          return;
        }
  }
  image(key) {
    const q = this.r.blds.m.get(key);
    return (q?.c || !q?.was ? q : q.was) || this.r.sites.find((s) => s.key === key)?.q;
  }
  // riflessi di un edificio pronto: true se li ha appena calcolati
  glow(key, b) {
    const r = this.r,
      q = this.image(key);
    if (!q?.c || !q.e || q.gl || (r.budget < 1 && r.frame > 3)) return false;
    const t = performance.now();
    q.gl = groundLight(q, b.w, b.h);
    r.budget -= performance.now() - t;
    return true;
  }
  bake(n) {
    const r = this.r,
      g = r.g,
      map = g.map,
      { wc: W, ec: E, lc: L, D } = this,
      smooth = D > 1 && !!r.stage.gl,
      was = [r.cx, r.cy];
    this.n++;
    this.due = 0;
    this.k = n;
    this.src = r.chunks;
    this.cx = r.cx = round(r.cx);
    this.cy = r.cy = round(r.cy);
    this.has.clear();
    this.lit.clear();
    this.near = [];
    for (const [c, a] of [
      [W, D],
      [E, 1],
      [L, LAMP],
    ]) {
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.globalCompositeOperation = 'source-over';
      c.globalAlpha = 1;
      c.fillStyle = c === W ? '#05030a' : '#000';
      c.fillRect(0, 0, c.canvas.width, c.canvas.height);
      c.setTransform(a, 0, 0, a, MX * a, MY * a);
    }
    // terreno. Alla definizione dello schermo i blocchi si passano due volte: la prima chiude le giunture, la seconda sfuma
    const K = [];
    this.blocks(MX, MY, (a, b, k) => {
      const c = r.chunks.m.get(k) || r.stale?.get(k);
      if (c) K.push([c, (a - b) * CH * HW - r.cx + r.vw / 2 - CH * HW, (a + b) * CH * HH - r.cy + r.vh / 2, k]);
    });
    W.imageSmoothingEnabled = E.imageSmoothingEnabled = false;
    for (const [c, X, Y, k] of K) {
      this.has.set(k, c);
      W.drawImage(c.c, X, Y);
      if (c.e) E.drawImage(c.e, X, Y);
    }
    if (D > 1) {
      W.imageSmoothingEnabled = true;
      W.imageSmoothingQuality = smooth ? 'high' : 'low';
      for (const [c, X, Y] of K) W.drawImage(c.c, X, Y);
    }
    // caselle: segni sulla strada, lampade, arredo
    const lamps = [],
      dark = [],
      x0 = (r.cx - r.vw / 2 - MX) / HW,
      x1 = (r.cx + r.vw / 2 + MX) / HW,
      y0 = (r.cy - r.vh / 2 - MY) / HH,
      y1 = (r.cy + r.vh / 2 + MY) / HH,
      b0 = r.inB || 0;
    for (let s = floor(y0) - 9; s <= ceil(y1) + 11; s++)
      for (let d = floor(x0) - 4, e = ceil(x1) + 4, d1 = d + ((d + s) & 1); d1 <= e; d1 += 2) {
        const x = (s + d1) / 2,
          y = (s - d1) / 2;
        if (x < 0 || y < 0 || x >= MAP_W || y >= MAP_H) continue;
        const i = y * MAP_W + x,
          gr = map.ground[i],
          st = map.stat[i],
          bb = map.bld[i];
        if (gr === G.ROCK) continue;
        const wild = this.wild(x, y);
        if (r.street && !r.level && !bb && gr && !wild && !(map.houses.size && map.houseAt(x, y)))
          r.life.street(W, x, y);
        if (!st || SKIP.has(st) || (bb && bb !== b0)) continue;
        if (st === S.car || st === S.wreck) {
          const c = map.cars.get(i);
          if (c && !wild) dark.push([r.carShadow(c), r.sx(c.x, c.y), r.sy(c.x, c.y)]);
          continue;
        }
        const T = STATICS[st];
        if (T.lt && !r.flickers(T, x, y)) lamps.push([...r.lamp(T, x, y, bb), x, y, wild]);
        if (!bb && !wild && r.casts(st)) {
          const q = r.staticSprite(st, x, y);
          if (q) dark.push([shadowOf(q), r.sx(x, y), r.sy(x, y) + 11]);
        }
      }
    // edifici: ombra a terra, facciate capovolte sull'asfalto bagnato, luce di porte e vetrine
    if (!r.level) {
      W.globalAlpha = 0.1 + 0.26 * n.day;
      W.fillStyle = '#05020c';
      W.beginPath();
      map.buildings.forEach((b, i) => {
        if (!i || i === b0) return;
        const H = r.tall(b),
          X = r.sx(b.x, b.y),
          Y = r.sy(b.x, b.y);
        if (X - b.h * HW > r.vw + MX + 220 || X + b.w * HW + H < -MX - 220) return;
        if (Y - H - 220 > r.vh + MY || Y + (b.w + b.h) * HH + 300 < -MY) return;
        this.near.push([b, 'b' + i, X, Y]);
        for (const l of r.signs(b)) lamps.push([...l, false]);
        if (this.paved(b, H)) shade(W, X, Y, b.w, b.h, H);
      });
      W.fill('nonzero');
    }
    W.globalCompositeOperation = E.globalCompositeOperation = L.globalCompositeOperation = 'lighter';
    W.imageSmoothingEnabled = E.imageSmoothingEnabled = L.imageSmoothingEnabled = true;
    const [gl, ps] = r.shine(n);
    for (const [b, key, X, Y] of this.near) {
      const k = this.image(key)?.gl;
      if (!k || !b.bare) continue;
      this.lit.set(key, k);
      r.mirror(W, E, k, X, Y, r.onRoad(b), gl, ps);
    }
    for (const [R, c, i, z, rf, x, y, wild] of lamps) {
      const X = r.sx(x + 0.5, y + 0.5),
        Y = r.sy(x + 0.5, y + 0.5) - z,
        h = R * 44;
      if (rf > 0 && !wild) r.streak(W, E, c, X, Y + z + rf * 0.82, rf, i, gl);
      L.globalAlpha = min(1, i);
      L.drawImage(r.glow(c), X - h, Y - h * 0.62, h * 2, h * 1.24);
    }
    for (const s of r.sites) if (!this.lit.has(s.key)) this.lit.set(s.key, s.q?.gl);
    W.globalCompositeOperation = 'source-over';
    W.globalAlpha = r.shadowA(n.day);
    W.imageSmoothingEnabled = smooth;
    for (const [q, X, Y] of dark) W.drawImage(q.c, X - q.ox, Y - q.oy);
    [r.cx, r.cy] = was;
  }
  // il pezzo che si vede: E ha già l'origine spostata per restare allineata ai pixel interi
  draw(W, E) {
    const r = this.r,
      D = this.D,
      x = MX + r.cx - this.cx,
      y = MY + r.cy - this.cy;
    W.drawImage(this.W, round(x * D), round(y * D), r.vw * D, r.vh * D, 0, 0, r.vw, r.vh);
    E.drawImage(this.E, -x, -y);
  }
  lamps(M) {
    const r = this.r;
    M.drawImage(this.L, (this.cx - r.cx - MX) * LAMP, (this.cy - r.cy - MY) * LAMP);
  }
}

// --- fette di edifici e mezzi ---------------------------------------------------------------------------------------------
// Un edificio è tagliato in colonne perché si ordini bene con le persone. Le colonne vicine tornano un pezzo solo quando in mezzo,
// nell'ordine della scena, non c'è niente che le tocchi: il risultato è identico, i disegni molti meno.
// L è già ordinata; ogni fetta è [profondità, immagine, x, y, trasparenza, u, gruppo].
export function joinSlices(L, x0) {
  const cols = new Map(),
    groups = new Map(),
    put = (c, v) => {
      const a = cols.get(c);
      if (a) a.push(v);
      else cols.set(c, [v]);
    };
  let walls = null;
  L.forEach((q, i) => {
    const s = q[1];
    if (q[5] !== undefined) {
      if (!s.c) return;
      const H = s.hd || s,
        z = H.z || 1,
        c = round((q[2] - x0) / 22),
        y = q[3] - H.oy / z,
        v = [i, y, y + H.h / z, q[6], c];
      put(c, v);
      const g = groups.get(q[6]);
      if (g) g.push(v);
      else groups.set(q[6], [v]);
      return;
    }
    let x, y, w, h;
    if (s.fn) {
      if (!s.box) return void (walls = walls || []).push(i);
      [x, y, w, h] = s.box;
    } else if (s.V) [x, y, w, h] = [q[2], q[3], s.w / s.D, s.h / s.D];
    else [x, y, w, h] = [q[2], q[3], s.w, s.h];
    for (let c = floor((x - x0 - 3) / 22), e = floor((x - x0 + w + 3) / 22); c <= e; c++)
      put(c, [i, y - 3, y + h + 3, 0, c]);
  });
  const blocked = (v, lo, hi) => {
    for (const o of cols.get(v[4])) {
      if (o[0] >= hi) break;
      if (o[0] > lo && o[3] !== v[3] && o[1] < v[2] && o[2] > v[1]) return true;
    }
    return !!walls && walls.some((i) => i > lo && i < hi);
  };
  for (const F of groups.values()) {
    F.sort((a, b) => a[4] - b[4]);
    let run = null,
      lo = 0;
    const close = () => {
      if (run.length < 2) return;
      const first = run[0],
        q = L[first[0]];
      for (const v of run) if (v[0] !== lo) L[v[0]] = null;
      L[lo] = [q[0], q[1], q[2], q[3], q[4], q[5], q[6], run.length];
    };
    for (const v of F) {
      const nlo = min(lo, v[0]);
      if (
        run &&
        v[4] === run.at(-1)[4] + 1 &&
        !blocked(v, nlo, v[0]) &&
        (nlo === lo || run.every((o) => !blocked(o, nlo, lo + 1)))
      ) {
        run.push(v);
        lo = nlo;
      } else {
        if (run) close();
        run = [v];
        lo = v[0];
      }
    }
    if (run) close();
  }
  return L;
}
