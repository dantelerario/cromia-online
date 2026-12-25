// Simulatore di scontri con il motore vero: un personaggio appena creato, con la dotazione che riceve davvero,
// giocato come farebbe una persona: si avvicina, insegue chi si ritira, si benda, lancia programmi.
import { DX, DY, dist, dirTo } from '../public/shared/const.js';
import { ITEMS, REAGENTS } from '../public/shared/items.js';
import { SPELLS, SPELL_IDS } from '../public/shared/spells.js';
import { Bot } from './helpers.js';

const median = (l) => (l.length ? [...l].sort((a, b) => a - b)[l.length >> 1] : 0);
let seq = 0;
const NAME = 'abcdefghijklmnopqrstuvwxyz',
  name = (p) => {
    let n = ++seq,
      s = '';
    while (n) {
      s += NAME[n % 26];
      n = Math.floor(n / 26);
    }
    return `Sim${p} ${s}q`;
  };

export function recruit(w, prof, P) {
  const b = new Bot(w, name(prof[0]), { acct: `sim${seq}`, prof, skills: P.s, st: [P.str, P.dex, P.int] });
  // chi ha l'arma nello zaino la impugna, come farebbe chiunque prima di uscire
  // il cyberdeck vuole le mani libere
  if (!w.weapon(b.m) && !w.find(b.m, 'deck')) {
    const it = [...w.deep(w.pack(b.m))].find((i) => ITEMS[i.t].wp && ITEMS[i.t].hp);
    if (it) w.equip(b.m, it);
  }
  return b;
}
const heal = (w, b) => {
  const m = b.m;
  if (m.bandage || m.hits > m.maxHits * 0.6 || !w.find(m, 'medikit')) return;
  b.tgt = null;
  b.send({ t: 'usetype', i: 'medikit' });
  b.target({ mob: m.id });
};
// un passo verso il bersaglio, se la cadenza lo permette
const chase = (w, b, o) => {
  const m = b.m;
  if (w.now < (m.nextStep || 0) || m.casting) return;
  let d = dirTo(m.x, m.y, o.x, o.y);
  for (const k of [0, 1, 7, 2, 6]) {
    const q = (d + k) & 7;
    if (w.passable(m, m.x, m.y, q) && !w.occupied(m, m.x + DX[q], m.y + DY[q])) {
      d = q;
      break;
    }
  }
  b.send({ t: 'walk', d, r: 1, s: 1 });
};
const cast = (w, b, o) => {
  const m = b.m,
    deck = w.find(m, 'deck');
  if (!deck || m.casting || w.now < (m.nextCast || 0)) return;
  const can = (k) => deck.sp.includes(k) && m.mana >= SPELLS[k].mana,
    hurt = m.hits < m.maxHits * 0.5 && can('heal'),
    k = hurt ? 'heal' : ['fireball', 'harm', 'arrow'].find(can);
  if (!k) return false;
  if (b.want) return true;
  b.want = [k, hurt ? m : o];
  b.tgt = null;
  b.send({ t: 'cast', sp: k });
  return true;
};
export function duel(w, b, tp, { x, y, from = 7, max = 90000 } = {}) {
  const m = b.m;
  if (m.dead) w.resurrect(m);
  for (const o of [...w.mobsNear(x, y, 40)]) if (!o.pl) w.removeMob(o);
  for (const i of [...w.itemsNear(x, y, 40)]) w.del(i);
  Object.assign(m, { poison: null, para: 0, bandage: null, combatant: 0, war: 0, casting: null, food: 20, hidden: 0 });
  b.want = b.seen = null;
  b.at(x, y);
  w.recalc(m);
  m.hits = m.maxHits;
  m.mana = m.maxMana;
  m.stam = m.maxStam;
  const o = w.spawnMob(tp, x + from, y);
  w.active.add(o.id);
  b.send({ t: 'atk', id: o.id });
  const t0 = w.now,
    caster = !w.weapon(m) || (m.skills.hacking || 0) > 30;
  while (w.now - t0 < max && !m.dead && !o.dead && !o.gone) {
    w.flush(b.s);
    if (b.want && b.tgt) {
      // una persona ci mette un attimo a scegliere il bersaglio
      b.seen = b.seen || w.now;
      if (w.now - b.seen >= 300) {
        b.target({ mob: b.want[1].id });
        b.want = b.seen = null;
      }
    } else if (b.want && !m.casting && w.now - t0 > 0 && !b.tgt && (b.wantT = (b.wantT || 0) + 1) > 30) {
      b.want = null; // il lancio è fallito: si riprova
      b.wantT = 0;
    }
    if (!m.combatant) b.send({ t: 'atk', id: o.id });
    heal(w, b);
    const busy = caster && w.find(m, 'deck') ? cast(w, b, o) : false,
      r = w.range(m);
    // a distanza di programma ci si ferma; senza banda, o con un'arma, si va addosso
    if (busy || (caster && w.find(m, 'deck') && m.mana >= 4)) {
      if (dist(m, o) > 9) chase(w, b, o);
    } else if (dist(m, o) > r || !w.sees(m, o)) chase(w, b, o);
    w.run(50);
  }
  const r = { win: !m.dead && (o.dead || o.gone || o.hits <= 0), ms: w.now - t0, hp: Math.max(0, m.hits) / m.maxHits };
  if (!o.gone) w.removeMob(o);
  return r;
}
// n scontri con n personaggi nuovi: si misura chi comincia, non chi ha già imparato
export function trial(w, prof, P, tp, n, at) {
  const L = [];
  for (let i = 0; i < n; i++) {
    const b = recruit(w, prof, P);
    L.push(duel(w, b, tp, at));
    w.disconnect(b.s);
    w.players.delete(b.m.id);
    if (w.mobs.has(b.m.id)) w.removeMob(b.m);
  }
  const W = L.filter((q) => q.win);
  return {
    win: W.length / n,
    sec: Math.round(median(W.map((q) => q.ms)) / 100) / 10,
    hp: Math.round(median(W.map((q) => q.hp)) * 100),
    span: W.length ? [Math.min(...W.map((q) => q.ms)) / 1000, Math.max(...W.map((q) => q.ms)) / 1000] : [],
  };
}

