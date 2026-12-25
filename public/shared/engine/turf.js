// Antenne contese: sei punti fuori città che gilde e fazioni si prendono restando sul posto. Rendono crediti alla cassa della gilda.
// Quelle delle fazioni del gioco si attaccano sempre, quelle prese da giocatori solo negli orari d'assedio.
import { NOTO, cheb, rnd, clamp, OVER_W } from '../const.js';
import { MOBS } from '../mobs.js';
import { CITIES, DUNGEONS } from '../map.js';
import { TURFS, GUILD_HUES } from '../rivals.js';
import { FAC } from './social.js';
import { USE } from './actions.js';
import { veh } from './vehicles.js';
import { clockAt, within, hhmm } from './clock.js';

const MIN = 60000,
  HOUR = 60 * MIN,
  R_CAP = 6, // da qui si conquista
  R_ZONE = 16, // qui dentro, durante un attacco, le parti avverse possono combattersi
  R_SEE = 44,
  NEED = 120, // secondi per una persona sola
  RATE = [0, 1, 1.6, 2.2],
  CARE = 72 * HOUR, // senza che nessuno passi, l'antenna torna alla fazione
  PAY = 60, // crediti l'ora
  GAR = 4;
const GREEN = '#46e07a',
  AMBER = '#ffb03a';

