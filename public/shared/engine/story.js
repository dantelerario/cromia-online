// La trama e le memorie: chi si incontra, dove si va, che cosa si decide. I testi stanno in shared/lore.js.
import { dist, cheb, rnd, clamp, OVER_W } from '../const.js';
import { CITIES } from '../map.js';
import { HEROES, VOICES, STORY, ENDS, MEMORIES } from '../lore.js';
import { AFTER } from '../ops.js';
import { NESTS, jobLevel } from './contracts.js';

const TALKS = STORY.filter((s) => s.n).length,
  roman = (n) => ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII', 'XIII', 'XIV', 'XV'][n];
const chapter = (i) => STORY.slice(0, i + 1).filter((s) => s.n).length;

const M = {
  initStory() {
    this.heroes = {};
    for (const id in HEROES) {
      const H = HEROES[id],
        c = CITIES[H.city],
        b = this.map.buildings.find(
          (q) => q && q.type === H.b && q.x >= c.x && q.y >= c.y && q.x < c.x + c.w && q.y < c.y + c.h,
        );
      if (!b) continue;
      let p = null;
      for (let k = 0; k < 40 && !p; k++) {
        const x = b.x + 2 + ((k * 5) % (b.w - 4)),
          y = b.y + b.h - 3 - Math.floor(k / 10);
        if (!this.tileBlocked(x, y) && this.map.b(x, y) === b.id && !this.occupied({}, x, y) && !this.map.s(x, y))
          p = [x, y];
      }
      p = p || this.freeNear(b.x + (b.w >> 1), b.y + b.h - 3, 3);
      if (!p) continue;
      const m = this.spawnMob('npc', p[0], p[1], {
        npc: 1,
        city: H.city,
        r: 1,
        bid: b.id,
        female: H.f,
        name: H.n,
        hero: id,
        vendor: 'hero',
        d: 4,
      });
      m.title = H.ti;
      m.hair = H.look.hair;
      m.hairC = H.look.hairC;
      m.skin = H.look.skin;
      m.beard = H.look.beard || 0;
      for (const [t, h] of H.look.wear) this.dress(m, t, h);
      this.heroes[id] = m;
      this.mobChanged(m);
    }
    this.mems = [];
    MEMORIES.forEach(([n, x, y], i) => {
      const p = this.openAt(x, y, 14) || this.freeNear(x, y, 8);
      if (!p) return;
      const it = this.item('memory', { ns: 1, nd: 1, fix: 1, mi: i, nm: `memoria: ${n}` });
      this.ground(it, p[0], p[1]);
      this.mems[i] = [p[0], p[1]];
    });
  },
  stage(m) {
    return STORY[(m.story || (m.story = { i: 0 })).i] || null;
  },
  // il punto di un passo, e la prossima tappa per arrivarci: prima l'ingresso del sotterraneo, poi le scale
  stagePoint(S, m) {
    if (S.t === 'talk') {
      const h = this.heroes[S.h];
      return h && [h.x, h.y];
    }
    if (S.t === 'kill') return (m.story.at = m.story.at || this.openAt(S.at[0], S.at[1], 40) || S.at);
    if (S.t !== 'reach') return null;
    if (typeof S.at[0] === 'number') return (m.story.at = m.story.at || this.openAt(S.at[0], S.at[1], 6) || S.at);
    if (!m.story.at) {
      const L = this.map.levels.find((l) => l.d.id === S.at[0] && l.lv === S.at[1]),
        q = L.down || [L.x + (L.w >> 1), L.y + (L.h >> 1)];
      m.story.at = this.freeNear(q[0] + 1, q[1] + 3, 5) || q;
    }
    return m.story.at;
  },
  wayTo(m, p) {
    if (!p) return null;
    const A = this.map.levelAt(m.x, m.y),
      B = this.map.levelAt(p[0], p[1]);
    if (A === B || (!A && !B)) return p;
    if (B && !A) return [B.d.ex, B.d.ey];
    if (B && A.d === B.d) return A.lv < B.lv ? A.down : A.up;
    return A.up;
  },
  storyPkt(m, extra) {
    const s = this.sess(m);
    if (!s) return;
    const S = this.stage(m),
      i = m.story.i;
    if (!S || S.t === 'radio') return this.out(s, { t: 'story' });
    if (i === 0 && !m.story.on) return this.out(s, { t: 'story' });
    const to = this.wayTo(m, this.stagePoint(S, m));
    this.out(s, {
      t: 'story',
      n: `${roman(chapter(i))}. ${S.n || ''}`,
      x: S.x || '',
      to: to && [to[0], to[1]],
      have: Math.floor(m.story.hold || 0),
      need: S.hold || 0,
      hero: S.t === 'talk' ? this.heroes[S.h]?.id : 0,
      ...extra,
    });
  },
  who(id, m) {
    const o = this.heroes[id];
    if (o) {
      const k = this.mobPkt(o, m);
      return { b: k.b, q: k.q, n: o.name, ti: o.title };
    }
    return VOICES[id];
  },

  // --- Dialoghi ------------------------------------------------------------------------------------------------------------
  dialog(m, id, pages, end, k = 0, aside) {
    const P = pages[k],
      W = this.who(id, m);
    if (!P) return end();
    const [x, R] = P,
      L = R.length ? R : ['…'];
    const btn = aside ? [['go', 'Continua']] : L.map((r, i) => ['r' + i, Array.isArray(r) ? r[0] : r]);
    this.gump(
      m,
      {
        key: 'dlg',
        ti: W.n,
        w: 470,
        el: [
          {
            k: 'face',
            b: W.b,
            q: W.q,
            n: W.ti,
            x: aside || x,
            radio: !this.heroes[id] || dist(m, this.heroes[id]) > 6 ? 1 : 0,
          },
          { k: 'menu', l: btn },
        ],
      },
      (b) => {
        if (!b) {
          m.story.wait = this.now + 40000;
          return;
        }
        if (!aside) {
          const r = L[+b.slice(1)];
          if (Array.isArray(r)) return this.dialog(m, id, pages, end, k, r[1]);
        }
        this.dialog(m, id, pages, end, k + 1);
      },
    );
  },
  heroTalk(m, o) {
    this.face(o, m);
    const S = this.stage(m),
      mine = S?.t === 'talk' && S.h === o.hero;
    if (dist(m, o) > 4) return this.sys(m, 'Avvicinati un po’.');
    if (m.dead) return;
    if (!mine)
      return this.say(
        o,
        this.endOf(m)
          ? AFTER[this.endOf(m)].hero[o.hero]
          : {
              iride: 'Le radio non mentono. Le persone sì, ma con meno fruscio.',
              tazio: 'Silenzio, per favore. Qui dormono dei documenti.',
              lenz: 'Se senti freddo, è normale. Se non lo senti, dimmelo.',
              falco: 'Offrimi da bere e non ti conosco.',
              volt: 'Cammina leggero. Stanno sognando.',
            }[o.hero],
      );
    m.story.on = 1;
    const pages = S.by ? S.by[m.story.end || 'free'] : S.d;
    this.dialog(m, o.hero, pages, () => {
      if (S.end) this.storyEnd(m);
      this.advance(m, S);
    });
  },
  advance(m, S) {
    m.story = {
      ...m.story,
      i: m.story.i + 1,
      at: null,
      hold: 0,
      mobs: null,
      spawned: 0,
      bossDead: 0,
      on: 1,
      wait: this.now + 900,
    };
    if (S.pay) {
      this.payout(m, S.pay);
      this.sys(m, `Ricevi ${S.pay} crediti.`, '#ffe14d');
      this.award(m, Math.min(m.fame + 250, 9000), Math.min(m.karma + 200, 8000));
    }
    if (S.frag) this.sys(m, `Frammenti di MADRE: ${S.frag} di 4.`, '#40f0ff');
    const N = this.stage(m);
    if (N?.n) {
      const s = this.sess(m);
      if (s) this.out(s, { t: 'chapter', n: N.n, k: roman(chapter(m.story.i)), of: TALKS });
    }
    this.storyPkt(m);
    m.dSt = true;
  },
  storyEnd(m) {
    const e = m.story.end || 'free',
      it = this.item('keytar', { nm: 'il registratore di Iride', h: 0x40f0ff, bl: 1 });
    this.giveItem(m, it);
    m.deed = ENDS[e][0];
    this.sys(m, 'Hai finito «Il segnale». Il tuo nome gira già per la città.', '#ffe14d');
    this.gossip(`${m.name} ${ENDS[e][1]}.`, 1);
    this.mobChanged(m);
  },
  storyTick(m, s) {
    if (s.stT > this.now) return;
    s.stT = this.now + 500;
    if (!s.stOn) {
      s.stOn = 1;
      if (m.story) {
        m.story.spawned = 0;
        m.story.mobs = null;
      }
      this.storyPkt(m);
    }
    const S = this.stage(m);
    if (!S || m.dead) return;
    const Y = m.story;
    if (!Y.i && !Y.on) {
      s.st0 = s.st0 || this.now;
      if (this.now - s.st0 < 25000 || this.now - (m.lastFight || 0) < 8000) return;
      Y.on = 1;
      this.out(s, { t: 'chapter', n: S.n, k: 'I', of: TALKS });
      this.sys(
        m,
        'La radio al polso gracchia da sola: quattro note, poi un indirizzo. «Bar Frequenza, Cromia. Chiedi di Iride.»',
        '#40f0ff',
      );
      return this.storyPkt(m);
    }
    if (S.t === 'radio' || S.t === 'choice') {
      if (
        this.now < (Y.wait || 0) ||
        [...s.gumps.values()].some((g) => g.key === 'dlg') ||
        this.now - (m.lastFight || 0) < 5000
      )
        return;
      if (S.t === 'radio') return this.dialog(m, S.h, S.d, () => this.advance(m, S));
      if (S.t === 'choice') return this.choose(m, S);
    }
    if (S.t !== 'reach' && S.t !== 'kill') {
      if (Y.i || Y.on) {
        const L = this.map.levelAt(m.x, m.y);
        if (L !== s.stL) {
          s.stL = L;
          this.storyPkt(m);
        }
      }
      return;
    }
    const p = this.stagePoint(S, m),
      L = this.map.levelAt(m.x, m.y);
    if (L !== s.stL) {
      s.stL = L;
      this.storyPkt(m);
    }
    const d = cheb(m.x, m.y, p[0], p[1]),
      here = L === this.map.levelAt(p[0], p[1]);
    if (here && d < (S.t === 'kill' ? 26 : 9) && !Y.spawned) {
      Y.spawned = 1;
      this.storyWave(m, S, p);
    }
    const alive = (Y.mobs || []).filter((i) => this.mobs.has(i));
    if (S.t === 'kill') {
      if (Y.spawned && Y.mobs && !alive.includes(Y.mobs.at(-1))) {
        if (Y.bossDead) {
          this.sys(m, S.on, '#40f0ff');
          this.advance(m, S);
        } else if (!alive.length || d > 40) Y.spawned = 0;
      }
      return;
    }
    if (here && d <= 6) {
      if (S.wave === 'boss' && alive.includes(Y.mobs?.at(-1))) return;
      Y.hold = (Y.hold || 0) + 0.5;
      if (Y.hold % 2 === 0) this.fx('scan', { x: p[0], y: p[1], c: 1 });
      this.storyPkt(m);
      if (Y.hold >= S.hold) {
        this.sys(m, S.on, '#40f0ff');
        this.snd(m, 'crafted');
        this.fx('boost', { x: m.x, y: m.y, id: m.id, w: 'LINK OK' });
        this.advance(m, S);
      }
    } else if (Y.spawned && d > 45) Y.spawned = 0;
  },
  storyWave(m, S, p) {
    const lv = jobLevel(m, (a, k) => this.skill(a, k)),
      N =
        S.wave === 'drones'
          ? [['mongbat', 3], ...(lv > 1 ? [['turretbot', 1]] : [])]
          : NESTS[clamp(lv, 0, 4)].slice(0, -1).map(([t, n]) => [t, S.t === 'kill' ? n : Math.max(1, n - 1)]),
      Y = m.story,
      put = (t, o) => {
        const q = this.freeNear(p[0] + rnd(-4, 4), p[1] + rnd(-4, 4), 3);
        if (!q) return null;
        const e = this.spawnMob(t, q[0], q[1], { home: p, job: m.id, ...o });
        Y.mobs.push(e.id);
        this.after(9 * 60000, () => {
          if (!e.gone && !e.dead) this.deleteMob(e);
        });
        return e;
      };
    Y.mobs = [];
    for (const [t, n] of N) for (let i = 0; i < n; i++) put(t);
    if (S.boss) {
      const e = put(NESTS[clamp(lv, 0, 4)].at(-1), { boss: 1 });
      if (e) {
        e.name = S.boss;
        e.title = S.t === 'kill' ? 'voce rubata' : 'guardia dell’interruttore';
        e.maxHits = e.hits = Math.round(e.maxHits * 1.8);
        e.storyOf = m.id;
        this.mobChanged(e);
      }
    }
    for (const i of Y.mobs) {
      const e = this.mobs.get(i);
      if (e)
        this.after(600 + rnd(0, 900), () => {
          if (!e.gone && !m.dead) e.combatant = m.id;
        });
    }
  },
  choose(m, S) {
    const fin = () => {
      const W = VOICES.madre;
      this.gump(
        m,
        {
          key: 'dlg',
          ti: W.n,
          w: 470,
          el: [
            { k: 'face', b: W.b, q: W.q, n: W.ti, x: S.d[1][0], radio: 1 },
            { k: 'menu', l: S.c },
          ],
        },
        (b) => {
          const c = S.c.find((q) => q[0] === b);
          if (!c) {
            m.story.wait = this.now + 20000;
            return;
          }
          m.story.end = b;
          if (b === 'wake') {
            this.startEvent?.('sky', m);
            m.karma = Math.min(32000, m.karma + 3000);
          } else if (b === 'sell') {
            this.payout(m, 12000);
            m.karma = Math.max(-32000, m.karma - 3000);
          } else {
            m.karma = Math.min(32000, m.karma + 1500);
            this.fx('voxel', { x: m.x, y: m.y });
          }
          this.fx('tele', { x: m.x, y: m.y, id: m.id });
          this.snd(m, 'res');
          this.sys(
            m,
            {
              wake: 'Da qualche parte, molto in alto, una valvola si apre.',
              free: 'La luce del silo si abbassa e poi ti segue, un corridoio alla volta.',
              sell: 'La linea cade. Sul tuo conto ci sono dodicimila crediti e nessun rumore.',
            }[b],
            '#40f0ff',
          );
          this.advance(m, S);
        },
      );
    };
    if (m.story.met) return fin();
    this.dialog(m, 'madre', [S.d[0]], () => {
      m.story.met = 1;
      fin();
    });
  },

  // --- Memorie e diario ------------------------------------------------------------------------------------------------------
  readMemory(m, i, it) {
    const [n, , , x] = MEMORIES[i];
    m.mem = m.mem || [];
    const fresh = !m.mem.includes(i);
    if (fresh) {
      m.mem.push(i);
      this.fx('boost', { x: it.x, y: it.y, w: `${m.mem.length}/${MEMORIES.length}` });
      this.snd(m, 'memory', 6);
      this.award(m, Math.min(m.fame + 200, 5000), Math.min(m.karma + 100, 4000));
    }
    this.gump(m, {
      key: 'mem',
      ti: n,
      w: 380,
      el: [
        { k: 'note', x },
        { k: 'p', c: '#8a84b0', x: `Memoria ${m.mem.length} di ${MEMORIES.length}. La ritrovi nel diario (N).` },
      ],
    });
    if (fresh && m.mem.length === MEMORIES.length) {
      this.payout(m, 5000);
      const g = this.magicItem(5);
      this.giveItem(m, g);
      m.deed = m.deed || 'Archivista delle cose perse';
      this.sys(
        m,
        'Hai ritrovato tutte le memorie. Tazio Ferri ti manda 5000 crediti e un biglietto: «Leggile ad alta voce».',
        '#ffe14d',
      );
      this.gossip(`${m.name} ha ritrovato tutte le memorie abbandonate.`, 1);
      this.mobChanged(m);
    }
  },
  diary(m, tab = 'story') {
    const Y = m.story || { i: 0 },
      i = Y.i,
      S = STORY[i],
      el = [
        {
          k: 'btns',
          l: [
            ['story', 'Il segnale'],
            ['mems', `Memorie ${(m.mem || []).length}/${MEMORIES.length}`],
            ['news', 'Notizie'],
          ],
        },
      ];
    if (tab === 'story') {
      if (!i && !Y.on)
        el.push(
          {
            k: 'p',
            x: 'Si dice che al Bar Frequenza di Cromia una radiotecnica cerchi qualcuno che sappia ascoltare. Si chiama Iride Valli.',
          },
          { k: 'btns', l: [['begin', 'Segna il bar sulla mappa']] },
        );
      else {
        const D = STORY.slice(0, i).filter((s) => s.n);
        el.push({
          k: 'list',
          l: [
            ...D.map((s, k) => ({ x: `${roman(k + 1)}. ${s.n}`, s: s.on || s.x, b: [] })),
            ...(S?.n ? [{ x: `${roman(D.length + 1)}. ${S.n}`, s: `In corso. ${S.x}`, b: [] }] : []),
          ].reverse(),
        });
        if (!S)
          el.push(
            { k: 'p', c: '#ffe14d', x: `Finita. ${ENDS[Y.end || 'free'][0]}.` },
            { k: 'p', x: AFTER[Y.end || 'free'].perk },
          );
      }
      const F = this.fateLine();
      if (F) el.push({ k: 'p', c: '#8a84b0', x: F });
    } else if (tab === 'mems') {
      const G = m.mem || [];
      el.push(
        G.length
          ? { k: 'list', l: G.map((k) => ({ x: MEMORIES[k][0], s: '', b: [['r' + k, 'Rileggi']] })) }
          : {
              k: 'p',
              x: 'Ancora nessuna. Sono piccoli schermi accesi, lasciati nei posti dove è passato qualcuno: stazioni, relitti, cimiteri, piazze.',
            },
      );
      if (G.length < MEMORIES.length) el.push({ k: 'p', c: '#8a84b0', x: `Un indizio: ${this.memHint(m)}` });
    } else
      el.push(
        this.newsL?.length
          ? {
              k: 'list',
              l: this.newsL
                .slice()
                .reverse()
                .slice(0, 12)
                .map((q) => ({ x: q.x, s: `${Math.max(1, Math.round((this.now - q.t) / 60000))} minuti fa`, b: [] })),
            }
          : { k: 'p', x: 'Nessuna notizia. Non durerà.' },
      );
    this.gump(m, { key: 'diary', ti: 'Diario', w: 420, el }, (b) => {
      if (!b) return;
      if (b === 'begin') {
        m.story = { i: 0, on: 1 };
        this.storyPkt(m);
        return this.diary(m);
      }
      if (b[0] === 'r') {
        const k = +b.slice(1);
        if ((m.mem || []).includes(k))
          this.gump(m, { key: 'mem', ti: MEMORIES[k][0], w: 380, el: [{ k: 'note', x: MEMORIES[k][3] }] });
        return;
      }
      this.diary(m, b);
    });
  },
  memHint(m) {
    let b = null,
      bd = 1e9;
    this.mems.forEach((p, i) => {
      if (!p || (m.mem || []).includes(i)) return;
      const d = cheb(m.x, m.y, ...p);
      if (d < bd) {
        bd = d;
        b = p;
      }
    });
    if (!b || m.x >= OVER_W) return 'risali in superficie.';
    const dx = b[0] - m.x,
      dy = b[1] - m.y,
      w =
        `${Math.abs(dy) > Math.abs(dx) * 0.4 ? (dy < 0 ? 'nord' : 'sud') : ''}${Math.abs(dx) > Math.abs(dy) * 0.4 ? (dx < 0 ? '-ovest' : '-est') : ''}`.replace(
          /^-/,
          '',
        );
    return bd < 12
      ? 'la più vicina è qui attorno, a pochi passi.'
      : `la più vicina è a circa ${Math.round(bd / 10) * 10} passi verso ${w}${this.map.regionName(...b) ? `, ${this.map.regionName(...b)}` : ''}.`;
  },
};
export default (W) => {
  Object.assign(W.prototype, M);
  const { kill } = W.prototype;
  W.prototype.kill = function killed(t, by) {
    const p = t.storyOf && this.players.get(t.storyOf);
    if (p?.story) p.story.bossDead = 1;
    kill.call(this, t, by);
  };
};
