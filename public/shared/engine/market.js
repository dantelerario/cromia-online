// Mercato fra giocatori: un terminale in ogni piazza cerca nei negozi di tutti e tiene le aste.
import { cheb, clamp, OVER_W } from '../const.js';
import { ITEMS, itemName } from '../items.js';
import { CITIES } from '../map.js';
import { USE } from './actions.js';
import { inAnyLang } from '../lang.js';

const MIN = 60000,
  HOUR = 60 * MIN,
  VAULT = -7, // chi tiene in deposito gli oggetti all'asta: un portatore che non sta in nessun posto
  KEEPER = { id: VAULT, pv: 1, equip: {}, skills: {}, x: -999, y: -999 },
  LOTS = 10,
  LATE = 2 * MIN, // un'offerta negli ultimi due minuti allunga l'asta di altri due
  GOLD = '#ffe14d',
  RED = '#ff5a7a',
  WHO = 'Mercato';
const KINDS = [
  ['', 'Tutto'],
  ['arma', 'Armi'],
  ['cor', 'Corazze e scudi'],
  ['ves', 'Vestiti e gioielli'],
  ['prog', 'Programmi'],
  ['mat', 'Materiali'],
  ['alt', 'Altro'],
];
const kindOf = (t) => {
  const T = ITEMS[t];
  if (T.ar) return 'cor';
  if (T.wp && T.hp) return 'arma';
  if (T.ly) return 'ves';
  if (t === 'shard' || t === 'deck') return 'prog';
  return T.st ? 'mat' : 'alt';
};
const plain = (x) =>
  String(x || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
const left = (ms) =>
  ms < MIN
    ? 'meno di un minuto'
    : ms < HOUR
      ? `${Math.ceil(ms / MIN)} min`
      : ms < 24 * HOUR
        ? `${Math.floor(ms / HOUR)} ore`
        : `${Math.floor(ms / (24 * HOUR))}g ${Math.floor((ms / HOUR) % 24)}h`;
const step = (n) => Math.max(1, Math.ceil(n * 0.05));

const M = {
  initMarket() {
    this.lots = [];
    this.lotN = 0;
    this.vaultId = 0;
    for (const c of CITIES) {
      const p = this.freeNear(c.plaza.x + 3, c.plaza.y + 2, 2);
      if (p)
        this.ground(this.item('markterm', { ns: 1, nd: 1, fix: 1, nm: `Mercato, terminale di ${c.n}` }), p[0], p[1]);
    }
  },
  vault() {
    const v = this.items.get(this.vaultId);
    if (v) return v;
    const it = this.item('crate', { nm: 'deposito delle aste' });
    it.c = VAULT;
    this.vaultId = it.id;
    return it;
  },

  // --- Cercare nei negozi ----------------------------------------------------------------------------------------------
  // si mostrano solo i negozi dove chi cerca può davvero entrare
  shopFind(m, q) {
    const W = plain(q.t).split(/\s+/).filter(Boolean),
      R = [],
      fits = (it, pr) => {
        if (q.k && kindOf(it.t) !== q.k) return false;
        if (q.max > 0 && pr > q.max) return false;
        const l = plain(inAnyLang(this.itemLabel(it)) + inAnyLang(ITEMS[it.t].n));
        return W.every((w) => l.includes(w));
      };
    for (const v of this.mobs.values()) {
      if (!v.pv || v.gone || v.funds < 0 || v.boss === m.id) continue;
      const h = this.houses.get(v.hid),
        p = this.items.get(v.equip.pack);
      if (!p || (h && !this.canEnter(h, m))) continue;
      for (const it of this.deep(p)) if (it.pr && fits(it, it.pr)) R.push({ it, pr: it.pr, v });
    }
    for (const L of this.lots) {
      const it = this.items.get(L.it),
        pr = L.now || L.bid || L.min;
      if (it && L.own !== m.id && fits(it, pr)) R.push({ it, pr, L });
    }
    return R.sort((a, b) => a.pr - b.pr);
  },
  // le caratteristiche che il client confronta con ciò che si indossa
  gearRow(it) {
    const g = this.gearStats(it);
    return ITEMS[it.t].wp || ITEMS[it.t].ar ? { i: it.t, ...g } : undefined;
  },
  itemLine(it) {
    const [n, ...x] = this.itemLabel(it).split('\n');
    return [n, x.filter((l) => !/^Prezzo:/.test(l) && l !== it.pd).join(', ')];
  },
  marketGump(m, tab = 'cerca', q = {}) {
    const el = [
      {
        k: 'tabs',
        v: tab,
        l: [
          ['cerca', 'Cerca'],
          ['aste', `Aste ${this.lots.length}`],
          ['mie', 'Le mie'],
        ],
      },
    ];
    let R = [];
    if (tab === 'cerca' && !q.on)
      el.push(
        { k: 'in', id: 't', x: 'Che cosa cerchi? Nome o parte del nome', v: q.t || '' },
        { k: 'sel', id: 'k', x: 'Tipo', v: q.k || '', l: KINDS },
        { k: 'in', id: 'max', x: 'Prezzo massimo (vuoto = qualsiasi)', v: q.max || '' },
        { k: 'btns', l: [['go', 'Cerca']] },
      );
    else if (tab === 'cerca') {
      // con i risultati il modulo si toglie: sul telefono non ci starebbero tutti e due
      R = this.shopFind(m, q);
      const N = R.length,
        what = [q.t && `“${q.t}”`, q.k && KINDS.find((z) => z[0] === q.k)[1].toLowerCase(), q.max && `fino a ${q.max}`]
          .filter(Boolean)
          .join(', ');
      R = R.slice(0, 40);
      el.push({
        k: 'p',
        x: `${what ? `${what[0] === '“' ? what : what[0].toUpperCase() + what.slice(1)}: ` : ''}${N > 40 ? `${N} risultati, ecco i 40 più economici.` : N > 1 ? `${N} risultati.` : N ? 'un risultato.' : 'nessuno ne vende, per ora.'}`,
      });
      if (N)
        el.push({
          k: 'list',
          l: R.map(({ it, pr, v, L }, i) => {
            const [n, x] = this.itemLine(it),
              at = L
                ? `All’asta: ${L.now ? `subito a ${L.now}` : `${L.bid ? 'offerta' : 'base'} ${pr}`} crediti`
                : `${pr} crediti, ${v.shop}, ${this.shopWhere(m, v)}`;
            return {
              ic: it.t,
              x: n,
              g: this.gearRow(it),
              s: x ? `${x}\n${at}` : at,
              b: [[L ? 'l' + L.id : 'v' + i, L ? 'Apri' : 'Segna']],
            };
          }),
        });
      el.push({ k: 'btns', l: [['again', 'Cambia ricerca']] });
    } else if (tab === 'aste') {
      const L = this.lots.slice().sort((a, b) => a.end - b.end);
      el.push(
        L.length
          ? { k: 'list', l: L.map((z) => this.lotRow(m, z)) }
          : { k: 'p', x: 'Nessuna asta in corso. Per aprirne una vai in “Le mie”.' },
      );
    } else {
      const own = this.lots.filter((L) => L.own === m.id),
        bid = this.lots.filter((L) => L.by === m.id);
      el.push(
        {
          k: 'p',
          x: 'Le aste costano il 2% della base, più il 5% del prezzo finale. L’oggetto resta in deposito e, se nessuno lo vuole, torna nella tua banca.',
        },
        { k: 'btns', l: [['new', 'Metti all’asta']] },
      );
      if (own.length)
        el.push({ k: 'p', c: GOLD, x: 'In vendita' }, { k: 'list', l: own.map((z) => this.lotRow(m, z)) });
      if (bid.length)
        el.push({ k: 'p', c: GOLD, x: 'Stai vincendo' }, { k: 'list', l: bid.map((z) => this.lotRow(m, z)) });
    }
    this.gump(
      m,
      { key: 'mark', ti: 'Mercato', w: 430, el, w0: this.gearNow(m), ent: tab === 'cerca' && !q.on ? 'go' : undefined },
      (b, v) => {
        if (!b) return;
        if (['cerca', 'aste', 'mie'].includes(b)) return this.marketGump(m, b);
        if (b === 'go')
          return this.marketGump(m, 'cerca', {
            on: 1,
            t: String(v.t || '').slice(0, 40),
            k: KINDS.some((z) => z[0] === v.k) ? v.k : '',
            max: clamp(Math.floor(+v.max || 0), 0, 1e9),
          });
        if (b === 'again') return this.marketGump(m, 'cerca', { ...q, on: 0 });
        if (b === 'new') return this.lotNew(m);
        if (b[0] === 'v') {
          const r = R[+b.slice(1)];
          if (!r?.v || r.v.gone) return this.sys(m, 'Quel negozio ha chiuso.');
          const s = this.sess(m);
          if (s) this.out(s, { t: 'way', x: r.v.x, y: r.v.y });
          return this.sys(m, `${r.v.shop}: ${this.shopWhere(m, r.v)}.`, GOLD);
        }
        const L = this.lots.find((z) => z.id === +b.slice(1));
        if (b[0] === 'l') return L ? this.lotGump(m, L, tab) : this.marketGump(m, tab);
      },
    );
  },
  shopWhere(m, v) {
    const r = this.map.regionName(v.x, v.y) || 'fuori città';
    return m.x < OVER_W ? `${r}, a ${cheb(m.x, m.y, v.x, v.y)} passi` : r;
  },

  // --- Aste ----------------------------------------------------------------------------------------------------------------
  lotRow(m, L) {
    const it = this.items.get(L.it),
      [n, x] = it ? this.itemLine(it) : ['?', ''];
    return {
      ic: it?.t,
      x: n,
      g: it && this.gearRow(it),
      s: `${x ? `${x}\n` : ''}${L.bid ? `Offerta ${L.bid}${L.by === m.id ? ', è la tua' : ''}` : `Base ${L.min}`}${L.now ? `, subito ${L.now}` : ''}. Finisce fra ${left(L.end - this.now)}`,
      b: [['l' + L.id, 'Apri']],
    };
  },
  lotNew(m) {
    if (this.lots.filter((L) => L.acct === m.acct).length >= LOTS)
      return this.sys(m, `Puoi avere al massimo ${LOTS} aste aperte.`);
    this.sys(m, 'Che cosa vuoi mettere all’asta? Indicalo nel tuo zaino.');
    this.target(m, { k: 'item' }, (r) => {
      const it = r?.i,
        no = this.lotNo(m, it);
      if (no) return this.sys(m, no, RED);
      this.gump(
        m,
        {
          key: 'mark',
          ti: itemName(it),
          w: 340,
          w0: this.gearNow(m),
          el: [
            {
              k: 'list',
              l: [{ ic: it.t, x: this.itemLine(it)[0], g: this.gearRow(it), s: this.itemLine(it)[1], b: [] }],
            },
            { k: 'in', id: 'min', x: 'Base d’asta, in crediti', v: String(Math.max(1, ITEMS[it.t].p * it.n)) },
            { k: 'in', id: 'now', x: 'Prezzo per averlo subito (vuoto = nessuno)', v: '' },
            {
              k: 'sel',
              id: 'h',
              x: 'Durata',
              v: '24',
              l: [
                ['12', '12 ore'],
                ['24', 'Un giorno'],
                ['48', 'Due giorni'],
              ],
            },
            {
              k: 'btns',
              l: [
                ['ok', 'Apri l’asta'],
                ['no', 'Annulla'],
              ],
            },
          ],
        },
        (b, v) => {
          if (b === 'ok') this.lotOpen(m, it, +v.min, +v.now, +v.h);
        },
      );
    });
  },
  lotNo(m, it) {
    if (!it) return 'Indica un oggetto.';
    if (!this.items.has(it.id) || this.root(it) !== m || it.c === m.id || this.inBank(it))
      return 'L’oggetto deve essere nel tuo zaino.';
    if (it.bl || it.job || it.fix || it.tb) return 'È un oggetto personale: non si può vendere.';
    if (it.t === 'credit' || it.t === 'check') return 'I crediti non si vendono.';
    if (it.items?.length) return 'Prima svuotalo.';
    return '';
  },
  lotOpen(m, it, min, now, h) {
    min = clamp(Math.floor(min) || 0, 1, 1e8);
    now = now > 0 ? clamp(Math.floor(now), 1, 1e8) : 0;
    if (now && now < min) return this.sys(m, 'Il prezzo per averlo subito non può essere più basso della base.', RED);
    const no = this.lotNo(m, it),
      fee = Math.max(5, Math.ceil(min * 0.02));
    if (no) return this.sys(m, no, RED);
    if (!this.pay(m, fee)) return this.sys(m, `Servono ${fee} crediti per aprire l’asta.`, RED);
    this.putIn(it, this.vault(), 0, 0, true);
    const L = {
      id: ++this.lotN,
      it: it.id,
      own: m.id,
      on: m.name,
      acct: m.acct,
      min,
      now,
      bid: 0,
      by: 0,
      end: this.now + ([12, 24, 48].includes(h) ? h : 24) * HOUR,
    };
    this.lots.push(L);
    this.snd(m, 'type', 4);
    this.sys(m, `All’asta: ${itemName(it)}. Costo: ${fee} crediti.`, '#5affc0');
    this.marketGump(m, 'mie');
    return L;
  },
  lotGump(m, L, tab) {
    const it = this.items.get(L.it);
    if (!it) return;
    const mine = L.own === m.id,
      next = L.bid ? L.bid + step(L.bid) : L.min;
    this.gump(
      m,
      {
        key: 'mark',
        ti: 'Asta',
        w: 360,
        w0: this.gearNow(m),
        el: [
          {
            k: 'list',
            l: [{ ic: it.t, x: this.itemLine(it)[0], g: this.gearRow(it), s: this.itemLine(it)[1], b: [] }],
          },
          {
            k: 'kv',
            l: [
              ['Venditore', L.on],
              [L.bid ? 'Offerta attuale' : 'Base', `${L.bid || L.min} crediti${L.by === m.id ? ' (tua)' : ''}`],
              ...(L.now ? [['Subito', `${L.now} crediti`]] : []),
              ['Finisce fra', left(L.end - this.now)],
            ],
          },
          ...(mine
            ? [
                { k: 'p', x: L.bid ? 'Ci sono già offerte: l’asta va fino in fondo.' : 'Nessuna offerta, per ora.' },
                {
                  k: 'btns',
                  l: [...(L.bid ? [] : [['del', 'Ritira l’oggetto']]), ['<', 'Indietro']],
                },
              ]
            : [
                { k: 'in', id: 'n', x: `La tua offerta, almeno ${next}`, v: String(next) },
                {
                  k: 'btns',
                  l: [['bid', 'Offri'], ...(L.now ? [['now', `Prendi subito a ${L.now}`]] : []), ['<', 'Indietro']],
                },
                { k: 'p', x: 'I crediti si pagano adesso. Se qualcuno offre di più ti tornano in banca.' },
              ]),
        ],
      },
      (b, v) => {
        if (!b) return;
        if (!this.lots.includes(L)) {
          this.sys(m, 'L’asta è finita.');
          return this.marketGump(m, 'aste');
        }
        if (b === 'del' && mine && !L.bid) {
          this.lotGive(it, m, L);
          this.sys(m, `${itemName(it)} è nella tua banca.`);
          return this.marketGump(m, 'mie');
        }
        if (b === 'bid') {
          this.lotBid(m, L, Math.floor(+v.n || 0));
          return this.lots.includes(L) ? this.lotGump(m, L, tab) : this.marketGump(m, 'aste');
        }
        if (b === 'now' && L.now) {
          this.lotBid(m, L, L.now, true);
          return this.marketGump(m, 'aste');
        }
        this.marketGump(m, tab);
      },
    );
  },
  lotBid(m, L, n, now) {
    if (m.dead || L.own === m.id || L.acct === m.acct) return this.sys(m, 'È una tua asta.');
    if (now ? n !== L.now : n < (L.bid ? L.bid + step(L.bid) : L.min)) return this.sys(m, 'Offerta troppo bassa.', RED);
    if (L.now && n >= L.now) n = L.now;
    // chi rilancia su se stesso paga solo la differenza
    const back = L.by === m.id ? L.bid : 0;
    if (!this.pay(m, n - back)) return this.sys(m, 'Non hai abbastanza crediti, nemmeno in banca.', RED);
    const it = this.items.get(L.it),
      o = L.by && !back && this.players.get(L.by);
    if (o) {
      this.bankPut(o, L.bid);
      this.mail(o, WHO, `Qualcuno ha offerto più di te per ${itemName(it)}: ${L.bid} crediti sono tornati in banca.`);
    }
    L.bid = n;
    L.by = m.id;
    if (L.end - this.now < LATE) L.end = this.now + LATE;
    this.snd(m, 'coins', 4);
    if (L.now && n >= L.now) return this.lotEnd(L);
    this.sys(m, `La tua offerta per ${itemName(it)}: ${n} crediti.`, '#5affc0');
  },
  // l'oggetto lascia il deposito e va nella banca di chi lo riceve
  lotGive(it, p, L) {
    this.lots = this.lots.filter((z) => z !== L);
    const b = this.items.get(p?.bank);
    if (b) this.putIn(it, b);
    else this.del(it);
  },
  lotEnd(L) {
    const it = this.items.get(L.it),
      S = this.players.get(L.own),
      W = L.by && this.players.get(L.by);
    if (!it) {
      this.lots = this.lots.filter((z) => z !== L);
      return;
    }
    const n = itemName(it);
    if (!W) {
      this.lotGive(it, S, L);
      return this.mail(S, WHO, `Nessuno ha comprato ${n}: è tornato nella tua banca.`);
    }
    this.lotGive(it, W, L);
    this.mail(W, WHO, `${n} è tuo per ${L.bid} crediti: lo trovi in banca.`);
    const net = L.bid - Math.floor(L.bid * 0.05);
    if (S) {
      this.bankPut(S, net);
      this.mail(S, WHO, `${n} venduto a ${W.name} per ${L.bid} crediti. In banca ne trovi ${net}.`);
    }
  },
  marketTick() {
    for (const L of [...this.lots]) if (this.now >= L.end) this.safe('asta', () => this.lotEnd(L));
  },
};
USE.markterm = (w, m) => w.marketGump(m);

export default (W) => {
  const P = W.prototype,
    { bearer, slashMore, toJSON, load } = P;
  Object.assign(P, M);
  P.bearer = function br(id) {
    return id === VAULT ? KEEPER : bearer.call(this, id);
  };
  P.slashMore = function sl(m, c, a, find) {
    if (c !== 'mercato' && c !== 'market') return slashMore.call(this, m, c, a, find);
    if (this.nearItem(m, ['markterm'], 4)) this.marketGump(m);
    else this.sys(m, 'Il terminale del mercato è nella piazza di ogni città.');
    return true;
  };
  P.toJSON = function tj() {
    return { ...toJSON.call(this), market: { lots: this.lots, n: this.lotN, box: this.vaultId, at: this.now } };
  };
  P.load = function ld(d) {
    load.call(this, d);
    const q = d?.market;
    if (!q) return;
    // a server spento le aste si fermano: nessuno potrebbe rilanciare
    const off = Math.max(0, this.now - (q.at || this.now));
    this.lotN = q.n || 0;
    this.vaultId = q.box || 0;
    this.lots = (q.lots || []).filter((L) => this.items.has(L.it)).map((L) => ({ ...L, end: L.end + off }));
  };
  W.everySlow('aste', (w) => w.marketTick());
};
