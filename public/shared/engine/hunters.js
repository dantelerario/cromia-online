// Cacciatori rossi. In T2A erano altri giocatori: qui sono assassini con un nome, una taglia e una memoria, così la strada resta pericolosa
// anche in pochi o da soli. Seguono chi si allontana dalla città, chiedono il pizzo, e se vincono si portano via tutto nel loro
// nascondiglio. La taglia sale a ogni vittima; chi li abbatte prende l'impianto cranico e lo incassa.
import { DUNGEONS } from '../atlas.js';
import { cheb, dist, rnd, chance, pick, clamp, OVER_W } from '../const.js';

const MIN = 60000,
  RED = '#ff3355',
  GREEN = '#5affc0',
  AMBER = '#ffb03a';
// nome, donna, come combatte
const ROSTER = [
  ['Falce', 0, 'predator'],
  ['Mantide', 1, 'predator'],
  ['Seidita', 0, 'gunner'],
  ['La Sarta', 1, 'predator'],
  ['Occhio Secco', 0, 'gunner'],
  ['Zero Sonno', 0, 'runner'],
  ['Buonanotte', 1, 'gunner'],
  ['Contropelo', 1, 'runner'],
];
const SAY = {
  ask: ['Zaino a terra, o ti ci metto io.', 'Questa strada ha un pedaggio.', 'Facciamo in fretta: dammi la mia parte.'],
  again: ['Di nuovo tu. Mi eri mancato al mio bilancio.', 'Ci conosciamo già. Sai come funziona.'],
  poor: ['Tasche vuote? Allora prendo il resto.', 'Niente crediti. Peggio per te.'],
  go: ['Tempo scaduto.', 'Hai scelto male.', 'Corri. Mi diverte di più.'],
  paid: ['Saggio. Alla prossima.', 'È stato un piacere.'],
  won: ['Un altro.', 'Dite a CromiaSec che alzi la taglia.'],
  home: ['Non finisce qui.', 'Torna a nasconderti dietro le guardie.'],
};

