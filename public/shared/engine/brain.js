// Il cervello delle creature: gruppi che si chiamano, accerchiano, si riparano, si ritirano e tornano; rumori che attirano; passeggiate con una meta.
import { MAP_W, DX, DY, dist, cheb, rnd, chance, pick, dirTo } from '../const.js';
import { MOBS } from '../mobs.js';
import { SPELLS } from '../spells.js';

const key = (x, y) => y * MAP_W + x,
  OF = {};
// chi sta con chi: si avvisano, si spalleggiano, si curano
const CLANS = {
  raz: 'thug gunner runner runnerlord orc orccap orcmage',
  fogna: 'ratman lizard',
  cavi: 'zombie skeleton headless ghoul',
  omega: 'eye elderi turretbot sentinel lich lichlord',
  branco: 'wolf',
  sciame: 'hivedrone hivewar hivequeen',
  serpi: 'naga nagamage',
  abissi: 'seaserpent deepserpent',
};
for (const k in CLANS) for (const t of CLANS[k].split(' ')) OF[t] = k;
export const clanOf = (tp) => OF[tp] || tp;
// chi ragiona: arretra se ferito, cerca riparo, gira attorno al bersaglio
const SMART = new Set(
    'thug gunner runner runnerlord predator orc orccap orcmage ratman lizard gargoyle sdaemon turretbot ordtroop chatroop naga nagamage harpy'.split(
      ' ',
    ),
  ),
  TALKS = new Set(
    'thug gunner runner runnerlord predator orc orccap orcmage ratman lizard ordtroop chatroop'.split(' '),
  );
const CALL = ['Qui! Ce n’è uno qui!', 'Addosso!', 'Circondatelo!', 'Compagnia!', 'Prendetelo!'],
  FLEE = ['Ritirata!', 'Copritemi!', 'Sto perdendo olio… cioè, sangue!', 'Mi serve una mano!'],
  LOST = ['Dov’è finito?', 'Era qui un attimo fa.', 'Esci fuori!', 'Non può essere lontano.'],
  BACK = ['Eccolo, è lui!', 'Lui! Fatelo a pezzi!'],
  HEAR = ['Hai sentito?', 'Che è stato?', 'Vado a vedere.'];

