// Guida, vista dal client: previsione dei passi, sterzata, inerzia, fari, polvere, cruscotto, motore e autoradio.
import { DX, DY, MAP_W } from '../shared/const.js';
import { G } from '../shared/map.js';
import { VEH, vehBody, vehFits, vehPace } from '../shared/vehicles.js';
import { slide } from './motion.js';
import { store } from './store.js';

const key = (x, y) => y * MAP_W + x,
  { min, max, abs, sin, cos, hypot, PI, random } = Math;
export const vehOf = (m) => (m?.f & 8 && m.mt?.r === 'veh' ? VEH[m.mt.v] : null);
export const RADIO = [
  ['Radio Magenta 88.6', 'wild'],
  ['Ultima Fermata 91.2', 'cityn'],
  ['Onda Corta 94.5', 'coast'],
  ['Miraggio 97.0', 'oasis'],
  ['Altoforno 101.9', 'forge'],
  ['Happy Hour 104.4', 'bar'],
  ['Dorsale 107.7', 'peak'],
];
const DUST = {
  [G.SNOW]: 0xe8f2ff,
  [G.DESERT]: 0xd8b27c,
  [G.SAND]: 0xc8ae84,
  [G.SALT]: 0xe8e0dc,
  [G.WASTE]: 0x8a6e56,
  [G.ASH]: 0x6a6272,
  [G.JUNK]: 0x7a6a60,
  [G.TUNDRA]: 0x8a8478,
  [G.GRASS]: 0x6a7a4a,
  [G.FOREST]: 0x5a5a42,
  [G.JUNGLE]: 0x5a6a42,
  [G.SWAMP]: 0x5a6a4a,
};

