// Vita di società: quaderni, bacheche, giochi da tavolo, barbiere, corporazioni di mestiere, mercenari, le due fazioni.
import { NOTO, dist, rnd, chance, pick, clamp } from '../const.js';
import { ITEMS } from '../items.js';
import { MOBS } from '../mobs.js';
import { CITIES } from '../map.js';
import { SHOPS } from './npc.js';
import { USE } from './actions.js';

const MIN = 60000,
  DAY = 24 * MIN,
  clean = (x, n) =>
    String(x ?? '')
      .replace(/[\u0000-\u0009\u000b-\u001f]/g, '')
      .slice(0, n);
const BD = {
  chess: 'rnbqkbnrpppppppp................................PPPPPPPPRNBQKBNR',
  dama: '.x.x.x.xx.x.x.x..x.x.x.x................o.o.o.o..o.o.o.oo.o.o.o.',
};
// corporazioni: mestieri dei mercanti -> nome
export const NG = {
  metal: ['Corporazione del Metallo', ['smith', 'arms', 'armor', 'jeweler']],
  tech: ['Lega dei Tecnici', ['tinker', 'carpenter', 'garage', 'dealer']],
  cloth: ['Casa dei Sarti', ['tailor', 'barber']],
  med: ['Ordine dei Ripperdoc', ['healer', 'chem', 'wanderhealer']],
  net: ['Circolo dei Netrunner', ['hacker']],
  sea: ['Compagnia del Porto', ['fisher', 'mapper']],
  fence: ['Sindacato delle Ombre', ['fence', 'smuggler']],
  road: ['Gilda dei Nomadi', ['provision', 'farmer', 'noodle', 'bar', 'music', 'hotel']],
};
const NGOF = {};
for (const k in NG) for (const v of NG[k][1]) NGOF[v] = k;
export const FAC = {
  order: {
    n: 'CromiaSec',
    h: 0x3a5ad8,
    r: ['Ausiliario', 'Agente', 'Sergente', 'Capitano', 'Comandante'],
    sh: 'sh_order',
    foe: 'chatroop',
    ally: 'ordtroop',
  },
  chaos: {
    n: 'Entropia',
    h: 0xff3a5a,
    r: ['Simpatizzante', 'Sabotatore', 'Incendiario', 'Agitatore', 'Flagello'],
    sh: 'sh_chaos',
    foe: 'ordtroop',
    ally: 'chatroop',
  },
};
const STEP = [0, 40, 120, 300, 700];
const REW = [
  ['sh', 'Lo scudo della fazione', 0],
  ['surcoat', 'Casacca con i colori', 20],
  ['cloak', 'Mantella con i colori', 40],
  ['kit', 'Venti bende e cinque stimolanti', 25],
  ['charm', 'Un gioiello a cariche', 90],
  ['gear', 'Un pezzo sperimentale', 160],
];
const POSTS = [
  [
    'Tosca, sindacato autisti',
    'Mezzi nuovi in garage',
    'Moto da 1800 crediti, auto da 14000. Si ricaricano alle colonnine. Tasto U e arrivano da sole, più o meno.',
  ],
  [
    'Capitan Berta',
    'Cercasi mozzo',
    'Al largo le capsule di soccorso abboccano più dei pesci. Portare canna, coraggio e un cambio di vestiti.',
  ],
  ['Anonimo', 'Mappa cifrata', 'Trovata addosso a un bruto. Chi sa leggerla scavi con un piccone, e non da solo.'],
  [
    'Agronoma Ines',
    'Semi in offerta',
    'Crescono in cinque minuti. Fuori città, su terra vera. Non fate domande sul come.',
  ],
  ['CromiaSec', 'Arruolatevi', 'L’Ordine ha bisogno di voi. Uniforme, scudo e pensione (se ci arrivate).'],
  ['§', 'NIENTE PADRONI', 'L’Entropia cresce. Cercateci al Covo, o lasciate che vi troviamo noi.'],
  ['Barbiere Gino', 'Teste nuove', 'Taglio, colore e barba a 60 crediti. Soddisfatti o rasati.'],
  ['Un amico', 'Circa le auto parcheggiate', 'Un grimaldello, mano ferma, nessuno che guarda. Io non ho detto niente.'],
];

