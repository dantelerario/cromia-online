// Bacheca degli incarichi: caccia, nidi da ripulire, consegne, forniture. Uno alla volta, con un punto sulla mappa e una paga che cresce con la reputazione.
import { dist, cheb, rnd, chance, pick, clamp, OVER_W } from '../const.js';
import { ITEMS } from '../items.js';
import { MOBS } from '../mobs.js';
import { CITIES } from '../map.js';
import { SHOPS } from './npc.js';
import { shopCost } from './economy.js';

// prede per grado di difficoltà
const PREY = [
  ['mongbat', 'headless', 'zombie', 'boar', 'snake'],
  ['skeleton', 'orc', 'ratman', 'wolf', 'lizard', 'thug'],
  ['orccap', 'orcmage', 'gunner', 'spider', 'ettin', 'gargoyle', 'runner', 'ghoul'],
  ['ogre', 'troll', 'earthele', 'fireele', 'waterele', 'lich', 'runnerlord', 'sentinel', 'turretbot'],
  ['daemon', 'drake', 'lichlord', 'dragon'],
];
export const NESTS = [
  [['zombie', 3], ['headless', 2], 'skeleton'],
  [['orc', 3], ['ratman', 1], 'orccap'],
  [['orc', 3], ['gunner', 2], ['orcmage', 1], 'orccap'],
  [['thug', 3], ['gunner', 3], ['runner', 2], 'runnerlord'],
  [['gargoyle', 3], ['sentinel', 1], ['lich', 1], 'daemon'],
];
const BOSS = [
    'Mandibola',
    'Zero Assoluto',
    'Il Contabile',
    'Ruggine',
    'Mamma Voltaggio',
    'Sette Dita',
    'Il Pastore',
    'Vetro',
    'Culla',
    'Statico',
  ],
  PARCEL = [
    'un cuore sintetico in ghiaccio',
    'un disco senza etichetta',
    'una partita di occhi di ricambio',
    'documenti di carta vera',
    'un seme, forse l’ultimo',
    'una cassetta che ticchetta',
    'schede madri ancora calde',
    'un pacco che nessuno ha chiesto',
  ];
// materiale, quanti in media. La paga sta fra quello che dà un mercante e quello che chiede: conviene a chi raccoglie, non a chi compra
const NEEDS = [
    ['polymer', 40],
    ['ore', 24],
    ['ingot', 40],
    ['leather', 16],
    ['fish', 8],
    ['cloth', 40],
    ['circuit', 14],
    ['spring', 14],
  ],
  needPay = (t) => (shopCost(t) < Infinity ? shopCost(t) * 0.62 : ITEMS[t].p * 1.25),
  RENEW = 12 * 60000,
  RANKS = [
    [0, 'Novellino'],
    [3, 'Affidabile'],
    [10, 'Professionista'],
    [25, 'Specialista'],
    [60, 'Leggenda delle bacheche'],
  ];
const al = (n) => (/^[aeiou]/i.test(n) ? `all’${n}` : /^(s[^aeiouy]|z|gn|ps)/i.test(n) ? `allo ${n}` : `al ${n}`),
  del = (n) => (n.startsWith('Il ') ? `del ${n.slice(3)}` : `di ${n}`),
  toward = (i) => (i === 4 ? 'al Covo dei Senza Nome' : `${/^A/.test(CITIES[i].n) ? 'ad' : 'a'} ${CITIES[i].n}`);
