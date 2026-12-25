// Mestieri e abilità della vecchia scuola: identificare, bivaccare, disinnescare, analizzare; campi e filati; trappole, fusti, emettitori.
import { dist, cheb, rnd, chance, pick, clamp, dirTo } from '../const.js';
import { ITEMS, itemName } from '../items.js';
import { MOBS } from '../mobs.js';
import { SPELLS } from '../spells.js';
import { G, S } from '../map.js';
import { USE, SKILL_USE } from './actions.js';
import { SP } from './magic.js';

const HR = 60000,
  CROPS = {
    cotton: ['cotone', 6 * HR, [2, 5]],
    wheat: ['grano', 4 * HR, [4, 9]],
    veg: ['verdure', 5 * HR, [3, 6]],
    radice: ['radici neurali', 7 * HR, [3, 7]],
    fibra: ['fibra ottica', 7 * HR, [3, 7]],
  };
const SOIL = new Set([G.GRASS, G.WASTE, G.FOREST, G.JUNGLE, G.TUNDRA, G.SAND, G.SWAMP]);
// emettitori e gioielli a cariche: programma -> [nome, cariche min, max]
export const WANDS = {
  feeble: ['di Memoria Corrotta', 5, 30],
  clumsy: ['di Latenza', 5, 30],
  weaken: ['di Disattivazione', 5, 30],
  heal: ['di Riparazione', 10, 25],
  harm: ['di Cortocircuito', 5, 30],
  fireball: ['di Surriscaldamento', 5, 15],
  gheal: ['di Rigenerazione', 1, 10],
  lightning: ['di Scarica EMP', 5, 20],
  manadrain: ['di Assorbimento', 5, 30],
  identify: ['di Identificazione', 10, 25],
};
export const CHARMS = {
  invis: ['mimetico', 3, 12],
  reactive: ['reattivo', 5, 20],
  night: ['a infrarossi', 10, 40],
  agility: ['dei Riflessi', 8, 25],
  cunning: ['della Mente', 8, 25],
  strength: ['dei Muscoli', 8, 25],
  bless: ['del Sovraccarico', 5, 18],
  protect: ['del Buffer', 8, 25],
  reflect: ['delle Contromisure', 3, 10],
};
const POTN = (t) => ITEMS[t].n;