Object.assign(SHOPS, {
  barber: {
    ti: 'barbiere',
    cl: [0xf0e8f0, 0xff4ad8],
    sell: ['hairdye', 'scissors'],
    buy: [],
    say: ['Che facciamo a questi capelli?', 'Lame affilate, mano ferma. Quasi sempre.'],
  },
  mapper: {
    ti: 'cartografo',
    cl: [0x3a4a5a, 0x40c8ff],
    sell: ['maptool', 'blankmap', 'sextant', 'spyglass', 'clock', 'book'],
    buy: ['chart', 'blankmap', 'sextant', 'spyglass', 'clock', 'tmap'],
    teach: ['carto', 'camping', 'tracking', 'itemid'],
    say: ['Il mondo è grande. Le mappe, un po’ meno.'],
  },
  farmer: {
    ti: 'agronomo',
    cl: [0x4a5a2a, 0x7dff5a],
    sell: ['crook', 'pitchfork', 'scissors', 'veg', 'egg', 'wheat', 'wool', 'cotton', 'kindling', 'bedroll'],
    buy: ['veg', 'egg', 'wheat', 'wool', 'cotton', 'yarn', 'hide', 'rawmeat', 'crook', 'pitchfork'],
    teach: ['herding', 'camping', 'taste', 'cooking'],
    say: ['La terra è acida, ma non si lamenta.'],
  },
  mercboss: {
    ti: 'capitano di ventura',
    cl: [0x3a3a3a, 0xffb03a],
    sell: ['medikit', 'ammo', 'arrow'],
    buy: [],
    teach: ['tactics', 'forensic'],
    say: ['Gente che sa menare. Si paga a giornata.'],
  },
  recorder: {
    ti: 'reclutatrice di CromiaSec',
    cl: [0x3a5ad8, 0xffffff],
    sell: [],
    buy: [],
    say: ['L’Ordine non è un’opinione.'],
  },
  recchaos: {
    ti: 'voce dell’Entropia',
    cl: [0xff3a5a, 0x1a1a22],
    sell: [],
    buy: [],
    say: ['Tutto brucia. Meglio scegliere da che parte del fuoco stare.'],
  },
});
{
  const add = (k, f, ...l) => {
    const S = SHOPS[k];
    S[f] = [...new Set([...(S[f] || []), ...l])];
  };
  add('arms', 'sell', 'arrow');
  add('arms', 'buy', 'arrow', 'bow', 'xbow');
  add('smith', 'sell', 'sh_wood', 'sh_bronze', 'sh_metal', 'hlm_street');
  add(
    'armor',
    'sell',
    'hlm_street',
    'hlm_optic',
    'hlm_full',
    'hlm_ant',
    'sh_wood',
    'sh_bronze',
    'sh_metal',
    'sh_heater',
  );
  SHOPS.armor.sell = SHOPS.armor.sell.filter((t) => ITEMS[t].ar?.set !== 'chitina');
  add('jeweler', 'sell', 'bracelet', 'earrings', 'necklace');
  add('jeweler', 'buy', 'bracelet', 'earrings', 'necklace');
  add('jeweler', 'teach', 'itemid');
  add('tinker', 'sell', 'trap_dart', 'trap_exp', 'trap_poi', 'clock', 'spyglass', 'maptool', 'keg');
  add('tinker', 'teach', 'disarm');
  add('provision', 'sell', 'arrow', 'kindling', 'bedroll', 'book', 'dice', 'chess', 'checkers', 'blankmap');
  add('provision', 'teach', 'camping');
  add('tailor', 'buy', 'wool', 'cotton', 'yarn');
  add('tailor', 'sell', 'yarn', 'tallboots', 'sandals');
  add('carpenter', 'sell', 'barrel', 'nightstand', 'desk', 'armoire', 'spinwheel', 'loomitem', 'bboard');
  add('noodle', 'sell', 'egg', 'veg');
  add('noodle', 'buy', 'egg', 'veg', 'wheat', 'pie', 'omelette');
  add('noodle', 'teach', 'taste');
  add('bar', 'sell', 'dice');
  add('chem', 'sell', 'keg');
  add('chem', 'teach', 'taste');
  add('music', 'teach', 'entice');
  add('fence', 'teach', 'disarm');
  add('smuggler', 'sell', 'tmap');
  add('fisher', 'sell', 'spnet');
  add('healer', 'teach', 'forensic');
  add('banker', 'sell', 'commod');
  add('provision', 'sell', 'commod');
  add('hacker', 'sell', 'gpsbook');
  add('tinker', 'sell', 'gpsbook');
  add('smuggler', 'sell', 'gpsbook');
}

