// Moto, auto e barche: guida, ingombri, ricarica, bagagliaio, passeggeri, garage, pilota automatico, furti.
import { MAP_W, DX, DY, NOTO, VIEW, dist, cheb, rnd, chance, pick, clamp, dirTo, OVER_W } from '../const.js';
import { VEH, SPIN, VEH_IDS, PARKED, vehTiles, vehBody, vehFits, vehPace, vehFloor, vehSteer } from '../vehicles.js';
import { MOBS } from '../mobs.js';
import { isWater } from '../map.js';
import { carColors } from '../carpaint.js';

const key = (x, y) => y * MAP_W + x,
  MAXV = 6,
  LEAVE = 14, // se ci si allontana di tante caselle, si è partiti
  OUCH = [
    'Ehi!',
    'Guarda dove vai!',
    'Ma chi ti ha dato la patente?',
    'Il marciapiede è mio!',
    'Il freno è quello largo!',
  ];
const WINDOW = {
  0: ['lama', 'cometa', 'trottola', 'corvo'],
  1: ['bisonte', 'duna'],
  3: ['mulo', 'corvo'],
  5: ['duna', 'zaffiro'],
  6: ['duna', 'cometa'],
  8: ['vespide', 'trottola'],
  11: ['lama', 'bisonte'],
};
export const veh = (m) => (m.mount ? VEH[m.mountT] : null);

