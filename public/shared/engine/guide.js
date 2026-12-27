// I primi passi: una guida breve, diversa per mestiere, che si può saltare. Tiene anche in fila i consigli, uno alla volta,
// e prepara la barra rapida di chi non ne ha ancora una. Finiti i primi passi propone il giro della città, che sta in tour.js.
import { cheb, rnd, OVER_W } from '../const.js';
import { ITEMS } from '../items.js';
import { MOBS } from '../mobs.js';
import { SKILLS } from '../skills.js';
import { RECIPES, CRAFTS, craftChance, recipeName } from '../craft.js';
import { S, CITIES } from '../map.js';
import { profOf, starterBar } from '../professions.js';
import { SHOPS } from './npc.js';

const GREEN = '#5affc0';
// {tasto} lo riempie il client con il tasto vero o, sul telefono, con il nome del pulsante
const HUNT = { do: 'kill', need: 2, at: 'prey', spawn: 'mongbat' },
  LOOT = {
    n: 'Il primo guadagno',
    x: 'Vai sui resti e premi {handy} per frugarli, poi {loot} per prendere tutto. Dentro ci sono dei crediti.',
    do: 'loot',
    need: 1,
  };
const STEPS = {
  samurai: [
    {
      n: 'Il tuo mestiere: la lama',
      x: 'Fuori città ronzano dei droni vespa. Segui la freccia verde e premi {attack}: ti avvicini e colpisci da solo. Abbattine due. Se ti feriscono, {bandage} ti fascia.',
      ...HUNT,
    },
    LOOT,
  ],
  pistolero: [
    {
      n: 'Il tuo mestiere: il grilletto',
      x: 'Fuori città ronzano dei droni vespa. Segui la freccia verde, premi {attack} e resta fermo: si spara solo da fermi. Abbattine due.',
      ...HUNT,
    },
    LOOT,
  ],
  netrunner: [
    {
      n: 'Il tuo mestiere: i programmi',
      x: 'Fuori città ronzano dei droni vespa. Segui la freccia verde, premi {hot1} per lanciare Scarica e poi clicca un drone; con {last} colpisci di nuovo lo stesso. Abbattine due.',
      ...HUNT,
    },
    LOOT,
  ],
  tecnico: [
    { do: 'craft', need: 1, at: 'bench', craft: 1 },
    {
      n: 'Il primo guadagno',
      x: 'Ora vendilo. Segui la freccia, premi {handy} accanto al mercante e scegli Vendi. Il resto dei materiali tienilo: ti servirà.',
      do: 'sell',
      need: 1,
      at: 'buyer',
    },
  ],
  synther: [
    {
      n: 'Il tuo mestiere: il suono',
      x: 'Suona la keytar: è nella barra rapida, oppure doppio clic nello zaino ({pack}). Suona due volte, anche se la prima stecca.',
      do: 'play',
      need: 2,
    },
    {
      n: 'Il primo guadagno',
      x: 'Mettiti dove passa gente e continua a suonare finché qualcuno ti lascia una mancia. Con Disturbo Acustico, fuori città, metti i nemici uno contro l’altro.',
      do: 'tip',
      need: 1,
      at: 'crowd',
    },
  ],
  dronista: [
    {
      n: 'Il tuo mestiere: il controllo',
      x: 'Fuori città ronzano dei droni vespa. Segui la freccia verde, premi {hot1} e indicane uno: resta vicino finché il collegamento riesce.',
      do: 'tame',
      need: 1,
      at: 'prey',
      spawn: 'mongbat',
    },
    {
      n: 'Il primo guadagno',
      x: 'Il drone ora ti segue. Portalo dal mercante indicato dalla freccia, premi {handy} e scegli Vendi un drone. I prossimi, più grossi, varranno di più.',
      do: 'petsell',
      need: 1,
      at: 'petshop',
    },
  ],
  ombra: [
    {
      n: 'Il tuo mestiere: sparire',
      x: 'Premi {hot1} per nasconderti. Non riesce sempre: aspetta qualche secondo e riprova. Finché resti fermo nessuno ti vede.',
      do: 'hide',
      need: 1,
    },
    {
      n: 'Una cassetta senza chiave',
      x: 'Segui la freccia fino al negoziante, premi {handy} e scegli Cassette da aprire.',
      do: 'box',
      need: 1,
      at: 'provision',
    },
    {
      n: 'Il primo guadagno',
      x: 'Apri lo zaino ({pack}), doppio clic sui grimaldelli e poi clic sulla cassetta. Riprova finché cede: dentro c’è la tua parte.',
      do: 'crack',
      need: 1,
    },
  ],
};
const WALK = {
  n: 'Muoviti',
  x: '{walk} Raggiungi la freccia verde.',
  do: 'walk',
  need: 1,
  at: 'near',
};
// un attrezzo di fabbricazione e chi compra ciò che ne esce: si parte dal mestiere in cui si è più bravi
const TOOLS = {
  smith: 'smithhammer',
  tinker: 'tinkertools',
  tailor: 'sewkit',
  carpentry: 'nailgun',
  alchemy: 'mortar',
  gunsmith: 'gunkit',
};