const M = {
  // --- Le parti ------------------------------------------------------------------------------------------------------
  sideOf(m) {
    if (!m?.pl || m.yg) return null;
    if (m.guild && this.guilds.has(m.guild)) return 'g' + m.guild;
    return m.fac || null;
  },
  sideName(k) {
    return FAC[k]?.n || this.guilds.get(+String(k).slice(1))?.name || 'nessuno';
  },
  sideHue(k) {
    return FAC[k]?.h ?? GUILD_HUES[+String(k).slice(1) % GUILD_HUES.length];
  },
  clock() {
    return clockAt(this.now, this.cfg.zone);
  },
  siegeOn() {
    const c = this.cfg.siege ?? [21, 23];
    return Array.isArray(c) ? within(this.clock().h, c) : !!c;
  },
  siegeText() {
    const c = this.cfg.siege ?? [21, 23];
    return Array.isArray(c) ? `ogni giorno dalle ${hhmm(c[0])} alle ${hhmm(c[1])}` : c ? 'a qualsiasi ora' : 'mai';
  },
  // crediti in banca, anche a chi non è collegato
  bankPut(m, n) {
    const b = this.items.get(m?.bank);
    if (!b || !(n > 0)) return false;
    while (n > 0) {
      const k = Math.min(n, 60000);
      this.putIn(this.item('credit', { n: k }), b);
      n -= k;
    }
    return true;
  },

  // --- Dove sorgono ------------------------------------------------------------------------------------------------------
  // sempre gli stessi punti, perché la mappa non cambia; skip: quante posizioni buone saltare, se una casa ha occupato la prima
  turfSpot(D, i, skip = 0) {
    let s = 4177 + i * 911;
    const R = () => (s = (s * 48271) % 2147483647) / 2147483647,
      c = CITIES[D.city],
      open = (x, y) => {
        let n = 0;
        for (let b = -8; b <= 8; b += 2)
          for (let a = -8; a <= 8; a += 2) if (!this.map.blocked(x + a, y + b) && !this.map.b(x + a, y + b)) n++;
        return n / 81;
      },
      bare = (x, y) => {
        for (let b = -4; b <= 8; b++)
          for (let a = -4; a <= 8; a++) if (Math.abs(a - b) < 8 && this.map.s(x + a, y + b)) return false;
        return true;
      };
    for (let k = 0; k < 40000; k++) {
      const a = R() * 6.283,
        r = Math.max(c.w, c.h) / 2 + 60 + R() * (90 + k / 200),
        x = Math.round(c.cx + Math.cos(a) * r),
        y = Math.round(c.cy + Math.sin(a) * r);
      if (this.map.blocked(x, y) || this.nearTown(x, y, 40) || this.map.cityAt(x, y)) continue;
      if (this.swarms.some((q) => cheb(q.x, q.y, x, y) < 110)) continue;
      if (DUNGEONS.some((d) => cheb(d.ex, d.ey, x, y) < 40)) continue;
      if (this.turf.some((q) => q.k !== D.k && cheb(q.x, q.y, x, y) < 200)) continue;
      if (open(x, y) < 0.9 || !bare(x, y) || !this.roomy([x, y]) || !this.linked(c, x, y) || skip-- > 0) continue;
      return [x, y];
    }
    return null;
  },
  // ci si arriva a piedi dalla città?
  linked(c, x, y) {
    const x0 = Math.min(c.cx, x) - 90,
      y0 = Math.min(c.cy, y) - 90,
      w = Math.abs(c.cx - x) + 181,
      h = Math.abs(c.cy - y) + 181,
      seen = new Uint8Array(w * h),
      Q = [[x, y]];
    seen[(y - y0) * w + x - x0] = 1;
    for (let i = 0; i < Q.length; i++) {
      const [a, b] = Q[i];
      if (a >= c.x && b >= c.y && a < c.x + c.w && b < c.y + c.h) return true;
      for (const [u, v] of [
        [a + 1, b],
        [a - 1, b],
        [a, b + 1],
        [a, b - 1],
      ]) {
        const p = u - x0,
          q = v - y0;
        if (p < 0 || q < 0 || p >= w || q >= h || seen[q * w + p] || this.map.blocked(u, v)) continue;
        seen[q * w + p] = 1;
        Q.push([u, v]);
      }
    }
    return false;
  },
  initTurf() {
    this.turf = [];
    TURFS.forEach((D, i) => {
      const p = this.turfSpot(D, i);
      if (!p) return;
      const T = { ...D, i, base: D.own, x: p[0], y: p[1], p: 0, by: null, left: CARE, due: 0, gar: new Set(), garT: 0 };
      this.turf.push(T);
      this.turfRaise(T);
    });
    this.siegeWas = this.siegeOn();
    this.after(1000, () => this.turfBeat());
  },
  turfRaise(T) {
    const it = this.item('relay', { ns: 1, nd: 1, fix: 1, h: this.sideHue(T.own), nm: `antenna: ${T.n}`, tf: T.k });
    this.ground(it, T.x, T.y);
  },
  turfPaint(T) {
    const it = [...this.itemsNear(T.x, T.y, 0)].find((q) => q.t === 'relay');
    if (!it) return;
    it.h = this.sideHue(T.own);
    this.itemChanged(it);
  },
  turfNear(x, y, r = 14) {
    return this.turf?.find((T) => cheb(T.x, T.y, x, y) <= r);
  },

  // --- Un battito al secondo ---------------------------------------------------------------------------------------------
  turfBeat() {
    this.after(1000, () => this.turfBeat());
    const on = this.siegeOn();
    if (on !== this.siegeWas) {
      this.siegeWas = on;
      if (this.turf.some((T) => !FAC[T.own]))
        this.gossip(
          on
            ? 'Si aprono gli assedi: le antenne delle gilde sono scoperte.'
            : 'Gli assedi sono finiti: le antenne delle gilde tornano schermate.',
          1,
        );
      this.turfsPkt();
    }
    for (const T of this.turf) this.safe(`antenna ${T.k}`, () => this.turfStep(T, on));
  },
  turfStep(T, on) {
    const n = this.now,
      npc = !!FAC[T.own],
      near = [];
    for (const s of this.sessions) {
      const m = s.mob;
      if (m && m.x < OVER_W && cheb(m.x, m.y, T.x, T.y) <= R_SEE) near.push(m);
      else if (s.tfOn === T.k) {
        s.tfOn = s.tfH = null;
        this.out(s, { t: 'turf' });
      }
    }
    if (!near.length) {
      T.p = Math.max(0, T.p - 1);
      if (!T.p) T.by = null;
      return this.turfHeat(T, false);
    }
    if (npc) this.turfGuard(T);
    // chi conta: vivo, a piedi, visibile, a pochi passi dall'antenna
    const C = {};
    for (const m of near)
      if (!m.dead && !m.hidden && !veh(m) && !m.gm && cheb(m.x, m.y, T.x, T.y) <= R_CAP) {
        const k = this.sideOf(m);
        if (k && !(npc && m.fac === T.own)) (C[k] = C[k] || []).push(m);
      }
    const def = C[T.own] || [],
      att = Object.keys(C).filter((k) => k !== T.own),
      can = npc || on,
      gar = [...T.gar].filter((i) => this.mobs.has(i)).length;
    if (def.length && T.left < CARE - HOUR) {
      T.left = CARE;
      this.sys(def[0], `${T.n}: segnale ricalibrato, resta vostra per altri tre giorni.`, GREEN);
    }
    if (att.length && can) T.hotT = n + 15000;
    this.turfHeat(T, n < (T.hotT || 0));
    T.tied = can && (att.length > 1 || (att.length && def.length)) ? 1 : 0;
    if (can && att.length === 1 && !def.length && !gar) {
      const k = att[0],
        v = RATE[Math.min(3, C[k].length)];
      if (T.by && T.by !== k && T.p > 0) T.p = Math.max(0, T.p - 2 * v);
      else {
        T.by = k;
        T.p += v;
      }
      if (T.p >= NEED) return this.turfTake(T, k, C[k]);
    } else if (!T.tied && !att.length) {
      T.p = Math.max(0, T.p - 1);
      if (!T.p) T.by = null;
    }
    for (const m of near) this.turfPkt(T, m, gar, on);
  },
  // quando si accende o si spegne la contesa cambiano i colori dei nomi
  turfHeat(T, hot) {
    if (!!T.hot === hot) return;
    T.hot = hot;
    this.turfsPkt();
    for (const s of this.sessions)
      if (s.mob && cheb(s.mob.x, s.mob.y, T.x, T.y) <= R_ZONE + 22)
        for (const o of this.mobsNear(T.x, T.y, R_ZONE)) if (o.pl) this.showMob(s, o);
    if (hot && !FAC[T.own]) {
      const g = this.guilds.get(+T.own.slice(1));
      if (g) this.gtell(g, `${T.n} è sotto attacco!`);
    }
  },
  turfFoe(a, b) {
    if (!a?.pl || !b?.pl || a === b) return false;
    const T = this.turf?.find((q) => q.hot && cheb(q.x, q.y, a.x, a.y) <= R_ZONE && cheb(q.x, q.y, b.x, b.y) <= R_ZONE);
    if (!T) return false;
    const x = this.sideOf(a),
      y = this.sideOf(b);
    return !!x && !!y && x !== y;
  },
  turfGuard(T) {
    for (const i of T.gar) if (!this.mobs.has(i)) T.gar.delete(i);
    if (T.gar.size || this.now < T.garT || this.cfg.garrison === false) return;
    // appena cadono tutti, la prossima squadra arriva dopo dieci minuti
    T.garT = this.now + 10 * MIN;
    for (let i = 0; i < GAR; i++) {
      const p = this.openAt(T.x + rnd(-5, 5), T.y + rnd(-5, 5), 3);
      if (!p) continue;
      const o = this.spawnMob(FAC[T.own].ally, p[0], p[1], { home: [T.x, T.y], turf: T.k });
      if (!i) {
        o.title = `capoposto, ${FAC[T.own].n}`;
        o.maxHits = o.hits = Math.round(o.maxHits * 1.5);
        this.mobChanged(o);
      }
      T.gar.add(o.id);
    }
  },
  turfClear(T) {
    for (const i of T.gar) {
      const o = this.mobs.get(i);
      if (o && !o.dead) this.deleteMob(o);
    }
    T.gar.clear();
  },
  turfTake(T, k, P) {
    const old = T.own,
      G = this.guilds.get(+String(k).slice(1)),
      O = this.guilds.get(+String(old).slice(1)),
      nm = this.sideName(k);
    Object.assign(T, { own: k, p: 0, by: null, left: CARE, due: 0, hotT: 0, garT: this.now + 10 * MIN });
    this.turfClear(T);
    this.turfHeat(T, false);
    this.turfPaint(T);
    this.turfsPkt();
    this.fx('boost', { x: T.x, y: T.y, w: 'PRESA' });
    this.snd(T, 'powerup', 24);
    this.gossip(FAC[k] ? `${T.n} è passata a ${nm}.` : `La gilda ${nm} ha conquistato ${T.n}.`, 1);
    if (G) {
      G.sp = (G.sp || 0) + 10;
      this.guildNote(G, `${T.n} conquistata`);
      this.gtell(G, `${T.n} è vostra: ${PAY} crediti l’ora in cassa.`);
    }
    if (O) {
      this.guildNote(O, `${T.n} persa`);
      for (const i of O.members) this.mail(this.players.get(i), 'Territori', `${T.n} è passata a ${nm}.`);
    }
    for (const m of P) {
      const s = this.sess(m);
      if (s) this.out(s, { t: 'swb', a: `ora è di ${nm}`, b: T.n });
      if (m.fac) this.facGain(m, 15);
      this.award(m, Math.min(m.fame + 600, 12000), m.karma);
      // la ricompensa personale vale una volta ogni tre ore per antenna: due gilde d'accordo non ci campano
      m.tfT = m.tfT || {};
      if (this.now - (m.tfT[T.k] || 0) < 3 * HOUR) continue;
      m.tfT[T.k] = this.now;
      this.payout(m, 400);
      this.sys(m, 'Ricompensa per la conquista: 400 crediti.', '#ffe14d');
    }
  },
  turfBack(T, why) {
    Object.assign(T, { own: T.base, p: 0, by: null, left: CARE, due: 0, garT: 0 });
    this.turfPaint(T);
    this.turfsPkt();
    if (why) this.gossip(`${T.n} è tornata a ${this.sideName(T.base)}: ${why}.`, 1);
  },
  // rendita e abbandono: si conta il tempo in cui il server è acceso
  turfSlow() {
    const dt = clamp(this.now - (this.tfT0 || this.now), 0, 15000);
    this.tfT0 = this.now;
    for (const T of this.turf) {
      if (FAC[T.own]) continue;
      const g = this.guilds.get(+T.own.slice(1));
      if (!g) {
        this.turfBack(T, 'la gilda che la teneva non c’è più');
        continue;
      }
      T.due += dt;
      T.left -= dt;
      if (T.due >= HOUR) {
        T.due -= HOUR;
        g.cr = (g.cr || 0) + PAY;
        g.sp = (g.sp || 0) + 1;
      }
      if (T.left > 0) continue;
      for (const i of g.members)
        this.mail(this.players.get(i), 'Territori', `${T.n} è persa: nessuno l’ha ricalibrata per tre giorni.`);
      this.guildNote(g, `${T.n} abbandonata`);
      this.turfBack(T, 'nessuno se ne prendeva cura');
    }
  },

  // --- Che cosa vede chi gioca ---------------------------------------------------------------------------------------------
  turfWord(T, m, gar, on) {
    const k = this.sideOf(m),
      npc = !!FAC[T.own];
    if (T.own === k) return T.hot ? 'Difendila: resta vicino all’antenna' : 'È vostra';
    if (m.yg) return 'I novizi non partecipano agli assedi';
    if (!k) return 'Per conquistarla serve una gilda o una fazione';
    if (npc && m.fac === T.own) return 'La tiene la tua fazione';
    if (npc && gar) return `Guarnigione: ${gar} da abbattere`;
    if (!npc && !on) return `Schermata: si assedia ${this.siegeText()}`;
    if (T.tied) return 'Contesa: nessuno avanza';
    if (T.by && T.p > 0) return `${this.sideName(T.by)} la sta prendendo`;
    return 'Resta a piedi vicino all’antenna per prenderla';
  },
  turfPkt(T, m, gar, on) {
    const s = this.sess(m);
    if (!s || cheb(m.x, m.y, T.x, T.y) > R_ZONE + 4) {
      if (s && s.tfOn === T.k) {
        s.tfOn = s.tfH = null;
        this.out(s, { t: 'turf' });
      }
      return;
    }
    s.tfOn = T.k;
    const q = {
        t: 'turf',
        n: T.n,
        own: this.sideName(T.own),
        c: this.sideHue(T.own),
        p: Math.round((T.p / NEED) * 100),
        pc: T.by ? this.sideHue(T.by) : 0,
        x: this.turfWord(T, m, gar, on),
        hot: T.hot ? 1 : 0,
      },
      h = JSON.stringify(q);
    if (h === s.tfH) return;
    s.tfH = h;
    this.out(s, q);
  },
  turfsPkt(s) {
    const q = {
      t: 'turfs',
      l: this.turf.map((T) => [T.x, T.y, T.n, this.sideName(T.own), this.sideHue(T.own), T.hot ? 1 : 0]),
    };
    if (s) this.out(s, q);
    else this.cast(q);
  },
  turfGump(m, it) {
    const T = this.turf.find((q) => q.k === it.tf);
    if (!T) return;
    const npc = !!FAC[T.own],
      mine = this.sideOf(m) === T.own,
      left = Math.ceil(T.left / HOUR);
    this.gump(m, {
      key: 'turf',
      ti: T.n,
      w: 340,
      el: [
        {
          k: 'kv',
          l: [
            ['Chi la tiene', this.sideName(T.own)],
            ['Si attacca', npc ? 'a qualsiasi ora' : this.siegeText()],
            ['Rendita', `${PAY} crediti l’ora`],
            ...(mine && !npc
              ? [['Da ricalibrare entro', left > 24 ? `${Math.floor(left / 24)} giorni` : `${left} ore`]]
              : []),
          ],
        },
        {
          k: 'p',
          x: npc
            ? 'Abbatti la guarnigione e resta a piedi vicino all’antenna: due minuti da soli, meno di uno in tre. La rendita va alla cassa della gilda. Chi non ha una gilda la prende per la propria fazione.'
            : 'Durante un assedio le parti che stanno qui attorno possono combattersi senza diventare criminali. Se nessuno della gilda passa per tre giorni, l’antenna torna alla fazione.',
        },
        { k: 'btns', l: [['no', 'Chiudi']] },
      ],
    });
  },

  // --- Cassa di gilda --------------------------------------------------------------------------------------------------------
  guildNote(g, x) {
    g.log = g.log || [];
    g.log.push([this.now, x]);
    if (g.log.length > 15) g.log.shift();
  },
  guildCash(m, g, back) {
    const lead = g.leader === m.id,
      day = (t) => {
        const c = clockAt(t, this.cfg.zone);
        return `${c.day.slice(8)}/${c.day.slice(5, 7)}, ore ${Math.floor(c.h)}`;
      };
    this.gump(
      m,
      {
        key: 'guild',
        ti: 'Cassa di gilda',
        w: 340,
        el: [
          {
            k: 'kv',
            l: [
              ['In cassa', `${g.cr || 0} crediti`],
              ['Antenne', this.turf.filter((T) => T.own === 'g' + g.id).length],
            ],
          },
          { k: 'in', id: 'n', x: 'Crediti', v: '' },
          {
            k: 'btns',
            l: [['dep', 'Versa'], ...(lead ? [['get', 'Preleva']] : []), ['<', 'Indietro']],
          },
          ...(lead ? [] : [{ k: 'p', x: 'Preleva solo chi guida la gilda.' }]),
          {
            k: 'list',
            l: (g.log || [])
              .slice()
              .reverse()
              .map(([t, x]) => ({ x, s: day(t), b: [] })),
          },
        ],
      },
      (b, v) => {
        if (!b || !this.guilds.has(g.id) || m.guild !== g.id) return;
        if (b === '<') return back();
        const n = clamp(Math.floor(+v.n || 0), 0, 1e7);
        if (b === 'dep' && n > 0) {
          if (!this.pay(m, n)) this.sys(m, 'Non hai abbastanza crediti.');
          else {
            g.cr = (g.cr || 0) + n;
            this.guildNote(g, `${m.name} versa ${n}`);
            this.snd(m, 'coins', 4);
          }
        } else if (b === 'get' && n > 0 && g.leader === m.id) {
          if (n > (g.cr || 0)) this.sys(m, 'In cassa non c’è così tanto.');
          else {
            g.cr -= n;
            this.payout(m, n);
            this.guildNote(g, `${m.name} preleva ${n}`);
            this.snd(m, 'coins', 4);
          }
        }
        this.guildCash(m, g, back);
      },
    );
  },
};
USE.relay = (w, m, it) => w.turfGump(m, it);

