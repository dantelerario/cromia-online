// Arena Zero: duelli consensuali dove non si muore e non si perde niente, coda classificata, tornei, simulacri, stagioni e classifiche.
import { NOTO, dist, clamp, dirTo } from '../const.js';
import { HALL, CITIES } from '../map.js';
import { LADDER, SEASON_PAY, MONTHS } from '../rivals.js';
import { MOBS } from '../mobs.js';
import { USE } from './actions.js';
import { veh } from './vehicles.js';
import { hhmm } from './clock.js';

const MIN = 60000,
  COUNT = 4000,
  LIMIT = 4 * MIN,
  GONE = 10000, // quanto si aspetta chi ha perso la linea
  FEE = 200,
  START = 1000,
  GOLD = '#ffe14d',
  RED = '#ff5a7a',
  CUP = { days: [0], h: 18, min: 4 }; // domenica alle 18, almeno quattro iscritti
const PITS = HALL.pits.map((p) => ({ x: HALL.x + p.x, y: HALL.y + p.y, w: p.w, h: p.h })),
  DOOR = [HALL.x + HALL.door[0], HALL.y + HALL.door[1] - 2],
  isIn = (P, m) => m.x >= P.x && m.y >= P.y && m.x < P.x + P.w && m.y < P.y + P.h,
  monthOf = (k) => `${MONTHS[+k.slice(5) - 1]} ${k.slice(0, 4)}`;

