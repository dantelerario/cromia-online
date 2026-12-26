// Hacking: lancio dei programmi, resistenze, barriere, evocazioni, viaggi GPS.
import { MAP_W, dist, cheb, rnd, chance, clamp } from '../const.js';
import { ITEMS } from '../items.js';
import { SPELLS, circleMin, circleMax, castMs } from '../spells.js';
import { castSound } from '../sounds.js';

const key = (x, y) => y * MAP_W + x;
const DMG = {
  arrow: [4, 7],
  harm: [1, 15],
  fireball: [10, 16],
  lightning: [12, 20],
  ebolt: [24, 41],
  explosion: [23, 44],
  flame: [27, 48],
  chain: [27, 48],
  meteor: [27, 48],
};

const RAY = new Set(['arrow', 'fireball', 'ebolt', 'manadrain', 'vampire']); // questi hanno una traccia propria
const M = {
  deckOf(m) {
    const r = this.eq(m, 'rh');
    if (r && r.t === 'deck') return r;
    return this.find(m, 'deck');
  },
  knows(m, id) {
    const p = this.pack(m),
      r = this.eq(m, 'rh');
    if (r?.t === 'deck' && r.sp.includes(id)) return true;
    if (p) for (const it of this.deep(p)) if (it.t === 'deck' && it.sp.includes(id)) return true;
    return false;
  },

  castSpell(m, id, shard) {
    const sp = SPELLS[id];
    if (!sp || m.dead) return;
    if (m.casting) return this.sys(m, 'Stai già eseguendo un programma.');
    if (this.now < (m.para || 0)) return this.sys(m, 'Sei bloccato e non puoi farlo.');
    if (this.now < (m.nextCast || 0)) return this.sys(m, 'Il cyberdeck si sta raffreddando.');
    if (!shard && !this.knows(m, id)) return this.sys(m, 'Non hai questo programma nel cyberdeck.');
    const w = this.eq(m, 'rh'),
      l = this.eq(m, 'lh');
    if ((w && w.t !== 'deck') || (l && !ITEMS[l.t].shield))
      return this.sys(m, 'Devi avere le mani libere per usare il cyberdeck.');
    if (m.mana < sp.mana) return this.sys(m, 'Banda insufficiente.');
    if (!shard && !this.hasRegs(m, sp)) return this.sys(m, 'Ti mancano dei componenti.');
    const s = this.sess(m);
    if (s && s.tgt) {
      s.tgt = null;
      this.out(s, { t: 'tgt', id: 0 });
    }
    const c = shard ? Math.max(1, sp.c - 2) : sp.c,
      ms = Math.round(castMs(c) * (m.pl && this.now < (m.protect || 0) ? 1.15 : 1));
    m.casting = { sp: id, at: this.now + ms, shard: shard ? shard.id : 0 };
    this.endMed(m);
    this.reveal(m);
    this.say(m, `> ${sp.w}`, 'spell');
    this.anim(m, 'cast', ms);
    this.snd(m, castSound(sp.c));
    if (s) this.out(s, { t: 'cast', ms });
  },
  hasRegs(m, sp) {
    const need = {};
    for (const r of sp.regs) need[r] = (need[r] || 0) + 1;
    return Object.entries(need).every(([r, n]) => this.count(m, r) >= n);
  },
  // Fra un programma e l'altro il cyberdeck si raffredda: chi è alle prime armi aspetta di più, a 100 bastano 0,4 secondi
  cooling(m) {
    return 400 + Math.max(0, 100 - this.skill(m, 'hacking')) * 30;
  },
  // Schermatura: quanto spesso il colpo non interrompe. Conta chi conosce la rete, non basta lanciarla
  guardCast(m) {
    return m.pl
      ? Math.min(0.6, (this.skill(m, 'evalint') + this.skill(m, 'meditation') + this.skill(m, 'inscribe')) / 450)
      : 0.5;
  },
  disturb(m) {
    if (!m.casting) return;
    if (this.now < (m.protect || 0) && chance(this.guardCast(m))) return;
    m.casting = null;
    m.nextCast = this.now + 500;
    this.sys(m, 'Colpo subito durante la compilazione: il programma è fallito.', '#ff5a7a');
    this.fx('fizzle', { x: m.x, y: m.y });
    this.snd(m, 'fizzle');
    const s = this.sess(m);
    if (s) this.out(s, { t: 'cast', ms: 0 });
  },
  castTick(m) {
    const c = m.casting;
    if (this.now < c.at) return;
    m.casting = null;
    const sp = SPELLS[c.sp],
      s = this.sess(m);
    if (s) this.out(s, { t: 'cast', ms: 0 });
    if (!m.pl) {
      const t = this.mobs.get(c.tid);
      if (t && !t.dead && this.canSee(m, t) && dist(m, t) <= 14 && this.sees(m, t) && m.mana >= sp.mana) {
        m.mana -= sp.mana;
        this.runSpell(m, sp, { m: t, x: t.x, y: t.y });
      }
      return;
    }
    const go = (r) => {
      if (m.dead || (!r && sp.tg !== 'none')) return;
      if (r && cheb(m.x, m.y, r.x, r.y) > 12) return this.sys(m, 'È troppo lontano.');
      if (r && !(r.m === m) && !(r.i && this.root(r.i) === m) && !this.map.los(m.x, m.y, r.x, r.y))
        return this.sys(m, 'Il bersaglio non è visibile.');
      if (r && r.m && !this.canSee(m, r.m)) return this.sys(m, 'Il bersaglio non è visibile.');
      const shard = c.shard ? this.items.get(c.shard) : null;
      if (c.shard && (!shard || this.root(shard) !== m)) return;
      if (m.mana < sp.mana) return this.sys(m, 'Banda insufficiente.');
      if (sp.bad && r && r.m && sp.tg === 'mob' && !this.harmful(m, r.m)) return;
      if (shard) this.use1(shard);
      else {
        if (!this.hasRegs(m, sp)) return this.sys(m, 'Ti mancano dei componenti.');
        for (const g of sp.regs) this.consume(m, g, 1);
      }
      const circ = shard ? Math.max(1, sp.c - 2) : sp.c;
      // quanto combattimento vale: il lancio, più il tempo per riavere la banda con la ricarica neurale
      m.castSec = (castMs(circ) + this.cooling(m)) / 1000 + (sp.mana * this.manaMs(m)) / 2000;
      if (!this.check(m, 'hacking', circleMin(circ), circleMax(circ), false, 1, m.castSec)) {
        this.sys(m, 'Il programma va in errore.');
        this.fx('fizzle', { x: m.x, y: m.y });
        this.snd(m, 'fizzle');
        m.mana -= Math.floor(sp.mana / 2);
        m.dSt = true;
        return;
      }
      m.mana -= sp.mana;
      m.dSt = true;
      m.nextCast = this.now + this.cooling(m);
      this.runSpell(m, sp, r || { m, x: m.x, y: m.y });
    };
    if (sp.tg === 'none') go(null);
    else
      this.target(
        m,
        { k: sp.tg === 'loc' ? 'loc' : sp.tg === 'item' ? 'item' : 'mob', bad: sp.bad ? 1 : 0, sp: sp.id },
        go,
      );
  },

  spellScalar(m, t) {
    const e = this.skill(m, 'evalint'),
      r = this.skill(t, 'resist'),
      h = this.skill(m, 'hacking');
    if (m.pl) this.gain(m, 'evalint', e / 120, true, 1, m.castSec || 3);
    let s = e > r ? 1 + (e - r) / 500 : 1 + (e - r) / 200;
    s += (h - 100) / 400;
    if (!t.pl && m.pl) s *= 2;
    return Math.max(0.2, s);
  },
  resisted(m, t, sp) {
    const c = sp.c - 1,
      r = this.skill(t, 'resist'),
      p = Math.max(r / 5, r - ((this.skill(m, 'hacking') - 20) / 5 + (1 + c) * 5)) / 160;
    const mx = (1 + c) * 10 + (1 + c / 6) * 25;
    if (r < mx) this.check(t, 'resist', 0, mx);
    if (p <= 0) return false;
    const ok = chance(p);
    if (ok) this.sys(t, 'Senti il tuo firewall respingere l’attacco.', '#7de8ff');
    return ok;
  },
  reflectFix(m, t) {
    if (t.reflect && t !== m) {
      t.reflect = 0;
      this.fx('shield', { x: t.x, y: t.y, id: t.id, c: 2 });
      this.sys(t, 'Le contromisure hanno rispedito il programma al mittente.');
      return [t, m];
    }
    return [m, t];
  },
  spellDmg(m, t, sp, base, mult = 1) {
    let d = base * mult;
    if (this.resisted(m, t, sp)) d *= 0.6;
    d *= this.spellScalar(m, t);
    if (this.setOf(t) === 'composito') d *= 5 / 6;
    this.damage(t, d, m, 'magic');
  },

  runSpell(m, sp, r) {
    const f = SP[sp.id];
    if (!f) return;
    let t = r.m,
      a = m;
    if (sp.tg === 'mob') {
      if (!t || t.gone) return this.sys(m, 'Bersaglio non valido.');
      if (sp.bad) {
        if (!m.pl && !this.harmful(m, t, true)) return;
        [a, t] = this.reflectFix(m, t);
        if (!t.pl) this.aggro(t, a, 20);
      } else {
        if (t.dead && sp.id !== 'resurrect') return;
        if (!this.beneficial(m, t)) return;
      }
    }
    if (sp.tg === 'mob' && t !== a && !RAY.has(sp.id))
      this.fx('link', { x: a.x, y: a.y, id: a.id, to: [t.x, t.y], tid: t.id, bad: sp.bad ? 1 : 0 });
    f(this, a, t, r, sp);
  },
  // Linea di cinque tile perpendicolare a chi lancia
  field(m, r, kind, ms, o = {}) {
    const ew = Math.abs(m.x - r.x) < Math.abs(m.y - r.y),
      list = [],
      by = this.owner(m).id;
    for (let i = -2; i <= 2; i++) {
      const x = r.x + (ew ? i : 0),
        y = r.y + (ew ? 0 : i);
      if (this.tileBlocked(x, y) || this.fields.has(key(x, y))) continue;
      const it = this.item('field', { ns: 1, nd: 1, fc: kind });
      this.ground(it, x, y);
      this.fields.set(key(x, y), { kind, x, y, by, it: it.id, lv: o.lv || 1, solid: o.solid, caster: m.id });
      list.push(key(x, y));
    }
    const beat = () => {
        if (this.now > end) return;
        for (const k of list) {
          const f = this.fields.get(k);
          if (f) for (const o2 of this.mobsNear(f.x, f.y, 0)) if (!o2.dead) this.fieldHit(f, o2);
        }
        this.after(1000, beat);
      },
      end = this.now + ms;
    if (!o.solid) this.after(1000, beat);
    this.after(ms, () => {
      for (const k of list) this.rmField(k);
    });
  },
  rmField(k) {
    const f = this.fields.get(k);
    if (f) {
      this.fields.delete(k);
      this.del(this.items.get(f.it));
    }
  },
  fieldHit(f, t) {
    if (f.kind === 'gate') {
      if (t.pl) {
        if (this.isCrim(t)) return this.sys(t, 'I criminali non possono usare i portali.');
        if (this.parcelStop(t)) return;
        const to = f.to;
        this.after(10, () => {
          if (t.x === f.x && t.y === f.y) {
            this.teleport(t, to.x, to.y);
            this.snd(t, 'tele');
          }
        });
      }
      return;
    }
    const m = this.mobs.get(f.caster) || t;
    if (m !== t && !this.harmful(m, t, true)) return;
    if (f.kind === 'fire') {
      if (this.now > (t.ffT || 0)) {
        t.ffT = this.now + 900;
        this.damage(t, this.skill(t, 'resist') > rnd(0, 120) ? 1 : 2 + rnd(0, 1), m, 'magic');
        this.snd(t, 'burn');
      }
    } else if (f.kind === 'poison') {
      if (!t.poison) this.poisonMob(t, f.lv, m);
    } else if (f.kind === 'para') {
      if (this.now > (t.pfT || 0)) {
        t.pfT = this.now + 9000;
        this.paralyze(t, 3000 + (chance(this.skill(t, 'resist') / 200) ? 0 : 3000));
      }
    }
  },
  summon(m, tp, x, y, ms, order) {
    const p = this.freeNear(x, y, 2);
    if (!p) {
      this.sys(m, 'Non c’è spazio.');
      return null;
    }
    if (m.pl && [...this.mobs.values()].filter((o) => o.owner === m.id && o.summon).length >= 5) {
      this.sys(m, 'Hai già troppe unità schierate.');
      return null;
    }
    const o = this.spawnMob(tp, p[0], p[1], {
      owner: m.pl ? m.id : 0,
      master: m.id,
      summon: 1,
      order: order || 'guard',
    });
    this.fx('rez', { x: o.x, y: o.y });
    this.snd(o, 'summon');
    this.after(ms, () => {
      if (!o.gone) {
        this.fx('derez', { x: o.x, y: o.y });
        this.deleteMob(o);
      }
    });
    return o;
  },
  travelOk(m, x, y, quiet) {
    if (this.parcelStop(m, quiet)) return false;
    if (this.isCrim(m)) {
      this.sys(m, 'Sei ricercato: la rete GPS rifiuta il tuo segnale.');
      return false;
    }
    if (this.weight(m) > this.maxWeight(m)) {
      this.sys(m, 'Sei troppo carico per viaggiare.');
      return false;
    }
    if (this.map.levelAt(x, y) || this.map.levelAt(m.x, m.y)) {
      this.sys(m, 'Il segnale non arriva nei sotterranei.');
      return false;
    }
    return true;
  },
};

