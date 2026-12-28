// Stato del client: riceve i messaggi del server, tiene il mondo visibile, gestisce mouse, tastiera e movimento.
import {
  DX,
  DY,
  NOTO_COLOR,
  WALK_MS,
  RUN_MS,
  MWALK_MS,
  MRUN_MS,
  DAY_MS,
  MAP_W,
  SECTOR,
  dirTo,
  cheb,
} from '../shared/const.js';
import { ITEMS } from '../shared/items.js';
import { SPELLS } from '../shared/spells.js';
import { STATICS } from '../shared/map.js';
import { Renderer } from './render.js';
import { Meter } from './detail.js';
import { UI, raw } from './ui.js';
import { MOBS } from '../shared/mobs.js';
import { strike } from '../shared/sounds.js';
import { move, place, slide, gesture, deathOf } from './motion.js';
import { LONG } from './moves.js';
import { scene, musicFor, bedsFor, shotsFor, roomFor, nearby, surface, GAIT } from './ambience.js';
import { FIGHT } from './music.js';
import { store } from './store.js';
import { keyOf } from './figure.js';
import { DRIVE, vehOf } from './drive.js';
import { CHASE } from './chase.js';
import { actionOf } from './keys.js';
import { VEH } from '../shared/vehicles.js';
import { fill, isPlayer, tr } from '../shared/lang.js';