const M = {
  initArena() {
    this.duels = new Map();
    this.arWait = [];
    this.arQ = [];
    this.cup = null;
    this.season = { k: this.clock().month, past: [], best: 0, champ: 0, cupDay: '' };
    const put = (x, y, r, o) => {
      const p = this.freeNear(x, y, r);
      if (p) this.ground(this.item('arenaterm', { ns: 1, nd: 1, fix: 1, ...o }), p[0], p[1]);
    };
    for (const c of CITIES) put(c.plaza.x + 15, c.plaza.y + 5, 2, { nm: `Arena Zero, terminale di ${c.n}` });
    put(DOOR[0], HALL.y + HALL.h - 3, 1, { nm: 'Arena Zero, uscita', exit: 1 });
    this.after(500, () => this.arenaBeat());
  },
  inHall(m) {
    return !!this.map.levelAt(m.x, m.y)?.hall;
  },
  duelOf(m) {
    return m?.duel ? this.duels.get(m.duel) : null;
  },
  // stesso incontro e campanella già suonata
  duelists(a, b) {
    return !!a?.duel && a.duel === b?.duel && this.duels.get(a.duel)?.st === 'fight';
  },

  // --- Entrare e uscire -------------------------------------------------------------------------------------------------
  // perché non può venire adesso, oppure niente
  arenaNo(m) {
    if (m.duel) return 'è già in un incontro';
    if (m.dead) return 'è senza vita';
    if (this.inHall(m)) return '';
    if (this.isCrim(m)) return 'è ricercato';
    if (this.now - (m.lastFight || 0) < 15000) return 'sta combattendo';
    if (this.map.levelAt(m.x, m.y)) return 'è in un sotterraneo';
    if (m.ride || veh(m)) return 'è a bordo di un mezzo';
    return '';
  },
  meNo(m) {
    const x = this.arenaNo(m);
    if (x) this.sys(m, `Non puoi andare in arena: ${x.replace(/^è /, 'sei ').replace(/^sta /, 'stai ')}.`, RED);
    return !!x;
  },
  arenaIn(m) {
    if (this.inHall(m)) return;
    this.cancelTrade(m);
    this.dropHeld(m);
    if (m.mount) this.dismount(m);
    m.arBack = [m.x, m.y];
    for (const o of [...this.pets(m)]) {
      if (o.summon) this.deleteMob(o);
      else if (dist(o, m) <= 4 && (o.order === 'follow' || o.order === 'guard')) this.stowPet(m, o);
    }
    this.fx('tele', { x: m.x, y: m.y });
    const p = this.freeNear(DOOR[0], DOOR[1], 5) || DOOR;
    this.teleport(m, p[0], p[1]);
    this.snd(m, 'gate');
  },
  // si torna sempre nel punto da cui si è partiti: l'arena non è una scorciatoia
  arenaOut(m) {
    if (!this.inHall(m)) return;
    const c = CITIES[0].plaza,
      p = m.arBack || [c.x + 9, c.y + 14];
    m.arBack = null;
    this.teleport(m, p[0], p[1]);
    this.snd(m, 'gate');
    for (const o of [...this.limbo.values()])
      if (o.owner === m.id && o.limbo === 'stow') {
        const q = this.freeNear(m.x, m.y, 3) || [m.x, m.y];
        o.order = 'follow';
        this.fromLimbo(o, q[0], q[1]);
      }
  },

  // --- Un incontro ---------------------------------------------------------------------------------------------------------
  // chi: [id] contro un simulacro, [id, id] fra persone
  duelAdd(kind, who, o = {}) {
    const D = { id: this.id(), kind, who, st: 'wait', snap: {}, gone: {}, ...o };
    for (const i of who) this.arQ = this.arQ.filter((q) => q.id !== i);
    this.arWait.push(D);
    return D;
  },
  duelMen(D) {
    return D.who.map((i) => this.players.get(i)).filter(Boolean);
  },
  duelStart(D, pit) {
    const L = this.duelMen(D),
      out = L.filter((m) => !this.sess(m) || this.arenaNo(m));
    if (out.length || L.length < D.who.length) {
      for (const m of L)
        this.sys(
          m,
          out.includes(m) ? 'Non eri pronto: l’incontro è annullato.' : 'L’altro non era pronto: niente incontro.',
          RED,
        );
      return this.duelVoid(
        D,
        L.filter((m) => !out.includes(m)).map((m) => m.id),
      );
    }
    const P = PITS[pit],
      cy = P.y + (P.h >> 1),
      at = [
        [P.x + 2, cy],
        [P.x + P.w - 3, cy],
      ];
    Object.assign(D, { pit, st: 'count', t: this.now + COUNT });
    this.duels.set(D.id, D);
    L.forEach((m, i) => {
      if (!this.inHall(m)) {
        D.snap[m.id] = { back: 1 };
        this.arenaIn(m);
      }
      this.duelReady(m, D, at[i]);
    });
    if (D.holo != null) this.holoMake(D, at[1]);
    const N = this.duelNames(D);
    for (const s of this.sessions)
      if (s.mob && (D.who.includes(s.mob.id) || this.inHall(s.mob)))
        this.out(s, {
          t: 'swb',
          a: D.kind === 'cup' ? `torneo, ${this.cupRoundName()}` : 'Arena Zero',
          b: `${N[0]} contro ${N[1]}`,
        });
  },
  duelNames(D) {
    const L = this.duelMen(D).map((m) => m.name);
    if (D.holo != null) L.push(LADDER[D.holo][1]);
    return [L[0] || '?', L[1] || '?'];
  },
  duelReady(m, D, p) {
    D.snap[m.id] = { ...D.snap[m.id], hits: m.hits, stam: m.stam, mana: m.mana, war: m.war, lf: m.lastFight };
    this.cancelTrade(m);
    this.dropHeld(m);
    this.duelClean(m);
    m.hits = m.maxHits;
    m.stam = m.maxStam;
    m.mana = m.maxMana;
    m.duel = D.id;
    m.war = 1;
    m.frozen = this.now + COUNT;
    this.teleport(m, p[0], p[1]);
    const P = PITS[D.pit];
    m.d = dirTo(m.x, m.y, P.x + (P.w >> 1), m.y);
    this.hitsChanged(m);
    this.mobChanged(m);
    m.dSt = true;
  },
  // si entra e si esce senza strascichi: veleni, potenziamenti, ferite
  duelClean(m) {
    this.reveal(m);
    Object.assign(m, {
      mods: [],
      casting: null,
      bandage: null,
      bled: null,
      mort: 0,
      para: 0,
      poison: null,
      combatant: 0,
    });
    Object.assign(m, { reactive: 0, reflect: 0, arBonus: 0, arCache: null, stealth: 0 });
    m.aggr = {};
    m.murd = {};
    this.recalc(m);
  },
  holoMake(D, p) {
    const [t, n, k] = LADDER[D.holo],
      o = this.spawnMob(t, p[0], p[1], { home: p, holo: 1, duel: D.id });
    o.name = n;
    o.title = 'simulacro';
    o.maxHits = o.hits = Math.round(o.maxHits * k);
    o.nextMove = this.now + COUNT;
    D.mob = o.id;
    this.fx('rez', { x: o.x, y: o.y });
    this.mobChanged(o);
  },
  duelDown(t) {
    const D = this.duelOf(t);
    t.hits = 1;
    this.hitsChanged(t);
    if (D?.st !== 'fight') return;
    const w = D.who.find((i) => i !== t.id) || D.mob;
    this.anim(t, 'bow', 1900);
    this.duelEnd(D, t.holo ? D.who[0] : w, 'a terra');
  },
  // vita rimasta in percentuale: decide allo scadere del tempo
  duelLife(D) {
    const L = this.duelMen(D).map((m) => [m.id, m.hits / m.maxHits]),
      o = D.mob && this.mobs.get(D.mob);
    if (o) L.push([o.id, o.hits / o.maxHits]);
    return L.sort((a, b) => b[1] - a[1]);
  },
  duelEnd(D, win, why) {
    if (D.st === 'end') return;
    if (!win && D.kind === 'cup') win = this.duelLife(D)[0][0]; // in torneo qualcuno deve passare
    Object.assign(D, { st: 'end', win, t: this.now + 3500 });
    const N = this.duelNames(D),
      W = this.players.get(win),
      L = this.duelMen(D),
      P = PITS[D.pit];
    for (const m of L) {
      this.duelClean(m);
      m.hits = Math.max(1, m.hits);
      m.dSt = true;
      this.mobChanged(m);
    }
    // entità evocate e barriere non restano nella fossa
    for (const o of [...this.mobsNear(P.x + (P.w >> 1), P.y + (P.h >> 1), 14)])
      if (!o.pl && (o.owner || o.summon || o.duel === D.id)) this.deleteMob(o);
    for (const [k, f] of [...this.fields]) if (f && isIn(P, f)) this.rmField(k);
    if (W) this.anim(W, 'cheer', 1900);
    const txt = win ? `${W?.name || N[1]} vince${why ? `: ${why}` : ''}` : 'Pari';
    for (const s of this.sessions)
      if (s.mob && (D.who.includes(s.mob.id) || this.inHall(s.mob)))
        this.out(s, { t: 'swb', a: `${N[0]} contro ${N[1]}`, b: txt });
    for (const m of L) this.snd(m, 'powerdown', 12);
    if (D.stake) {
      for (const m of L) m.stk = 0;
      if (W) {
        this.bankPut(W, D.stake * 2);
        this.sys(W, `Vinci la posta: ${D.stake * 2} crediti, in banca.`, GOLD);
      } else for (const m of L) this.bankPut(m, D.stake);
    }
    if (D.kind === 'rank' || D.kind === 'cup') this.duelRate(L, win);
    if (D.kind === 'holo' && W) this.holoWin(W, D.holo);
  },
  duelClose(D) {
    this.duels.delete(D.id);
    for (const m of this.duelMen(D)) {
      if (m.duel !== D.id) continue;
      const q = D.snap[m.id] || {};
      m.duel = 0;
      m.hits = clamp(q.hits || m.maxHits, 1, m.maxHits);
      m.stam = Math.min(q.stam ?? m.stam, m.maxStam);
      m.mana = Math.min(q.mana ?? m.mana, m.maxMana);
      m.lastFight = q.lf || 0;
      m.war = 0;
      m.combatant = 0;
      m.dSt = true;
      if (q.back && D.kind !== 'cup') this.arenaOut(m);
      else {
        const p = this.freeNear(DOOR[0], DOOR[1], 5) || DOOR;
        this.teleport(m, p[0], p[1]);
      }
      this.hitsChanged(m);
      this.mobChanged(m);
    }
    if (D.kind === 'cup') this.cupDone(D);
  },
  // annullato prima di cominciare. ready: chi c'era
  duelVoid(D, ready) {
    D.st = 'void';
    if (D.stake)
      for (const m of this.duelMen(D)) {
        this.bankPut(m, m.stk || 0);
        m.stk = 0;
      }
    if (D.kind === 'cup') {
      D.win = ready[0] || 0;
      this.cupDone(D);
    }
  },

  // --- Un battito ogni mezzo secondo -------------------------------------------------------------------------------------------
  arenaBeat() {
    this.after(500, () => this.arenaBeat());
    for (const D of [...this.duels.values()]) this.safe('duello', () => this.duelStep(D));
    for (let i = 0; i < PITS.length && this.arWait.length; i++)
      if (![...this.duels.values()].some((D) => D.pit === i)) this.duelStart(this.arWait.shift(), i);
    if (this.arQ.length > 1 && this.now > (this.arQt || 0)) {
      this.arQt = this.now + 2000;
      this.queueMatch();
    }
    this.duelPkts();
    // chi guarda resta fuori dalle fosse, chi si batte resta dentro
    for (const s of this.sessions) {
      const m = s.mob;
      if (!m || m.gm || !this.inHall(m)) continue;
      const D = this.duelOf(m),
        i = PITS.findIndex((P) => isIn(P, m));
      if (!D && i >= 0) this.teleport(m, ...(this.freeNear(DOOR[0], DOOR[1], 5) || DOOR));
      else if (D && D.st !== 'end' && i !== D.pit) {
        const P = PITS[D.pit];
        this.teleport(m, P.x + (P.w >> 1), P.y + (P.h >> 1));
      }
    }
  },
  duelStep(D) {
    const n = this.now;
    if (D.st === 'end') return n >= D.t ? this.duelClose(D) : 0;
    const L = this.duelMen(D);
    if (L.length < D.who.length) return this.duelEnd(D, L[0]?.id || 0, 'l’altro non c’è più');
    for (const m of L) {
      if (this.sess(m)) D.gone[m.id] = 0;
      else if (!(D.gone[m.id] = D.gone[m.id] || n) || n - D.gone[m.id] > GONE)
        return this.duelEnd(D, L.find((o) => o !== m)?.id || D.mob || 0, 'l’altro ha lasciato');
    }
    if (D.st === 'count') {
      if (n < D.t) return;
      D.st = 'fight';
      D.t = n + LIMIT;
      for (const m of L) {
        m.lastFight = n;
        this.mobChanged(m);
        this.sys(m, 'Combattete!', GOLD);
        this.snd(m, 'powerup', 10);
      }
      return;
    }
    const o = D.mob && this.mobs.get(D.mob);
    if (o) o.combatant = L[0].id;
    if (n >= D.t) {
      const Q = this.duelLife(D);
      this.duelEnd(D, Q[0][1] - (Q[1]?.[1] ?? 0) > 0.02 ? Q[0][0] : 0, 'tempo scaduto');
    }
  },
  duelPkts() {
    for (const s of this.sessions) {
      const m = s.mob;
      if (!m) continue;
      let D = this.duelOf(m);
      if (!D && this.inHall(m))
        D = [...this.duels.values()].sort(
          (a, b) => Math.abs(m.x - PITS[a.pit].x - 11) - Math.abs(m.x - PITS[b.pit].x - 11),
        )[0];
      if (!D) {
        if (s.duH) this.out(s, { t: 'duel' });
        s.duH = '';
        continue;
      }
      const N = this.duelNames(D),
        A = this.players.get(D.who[0]),
        B = this.players.get(D.who[1]) || this.mobs.get(D.mob),
        pc = (q) => (q ? Math.ceil((q.hits / q.maxHits) * 100) : 0),
        q = {
          t: 'duel',
          a: [N[0], pc(A)],
          b: [N[1], pc(B)],
          st: D.st,
          left: Math.max(0, Math.ceil((D.t - this.now) / 1000)),
        },
        h = JSON.stringify(q);
      if (h === s.duH) continue;
      s.duH = h;
      this.out(s, q);
    }
  },

  // --- Punteggio ----------------------------------------------------------------------------------------------------------------
  duelRate(L, win) {
    if (L.length < 2) return;
    const day = this.clock().day,
      [a, b] = L,
      seen = (m, o) => {
        if (m.arP?.day !== day) m.arP = { day };
        return (m.arP[o.id] = (m.arP[o.id] || 0) + 1);
      },
      R = (m) => (m.ar = m.ar || { r: START, w: 0, l: 0 });
    // fra le stesse due persone contano cinque incontri al giorno
    if (Math.max(seen(a, b), seen(b, a)) > 5) {
      for (const m of L)
        this.sys(m, 'Vi siete già battuti cinque volte oggi: questo incontro non conta per la classifica.');
      return;
    }
    const ra = R(a).r,
      rb = R(b).r,
      ea = 1 / (1 + 10 ** ((rb - ra) / 400)),
      sa = win === a.id ? 1 : win === b.id ? 0 : 0.5,
      d = Math.round(32 * (sa - ea));
    for (const [m, v, s] of [
      [a, d, sa],
      [b, -d, 1 - sa],
    ]) {
      const q = R(m);
      q.r = Math.max(100, q.r + v);
      if (s === 1) q.w++;
      else if (s === 0) q.l++;
      this.sys(m, `Punteggio: ${q.r} (${v >= 0 ? '+' : ''}${v}).`, '#7de8ff');
    }
    const W = this.players.get(win),
      g = W?.guild && this.guilds.get(W.guild),
      o = L.find((m) => m !== W);
    if (g && o.guild !== W.guild) g.sp = (g.sp || 0) + 2;
  },
  // gli incontri classificati chiedono conferma a entrambi
  queueJoin(m) {
    if (this.arQ.some((q) => q.id === m.id)) {
      this.arQ = this.arQ.filter((q) => q.id !== m.id);
      return this.sys(m, 'Non cerchi più un avversario.');
    }
    if (this.meNo(m)) return;
    this.arQ.push({ id: m.id, t: this.now });
    this.sys(
      m,
      'Sei in coda. Continua pure a giocare: quando c’è un avversario ti chiediamo se sei pronto.',
      '#5affc0',
    );
    if (this.now < (this.arCry || 0)) return;
    this.arCry = this.now + 10 * MIN;
    for (const s of this.sessions)
      if (s.mob && s.mob !== m && this.hears(m, s.mob))
        this.sys(s.mob, `${m.name} cerca un avversario in Arena Zero. C’è un terminale in ogni piazza.`, GOLD);
  },
  queueMatch() {
    this.arQ = this.arQ.filter((q) => this.sess(this.players.get(q.id)));
    const L = this.arQ.filter((q) => !q.ask).map((q) => ({ ...q, m: this.players.get(q.id), q })),
      r = (m) => m.ar?.r || START;
    let best = null;
    for (let i = 0; i < L.length; i++)
      for (let j = i + 1; j < L.length; j++) {
        const a = L[i],
          b = L[j],
          d = Math.abs(r(a.m) - r(b.m)),
          room = 150 + ((this.now - Math.min(a.t, b.t)) / 1000) * 5;
        if (a.m.acct === b.m.acct && a.m.acct !== 'solo') continue;
        if (d > room || !this.hears(a.m, b.m) || !this.hears(b.m, a.m)) continue;
        if (this.arenaNo(a.m) || this.arenaNo(b.m)) continue;
        if (!best || d < best.d) best = { a, b, d };
      }
    if (!best) return;
    const { a, b } = best,
      yes = new Set();
    a.q.ask = b.q.ask = 1;
    let open = true;
    const close = (no) => {
      open = false;
      for (const x of [a, b]) {
        x.q.ask = 0;
        if (no.includes(x)) {
          this.arQ = this.arQ.filter((q) => q !== x.q);
          this.sys(x.m, 'Hai lasciato la coda dell’arena.');
        } else this.sys(x.m, 'L’avversario non si è presentato: resti in coda.');
      }
    };
    for (const [x, o] of [
      [a, b],
      [b, a],
    ]) {
      this.snd(x.m, 'chapter', 4);
      this.gump(
        x.m,
        {
          key: 'arq',
          ti: 'Avversario trovato',
          w: 320,
          el: [
            { k: 'p', x: `${o.m.name}, ${r(o.m)} punti. Hai 20 secondi per accettare.` },
            {
              k: 'btns',
              l: [
                ['ok', 'Combatti'],
                ['no', 'Rinuncia'],
              ],
            },
          ],
        },
        (k) => {
          if (!open) return;
          if (k !== 'ok') return close([x]);
          yes.add(x);
          if (yes.size < 2) return this.sys(x.m, 'Aspettiamo l’altro…');
          open = false;
          this.duelAdd('rank', [a.m.id, b.m.id]);
        },
      );
    }
    this.after(20000, () => open && close([a, b].filter((x) => !yes.has(x))));
  },

  // --- Sfide fra due persone ------------------------------------------------------------------------------------------------------
  duelAsk(m, o, stake) {
    stake = clamp(Math.floor(+stake || 0), 0, 1e6);
    if (o === m || o.acct === m.acct)
      return this.sys(m, 'Serve un avversario vero. Per allenarti ci sono i simulacri.');
    if (!this.sess(o)) return this.sys(m, `${o.name} non è in linea.`);
    if (!this.hears(m, o) || !this.hears(o, m))
      return this.sys(m, `${o.name} non accetta sfide da te in questo momento.`, RED);
    if (this.meNo(m)) return;
    const no = this.arenaNo(o);
    if (no) return this.sys(m, `${o.name} non può venire in arena: ${no}.`);
    if (stake && this.credits(m) + this.bankCredits(m) < stake)
      return this.sys(m, 'Non hai abbastanza crediti per la posta.');
    if (this.now < (m.askT || 0)) return this.sys(m, 'Aspetta qualche secondo prima di un’altra sfida.');
    m.askT = this.now + 8000;
    this.sys(m, `Hai sfidato ${o.name}.`);
    this.gump(
      o,
      {
        key: 'arq',
        ti: 'Una sfida',
        w: 320,
        el: [
          {
            k: 'p',
            x: `${m.name} ti sfida in Arena Zero. Non si muore, non si perde l’equipaggiamento e alla fine torni dove sei.${stake ? '' : ' Senza posta.'}`,
          },
          ...(stake ? [{ k: 'p', c: GOLD, x: `Posta: ${stake} crediti a testa, tutto a chi vince.` }] : []),
          {
            k: 'btns',
            l: [
              ['ok', 'Accetta'],
              ['no', 'Rifiuta'],
            ],
          },
        ],
      },
      (b) => {
        if (!this.sess(m)) return;
        if (b !== 'ok') return this.sys(m, `${o.name} rifiuta la sfida.`);
        const x = this.arenaNo(m) || this.arenaNo(o);
        if (x) {
          for (const q of [m, o]) this.sys(q, 'Uno dei due non può venire adesso: sfida annullata.', RED);
          return;
        }
        if (stake) {
          if (m.stk || o.stk) {
            for (const q of [m, o])
              this.sys(q, 'Uno dei due ha già una posta o la quota di un torneo in gioco: sfida annullata.', RED);
            return;
          }
          if (!this.pay(m, stake) || (!this.pay(o, stake) && (this.bankPut(m, stake), true))) {
            for (const q of [m, o]) this.sys(q, 'Uno dei due non ha i crediti per la posta: sfida annullata.', RED);
            return;
          }
          // resta scritta sul personaggio: se il server si ferma a metà, al rientro gli torna
          m.stk = o.stk = stake;
        }
        this.duelAdd('sfida', [m.id, o.id], { stake });
      },
    );
  },
  stakeGump(m, o) {
    this.gump(
      m,
      {
        key: 'arq',
        ti: `Sfida ${o.name}`,
        w: 320,
        el: [
          { k: 'in', id: 'n', x: 'Posta a testa, in crediti (0 = nessuna)', v: '0' },
          {
            k: 'btns',
            l: [
              ['ok', 'Sfida'],
              ['no', 'Annulla'],
            ],
          },
        ],
      },
      (b, v) => {
        if (b === 'ok' && this.players.has(o.id)) this.duelAsk(m, o, v.n);
      },
    );
  },

  // --- Simulacri ---------------------------------------------------------------------------------------------------------------------
  holoGump(m) {
    const done = m.sim || 0;
    this.gump(
      m,
      {
        key: 'arena',
        ti: 'Simulacri',
        w: 360,
        el: [
          { k: 'p', x: 'Otto avversari simulati, uno più duro dell’altro. Il premio vale per la prima vittoria.' },
          {
            k: 'list',
            l: LADDER.map(([t, n, , pay], i) => ({
              x: `${i + 1}. ${n}`,
              s: `${MOBS[t].n.replace(/^un[oa’']? ?/, '')}${i < done ? ', battuto' : `, premio ${pay} crediti`}`,
              b: i <= done ? [['h' + i, i < done ? 'Rivincita' : 'Affronta']] : [],
            })),
          },
          { k: 'btns', l: [['<', 'Indietro']] },
        ],
      },
      (b) => {
        if (b === '<') return this.arenaGump(m);
        const i = b?.[0] === 'h' ? +b.slice(1) : -1;
        if (
          !(i >= 0) ||
          !LADDER[i] ||
          i > (m.sim || 0) ||
          this.meNo(m) ||
          this.arWait.some((D) => D.who.includes(m.id))
        )
          return;
        this.duelAdd('holo', [m.id], { holo: i });
        if (this.duels.size >= PITS.length) this.sys(m, 'Le fosse sono occupate: tocca a te appena se ne libera una.');
      },
    );
  },
  holoWin(m, i) {
    if (i < (m.sim || 0)) return;
    m.sim = i + 1;
    this.bankPut(m, LADDER[i][3]);
    this.sys(m, `Prima vittoria su ${LADDER[i][1]}: ${LADDER[i][3]} crediti, in banca.`, GOLD);
    if (m.sim < LADDER.length) return;
    this.giveItem(m, this.swarmChip(m));
    this.sys(m, 'Hai battuto tutti i simulacri: c’è un chip di potenziamento per te.', GOLD);
    this.gossip(`${m.name} ha battuto tutti i simulacri di Arena Zero.`, 1);
  },

  // --- Torneo a eliminazione ---------------------------------------------------------------------------------------------------------
  cupCfg() {
    return { ...CUP, ...(this.cfg.cup || {}) };
  },
  cupTick() {
    const c = this.clock(),
      C = this.cupCfg();
    if (this.cup) {
      if (this.cup.st === 'open' && this.now >= this.cup.at) this.cupStart();
      return;
    }
    if (this.cfg.cup === false || this.season.cupDay === c.day || !C.days.includes(c.wd)) return;
    if (c.h < C.h - 0.25 || c.h >= C.h) return;
    this.season.cupDay = c.day;
    this.cupOpen((C.h - c.h) * 60);
  },
  cupOpen(min) {
    if (this.cup) return false;
    this.cup = { st: 'open', at: this.now + min * MIN, pl: [], out: [], n: 0 };
    this.gossip(
      `Torneo in Arena Zero fra ${Math.max(1, Math.round(min))} minuti. Iscrizioni ai terminali dell’arena: ${FEE} crediti.`,
      1,
    );
    return true;
  },
  cupJoin(m) {
    const C = this.cup;
    if (C?.st !== 'open') return this.sys(m, 'Le iscrizioni non sono aperte.');
    if (C.pl.includes(m.id)) {
      C.pl = C.pl.filter((i) => i !== m.id);
      this.bankPut(m, m.stk || 0);
      m.stk = 0;
      return this.sys(m, 'Iscrizione ritirata: i crediti sono in banca.');
    }
    if (C.pl.some((i) => this.players.get(i)?.acct === m.acct)) return this.sys(m, 'Hai già un personaggio iscritto.');
    if (C.pl.length >= 32) return this.sys(m, 'Il tabellone è pieno.');
    if (m.stk) return this.sys(m, 'Hai una posta in gioco: prima finisci quell’incontro.');
    if (!this.pay(m, FEE)) return this.sys(m, 'Non hai abbastanza crediti.');
    m.stk = FEE;
    C.pl.push(m.id);
    this.sys(m, `Iscritto: ${C.pl.length} finora. Quando tocca a te ti portiamo in arena da dove sei.`, '#5affc0');
  },
  cupStart() {
    const C = this.cup,
      ok = [];
    for (const i of C.pl) {
      const m = this.players.get(i);
      if (m && this.sess(m)) ok.push(i);
      else if (m) (this.bankPut(m, m.stk || 0), (m.stk = 0));
    }
    if (ok.length < this.cupCfg().min) {
      for (const i of ok) {
        const m = this.players.get(i);
        this.bankPut(m, m.stk || 0);
        m.stk = 0;
        this.sys(m, 'Troppo pochi iscritti: torneo annullato, la quota è di nuovo in banca.', RED);
      }
      this.cup = null;
      return;
    }
    // la quota resta segnata finché si è in gara: se il server si ferma a metà, al rientro torna in banca
    ok.sort((a, b) => (this.players.get(b).ar?.r || START) - (this.players.get(a).ar?.r || START));
    Object.assign(C, { st: 'run', pot: ok.length * (FEE + 250), size: ok.length, live: ok, n: 0 });
    this.gossip(`Comincia il torneo di Arena Zero: ${ok.length} iscritti, ${C.pot} crediti in palio.`, 1);
    this.cupRound();
  },
  cupRoundName() {
    const n = this.cup?.now || 0;
    return n <= 2 ? 'finale' : n <= 4 ? 'semifinale' : n <= 8 ? 'quarti di finale' : `turno ${this.cup.n}`;
  },
  // il primo della classifica contro l'ultimo; se sono dispari il primo riposa
  cupRound() {
    const C = this.cup,
      L = [...C.live];
    C.n++;
    C.now = L.length;
    C.next = L.length % 2 ? [L.shift()] : [];
    C.left = 0;
    if (C.next[0]) this.sys(this.players.get(C.next[0]), 'Sono dispari: questo turno passi senza combattere.', GOLD);
    const pairs = [];
    while (L.length) pairs.push([L.shift(), L.pop()]);
    C.left = pairs.length;
    for (const p of pairs) {
      for (const i of p) this.sys(this.players.get(i), `Torneo, ${this.cupRoundName()}: fra poco tocca a te.`, GOLD);
      this.duelAdd('cup', p);
    }
  },
  cupDone(D) {
    const C = this.cup;
    if (C?.st !== 'run') return;
    const lose = D.who.find((i) => i !== D.win);
    if (D.win) C.next.push(D.win);
    if (lose) C.out.push(lose);
    for (const i of D.who) if (i !== D.win && this.players.get(i)) this.players.get(i).stk = 0;
    if (--C.left > 0) return;
    C.live = C.next;
    if (C.live.length > 1) return this.after(4000, () => this.cup === C && this.cupRound());
    this.cup = null;
    const W = this.players.get(C.live[0]),
      S = this.players.get(C.out.at(-1));
    if (W) {
      const a = Math.round(C.pot * 0.7);
      W.stk = 0;
      this.bankPut(W, a);
      W.cups = (W.cups || 0) + 1;
      this.season.champ = W.id;
      this.mail(W, 'Arena Zero', `Hai vinto il torneo: ${a} crediti in banca, e il titolo fino al prossimo.`);
      this.gossip(`${W.name} ha vinto il torneo di Arena Zero.`, 1);
      const g = W.guild && this.guilds.get(W.guild);
      if (g) g.sp = (g.sp || 0) + 15;
      this.mobChanged(W);
    }
    if (S) {
      const b = C.pot - Math.round(C.pot * 0.7);
      this.bankPut(S, b);
      this.mail(S, 'Arena Zero', `Secondo posto al torneo: ${b} crediti in banca.`);
    }
    // chi è venuto per il torneo torna da dove era partito
    for (const i of new Set([...C.live, ...C.out])) {
      const m = this.players.get(i);
      if (m && !m.duel && this.mobs.has(m.id)) this.after(5000, () => !m.duel && this.arenaOut(m));
    }
  },

  // --- Stagioni e classifiche ------------------------------------------------------------------------------------------------------------
  seasonTick() {
    const k = this.clock().month,
      S = this.season;
    if (S.k === k) return;
    const L = this.topArena(5).slice(0, 3),
      G = this.topGuilds()[0],
      nm = monthOf(S.k);
    L.forEach((m, i) => {
      this.bankPut(m, SEASON_PAY[i]);
      this.mail(m, 'Arena Zero', `Stagione di ${nm}: ${i + 1}º posto, ${SEASON_PAY[i]} crediti in banca.`);
    });
    if (G) {
      G.cr = (G.cr || 0) + 10000;
      this.guildNote(G, `Miglior gilda di ${nm}: 10000`);
      for (const i of G.members)
        this.mail(
          this.players.get(i),
          'Classifiche',
          `${G.name} è la gilda migliore di ${nm}: 10000 crediti in cassa.`,
        );
    }
    if (L.length || G) {
      S.past.unshift({ k: S.k, l: L.map((m) => [m.name, m.ar.r]), g: G ? [G.name, G.sp] : null });
      S.past.length = Math.min(S.past.length, 12);
      this.gossip(
        `Stagione di ${nm} chiusa.${L[0] ? ` In arena ha vinto ${L[0].name}.` : ''}${G ? ` La gilda migliore è ${G.name}.` : ''}`,
        1,
      );
    }
    S.best = L[0]?.id || 0;
    S.bestK = S.k;
    S.k = k;
    // si riparte più vicini, non da zero
    for (const m of this.players.values()) if (m.ar) m.ar = { r: Math.round(START + (m.ar.r - START) / 2), w: 0, l: 0 };
    for (const g of this.guilds.values()) g.sp = 0;
  },
  topArena(min = 1) {
    return [...this.players.values()]
      .filter((m) => m.ar && m.ar.w + m.ar.l >= min)
      .sort((a, b) => b.ar.r - a.ar.r || b.ar.w - a.ar.w);
  },
  topGuilds() {
    return [...this.guilds.values()].filter((g) => g.sp > 0).sort((a, b) => b.sp - a.sp);
  },
  ranksGump(m, tab = 'ar', from) {
    const el = [
        {
          k: 'tabs',
          v: tab,
          l: [
            ['ar', 'Arena'],
            ['gu', 'Gilde'],
            ['jo', 'Incarichi'],
            ['al', 'Albo'],
          ],
        },
      ],
      row = (L, f, none) => el.push(L.length ? { k: 'list', l: L.map((q, i) => f(q, i)) } : { k: 'p', x: none });
    if (tab === 'ar') {
      const L = this.topArena(),
        i = L.indexOf(m);
      row(
        L.slice(0, 20),
        (q, k) => ({ x: `${k + 1}. ${q.name}`, s: `${q.ar.r} punti, ${q.ar.w} vinti, ${q.ar.l} persi`, b: [] }),
        'Nessun incontro classificato in questa stagione.',
      );
      if (i >= 20) el.push({ k: 'p', x: `Tu sei al ${i + 1}º posto con ${m.ar.r} punti.` });
      el.push({
        k: 'p',
        x: `Stagione di ${monthOf(this.season.k)}. A fine mese premi ai primi tre con almeno cinque incontri.`,
      });
    } else if (tab === 'gu') {
      row(
        this.topGuilds().slice(0, 20),
        (g, k) => ({
          x: `${k + 1}. ${g.name} [${g.abbr}]`,
          s: `${g.sp} punti, ${this.turf.filter((T) => T.own === 'g' + g.id).length} antenne`,
          b: [],
        }),
        'Nessuna gilda ha ancora fatto punti questo mese.',
      );
      el.push({
        k: 'p',
        x: 'Dieci punti per ogni antenna presa, uno per ogni ora che resta vostra, due per ogni incontro classificato vinto, quindici per un torneo.',
      });
    } else if (tab === 'jo')
      row(
        [...this.players.values()]
          .filter((q) => q.ctrN)
          .sort((a, b) => b.ctrN - a.ctrN)
          .slice(0, 20),
        (q, k) => ({
          x: `${k + 1}. ${q.name}`,
          s: `${q.ctrN} incarichi chiusi${q.opN ? `, ${q.opN} operazioni` : ''}`,
          b: [],
        }),
        'Nessuno ha ancora chiuso un incarico.',
      );
    else {
      const c = this.players.get(this.season.champ);
      if (c) el.push({ k: 'p', c: GOLD, x: `Campione in carica del torneo: ${c.name}.` });
      row(
        this.season.past,
        (q) => ({
          x: monthOf(q.k),
          s: [
            q.l.length ? `Arena: ${q.l.map(([n, r]) => `${n} (${r})`).join(', ')}` : '',
            q.g ? `Gilda: ${q.g[0]} (${q.g[1]})` : '',
          ]
            .filter(Boolean)
            .join('\n'),
          b: [],
        }),
        'L’albo si riempie alla fine di ogni mese.',
      );
    }
    if (from) el.push({ k: 'btns', l: [['<', 'Indietro']] });
    this.gump(m, { key: from ? 'arena' : 'ranks', ti: 'Classifiche', w: 380, el }, (b) => {
      if (b === '<') return this.arenaGump(m);
      if (b) this.ranksGump(m, b, from);
    });
  },

  // --- Terminale -----------------------------------------------------------------------------------------------------------------------------
  arenaGump(m) {
    const q = this.arQ.some((z) => z.id === m.id),
      C = this.cup,
      A = m.ar,
      K = this.cupCfg(),
      days = ['domenica', 'lunedì', 'martedì', 'mercoledì', 'giovedì', 'venerdì', 'sabato'],
      cup = C
        ? C.st === 'open'
          ? `iscrizioni aperte, ${C.pl.length} finora, si parte fra ${Math.max(1, Math.ceil((C.at - this.now) / MIN))} min`
          : `in corso, ${C.live.length} in gara`
        : this.cfg.cup === false
          ? 'solo quando lo apre un amministratore'
          : `${K.days.map((d) => days[d]).join(' e ')} alle ${hhmm(K.h)}`;
    this.gump(
      m,
      {
        key: 'arena',
        ti: 'Arena Zero',
        w: 360,
        el: [
          {
            k: 'p',
            x: 'Qui non si muore e non si perde niente: alla fine torni dov’eri, con la vita che avevi. Droni e mezzi restano fuori.',
          },
          {
            k: 'kv',
            l: [
              ['Il tuo punteggio', A ? `${A.r} (${A.w} vinti, ${A.l} persi)` : 'nessun incontro'],
              ['Torneo', cup],
            ],
          },
          {
            k: 'menu',
            l: [
              ['queue', q ? 'Esci dalla coda' : 'Cerca un avversario'],
              ['holo', 'Affronta i simulacri'],
              ...(C?.st === 'open'
                ? [['cup', C.pl.includes(m.id) ? 'Ritira l’iscrizione' : `Iscriviti al torneo (${FEE} crediti)`]]
                : []),
              this.inHall(m) ? ['back', 'Torna da dove sei venuto'] : ['see', 'Vai in tribuna'],
              ['rank', 'Classifiche'],
            ],
          },
          {
            k: 'p',
            c: '#a79dcc',
            x: 'Per sfidare qualcuno: Contatti, Altro, Sfida in arena. Oppure /sfida Nome posta.',
          },
        ],
      },
      (b) => {
        if (!b || m.duel) return;
        if (b === 'queue') return this.queueJoin(m);
        if (b === 'holo') return this.holoGump(m);
        if (b === 'cup') return this.cupJoin(m);
        if (b === 'rank') return this.ranksGump(m, 'ar', 1);
        if (b === 'back') return this.arenaOut(m);
        if (b === 'see' && !this.meNo(m)) this.arenaIn(m);
      },
    );
  },
};
USE.arenaterm = (w, m) => w.arenaGump(m);