const M = {
  initVehicles() {
    this.towed = new Map();
    for (const d of this.map.npcs.filter((q) => q.v === 'garage')) {
      const b = this.map.buildings[d.b],
        p = this.freeNear(d.x, d.y, 3);
      if (p) this.spawnNpc({ v: 'dealer', x: p[0], y: p[1], city: d.city, w: 1, b: d.b });
      if (!b) continue;
      (WINDOW[d.city] || ['vespide']).forEach((k, i) => {
        const q = this.vehSpot(VEH[k], b.x + b.dx + [6, -6, 9, -9][i], b.y + b.h + 2, 12);
        if (q) this.newVeh(k, q[0], q[1], q[2], { sale: 1, invul: 1, col: VEH[k].c });
      });
    }
  },
  newVeh(k, x, y, d, o = {}) {
    const m = this.spawnMob(k, x, y, { fuel: 100, lockd: 1, ...o, d });
    m.name = VEH[k].n;
    this.mobChanged(m);
    return m;
  },
  vehSolid(x, y) {
    return this.tileBlocked(x, y) || this.map.tele.has(key(x, y)) || !!this.fields.get(key(x, y))?.solid;
  },
  // Da qui si riesce a partire? Si prova con la stessa sterzata del client.
  // 2: basta tenere una direzione; 1: ci vuole qualche manovra; 0: non se ne esce
  vehRoom(V, x, y, d, quick) {
    const solid = (a, b) => this.vehSolid(a, b),
      // [x, y, muso, retromarcia, lato della curva a U]: il passo che farebbe chi tiene la direzione w
      go = ([X, Y, D, r, z], w) => {
        const S = { g: 0, rev: r, side: z },
          k = (e, rev) => (rev ? (e + 4) & 7 : e),
          // senza dire da dove si viene: le eccezioni per chi è incastrato qui non valgono, il posto dev'essere libero davvero
          fit = (e, rev) => vehFits(V, this.map, solid, X + DX[k(e, rev)], Y + DY[k(e, rev)], e, rev),
          q = vehSteer(V, fit, D, { d: w, run: 1 }, S);
        // girarsi sul posto non conta: un mezzo nuovo si consegna dove non serve
        if (!q || q.spin || (q.hit && !q.rev)) return null;
        const m = k(q.d, q.rev);
        return [X + DX[m], Y + DY[m], q.d, S.rev | 0, S.side | 0];
      },
      far = (p) => cheb(p[0], p[1], x, y);
    for (let w = 0; w < 8; w++)
      for (let p = [x, y, d, 0, 0], i = 0; p && i < 40; i++, p = go(p, w)) if (far(p) >= LEAVE) return 2;
    if (quick) return 0;
    const seen = new Set(),
      Q = [[x, y, d, 0, 0]];
    for (let i = 0; i < Q.length && i < 1500; i++)
      for (let w = 0; w < 8; w++) {
        const p = go(Q[i], w),
          k = p && p.join();
        if (!p || seen.has(k)) continue;
        if (far(p) >= LEAVE) return 1;
        seen.add(k);
        Q.push(p);
      }
    return 0;
  },
  // un posto dove sta tutto il mezzo, meglio se su strada e non davanti a una porta. room: quanto dev'essere facile ripartire
  vehSpot(V, x, y, r, o = {}) {
    let best = null,
      bs = -1e9;
    const doors = V.water ? [] : [...this.itemsNear(x, y, r + 4)].filter((i) => i.t === 'door');
    for (let b = -r; b <= r; b++)
      for (let a = -r; a <= r; a++) {
        const X = x + a,
          Y = y + b,
          q = Math.max(Math.abs(a), Math.abs(b));
        if (o.min && q < o.min) continue;
        if (X < 3 || Y < 3 || X >= OVER_W - 3 || (V.water ? !isWater(this.map.g(X, Y)) : this.vehSolid(X, Y))) continue;
        const g = this.map.g(X, Y),
          road = g >= 1 && g <= 3 ? 6 : g === 4 || g === 5 ? 2 : 0;
        if (-q + road <= bs) continue;
        for (const d of V.trunk ? [2, 4, 6, 0] : [2, 4, 3]) {
          const T = [...vehBody(V, X, Y, d), ...(V.trunk ? vehTiles(V, X, Y, d) : [])],
            ok =
              T.every(([i, j]) =>
                V.water
                  ? isWater(this.map.g(i, j)) && !this.map.s(i, j) && !this.blkTiles.has(key(i, j))
                  : !this.vehSolid(i, j) && !this.map.b(i, j) && !this.map.houseAt(i, j) && !isWater(this.map.g(i, j)),
              ) &&
              !doors.some((e) => cheb(e.x, e.y, X, Y) < 4) &&
              !T.some(([i, j]) => this.occupied({}, i, j)) &&
              (!o.room || this.vehRoom(V, X, Y, d, o.room > 1) >= o.room);
          if (ok) {
            const s = -q + road;
            if (s > bs) {
              bs = s;
              best = [X, Y, d];
            }
            break;
          }
        }
      }
    return best;
  },
  vehBlock(o, on) {
    if (on) {
      o.bt = vehBody(VEH[o.tp], o.x, o.y, o.d);
      for (const [x, y] of o.bt) {
        const k = key(x, y);
        this.blkTiles.set(k, (this.blkTiles.get(k) || 0) + 1);
      }
    } else if (o.bt) {
      for (const [x, y] of o.bt) {
        const k = key(x, y),
          n = (this.blkTiles.get(k) || 1) - 1;
        if (n > 0) this.blkTiles.set(k, n);
        else this.blkTiles.delete(k);
      }
      o.bt = null;
    }
  },
  vehKey(o, m) {
    if (o.sale) return false;
    if (!o.vown) return !o.lockd || o.hotBy === m.id;
    if (o.vown === m.id || !o.lockd) return true;
    const p = this.partyOf(m);
    return !!p && p.ids.includes(o.vown);
  },
  myVehs(m) {
    const L = [];
    for (const Q of [this.mobs, this.limbo]) for (const o of Q.values()) if (o.vown === m.id) L.push(o);
    return L;
  },
  sendVehs(m) {
    const s = this.sess(m);
    if (s)
      this.out(s, {
        t: 'vehs',
        l: this.myVehs(m)
          .filter((o) => !o.limbo)
          .map((o) => [o.id, o.tp, o.x, o.y, o.name]),
      });
  },
  // chi guida non può sparare né programmare da un abitacolo chiuso
  inCab(m) {
    return !!(m.ride || veh(m)?.cab);
  },
  carOfM(m) {
    if (m.ride) {
      const d = this.mobs.get(m.ride);
      return d ? this.limbo.get(d.mount) : null;
    }
    return veh(m) ? this.limbo.get(m.mount) : null;
  },
  // sposta un corpo di una casella e lo racconta a chi guarda
  glide(m, x, y, d, run) {
    m.d = d;
    this.place(m, x, y);
    for (const s of this.sessions) {
      const v = s.mob;
      if (!v || v === m) continue;
      const now = cheb(v.x, v.y, x, y) <= VIEW && this.canSee(v, m),
        was = s.known.has(m.id);
      if (was && now) this.out(s, { t: 'mv', id: m.id, x, y, d, r: run ? 1 : 0 });
      else if (was || now) this.showMob(s, m);
    }
  },

  // --- Salire e scendere ---------------------------------------------------------------------------------------------
  useVeh(m, o, go) {
    const V = VEH[o.tp];
    if (o.sale) return this.saleGump(m, o.tp);
    if (dist(m, o) > (V.trunk ? 3 : 2) + (V.water ? 2 : 0)) return this.sys(m, 'È troppo lontano.');
    if (m.war && !this.vehKey(o, m)) return this.attack(m, o);
    if (go) return this.enterVeh(m, o);
    const mine = o.vown === m.id,
      k = this.vehKey(o, m),
      own = o.vown && this.players.get(o.vown);
    if (!k) return this.sys(m, `${V.n}: è di ${own?.name || 'qualcun altro'} ed è chiusa.`);
    const L = [
      ['go', V.kind === 'barca' ? 'Prendi il timone' : V.kind === 'moto' ? 'Sali in sella' : 'Mettiti alla guida'],
    ];
    if (o.equip.pack) L.push(['bag', V.water ? 'Apri la stiva' : 'Apri il bagagliaio']);
    if (mine) L.push(['lock', o.lockd ? 'Lascia aperta a tutti' : 'Chiudi a chiave']);
    if (o.fuel < 95 && this.count(m, 'cell') >= 5) L.push(['cell', 'Ricarica con 5 celle energetiche']);
    if (o.hits < o.maxHits) L.push(['fix', 'Ripara']);
    if (mine && V.water) L.push(['deed', 'Riponi nel contratto']);
    if (mine) L.push(['give', 'Cedi a qualcuno']);
    this.gump(
      m,
      {
        key: 'veh',
        ti: V.n,
        w: 330,
        el: [
          { k: 'veh', b: this.bodyOf(o) },
          {
            k: 'kv',
            l: [
              ['Carica', `${Math.ceil(o.fuel)}%`],
              ['Carrozzeria', `${Math.ceil((o.hits / o.maxHits) * 100)}%`],
              ['Proprietario', mine ? 'tu' : own?.name || (o.hot ? 'rubata' : 'nessuno')],
            ],
          },
          { k: 'menu', l: L },
        ],
      },
      (b) => {
        if (o.gone || dist(m, o) > 5 || m.dead) return;
        if (b === 'go') this.enterVeh(m, o);
        else if (b === 'bag') {
          this.openCont(m, this.items.get(o.equip.pack), `${V.water ? 'Stiva' : 'Bagagliaio'}: ${V.n}`);
          this.snd(m, 'box', 6);
        } else if (b === 'lock') {
          o.lockd = o.lockd ? 0 : 1;
          this.snd(o, 'vlock');
          this.sys(m, o.lockd ? 'Chiusa: entrano solo tu e il tuo gruppo.' : 'Aperta: può usarla chiunque.');
        } else if (b === 'cell') {
          if (this.consume(m, 'cell', 5)) {
            o.fuel = Math.min(100, o.fuel + 12);
            this.snd(o, 'charge');
            this.useVeh(m, o);
          }
        } else if (b === 'fix') this.fixVeh(m, o);
        else if (b === 'deed') this.stowBoat(m, o);
        else if (b === 'give')
          this.target(m, { k: 'mob' }, (r) => {
            const p = r?.m;
            if (!p?.pl || p === m || dist(p, o) > 8) return this.sys(m, 'Indica un giocatore vicino.');
            if (this.myVehs(p).length >= MAXV) return this.sys(m, 'Ha già troppi mezzi.');
            o.vown = p.id;
            this.mobChanged(o);
            this.sendVehs(m);
            this.sendVehs(p);
            this.sys(p, `${m.name} ti ha ceduto: ${V.n}.`, '#5affc0');
            this.sys(m, 'Fatto.');
          });
      },
    );
  },
  fixVeh(m, o) {
    const t = this.find(m, 'tinkertools');
    if (!t) return this.sys(m, 'Ti serve un saldatore.');
    if (this.count(m, 'ingot', 0) < 4 || this.count(m, 'circuit') < 1)
      return this.sys(m, 'Servono 4 lingotti d’acciaio e 1 circuito.');
    if (m.busy > this.now) return;
    m.busy = this.now + 2300;
    m.d = dirTo(m.x, m.y, o.x, o.y);
    this.anim(m, 'craft', 2000);
    this.snd(o, 'solder');
    this.after(2200, () => {
      m.busy = 0;
      if (o.gone || dist(m, o) > 5 || !this.consume(m, 'ingot', 4, 0) || !this.consume(m, 'circuit', 1)) return;
      if (--t.uses <= 0) this.del(t);
      if (this.check(m, 'tinker', -10, 80)) {
        o.hits = Math.min(o.maxHits, o.hits + 25 + this.skill(m, 'tinker'));
        this.hitsChanged(o);
        this.sys(m, 'Raddrizzi, saldi, stringi. Tiene.', '#7de8ff');
      } else this.sys(m, 'Hai stretto la vite sbagliata.');
      if (o.hits < o.maxHits) this.useVeh(m, o);
    });
  },
  enterVeh(m, o) {
    if (m.noMount > this.now) return this.sys(m, 'Sei ancora stordito dalla caduta.');
    const V = VEH[o.tp];
    if (m.dead || m.mount || m.ride) return this.sys(m, 'Prima devi scendere.');
    if (!this.vehKey(o, m)) {
      this.snd(m, 'locked', 5);
      return this.sys(m, 'È chiusa a chiave.');
    }
    if (this.now < (m.para || 0) || m.casting) return;
    if (o.auto) o.auto = 0;
    this.dropHeld(m);
    this.reveal(m);
    m.mount = o.id;
    m.mountT = o.tp;
    m.mountB = this.bodyOf(o);
    m.vg = { g: 0, t: this.now };
    m.vlast = o.id;
    if (V.cab) {
      m.combatant = 0;
      m.war = 0;
    }
    this.toLimbo(o, 'mount');
    this.vehPlace(m, o.x, o.y, o.d);
    this.snd(m, 'vstart_' + V.snd, 18);
    this.sendVehs(m);
    if (o.fuel <= 0) this.sys(m, 'La batteria è a terra. Ci vuole una colonnina, o cinque celle.', '#ffb03a');
  },
  vehPlace(m, x, y, d) {
    m.d = d;
    this.place(m, x, y);
    const s = this.sess(m);
    if (s) {
      this.out(s, { t: 'pos', x, y, d });
      this.refreshView(s);
      this.closeFar(s);
    }
    this.mobChanged(m);
    m.dSt = true;
  },
  rideWith(m, drv) {
    const V = veh(drv),
      c = this.limbo.get(drv.mount),
      p = this.partyOf(m);
    if (!V || !c) return;
    if (m.mount || m.ride) return this.sys(m, 'Prima devi scendere.');
    if (dist(m, drv) > 4) return this.sys(m, 'È troppo lontano.');
    if (!(p && p.ids.includes(drv.id)) && c.lockd) return this.sys(m, 'Può salire solo chi è nel gruppo di chi guida.');
    drv.pass = (drv.pass || []).filter((i) => this.mobs.get(i)?.ride === drv.id);
    if (drv.pass.length + 1 >= V.seat) return this.sys(m, 'Non c’è più posto.');
    m.ride = drv.id;
    drv.pass.push(m.id);
    this.dropHeld(m);
    this.vehPlace(m, drv.x, drv.y, drv.d);
    this.snd(drv, 'vlock');
    this.sys(drv, `${m.name} sale a bordo.`);
  },
  leaveRide(m, x, y) {
    const d = this.mobs.get(m.ride);
    m.ride = 0;
    if (d?.pass) d.pass = d.pass.filter((i) => i !== m.id);
    const w = d && veh(d)?.water,
      p = w ? this.shoreNear(m.x, m.y, 5) : this.freeNear(x ?? m.x, y ?? m.y, 5, m);
    if (w && !p) {
      m.ride = d.id;
      d.pass.push(m.id);
      this.sys(m, 'Intorno c’è solo acqua.');
      return false;
    }
    if (p) this.vehPlace(m, p[0], p[1], m.d);
    return true;
  },
  // terraferma più vicina a chi è in acqua
  shoreNear(x, y, r) {
    for (let k = 1; k <= r; k++) {
      const c = [];
      const st = k > 12 ? 3 : 1;
      for (let i = -k; i <= k; i += st)
        for (const [a, b] of [
          [i, -k],
          [i, k],
          [-k, i],
          [k, i],
        ]) {
          const X = x + a,
            Y = y + b;
          if (
            X > 2 &&
            Y > 2 &&
            X < OVER_W - 2 &&
            !isWater(this.map.g(X, Y)) &&
            !this.tileBlocked(X, Y) &&
            !this.occupied({}, X, Y)
          )
            c.push([X, Y]);
        }
      if (c.length) return pick(c);
    }
    return null;
  },
  exitVeh(m, o = {}) {
    const V = veh(m),
      c = this.limbo.get(m.mount),
      x = m.x,
      y = m.y,
      d = m.d;
    if (!V) return false;
    let p = null;
    if (V.water) {
      p = this.shoreNear(x, y, o.force ? 400 : 5);
      if (!p) {
        this.sys(m, 'Intorno c’è solo acqua: avvicinati a riva.');
        return false;
      }
    }
    m.mount = 0;
    m.mountT = null;
    m.mountB = null;
    if (c) {
      c.d = d;
      c.last = this.now;
      this.fromLimbo(c, x, y);
    }
    const L = m.pass || [];
    m.pass = [];
    if (!p) {
      const [a, b] = [x - DY[d] * -2, y + DX[d] * -2];
      p =
        V.trunk && !this.tileBlocked(a, b) && !this.occupied(m, a, b) && !this.map.b(a, b)
          ? [a, b]
          : this.freeNear(x, y, 5, m) || [x, y];
    }
    this.vehPlace(m, p[0], p[1], d);
    for (const i of L) {
      const q = this.mobs.get(i);
      if (q) {
        q.ride = 0;
        const z = V.water ? this.shoreNear(x, y, 400) : this.freeNear(x, y, 6, q);
        if (z) this.vehPlace(q, z[0], z[1], d);
      }
    }
    if (!o.quiet) this.snd(m, 'vstop_' + V.snd);
    this.sendVehs(m);
    return true;
  },

  // --- Guida ------------------------------------------------------------------------------------------------------------
  vehWalk(m, q, s) {
    const V = veh(m),
      c = this.limbo.get(m.mount),
      d = q.d & 7,
      rev = !!q.b,
      now = this.now,
      rej = () => this.out(s, { t: 'pos', x: m.x, y: m.y, d: m.d, s: q.s });
    if (!c) {
      m.mount = 0;
      return rej();
    }
    if (now < (m.para || 0)) return rej();
    const g = this.map.g(m.x, m.y),
      empty = c.fuel <= 0,
      nx = Math.max(now, m.nextStep || 0);
    if (nx - now > 380) return rej();
    // un ottavo di giro sul posto, per uscire da dove non si passa né avanti né indietro
    if (q.z) {
      if (![1, 7].includes((d - m.d + 8) & 7)) return rej();
      m.nextStep = nx + SPIN * 0.8;
      if (m.vg) m.vg.g = 0;
      this.glide(m, m.x, m.y, d);
      for (const i of m.pass || []) {
        const p = this.mobs.get(i),
          z = p && this.sess(p);
        if (p) p.d = d;
        if (z) this.out(z, { t: 'pos', x: m.x, y: m.y, d, ms: SPIN });
      }
      return this.out(s, { t: 'ok', s: q.s });
    }
    const md = rev ? (d + 4) & 7 : d,
      x = m.x + DX[md],
      y = m.y + DY[md],
      S0 = m.vg || (m.vg = { g: 0 }),
      k = S0.g / V.up;
    if (!vehFits(V, this.map, (a, b) => this.vehSolid(a, b), x, y, d, rev, [m.x, m.y])) {
      if (k > 0.55 && now > (m.crashT || 0)) {
        m.crashT = now + 900;
        this.snd({ x, y }, 'crash', 18);
        this.fx('spark', { x, y });
        this.vehHurt(c, m, V.hp * 0.05 * k * k, null);
      }
      S0.g = 0;
      return rej();
    }
    vehPace(V, S0, now, d, g, { rev, slow: !q.r, empty });
    m.nextStep = nx + vehFloor(V, d, g, empty);
    let stop = false;
    for (const [a, b] of vehTiles(V, x, y, d, rev))
      for (const id of [...this.mSec[this.secOf(a, b)]]) {
        const o = this.mobs.get(id);
        if (
          o &&
          o !== m &&
          o.x === a &&
          o.y === b &&
          !o.dead &&
          !o.gone &&
          o.ride !== m.id &&
          !o.bt &&
          this.ram(m, c, V, o, k, md)
        )
          stop = true;
      }
    if (stop) {
      S0.g = 0;
      return rej();
    }
    this.glide(m, x, y, d, true);
    this.out(s, { t: 'ok', s: q.s });
    const f0 = c.fuel;
    c.fuel = Math.max(0, c.fuel - 100 / V.km);
    if (Math.ceil(f0) !== Math.ceil(c.fuel)) {
      m.dSt = true;
      for (const z of [20, 8, 0])
        if (Math.ceil(f0) > z && Math.ceil(c.fuel) <= z)
          this.sys(
            m,
            z
              ? `Batteria al ${z}%: cerca una colonnina di ricarica.`
              : 'Batteria a terra: si va avanti per inerzia e testardaggine.',
            '#ffb03a',
          );
    }
    this.stepped(m, true);
    for (const i of m.pass || []) {
      const p = this.mobs.get(i);
      if (p) {
        p.d = d;
        this.place(p, x, y);
        const z = this.sess(p);
        if (z) {
          this.out(z, { t: 'pos', x, y, d, ms: m.nextStep - now });
          this.refreshView(z);
          this.regionCheck(p, z);
        }
      }
    }
    if (c.hot && now > (m.hotC || 0)) {
      m.hotC = now + 3000;
      this.hotSeen(m);
    }
  },
  // qualcuno davanti al cofano. true: ci si ferma
  ram(m, c, V, o, k, d) {
    const shove = () => {
      for (const q of [2, -2, 1, -1, 3, -3])
        for (const n of [1, 2]) {
          const a = o.x + DX[(d + q) & 7] * n,
            b = o.y + DY[(d + q) & 7] * n;
          if (!this.tileBlocked(a, b) && !this.occupied(o, a, b) && !this.map.b(a, b) && cheb(a, b, m.x, m.y) > 0) {
            this.glide(o, a, b, o.d, true);
            if (o.pl) {
              const z = this.sess(o);
              if (z) this.out(z, { t: 'pos', x: a, y: b, d: o.d });
            }
            return true;
          }
        }
      return false;
    };
    if (
      o.npc ||
      o.vendor ||
      o.invul ||
      o.owner === m.id ||
      (o.pl && (this.noto(m, o) === NOTO.INNOCENT || this.noto(m, o) === NOTO.ALLY)) ||
      k < 0.3
    ) {
      const z = shove();
      if (o.npc && k > 0.3) {
        this.anim(o, 'dodge', 500);
        if (chance(0.3)) this.say(o, pick(OUCH));
      }
      return !z && !o.npc;
    }
    if (!this.harmful(m, o, true)) return false;
    const n = V.ram * k * (0.7 + Math.random() * 0.6),
      big = o.maxHits > 180;
    this.snd(o, 'crash', 16);
    this.fx('spark', { x: o.x, y: o.y });
    this.damage(o, n, m, 'melee');
    this.vehHurt(c, m, big ? n * 0.5 : n * 0.12, null);
    m.vg.g *= big ? 0.1 : 0.75;
    if (!o.dead && !o.gone) {
      shove();
      if (!o.pl && !o.combatant) o.combatant = m.id;
    }
    return big && !o.dead;
  },
  horn(m) {
    const c = this.carOfM(m);
    if (!c || this.now < (m.hornT || 0)) return;
    m.hornT = this.now + 700;
    this.snd(m, 'horn_' + VEH[c.tp].snd, 24);
    for (const o of this.mobsNear(m.x, m.y, 7))
      if (o.npc && !o.vendor && !o.dead && chance(0.35)) {
        o.job = null;
        if (chance(0.5)) this.say(o, pick(OUCH));
        else this.anim(o, 'dodge', 500);
      }
  },
  hotSeen(m) {
    if (!this.map.guarded(m.x, m.y) || this.isCrim(m)) return;
    for (const o of this.mobsNear(m.x, m.y, 7))
      if (o.tp === 'guard' && this.sees(o, m) && chance(0.22)) {
        this.say(o, 'Quella targa risulta rubata. Accosti!');
        this.makeCriminal(m);
        return;
      }
  },
  // danni alla carrozzeria mentre qualcuno la guida
  vehHurt(c, m, n, from) {
    if (m?.gm) return;
    c.hits -= Math.max(0, Math.round(n));
    if (m) m.dSt = true;
    if (c.hits > 0) return;
    c.hits = 0;
    if (m) {
      this.exitVeh(m, { force: 1, quiet: 1 });
      this.sys(m, 'Il mezzo cede. Fuori, FUORI!', '#ff5a7a');
    }
    this.kill(c, from || m);
  },
  vehBoom(c) {
    const V = VEH[c.tp],
      o = this.players.get(c.vown);
    this.fx('boom', { x: c.x, y: c.y });
    this.snd(c, 'boom', 24);
    const pk = c.equip.pack && this.items.get(c.equip.pack);
    if (pk?.items.length) {
      const p = V.water ? this.shoreNear(c.x, c.y, 60) : [c.x, c.y],
        b = this.item('crate', { nm: `quello che resta di: ${V.n}` });
      for (const i of [...pk.items]) this.putIn(this.items.get(i), b);
      this.ground(b, p[0], p[1]);
    }
    const X = c.x,
      Y = c.y;
    this.deleteMob(c);
    if (o) {
      (o.vlost = o.vlost || []).push({ k: c.tp, col: c.col });
      if (o.vlost.length > 5) o.vlost.shift();
      this.sys(o, `${V.n}: distrutta. Il concessionario può rimetterla insieme per un quarto del prezzo.`, '#ff5a7a');
      this.sendVehs(o);
    }
    for (const q of [...this.mobsNear(X, Y, 2)])
      if (!q.dead && !q.npc && !q.vendor && !q.veh) this.damage(q, rnd(8, 18), q, 'magic');
  },

  // --- Colonnina, garage, concessionario -----------------------------------------------------------------------------------
  pump(m) {
    let c = this.carOfM(m);
    if (!c)
      for (const o of this.mobsNear(m.x, m.y, 5))
        if (VEH[o.tp] && this.vehKey(o, m) && !VEH[o.tp].water && (!c || dist(m, o) < dist(m, c))) c = o;
    if (!c) return this.sys(m, 'Una colonnina di ricarica. Serve un veicolo da collegare.');
    if (c.fuel > 97) return this.sys(m, 'La batteria è già piena.');
    const p = Math.max(1, Math.ceil((100 - c.fuel) * 0.45));
    if (!this.pay(m, p)) return this.sys(m, `Servono ${p} crediti.`);
    c.fuel = 100;
    m.dSt = true;
    this.snd(m, 'charge', 12);
    this.fx('boost', { x: m.x, y: m.y, id: m.id, w: '100%' });
    this.sys(m, `Batteria piena: ${p} crediti.`, '#5affc0');
  },
  dealerMenu(m, v) {
    v.d = dirTo(v.x, v.y, m.x, m.y);
    const L = [
      ['new', 'Vedi il listino'],
      ['stow', 'Lascia un mezzo in garage'],
      ['get', 'Ritira un mezzo'],
    ];
    if (this.sellVehs(m, v).length) L.push(['sell', 'Vendi un mezzo']);
    if (m.vlost?.length) L.push(['lost', 'Recupera un mezzo distrutto']);
    this.gump(
      m,
      {
        key: 'vm',
        ti: `${v.name}, ${v.title}`,
        w: 300,
        el: [
          {
            k: 'p',
            x: pick([
              'Due ruote o quattro? Nessuna domanda sui soldi.',
              'Quelle fuori in vetrina si provano con gli occhi.',
              'La garanzia copre tutto, tranne quello che ci farai.',
            ]),
          },
          { k: 'menu', l: L },
        ],
      },
      (b) => {
        if (dist(m, v) > 8) return;
        if (b === 'new') return this.catalog(m);
        if (b === 'sell') return this.sellVehGump(m, v);
        if (b === 'stow') {
          const l = this.myVehs(m).filter((o) => !o.limbo && dist(o, v) < 26 && !VEH[o.tp].water);
          if (!l.length) return this.say(v, 'Portala qui davanti, poi ne parliamo.');
          return this.gump(
            m,
            {
              key: 'vst',
              ti: 'Garage',
              w: 300,
              el: [
                {
                  k: 'list',
                  l: l.map((o) => ({ x: o.name, s: `carica ${Math.ceil(o.fuel)}%`, b: [[String(o.id), 'Lascia']] })),
                },
              ],
            },
            (q) => {
              const o = this.mobs.get(+q);
              if (!o || o.vown !== m.id || dist(o, v) > 26) return;
              this.toLimbo(o, 'garage');
              this.sendVehs(m);
              this.say(v, 'La copro bene.');
            },
          );
        }
        if (b === 'get') {
          const l = this.myVehs(m).filter((o) => o.limbo === 'garage');
          if (!l.length) return this.say(v, 'Non ho niente di tuo.');
          return this.gump(
            m,
            {
              key: 'vst',
              ti: 'Garage',
              w: 300,
              el: [
                {
                  k: 'list',
                  l: l.map((o) => ({ x: o.name, s: `carica ${Math.ceil(o.fuel)}%`, b: [[String(o.id), 'Ritira']] })),
                },
              ],
            },
            (q) => {
              const o = this.limbo.get(+q);
              if (!o || o.vown !== m.id || o.limbo !== 'garage') return;
              const p = this.vehOut(v, VEH[o.tp]);
              if (!p) return this.say(v, 'Fuori è tutto occupato. Riprova fra poco.');
              o.d = p[2];
              o.hits = o.maxHits;
              this.fromLimbo(o, p[0], p[1]);
              this.sendVehs(m);
              this.say(v, 'È qui davanti, lucida.');
            },
          );
        }
        if (b === 'lost')
          return this.gump(
            m,
            {
              key: 'vlo',
              ti: 'Dal demolitore',
              w: 320,
              el: [
                {
                  k: 'list',
                  l: m.vlost.map((q, i) => ({
                    x: VEH[q.k].n,
                    s: `${Math.round(VEH[q.k].p * 0.25)} crediti`,
                    b: [[String(i), 'Rimetti insieme']],
                  })),
                },
              ],
            },
            (q) => {
              const w = m.vlost?.[+q];
              if (!w || !this.pay(m, Math.round(VEH[w.k].p * 0.25))) return this.say(v, 'Non bastano.');
              m.vlost.splice(+q, 1);
              this.delivers(m, v, w.k, w.col);
            },
          );
      },
    );
  },
  vehOut(v, V) {
    const b = this.map.buildings[v.bid || this.map.b(v.x, v.y)],
      at = [V, b ? b.x + b.dx : v.x, b ? b.y + b.h + 3 : v.y, 16];
    // fra distributori, lampioni e mezzi in mostra si può restare chiusi: meglio qualche passo più in là
    return this.vehSpot(...at, { room: 2 }) || this.vehSpot(...at, { room: 1 });
  },
  // --- Rivendere: metà del prezzo, meno i danni -------------------------------------------------------------------------------
  // [cosa, chiave, nome, offerta]. A terra il mezzo dev'essere in garage o qui fuori; una barca si vende con il suo contratto
  sellVehs(m, v) {
    const p = (k, o) => Math.round(VEH[k].p * 0.5 * (o ? 0.4 + (0.6 * o.hits) / o.maxHits : 1));
    if (v.vt === 'fisher')
      return (this.pack(m) ? [...this.deep(this.pack(m))] : [])
        .filter((i) => i.t === 'boatdeed' && VEH[i.vk])
        .map((i) => [i, i.id, VEH[i.vk].n, p(i.vk)]);
    return this.myVehs(m)
      .filter((o) => !VEH[o.tp].water && (o.limbo === 'garage' || (!o.limbo && !o.auto && dist(o, v) < 26)))
      .map((o) => [o, o.id, o.name, p(o.tp, o)]);
  },
  sellVehGump(m, v) {
    const L = this.sellVehs(m, v);
    this.gump(
      m,
      {
        key: 'vse',
        ti: 'Vendere un mezzo',
        w: 320,
        el: [
          { k: 'p', x: 'Paga la metà del prezzo di listino, meno i danni alla carrozzeria.' },
          { k: 'list', l: L.map(([, id, n, p]) => ({ x: n, s: `${p} crediti`, b: [[String(id), 'Vendi']] })) },
        ],
      },
      (q) => {
        const z = L.find(([, id]) => String(id) === q);
        if (!z) return;
        this.gump(
          m,
          {
            key: 'vsc',
            ti: z[2],
            w: 300,
            el: [
              { k: 'p', x: `${z[3]} crediti, subito. Poi non è più tuo.` },
              {
                k: 'btns',
                l: [
                  ['ok', 'Vendi'],
                  ['no', 'Lo tengo'],
                ],
              },
            ],
          },
          (b) => {
            if (b !== 'ok' || m.dead || dist(m, v) > 8) return;
            // nel frattempo può essere partito, rotto o già venduto: vale l'offerta di adesso
            const now = this.sellVehs(m, v).find(([, id]) => id === z[1]);
            if (!now) return this.say(v, 'Non lo vedo più.');
            const [o, , n, p] = now,
              bag = o.equip?.pack && this.items.get(o.equip.pack);
            if (bag?.items.length) return this.say(v, 'Prima svuota il bagagliaio.');
            if (p < z[3]) return this.say(v, 'Si è rovinato mentre parlavamo. Rifacciamo il conto.');
            if (o.t) this.del(o);
            else this.scrapPet(o);
            this.payout(m, p);
            this.sendVehs(m);
            this.snd(m, 'coins');
            this.say(v, `${n}: ${p} crediti. Buona strada a piedi.`);
          },
        );
      },
    );
  },
  catalog(m, water) {
    this.gump(
      m,
      {
        key: 'cat',
        ti: water ? 'Barche' : 'Listino',
        w: 400,
        el: [
          {
            k: 'list',
            l: VEH_IDS.filter((k) => !!VEH[k].water === !!water).map((k) => ({
              x: VEH[k].n,
              s: `${VEH[k].d} ${VEH[k].p} crediti.`,
              b: [[k, 'Guarda']],
            })),
          },
        ],
      },
      (k) => {
        if (VEH[k]) this.saleGump(m, k);
      },
    );
  },
  saleGump(m, k) {
    const V = VEH[k];
    this.gump(
      m,
      {
        key: 'sale',
        ti: V.n,
        w: 420,
        el: [
          { k: 'veh', b: { ...MOBS[k].body, c: V.c }, id: 'v', big: 1 },
          { k: 'p', x: V.d },
          {
            k: 'stats',
            l: [
              ['Velocità', (190 - V.fast) / 135],
              ['Ripresa', (16 - V.up) / 9],
              ['Carrozzeria', V.hp / 420],
              ['Fuori strada', (1.9 - V.off) / 0.9],
              ['Autonomia', (V.km / 6000) * (V.water ? 1 : 1.6)],
            ],
          },
          {
            k: 'kv',
            l: [
              ['Posti', V.seat],
              ['Bagagliaio', V.trunk ? 'sì' : 'no'],
              ['Prezzo', `${V.p} crediti`],
            ],
          },
          { k: 'pal', id: 'c', v: V.c[0], x: 'Vernice', sm: 1 },
          { k: 'pal', id: 'e', v: V.c[2], x: 'Neon', sm: 1 },
          {
            k: 'btns',
            l: [
              ['buy', 'Compra'],
              ['no', 'Ci penso'],
            ],
          },
        ],
      },
      (b, q) => {
        if (b !== 'buy') return;
        const v = [...this.mobsNear(m.x, m.y, 30)]
          .filter((o) => (V.water ? o.vt === 'fisher' : o.vt === 'dealer'))
          .sort((a, c) => dist(a, m) - dist(c, m))[0];
        if (!v) return this.sys(m, 'Non c’è nessuno a cui pagare.');
        if (this.myVehs(m).length >= MAXV) return this.say(v, 'Hai già sei mezzi: prima vendine uno.');
        const h = (x, z) => (Number.isFinite(+x) ? clamp(Math.floor(+x), 0, 0xffffff) : z);
        if (!this.pay(m, V.p)) return this.say(v, `Costa ${V.p} crediti. Torna quando li hai.`);
        this.snd(m, 'coins');
        this.delivers(m, v, k, [h(q.c, V.c[0]), V.c[1], h(q.e, V.c[2])]);
      },
    );
  },
  delivers(m, v, k, col) {
    const V = VEH[k];
    if (V.water) {
      this.give(m, 'boatdeed', 1, { vk: k, col, h: col[0] });
      return this.say(v, 'Ecco il contratto. Aprilo a riva e scegli l’acqua.');
    }
    const p = this.vehOut(v, V);
    if (!p) {
      const o = this.spawnMob(k, v.x, v.y, { fuel: 100, lockd: 1, vown: m.id, col, d: 4 });
      o.name = V.n;
      this.toLimbo(o, 'garage');
      return this.say(v, 'Fuori è pieno: te la tengo in garage.');
    }
    this.newVeh(k, p[0], p[1], p[2], { vown: m.id, col });
    this.sendVehs(m);
    this.say(v, 'È qui fuori, col pieno. Tasto U per farla arrivare da sola.');
    this.gossip?.(`${m.name} ha comprato un mezzo nuovo: ${V.n}.`);
  },
  stowBoat(m, o) {
    if (o.equip.pack && this.items.get(o.equip.pack).items.length) return this.sys(m, 'Prima svuota la stiva.');
    this.give(m, 'boatdeed', 1, { vk: o.tp, col: o.col, h: (o.col || VEH[o.tp].c)[0], fu: o.fuel });
    this.deleteMob(o);
    this.sendVehs(m);
    this.snd(m, 'build');
  },
  launch(m, it) {
    const V = VEH[it.vk];
    if (!V) return;
    this.target(m, { k: 'loc' }, (r) => {
      if (!r || !this.items.has(it.id)) return;
      if (cheb(m.x, m.y, r.x, r.y) > 9) return this.sys(m, 'È troppo lontano.');
      const p = this.vehSpot(V, r.x, r.y, 3);
      if (!p) return this.sys(m, 'Lì non c’è abbastanza acqua.');
      this.del(it);
      this.newVeh(it.vk, p[0], p[1], p[2], { vown: m.id, col: it.col, fuel: it.fu ?? 100 });
      this.fx('splash', { x: p[0], y: p[1] });
      this.snd({ x: p[0], y: p[1] }, 'splash');
      this.sendVehs(m);
    });
  },

  // --- Pilota automatico: arriva da sola -------------------------------------------------------------------------------------
  callVeh(m) {
    if (m.dead || m.mount || m.ride) return;
    if (this.now < (m.vcT || 0)) return this.sys(m, 'Il pilota automatico sta ancora ricalcolando.');
    const L = this.myVehs(m).filter((o) => !VEH[o.tp].water && o.limbo !== 'mount');
    if (!L.length) return this.sys(m, 'Non hai un mezzo da chiamare. I garage delle città ne vendono.');
    if (this.map.levelAt(m.x, m.y) || this.map.b(m.x, m.y))
      return this.sys(m, 'Qui non può arrivare: esci all’aperto.');
    const c =
        L.find((o) => o.id === m.vlast) ||
        L.sort((a, b) => (a.limbo ? 1e6 : dist(a, m)) - (b.limbo ? 1e6 : dist(b, m)))[0],
      V = VEH[c.tp];
    m.vcT = this.now + 6000;
    if (!c.limbo && dist(c, m) <= 3) return this.sys(m, 'È già qui.');
    if (c.fuel <= 0) return this.sys(m, `${c.name}: batteria a terra, non risponde.`);
    if (c.limbo || dist(c, m) > 32 || !this.vehPath(V, [c.x, c.y, c.d], m)) {
      let p = null;
      for (const r of [
        [12, 20],
        [5, 13],
        [2, 7],
      ]) {
        const q = this.vehSpot(V, m.x, m.y, r[1], { min: r[0] });
        if (q && this.vehPath(V, q, m)) {
          p = q;
          break;
        }
        p = p || q;
      }
      if (!p) return this.sys(m, 'Il pilota automatico non trova un posto dove fermarsi.');
      if (c.limbo) {
        c.d = p[2];
        this.fromLimbo(c, p[0], p[1]);
      } else {
        this.vehBlock(c, 0);
        c.d = p[2];
        this.place(c, p[0], p[1]);
        this.vehBlock(c, 1);
        this.mobChanged(c);
      }
    }
    this.sys(m, `${c.name} in arrivo.`, '#7de8ff');
    this.snd(m, 'ui_chat', 3);
    const P = this.vehPath(V, [c.x, c.y, c.d], m);
    if (!P) {
      this.sendVehs(m);
      return this.sys(m, 'Più vicino di così non riesce ad arrivare.');
    }
    this.vehBlock(c, 0);
    c.auto = this.now;
    const T = c.auto,
      step = () => {
        if (c.gone || c.limbo || c.auto !== T || c.dead) return;
        const d = P.shift();
        if (d === undefined || cheb(c.x, c.y, m.x, m.y) <= (V.trunk ? 3 : 2)) {
          c.auto = 0;
          this.vehBlock(c, 1);
          this.snd(c, 'vstop_' + V.snd);
          return this.sendVehs(m);
        }
        this.glide(c, c.x + DX[d], c.y + DY[d], d, true);
        this.after(P.length < 3 ? 170 : 95, step);
      };
    step();
  },
  vehPath(V, from, m) {
    const R = 34,
      W = R * 2 + 1,
      X0 = m.x - R,
      Y0 = m.y - R,
      seen = new Int8Array(W * W).fill(-1),
      Q = [[from[0], from[1]]],
      at = (x, y) => (y - Y0) * W + x - X0;
    if (Math.max(Math.abs(from[0] - m.x), Math.abs(from[1] - m.y)) > R) return null;
    seen[at(from[0], from[1])] = 8;
    const solid = (x, y) =>
      this.vehSolid(x, y) && !vehBody(V, from[0], from[1], from[2] || 0).some(([a, b]) => a === x && b === y);
    let end = null;
    while (Q.length && !end) {
      const [x, y] = Q.shift();
      for (const d of [0, 2, 4, 6, 1, 3, 5, 7]) {
        const a = x + DX[d],
          b = y + DY[d];
        if (
          Math.abs(a - m.x) > R ||
          Math.abs(b - m.y) > R ||
          seen[at(a, b)] >= 0 ||
          this.map.b(a, b) ||
          !vehFits(V, this.map, solid, a, b, d, 0, [x, y])
        )
          continue;
        seen[at(a, b)] = d;
        if (cheb(a, b, m.x, m.y) <= (V.trunk ? 3 : 1)) {
          end = [a, b];
          break;
        }
        Q.push([a, b]);
      }
    }
    if (!end) return null;
    const P = [];
    let [x, y] = end;
    while (seen[at(x, y)] !== 8) {
      const d = seen[at(x, y)];
      P.push(d);
      x -= DX[d];
      y -= DY[d];
    }
    return P.reverse();
  },

  // --- Auto parcheggiate da altri: ci vuole mano ---------------------------------------------------------------------------------
  stealCar(m, x, y) {
    const c = this.map.carAt(x, y);
    if (!c || c.wear) return;
    const k = PARKED[c.v % 4],
      V = VEH[k],
      hard = { trottola: 25, mulo: 35, bisonte: 45, cometa: 65 }[k];
    if (m.mount || m.ride) return;
    if (this.now < (m.stT || 0)) return;
    this.gump(
      m,
      {
        key: 'steal',
        ti: `${V.n} parcheggiata`,
        w: 310,
        el: [
          { k: 'p', x: 'Non è tua. Le portiere sono chiuse, l’antifurto lampeggia.' },
          {
            k: 'kv',
            l: [
              ['Serratura', hard < 40 ? 'semplice' : hard < 60 ? 'discreta' : 'seria'],
              ['Grimaldelli', this.count(m, 'lockpick')],
            ],
          },
          {
            k: 'btns',
            l: [
              ['go', 'Forza la serratura'],
              ['no', 'Lascia stare'],
            ],
          },
        ],
      },
      (b) => {
        if (b !== 'go' || m.dead || cheb(m.x, m.y, x, y) > 3 || this.map.carAt(x, y) !== c) return;
        const it = this.find(m, 'lockpick');
        if (!it) return this.sys(m, 'Ti serve un grimaldello elettronico.');
        m.stT = this.now + 3000;
        m.d = dirTo(m.x, m.y, x, y);
        this.anim(m, 'lock', 2200);
        this.snd(m, 'lockpick');
        this.after(2300, () => {
          if (m.dead || cheb(m.x, m.y, x, y) > 3 || this.map.carAt(x, y) !== c) return;
          const ok = this.check(m, 'lockpick', hard - 25, hard + 30),
            seen = [...this.mobsNear(m.x, m.y, 9)].some((o) => o.npc && !o.dead && this.sees(o, m));
          if (!ok) {
            this.sys(m, 'La centralina non cede.');
            if (chance(0.45)) {
              this.use1(it);
              this.snd(m, 'break', 6);
            }
            if (chance(0.35)) {
              this.snd(m, 'caralarm', 26);
              if (seen) this.makeCriminal(m);
            }
            return;
          }
          this.towStatic(c);
          const d = [2, 4, 6, 0][c.dir],
            cx = c.x + (c.w === 4 ? (d === 2 ? 1 : 2) : 0),
            cy = c.y + (c.h === 4 ? (d === 4 ? 1 : 2) : 0),
            P = carColors(c.v, c.dir),
            o = this.newVeh(k, cx, cy, d, {
              hot: 1,
              hotBy: m.id,
              col: [P[0], 0, P[1]],
              fuel: rnd(35, 90),
              lockd: 1,
              hotT: this.now + 40 * 60000,
            });
          this.sys(m, 'Un clic, e il cruscotto si accende. Un ricettatore può ripulire la targa.', '#7de8ff');
          this.snd(m, 'unlock');
          if (seen || chance(0.3)) {
            this.snd(m, 'caralarm', 26);
            if (seen) this.makeCriminal(m);
          }
          this.enterVeh(m, o);
        });
      },
    );
  },
  towStatic(c) {
    const p = { ...c };
    this.map.tow(c.x, c.y);
    this.towed.set(key(c.x, c.y), p);
    this.cast({ t: 'tow', x: c.x, y: c.y });
    const back = () => {
      const ok =
        !this.map.stat[key(p.x, p.y)] &&
        [...Array(p.w * p.h).keys()].every((i) => {
          const x = p.x + (i % p.w),
            y = p.y + ((i / p.w) | 0);
          return (
            !this.map.s(x, y) && !this.blkTiles.has(key(x, y)) && !this.occupied({}, x, y) && !this.map.houseAt(x, y)
          );
        }) &&
        ![...this.sessions].some((s) => s.mob && cheb(s.mob.x, s.mob.y, p.x, p.y) < 26);
      if (!ok) return this.after(120000, back);
      this.map.untow(p);
      this.towed.delete(key(p.x, p.y));
      this.cast({ t: 'untow', c: p });
    };
    this.after(18 * 60000, back);
  },
  cleanVeh(m, v) {
    const l = [...this.mobsNear(v.x, v.y, 26)].filter((o) => o.hot && o.hotBy === m.id);
    if (!l.length) return this.say(v, 'Portala qui fuori. E spegni la radio.');
    const o = l[0],
      p = Math.round(VEH[o.tp].p * 0.3);
    this.gump(
      m,
      {
        key: 'clean',
        ti: 'Targa nuova',
        w: 300,
        el: [
          { k: 'p', x: `${VEH[o.tp].n}. Numeri di telaio, targa, memoria del navigatore: ${p} crediti e diventa tua.` },
          {
            k: 'btns',
            l: [
              ['ok', 'Affare fatto'],
              ['no', 'Troppo'],
            ],
          },
        ],
      },
      (b) => {
        if (b !== 'ok' || o.gone || dist(m, v) > 8) return;
        if (this.myVehs(m).length >= MAXV) return this.say(v, 'Ne hai già troppe.');
        if (!this.pay(m, p)) return this.say(v, 'Senza soldi resta rubata.');
        o.hot = 0;
        o.vown = m.id;
        o.hotT = 0;
        this.mobChanged(o);
        this.sendVehs(m);
        this.say(v, 'Mai vista prima. Bella macchina.');
      },
    );
  },
  vehTick(o) {
    if (o.hot && o.hotT && this.now > o.hotT && ![...this.mobsNear(o.x, o.y, 24)].some((q) => q.pl)) this.deleteMob(o);
  },
};

