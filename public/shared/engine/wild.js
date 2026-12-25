// Fauna e mostri in più, sistemati zona per zona senza toccare la mappa; fattorie fuori dalle città; bottini di mappe e cariche.
import { hash2, MAP_W, OVER_W, cheb, rnd, chance, clamp } from '../const.js';
import { MOBS } from '../mobs.js';
import { G, CITIES, isWater } from '../map.js';

// terreno -> [creatura, quante, probabilità che la zona la ospiti]
const LAND = {
  [G.GRASS]: [
    ['rabbit', 3, 0.5],
    ['goat', 2, 0.25],
    ['deer', 2, 0.3],
    ['pig', 2, 0.15],
    ['falcon', 1, 0.2],
    ['harpy', 2, 0.07],
  ],
  [G.FOREST]: [
    ['deer', 3, 0.5],
    ['rabbit', 3, 0.4],
    ['falcon', 1, 0.25],
    ['reaper', 1, 0.16],
    ['dreadspider', 1, 0.05],
    ['gorilla', 1, 0.1],
  ],
  [G.JUNGLE]: [
    ['gorilla', 2, 0.45],
    ['toad', 2, 0.25],
    ['gator', 2, 0.2],
    ['corpser', 1, 0.22],
    ['hivedrone', 4, 0.16],
    ['hivewar', 2, 0.1],
    ['naga', 2, 0.09],
  ],
  [G.SWAMP]: [
    ['gator', 2, 0.5],
    ['toad', 3, 0.5],
    ['corpser', 2, 0.35],
    ['naga', 2, 0.13],
    ['nagamage', 1, 0.07],
    ['poisonele', 1, 0.03],
  ],
  [G.DESERT]: [
    ['scorpion', 2, 0.5],
    ['hivedrone', 5, 0.2],
    ['hivewar', 2, 0.14],
    ['hivequeen', 1, 0.03],
    ['lavasnake', 2, 0.15],
    ['cyclops', 1, 0.08],
  ],
  [G.SALT]: [
    ['scorpion', 2, 0.4],
    ['airele', 1, 0.1],
    ['cyclops', 1, 0.08],
  ],
  [G.SNOW]: [
    ['walrus', 2, 0.25],
    ['polar', 1, 0.35],
    ['frostspider', 2, 0.3],
    ['icesnake', 2, 0.3],
    ['frostogre', 1, 0.13],
  ],
  [G.TUNDRA]: [
    ['deer', 2, 0.25],
    ['polar', 1, 0.2],
    ['icesnake', 1, 0.2],
    ['frostspider', 1, 0.15],
    ['harpy', 2, 0.1],
  ],
  [G.ASH]: [
    ['lavalizard', 2, 0.4],
    ['lavasnake', 3, 0.4],
    ['harpy', 2, 0.18],
    ['titan', 1, 0.03],
    ['poisonele', 1, 0.03],
  ],
  [G.JUNK]: [
    ['harpy', 2, 0.2],
    ['cyclops', 1, 0.08],
    ['goat', 2, 0.15],
  ],
  [G.WASTE]: [
    ['goat', 2, 0.2],
    ['rabbit', 2, 0.25],
    ['scorpion', 1, 0.15],
    ['harpy', 2, 0.12],
    ['cyclops', 1, 0.05],
  ],
};
const DEEP = {
  sewer: [
    ['gator', 4],
    ['toad', 3],
  ],
  crypt: [
    ['mummy', 3],
    ['frostspider', 4],
    ['icesnake', 3],
    ['frostogre', 1],
  ],
  hive: [
    ['hivedrone', 8],
    ['hivewar', 4],
    ['hivequeen', 1],
    ['dreadspider', 1],
  ],
  mine: [
    ['scorpion', 3],
    ['lavasnake', 3],
    ['lavalizard', 2],
  ],
  silo: [
    ['elderi', 1],
    ['titan', 1],
    ['bloodele', 1],
  ],
  factory: [
    ['airele', 2],
    ['cyclops', 1],
  ],
  deadnet: [
    ['elderi', 1],
    ['airele', 2],
  ],
  bunker: [
    ['bloodele', 1],
    ['mummy', 2],
  ],
};

// trappole a pavimento: colore, danno per livello, messaggio
const PLATE = {
    gas: [0x7dff5a, 'Una nube tossica sale dalla grata!'],
    shock: [0x40c8ff, 'La piastra ti scarica addosso la corrente!'],
    mine: [0xff7a2a, 'Clic. Era una mina a pressione!'],
    blade: [0xff4a6a, 'Lame a molla scattano dal pavimento!'],
  },
  KIND = Object.keys(PLATE),
  key = (x, y) => y * MAP_W + x;