const M = {
  // --- Oggetti a cariche ---------------------------------------------------------------------------------------------------
  charged(lv = 1) {
    const w = chance(0.5),
      T = w ? WANDS : CHARMS,
      k = pick(Object.keys(T)),
      [n, a, b] = T[k],
      it = this.item(
        w ? 'wand' : pick(['ring', 'bracelet', 'earrings', 'necklace', 'headband', 'cloak', 'sash', 'cap']),
      );
    it.wsp = k;
    it.wch = rnd(a, b) + lv;
    it.mg = { c: 1 };
    it.idd = 0;
    it.ofn = n;
    return it;
  },
  identify(it) {
    if (!it.mg || it.idd) return false;
    it.idd = 1;
    it.of = it.ofn;
    this.itemChanged(it);
    return true;
  },
  zapWand(m, it) {
    if (it.c !== m.id) {
      if (!this.equip(m, it)) return;
    }
    if (!it.wsp) return this.sys(m, 'È scarico: un bastoncino con i led spenti.');
    if (it.wch <= 0) return this.sys(m, 'L’emettitore è scarico.');
    if (this.now < (m.wandT || 0)) return this.sys(m, 'L’emettitore si sta raffreddando.');
    if (it.wsp === 'identify')
      return this.target(m, { k: 'item' }, (r) => {
        const i = r?.i;
        if (!i || it.wch <= 0) return;
        it.wch--;
        this.itemChanged(it);
        if (this.identify(i)) this.sys(m, `È: ${itemName(i)}.`, '#7de8ff');
        else this.sys(m, 'Non c’è nulla da identificare.');
      });
    const sp = SPELLS[it.wsp];
    this.target(m, { k: 'mob', bad: sp.bad ? 1 : 0 }, (r) => {
      const t = r?.m;
      if (
        !t ||
        it.c !== m.id ||
        it.wch <= 0 ||
        dist(m, t) > 12 ||
        !this.canSee(m, t) ||
        !this.sees(m, t) ||
        m.dead ||
        this.now < (m.para || 0) ||
        this.inCab(m)
      )
        return;
      if (sp.bad && !this.harmful(m, t)) return;
      it.wch--;
      if (it.wch <= 0) this.sys(m, 'L’emettitore si spegne: era l’ultima carica.', '#ffb03a');
      this.identify(it);
      this.itemChanged(it);
      m.wandT = this.now + 3500;
      this.anim(m, 'cast', 420);
      this.snd(m, 'zap1');
      this.runSpell(m, sp, { m: t, x: t.x, y: t.y });
    });
  },
  // gioielli e vestiti a cariche: l'effetto parte quando li si indossa e si rinnova finché ce n'è
  charmOn(m, it) {
    if (!it.wsp || !CHARMS[it.wsp] || it.wch <= 0 || m.dead) return;
    it.wch--;
    it.wnx = this.now + 120000;
    this.identify(it);
    this.itemChanged(it);
    SP[it.wsp](this, m, m, { m, x: m.x, y: m.y }, SPELLS[it.wsp]);
    if (it.wch <= 0) this.sys(m, `${itemName(it)}: cariche esaurite.`, '#ffb03a');
  },
  charmTick(m) {
    for (const l in m.equip) {
      const it = this.items.get(m.equip[l]);
      if (it?.wsp && CHARMS[it.wsp] && it.wch > 0 && this.now > (it.wnx || 0)) this.charmOn(m, it);
    }
  },

  // --- Campi ------------------------------------------------------------------------------------------------------------------
  sow(m, it) {
    const k = it.crop || 'wheat',
      C = CROPS[k];
    this.target(m, { k: 'loc' }, (r) => {
      if (!r || !this.items.has(it.id)) return;
      if (cheb(m.x, m.y, r.x, r.y) > 2) return this.sys(m, 'È troppo lontano.');
      if (!SOIL.has(r.g) || this.tileBlocked(r.x, r.y) || this.map.cityAt(r.x, r.y)?.guard)
        return this.sys(m, 'Qui non attecchisce: serve terra vera, fuori città.');
      for (const o of this.itemsNear(r.x, r.y, 0)) if (o.t === 'crop') return this.sys(m, 'C’è già una coltura.');
      let n = 0;
      for (const o of this.itemsNear(r.x, r.y, 12)) if (o.t === 'crop' && o.who === m.id) n++;
      if (n >= 30) return this.sys(m, 'Hai già trenta piante qui: non riusciresti a curarne altre.');
      this.use1(it);
      const c = this.item('crop', {
        crop: k,
        who: m.id,
        at: this.now,
        up: this.now + C[1],
        nm: `${C[0]}: germoglio`,
        h: { cotton: 0xe8f0e0, wheat: 0xffd86a, veg: 0x6ad84a, radice: 0xa86a4a, fibra: 0xc0f8ff }[k],
        nd: 1,
      });
      this.ground(c, r.x, r.y);
      this.anim(m, 'pick');
      this.snd(m, 'drop');
      this.sys(m, `Pianti: ${C[0]}. Sarà pronto fra ${Math.round(C[1] / 60000)} minuti.`);
    });
  },
  harvestCrop(m, c) {
    const C = CROPS[c.crop];
    if (!C || dist(m, c) > 2) return this.sys(m, 'È troppo lontano.');
    const left = c.up - this.now;
    if (left > 0) return this.sys(m, `Deve ancora crescere: circa ${Math.ceil(left / 60000)} min.`);
    this.anim(m, 'pick');
    this.snd(m, 'cloth');
    const n = rnd(...C[2]);
    this.del(c);
    this.give(m, c.crop, n);
    if (chance(0.55)) this.giveItem(m, this.item('seeds', { n: rnd(1, 2), crop: c.crop, nm: undefined }));
    this.sys(m, `Raccogli ${n} di ${C[0]}.`, '#7dff5a');
  },
  cropTick() {
    for (const s of this.sessions)
      if (s.mob)
        for (const c of this.itemsNear(s.mob.x, s.mob.y, 22))
          if (c.t === 'crop') {
            const C = CROPS[c.crop],
              k = c.up <= this.now ? 2 : this.now - c.at > C[1] / 2 ? 1 : 0;
            if (k !== (c.stg || 0)) {
              c.stg = k;
              c.nm = `${C[0]}: ${['germoglio', 'in crescita', 'maturo'][k]}`;
              this.itemChanged(c);
            }
          }
  },
  shear(m, t) {
    if (dist(m, t) > 2) return this.sys(m, 'È troppo lontano.');
    if (this.now < (t.shorn || 0)) return this.sys(m, 'È già stata tosata: lascia che ricresca.');
    t.shorn = this.now + 10 * 60000;
    this.give(m, 'wool', 2);
    this.anim(m, 'carve', 1200);
    this.snd(m, 'snip');
    this.sys(m, 'Tosi la pecora e raccogli il vello.');
  },
  spinAt(m, it, need, out, n, txt) {
    const near = (k) => {
        for (const o of this.itemsNear(m.x, m.y, 2)) if (ITEMS[o.t].u === k) return o;
        for (let y = -2; y <= 2; y++)
          for (let x = -2; x <= 2; x++) {
            const s = this.map.s(m.x + x, m.y + y);
            if (s && this.isLoom(s)) return { x: m.x + x, y: m.y + y };
          }
        return null;
      },
      o = near(need);
    if (!o)
      return this.sys(
        m,
        need === 'wheel' ? 'Ti serve una filatrice (o il telaio di una sartoria).' : 'Ti serve un telaio.',
      );
    if (need === 'loom' && it.n < 5) return this.sys(m, 'Servono 5 bobine di filato per un rotolo.');
    if (m.busy > this.now) return;
    m.busy = this.now + 1600;
    m.d = dirTo(m.x, m.y, o.x, o.y);
    this.anim(m, 'craft', 1500);
    this.snd(o, 'sew');
    this.after(1600, () => {
      m.busy = 0;
      if (!this.items.has(it.id) || this.root(it) !== m) return;
      const h = it.h;
      if (need === 'loom') {
        if (it.n < 5) return;
        it.n -= 5;
        this.itemChanged(it);
      } else this.use1(it);
      this.give(m, out, n, need === 'loom' && h != null ? { h } : {});
      this.sys(m, txt);
      if (this.items.has(it.id) && (need !== 'loom' || it.n >= 5)) this.spinAt(m, it, need, out, n, txt);
    });
  },

  // --- Bivacco -------------------------------------------------------------------------------------------------------------------
  campfire(m, it) {
    if (this.map.b(m.x, m.y) || this.map.houseAt(m.x, m.y) || this.map.levelAt(m.x, m.y))
      return this.sys(m, 'Non qui dentro.');
    if (m.busy > this.now) return;
    const p = this.freeNear(m.x, m.y, 1, m);
    if (!p) return this.sys(m, 'Non c’è spazio.');
    m.busy = this.now + 1500;
    this.anim(m, 'tend', 1400);
    this.after(1500, () => {
      m.busy = 0;
      if (!this.items.has(it.id)) return;
      if (!this.check(m, 'camping', -10, 90)) {
        if (chance(0.5)) this.use1(it);
        return this.sys(m, 'Le scintille si spengono.');
      }
      this.use1(it);
      const f = this.item('campfire', { ns: 1, nd: 1, who: m.id });
      this.ground(f, p[0], p[1]);
      f.till = this.now + 90000 + this.skill(m, 'camping') * 1200;
      this.snd(f, 'fire');
      this.sys(m, 'Il fuoco prende. Resta qui mezzo minuto e il campo sarà sicuro.', '#ffb03a');
      const X = m.x,
        Y = m.y;
      this.after(30000, () => {
        if (this.items.has(f.id) && cheb(m.x, m.y, X, Y) < 6 && !m.combatant && !m.dead) {
          m.camp = f.id;
          this.sys(m, 'Il campo è sicuro: qui ti riposi in fretta e puoi uscire dal gioco senza rischi.', '#7dff5a');
        }
      });
      const beat = () => {
        if (!this.items.has(f.id)) return;
        if (this.now > f.till) return this.del(f);
        for (const o of this.mobsNear(f.x, f.y, 5))
          if (o.pl && !o.dead && this.now - (o.lastFight || 0) > 8000) {
            if (o.hits < o.maxHits) {
              o.hits = Math.min(o.maxHits, o.hits + 1 + (o.bedT ? 2 : 0));
              this.hitsChanged(o);
            }
            o.stam = Math.min(o.maxStam, o.stam + 2);
            o.mana = Math.min(o.maxMana, o.mana + 1);
            o.dSt = true;
          }
        this.after(3000, beat);
      };
      this.after(3000, beat);
    });
  },
  safeCamp(m) {
    const f = m.camp && this.items.get(m.camp);
    return !!f && dist(m, f) < 7;
  },

  // --- Trappole --------------------------------------------------------------------------------------------------------------------
  setTrap(m, it) {
    this.sys(m, 'Su quale contenitore?');
    this.target(m, { k: 'item' }, (r) => {
      const i = r?.i;
      if (!i || !i.items || i.t === 'corpse' || i.t === 'pack' || !this.items.has(it.id) || !this.reach(m, i))
        return this.sys(m, 'Non puoi minarlo.');
      if (i.trap) return this.sys(m, 'C’è già una trappola.');
      this.anim(m, 'lock', 1200);
      if (!this.check(m, 'tinker', 20, 90)) {
        this.use1x(it);
        this.snd(m, 'break');
        return this.sys(m, 'Il meccanismo si rompe fra le mani.');
      }
      this.use1x(it);
      i.trap = { exp: 4, dart: 2, poi: 3 }[ITEMS[it.t].trap];
      i.trk = ITEMS[it.t].trap;
      i.trw = m.id;
      this.itemChanged(i);
      this.snd(m, 'lockpick');
      this.sys(m, 'Trappola innescata. Tu puoi aprirlo, gli altri no.', '#7de8ff');
    });
  },
  use1x(it) {
    if (ITEMS[it.t].st) this.use1(it);
    else this.del(it);
  },
  springTrap(m, it) {
    const p = it.trap,
      k = it.trk;
    it.trap = 0;
    it.trk = it.trw = undefined;
    if (k === 'dart') {
      this.snd(m, 'trap');
      this.sys(m, 'Un dardo ti colpisce!', '#ff5a7a');
      this.damage(m, 5 + p * 5, m, 'trap');
    } else if (k === 'poi') {
      this.snd(m, 'trap');
      this.fx('gas', { x: m.x, y: m.y });
      this.snd(m, 'gas');
      this.sys(m, 'Una nube tossica ti investe!', '#7dff5a');
      this.poisonMob(m, clamp(p - 1, 1, 4), m);
      this.damage(m, 6, m, 'trap');
    } else {
      this.fx('boom', { x: m.x, y: m.y });
      this.snd(m, 'trap');
      this.snd(m, 'boom');
      this.sys(m, 'Era una trappola!', '#ff5a7a');
      this.damage(m, 10 + p * 12, m, 'trap');
    }
  },

  // --- Fusti ------------------------------------------------------------------------------------------------------------------------
  kegGump(m, it) {
    const n = it.kn || 0;
    this.gump(
      m,
      {
        key: 'keg',
        ti: 'Fusto di stimolanti',
        w: 300,
        el: [
          {
            k: 'kv',
            l: [
              ['Contenuto', n ? POTN(it.kt) : 'vuoto'],
              ['Dosi', `${n} / 100`],
            ],
          },
          {
            k: 'menu',
            l: [
              ['fill', 'Versa dallo zaino'],
              ...(n
                ? [
                    ['one', 'Spilla una fiala'],
                    ['ten', 'Spilla dieci fiale'],
                  ]
                : []),
            ],
          },
        ],
      },
      (b) => {
        if (!this.items.has(it.id) || !this.reach(m, it)) return;
        if (b === 'fill') {
          const p = this.pack(m);
          let d = 0;
          if (!it.kn) {
            const T = {};
            for (const i of this.deep(p)) if (ITEMS[i.t].pot) T[i.t] = (T[i.t] || 0) + i.n;
            it.kt = Object.keys(T).sort((a, c) => T[c] - T[a])[0];
          }
          for (const i of [...this.deep(p)])
            if (ITEMS[i.t].pot && i.t === it.kt && (it.kn || 0) < 100) {
              it.kt = i.t;
              const q = Math.min(i.n, 100 - (it.kn || 0));
              it.kn = (it.kn || 0) + q;
              d += q;
              i.n -= q;
              this.itemChanged(i);
            }
          if (!d) return this.sys(m, 'Non hai stimolanti da versare.');
          this.give(m, 'vial', d);
          this.snd(m, 'bubble');
        } else if (b === 'one' || b === 'ten') {
          const q = Math.min(b === 'one' ? 1 : 10, it.kn || 0, this.count(m, 'vial'));
          if (!q) return this.sys(m, 'Ti servono fiale vuote.');
          this.consume(m, 'vial', q);
          it.kn -= q;
          this.give(m, it.kt, q);
          this.snd(m, 'drink');
        } else return;
        it.nm = it.kn ? `fusto di ${POTN(it.kt)} (${it.kn})` : undefined;
        it.h = it.kn ? ITEMS[it.kt].h : undefined;
        this.itemChanged(it);
        this.kegGump(m, it);
      },
    );
  },
};

