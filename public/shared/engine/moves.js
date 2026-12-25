// Mosse speciali delle armi: si armano, si pagano in banda quando il colpo va a segno.
import { dist, rnd, clamp } from '../const.js';
import { ITEMS } from '../items.js';
import { MOVES, WMOVES, MOVE_REQ, moveCost } from '../moves.js';

const M = {
  movesOf(m) {
    const w = this.weapon(m);
    return w ? WMOVES[w.t] || null : WMOVES.fists;
  },
  // 0 o 1: arma o disarma la mossa. Avvisa se manca abilità, non se manca banda: quella può arrivare
  armMove(m, i) {
    const L = this.movesOf(m),
      id = L?.[i];
    if (m.dead) return;
    if (!id) return this.sys(m, 'Con quello che hai in mano non ci sono mosse speciali.');
    if (m.mv === id) {
      m.mv = null;
      m.dSt = true;
      return;
    }
    const sk = this.fightSkill(m),
      need = MOVE_REQ[i];
    if (this.skill(m, sk) < need || this.skill(m, 'tactics') < need)
      return this.sys(m, `Per ${MOVES[id].n} servono ${need} con quest’arma e ${need} in Tattica.`);
    m.mv = id;
    m.dSt = true;
    const c = moveCost(id, this.skill(m, 'armslore'));
    if (m.mana < c) this.sys(m, `${MOVES[id].n}: serve ${c} di banda, la mossa resta pronta.`, '#ffb03a');
  },
  // al momento del colpo: la mossa pronta, se si può pagare
  takeMove(m, w, run) {
    const id = m.mv,
      L = this.movesOf(m),
      i = L ? L.indexOf(id) : -1;
    if (id === 'moving' && !run) return null;
    if (!id || i < 0 || this.skill(m, this.fightSkill(m)) < MOVE_REQ[i]) {
      if (id) {
        m.mv = null;
        m.dSt = true;
      }
      return null;
    }
    const c = moveCost(id, this.skill(m, 'armslore'));
    if (m.mana < c) return null;
    if (id === 'infect' && !(w?.pt && w.pc > 0)) {
      this.sys(m, 'La lama non è avvelenata.');
      m.mv = null;
      m.dSt = true;
      return null;
    }
    m.mana -= c;
    m.mv = null;
    m.dSt = true;
    this.check(m, 'armslore', 0, 120);
    return id;
  },
  bleed(t, n, from) {
    if (t.dead || t.gm) return;
    const p = (t.bled = { k: 5, n: Math.max(1, Math.round(n)), from: from.id });
    this.over(t, '*sanguina*', '#ff5a7a');
    t.dSt = true;
    const beat = () => {
      if (t.bled !== p || t.dead || t.gone) return;
      this.damage(t, p.n, this.mobs.get(p.from) || t, 'poison');
      this.fx('drip', { x: t.x, y: t.y, id: t.id });
      if (--p.k > 0) this.after(2000, beat);
      else {
        t.bled = null;
        t.dSt = true;
      }
    };
    this.after(2000, beat);
  },
  // effetti dopo il danno. d: danno arrivato
  moveHit(m, t, w, id, d, ranged, r) {
    const V = MOVES[id];
    this.over(t, `*${V.n.toLowerCase()}*`, '#' + V.c.toString(16).padStart(6, '0'));
    this.fx('spark', { x: t.x, y: t.y });
    this.snd(t, 'move', 12);
    if (t.pl) this.sys(t, `${this.nameOf(m)}: ${V.n}.`, '#ff8aa0');
    if (id === 'whirl') {
      let n = 0;
      const c = ranged ? t : m,
        R = ranged ? 2 : 1;
      for (const o of [...this.mobsNear(c.x, c.y, R)]) {
        if (
          o === m ||
          o === t ||
          o.dead ||
          o.gone ||
          n >= 4 ||
          !this.canSee(m, o) ||
          o.vendor ||
          o.invul ||
          o.owner === m.id ||
          (m.owner && o.id === m.owner)
        )
          continue;
        if (m.pl ? o.npc || (this.noto(m, o) === 1 && !o.combatant) : !o.pl && !o.owner) continue;
        if (!this.harmful(m, o, true)) continue;
        n++;
        this.damage(o, Math.max(1, d * (ranged ? 0.6 : 0.8)), m, ranged ? 'ranged' : 'melee');
      }
    }
    if (id === 'double')
      this.after(180, () => {
        if (!t.dead && !t.gone && !m.dead) {
          this.near(m.x, m.y, { t: 'an', id: m.id, a: ranged ? 'shoot' : 'atk', d: m.d });
          this.land(m, t, w, ranged, r, 1);
        }
      });
    if (t.dead || t.gone) return;
    if (id === 'bleed') this.bleed(t, clamp(d * 0.16, 1, 9), m);
    else if (id === 'crush') {
      t.stam = Math.max(0, t.stam - rnd(8, 14));
      t.dSt = true;
    } else if (id === 'conc') {
      this.addMod(t, 'conc', 'int', -Math.floor((t.int || 0) / 2), 20000);
      t.mana = Math.max(0, t.mana - rnd(10, 18));
      t.dSt = true;
      this.disturb(t);
    } else if (id === 'mortal') {
      t.mort = this.now + (t.pl ? 6000 : 10000);
      t.dSt = true;
      this.sys(t, 'Una ferita profonda: per qualche secondo nessuna cura funziona.', '#ff5a7a');
      this.after((t.pl ? 6000 : 10000) + 20, () => {
        t.dSt = true;
      });
    } else if (id === 'disarm') this.disarm(m, t);
    else if (id === 'dismount') this.knockOff(m, t);
    else if (id === 'para') {
      if (this.now < (t.paraIm || 0)) this.sys(m, 'Il bersaglio ha ancora i nervi schermati.');
      else {
        t.paraIm = this.now + 12000;
        this.paralyze(t, t.pl ? 3000 : 5000);
        this.disturb(t);
      }
    } else if (id === 'shadow' && m.pl && this.skill(m, 'hiding') >= 60) {
      m.war = 0;
      m.combatant = 0;
      m.hidden = 1;
      m.stealth = Math.floor(this.skill(m, 'stealth') / 12);
      this.fx('cloak', { x: m.x, y: m.y, id: m.id });
      this.snd(m, 'cloak', 5);
      this.mobChanged(m);
      m.dSt = true;
      for (const o of this.mobsNear(m.x, m.y, 12)) if (o.combatant === m.id) o.combatant = 0;
    }
  },
  disarm(m, t) {
    if (!t.pl) {
      t.weakT = this.now + 5000;
      return;
    }
    if (this.now < (t.armIm || 0)) return this.sys(m, 'Stavolta tiene stretta la presa.');
    const L = ['rh', 'lh'].map((l) => this.eq(t, l)).filter((i) => i && (ITEMS[i.t].wp || i.t === 'deck'));
    if (!L.length) return this.sys(m, 'Non ha niente in mano.');
    t.noArm = this.now + 3000;
    t.armIm = this.now + 13000;
    for (const i of L) this.giveItem(t, i);
    this.lookChanged(t);
    this.snd(t, 'break', 8);
    this.sys(t, 'Ti hanno disarmato!', '#ff5a7a');
  },
  knockOff(m, t) {
    if (this.setOf(t) === 'esoscheletro') return this.sys(m, 'L’esoscheletro lo tiene in piedi.');
    const car = t.pl && this.inCab?.(t);
    if (t.mount && !car) {
      this.dismount(t, { force: 1 });
      t.noMount = this.now + 8000;
      this.paralyze(t, 800);
      this.sys(t, 'Finisci a terra!', '#ff5a7a');
    } else {
      t.stam = Math.max(0, t.stam - rnd(15, 25));
      t.dSt = true;
    }
  },
};
export default (W) => {
  Object.assign(W.prototype, M);
  const P = W.prototype,
    { heal, equip, statPkt, bandageDone } = P;
  P.heal = function hl(t, n) {
    if (this.now < (t.mort || 0)) return this.sys(t, 'La ferita non si chiude.');
    heal.call(this, t, n);
  };
  P.equip = function eq(m, it, quiet) {
    if (m.pl && this.now < (m.noArm || 0) && (ITEMS[it.t].wp || it.t === 'deck') && !quiet) {
      this.sys(m, 'Ti tremano ancora le mani.');
      return false;
    }
    const ok = equip.call(this, m, it, quiet);
    if (ok && m.mv && ITEMS[it.t].ly !== 'pack') {
      if (!this.movesOf(m)?.includes(m.mv)) m.mv = null;
    }
    return ok;
  };
  P.bandageDone = function bd(m) {
    const b = m.bandage,
      t = b && this.mobs.get(b.t);
    bandageDone.call(this, m);
    if (t?.bled && dist(m, t) <= 1 && !t.dead) {
      t.bled = null;
      t.dSt = true;
      this.sys(t, 'L’emorragia si ferma.', '#5affc0');
    }
  };
  P.statPkt = function sp(m) {
    const p = statPkt.call(this, m),
      L = this.movesOf(m),
      lo = this.skill(m, 'armslore');
    if (L) {
      const v = Math.min(this.skill(m, this.fightSkill(m)), this.skill(m, 'tactics'));
      p.mv = L.map((id, i) => [id, moveCost(id, lo), v >= MOVE_REQ[i] ? (m.mv === id ? 2 : 1) : 0]);
    }
    return p;
  };
};
