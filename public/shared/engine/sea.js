// Mare e mappe: pesca al largo, capsule di soccorso, mostri marini, cartografia, tesori sepolti, strumenti di navigazione.
import { MAP_W, MAP_H, DX, DY, OVER_W, DAY_MS, dist, cheb, rnd, chance, pick, clamp } from '../const.js';
import { MOBS } from '../mobs.js';
import { G, isWater } from '../map.js';
import { VEH } from '../vehicles.js';
import { USE } from './actions.js';

const DIRN = ['nord', 'nordest', 'est', 'sudest', 'sud', 'sudovest', 'ovest', 'nordovest'],
  LV = ['', 'elementare', 'semplice', 'complessa', 'militare', 'quantistica'],
  DECODE = [0, 0, 27, 51, 71, 86];
// chi difende un forziere, livello per livello
const GUARDS = [
  [],
  ['headless', 'zombie', 'skeleton'],
  ['orc', 'ratman', 'gargoyle', 'hivedrone'],
  ['ettin', 'orccap', 'hivewar', 'harpy', 'scorpion'],
  ['lich', 'fireele', 'naga', 'dreadspider', 'cyclops'],
  ['lichlord', 'daemon', 'titan', 'poisonele', 'nagamage'],
];
// coordinate: gradi e primi dal centro di Cromia, come sul sestante
export function coords(x, y) {
  const f = (v, a, b) => {
    const q = Math.abs(v) * 0.05,
      d = Math.floor(q);
    return `${d}° ${String(Math.floor((q - d) * 60)).padStart(2, '0')}′ ${v < 0 ? a : b}`;
  };
  return `${f(y - 1132, 'N', 'S')}, ${f(x - 1836, 'O', 'E')}`;
}
export const toward = (a, b) => {
  const dx = b[0] - a[0],
    dy = b[1] - a[1];
  return DIRN[(Math.round((Math.atan2(dy, dx) * 4) / Math.PI) + 10) % 8];
};
const mapEl = (x, y, r, pins, me) => ({ k: 'map', x, y, r, pins, me: me ? 1 : 0 });

