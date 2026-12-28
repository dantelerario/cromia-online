// Sistemi dell'era classica: armi specializzate, commesse, rubrica GPS, legame coi droni, protezione dei novizi, ora d'oro, bolle di carico, doni di fine anno, barra degli effetti.
import { dist, cheb, rnd, chance, pick, clamp } from '../const.js';
import { ITEMS, METALS, itemName } from '../items.js';
import { SKILLS } from '../skills.js';
import { MOBS } from '../mobs.js';
import { CITIES } from '../map.js';
import { CRAFTS, RECIPES } from '../craft.js';
import { SLAY, SLAYS, slayOf, BODS } from '../classic.js';
import { USE } from './actions.js';
import { DMG_NAMES, AR_NAMES } from './ai.js';

const HOUR = 3600000,
  MIN = 60000,
  METAL_SYS = new Set(['smith', 'gunsmith']),
  BLOWS = ['swords', 'maces', 'fencing', 'guns', 'hacking', 'wrestling', 'taming'];
const GOLD = '#ffe14d',
  CY = '#7de8ff',
  RED = '#ff5a7a',
  GREEN = '#5affc0',
  CITYN = CITIES.map((c) => c.n);
const pl = (r) => ITEMS[r].np || ITEMS[r].n;

const M = {
  // --- Armi specializzate ----------------------------------------------------------------------------------------------
  // raddoppia il danno contro la famiglia giusta; la prima volta lo si nota
  slay(m, w, t) {
    const k = w?.mg?.sl;
    if (!k || t.pl || slayOf[t.tp] !== k) return 1;
    if (m.slT !== t.id) {
      m.slT = t.id;
      this.over(t, '*punto debole*', GOLD, m);
      this.fx('spark', { x: t.x, y: t.y });
    }
    return 2;
  },

  // --- Frecce: due su cinque si recuperano, a terra o addosso al bersaglio ---------------------------------------------
  spentArrow(t, miss) {
    if (!chance(0.4)) return;
    if (!miss && !t.pl) {
      t.arw = (t.arw || 0) + 1;
      return;
    }
    if (this.tileBlocked(t.x, t.y)) return;
    for (const i of this.itemsNear(t.x, t.y, 0))
      if (i.t === 'arrow' && i.gnd) {
        i.n++;
        this.itemChanged(i);
        return;
      }
    this.ground(this.item('arrow', { n: 1 }), t.x, t.y);
  },

  // --- Tetti delle abilità: i chip di potenziamento li alzano oltre 100 ------------------------------------------------
  capOf(m, k) {
    return m.caps?.[k] || 100;
  },
  chip(k, v) {
    return this.item('pchip', { sk: k, v, h: { 105: 0x7dff5a, 110: 0x40f0ff, 115: 0xff4ad8, 120: 0xffe14d }[v] });
  },
  useChip(m, it) {
    const n = SKILLS[it.sk]?.name;
    if (!n) return;
    if (this.capOf(m, it.sk) >= it.v) return this.sys(m, `Il tuo tetto in ${n} è già ${this.capOf(m, it.sk)}.`);
    this.gump(
      m,
      {
        key: 'pchip',
        ti: 'Chip di potenziamento',
        w: 320,
        el: [
          {
            k: 'p',
            x: `Porta il tetto di ${n} da ${this.capOf(m, it.sk)} a ${it.v}. Il chip si brucia nell’operazione. Il totale di 700 punti resta lo stesso.`,
          },
          {
            k: 'btns',
            l: [
              ['ok', 'Installa'],
              ['no', 'Non ora'],
            ],
          },
        ],
      },
      (b) => {
        if (b !== 'ok' || !this.items.has(it.id) || this.root(it) !== m || this.capOf(m, it.sk) >= it.v) return;
        (m.caps = m.caps || {})[it.sk] = it.v;
        this.del(it);
        m.s?.dSk?.add(it.sk);
        this.fx('boost', { x: m.x, y: m.y, id: m.id, w: `MAX ${this.capOf(m, it.sk)}` });
        this.snd(m, 'crafted');
        this.sys(m, `${n}: ora puoi arrivare a ${this.capOf(m, it.sk)}.`, GOLD);
      },
    );
  },

  // --- Commesse ----------------------------------------------------------------------------------------------------------
  bodGump(m, v) {
    const B = BODS[v.vt],
      sk = this.skill(m, CRAFTS[B.sys].skill),
      left = (m.bodT?.[B.sys] || 0) - this.now,
      mine = this.bodsOf(m, B.sys),
      full = mine.filter((q) => this.bodDone(q));
    this.gump(
      m,
      {
        key: 'bodv',
        ti: `Commesse: ${B.n}`,
        w: 360,
        el: [
          {
            k: 'p',
            x: 'Un cliente ordina, tu fabbrichi, io pago. Contano solo pezzi fatti a mano. Più la commessa è difficile, migliore è il premio: polvere di rinforzo, attrezzi runici, chip.',
          },
          {
            k: 'kv',
            l: [
              ['La tua abilità', sk.toFixed(1)],
              ['Commesse aperte', mine.length],
              ['Pronte da consegnare', full.length],
            ],
          },
          {
            k: 'btns',
            l: [
              ...(full.length ? [['give', 'Consegna le pronte']] : []),
              left > 0 ? ['wait', `Prossima fra ${Math.ceil(left / MIN)} min`] : ['ask', 'Chiedi una commessa'],
              ['no', 'Chiudi'],
            ],
          },
        ],
      },
      (b) => {
        if (v.gone || dist(m, v) > 8 || m.dead) return;
        if (b === 'ask') return this.askBod(m, v, B);
        if (b === 'give') {
          for (const q of this.bodsOf(m, B.sys)) if (this.bodDone(q)) this.payBod(m, v, q);
        }
      },
    );
  },
  bodsOf(m, sys) {
    return [...this.deep(this.pack(m))].filter((i) => i.t === 'bod' && i.sys === sys);
  },
  bodDone(it) {
    return it.ln.every((l) => l[1] >= it.q0);
  },
  makeBod(sys, sk) {
    const C = CRAFTS[sys],
      ok = (id) => {
        const r = RECIPES[id],
          T = ITEMS[r.out];
        return !T.st && !r.spell && (T.wp || T.ar || T.cloth || T.furn || T.shield) && r.s[0] + 12 <= Math.max(18, sk);
      };
    const cats = C.cats.map((c) => c.items.filter(ok)).filter((l) => l.length);
    if (!cats.length) return null;
    const big = sk >= 70 && chance(0.22),
      wide = cats.filter((l) => l.length >= 3);
    const L = big && wide.length ? pick(wide) : pick(cats);
    const pool = [...L];
    const lines = [];
    for (let i = big ? Math.min(pool.length, rnd(3, 4)) : 1; i > 0; i--)
      lines.push([RECIPES[pool.splice(rnd(0, pool.length - 1), 1)[0]].out, 0]);
    const it = {
      sys,
      ln: lines,
      q0: sk >= 70 ? pick([10, 15, 20]) : sk >= 50 ? pick([10, 10, 15]) : 10,
      ex: sk >= 70 && chance((sk - 40) / 130) ? 1 : 0,
      mt: 0,
    };
    if (METAL_SYS.has(sys) && sk >= 65 && chance(0.45) && lines.every(([o]) => RECIPES[`${sys}:${o}`].res.ingot)) {
      const mx = METALS.findLastIndex((q) => q.sk <= sk - 2);
      if (mx > 0) it.mt = rnd(1, mx);
    }
    return it;
  },
  askBod(m, v, B) {
    if ((m.bodT?.[B.sys] || 0) > this.now) return;
    const sk = this.skill(m, CRAFTS[B.sys].skill);
    if (sk < 0.1) return this.say(v, 'Prima impara a tenere in mano un attrezzo, poi ne parliamo.');
    if (this.bodsOf(m, B.sys).length >= 10) return this.say(v, 'Hai già dieci commesse in tasca. Finiscine qualcuna.');
    const q = this.makeBod(B.sys, sk);
    if (!q) return this.say(v, 'Per la roba che chiedono i clienti ti serve ancora un po’ di pratica.');
    (m.bodT = m.bodT || {})[B.sys] = this.now + (this.cfg.bodMin ?? 20) * MIN;
    const it = this.item('bod', { ...q, h: q.ln.length > 1 ? 0xff4ad8 : undefined });
    this.giveItem(m, it);
    this.anim(v, 'type', 900);
    this.snd(m, 'type', 5);
    this.say(
      v,
      q.ln.length > 1
        ? 'Questa è grossa. Se la chiudi, il cliente si ricorderà di te.'
        : 'Ecco l’ordine. Niente roba da scaffale: il cliente se ne accorge.',
    );
    this.openBod(m, it);
  },
  bodLine(it, i) {
    if (i.mg || i.c === undefined || !(i.mk || i.q === 1) || i.q === -1) return null;
    if (it.ex && i.q !== 1) return null;
    if ((i.m || 0) !== it.mt && it.mt) return null;
    return it.ln.find((l) => l[0] === i.t && l[1] < it.q0) || null;
  },
  openBod(m, it) {
    const need = [it.ex ? 'qualità eccezionale' : '', it.mt ? `in ${METALS[it.mt].n.toLowerCase()}` : '']
        .filter(Boolean)
        .join(', '),
      done = this.bodDone(it),
      B = Object.values(BODS).find((b) => b.sys === it.sys);
    this.gump(
      m,
      {
        key: 'bod',
        ti: it.ln.length > 1 ? 'Commessa grande' : 'Commessa',
        w: 360,
        el: [
          { k: 'list', l: it.ln.map(([o, n]) => ({ ic: o, x: ITEMS[o].n, s: `${n} di ${it.q0}`, b: [] })) },
          { k: 'p', x: `Richiesta: ${need || 'qualità normale, qualsiasi metallo'}, fatti a mano.` },
          {
            k: 'p',
            c: '#a79dcc',
            x: done ? `Completa. Consegnala a chi si occupa di ${B.n}.` : 'I pezzi inseriti non si riprendono.',
          },
          {
            k: 'btns',
            l: [
              ...(done
                ? []
                : [
                    ['all', 'Inserisci dallo zaino'],
                    ['one', 'Scegli un pezzo'],
                  ]),
              ['no', 'Chiudi'],
            ],
          },
        ],
      },
      (b) => {
        if (!this.items.has(it.id) || this.root(it) !== m || m.dead) return;
        if (b === 'all') {
          let k = 0;
          for (const i of [...this.deep(this.pack(m))]) {
            if (i.items?.length || i.bl) continue;
            const l = this.bodLine(it, i);
            if (l) {
              l[1]++;
              k++;
              this.del(i);
            }
          }
          this.bodPut(m, it, k);
        } else if (b === 'one') {
          this.sys(m, 'Quale pezzo? Puoi indicare anche una commessa piccola già completa.');
          this.target(m, { k: 'item' }, (r) => {
            const i = r?.i;
            if (!i || !this.items.has(it.id) || this.root(i) !== m || i.c === m.id) return;
            if (i.t === 'bod' && i !== it) return this.bodPut(m, it, this.mergeBod(it, i));
            const l = this.bodLine(it, i);
            if (!l) return this.bodPut(m, it, 0);
            l[1]++;
            this.del(i);
            this.bodPut(m, it, 1);
          });
        }
      },
    );
  },
  // una commessa piccola completa riempie la riga uguale di una grande
  mergeBod(it, s) {
    if (it.ln.length < 2 || s.ln.length > 1 || !this.bodDone(s) || (it.ex && !s.ex) || (it.mt && s.mt !== it.mt))
      return 0;
    const l = it.ln.find((q) => q[0] === s.ln[0][0] && q[1] < it.q0);
    if (!l) return 0;
    const k = Math.min(it.q0 - l[1], s.q0);
    l[1] += k;
    this.del(s);
    return k;
  },
  bodPut(m, it, k) {
    if (!k) this.sys(m, 'Niente che vada bene per questa commessa.');
    else {
      this.snd(m, 'box', 6);
      this.sys(m, k === 1 ? 'Inserisci un pezzo.' : `Inserisci ${k} pezzi.`, CY);
      this.itemChanged(it);
      m.dSt = true;
    }
    this.openBod(m, it);
  },
  bodPts(it) {
    return (
      { 10: 10, 15: 30, 20: 60 }[it.q0] +
      (it.ex ? 100 : 0) +
      it.mt * 40 +
      (it.ln.length > 1 ? 60 + it.ln.length * 50 : 0)
    );
  },
  payBod(m, v, it) {
    const p = this.bodPts(it),
      cr = Math.round(
        it.ln.reduce((a, [o]) => a + this.price(o) * it.q0, 0) * 0.65 * (1 + it.mt * 0.25) * (it.ex ? 1.3 : 1),
      ),
      sys = it.sys;
    this.del(it);
    this.payout(m, cr);
    this.award(m, Math.min(32000, m.fame + 200 + p * 12), 0);
    m.bodN = (m.bodN || 0) + 1;
    this.snd(m, 'coins');
    let g = null;
    if (p >= 320 && chance(0.35)) g = this.chip(CRAFTS[sys].skill, p >= 500 && chance(0.4) ? 110 : 105);
    else if (p >= 150) {
      g = this.item({ smith: 'smithhammer', gunsmith: 'gunkit', tailor: 'sewkit', carpentry: 'nailgun' }[sys]);
      g.ru = clamp(Math.floor((p - 90) / 55), 1, 8);
      g.uses = 15;
      g.h = METALS[g.ru].h;
    } else if (p >= 60 || chance(0.35)) g = this.item('temper');
    else g = this.item(sys === 'tailor' ? 'cloth' : sys === 'carpentry' ? 'polymer' : 'ingot', { n: 30 });
    this.giveItem(m, g);
    this.say(
      v,
      pick([
        'Il cliente sarà contento.',
        'Lavoro pulito. Ecco il compenso.',
        'Così si fa. Prendi, te lo sei meritato.',
      ]),
    );
    this.sys(
      m,
      `Commessa consegnata: ${cr} crediti e ${itemName(g)}${g.ru ? ` runico di ${METALS[g.ru].n.toLowerCase()}` : ''}.`,
      GREEN,
    );
    if (p >= 320) this.gossip(`${m.name} ha chiuso una commessa che nessuno voleva prendere.`, p >= 450);
  },
  // un attrezzo runico lascia sempre qualcosa di speciale sul pezzo
  runic(m, it, tool) {
    const T = ITEMS[it.t],
      w = T.wp && T.hp;
    if (!w && !T.ar) return;
    let a = 1;
    while (a < 5 && chance(0.12 + tool.ru * 0.07)) a++;
    it.mg = w ? { d: a, h: chance(0.3 + tool.ru * 0.04) ? rnd(1, 1 + Math.ceil(tool.ru / 3)) : 0 } : { a };
    if (w && chance(0.06 + tool.ru * 0.03)) it.mg.sl = pick(SLAYS);
    it.idd = 1;
    it.of = it.ofn = w ? DMG_NAMES[a] : AR_NAMES[a];
    m.arCache = null;
    this.itemChanged(it);
  },
  useTemper(m, it) {
    this.sys(m, 'Quale pezzo vuoi rinforzare?');
    this.target(m, { k: 'item' }, (r) => {
      const i = r?.i,
        T = i && ITEMS[i.t];
      if (!i || !this.items.has(it.id) || this.root(i) !== m) return;
      if (!i.mhp || !(T.wp || T.ar || T.shield)) return this.sys(m, 'Si rinforzano armi, corazze e scudi.');
      if (i.mhp >= T.hp + 100) return this.sys(m, 'Più di così non regge.');
      i.mhp += 10;
      i.hp = Math.min(i.mhp, i.hp + 10);
      this.itemChanged(i);
      m.arCache = null;
      m.dSt = true;
      this.anim(m, 'craft', 900);
      this.snd(m, 'solder', 6);
      this.sys(m, `${itemName(i)}: durata massima ${i.mhp}.`, CY);
      if (--it.uses <= 0) {
        this.del(it);
        this.sys(m, 'La polvere è finita.');
      } else this.itemChanged(it);
    });
  },

  // --- Rubrica GPS ----------------------------------------------------------------------------------------------------------
  // posto a cui porta un tag o la voce scelta di una rubrica
  tagOf(i) {
    if (i?.t === 'gpstag') return i.rx ? [i.rx, i.ry, i.rn] : null;
    if (i?.t === 'gpsbook') return i.tg?.[i.df || 0] || null;
    return null;
  },
  bookTag(m, bk, it) {
    const T = bk.tg || (bk.tg = []);
    if (!it.rx) {
      this.sys(m, 'Quel tag è vuoto.');
      return false;
    }
    if (T.length >= 16) {
      this.sys(m, 'La rubrica è piena: sedici posti.');
      return false;
    }
    T.push([it.rx, it.ry, it.rn || 'senza nome']);
    this.itemChanged(bk);
    this.snd(m, 'type', 5);
    this.sys(m, `Aggiunto: ${it.rn || 'senza nome'}.`, CY);
    return true;
  },
  bookLoad(m, bk, it) {
    const k = Math.min(it.n, 20 - (bk.ch || 0));
    if (k <= 0) {
      this.sys(m, 'La rubrica ha già venti cariche.');
      return 0;
    }
    bk.ch = (bk.ch || 0) + k;
    this.itemChanged(bk);
    this.snd(m, 'mark', 6);
    this.sys(m, `Cariche: ${bk.ch} di 20.`, CY);
    return k;
  },
  openBookGps(m, it) {
    const T = it.tg || (it.tg = []),
      df = Math.min(it.df || 0, Math.max(0, T.length - 1));
    this.gump(
      m,
      {
        key: 'gpsb',
        ti: 'Rubrica GPS',
        w: 480,
        el: [
          {
            k: 'p',
            x: `${T.length} posti su 16, ${it.ch || 0} cariche su 20. Trascina qui sopra un tag GPS per aggiungerlo, o un datashard di Rientro per caricarla.`,
          },
          {
            k: 'list',
            l: T.map((q, i) => ({
              x: `${i === df ? '★ ' : ''}${q[2]}`,
              s: `${this.map.regionName(q[0], q[1]) || 'zona selvaggia'}`,
              b: [
                ...(it.ch > 0 ? [['c' + i, 'Carica']] : []),
                ['r' + i, 'Rientro'],
                ['g' + i, 'Portale'],
                ['d' + i, '★'],
                ['x' + i, 'Togli'],
              ],
            })),
          },
        ],
      },
      (b) => {
        if (!b || !this.items.has(it.id) || !this.reach(m, it) || m.dead) return;
        const i = +b.slice(1),
          q = T[i];
        if (!q) return;
        const k = b[0];
        if (k === 'd') {
          it.df = i;
          return this.openBookGps(m, it);
        }
        if (k === 'x') {
          T.splice(i, 1);
          it.df = 0;
          const t = this.item('gpstag', { rx: q[0], ry: q[1], rn: q[2], h: 0x40f0ff });
          this.giveItem(m, t);
          this.itemChanged(it);
          return this.openBookGps(m, it);
        }
        if (this.root(it) !== m) return this.sys(m, 'Prima mettila nello zaino.');
        it.df = i;
        if (k === 'c') {
          if (!(it.ch > 0) || m.casting || m.busy > this.now) return;
          if (this.now < (m.nextCast || 0)) return;
          it.ch--;
          this.itemChanged(it);
          m.busy = this.now + 2600;
          const X = m.hits,
            x = m.x,
            y = m.y;
          this.anim(m, 'cast', 2400);
          this.snd(m, 'mark');
          if (m.s) this.out(m.s, { t: 'cast', ms: 2500 });
          this.after(2500, () => {
            m.busy = 0;
            if (m.dead || m.gone) return;
            if (m.hits < X || m.x !== x || m.y !== y) return this.sys(m, 'Segnale interrotto: carica persa.', RED);
            this.goTag(m, q);
          });
        } else if (k === 'r' || k === 'g') {
          m.bookT = it.id;
          this.castSpell(m, k === 'r' ? 'recall' : 'gate');
          if (!m.casting) m.bookT = 0;
        }
      },
    );
  },
  goTag(m, q) {
    if (!this.travelOk(m, q[0], q[1])) return;
    this.fx('tele', { x: m.x, y: m.y });
    this.snd(m, 'tele');
    this.petsFollow(m, q[0], q[1]);
    this.teleport(m, q[0], q[1]);
    this.fx('tele', { x: m.x, y: m.y });
    this.snd(m, 'tele');
  },

  // --- Legame con i droni -------------------------------------------------------------------------------------------------------
  bondFeed(m, o) {
    if (o.bond || o.summon || o.merc || !o.tamed) return;
    const need = MOBS[o.tp].tame ?? 0;
    if (need > 29.1 && this.skill(m, 'taming') < need)
      return this.over(o, '*ti obbedisce, ma non si fida ancora*', '#a79dcc', m);
    const p = m.played || 0;
    if (o.bd0 == null) {
      o.bd0 = p;
      return this.sys(
        m,
        `${this.nameOf(o)} comincia a riconoscerti. Fra un’ora di gioco, nutrendolo ancora, si legherà a te.`,
        CY,
      );
    }
    if (p - o.bd0 < (this.cfg.bondMin ?? 60) * MIN)
      return this.sys(
        m,
        `${this.nameOf(o)} ti sta imparando a memoria: ancora ${Math.ceil(((this.cfg.bondMin ?? 60) * MIN - (p - o.bd0)) / MIN)} minuti.`,
      );
    o.bond = 1;
    o.title = 'legato';
    this.mobChanged(o);
    this.fx('boost', { x: o.x, y: o.y, id: o.id, w: 'LINK' });
    this.snd(o, 'access');
    this.sys(m, `${this.nameOf(o)} è legato a te. Se verrà distrutto, il suo nucleo di memoria resterà.`, GREEN);
  },
  // un drone legato non si perde: resta il nucleo
  coreDrop(t, by) {
    const o = this.players.get(t.owner);
    t.hits = 0;
    t.poison = null;
    t.bled = null;
    t.casting = null;
    t.combatant = 0;
    this.near(t.x, t.y, { t: 'an', id: t.id, a: 'die' });
    this.snd(t, 'die_' + (MOBS[t.tp]?.snd || 'x'));
    const x = t.x,
      y = t.y;
    if (t.equip.pack) {
      const p = this.items.get(t.equip.pack);
      if (p?.items.length) {
        const c = this.item('box', { nm: `carico di ${this.nameOf(t)}`, ns: 1 });
        for (const id of [...p.items]) this.putIn(this.items.get(id), c);
        this.ground(c, x, y);
        c.decay = this.now + 10 * MIN;
        (this.decays = this.decays || new Set()).add(c.id);
      }
    }
    t.dmgBy = {};
    for (const k in t.skills) t.skills[k] = Math.round(t.skills[k] * 9.7) / 10;
    if (t.spawn) t.spawn.alive.delete(t.id);
    this.toLimbo(t, 'core');
    if (!o) return;
    const c = this.item('petcore', {
      pet: t.id,
      bl: 1,
      nm: `nucleo di ${this.nameOf(t).replace(/^(un[oa']?|un’|il|la|uno) ?/, '')}`,
    });
    this.giveItem(o, c);
    this.sys(
      o,
      `${this.nameOf(t)} è stato distrutto. Il suo nucleo di memoria è nel tuo zaino: ricostruiscilo, o portalo in un garage.`,
      RED,
    );
    void by;
  },
  rebuild(m, o, full) {
    for (const i of [...this.deep(this.pack(m))]) if (i.t === 'petcore' && i.pet === o.id) this.del(i);
    const p = this.freeNear(m.x, m.y, 2) || [m.x, m.y];
    o.order = 'follow';
    o.loyal = 100;
    o.para = 0;
    o.mods = [];
    o.hits = full ? o.maxHits : Math.max(1, Math.round(o.maxHits * 0.25));
    o.lastH = 0;
    this.fromLimbo(o, p[0], p[1]);
    this.hitsChanged(o);
    this.fx('rez', { x: o.x, y: o.y });
    this.snd(o, 'summon');
    this.sys(m, `${this.nameOf(o)} è di nuovo con te.`, GREEN);
  },
  useCore(m, it) {
    const o = this.limbo.get(it.pet);
    if (!o || o.owner !== m.id || o.limbo !== 'core') {
      this.del(it);
      return this.sys(m, 'Il nucleo è vuoto.');
    }
    if (this.pets(m).length >= 5) return this.sys(m, 'Hai già troppi droni al seguito.');
    if (this.skill(m, 'vet') < 60 || this.skill(m, 'lore') < 60)
      return this.sys(
        m,
        `Per ricostruirlo servono 60 in ${SKILLS.vet.name} e 60 in ${SKILLS.lore.name}. Oppure un garage.`,
      );
    if (m.busy > this.now) return;
    if (this.count(m, 'circuit') < 5) return this.sys(m, 'Servono 5 circuiti.');
    m.busy = this.now + 3000;
    this.anim(m, 'tend', 2800);
    this.snd(m, 'solder', 8);
    this.after(3000, () => {
      m.busy = 0;
      if (m.dead || !this.items.has(it.id) || !this.limbo.has(o.id) || !this.consume(m, 'circuit', 5)) return;
      if (!this.check(m, 'vet', 40, 105)) return this.sys(m, 'Un contatto salta. Riprova.');
      this.rebuild(m, o, 0);
    });
  },
  coreMenu(m, v) {
    const L = [...this.limbo.values()].filter((o) => o.owner === m.id && o.limbo === 'core');
    const cost = (o) => 150 + Math.round(o.maxHits * 1.5);
    this.gump(
      m,
      {
        key: 'core',
        ti: 'Ricostruzione dal nucleo',
        w: 320,
        el: [
          {
            k: 'list',
            l: L.map((o) => ({ x: this.nameOf(o), s: `${cost(o)} crediti`, b: [[String(o.id), 'Ricostruisci']] })),
          },
        ],
      },
      (b) => {
        const o = this.limbo.get(+b);
        if (!o || o.owner !== m.id || o.limbo !== 'core' || dist(m, v) > 8) return;
        if (this.pets(m).length >= 5) return this.say(v, 'Hai già troppi droni al seguito.');
        if (!this.pay(m, cost(o))) return this.say(v, 'Non hai abbastanza crediti.');
        this.snd(m, 'coins');
        this.rebuild(m, o, 1);
        this.say(v, 'Come se non fosse successo niente. Lui però se lo ricorda.');
      },
    );
  },

  // --- Protezione dei novizi --------------------------------------------------------------------------------------------------------
  young(m) {
    return !!(m?.pl && m.yg);
  },
  youngEnd(m, why) {
    if (!m.yg) return;
    m.yg = 0;
    m.dSt = true;
    // il consiglio sulla protezione, se è ancora in coda, non serve più
    const s = this.sess(m);
    if (s?.hints) s.hints = s.hints.filter((q) => !q[0].startsWith('Sei un novizio'));
    this.mobChanged(m);
    this.sys(m, why || 'La protezione dei novizi è finita. Da adesso la città ti tratta come tutti gli altri.', GOLD);
  },
  youngGump(m) {
    if (!m.yg) return;
    this.gump(
      m,
      {
        key: 'yg',
        ti: 'Protezione dei novizi',
        w: 340,
        el: [
          {
            k: 'p',
            x: 'Le creature in superficie non ti attaccano per prime e gli altri giocatori non possono farti del male, né tu a loro. Se muori, un’unità medica ti raggiunge sul posto e nessuno può frugare nel tuo corpo.',
          },
          {
            k: 'p',
            x: 'Finisce dopo tre ore di gioco, o quando un’abilità di combattimento arriva a 70. Capi, sotterranei e infestazioni restano pericolosi.',
          },
          {
            k: 'btns',
            l: [
              ['no', 'Tienila'],
              ['ok', 'Rinuncia adesso'],
            ],
          },
        ],
      },
      (b) => {
        if (b === 'ok') this.youngEnd(m, 'Rinunci alla protezione dei novizi. Buona fortuna.');
      },
    );
  },
  youngTick(m) {
    if (m.yg && ((m.played || 0) > 3 * HOUR || BLOWS.some((k) => this.skill(m, k) >= 70) || this.isRed(m)))
      this.youngEnd(m);
  },

  // --- Date vere: ora d'oro e fine anno -----------------------------------------------------------------------------------------------
  today() {
    return this.cfg.date ? new Date(this.cfg.date) : new Date();
  },
  goldStart(m) {
    const D = this.today(),
      d = `${D.getFullYear()}-${D.getMonth() + 1}-${D.getDate()}`;
    if (m.ph?.d !== d) {
      m.ph = { d, t: m.played || 0 };
      this.hint(m, 'Ora d’oro: per la prima ora di gioco di oggi impari una volta e mezza più in fretta.', GOLD);
    }
  },
  goldLeft(m) {
    return m.ph ? Math.max(0, HOUR - ((m.played || 0) - m.ph.t)) : 0;
  },
  // dal 15 dicembre al 6 gennaio; torna l'anno della festa o 0
  festYear() {
    const D = this.today(),
      a = D.getMonth(),
      g = D.getDate();
    return a === 11 && g >= 15 ? D.getFullYear() : a === 0 && g <= 6 ? D.getFullYear() - 1 : 0;
  },
  festTick(first) {
    const y = this.cfg.fest === false ? 0 : this.festYear();
    if (!first && this.now < (this.festT || 0)) return;
    this.festT = this.now + 10 * MIN;
    if (!!y === !!this.trees) return;
    if (!y) {
      for (const i of this.trees) this.del(this.items.get(i));
      this.trees = null;
      return;
    }
    this.trees = [];
    for (const c of CITIES) {
      const p = this.freeNear(c.plaza.x + 3, c.plaza.y + 4, 3);
      if (!p) continue;
      const t = this.item('xtree', { ns: 1, nd: 1, fix: 1, nm: `albero di luci di ${c.n}` });
      this.ground(t, p[0], p[1]);
      this.block?.(t);
      this.trees.push(t.id);
    }
  },
  festGift(m) {
    const y = this.cfg.fest === false ? 0 : this.festYear();
    if (!y || m.fest === y) return;
    m.fest = y;
    const b = this.item('gift', {
        nm: `pacco di fine anno ${y}`,
        h: pick([0xff3a5a, 0x3adf8a, 0x40c8ff, 0xffb03a, 0xff4ad8]),
      }),
      c = pick(CITYN),
      H = [0xff4ad8, 0x40f0ff, 0x7dff5a, 0xffb03a, 0xa06aff];
    for (const q of [
      this.item('globe', { h: pick(H), nm: `sfera di neve: ${c}`, yr: y }),
      this.item('snowpile'),
      this.item('panettone', { n: 2 }),
      this.item('xtree', { h: pick(H), nm: 'alberello di luci' }),
      this.item('kindling', { n: 5 }),
    ])
      this.putIn(q, b);
    this.giveItem(m, b);
    this.hint(m, 'Buone feste da Cromia: nello zaino c’è un pacco per te.', '#ff8ad8');
  },
  throwSnow(m, it) {
    if (this.now < (m.snT || 0)) return this.sys(m, 'Hai ancora le mani gelate.');
    this.sys(m, 'A chi la tiri?');
    this.target(m, { k: 'mob' }, (r) => {
      const t = r?.m;
      if (!t || !this.items.has(it.id) || m.dead || this.now < (m.snT || 0)) return;
      if (dist(m, t) > 10 || !this.sees(m, t)) return this.sys(m, 'Da qui non ci arrivi.');
      m.snT = this.now + 4000;
      this.anim(m, 'throw', 700);
      this.snd(m, 'dodge', 10);
      this.fx('proj', { x: m.x, y: m.y, to: [t.x, t.y], tid: t.id, k2: 'snow' });
      this.after(140 + dist(m, t) * 45, () => {
        if (t.gone) return;
        this.snd(t, 'splash', 8);
        this.near(t.x, t.y, { t: 'an', id: t.id, a: 'hit' });
        this.over(t, '*neve in faccia*', '#e0f0ff');
        if (t.pl && t !== m) this.sys(t, `${this.nameOf(m)} ti ha preso con una palla di neve!`, '#e0f0ff');
        if (t.npc && !t.vendor && chance(0.6))
          this.say(t, pick(['Ehi!', 'Freddissima! Ma chi è stato?', 'Adesso vengo lì.', 'È neve vera?']));
      });
    });
  },

  // --- Bolle di carico ---------------------------------------------------------------------------------------------------------------------
  useCommod(m, it) {
    if (it.cd) {
      if (!this.inBank(it))
        return this.sys(m, 'La merce è in deposito: apri la bolla dentro la tua cassetta di sicurezza.');
      const b = this.items.get(m.bank),
        c = it.cd;
      this.del(it);
      this.putIn(this.item(c.t, { n: c.n, ...(c.m ? { m: c.m } : {}), ...(c.h != null ? { h: c.h } : {}) }), b);
      this.snd(m, 'box', 6);
      return this.sys(m, `Ritiri ${c.n} di ${pl(c.t)}.`, CY);
    }
    this.sys(m, 'Quale materiale vuoi mettere in deposito?');
    this.target(m, { k: 'item' }, (r) => {
      const i = r?.i;
      if (!i || !this.items.has(it.id) || this.root(i) !== m) return;
      const T = ITEMS[i.t];
      if (!T.st || i.t === 'credit' || i.t === 'shard' || T.pot || T.food)
        return this.sys(m, 'Solo materie prime in quantità.');
      it.cd = { t: i.t, n: i.n, m: i.m || 0, h: i.h };
      it.h = 0x7dff5a;
      this.del(i);
      this.itemChanged(it);
      m.dSt = true;
      this.snd(m, 'type', 5);
      this.sys(m, 'Un corriere ritira la merce. La bolla vale come la merce, e non pesa.', CY);
    });
  },

  // --- Effetti attivi, per la barra ---------------------------------------------------------------------------------------------------------
  effects(m) {
    const n = this.now,
      L = [],
      T = {},
      add = (k, u) => {
        const l = u ? u - n : 0;
        if (!u || l > 0) L.push([k, Math.max(0, Math.round(l))]);
      };
    for (const q of m.mods || []) T[q.tag] = Math.max(T[q.tag] || 0, q.until);
    for (const k in T) add(k, T[k]);
    if (m.reactive > 0) L.push(['reactive', 0, Math.round(m.reactive)]);
    if (m.protect > n) add('protect', m.protect);
    if (m.reflect) L.push(['reflect', 0]);
    if (m.night > n) add('night', m.night);
    if (m.hidden) L.push(['hidden', 0]);
    if (m.poison) L.push(['poison', 0, m.poison.lv]);
    if (m.para > n) add('para', m.para);
    if (m.bled) L.push(['bled', 0]);
    if (m.mort > n) add('mort', m.mort);
    if (m.noArm > n) add('noarm', m.noArm);
    if (m.med) L.push(['med', 0]);
    if (m.pl && !m.dead) {
      const g = this.goldLeft(m);
      if (g) L.push(['gold', g]);
      if (m.yg) L.push(['yg', 0]);
    }
    return L;
  },
};
Object.assign(USE, {
  bod: (w, m, it) => {
    if (w.root(it) !== m) return w.sys(m, 'Prima mettila nello zaino.');
    w.openBod(m, it);
  },
  gpsbook: (w, m, it) => w.openBookGps(m, it),
  pchip: (w, m, it) => {
    if (w.root(it) === m) w.useChip(m, it);
  },
  temper: (w, m, it) => {
    if (w.root(it) === m) w.useTemper(m, it);
  },
  petcore: (w, m, it) => {
    if (w.root(it) === m) w.useCore(m, it);
  },
  commod: (w, m, it) => {
    if (w.root(it) === m) w.useCommod(m, it);
  },
  snowball: (w, m, it) => w.throwSnow(m, it),
  globe: (w, m, it) => {
    w.near(m.x, m.y, { t: 'fx', k: 'snowfall', x: w.root(it).x ?? m.x, y: w.root(it).y ?? m.y }, 12);
    w.snd(m, 'mark', 6);
    w.sys(m, 'Dentro la sfera nevica sui tetti. Per un momento anche qui.', '#e0f0ff');
  },
});