export default (W) => {
  Object.assign(W.prototype, M);
  const P = W.prototype,
    {
      addMob,
      removeMob,
      dismount,
      damage,
      kill,
      think,
      noto,
      attack,
      trySwing,
      castSpell,
      useSkill,
      logout,
      teleport,
      statPkt,
      mobPkt,
      bodyOf,
      play,
      spawnMob,
    } = P;
  P.spawnMob = function spawn(tp, x, y, o) {
    return spawnMob.call(this, tp, x, y, VEH[tp] ? { veh: 1, fuel: 100, ...o } : o);
  };
  P.addMob = function add(m) {
    addMob.call(this, m);
    if (m.veh) this.vehBlock(m, 1);
    return m;
  };
  P.removeMob = function rm(m) {
    if (m.veh) this.vehBlock(m, 0);
    if (m.pl && m.ride) {
      const d = this.mobs.get(m.ride);
      if (d?.pass) d.pass = d.pass.filter((i) => i !== m.id);
      m.ride = 0;
    }
    removeMob.call(this, m);
  };
  P.dismount = function dis(m, o) {
    return veh(m) ? this.exitVeh(m, o) : dismount.call(this, m);
  };
  P.damage = function dmg(t, n, from, type) {
    if (t.veh && (t.sale || t.invul)) return;
    const c = t.pl && type !== 'poison' && type !== 'guard' && !t.gm ? this.carOfM(t) : null;
    if (c) {
      const V = VEH[c.tp],
        q = Math.round(n * V.dmg);
      if (q > 0) {
        n -= q;
        this.vehHurt(c, t.ride ? this.mobs.get(t.ride) : t, q, from);
      }
      if (n <= 0) {
        t.dSt = true;
        return;
      }
    }
    damage.call(this, t, n, from, type);
  };
  P.kill = function killed(t, by) {
    if (t.veh) return this.vehBoom(t);
    if (t.pl && t.ride) this.leaveRide(t) || (t.ride = 0);
    if (t.pl && veh(t)) this.exitVeh(t, { force: 1, quiet: 1 });
    kill.call(this, t, by);
  };
  P.think = function th(m) {
    if (m.veh) return this.vehTick(m);
    think.call(this, m);
  };
  P.noto = function nt(v, t) {
    if (t.veh) return t.sale ? NOTO.INVUL : t.vown ? NOTO.INNOCENT : NOTO.GRAY;
    return noto.call(this, v, t);
  };
  P.attack = function att(a, t) {
    if (this.inCab(a)) return this.sys(a, 'Prima devi scendere.');
    if (t.veh && t.vown === a.id) return this.sys(a, 'È tua. Ripensaci.');
    attack.call(this, a, t);
  };
  P.trySwing = function sw(m) {
    if (m.pl && this.inCab(m)) {
      m.combatant = 0;
      return;
    }
    trySwing.call(this, m);
  };
  P.castSpell = function cs(m, id, sh) {
    if (this.inCab(m)) return this.sys(m, 'Dal posto di guida il cyberdeck non aggancia.');
    castSpell.call(this, m, id, sh);
  };
  P.useSkill = function us(m, k) {
    if (this.inCab(m)) return this.sys(m, 'Non mentre sei in viaggio.');
    useSkill.call(this, m, k);
  };
  P.logout = function lo(s) {
    const m = s.mob;
    if (m) {
      if (m.ride) {
        if (!this.leaveRide(m)) {
          const p = this.shoreNear(m.x, m.y, 400);
          m.ride = 0;
          if (p) this.vehPlace(m, p[0], p[1], m.d);
        }
      }
      for (const i of [...(m.pass || [])]) {
        const q = this.mobs.get(i);
        if (q) {
          if (!this.leaveRide(q)) {
            const p = this.shoreNear(q.x, q.y, 400);
            q.ride = 0;
            if (p) this.vehPlace(q, p[0], p[1], q.d);
          }
        }
      }
      m.pass = [];
      if (veh(m) && !veh(m).water) this.exitVeh(m, { quiet: 1 });
    }
    logout.call(this, s);
  };
  P.teleport = function tp(m, x, y) {
    if (m.pl && m.ride) {
      const d = this.mobs.get(m.ride);
      m.ride = 0;
      if (d?.pass) d.pass = d.pass.filter((i) => i !== m.id);
    }
    if (veh(m)) {
      const w = veh(m),
        c = this.limbo.get(m.mount);
      if (w.water || x >= OVER_W) {
        m.mount = 0;
        m.mountT = null;
        m.mountB = null;
        if (c) {
          c.d = m.d;
          this.fromLimbo(c, m.x, m.y);
        }
        for (const i of m.pass || []) {
          const q = this.mobs.get(i);
          if (q) {
            q.ride = 0;
            const z = this.shoreNear(q.x, q.y, 400);
            if (z) this.vehPlace(q, z[0], z[1], q.d);
          }
        }
        m.pass = [];
        teleport.call(this, m, x, y);
        this.mobChanged(m);
        return this.sendVehs(m);
      }
      if (w.trunk) {
        const p = this.vehSpot(w, x, y, 14);
        if (p) [x, y] = p;
      }
    }
    teleport.call(this, m, x, y);
  };
  P.statPkt = function st(m) {
    const p = statPkt.call(this, m),
      c = this.carOfM(m);
    if (c) p.vh = [c.tp, Math.ceil(c.fuel), Math.ceil((c.hits / c.maxHits) * 100), c.name, m.ride ? 1 : 0];
    return p;
  };
  P.mobPkt = function mp(m, v) {
    const p = mobPkt.call(this, m, v);
    if (m.mount && VEH[m.mountT]) p.mt = m.mountB || MOBS[m.mountT].body;
    if (m.ride) p.rd = m.ride;
    return p;
  };
  P.bodyOf = function bo(m) {
    const b = bodyOf.call(this, m);
    return m.veh && m.col ? { ...b, c: m.col } : b;
  };
  P.play = function pl(s, id) {
    play.call(this, s, id);
    const m = s.mob;
    if (!m) return;
    m.pass = [];
    m.ride = 0;
    if (this.towed.size) this.out(s, { t: 'towl', l: [...this.towed.values()].map((c) => [c.x, c.y]) });
    this.sendVehs(m);
  };
};
export { VEH };
