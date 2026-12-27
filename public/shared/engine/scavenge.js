// Chi ti uccide ti fruga. Le creature che hanno le mani raccolgono dal corpo di un giocatore, a cominciare dai crediti, e se lo portano
// dietro: chi le abbatte ritrova tutto nei resti. Il derubato vede chi ha la sua roba e dove va. Se passa troppo tempo la roba finisce
// dal ricettatore, che la rivende. Qui sta anche il modo di rivestirsi in un colpo solo dopo una morte.
import { ITEMS, itemName } from '../items.js';
import { MOBS } from '../mobs.js';
import { dist, rnd, chance, pick } from '../const.js';

const MIN = 60000,
  RED = '#ff5a7a',
  GREEN = '#5affc0',
  TAKE = ['Questo non ti serve più.', 'Guarda cosa abbiamo qui.', 'Mio.', 'Bello. Lo tengo.', 'Paga lui, stasera.'],
  DONE = ['Andiamo.', 'Via, prima che torni.', 'Bella serata.'];

const M = {
  scavengers() {
    return (this.scavSet = this.scavSet || new Set(this.bal.scavenge.who.split(' ')));
  },
  // come fruga una creatura: tempi, vista, quanti pezzi porta
  scavRules() {
    return this.bal.scavenge;
  },
  // quanto fa gola un oggetto: prima i crediti
  lure(it) {
    if (!it) return 0;
    if (it.t === 'credit' || it.t === 'check') return 1e6;
    return (ITEMS[it.t].p || 0) * it.n;
  },
  // Una creatura senza bersaglio cerca un corpo da svuotare. Restituisce vero se se ne sta occupando
  scavenge(m) {
    const B = this.scavRules(m),
      n = this.now;
    // i passi si fanno appena si può, altrimenti la creatura torna a passeggiare; la ricerca invece ogni tanto
    if (!m.scC && n < (m.scT || 0)) return false;
    m.scT = n + 300;
    if ((m.swag?.n || 0) >= B.pieces) return false;
    const rich = (q) => !!q?.items?.some((i) => this.lure(this.items.get(i)));
    let c = m.scC ? this.items.get(m.scC) : null;
    if (!rich(c)) {
      c = null;
      m.scC = 0;
      let bd = B.sight + 1;
      for (const id of this.bodies) {
        const q = this.items.get(id);
        if (!q) {
          this.bodies.delete(id);
          continue;
        }
        const d = dist(m, q);
        if (d >= bd || n < q.fell + B.wait || !rich(q)) continue;
        if (!this.sees(m, q)) continue;
        bd = d;
        c = q;
      }
      if (!c) return false;
      m.scC = c.id;
      m.scF = 0;
      m.nextMove = Math.min(m.nextMove || 0, n + 400);
    }
    if (n < (m.nextMove || 0)) return true;
    m.goal = m.lure = null;
    if (dist(m, c) > 1) {
      m.pace = MOBS[m.tp].spd || 400;
      m.nextMove = n + m.pace;
      const x = m.x,
        y = m.y;
      this.toward(m, c.x, c.y, 1);
      if (m.x === x && m.y === y && ++m.scF > 8) {
        m.scC = 0;
        m.scT = n + 15000; // non ci arriva: per un po' lascia perdere
        return false;
      }
      return true;
    }
    this.rob(m, c);
    m.nextMove = n + rnd(...B.every);
    return true;
  },
  // prende il pezzo che vale di più e lo mette nella propria sacca
  rob(m, c) {
    const it = c.items.map((i) => this.items.get(i)).sort((a, b) => this.lure(b) - this.lure(a))[0];
    if (!it || !this.lure(it)) return (m.scC = 0);
    const cr = it.t === 'credit' ? it.n : 0;
    this.stash(m, it, c.player);
    this.face?.(m, c);
    this.anim(m, 'pick');
    this.snd(m, cr ? 'coins' : 'steal', 10);
    const talks = MOBS[m.tp].say || MOBS[m.tp].human,
      left = c.items.some((i) => this.lure(this.items.get(i)));
    if (talks && n0(m) && chance(0.6)) this.say(m, pick(TAKE));
    else if (talks && !left && chance(0.7)) this.say(m, pick(DONE));
    if (!left || m.swag.n >= this.scavRules(m).pieces) m.scC = 0;
  },
  // mette un oggetto rubato nella sacca di chi l'ha preso e avvisa il derubato
  stash(m, it, vid, quiet) {
    if (!m.equip.pack) {
      const p = this.item('pack', { bl: 1 });
      p.c = m.id;
      m.equip.pack = p.id;
    }
    const S = m.swag || (m.swag = { n: 0, of: {}, ids: {} }),
      first = !S.of[vid],
      O = S.of[vid] || (S.of[vid] = { cr: 0, n: 0 }),
      got = it.t === 'credit' ? it.n : 0;
    if (got) O.cr += got;
    else O.n++;
    S.n++;
    S.until = this.now + this.bal.scavenge.keep * MIN;
    const q = this.putIn(it, this.items.get(m.equip.pack));
    if (!got) S.ids[q.id] = vid;
    this.carriers.add(m.id);
    const p = this.players.get(+vid);
    if (quiet) return;
    if (first && p && this.sess(p)) {
      this.sys(p, `${cap(this.nameOf(m))} ha preso la tua roba! Segui la freccia rossa per riprendertela.`, RED);
      this.snd(p, 'steal', 4);
    }
    this.swagPkt(p);
  },
  // chi ha la roba di un giocatore: [nome, x, y, crediti, pezzi, id, 1 se sono resti]
  swagOf(p) {
    const L = [];
    for (const id of this.carriers) {
      const m = this.mobs.get(id),
        O = m?.swag?.of[p.id];
      if (O) L.push([this.nameOf(m), m.x, m.y, O.cr, O.n, m.id, 0]);
    }
    for (const id of this.spilled) {
      const c = this.items.get(id),
        O = c?.swag?.[p.id];
      if (!c?.items.length) this.spilled.delete(id);
      else if (O) L.push([c.nm, c.x, c.y, O.cr, O.n, c.id, 1]);
    }
    return L;
  },
  swagPkt(p) {
    const s = p && this.sess(p);
    if (!s) return;
    const l = this.swagOf(p);
    if (!l.length && !s.swOn) return;
    s.swOn = l.length > 0;
    this.out(s, { t: 'swag', l });
  },
  swagTick() {
    for (const id of this.carriers) {
      const m = this.mobs.get(id);
      if (!m?.swag) this.carriers.delete(id);
      else if (this.now > m.swag.until) this.swagSold(m);
    }
    if (this.carriers.size || this.spilled.size)
      for (const s of this.sessions) if (s.mob && (s.swOn || this.carriers.size)) this.swagPkt(s.mob);
    for (const k in this.fenced) {
      this.fenced[k] = this.fenced[k].filter((q) => Date.now() - q.t < this.bal.fence.days * 24 * 60 * MIN);
      if (!this.fenced[k].length) delete this.fenced[k];
    }
  },
  // la roba passa di mano: gli oggetti al ricettatore, i crediti sono andati
  swagSold(m, quiet) {
    const S = m.swag,
      p = this.items.get(m.equip.pack);
    m.swag = null;
    this.carriers.delete(m.id);
    if (!S || !p) return;
    const who = new Set();
    for (const id in S.ids) {
      const it = this.items.get(+id);
      if (it?.c !== p.id) continue;
      this.toFence(S.ids[id], it);
      who.add(S.ids[id]);
    }
    for (const it of [...p.items]) if (this.items.get(it)?.t === 'credit') this.del(this.items.get(it));
    for (const id in S.of) {
      const o = this.players.get(+id);
      if (!o || !this.sess(o)) continue;
      if (!quiet)
        this.sys(
          o,
          who.has(id) || who.has(+id)
            ? `${cap(this.nameOf(m))} ha rivenduto la tua roba: chiedi a un ricettatore.`
            : `${cap(this.nameOf(m))} ha già speso i tuoi crediti.`,
          '#ffb03a',
        );
      this.swagPkt(o);
    }
  },

  // --- Ricettatore ---------------------------------------------------------------------------------------------------
  toFence(pid, it) {
    const L = this.fenced[pid] || (this.fenced[pid] = []);
    for (const i of [...(it.items || [])]) this.toFence(pid, this.items.get(i));
    if (it.t !== 'credit') {
      const { id, c, px, py, gnd, items, ...d } = it;
      L.push({ it: d, p: Math.max(2, Math.ceil(this.sellPrice(it) * it.n * this.bal.fence.ask)), t: Date.now() });
      if (L.length > this.bal.fence.max) L.shift();
    }
    this.del(it);
  },
  fenceGump(m, v) {
    const L = this.fenced[m.id] || [];
    this.gump(
      m,
      {
        key: 'fence',
        ti: 'Roba tua, forse',
        w: 360,
        el: [
          {
            k: 'p',
            x: L.length
              ? `Me l’hanno portata, non faccio domande. La tengo ${this.bal.fence.days} giorni, poi la vendo a chi capita.`
              : 'Di tuo non è rimasto niente.',
          },
          {
            k: 'list',
            l: L.map((q, i) => ({ ic: q.it.t, x: itemName(q.it), s: `${q.p} crediti`, b: [[`b${i}`, 'Ricompra']] })),
          },
        ],
      },
      (b) => {
        const q = b?.[0] === 'b' && L[+b.slice(1)];
        if (!q || v.gone || dist(m, v) > 8 || !(this.fenced[m.id] || []).includes(q)) return;
        if (!this.pay(m, q.p)) return this.say(v, 'Senza crediti non parliamo.');
        const { t, ...d } = q.it;
        L.splice(L.indexOf(q), 1);
        const it = this.item(t, d);
        this.giveItem(m, it);
        this.snd(m, 'coins');
        this.sys(m, `Hai ricomprato: ${itemName(it)}.`, GREEN);
        this.redress(m);
        if (L.length) this.fenceGump(m, v);
      },
    );
  },

  // --- Rivestirsi -------------------------------------------------------------------------------------------------------
  // quello che si portava addosso e che ora sta nello zaino, in posti liberi
  undressed(m) {
    if (!m.worn?.length || m.dead || this.now > (m.wornT || 0)) return [];
    return m.worn
      .map((i) => this.items.get(i))
      .filter((it) => {
        if (!it || it.c === m.id || this.root(it) !== m || this.inBank(it)) return false;
        const o = this.eq(m, ITEMS[it.t].ly);
        return !o || o.t === 'shroud';
      });
  },
  redress(m) {
    const L = this.undressed(m);
    let k = 0;
    if (L.length && this.eq(m, 'over')?.t === 'shroud') this.del(this.eq(m, 'over'));
    for (const it of L) if (this.equip(m, it, true)) k++;
    if (!k) return;
    this.snd(m, 'equip');
    this.sys(m, k === 1 ? 'Rimetti addosso un pezzo.' : `Ti rivesti: ${k} pezzi.`, GREEN);
    this.lookChanged(m);
  },
};
const n0 = (m) => m.swag.n === 1,
  cap = (x) => x[0].toUpperCase() + x.slice(1);