const TXT = {
  'dex-': 'LAG',
  'int-': 'MEM ERR',
  'str-': 'SERVO OFF',
  curse: 'MALWARE',
  'dex+': 'DEX ++',
  'int+': 'INT ++',
  'str+': 'STR ++',
  bless: 'ALL ++',
};
const buff = (tag, stats, sgn) => (w, m, t, r, sp) => {
  const h = w.skill(m, 'hacking');
  let v = 1 + Math.floor(h / 10),
    ms = Math.max(8000, h * 1200);
  if (sgn < 0) {
    if (w.resisted(m, t, sp)) {
      ms *= 0.5;
      v = Math.ceil(v / 2);
    }
    w.fx('hack', { x: t.x, y: t.y, id: t.id, w: TXT[tag] });
    w.snd(t, 'debuff');
    w.disturb(t);
  } else {
    w.fx('boost', { x: t.x, y: t.y, id: t.id, w: TXT[tag] });
    w.snd(t, 'buff');
  }
  for (const k of stats) {
    w.addMod(t, tag, k, v * sgn, ms);
    if (sgn > 0) {
      if (k === 'str' && t.pl) t.hits += v;
      if (k === 'int') t.mana += v;
    }
  }
  w.recalc(t);
  w.hitsChanged(t);
};
const bolt =
  (id, snd, k2, delay = 80) =>
  (w, m, t, r, sp) => {
    w.fx('proj', { x: m.x, y: m.y, to: [t.x, t.y], tid: t.id, k2 });
    w.snd(m, snd);
    w.after(delay + dist(m, t) * 45, () => {
      if (!t.dead && !t.gone) w.spellDmg(m, t, sp, rnd(...DMG[id]));
    });
  };
