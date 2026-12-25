// Operazioni: un sotterraneo intero, da soli o in gruppo. Tre nodi da spegnere, una squadra da eliminare, un capo in fondo.
import { cheb, rnd, chance, pick } from '../const.js';
import { DUNGEONS } from '../map.js';
import { OPS, PATRON } from '../ops.js';
import { USE } from './actions.js';

const MIN = 60000,
  HOUR = 60 * MIN,
  LIMIT = 60 * MIN,
  HOLD = 5, // secondi accanto a un nodo per spegnerlo
  AMBER = '#ffb03a';
const placeOf = (d) => DUNGEONS.find((q) => q.id === d).n;

const M = {
  // --- Dove -------------------------------------------------------------------------------------------------------------
  // un livello percorso a partire dalla scala: distanza a piedi di ogni casella raggiungibile
  opWalk(L) {
    const Q = [[L.up[0], L.up[1] + 1, 0]],
      seen = new Set([Q[0][1] * 1e5 + Q[0][0]]);
    for (let i = 0; i < Q.length; i++) {
      const [x, y, d] = Q[i];
      for (const [a, b] of [
        [x + 1, y],
        [x - 1, y],
        [x, y + 1],
        [x, y - 1],
      ]) {
        const k = b * 1e5 + a;
        if (seen.has(k) || this.map.levelAt(a, b) !== L || this.tileBlocked(a, b)) continue;
        seen.add(k);
        Q.push([a, b, d + 1]);
      }
    }
    return Q;
  },
  // punti lontani fra loro e dalle scale, con spazio attorno per combattere
  opSpots(L, n) {
    const W = this.opWalk(L),
      far = W.at(-1)[2],
      wide = ([x, y]) => {
        for (let b = -2; b <= 2; b++) for (let a = -2; a <= 2; a++) if (this.map.blocked(x + a, y + b)) return false;
        return true;
      },
      C = W.filter((q) => q[2] > far * (n > 1 ? 0.18 : 0.7) && wide(q) && cheb(q[0], q[1], ...(L.down || L.up)) > 5),
      R = [];
    if (!C.length) return [W.at(-1).slice(0, 2)];
    R.push(pick(C));
    while (R.length < n) {
      let b = null,
        bd = -1;
      for (let i = 0; i < 60; i++) {
        const q = pick(C),
          d = Math.min(...R.map((r) => cheb(r[0], r[1], q[0], q[1])));
        if (d > bd) [b, bd] = [q, d];
      }
      R.push(b);
    }
    return R.map((q) => [q[0], q[1]]);
  },
  opLevel(O, k) {
    return this.map.levels.find((l) => l.d.id === O.d && l.lv === k);
  },

  // --- Offerte e squadra ------------------------------------------------------------------------------------------------------
  // tre per volta, uguali per tutti, cambiano ogni due ore
  opOffers() {
    const h = Math.floor(this.now / (2 * HOUR));
    return [h, h + 3, h + 5].map((i) => OPS[i % OPS.length]);
  },
  opTeam(m) {
    const p = this.partyOf(m);
    if (!p) return [m];
    return p.ids.map((i) => this.players.get(i)).filter((o) => o && this.sess(o) && (o === m || !o.ctr));
  },
  opPay(o, n) {
    return Math.round((500 + o.lv * 650) * (1 + 0.1 * (n - 1)));
  },
  opList() {
    return this.opOffers().map((o, i) => ({
      ic: 'opnode',
      x: `Operazione ${o.n}`,
      s: `${placeOf(o.d)}, pericolo ${'▲'.repeat(o.lv)}`,
      b: [['o' + i, 'Prepara']],
    }));
  },
  opGump(m, o) {
    const T = this.opTeam(m),
      p = this.partyOf(m),
      lead = !p || p.ids[0] === m.id,
      busy = p ? p.ids.map((i) => this.players.get(i)).filter((q) => q && !T.includes(q)) : [];
    this.gump(
      m,
      {
        key: 'bounty',
        ti: `Operazione ${o.n}`,
        w: 400,
        el: [
          { k: 'p', x: o.x },
          {
            k: 'kv',
            l: [
              ['Dove', `${placeOf(o.d)}, tre livelli`],
              ['Obiettivi', 'tre nodi, una squadra, un capo'],
              ['Tempo', '60 minuti'],
              ['Paga a testa', `${this.payOf(this.opPay(o, T.length), m)} crediti, più un pezzo speciale`],
              ['Squadra', T.map((q) => q.name).join(', ')],
            ],
          },
          ...(busy.length
            ? [
                {
                  k: 'p',
                  c: AMBER,
                  x: `Restano fuori, perché occupati o non in linea: ${busy.map((q) => q.name).join(', ')}.`,
                },
              ]
            : []),
          {
            k: 'p',
            c: '#a79dcc',
            x: 'I nemici crescono con la squadra. Da soli si può, ma ci vogliono abilità alte e una via di fuga. Per invitare qualcuno premi G.',
          },
          {
            k: 'btns',
            l: [...(lead ? [['go', 'Comincia']] : []), ['<', 'Indietro']],
          },
          ...(lead ? [] : [{ k: 'p', x: 'La fa partire chi guida il gruppo.' }]),
        ],
      },
      (b) => {
        if (b === '<') return this.bountyBoard(m);
        if (b === 'go' && lead && !m.ctr && !m.dead) this.opStart(m, o);
      },
    );
  },
  opStart(m, o) {
    const T = this.opTeam(m),
      n = T.length,
      O = {
        ...o,
        id: this.id(),
        who: T.map((q) => q.id),
        size: n,
        step: 0,
        have: 0,
        need: 3,
        end: this.now + LIMIT,
        seen: this.now,
        mobs: new Set(),
        pat: PATRON[m.story?.end && !this.stage(m) ? m.story.end : ''] || null,
      };
    (this.ops = this.ops || new Map()).set(O.id, O);
    O.pts = this.opSpots(this.opLevel(O, 0), 3).map(([x, y]) => {
      const it = this.item('opnode', { ns: 1, nd: 1, fix: 1, h: o.blow, op: O.id });
      this.ground(it, x, y);
      return { x, y, on: 1, t: 0, it: it.id };
    });
    for (const q of T) {
      q.ctr = {
        k: 'op',
        op: O.id,
        n: `Operazione ${o.n}`,
        x: '',
        have: 0,
        need: 3,
        lv: o.lv,
        pay: this.payOf(Math.round(this.opPay(o, n) * (O.pat ? 1.15 : 1)), q),
        t: this.now,
        to: null,
      };
      this.snd(q, 'type', 4);
    }
    this.opSay(O, `Operazione ${o.n}: ${n > 1 ? `siete in ${n}` : 'vai da solo'}. Un’ora di tempo.`, '#ffe14d');
    if (O.pat) this.opSay(O, `${O.pat[0]}: «${O.pat[1]}»`, '#40f0ff');
    this.opBeat(O);
    return O;
  },
  opMen(O) {
    return O.who.map((i) => this.players.get(i)).filter((m) => m && m.ctr?.op === O.id && this.sess(m));
  },
  opSay(O, x, c = AMBER, big) {
    for (const m of this.opMen(O)) {
      this.sys(m, x, c);
      if (big) this.out(m.s, { t: 'swb', a: `Operazione ${O.n}`, b: big });
    }
  },

  // --- Avanzamento --------------------------------------------------------------------------------------------------------------
  opBeat(O) {
    if (!this.ops.has(O.id)) return;
    this.after(1000, () => this.opBeat(O));
    const L = this.opMen(O);
    if (L.length) O.seen = this.now;
    if (this.now > O.end) return this.opFail(O, 'Tempo scaduto');
    if (this.now - O.seen > 10 * MIN || !O.who.some((i) => this.players.get(i)?.ctr?.op === O.id))
      return this.opFail(O, 'La squadra si è sciolta');
    for (const i of O.mobs) if (!this.mobs.has(i)) O.mobs.delete(i);
    const here = L.filter((m) => !m.dead);
    if (O.step === 0) this.opNodes(O, here);
    else if (O.step === 1) this.opSquad(O, here);
    else this.opBoss(O, here);
    if (!this.ops.has(O.id)) return;
    for (const m of L) this.opPkt(O, m);
  },
  opPkt(O, m) {
    const J = m.ctr,
      T = O.pts.filter((p) => p.on).sort((a, b) => cheb(m.x, m.y, a.x, a.y) - cheb(m.x, m.y, b.x, b.y))[0],
      to = T && this.wayTo(m, [T.x, T.y]),
      b = O.step === 2 && O.bid && this.mobs.get(O.bid),
      q = {
        have: b ? 100 - Math.ceil((b.hits / b.maxHits) * 100) : O.have,
        need: b ? 100 : O.need,
        to: to ? [to[0], to[1]] : null,
        x: [
          'Livello 1: spegni i tre nodi. Abbatti chi li difende e resta accanto.',
          'Livello 2: elimina la squadra.',
          `Livello 3: ${O.boss[1]}, ${O.boss[2]}.`,
        ][O.step],
      };
    if (['have', 'need', 'x'].every((k) => J[k] === q[k]) && String(J.to) === String(q.to)) return;
    Object.assign(J, q);
    this.jobPkt(m);
  },
  opPut(O, t, x, y, o = {}) {
    const p = this.openInLevel(x + rnd(-4, 4), y + rnd(-4, 4), 4) || [x, y],
      e = this.spawnMob(t, p[0], p[1], { home: [x, y], op: O.id, evt: 1, ...o });
    O.mobs.add(e.id);
    this.fx('rez', { x: e.x, y: e.y, n: 8 });
    return e;
  },
  openInLevel(x, y, r) {
    for (let k = 0; k <= r; k++)
      for (let i = 0; i < 8; i++) {
        const a = x + rnd(-k, k),
          b = y + rnd(-k, k);
        if (this.map.levelAt(a, b) && !this.tileBlocked(a, b)) return [a, b];
      }
    return null;
  },
  // chi abita il livello, senza le creature che darebbero fastidio a tutta l'operazione
  opKinds(O, k) {
    return this.opLevel(O, k)
      .d.lv[k].map((q) => q[0])
      .filter((t) => !['balron', 'dragon', 'wisp'].includes(t));
  },
  opScale(O, n) {
    return Math.max(1, Math.round(n * (1 + 0.45 * (O.size - 1))));
  },
  opNodes(O, L) {
    for (const p of O.pts) {
      if (!p.on) continue;
      const near = L.filter(
        (m) => cheb(m.x, m.y, p.x, p.y) <= 9 && this.map.levelAt(m.x, m.y) === this.map.levelAt(p.x, p.y),
      );
      if (near.length && !p.woke) {
        p.woke = 1;
        const K = this.opKinds(O, 0);
        for (let i = 0, n = this.opScale(O, 2 + (O.lv > 2 ? 1 : 0)); i < n; i++)
          this.opPut(O, pick(K), p.x, p.y).combatant = pick(near).id;
        this.opSay(O, 'Il nodo ha chiamato rinforzi.');
      }
      const foes = [...O.mobs].some((i) => {
          const o = this.mobs.get(i);
          return o && !o.dead && cheb(o.x, o.y, p.x, p.y) <= 10;
        }),
        by = near.find((m) => cheb(m.x, m.y, p.x, p.y) <= 2);
      if (!by || foes) {
        p.t = Math.max(0, p.t - 1);
        continue;
      }
      p.t++;
      this.fx('scan', { x: p.x, y: p.y, c: 1 });
      if (p.t < HOLD) {
        this.over(by, `*spegnimento ${Math.round((p.t / HOLD) * 100)}%*`, AMBER);
        continue;
      }
      p.on = 0;
      this.del(this.items.get(p.it));
      this.fx('boom', { x: p.x, y: p.y });
      this.snd(p, 'powerdown', 20);
      O.have++;
      this.opSay(O, `Nodo spento: ${O.have} di 3.`);
      if (O.have >= 3) return this.opNext(O, 1);
    }
  },
  opNext(O, k) {
    O.step = k;
    O.have = 0;
    for (const i of O.mobs) {
      const o = this.mobs.get(i);
      if (o && !o.dead) this.deleteMob(o);
    }
    O.mobs.clear();
    const [x, y] = this.opSpots(this.opLevel(O, k), 1)[0];
    O.pts = [{ x, y, on: 1 }];
    O.woke = 0;
    O.need = k === 1 ? this.opScale(O, 5 + O.lv) : 1;
    this.opSay(
      O,
      k === 1 ? 'I nodi sono spenti. Scendi al secondo livello.' : 'Resta solo chi comanda. Terzo livello.',
      AMBER,
      k === 1 ? 'Secondo livello' : 'Terzo livello',
    );
  },
  opSquad(O, L) {
    const p = O.pts[0];
    if (!O.woke) {
      if (!L.some((m) => this.map.levelAt(m.x, m.y)?.lv === 1 && cheb(m.x, m.y, p.x, p.y) < 20)) return;
      O.woke = 1;
      const K = this.opKinds(O, 1);
      for (let i = 0; i < O.need; i++) {
        const e = this.opPut(O, pick(K), p.x, p.y);
        if (i) continue;
        e.title = 'caposquadra';
        e.maxHits = e.hits = Math.round(e.maxHits * 1.4);
        this.mobChanged(e);
      }
      return;
    }
    O.have = O.need - O.mobs.size;
    if (O.have >= O.need) this.opNext(O, 2);
  },
  opBoss(O, L) {
    const p = O.pts[0],
      near = L.filter((m) => this.map.levelAt(m.x, m.y)?.lv === 2 && cheb(m.x, m.y, p.x, p.y) < 24);
    if (!O.bid) {
      if (!near.length) return;
      const [t, n, ti, hp] = O.boss,
        b = this.opPut(O, t, p.x, p.y, { boss: 1, big: 1.2, bk: Math.min(0.9, 0.54 + O.size * 0.06) });
      b.name = n;
      b.title = ti;
      b.maxHits = b.hits = Math.round(hp * (1 + 0.5 * (O.size - 1)));
      if (b.skills.hacking) {
        // picchia forte, ma i suoi programmi non devono uccidere da soli
        b.skills.hacking = Math.min(b.skills.hacking, 38 + O.lv * 4);
        b.skills.evalint = Math.min(b.skills.evalint || 0, 10 + O.lv * 8);
        b.maxMana = b.mana = Math.max(b.mana, 300);
      }
      b.combatant = near[0].id;
      O.bid = b.id;
      O.hit = this.now + 7000;
      O.adds = 2;
      this.fx('boom', { x: b.x, y: b.y });
      this.snd(b, 'boom', 22);
      this.mobChanged(b);
      return this.opSay(O, `${n} è qui.`, AMBER, n);
    }
    const b = this.mobs.get(O.bid);
    // sparito senza che nessuno l'abbia abbattuto: torna quando si torna
    if (!b) {
      O.bid = 0;
      return;
    }
    p.x = b.x;
    p.y = b.y;
    if (O.adds && b.hits < (b.maxHits * O.adds) / 3) {
      O.adds--;
      this.say(b, '*chiama rinforzi*', 'emote');
      const K = this.opKinds(O, 1);
      for (let i = 0; i < Math.ceil(O.size * 0.7); i++) {
        const e = this.opPut(O, pick(K), b.x, b.y);
        if (near.length) e.combatant = pick(near).id;
      }
    }
    const t = this.mobs.get(b.combatant);
    if (this.now < O.hit || !t || t.dead) return;
    O.hit = this.now + rnd(9000, 13000);
    this.areaBlow(b, t.x, t.y, O.blow, 10 + O.lv * 2, (o) => !o.op);
  },
  // colpo ad area annunciato: chi si sposta lo schiva
  areaBlow(b, x, y, c, dmg, hits) {
    for (const s of this.sessions) if (s.mob && s.known.has(b.id)) this.over(b, '*sta caricando*', AMBER, s.mob);
    this.near(x, y, { t: 'fx', k: 'doom', x, y, r: 2, ms: 1600, c });
    this.snd({ x, y }, 'count', 16);
    this.after(1600, () => {
      if (b.dead || b.gone) return;
      this.fx('boom', { x, y });
      this.snd({ x, y }, 'boom', 20);
      for (const o of [...this.mobsNear(x, y, 2)])
        if (o !== b && !o.dead && (o.pl || o.owner) && !o.invul && hits(o))
          this.damage(o, rnd(dmg, Math.round(dmg * 1.6)) * (this.setOf(o) === 'esoscheletro' ? 0.8 : 1), b, 'magic');
    });
  },
  opWin(O, b) {
    const lv = this.map.levelAt(b.x, b.y),
      L = this.opMen(O).filter((m) => this.map.levelAt(m.x, m.y) === lv),
      N = {};
    this.opClean(O);
    if (O.pat) for (const m of L) this.sys(m, `${O.pat[0]}: «${O.pat[2]}»`, '#40f0ff');
    for (const m of this.opMen(O))
      if (!L.includes(m)) {
        this.sys(m, 'L’operazione è chiusa, ma tu eri altrove: niente paga.', AMBER);
        m.ctr = null;
        this.jobPkt(m);
      }
    for (const m of L) {
      if (m.guild) N[m.guild] = (N[m.guild] || 0) + 1;
      m.opN = (m.opN || 0) + 1;
      this.endJob(m, 1);
      const it = this.magicItem(Math.min(6, O.lv + 2));
      this.giveItem(m, it);
      this.sys(m, 'Fra i resti c’è un pezzo da analizzare: è tuo.', '#40f0ff');
      if (chance([0, 0.08, 0.15, 0.3, 0.55][O.lv])) {
        this.giveItem(m, this.swarmChip(m));
        this.sys(m, 'E anche un chip di potenziamento.', '#ffe14d');
      }
    }
    for (const g in N) if (N[g] > 1 && this.guilds.has(+g)) this.guilds.get(+g).sp = (this.guilds.get(+g).sp || 0) + 3;
    if (L.length)
      this.gossip(
        `${L.map((m) => m.name).join(', ')} ${L.length > 1 ? 'hanno' : 'ha'} chiuso l’operazione ${O.n}: ${O.boss[1]} non comanda più.`,
        1,
      );
  },
  opFail(O, why) {
    const L = this.opMen(O);
    this.opClean(O);
    for (const i of O.who) {
      const m = this.players.get(i);
      if (m?.ctr?.op === O.id) m.ctr = null;
    }
    for (const m of L) {
      this.sys(m, `${why}: l’operazione ${O.n} è fallita.`, '#ff5a7a');
      this.jobPkt(m);
    }
  },
  opClean(O) {
    this.ops.delete(O.id);
    for (const p of O.pts) if (p.it) this.del(this.items.get(p.it));
    for (const i of O.mobs) {
      const o = this.mobs.get(i);
      if (o && !o.dead) this.deleteMob(o);
    }
  },
};
USE.opnode = (w, m) => w.sys(m, 'Abbatti chi lo difende e resta accanto al nodo: si spegne in cinque secondi.');

export default (W) => {
  const P = W.prototype,
    { kill, playerLogin, endJob } = P;
  Object.assign(P, M);
  P.kill = function kl(t, by) {
    const O = t.op && !t.pl && this.ops?.get(t.op);
    kill.call(this, t, by);
    if (!O) return;
    O.mobs.delete(t.id);
    if (t.id === O.bid) this.opWin(O, t);
  };
  // chi abbandona lascia andare avanti gli altri; se era l'ultimo l'operazione finisce
  P.endJob = function ej(m, ok) {
    const O = m.ctr?.k === 'op' && this.ops?.get(m.ctr.op);
    endJob.call(this, m, ok);
    if (!O || ok) return;
    O.who = O.who.filter((i) => i !== m.id);
    if (!O.who.length) this.opClean(O);
    else this.opSay(O, `${m.name} lascia l’operazione.`);
  };
  P.playerLogin = function lg(m) {
    playerLogin.call(this, m);
    if (m.ctr?.k !== 'op' || this.ops?.has(m.ctr.op)) return;
    m.ctr = null;
    this.sys(m, 'L’operazione in corso si è chiusa mentre non c’eri.', AMBER);
  };
};