const M = {
  // una decina per piano, sempre negli stessi posti, lontano dalle scale
  initPlates() {
    this.plates = new Map();
    this.map.levels.forEach((l, i) => {
      let n = 0;
      for (let k = 0; k < 400 && n < 9 + l.lv * 2; k++) {
        const x = l.x + 2 + Math.floor(hash2(k, i, 811) * (l.w - 4)),
          y = l.y + 2 + Math.floor(hash2(k, i, 977) * (l.h - 4));
        if (
          this.map.blocked(x, y) ||
          this.map.s(x, y) ||
          this.map.tele.has(key(x, y)) ||
          this.plates.has(key(x, y)) ||
          [l.up, l.down].some((p) => p && cheb(p[0], p[1], x, y) < 7)
        )
          continue;
        const pk = KIND[Math.floor(hash2(k, i, 433) * 4)],
          it = this.item('ftrap', { ns: 1, nd: 1, fix: 1, pk, pl_: l.lv + 1, h: PLATE[pk][0] });
        this.ground(it, x, y);
        this.plates.set(key(x, y), it);
        n++;
      }
    });
  },
  stepPlate(m, it) {
    if (it.off > this.now || m.gm || m.dead || (m.mount && this.limbo.get(m.mount)?.veh)) return;
    it.off = this.now + 6000;
    const lv = it.pl_,
      k = it.pk,
      at = { x: it.x, y: it.y };
    this.sys(m, PLATE[k][1], '#ff5a7a');
    this.snd(it, 'trap');
    this.check(m, 'detect', 20 * lv, 20 * lv + 60);
    if (k === 'gas') {
      this.fx('gas', at);
      this.snd(it, 'gas');
      this.poisonMob(m, clamp(lv, 1, 4), m);
    } else if (k === 'shock') {
      this.fx('emp', at);
      this.snd(it, 'zap');
      this.damage(m, rnd(4, 9) + lv * 4, m, 'trap');
    } else if (k === 'mine') {
      this.fx('boom', at);
      this.snd(it, 'boom');
      this.damage(m, rnd(8, 14) + lv * 6, m, 'trap');
    } else this.damage(m, rnd(6, 12) + lv * 5, m, 'trap');
  },
  // disinnescare una piastra: resta spenta per dieci minuti
  calmPlate(m, it) {
    if (cheb(m.x, m.y, it.x, it.y) > 2) return this.sys(m, 'È troppo lontano.');
    if (it.off > this.now + 6000) return this.sys(m, 'È già spenta.');
    m.nextSkill = this.now + 5000;
    this.anim(m, 'lock', 1500);
    this.snd(m, 'lockpick');
    this.after(1600, () => {
      if (m.dead) return;
      const d = it.pl_ * 18;
      if (this.check(m, 'disarm', d - 25, d + 30)) {
        it.off = this.now + 600000;
        it.h = 0x3a3a48;
        this.itemChanged(it);
        this.snd(m, 'unlock');
        this.sys(m, 'La piastra si spegne.', '#7dff5a');
        this.after(600000, () => {
          it.h = PLATE[it.pk][0];
          this.itemChanged(it);
        });
      } else if (chance(0.3)) {
        this.sys(m, 'Hai tagliato il filo sbagliato!', '#ff5a7a');
        it.off = 0;
        this.stepPlate(m, it);
      } else this.sys(m, 'Non riesci a disinnescarla.');
    });
  },
  initWild() {
    const add = (Z, t, n, x, y, w, h, o = {}) => {
      const d = { t, n, x, y, w, h, sec: 120, alive: new Set(), next: 0, ...o };
      Z.defs.push(d);
      this.defs.push(d);
    };
    this.map.zones.forEach((z, i) => {
      const Z = this.zones[i];
      if (z.x >= OVER_W) {
        const l = this.map.levelAt(z.x + (z.w >> 1), z.y + (z.h >> 1));
        for (const [t, n] of DEEP[l?.d.id] || [])
          add(Z, t, n, z.x, z.sy ?? z.y, z.w, z.y + z.h - (z.sy ?? z.y), { dungeon: 1 });
        return;
      }
      const T = {};
      for (let b = 8; b < z.h; b += 16)
        for (let a = 8; a < z.w; a += 16) {
          const g = this.map.g(z.x + a, z.y + b);
          T[g] = (T[g] || 0) + 1;
        }
      const g = Object.keys(LAND).sort((a, b) => (T[b] || 0) - (T[a] || 0))[0];
      if (!T[g]) return;
      const far = Math.min(
        ...CITIES.filter((c) => c.guard).map((c) =>
          Math.max(c.x - z.x - z.w, z.x - c.x - c.w, c.y - z.y - z.h, z.y - c.y - c.h, 0),
        ),
      ); // vicino alle città protette solo ciò che un novellino può reggere
      LAND[g].forEach(([t, n, p], k) => {
        if (hash2(z.x, z.y, 400 + k) < p && (MOBS[t].hits?.[1] || 0) <= 60 + far * 1.2)
          add(Z, t, n, z.x, z.y, z.w, z.h);
      });
    });
    this.initPlates();
    // fattorie: un prato libero a poca distanza da ogni città
    this.farms = [];
    for (const c of CITIES) {
      let f = null;
      for (let r = 14; r < 60 && !f; r += 4)
        for (let k = 0; k < 24 && !f; k++) {
          const a = (k / 24) * 6.283 + c.id,
            x = Math.round(c.cx + Math.cos(a) * (c.w / 2 + r)),
            y = Math.round(c.cy + Math.sin(a) * (c.h / 2 + r));
          let ok = true;
          for (let b = -6; b <= 6 && ok; b += 2)
            for (let q = -8; q <= 8; q += 2) {
              const X = x + q,
                Y = y + b;
              if (
                this.map.blocked(X, Y) ||
                isWater(this.map.g(X, Y)) ||
                this.map.cityAt(X, Y) ||
                [G.ASPHALT, G.LINE_V, G.LINE_H].includes(this.map.g(X, Y))
              ) {
                ok = false;
                break;
              }
            }
          if (ok) f = [x, y];
        }
      if (!f) continue;
      const F = { x: f[0], y: f[1], city: c.id, crop: ['cotton', 'wheat', 'veg'][c.id % 3] };
      this.farms.push(F);
      const Z = this.zones.find(
        (z, i) => i >= this.map.surface0 && f[0] >= z.x && f[1] >= z.y && f[0] < z.x + z.w && f[1] < z.y + z.h,
      );
      if (Z)
        for (const [t, n] of [
          ['sheep', 4],
          ['cow', 2],
          ['chicken', 4],
          ['pig', 2],
        ])
          add(Z, t, n, f[0] - 8, f[1] - 6, 17, 13, { sec: 90 });
    }
  },
  // i campi delle fattorie sono di tutti: chi passa raccoglie
  farmTick() {
    for (const F of this.farms || []) {
      let near = false;
      for (const s of this.sessions) if (s.mob && cheb(s.mob.x, s.mob.y, F.x, F.y) < 40) near = true;
      if (!near) continue;
      let n = 0;
      for (const it of this.itemsNear(F.x, F.y, 10)) if (it.t === 'crop' && !it.who) n++;
      const first = !F.on;
      F.on = 1;
      for (let k = n; k < (first ? 18 : Math.min(18, n + 1)); k++) {
        const x = F.x - 7 + ((k * 2) % 14),
          y = F.y - 4 + Math.floor(k / 7) * 2;
        let bad = this.tileBlocked(x, y);
        for (const it of this.itemsNear(x, y, 0)) if (it.t === 'crop') bad = true;
        if (bad) continue;
        const it = this.item('crop', {
          ns: 1,
          nd: 1,
          crop: F.crop,
          at: 0,
          up: 1,
          stg: 2,
          nm: `${{ cotton: 'cotone', wheat: 'grano', veg: 'verdure' }[F.crop]}: maturo`,
          h: { cotton: 0xe8f0e0, wheat: 0xffd86a, veg: 0x6ad84a }[F.crop],
        });
        this.ground(it, x, y);
      }
    }
  },
};
export default (W) => {
  Object.assign(W.prototype, M);
  const P = W.prototype,
    { fillLoot, randomLoot, stepped } = P;
  P.stepped = function st(m, run) {
    stepped.call(this, m, run);
    if (!m.pl || m.x < OVER_W || !this.plates) return;
    const it = this.plates.get(key(m.x, m.y));
    if (it) this.stepPlate(m, it);
  };
  W.everySlow('fattorie', (w) => w.farmTick());
  P.randomLoot = function rl(lv) {
    return lv > 1 && chance(0.035 + lv * 0.012) ? this.charged(clamp(lv, 1, 5)) : randomLoot.call(this, lv);
  };
  P.fillLoot = function fl(m, c) {
    fillLoot.call(this, m, c);
    const T = MOBS[m.tp],
      L = T.loot || 0;
    if (L > 1 && chance(0.012 * L)) this.putIn(this.tmapItem(clamp(rnd(L - 2, L - 1), 1, 5)), c);
    if (T.swim && chance(0.3)) this.putIn(chance(0.7) ? this.sosItem() : this.tmapItem(rnd(1, 3)), c);
  };
};