export default (W) => {
  const P = W.prototype,
    { noto, hostile, disband, toJSON, load, playerLogin } = P;
  Object.assign(P, M);
  P.noto = function nt(v, t) {
    if (this.turfFoe(this.owner(v), this.owner(t))) return NOTO.ENEMY;
    return noto.call(this, v, t);
  };
  // la guarnigione difende l'antenna da chiunque non sia dei suoi, ma non insegue chi passa al largo
  P.hostile = function ho(m, o) {
    if (!m.turf) return hostile.call(this, m, o);
    if (o === m || o.turf || o.dead || o.gone || o.hidden || o.gm || o.vendor || o.invul || o.npc) return false;
    const p = this.owner(o),
      T = this.turf.find((q) => q.k === m.turf);
    if (!p?.pl || p.yg || !T) return false;
    return p.fac !== MOBS[m.tp].fac && cheb(o.x, o.y, T.x, T.y) <= 13;
  };
  P.disband = function db(g) {
    if (g.cr > 0) {
      const p = this.players.get(g.leader);
      if (this.bankPut(p, g.cr)) this.mail(p, 'Gilda', `La cassa della gilda, ${g.cr} crediti, è nella tua banca.`);
      g.cr = 0;
    }
    disband.call(this, g);
    for (const T of this.turf) if (T.own === 'g' + g.id) this.turfBack(T, 'la gilda che la teneva si è sciolta');
  };
  P.playerLogin = function lg(m) {
    playerLogin.call(this, m);
    const s = this.sess(m);
    if (s) this.turfsPkt(s);
  };
  P.toJSON = function tj() {
    return { ...toJSON.call(this), turf: this.turf.map((T) => ({ k: T.k, own: T.own, left: T.left, due: T.due })) };
  };
  P.load = function ld(d) {
    load.call(this, d);
    for (const q of d?.turf || []) {
      const T = this.turf.find((z) => z.k === q.k);
      if (T && (FAC[q.own] || this.guilds.has(+String(q.own).slice(1))))
        Object.assign(T, { own: q.own, left: q.left ?? CARE, due: q.due || 0 });
    }
    // se nel frattempo qualcuno ci ha costruito casa, l'antenna si sposta: chi abita non deve trovarsela in salotto
    // gli oggetti possono aver cambiato numero durante il caricamento: si cercano per tipo
    for (const it of [...this.items.values()]) if (it.t === 'relay') this.del(it);
    for (const T of this.turf) {
      const busy = () =>
        [...this.houses.values()].some(
          (h) => T.x > h.x - 8 && T.y > h.y - 8 && T.x < h.x + h.w + 8 && T.y < h.y + h.h + 8,
        );
      for (let k = 1; k < 8 && busy(); k++) {
        const p = this.turfSpot(T, T.i, k);
        if (p) [T.x, T.y] = p;
      }
      this.turfRaise(T);
    }
  };
  W.everySlow('antenne', (w) => w.turfSlow());
};
