// Cose che succedono anche se nessuno le ha chieste: capsule che cadono, blackout, bersagli rari, stazioni occupate, mercati di passaggio, notti limpide. E le notizie che ne nascono.
import { cheb, rnd, chance, pick, clamp, OVER_W } from '../const.js';
import { MOBS } from '../mobs.js';
import { CITIES } from '../map.js';
import { NESTS, jobLevel } from './contracts.js';

const BIG = [
    ['ettin', 'Tonnellata'],
    ['ogre', 'Il Gradino'],
    ['troll', 'Mezzanotte'],
    ['drake', 'Vedova Bianca'],
    ['dragon', 'La Signora del Fumo'],
  ],
  MIN = 60000;
const al = (r) => r || 'terra di nessuno';

const M = {
  // --- Notizie ---------------------------------------------------------------------------------------------------------
  gossip(x, big) {
    const L = this.newsL || (this.newsL = []);
    if (L.some((q) => q.x === x && this.now - q.t < 5 * MIN)) return;
    L.push({ x, t: this.now });
    if (L.length > 30) L.shift();
    if (big) this.cast({ t: 'news', x });
  },
  // l'ultima impresa di qualcuno di cui la gente parla ancora
  fameOf(p) {
    const q = (this.newsL || []).filter((o) => o.x.startsWith(p.name + ' ') && this.now - o.t < 45 * MIN).at(-1);
    return q && q.x.slice(p.name.length + 1).replace(/\.$/, '');
  },

  // --- Regia -------------------------------------------------------------------------------------------------------------
  eventTick() {
    const P = [...this.sessions].map((s) => s.mob).filter((m) => m && !m.dead);
    if (!P.length) {
      this.evNext = 0;
      return;
    }
    if (!this.evNext) this.evNext = this.now + rnd(3, 5) * MIN;
    const E = this.ev;
    if (E) {
      if (this.now > E.until) this.endEvent(0);
      else this[`tick_${E.k}`]?.(E);
      return;
    }
    if (this.now < this.evNext || this.cfg.events === false) return;
    const S = P.filter((m) => m.x < OVER_W);
    if (!S.length) return;
    const L = ['pod', 'pod', 'blackout', 'big', 'raid', 'market', 'sky'];
    if (!this.startEvent(pick(L.filter((k) => k !== this.evLast)), pick(S))) this.evNext = this.now + 20000;
  },
  startEvent(k, m) {
    if (this.ev) this.endEvent(0);
    const lv = clamp(
        jobLevel(m, (a, q) => this.skill(a, q)),
        0,
        4,
      ),
      E = { k, lv, t: this.now, mobs: [], who: new Set() };
    if (!this[`ev_${k}`](E, m)) return false;
    this.ev = E;
    this.evLast = k;
    this.evPkt();
    return true;
  },
  evPkt(s) {
    const E = this.ev,
      q = E ? { t: 'ev', k: E.k, n: E.n, to: E.to || null, city: E.city, left: E.until - this.now } : { t: 'ev' };
    if (s) this.out(s, q);
    else this.cast(q);
  },
  endEvent(ok) {
    const E = this.ev;
    if (!E) return;
    this.ev = null;
    this.evNext = this.now + rnd(7, 13) * MIN;
    for (const i of E.mobs) {
      const o = this.mobs.get(i);
      if (o && !o.dead) {
        if (o.combatant)
          this.after(MIN, () => {
            if (!o.gone && !o.dead) this.deleteMob(o);
          });
        else this.deleteMob(o);
      }
    }
    if (E.item) {
      const it = this.items.get(E.item);
      if (it) ((it.decay = this.now + 3 * MIN), this.decays?.add(it.id));
    }
    if (ok && E.pay)
      for (const id of E.who) {
        const p = this.players.get(id);
        if (p && this.sess(p)) {
          this.payout(p, E.pay);
          this.award(p, Math.min(p.fame + 800, 12000), Math.min(p.karma + 500, 9000));
          this.sys(p, `${E.n}: ricompensa di ${E.pay} crediti.`, '#5affc0');
        }
      }
    this.evPkt();
  },
  // un punto fuori città a portata di chi gioca
  wildSpot(m, a, b) {
    for (let i = 0; i < 60; i++) {
      const q = Math.random() * 6.283,
        r = rnd(a, b),
        p = this.openAt(Math.round(m.x + Math.cos(q) * r), Math.round(m.y + Math.sin(q) * r), 5);
      if (p && !this.map.cityAt(...p) && !this.nearTown(p[0], p[1], 18) && this.roomy(p)) return p;
    }
    return null;
  },
  evPack(E, L, p, o = {}) {
    for (const [t, n] of L)
      for (let i = 0; i < n; i++) {
        const q = this.freeNear(p[0] + rnd(-5, 5), p[1] + rnd(-5, 5), 4);
        if (q) E.mobs.push(this.spawnMob(t, q[0], q[1], { home: p, evt: 1, ...o }).id);
      }
  },
  evAlive(E) {
    return E.mobs.filter((i) => this.mobs.has(i)).length;
  },

  // capsula di rifornimenti: chi arriva primo la apre, ma non è mai sola
  ev_pod(E, m) {
    const p = (chance(0.6) && this.wildSpot(m, 11, 26)) || this.wildSpot(m, 40, 120);
    if (!p) return false;
    E.to = p;
    E.until = this.now + 10 * MIN;
    E.n = 'Capsula di rifornimenti';
    const it = this.item('pod', { ns: 1, nd: 1, fix: 1 });
    this.ground(it, p[0], p[1]);
    this.block?.(it);
    E.item = it.id;
    this.putIn(this.item('credit', { n: rnd(120, 260) * (E.lv + 1) }), it);
    for (let i = 0; i < 3 + E.lv; i++) this.putIn(this.randomLoot(E.lv + 1), it);
    if (chance(0.5)) this.putIn(this.magicItem(E.lv + 1), it);
    this.near(p[0], p[1], { t: 'fx', k: 'podfall', x: p[0], y: p[1] }, 90);
    this.evPack(E, NESTS[E.lv].slice(0, -1), p);
    this.gossip(`È caduta una capsula di rifornimenti Orizzonte: ${al(this.map.regionName(...p))}.`, 1);
    return true;
  },
  podOpened(m, it) {
    const E = this.ev;
    if (!E || E.item !== it.id || E.open) return;
    E.open = 1;
    this.gossip(`${m.name} ha aperto la capsula caduta a ${al(this.map.regionName(it.x, it.y))}.`, 1);
    E.until = Math.min(E.until, this.now + 90000);
    E.to = null;
    this.evPkt();
  },
  // blackout: una città al buio, e chi ne approfitta
  ev_blackout(E, m) {
    const c = this.map.cityAt(m.x, m.y) || CITIES[0];
    if (!c.guard) return false;
    E.city = c.id;
    E.n = `Blackout: ${c.n}`;
    E.until = this.now + 2.5 * MIN;
    E.pay = 150 + E.lv * 120;
    for (let k = 0; k < 7; k++) {
      const p = this.openAt(c.plaza.x + 9 + rnd(-34, 34), c.plaza.y + 9 + rnd(-34, 34), 6);
      if (!p) continue;
      const o = this.spawnMob(pick(E.lv > 1 ? ['thug', 'gunner', 'runner'] : ['thug', 'thug', 'ratman']), p[0], p[1], {
        home: p,
        evt: 1,
        looter: 1,
      });
      E.mobs.push(o.id);
      if (chance(0.4))
        this.after(rnd(2000, 9000), () => {
          if (!o.gone && !o.dead)
            this.say(o, pick(['Tutto gratis, stasera!', 'Prendi il distributore!', 'Al buio siamo tutti uguali.']));
        });
    }
    this.gossip(`Blackout a ${c.n}: niente luci, gli agenti sono sommersi di chiamate.`, 1);
    for (const o of this.mobsNear(c.plaza.x + 9, c.plaza.y + 9, 30))
      if (o.npc && o.tp === 'npc' && !o.vendor && chance(0.4)) {
        o.job = null;
        this.say(
          o,
          pick(['La luce! È andata la luce!', 'Di nuovo?', 'Restate vicini.', 'Accendete qualcosa!']),
          'chat',
        );
      }
    return true;
  },
  tick_blackout(E) {
    if (!this.evAlive(E)) {
      this.gossip(`${CITIES[E.city].n} riaccende le insegne: i saccheggiatori sono stati fermati.`, 1);
      this.endEvent(1);
    }
  },
  // bersaglio fuori scala
  ev_big(E, m) {
    const p = this.wildSpot(m, 60, 160),
      k = clamp(E.lv, 0, 4),
      [tp, n] = BIG[k];
    if (!p) return false;
    const o = this.spawnMob(tp, p[0], p[1], { home: p, evt: 1, boss: 1 });
    o.name = n;
    o.title = 'bersaglio raro';
    o.maxHits = o.hits = Math.round(o.maxHits * 1.8);
    this.mobChanged(o);
    E.mobs = [o.id];
    E.to = p;
    E.n = `Bersaglio raro: ${n}`;
    E.until = this.now + 14 * MIN;
    E.pay = 400 + k * 700;
    this.gossip(`Avvistato ${n}, ${MOBS[tp].n}: ${al(this.map.regionName(...p))}. C’è una ricompensa.`, 1);
    return true;
  },
  tick_big(E) {
    const o = this.mobs.get(E.mobs[0]);
    if (!o) return this.endEvent(E.who.size);
    if (cheb(o.x, o.y, ...E.to) > 8) {
      E.to = [o.x, o.y];
      this.evPkt();
    }
  },
  // stazione occupata: due ondate
  ev_raid(E, m) {
    const L = this.map.pois.filter(
      (p) => p.t === 'station' && cheb(p.x, p.y, m.x, m.y) < 420 && cheb(p.x, p.y, m.x, m.y) > 30,
    );
    if (!L.length) return false;
    const s = pick(L),
      p = this.openAt(s.x, s.y, 10);
    if (!p) return false;
    E.to = p;
    E.n = 'Stazione occupata';
    E.until = this.now + 12 * MIN;
    E.pay = 300 + E.lv * 350;
    E.w = 1;
    this.evPack(E, NESTS[E.lv].slice(0, -1), p);
    this.gossip(`Occupata la stazione di servizio: ${al(this.map.regionName(...p))}. Si cercano volontari.`, 1);
    return true;
  },
  tick_raid(E) {
    if (this.evAlive(E)) return;
    if (E.w === 1) {
      E.w = 2;
      this.evPack(E, [...NESTS[E.lv].slice(0, -1), [NESTS[E.lv].at(-1), 1]], E.to);
      this.near(E.to[0], E.to[1], { t: 'sys', x: 'Arrivano i rinforzi!', c: '#ff5a7a', big: 1 });
      return;
    }
    this.endEvent(1);
    this.gossip(
      `Liberata la stazione di ${al(this.map.regionName(...E.to))}. La benzina è ancora finta, ma è nostra.`,
      1,
    );
  },
  // la contrabbandiera arriva, vende, sparisce
  ev_market(E, m) {
    const c = CITIES.filter((q) => q.plaza).sort((a, b) => cheb(a.cx, a.cy, m.x, m.y) - cheb(b.cx, b.cy, m.x, m.y))[
        rnd(0, 1)
      ],
      p = this.freeNear(c.plaza.x + 6, c.plaza.y + 12, 5);
    if (!p) return false;
    this.spawnNpc({ v: 'smuggler', x: p[0], y: p[1], city: c.id, w: 2 });
    const o = [...this.mobsNear(p[0], p[1], 5)].find((q) => q.vt === 'smuggler');
    if (!o) return false;
    o.name = 'Nera';
    o.npcDef = null;
    o.r = 1;
    this.mobChanged(o);
    E.mobs = [o.id];
    E.to = [o.x, o.y];
    E.city = c.id;
    E.n = 'La contrabbandiera';
    E.until = this.now + 8 * MIN;
    this.after(2500, () => {
      if (!o.gone) this.say(o, 'Roba che non esiste, a prezzi che non ricorderete. Otto minuti!');
    });
    this.gossip(`In piazza a ${c.n} c’è la contrabbandiera. Resta otto minuti.`, 1);
    return true;
  },
  // notte limpida: per un poco si vede il cielo
  ev_sky(E, m) {
    if (this.rain) {
      this.rain = false;
      this.cast({ t: 'weather', rain: false });
    }
    E.n = 'Cielo limpido';
    E.until = this.now + 4 * MIN;
    for (const s of this.sessions)
      if (s.mob)
        for (const o of this.mobsNear(s.mob.x, s.mob.y, 16))
          if (o.npc && o.tp === 'npc' && chance(0.6))
            this.after(rnd(1500, 9000), () => {
              if (o.gone || o.talk) return;
              o.job = null;
              o.nextMove = this.now + 5000;
              this.anim(o, pick(['look', 'point', 'look']), 2600);
              if (chance(0.5))
                this.say(
                  o,
                  pick([
                    'Guarda su.',
                    'Sono… stelle?',
                    'Mia madre me le disegnava.',
                    'Non fotografarlo. Guardalo.',
                    'Dura poco. Dura sempre poco.',
                  ]),
                  'chat',
                );
            });
    this.gossip(
      m.story?.end === 'wake'
        ? 'Per qualche minuto il cielo sopra il continente è limpido. Nessuno sa spiegare perché.'
        : 'Lo smog si è aperto: per qualche minuto si vede il cielo.',
      1,
    );
    return true;
  },
  // chi partecipa davvero viene ricompensato
  evKill(t, D) {
    const E = this.ev;
    if (!E || !E.mobs.includes(t.id)) return;
    for (const [id, n] of Object.entries(D || {})) if (n > t.maxHits * 0.08 && this.players.has(+id)) E.who.add(+id);
    if (E.k === 'big') {
      const p = this.players.get(+Object.entries(D || {}).sort((a, b) => b[1] - a[1])[0]?.[0]);
      if (p) this.gossip(`${p.name} ha abbattuto ${t.name}.`, 1);
    }
  },
};
export default (W) => {
  Object.assign(W.prototype, M);
  const { kill, storyTick } = W.prototype;
  W.prototype.kill = function killed(t, by) {
    const D = t.evt && t.dmgBy;
    kill.call(this, t, by);
    if (D) this.evKill(t, D);
  };
  W.everySlow('eventi', (w) => w.eventTick());
  W.prototype.storyTick = function tick(m, s) {
    if (!s.evOn) {
      s.evOn = 1;
      if (this.ev) this.evPkt(s);
    }
    storyTick.call(this, m, s);
  };
};