// --- Ritmo di crescita -----------------------------------------------------------------------------------------
// Misura quanti punti l'ora dà il combattimento continuo a un certo livello, contro un avversario alla pari e con la vita
// sempre piena. L'abilità resta ferma al livello provato e boost accorcia l'attesa quando la crescita è lenta.
export function growth(w, b, skill, v, { x, y, weapon, minutes = 20 }) {
  const m = b.m,
    boost = v < 70 ? 1 : v < 90 ? 6 : 25;
  for (const o of [...w.mobsNear(x, y, 40)]) if (!o.pl) w.removeMob(o);
  for (const l of ['rh', 'lh']) if (w.eq(m, l)) w.del(w.eq(m, l));
  const deck = w.find(m, 'deck');
  if (skill === 'hacking' && !deck) w.give(m, 'deck', 1, { sp: [...SPELL_IDS] });
  if (weapon) w.equip(m, w.item(weapon), true);
  // caratteristiche e abilità di contorno di chi è arrivato a quel livello
  const st = Math.min(100, 30 + v * 0.7);
  Object.assign(m, {
    str: Math.max(45, st),
    dex: st,
    int: skill === 'hacking' ? st : 25,
    slock: { str: 2, dex: 2, int: 2 },
  });
  for (const k in m.skills) m.skills[k] = 0;
  for (const k of ['tactics', 'anatomy', 'meditation', 'evalint', 'wrestling']) {
    m.skills[k] = v;
    m.locks[k] = 2;
  }
  m.skills[skill] = v;
  m.locks[skill] = 0;
  w.recalc(m);
  b.at(x, y);
  const o = w.spawnMob('zombie', x + 1, y, { str: 50 });
  Object.assign(o.skills, { wrestling: Math.min(100, v), resist: Math.min(100, v) });
  const old = w.cfg.skillGain;
  w.cfg.skillGain = old * boost;
  const t0 = w.now;
  let got = 0;
  m.mana = m.maxMana;
  while (w.now - t0 < minutes * 60000) {
    w.flush(b.s);
    o.maxHits = o.hits = 1e6;
    m.hits = m.maxHits;
    m.stam = m.maxStam;
    m.food = 20;
    if (m.skills[skill] > v) {
      got += m.skills[skill] - v;
      m.skills[skill] = v;
    }
    if (skill === 'hacking') {
      b.log.length = 0;
      for (const g of REAGENTS) if (w.count(m, g) < 20) w.give(m, g, 200);
      if (b.tgt) b.target({ mob: o.id });
      else if (!m.casting && w.now >= (m.nextCast || 0)) {
        const best = SPELL_NUKES.filter(([k, c]) => v > (100 / 7) * (c - 1) - 8 && m.mana >= SPELLS[k].mana).at(-1);
        // si lancia quando c'è banda per il programma migliore, altrimenti ci si ricarica
        const top = SPELL_NUKES.filter(([, c]) => v > (100 / 7) * (c - 1) - 8).at(-1);
        if (best && best === top) b.send({ t: 'cast', sp: best[0] });
        else if (!m.med && w.now > (m.nextSkill || 0)) b.send({ t: 'skill', k: 'meditation' });
      }
      o.combatant = 0;
      o.calm = w.now + 5000;
      o.x === x + 1 || w.teleport(o, x + 1, y);
    } else if (m.combatant !== o.id) b.send({ t: 'atk', id: o.id });
    if (skill === 'guns' && !w.find(m, ITEMS[weapon].wp.ammo)) w.give(m, ITEMS[weapon].wp.ammo, 500);
    w.run(100);
  }
  w.cfg.skillGain = old;
  w.removeMob(o);
  return got / boost / (minutes / 60);
}
const SPELL_NUKES = [
  ['arrow', 1],
  ['harm', 2],
  ['fireball', 3],
  ['lightning', 4],
  ['ebolt', 6],
  ['flame', 7],
];
// ore di combattimento continuo per arrivare a 70, 90 e 100 partendo da 45
export function journey(w, b, skill, o) {
  const P = [45, 55, 65, 75, 85, 92.5, 97.5].map((v) => [v, growth(w, b, skill, v, o)]),
    rate = (v) => {
      let i = 1;
      while (i < P.length - 1 && v > P[i][0]) i++;
      const [a, x] = P[i - 1],
        [c, y] = P[i];
      return x * (y / x) ** ((v - a) / (c - a));
    };
  let t = 0;
  const out = {};
  for (let v = 45; v < 100; v += 0.5) {
    t += 0.5 / Math.max(0.01, rate(v + 0.25));
    if ([69.5, 89.5, 99.5].includes(v)) out[v + 0.5] = Math.round(t * 100) / 100;
  }
  return { ...out, P: P.map(([v, r]) => `${v}: ${r.toFixed(1)}/h`).join(' ') };
}
