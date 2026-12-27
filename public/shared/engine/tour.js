// Il giro della città: la seconda parte dei primi passi. Porta di persona da banca, ripperdoc, negoziante e terminale delle taglie,
// fa aprire le finestre principali e finisce con l'elenco di quello che si può fare. Usa la scheda e la freccia di guide.js.
// Lo stato sta in `gd` come quello dei primi passi: `ask` è la proposta, `tour` il giro in corso.
import { cheb, dist } from '../const.js';
import { CITIES } from '../map.js';
import { STORY } from '../lore.js';
import { toCity } from './npc.js';

const GREEN = '#5affc0',
  BREATH = 2200, // quanto resta la scritta «Fatto» prima della tappa dopo
  FREE_HAVEN = 4; // l'unica città in cui un assassino può girare senza guardie

// {tasto} lo riempie il client, come nei primi passi. `see`: finestre da aprire, che solo il client conosce
export const ASK = {
    n: 'Giro della città',
    x: 'Banca, medico, negozi, incarichi: sette tappe, meno di cinque minuti. Se rimandi, lo ritrovi nella Guida {help}.',
  },
  TOUR = {
    own: {
      n: 'Zaino e personaggio',
      x: 'Apri lo zaino {pack} e il personaggio {paper}: doppio clic per usare o indossare, trascina per spostare. Nella barra in basso metti quello che ti serve al volo.',
      see: ['pack', 'paper'],
    },
    bank: {
      n: 'La banca',
      x: 'Segui la freccia, entra e premi {handy} vicino al consulente: vale per tutti i mercanti. Apri la cassetta di sicurezza: quello che sta lì dentro non si perde morendo.',
    },
    heal: {
      n: 'Il ripperdoc',
      x: 'Segui la freccia, entra e premi {handy} vicino al ripperdoc. Cura gratis, vende bende e rimette in piedi chi muore: da fantasma basta avvicinarsi.',
    },
    shop: {
      n: 'Il negoziante',
      x: 'Segui la freccia, premi {handy} vicino al negoziante e scegli Compra: guardare è gratis. Qui vendi e ti addestri anche, ma ogni mercante compra solo la merce del suo ramo.',
      see: ['shop'],
    },
    bounty: {
      n: 'Il terminale delle taglie',
      x: 'In piazza, premi {handy} accanto al terminale: dà incarichi, uno alla volta, e paga di più chi ha reputazione. Se ne accetti uno, a giro finito una freccia gialla ti porta sul posto.',
    },
    books: {
      n: 'Abilità, mappa e diario',
      x: 'Apri abilità {skills}, mappa {map} e diario {diary}. Le abilità crescono usandole, un doppio clic sulla mappa mette un segnaposto, nel diario c’è la trama.',
      see: ['skills', 'map', 'diary'],
    },
    list: {
      n: 'Che cosa puoi fare adesso',
      x: 'Ultima tappa: l’elenco di quello che c’è da fare, con un pulsante che lo segna sulla mappa. Lo ritrovi nella Guida {help}.',
    },
  },
  // la banca respinge i ricercati: la tappa vale lo stesso
  BARRED =
    'La banca non serve i criminali: torna fra due minuti, quando non sei più ricercato. La tappa vale lo stesso.',
  GHOST =
    'Da fantasma il giro aspetta. Segui la freccia fino a un ripperdoc o a una capsula di clonazione, poi si riprende da qui.',
  RESCUE =
    'Da fantasma il giro aspetta. Resta qui: l’unità medica dei novizi arriva in pochi secondi, poi si riprende.';

// Banca, ripperdoc e negoziante nell'ordine in cui si cammina meno: dove cambia poco si comincia dalla banca
export const ORDER = { 3: ['heal', 'bank', 'shop'], 6: ['shop', 'bank', 'heal'], 7: ['shop', 'bank', 'heal'] },
  LOOP = ['bank', 'heal', 'shop'];
const KIND = { bank: 'banker', heal: 'healer', shop: 'provision', ride: 'garage', home: 'estate', guild: 'guild' };