export default (W) => {
  const P = W.prototype,
    {
      itemLabel,
      magicItem,
      extraMenu,
      extraPick,
      crafted,
      dropHeldTo,
      target,
      npcGive,
      kill,
      harmful,
      hostile,
      playerDeath,
      openBox,
      npcHear,
      playerLogin,
      startGear,
      gain,
      statPkt,
      fillLoot,
    } = P;
  Object.assign(P, M);
  P.itemLabel = function lab(it) {
    let n = itemLabel.call(this, it);
    if (it.mg?.sl && it.idd) n += `\n${SLAY[it.mg.sl].n}: danno doppio contro ${SLAY[it.mg.sl].d}`;
    if (it.ru) n += `\n[runico, ${METALS[it.ru].n.toLowerCase()}: ${it.uses} usi]`;
    if (it.t === 'bod' && it.ln)
      n = `${it.ln.length > 1 ? 'commessa grande' : 'commessa'}${it.ex ? ', eccezionale' : ''}${it.mt ? `, ${METALS[it.mt].n.toLowerCase()}` : ''}\n${it.ln.map(([o, k]) => `${ITEMS[o].n}: ${k}/${it.q0}`).join('\n')}`;
    if (it.t === 'gpsbook') n += `\n${it.tg?.length || 0} posti, ${it.ch || 0} cariche`;
    if (it.t === 'pchip') n = `chip di potenziamento\n${SKILLS[it.sk]?.name}: tetto ${it.v}`;
    if (it.t === 'temper') n += `\n[${it.uses} usi]`;
    if (it.t === 'commod')
      n = it.cd
        ? `bolla di carico\n${it.cd.n} ${pl(it.cd.t)}${it.cd.m ? ` di ${METALS[it.cd.m].n.toLowerCase()}` : ''}`
        : 'bolla di carico in bianco';
    return n;
  };
  P.magicItem = function mi(lv) {
    const it = magicItem.call(this, lv);
    if (it.mg?.d && chance(0.08 + lv * 0.02)) it.mg.sl = pick(SLAYS);
    return it;
  };
  P.extraMenu = function em(m, v) {
    const L = extraMenu.call(this, m, v);
    if (BODS[v.vt]) L.push(['bod', 'Commesse']);
    if (v.vendor === 'garage' && [...this.limbo.values()].some((o) => o.owner === m.id && o.limbo === 'core'))
      L.push(['core', 'Ricostruisci un drone dal nucleo']);
    return L;
  };
  P.extraPick = function ep(m, v, k) {
    if (k === 'bod' && BODS[v.vt]) {
      this.bodGump(m, v);
      return true;
    }
    if (k === 'core') {
      this.coreMenu(m, v);
      return true;
    }
    return extraPick.call(this, m, v, k);
  };
  P.crafted = function cr(m, it, r, tool) {
    crafted.call(this, m, it, r);
    if (!it || ITEMS[it.t].st) return;
    it.mk = 1;
    if (tool?.ru) this.runic(m, it, tool);
  };
  // trascinare un tag o un datashard di Rientro sulla rubrica
  P.dropHeldTo = function dh(m, q) {
    const h = m.hold,
      i = h && q.id && this.items.get(q.id);
    if (
      i?.t === 'gpsbook' &&
      this.reach(m, i) &&
      (h.it.t === 'gpstag' || (h.it.t === 'shard' && h.it.sp === 'recall'))
    ) {
      const it = h.it;
      m.hold = null;
      const s = this.sess(m);
      if (s) this.out(s, { t: 'unheld' });
      if (it.t === 'gpstag') {
        if (this.bookTag(m, i, it)) this.items.delete(it.id);
        else this.giveItem(m, it);
      } else {
        it.n -= this.bookLoad(m, i, it);
        if (it.n > 0) this.giveItem(m, it);
        else this.items.delete(it.id);
      }
      m.dSt = true;
      return;
    }
    return dropHeldTo.call(this, m, q);
  };
  // Rientro e Portale lanciati dalla rubrica non chiedono il bersaglio
  P.target = function tg(m, opt, cb) {
    const id = m.bookT;
    if (id && (opt.sp === 'recall' || opt.sp === 'gate')) {
      m.bookT = 0;
      const i = this.items.get(id);
      if (i && this.root(i) === m) return cb({ i, x: m.x, y: m.y });
    }
    return target.call(this, m, opt, cb);
  };
  P.npcGive = function ng(m, o, it) {
    const food =
        o.owner === m.id &&
        !o.pl &&
        (ITEMS[it.t].food || ['circuit', 'rawmeat', 'cell', 'fish', 'rawfish'].includes(it.t)),
      ok = npcGive.call(this, m, o, it);
    if (ok && food) this.bondFeed(m, o);
    return ok;
  };
  P.kill = function kl(t, by) {
    if (t.bond && t.owner && !t.pl && !t.summon && !t.gone) return this.coreDrop(t, by);
    return kill.call(this, t, by);
  };
  P.harmful = function hf(a, t, silent) {
    if (t && a !== t) {
      const A = this.owner(a),
        T = this.owner(t);
      if (A?.pl && T?.pl && A !== T && (A.yg || T.yg)) {
        if (!silent)
          this.sys(A, A.yg ? 'Sei un novizio: non puoi attaccare altri giocatori.' : 'È un novizio, sotto protezione.');
        return false;
      }
    }
    return harmful.call(this, a, t, silent);
  };
  P.hostile = function hs(m, o) {
    if (
      o.yg &&
      o.pl &&
      !m.owner &&
      m.combatant !== o.id &&
      !m.boss &&
      !m.evt &&
      !m.job &&
      !m.story &&
      !this.map.levelAt(o.x, o.y)
    )
      return false;
    return hostile.call(this, m, o);
  };
  P.playerDeath = function pd(t, K) {
    const yg = t.yg;
    playerDeath.call(this, t, K);
    t.bled = null;
    t.mort = 0;
    t.mv = null;
    if (!yg) return;
    for (const c of this.itemsNear(t.x, t.y, 1)) if (c.t === 'corpse' && c.player === t.id) c.yg = 1;
    this.sys(t, 'Un’unità medica è già in viaggio: resta qui qualche secondo.', GREEN);
    const X = t.x,
      Y = t.y;
    this.after(5000, () => {
      if (t.dead && cheb(t.x, t.y, X, Y) < 12) {
        t.resAsk = 0;
        this.offerRes(t, 'Il soccorso novizi');
      }
    });
  };
  P.openBox = function ob(m, it) {
    if (it.yg && it.player && it.player !== m.id) return this.sys(m, 'È il corpo di un novizio: è sigillato.');
    return openBox.call(this, m, it);
  };
  P.npcHear = function nh(m, l, x) {
    if (m.yg && /rinuncio alla protezione|give up protection|renounce my young player/.test(l))
      return this.youngGump(m);
    return npcHear.call(this, m, l, x);
  };
  W.everySlow('feste', (w) => {
    if (w.trees !== undefined || w.festYear()) w.festTick();
  });
  W.everySlow('novizi', (w) => {
    for (const s of w.sessions) if (s.mob) w.youngTick(s.mob);
  });
  P.playerLogin = function lg(m) {
    playerLogin.call(this, m);
    if (this.cfg.extras === false) return;
    this.goldStart(m);
    this.festGift(m);
    if (m.yg && (m.played || 0) < MIN)
      this.hint(
        m,
        'Sei un novizio: le creature in superficie non ti attaccano per prime. Clicca sull’icona NOV in alto per saperne di più o rinunciare.',
      );
  };
  P.startGear = function sg(m, ...a) {
    startGear.call(this, m, ...a);
    if (this.cfg.young !== false && this.cfg.extras !== false) m.yg = 1;
  };
  P.gain = function gn(m, k, c, ok, f = 1, sec) {
    return gain.call(this, m, k, c, ok, this.goldLeft(m) ? f * 1.5 : f, sec);
  };
  P.statPkt = function sp(m) {
    const p = statPkt.call(this, m),
      L = this.effects(m);
    if (L.length) p.bf = L;
    return p;
  };
  P.fillLoot = function fl(m, c) {
    fillLoot.call(this, m, c);
    if (m.arw) this.putIn(this.item('arrow', { n: m.arw }), c);
  };
};