const M = {
  atSea(m) {
    return !!VEH[m.mountT]?.water && !!m.mount;
  },
  offshore(x, y) {
    return this.map.g(x, y) === G.DEEP;
  },
  // punto a caso in mare aperto (o su terra libera, lontano dalle città)
  seaSpot() {
    for (let i = 0; i < 4000; i++) {
      const x = rnd(40, OVER_W - 40),
        y = rnd(40, MAP_H - 40);
      if (this.offshore(x, y)) return [x, y];
    }
    return null;
  },
  landSpot() {
    const bad = (x, y) =>
      this.map.blocked(x, y) || isWater(this.map.g(x, y)) || this.map.b(x, y) || this.map.houseAt(x, y);
    for (let i = 0; i < 6000; i++) {
      const x = rnd(60, OVER_W - 60),
        y = rnd(60, MAP_H - 60);
      if (
        this.map.g(x, y) &&
        !bad(x, y) &&
        !this.map.cityAt(x, y) &&
        ![-2, 2].some((d) => bad(x + d, y) || bad(x, y + d))
      )
        return [x, y];
    }
    return null;
  },
  tmapItem(lv) {
    const p = this.landSpot() || [1330, 800];
    return this.item('tmap', { lv: clamp(lv, 1, 5), tx: p[0], ty: p[1] });
  },
  sosItem() {
    const p = this.seaSpot() || [650, 1300];
    return this.item('sosbottle', { lv: rnd(1, 4), tx: p[0], ty: p[1] });
  },

  // --- Pesca al largo ------------------------------------------------------------------------------------------------
  // true se la lenza ha tirato su qualcosa di diverso da un pesce
  seaCatch(m, r) {
    const sk = this.skill(m, 'fishing'),
      far = this.atSea(m) && this.offshore(r.x, r.y),
      p = this.pack(m);
    const sos = p && [...this.deep(p)].find((i) => i.t === 'sos' && cheb(m.x, m.y, i.tx, i.ty) <= 40);
    if (sos && this.atSea(m) && chance(0.4)) {
      this.del(sos);
      const c = this.fillTreasure(this.item('crate', { nm: 'cassa recuperata dal relitto' }), sos.lv, 0.8);
      this.stowCatch(m, c);
      this.sys(m, 'La lenza si tende fino al limite: è la cassa del relitto!', '#40f0ff');
      this.snd(m, 'splash');
      this.surface(m, chance(0.3 + sos.lv * 0.1) ? 'deepserpent' : 'seaserpent', m.x, m.y, 1);
      return true;
    }
    if (!far) return false;
    if (sk > 35 && chance(0.03)) {
      this.giveItem(m, this.sosItem());
      this.sys(m, 'Hai pescato una capsula di soccorso ancora sigillata!', '#40f0ff');
      return true;
    }
    if (sk > 50 && chance(0.012)) {
      this.giveItem(m, this.tmapItem(chance(0.3) ? 2 : 1));
      this.sys(m, 'Incastrata nell’amo c’è una mappa cifrata.', '#40f0ff');
      return true;
    }
    if (chance(0.02 + sk / 5000)) {
      this.sys(m, 'Qualcosa di enorme segue la lenza…', '#ff5a7a');
      this.surface(m, chance(0.12) ? 'deepserpent' : 'seaserpent', r.x, r.y, 1);
      return true;
    }
    if (chance(0.3)) {
      this.give(m, 'fish', 2);
      this.sys(m, 'Al largo abboccano meglio: due pesci in un colpo.');
      return true;
    }
    return false;
  },
  stowCatch(m, c) {
    const b = this.limbo.get(m.mount),
      h = b?.equip?.pack && this.items.get(b.equip.pack);
    if (h && h.items.length < 100) {
      this.putIn(c, h);
      this.sys(m, 'La sistemi nella stiva.');
    } else this.giveItem(m, c);
  },
  surface(m, tp, x, y, mad) {
    for (let i = 0; i < 40; i++) {
      const a = (x + rnd(-3 - i / 6, 3 + i / 6)) | 0,
        b = (y + rnd(-3 - i / 6, 3 + i / 6)) | 0;
      if (!isWater(this.map.g(a, b)) || this.map.s(a, b) || this.occupied({}, a, b) || cheb(a, b, m.x, m.y) < 2)
        continue;
      const o = this.spawnMob(tp, a, b, { sea: 1 });
      this.fx('splash', { x: a, y: b });
      this.snd(o, 'splash');
      if (mad) {
        o.combatant = m.id;
        this.active.add(o.id);
      }
      return o;
    }
    return null;
  },
  seaTick() {
    this.seaL = (this.seaL || []).filter((id) => {
      const o = this.mobs.get(id);
      if (!o) return false;
      for (const s of this.sessions) if (s.mob && cheb(s.mob.x, s.mob.y, o.x, o.y) < 46) return true;
      this.deleteMob(o);
      return false;
    });
    for (const s of this.sessions) {
      const m = s.mob;
      if (!m || m.dead || m.x >= OVER_W) continue;
      if (
        !this.atSea(m) &&
        !(
          isWater(this.map.g(m.x + 8, m.y)) ||
          isWater(this.map.g(m.x - 8, m.y)) ||
          isWater(this.map.g(m.x, m.y + 8)) ||
          isWater(this.map.g(m.x, m.y - 8))
        )
      )
        continue;
      let n = 0;
      for (const o of this.mobsNear(m.x, m.y, 34)) if (o.swim) n++;
      if (n >= (this.atSea(m) ? 4 : 2) || !chance(0.4)) continue;
      const an = Math.random() * 6.283,
        d = rnd(17, 23),
        x = Math.round(m.x + Math.cos(an) * d),
        y = Math.round(m.y + Math.sin(an) * d);
      if (!isWater(this.map.g(x, y)) || this.map.g(x, y) === G.SHALLOW) continue;
      const deep = this.offshore(x, y),
        r = Math.random(),
        tp =
          !deep || !this.atSea(m) || r < 0.4
            ? 'dolphin'
            : r < 0.72
              ? 'seaserpent'
              : r < 0.88
                ? 'seaele'
                : r < 0.96
                  ? 'deepserpent'
                  : 'kraken';
      const o = this.surface(m, tp, x, y);
      if (o) this.seaL.push(o.id);
    }
  },
  // rete a impulsi: si getta al largo e qualcosa risponde
  castNet(m, it) {
    if (!this.atSea(m)) return this.sys(m, 'Va gettata da una barca.');
    this.target(m, { k: 'loc' }, (r) => {
      if (!r || !this.items.has(it.id)) return;
      if (!this.offshore(r.x, r.y)) return this.sys(m, 'Serve il mare aperto.');
      if (cheb(m.x, m.y, r.x, r.y) > 8) return this.sys(m, 'È troppo lontano.');
      this.del(it);
      this.anim(m, 'throw', 700);
      this.fx('splash', { x: r.x, y: r.y });
      this.snd(r, 'splash');
      this.fx('scan', { x: r.x, y: r.y });
      this.after(2600, () => {
        this.snd(r, 'quake');
        const n = rnd(2, 4);
        for (let i = 0; i < n; i++)
          this.after(i * 600, () =>
            this.surface(
              m,
              chance(0.12) ? 'kraken' : pick(['seaserpent', 'seaserpent', 'seaele', 'deepserpent']),
              r.x,
              r.y,
              1,
            ),
          );
        this.sys(m, 'Il mare ribolle!', '#ff5a7a');
      });
    });
  },

  // --- Tesori ----------------------------------------------------------------------------------------------------------
  fillTreasure(c, lv, k = 1) {
    this.putIn(this.item('credit', { n: Math.round(rnd(500, 1000) * lv * k) }), c);
    for (let i = 0; i < lv * 2; i++)
      this.putIn(this.item(pick(['gem', 'ruby', 'starsap', 'diamond']), { n: rnd(1, 3) }), c);
    for (let i = 0; i < 2 + lv * 3 * k; i++)
      this.putIn(chance(0.45) ? this.magicItem(clamp(lv + 1, 1, 6)) : this.randomLoot(clamp(lv + 1, 1, 6)), c);
    if (chance(0.5)) this.putIn(this.charged(clamp(lv, 1, 5)), c);
    for (let i = 0; i < lv; i++)
      this.putIn(
        this.item(pick(['silic', 'biogel', 'nanofluid', 'neurotox', 'fibra', 'litio']), { n: rnd(15, 35) }),
        c,
      );
    if (lv > 1 && chance(0.25)) this.putIn(this.item('spnet'), c);
    return c;
  },
  readTmap(m, it) {
    if (it.tx == null) {
      const p = this.landSpot() || [1330, 800];
      it.lv = it.lv || 1;
      it.tx = p[0];
      it.ty = p[1];
    }
    const lv = it.lv;
    if (!it.dec) {
      if (this.skill(m, 'carto') < DECODE[lv])
        return this.sys(m, `Una mappa ${LV[lv]}: la cifratura è oltre la tua Cartografia (serve ${DECODE[lv]}).`);
      this.sys(m, 'Provi a decifrare la mappa…');
      this.anim(m, 'type', 1500);
      this.snd(m, 'type');
      return void this.after(1500, () => {
        if (!this.items.has(it.id) || this.root(it) !== m || it.dec) return;
        if (!this.check(m, 'carto', DECODE[lv] - 10, DECODE[lv] + 40))
          return this.sys(m, 'La cifratura regge. Riprova.', '#ffb03a');
        it.dec = 1;
        it.h = 0x7dff5a;
        it.nm = `mappa del tesoro (${LV[lv]})`;
        this.itemChanged(it);
        this.sys(m, 'Mappa decifrata!', '#40f0ff');
        this.snd(m, 'crafted');
        this.readTmap(m, it);
      });
    }
    const ox = ((it.id * 7) % 60) - 30,
      oy = ((it.id * 13) % 50) - 25;
    this.gump(
      m,
      {
        key: 'tmap',
        ti: 'Mappa del tesoro',
        w: 380,
        el: [
          mapEl(it.tx + ox, it.ty + oy, 90, [[it.tx, it.ty, 0xff3a5a, 'x']], 1),
          {
            k: 'p',
            x: `${coords(it.tx, it.ty)}. ${cheb(m.x, m.y, it.tx, it.ty) > 90 ? `Verso ${toward([m.x, m.y], [it.tx, it.ty])}, a ${cheb(m.x, m.y, it.tx, it.ty)} passi.` : 'Sei nella zona giusta.'}`,
          },
          {
            k: 'btns',
            l: [
              ['dig', 'Scava qui'],
              ['way', 'Segna sulla mappa'],
              ['no', 'Chiudi'],
            ],
          },
        ],
      },
      (b) => {
        if (!this.items.has(it.id)) return;
        if (b === 'way') {
          const s = this.sess(m);
          if (s) this.out(s, { t: 'way', x: it.tx, y: it.ty });
        } else if (b === 'dig') this.dig(m, it);
      },
    );
  },
  dig(m, it) {
    if (m.mount) return this.sys(m, 'Prima devi scendere.');
    if (!this.find(m, 'pickaxe')) return this.sys(m, 'Ti serve un piccone.');
    if (m.busy > this.now) return;
    const lv = it.lv,
      rad = 1 + Math.floor(this.skill(m, 'mining') / 30),
      X = m.x,
      Y = m.y;
    let n = 3;
    if (this.map.levelAt(X, Y) || this.map.cityAt(X, Y)) return this.sys(m, 'Qui non si scava.');
    const go = () => {
      if (m.dead || m.x !== X || m.y !== Y || !this.items.has(it.id) || this.root(it) !== m) return;
      m.busy = this.now + 1700;
      this.near(m.x, m.y, { t: 'an', id: m.id, a: 'mine', d: m.d, ms: 1700, w: 'pickaxe' });
      this.after(900, () => this.snd(m, 'mine'));
      this.after(1700, () => {
        m.busy = 0;
        if (--n > 0) return go();
        if (m.x !== X || m.y !== Y || !this.items.has(it.id)) return;
        const d = cheb(X, Y, it.tx, it.ty);
        if (d > rad) {
          this.check(m, 'mining', 0, 60);
          return this.sys(m, d < 12 ? 'Solo terra smossa. Ma ci sei vicino.' : 'Qui non c’è niente.');
        }
        const p = this.freeNear(X, Y, 2, m);
        if (!p) return;
        this.del(it);
        const c = this.fillTreasure(
          this.item('dugchest', { lk: [0, 36, 56, 72, 84, 92][lv], trap: lv + 1, by_: m.id }),
          lv,
        );
        this.ground(c, p[0], p[1]);
        c.decay = this.now + 30 * 60000;
        (this.decays = this.decays || new Set()).add(c.id);
        this.fx('quake', { x: X, y: Y });
        this.snd(m, 'build');
        this.sys(m, 'Il piccone batte sul metallo: un forziere!', '#ffe14d');
        this.cast({ t: 'news', x: `${m.name} ha dissotterrato un tesoro.` });
        for (let i = 0; i < 2 + lv; i++)
          this.after(500 + i * 400, () => {
            const q = this.freeNear(X, Y, 6);
            if (!q) return;
            const o = this.spawnMob(pick(GUARDS[lv]), q[0], q[1]);
            o.combatant = m.id;
            this.active.add(o.id);
            this.fx('rez', { x: q[0], y: q[1] });
            this.snd(o, 'summon');
            o.home = [q[0], q[1]];
          });
      });
    };
    go();
  },

  // --- Carte e strumenti -----------------------------------------------------------------------------------------------
  crafted(m, it, r) {
    if (it?.t === 'chart') {
      it.cx = m.x;
      it.cy = m.y;
      it.cr = r.r;
      it.pins = [];
      it.nm = `${r.nm.toLowerCase()}`;
      it.lbl = this.map.regionName(m.x, m.y);
      this.itemChanged(it);
    }
  },
  openChart(m, it) {
    const P = it.pins || (it.pins = []),
      inr = Math.max(Math.abs(m.x - it.cx), Math.abs(m.y - it.cy)) <= it.cr;
    this.gump(
      m,
      {
        key: 'chart',
        ti: it.lbl ? `Mappa: ${it.lbl}` : 'Mappa',
        w: 420,
        el: [
          mapEl(
            it.cx,
            it.cy,
            it.cr,
            P.map((q, i) => [q[0], q[1], 0xffe14d, `${i + 1}`]),
            1,
          ),
          {
            k: 'list',
            l: P.map((q, i) => ({
              x: `${i + 1}. ${q[2] || coords(q[0], q[1])}`,
              s: coords(q[0], q[1]),
              b: [
                [`w${i}`, 'Vai'],
                [`d${i}`, 'Togli'],
              ],
            })),
          },
          { k: 'in', id: 'n', x: 'Nome del segno', v: '' },
          {
            k: 'btns',
            l: [
              ['pin', 'Segna dove sono'],
              ['no', 'Chiudi'],
            ],
          },
        ],
      },
      (b, v) => {
        if (!this.items.has(it.id)) return;
        if (b === 'pin') {
          if (!inr) this.sys(m, 'Sei fuori da questa mappa.');
          else if (P.length >= 12) this.sys(m, 'Non c’è più spazio per altri segni.');
          else {
            P.push([m.x, m.y, String(v.n || '').slice(0, 24)]);
            this.snd(m, 'mark');
          }
          this.openChart(m, it);
        } else if (b?.[0] === 'd') {
          P.splice(+b.slice(1), 1);
          this.openChart(m, it);
        } else if (b?.[0] === 'w' && P[+b.slice(1)]) {
          const s = this.sess(m);
          if (s) this.out(s, { t: 'way', x: P[+b.slice(1)][0], y: P[+b.slice(1)][1] });
        }
      },
    );
  },
  openSos(m, it) {
    if (it.tx == null) {
      const p = this.seaSpot() || [650, 1300];
      it.lv = it.lv || 1;
      it.tx = p[0];
      it.ty = p[1];
    }
    this.gump(
      m,
      {
        key: 'sos',
        ti: 'Richiesta di soccorso',
        w: 360,
        el: [
          {
            k: 'note',
            x:
              pick([
                '«…imbarchiamo acqua, il motore è andato. Se qualcuno riceve…»',
                '«Qui il cargo Lucertola. Non sono pirati. Ripeto: NON sono pirati.»',
                '«La stiva è piena e nessuno verrà a prenderla. Peccato, erano bei cristalli.»',
              ]) + `\n${coords(it.tx, it.ty)}`,
          },
          mapEl(it.tx, it.ty, 220, [[it.tx, it.ty, 0xff5a5a, 'x']], 1),
          { k: 'p', x: 'Raggiungi il punto in barca e pesca nei dintorni.' },
          {
            k: 'btns',
            l: [
              ['way', 'Segna sulla mappa'],
              ['no', 'Chiudi'],
            ],
          },
        ],
      },
      (b) => {
        if (b === 'way') {
          const s = this.sess(m);
          if (s) this.out(s, { t: 'way', x: it.tx, y: it.ty });
        }
      },
    );
  },
};
Object.assign(USE, {
  chart: (w, m, it) => (it.cr ? w.openChart(m, it) : w.sys(m, 'È vuota.')),
  tmap: (w, m, it) => w.readTmap(m, it),
  spnet: (w, m, it) => w.castNet(m, it),
  sosopen(w, m, it) {
    const o = w.item('sos', { lv: it.lv || 1, tx: it.tx, ty: it.ty });
    if (!o.tx) {
      const p = w.seaSpot();
      o.tx = p[0];
      o.ty = p[1];
    }
    w.del(it);
    w.giveItem(m, o);
    w.snd(m, 'access');
    w.sys(m, 'Dentro c’è un messaggio registrato.', '#40f0ff');
    w.openSos(m, o);
  },
  sosread: (w, m, it) => w.openSos(m, it),
  sextant(w, m) {
    if (w.map.levelAt(m.x, m.y)) return w.sys(m, 'Quaggiù non arrivano i satelliti.');
    w.sys(m, `Posizione: ${coords(m.x, m.y)}.`, '#7de8ff');
    w.snd(m, 'scan', 4);
  },
  clock(w, m) {
    const p = (((w.now - w.epoch) % DAY_MS) / DAY_MS + 0.6) % 1,
      q = Math.floor(p * 1440);
    w.sys(m, `Sono le ${String(Math.floor(q / 60)).padStart(2, '0')}:${String(q % 60).padStart(2, '0')}.`, '#7de8ff');
  },
  spyglass(w, m) {
    if (w.map.b(m.x, m.y) || w.map.levelAt(m.x, m.y)) return w.sys(m, 'Da qui si vede solo un muro.');
    w.anim(m, 'look', 1600);
    const L = [...w.mobsNear(m.x, m.y, 48)]
      .filter(
        (o) =>
          o !== m &&
          !o.dead &&
          !o.hidden &&
          !o.npc &&
          !o.vendor &&
          o.owner !== m.id &&
          (MOBS[o.tp]?.fame > 900 || o.pl || (o.veh && VEH[o.tp].water)),
      )
      .sort((a, b) => dist(a, m) - dist(b, m))
      .slice(0, 12);
    w.gump(
      m,
      {
        key: 'spy',
        ti: 'Binocolo digitale',
        w: 320,
        el: [
          L.length
            ? {
                k: 'list',
                l: L.map((o) => ({
                  x: w.nameOf(o),
                  s: `a ${dist(o, m)} passi, verso ${toward([m.x, m.y], [o.x, o.y])}`,
                })),
              }
            : { k: 'p', x: 'Orizzonte pulito. Per ora.' },
        ],
      },
      () => {},
    );
  },
});