const M = {
  // chi rischia di incontrarli: a piedi, fuori città, non novizio, non in casa. Il tempo passato così si conta
  roams(p) {
    return (
      !p.dead &&
      !p.gm &&
      !p.yg &&
      !p.hidden &&
      !p.mount &&
      !p.ride &&
      p.x < OVER_W &&
      !this.inHall?.(p) &&
      !this.map.cityAt(p.x, p.y) &&
      !this.nearTown(p.x, p.y, 12) &&
      !this.map.houseAt(p.x, p.y) &&
      this.now - Math.max(p.movedAt || 0, p.lastFight || 0) < this.bal.hunters.idle * 1000
    );
  },
  // chi combatte non viene fermato: aspettano che abbia finito
  huntable(p) {
    if (!this.roams(p) || this.now - (p.lastFight || 0) < 8000) return false;
    return !this.mobsNear(p.x, p.y, 12).some((m) => !m.pl && !m.dead && m.combatant === p.id);
  },
  // vicino all'ingresso di un sotterraneo gli assassini aspettavano: il tempo corre di più
  hotSpot(p) {
    return DUNGEONS.some((d) => cheb(d.ex, d.ey, p.x, p.y) < 45);
  },
  huntTick() {
    const B = this.bal.hunters;
    if (!B.on || this.cfg.extras === false) return;
    for (const s of this.sessions) {
      const p = s.mob;
      if (!p || !this.roams(p)) continue;
      const T = this.huntT.get(p.id) || { ms: 0, at: B.first * MIN };
      this.huntT.set(p.id, T);
      T.ms += 5000 * (this.hotSpot(p) ? B.hot : 1);
      if (T.ms < T.at || !this.huntable(p)) continue;
      if (this.sendHunter(p)) Object.assign(T, { ms: 0, at: rnd(...B.every) * MIN });
      else T.ms -= 30000;
    }
  },
  bountyKey(h) {
    return `h:${h.i}:${h.g || 0}`;
  },
  // manda il cacciatore giusto per quel giocatore. Chi l'ha già incontrato torna più volentieri
  sendHunter(p) {
    const B = this.bal.hunters;
    if ([...this.packs.values()].some((q) => q.v === p.id)) return null;
    const free = this.hunters.filter(
        (h) => Date.now() > (h.out || 0) && ![...this.packs.values()].some((q) => q.h === h),
      ),
      old = free.filter((h) => h.met?.[p.id]),
      h = pick(old.length && chance(B.grudge) ? old : free);
    if (!h) return null;
    let at = null;
    for (let i = 0; i < 30 && !at; i++) {
      const a = Math.random() * 6.283,
        r = rnd(...B.from),
        x = Math.round(p.x + Math.cos(a) * r),
        y = Math.round(p.y + Math.sin(a) * r);
      if (this.map.cityAt(x, y) || this.tileBlocked(x, y) || this.map.b(x, y) || this.map.houseAt(x, y)) continue;
      if (this.findPath({ x, y }, p.x, p.y, 2, 1600)) at = [x, y];
    }
    if (!at) return null;
    const F = this.hunterPower(p),
      [name, fem, tp] = ROSTER[h.i],
      Q = { h, v: p.id, st: 'stalk', t: this.now, mobs: [] },
      make = (type, k, o) => {
        const q = this.freeNear(at[0], at[1], 3) || at,
          m = this.spawnMob(type, q[0], q[1], { home: at, hunt: Q, ...o });
        this.temperHunter(m, F, k);
        Q.mobs.push(m.id);
        this.active.add(m.id);
        return m;
      },
      m = make(tp, 1, { female: fem, name });
    m.title = fem ? 'cacciatrice rossa' : 'cacciatore rosso';
    m.lead = 1;
    for (let i = 0; i < Math.floor(F.mates); i++) make(pick(['thug', 'thug', 'gunner']), B.mate);
    for (const i of Q.mobs) this.mobChanged(this.mobs.get(i));
    const key = this.bountyKey(h);
    if (!this.bounties[key]) this.bounties[key] = { n: name, v: Math.round(F.bounty / 10) * 10, k: h.kills || 0 };
    this.packs.set(m.id, Q);
    Q.id = m.id;
    this.sys(p, 'Hai la sensazione che qualcuno ti segua.', AMBER);
    this.near(p.x, p.y, { t: 'snd', k: 'draw_blade', x: at[0], y: at[1] }, 26);
    return m;
  },
  // quanto deve essere forte chi viene a cercare questo giocatore
  hunterPower(p) {
    const sk = (l) => Math.max(...l.map((k) => this.skill(p, k))),
      v = clamp(
        sk(['swords', 'maces', 'fencing', 'guns', 'wrestling', 'hacking']) * 0.65 + sk(['tactics', 'evalint']) * 0.35,
        0,
        100,
      ),
      L = this.bal.hunters.power;
    let i = 1;
    while (i < L.length - 1 && v > L[i][0]) i++;
    const a = L[i - 1],
      b = L[i],
      q = (v - a[0]) / (b[0] - a[0]),
      [, skill, hits, blow, bounty] = a.map((x, k) => x + (b[k] - x) * q);
    return { skill, hits, blow, bounty, mates: q >= 1 ? b[5] : a[5] };
  },
  // k è la forza rispetto alla guida: i compari valgono circa la metà
  temperHunter(m, F, k) {
    const S = this.bal.hunters.style[m.tp] || [1, 1];
    for (const s in m.skills) m.skills[s] = Math.round((F.skill + rnd(-3, 3)) * (0.85 + 0.15 * k));
    m.str = Math.max(35, F.skill);
    m.dex = Math.max(60, F.skill);
    m.maxHits = m.hits = Math.round(F.hits * k * S[0]);
    m.maxStam = m.stam = m.dex;
    m.maxMana = m.mana = m.int;
    m.bk = F.blow * S[1] * (0.7 + 0.3 * k);
  },
  packMobs(Q) {
    return Q.mobs.map((i) => this.mobs.get(i)).filter((m) => m && !m.dead && !m.gone);
  },
  packSay(Q, k) {
    const m = this.mobs.get(Q.id);
    if (m && !m.dead) this.say(m, pick(SAY[k]));
  },
  packState(Q, st) {
    if (Q.st === st) return;
    Q.st = st;
    Q.t = this.now;
    const p = this.players.get(Q.v),
      L = this.packMobs(Q);
    for (const m of L) {
      m.combatant = st === 'attack' && p ? p.id : 0;
      m.goal = m.lure = m.path = null;
      m.nextMove = this.now + rnd(100, 500);
      if (st === 'attack') m.provoked = 0;
      this.mobChanged(m);
    }
    if (st !== 'ask' && p && this.sess(p)) this.out(this.sess(p), { t: 'gumpx', key: 'toll' });
  },
  // il pizzo: una parte dei crediti che si hanno addosso
  toll(p) {
    const B = this.bal.hunters,
      cr = this.credits(p);
    return cr < B.askMin ? 0 : Math.max(B.askMin, Math.ceil((cr * B.ask) / 10) * 10);
  },
  tollGump(Q, p) {
    const n = this.toll(p),
      B = this.bal.hunters,
      name = ROSTER[Q.h.i][0],
      b = this.bounties[this.bountyKey(Q.h)];
    Q.toll = n;
    this.gump(
      p,
      {
        key: 'toll',
        ti: name,
        w: 340,
        el: [
          { k: 'p', x: `${name} ti sbarra la strada e vuole ${n} crediti. Hai ${Math.round(B.wait / 1000)} secondi.` },
          {
            k: 'p',
            x: `Omicidi: ${Q.h.kills || 0}. Taglia: ${b?.v || 0} crediti.${Q.mobs.length > 1 ? ` Non è da solo: sono in ${Q.mobs.length}.` : ''}`,
          },
          {
            k: 'btns',
            l: [
              ['pay', `Paga ${n}`],
              ['no', 'Combatti'],
              ['run', 'Scappa'],
            ],
          },
        ],
      },
      (k) => {
        if (Q.st !== 'ask' || p.dead) return;
        if (k === 'pay' && this.pay(p, n, false)) {
          this.snd(p, 'coins');
          this.sys(p, `Hai pagato ${n} crediti a ${name}.`, AMBER);
          this.packSay(Q, 'paid');
          (Q.h.met = Q.h.met || {})[p.id] = 1;
          return this.packState(Q, 'leave');
        }
        if (k === 'no' || k === 'pay') return this.hunterStrike(Q);
        // chi scappa guadagna un paio di secondi; chi chiude la finestra ha tempo fino allo scadere
        if (k === 'run') Q.t = this.now - B.wait + 2200;
      },
    );
  },
  hunterStrike(Q) {
    if (Q.st === 'attack') return;
    this.packSay(Q, 'go');
    this.packState(Q, 'attack');
  },
  // Decide il branco, non il singolo. Si chiama a ogni pensiero di chi lo guida, o ogni cinque secondi se dorme
  packThink(Q) {
    const n = this.now,
      B = this.bal.hunters,
      p = this.players.get(Q.v),
      L = this.packMobs(Q),
      m = this.mobs.get(Q.id) || L[0];
    if (!L.length) return this.packs.delete(Q.id);
    const near = p && this.sess(p) ? Math.min(...L.map((o) => dist(o, p))) : 99,
      safe = p && this.map.guarded(p.x, p.y);
    switch (Q.st) {
      case 'stalk':
        if (near > 40 || safe || n - Q.t > 60000 || !p || p.dead || p.mount || p.ride)
          return this.packState(Q, 'leave');
        if (L.some((o) => o.combatant)) return this.hunterStrike(Q);
        if (near > B.speak || !L.some((o) => dist(o, p) <= B.speak && this.sees(o, p))) return;
        if (this.toll(p)) {
          this.packSay(Q, Q.h.met?.[p.id] ? 'again' : 'ask');
          this.packState(Q, 'ask');
          this.tollGump(Q, p);
        } else {
          this.packSay(Q, 'poor');
          this.packState(Q, 'attack');
        }
        return;
      case 'ask':
        if (!p || p.dead || safe) return this.packState(Q, 'leave');
        if (n - Q.t > B.wait || near > B.speak + 5 || L.some((o) => o.combatant)) return this.hunterStrike(Q);
        return;
      case 'attack':
        if (p?.dead) return; // ci pensa playerDeath
        if (!p || safe || near > 24 || n - Q.t > B.chase * 1000) {
          if (safe && near < 24) this.packSay(Q, 'home');
          return this.packState(Q, 'leave');
        }
        for (const o of L) if (!o.combatant && !o.casting && n > (o.flee || 0)) o.combatant = p.id;
        return;
      case 'loot': {
        // si svuota il corpo, poi si va al nascondiglio
        const c = this.items.get(Q.body),
          left = c?.items?.some((i) => this.lure(this.items.get(i)));
        if ((left && n - Q.t < 40000) || n - Q.t < 2500) return;
        const s = this.wildSpot(m, 30, 55);
        Q.den = s || [m.x, m.y];
        this.packState(Q, L.some((o) => o.swag) ? 'hide' : 'leave');
        return;
      }
      case 'hide':
        // se nessuno li vede arrivano subito; restano lì finché non hanno venduto tutto
        if (![...this.sessions].some((s) => s.mob && L.some((o) => dist(s.mob, o) < 26)))
          for (const o of L)
            if (cheb(o.x, o.y, ...Q.den) > 5) {
              const q = this.freeNear(Q.den[0] + rnd(-2, 2), Q.den[1] + rnd(-2, 2), 4);
              if (q) this.teleport(o, ...q);
            }
        for (const o of L) o.home = Q.den;
        if (n - Q.t > B.hide * MIN || !L.some((o) => o.swag)) this.packState(Q, 'leave');
        return;
      default: {
        const seen = [...this.sessions].some((s) => s.mob && L.some((o) => dist(s.mob, o) < 24));
        if (!seen || n - Q.t > 30000) this.packGone(Q);
      }
    }
  },
  packGone(Q) {
    this.packs.delete(Q.id);
    for (const o of this.packMobs(Q)) this.deleteMob(o);
  },
  hunterThink(m) {
    const Q = m.hunt,
      n = this.now;
    if (m.lead || !this.mobs.has(Q.id)) this.packThink(Q);
    if (m.gone || n < (m.nextMove || 0)) return;
    const p = this.players.get(Q.v);
    m.pace = this.bal.hunters.pace;
    const go = (x, y, r) => {
      m.nextMove = n + m.pace;
      this.toward(m, x, y, r);
    };
    if (Q.st === 'stalk' && p) go(p.x, p.y, 3);
    else if (Q.st === 'ask' && p) {
      if (dist(m, p) > 3) go(p.x, p.y, 3);
      else {
        this.face(m, p);
        m.nextMove = n + 400;
      }
    } else if (Q.st === 'leave' && p) {
      m.nextMove = n + m.pace;
      this.away(m, p);
    } else if (Q.st === 'hide') {
      if (cheb(m.x, m.y, ...Q.den) > 3) go(...Q.den, 2);
      else {
        m.nextMove = n + rnd(2500, 6000);
        if (chance(0.4)) this.anim(m, pick(['look', 'wrist', 'drink']), 1800);
      }
    }
  },
  // La vittima di un cacciatore: la taglia sale e la notizia gira
  hunterWon(Q, p) {
    const h = Q.h,
      B = this.bal.hunters,
      b = this.bounties[this.bountyKey(h)],
      name = ROSTER[h.i][0];
    h.kills = (h.kills || 0) + 1;
    (h.met = h.met || {})[p.id] = (h.met[p.id] || 0) + 1;
    if (b) {
      b.k = h.kills;
      b.v = Math.min(B.top, Math.round((b.v * (1 + B.grow)) / 10) * 10);
      this.gossip(`${name} ha colpito ancora. La vittima è ${p.name}, la taglia sale a ${b.v} crediti.`, 1);
    }
    Q.body = [...this.itemsNear(p.x, p.y, 1)].find((c) => c.t === 'corpse' && c.player === p.id)?.id;
    this.packSay(Q, 'won');
    this.packState(Q, 'loot');
  },
  // L'impianto cranico finisce nei resti: si consegna a un agente, in banca o a un terminale delle taglie
  hunterFell(m, x, y, by) {
    const Q = m.hunt;
    if (!m.lead) return;
    const h = Q.h,
      key = this.bountyKey(h),
      name = ROSTER[h.i][0],
      K = this.owner(by);
    for (const c of this.itemsNear(x, y, 0))
      if (c.t === 'corpse' && !c.player && c.tp === m.tp && !c.hx) {
        c.hx = 1;
        this.putIn(this.item('implant', { nm: `impianto cranico di ${name}`, who: key }), c);
        break;
      }
    h.out = Date.now() + this.bal.hunters.rest * MIN;
    h.g = (h.g || 0) + 1;
    h.kills = 0;
    if (K?.pl) {
      this.sys(K, `${name} è a terra. Porta il suo impianto cranico a un terminale delle taglie.`, GREEN);
      this.gossip(`${K.name} ha abbattuto ${name}.`, 1);
    }
    // chi resta senza guida scappa
    for (const o of this.packMobs(Q)) o.flee = this.now + 4000;
    this.packState(Q, 'leave');
  },
  headsOf(m) {
    const p = this.pack(m);
    return p ? [...this.deep(p)].filter((i) => i.t === 'implant' && this.bounties[i.who] && i.who !== m.id) : [];
  },
};