export default (W) => {
  const P = W.prototype,
    {
      noto,
      harmful,
      beneficial,
      hostile,
      damage,
      kill,
      wear,
      playerLogin,
      logout,
      fullTitle,
      storyTick,
      toJSON,
      load,
    } = P,
    { cardMore, cardPick, slashMore } = P;
  Object.assign(P, M);
  P.noto = function nt(v, t) {
    if (t?.pl && v?.duel && v !== t && v.duel === t.duel) return NOTO.ENEMY;
    return noto.call(this, v, t);
  };
  // nella sala si fa male solo all'avversario, e solo fra le due campanelle. Niente crimini, niente protezione dei novizi
  P.harmful = function hf(a, t, silent) {
    if (!t || a === t) return harmful.call(this, a, t, silent);
    const A = this.owner(a),
      T = this.owner(t);
    if (!A?.duel && !T?.duel && !this.inHall(a) && !this.inHall(t)) return harmful.call(this, a, t, silent);
    if (A === T || t.dead || t.gone) return false;
    if (!this.duelists(A, T)) {
      if (!silent)
        this.sys(
          A,
          A.duel && A.duel === T?.duel ? 'Aspetta il segnale.' : 'Qui si combatte solo dentro le fosse, in due.',
        );
      return false;
    }
    A.lastFight = T.lastFight = this.now;
    if (a.pl) this.reveal(a);
    if (!t.pl) this.aggro(t, a, 10);
    return true;
  };
  P.beneficial = function bn(a, t) {
    const T = this.owner(t);
    if (T?.duel && this.owner(a) !== T) {
      this.sys(a, 'Non puoi aiutare chi sta combattendo in arena.');
      return false;
    }
    return beneficial.call(this, a, t);
  };
  P.hostile = function ho(m, o) {
    if (m.holo) return this.duelists(m, this.owner(o));
    if (o?.duel && !m.owner) return false;
    return hostile.call(this, m, o);
  };
  P.damage = function dm(t, n, from, type) {
    const O = this.owner(t);
    if (
      O?.duel &&
      (this.duels.get(O.duel)?.st !== 'fight' ||
        (from && !this.duelists(this.owner(from), O) && this.owner(from) !== O))
    )
      return;
    return damage.call(this, t, n, from, type);
  };
  P.kill = function kl(t, by) {
    if (t.duel && (t.pl || t.holo)) return this.duelDown(t);
    return kill.call(this, t, by);
  };
  P.wear = function wr(it, m) {
    if (!m?.duel) return wear.call(this, it, m);
  };
  P.playerLogin = function lg(m) {
    playerLogin.call(this, m);
    if (!m.duel && this.inHall(m) && !this.cup?.live?.includes(m.id)) this.arenaOut(m);
    // posta o quota rimasta in sospeso, perché il server si è fermato prima della fine
    if (m.stk && !m.duel && !this.cup?.pl.includes(m.id) && !this.arWait.some((D) => D.who.includes(m.id))) {
      this.bankPut(m, m.stk);
      this.sys(m, `Un incontro è rimasto a metà: ${m.stk} crediti sono tornati in banca.`, GOLD);
      m.stk = 0;
    }
  };
  P.logout = function bye(s) {
    if (s.mob) this.arQ = this.arQ.filter((q) => q.id !== s.mob.id);
    return logout.call(this, s);
  };
  P.fullTitle = function ft(m, g) {
    const x = fullTitle.call(this, m, g),
      S = this.season,
      t =
        S?.champ === m.id
          ? 'Campione di Arena Zero'
          : S?.best === m.id
            ? `Campione di ${MONTHS[+S.bestK.slice(5) - 1]}`
            : '';
    return t ? `${x}${x ? ' ' : ''}· ${t}` : x;
  };
  // la trama aspetta che si esca dall'arena
  P.storyTick = function st(m, s) {
    if (!this.inHall(m)) storyTick.call(this, m, s);
  };
  P.cardMore = function cm(m, o) {
    return [...cardMore.call(this, m, o), ['duel', 'Sfida in arena']];
  };
  P.cardPick = function cp(m, o, b) {
    if (b === 'duel') return this.stakeGump(m, o);
    return cardPick.call(this, m, o, b);
  };
  P.slashMore = function sl(m, c, a, find) {
    if (c === 'sfida' || c === 'duel') find((o, x) => this.duelAsk(m, o, x));
    else if (c === 'arena') this.arenaGump(m);
    else if (['classifiche', 'classifica', 'rankings', 'ranks'].includes(c)) this.ranksGump(m);
    else return slashMore ? slashMore.call(this, m, c, a, find) : false;
    return true;
  };
  P.toJSON = function tj() {
    return { ...toJSON.call(this), season: this.season };
  };
  P.load = function ld(d) {
    load.call(this, d);
    if (d?.season) this.season = { ...this.season, ...d.season };
  };
  W.everySlow('torneo', (w) => w.cupTick());
  W.everySlow('stagione', (w) => w.seasonTick());
};