export default (W) => {
  Object.assign(W.prototype, M);
  const P = W.prototype,
    { passable, wander, spawnMob } = P;
  P.spawnMob = function spawn(tp, x, y, o) {
    return spawnMob.call(this, tp, x, y, MOBS[tp].swim ? { swim: 1, ...o } : o);
  };
  P.passable = function pass(m, x, y, d) {
    if (!m.swim) return passable.call(this, m, x, y, d);
    const a = x + DX[d],
      b = y + DY[d];
    return (
      isWater(this.map.g(a, b)) &&
      this.map.g(a, b) !== G.SHALLOW &&
      !this.map.s(a, b) &&
      !this.blkTiles.has(b * MAP_W + a)
    );
  };
  W.everySlow('mare', (w) => w.seaTick());
  P.wander = function wan(m, r) {
    if (!m.swim) return wander.call(this, m, r);
    const n = this.now;
    m.pace = rnd(420, 700);
    m.nextMove = n + m.pace;
    if (chance(0.15)) m.d = (m.d + pick([1, 7])) & 7;
    const h = m.home;
    if (h && cheb(m.x, m.y, h[0], h[1]) > 14) return void this.toward(m, h[0], h[1], 4);
    for (const k of [0, 1, 7, 2, 6]) if (this.mstep(m, (m.d + k) & 7)) return;
  };
};