export default (W) => {
  Object.assign(W.prototype, M);
  const P = W.prototype,
    { think, kill, playerDeath, initScavenge, scavRules, toJSON, load, mobPkt, harmful, hostile, spellScalar } = P;
  P.initScavenge = function init() {
    initScavenge.call(this);
    this.packs = new Map();
    this.huntT = new Map();
    this.hunters = ROSTER.map((q, i) => ({ i }));
  };
  P.think = function th(m) {
    const Q = m.hunt;
    if (!Q) return think.call(this, m);
    if (this.now < (m.nextThink || 0)) return;
    if (Q.st === 'attack' || Q.st === 'loot') {
      if (m.lead || !this.mobs.has(Q.id)) this.packThink(Q);
      if (!m.gone) think.call(this, m);
      return;
    }
    // chi li attacca nel nascondiglio, o mentre se ne vanno, trova pane per i suoi denti
    if (m.combatant || (Q.st === 'hide' && this.acquire(m, 8))) {
      if (m.lead || !this.mobs.has(Q.id)) this.packThink(Q);
      if (!m.gone) think.call(this, m);
      return;
    }
    m.nextThink = this.now + 80;
    this.hunterThink(m);
  };
  // hanno fretta: svuotano il corpo prima delle bestie, e portano via tutto
  P.scavRules = function sr(m) {
    return m.hunt ? { ...this.bal.scavenge, ...this.bal.hunters.sack } : scavRules.call(this, m);
  };
  // i loro programmi seguono la stessa misura dei colpi
  P.spellScalar = function ss(m, t) {
    return spellScalar.call(this, m, t) * (m.hunt ? m.bk : 1);
  };
  // finché seguono o trattano non saltano addosso a nessuno
  P.hostile = function ho(m, o) {
    if (m.hunt && ['stalk', 'ask', 'leave'].includes(m.hunt.st)) return false;
    return hostile.call(this, m, o);
  };
  P.harmful = function hf(a, t, silent) {
    const r = harmful.call(this, a, t, silent);
    if (r && t.hunt && this.owner(a).pl && ['stalk', 'ask'].includes(t.hunt.st)) {
      t.hunt.v = this.owner(a).id;
      this.hunterStrike(t.hunt);
    }
    return r;
  };
  P.playerDeath = function pd(t, K) {
    playerDeath.call(this, t, K);
    if (!t.dead) return;
    for (const Q of this.packs.values()) if (Q.v === t.id && ['attack', 'ask'].includes(Q.st)) this.hunterWon(Q, t);
  };
  P.kill = function kl(t, by) {
    const { x, y, hunt } = t;
    kill.call(this, t, by);
    if (hunt) this.hunterFell(t, x, y, by);
  };
  P.mobPkt = function mp(m, v) {
    const p = mobPkt.call(this, m, v);
    if (m.hunt && m.lead) p.hx = 1; // il nome rosso si legge da lontano
    return p;
  };
  P.toJSON = function tj() {
    return { ...toJSON.call(this), hunters: this.hunters };
  };
  P.load = function ld(d) {
    load.call(this, d);
    for (const h of d?.hunters || []) if (this.hunters[h.i]) Object.assign(this.hunters[h.i], h);
  };
  W.everySlow('cacciatori', (w) => {
    w.huntTick();
    // i branchi lontani da tutti non pensano da soli
    for (const Q of [...w.packs.values()]) if (!w.active.has(Q.id)) w.packThink(Q);
  });
};