export default (W) => {
  Object.assign(W.prototype, M);
  const P = W.prototype,
    {
      think,
      playerDeath,
      kill,
      deleteMob,
      sleep,
      lootAll,
      resurrect,
      statPkt,
      toJSON,
      load,
      extraMenu,
      extraPick,
      playerLogin,
    } = P;
  P.initScavenge = function init() {
    this.bodies = new Set(); // corpi di giocatori ancora da frugare
    this.carriers = new Set(); // creature con roba altrui
    this.spilled = new Set(); // resti che contengono roba altrui
    this.fenced = {};
  };
  P.think = function th(m) {
    if (
      this.bodies.size &&
      !m.combatant &&
      !m.npc &&
      !m.owner &&
      !m.casting &&
      this.now >= (m.nextThink || 0) &&
      this.scavengers().has(m.tp) &&
      this.bal.scavenge.on &&
      this.now > (m.flee || 0)
    )
      this.scavenge(m);
    think.call(this, m);
  };
  P.playerDeath = function pd(t, K) {
    const worn = Object.entries(t.equip)
      .filter(([l]) => l !== 'pack')
      .map(([, i]) => i)
      .filter((i) => this.items.get(i)?.t !== 'shroud');
    playerDeath.call(this, t, K);
    if (!t.dead) return;
    // chi muore due volte di fila ricorda ancora i vestiti della prima
    t.worn = [...new Set([...worn, ...(t.worn || []).filter((i) => this.items.has(i))])].slice(0, 20);
    for (const c of this.itemsNear(t.x, t.y, 1))
      if (c.t === 'corpse' && c.player === t.id && !c.fell) {
        c.fell = this.now;
        if (!c.yg) this.bodies.add(c.id);
      }
  };
  P.kill = function kl(t, by) {
    const S = !t.pl && t.swag,
      { x, y } = t;
    if (S) {
      t.swag = null;
      this.carriers.delete(t.id);
    }
    kill.call(this, t, by);
    if (!S) return;
    const K = this.owner(by);
    for (const c of this.itemsNear(x, y, 0))
      if (c.t === 'corpse' && !c.player && c.tp === t.tp && !c.swag) {
        c.swag = S.of;
        this.spilled.add(c.id);
        for (const id in S.of) {
          const p = this.players.get(+id);
          if (!p) continue;
          if (this.sess(p))
            this.sys(
              p,
              p === K
                ? 'La tua roba è nei suoi resti.'
                : `${cap(this.nameOf(t))} è a terra: la tua roba è nei suoi resti.`,
              GREEN,
            );
          this.swagPkt(p);
        }
        break;
      }
  };
  P.deleteMob = function dm(m) {
    if (m.swag) this.swagSold(m);
    deleteMob.call(this, m);
  };
  // una zona dove qualcuno ha roba altrui resta sveglia
  P.sleep = function sl(z) {
    for (const s of z.defs) for (const id of s.alive) if (this.mobs.get(id)?.swag) return;
    sleep.call(this, z);
  };
  P.lootAll = function la(m, id, s) {
    const c = this.items.get(id),
      own = c?.t === 'corpse' && (c.player === m.id || c.swag?.[m.id]),
      n = c?.items?.length || 0;
    lootAll.call(this, m, id, s);
    if (!own || c.items.length === n) return;
    if (c.swag?.[m.id]) {
      delete c.swag[m.id];
      this.sys(m, 'Hai ripreso quello che era tuo.', GREEN);
      this.snd(m, 'crafted', 4);
      this.swagPkt(m);
    }
    m.wornT = this.now + this.bal.scavenge.dress * MIN;
    this.redress(m);
  };
  P.resurrect = function re(t) {
    const was = t.dead;
    resurrect.call(this, t);
    if (was && !t.dead) t.wornT = this.now + this.bal.scavenge.dress * MIN;
  };
  P.statPkt = function sp(m) {
    const p = statPkt.call(this, m),
      k = this.undressed(m).length;
    if (k) p.wr = k;
    return p;
  };
  P.playerLogin = function lg(m) {
    playerLogin.call(this, m);
    this.swagPkt(m);
  };
  P.extraMenu = function em(m, v) {
    const L = extraMenu.call(this, m, v),
      k = this.fenced[m.id]?.length;
    if (v.vt === 'fence' && k) L.unshift(['mine', `Roba mia (${k})`]);
    return L;
  };
  P.extraPick = function ep(m, v, k) {
    if (k !== 'mine') return extraPick.call(this, m, v, k);
    this.fenceGump(m, v);
    return true;
  };
  // Le creature non si salvano: quello che hanno rubato si salva in un sacco a terra, dove si trovano
  P.toJSON = function tj() {
    const d = toJSON.call(this);
    for (const id of this.carriers) {
      const m = this.mobs.get(id),
        p = this.items.get(m?.equip.pack);
      if (!m?.swag || !p?.items.length) continue;
      const g = { id: this.id(), t: 'bag', nm: 'sacco abbandonato', n: 1, gnd: 1, x: m.x, y: m.y, c: 0, decay: 1 };
      d.items.push({ ...g, items: [...p.items] });
      for (const it of this.deep(p)) d.items.push({ ...it, c: it.c === p.id ? g.id : it.c });
    }
    d.serial = this.serial;
    d.fenced = this.fenced;
    return d;
  };
  P.load = function ld(d) {
    load.call(this, d);
    if (d?.fenced) this.fenced = d.fenced;
    // i corpi salvati si possono ancora frugare; gli orologi ripartono
    for (const it of this.items.values())
      if (it.t === 'corpse' && it.player && it.gnd) {
        it.fell = this.now;
        if (!it.yg) this.bodies.add(it.id);
      }
    for (const m of this.players.values()) m.wornT = m.wornT ? this.now + this.bal.scavenge.dress * MIN : 0;
  };
  W.everySlow('roba rubata', (w) => w.swagTick());
};
