// Popolamento a zone: creature e materiali esistono solo dove c'è qualcuno nei paraggi.
// Così un continente intero costa quanto le poche zone attorno ai giocatori.
import { cheb, rnd, chance, OVER_W } from '../const.js';
import { MOBS } from '../mobs.js';
import { G, GBLOCK } from '../map.js';
import { ZONE } from '../terrain.js';

const WAKE = 56; // distanza a cui una zona si sveglia: ben oltre lo schermo
const SLEEP_MS = 4 * 60000; // dopo quanto si addormenta quando non c'è più nessuno
const HERB_GROUND = new Set([
  G.GRASS,
  G.WASTE,
  G.ASH,
  G.SWAMP,
  G.FOREST,
  G.JUNGLE,
  G.SNOW,
  G.TUNDRA,
  G.DESERT,
  G.SALT,
  G.JUNK,
  G.SAND,
]);

const M = {
  initSpawns() {
    this.defs = [];
    this.idefs = [];
    this.live = new Set();
    this.zones = this.map.zones.map((z) => {
      const Z = { x: z.x, y: z.y, w: z.w, h: z.h, on: 0, seen: 0, defs: [], idefs: [] },
        sy = z.sy ?? z.y;
      const add = (t, n, x, y, w, h) => {
        const d = { t, n, x, y, w, h, sec: z.sec, dungeon: z.dungeon, alive: new Set(), next: 0 };
        Z.defs.push(d);
        this.defs.push(d);
      };
      for (const [t, n] of z.mobs) add(t, n, z.x, sy, z.w, z.y + z.h - sy);
      for (const c of z.camps || []) for (const [t, n] of c.mobs) add(t, n, c.x - 7, c.y - 7, 15, 15);
      for (const [t, n, amt] of z.items) {
        const d = { t, n, amt, x: z.x, y: z.y, w: z.w, h: z.h, ids: new Set() };
        Z.idefs.push(d);
        this.idefs.push(d);
      }
      return Z;
    });
    for (const c of this.map.chests) this.spawnChest(c);
  },
  // Sveglia le zone intorno a un punto; quelle nuove si popolano subito, fuori dallo schermo.
  wakeAt(x, y) {
    if (x >= OVER_W) {
      for (let i = 0; i < this.map.surface0; i++) {
        const z = this.zones[i];
        if (x >= z.x - 4 && y >= z.y - 4 && x < z.x + z.w + 4 && y < z.y + z.h + 4) this.wake(z);
      }
      return;
    }
    const nx = this.map.zw,
      g = this.map.zgrid;
    for (let j = Math.max(0, Math.floor((y - WAKE) / ZONE)); j <= Math.floor((y + WAKE) / ZONE); j++)
      for (
        let i = Math.max(0, Math.floor((x - WAKE) / ZONE));
        i <= Math.min(nx - 1, Math.floor((x + WAKE) / ZONE));
        i++
      ) {
        const k = g[j * nx + i];
        if (k >= 0) this.wake(this.zones[k]);
      }
  },
  wake(z) {
    z.seen = this.now;
    if (z.on) return;
    z.on = 1;
    this.live.add(z);
    for (const s of z.defs) {
      s.next = this.now + s.sec * 1000;
      for (let i = s.alive.size; i < s.n; i++) this.spawnOne(s);
    }
    for (const s of z.idefs) for (let i = s.ids.size; i < s.n; i++) this.spawnItem(s);
  },
  sleep(z) {
    for (const s of z.defs)
      for (const id of [...s.alive]) {
        const m = this.mobs.get(id);
        if (!m || m.owner || m.tamed) {
          s.alive.delete(id);
          continue;
        }
        if (this.active.has(id)) return;
      } // qualcuno le sta ancora guardando
    for (const s of z.defs) {
      for (const id of s.alive) {
        const m = this.mobs.get(id);
        if (m) this.deleteMob(m);
      }
      s.alive.clear();
    }
    for (const s of z.idefs) {
      for (const id of s.ids) {
        const it = this.items.get(id);
        if (it && !it.c) this.del(it);
      }
      s.ids.clear();
    }
    z.on = 0;
    this.live.delete(z);
  },
  spawnOne(s) {
    const T = MOBS[s.t],
      animal = T.ai === 'animal',
      bold = !animal || T.aggro;
    for (let k = 0; k < 24; k++) {
      const x = rnd(s.x, s.x + s.w - 1),
        y = rnd(s.y, s.y + s.h - 1),
        g = this.map.g(x, y);
      if (g === G.SHALLOW || g === G.BRIDGE || this.tileBlocked(x, y)) continue;
      if (this.map.b(x, y) || this.map.houseAt(x, y)) continue;
      const c = this.map.cityAt(x, y);
      if (c && c.guard && bold) continue;
      if (!s.dungeon && bold && T.fame >= 400 && this.nearTown(x, y, 14)) continue;
      if (this.occupied({}, x, y)) continue;
      let close = false;
      for (const q of this.sessions) if (q.mob && cheb(q.mob.x, q.mob.y, x, y) < 14) close = true;
      if (close) continue;
      const m = this.spawnMob(s.t, x, y, { spawn: s });
      s.alive.add(m.id);
      return m;
    }
    return null;
  },
  spawnItem(s) {
    for (let k = 0; k < 14; k++) {
      const x = rnd(s.x, s.x + s.w - 1),
        y = rnd(s.y, s.y + s.h - 1),
        g = this.map.g(x, y);
      if (GBLOCK[g] || !HERB_GROUND.has(g) || this.map.s(x, y) || this.tileBlocked(x, y) || this.map.houseAt(x, y))
        continue;
      const it = this.item(s.t, { n: rnd(1, s.amt), ns: 1, nd: 1 });
      this.ground(it, x, y);
      s.ids.add(it.id);
      return;
    }
  },
  spawnTick() {
    for (const z of [...this.live]) {
      if (this.now - z.seen > SLEEP_MS) {
        this.sleep(z);
        if (!z.on) continue;
      }
      for (const s of z.defs) {
        for (const id of s.alive) {
          const m = this.mobs.get(id);
          if (!m || m.owner) s.alive.delete(id);
        }
        if (s.alive.size < s.n && this.now >= s.next) {
          s.next = this.now + (s.sec * 1000) / Math.max(1, s.n / 3);
          if (s.primed) this.spawnOne(s);
          s.primed = 1;
        }
      }
      for (const s of z.idefs) {
        for (const id of s.ids) {
          const it = this.items.get(id);
          if (!it || it.c) {
            s.ids.delete(id);
            if (it) {
              it.nd = 0;
              it.ns = 0;
            }
          }
        }
        if (s.ids.size < s.n && chance(0.06)) this.spawnItem(s);
      }
    }
  },
};
export default (W) => Object.assign(W.prototype, M);