// l'elenco finale: [posto da segnare, titolo, testo]
export const TODO = [
  ['bounty', 'Caccia e operazioni', 'Creature fuori città; incarichi e operazioni al terminale.'],
  ['craft', 'Raccogliere e fabbricare', 'Piccone e sega per i materiali, fornace e incudine in officina.'],
  ['ride', 'Moto e auto', 'Si comprano in garage e si ricaricano alle colonnine.'],
  ['home', 'Casa', 'Il contratto si compra in agenzia e si usa fuori città.'],
  ['arena', 'Arena Zero', 'Duelli, simulacri e tornei: non si muore e non si perde la roba.'],
  ['market', 'Mercato fra giocatori', 'Negozi e aste degli altri giocatori, da un terminale.'],
  ['guild', 'Gilde', 'L’atto si compra dal notaio; per usarlo serve una casa tua.'],
];

const M = {
  tourOn() {
    return !!(this.cfg.guide ?? this.cfg.extras !== false);
  },

  // --- Dove si va ------------------------------------------------------------------------------------------------------------
  // tutti i posti che servono, [x, y, città]: non si spostano, quindi si cercano una volta sola
  tourSpots() {
    if (this.spots) return this.spots;
    const P = (this.spots = {
      bounty: CITIES.map((c) => [c.plaza.x + 9, c.plaza.y + 1, c.id]),
      craft: CITIES.map((c) => [this.benchIn(c, { x: c.cx, y: c.cy }), c.id]).flatMap(([b, i]) =>
        b ? [[...b, i]] : [],
      ),
    });
    for (const k in KIND)
      P[k] = this.map.npcs.filter((d) => d.v === KIND[k] && CITIES[d.city]).map((d) => [d.x, d.y, d.city]);
    for (const [k, t] of [
      ['arena', 'arenaterm'],
      ['market', 'markterm'],
    ])
      P[k] = CITIES.flatMap((c) =>
        [...this.itemsNear(c.plaza.x + 9, c.plaza.y + 9, 14)].filter((i) => i.t === t).map((i) => [i.x, i.y, c.id]),
      );
    P.reboot = [...P.heal, ...this.map.pois.filter((p) => p.t === 'clinic').map((p) => [p.x, p.y, -1])];
    return P;
  },
  // il posto più vicino di un certo tipo, contando dall'ingresso se si è sottoterra
  tourNear(m, k, city) {
    const l = this.map.levelAt(m.x, m.y),
      [x, y] = l ? [l.d.ex, l.d.ey] : [m.x, m.y],
      far = (q) => cheb(q[0], q[1], x, y);
    return (
      this.tourSpots()
        [k]?.filter((q) => city == null || q[2] === city)
        .sort((a, b) => far(a) - far(b))[0] || null
    );
  },
  // la città del giro: quella in cui si è; chi ne esce resta legato all'ultima
  tourCity(m) {
    if (this.isRed(m)) return CITIES[FREE_HAVEN];
    return this.map.cityAt(m.x, m.y) || CITIES[m.gd?.city ?? -1] || this.homeCity(m);
  },
  tourAim(m) {
    const g = m.gd,
      c = this.tourCity(m);
    g.city = c.id;
    g.to = this.tourNear(m, g.ord[g.i], c.id)?.slice(0, 2) || null;
  },

  // --- Proposta, tappe, fine ------------------------------------------------------------------------------------------------
  tourStart(m) {
    m.gd = { tour: 1, i: 0, seen: [] };
    m.gd.ord = ['own', ...(ORDER[this.tourCity(m).id] || LOOP), 'bounty', 'books', 'list'];
    this.tourEnter(m);
  },
  tourEnter(m) {
    const g = m.gd,
      s = this.sess(m),
      k = g.ord[g.i];
    Object.assign(g, { ok: 0, no: 0, seen: [] });
    this.tourAim(m);
    this.tourPkt(m);
    // se la finestra è già aperta la tappa vale. Quelle che conosce solo il client le dice lui (`see`)
    const open = (key) => [...(s?.gumps.values() || [])].some((q) => q.key === key);
    if (
      (k === 'bank' && s?.open.has(m.bank)) ||
      (k === 'heal' && open('vm') && this.mobs.get(s.vmV)?.vt === 'healer') ||
      (k === 'bounty' && open('bounty'))
    )
      this.tourDo(m, k);
  },
  tourNext(m) {
    if (++m.gd.i >= m.gd.ord.length) return this.guideEnd(m, true);
    this.tourEnter(m);
  },
  // qualcosa di utile al giro è successo
  tourDo(m, k, barred) {
    const g = m?.gd,
      s = this.sess(m);
    if (!g?.tour || g.ok || m.dead || !s) return;
    const id = g.ord[g.i],
      see = TOUR[id].see;
    if (see ? !see.includes(k) || g.seen.includes(k) : id !== k) return;
    if (id === 'list') return this.tourNext(m);
    if (see) {
      g.seen.push(k);
      if (g.seen.length < see.length) return this.tourPkt(m);
    }
    Object.assign(g, { ok: 1, no: barred ? 1 : 0 });
    s.trT = this.now + (barred ? 2 : 1) * BREATH;
    this.snd(m, 'crafted', 4);
    this.tourPkt(m);
  },
  // chiusa la proposta o finito il giro. Lo chiama guideEnd, che poi fa ripartire trama e consigli
  tourBye(g, done) {
    if (g.ask) return 'Il giro della città resta nella Guida.';
    return done
      ? 'Il giro è finito. L’elenco di quello che puoi fare resta nella Guida.'
      : 'Giro chiuso. Lo riapri dalla Guida.';
  },
  // messaggi del client: valgono solo se corrispondono a quello che la scheda mostra in quel momento
  tourMsg(m, q) {
    const g = m.gd;
    if (!this.tourOn()) return;
    if (q.a === 'tour' && (!g || g.ask)) return this.tourStart(m);
    if (q.a === 'later' && g?.ask) return this.guideEnd(m, true);
    if (q.a === 'list') return this.tourList(m);
    if (!g?.tour) return;
    if (q.a === 'next' && q.i === g.i + 1) return this.tourNext(m);
    if (q.a === 'see' && TOUR[g.ord[g.i]].see?.includes(q.k)) {
      const s = this.sess(m),
        v = this.mobs.get(s?.shopV);
      if (q.k === 'shop' && !(v?.vt === 'provision' && dist(m, v) <= 8)) return;
      this.tourDo(m, q.k);
    }
  },

  // --- Scheda ---------------------------------------------------------------------------------------------------------------------
  tourCard(m, s) {
    const g = m.gd;
    if (g.ask) return { t: 'guide', k: 'ask', ...ASK, have: 0, need: 1 };
    const id = g.ord[g.i],
      T = TOUR[id],
      need = T.see?.length || 1,
      card = { t: 'guide', k: id === 'list' ? 'end' : 'tour', i: g.i + 1, of: g.ord.length, n: T.n, have: 0, need: 1 };
    if (m.dead) {
      // ai novizi il medico arriva sul posto: la freccia serve solo se non è bastato
      const wait = m.yg && this.now - s.trDead < 15000;
      return {
        ...card,
        dead: 1,
        x: wait ? RESCUE : GHOST,
        to: wait ? null : this.tourWay(m, this.tourNear(m, 'reboot')),
      };
    }
    Object.assign(card, { x: g.no ? BARRED : T.x, have: g.seen.length, need, ok: g.ok || undefined });
    if (T.see) Object.assign(card, { got: g.seen, see: T.see.filter((k) => !g.seen.includes(k)) });
    return g.ok ? card : { ...card, to: this.tourWay(m, g.to), who: this.tourWho(id, g.to) };
  },
  // chi è di preciso il mercante della tappa: dietro lo stesso bancone possono esserci barbiere, cartografo o agronomo
  tourWho(k, p) {
    if (!KIND[k] || !p) return undefined;
    const far = (o) => cheb(o.x, o.y, ...p);
    return [...this.mobsNear(...p, 12)].filter((o) => o.vt === KIND[k] && !o.dead).sort((a, b) => far(a) - far(b))[0]
      ?.id;
  },
  tourWay(m, p) {
    const q = p && this.wayTo(m, p);
    return q ? [q[0], q[1]] : null;
  },
  // la scheda parte solo se è cambiata: la si può chiedere quando si vuole
  tourPkt(m) {
    const s = this.sess(m);
    if (!s) return;
    const c = this.tourCard(m, s),
      j = JSON.stringify(c);
    if (s.trJ === j) return;
    s.trJ = j;
    this.out(s, c);
  },
  tourTick(m, s) {
    const g = m.gd;
    if (g.tour) {
      if (!m.dead) s.trDead = 0;
      else s.trDead = s.trDead || this.now;
      if (g.ok && !m.dead && this.now >= (s.trT || 0)) return this.tourNext(m);
      if (this.tourCity(m).id !== g.city) this.tourAim(m);
    }
    this.tourPkt(m);
  },

  // --- Che cosa puoi fare adesso --------------------------------------------------------------------------------------------
  tourList(m) {
    const here = this.map.cityAt(m.x, m.y),
      spot = {},
      row = (k, x, s, p) => {
        if (p) spot[k] = p;
        const at = p && this.map.cityAt(p[0], p[1]),
          where =
            !at || at === here
              ? ''
              : here
                ? ` Qui non c’è: vai ${toCity(at.id)}.`
                : ` Il posto più vicino è ${toCity(at.id)}.`;
        return { x, s: s + where, b: p ? [[k, 'Segna sulla mappa']] : [] };
      },
      l = TODO.map(([k, x, s]) => row(k, x, s, (here && this.tourNear(m, k, here.id)) || this.tourNear(m, k)));
    l.push(row('story', 'Trama', ...this.tourStory(m)));
    this.gump(m, { key: 'todo', ti: TOUR.list.n, w: 600, el: [{ k: 'list', l }] }, (b) => {
      const s = this.sess(m);
      if (s && Object.hasOwn(spot, b)) this.out(s, { t: 'way', x: spot[b][0], y: spot[b][1] });
      this.tourDo(m, 'list');
    });
  },
  // a che punto è la trama, e dove prosegue
  tourStory(m) {
    const Y = m.story,
      S = STORY[Y?.i || 0];
    if (!S) return ['«Il segnale» è finito. Restano le memorie: gli indizi sono nel diario.'];
    if (!Y?.i && !Y?.on) {
      const h = this.heroes.iride;
      return ['«Il segnale» comincia da una chiamata alla radio.', h && [h.x, h.y]];
    }
    const p = S.n && this.wayTo(m, this.stagePoint(S, m));
    return p
      ? [`«Il segnale», in corso: ${S.n}. Segui la freccia azzurra.`, p]
      : ['«Il segnale», in corso: la prossima chiamata arriva alla radio.'];
  },
};
export default (W) => {
  Object.assign(W.prototype, M);
  const P = W.prototype,
    { openBank, vendorMenu, openShop, bountyBoard } = P;
  P.openBank = function ob(m) {
    const no = this.isCrim(m);
    openBank.call(this, m);
    this.tourDo(m, 'bank', no);
  };
  P.vendorMenu = function vm(m, v) {
    const s = this.sess(m);
    if (s) s.vmV = v.id;
    vendorMenu.call(this, m, v);
    if (v.vt === 'healer') this.tourDo(m, 'heal');
  };
  // il client dice quando la finestra «Compra» è aperta davvero: qui si ricorda soltanto di chi è
  P.openShop = function os(m, v, k) {
    const s = this.sess(m);
    if (s) s.shopV = k === 'buy' ? v.id : 0;
    openShop.call(this, m, v, k);
  };
  P.bountyBoard = function bb(m) {
    bountyBoard.call(this, m);
    this.tourDo(m, 'bounty');
  };
};