const M = {
  // --- Chi c'è in più nelle città ---------------------------------------------------------------------------------------
  initSocial() {
    this.boards = {};
    const at = (c, vs) => this.map.npcs.find((d) => d.city === c.id && vs.includes(d.v));
    const put = (v, c, vs, w = 2) => {
      const d = at(c, vs);
      if (d) this.spawnNpc({ v, x: d.x, y: d.y, city: c.id, w, b: d.b });
    };
    for (const c of CITIES) {
      put('barber', c, ['tailor', 'hotel', 'provision'], 1);
      put('mapper', c, ['provision', 'fisher', 'tinker'], 1);
      put('farmer', c, ['provision', 'noodle', 'bar'], 1);
      put('mercboss', c, ['bar', 'arms', 'hotel'], 2);
      put(c.guard ? 'recorder' : 'recchaos', c, c.guard ? ['banker', 'guild', 'arms'] : ['bar', 'fence', 'arms'], 1);
      if (c.id % 3 === 2) put('recchaos', c, ['fence', 'bar', 'hotel'], 1);
      const p = this.freeNear(c.plaza.x + 6, c.plaza.y, 2);
      if (p)
        this.ground(this.item('bboard', { ns: 1, nd: 1, fix: 1, city: c.id, nm: `Bacheca di ${c.n}` }), p[0], p[1]);
      this.boards[c.id] = POSTS.map((q, i) => ({
        id: i + 1,
        who: q[0],
        ti: q[1],
        tx: q[2],
        at: this.now - (i + 1) * 3600000,
      })).filter((q, i) => (i * 7 + c.id * 3) % 8 < 5);
    }
  },
  // --- Quaderni ------------------------------------------------------------------------------------------------------------
  openBook(m, it, pg = 0) {
    const P = it.pages || (it.pages = ['']),
      n = clamp(pg, 0, P.length - 1),
      own = !it.seal && (!it.uid || it.uid === m.id);
    const el = own
      ? [
          { k: 'in', id: 'ti', x: 'Titolo', v: it.ti || '' },
          { k: 'area', id: 'tx', x: `Pagina ${n + 1} di ${P.length}`, v: P[n], max: 700, h: 190 },
        ]
      : [
          { k: 'p', x: `${it.au ? `di ${it.au}` : 'autore ignoto'}`, c: '#a79dcc' },
          { k: 'note', x: P[n] || '(pagina bianca)', u: P[n] ? 1 : 0 },
          { k: 'p', x: `Pagina ${n + 1} di ${P.length}` },
        ];
    const b = [];
    if (n > 0) b.push(['prev', '‹ Indietro']);
    if (n < P.length - 1) b.push(['next', 'Avanti ›']);
    if (own) b.push(['ok', 'Salva'], ...(P.length < 20 ? [['new', 'Nuova pagina']] : []), ['seal', 'Sigilla']);
    b.push(['no', 'Chiudi']);
    this.gump(
      m,
      { key: 'book', ti: it.ti || 'Quaderno digitale', u: it.ti ? 1 : 0, w: 400, el: [...el, { k: 'btns', l: b }] },
      (k, v) => {
        if (!this.items.has(it.id) || !this.reach(m, it)) return;
        if (own && ['prev', 'next', 'ok', 'new', 'seal'].includes(k)) {
          P[n] = clean(v.tx, 700);
          it.ti = clean(v.ti, 40);
          it.uid = m.id;
          it.au = m.name;
          it.nm = it.ti ? `«${it.ti}»` : undefined;
          this.itemChanged(it);
        }
        if (k === 'seal') {
          it.seal = 1;
          this.sys(m, 'Il testo è sigillato: ora si può solo leggere.');
          return;
        }
        if (k === 'new') {
          P.splice(n + 1, 0, '');
          return this.openBook(m, it, n + 1);
        }
        if (k === 'prev') return this.openBook(m, it, n - 1);
        if (k === 'next') return this.openBook(m, it, n + 1);
        if (k === 'ok') {
          this.sys(m, 'Salvato.');
          this.snd(m, 'type', 4);
          this.openBook(m, it, n);
        }
      },
    );
  },
  // --- Bacheche --------------------------------------------------------------------------------------------------------------
  postsOf(it) {
    return it.city != null && this.boards[it.city] ? this.boards[it.city] : it.posts || (it.posts = []);
  },
  openBoard(m, it) {
    const L = this.postsOf(it),
      ago = (t) => {
        const q = Math.max(0, this.now - t) / 60000;
        return q < 1
          ? 'adesso'
          : q < 60
            ? `${Math.ceil(q)} min fa`
            : q < 1440
              ? q < 120
                ? 'un’ora fa'
                : `${Math.floor(q / 60)} ore fa`
              : q < 2880
                ? 'ieri'
                : `${Math.floor(q / 1440)} giorni fa`;
      };
    this.gump(
      m,
      {
        key: 'bb',
        ti: it.nm || 'Bacheca',
        w: 420,
        el: [
          {
            k: 'list',
            l: L.map((q) => ({
              x: `${q.re ? '↳ ' : ''}${q.ti}`,
              s: `${q.who}, ${ago(q.at)}`,
              // gli annunci dei giocatori non si traducono, quelli di fabbrica sì
              ...(q.uid ? { u: `${q.re ? '↳ ' : ''}${q.ti}`, us: q.who } : {}),
              b: [[`r${q.id}`, 'Leggi']],
            })),
          },
          {
            k: 'btns',
            l: [
              ['new', 'Scrivi un annuncio'],
              ['no', 'Chiudi'],
            ],
          },
        ],
      },
      (b) => {
        if (!this.items.has(it.id) || dist(m, it) > 4) return;
        if (b === 'new') return this.writePost(m, it);
        const q = b?.[0] === 'r' && L.find((z) => z.id === +b.slice(1));
        if (!q) return;
        const mine = q.uid === m.id || m.gm;
        this.gump(
          m,
          {
            key: 'bbr',
            ti: q.ti,
            u: q.uid ? 1 : 0,
            w: 360,
            el: [
              { k: 'p', x: `${q.who}, ${ago(q.at)}`, c: '#a79dcc' },
              { k: 'note', x: q.tx, u: q.uid ? 1 : 0 },
              { k: 'btns', l: [['re', 'Rispondi'], ...(mine ? [['del', 'Togli']] : []), ['back', 'Indietro']] },
            ],
          },
          (k) => {
            if (dist(m, it) > 4) return;
            if (k === 're') this.writePost(m, it, q);
            else if (k === 'del' && mine) {
              const i = L.indexOf(q);
              if (i >= 0) L.splice(i, 1);
              this.openBoard(m, it);
            } else if (k === 'back') this.openBoard(m, it);
          },
        );
      },
    );
  },
  writePost(m, it, re) {
    if (this.noVoice(m)) return;
    this.gump(
      m,
      {
        key: 'bbw',
        ti: re ? `Risposta a «${re.ti}»` : 'Nuovo annuncio',
        w: 380,
        el: [
          { k: 'in', id: 'ti', x: 'Titolo', v: re ? `Re: ${re.ti}`.slice(0, 50) : '' },
          { k: 'area', id: 'tx', x: 'Testo', v: '', max: 600, h: 140 },
          {
            k: 'btns',
            l: [
              ['ok', 'Affiggi'],
              ['no', 'Annulla'],
            ],
          },
        ],
      },
      (b, v) => {
        if (b !== 'ok' || !this.items.has(it.id) || dist(m, it) > 4) return;
        if (this.now < (m.postT || 0)) return this.sys(m, 'Aspetta un momento prima di un altro annuncio.');
        const ti = clean(v.ti, 50).trim(),
          tx = clean(v.tx, 600).trim();
        if (!ti || !tx) return this.sys(m, 'Servono un titolo e un testo.');
        m.postT = this.now + 20000;
        const L = this.postsOf(it),
          p = {
            id: Math.max(0, ...L.map((q) => q.id)) + 1,
            who: m.name,
            uid: m.id,
            ti,
            tx,
            at: this.now,
            re: re ? 1 : 0,
          },
          i = re ? L.indexOf(re) : -1;
        if (i >= 0) L.splice(i + 1, 0, p);
        else L.unshift(p);
        while (L.length > 40) L.pop();
        this.snd(it, 'type');
        this.openBoard(m, it);
      },
    );
  },
  // --- Giochi -----------------------------------------------------------------------------------------------------------------
  openGame(m, it) {
    const k = ITEMS[it.t].bd;
    if (!it.bd) it.bd = BD[k];
    const s = this.sess(m);
    if (s) this.out(s, { t: 'gb', id: it.id, k, bd: it.bd, open: 1, who: it.last || '' });
    this.snd(m, 'box', 5);
  },
  gameMove(m, q) {
    const it = this.items.get(q.id);
    if (!it || ITEMS[it.t].u !== 'gameb' || !this.reach(m, it, 3) || m.dead) return;
    const k = ITEMS[it.t].bd;
    if (q.a === 'new') {
      it.bd = BD[k];
      it.last = `${m.name} prepara la scacchiera`;
    } else {
      const a = q.f | 0,
        b = q.to | 0;
      if (a < 0 || a > 63 || b < -1 || b > 63 || a === b) return;
      const B = [...(it.bd || BD[k])],
        p = B[a];
      if (!p || p === '.') return;
      B[a] = '.';
      if (b >= 0) {
        let z = p;
        const r = b >> 3;
        if (k === 'chess') {
          if (p === 'P' && r === 0) z = 'Q';
          if (p === 'p' && r === 7) z = 'q';
        } else {
          if (p === 'o' && r === 0) z = 'O';
          if (p === 'x' && r === 7) z = 'X';
          const dr = r - (a >> 3),
            dc = (b & 7) - (a & 7);
          if (Math.abs(dr) === 2 && Math.abs(dc) === 2) B[a + (dr / 2) * 8 + dc / 2] = '.';
        }
        B[b] = z;
        const N = (i) => 'abcdefgh'[i & 7] + (8 - (i >> 3));
        it.last = `${m.name}: ${N(a)}–${N(b)}`;
      } else it.last = `${m.name} toglie un pezzo`;
      it.bd = B.join('');
    }
    const root = this.root(it) || m;
    for (const s of this.sessions)
      if (s.mob && dist(s.mob, root) <= 5) this.out(s, { t: 'gb', id: it.id, k, bd: it.bd, who: it.last });
    this.snd(m, 'piece', 5);
  },

  // --- Voci in più dai mercanti -------------------------------------------------------------------------------------------------------
  barberGump(m, v) {
    this.gump(
      m,
      {
        key: 'barb',
        ti: 'Dal barbiere: 60 crediti',
        w: 340,
        el: [
          {
            k: 'menu',
            l: [
              ['Rasato', 0],
              ['Corto', 1],
              ['Lungo', 2],
              ['Cresta', 3],
              ['Coda', 4],
              ['Punte', 5],
              ['Molto lungo', 6],
              ['Caschetto', 7],
            ].map(([n, i]) => [`h${i}`, n]),
          },
          ...(m.female
            ? []
            : [{ k: 'menu', l: ['Senza barba', 'Barba corta', 'Baffi', 'Barba lunga'].map((n, i) => [`b${i}`, n]) }]),
          { k: 'pal', id: 'c', v: m.hairC, x: 'Colore' },
          {
            k: 'btns',
            l: [
              ['col', 'Solo colore'],
              ['no', 'Va bene così'],
            ],
          },
        ],
      },
      (b, q) => {
        if (!b || b === 'no' || dist(m, v) > 6) return;
        if (!this.pay(m, 60)) return this.say(v, 'Prima i crediti, poi le forbici.');
        if (b[0] === 'h') m.hair = clamp(+b.slice(1) | 0, 0, 7);
        else if (b[0] === 'b') m.beard = clamp(+b.slice(1) | 0, 0, 3);
        m.hairC = clamp(Math.floor(+q.c || m.hairC || 0), 0, 0xffffff);
        this.anim(v, 'craft', 1300);
        this.snd(m, 'snip');
        this.mobChanged(m);
        this.say(v, pick(['Un’altra persona.', 'Tua madre non ti riconoscerebbe.', 'Ecco. Ora sembri qualcuno.']));
      },
    );
  },
  hireMenu(m, v) {
    if (this.pets(m).some((o) => o.tp === 'merc')) return this.say(v, 'Uno alla volta. Hai già uno dei miei.');
    const L =
      v.pool && this.now < v.poolT
        ? v.pool
        : ((v.poolT = this.now + 15 * MIN),
          (v.pool = [0, 1, 2].map((i) => ({
            k: i,
            g: rnd(0, 1),
            p: [35, 60, 95][i],
            q: ['novellino', 'veterano', 'ammazzasette'][i],
          }))));
    this.gump(
      m,
      {
        key: 'hire',
        ti: 'Mercenari',
        w: 330,
        el: [
          {
            k: 'p',
            x: 'Paga un giorno di gioco in anticipo (24 minuti). Se non trovi i soldi, se ne vanno. Comandi: «tutti segui», «tutti attacca», «tutti guardia».',
          },
          {
            k: 'list',
            l: L.map((q) => ({
              x: `Un${q.g ? 'a' : ''} ${q.q === 'novellino' && q.g ? 'novellina' : q.q === 'veterano' && q.g ? 'veterana' : q.q}`,
              s: `${q.p} crediti al giorno`,
              b: [[String(q.k), 'Assolda']],
            })),
          },
        ],
      },
      (b) => {
        const q = L[+b];
        if (!q || b === '' || dist(m, v) > 8) return;
        if (this.pets(m).length >= 5) return this.say(v, 'Hai già troppa compagnia.');
        if (!this.pay(m, q.p)) return this.say(v, 'Senza anticipo non si muove nessuno.');
        const p = this.freeNear(v.x, v.y, 3) || [m.x, m.y],
          o = this.spawnMob('merc', p[0], p[1], {
            female: q.g,
            owner: m.id,
            order: 'follow',
            hire: { p: q.p, t: this.now + DAY },
          });
        const f = 1 + q.k * 0.28;
        o.maxHits = o.hits = Math.round(o.maxHits * f);
        for (const k in o.skills) o.skills[k] = Math.min(110, o.skills[k] * (0.85 + q.k * 0.2));
        o.title = 'mercenario';
        this.mobChanged(o);
        this.snd(m, 'coins');
        this.say(o, pick(['Dimmi solo chi.', 'Si comincia.', 'Contratto letto. Più o meno.']));
      },
    );
  },
  hireTick() {
    for (const o of [...this.mobs.values()]) {
      if (!o.hire || this.now < o.hire.t) continue;
      const m = this.players.get(o.owner);
      if (m && this.sess(m) && this.pay(m, o.hire.p)) {
        o.hire.t = this.now + DAY;
        this.sys(m, `${o.name}: paga della giornata, ${o.hire.p} crediti.`, '#ffb03a');
      } else {
        if (m) this.sys(m, `${o.name} non è stato pagato e se ne va.`, '#ff5a7a');
        this.say(o, 'Niente crediti, niente me.');
        o.hire = null;
        o.owner = 0;
        this.after(2500, () => {
          if (!o.gone) this.deleteMob(o);
        });
      }
    }
  },
  ngMenu(m, v) {
    const k = NGOF[v.vt],
      N = NG[k][0],
      me = m.ng === k;
    this.gump(
      m,
      {
        key: 'ng',
        ti: N,
        w: 330,
        el: [
          {
            k: 'p',
            x: me
              ? 'Sei dei nostri: il dieci per cento indietro su ogni acquisto e il dieci in più su ciò che vendi, da tutti i colleghi.'
              : `L’iscrizione costa 500 crediti: dieci per cento indietro sugli acquisti e dieci in più sulle vendite, da tutti i colleghi. Una sola corporazione alla volta.${k === 'fence' ? ' Solo i nostri possono borseggiare gli altri giocatori senza guai con noi.' : ''}`,
          },
          { k: 'btns', l: [me ? ['out', 'Lascia'] : ['in', 'Iscriviti'], ['no', 'Chiudi']] },
        ],
      },
      (b) => {
        if (dist(m, v) > 8) return;
        if (b === 'in' && m.ng !== k) {
          if (!this.pay(m, 500)) return this.say(v, 'Servono 500 crediti.');
          m.ng = k;
          this.say(v, `Benvenuto: ${N}.`);
          this.snd(m, 'coins');
        } else if (b === 'out') {
          m.ng = null;
          this.say(v, 'La porta resta aperta. Il conto pure.');
        }
        m.dSt = true;
      },
    );
  },

  // --- Fazioni ---------------------------------------------------------------------------------------------------------------------------
  facRank(m) {
    let r = 0;
    while (r < 4 && (m.fp || 0) >= STEP[r + 1]) r++;
    return r;
  },
  facMenu(m, v) {
    const k = v.vt === 'recorder' ? 'order' : 'chaos',
      F = FAC[k];
    if (m.fac && m.fac !== k)
      return this.say(v, k === 'order' ? 'Puzzi di fumo. Fuori di qui.' : 'Uno sbirro. Vattene finché cammini.');
    if (!m.fac && k === 'order' && (this.isRed(m) || this.isCrim(m))) return this.say(v, 'Con la tua fedina? No.');
    const r = this.facRank(m);
    this.gump(
      m,
      {
        key: 'fac',
        ti: m.fac ? `${F.n}: ${F.r[r]}` : `Arruolarsi: ${F.n}`,
        w: 380,
        el: m.fac
          ? [
              {
                k: 'kv',
                l: [
                  ['Grado', F.r[r]],
                  ['Punti', m.fp || 0],
                  ['Prossimo grado', r < 4 ? STEP[r + 1] : 'massimo'],
                  ['Da spendere', (m.fp || 0) - (m.fs || 0)],
                ],
              },
              {
                k: 'list',
                l: REW.map(([a, n, p]) => ({ x: n, s: p ? `${p} punti` : 'una volta sola', b: [[a, 'Ritira']] })),
              },
              {
                k: 'btns',
                l: [
                  ['out', 'Diserta'],
                  ['no', 'Chiudi'],
                ],
              },
            ]
          : [
              {
                k: 'p',
                x:
                  k === 'order'
                    ? 'CromiaSec cerca ausiliari contro l’Entropia. Scudo, uniforme, gradi. In cambio, i loro incursori ti cercheranno ovunque fuori città.'
                    : 'L’Entropia vuole CromiaSec in ginocchio. Scudo, colori, gradi. In cambio, i loro ausiliari ti cercheranno ovunque fuori città.',
              },
              { k: 'p', x: 'I membri delle due fazioni possono combattersi senza diventare criminali.' },
              {
                k: 'btns',
                l: [
                  ['in', 'Ci sto'],
                  ['no', 'Ci penso'],
                ],
              },
            ],
      },
      (b) => {
        if (dist(m, v) > 8) return;
        if (b === 'in' && !m.fac) {
          m.fac = k;
          m.fp = m.fs = 0;
          m.shs = m.shs || {};
          this.mobChanged(m);
          this.fx('boost', { x: m.x, y: m.y, id: m.id, w: F.n.toUpperCase() });
          this.say(v, k === 'order' ? 'Benvenuto nell’Ordine. Schiena dritta.' : 'Uno in più. Domani saremo cento.');
          return this.facMenu(m, v);
        }
        if (b === 'out') {
          m.fac = null;
          m.fp = m.fs = 0;
          this.mobChanged(m);
          return this.say(v, 'Ce ne ricorderemo.');
        }
        const R = REW.find((q) => q[0] === b);
        if (!R || m.fac !== k) return;
        const free = (m.fp || 0) - (m.fs || 0);
        // lo scudo già ritirato si ricorda per fazione: disertare e tornare non ne dà un altro
        const got = m.shs || (m.shs = m.fsh ? { [k]: 1 } : {});
        if (b === 'sh' ? got[k] : free < R[2])
          return this.say(v, b === 'sh' ? 'Uno a testa. Trattalo bene.' : 'Non hai abbastanza meriti.');
        if (b === 'sh') {
          got[k] = 1;
          this.give(m, F.sh, 1);
        } else {
          m.fs = (m.fs || 0) + R[2];
          if (b === 'surcoat' || b === 'cloak') this.give(m, b, 1, { h: F.h });
          else if (b === 'kit') {
            this.give(m, 'medikit', 20);
            this.give(m, 'p_heal', 5);
          } else if (b === 'charm') this.giveItem(m, this.charged(4));
          else this.giveItem(m, this.magicItem(6));
        }
        this.snd(m, 'crafted');
        this.facMenu(m, v);
      },
    );
  },
  facGain(m, n) {
    const a = this.facRank(m);
    m.fp = (m.fp || 0) + n;
    const b = this.facRank(m);
    this.sys(m, `${FAC[m.fac].n}: +${n} punti.`, m.fac === 'order' ? '#7aa8ff' : '#ff8a9a');
    if (b > a) {
      this.mobChanged(m);
      this.fx('boost', { x: m.x, y: m.y, id: m.id, w: FAC[m.fac].r[b].toUpperCase() });
      this.sys(m, `Nuovo grado: ${FAC[m.fac].r[b]}.`, '#ffe14d');
    }
  },
  // fuori città le pattuglie nemiche cercano chi porta i colori sbagliati
  facTick() {
    if (this.cfg.events === false) return;
    for (const s of this.sessions) {
      const m = s.mob;
      if (!m?.fac || m.dead || this.map.levelAt(m.x, m.y) || this.map.cityAt(m.x, m.y) || this.atSea(m)) continue;
      if (!m.facT) m.facT = this.now + rnd(3, 6) * MIN;
      if (this.now < m.facT) continue;
      m.facT = this.now + rnd(6, 11) * MIN;
      this.facPatrol(m);
    }
  },
  facPatrol(m) {
    const F = FAC[m.fac],
      an = Math.random() * 6.283,
      x = Math.round(m.x + Math.cos(an) * 19),
      y = Math.round(m.y + Math.sin(an) * 19),
      n = 2 + Math.floor(this.facRank(m) / 2),
      put = (tp, k, X, Y) => {
        const L = [];
        for (let i = 0; i < k; i++) {
          const p = this.freeNear(X, Y, 5);
          if (!p) continue;
          const o = this.spawnMob(tp, p[0], p[1], { patrol: 1 });
          o.lure = [m.x, m.y];
          o.lureF = 0;
          o.search = this.now + 60000;
          this.active.add(o.id);
          L.push(o);
          this.after(5 * MIN, () => {
            if (!o.gone && !o.dead && !o.combatant) this.deleteMob(o);
          });
        }
        return L;
      };
    const L = put(F.foe, n, x, y);
    if (!L.length) return 0;
    this.sys(m, 'Una pattuglia nemica è sulle tue tracce.', '#ff5a7a');
    if (chance(0.35)) {
      put(F.ally, 2, m.x - Math.round(Math.cos(an) * 12), m.y - Math.round(Math.sin(an) * 12));
      this.sys(m, 'Due dei tuoi arrivano a coprirti.', '#7dff5a');
    }
    return L.length;
  },
};
Object.assign(USE, {
  book: (w, m, it) => w.openBook(m, it),
  bboard: (w, m, it) => w.openBoard(m, it),
  gameb: (w, m, it) => w.openGame(m, it),
  dice(w, m) {
    if (w.now < (m.diceT || 0)) return;
    m.diceT = w.now + 1200;
    const a = rnd(1, 6),
      b = rnd(1, 6);
    w.anim(m, 'throw', 500);
    w.snd(m, 'dice', 8);
    w.say(m, `*tira i dadi: ${a} e ${b}${a === b ? ', doppio' : ''}*`, 'emote');
  },
});