const M = {
  // --- Dove andare -------------------------------------------------------------------------------------------------
  // porta chiusa che una persona può aprire (quelle delle case dei giocatori no)
  doorAt(x, y) {
    if (!this.blkTiles.has(key(x, y))) return null;
    for (const it of this.itemsNear(x, y, 0)) if (it.t === 'door' && !it.o && !it.hs) return it;
    return null;
  },
  mpass(m, x, y, d) {
    if (this.passable(m, x, y, d)) return true;
    return !!(m.human && !(d & 1) && this.doorAt(x + DX[d], y + DY[d]));
  },
  // cammino minimo con una coda a mucchio: regge anche tragitti di qualche isolato
  findPath(m, tx, ty, near = 1, limit = 900) {
    const H = [],
      push = (e) => {
        let i = H.push(e) - 1;
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (H[p][0] <= e[0]) break;
          H[i] = H[p];
          i = p;
        }
        H[i] = e;
      },
      pop = () => {
        const t = H[0],
          l = H.pop(),
          n = H.length;
        if (n) {
          let i = 0;
          for (;;) {
            let c = i * 2 + 1;
            if (c >= n) break;
            if (c + 1 < n && H[c + 1][0] < H[c][0]) c++;
            if (l[0] <= H[c][0]) break;
            H[i] = H[c];
            i = c;
          }
          H[i] = l;
        }
        return t;
      };
    const from = new Map([[key(m.x, m.y), -1]]),
      cost = new Map([[key(m.x, m.y), 0]]),
      est = (x, y) => {
        const a = Math.abs(x - tx),
          b = Math.abs(y - ty);
        return Math.max(a, b) + Math.min(a, b) * 0.42;
      };
    push([est(m.x, m.y), 0, m.x, m.y]);
    let n = 0;
    while (H.length && n++ < limit) {
      const [, g, x, y] = pop();
      if (g > (cost.get(key(x, y)) ?? 1e9) + 1e-6) continue;
      if (cheb(x, y, tx, ty) <= near) {
        const p = [];
        let cx = x,
          cy = y;
        for (;;) {
          const d = from.get(key(cx, cy));
          if (d < 0) break;
          p.unshift(d);
          cx -= DX[d];
          cy -= DY[d];
        }
        return p;
      }
      for (let d = 0; d < 8; d++) {
        if (!this.mpass(m, x, y, d) || this.lawBlock({ x, y, owner: m.owner, npc: m.npc }, d)) continue;
        const nx = x + DX[d],
          ny = y + DY[d],
          k = key(nx, ny),
          c = g + (d & 1 ? 1.42 : 1);
        if (c >= (cost.get(k) ?? 1e9) || (cheb(nx, ny, m.x, m.y) < 6 && this.occupied(m, nx, ny))) continue;
        cost.set(k, c);
        from.set(k, d);
        push([c + est(nx, ny), c, nx, ny]);
      }
    }
    return null;
  },
  mstep(m, d) {
    if (MOBS[m.tp].still) return false;
    if (!(d & 1) && m.human) {
      const it = this.doorAt(m.x + DX[d], m.y + DY[d]);
      if (it) {
        this.useDoor(m, it);
        m.nextMove = this.now + 420;
        m.d = d;
        return true;
      }
    }
    return (
      this.passable(m, m.x, m.y, d) &&
      !this.occupied(m, m.x + DX[d], m.y + DY[d]) &&
      !this.lawBlock(m, d) &&
      this.step(m, d, (m.pace || 400) < 300)
    );
  },
  // passeggiata: si sceglie un punto, ci si va con calma, ci si ferma un po'
  wander(m, r = 10) {
    const n = this.now,
      G = m.goal;
    if (G) {
      if (n > m.goalT || cheb(m.x, m.y, G[0], G[1]) === 0) {
        m.goal = null;
        m.nextMove = n + rnd(1600, 7500);
        return;
      }
      m.pace = m.walk || (m.walk = rnd(430, 620));
      m.nextMove = n + m.pace;
      const x = m.x,
        y = m.y;
      this.toward(m, G[0], G[1], 0);
      if (m.x === x && m.y === y && ++m.goalF > 3) {
        m.goal = null;
        m.nextMove = n + rnd(800, 3000);
      }
      return;
    }
    m.nextMove = n + rnd(700, 2600);
    if (chance(0.3)) return;
    const h = m.home || [m.x, m.y],
      q = Math.min(r, 7),
      b = this.map.b(m.x, m.y),
      far = cheb(m.x, m.y, h[0], h[1]) > r;
    for (let k = 0; k < 6; k++) {
      const x = far ? h[0] + rnd(-2, 2) : m.x + rnd(-q, q),
        y = far ? h[1] + rnd(-2, 2) : m.y + rnd(-q, q);
      if (
        (!far && cheb(x, y, h[0], h[1]) > r) ||
        (x === m.x && y === m.y) ||
        this.tileBlocked(x, y) ||
        this.map.b(x, y) !== b ||
        this.map.houseAt(x, y)
      )
        continue;
      m.goal = [x, y];
      m.goalF = 0;
      m.goalT = n + 14000;
      m.nextMove = n;
      return;
    }
  },
  // il posto migliore attorno al bersaglio: uno a testa, così nessuno resta in fila
  slot(m, t) {
    const used = new Set();
    for (const o of this.mobsNear(t.x, t.y, 5))
      if (o !== m && o.combatant === t.id && o.slotOf === t.id && this.now < o.slotT) used.add(o.slotK);
    let b = -1,
      bv = 99;
    for (let k = 0; k < 8; k++) {
      const x = t.x + DX[k],
        y = t.y + DY[k];
      if (this.tileBlocked(x, y) || this.lawBlock({ x: t.x, y: t.y, owner: 1 }, k)) continue;
      const o = this.occupied(m, x, y);
      const v =
        cheb(m.x, m.y, x, y) +
        (o ? 6 : 0) +
        (used.has(k) ? 3 : 0) +
        (k & 1 ? 0.2 : 0) +
        (m.slotOf === t.id && m.slotK === k ? -0.6 : 0);
      if (v < bv) {
        bv = v;
        b = k;
      }
    }
    if (b < 0) return [t.x, t.y];
    m.slotOf = t.id;
    m.slotK = b;
    m.slotT = this.now + 1500;
    return [t.x + DX[b], t.y + DY[b]];
  },
  dodgeField(m) {
    const f = this.fields.get(key(m.x, m.y));
    if (!f || f.solid || f.kind === 'gate' || this.now < (m.nextMove || 0)) return false;
    for (let k = 0, d = rnd(0, 7); k < 8; k++, d = (d + 1) & 7) {
      const q = this.fields.get(key(m.x + DX[d], m.y + DY[d]));
      if (!q && this.mstep(m, d)) {
        m.nextMove = this.now + 300;
        return true;
      }
    }
    return false;
  },

  // --- Gruppo -------------------------------------------------------------------------------------------------------------
  *kin(m, r) {
    const c = clanOf(m.tp);
    for (const o of this.mobsNear(m.x, m.y, r))
      if (o !== m && !o.pl && !o.npc && !o.owner && !o.dead && clanOf(o.tp) === c) yield o;
  },
  alert(m, t, r = 7) {
    let k = 0;
    for (const o of this.kin(m, r)) {
      if (o.combatant || (o.flee || 0) > this.now || k >= 3 || !this.sees(o, m)) continue;
      k++;
      this.after(rnd(250, 1100), () => {
        if (o.gone || o.dead || o.combatant || t.dead || t.gone || t.hidden || dist(o, t) > 16) return;
        o.combatant = t.id;
        o.goal = null;
        this.active.add(o.id);
      });
    }
    if (k && TALKS.has(m.tp) && this.now > (m.sayT || 0)) {
      m.sayT = this.now + 9000;
      this.say(m, pick(CALL));
    }
    return k;
  },
  // spari ed esplosioni si sentono: chi non sta combattendo va a vedere, i cittadini scappano
  noise(x, y, r, by) {
    const L = this.lastNoise;
    if (L && this.now - L[2] < 350 && cheb(x, y, L[0], L[1]) < 5) return;
    this.lastNoise = [x, y, this.now];
    for (const o of this.mobsNear(x, y, r)) {
      if (o.pl || o.dead || o.combatant || o.owner || o.id === by) continue;
      if (o.npc) {
        if (cheb(o.x, o.y, x, y) <= 9) this.scare?.(o, x, y);
        continue;
      }
      const T = MOBS[o.tp];
      if (!T || T.ai === 'none' || T.ai === 'guard' || T.passive) continue;
      if (T.ai === 'animal' && !T.aggro) {
        o.goal = null;
        o.nextMove = 0;
        o.bolt = this.now + 2600;
        o.boltAt = [x, y];
        continue;
      }
      if (o.lure || chance(0.3)) continue;
      o.lure = [x + rnd(-2, 2), y + rnd(-2, 2)];
      o.search = this.now + 11000;
      o.goal = null;
      o.nextMove = Math.min(o.nextMove || 0, this.now + rnd(200, 900));
      if (TALKS.has(o.tp) && chance(0.35)) this.say(o, pick(HEAR));
    }
  },
  snd(o, k, r = 14) {
    this.near(o.x, o.y, { t: 'snd', k, x: o.x, y: o.y }, r);
    if (r >= 20 && k[0] === 'g' && k[1] === '_' && !k.endsWith('bow')) this.noise(o.x, o.y, 13, o.id);
    else if (k === 'boom' || k === 'quake') this.noise(o.x, o.y, 15);
  },

  // chi fa più male diventa il bersaglio, non l'ultimo che ha colpito
  aggro(t, from, amt) {
    if (t.dead || t === from) return;
    t.sleep = 0;
    this.active.add(t.id);
    t.goal = t.lure = null;
    if (t.npc) {
      if (t.tp === 'guard') return;
      t.flee = this.now + 8000;
      t.fleeFrom = from.id;
      t.job = null;
      if (chance(0.3)) this.say(t, pick(['Aiuto!', 'Guardie!', 'Lasciami stare!']));
      return;
    }
    if (t.owner) {
      if (t.order === 'stay' && chance(0.5)) return;
      if (!t.combatant && from.id !== t.owner) t.combatant = from.id;
      return;
    }
    const H = t.hate || (t.hate = {}),
      n = this.now;
    if (n - (t.hateT || 0) > 15000) for (const k in H) delete H[k];
    t.hateT = n;
    H[from.id] = (H[from.id] || 0) + Math.max(2, amt);
    const cur = this.mobs.get(t.combatant),
      was = !t.combatant;
    if (
      !cur ||
      cur.dead ||
      dist(t, cur) > 12 ||
      (from !== cur && H[from.id] > (H[cur.id] || 0) * 1.4 + 6 && chance(0.6)) ||
      (from.pl && !cur.pl && chance(0.15))
    ) {
      t.combatant = from.id;
      t.provoked = 0;
    }
    if (was && !t.order) this.alert(t, from, 8);
  },

  // --- Pensiero -------------------------------------------------------------------------------------------------------------------
  think(m) {
    const n = this.now,
      T = MOBS[m.tp];
    if (n < (m.nextThink || 0)) return;
    m.nextThink = n + 80;
    if (n > (m.regT || 0)) {
      m.regT = n + 2500;
      m.regN = (m.regN || 0) + 1;
      if (!m.poison && m.hits < m.maxHits && m.regN % 3 === 0) {
        m.hits = Math.min(m.maxHits, m.hits + 1 + Math.floor(m.maxHits / 150));
        this.hitsChanged(m);
      }
      m.mana = Math.min(m.maxMana, m.mana + 2 + Math.floor(m.maxMana / 60));
      m.stam = Math.min(m.maxStam, m.stam + 5);
    }
    if (n < (m.para || 0)) return;
    if (m.casting) {
      this.castTick(m);
      if (m.casting) return;
    }
    if (n < (m.calm || 0)) {
      if (n > (m.nextMove || 0)) this.wander(m, 6);
      return;
    }
    if (m.npc) return this.npcThink(m);
    if (m.owner && m.order !== 'wild') return this.petThink(m, T);
    let t = this.mobs.get(m.combatant);
    if (t && (t.dead || t.gone || t.hidden || dist(m, t) > 18)) {
      // perso di vista: si va dove lo si è visto l'ultima volta
      if (!t.dead && !t.gone && m.last && T.ai !== 'animal') {
        m.lure = m.last;
        m.search = n + 10000;
        if (TALKS.has(m.tp) && chance(0.5)) this.say(m, pick(LOST));
      }
      t = null;
      m.combatant = 0;
      m.path = null;
      m.last = null;
    }
    if (!t && n > (m.nextScan || 0)) {
      m.nextScan = n + (m.lure ? 400 : 700) + rnd(0, 400);
      if ((T.ai !== 'animal' || T.aggro) && !T.passive) {
        t = this.acquire(m, m.order === 'wild' ? 8 : 10);
        if (t) {
          m.combatant = t.id;
          m.goal = null;
          const again = m.lure;
          m.lure = null;
          m.d = dirTo(m.x, m.y, t.x, t.y);
          this.anim(m, T.human ? 'point' : 'roar', T.human ? 1000 : 1300);
          if (again && TALKS.has(m.tp)) this.say(m, pick(BACK));
          else if (T.say && chance(0.4)) this.say(m, pick(T.say));
          else this.snd(m, 'mob_' + (T.human && m.female ? 'female' : T.snd), 19);
          if (!m.order) this.alert(m, t);
        }
      }
    }
    if (t) return this.fight(m, t, T);
    if (m.war) {
      m.war = 0;
      this.mobChanged(m);
    }
    if (n < (m.nextMove || 0)) return;
    if (n < (m.bolt || 0)) {
      m.pace = Math.max(200, (T.spd || 400) * 0.6);
      m.nextMove = n + m.pace;
      return void this.away(m, { x: m.boltAt[0], y: m.boltAt[1] });
    }
    if (m.lure) {
      if (n > m.search) {
        m.lure = null;
        m.nextMove = n + 600;
        return;
      }
      if (cheb(m.x, m.y, ...m.lure) > 1) {
        m.pace = (T.spd || 400) * 1.05;
        m.nextMove = n + m.pace;
        const x = m.x,
          y = m.y;
        this.toward(m, m.lure[0], m.lure[1], 1);
        if (m.x === x && m.y === y && ++m.lureF > 5) m.lure = null;
      } else {
        m.lureF = 0;
        m.nextMove = n + rnd(900, 2200);
        if (T.human) this.anim(m, 'look', 1600);
        m.lure = [m.lure[0] + rnd(-4, 4), m.lure[1] + rnd(-4, 4)];
      }
      return;
    }
    const h = m.home;
    if (h && !m.order && cheb(m.x, m.y, h[0], h[1]) > 20) {
      m.pace = (T.spd || 400) * 1.2;
      m.nextMove = n + m.pace;
      if (!this.toward(m, h[0], h[1], 4) && ++m.homeF > 12) {
        m.home = [m.x, m.y];
        m.homeF = 0;
      }
      return;
    }
    this.wander(m, 12);
  },
  // chi può dare una mano a un ferito: vicino, del gruppo, in salute
  helper(m, t) {
    let b = null,
      bd = 99;
    for (const o of this.kin(m, 15)) {
      if (o.hits < o.maxHits * 0.5 || dist(o, t) < 4) continue;
      const d = dist(m, o);
      if (d < bd) {
        bd = d;
        b = o;
      }
    }
    return b;
  },
  fight(m, t, T) {
    const n = this.now,
      d = dist(m, t),
      see = this.sees(m, t),
      smart = SMART.has(m.tp) && !m.owner,
      sp = T.spd || 400;
    if (!m.war) {
      m.war = 1;
      m.nextMove = Math.min(m.nextMove || 0, n + 200);
      this.mobChanged(m);
    }
    if (see) m.last = [t.x, t.y];
    if (!m.owner && this.dodgeField(m)) return;
    const low = m.hits < m.maxHits * (smart ? 0.24 : 0.18);
    if (low && (T.ai === 'animal' || smart || (T.human && !T.heals)) && !m.provoked && !m.owner && !m.boss) {
      if (!m.flee) {
        m.pal = smart ? this.helper(m, t)?.id : 0;
        m.flee = n + (m.pal ? 9000 : smart ? 3600 : 5000);
        if (TALKS.has(m.tp)) this.say(m, pick(FLEE));
      }
      if (n < m.flee) {
        if (n > (m.nextMove || 0)) {
          const p = this.mobs.get(m.pal);
          m.pace = sp;
          m.nextMove = n + sp;
          if (p && !p.dead && !p.gone) {
            if (dist(m, p) > 2) this.toward(m, p.x, p.y, 1);
            else {
              m.flee = n;
              if (!p.combatant) {
                if (dist(p, t) <= 15) p.combatant = t.id;
                else {
                  p.lure = [t.x, t.y];
                  p.lureF = 0;
                  p.search = n + 15000;
                  p.goal = null;
                  p.nextMove = n + 300;
                }
                if (TALKS.has(p.tp)) this.say(p, pick(BACK));
                this.alert(p, t, 6);
              }
            }
          } else if (!this.away(m, t)) m.flee = n;
        }
        return;
      }
    }
    if (T.heals && m.hits < m.maxHits * 0.5 && n > (m.nextHeal || 0)) {
      m.nextHeal = n + 11000;
      this.heal(m, Math.min(25, Math.round(m.maxHits * 0.25)));
      this.over(m, '*si applica una benda*', '#c0c8e0');
      this.anim(m, 'band', 1600);
    }
    if (T.breath && d <= 9 && d > 1 && n > (m.nextBreath || 0) && see) {
      m.nextBreath = n + rnd(9000, 15000);
      m.d = dirTo(m.x, m.y, t.x, t.y);
      this.anim(m, 'cast', 800);
      this.fx('proj', { x: m.x, y: m.y, to: [t.x, t.y], tid: t.id, k2: 'breath' });
      this.snd(m, 'flame');
      this.after(350 + d * 40, () => {
        if (!t.dead && !m.gone) this.damage(t, Math.max(5, Math.min(42, m.hits * 0.08)), m, 'magic');
      });
    }
    if (T.ai === 'mage' && n > (m.nextSpell || 0) && d <= 10 && see) {
      if (this.healPal(m) || this.mobCast(m, t, d)) return;
    }
    const ranged = T.ai === 'ranged',
      far = ranged || (T.ai === 'mage' && m.mana > 25),
      want = ranged ? T.range - 1 : far ? 5 : 1;
    if (n > (m.nextMove || 0)) {
      m.pace = sp;
      const wait = (m.nextSwing || 0) - n;
      if (!far) {
        // corpo a corpo: ognuno prende il suo lato, e fra un colpo e l'altro ci si sposta
        if (d > 1 || !see) {
          m.nextMove = n + sp;
          const [x, y] = d <= 6 && !m.owner ? this.slot(m, t) : [t.x, t.y];
          this.toward(m, x, y, x === t.x && y === t.y ? 1 : 0);
        } else if (d === 0) {
          m.nextMove = n + sp;
          this.mstep(m, rnd(0, 7));
        } else if (smart && wait > 900 && chance(0.05)) {
          m.nextMove = n + 1200;
          const k = dirTo(t.x, t.y, m.x, m.y),
            q = (k + (chance(0.5) ? 1 : 7)) % 8,
            x = t.x + DX[q],
            y = t.y + DY[q];
          if (!this.tileBlocked(x, y) && !this.occupied(m, x, y)) {
            this.mstep(m, dirTo(m.x, m.y, x, y));
            m.slotK = q;
          }
        }
      } else if (!see) {
        m.nextMove = n + sp;
        this.toward(m, t.x, t.y, 1);
      } else if (d > want) {
        m.nextMove = n + sp;
        this.toward(m, t.x, t.y, want);
      } else if (d < (smart ? 4 : 3) && chance(smart ? 0.6 : 0.4)) {
        m.nextMove = n + sp;
        if (!this.away(m, t)) m.nextMove = n + 900;
      } // mantiene la distanza
      else if (smart && wait > 1100 && chance(0.09)) {
        m.nextMove = n + sp + 300;
        this.strafe(m, t);
      } // dopo il colpo cambia posto, meglio se al riparo
    }
    this.trySwing(m);
  },
  strafe(m, t) {
    const k = dirTo(m.x, m.y, t.x, t.y),
      L = [(k + 2) & 7, (k + 6) & 7, (k + 3) & 7, (k + 5) & 7].sort(() => Math.random() - 0.5);
    for (const d of L) {
      const x = m.x + DX[d],
        y = m.y + DY[d];
      let c = 0;
      for (const [a, b] of [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        if (this.map.blocked(x + a, y + b)) c++;
      if (c && this.mstep(m, d)) return true;
    }
    return this.mstep(m, L[0]);
  },
  healPal(m) {
    const h = m.skills.hacking || 0;
    if (h < 50 || m.mana < 15 || !chance(0.35)) return false;
    for (const o of this.kin(m, 9))
      if (!o.nohl && o.hits < o.maxHits * 0.55 && this.sees(m, o)) {
        m.nextSpell = this.now + rnd(2600, 4600);
        const sp = h > 65 ? 'gheal' : 'heal';
        m.casting = { sp, tid: o.id, at: this.now + 1000 };
        m.d = dirTo(m.x, m.y, o.x, o.y);
        this.say(m, `> ${SPELLS[sp].w}`, 'spell');
        this.anim(m, 'cast', 1000);
        this.snd(m, 'cast');
        return true;
      }
    return false;
  },
};
export default (W) => Object.assign(W.prototype, M);