Object.assign(USE, {
  wand: (w, m, it) => w.zapWand(m, it),
  seeds: (w, m, it) => w.sow(m, it),
  crop: (w, m, it) => w.harvestCrop(m, it),
  trapkit: (w, m, it) => w.setTrap(m, it),
  keg: (w, m, it) => w.kegGump(m, it),
  kindling: (w, m, it) => w.campfire(m, it),
  spin: (w, m, it) => w.spinAt(m, it, 'wheel', 'yarn', 3, 'Fili il materiale in bobine.'),
  weave: (w, m, it) => w.spinAt(m, it, 'loom', 'bolt', 1, 'Tessi un rotolo di tessuto.'),
  wheel(w, m) {
    const i = w.find(m, 'wool') || w.find(m, 'cotton');
    if (!i) return w.sys(m, 'Ti serve lana o cotone.');
    USE.spin(w, m, i);
  },
  loom(w, m) {
    const i = w.find(m, 'yarn', (q) => q.n >= 5);
    if (!i) {
      const c = w.find(m, 'wool') || w.find(m, 'cotton');
      if (c) return USE.spin(w, m, c);
      return w.sys(m, 'Ti servono 5 bobine di filato.');
    }
    USE.weave(w, m, i);
  },
  grind(w, m, it) {
    const n = Math.floor(it.n / 2);
    if (!n) return w.sys(m, 'Servono almeno 2 spighe.');
    if (!w.isNear(m, 'heat') && !w.isNear(m, 'stove')) return w.sys(m, 'Ti serve una cucina vicina per macinarle.');
    it.n -= n * 2;
    w.itemChanged(it);
    w.give(m, 'dough', n);
    w.snd(m, 'bubble');
    w.sys(m, `Ottieni ${n} dosi di pasta proteica.`);
  },
  bedroll(w, m) {
    const f = m.camp && w.items.get(m.camp);
    if (!f || dist(m, f) > 6) return w.sys(m, 'Prima accendi un fuoco e aspetta che il campo sia sicuro.');
    m.bedT = 1;
    w.gump(
      m,
      {
        key: 'bed',
        ti: 'Sacco termico',
        w: 300,
        el: [
          { k: 'p', x: 'Ti riposi il doppio in fretta. Vuoi uscire dal gioco qui? Nessuno ti troverà.' },
          {
            k: 'btns',
            l: [
              ['q', 'Esci dal gioco'],
              ['no', 'Riposa'],
            ],
          },
        ],
      },
      (b) => {
        if (b === 'q' && w.safeCamp(m)) {
          const s = w.sess(m);
          if (s) {
            w.logout(s);
            s.known.clear();
            s.open.clear();
            s.gumps.clear();
            s.tgt = null;
            w.sendChars(s);
          }
        }
      },
    );
  },
  hairdye(w, m, it) {
    w.gump(
      m,
      {
        key: 'hd',
        ti: 'Tintura per capelli',
        w: 320,
        el: [
          { k: 'pal', id: 'c', v: m.hairC },
          {
            k: 'btns',
            l: [
              ['ok', 'Applica'],
              ['no', 'Annulla'],
            ],
          },
        ],
      },
      (b, v) => {
        if (b !== 'ok' || !w.items.has(it.id)) return;
        m.hairC = clamp(Math.floor(+v.c || 0), 0, 0xffffff);
        w.del(it);
        w.mobChanged(m);
        w.snd(m, 'splash', 6);
      },
    );
  },
  herd(w, m, it) {
    if (it.c !== m.id && !w.equip(m, it)) return;
    SKILL_USE.herding(w, m);
  },
});
Object.assign(SKILL_USE, {
  itemid(w, m) {
    w.target(m, { k: 'item' }, (r) => {
      const i = r?.i;
      if (!i) return;
      if (!w.check(m, 'itemid', 0, 100)) return w.sys(m, 'Non riesci a capire che cosa sia.');
      w.identify(i);
      const v = w.sellPrice(i) * 2;
      w.sys(
        m,
        `${itemName(i)}: vale circa ${v} crediti${i.wsp ? `, ${i.wch} cariche` : ''}${i.by ? `, fatto da ${i.by}` : ''}.`,
        '#7de8ff',
      );
    });
  },
  taste(w, m) {
    w.target(m, { k: 'item' }, (r) => {
      const i = r?.i;
      if (!i || !(ITEMS[i.t].food || ITEMS[i.t].pot || i.t === 'keg'))
        return w.sys(m, 'Si analizzano cibi e stimolanti, non quello.');
      w.anim(m, 'eat');
      if (!w.check(m, 'taste', 0, 100)) return w.sys(m, 'Un retrogusto strano, ma non sai dire quale.');
      if (i.pt) return w.sys(m, `Tossina di livello ${i.pt}! Buttalo via.`, '#ff5a7a');
      const P = ITEMS[i.t].pot;
      w.sys(
        m,
        P
          ? `${ITEMS[i.t].n}: ${P.k === 'poison' ? `tossina di livello ${P.a}` : `effetto ${Array.isArray(P.a) ? P.a.join('-') : (P.a ?? 'visivo')}`}.`
          : 'È pulito.',
        '#7de8ff',
      );
    });
  },
  forensic(w, m) {
    w.target(m, { k: 'any' }, (r) => {
      const i = r?.i,
        t = r?.m;
      if (t?.pl || t?.npc) {
        if (!w.check(m, 'forensic', 20, 100)) return w.sys(m, 'Niente di compromettente.');
        return w.sys(
          m,
          t.ng === 'fence'
            ? `${w.nameOf(t)} ha i polpastrelli di chi vive di borseggi.`
            : (t.kills || 0) > 0
              ? `Le mani di ${w.nameOf(t)} raccontano di ${t.kills} morti.`
              : 'Un cittadino qualunque, a quanto pare.',
          '#7de8ff',
        );
      }
      if (!i || (i.t !== 'corpse' && !i.items)) return w.sys(m, 'Indica un corpo, una persona o una serratura.');
      if (dist(m, w.root(i)) > 8) return w.sys(m, 'È troppo lontano.');
      w.anim(m, 'look', 1500);
      if (!w.check(m, 'forensic', 0, 100)) return w.sys(m, 'Non trovi indizi utili.');
      if (i.t === 'corpse') {
        const a = [i.kby ? `Colpo finale di ${i.kby}.` : 'La causa della morte non è chiara.'];
        if (i.kat) a.push(`Morto da circa ${Math.max(1, Math.round((w.now - i.kat) / 60000))} min.`);
        if (i.lb?.length) a.push(`Perquisito da: ${i.lb.join(', ')}.`);
        return w.sys(m, a.join(' '), '#7de8ff');
      }
      w.sys(m, i.pkd ? `La serratura è stata forzata da ${i.pkd}.` : 'La serratura non è stata toccata.', '#7de8ff');
    });
  },
  disarm(w, m) {
    w.target(m, { k: 'item' }, (r) => {
      const i = r?.i;
      if (i?.t === 'ftrap') return w.calmPlate(m, i);
      if (!i || !i.items) return w.sys(m, 'Non è un contenitore.');
      if (dist(m, w.root(i)) > 2) return w.sys(m, 'È troppo lontano.');
      if (!i.trap) return w.sys(m, 'Non c’è nessuna trappola.');
      m.nextSkill = w.now + 6000;
      w.anim(m, 'lock', 1600);
      w.snd(m, 'lockpick');
      w.after(1700, () => {
        if (!i.trap || m.dead) return;
        const d = i.trap * 14;
        if (w.skill(m, 'disarm') < d - 25) return w.sys(m, 'Troppo complicata: meglio non toccarla.');
        if (w.check(m, 'disarm', d - 25, d + 25)) {
          i.trap = 0;
          i.trk = i.trw = undefined;
          w.itemChanged(i);
          w.snd(m, 'unlock');
          w.sys(m, 'Trappola disinnescata.', '#7dff5a');
        } else if (chance(0.3)) {
          w.sys(m, 'Hai tagliato il filo sbagliato!', '#ff5a7a');
          w.springTrap(m, i);
        } else w.sys(m, 'Non riesci a disinnescarla.');
      });
    });
  },
  entice(w, m) {
    w.sys(m, 'Chi vuoi attirare?');
    w.target(m, { k: 'mob' }, (r) => {
      const t = r?.m;
      if (!t || t.pl || t.vendor || t.owner || t.tp === 'guard' || t.veh || dist(m, t) > 12)
        return w.sys(m, 'Il segnale non lo raggiunge.');
      w.poly(m, r, () => {
        const T = MOBS[t.tp],
          d = t.npc ? 40 : clamp((t.maxHits + (t.skills.hacking || 0)) / 4, 5, 110);
        if (w.check(m, 'entice', d - 25, d + 25)) {
          t.combatant = 0;
          t.calm = 0;
          t.lure = [m.x, m.y];
          t.lureF = 0;
          t.search = w.now + 12000;
          t.goal = [m.x, m.y];
          t.goalT = w.now + 12000;
          t.goalF = 0;
          t.nextMove = 0;
          w.active.add(t.id);
          w.say(
            t,
            t.npc ? pick(['Che bella musica…', 'Arrivo, arrivo.']) : '*segue il segnale*',
            t.npc ? 'say' : 'emote',
          );
          w.sys(m, 'Il richiamo aggancia.', '#7de8ff');
        } else {
          w.sys(m, 'Il segnale lo irrita.');
          if (!t.npc && T.ai !== 'animal') t.combatant = m.id;
        }
      });
    });
  },
  herding(w, m) {
    const c = w.weapon(m);
    if (c?.t !== 'crook') return w.sys(m, 'Devi impugnare un bastone da richiamo.');
    w.sys(m, 'Quale animale vuoi condurre?');
    w.target(m, { k: 'mob' }, (r) => {
      const t = r?.m;
      if (!t || t.pl || t.npc || MOBS[t.tp].ai !== 'animal' || (t.owner && t.owner !== m.id))
        return w.sys(m, 'Non è un animale da condurre.');
      if (dist(m, t) > 10) return w.sys(m, 'È troppo lontano.');
      w.sys(m, 'Dove deve andare?');
      w.target(m, { k: 'loc' }, (q) => {
        if (!q || t.gone || t.dead) return;
        const d = Math.max(0, MOBS[t.tp].tame ?? 40);
        if (!w.check(m, 'herding', d - 25, d + 25)) return w.sys(m, 'Non ti dà retta.');
        t.combatant = 0;
        t.lure = null;
        t.goal = [q.x, q.y];
        t.home = [q.x, q.y];
        t.goalT = w.now + 30000;
        t.goalF = 0;
        t.nextMove = 0;
        w.active.add(t.id);
        w.sys(m, 'Si incammina.', '#7de8ff');
      });
    });
  },
  camping(w, m) {
    const k = w.find(m, 'kindling');
    if (!k) return w.sys(m, 'Ti servono degli accenditori.');
    w.campfire(m, k);
  },
  carto(w, m) {
    const t = w.find(m, 'maptool');
    if (!t) return w.sys(m, 'Ti serve un plotter cartografico.');
    w.craftGump(m, 'carto', t);
  },
});
// --- I programmi che mancavano ------------------------------------------------------------------------------------------------------------
const box = (w, m, r) => {
  const i = r.i;
  if (!i || !i.items || i.t === 'corpse' || i.t === 'pack') {
    w.sys(m, 'Serve un contenitore.');
    return null;
  }
  return i;
};
const SHAPES = [
  'dog',
  'wolf',
  'bear',
  'gorilla',
  'orc',
  'skeleton',
  'ratman',
  'gator',
  'spider',
  'ettin',
  'gargoyle',
  'daemon',
  'deer',
  'chicken',
];
Object.assign(SP, {
  magictrap(w, m, t, r) {
    const i = box(w, m, r);
    if (!i) return;
    if (i.trap) return w.sys(m, 'C’è già una trappola.');
    i.trap = 3;
    i.trk = 'exp';
    i.trw = m.id;
    w.itemChanged(i);
    w.fx('hack', { x: r.x, y: r.y, w: 'ARMED' });
    w.snd(m, 'count');
    w.sys(m, 'Carica innescata.');
  },
  untrap(w, m, t, r) {
    const i = box(w, m, r);
    if (!i) return;
    if (!i.trap) return w.sys(m, 'Non c’è nessuna trappola.');
    if (i.trap * 14 > w.skill(m, 'hacking') + 10) return w.sys(m, 'La trappola resiste.');
    i.trap = 0;
    i.trk = i.trw = undefined;
    w.itemChanged(i);
    w.fx('access', { x: r.x, y: r.y });
    w.snd(m, 'unlock');
    w.sys(m, 'Trappola rimossa.');
  },
  maglock(w, m, t, r) {
    const i = box(w, m, r);
    if (!i || !ITEMS[i.t].key) return i && w.sys(m, 'Non ha una serratura.');
    if (i.lk) return w.sys(m, 'È già chiuso.');
    if (i.fix) return w.sys(m, 'La serratura non risponde.');
    i.lk = 40;
    w.itemChanged(i);
    w.fx('hack', { x: r.x, y: r.y, w: 'LOCKED' });
    w.snd(m, 'locked');
  },
  telekin(w, m, t, r) {
    const i = r.i;
    if (!i || !i.gnd) return w.sys(m, 'Serve un oggetto a terra.');
    w.fx('link', { x: m.x, y: m.y, id: m.id, to: [r.x, r.y] });
    w.snd(m, 'zap1');
    if (i.t === 'door') return w.useDoor(m, i);
    if (i.items) {
      if (i.lk) return w.sys(m, 'È chiuso a chiave.');
      if (i.trap) {
        const k = i.trap;
        i.trap = 0;
        i.trk = i.trw = undefined;
        w.fx('boom', { x: i.x, y: i.y });
        w.snd(i, 'boom');
        return w.sys(m, `Scatta la trappola, ma tu sei qui e lei è là. (${k})`);
      }
      if (i.t === 'corpse') return w.openCont(m, i);
      if (i.fix) w.chestOpened(i);
      return w.openCont(m, i);
    }
    if (i.lock || i.fix || ITEMS[i.t].furn || ITEMS[i.t].blk || (ITEMS[i.t].w || 0) * i.n > 25)
      return w.sys(m, 'È troppo pesante o fissato a terra.');
    w.detach(i);
    w.giveItem(m, i);
    w.sys(m, `Afferri a distanza: ${itemName(i)}.`);
  },
  archprot(w, m, t, r) {
    for (const o of [...w.mobsNear(r.x, r.y, 3)])
      if ((o === m || o.owner === m.id || (o.pl && w.sameSide?.(m, o)) || w.partyOf(m)?.ids.includes(o.id)) && !o.dead)
        SP.protect(w, m, o);
    w.fx('scan', { x: r.x, y: r.y, c: 1 });
  },
  massdispel(w, m, t, r) {
    w.fx('emp', { x: r.x, y: r.y });
    w.snd(r, 'emp');
    for (const o of [...w.mobsNear(r.x, r.y, 4)])
      if (o.summon && o.owner !== m.id) {
        if (chance(clamp(0.4 + (w.skill(m, 'hacking') - 70) / 60, 0.1, 0.95))) {
          w.fx('derez', { x: o.x, y: o.y, w: 'KILLED' });
          w.deleteMob(o);
        } else if (!o.pl) o.combatant = m.id;
      }
  },
  polymorph(w, m) {
    if (m.shape) {
      m.shape = null;
      w.mobChanged(m);
      return;
    }
    if (m.mount) return w.sys(m, 'Non mentre sei in sella.');
    w.gump(
      m,
      {
        key: 'poly',
        ti: 'Guscio olografico',
        w: 300,
        el: [{ k: 'menu', l: SHAPES.map((k) => [k, MOBS[k].n.replace(/^un[oa']? |^un’/, '')]) }],
      },
      (k) => {
        if (!SHAPES.includes(k) || m.dead || m.mount) return;
        m.shape = k;
        const T = MOBS[k];
        w.fx('cloak', { x: m.x, y: m.y, id: m.id, w: 'SKIN' });
        w.snd(m, 'glitch');
        w.addMod(m, 'poly', 'str', clamp(Math.round((T.str[1] - m.str) / 4), -20, 30), 120000);
        w.addMod(m, 'poly', 'dex', clamp(Math.round((T.dex[1] - m.dex) / 4), -20, 20), 120000);
        w.mobChanged(m);
        const q = m.shape;
        w.after(120000, () => {
          if (m.shape === q) {
            m.shape = null;
            if (!m.gone) {
              w.mobChanged(m);
              w.fx('derez', { x: m.x, y: m.y, n: 12 });
            }
          }
        });
      },
    );
  },
  airele(w, m) {
    w.summon(m, 'sair', m.x, m.y, 60000 + w.skill(m, 'hacking') * 2400);
  },
  earthele(w, m) {
    w.summon(m, 'searth', m.x, m.y, 60000 + w.skill(m, 'hacking') * 2400);
  },
  fireele(w, m) {
    w.summon(m, 'sfire', m.x, m.y, 60000 + w.skill(m, 'hacking') * 2400);
  },
  waterele(w, m) {
    w.summon(m, 'swater', m.x, m.y, 60000 + w.skill(m, 'hacking') * 2400);
  },
});

export default (W) => {
  Object.assign(W.prototype, M);
  const P = W.prototype,
    { equip, openBox, bodyOf, itemLabel, kill, playerDeath } = P;
  P.isLoom = (s) => s === S.loom;
  P.equip = function eq(m, it, quiet) {
    const ok = equip.call(this, m, it, quiet);
    if (ok && m.pl && it.wsp && CHARMS[it.wsp] && !(this.now < (it.wnx || 0)))
      this.after(50, () => {
        if (it.c === m.id) this.charmOn(m, it);
      });
    return ok;
  };
  P.openBox = function ob(m, it) {
    if (it.trap && !it.lk) {
      if (it.trw === m.id) {
        it.trk = it.trw = undefined;
        it.trap = 0;
        this.sys(m, 'Disinneschi la tua trappola.');
        this.itemChanged(it);
      } else {
        this.springTrap(m, it);
        if (m.dead) return;
      }
    }
    if (it.t === 'corpse' && it.who_ !== m.id) {
      const l = it.lb || (it.lb = []);
      if (!l.includes(m.name) && it.player !== m.id && l.length < 6) l.push(m.name);
    }
    openBox.call(this, m, it);
  };
  W.everySlow('campi', (w) => w.cropTick());
  W.everySlow('gioielli', (w) => {
    for (const s of w.sessions) if (s.mob && !s.mob.dead) w.charmTick(s.mob);
  });
  P.bodyOf = function bo(m) {
    if (m.pl && m.shape && !m.dead) return MOBS[m.shape].body;
    return bodyOf.call(this, m);
  };
  P.itemLabel = function lab(it) {
    let n = itemLabel.call(this, it);
    if (it.wsp && it.idd) n = n.replace(/\n\[[^\]]*\]/, '') + `\n[${it.wch} cariche]`;
    if (it.t === 'seeds' && CROPS[it.crop]) n = `${it.n > 1 ? it.n + ' ' : ''}semi di ${CROPS[it.crop][0]}`;
    if (it.t === 'tmap' && !it.dec) n = `mappa cifrata (livello ${it.lv || 1})`;
    return n;
  };
  P.playerDeath = function pd(t, K) {
    t.shape = null;
    t.camp = 0;
    playerDeath.call(this, t, K);
    for (const c of this.itemsNear(t.x, t.y, 1))
      if (c.t === 'corpse' && c.player === t.id && !c.kat) {
        c.kat = this.now;
        c.kby = K ? this.nameOf(K) : '';
      }
  };
  P.kill = function kl(t, by) {
    const x = t.x,
      y = t.y;
    kill.call(this, t, by);
    if (!t.pl) {
      const K = by && this.owner(by);
      for (const c of this.itemsNear(x, y, 0))
        if (c.t === 'corpse' && !c.kat) {
          c.kat = this.now;
          c.kby = K ? this.nameOf(K) : '';
        }
    }
  };
};
