// Settori infestati: un nodo da risvegliare, quattro ondate, un capo. Chi combatte porta a casa chip di potenziamento.
import { dist, cheb, rnd, chance, pick, OVER_W, MAP_H } from '../const.js';
import { G } from '../map.js';
import { SWARMS, BOOST, SLAYS } from '../classic.js';
import { SKILLS } from '../skills.js';
import { ITEMS } from '../items.js';
import { DMG_NAMES } from './ai.js';
import { USE } from './actions.js';

const MIN = 60000,
  PART = 42,
  LAND = {
    sciame: [G.FOREST, G.JUNGLE, G.SWAMP, G.GRASS],
    rete: [G.WASTE, G.ASH, G.GRASS],
    razz: [G.DESERT, G.SAND, G.WASTE],
    mech: [G.JUNK, G.WASTE, G.ASH, G.GRASS],
    nuclei: [G.SNOW, G.TUNDRA, G.SALT],
  };

const M = {
  // cinque radure sempre uguali: la mappa non cambia, quindi nemmeno loro
  initSwarms() {
    this.swarms = [];
    let s = 7331;
    const R = () => (s = (s * 48271) % 2147483647) / 2147483647,
      W = OVER_W,
      free = (x, y, r) => {
        let n = 0,
          t = 0;
        for (let j = -r; j <= r; j += 2)
          for (let i = -r; i <= r; i += 2) {
            t++;
            if (!this.map.blocked(x + i, y + j) && !this.map.b(x + i, y + j)) n++;
          }
        return n / t;
      };
    // niente che copra la vista: sgombro intorno e soprattutto davanti
    const bare = (x, y) => {
      for (let j = -5; j <= 10; j++)
        for (let i = -5; i <= 10; i++) if (Math.abs(i - j) < 9 && this.map.s(x + i, y + j)) return false;
      return true;
    };
    for (const D of SWARMS)
      for (let k = 0; k < 60000; k++) {
        const x = 40 + Math.floor(R() * (W - 80)),
          y = 40 + Math.floor(R() * (MAP_H - 80));
        if (k < 55000 && !LAND[D.k].includes(this.map.g(x, y))) continue;
        if (
          this.map.blocked(x, y) ||
          this.map.cityAt(x, y) ||
          this.nearTown(x, y, 60) ||
          this.swarms.some((q) => cheb(q.x, q.y, x, y) < 330)
        )
          continue;
        if (free(x, y, 10) < 0.92 || !bare(x, y) || !this.roomy([x, y])) continue;
        const S = { ...D, x, y, lv: 0, on: 0, have: 0, need: 0, mobs: new Set(), who: {}, cool: 0 };
        this.swarms.push(S);
        const it = this.item('swnode', { ns: 1, nd: 1, fix: 1, h: D.c, nm: `nodo: ${D.n}`, sw: D.k });
        this.ground(it, x, y);
        this.block?.(it);
        S.it = it.id;
        break;
      }
  },
  swarmAt(m) {
    return this.swarms?.find((S) => S.on && cheb(m.x, m.y, S.x, S.y) <= PART && m.x < OVER_W);
  },
  swarmGump(m, it) {
    const S = this.swarms.find((q) => q.k === it.sw);
    if (!S) return;
    const cool = S.cool - this.now,
      P = [{ k: 'p', x: `${SWARMS.find((q) => q.k === S.k).x} Quattro ondate, poi ${S.boss}.` }];
    P.push(
      S.on
        ? {
            k: 'kv',
            l: [
              ['Ondata', S.lv < 4 ? `${S.lv + 1} di 4` : S.boss],
              ['Abbattuti', `${S.have} di ${S.need}`],
            ],
          }
        : cool > 0
          ? { k: 'p', c: '#a79dcc', x: `Il nodo è spento. Si ricarica fra ${Math.ceil(cool / MIN)} minuti.` }
          : {
              k: 'p',
              x: 'Chi abbatte il capo riceve chip di potenziamento, che portano un’abilità oltre 100. Meglio venire in compagnia e ben equipaggiati.',
            },
    );
    this.gump(
      m,
      {
        key: 'sw',
        ti: S.n,
        w: 340,
        el: [...P, { k: 'btns', l: [...(!S.on && cool <= 0 ? [['go', 'Risveglia il nodo']] : []), ['no', 'Vai via']] }],
      },
      (b) => {
        if (b === 'go' && !S.on && S.cool <= this.now && !m.dead && dist(m, it) < 5) this.swarmStart(S, m);
      },
    );
  },
  swarmStart(S, m) {
    S.on = 1;
    S.lv = 0;
    S.have = 0;
    S.who = {};
    S.t = this.now;
    S.seen = this.now;
    S.last = this.now;
    S.need = this.swarmNeed(S);
    this.fx('scan', { x: S.x, y: S.y });
    this.snd(S, 'powerup', 20);
    this.swarmSay(S, `${S.n} si sveglia.`, 'Prima ondata');
    this.gossip(
      `${m.name} ha risvegliato un nodo: ${S.n}, ${this.map.regionName(S.x, S.y) || 'zona selvaggia'}.`,
      true,
    );
    this.swarmFill(S);
    this.swarmBeat(S);
  },
  swarmNear(S, r = PART) {
    return [...this.sessions]
      .map((s) => s.mob)
      .filter((p) => p && !p.dead && p.x < OVER_W && cheb(p.x, p.y, S.x, S.y) <= r);
  },
  swarmNeed(S) {
    const n = SWARMS.find((q) => q.k === S.k).w[S.lv][1];
    return Math.round(n * (1 + 0.4 * Math.max(0, this.swarmNear(S).length - 1)));
  },
  swarmSay(S, x, big) {
    for (const p of this.swarmNear(S, 60)) {
      this.sys(p, x, '#ffb03a');
      if (big && p.s) this.out(p.s, { t: 'swb', a: S.n, b: big });
    }
  },
  swarmFill(S) {
    if (!S.on || S.lv > 3) return;
    for (const i of S.mobs) if (!this.mobs.has(i)) S.mobs.delete(i);
    const w = SWARMS.find((q) => q.k === S.k).w[S.lv],
      T = w[0].split(' '),
      n = Math.min(S.need - S.have, [5, 4, 3, 2][S.lv] + Math.round(1.5 * (this.swarmNear(S).length - 1)));
    for (let i = S.mobs.size, g = 0; i < n && g < 40; g++) {
      const a = Math.random() * 6.283,
        r = rnd(4, 9),
        p = this.openAt(Math.round(S.x + Math.cos(a) * r), Math.round(S.y + Math.sin(a) * r), 2);
      if (!p || cheb(p[0], p[1], S.x, S.y) < 2) continue;
      const o = this.spawnMob(pick(T), p[0], p[1], { home: [S.x, S.y], evt: 1, sw: S.k });
      S.mobs.add(o.id);
      i++;
      this.fx('rez', { x: o.x, y: o.y, n: 8 });
      const t = this.acquire(o, 14);
      if (t) o.combatant = t.id;
    }
  },
  // un battito al secondo finché il nodo è sveglio. Chi si allontana troppo svanisce e lascia il posto a un altro
  swarmBeat(S) {
    if (!S.on) return;
    this.after(1000, () => this.swarmBeat(S));
    const P = this.swarmNear(S),
      n = this.now;
    if (P.length) S.seen = n;
    if (n - S.seen > 3 * MIN) return this.swarmStop(S, 'Il nodo torna a dormire.');
    if (S.lv < 4 && n - S.last > 6 * MIN) {
      S.last = n;
      S.have = 0;
      if (S.lv > 0) {
        S.lv--;
        S.need = this.swarmNeed(S);
        this.swarmSay(S, 'Troppo lenti: il nodo arretra di un’ondata.');
      } else return this.swarmStop(S, 'Il nodo si spegne, annoiato.');
    }
    if (S.lv > 3) {
      const b = this.mobs.get(S.bid);
      if (!b) return this.swarmStop(S, 'Il nodo perde il suo capo.');
      if (cheb(b.x, b.y, S.x, S.y) > 26) {
        b.combatant = 0;
        this.teleport?.(b, S.x + 2, S.y + 2);
      }
      if (n > (S.hit || 0) && b.combatant) this.swarmBlow(S, b);
    } else if (n > (S.fillT || 0)) {
      S.fillT = n + 4000;
      for (const i of S.mobs) {
        const o = this.mobs.get(i);
        if (o && cheb(o.x, o.y, S.x, S.y) > 28) this.deleteMob(o);
      }
      this.swarmFill(S);
    }
    this.swarmPkt(S);
  },
  swarmPkt(S) {
    const b = S.lv > 3 && this.mobs.get(S.bid),
      q = {
        t: 'sw',
        n: S.n,
        lv: S.lv,
        have: S.have,
        need: S.need,
        c: S.c,
        boss: b ? Math.ceil((b.hits / b.maxHits) * 100) : undefined,
        bn: S.boss,
        on: S.on,
      };
    for (const s of this.sessions)
      if (s.mob) {
        const near = S.on && s.mob.x < OVER_W && cheb(s.mob.x, s.mob.y, S.x, S.y) <= PART;
        if (near) {
          s.swOn = S.k;
          const h = `${q.lv}|${q.have}|${q.need}|${q.boss}`;
          if (s.swH !== h) {
            s.swH = h;
            this.out(s, q);
          }
        } else if (s.swOn === S.k) {
          s.swOn = null;
          s.swH = null;
          this.out(s, { t: 'sw' });
        }
      }
  },
  swarmKill(t) {
    const S = this.swarms?.find((q) => q.k === t.sw);
    if (!S?.on) return;
    S.mobs.delete(t.id);
    for (const [i, d] of Object.entries(t.dmgBy || {})) S.who[i] = (S.who[i] || 0) + d;
    if (t.id === S.bid) return this.swarmWin(S, t);
    if (S.lv > 3) return;
    S.have++;
    S.last = this.now;
    if (S.have >= S.need) {
      S.lv++;
      S.have = 0;
      this.snd(S, 'powerdown', 20);
      if (S.lv > 3) return this.swarmBoss(S);
      S.need = this.swarmNeed(S);
      this.swarmSay(
        S,
        `Ondata ${S.lv + 1}: ne arrivano di peggiori.`,
        ['', 'Seconda ondata', 'Terza ondata', 'Ultima ondata'][S.lv],
      );
    }
    this.swarmPkt(S);
    if (S.mobs.size < 4) this.after(1200, () => this.swarmFill(S));
  },
  swarmBoss(S) {
    S.need = 1;
    const p = this.openAt(S.x + 2, S.y + 2, 4) || [S.x + 1, S.y + 1],
      np = Math.max(1, this.swarmNear(S).length),
      k = 0.65 + 0.6 * (np - 1),
      b = this.spawnMob(S.b, p[0], p[1], {
        home: [S.x, S.y],
        evt: 1,
        sw: S.k,
        boss: 1,
        big: 1.3,
        nohl: 1,
        bk: Math.min(1.1, 0.7 + np * 0.12),
      });
    b.name = S.boss;
    b.title = S.n;
    b.maxHits = b.hits = Math.round(S.hp * k);
    b.maxMana = b.mana = Math.max(b.mana, 400);
    for (const q of ['wrestling', 'tactics']) b.skills[q] = 90;
    if (b.skills.hacking) {
      b.skills.hacking = 62;
      b.skills.evalint = 45;
    } // picchia forte, ma i suoi programmi non devono uccidere da soli
    S.bid = b.id;
    S.hit = this.now + 7000;
    this.mobChanged(b);
    this.fx('rez', { x: b.x, y: b.y });
    this.fx('boom', { x: b.x, y: b.y });
    this.snd(b, 'boom', 22);
    this.swarmSay(S, `${S.boss} è qui.`, S.boss);
    const t = this.acquire(b, 18);
    if (t) b.combatant = t.id;
  },
  // il colpo grosso: si annuncia, e chi si sposta lo schiva
  swarmBlow(S, b) {
    S.hit = this.now + rnd(9000, 13000);
    if (chance(0.35)) {
      const T = SWARMS.find((q) => q.k === S.k).w[1][0].split(' ');
      this.say(b, '*chiama rinforzi*', 'emote');
      for (
        let i = 0;
        i < 1 + Math.min(3, this.swarmNear(S).length) && S.mobs.size < 2 + 2 * this.swarmNear(S).length;
        i++
      ) {
        const p = this.freeNear(b.x + rnd(-3, 3), b.y + rnd(-3, 3), 3);
        if (p) {
          const o = this.spawnMob(pick(T), p[0], p[1], { home: [S.x, S.y], evt: 1, sw: S.k });
          S.mobs.add(o.id);
          o.combatant = b.combatant;
          this.fx('rez', { x: o.x, y: o.y, n: 8 });
        }
      }
      return;
    }
    const t = this.mobs.get(b.combatant);
    if (!t) return;
    const x = t.x,
      y = t.y;
    this.over(b, '*sta caricando*', '#ffb03a');
    for (const p of this.swarmNear(S)) this.over(b, '*sta caricando*', '#ffb03a', p);
    this.near(x, y, { t: 'fx', k: 'doom', x, y, r: 2, ms: 1600, c: S.c });
    this.snd({ x, y }, 'count', 16);
    this.after(1600, () => {
      if (b.dead || b.gone || !S.on) return;
      this.fx('boom', { x, y });
      this.snd({ x, y }, 'boom', 20);
      for (const o of [...this.mobsNear(x, y, 2)])
        if (o !== b && !o.sw && !o.dead && (o.pl || o.owner) && !o.invul)
          this.damage(o, rnd(20, 32) * (this.setOf?.(o) === 'esoscheletro' ? 0.8 : 1), b, 'magic');
    });
  },
  swarmStop(S, x) {
    S.on = 0;
    S.cool = this.now + 2 * MIN;
    if (x) this.swarmSay(S, x);
    for (const i of S.mobs) {
      const o = this.mobs.get(i);
      if (o && !o.dead) this.deleteMob(o);
    }
    S.mobs.clear();
    const b = S.bid && this.mobs.get(S.bid);
    if (b && !b.dead) this.deleteMob(b);
    S.bid = 0;
    this.swarmPkt(S);
  },
  // premi: un chip a ciascuno, un secondo a chi ha fatto di più, crediti che piovono e un’arma specializzata
  swarmChip(p) {
    const r = Math.random(),
      v = r < 0.05 ? 120 : r < 0.2 ? 115 : r < 0.5 ? 110 : 105,
      mine = BOOST.filter((k) => this.skill(p, k) >= 65 && this.capOf(p, k) < v);
    return this.chip(mine.length && chance(0.65) ? pick(mine) : pick(BOOST), v);
  },
  swarmWin(S, b) {
    S.bid = 0;
    const tot = Object.values(S.who).reduce((a, v) => a + v, 0) || 1,
      L = Object.entries(S.who)
        .map(([i, v]) => [this.players.get(+i), v / tot])
        .filter(([p, v]) => p && this.sess(p) && v > 0.04)
        .sort((a, c) => c[1] - a[1]);
    S.cool = this.now + (this.cfg.swarmMin ?? 25) * MIN;
    S.on = 0;
    for (const i of S.mobs) {
      const o = this.mobs.get(i);
      if (o && !o.dead) this.deleteMob(o);
    }
    S.mobs.clear();
    L.forEach(([p, v], i) => {
      const C = [this.swarmChip(p)];
      if (i === 0 || chance(v)) C.push(this.swarmChip(p));
      for (const c of C) {
        this.giveItem(p, c);
        this.sys(p, `Ottieni un chip di potenziamento: ${SKILLS[c.sk].name}, tetto ${c.v}.`, '#ffe14d');
      }
      this.award(p, 22000, 9000);
      if (i === 0) {
        let w = this.magicItem(5);
        for (let g = 0; g < 30 && !ITEMS[w.t].wp; g++) {
          this.del(w);
          w = this.magicItem(5);
        }
        if (w.mg?.d) {
          w.mg.d = Math.max(3, w.mg.d);
          w.mg.sl = w.mg.sl || pick(SLAYS);
          w.ofn = DMG_NAMES[w.mg.d];
        }
        this.giveItem(p, w);
        this.sys(p, 'Il colpo decisivo è tuo: fra i resti c’è anche un’arma.', '#ffe14d');
      }
    });
    for (let i = 0; i < 14; i++) {
      const p = this.openAt(S.x + rnd(-8, 8), S.y + rnd(-8, 8), 2);
      if (!p) continue;
      this.after(300 + i * 160, () => {
        const c = this.item('credit', { n: rnd(180, 420) });
        this.ground(c, p[0], p[1]);
        c.decay = this.now + 10 * MIN;
        (this.decays = this.decays || new Set()).add(c.id);
        this.snd({ x: p[0], y: p[1] }, 'coins', 12);
      });
    }
    this.swarmSay(S, `${S.boss} è a terra. Il nodo si spegne.`, 'NODO SPENTO');
    this.swarmPkt(S);
    if (L[0]) this.gossip(`${L[0][0].name} ha abbattuto ${S.boss} e spento ${S.n.toLowerCase()}.`, true);
    void b;
  },
  // elenco per il terminale delle taglie
  swarmList(m) {
    return (this.swarms || []).map((S, i) => ({
      x: S.n,
      s: `${this.map.regionName(S.x, S.y) || 'zona selvaggia'}, a ${cheb(m.x, m.y, S.x, S.y)} passi. ${S.on ? `Sveglio: ${S.lv < 4 ? `ondata ${S.lv + 1}` : S.boss}` : S.cool > this.now ? 'Spento da poco' : 'Pronto'}`,
      b: [['w' + i, 'Segna']],
    }));
  },
};
USE.swnode = (w, m, it) => w.swarmGump(m, it);

export default (W) => {
  const P = W.prototype,
    { kill, bodyOf } = P;
  Object.assign(P, M);
  P.kill = function kl(t, by) {
    const s = t.sw && !t.pl;
    kill.call(this, t, by);
    if (s) this.swarmKill(t);
  };
  P.bodyOf = function bo(m) {
    const b = bodyOf.call(this, m);
    return m.big ? { ...b, s: (b.s || 1) * m.big } : b;
  };
};