const key = (x, y) => y * MAP_W + x;
const SLOW = { spin: 520, lunge: 470, kick: 460 };
const COL = {
  say: '#f4f0ff',
  yell: '#ffb03a',
  whisper: '#9a94c0',
  emote: '#c8a0ff',
  spell: '#40f0ff',
  over: '#c0c8e0',
};
const HOLD = new Set(['up', 'down', 'left', 'right', 'slow']);
export class Game {
  constructor({ net, map, sound, opt, dom, onLeave }) {
    this.net = net;
    this.map = map;
    this.sound = sound;
    this.opt = opt;
    this.dom = dom;
    this.onLeave = onLeave;
    this.mobs = new Map();
    this.items = new Map();
    this.me = null;
    this.meId = 0;
    this.st = null;
    this.skills = {};
    this.dmgs = [];
    this.job = null;
    this.party = null;
    this.way = store.get('segnaposto', null);
    this.combat = 0;
    this.radio = store.get('radio', null);
    this.vehs = [];
    this.mx = innerWidth / 2;
    this.my = innerHeight / 2;
    this.keys = new Set();
    this.nextStep = 0;
    this.seq = 0;
    this.pend = 0;
    this.tgt = null;
    this.held = null;
    this.rain = false;
    this.time0 = performance.now();
    this.t0 = 0;
    this.hover = null;
    this.last = {};
    this.log = [];
    this.heard = new Set();
    this.cost = 0;
    this.meter = new Meter();
    this.r = new Renderer(this, dom.view, dom.ov);
    this.ui = new UI(this);
    this.sound.onplay = (k, n) => this.ui.track(n);
    this.bind();
    this.run = true;
    const loop = () => {
      if (!this.run) return;
      const t = performance.now(),
        was = this.loopT || t;
      this.loopT = t;
      try {
        this.frame();
      } catch (e) {
        if (!this.errN || this.errN++ < 5) {
          this.errN = this.errN || 1;
          console.error(e);
        }
      }
      this.cost = performance.now() - t;
      if (this.opt.perf) this.meter.add(t - was, this.cost);
      if ((this.opt.perf || this.ui.perfEl) && t > (this.perfT || 0)) {
        this.perfT = t + 500;
        this.ui.perf(this.meter.read());
      }
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }
  destroy() {
    this.run = false;
    cancelAnimationFrame(this.raf);
    for (const [t, e, f, o] of this.ls) t.removeEventListener(e, f, o);
    this.ui.destroy();
    this.sound.quiet();
    this.sound.room('open');
    this.sound.onplay = null;
  }
  send(m) {
    this.net.send(m);
  }
  // linea caduta: niente comandi e niente passi finché non si rientra
  freeze(on) {
    this.frozen = on;
    this.keys.clear();
    this.moveBtn = false;
    this.follow = this.chase = 0;
    if (on) this.ui.blurChat();
  }
  // Rientro dopo una caduta. Il server manda di nuovo tutto ciò che si vede; registro, finestre proprie e barre restano.
  resume(m) {
    for (const q of [...this.map.houses.values()]) {
      this.map.removeHouse(q.id);
      this.houseChunks(q);
    }
    Object.assign(this, { me: null, pend: 0, casting: 0, tgt: null, placing: false, held: null, queued: null });
    Object.assign(this, {
      combat: 0,
      under: -1e9,
      job: null,
      story: null,
      guide: null,
      ev: null,
      swag: null,
      sw: null,
      track: null,
      party: null,
      turf: null,
      duel: null,
      turfs: null,
    });
    this.vehs = [];
    this.vg = null;
    this.r.fx.clear();
    this.r.life.clear();
    this.ui.resume();
    this.on(m);
    this.cursor();
    this.sys('Di nuovo collegato.', '#5affc0');
  }
  // Lingua cambiata: si rifà l'interfaccia con quello che il gioco sa già. Le finestre si chiudono, il registro resta.
  relang() {
    const was = this.ui;
    for (const w of [...was.wins.values()]) {
      w.o.onclose?.();
      was.close(w.key, true);
    }
    const log = [...was.logEl.children];
    was.destroy();
    const ui = (this.ui = new UI(this));
    Object.assign(ui, { bar: was.bar, pk: was.pk, hist: was.hist });
    ui.logEl.append(...log);
    ui.logEl.scrollTop = 1e9;
    this.dashV = null;
    if (this.st) ui.stat(this.st);
    if (this.region) ui.region(this.region);
    ui.guideBox(this.guide, this.guide);
    ui.jobBox(this.job);
    ui.storyBox(this.story);
    ui.evBox(this.ev, true);
    ui.swagBox(this.swag, this.swag?.length || 0);
    ui.swBox(this.sw);
    ui.turfBox(this.turf);
    ui.duelBox(this.duel);
    ui.partyBox(this.party || []);
    if (this.held) ui.held(this.held);
    this.r.relang();
    this.cursor();
    ui.options();
  }
  notoColor(m) {
    return NOTO_COLOR[m.no] || '#fff';
  }
  daylight() {
    const p = ((this.t0 + performance.now() - this.time0) % DAY_MS) / DAY_MS;
    return Math.max(0, Math.min(1, 0.5 - 0.5 * Math.cos(p * Math.PI * 2 + Math.PI * 1.2)));
  }
  clock() {
    const p = ((this.t0 + performance.now() - this.time0) % DAY_MS) / DAY_MS,
      m = Math.floor(((p + 0.6) % 1) * 1440);
    return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  }
  sys(x, c) {
    this.ui.journal(x, c || '#a8a0d0');
  }

  // ============================================================ messaggi dal server
  on(m) {
    const h = this['m_' + m.t];
    if (h) h.call(this, m);
  }
  m_enter(m) {
    this.meId = m.id;
    this.t0 = m.time;
    this.time0 = performance.now();
    this.rain = m.rain;
    this.admin = m.admin;
    this.tour = m.tour; // il server propone il giro della città
    this.mobs.clear();
    this.items.clear();
    this.pos = { x: m.x, y: m.y, d: m.d };
    this.ui.enter(m);
  }
  look(m) {
    m.lk = keyOf(m.b, m.q);
  }
  m_mob(m) {
    let o = this.mobs.get(m.id);
    if (!o) {
      o = { id: m.id, rx: m.x, ry: m.y, fx: m.x, fy: m.y, mt0: 0, dur: 1, dist: 0, say: [] };
      this.mobs.set(m.id, o);
    }
    if (m.f & 128) isPlayer(m.n);
    const self = m.id === this.meId;
    const px = o.x,
      py = o.y,
      pd = o.d,
      was = o.f;
    Object.assign(o, m);
    if (self && this.me) {
      o.x = px;
      o.y = py;
      o.d = pd;
    } else if (px !== undefined && (px !== m.x || py !== m.y)) {
      if (cheb(px, py, m.x, m.y) > 2) {
        place(o, m.x, m.y);
      } else this.slide(o, 200);
    }
    if (was === undefined && !o.b.ghost && MOBS[o.tp]) {
      const v = o.b.r === 'human' ? (o.b.f ? 'female' : 'male') : MOBS[o.tp].snd,
        k = v + o.tp;
      if (!this.heard.has(k)) {
        this.heard.add(k);
        const [a, b] = strike(0, o.tp);
        this.sound.prep(
          ['alert', 'atk', 'hurt', 'die', 'idle']
            .map((s) => `v_${v}_${s}`)
            .concat(o.b.r === 'human' ? [] : ['sw_' + a, 'hw_' + b]),
        );
      }
    }
    this.look(o);
    o.hideM = !!o.rd;
    if (o.rd && !m.rd) o.rd = 0;
    if (was !== undefined && !self && (was ^ o.f) & 1) this.stance(o, o.f & 1);
    if (self) {
      this.me = o;
      this.eqLight = 0;
      for (const q of o.q) if (ITEMS[q[1]].lt) this.eqLight = q[2];
    }
    this.ui.mobUpdate(o);
  }
  slide(o, dur) {
    slide(o, performance.now(), dur);
  }
  m_mv(m) {
    const o = this.mobs.get(m.id);
    if (!o) return;
    if (o.id === this.meId) {
      o.d = m.d;
      return;
    }
    const moved = o.x !== m.x || o.y !== m.y;
    o.d = m.d;
    if (!moved) return;
    const far = cheb(o.rx, o.ry, m.x, m.y) > 3,
      now = performance.now(),
      gap = now - (o.lastMv || 0);
    o.lastMv = now;
    o.x = m.x;
    o.y = m.y;
    o.run = m.r;
    if (far) {
      place(o, m.x, m.y);
      return;
    }
    this.slide(
      o,
      Math.max(vehOf(o) || o.b.r === 'veh' ? 56 : 90, Math.min(440, gap < 520 ? gap * 1.04 : m.r ? 210 : 400)),
    );
  }
  m_rm(m) {
    if (this.mobs.delete(m.id)) this.ui.mobGone(m.id);
    this.items.delete(m.id);
  }
  m_it(m) {
    if (m.c) return;
    const o = this.items.get(m.id) || {};
    if (m.i === 'corpse' && !o.id) {
      const q = this.fell?.find((f) => f[0] === m.x && f[1] === m.y);
      if (q) {
        o.fellT = q[2];
        o.vd = q[3];
      }
    }
    this.items.set(m.id, Object.assign(o, { o: undefined, ...m }));
  }
  m_ci(m) {
    this.ui.contItem(m.c, m.it);
  }
  m_ir(m) {
    this.ui.contRemove(m.id);
  }
  m_open(m) {
    this.ui.openCont(m);
  }
  m_close(m) {
    this.ui.closeCont(m.id);
  }
  m_hp(m) {
    const o = this.mobs.get(m.id);
    if (o) {
      o.h = m.h;
      this.ui.mobUpdate(o);
    }
  }
  m_st(m) {
    const p = this.st;
    isPlayer(m.n);
    this.st = m;
    if (this.me) this.me.poi = m.poi;
    this.ui.stat(m, p);
    this.music();
  }
  m_sk(m) {
    Object.assign(this.skills, m.k);
    this.ui.skillsChanged();
  }
  m_up(m) {
    this.sfx('up');
    if (m.v % 10 === 0 && m.v >= 10) this.sound.sting('skill');
    const s = tr(this.ui.skillName(m.k));
    this.sys(`${s}: ${typeof m.v === 'number' && s.length > 14 ? m.v.toFixed(1) : m.v}`, '#7de8ff');
  }
  m_say(m) {
    const o = this.mobs.get(m.id),
      c = m.c || COL[m.k] || COL.say,
      // u: parole scritte da un giocatore, si mostrano come sono
      X = m.u ? m.x : tr(m.x);
    if (o) {
      const f =
        m.k === 'spell'
          ? 'italic 600 13px "Chakra Petch",sans-serif'
          : m.k === 'yell'
            ? '700 16px "Chakra Petch",sans-serif'
            : m.k === 'whisper'
              ? '400 12px "Chakra Petch",sans-serif'
              : '600 14px "Chakra Petch",sans-serif';
      const w = X.split(' '),
        l = [''];
      for (const q of w) {
        if ((l.at(-1) + q).length > 34) l.push('');
        l[l.length - 1] += (l.at(-1) ? ' ' : '') + q;
      }
      o.say.push({ l, c, f, t: performance.now() + 2600 + X.length * 55 });
      if (o.say.length > 4) o.say.shift();
      if (o.b.r === 'human' && !o.b.ghost && ['say', 'yell', 'chat'].includes(m.k)) {
        const now = performance.now();
        if (!o.moving && !(o.f & 513) && !(o.an && now < o.anT + o.anD)) {
          o.an = 'talk';
          o.anT = now;
          o.anD = Math.min(3600, 900 + X.length * 45);
          o.tlk = null;
        }
        if (o.f & 128 && o !== this.me) this.sfx('ui_chat', o.x, o.y);
        if (this.me && m.k !== 'spell')
          this.sound.speak(o, X, o.x - this.me.x, o.y - this.me.y, {
            v: (m.k === 'yell' ? 1.5 : m.k === 'chat' ? 0.6 : 1) * (o === this.me ? 0.45 : 1),
            wall: this.walled(o.x, o.y),
            max: m.k === 'chat' ? 8 : 12,
          });
      }
    }
    if (m.k !== 'over' && m.k !== 'spell' && m.k !== 'chat')
      this.ui.journal(
        raw(`${m.u ? m.n : tr(m.n || o?.n || '?')}: ${X}`),
        m.k === 'say' ? (o ? this.notoColor(o) : c) : c,
      );
  }
  m_sys(m) {
    // w: canale, chi parla e parole, quando il testo è di un giocatore
    this.ui.journal(m.w ? raw(fill(`[${m.w[0]}] {0}: {1}`, m.w[1], m.w[2])) : m.x, m.c || '#a8a0d0', true);
    if (m.big) this.ui.banner(m.x, '');
  }
  m_lbl(m) {
    const o = this.mobs.get(m.id) || this.items.get(m.id);
    if (o) {
      o.lbl = m.x;
      o.lblT = performance.now() + 3600;
    } else this.ui.itemLabel(m.id, m.x);
    this.ui.journal(`Vedi: ${m.x.replace(/\n/g, ', ')}`, '#8a84b0');
  }
  m_snd(m) {
    this.sfx(m.k, m.x, m.y);
    this.r.fx.work(m.k, m.x, m.y);
    const p = m.k.split('_');
    if (p[0] !== 'h' && p[0] !== 'hs') return;
    const mat = p[p.length - 1],
      c = p[0] === 'h' ? p[1] : 'shot',
      b = this.r.fx.hitBy(m.x + 0.5, m.y + 0.5),
      hv = c === 'crush' || c === 'heavy';
    this.r.fx.impact(m.x, m.y, mat, c);
    if (b) {
      const at = b[2],
        el = performance.now() - at.anT;
      if (p[0] === 'h' && el > 90 && el < at.anD * 0.7)
        at.hs = [performance.now(), hv ? 85 : c === 'fist' || c === 'bite' ? 35 : 55];
      const L = Math.hypot(m.x + 0.5 - b[0], m.y + 0.5 - b[1]) || 1;
      for (const o of this.mobs.values())
        if (o.x === m.x && o.y === m.y && o !== b[2])
          o.kb = {
            t: performance.now(),
            x: (m.x + 0.5 - b[0]) / L,
            y: (m.y + 0.5 - b[1]) / L,
            s: (hv ? 0.34 : c === 'fist' || c === 'bite' ? 0.12 : 0.2) / Math.max(0.8, o.b.s || 1) ** 2,
          };
    }
    if (this.me && m.x === this.me.x && m.y === this.me.y)
      this.r.shake = Math.max(this.r.shake, c === 'crush' ? 7 : c === 'heavy' ? 5 : 3);
    else if ((c === 'crush' || c === 'heavy') && cheb(m.x, m.y, this.me?.x, this.me?.y) < 3)
      this.r.shake = Math.max(this.r.shake, 2.2);
  }
  // suono nello spazio: se in mezzo c'è un muro arriva ovattato
  sfx(k, x, y, o) {
    if (x == null || !this.me) return this.sound.fx(k, 0, 0, o);
    const dx = x - this.me.x,
      dy = y - this.me.y;
    return this.sound.fx(k, dx, dy, Math.abs(dx) + Math.abs(dy) > 1 && this.walled(x, y) ? { ...o, wall: 1 } : o);
  }
  walled(x, y) {
    const M = this.map,
      a = this.me;
    return M.b(x, y) !== M.b(a.x, a.y) || M.houseAt(x, y)?.id !== M.houseAt(a.x, a.y)?.id;
  }
  voice(o, s, v = 1) {
    if (o.b.ghost || o.f & 2) return;
    const k = o.b.r === 'human' ? (o.b.f ? 'female' : 'male') : MOBS[o.tp]?.snd;
    if (k)
      this.sound.voice(k, s, o.x - this.me.x, o.y - this.me.y, {
        v,
        r: (0.93 + ((o.id * 7) % 15) / 100) / (o.b.s || 1) ** 0.4,
        wall: this.walled(o.x, o.y),
      });
  }
  // pace o guerra: l'arma esce o rientra
  stance(o, w) {
    if (o.b.r !== 'human' || o.b.ghost) return;
    let W = null;
    for (const [l, t] of o.q || []) if ((l === 'rh' || l === 'lh') && ITEMS[t]?.wp) W = ITEMS[t];
    const g = W?.wp;
    this.sfx(
      !w
        ? W
          ? 'sheathe'
          : 'draw_fist'
        : !W || g.kind === 'knuckles'
          ? 'draw_fist'
          : g.ammo
            ? 'draw_gun'
            : ['plasma', 'thermo'].includes(g.kind)
              ? 'draw_plasma'
              : ['discsaw', 'chainsword'].includes(g.kind)
                ? 'draw_saw'
                : W.two || g.skill === 'maces'
                  ? 'draw_heavy'
                  : 'draw_blade',
      o.x,
      o.y,
    );
    const now = performance.now();
    if (w && W && !(o.an && now < o.anT + o.anD)) {
      o.an = 'draw';
      o.anT = now;
      o.anD = LONG.draw;
      o.tlk = null;
    }
  }
  // passi: il suono parte quando il piede tocca terra
  step(m) {
    const G0 = GAIT[m.b.r];
    if (!G0 || !this.me) return;
    const x = m.x,
      y = m.y,
      me = m === this.me,
      d = cheb(x, y, this.me.x, this.me.y);
    if (d > 11) return;
    const v = (me ? 0.75 : 1) * (m.gait === 'run' ? 1.1 : 0.7),
      s = m.b.s || 1;
    if (G0[2])
      this.sfx('st_' + surface(this.map, Math.round(m.rx), Math.round(m.ry)), x, y, {
        v: v * G0[2],
        r: 1 / s ** 0.3,
        gap: me ? 0 : 38,
      });
    if (G0[0]) this.sfx('st_' + G0[0], x, y, { v: v * G0[1], r: 1 / s ** 0.5 });
    if (m.b.r === 'human' && m.q.some((q) => (q[0] === 'torso' || q[0] === 'legs') && ITEMS[q[1]]?.mat === 'ingot'))
      this.sfx('st_armor', x, y, { v });
    if (G0[3] && d < 8) this.r.shake = Math.max(this.r.shake, G0[3] * (1 - d / 8) * s);
  }
  m_an(m) {
    const o = this.mobs.get(m.id);
    if (!o) return;
    if (m.d != null) o.d = m.d;
    const now = performance.now(),
      man = o.b.r === 'human';
    let a = m.a;
    if (o !== this.me && ['atk', 'atk2', 'shoot', 'cast'].includes(a)) o.atT = now;
    if (o === this.me && a.startsWith('hit')) this.attacked(now);
    if (a === 'die') {
      this.fell = [...(this.fell || []).filter((q) => now - q[2] < 900), [o.x, o.y, now, o.vd]];
      this.r.fx.death(o);
      a = deathOf(o.x, o.y);
      if (!['holo', 'wisp', 'tesla', 'bladeswarm', 'nano', 'snake'].includes(o.b.r))
        this.sfx(
          ['mech', 'golem', 'bike', 'gunship', 'aicore', 'android', 'wardroid', 'jet', 'eye', 'drone'].includes(o.b.r)
            ? 'fallmech'
            : 'fall',
          o.x,
          o.y,
          { at: 0.4, v: Math.min(1, o.b.s || 1) },
        );
      if ((m.id === this.combat || m.id === this.last.atk) && (MOBS[o.tp]?.hits?.[1] || 0) >= 95)
        setTimeout(() => this.run && this.sound.sting('win'), 650);
    } else if (a === 'hit' || a === 'hith') {
      if (now > (o.vT || 0) && Math.random() < (a === 'hith' ? 1 : 0.6)) {
        o.vT = now + 620;
        this.voice(o, 'hurt');
      }
      if (o.an && now < o.anT + o.anD) return;
    } else if ((a === 'atk' || a === 'atk2') && now > (o.vT || 0) && Math.random() < (man ? 0.3 : 0.5)) {
      o.vT = now + 1100;
      this.voice(o, 'atk', 0.9);
    }
    o.an = gesture(o, a);
    o.anT = now;
    o.anD =
      m.ms ||
      { atk: SLOW[o.an] || 440, atk2: SLOW[o.an] || 540, shoot: 460, hit: 280, cast: 900 }[m.a] ||
      (m.a === 'die' ? 760 : LONG[a] || 400);
    o.hs = null;
    if (man && !m.ms && (m.a === 'atk' || m.a === 'atk2')) o.anD *= 1.3; // il colpo arriva allo stesso istante, il rientro è più lungo
    // l'attrezzo del mestiere compare in mano solo per il tempo del gesto
    o.tlk = null;
    if (m.w && man && ITEMS[m.w] && !o.q.some((q) => q[1] === m.w)) {
      const T = ITEMS[m.w];
      o.tq = [...o.q.filter((q) => q[0] !== 'rh' && q[0] !== 'lh'), [T.ly || 'rh', m.w, T.h || 0x9aa4b8, 0, 0]];
      o.tlk = keyOf(o.b, o.tq);
    }
  }
  // chi mi sta colpendo? anche senza rispondere, la musica se ne accorge
  attacked(now) {
    let b = null,
      v = -1;
    for (const o of this.mobs.values())
      if (o !== this.me && now - (o.atT || 0) < 1800 && !(o.f & 64)) {
        const q = o.f & 128 ? 150 : MOBS[o.tp]?.hits?.[1] || 60;
        if (q > v) {
          v = q;
          b = o;
        }
      }
    if (b && v >= 20) {
      if (now - (this.under || 0) > 12000 || v >= (this.foeV || 0)) {
        this.foe = b.f & 128 ? 'pl' : b.tp;
        this.foeV = v;
      }
      this.under = now;
      this.music();
    }
  }
  m_fx(m) {
    if (m.k === 'podfall' && this.me) {
      const far = cheb(m.x, m.y, this.me.x, this.me.y);
      this.sound.fx('podfall', (m.x - this.me.x) / 3, (m.y - this.me.y) / 3);
      if (far > 20)
        setTimeout(() => {
          if (this.run) this.r.shake = Math.max(this.r.shake, 5);
        }, 1200);
    }
    this.r.fx.add(m);
    if (m.k === 'boom' || m.k === 'quake') this.r.shake = Math.max(this.r.shake, 4);
  }
  m_dmg(m) {
    const o = this.mobs.get(m.id);
    if (!o || !this.opt.dmg) return;
    this.dmgs.push({
      m: o,
      n: m.n,
      t: performance.now(),
      o: (Math.random() - 0.5) * 24,
      c: m.id === this.meId ? '#ff4a6a' : '#ffe14d',
    });
  }
  m_cmb(m) {
    this.combat = m.id;
    if (m.id) {
      this.last.atk = m.id;
      this.last.tgt = this.last.tgt || { mob: m.id };
      this.ui.healthBar(m.id, true);
      this.engage(m.id);
    } else this.chase = 0;
    this.fightT = performance.now();
    this.music();
  }
  m_gump(m) {
    this.ui.gump(m);
  }
  // il server chiude una finestra che non serve più
  m_gumpx(m) {
    this.ui.close('g' + m.key, true);
  }
  m_shop(m) {
    this.ui.shop(m);
  }
  m_craft(m) {
    this.ui.craft(m);
  }
  m_cinv(m) {
    this.ui.craftInv(m);
  }
  m_deck(m) {
    this.ui.deck(m);
  }
  m_paper(m) {
    this.ui.paper(m);
  }
  m_trade(m) {
    this.ui.trade(m);
  }
  m_tgt(m) {
    if (!m.id) {
      this.tgt = null;
      this.placing = false;
    } else {
      this.tgt = m;
      this.placing = m.k === 'house';
      this.sfx('ui_tgt');
      if (m.sp && this.queued) {
        const q = this.queued;
        this.queued = null;
        this.answer(q === 'me' ? { mob: this.meId } : { mob: this.last.tgt?.mob || this.last.atk });
      }
    }
    this.cursor();
  }
  m_cast(m) {
    this.casting = m.ms ? performance.now() + m.ms : 0;
    this.castMs = m.ms;
    if (this.me && !m.ms) this.me.an = this.me.an === 'cast' ? null : this.me.an;
    this.ui.castBar(m.ms);
  }
  m_band(m) {
    this.ui.castBar(m.ms, 'Garze', '#5affc0');
  }
  m_pos(m) {
    const o = this.me;
    this.pend = 0;
    this.chP = null;
    if (m.tp) this.chase = 0;
    if (!o) {
      this.pos = m;
      return;
    }
    const far = m.tp || cheb(o.rx, o.ry, m.x, m.y) > 2;
    o.x = m.x;
    o.y = m.y;
    o.d = m.d;
    if (far) {
      place(o, m.x, m.y);
      this.r.fx.clear();
      this.r.life.clear();
      this.r.frame = 0;
      if (m.tp) this.under = -1e9;
    } else this.slide(o, m.ms || 90);
    if (this.vg) this.vg.g = 0;
    this.nextStep = performance.now() + 120;
    this.music();
    this.radT = 0;
    this.ui.moved();
  }
  m_ok() {
    this.pend = Math.max(0, this.pend - 1);
  }
  m_reg(m) {
    this.region = m.n;
    this.ui.region(m.n);
    if (!this.seen) this.seen = new Set(store.get('visti', []));
    if (!this.seen.has(m.n)) {
      if (this.seen.size) this.sound.sting('found');
      this.seen.add(m.n);
      store.set('visti', [...this.seen]);
    }
    this.music();
  }
  m_weather(m) {
    this.rain = m.rain;
    this.music();
  }
  m_time(m) {
    this.t0 = m.time;
    this.time0 = performance.now();
  }
  m_house(m) {
    this.map.removeHouse(m.id);
    this.map.addHouse(m);
    this.houseChunks(m);
  }
  m_hrm(m) {
    const h = this.map.houses.get(m.id);
    this.map.removeHouse(m.id);
    if (h) this.houseChunks(h);
  }
  houseChunks(h) {
    for (let y = (h.y - 1) >> 3; y <= (h.y + h.h) >> 3; y++)
      for (let x = (h.x - 1) >> 3; x <= (h.x + h.w) >> 3; x++) this.r.chunks.m.delete(x * 1000 + y);
  }
  m_held(m) {
    this.held = m.it;
    this.ui.held(m.it, m.src);
  }
  m_unheld() {
    this.held = null;
    this.ui.held(null);
  }
  m_nopick() {
    this.held = null;
    this.ui.held(null);
    this.sfx('ui_no');
  }
  m_death() {
    this.sound.fx('death');
    this.ui.banner('SEI MORTO', 'Cerca un medico o una capsula di clonazione');
    this.music();
  }
  m_alive() {
    this.ui.banner('REBOOT COMPLETATO', '');
    this.music();
  }
  m_chars(m) {
    this.onLeave('chars', m);
  }
  m_kick(m) {
    this.onLeave('kick', m);
  }
  m_err(m) {
    this.onLeave('err', m);
  }
  // incarico in corso e compagni di gruppo
  m_job(m) {
    this.job = m.n ? m : null;
    this.ui.jobBox(this.job);
  }
  m_jobok(m) {
    this.sound.sting('win');
    this.ui.banner('INCARICO COMPLETATO', `${m.n}, ${m.pay} crediti`);
    if (this.me) this.r.fx.add({ k: 'boost', id: this.meId, x: this.me.x, y: this.me.y, w: '+' + m.pay });
  }
  m_pm(m) {
    this.ui.private(m);
  }
  m_chat(m) {
    this.ui.prefill(m.x);
  }
  m_pty(m) {
    this.party = m.l;
    this.ui.partyBox(m.l);
  }
  // primi passi e giro della città
  m_guide(m) {
    const was = this.guide;
    this.guide = m.n ? m : null;
    this.ui.guideBox(this.guide, was);
  }
  // trama, notizie ed eventi del mondo
  m_story(m) {
    this.story = m.n ? m : null;
    this.ui.storyBox(this.story);
  }
  m_chapter(m) {
    this.ui.chapter(m);
    this.sound.fx('chapter');
  }
  m_news(m) {
    this.ui.news(m.x);
  }
  // com'è finita la trama: chi ha riaperto il cielo, di notte lo vede
  m_end(m) {
    this.clear = m.k === 'wake';
  }
  m_ev(m) {
    const was = this.ev;
    this.ev = m.k ? { ...m, end: performance.now() + m.left } : null;
    this.skyEv = m.k === 'sky';
    this.ui.evBox(this.ev, this.ev && was?.k === m.k && was?.n === m.n);
    if (m.k === 'sky' && was?.k !== 'sky') this.sound.sting('found');
  }
  // chi ha la nostra roba, o i resti in cui è finita
  m_swag(m) {
    const was = this.swag?.length || 0;
    this.swag = m.l.length ? m.l : null;
    this.swagIds = new Set(m.l.map((q) => q[5]));
    this.ui.swagBox(this.swag, was);
  }
  // un ladro in fuga: finché è a portata di voce si possono chiamare le guardie
  m_cry(m) {
    this.ui.cryBox(m.ms, m.id);
    this.sfx('ui_tgt');
  }
  // quanto è buio il blackout qui, da 0 a 1, con le luci che sfarfallano quando va e quando torna
  blackout(now) {
    const on =
      this.ev?.k === 'blackout' && this.me && this.map.cityAt(this.me.x, this.me.y)?.id === this.ev.city ? 1 : 0;
    if (on !== this.bkOn) {
      if (this.bkOn !== undefined) this.sound.fx(on ? 'powerdown' : 'powerup');
      this.bkOn = on;
      this.bkT = now;
    }
    const t = now - (this.bkT || 0);
    return t < 1500 && this.bkT
      ? (Math.sin(t * 0.021) + Math.sin(t * 0.047 + 2) > (on ? 1.2 - t / 700 : t / 700 - 1.2) ? 1 : 0) * (on ? 1 : 1)
      : on;
  }
  // dove andare: incarico, segnaposto sulla mappa, gruppo. [x, y, colore, testo]
  goals() {
    const L = [],
      me = this.me;
    if (this.guide) {
      // durante i primi passi c'è una freccia sola
      const o = this.mobs.get(this.guide.who); // il mercante giusto, se si vede, si segue passo per passo
      if (this.guide.to) L.push([...(o ? [o.x, o.y] : this.guide.to), '#5affc0', '']);
      return L;
    }
    if (this.job?.to) L.push([...this.job.to, '#ffe14d', '']);
    if (this.story?.to) L.push([...this.story.to, '#40f0ff', '']);
    if (this.ev?.to) L.push([...this.ev.to, '#ff9a3a', '']);
    if (this.way) {
      if (cheb(me.x, me.y, ...this.way) < 3) this.setWay(null);
      else L.push([...this.way, '#ff4ad8', '']);
    }
    // chi si vede si segue passo per passo, degli altri si sa dov'erano qualche secondo fa
    for (const [, x, y, , , id] of this.swag || []) {
      const o = this.mobs.get(id);
      // chi si vede ha già il segno sulla testa: la freccia serve solo se è fuori dallo schermo
      L.push([o ? o.x : x, o ? o.y : y, '#ff4a5a', o ? ' ' : '']);
    }
    for (const q of this.party || []) if (q[2] >= 0) L.push([q[4], q[5], '#7dc8ff', q[1]]);
    return L;
  }
  setWay(w) {
    this.way = w;
    store.set('segnaposto', w);
  }
  m_way(m) {
    this.setWay([m.x, m.y]);
    this.sfx('mark');
    this.sys('Segnaposto messo: segui la freccia viola.');
  }
  m_gb(m) {
    this.ui.board(m);
  }
  // la cosa più vicina con cui si può fare qualcosa: porte, resti, mercanti, terminali
  handy() {
    const me = this.me,
      C = [],
      // durante il giro della città vince ciò che indica la freccia, se lo si vede: dietro lo stesso bancone lavorano altri mercanti
      G = this.guide?.k === 'tour' && !this.guide.dead ? this.guide : null,
      sees = (x, y, D = this.shutDoors()) => this.map.los(me.x, me.y, x, y, (a, b) => D.has(key(a, b)));
    if (vehOf(me) || me.rd) return this.use(this.meId);
    for (const m of this.mobs.values())
      if (m.b.r === 'veh') {
        const d = cheb(m.x, m.y, me.x, me.y),
          V = VEH[m.b.v];
        if (d <= (V.trunk ? 3 : 2) + (V.water ? 2 : 0))
          C.push([
            d / 2 + 0.2,
            () => {
              this.last.use = m.id;
              this.send({ t: 'use', id: m.id, go: this.vehs?.some((q) => q[0] === m.id) ? 1 : 0 });
            },
          ]);
      }
    for (const it of this.items.values()) {
      if (it.c) continue;
      const d = cheb(it.x, it.y, me.x, me.y),
        T = ITEMS[it.i];
      if (d > 2 || !T || ['field', 'ftrap', 'campfire'].includes(it.i)) continue;
      if (it.i === 'crop') {
        C.push([d + 0.2, () => this.use(it.id)]);
        continue;
      }
      if (it.i === 'door') C.push([d + 0.4, () => this.use(it.id)]);
      else if (it.i === 'corpse' || T.cont) C.push([d - 0.5, () => this.use(it.id)]);
      else if (!T.furn && !T.blk) C.push([d + 0.2, () => this.ui.grab(it)]);
    }
    for (const m of this.mobs.values())
      if (m.f & 256 && m.vis !== false) {
        const d = cheb(m.x, m.y, me.x, me.y);
        if (d <= 4) C.push([d / 2 + (m.id === G?.who && sees(m.x, m.y) ? -9 : 0.6), () => this.use(m.id)]);
      }
    for (let y = -2; y <= 2; y++)
      for (let x = -2; x <= 2; x++) {
        const s = this.map.s(me.x + x, me.y + y);
        if (s && STATICS[s].use)
          C.push([
            Math.max(Math.abs(x), Math.abs(y)) + (G?.to?.[0] === me.x + x && G.to[1] === me.y + y ? -9 : 0.3),
            () => this.send({ t: 'static', x: me.x + x, y: me.y + y }),
          ]);
      }
    if (!C.length) return this.sys('Non c’è niente da usare qui vicino.');
    C.sort((a, b) => a[0] - b[0])[0][1]();
  }
  m_sw(m) {
    const was = this.sw;
    this.sw = m.n ? m : null;
    this.ui.swBox(this.sw);
    if (this.sw && !was) this.sound.sting('found');
  }
  // antenna contesa nei paraggi, e quelle di tutto il continente per la mappa
  m_turf(m) {
    this.turf = m.n ? m : null;
    this.ui.turfBox(this.turf);
  }
  m_turfs(m) {
    this.turfs = m.l;
  }
  m_duel(m) {
    this.duel = m.a ? m : null;
    this.ui.duelBox(this.duel);
  }
  m_swb(m) {
    this.ui.banner(m.b, m.a);
    this.sound.fx('chapter');
  }
  m_trk(m) {
    this.track = m.x != null ? [m.x, m.y] : null;
  }
  m_music(m) {
    this.juke = m.k === 'off' ? null : m.k;
    this.jukeAt = this.me ? [this.me.x, this.me.y] : null;
    this.music();
  }

  // ============================================================ musica e ambiente
  // che posto è: si ricalcola di rado, e il bioma cambia solo se il nuovo dura qualche secondo
  place() {
    const now = performance.now(),
      me = this.me,
      P = this.pl;
    if (P && now - P.t < 700 && cheb(P.x, P.y, me.x, me.y) < 4) return P.sc;
    const sc = scene(this.map, me.x, me.y, { night: this.daylight() < 0.4, rain: this.rain }),
      o = P?.sc,
      near = o && !o.level && !sc.level && cheb(P.x, P.y, me.x, me.y) < 24;
    if (near && sc.biome !== o.biome && !sc.city === !o.city) {
      if (this.bc !== sc.biome) {
        this.bc = sc.biome;
        this.bcT = now;
      }
      if (now - this.bcT < 5000) sc.biome = o.biome;
    } else this.bc = null;
    this.pl = { t: now, x: me.x, y: me.y, sc };
    return sc;
  }
  music() {
    if (!this.me) return;
    const sc = this.place(),
      now = performance.now();
    if (this.juke && this.jukeAt && cheb(this.me.x, this.me.y, ...this.jukeAt) > 22) this.juke = null;
    let f = null;
    if (this.combat && now - (this.fightT || 0) < 20000) {
      const t = this.mobs.get(this.combat);
      if (t && !(now - (this.under || -1e9) < 12000 && (this.foeV || 0) > (MOBS[t.tp]?.hits?.[1] || 0)))
        this.foe = t.f & 128 ? 'pl' : t.tp;
      f = this.foe;
    } else if (now - (this.under || -1e9) < 12000) f = this.foe;
    let k = musicFor(sc, { dead: this.st?.dead, fight: f, juke: this.onAir() || this.juke });
    if (k !== this.mk && FIGHT.has(this.mk) && k !== 'death' && !FIGHT.has(k) && now < (this.mkT || 0)) k = this.mk;
    if (k !== this.mk) {
      this.mk = k;
      this.mkT = now + 9000;
    }
    this.sound.play(k, {
      war: this.st?.war && !this.st.dead,
      night:
        sc.night && !['wild2', 'cityn', 'bar', 'death'].includes(k) && !FIGHT.has(k) && !this.juke && !this.onAir(),
    });
  }
  ambience(now) {
    if (now < (this.amT || 0)) return;
    this.amT = now + 600;
    const sc = this.place(),
      S = this.sound,
      B = bedsFor(this.opt.rain ? sc : { ...sc, rain: false }),
      n = nearby(this.map, this.me.x, this.me.y);
    for (const k of ['fire', 'hum']) if (n[k] != null) B[k] = Math.max(0, 1 - n[k] / 8) * (k === 'hum' ? 0.6 : 1);
    {
      let n = 0;
      for (const m of this.mobs.values())
        if (
          m !== this.me &&
          m.b.r === 'human' &&
          !m.b.ghost &&
          !(m.f & 64) &&
          m.vis !== false &&
          cheb(m.x, m.y, this.me.x, this.me.y) < 13
        )
          n++;
      if (n > 3 && sc.room !== 'bar') B.crowd = Math.min(1, (n - 3) / 9) * (sc.night ? 0.7 : 1);
    }
    if (this.bkOn) for (const k of ['city', 'village', 'hum', 'indoor']) if (B[k]) B[k] *= 0.12;
    if (this.me.f & 8) B.hum = Math.max(B.hum || 0, this.me.moving ? 0.9 : 0.5);
    if (this.st?.dead) for (const k in B) B[k] *= 0.35;
    S.beds(B);
    S.room(roomFor(sc));
    S.scatter(shotsFor(this.bkOn ? { ...sc, dark: 1 } : sc), now, 1 + (B.crowd || 0) * 0.4);
    if (now > (this.idT || 0)) {
      this.idT = now + 1800 + Math.random() * 3200;
      const l = [...this.mobs.values()].filter(
        (m) => m.b.r !== 'human' && m.b.r !== 'veh' && m.vis !== false && cheb(m.x, m.y, this.me.x, this.me.y) < 11,
      );
      if (l.length) this.voice(l[Math.floor(Math.random() * l.length)], 'idle');
    }
    // cuore in gola quando la vita è agli sgoccioli
    const h = this.st?.h;
    if (h && !this.st.dead && h[0] < h[1] * 0.28 && now > (this.hrT || 0)) {
      this.hrT = now + 700 + (h[0] / h[1]) * 1500;
      S.fx('heart');
    }
    for (const m of this.mobs.values())
      if (m.b.r === 'human') {
        const s = STATICS[this.map.s(m.x, m.y)];
        m.sit = !!s && (s.key === 'chair' || s.key === 'bench');
        if (m.sit && !m.moving && !(m.f & 1)) m.d = 4;
      }
  }

  // ============================================================ ciclo
  frame() {
    const now = performance.now();
    if (!this.me) return;
    const dt = Math.min(80, now - (this.lastF || now));
    this.lastF = now;
    this.skyOn = this.skyEv || (this.clear && !this.rain && this.daylight() < 0.2);
    for (const m of this.mobs.values()) move(m, now, dt);
    this.steer(now);
    this.cockpit(now);
    if (now > (this.hovT || 0)) {
      this.hovT = now + 70;
      this.hover = this.over ? this.r.pick(this.mx, this.my) : null;
      this.cursor();
      if (this.combat) {
        const t = this.mobs.get(this.combat);
        if (!t || (now - (this.fightT || 0) > 20000 && t.h === (this.fh || 0))) {
          if (FIGHT.has(this.mk)) {
            this.fightT = 0;
            this.music();
          }
        } else if (t.h !== this.fh) {
          this.fh = t.h;
          this.fightT = now;
        }
      }
    }
    if (now > (this.musT || 0)) {
      this.musT = now + 2500;
      this.music();
      this.ui.tick();
    }
    this.ambience(now);
    this.r.draw(now);
  }
  blocked(x, y, d) {
    const gh = this.st?.dead,
      B = (a, b) => this.map.blocked(a, b) || (!gh && (this.solidItem(a, b) || this.vehTile(a, b)));
    const nx = x + DX[d],
      ny = y + DY[d];
    if (B(nx, ny)) return true;
    if (d & 1 && (B(x + DX[d], y) || B(x, y + DY[d]))) return true;
    if (!gh && this.st && this.st.sm[0] < this.st.sm[1])
      for (const m of this.mobs.values())
        if (m !== this.me && m.x === nx && m.y === ny && !m.b.ghost && !(m.f & 2)) return true;
    return false;
  }
  solidItem(x, y) {
    for (const it of this.items.values())
      if (it.x === x && it.y === y) {
        const T = ITEMS[it.i];
        if (T.blk && !(it.i === 'door' && it.o)) return it;
        if (it.fc === 'wall' || it.fc === 'energy') return it;
      }
    return null;
  }
  // dove si vuole andare: { d, run } oppure niente
  wish(now) {
    let d = -1,
      run = true;
    const k = this.keys,
      U = k.has('up'),
      D = k.has('down'),
      L = k.has('left'),
      R = k.has('right');
    if (this.moveBtn || U || D || L || R) this.chase = 0;
    if (this.moveBtn) {
      const dx = this.mx - innerWidth / 2,
        dy = (this.my - innerHeight / 2 - 10) * 2,
        r = Math.hypot(dx, dy);
      if (r < 14) return null;
      const a = Math.atan2(dy, dx);
      d = (Math.round((a * 4) / Math.PI) + 9 + 8) % 8;
      run = r > Math.min(230, innerWidth * 0.17);
    } else if (U || D || L || R) {
      const x = (R ? 1 : 0) - (L ? 1 : 0),
        y = (D ? 1 : 0) - (U ? 1 : 0);
      if (!x && !y) return null;
      d = { '0,-1': 7, '1,-1': 0, '1,0': 1, '1,1': 2, '0,1': 3, '-1,1': 4, '-1,0': 5, '-1,-1': 6 }[`${x},${y}`];
      run = !k.has('slow');
    } else if (this.chase) return this.chaseWish(now);
    else if (this.follow) {
      const m = this.mobs.get(this.follow);
      if (!m || cheb(m.x, m.y, this.me.x, this.me.y) <= (vehOf(this.me) ? 4 : 1)) return null;
      d = dirTo(this.me.x, this.me.y, m.x, m.y);
    } else return null;
    return { d, run: run || !!this.opt.alwaysRun };
  }
  steer(now) {
    if (now < this.nextStep || !this.st || this.me.rd || this.frozen) return;
    const V = vehOf(this.me);
    if (V) return this.drive(now, V);
    if (this.st.para > 0 || (this.casting && now < this.casting) || this.pend > 5) return;
    const w = this.wish(now);
    if (!w) return;
    const { d, run } = w;
    if (this.st.sm[0] <= 0 && !this.st.dead) {
      this.nextStep = now + 500;
      this.send({ t: 'walk', d, r: 0, s: ++this.seq });
      return;
    }
    const me = this.me;
    let q = -1;
    for (const o of [0, 1, -1]) {
      const e = (d + o + 8) % 8;
      if (!this.blocked(me.x, me.y, e)) {
        q = e;
        break;
      }
    }
    // se urti il muro accanto a una porta, ti allinei da solo
    if (q < 0 && !(d & 1))
      for (const o of [2, -2]) {
        const e = (d + o + 8) % 8,
          X = me.x + DX[e] + DX[d],
          Y = me.y + DY[e] + DY[d];
        if (
          [...this.items.values()].some((i) => i.i === 'door' && i.x === X && i.y === Y) &&
          !this.blocked(me.x, me.y, e)
        ) {
          q = e;
          break;
        }
      }
    if (q < 0) {
      this.chP = null;
      if (me.d !== d) {
        me.d = d;
        this.send({ t: 'turn', d });
      }
      const it =
        this.solidItem(me.x + DX[d], me.y + DY[d]) ||
        (d & 1 ? this.solidItem(me.x + DX[d], me.y) || this.solidItem(me.x, me.y + DY[d]) : null);
      if (it && it.i === 'door' && now > (this.doorT || 0) && this.opt.autodoor) {
        this.doorT = now + 900;
        this.send({ t: 'use', id: it.id });
      }
      this.nextStep = now + 80;
      return;
    }
    const mt = me.f & 8 || this.st.dead,
      dl = this.st.dead ? 200 : mt ? (run ? MRUN_MS : MWALK_MS) : run ? RUN_MS : WALK_MS;
    me.x += DX[q];
    me.y += DY[q];
    me.d = q;
    me.run = run;
    if (w.ch) this.chased(q);
    slide(me, now, dl + 12);
    this.nextStep = Math.max(now, this.nextStep + dl) - (now - this.nextStep < 40 ? 0 : 0);
    if (this.nextStep < now + dl - 30) this.nextStep = now + dl;
    this.pend++;
    this.send({ t: 'walk', d: q, r: run ? 1 : 0, s: ++this.seq });
    this.ui.moved();
  }

  // ============================================================ bersaglio e uso
  answer(q) {
    const t = this.tgt;
    if (!t) return;
    if (!q.cancel && (q.mob || q.it)) this.last.tgt = q;
    this.tgt = null;
    this.placing = false;
    this.cursor();
    this.send({ t: 'tgt', id: t.id, ...q });
  }
  cancelTarget() {
    if (this.tgt) this.answer({ cancel: 1 });
  }
  targetWorld() {
    const t = this.tgt,
      p = this.r.pick(this.mx, this.my, t.k === 'mob' ? { mobs: 1 } : {});
    if (t.k !== 'loc' && t.k !== 'house') {
      if (p?.m) return this.answer({ mob: p.m.id });
      if (p?.it && p.it.i !== 'door') return this.answer({ it: p.it.id });
      if (t.k === 'mob') return this.sys('Devi indicare una persona o una creatura.');
      if (p?.st) return this.answer({ x: p.tx, y: p.ty });
      if (t.k === 'item') return this.answer({ cancel: 1 });
    } else if (t.k === 'loc' && p?.m) return this.answer({ x: p.m.x, y: p.m.y });
    const [x, y] = this.r.toTile(this.mx, this.my);
    this.answer({ x, y });
  }
  use(id) {
    this.last.use = id;
    this.send({ t: 'use', id });
  }
  castSpell(id) {
    this.last.spell = id;
    this.send({ t: 'cast', sp: id });
  }
  war(v) {
    this.send({ t: 'war', v: v ? 1 : 0 });
    if (this.me && !this.st?.dead && (this.me.f & 1) !== (v ? 1 : 0)) this.stance(this.me, v);
    if (this.me) this.me.f = v ? this.me.f | 1 : this.me.f & ~1;
    if (this.st) this.st.war = v ? 1 : 0;
    if (!v) this.combat = this.chase = 0;
    this.cursor();
    this.ui.stat(this.st, this.st);
    this.music();
  }
  cursor() {
    const v = this.dom.stage,
      c = this.tgt ? (this.tgt.bad ? 'tgtbad' : 'tgt') : this.st?.war ? 'war' : 'norm';
    if (v.dataset.cur !== c) v.dataset.cur = c;
    this.ui?.padEl.classList.toggle('tgt', !!this.tgt);
  }
  nearest() {
    let b = null,
      bd = 99;
    for (const m of this.mobs.values()) {
      if (
        m === this.me ||
        m.b.ghost ||
        m.no === 7 ||
        m.no === 1 ||
        m.no === 2 ||
        m.vis === false ||
        m.f & 64 ||
        m.b.r === 'veh'
      )
        continue;
      // conigli e capre non sono nemici: prima viene chi può fare del male
      const T = MOBS[m.tp],
        meek = T?.ai === 'animal' && !T.aggro && (T.karma || 0) >= 0,
        d = cheb(m.x, m.y, this.me.x, this.me.y) + (meek ? 14 : 0);
      if (d < bd) {
        bd = d;
        b = m;
      }
    }
    return b;
  }

  // ============================================================ mouse, tocco, tastiera
  bind() {
    this.ls = [];
    const on = (t, e, f, o) => {
        t.addEventListener(e, f, o);
        this.ls.push([t, e, f, o]);
      },
      S = this.dom.stage;
    let down = null,
      tap = null;
    on(S, 'contextmenu', (e) => e.preventDefault());
    on(window, 'pointermove', (e) => {
      this.mx = e.clientX;
      this.my = e.clientY;
      this.over = e.target === S || e.target === this.dom.view || e.target === this.dom.ov;
      if (down && !this.held && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) {
        const p = down.p;
        if (down.touch) {
          this.moveBtn = true;
        } else if (p?.it && p.it.i !== 'door') {
          down = null;
          this.ui.beginDrag(p.it, false);
          return;
        } else if (p?.m && p.m !== this.me) {
          this.ui.healthBar(p.m.id, false, e.clientX, e.clientY);
          down = null;
        }
        if (!down?.touch) down = null;
      }
      this.ui.dragMove(e);
    });
    on(S, 'pointerdown', (e) => {
      this.sound.start();
      this.ui.blurChat();
      this.mx = e.clientX;
      this.my = e.clientY;
      if (e.pointerType === 'touch') {
        const p = this.r.pick(this.mx, this.my);
        down = { x: e.clientX, y: e.clientY, p: null, touch: 1, tp: p, t: performance.now() };
        this.holdT = setTimeout(() => {
          if (down?.touch && !p) this.moveBtn = true;
        }, 170);
        return;
      }
      if (e.button === 2) {
        this.moveBtn = true;
        this.follow = 0;
        return;
      }
      if (e.button !== 0) return;
      if (this.tgt) return this.targetWorld();
      if (this.held) return;
      down = { x: e.clientX, y: e.clientY, p: this.r.pick(e.clientX, e.clientY) };
    });
    on(window, 'pointerup', (e) => {
      clearTimeout(this.holdT);
      if (e.pointerType === 'touch') {
        const mv = this.moveBtn;
        this.moveBtn = false;
        if (down?.touch && !mv) {
          if (this.tgt) {
            down = null;
            return this.targetWorld();
          }
          const p = down.tp,
            now = performance.now();
          if (tap && now - tap.t < 420) {
            this.click(p, true);
            tap = null;
          } else {
            this.click(p, false);
            tap = { t: now };
          }
        }
        down = null;
        this.ui.drop(e);
        return;
      }
      if (e.button === 2) {
        this.moveBtn = false;
        return;
      }
      if (this.held || this.ui.drag) {
        this.ui.drop(e);
        down = null;
        return;
      }
      if (down) {
        this.click(down.p, false);
        down = null;
      }
    });
    on(S, 'dblclick', (e) => {
      if (e.button === 0 && !this.tgt) this.click(this.r.pick(e.clientX, e.clientY), true);
    });
    on(window, 'blur', () => {
      this.keys.clear();
      this.moveBtn = false;
      this.allNames = false;
    });
    on(window, 'resize', () => {
      this.r.resize();
      this.ui.resize();
    });
    on(
      S,
      'wheel',
      (e) => {
        const z = Math.max(1, Math.min(5, this.r.zoom + (e.deltaY < 0 ? 1 : -1)));
        if (z !== this.r.zoom) {
          this.opt.zoom = z;
          this.opt.save();
          this.r.resize();
        }
      },
      { passive: true },
    );
    on(window, 'keydown', (e) => {
      const T = e.target;
      if (T.tagName === 'INPUT' || T.tagName === 'TEXTAREA' || T.tagName === 'SELECT' || this.frozen) {
        return;
      }
      this.sound.start();
      if (e.code === 'Escape') {
        this.ui.mcRun = null;
        if (this.tgt) return this.cancelTarget();
        return this.ui.closeTop();
      }
      if (e.code === 'Enter' || e.code === 'NumpadEnter') {
        e.preventDefault();
        return this.ui.focusChat();
      }
      if (this.ui.macroKey(e)) {
        e.preventDefault();
        return;
      }
      if (e.ctrlKey && e.shiftKey) this.allNames = true;
      if (e.code === 'AltLeft' || e.code === 'AltRight') {
        e.preventDefault();
        this.allNames = true;
        return;
      }
      if (e.ctrlKey || e.metaKey) return;
      const act = actionOf(e.code);
      if (e.code === 'Tab') e.preventDefault();
      if (!act) return;
      if (HOLD.has(act)) {
        this.keys.add(act);
        if (act !== 'slow') e.preventDefault();
        return;
      }
      e.preventDefault();
      if (!e.repeat) this.ui.act(act);
    });
    on(window, 'keyup', (e) => {
      this.keys.delete(actionOf(e.code));
      if (/^(Alt|Control|Shift)/.test(e.code)) this.allNames = false;
    });
  }
  click(p, dbl) {
    if (!p) return;
    if (p.m) {
      if (dbl) {
        if (p.m === this.me) return this.use(this.meId);
        this.use(p.m.id);
        if (this.st?.war) this.last.atk = p.m.id;
      } else this.send({ t: 'look', id: p.m.id });
      return;
    }
    if (p.it) {
      if (dbl) this.use(p.it.id);
      else if (p.it.i !== 'door') this.send({ t: 'look', id: p.it.id });
      return;
    }
    if (p.st) {
      if (dbl) this.send({ t: 'static', x: p.tx, y: p.ty });
      else {
        const T = STATICS[p.st],
          [x, y] = this.r.toScreen(p.tx + 0.5, p.ty + 0.5);
        this.ui.float(T.n, x, y - 60);
      }
    }
  }
}
Object.assign(Game.prototype, DRIVE, CHASE);
export { SPELLS, SECTOR, key };