export const DRIVE = {
  // caselle occupate dai mezzi fermi
  vehTile(x, y) {
    const f = this.r.frame;
    if (this.vtF !== f) {
      this.vtF = f;
      const S = (this.vtS = new Set()),
        now = performance.now();
      for (const m of this.mobs.values())
        if (m.b.r === 'veh' && !(now - (m.lastMv || -1e9) < 420))
          for (const [a, b] of vehBody(VEH[m.b.v], m.x, m.y, m.d)) S.add(key(a, b));
    }
    return this.vtS.has(key(x, y));
  },
  drive(now, V) {
    const me = this.me,
      S = this.vg || (this.vg = { g: 0 });
    if (this.pend > 14 || this.st.para > 0) return;
    const W = this.wish(),
      solid = (a, b) => this.map.blocked(a, b) || !!this.solidItem(a, b) || this.vehTile(a, b),
      fit = (d, rev) =>
        vehFits(V, this.map, solid, me.x + DX[rev ? (d + 4) & 7 : d], me.y + DY[rev ? (d + 4) & 7 : d], d, rev, [
          me.x,
          me.y,
        ]);
    if (now - this.nextStep > 140) this.nextStep = now;
    for (let n = 0; n < 4 && now >= this.nextStep; n++) {
      let d = me.d,
        rev = 0,
        slow = false;
      if (now - (S.t || 0) > 260) S.g = 0;
      if (!W) {
        this.rev = 0;
        if (S.g > V.up * 0.3 && this.coast > 0 && fit(d, 0)) {
          this.coast--;
          slow = true;
        } else {
          S.g = 0;
          return;
        }
      } // senza gas si va avanti ancora un poco
      else {
        this.coast = Math.ceil(S.g / 3.4);
        slow = !W.run;
        const e = ((W.d - me.d + 12) % 8) - 4,
          a = abs(e),
          two = !V.cab && !V.trunk && S.g < V.up * 0.4 ? 2 : 1;
        if (a < 3) this.rev = 0;
        else if (a === 4 && !this.rev && (!W.run || (S.g < 1 && !fit((me.d + 1) & 7, 0) && !fit((me.d + 7) & 7, 0))))
          this.rev = 1;
        if (this.rev) {
          d = (W.d + 4) & 7;
          const t = ((d - me.d + 12) % 8) - 4;
          d = (me.d + Math.sign(t) * min(1, abs(t)) + 8) & 7;
          rev = 1;
          if (!fit(d, 1)) {
            d = me.d;
            if (!fit(d, 1)) {
              S.g = 0;
              this.nextStep = now + 90;
              return;
            }
          }
        } else {
          const s = e === -4 ? this.uSide || (this.uSide = fit((me.d + 1) & 7, 0) ? 1 : -1) : Math.sign(e);
          if (a < 4) this.uSide = 0;
          const st = min(a, two),
            C = [me.d + s * st];
          if (st === 2) C.push(me.d + s);
          if (a === 0) C.push(me.d + 1, me.d - 1);
          else C.push(me.d);
          const g = C.map((q) => (q + 8) & 7).find((q) => fit(q, 0));
          if (g === undefined) {
            const k = S.g / V.up;
            if (k > 0.55 && now > (this.crT || 0)) {
              this.crT = now + 900;
              this.r.shake = max(this.r.shake, 8 * k);
              this.send({ t: 'walk', d: me.d, r: 1, s: ++this.seq });
              this.pend++;
              S.g = 0;
              this.nextStep = now + 260;
              return;
            }
            S.g = 0;
            if (a >= 2 && fit(me.d, 1)) {
              d = me.d;
              rev = 1;
            } else {
              this.nextStep = now + 90;
              return;
            }
          } else d = g;
        }
      }
      if (d !== me.d && S.g > V.up * 0.75 && now > (this.skT || 0) && !V.water && !V.fly) {
        this.skT = now + 520;
        this.sfx('skid', me.x, me.y, { v: 0.5 });
      }
      const md = rev ? (d + 4) & 7 : d,
        g0 = this.map.g(me.x, me.y),
        ms = vehPace(V, S, this.nextStep, d, g0, { rev, slow, empty: (this.st.vh?.[1] ?? 1) <= 0 });
      me.x += DX[md];
      me.y += DY[md];
      me.d = d;
      me.run = 1;
      this.nextStep += ms;
      slide(me, now, max(40, this.nextStep - now + 14));
      this.pend++;
      this.send({ t: 'walk', d, r: slow ? 0 : 1, b: rev || undefined, s: ++this.seq });
      this.ui.moved();
    }
  },
  // ogni fotogramma: motore, cruscotto, mezzi degli altri
  cockpit(now) {
    const me = this.me,
      V = vehOf(me) || (me.rd ? VEH[this.st?.vh?.[0]] : null),
      v = me.v || 0;
    if (V !== this.dashV) {
      this.dashV = V;
      this.vg = { g: 0 };
      this.nextStep = now + 60;
      this.ui.dash(V, me.rd);
      if (!V) this.sound.engine(null);
      this.music();
    }
    if (V) {
      this.sound.engine(V.snd, v, me.acc || 0, (this.st?.vh?.[1] ?? 1) <= 0);
      this.ui.dashTick(V, v, this.st?.vh);
    }
    if (now > (this.vgT || 0)) {
      this.vgT = now + 170;
      for (const m of this.mobs.values()) {
        if (m === me || m.rd) continue;
        const U = vehOf(m) || (m.b.r === 'veh' && m.moving ? VEH[m.b.v] : null);
        if (U && m.v > 0.5)
          this.sfx('vgo_' + U.snd, m.x, m.y, { v: 0.35 + min(0.65, m.v / 14), r: 0.7 + m.v / 26, gap: 150 });
      }
    }
  },
  tune() {
    const n = (this.radio ?? -1) + 1;
    this.radio = n >= RADIO.length ? null : n;
    store.set('radio', this.radio);
    this.sfx('ui_tick');
    const R = this.radio == null ? null : RADIO[this.radio];
    this.ui.toast(R ? R[0] : 'Radio spenta');
    this.music();
  },
  onAir() {
    return this.radio != null && this.dashV ? RADIO[this.radio][1] : null;
  },
  m_vehs(m) {
    this.vehs = m.l;
  },
  m_tow(m) {
    this.map.tow(m.x, m.y);
  },
  m_untow(m) {
    this.map.untow(m.c);
  },
  m_towl(m) {
    for (const [x, y] of m.l) this.map.tow(x, y);
  },
};

