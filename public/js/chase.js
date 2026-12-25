// Avvicinamento: chi attacca un bersaglio fuori portata lo raggiunge da solo, aggirando gli ostacoli. Qualsiasi movimento a mano lo ferma.
import { DX, DY, MAP_W, cheb } from '../shared/const.js';
import { ITEMS } from '../shared/items.js';
import { vehOf } from './drive.js';

const key = (x, y) => y * MAP_W + x,
  FAR = 24, // quanto ci si può allontanare dal punto di partenza cercando una strada
  LIMIT = 2600;

export const CHASE = {
  weaponInHand() {
    for (const q of this.me.q || []) if (ITEMS[q[1]]?.wp) return ITEMS[q[1]].wp;
    return null;
  },
  // chi vive di programmi e non ha un'arma in mano non va a farsi picchiare
  castsOnly() {
    const s = (k) => this.skills[k]?.[0] || 0;
    return !this.weaponInHand() && s('hacking') >= 30 && s('hacking') > s('wrestling');
  },
  engage(id) {
    const t = this.mobs.get(id);
    this.chase = 0;
    this.chP = null;
    this.chF = 0;
    if (!t || !this.me || vehOf(this.me) || this.me.rd || this.st?.dead) return;
    const near = this.inReach(t);
    if (this.castsOnly()) {
      if (!near && !this.told) {
        this.told = 1;
        this.sys(
          'Senza un’arma in mano tieni le distanze: lancia un programma e colpisci l’ultimo bersaglio.',
          '#7de8ff',
        );
      }
      return;
    }
    if (this.opt.approach) this.chase = id;
    else if (!near) this.sys('È fuori portata: avvicinati.', '#ffb03a');
  },
  shutDoors() {
    const S = new Set();
    for (const it of this.items.values()) if (it.i === 'door' && !it.o) S.add(key(it.x, it.y));
    return S;
  },
  inReach(t, doors) {
    const r = this.weaponInHand()?.range || 1,
      a = this.me;
    if (cheb(a.x, a.y, t.x, t.y) > r) return false;
    const D = doors || this.shutDoors();
    return this.map.los(a.x, a.y, t.x, t.y, (x, y) => D.has(key(x, y)));
  },
  // il prossimo passo verso il bersaglio, o niente se si è già a tiro
  chaseWish(now) {
    const t = this.mobs.get(this.chase),
      me = this.me;
    if (!t || !this.st?.war || this.st.dead || vehOf(me)) {
      this.chase = 0;
      return null;
    }
    if (this.inReach(t)) {
      this.chP = null;
      this.chF = 0;
      return null;
    }
    let P = this.chP;
    const d = cheb(me.x, me.y, t.x, t.y);
    if (!P || P.i >= P.l.length || P.x !== me.x || P.y !== me.y || cheb(P.tx, P.ty, t.x, t.y) > (d > 6 ? 2 : 0)) {
      if (now < (this.chT || 0)) return null;
      this.chT = now + 180;
      P = this.chP = this.route(t);
      if (!P) {
        // una porta che si apre o qualcuno che si sposta: si riprova un paio di volte prima di arrendersi
        this.chT = now + 500;
        if (++this.chF >= 3) {
          this.chase = 0;
          this.sfx('ui_no');
          this.sys(
            `Non riesci a raggiungere ${t.n}: ${(this.weaponInHand()?.range || 1) > 1 ? 'non c’è un punto da cui tirare' : 'la strada è bloccata'}.`,
            '#ffb03a',
          );
        }
        return null;
      }
      this.chF = 0;
    }
    return { d: P.l[P.i], run: true, ch: 1 };
  },
  // il passo è andato come previsto? Altrimenti la strada si ricalcola
  chased(d) {
    const P = this.chP;
    if (!P) return;
    if (P.l[P.i] !== d) {
      this.chP = null;
      return;
    }
    P.i++;
    P.x = this.me.x;
    P.y = this.me.y;
  },
  // cammino minimo fino al primo punto da cui il bersaglio è a tiro
  route(t) {
    const me = this.me,
      r = this.weaponInHand()?.range || 1,
      doors = this.shutDoors(),
      solid = new Set(),
      busy = new Set();
    for (const it of this.items.values()) {
      const T = ITEMS[it.i];
      if (T.blk && it.i !== 'door') solid.add(key(it.x, it.y));
      if (it.fc === 'wall' || it.fc === 'energy') solid.add(key(it.x, it.y));
      if (it.i === 'door' && !it.o && (it.hs || !this.opt.autodoor)) solid.add(key(it.x, it.y));
    }
    for (const m of this.mobs.values()) if (m !== me && !m.b.ghost) busy.add(key(m.x, m.y));
    const free = (x, y) => !this.map.blocked(x, y) && !solid.has(key(x, y)) && !this.vehTile(x, y),
      goal = (x, y) => cheb(x, y, t.x, t.y) <= r && this.map.los(x, y, t.x, t.y, (a, b) => doors.has(key(a, b))),
      est = (x, y) => Math.max(0, cheb(x, y, t.x, t.y) - r);
    // coda a gradini: i costi sono piccoli interi
    const Q = [],
      push = (c, v) => (Q[c] || (Q[c] = [])).push(v),
      from = new Map([[key(me.x, me.y), -1]]),
      cost = new Map([[key(me.x, me.y), 0]]);
    push(est(me.x, me.y) * 4, [me.x, me.y, 0]);
    for (let f = 0, n = 0; f < Q.length && n < LIMIT; f++)
      while (Q[f]?.length && n < LIMIT) {
        const [x, y, g] = Q[f].pop(),
          k0 = key(x, y);
        if (g > cost.get(k0)) continue;
        n++;
        if (goal(x, y) && !(busy.has(k0) && k0 !== key(me.x, me.y))) {
          const l = [];
          for (let a = x, b = y; ;) {
            const d = from.get(key(a, b));
            if (d < 0) break;
            l.unshift(d);
            a -= DX[d];
            b -= DY[d];
          }
          return { l, i: 0, x: me.x, y: me.y, tx: t.x, ty: t.y };
        }
        for (let d = 0; d < 8; d++) {
          const a = x + DX[d],
            b = y + DY[d],
            k = key(a, b);
          if (!free(a, b) || cheb(a, b, me.x, me.y) > FAR) continue;
          // in diagonale non si tagliano gli spigoli, e una porta si passa dritti
          if (d & 1 && (!free(x + DX[d], y) || !free(x, y + DY[d]) || doors.has(k) || doors.has(k0))) continue;
          if (d & 1 && (doors.has(key(a, y)) || doors.has(key(x, b)))) continue;
          const c = g + 4 + (d & 1) + (busy.has(k) ? 24 : 0) + (doors.has(k) ? 6 : 0);
          if (c >= (cost.get(k) ?? 1e9)) continue;
          cost.set(k, c);
          from.set(k, d);
          push(c + est(a, b) * 4, [a, b, c]);
        }
      }
    return null;
  },
};