const M = {
  // --- Consigli in fila: uno alla volta, e mai durante la guida ---
  hint(m, x, c = GREEN) {
    const s = this.sess(m);
    if (s) (s.hints = s.hints || []).push([x, c]);
  },
  barOf(m) {
    const deck = this.find(m, 'deck'),
      own = (t) => !!this.find(m, t) || Object.values(m.equip).some((i) => this.items.get(i)?.t === t);
    return starterBar(
      m.skills,
      own,
      (sp) => !!deck?.sp?.includes(sp),
      (k) => SKILLS[k].use,
    );
  },

  // --- Guida ---
  guideStart(m) {
    const p = STEPS[m.prof] ? m.prof : profOf(m.skills);
    m.gd = { p, i: 0, n: 0 };
    this.guideEnter(m);
  },
  guideSteps(m) {
    return [WALK, ...STEPS[m.gd.p]];
  },
  // prepara il passo: sceglie il posto e, per chi fabbrica, l'oggetto più facile da fare con quello che ha
  guideEnter(m) {
    const g = m.gd,
      st = this.guideSteps(m)[g.i];
    g.n = 0;
    g.to = null;
    g.mobs = null;
    g.cr = this.credits(m);
    if (st.craft) this.guideCraft(m);
    const at = this.guidePlace(m, st.at);
    if (at) g.to = at;
    this.guidePkt(m);
  },
  // la città in cui si trova, o la più vicina se è uscito a caccia
  homeCity(m) {
    const far = (c) => cheb(c.cx, c.cy, m.x, m.y);
    return this.map.cityAt(m.x, m.y) || CITIES.filter((c) => c.guard).sort((a, b) => far(a) - far(b))[0];
  },
  guidePlace(m, k) {
    const city = this.homeCity(m),
      shop = (v) => {
        const L = this.map.npcs.filter((d) => (Array.isArray(v) ? v.includes(d.v) : d.v === v) && d.city === city.id);
        const d = L.sort((a, b) => cheb(a.x, a.y, m.x, m.y) - cheb(b.x, b.y, m.x, m.y))[0];
        return d ? [d.x, d.y] : null;
      };
    if (k === 'near') {
      // un punto libero e davvero raggiungibile, a una decina di passi
      for (let i = 0; i < 40; i++) {
        const x = m.x + rnd(-10, 10),
          y = m.y + rnd(-10, 10);
        if (cheb(x, y, m.x, m.y) < 7 || this.tileBlocked(x, y) || this.map.b(x, y)) continue;
        if (this.findPath(m, x, y, 1, 700)) return [x, y];
      }
      return [m.x, m.y];
    }
    if (k === 'crowd') return [city.plaza.x + 9, city.plaza.y + 8];
    if (k === 'prey') return this.preySpot(m, city);
    if (k === 'provision') return shop('provision');
    if (k === 'petshop') return shop('garage') || shop('provision');
    if (k === 'bench') return m.gd.bench || null;
    if (k === 'buyer') {
      const t = m.gd.made;
      return shop(Object.keys(SHOPS).filter((v) => SHOPS[v].buy?.includes(t)));
    }
    return null;
  },
  // Dove aspettano le prime prede: appena fuori dalle mura, in un punto raggiungibile a piedi dalla piazza. Si calcola una volta per città.
  preySpot(m, city) {
    const C = (this.preyAt = this.preyAt || {}),
      k = city.id,
      R = city;
    if (C[k]) return C[k];
    const from = { x: city.plaza.x + 9, y: city.plaza.y + 14, npc: 1 },
      L = [];
    for (let i = 0; i < 160; i++) {
      const side = i % 4,
        o = rnd(12, 24),
        x = side === 0 ? R.x - o : side === 1 ? R.x + R.w + o : R.x + rnd(0, R.w),
        y = side === 2 ? R.y - o : side === 3 ? R.y + R.h + o : R.y + rnd(0, R.h);
      if (x < 8 || y < 8 || x > OVER_W - 8 || this.map.cityAt(x, y) || this.tileBlocked(x, y) || !this.openView(x, y))
        continue;
      L.push([x, y, cheb(x, y, m.x, m.y)]);
    }
    L.sort((a, b) => a[2] - b[2]);
    for (const [x, y] of L.slice(0, 8)) if (this.findPath(from, x, y, 2, 30000)) return (C[k] = [x, y]);
    return L[0] ? (C[k] = [L[0][0], L[0][1]]) : null;
  },
  // un posto aperto: niente edifici che coprano la vista e quasi tutto calpestabile
  openView(x, y) {
    let bad = 0;
    for (let b = -6; b <= 10; b += 2)
      for (let a = -6; a <= 10; a += 2) {
        if (this.map.b(x + a, y + b)) return false;
        if (this.map.blocked(x + a, y + b)) bad++;
      }
    return bad < 20 && this.roomy([x, y]);
  },
  guideCraft(m) {
    const g = m.gd,
      city = this.homeCity(m),
      sys = Object.keys(TOOLS)
        .filter((k) => this.find(m, TOOLS[k]))
        .sort((a, b) => this.skill(m, CRAFTS[b].skill) - this.skill(m, CRAFTS[a].skill));
    g.rec = g.bench = g.made = null;
    for (const k of sys) {
      let bench = null;
      if (CRAFTS[k].near.length) {
        bench = this.benchIn(city, m);
        if (!bench) continue;
      }
      // con i materiali che ha, qualcosa che riesce spesso e che un mercante di questa città compra
      const sells = (t) => this.map.npcs.some((d) => d.city === city.id && SHOPS[d.v]?.buy?.includes(t)),
        ch = (q) => craftChance(this.skill(m, CRAFTS[k].skill), q),
        r = Object.values(RECIPES)
          .filter(
            (q) =>
              q.sys === k &&
              !q.mana &&
              sells(q.out) &&
              Object.entries(q.res).every(([t, n]) => this.count(m, t) >= n * 2) &&
              ch(q) >= 0.25,
          )
          .sort((a, b) => (ch(b) >= 0.5) - (ch(a) >= 0.5) || (ITEMS[b.out].p || 0) - (ITEMS[a.out].p || 0))[0];
      if (!r) continue;
      Object.assign(g, { rec: r.id, bench, made: r.out });
      return;
    }
  },
  // il banco da fabbro più vicino con accanto una fornace
  benchIn(city, m) {
    let b = null,
      bd = 1e9;
    for (let y = city.y; y < city.y + city.h; y++)
      for (let x = city.x; x < city.x + city.w; x++)
        if (this.map.s(x, y) === S.anvil) {
          const d = cheb(x, y, m.x, m.y);
          if (d < bd) {
            bd = d;
            b = [x, y];
          }
        }
    if (!b) return null;
    for (let r = 1; r < 3; r++)
      for (let y = -r; y <= r; y++)
        for (let x = -r; x <= r; x++) {
          const q = [b[0] + x, b[1] + y];
          if (!this.tileBlocked(...q) && this.map.near(...q, 'forge', 2) && this.map.near(...q, 'anvil', 2)) return q;
        }
    return b;
  },
  guidePkt(m) {
    const s = this.sess(m);
    if (!s) return;
    const g = m.gd;
    s.trJ = null;
    if (!g) return this.out(s, { t: 'guide' });
    const L = this.guideSteps(m),
      st = L[g.i];
    let { n, x } = st;
    if (st.craft) {
      const r = RECIPES[g.rec],
        T = r && ITEMS[TOOLS[r.sys]];
      n = 'Il tuo mestiere: le mani';
      x = r
        ? `${g.bench ? 'Segui la freccia fino alla fornace. ' : ''}Apri lo zaino ({pack}), doppio clic su «${T.n}», scegli «${recipeName(r)}» in ${CRAFTS[r.sys].cats.find((c) => c.items.includes(r.id)).n} e premi Crea. Se non riesce, riprova.`
        : 'Apri lo zaino ({pack}), doppio clic su un attrezzo e fabbrica qualcosa.';
    }
    this.out(s, { t: 'guide', i: g.i + 1, of: L.length, n, x, to: g.to, have: Math.min(g.n, st.need), need: st.need });
  },
  // qualcosa di utile alla guida è successo
  guideDo(m, k, n = 1) {
    const g = m?.gd;
    if (!g?.p || !this.sess(m)) return;
    const st = this.guideSteps(m)[g.i];
    if (st.do !== k) return;
    g.n += n;
    if (g.n < st.need) return this.guidePkt(m);
    this.snd(m, 'crafted', 4);
    if (++g.i >= this.guideSteps(m).length) return this.guideEnd(m, true);
    // un respiro fra un passo e l'altro
    this.after(700, () => m.gd === g && this.guideEnter(m));
  },
  guideEnd(m, done) {
    const g = m.gd;
    if (!g) return;
    for (const i of g.mobs || []) {
      const o = this.mobs.get(i);
      if (o && !o.dead && !o.owner && !o.combatant) this.deleteMob(o);
    }
    // finiti i primi passi si propone il giro della città: trama e consigli aspettano ancora
    const ask = g.p && done && this.tourOn();
    m.gd = ask ? { ask: 1 } : null;
    if (ask) this.tourPkt(m);
    else this.guidePkt(m);
    this.sys(
      m,
      !g.p
        ? this.tourBye(g, done)
        : done
          ? 'Sai quello che serve per cominciare. Il resto si impara sbagliando.'
          : `Primi passi chiusi. Li riapri dalla Guida${this.tourOn() ? ', dove trovi anche il giro della città' : ''}.`,
      GREEN,
    );
    const s = this.sess(m);
    // la trama aspettava: ora può farsi sentire, e i consigli vengono dopo
    if (s && done && !ask) {
      s.st0 = this.now - 20000;
      s.hintT = this.now + 25000;
    }
  },
  guideTick(m, s) {
    if (this.now < (s.gdT || 0)) return;
    s.gdT = this.now + 500;
    const g = m.gd;
    if (!s.gdOn) {
      s.gdOn = 1;
      if (g?.p) {
        g.mobs = null;
        if (g.to || g.i) this.guidePkt(m);
        else this.guideEnter(m);
      }
    }
    if (!g) {
      if (s.hints?.length && this.now > (s.hintT || 0) && this.now - (m.lastFight || 0) > 6000) {
        s.hintT = this.now + 12000;
        this.sys(m, ...s.hints.shift());
      }
      return;
    }
    if (!g.p) return this.tourTick(m, s);
    if (m.dead) return;
    const st = this.guideSteps(m)[g.i];
    if (!st) return;
    if (st.do === 'walk' && g.to && cheb(m.x, m.y, ...g.to) <= 2) return this.guideDo(m, 'walk');
    if (st.do === 'loot') {
      if (this.credits(m) > g.cr) return this.guideDo(m, 'loot');
      g.cr = Math.min(g.cr, this.credits(m)); // se intanto spende, si riparte da lì
    }
    // il drone da vendere è andato distrutto per strada: se ne collega un altro
    if (st.do === 'petsell' && !this.pets(m).length && ![...this.limbo.values()].some((o) => o.owner === m.id)) {
      g.i--;
      this.sys(m, 'Il tuo drone non c’è più. Nessun problema: collegane un altro.', GREEN);
      return this.guideEnter(m);
    }
    if (st.spawn && g.to && cheb(m.x, m.y, ...g.to) < 26) {
      g.mobs = (g.mobs || []).filter((i) => this.mobs.has(i) && !this.mobs.get(i).owner);
      while (g.mobs.length < st.need - g.n + 1) {
        const p = this.freeNear(g.to[0] + rnd(-3, 3), g.to[1] + rnd(-3, 3), 3);
        if (!p) break;
        const o = this.spawnMob(st.spawn, p[0], p[1], { home: g.to });
        g.mobs.push(o.id);
        this.after(8 * 60000, () => {
          if (!o.gone && !o.dead && !o.owner) this.deleteMob(o);
        });
      }
    }
  },
};
export default (W) => {
  Object.assign(W.prototype, M);
  const P = W.prototype,
    { kill, sellItems, crafted, startGear, storyTick } = P;
  P.kill = function kl(t, by) {
    const D = !t.pl && !t.owner && !t.npc && t.dmgBy,
      foe = this.owner(by);
    kill.call(this, t, by);
    // contano solo le creature che lasciano qualcosa: il passo dopo è frugare i resti
    if (D && MOBS[t.tp].loot)
      for (const id of new Set([...Object.keys(D), String(foe?.id)])) this.guideDo(this.players.get(+id), 'kill');
  };
  P.sellItems = function se(m, id, l) {
    const a = this.credits(m);
    sellItems.call(this, m, id, l);
    if (this.credits(m) > a) this.guideDo(m, 'sell');
  };
  P.crafted = function cr(m, it, r, tool) {
    crafted.call(this, m, it, r, tool);
    if (it && m.gd?.p && !it.bl && this.guideSteps(m)[m.gd.i]?.craft) m.gd.made = r.out;
    if (it) this.guideDo(m, 'craft');
  };
  P.startGear = function sg(m, ...a) {
    startGear.call(this, m, ...a);
    if (this.tourOn()) this.guideStart(m);
  };
  // la trama non comincia finché la guida è aperta; se è già cominciata, durante il giro aspettano le chiamate alla radio
  P.storyTick = function st(m, s) {
    this.guideTick(m, s);
    if (m.gd && !m.story?.i && !m.story?.on) return;
    if (m.gd?.tour && ['radio', 'choice'].includes(this.stage(m)?.t)) return;
    storyTick.call(this, m, s);
  };
};