const plain = (t) => MOBS[t].n.replace(/^(un[oa']?|il|la|uno) /, ''),
  rankOf = (n) => RANKS.filter((r) => n >= r[0]).at(-1);
export const jobLevel = (m, sk) => {
  const a = Math.max(...['swords', 'maces', 'fencing', 'guns', 'wrestling', 'hacking'].map((k) => sk(m, k))),
    b = Math.max(sk(m, 'tactics'), sk(m, 'evalint'));
  return clamp(Math.floor((a * 0.65 + b * 0.35) / 21), 0, 4);
};

const M = {
  // --- Offerte ---------------------------------------------------------------------------------------------------------
  // cambiano con il tempo, non con la città: i terminali sono in rete e mostrano gli stessi incarichi ovunque
  offers(m, c) {
    const o = m.offers;
    if (o && this.now - o.t < RENEW) return o.l;
    const lv = jobLevel(m, (a, k) => this.skill(a, k)),
      L = [];
    const add = (q) => {
      if (q && !L.some((z) => z.n === q.n)) L.push(q);
    };
    for (let i = 0; i < 8 && L.length < 2; i++) add(this.huntJob(c, clamp(lv + rnd(-1, 1), 0, 4)));
    add(this.nestJob(c, clamp(lv + (chance(0.3) ? 1 : 0), 0, 4)));
    for (let i = 0; i < 4 && L.length < 5; i++) add(this.runJob(c, lv));
    add(this.needJob(c));
    m.offers = { c: c.id, t: this.now, l: L };
    return L;
  },
  payOf(base, m) {
    return Math.max(5, Math.floor((base * (1 + RANKS.indexOf(rankOf(m.ctrN || 0)) * 0.12)) / 5) * 5);
  },
  huntJob(c, lv) {
    const C = [];
    for (const d of this.defs) {
      if (!PREY[lv].includes(d.t)) continue;
      const x = d.x + (d.w >> 1),
        y = d.y + (d.h >> 1),
        q = cheb(x, y, c.cx, c.cy);
      if (x < OVER_W && q > 40 && q < 520) C.push([d, x, y, q]);
    }
    if (!C.length) return null;
    const [d, x, y, q] = pick(C),
      T = MOBS[d.t],
      hp = T.hits?.[1] || T.str[1],
      n = hp > 200 ? rnd(1, 2) : hp > 90 ? rnd(3, 4) : rnd(5, 8),
      p = this.openAt(x, y, 30);
    if (!p) return null;
    return {
      k: 'hunt',
      n: `Caccia: ${plain(d.t)}`,
      x: `Abbattine ${n}. Ultimi avvistamenti: ${this.map.regionName(...p) || 'zona selvaggia'}.`,
      tp: d.t,
      need: n,
      have: 0,
      to: p,
      lv,
      pay: Math.round(n * (14 + hp * 1.5 + T.fame / 45) * (1 + q / 900)),
    };
  },
  nestJob(c, lv) {
    for (let i = 0; i < 40; i++) {
      const a = Math.random() * 6.283,
        r = c.w / 2 + rnd(45, 190),
        p = this.openAt(Math.round(c.cx + Math.cos(a) * r), Math.round(c.cy + Math.sin(a) * r), 4);
      if (!p || this.map.cityAt(...p) || this.nearTown(p[0], p[1], 24) || !this.roomy(p)) continue;
      const N = NESTS[lv],
        b = pick(BOSS),
        cnt = N.slice(0, -1).reduce((s, q) => s + q[1], 1);
      return {
        k: 'nest',
        n: `Nido: la banda ${del(b)}`,
        x: `${cnt} bersagli, compreso il capo. Posizione: ${this.map.regionName(...p) || 'fuori città'}.`,
        boss: b,
        need: cnt,
        have: 0,
        to: p,
        lv,
        pay: 220 + lv * 420 + rnd(0, 120),
      };
    }
    return null;
  },
  runJob(c, lv) {
    const L = this.map.npcs.filter(
        (d) =>
          d.b &&
          SHOPS[d.v] &&
          d.city !== c.id &&
          d.city >= 0 &&
          (d.city !== 4 || lv > 2) &&
          cheb(d.x, d.y, c.cx, c.cy) < 1500,
      ),
      l = lv
        ? L
        : this.map.npcs.filter(
            (d) => d.b && SHOPS[d.v] && d.city === c.id && cheb(d.x, d.y, c.plaza?.x ?? c.cx, c.plaza?.y ?? c.cy) > 30,
          );
    if (!l.length) return null;
    const d = pick(l),
      q = cheb(d.x, d.y, c.cx, c.cy),
      what = pick(PARCEL);
    return {
      k: 'run',
      n: `Consegna ${toward(d.city)}`,
      x: `Porta ${what} ${al(SHOPS[d.v].ti)} di ${this.map.buildings[d.b].n}.${lv ? ' Portali e Rientro respingono il pacco, e non sei l’unico a cercarlo.' : ''}`,
      what,
      v: d.v,
      vc: d.city,
      need: 1,
      have: 0,
      to: [d.x, d.y],
      far: q,
      lv,
      pay: Math.round(60 + q * 1.15 + lv * 70),
    };
  },
  needJob(c) {
    const [t, n] = pick(NEEDS),
      k = Math.max(4, Math.round(n * (0.6 + Math.random())));
    return {
      k: 'need',
      n: `Fornitura: ${ITEMS[t].np || ITEMS[t].n}`,
      x: `Consegna ${k} pezzi a un terminale delle taglie qualsiasi. Conviene raccoglierli, non comprarli.`,
      it: t,
      need: k,
      have: 0,
      to: c.plaza ? [c.plaza.x + 9, c.plaza.y + 2] : null,
      lv: 0,
      pay: Math.round(k * needPay(t)),
    };
  },
  openAt(x, y, r) {
    for (let k = 0; k <= r; k++)
      for (let i = 0; i < 6; i++) {
        const a = x + rnd(-k, k),
          b = y + rnd(-k, k);
        if (a > 4 && a < OVER_W - 4 && !this.tileBlocked(a, b) && !this.map.b(a, b) && !this.map.houseAt(a, b))
          return [a, b];
      }
    return null;
  },
  // un posto da cui si entra e si esce: almeno metà del dintorno è libero e collegato
  roomy([x, y]) {
    const S = new Set([y * 1e5 + x]),
      Q = [[x, y]];
    while (Q.length && S.size < 160) {
      const [a, b] = Q.shift();
      for (const [i, j] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ]) {
        const X = a + i,
          Y = b + j,
          k = Y * 1e5 + X;
        if (!S.has(k) && !this.map.blocked(X, Y)) {
          S.add(k);
          Q.push([X, Y]);
        }
      }
    }
    return S.size >= 160;
  },

  // --- Terminale -------------------------------------------------------------------------------------------------------------
  bountyBoard(m) {
    const c =
        this.map.cityAt(m.x, m.y) ||
        CITIES.slice().sort((a, b) => cheb(a.cx, a.cy, m.x, m.y) - cheb(b.cx, b.cy, m.x, m.y))[0],
      J = m.ctr,
      L = this.offers(m, c),
      W = Object.entries(this.bounties)
        .sort((a, b) => b[1].v - a[1].v)
        .slice(0, 12),
      rk = rankOf(m.ctrN || 0),
      nx = RANKS[RANKS.indexOf(rk) + 1],
      O3 = this.opOffers();
    const el = [
      {
        k: 'p',
        x: `Reputazione: ${rk[1]}, ${m.ctrN || 0} incarichi chiusi.${nx ? ` Prossimo grado a ${nx[0]}.` : ''}`,
      },
    ];
    if (J) {
      el.push({ k: 'p', c: '#ffe14d', x: `In corso: ${J.n}. ${J.x}` });
      const b = [];
      if (J.k === 'need') b.push(['give', 'Consegna']);
      b.push(['drop', 'Abbandona']);
      el.push({ k: 'btns', l: b });
    }
    const heads = this.headsOf(m);
    if (heads.length)
      el.push({
        k: 'list',
        l: heads.map((i) => ({
          ic: 'implant',
          x: i.nm,
          s: `Taglia di ${this.bounties[i.who].v} crediti`,
          b: [[`h${i.id}`, 'Incassa']],
        })),
      });
    el.push({
      k: 'list',
      l: L.map((o, i) => ({
        ic: { hunt: 'katana', nest: 'smg', run: 'box', need: o.it }[o.k],
        x: o.n,
        s: `${o.x} Paga ${this.payOf(o.pay, m)} crediti${o.lv > 1 ? `, pericolo ${'▲'.repeat(o.lv)}` : ''}`,
        b: J ? [] : [['t' + i, 'Accetta']],
      })),
    });
    const wait = Math.max(1, Math.ceil((RENEW - (this.now - m.offers.t)) / 60000));
    el.push({ k: 'p', x: `Nuovi incarichi fra ${wait} ${wait === 1 ? 'minuto' : 'minuti'}, in tutte le città.` });
    if (W.length)
      el.push(
        { k: 'p', x: 'Ricercati: porta qui il loro impianto cranico, o consegnalo a un agente CromiaSec.' },
        {
          k: 'list',
          l: W.map(([id, b]) => ({
            x: b.n,
            s: `${b.v} crediti, ${b.k ?? (this.players.get(+id)?.kills || 0)} omicidi${b.k == null ? '' : ', si aggira fuori città'}`,
            b: [],
          })),
        },
      );
    if (!J)
      el.push(
        { k: 'p', c: '#ff9a5a', x: 'Operazioni: un sotterraneo intero, da soli o in gruppo.' },
        { k: 'list', l: this.opList() },
      );
    if (this.swarms?.length)
      el.push(
        { k: 'p', c: '#ffb03a', x: 'Settori infestati: per squadre, o per chi ha più coraggio che testa.' },
        { k: 'list', l: this.swarmList(m) },
      );
    this.gump(m, { key: 'bounty', ti: `Terminale delle taglie, ${c.n}`, w: 420, el }, (b) => {
      if (!b) return;
      if (b === 'drop') {
        this.endJob(m, 0);
        return this.bountyBoard(m);
      }
      if (b === 'give') return this.giveNeed(m);
      if (b[0] === 'h') {
        const i = heads.find((q) => `h${q.id}` === b);
        if (i && this.root(i) === m && this.claimBounty(m, i, null)) this.bountyBoard(m);
        return;
      }
      if (b[0] === 'w') {
        const S = this.swarms[+b.slice(1)];
        if (S && m.s) this.out(m.s, { t: 'way', x: S.x + 1, y: S.y + 1 });
        return;
      }
      if (b[0] === 'o' && !m.ctr) {
        const q = O3[+b.slice(1)];
        return q && this.opGump(m, q);
      }
      const o = b[0] === 't' && L[+b.slice(1)];
      if (o && !m.ctr) this.takeJob(m, o);
    });
  },
  takeJob(m, o) {
    if (m.dead) return;
    m.offers.l = m.offers.l.filter((q) => q !== o);
    m.ctr = { ...o, pay: this.payOf(o.pay, m), t: this.now, on: 0 };
    if (o.k === 'run') {
      const p = this.give(m, 'parcel', 1, { bl: 1, nm: `pacco sigillato per ${SHOPS[o.v].ti}`, job: m.id });
      if (p?.bl !== undefined) p.bl = 1;
    }
    this.sys(m, `Incarico accettato: ${o.n}.`, '#ffe14d');
    this.snd(m, 'type', 4);
    this.jobPkt(m);
  },
  // il pacco fa scattare i filtri di portali e rete GPS: una consegna fra città si fa su strada
  parcelStop(m, quiet) {
    const J = m.ctr;
    if (J?.k !== 'run' || !J.lv) return false;
    if (!quiet) {
      this.sys(
        m,
        'Il pacco sigillato fa scattare i filtri: niente portali né Rientro finché hai la consegna.',
        '#ffb03a',
      );
      this.snd(m, 'locked', 4);
    }
    return true;
  },
  jobPkt(m) {
    const s = this.sess(m);
    if (!s) return;
    const J = m.ctr;
    this.out(
      s,
      J
        ? { t: 'job', n: J.n, x: J.x, have: J.have, need: J.need, to: J.goal || J.to, k: J.k, pay: J.pay }
        : { t: 'job' },
    );
  },
  jobHas(m, t) {
    let n = 0;
    for (const it of this.deep(this.pack(m))) if (it.t === t && !it.bl) n += it.n;
    return n;
  },
  giveNeed(m) {
    const J = m.ctr;
    if (J?.k !== 'need') return;
    if (this.jobHas(m, J.it) < J.need || !this.consume(m, J.it, J.need))
      return this.sys(
        m,
        `Ti servono ${J.need} pezzi: ${ITEMS[J.it].np || ITEMS[J.it].n}. Ne hai ${this.jobHas(m, J.it)}.`,
      );
    J.have = J.need;
    this.endJob(m, 1);
  },
  endJob(m, ok) {
    const J = m.ctr;
    if (!J) return;
    m.ctr = null;
    for (const id of J.mobs || []) {
      const o = this.mobs.get(id);
      if (o && !o.dead && !ok) this.deleteMob(o);
    }
    for (const it of [...this.deep(this.pack(m))]) if (it.t === 'parcel' && it.job === m.id) this.del(it);
    if (!ok) {
      this.sys(m, `Incarico abbandonato: ${J.n}.`, '#ff9a5a');
      return this.jobPkt(m);
    }
    m.ctrN = (m.ctrN || 0) + 1;
    this.payout(m, J.pay);
    this.award(m, Math.min(m.fame + 300 + J.lv * 500, 3000 + J.lv * 3500), Math.min(m.karma + 300 + J.lv * 200, 6000));
    this.sys(m, `Incarico completato: ${J.n}. ${J.pay} crediti accreditati.`, '#5affc0');
    const s = this.sess(m);
    if (s) this.out(s, { t: 'jobok', n: J.n, pay: J.pay });
    this.snd(m, 'coins', 6);
    if (J.k !== 'need' && chance(0.12 + J.lv * 0.1)) {
      const it = this.randomLoot(J.lv + 1);
      this.giveItem(m, it);
      this.sys(m, 'C’era anche un extra per te. Controlla lo zaino.', '#40f0ff');
    }
    if (J.k === 'nest') this.gossip(`${m.name} ha ripulito la banda ${del(J.boss)}.`, J.lv > 2);
    else if (J.k === 'hunt' && J.lv > 2)
      this.gossip(`${m.name} ha chiuso una caccia che nessuno voleva: ${J.n.slice(8)}.`);
    const r = RANKS.find((q) => q[0] === m.ctrN);
    if (r) this.sys(m, `Nuovo grado sulle bacheche: ${r[1]}.`, '#ffe14d');
    this.jobPkt(m);
    m.dSt = true;
  },

  // --- Avanzamento -----------------------------------------------------------------------------------------------------------------
  jobTick(m, s) {
    const J = m.ctr,
      n = this.now;
    if (s.jobT > n) return;
    s.jobT = n + 900;
    if (!s.jobOn) {
      s.jobOn = 1;
      this.jobPkt(m);
    }
    if (!J || m.dead) return;
    if (J.k === 'nest') {
      const d = cheb(m.x, m.y, ...J.to);
      if (d < 34 && !(J.mobs || []).some((id) => this.mobs.has(id)) && J.have < J.need) this.spawnNest(m, J);
      else if (d > 90 && J.mobs?.length) {
        for (const id of J.mobs) {
          const o = this.mobs.get(id);
          if (o) this.deleteMob(o);
        }
        J.mobs = [];
      }
    }
    if (J.k === 'need') {
      const h = Math.min(J.need, this.jobHas(m, J.it));
      if (h !== J.have) {
        J.have = h;
        this.jobPkt(m);
      }
    }
    if (J.k === 'hunt') {
      let g = null,
        bd = 60;
      for (const o of this.mobsNear(m.x, m.y, 40))
        if (o.tp === J.tp && !o.owner && !o.dead) {
          const d = dist(m, o);
          if (d < bd) {
            bd = d;
            g = o;
          }
        }
      const t = g ? [g.x, g.y] : null;
      if (String(t) !== String(J.goal || null)) {
        J.goal = t;
        this.jobPkt(m);
      }
    }
    if (J.k === 'run') {
      if (
        !J.hit &&
        J.lv &&
        this.map.regionName &&
        !this.map.cityAt(m.x, m.y) &&
        m.x < OVER_W &&
        cheb(m.x, m.y, ...J.to) < J.far * 0.7 &&
        chance(0.05)
      ) {
        J.hit = 1;
        const T = NESTS[Math.min(3, J.lv)],
          L = [T[0][0], T[0][0], T[1][0]];
        let k = 0;
        for (const t of L) {
          const p = this.openAt(m.x + pick([-11, 11]), m.y + rnd(-8, 8), 3);
          if (!p) continue;
          const o = this.spawnMob(t, p[0], p[1], { home: p });
          o.combatant = m.id;
          k++;
          const gone = () => {
            if (o.gone || o.dead) return;
            if (o.combatant) this.after(60000, gone);
            else this.deleteMob(o);
          };
          this.after(180000, gone);
          if (k === 1)
            this.after(700, () => {
              if (!o.gone) this.say(o, 'Il pacco. Subito.');
            });
        }
        if (k) this.sys(m, 'Qualcuno vuole il tuo carico!', '#ff5a7a');
      }
      for (const o of this.mobsNear(m.x, m.y, 3))
        if (o.npc && (o.vt || o.vendor) === J.v && o.city === J.vc && this.sees(m, o)) {
          if (n < (J.askT || 0)) break;
          J.askT = n + 8000;
          this.face(o, m);
          if (!this.find(m, 'parcel', (q) => q.job === m.id)) {
            this.say(o, 'E il pacco? Torna quando ce l’hai.');
            break;
          }
          this.say(
            o,
            pick([
              'Finalmente! Non l’hai aperto, vero?',
              'Giusto in tempo. Ecco la tua paga.',
              'Perfetto. Tu non sei mai stato qui.',
            ]),
          );
          J.have = 1;
          this.endJob(m, 1);
          break;
        }
    }
  },
  spawnNest(m, J) {
    const N = NESTS[J.lv],
      L = [];
    J.mobs = [];
    const left = J.need - J.have;
    for (const q of N.slice(0, -1)) for (let i = 0; i < q[1]; i++) L.push(q[0]);
    L.length = Math.max(0, Math.min(L.length, left - 1));
    const put = (t, o) => {
      // il punto del nido è libero per certo: se attorno è fitto si parte da lì, così il conto dei bersagli torna sempre
      const p = this.openAt(J.to[0] + rnd(-4, 4), J.to[1] + rnd(-4, 4), 5) || J.to;
      const q = this.spawnMob(t, p[0], p[1], { home: J.to, job: m.id, ...o });
      J.mobs.push(q.id);
      return q;
    };
    for (const t of L) put(t);
    const b = put(N.at(-1), { boss: 1 });
    b.name = J.boss;
    b.title = 'capobanda';
    b.maxHits = b.hits = Math.round(b.maxHits * 1.6);
    this.mobChanged(b);
  },
  jobKill(t, D) {
    const P = new Set();
    for (const [id, n] of Object.entries(D)) {
      const p = this.players.get(+id);
      if (p && this.sess(p) && n > t.maxHits * 0.08) {
        P.add(p);
        for (const q of this.partyNear?.(p, 26) || []) P.add(q);
      }
    }
    for (const p of P) {
      const J = p.ctr;
      if (!J || (J.k !== 'hunt' && J.k !== 'nest')) continue;
      if (J.k === 'hunt' ? t.tp !== J.tp : !J.mobs?.includes(t.id)) continue;
      J.have++;
      if (J.mobs) J.mobs = J.mobs.filter((i) => i !== t.id);
      if (J.have >= J.need) this.endJob(p, 1);
      else {
        this.jobPkt(p);
        this.sys(p, `${J.n}: ${J.have} di ${J.need}.`, '#ffe14d');
      }
    }
  },

  // --- Prendi tutto --------------------------------------------------------------------------------------------------------------
  lootAll(m, id, s) {
    const c = this.items.get(id);
    if (!c?.items || m.dead || m.hold || !this.reach(m, c) || this.root(c) === m) return;
    let k = 0,
      full = 0,
      cr = 0;
    for (const i of [...c.items]) {
      const it = this.items.get(i);
      if (!it) continue;
      if (this.weight(m) + (ITEMS[it.t].w || 0) * it.n > this.maxWeight(m)) {
        full = 1;
        continue;
      }
      this.pickUp(m, i, it.n, s);
      const h = m.hold;
      if (!h) break;
      m.hold = null;
      this.out(s, { t: 'unheld' });
      if (h.it.t === 'credit') cr += h.it.n;
      else k++;
      this.giveItem(m, h.it);
    }
    if (full) this.sys(m, 'Qualcosa è troppo pesante e resta dov’è.', '#ffb03a');
    if (cr) {
      this.snd(m, 'coins', 6);
      this.over(m, `+${cr} crediti`, '#ffd84a', m);
    }
    const L = [k && (k === 1 ? 'un oggetto' : `${k} oggetti`), cr && (cr === 1 ? 'un credito' : `${cr} crediti`)];
    if (k || cr) this.sys(m, `Prendi ${L.filter(Boolean).join(' e ')}.`);
  },
};
export default (W) => {
  Object.assign(W.prototype, M);
  const { kill, playerTick, logout } = W.prototype;
  W.prototype.logout = function bye(s) {
    const J = s.mob?.ctr;
    if (J?.mobs) {
      for (const id of J.mobs) {
        const o = this.mobs.get(id);
        if (o && !o.dead) this.deleteMob(o);
      }
      J.mobs = [];
    }
    return logout.call(this, s);
  };
  W.prototype.kill = function killed(t, by) {
    const D = !t.pl && !t.owner && !t.npc && t.dmgBy;
    kill.call(this, t, by);
    if (D) this.jobKill(t, D);
  };
  W.prototype.playerTick = function tick(m, s) {
    playerTick.call(this, m, s);
    this.jobTick(m, s);
    this.partyTick(m, s);
    this.storyTick(m, s);
  };
};
