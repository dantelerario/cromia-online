// Combattimento, notorietà, criminalità, morte e resurrezione.
import { strike, shotSound, material, bulletHit } from '../sounds.js';
import { NOTO, dist, rnd, chance, clamp, dirTo } from '../const.js';
import { ITEMS, METALS, SETS } from '../items.js';
import { MOBS } from '../mobs.js';
import { SKILL_IDS } from '../skills.js';

const PARTS = [
  ['neck', 0.07],
  ['hands', 0.14],
  ['arms', 0.28],
  ['head', 0.42],
  ['legs', 0.64],
  ['torso', 1],
];
const AR_SCALE = { neck: 0.07, hands: 0.07, arms: 0.14, head: 0.14, legs: 0.22, torso: 0.36 };
const POISON = [
  null,
  { min: 4, sc: 0.025, n: 10, iv: 3000 },
  { min: 5, sc: 0.0313, n: 10, iv: 3000 },
  { min: 6, sc: 0.0625, n: 10, iv: 3000 },
  { min: 7, sc: 0.125, n: 10, iv: 4000 },
];
export const POISON_NAMES = ['', 'leggera', 'media', 'forte', 'letale'];

const M = {
  isRed(m) {
    return m.pl ? (m.kills || 0) >= this.cfg.murderLimit : !!MOBS[m.tp]?.red;
  },
  isCrim(m) {
    return this.now < (m.crim || 0);
  },
  owner(m) {
    return m && m.owner ? this.players.get(m.owner) || m : m;
  },
  atWar(a, b) {
    if (!a.guild || !b.guild) return false;
    const g = this.guilds.get(a.guild);
    return !!(g && g.wars.includes(b.guild));
  },
  sameSide(a, b) {
    if (!a.guild || !b.guild) return false;
    if (a.guild === b.guild) return true;
    const g = this.guilds.get(a.guild);
    return !!(g && g.allies.includes(b.guild));
  },

  noto(v, t) {
    if (t.vendor || t.invul) return NOTO.INVUL;
    const o = this.owner(t),
      me = this.owner(v);
    if (o.pl) {
      if (o !== me && this.sameSide(me, o)) return NOTO.ALLY;
      if (this.atWar(me, o)) return NOTO.ENEMY;
      if (this.isRed(o)) return NOTO.MURDERER;
      if (this.isCrim(o)) return NOTO.CRIMINAL;
      if (me !== o && me.aggr && this.now < (me.aggr[o.id] || 0)) return NOTO.GRAY;
      return NOTO.INNOCENT;
    }
    if (t.npc) return this.isCrim(t) ? NOTO.CRIMINAL : NOTO.INNOCENT;
    return this.isRed(t) ? NOTO.MURDERER : NOTO.GRAY;
  },
  makeCriminal(m) {
    if (!m.pl || m.gm) return;
    const was = this.isCrim(m);
    m.crim = this.now + 120000;
    if (!was) {
      this.sys(m, 'Hai commesso un crimine: chiunque può attaccarti!', '#ff5a7a');
      this.after(120100, () => {
        if (!this.isCrim(m) && this.sess(m)) {
          this.sys(m, 'Non sei più ricercato.');
          this.mobChanged(m);
          m.dSt = true;
        }
      });
    }
    this.mobChanged(m);
    m.dSt = true;
    this.guardCheck(m);
  },
  // Azione ostile: restituisce false se vietata, applica le conseguenze legali
  harmful(a, t, silent) {
    if (!t || a === t || t.dead || t.gone || t.invul || t.vendor) {
      if (t && (t.invul || t.vendor) && !silent) this.sys(a, 'Non puoi attaccare questo bersaglio.');
      return false;
    }
    const A = this.owner(a),
      T = this.owner(t);
    if (A.pl && t.owner === A.id && !silent) return false;
    if (A.pl) {
      const n = this.noto(A, t);
      A.lastFight = this.now;
      if (T.pl) T.lastFight = this.now;
      if (A !== T) {
        if (n === NOTO.INNOCENT && !A.gm) {
          this.makeCriminal(A);
          if (T.pl) {
            T.murd = T.murd || {};
            T.murd[A.id] = this.now + 120000;
          }
        }
        if (T.pl) {
          T.aggr = T.aggr || {};
          const was = this.now < (T.aggr[A.id] || 0);
          T.aggr[A.id] = this.now + 120000;
          if (!was) {
            const s = this.sess(T);
            if (s) this.showMob(s, a);
          }
        }
      }
      if (a.pl) this.reveal(a);
    }
    if (!t.pl) this.aggro(t, a, 10);
    return true;
  },
  beneficial(a, t) {
    const n = this.noto(a, t);
    if (a !== t && t.pl && a.pl && (n === NOTO.CRIMINAL || n === NOTO.MURDERER)) this.makeCriminal(a);
    this.reveal(a);
    return true;
  },

  guardCheck(m) {
    if (m.dead || !this.map.guarded(m.x, m.y) || !(this.isCrim(m) || this.isRed(m))) return;
    for (const o of this.mobsNear(m.x, m.y, 10))
      if (o.npc && !o.dead && this.sees(o, m)) {
        if (o.tp !== 'guard') this.say(o, 'Guardie! Un criminale!');
        this.guardStrike(m);
        return;
      }
  },
  guardStrike(t) {
    if (t.guardT > this.now) return;
    t.guardT = this.now + 4000;
    const p = this.freeNear(t.x, t.y, 2) || [t.x, t.y],
      g = this.spawnMob('guard', p[0], p[1], { npc: 1, temp: 1 });
    g.name = `Agente ${g.female ? 'Vega' : 'Rossi'}`;
    g.d = dirTo(g.x, g.y, t.x, t.y);
    this.fx('tele', { x: g.x, y: g.y });
    this.snd(g, 'tele');
    this.say(g, 'Sei in arresto. Definitivamente.');
    this.after(500, () => {
      if (t.gone || t.dead) return;
      if (dist(g, t) > 2) this.teleport(g, t.x, t.y);
      this.anim(g, 'shoot');
      this.fx('shot', { x: g.x, y: g.y, to: [t.x, t.y], tid: t.id, id: g.id, k2: 'assault' });
      this.fx('short', { x: t.x, y: t.y, id: t.id });
      this.snd(g, 'g_assault', 20);
      if (t.gm) return;
      this.damage(t, 9999, g, 'guard');
    });
    this.after(12000, () => this.deleteMob(g));
  },
  callGuards(m) {
    if (!this.map.guarded(m.x, m.y)) return;
    let hit = false;
    for (const o of this.mobsNear(m.x, m.y, 14))
      if (
        !o.dead &&
        !o.npc &&
        !o.vendor &&
        !o.veh &&
        ((this.owner(o).pl && (this.isCrim(this.owner(o)) || this.isRed(this.owner(o)))) ||
          (!o.pl && !o.owner && MOBS[o.tp]?.ai !== 'animal'))
      ) {
        this.guardStrike(o);
        hit = true;
      }
    if (hit) this.snd(m, 'alarm', 24);
    else this.sys(m, 'CromiaSec non vede criminali nei dintorni.');
  },

  attack(a, t) {
    if (a.dead) return this.sys(a, 'Sei morto.');
    if (a === t || t.dead) return;
    if (t.owner === a.id) return this.sys(a, 'Non puoi attaccare il tuo stesso drone.');
    if (!this.canSee(a, t) || dist(a, t) > 18) return this.sys(a, 'È troppo lontano per attaccarlo.');
    if (t.vendor || t.invul) return this.sys(a, 'Non puoi attaccare questo bersaglio.');
    a.combatant = t.id;
    const s = this.sess(a);
    if (s) this.out(s, { t: 'cmb', id: t.id });
    if (this.noto(a, t) !== NOTO.INNOCENT) this.over(t, `*Stai attaccando ${this.nameOf(t)}*`, '#ff5a7a', a);
  },

  armor(m) {
    if (!m.pl) return MOBS[m.tp]?.va || 0;
    if (m.arCache != null) return m.arCache + (m.arBonus || 0);
    m.setC = undefined;
    let v = 0;
    for (const l in AR_SCALE) {
      const it = this.eq(m, l);
      if (it) v += this.pieceAR(it) * AR_SCALE[l];
    }
    const s = this.shield(m);
    if (s) v += this.pieceAR(s) * 0.5 * (0.2 + this.skill(m, 'parry') / 125);
    m.arCache = v;
    return v + (m.arBonus || 0);
  },
  // famiglia di corazza che si porta: servono almeno quattro pezzi uguali
  setOf(m) {
    if (!m.pl) return null;
    if (m.arCache != null && m.setC !== undefined) return m.setC;
    const n = {};
    let r = null;
    for (const l in AR_SCALE) {
      const k = ITEMS[this.eq(m, l)?.t]?.ar?.set;
      if (k && SETS[k] && (n[k] = (n[k] || 0) + 1) >= (SETS[k].k || 4)) r = k;
    }
    this.armor(m);
    return (m.setC = r);
  },
  pieceAR(it) {
    const a = ITEMS[it.t].ar;
    if (!a) return 0;
    let v = a.val + (it.m ? METALS[it.m].ar : 0) + (it.q || 0) * a.val * 0.2 + (it.mg?.a ? it.mg.a * 2 : 0);
    if (it.mhp && it.hp < it.mhp) v *= 0.5 + 0.5 * (it.hp / it.mhp);
    return v;
  },
  wear(it, m) {
    if (!it || it.bl || !it.mhp || !chance(0.04)) return;
    it.hp--;
    if (it.hp <= 0) {
      this.sys(m, `${ITEMS[it.t].n}: distrutto!`, '#ff5a7a');
      this.snd(m, 'break');
      this.del(it);
    } else if (it.hp === 5) this.sys(m, `${ITEMS[it.t].n}: sta per rompersi.`, '#ffb03a');
    m.arCache = null;
    m.dSt = true;
  },

  fightSkill(m) {
    const w = this.weapon(m);
    const k = w ? ITEMS[w.t].wp.skill : 'wrestling';
    return m.pl || m.skills[k] ? k : 'wrestling';
  },
  swingDelay(m) {
    const w = this.weapon(m),
      sp = m.pl
        ? w
          ? ITEMS[w.t].wp.spd
          : 30 + this.skill(m, 'wrestling') / 5
        : w
          ? Math.max(28, ITEMS[w.t].wp.spd)
          : 30;
    return clamp((15000 / Math.max(1, Math.floor((m.stam + 100) * sp))) * 1000, 900, 9000);
  },
  range(m) {
    if (!m.pl) return MOBS[m.tp].range || MOBS[m.tp].reach || 1;
    const w = this.weapon(m);
    return w ? ITEMS[w.t].wp.range : 1;
  },

  // Prova a colpire il bersaglio attuale (chiamata a ogni ciclo)
  trySwing(m) {
    const t = this.mobs.get(m.combatant);
    if (!t || t.gone || t.dead || m.dead) {
      if (m.combatant) {
        m.combatant = 0;
        const s = this.sess(m);
        if (s) this.out(s, { t: 'cmb', id: 0 });
      }
      return;
    }
    if (this.now < (m.nextSwing || 0) || this.now < (m.para || 0) || m.casting || (m.pl && !m.war)) return;
    const r = this.range(m),
      d = dist(m, t);
    if (d > 18 && m.pl) {
      m.combatant = 0;
      return;
    }
    if (d > r || !this.canSee(m, t) || !this.sees(m, t)) return;
    const w = this.weapon(m),
      W = w ? ITEMS[w.t].wp : null,
      ranged = m.pl ? !!W?.ammo : r > 1 && !MOBS[m.tp].reach;
    const run = ranged && this.now - (m.movedAt || 0) < 500;
    m.mvRun = 0;
    if (run) {
      if (m.mv !== 'moving' || !this.takeMove(m, w, 1)) return;
      m.mvRun = 1;
    }
    if (!this.harmful(m, t)) {
      m.combatant = 0;
      return;
    }
    m.d = dirTo(m.x, m.y, t.x, t.y);
    if (m.pl && W?.ammo) {
      if (!this.consume(m, W.ammo, 1)) {
        m.nextSwing = this.now + 1500;
        this.sys(m, `Hai finito: ${ITEMS[W.ammo].np}.`);
        return;
      }
    }
    m.nextSwing = this.now + this.swingDelay(m);
    m.lastFight = this.now;
    const kind = ranged ? 'shoot' : W && ITEMS[w.t].two ? 'atk2' : 'atk';
    this.near(m.x, m.y, { t: 'an', id: m.id, a: kind, d: m.d });
    if (ranged) {
      this.fx('shot', { x: m.x, y: m.y, to: [t.x, t.y], tid: t.id, id: m.id, k2: W?.kind || 'smg' });
      this.snd(m, shotSound(w?.t, m.tp), 20);
    } else this.snd(m, 'sw_' + strike(w?.t, m.tp)[0]);
    // il colpo arriva quando la lama (o il proiettile) arriva davvero
    this.after(ranged ? 40 + d * 9 : kind === 'atk2' ? 295 : 210, () => this.land(m, t, w, ranged, r));
  },
  land(m, t, w, ranged, r, echo) {
    if (m.dead || m.gone || t.dead || t.gone || (w && this.items.get(w.id) !== w) || dist(m, t) > r + 2) return;
    const W = w ? ITEMS[w.t].wp : null,
      run = m.mvRun;
    if (!echo) m.mvRun = 0;
    // probabilità di colpire
    const ak = this.fightSkill(m),
      dk = this.fightSkill(t),
      av = this.skill(m, ak),
      dv = this.skill(t, dk);
    const hitB = (w?.mg?.h ? w.mg.h * 5 : 0) + (W?.aim || 0) - (run ? 20 : 0),
      c = clamp((av + hitB + 50) / ((dv + 50) * 2), 0.02, 1);
    // un colpo insegna per il tempo che è costato: con un'arma lenta di più, ma in un'ora si impara quanto con una svelta
    const sec = this.swingDelay(m) / 1000;
    if (m.pl) this.gain(m, ak, c, true, 1, sec);
    if (Math.random() > c) {
      if (W?.ammo === 'arrow' && !echo) this.spentArrow(t, 1);
      if (ranged) this.snd(t, 'miss');
      else if (w && this.weapon(t) && !ITEMS[this.weapon(t).t].wp.ammo && chance(0.35)) {
        this.anim(t, 'parry');
        this.snd(t, 'clash');
      } else if (chance(0.6)) {
        this.anim(t, 'dodge');
        this.snd(t, 'dodge', 8);
      }
      if (t.pl) this.gain(t, dk, 1 - c, true, 1, sec * 0.3);
      return;
    }
    let dmg;
    const mv = m.pl && !echo ? (run ? 'moving' : this.takeMove(m, w)) : null;
    if (m.pl) {
      const fist = this.skill(m, 'wrestling'),
        [a, b] = W ? [W.min, W.max] : [2 + Math.floor(fist / 16), 4 + Math.floor(fist / 6)],
        tac = this.skill(m, 'tactics'),
        an = this.skill(m, 'anatomy');
      // solo i colpi a segno: valgono di più, perché ne arriva circa uno su due
      this.gain(m, 'tactics', tac / 120, true, 1, sec * 1.8);
      this.gain(m, 'anatomy', an / 120, true, 1, sec * 1.8);
      dmg = rnd(a, b);
      dmg += dmg * ((tac - 50) / 100);
      let mod = this.stat(m, 'str') / 500 + an / 500 + (an >= 100 ? 0.1 : 0);
      if (w && ITEMS[w.t].axe) {
        const l = this.skill(m, 'lumber');
        mod += l / 500;
      }
      dmg += dmg * mod;
      dmg *= 1 + (w?.q || 0) * 0.15;
      if (w) dmg += (w.m ? METALS[w.m].dmg : 0) + (w.mg?.d ? w.mg.d * 2 - 1 : 0);
      if (w?.mg?.sl) dmg *= this.slay(m, w, t);
      dmg /= this.temper(t, ranged || !!(w && ITEMS[w.t].two));
      if (echo) dmg *= 0.85;
      if (mv === 'crush') dmg *= 1.5;
      else if (mv === 'shadow') dmg *= 1.2;
      // colpi speciali delle armi a due mani
      if (W && !mv && ITEMS[w.t].two && !ranged && chance(an / 400)) {
        if (W.skill === 'maces') {
          dmg *= 1.5;
          this.over(t, '*colpo devastante*', '#ffb03a');
          this.sys(m, 'Colpo devastante!', '#ffb03a');
        } else if (W.skill === 'fencing') {
          this.paralyze(t, 4000);
          this.sys(m, 'Colpo paralizzante!', '#ffb03a');
        } else {
          this.addMod(t, 'conc', 'int', -Math.floor(t.int / 2), 30000);
          this.sys(m, 'Commozione cerebrale!', '#ffb03a');
        }
      }
      if (W?.skill === 'maces') {
        t.stam = Math.max(0, t.stam - rnd(3, 5));
        t.dSt = true;
      }
      if (w) this.wear(w, m);
    } else dmg = rnd(...MOBS[m.tp].dmg) * (m.bk || 1) * (this.now < (m.weakT || 0) ? 0.6 : 1);
    const raw = dmg,
      thru = mv === 'pierce' ? 0.15 : 1 - (W?.pen || 0); // pen: quanta corazza l’arma ignora
    // difesa: scudo e armatura della zona colpita
    const sh = this.shield(t);
    if (sh && t.pl) {
      const ar = this.pieceAR(sh),
        pc = clamp((this.skill(t, 'parry') + 10 - ar * 1.5) / 100, 0.02, 0.8);
      if (this.checkP(t, 'parry', pc, sec * 1.2)) {
        dmg -= ar * (ranged ? 0.7 : 0.5);
        this.anim(t, 'parry');
        this.snd(t, 'parry');
        this.near(t.x, t.y, { t: 'fx', k: 'parry', x: t.x, y: t.y, id: t.id });
        this.wear(sh, t);
      }
    }
    if (t.pl) {
      const r0 = Math.random(),
        l = PARTS.find((p) => r0 < p[1])[0],
        pc = this.eq(t, l);
      if (pc && ITEMS[pc.t].ar) {
        const v = this.pieceAR(pc);
        dmg -= v * (0.2 + Math.random() * 0.2) * thru;
        this.wear(pc, t);
      }
      if (t.arBonus) dmg -= t.arBonus * 0.2 * Math.random();
    } else {
      const va = MOBS[t.tp]?.va || 0;
      dmg -= va * (0.1 + Math.random() * 0.15) * thru;
    }
    if (ranged && this.setOf(t) === 'kevlar') dmg *= 0.8;
    dmg = Math.max(1, Math.round(Math.max(dmg, raw * 0.2))); // nessuna difesa ferma tutto: un quinto passa sempre
    {
      const mt = material(t.pl ? 0 : t.tp, this.eq(t, 'torso')?.t);
      this.snd(t, ranged ? bulletHit(mt) : `h_${strike(w?.t, m.tp)[1]}_${mt}`);
    }
    // scudo reattivo
    if (!ranged && t.reactive > 0) {
      const abs = Math.min(t.reactive, Math.ceil(dmg * 0.6));
      t.reactive -= abs;
      dmg = Math.max(1, dmg - abs);
      this.fx('short', { x: m.x, y: m.y, id: m.id });
      this.fx('shield', { x: t.x, y: t.y, id: t.id, q: 1 });
      this.damage(m, Math.max(1, Math.floor(abs / 3)), t, 'reactive');
      if (t.reactive <= 0) this.sys(t, 'Lo scudo reattivo si è esaurito.');
    }
    if (w && w.pt && w.pc > 0) {
      w.pc--;
      if (mv === 'infect') this.poisonMob(t, Math.min(4, w.pt + 1), m);
      else if (chance(0.5)) this.poisonMob(t, w.pt, m);
      if (w.pc <= 0) {
        w.pt = 0;
        this.sys(m, 'La tossina sulla lama è finita.');
      }
      this.itemChanged(w);
    }
    const T = MOBS[m.tp];
    if (!m.pl && T?.poison && chance(0.35)) this.poisonMob(t, T.poison, m);
    this.damage(t, dmg, m, ranged ? 'ranged' : 'melee');
    // chi colpisce con un’arma recupera un po’ di banda: è quella che paga le mosse
    if (m.pl && !echo && m.mana < m.maxMana) {
      m.mana = Math.min(m.maxMana, m.mana + ((w ? 1 : 0.4) * this.swingDelay(m)) / 1000);
      m.dSt = true;
    }
    if (W?.ammo === 'arrow' && !echo) this.spentArrow(t);
    if (mv && mv !== 'moving') this.moveHit(m, t, w, mv, dmg, ranged, r);
  },

  // per quanto si divide il danno di armi e pugni: metà fra giocatori, quasi intero sulle creature comuni.
  // Capi, operazioni, infestazioni, guarnigioni e simulacri sono tarati a parte e reggono di più
  temper(t, heavy) {
    const B = this.bal.hunt;
    if (t.pl) return B.player;
    if (t.boss || t.op || t.sw || t.turf || t.holo) return heavy ? B.toughTwo : B.toughOne;
    return heavy ? B.two : B.one;
  },
  damage(t, n, from, type = 'magic') {
    if (t.dead || t.gone) return;
    if ((t.invul || t.gm) && type !== 'guard') return;
    n = Math.max(1, Math.round(n));
    t.hits -= n;
    const F = this.owner(from);
    if (from) {
      t.dmgBy = t.dmgBy || {};
      t.dmgBy[F.id] = (t.dmgBy[F.id] || 0) + n;
      if (F.pl && F !== t) t.lastHitP = F.id;
    }
    const msg = { t: 'dmg', id: t.id, n };
    for (const s of this.sessions) if (s.mob && (s.mob === t || s.mob === F || t.owner === s.mob.id)) this.out(s, msg);
    if (t.para > this.now && type !== 'poison') {
      t.para = 0;
      this.mobChanged(t);
      t.dSt = true;
    }
    if (type !== 'poison' || chance(0.5)) this.disturb(t);
    if (type !== 'poison') {
      this.near(t.x, t.y, { t: 'an', id: t.id, a: n > t.maxHits * 0.2 ? 'hith' : 'hit' });
      if (t.bandage && t.pl) t.bandage.slips = (t.bandage.slips || 0) + 1;
    }
    this.endMed(t);
    this.hitsChanged(t);
    if (t.hits <= 0) this.kill(t, from);
  },
  heal(t, n) {
    if (t.dead) return;
    t.hits = Math.min(t.maxHits, t.hits + Math.round(n));
    this.hitsChanged(t);
  },
  paralyze(t, ms) {
    if (t.gm) return;
    t.para = this.now + ms;
    t.dSt = true;
    this.mobChanged(t);
    this.after(ms + 30, () => {
      if (!t.gone && this.now >= t.para) {
        this.mobChanged(t);
        t.dSt = true;
      }
    });
  },
  poisonMob(t, lv, from) {
    if (t.dead || t.gm || MOBS[t.tp]?.poison >= lv || MOBS[t.tp]?.undead || t.poison?.lv >= lv) return false;
    if (this.setOf(t) === 'chitina' && chance(0.5)) {
      this.sys(t, 'La chitina respinge la tossina.', '#7dff5a');
      return false;
    }
    const P = POISON[lv],
      p = (t.poison = { lv, n: P.n, from: from ? this.owner(from).id : 0 });
    t.dSt = true;
    this.mobChanged(t);
    this.over(t, '*ha un’aria malata*', '#7dff5a');
    this.sys(t, `Sei avvelenato da una tossina ${POISON_NAMES[lv]}!`, '#7dff5a');
    const beat = () => {
      if (t.poison !== p || t.dead || t.gone) return;
      const src = this.mobs.get(p.from) || t;
      this.damage(t, Math.min(26, Math.max(P.min, 1 + t.hits * P.sc)), src, 'poison');
      if (--p.n <= 0) this.curePoison(t);
      else this.after(P.iv, beat);
    };
    this.after(P.iv, beat);
    return true;
  },
  curePoison(t) {
    if (!t.poison) return;
    t.poison = null;
    t.dSt = true;
    this.mobChanged(t);
    this.sys(t, 'Il veleno ha smesso di agire.');
  },

  // --- Morte --------------------------------------------------------------------------------------
  kill(t, by) {
    const K = this.owner(by);
    t.hits = 0;
    t.poison = null;
    t.casting = null;
    this.near(t.x, t.y, { t: 'an', id: t.id, a: 'die' });
    this.snd(t, t.pl || t.human ? (t.female ? 'dieF' : 'dieM') : 'die_' + (MOBS[t.tp]?.snd || 'x'));
    if (t.pl) return this.playerDeath(t, K);
    if (t.summon) {
      this.fx('derez', { x: t.x, y: t.y });
      return this.deleteMob(t);
    }
    const T = MOBS[t.tp],
      c = this.item('corpse', {
        nm: `resti di ${this.nameOf(t).replace(/^(un[oa']?|uno|il|la) /, '')}`,
        cb: { b: this.bodyOf(t), q: this.mobPkt(t, t).q },
        d: t.d,
        tp: t.tp,
        carve: T.carve ? 1 : 0,
        ns: 1,
      });
    for (const l in t.equip) {
      const it = this.items.get(t.equip[l]);
      if (!it) continue;
      if (l === 'pack') {
        for (const id of [...it.items]) this.putIn(this.items.get(id), c);
        this.del(it);
      } else if (t.owner || chance(0.35)) {
        it.bl = 0;
        this.putIn(it, c);
      } else this.del(it);
    }
    if (!t.owner && !t.npc) this.fillLoot(t, c);
    this.ground(c, t.x, t.y);
    c.decay = this.now + 5 * 60000;
    if (t.master) {
      c.rights = 1;
    }
    if (t.npc && K && K.pl) {
      K.karma = Math.max(-32000, K.karma - 200);
      K.kills = (K.kills || 0) + 1;
      this.redCheck(K);
    }
    if (!t.owner && !t.npc)
      for (const [id, n] of Object.entries(t.dmgBy || {})) {
        const p = this.players.get(+id);
        if (p && this.sess(p) && n > t.maxHits * 0.1) this.award(p, T.fame, -T.karma);
      }
    if (t.owner) {
      const o = this.players.get(t.owner);
      if (o) this.sys(o, `Hai perso ${this.nameOf(t)}.`, '#ff5a7a');
    }
    if (t.spawn) t.spawn.alive.delete(t.id);
    if (t.npcDef) this.after(120000, () => this.spawnNpc(t.npcDef));
    this.removeMob(t);
  },
  award(p, fame, karma) {
    const f = Math.max(0, Math.floor((fame - p.fame) / 100)),
      k =
        karma > 0
          ? Math.max(0, Math.floor((karma - p.karma) / 100))
          : karma < 0
            ? Math.min(0, Math.floor((karma - p.karma) / 100))
            : 0;
    if (f) {
      p.fame = Math.min(32000, p.fame + f);
      this.sys(p, `Hai guadagnato ${f > 40 ? 'molta' : f > 10 ? 'della' : 'un po’ di'} fama.`, '#9aa4c8');
    }
    if (k) {
      p.karma = clamp(p.karma + k, -32000, 32000);
      this.sys(p, k > 0 ? 'Hai guadagnato del karma.' : 'Hai perso del karma.', '#9aa4c8');
    }
    p.dSt = true;
  },
  redCheck(m) {
    if (m.kills === this.cfg.murderLimit) this.sys(m, 'Ora sei un assassino. Il tuo nome brucia di rosso.', '#ff3355');
    this.mobChanged(m);
    m.dSt = true;
  },

  playerDeath(t, K) {
    this.dropHeld(t);
    this.cancelTrade(t);
    if (t.mount) this.dismount(t);
    const pk = this.mobPkt(t, t),
      corpse = this.item('corpse', {
        nm: `corpo di ${this.nameOf(t)}`,
        cb: { b: pk.b, q: pk.q },
        d: t.d,
        player: t.id,
        inn: this.noto({ id: -1, aggr: {} }, t) === NOTO.INNOCENT ? 1 : 0,
        vic: t.name,
      });
    const pack = this.pack(t);
    for (const l of Object.keys(t.equip)) {
      if (l === 'pack') continue;
      const it = this.items.get(t.equip[l]);
      if (!it) continue;
      if (it.bl) this.putIn(it, pack);
      else this.putIn(it, corpse);
    }
    for (const id of [...pack.items]) {
      const it = this.items.get(id);
      if (it && !it.bl) this.putIn(it, corpse, it.px, it.py, true);
    }
    this.ground(corpse, t.x, t.y);
    corpse.decay = this.now + 7 * 60000;
    t.dead = 1;
    t.war = 0;
    t.combatant = 0;
    t.hidden = 0;
    t.mods = [];
    t.reactive = 0;
    t.reflect = 0;
    t.arBonus = 0;
    t.para = 0;
    t.crim = 0;
    t.fake = null;
    t.fame = Math.floor(t.fame * 0.9);
    t.arCache = null;
    this.recalc(t);
    t.mana = 0;
    t.stam = t.maxStam;
    this.sys(t, 'Sei morto. Cerca un medico o una capsula di clonazione per tornare in vita.', '#ff5a7a');
    const s = this.sess(t);
    if (s) {
      s.tgt = null;
      this.out(s, { t: 'death' });
    }
    this.mobChanged(t);
    // omicidio: la vittima decide chi denunciare e può mettere una taglia
    const guilty = [];
    for (const [id, until] of Object.entries(t.murd || {})) {
      const p = this.players.get(+id);
      if (p && p !== t && until > this.now && (t.dmgBy?.[id] || 0) > 0) guilty.push(p);
    }
    t.murd = {};
    t.dmgBy = {};
    if (guilty.length && s)
      this.gump(
        t,
        {
          key: 'murder',
          ti: 'Denuncia omicidio',
          w: 380,
          el: [
            { k: 'p', x: 'Sei stato ucciso ingiustamente. Chi vuoi denunciare a CromiaSec?' },
            ...guilty.map((p) => ({ k: 'chk', id: 'm' + p.id, x: p.name, v: true })),
            {
              k: 'in',
              id: 'bounty',
              x: `Taglia sulla testa (dalla tua banca, disponibili ${this.bankCredits(t)})`,
              v: '0',
            },
            {
              k: 'btns',
              l: [
                ['ok', 'Denuncia'],
                ['no', 'Lascia perdere'],
              ],
            },
          ],
        },
        (b, v) => {
          if (b !== 'ok') return;
          let first = true;
          for (const p of guilty)
            if (v['m' + p.id]) {
              p.kills = (p.kills || 0) + 1;
              p.killAt = p.played;
              this.sys(p, `${t.name} ti ha denunciato per omicidio. Omicidi: ${p.kills}.`, '#ff3355');
              this.award(p, 0, -5000);
              this.redCheck(p);
              const n = Math.floor(+v.bounty || 0);
              if (first && n > 0) {
                if (this.payBank(t, n)) {
                  this.bounties[p.id] = { n: p.name, v: (this.bounties[p.id]?.v || 0) + n };
                  this.sys(t, `Taglia di ${n} crediti messa su ${p.name}.`);
                  this.sys(p, `C’è una taglia sulla tua testa: ${this.bounties[p.id].v} crediti.`, '#ff3355');
                } else this.sys(t, 'Non hai abbastanza crediti in banca per la taglia.');
                first = false;
              }
            }
        },
      );
    if (K && K.pl && K !== t && this.noto(t, K) === NOTO.ENEMY) {
      const g = this.guilds.get(K.guild);
      if (g) {
        g.kills = g.kills || {};
        g.kills[t.guild] = (g.kills[t.guild] || 0) + 1;
      }
    }
  },
  payBank(m, n) {
    const b = this.items.get(m.bank);
    return !!b && this.bankCredits(m) >= n && (this.consumeFrom(b, 'credit', n) || this.pay(m, n));
  },

  offerRes(t, by) {
    if (!t.dead || !this.sess(t) || this.now < (t.resAsk || 0)) return;
    t.resAsk = this.now + 4000;
    if (this.tileOcc(t)) return this.sys(t, 'C’è qualcuno qui: spostati per tornare in vita.');
    this.gump(
      t,
      {
        key: 'res',
        ti: 'Reboot',
        w: 320,
        el: [
          { k: 'p', x: `${by || 'Il sistema'} può ricostruire il tuo corpo. Vuoi tornare in vita?` },
          ...(this.isRed(t) && this.cfg.statLoss
            ? [{ k: 'p', x: 'Attenzione: da assassino perderai parte di abilità e caratteristiche.', c: '#ff5a7a' }]
            : []),
          {
            k: 'btns',
            l: [
              ['ok', 'Torna in vita'],
              ['no', 'Resta nella rete'],
            ],
          },
        ],
      },
      (b) => {
        if (b === 'ok') this.resurrect(t);
      },
    );
  },
  tileOcc(t) {
    return this.occupied(t, t.x, t.y);
  },
  resurrect(t) {
    if (!t.dead) return;
    t.dead = 0;
    t.hits = Math.max(10, Math.floor(t.maxHits * 0.1));
    t.stam = t.maxStam;
    t.mana = 0;
    t.arCache = null;
    if (!this.eq(t, 'over')) {
      const r = this.item('shroud', {});
      this.equip(t, r, true);
    }
    if (this.isRed(t) && this.cfg.statLoss) {
      for (const k of SKILL_IDS) if (t.skills[k] > 0) t.skills[k] = Math.round(t.skills[k] * 9) / 10;
      for (const k of ['str', 'dex', 'int']) t[k] = Math.max(10, Math.floor(t[k] * 0.95));
      const s = this.sess(t);
      if (s) SKILL_IDS.forEach((k) => s.dSk.add(k));
    }
    this.recalc(t);
    this.fx('res', { x: t.x, y: t.y });
    this.snd(t, 'res');
    this.mobChanged(t);
    const s = this.sess(t);
    if (s) {
      this.refreshView(s);
      this.out(s, { t: 'alive' });
    }
    this.sys(t, 'Sei di nuovo operativo.', '#5affc0');
  },

  // --- Ciclo del giocatore: rigenerazione, colpi, lanci --------------------------------------------------
  playerTick(m, s) {
    const n = this.now,
      dt = Math.min(1000, n - (m.lastTick || n));
    m.lastTick = n;
    m.played = (m.played || 0) + dt;
    if (!m.dead) {
      if (m.casting) this.castTick(m);
      if (m.combatant) this.trySwing(m);
      if (!m.poison && m.hits < m.maxHits) {
        m.rH = (m.rH || 0) + dt / (m.food > 5 ? 8000 : 13000);
        if (m.rH >= 1) {
          m.rH -= 1;
          m.hits++;
          this.hitsChanged(m);
        }
      }
      if (m.stam < m.maxStam) {
        const over = this.weight(m) > this.maxWeight(m);
        m.rS = (m.rS || 0) + dt / (over ? 9000 : m.food > 5 ? 2200 : 3500);
        if (m.rS >= 1) {
          m.rS -= 1;
          m.stam++;
          m.dSt = true;
        }
      }
      if (m.mana < m.maxMana) {
        m.rM = (m.rM || 0) + dt / this.manaMs(m);
        if (m.rM >= 1) {
          m.rM -= 1;
          m.mana++;
          m.dSt = true;
          if (chance(0.2)) this.check(m, 'meditation', 0, 100);
          if (m.mana >= m.maxMana && m.med) {
            this.endMed(m);
            this.sys(m, 'Sei in pace con la rete.');
          }
        }
      }
      if (n > (m.nextFood || 0)) {
        if (m.nextFood) {
          m.food = Math.max(0, m.food - 1);
          if (m.food === 4) this.sys(m, 'Hai fame.');
          if (m.food === 0) this.sys(m, 'Stai morendo di fame!', '#ff5a7a');
        }
        m.nextFood = n + 5 * 60000;
      }
      if (m.bandage && n >= m.bandage.at) this.bandageDone(m);
    } else if (n > (m.ghostT || 0)) {
      m.ghostT = n + 1500;
      for (const o of this.mobsNear(m.x, m.y, 4))
        if (o.vendor === 'healer' && (!this.isRed(m) || o.city === 4) && !this.isCrim(m)) {
          this.anim(o, 'cast');
          this.offerRes(m, o.name);
          break;
        }
    }
    // gli omicidi si estinguono con 8 ore di gioco ciascuno
    if (m.kills > 0 && m.played - (m.killAt || 0) > 8 * 3600000) {
      m.kills--;
      m.killAt = m.played;
      this.mobChanged(m);
      m.dSt = true;
    }
  },
  // quanto ci mette a tornare un punto di banda, in millisecondi
  manaMs(m) {
    const load = this.medLoad(m),
      iv = Math.max(1300, 7000 - (this.stat(m, 'int') + this.skill(m, 'meditation') * 3) * 13 * (1 - load));
    return m.med && load !== 1 ? iv / 2 : iv;
  },
  noisy(m) {
    for (const l in AR_SCALE) {
      const a = ITEMS[this.eq(m, l)?.t]?.ar;
      if (a && !a.med && !['kevlar', 'fibra'].includes(a.set)) return true;
    }
    return false;
  },
  // 0 niente intralcio, 0.5 fibra, 1 pesante
  medLoad(m) {
    let r = 0;
    for (const l in AR_SCALE) {
      const a = ITEMS[this.eq(m, l)?.t]?.ar;
      if (a && !a.med) r = Math.max(r, a.set === 'fibra' ? 0.5 : 1);
    }
    return r;
  },
  heavyArmor(m) {
    for (const l in AR_SCALE) {
      const it = this.eq(m, l);
      if (it && ITEMS[it.t].ar && !ITEMS[it.t].ar.med) return true;
    }
    return false;
  },
};
export default (W) => Object.assign(W.prototype, M);
