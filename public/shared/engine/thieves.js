// Ladri in piazza e «guardie!». Ogni tanto, in una città protetta, un passante si avvicina a un giocatore, gli guarda nello zaino e prova a
// sfilargli qualcosa. Ci si può scansare, inseguirlo o gridare: le guardie arrivano solo se qualcuno le chiama. La refurtiva segue le
// regole di scavenge.js: chi prende il ladro la ritrova, altrimenti finisce dal ricettatore.
import { ITEMS, itemName } from '../items.js';
import { cheb, dist, rnd, chance, pick, clamp } from '../const.js';

const MIN = 60000,
  RED = '#ff5a7a',
  AMBER = '#ffb03a',
  SHOUT = ['Al ladro!', 'Ha rubato qualcosa! L’ho visto!', 'Fermate quel ladro!', 'Qualcuno chiami le guardie!'],
  RUN = ['Troppo piano!', 'Ci vediamo!', 'Grazie del pensiero.', 'Levatevi!'];

const M = {
  // Chi può essere preso di mira adesso: in città, a piedi, all'aperto e senza protezione
  markable(p) {
    return (
      !p.dead &&
      !p.gm &&
      !p.yg &&
      !p.hidden &&
      !p.mount &&
      !p.ride &&
      !this.isRed(p) &&
      !this.isCrim(p) &&
      !this.inHall?.(p) &&
      this.map.guarded(p.x, p.y) &&
      this.now - (p.lastFight || 0) > 20000 &&
      !!this.stealable(p)
    );
  },
  // il bottino possibile: una parte dei crediti, oppure un oggetto leggero che non vale troppo
  stealable(p) {
    const B = this.bal.thieves,
      pk = this.pack(p);
    if (!pk) return null;
    const L = pk.items
        .map((i) => this.items.get(i))
        .filter(
          (it) =>
            it &&
            !it.bl &&
            !it.items &&
            it.t !== 'credit' &&
            !B.spare.includes(it.t) &&
            (ITEMS[it.t].p || 0) > 0 &&
            (ITEMS[it.t].w || 1) <= B.weight &&
            ITEMS[it.t].p <= B.worth,
        ),
      cr = this.find(p, 'credit', (i) => i.n >= B.credits && i.c === pk.id);
    if (cr && (!L.length || chance(0.65))) return [cr, clamp(Math.round(cr.n * rnd(...B.share) * 0.01), 5, B.most)];
    if (!L.length) return null;
    const it = pick(L);
    return [it, Math.min(it.n, Math.max(1, Math.floor(B.weight / (ITEMS[it.t].w || 0.1) / 4)))];
  },
  // il tempo si conta solo mentre si è in città
  thiefTick() {
    const B = this.bal.thieves;
    if (!B.on || this.cfg.extras === false) return;
    for (const s of this.sessions) {
      const p = s.mob;
      if (!p || !this.markable(p)) continue;
      const T = this.thiefT.get(p.id) || { ms: 0, at: B.first * MIN };
      this.thiefT.set(p.id, T);
      T.ms += 5000;
      if (T.ms < T.at) continue;
      if (this.sendThief(p)) Object.assign(T, { ms: 0, at: rnd(...B.every) * MIN });
      else T.ms -= 20000;
    }
  },
  sendThief(p) {
    const c = this.map.cityAt(p.x, p.y);
    if (!c || [...this.crooks].some((i) => this.map.cityAt(this.mobs.get(i)?.x, this.mobs.get(i)?.y) === c))
      return null;
    let at = null;
    for (let i = 0; i < 20 && !at; i++) {
      const x = p.x + rnd(-14, 14),
        y = p.y + rnd(-14, 14);
      if (cheb(x, y, p.x, p.y) < 9 || this.map.cityAt(x, y) !== c || this.tileBlocked(x, y) || this.map.b(x, y))
        continue;
      if (this.findPath({ x, y, npc: 1, human: 1 }, p.x, p.y, 1, 900)) at = [x, y];
    }
    if (!at) return null;
    const m = this.spawnMob('pickpocket', at[0], at[1], { npc: 1, temp: 1 });
    m.title = pick(['corriere', 'turista', 'operaio', 'grafico', 'fattorino']);
    if (m.female && m.title === 'fattorino') m.title = 'corriere';
    this.dress(m, pick(['shirt', 'tank']), pick([0xe03a9a, 0x3a6ad8, 0x4a4a5a, 0x3ac8a0]));
    this.dress(m, 'pants', pick([0x2a2e4a, 0x3a3a3a, 0x4a3a5a]));
    this.dress(m, 'sneakers', pick([0x2a2430, 0xe8e8f0]));
    this.dress(m, pick(['jacket', 'trench', 'bomber']), pick([0x3a3444, 0x2a4a6a, 0x6a2a2a]));
    if (chance(0.5)) this.dress(m, pick(['hood', 'cap', 'shades']), pick([0x3a3a52, 0x40f0ff, 0xffb03a]));
    m.thief = { v: p.id, st: 'come', end: this.now + 45000, tries: 0 };
    this.crooks.add(m.id);
    this.active.add(m.id);
    this.mobChanged(m);
    return m;
  },
  thiefThink(m) {
    const n = this.now,
      T = m.thief,
      B = this.bal.thieves,
      p = this.players.get(T.v);
    if (n < (m.para || 0) || n < (m.nextMove || 0)) return;
    if (T.st === 'run') return this.thiefRun(m, p);
    if (T.st === 'done' || !p || !this.sess(p) || n > T.end || !this.markable(p) || dist(m, p) > 24) {
      // lascia perdere: torna un passante e se ne va quando nessuno guarda
      T.st = 'done';
      if (![...this.sessions].some((s) => s.mob && dist(s.mob, m) < 16) || n > T.end + 60000) return this.thiefGone(m);
      return this.wander(m, 12);
    }
    if (T.st === 'come') {
      if (dist(m, p) <= 1) {
        T.st = 'peek';
        T.at = n + B.peek;
        m.nextMove = n + 300;
        this.face(m, p);
        const sk = Math.max(this.skill(p, 'detect'), this.skill(p, 'snooping'));
        if (chance(B.notice + sk / 250)) {
          T.seen = 1;
          this.sys(p, `${this.nameOf(m)} sta cercando di guardare nel tuo zaino!`, AMBER);
          this.snd(p, 'bag', 2);
        }
        return;
      }
      m.pace = 300;
      m.nextMove = n + m.pace;
      this.toward(m, p.x, p.y, 1);
      return;
    }
    // ha guardato: se la vittima si è spostata ci riprova, altrimenti allunga la mano
    if (dist(m, p) > 1) {
      if (++T.tries > 2) return (T.end = n);
      T.st = 'come';
      return;
    }
    if (n < T.at) return (m.nextMove = n + 120);
    this.thiefGrab(m, p);
  },
  thiefGrab(m, p) {
    const T = m.thief,
      B = this.bal.thieves,
      q = this.stealable(p),
      ok = q && chance(B.success),
      seen = chance((T.seen ? 0.25 : 0) + B.seen);
    this.anim(m, 'pick');
    if (!q || (!ok && !seen)) return (T.end = this.now); // non se n'è accorto nessuno
    let what = '';
    if (ok) {
      const [it, k] = q;
      what =
        it.t === 'credit'
          ? `${k} crediti`
          : k > 1
            ? `${k} ${ITEMS[it.t].np || ITEMS[it.t].n}`
            : itemName({ ...it, n: 1 });
      let g = it;
      if (k < it.n) {
        const { id, c, px, py, items, ...d } = it;
        g = this.item(it.t, { ...d, n: k });
        it.n -= k;
        this.itemChanged(it);
      }
      this.stash(m, g, p.id, true);
      p.dSt = true;
    }
    this.snd(p, 'steal', 6);
    // da qui in poi è un ricercato, ma le guardie arrivano solo se qualcuno le chiama
    m.npc = 0;
    m.crim = this.now + B.wanted * 1000;
    m.title = 'borseggiatore';
    Object.assign(T, { st: 'run', t0: this.now, end: this.now + B.wanted * 1000, path: null });
    this.mobChanged(m);
    const tell = () => {
      if (m.gone) return;
      this.sys(
        p,
        ok
          ? `${this.nameOf(m)} ti ha sfilato ${what}! Grida «guardie!» o rincorrilo.`
          : `${this.nameOf(m)} ha provato a derubarti. Ha le tasche vuote, ma le guardie lo vogliono.`,
        ok ? RED : AMBER,
      );
      const s = this.sess(p);
      if (s) this.out(s, { t: 'cry', ms: Math.max(0, m.thief.end - this.now), id: m.id });
      if (ok) this.swagPkt(p);
      for (const o of this.mobsNear(p.x, p.y, 7))
        if (o.npc && !o.dead && o.tp === 'npc' && this.sees(o, m)) {
          this.face(o, m);
          this.say(o, pick(SHOUT));
          break;
        }
    };
    if (seen) {
      tell();
      if (chance(0.6)) this.after(900, () => !m.gone && !m.dead && this.say(m, pick(RUN)));
    } else this.after(B.late, tell);
  },
  // una meta lontana dalla vittima, raggiungibile a piedi
  thiefRun(m, p) {
    const n = this.now,
      T = m.thief,
      B = this.bal.thieves;
    if (n > T.end || (n - T.t0 > 6000 && ![...this.sessions].some((s) => s.mob && dist(s.mob, m) <= B.lose))) {
      const s = p && this.sess(p);
      if (s && m.swag) this.sys(p, `Hai perso di vista ${this.nameOf(m)}.`, AMBER);
      return this.thiefGone(m);
    }
    if (!T.path?.length) {
      let b = null,
        bv = -1;
      for (let i = 0; i < 26; i++) {
        const x = m.x + rnd(-26, 26),
          y = m.y + rnd(-26, 26);
        if (this.tileBlocked(x, y) || this.map.b(x, y) || this.map.houseAt(x, y)) continue;
        const v = (p ? cheb(x, y, p.x, p.y) * 2 : 0) + cheb(x, y, m.x, m.y);
        if (v > bv) {
          bv = v;
          b = [x, y];
        }
      }
      T.path = b && this.findPath(m, b[0], b[1], 1, 2200);
      if (!T.path?.length) {
        m.nextMove = n + 300;
        if (p) this.away(m, p);
        return;
      }
    }
    m.pace = B.pace;
    m.nextMove = n + m.pace;
    const d = T.path.shift();
    if (!this.mstep(m, d)) T.path = null;
    else if (chance(B.trip)) {
      this.anim(m, 'dodge');
      m.nextMove = n + 900;
    }
  },
  thiefGone(m) {
    this.crooks.delete(m.id);
    this.deleteMob(m);
  },
};
export default (W) => {
  Object.assign(W.prototype, M);
  const P = W.prototype,
    { think, kill, callGuards, removeMob, initScavenge } = P;
  P.initScavenge = function init() {
    initScavenge.call(this);
    this.crooks = new Set();
    this.thiefT = new Map(); // giocatore -> minuti passati in città e quando tocca di nuovo a lui
  };
  P.think = function th(m) {
    if (!m.thief) return think.call(this, m);
    if (this.now < (m.nextThink || 0)) return;
    m.nextThink = this.now + 60;
    this.thiefThink(m);
  };
  // il grido vale anche per un ladro in fuga, purché sia a portata di voce
  P.callGuards = function cg(m) {
    for (const i of this.crooks) {
      const o = this.mobs.get(i);
      if (!o || o.dead || o.thief.st !== 'run' || !this.map.guarded(o.x, o.y)) continue;
      if (dist(m, o) > this.bal.thieves.hear) {
        if (o.thief.v !== m.id) continue;
        this.sys(m, `${this.nameOf(o)} è troppo lontano: avvicinati e grida di nuovo.`, AMBER);
        return;
      }
      this.snd(m, 'alarm', 24);
      this.guardStrike(o);
      return;
    }
    callGuards.call(this, m);
  };
  P.kill = function kl(t, by) {
    kill.call(this, t, by);
    if (t.thief) this.crooks.delete(t.id);
  };
  P.removeMob = function rm(m) {
    if (m.thief) this.crooks?.delete(m.id);
    removeMob.call(this, m);
  };
  W.everySlow('ladri', (w) => w.thiefTick());
};