export default (W) => {
  Object.assign(W.prototype, M);
  const P = W.prototype,
    { extraMenu, extraPick, buyItems, sellItems, noto, hostile, kill, equip, toJSON, load, mobPkt, atWar } = P;
  P.extraMenu = function em(m, v) {
    const L = extraMenu.call(this, m, v),
      k = v.vt;
    if (k === 'barber') L.push(['barb', 'Taglio, colore e barba']);
    if (k === 'mercboss') L.push(['hire', 'Assolda un mercenario']);
    if (k === 'recorder' || k === 'recchaos') L.push(['fac', m.fac ? 'Gradi e ricompense' : 'Arruolati']);
    if (k === 'farmer') L.push(['seeds', 'Semi']);
    if (NGOF[k]) L.push(['ng', m.ng === NGOF[k] ? `Iscritto: ${NG[NGOF[k]][0]}` : NG[NGOF[k]][0]]);
    return L;
  };
  P.extraPick = function ep(m, v, k) {
    if (k === 'barb') this.barberGump(m, v);
    else if (k === 'hire') this.hireMenu(m, v);
    else if (k === 'fac') this.facMenu(m, v);
    else if (k === 'ng') this.ngMenu(m, v);
    else if (k === 'seeds')
      this.gump(
        m,
        {
          key: 'seeds',
          ti: 'Semi: 5 capsule',
          w: 300,
          el: [
            {
              k: 'list',
              l: [
                ['cotton', 'Cotone', 30],
                ['wheat', 'Grano', 20],
                ['veg', 'Verdure', 22],
                ['radice', 'Radici neurali', 60],
                ['fibra', 'Fibra ottica', 60],
              ].map(([c, n, p]) => ({ x: n, s: `${p} crediti`, b: [[`${c}:${p}`, 'Compra']] })),
            },
          ],
        },
        (b) => {
          const [c, p] = String(b || '').split(':');
          if (!p || dist(m, v) > 8 || !['cotton', 'wheat', 'veg', 'radice', 'fibra'].includes(c)) return;
          const pr = { cotton: 30, wheat: 20, veg: 22, radice: 60, fibra: 60 }[c];
          if (!this.pay(m, pr)) return this.say(v, 'Non hai abbastanza crediti.');
          const it = this.item('seeds', { n: 5, crop: c });
          it.nm = {
            cotton: 'semi di cotone',
            wheat: 'semi di grano',
            veg: 'semi di verdure',
            radice: 'talee neurali',
            fibra: 'talee di fibra',
          }[c];
          this.giveItem(m, it);
          this.snd(m, 'coins');
        },
      );
    else return extraPick.call(this, m, v, k);
    return true;
  };
  const wealth = (w, m) => w.credits(m) + w.bankCredits(m);
  P.buyItems = function bi(m, id, l) {
    const v = this.mobs.get(id),
      a = m.ng && v && NGOF[v.vt] === m.ng ? wealth(this, m) : 0;
    buyItems.call(this, m, id, l);
    if (a) {
      const d = Math.floor((a - wealth(this, m)) * 0.1);
      if (d > 0) {
        this.payout(m, d);
        this.sys(m, `Sconto della corporazione: ${d} crediti.`, '#5affc0');
      }
    }
  };
  P.sellItems = function si(m, id, l) {
    const v = this.mobs.get(id),
      mine = m.ng && v && NGOF[v.vt] === m.ng;
    this.share = 0;
    sellItems.call(this, m, id, l);
    if (mine && this.share > 0) {
      this.payout(m, this.share);
      this.sys(m, `Quota della corporazione: ${this.share} crediti.`, '#5affc0');
    }
  };
  P.atWar = function aw(a, b) {
    return (a.pl && b.pl && !!a.fac && !!b.fac && a.fac !== b.fac) || atWar.call(this, a, b);
  };
  P.noto = function nt(v, t) {
    const f = !t.pl && !t.owner && MOBS[t.tp]?.fac;
    if (f) {
      const me = this.owner(v);
      return me.fac === f ? NOTO.ALLY : me.fac ? NOTO.ENEMY : NOTO.GRAY;
    }
    return noto.call(this, v, t);
  };
  P.hostile = function ho(m, o) {
    const f = MOBS[m.tp]?.fac;
    if (f && !m.owner) {
      if (o === m || o.dead || o.gone || o.hidden || o.gm || o.vendor || o.invul || o.npc) return false;
      const q = o.pl ? o.fac : o.owner ? this.players.get(o.owner)?.fac : MOBS[o.tp]?.fac;
      return !!q && q !== f;
    }
    return hostile.call(this, m, o);
  };
  P.kill = function kl(t, by) {
    const f = !t.pl && MOBS[t.tp]?.fac,
      D = { ...(t.dmgBy || {}) },
      K = by && this.owner(by),
      pf = t.pl && t.fac;
    kill.call(this, t, by);
    if (f)
      for (const [id, n] of Object.entries(D)) {
        const p = this.players.get(+id);
        if (p?.fac && p.fac !== f && n > t.maxHits * 0.1) this.facGain(p, 5);
      }
    if (pf && K?.pl && K.fac && K.fac !== pf && K !== t) {
      this.facGain(K, 15);
      t.fp = Math.max(0, (t.fp || 0) - 5);
    }
  };
  P.equip = function eq(m, it, quiet) {
    const need = it.t === 'sh_order' ? 'order' : it.t === 'sh_chaos' ? 'chaos' : 0;
    if (need && m.pl && m.fac !== need) {
      this.sys(m, `Lo scudo riconosce solo chi serve ${FAC[need].n}.`);
      return false;
    }
    return equip.call(this, m, it, quiet);
  };
  W.everySlow('mercenari', (w) => w.hireTick());
  W.everySlow('fazioni', (w) => w.facTick());
  P.toJSON = function tj() {
    return { ...toJSON.call(this), boards: this.boards };
  };
  P.load = function ld(d) {
    load.call(this, d);
    if (d?.boards) for (const k in d.boards) this.boards[k] = d.boards[k];
  };
  P.mobPkt = function mp(m, v) {
    const p = mobPkt.call(this, m, v);
    if (m.pl && m.fac && !m.fake)
      p.ti = `${FAC[m.fac].r[this.facRank(m)]} (${FAC[m.fac].n})${p.ti ? ' · ' + p.ti : ''}`;
    return p;
  };
};