function* area(w, m, r, rad) {
  for (const t of [...w.mobsNear(r.x, r.y, rad)])
    if (
      t !== m &&
      !t.dead &&
      !t.gone &&
      w.canSee(m, t) &&
      !(t.owner && t.owner === m.id) &&
      !t.vendor &&
      !t.invul &&
      (m.pl ? !t.npc : t.pl || t.owner)
    )
      yield t;
}
// un tag GPS, o la voce scelta di una rubrica
const openTag = (w, m, r) => {
  const i = r.i;
  if (!i || (i.t !== 'gpstag' && i.t !== 'gpsbook')) {
    w.sys(m, 'Serve un tag GPS o una rubrica.');
    return null;
  }
  const q = w.tagOf(i);
  if (!q) {
    w.sys(m, i.t === 'gpsbook' ? 'La rubrica è vuota.' : 'Questo tag è vuoto.');
    return null;
  }
  if (w.root(i) !== m && dist(m, i) > 3) {
    w.sys(m, 'È troppo lontano.');
    return null;
  }
  return { rx: q[0], ry: q[1] };
};

const SP = {
  clumsy: buff('dex-', ['dex'], -1),
  feeble: buff('int-', ['int'], -1),
  weaken: buff('str-', ['str'], -1),
  curse: buff('curse', ['str', 'dex', 'int'], -1),
  agility: buff('dex+', ['dex'], 1),
  cunning: buff('int+', ['int'], 1),
  strength: buff('str+', ['str'], 1),
  bless: buff('bless', ['str', 'dex', 'int'], 1),
  food(w, m) {
    w.give(m, ['ration', 'noodles', 'pizza', 'burger', 'steak'][rnd(0, 4)], 1);
    w.sys(m, 'La biostampante sforna qualcosa di commestibile: è nel tuo zaino.');
    w.fx('rez', { x: m.x, y: m.y, n: 10 });
    w.snd(m, 'print');
  },
  heal(w, m, t) {
    if (t.poison) return w.sys(m, 'Non puoi curare chi è avvelenato.');
    w.heal(t, w.skill(m, 'hacking') * 0.1 + rnd(1, 5));
    w.fx('heal', { x: t.x, y: t.y, id: t.id, w: 'PATCH' });
    w.snd(t, 'heal');
  },
  gheal(w, m, t) {
    if (t.poison) return w.sys(m, 'Non puoi curare chi è avvelenato.');
    w.heal(t, w.skill(m, 'hacking') * 0.4 + rnd(1, 10));
    w.fx('heal', { x: t.x, y: t.y, id: t.id, big: 1, w: 'RESTORE' });
    w.snd(t, 'heal');
  },
  arrow: bolt('arrow', 'zap1', 'spike'),
  fireball: bolt('fireball', 'overheat', 'fire'),
  ebolt: bolt('ebolt', 'beam', 'energy'),
  night(w, m, t) {
    t.night = w.now + 15 * 60000;
    t.dSt = true;
    w.snd(t, 'buff');
    w.fx('boost', { x: t.x, y: t.y, id: t.id, w: 'IR ON' });
    w.sys(t, 'Le tue ottiche passano all’infrarosso.');
  },
  reactive(w, m, t) {
    t.reactive = Math.floor((w.skill(m, 'hacking') / 100) * 75) + 1;
    w.fx('shield', { x: t.x, y: t.y, id: t.id });
    w.snd(t, 'shield');
  },
  cure(w, m, t) {
    if (!t.poison) return;
    const c = (100 - t.poison.lv * 15 + w.skill(m, 'hacking') * 0.75 - 30) / 100;
    if (chance(clamp(c, 0.1, 1))) {
      w.curePoison(t);
      w.sys(m, 'Hai rimosso il veleno.');
    } else w.sys(m, 'Non sei riuscito a rimuovere il veleno.');
    w.fx('heal', { x: t.x, y: t.y, id: t.id, w: 'AV OK' });
    w.snd(t, 'heal');
  },
  harm(w, m, t, r, sp) {
    const d = dist(m, t),
      k = d <= 1 ? 1 : d <= 2 ? 0.5 : 0.25;
    w.fx('short', { x: t.x, y: t.y, id: t.id });
    w.snd(t, 'zap');
    w.spellDmg(m, t, sp, rnd(...DMG.harm), k);
  },
  protect(w, m, t) {
    t.protect = w.now + Math.max(15000, w.skill(m, 'hacking') * 1500);
    t.arBonus = 5;
    t.dSt = true;
    w.after(t.protect - w.now, () => {
      if (w.now >= t.protect) {
        t.arBonus = 0;
        t.dSt = true;
      }
    });
    w.fx('shield', { x: t.x, y: t.y, id: t.id, c: 1 });
    w.snd(t, 'shield');
  },
  poison(w, m, t, r, sp) {
    w.fx('hack', { x: t.x, y: t.y, id: t.id, c: 1, w: 'VIRUS' });
    w.snd(t, 'poison');
    w.disturb(t);
    if (w.resisted(m, t, sp)) return;
    let lv = 1;
    if (dist(m, t) <= 2) {
      const q = w.skill(m, 'hacking') + w.skill(m, 'poison');
      lv = q >= 200 && chance(0.1) ? 4 : q > 170 ? 3 : q > 130 ? 2 : 1;
    }
    w.poisonMob(t, lv, m);
  },
  teleport(w, m, t, r) {
    if (w.weight(m) > w.maxWeight(m)) return w.sys(m, 'Sei troppo carico.');
    if (w.tileBlocked(r.x, r.y) || w.occupied(m, r.x, r.y)) return w.sys(m, 'Quella posizione è ostruita.');
    const h = w.map.houseAt(r.x, r.y);
    if (h && !w.canEnter(w.houses.get(h.id), m)) return w.sys(m, 'Non puoi entrare lì.');
    const x0 = m.x,
      y0 = m.y;
    w.teleport(m, r.x, r.y);
    w.fx('dash', { x: x0, y: y0, to: [m.x, m.y] });
    w.snd(m, 'dash');
    const f = w.fields.get(key(m.x, m.y));
    if (f) w.fieldHit(f, m);
  },
  unlock(w, m, t, r) {
    const i = r.i;
    if (!i || !i.lk) return w.sys(m, 'Non è chiuso a chiave.');
    if (i.lk > w.skill(m, 'hacking') * 0.6) return w.sys(m, 'La serratura resiste al bypass.');
    i.lk = 0;
    w.itemChanged(i);
    w.fx('access', { x: r.x, y: r.y });
    w.snd(m, 'unlock');
    w.sys(m, 'Accesso consentito.');
    w.unlocked(m, i);
  },
  wall(w, m, t, r) {
    w.field(m, r, 'wall', 10000, { solid: 1 });
    w.snd(r, 'wall');
  },
  energyfield(w, m, t, r) {
    w.field(m, r, 'energy', 20000 + w.skill(m, 'hacking') * 280, { solid: 1 });
    w.snd(r, 'wall');
  },
  firefield(w, m, t, r) {
    w.field(m, r, 'fire', 4000 + w.skill(m, 'hacking') * 500);
    w.snd(r, 'deploy');
    w.snd(r, 'fire');
  },
  poisonfield(w, m, t, r) {
    const q = w.skill(m, 'hacking') + w.skill(m, 'poison');
    w.field(m, r, 'poison', 3000 + w.skill(m, 'hacking') * 400, { lv: q > 150 ? 2 : 1 });
    w.snd(r, 'gas');
  },
  parafield(w, m, t, r) {
    w.field(m, r, 'para', 3000 + w.skill(m, 'hacking') * 330);
    w.snd(r, 'para');
  },
  archcure(w, m, t, r) {
    for (const o of [...w.mobsNear(r.x, r.y, 2)])
      if (o.poison && (o.pl || o.owner)) {
        w.curePoison(o);
        w.fx('heal', { x: o.x, y: o.y, id: o.id, w: 'AV OK' });
      }
    w.fx('scan', { x: r.x, y: r.y, c: 1 });
    w.snd(r, 'heal');
  },
  lightning(w, m, t, r, sp) {
    w.fx('emp', { x: t.x, y: t.y, id: t.id });
    w.snd(t, 'emp');
    w.spellDmg(m, t, sp, rnd(...DMG.lightning));
  },
  manadrain(w, m, t, r, sp) {
    w.fx('link', { x: t.x, y: t.y, id: t.id, to: [m.x, m.y], tid: m.id, bad: 2 });
    w.fx('hack', { x: t.x, y: t.y, id: t.id, c: 2, w: 'SNIFF' });
    w.snd(t, 'drain');
    w.disturb(t);
    if (w.resisted(m, t, sp)) return;
    t.mana = Math.max(0, t.mana - rnd(20, 50));
    t.dSt = true;
  },
  vampire(w, m, t, r, sp) {
    w.fx('link', { x: t.x, y: t.y, id: t.id, to: [m.x, m.y], tid: m.id, bad: 2, big: 1 });
    w.fx('hack', { x: t.x, y: t.y, id: t.id, c: 2, w: 'DUMP ALL' });
    w.snd(t, 'drain');
    w.disturb(t);
    if (w.resisted(m, t, sp)) return;
    const k = t.mana;
    t.mana = 0;
    t.dSt = true;
    m.mana = Math.min(m.maxMana, m.mana + k);
    m.dSt = true;
  },
  recall(w, m, t, r) {
    const i = openTag(w, m, r);
    if (!i || !w.travelOk(m, i.rx, i.ry)) return;
    w.fx('tele', { x: m.x, y: m.y });
    w.snd(m, 'tele');
    w.petsFollow(m, i.rx, i.ry);
    w.teleport(m, i.rx, i.ry);
    w.fx('tele', { x: m.x, y: m.y });
    w.snd(m, 'tele');
  },
  gate(w, m, t, r) {
    const i = openTag(w, m, r);
    if (!i || !w.travelOk(m, i.rx, i.ry)) return;
    const mk = (x, y, to) => {
      const it = w.item('field', { ns: 1, nd: 1, fc: 'gate' }),
        k = key(x, y);
      if (w.fields.has(k)) w.rmField(k);
      w.ground(it, x, y);
      w.fields.set(k, { kind: 'gate', x, y, to, it: it.id });
      w.snd({ x, y }, 'gate');
      w.after(30000, () => w.rmField(k));
    };
    const p = w.freeNear(m.x, m.y, 1, m) || [m.x, m.y],
      q = w.tileBlocked(i.rx, i.ry) ? w.freeNear(i.rx, i.ry, 3) : [i.rx, i.ry];
    if (!q) return w.sys(m, 'La destinazione è ostruita.');
    mk(p[0], p[1], { x: q[0], y: q[1] });
    mk(q[0], q[1], { x: p[0], y: p[1] });
  },
  mark(w, m, t, r) {
    const i = r.i;
    if (!i || i.t !== 'gpstag' || w.root(i) !== m) return w.sys(m, 'Serve un tag GPS nel tuo zaino.');
    if (w.map.levelAt(m.x, m.y)) return w.sys(m, 'Il segnale non arriva nei sotterranei.');
    i.rx = m.x;
    i.ry = m.y;
    const h = w.map.houseAt(m.x, m.y);
    i.rn = h ? w.houses.get(h.id).name : w.map.regionName(m.x, m.y);
    i.h = 0x40f0ff;
    w.itemChanged(i);
    w.snd(m, 'mark');
    w.fx('boost', { x: m.x, y: m.y, id: m.id, w: 'TAG OK' });
  },
  blades(w, m, t, r) {
    w.summon(m, 'sblades', r.x, r.y, 120000, 'wild');
  },
  vortex(w, m, t, r) {
    w.summon(m, 'svortex', r.x, r.y, 90000, 'wild');
  },
  summon(w, m) {
    w.summon(m, 'sdrone', m.x, m.y, 60000 + w.skill(m, 'hacking') * 4000);
  },
  daemon(w, m) {
    w.summon(m, 'sdaemon', m.x, m.y, 60000 + w.skill(m, 'hacking') * 2000);
  },
  dispelfield(w, m, t, r) {
    const f = w.fields.get(key(r.x, r.y));
    if (!f) return w.sys(m, 'Non c’è nessuna barriera lì.');
    w.rmField(key(r.x, r.y));
    w.snd(r, 'fizzle');
    w.fx('derez', { x: r.x, y: r.y });
  },
  incognito(w, m) {
    if (m.fake) return;
    m.fake = m.female ? ['Nadia', 'Iris', 'Vera', 'Luna'][rnd(0, 3)] : ['Marco', 'Dario', 'Ivan', 'Teo'][rnd(0, 3)];
    w.mobChanged(m);
    w.fx('cloak', { x: m.x, y: m.y, id: m.id, w: 'ID: ???' });
    w.snd(m, 'glitch');
    w.after(Math.max(20000, w.skill(m, 'hacking') * 1200), () => {
      m.fake = null;
      if (!m.gone) w.mobChanged(m);
    });
  },
  reflect(w, m) {
    m.reflect = 1;
    w.fx('shield', { x: m.x, y: m.y, id: m.id, c: 2 });
    w.snd(m, 'shield');
    w.sys(m, 'Le contromisure sono attive: il prossimo attacco tornerà indietro.');
  },
  mindblast(w, m, t, r, sp) {
    const s = ['str', 'dex', 'int'].map((k) => Math.min(120, w.stat(t, k))),
      d = Math.min(45, (Math.max(...s) - Math.min(...s)) / 2);
    w.fx('hack', { x: t.x, y: t.y, id: t.id, c: 3, w: 'OVERLOAD' });
    w.snd(t, 'overload');
    w.after(400, () => {
      if (!t.dead && !t.gone) w.damage(t, Math.max(3, w.resisted(m, t, sp) ? d / 2 : d), m, 'magic');
    });
  },
  paralyze(w, m, t, r, sp) {
    let s = 7 + w.skill(m, 'hacking') * 0.2;
    if (w.resisted(m, t, sp)) s *= 0.5;
    if (!t.pl) s *= 0.8;
    w.disturb(t);
    w.paralyze(t, s * 1000);
    w.fx('para', { x: t.x, y: t.y, id: t.id });
    w.snd(t, 'para');
  },
  dispel(w, m, t) {
    if (!t.summon) return w.sys(m, 'Non è un’unità schierata da un programma.');
    const c = 0.5 + (w.skill(m, 'hacking') - 70) / 60;
    if (chance(clamp(c, 0.1, 0.95))) {
      w.fx('derez', { x: t.x, y: t.y, w: 'KILLED' });
      w.snd(t, 'fizzle');
      w.deleteMob(t);
    } else w.sys(m, 'Il processo resiste.');
  },
  explosion(w, m, t, r, sp) {
    w.sys(t, 'Le tue batterie si stanno surriscaldando...', '#ff8a3a');
    w.fx('count', { x: t.x, y: t.y, id: t.id });
    w.snd(t, 'count');
    w.after(2500, () => {
      if (t.dead || t.gone) return;
      w.fx('boom', { x: t.x, y: t.y });
      w.snd(t, 'boom');
      w.spellDmg(m, t, sp, rnd(...DMG.explosion));
    });
  },
  invis(w, m, t) {
    if (t.pl === undefined && !t.owner) return;
    t.hidden = 1;
    t.stealth = 0;
    t.war = 0;
    t.combatant = 0;
    t.dSt = true;
    w.fx('cloak', { x: t.x, y: t.y, id: t.id });
    w.snd(t, 'cloak');
    w.mobChanged(t);
    w.after(120000, () => {
      if (t.hidden && !t.gone) w.reveal(t);
    });
  },
  masscurse(w, m, t, r, sp) {
    for (const o of area(w, m, r, 2)) if (w.harmful(m, o, true)) SP.curse(w, m, o, r, sp);
  },
  reveal(w, m, t, r) {
    let n = 0;
    for (const o of [...w.mobsNear(r.x, r.y, 1 + Math.floor(w.skill(m, 'hacking') / 20))])
      if (o.hidden && !o.gm) {
        w.reveal(o);
        w.sys(o, 'Sei stato individuato!');
        n++;
      }
    w.fx('scan', { x: r.x, y: r.y });
    w.snd(r, 'scan');
    if (!n) w.sys(m, 'Nessun segnale nascosto.');
  },
  chain(w, m, t, r, sp) {
    const l = [...area(w, m, r, 2)];
    const hit = [];
    for (const o of l)
      if (w.harmful(m, o, true)) {
        hit.push([o.x, o.y]);
        w.spellDmg(m, o, sp, rnd(...DMG.chain) / Math.max(1, l.length > 2 ? 2 : l.length > 1 ? 1.4 : 1));
      }
    if (hit.length) w.fx('arcs', { x: m.x, y: m.y, l: hit.slice(0, 12) });
    w.snd(r, 'emp');
  },
  meteor(w, m, t, r, sp) {
    const l = [...area(w, m, r, 2)];
    w.fx('missiles', { x: r.x, y: r.y });
    w.snd(r, 'missiles');
    w.after(500, () => {
      w.snd(r, 'boom');
      for (const o of l)
        if (!o.dead && !o.gone && w.harmful(m, o, true)) {
          w.fx('boom', { x: o.x, y: o.y });
          w.spellDmg(m, o, sp, rnd(...DMG.meteor) / Math.max(1, l.length > 2 ? 2 : l.length > 1 ? 1.4 : 1));
        }
    });
  },
  flame(w, m, t, r, sp) {
    w.fx('laser', { x: t.x, y: t.y, id: t.id });
    w.snd(t, 'laser');
    w.after(250, () => {
      if (!t.dead && !t.gone) w.spellDmg(m, t, sp, rnd(...DMG.flame));
    });
  },
  quake(w, m) {
    w.fx('quake', { x: m.x, y: m.y });
    w.snd(m, 'quake');
    for (const o of area(w, m, m, 1 + Math.floor(w.skill(m, 'hacking') / 15)))
      if (w.harmful(m, o, true)) w.damage(o, clamp(o.hits * 0.6, 10, o.pl ? 75 : 100), m, 'magic');
  },
  resurrect(w, m, t) {
    if (!t.pl || !t.dead) return w.sys(m, 'Il bersaglio non è un’eco.');
    if (dist(m, t) > 1) return w.sys(m, 'Devi essere più vicino.');
    w.offerRes(t, w.nameOf(m));
    w.snd(m, 'res');
  },
};
export { SP, area };
export default (W) => Object.assign(W.prototype, M);