// luci, scie e sporco di un mezzo, guidato o fermo. m.rx, m.ry è il centro
export function drawVehicle(r, m, V, now, on) {
  const a = ((m.vd ?? m.d * 2) * PI) / 8,
    fx = sin(a),
    fy = -cos(a),
    big = V.trunk ? 1 : 0,
    e = V.c && ((m.mt || m.b).c?.[2] ?? V.c[2]),
    F = r.fx,
    v = m.v || 0,
    X = m.rx,
    Y = m.ry;
  r.light(X, Y, big ? 3 : 2.1, e, on ? 0.55 : 0.28, 3, on ? 12 : 0);
  if (!on) return;
  if (v > 0.1 || now % 100 < 200) {
    const n = big ? 2.4 : 1.2,
      k = 0.35 + 0.5 * (r.dark || 0);
    for (const [d, R, i] of [
      [n + 0.6, 1.9, 0.8],
      [n + 2.6, 3, 0.62],
      [n + 5, 3.6, 0.36],
    ])
      r.light(X + fx * d, Y + fy * d, R, V.kind === 'moto' ? 0xe8f4ff : 0xfff4dc, i * k, 0, d < n + 1 ? 10 : 0);
  }
  if (v < 1.2) return;
  const px = X + 0.5,
    py = Y + 0.5,
    back = V.kind === 'auto' ? 1.95 : V.trunk ? 2 : 0.85,
    bx = px - fx * back,
    by = py - fy * back,
    g = r.g.map.g(Math.round(X), Math.round(Y)),
    fast = min(1, v / 14);
  if (now - (m.vfT || 0) < 30) return;
  m.vfT = now;
  const L = m.vfP || (m.vfP = [bx, by]),
    far = hypot(bx - L[0], by - L[1]) > 3;
  if (!far) {
    if (!V.water)
      for (const s of big ? [-0.62, 0.62] : [0])
        F.shots.push({
          k: 'tail',
          a: [bx - fy * s, by + fx * s, V.fly ? 22 : 13],
          b: [L[0] - fy * s, L[1] + fx * s, V.fly ? 22 : 13],
          t: now,
          life: 130 + 190 * fast,
          c: V.kind === 'moto' ? e : 0xff2a4a,
          sd: 0,
        });
    if (V.fly) {
      if (random() < 0.7)
        F.part(
          px + (random() - 0.5) * 1.4,
          py + (random() - 0.5) * 1.4,
          3,
          -fx * 1.4,
          -fy * 1.4,
          2,
          300,
          e,
          1,
          0,
          'glow',
        );
    } else if (V.water) {
      F.wake(m.id, bx, by, -fy, fx, big ? 0.7 : 0.25);
      for (const s of [-1, 1])
        for (let i = 0; i < 1 + fast * 2; i++)
          F.part(
            bx - fy * s * 0.4,
            by + fx * s * 0.4,
            1,
            -fy * s * (0.7 + random()) - fx * 0.6,
            fx * s * (0.7 + random()) - fy * 0.6,
            14 + random() * 26 * fast,
            520,
            random() < 0.4 ? 0xffffff : 0x9ae8f0,
            1,
            70,
          );
    } else {
      const c = DUST[g];
      if (c && random() < 0.4 + fast)
        for (const s of big ? [-0.6, 0.6] : [0])
          F.part(
            bx - fy * s,
            by + fx * s,
            2,
            -fx * 1.2 + (random() - 0.5),
            -fy * 1.2 + (random() - 0.5),
            9 + random() * 16,
            620,
            c,
            big ? 2 : 1,
            10,
          );
      else if (r.g.rain && random() < 0.6)
        F.part(
          bx + (random() - 0.5) * big,
          by + (random() - 0.5) * big,
          1,
          -fx + random() - 0.5,
          -fy + random() - 0.5,
          16,
          280,
          0xa8c8e8,
          1,
          80,
        );
    }
    if (abs(m.turn || 0) > 1.4 && fast > 0.6 && !V.water && !V.fly && !DUST[g])
      for (const s of big ? [-0.62, 0.62] : [0]) {
        F.tire(bx - fy * s, by + fx * s, L[0] - fy * s, L[1] + fx * s);
        if (random() < 0.5) F.part(bx - fy * s, by + fx * s, 3, 0, 0, 10, 700, 0x9a98a8, 2, -4, 'smoke');
      }
  }
  m.vfP = [bx, by];
}
