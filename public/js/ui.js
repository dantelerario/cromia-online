// Interfaccia a finestre trascinabili nello spirito dei gump di UO: paperdoll, zaini, cyberdeck, mercanti, fabbricazione.
import { ITEMS, METALS, itemHue } from '../shared/items.js';
import { SKILLS, SKILL_IDS, SKILL_GROUPS } from '../shared/skills.js';
import { SPELLS, SPELL_IDS } from '../shared/spells.js';
import { CRAFTS, RECIPES, craftChance, recipeName } from '../shared/craft.js';
import { WorldMap } from './worldmap.js';
import { MAP_H, OVER_W, NOTO_COLOR, LAYER_NAMES, hash2 } from '../shared/const.js';
import { itemModel } from './models.js';
import { portrait } from './figure.js';
import { itemSolid, WEAR } from './solid.js';
import { WEAPONS } from './arms.js';
import { stage } from './stage.js';
import { newCanvas, hex } from './raster.js';
import { store } from './store.js';
import { DESK, areaEl, mapEl } from './desk.js';
import { CLASSIC } from './classicui.js';
import { ACTIONS, bind, codeOf, isChanged, keyOf, resetKeys, touch } from './keys.js';
import { LANGS, fill, lang, locale, named, tr } from '../shared/lang.js';

// sigla di un'abilità nella barra rapida: le prime lettere di ogni parola, una riga ciascuna
const short = (n) =>
  n
    .split(' ')
    .filter((q) => q.length > 2)
    .slice(0, 2)
    .map((q, i, L) => q.slice(0, L.length > 1 ? 4 : 6))
    .join('\n');
// schermo da telefono: stretto, oppure basso e senza mouse. Le stesse condizioni sono in fondo al foglio di stile
const PHONE = matchMedia('(max-width: 820px), (pointer: coarse) and (max-height: 600px)');
export const phone = () => PHONE.matches;
// finestre che appartengono a un posto o a una persona
const PLACE = new Set(
  'vm train chk petshop petsell gar hs barb hire fac ng bod core seeds cat clean vst vlo bounty gate vend juke bb bbr bbw pv pvb sw arena turf mark'.split(
    ' ',
  ),
);
const VEH_K = {
  vespide: 1.95,
  duna: 1.6,
  corvo: 1.55,
  lama: 1.65,
  trottola: 0.86,
  mulo: 0.8,
  bisonte: 0.84,
  cometa: 0.88,
  zaffiro: 0.84,
  razza: 1.45,
  cormorano: 0.62,
};

// Testi e suggerimenti scritti con h() passano dalla traduzione: qui sta quasi tutta l'interfaccia. Le parole di chi gioca
// (chat, nomi, quaderni) non si toccano: si passano con raw().
const SAID = new Set(['title', 'placeholder', 'aria-label']);
export const raw = (x) => document.createTextNode(x ?? '');
export function h(tag, at = {}, ...ch) {
  const e = document.createElement(tag);
  for (const k in at) {
    const v = SAID.has(k) ? tr(at[k]) : at[k];
    if (v == null || v === false) continue;
    if (k === 'class') e.className = v;
    else if (k.startsWith('on')) e.addEventListener(k.slice(2), v);
    else if (k === 'style') e.style.cssText = v;
    else if (k in e && k !== 'list') e[k] = v;
    else e.setAttribute(k, v);
  }
  for (const c of ch.flat()) if (c != null && c !== false) e.append(c.nodeType ? c : raw(tr(c)));
  return e;
}
const icons = new Map(),
  WPN = new Set(WEAPONS.filter((g) => g !== 'deck'));
export function icon(i, hue, scale = 2) {
  const T = ITEMS[i];
  if (!T) return h('span');
  const wear = WEAR.has(T.ly) && !T.wp && !T.shield,
    k = `${wear ? i : T.g}|${hue}`,
    big = T.furn || T.blk || ['locker', 'safe', 'crate'].includes(T.g),
    z = big ? 0.62 : WPN.has(T.g) ? 1.45 : 1.25,
    S = stage(),
    dpr = S.gl ? Math.min(3, window.devicePixelRatio || 1) : 1;
  let s = icons.get(k + scale);
  if (!s) {
    if (S.gl) {
      const m = itemSolid(T.g, hue ?? T.h, 3, true, i);
      if (m) {
        S.begin(1);
        S.still(m, z * scale * dpr, (c, q) => {
          s = { c, w: q.w, h: q.h, k: 1 / dpr };
        });
        S.flush({ line: dpr > 1 ? 2 : 1 });
      }
    }
    if (!s) {
      s = itemModel(T.g, hue ?? T.h, 3).render({ zoom: z });
      s.k = scale;
    }
    icons.set(k + scale, s);
    if (icons.size > 900) icons.delete(icons.keys().next().value);
  }
  const c = newCanvas(s.w, s.h);
  c.getContext('2d').drawImage(s.c, 0, 0);
  c.style.width = s.w * s.k + 'px';
  c.style.height = s.h * s.k + 'px';
  c.className = s.k < 2 ? 'ico hd' : 'ico';
  return c;
}
// Sigillo a pixel di ogni programma, colorato in base alla natura
const SC = { bad: '#ff4a7a', good: '#5affc0', field: '#ffb03a', summon: '#b06aff', travel: '#40f0ff' };
export function sigil(id) {
  const s = SPELLS[id],
    c = newCanvas(18, 18),
    g = c.getContext('2d'),
    t = /field|wall/.test(id)
      ? 'field'
      : /summon|blades|vortex|daemon|ele$/.test(id)
        ? 'summon'
        : /recall|gate|mark|teleport/.test(id)
          ? 'travel'
          : s.bad
            ? 'bad'
            : 'good';
  g.fillStyle = '#140d22';
  g.fillRect(0, 0, 18, 18);
  g.fillStyle = SC[t];
  for (let y = 0; y < 7; y++)
    for (let x = 0; x < 4; x++)
      if (hash2(x + s.idx * 7, y, 99) > 0.52 || (x === 3 && y === 3)) {
        g.globalAlpha = 0.6 + 0.4 * hash2(x, y, s.idx);
        g.fillRect(2 + x * 2, 2 + y * 2, 2, 2);
        g.fillRect(14 - x * 2, 2 + y * 2, 2, 2);
      }
  g.globalAlpha = 1;
  c.className = 'ico sig';
  return c;
}
// I colori scuri si schiariscono finché si leggono sullo sfondo del registro (contrasto di almeno 4,5 a 1 anche davanti a un tetto bianco)
const LEG = new Map();
export function legible(c) {
  if (LEG.has(c)) return LEG.get(c);
  let v = /^#[0-9a-f]{6}$/i.test(c) ? [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)) : null;
  if (v) {
    const lum = (q) => {
      const [a, b, d] = q.map((k) => (k / 255 <= 0.04045 ? k / 255 / 12.92 : ((k / 255 + 0.055) / 1.055) ** 2.4));
      return 0.2126 * a + 0.7152 * b + 0.0722 * d;
    };
    for (let i = 0; i < 20 && lum(v) < 0.27; i++) v = v.map((k) => Math.round(k + (255 - k) * 0.08));
  }
  const o = v ? '#' + v.map((k) => k.toString(16).padStart(2, '0')).join('') : c;
  LEG.set(c, o);
  return o;
}
const pct = (a, b) => `${Math.max(0, Math.min(100, (a / Math.max(1, b)) * 100))}%`,
  num = (n) => Number(n || 0).toLocaleString(locale());

// chi è: i nomi dei giocatori restano quelli, gli altri si traducono
// testi mandati dal motore: se uno è il nome di un giocatore resta com'è
const hs = (t, a, ...ch) =>
  h(
    t,
    a,
    ch.flat().map((c) => (typeof c === 'string' ? raw(named(c)) : c)),
  );
const who = (m) => (m.f & 128 ? m.n : tr(m.n));
// un testo che comincia con parole di un giocatore (u) e continua con quelle del gioco
const mixed = (x, u) => (u && x.startsWith(u) ? [raw(u), x.slice(u.length)] : x);
const far = (q, me) => Math.max(Math.abs(q[1] - me.x), Math.abs(q[2] - me.y));
export class UI {
  constructor(g) {
    this.g = g;
    this.root = g.dom.ui;
    this.root.innerHTML = '';
    this.wins = new Map();
    this.conts = new Map();
    this.bars = new Map();
    this.z = 10;
    this.lines = [];
    this.layout = store.get('layout', {});
    this.wmap = new WorldMap(g);
    this.build();
  }
  destroy() {
    this.botRO.disconnect();
    this.root.innerHTML = '';
  }
  sfx(k) {
    this.g.sound.fx(k);
  }

  // ------------------------------------------------------------------ finestre
  win(key, title, body, o = {}) {
    let w = this.wins.get(key);
    if (w) {
      if (o.keep) {
        w.body.replaceChildren(...[body].flat());
        if (title) w.t.textContent = tr(title);
        return w;
      }
      this.close(key, true);
    }
    const t = h('span', { class: 'wt' }, title || ''),
      b = h('div', { class: 'wb' }, body),
      el = h(
        'section',
        { class: `win ${o.cls || ''}`, style: o.w ? `width:${o.w}px` : '' },
        h(
          'header',
          { class: 'wh' },
          t,
          h('button', { class: 'wx', 'aria-label': 'Chiudi', onclick: () => this.close(key) }),
        ),
        b,
      );
    w = { key, el, t, body: b, o };
    this.wins.set(key, w);
    this.root.append(el);
    const p = this.layout[o.pos || key];
    const r = el.getBoundingClientRect();
    let x = p ? p[0] : (o.x ?? (innerWidth - r.width) / 2),
      y = p ? p[1] : (o.y ?? (innerHeight - r.height) / 2);
    if (o.cascade && !p) {
      const n = [...this.wins.values()].filter((q) => q.o.cascade).length;
      x += ((n - 1) % 6) * 26;
      y += ((n - 1) % 6) * 22;
    }
    if (!p || innerWidth < 821) {
      x = Math.max(4, Math.min(innerWidth - r.width - 4, x));
      y = Math.max(4, Math.min(innerHeight - r.height - 4, y));
    }
    if (o.side && (!p || phone())) [x, y] = this.aside(w);
    this.moveWin(w, x, y);
    this.underGuide(w);
    if (o.near) {
      const g = this.g,
        who = [o.near, g.last.use].find((id) => g.mobs.get(id)?.f & 256);
      Object.assign(w, { at: g.me && [g.me.x, g.me.y], who });
    }
    this.front(w);
    el.addEventListener('pointerdown', (e) => {
      this.front(w);
      if (e.button === 2) return;
    });
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!e.target.closest('input') && !o.noclose) this.close(key);
    });
    this.draggable(w);
    if (!o.quiet) this.sfx('ui_open');
    this.guideSeen();
    return w;
  }
  // durante la guida una finestra che finirebbe sulla scheda scende sotto, se così ci sta tutta
  underGuide(w) {
    const g = this.gdEl?.getBoundingClientRect(),
      r = w.el.getBoundingClientRect(),
      y = g && Math.ceil(g.bottom + 6);
    if (!g?.height || r.top >= g.bottom || r.bottom <= g.top || r.left >= g.right || r.right <= g.left) return;
    if (y + r.height <= innerHeight - 4) this.moveWin(w, w.x, y);
  }
  // Un posto accanto al personaggio, che sta sempre al centro: a destra, a sinistra, sotto o sopra. Se non ci sta, la finestra si stringe.
  aside(w) {
    const r = w.el.getBoundingClientRect(),
      cx = innerWidth / 2,
      cy = innerHeight / 2,
      gap = phone() ? 38 : 64,
      top = Math.max(4, Math.min(innerHeight - r.height - 4, cy - r.height * 0.55)),
      mid = Math.max(4, Math.min(innerWidth - r.width - 4, cx - r.width / 2));
    if (cx + gap + r.width <= innerWidth - 4) return [cx + gap, top];
    if (cx - gap - r.width >= 4) return [cx - gap - r.width, top];
    if (cy + 52 + r.height <= innerHeight - 4) return [mid, cy + 52];
    if (cy - 96 - r.height >= 4) return [mid, cy - 96 - r.height];
    if (innerWidth > innerHeight) {
      w.el.style.width = `${innerWidth - cx - gap - 6}px`;
      w.body.style.maxHeight = `${innerHeight - 60}px`;
      return [cx + gap, 4];
    }
    w.body.style.maxHeight = `${innerHeight - cy - 52 - 54}px`;
    return [mid, cy + 52];
  }
  // le finestre dei mercanti e dei terminali si chiudono quando ci si allontana
  leaveFar() {
    const g = this.g,
      me = g.me;
    if (!me) return;
    for (const w of [...this.wins.values()]) {
      if (!w.at) continue;
      const m = w.who && g.mobs.get(w.who),
        [x, y, r] = m ? [m.x, m.y, 7] : [...w.at, 6];
      if (Math.max(Math.abs(me.x - x), Math.abs(me.y - y)) > r) this.close(w.key);
    }
  }
  draggable(w, handle) {
    const hd = handle || w.el.querySelector('.wh');
    hd.addEventListener('pointerdown', (e) => {
      if (e.button !== 0 || e.target.closest('button')) return;
      e.preventDefault();
      const r = w.el.getBoundingClientRect(),
        dx = e.clientX - r.left,
        dy = e.clientY - r.top;
      hd.setPointerCapture(e.pointerId);
      const mv = (q) => this.moveWin(w, q.clientX - dx, q.clientY - dy),
        up = () => {
          hd.removeEventListener('pointermove', mv);
          hd.removeEventListener('pointerup', up);
          this.layout[w.o.pos || w.key] = [w.x, w.y];
          store.set('layout', this.layout);
        };
      hd.addEventListener('pointermove', mv);
      hd.addEventListener('pointerup', up);
    });
  }
  moveWin(w, x, y) {
    const r = w.el.getBoundingClientRect();
    w.x = Math.round(Math.max(4 - r.width * 0.6, Math.min(innerWidth - r.width * 0.4, x)));
    w.y = Math.round(Math.max(0, Math.min(innerHeight - 34, y)));
    if (r.height < innerHeight && w.y + r.height > innerHeight + r.height * 0.7) w.y = innerHeight - 40;
    w.el.style.transform = `translate(${w.x}px,${w.y}px)`;
  }
  front(w) {
    w.el.style.zIndex = ++this.z;
    w.zi = this.z;
  }
  close(key, quiet) {
    const w = this.wins.get(key);
    if (!w) return;
    this.wins.delete(key);
    w.el.remove();
    this.tip(null);
    if (w.o.onclose && !quiet) w.o.onclose();
    if (!quiet) this.sfx('ui_close');
    this.guideSeen();
  }
  closeTop() {
    let b = null;
    for (const w of this.wins.values()) if (!w.o.noclose && (!b || w.zi > b.zi)) b = w;
    if (b) this.close(b.key);
  }
  toggle(key, fn) {
    if (this.wins.has(key)) this.close(key);
    else fn();
  }
  resize() {
    for (const w of this.wins.values()) {
      if (!phone()) {
        this.moveWin(w, w.x, w.y);
        continue;
      }
      // telefono girato, o tastiera aperta: la finestra rientra tutta nello schermo
      const r = w.el.getBoundingClientRect();
      this.moveWin(
        w,
        Math.max(4, Math.min(innerWidth - r.width - 4, w.x)),
        Math.max(4, Math.min(innerHeight - r.height - 4, w.y)),
      );
    }
  }

  // ------------------------------------------------------------------ struttura fissa
  build() {
    const g = this.g,
      B = (t, id) =>
        h(
          'button',
          {
            class: 'dock',
            'data-act': id,
            title: `${tr(t)} (${keyOf(id)})`,
            onclick: (e) => {
              e.currentTarget.blur();
              this.dockEl.classList.remove('open');
              this.act(id);
            },
          },
          t,
        ),
      // solo sul telefono: il menu a scomparsa e i pulsanti per chi non ha i tasti
      P = (t, c, f) =>
        h(
          'button',
          {
            class: c,
            onclick: (e) => {
              e.currentTarget.blur();
              f();
            },
          },
          t,
        );
    this.menuEl = P('Menu', 'mbtn', () => this.dockEl.classList.toggle('open'));
    this.padEl = h(
      'div',
      { class: 'pad' },
      P('Attacca', 'pa', () => this.act('attack')),
      P('Usa', 'pu', () => this.act('handy')),
      P('Prendi', 'pl', () => this.act('loot')),
      P('Su di me', 'ta', () => this.act('self')),
      P('Ultimo', 'tu', () => this.act('last')),
      P('Annulla', 'tl', () => g.cancelTarget()),
    );
    this.logEl = h('div', { class: 'log', role: 'log' });
    this.chat = h('input', {
      class: 'chatin',
      maxLength: 160,
      placeholder: 'Invio per parlare',
      'aria-label': 'Messaggio',
      onkeydown: (e) => this.chatKey(e),
      onblur: () => this.chatEl.classList.remove('on'),
      onfocus: () => this.chatEl.classList.add('on'),
    });
    this.chatEl = h('div', { class: 'chat' }, this.logEl, this.chat);
    this.stEl = h(
      'div',
      { class: 'stat', title: 'Clic per i dettagli', onclick: () => this.toggle('status', () => this.status()) },
      h('div', { class: 'sname' }),
      ...[
        ['hp', 'Vita'],
        ['sm', 'Stamina'],
        ['mn', 'Banda'],
      ].map(([k, n]) => h('div', { class: `bar ${k}`, title: n }, h('i'), h('b'))),
      h('div', { class: 'sinfo' }),
    );
    this.radar = h('canvas', {
      class: 'radar',
      width: 152,
      height: 152,
      onclick: () => this.toggle('map', () => this.map()),
    });
    this.regEl = h('div', { class: 'reg' });
    this.radEl = h('div', { class: 'radbox' }, this.radar, this.regEl);
    this.hotEl = h('div', { class: 'hotbar' });
    this.hotD = Array(10).fill(null);
    this.dockEl = h(
      'nav',
      { class: 'dockbar' },
      B('Personaggio', 'paper'),
      B('Zaino', 'pack'),
      B('Abilità', 'skills'),
      B('Cyberdeck', 'deck'),
      B('Mappa', 'map'),
      B('Diario', 'diary'),
      B('Contatti', 'cont'),
      B('Opzioni', 'opt'),
      B('Guida', 'help'),
    );
    this.warEl = h(
      'button',
      {
        class: 'warbtn',
        title: 'Pace o guerra (Tab)',
        onclick: (e) => {
          e.currentTarget.blur();
          g.war(!g.st?.war);
        },
      },
      'PACE',
    );
    this.castEl = h('div', { class: 'castbar' }, h('i'), h('b'));
    this.banEl = h('div', { class: 'banner' });
    this.tipEl = h('div', { class: 'tip' });
    this.dragEl = h('div', { class: 'dragged' });
    this.fl = h('div', { class: 'floats' });
    this.vig = h('div', { class: 'vig' });
    this.root.append(
      this.vig,
      this.chatEl,
      this.stEl,
      this.radEl,
      (this.botEl = h('div', { class: 'bottom' }, this.warEl, this.hotEl, this.padEl)),
      this.menuEl,
      this.dockEl,
      this.castEl,
      this.banEl,
      this.fl,
      this.tipEl,
      this.dragEl,
    );
    this.buildClassic();
    this.drawHot();
    // registro e menu poggiano sulla barra in basso, che sul telefono può avere due o tre righe
    this.botRO = new ResizeObserver(() => this.root.style.setProperty('--hb', `${this.botEl.offsetHeight}px`));
    this.botRO.observe(this.botEl);
  }
  enter(m) {
    this.hotLoaded = false;
    this.bar = m.bar;
    this.pk = m.pk;
  }
  // dopo una caduta: via ciò che apparteneva alla sessione precedente (contenitori, dialoghi, negozi, scambi)
  resume() {
    const own = new Set(['opt', 'help', 'map', 'skills', 'status', 'mac']);
    for (const k of [...this.wins.keys()]) if (!own.has(k)) this.close(k, true);
    this.conts.clear();
    this.tradeW = null;
    this.auto = this.crOpen = false;
    this.held(null);
    this.castBar(0);
    for (const b of this.bars.values()) b.el.remove();
    this.bars.clear();
    this.jobBox(null);
    this.storyBox(null);
    this.evBox(null);
    this.swagBox(null);
    this.dressBox(0);
    this.cryBox(0);
    this.swBox(null);
    this.partyBox([]);
  }
  chatKey(e) {
    e.stopPropagation();
    if (e.key === 'Enter') {
      const x = this.chat.value.trim();
      if (x) {
        this.g.send({ t: 'say', x });
        this.hist = x;
      }
      this.chat.value = '';
      this.chat.blur();
    } else if (e.key === 'Escape') {
      this.chat.value = '';
      this.chat.blur();
    } else if (e.key === 'ArrowUp' && this.hist) {
      this.chat.value = this.hist;
      e.preventDefault();
    } else if (e.key === 'Tab') e.preventDefault();
  }
  focusChat() {
    this.chat.focus();
  }
  // riga già cominciata: resta solo da scrivere il testo
  prefill(x) {
    this.chat.value = x;
    this.chat.focus();
    this.chat.setSelectionRange(x.length, x.length);
  }
  // messaggio privato: un clic sulla riga prepara la risposta
  private(m) {
    this.journal(raw(fill(m.me ? 'A {0}: {1}' : '{0} ti scrive: {1}', m.n, m.x)), '#ff9af0');
    const e = this.logEl.lastChild;
    e.classList.add('pm');
    e.title = fill('Scrivi a {0}', m.n);
    e.onclick = () => this.prefill(`/m ${m.n} `);
    if (m.me) return;
    this.sfx('ui_chat');
    if (this.chatEl.matches('.on')) return;
    this.toast(raw(fill('{0} ti scrive', m.n)));
  }
  blurChat() {
    if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  }
  journal(x, c, sys) {
    const e = h('p', { class: sys ? 'sy' : '', style: `color:${legible(c)}` }, x);
    const at = this.logEl.scrollHeight - this.logEl.scrollTop - this.logEl.clientHeight < 30;
    this.logEl.append(e);
    while (this.logEl.childElementCount > 220) this.logEl.firstChild.remove();
    if (at) this.logEl.scrollTop = 1e9;
  }
  // Avvisi grandi, uno alla volta: i titoli al centro e le notizie in alto non si sovrappongono. kind: di un tipo ne aspetta uno solo, l'ultimo.
  notice(kind, ms, show) {
    const Q = (this.nt = this.nt || []);
    if (kind) this.nt = Q.filter((q) => q.kind !== kind);
    this.nt.push({ kind, ms, show });
    if (this.nt.length > 5) this.nt.shift();
    if (!this.ntOn) this.noticeNext();
  }
  noticeNext() {
    const q = this.banEl.isConnected ? this.nt.shift() : null;
    this.ntOn = !!q;
    if (!q) return;
    q.show();
    setTimeout(() => this.noticeNext(), q.ms);
  }
  banner(a, b) {
    this.banEl.replaceChildren(h('strong', {}, a), b ? h('span', {}, b) : '');
    this.banEl.classList.remove('on');
    void this.banEl.offsetWidth;
    this.banEl.classList.add('on');
  }
  region(x) {
    const n = tr(x);
    this.regEl.firstChild ? (this.regEl.firstChild.textContent = n) : this.regEl.append(h('b', {}, n), h('span'));
    if (!this.g.guide) this.notice('reg', 2600, () => this.banner(n, ''));
  }
  // titolo del brano che comincia
  track(n) {
    if (!this.trkEl) {
      this.trkEl = h('div', { class: 'trk' });
      this.radEl.append(this.trkEl);
    }
    this.trkEl.textContent = '♪ ' + tr(n);
    this.trkEl.classList.remove('on');
    void this.trkEl.offsetWidth;
    this.trkEl.classList.add('on');
  }
  castBar(ms, l = 'Compilazione', c = '#40f0ff') {
    clearTimeout(this.cT);
    const i = this.castEl.firstChild;
    if (!ms) {
      this.castEl.classList.remove('on');
      return;
    }
    this.castEl.lastChild.textContent = tr(l);
    i.style.cssText = `transition:none;width:0;background:${c}`;
    this.castEl.classList.add('on');
    void i.offsetWidth;
    i.style.cssText = `transition:width ${ms}ms linear;width:100%;background:${c}`;
    this.cT = setTimeout(() => this.castEl.classList.remove('on'), ms + 80);
  }
  float(x, X, Y) {
    const e = h('div', { class: 'float', style: `left:${X}px;top:${Y}px` }, x);
    this.fl.append(e);
    setTimeout(() => e.remove(), 1500);
  }
  tip(x, e) {
    const t = this.tipEl;
    if (!x) {
      t.classList.remove('on');
      return;
    }
    t.replaceChildren(
      ...String(x)
        .split('\n')
        .map((l, i) => h(i ? 'span' : 'b', {}, l)),
    );
    t.classList.add('on');
    const r = t.getBoundingClientRect();
    t.style.left = Math.min(innerWidth - r.width - 8, e.clientX + 16) + 'px';
    t.style.top = Math.min(innerHeight - r.height - 8, e.clientY + 18) + 'px';
  }
  tipOn(el, fn) {
    el.addEventListener('pointermove', (e) => {
      if (!this.drag && !this.g.held) this.tip(typeof fn === 'function' ? fn() : fn, e);
    });
    el.addEventListener('pointerleave', () => this.tip(null));
    return el;
  }
  itemLabel() {}

  // ------------------------------------------------------------------ stato
  stat(s, p) {
    if (!s) return;
    this.dressBox(s.wr || 0);
    const E = this.stEl,
      q = (c, [a, b]) => {
        const e = E.querySelector('.' + c);
        e.firstChild.style.width = pct(a, b);
        e.lastChild.textContent = `${a} / ${b}`;
      };
    E.firstChild.textContent = (s.rt ? tr(s.rt) + ' ' : '') + s.n;
    q('hp', s.h);
    q('sm', s.sm);
    q('mn', s.mn);
    E.classList.toggle('poi', !!s.poi);
    E.lastChild.replaceChildren(
      h('span', {}, `${num(s.cr)} cr`),
      h('span', { class: s.w[0] > s.w[1] ? 'over' : '' }, `${s.w[0]}/${s.w[1]} kg`),
      h('span', {}, `AR ${s.ar}`),
    );
    this.warEl.textContent = tr(s.war ? 'GUERRA' : 'PACE');
    this.warEl.classList.toggle('on', !!s.war);
    this.moveBtns(s.mv);
    this.buffs(s.bf);
    this.vig.className = `vig${s.h[0] < s.h[1] * 0.3 && !s.dead ? ' low' : ''}${s.crim ? ' crim' : ''}${s.para > 0 ? ' para' : ''}`;
    if (!this.hotLoaded) {
      this.hotLoaded = true;
      // chi non ha mai toccato la barra ne trova una pronta per il suo mestiere
      this.hotD = store.get('hot:' + s.n, null);
      if (!this.hotD) {
        this.hotD = (this.bar || Array(10).fill(null)).map((d) => (d?.k === 'item' ? { ...d, h: ITEMS[d.i].h } : d));
        if (this.bar) store.set('hot:' + s.n, this.hotD);
      }
      this.drawHot();
    }
    if (this.wins.has('status')) this.status();
    const pd = this.wins.get('paper:' + s.id);
    if (pd && p && (p.rt !== s.rt || p.sk !== s.sk || p.war !== s.war)) this.g.send({ t: 'paper', id: s.id });
  }
  status() {
    const s = this.g.st,
      L = ['str', 'dex', 'int'],
      N = ['Forza', 'Destrezza', 'Intelligenza'];
    const kv = (a, b, c) => h('div', { class: 'kv' }, h('span', {}, a), h('b', { class: c || '' }, b));
    const lock = (i) =>
      h('button', {
        class: `lk l${s.sl[i]}`,
        title: ['Può salire', 'Può scendere', 'Bloccata'][s.sl[i]],
        onclick: () => this.g.send({ t: 'lock', k: L[i], v: (s.sl[i] + 1) % 3 }),
      });
    this.win(
      'status',
      s.n,
      [
        h(
          'div',
          { class: 'stgrid' },
          h(
            'div',
            {},
            ...N.map((n, i) =>
              h(
                'div',
                { class: 'kv' },
                lock(i),
                h('span', {}, n),
                h('b', {}, s.s[i] !== s.bs[i] ? `${s.s[i]} (${s.bs[i]})` : s.s[i]),
              ),
            ),
            kv('Totale', `${s.bs[0] + s.bs[1] + s.bs[2]} / 225`),
          ),
          h(
            'div',
            {},
            kv('Vita', s.h.join(' / ')),
            kv('Stamina', s.sm.join(' / ')),
            kv('Banda', s.mn.join(' / ')),
            kv('Peso', s.w.join(' / '), s.w[0] > s.w[1] ? 'over' : ''),
          ),
          h(
            'div',
            {},
            kv('Crediti', num(s.cr)),
            kv('Protezione', s.ar),
            kv(
              'Fame',
              ['vuoto', 'affamato', 'affamato', 'così così', 'sazio', 'pieno'][Math.min(5, Math.floor(s.food / 4))],
            ),
            kv('Gilda', s.guild ? raw(s.guild) : 'nessuna'),
          ),
          h(
            'div',
            {},
            kv('Fama', num(s.fame)),
            kv('Karma', num(s.karma)),
            kv(
              'Omicidi',
              s.short ? `${s.kills}, ${s.short} ${s.short === 1 ? 'recente' : 'recenti'}` : s.kills,
              s.red ? 'over' : '',
            ),
            kv('Stato legale', s.red ? 'assassino' : s.crim ? 'ricercato' : 'pulito', s.red || s.crim ? 'over' : ''),
            h('div', { class: 'btns' }, h('button', { onclick: () => this.g.send({ t: 'sins' }) }, 'Fedina')),
          ),
        ),
      ],
      { w: 470, keep: 1, quiet: this.wins.has('status') },
    );
  }
  mobUpdate(m) {
    const b = this.bars.get(m.id);
    if (b) {
      b.i.style.width = m.h + '%';
      b.n.textContent = who(m);
      b.n.style.color = NOTO_COLOR[m.no];
      b.el.classList.toggle('poi', !!(m.f & 16));
      b.el.classList.remove('gone');
    }
    if (m.id === this.g.meId) {
      const w = this.wins.get('paper:' + m.id);
      if (w && w.lk !== m.lk) {
        w.lk = m.lk;
        this.g.send({ t: 'paper', id: m.id });
      }
    }
  }
  mobGone(id) {
    if (id === this.cryId) this.cryBox(0);
    const b = this.bars.get(id);
    if (b) {
      b.i.style.width = 0;
      b.el.classList.add('gone');
      if (b.auto) {
        b.el.remove();
        this.bars.delete(id);
      }
    }
  }
  healthBar(id, auto, X, Y) {
    const g = this.g,
      m = g.mobs.get(id);
    if (!m) return;
    let b = this.bars.get(id);
    if (auto)
      for (const [k, q] of this.bars)
        if (q.auto && k !== id) {
          q.el.remove();
          this.bars.delete(k);
        }
    if (b) {
      if (!auto) b.auto = false;
      return;
    }
    // in arena le due vite sono già nel tabellone
    if (auto && this.duEl.classList.contains('on')) return;
    const i = h('i'),
      n = h('span', {}, raw(who(m))),
      el = h('div', { class: 'hbar' }, n, h('div', { class: 'hb' }, i));
    b = { el, i, n, auto };
    this.bars.set(id, b);
    this.root.append(el);
    const w = { el, key: 'hb' + id, o: {} };
    // sotto le notizie, o sotto il riquadro che in quel momento sta in alto al centro
    const q = this.gdEl || [this.swEl, this.tfEl].find((e) => e.classList.contains('on')),
      top = q ? q.offsetTop + q.offsetHeight + 8 : 54;
    this.moveWin(w, X != null ? X - 70 : innerWidth / 2 - 75, X != null ? Y - 14 : top);
    el.style.zIndex = ++this.z;
    this.draggable(w, el);
    el.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      el.remove();
      this.bars.delete(id);
    });
    el.addEventListener('click', () => {
      if (g.tgt) g.answer({ mob: id });
      else g.send({ t: 'look', id });
    });
    el.addEventListener('dblclick', () => (g.st?.war ? g.send({ t: 'atk', id }) : g.use(id)));
    this.mobUpdate(m);
  }

  // ------------------------------------------------------------------ oggetti trascinati
  itemEl(it, cont) {
    const g = this.g,
      el = h('div', { class: 'it', 'data-id': it.id }, icon(it.i, it.h));
    if (it.n > 1) el.append(h('em', {}, it.n > 9999 ? `${Math.floor(it.n / 1000)}k` : it.n));
    if (it.pr) el.classList.add('sale');
    this.tipOn(el, () => this.tipText(it));
    let dn = null;
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      e.stopPropagation();
      e.preventDefault();
      this.g.sound.start();
      this.blurChat();
      if (g.held) return;
      if (g.tgt) {
        if (g.tgt.k !== 'mob' && g.tgt.k !== 'house' && g.tgt.k !== 'loc') g.answer({ it: it.id });
        return;
      }
      dn = [e.clientX, e.clientY];
      const mv = (q) => {
          if (dn && Math.hypot(q.clientX - dn[0], q.clientY - dn[1]) > 5) {
            dn = null;
            off();
            this.beginDrag(it, q.shiftKey);
            this.dragMove(q);
          }
        },
        up = () => {
          off();
          dn = null;
        },
        off = () => {
          window.removeEventListener('pointermove', mv);
          window.removeEventListener('pointerup', up);
        };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    });
    el.addEventListener('dblclick', (e) => {
      e.stopPropagation();
      if (!g.tgt) g.use(it.id);
    });
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      if (e.pointerType === 'touch') g.send({ t: 'look', id: it.id });
    });
    void cont;
    return el;
  }
  beginDrag(it, all) {
    this.tip(null);
    this.drag = { it };
    if (it.n > 1 && !all && ITEMS[it.i].st) {
      this.split(it);
      return;
    }
    this.g.send({ t: 'pick', id: it.id });
  }
  split(it) {
    this.drag = null;
    const r = h('input', { type: 'range', min: 1, max: it.n, value: it.n }),
      n = h('input', { type: 'number', min: 1, max: it.n, value: it.n });
    r.oninput = () => (n.value = r.value);
    n.oninput = () => (r.value = n.value);
    const ok = () => {
      const v = Math.max(1, Math.min(it.n, +n.value || 1));
      this.close('split', true);
      this.drag = { it };
      this.sticky = true;
      this.g.send({ t: 'pick', id: it.id, n: v });
    };
    n.onkeydown = (e) => {
      e.stopPropagation();
      if (e.key === 'Enter') ok();
      if (e.key === 'Escape') this.close('split');
    };
    this.win(
      'split',
      'Quanti?',
      [
        h('div', { class: 'row' }, r, n),
        h('div', { class: 'btns' }, h('button', { class: 'pri', onclick: ok }, 'Prendi')),
      ],
      { w: 260, x: this.g.mx - 130, y: this.g.my - 60 },
    );
    this.layout.split = null;
    n.focus();
    n.select();
  }
  held(it) {
    if (!it) {
      this.drag = null;
      this.sticky = false;
      this.dragEl.replaceChildren();
      this.dragEl.classList.remove('on');
      return;
    }
    this.drag = { it };
    this.dragEl.replaceChildren(icon(it.i, it.h), it.n > 1 ? h('em', {}, it.n) : '');
    this.dragEl.classList.add('on');
    this.dragMove({ clientX: this.g.mx, clientY: this.g.my });
    if (this.dropAt) {
      const e = this.dropAt;
      this.dropAt = null;
      this.drop(e);
    }
  }
  dragMove(e) {
    if (this.drag) this.dragEl.style.transform = `translate(${e.clientX}px,${e.clientY}px)`;
  }
  drop(e) {
    const g = this.g;
    if (!g.held) {
      if (this.drag && !this.sticky) this.dropAt = { clientX: e.clientX, clientY: e.clientY };
      return;
    }
    if (this.sticky) {
      this.sticky = false;
    }
    const el = document.elementFromPoint(e.clientX, e.clientY);
    if (!el) return g.send({ t: 'drop' });
    const hot = el.closest('.slot'),
      ie = el.closest('.it'),
      ce = el.closest('[data-cont]'),
      pd = el.closest('[data-doll]'),
      hb = el.closest('.hbar');
    if (hot) {
      this.setHot(+hot.dataset.i, { k: 'item', i: g.held.i, h: g.held.h });
      return g.send({ t: 'drop', c: this.packId() });
    }
    if (ie && +ie.dataset.id !== g.held.id) {
      const r = ie.parentElement.getBoundingClientRect();
      return g.send({
        t: 'drop',
        id: +ie.dataset.id,
        px: ((e.clientX - r.left) / r.width) * 100 - 6,
        py: ((e.clientY - r.top) / r.height) * 100 - 6,
      });
    }
    if (ce) {
      const r = ce.getBoundingClientRect();
      return g.send({
        t: 'drop',
        c: +ce.dataset.cont,
        px: Math.max(0, Math.min(90, ((e.clientX - r.left) / r.width) * 100 - 6)),
        py: Math.max(0, Math.min(88, ((e.clientY - r.top) / r.height) * 100 - 6)),
      });
    }
    if (pd) {
      if (+pd.dataset.doll === g.meId)
        return ITEMS[g.held.i].ly && ITEMS[g.held.i].ly !== 'pack'
          ? g.send({ t: 'equip' })
          : g.send({ t: 'drop', c: this.packId() });
      return g.send({ t: 'drop', id: +pd.dataset.doll });
    }
    if (hb) {
      for (const [id, b] of this.bars) if (b.el === hb) return g.send({ t: 'drop', id });
    }
    if (el.closest('.win')) return g.send({ t: 'drop', c: this.packId() });
    const p = g.r.pick(e.clientX, e.clientY);
    if (p?.m) return g.send({ t: 'drop', id: p.m.id });
    if (p?.it && p.it.i !== 'door') return g.send({ t: 'drop', id: p.it.id });
    const [x, y] = g.r.toTile(e.clientX, e.clientY);
    g.send({ t: 'drop', x, y });
  }
  packId() {
    const q = this.wins.get('paper:' + this.g.meId);
    return q?.pk || this.pk || 0;
  }

  // ------------------------------------------------------------------ contenitori
  openCont(m) {
    const area = h('div', { class: `cont c-${m.g}`, 'data-cont': m.id }),
      gb = this.gridBar.bind(this),
      foot = h('span', { class: 'cfoot' });
    const c = { id: m.id, area, foot, out: m.out, items: new Map() };
    this.conts.set(m.id, c);
    for (const it of m.items) c.items.set(it.id, it);
    if (this.tradeW && (m.id === this.tradeW.box || m.id === this.tradeW.obox)) return;
    this.win(
      'c' + m.id,
      m.ti[0].toUpperCase() + m.ti.slice(1),
      [
        gb(c),
        area,
        h(
          'div',
          { class: 'cbar' },
          foot,
          m.out
            ? h(
                'button',
                { class: 'pri', title: `Tasto ${keyOf('loot')}`, onclick: () => this.lootAll(m.id) },
                'Prendi tutto',
              )
            : '',
        ),
      ],
      {
        cls: 'wcont',
        pos: m.id === this.pk ? 'pack' : 'cont',
        x: m.id === this.pk ? innerWidth - 420 : innerWidth / 2 + 70,
        y: innerHeight - (m.id === this.pk ? 344 : 480),
        side: phone(),
        cascade: m.id !== this.pk,
        onclose: () => {
          this.conts.delete(m.id);
          this.g.send({ t: 'closec', id: m.id });
        },
      },
    );
    this.fillCont(c);
  }
  fillCont(c) {
    const gr = this.gridOn(c);
    c.area.classList.toggle('grid', gr);
    c.gb?.classList.toggle('on', gr);
    const L = [...c.items.values()];
    c.area.replaceChildren(
      ...(gr ? this.gridSort(L) : L).map((it) => {
        const e = this.itemEl(it, c);
        if (!gr) {
          e.style.left = it.px + '%';
          e.style.top = it.py + '%';
        }
        return e;
      }),
    );
    if (c.flt) this.gridFilter(c);
    this.contFoot(c);
  }
  contFoot(c) {
    let w = 0;
    for (const it of c.items.values()) w += (ITEMS[it.i].w || 0) * it.n;
    c.foot.textContent = tr(`${c.items.size} / 125 oggetti, ${Math.round(w)} kg`);
    this.drawHotCounts();
  }
  contItem(cid, it) {
    const c = this.conts.get(cid);
    if (!c) return;
    const had = c.items.get(it.id);
    c.items.set(it.id, it);
    if (this.gridOn(c) && !(had && had.nm === it.nm)) return this.fillCont(c);
    const o = c.area.querySelector(`[data-id="${it.id}"]`),
      e = this.itemEl(it, c);
    e.style.left = it.px + '%';
    e.style.top = it.py + '%';
    if (o) o.replaceWith(e);
    else c.area.append(e);
    if (c.flt) this.gridFilter(c);
    this.contFoot(c);
  }
  contRemove(id) {
    for (const c of this.conts.values())
      if (c.items.delete(id)) {
        c.area.querySelector(`[data-id="${id}"]`)?.remove();
        this.contFoot(c);
        // svuotato con «Prendi tutto»: non serve più
        if (c.out && !c.items.size && performance.now() - (this.lootT || -1e9) < 1500) this.close('c' + c.id);
      }
  }
  lootAll(id) {
    this.lootT = performance.now();
    this.g.send({ t: 'lootall', id });
  }
  grab(it) {
    this.g.send({ t: 'pick', id: it.id });
    this.g.send({ t: 'drop', c: this.packId() });
  }
  // incarico in corso, sotto il radar
  // cruscotto: velocità, carica, carrozzeria, comandi
  dash(V, pass) {
    this.dashEl?.remove();
    this.dashEl = null;
    if (!V) return;
    const g = this.g,
      b = (x, t, f) =>
        h(
          'button',
          {
            title: t,
            onclick: (e) => {
              e.currentTarget.blur();
              f();
            },
          },
          x,
        ),
      E = (this.dashEl = h(
        'div',
        { class: 'dash' },
        h(
          'div',
          { class: 'dgauge' },
          h('canvas', { width: 220, height: 132 }),
          h('b', {}, '0'),
          h('small', {}, V.water ? 'nodi' : 'km/h'),
        ),
        h(
          'div',
          { class: 'dinfo' },
          h('strong', {}, V.n),
          h('div', { class: 'dbar bat' }, h('i', {}), h('span', {}, 'Carica')),
          h('div', { class: 'dbar hull' }, h('i', {}), h('span', {}, 'Carrozzeria')),
          h(
            'div',
            { class: 'dbtn' },
            pass ? '' : b('Clacson', 'Tasto C', () => this.act('horn')),
            b('Radio', 'Tasto Y', () => this.act('radio')),
            b('Scendi', 'Tasto V', () => g.handy()),
          ),
        ),
      ));
    this.root.append(E);
    this.dashC = E.querySelector('canvas').getContext('2d');
    this.dashV = -1;
  }
  dashTick(V, v, s) {
    const E = this.dashEl;
    if (!E) return;
    const k = Math.round(v * (V.water ? 4 : 7.38));
    if (k !== this.dashV) {
      this.dashV = k;
      E.querySelector('b').textContent = k;
      const c = this.dashC,
        T = (V.water ? 4000 : 7380) / V.fast,
        a0 = Math.PI * 0.86,
        a1 = Math.PI * 2.14,
        u = Math.min(1, k / (T * 1.12));
      c.clearRect(0, 0, 220, 132);
      c.lineWidth = 11;
      c.lineCap = 'butt';
      for (let i = 0; i < 26; i++) {
        const q = i / 26,
          on = q < u;
        c.strokeStyle = on ? (q > 0.82 ? '#ff4a6a' : q > 0.6 ? '#ff4ad8' : '#40f0ff') : 'rgba(150,130,220,.2)';
        c.beginPath();
        c.arc(110, 98, 82, a0 + (a1 - a0) * q, a0 + (a1 - a0) * (q + 0.72 / 26));
        c.stroke();
      }
    }
    if (s && s !== this.dashS) {
      this.dashS = s;
      const [bt, hl] = [E.querySelector('.bat'), E.querySelector('.hull')];
      bt.firstChild.style.width = s[1] + '%';
      hl.firstChild.style.width = s[2] + '%';
      bt.classList.toggle('low', s[1] <= 20);
      hl.classList.toggle('low', s[2] <= 30);
      bt.lastChild.textContent = tr(`Carica ${s[1]}%`);
      hl.lastChild.textContent = tr(`Carrozzeria ${s[2]}%`);
    }
  }
  toast(x) {
    this.tstEl?.remove();
    const e = (this.tstEl = h('div', { class: 'vtoast' }, x));
    this.root.append(e);
    setTimeout(() => e.remove(), 2200);
  }
  jobBox(j) {
    if (!this.jobEl) {
      this.jobEl = h('div', { class: 'jobbox', onclick: () => this.focusBox(this.jobEl) });
      this.radEl.append(this.jobEl);
    }
    this.jobEl.replaceChildren(
      ...(j
        ? [
            h('b', {}, j.n),
            h('small', {}, j.x),
            h('div', { class: 'jbar' }, h('i', { style: `width:${Math.min(100, (j.have / j.need) * 100)}%` })),
            (this.jobD = h('span', {})),
          ]
        : []),
    );
    if (j && j.n !== this.jobN) {
      this.jobEl.classList.add('new');
      setTimeout(() => this.jobEl.classList.remove('new'), 900);
      this.focusBox(this.jobEl);
    }
    this.jobN = j?.n;
    this.focusBox();
    this.jobDist();
  }
  // trama ed eventi: stessi riquadri dell'incarico, altri colori
  box(k, v, el) {
    if (!this.bx) {
      const B = (k) => h('div', { class: `jobbox ${k}` });
      this.bx = { swag: B('swag'), story: B('story'), ev: B('ev') };
      for (const q in this.bx) this.bx[q].onclick = () => this.focusBox(this.bx[q]);
      this.regEl.after(this.bx.swag, this.bx.story, this.bx.ev);
    }
    this.bx[k].replaceChildren(...(v ? el : []));
    this.focusBox();
    return this.bx[k];
  }
  // trama, incarico ed evento: uno aperto alla volta, degli altri resta il titolo. Si apre l'ultimo arrivato, o quello che si tocca
  focusBox(el) {
    // chi ha la nostra roba resta sempre aperto
    const L = [this.jobEl, this.bx?.story, this.bx?.ev].filter((q) => q?.childElementCount);
    if (el) this.fb = el;
    if (!L.includes(this.fb)) this.fb = L[0];
    for (const q of L) q.classList.toggle('min', q !== this.fb);
  }
  storyBox(s) {
    const e = this.box(
      'story',
      s,
      s && [
        h('b', {}, s.n),
        h('small', {}, s.x),
        s.need
          ? h('div', { class: 'jbar' }, h('i', { style: `width:${Math.min(100, (s.have / s.need) * 100)}%` }))
          : '',
        (this.stD = h('span', {})),
      ],
    );
    if (s && s.n !== this.stN) {
      this.focusBox(e);
      e.classList.add('new');
      setTimeout(() => e.classList.remove('new'), 900);
    }
    this.stN = s?.n;
    this.jobDist();
  }
  evBox(v, same) {
    const e = this.box('ev', v, v && [h('b', {}, v.n), (this.evD = h('span', {}))]);
    if (v && !same) {
      this.focusBox(e);
      e.classList.add('new');
      setTimeout(() => e.classList.remove('new'), 900);
    }
    this.jobDist();
  }
  // la nostra roba in mano ad altri: chi, che cosa, quanto lontano. Se sono in tanti conta il più vicino
  swagBox(l, was) {
    const e = this.box(
      'swag',
      l,
      l && [h('b', {}, 'La tua roba'), (this.swgT = h('small', {})), (this.swgD = h('span', {}))],
    );
    if (l && l.length > was) {
      this.focusBox(e);
      e.classList.add('new');
      setTimeout(() => e.classList.remove('new'), 900);
    }
    this.jobDist();
  }
  // pezzi da rimettere addosso dopo una morte: un tocco e si è vestiti
  dressBox(n) {
    if (!n && !this.drEl) return;
    if (!this.drEl) {
      this.drEl = h('button', { class: 'dressb', onclick: () => this.g.send({ t: 'dress' }) });
      this.radEl.append(this.drEl);
    }
    this.drEl.style.display = n ? '' : 'none';
    if (n) this.drEl.textContent = tr(n === 1 ? 'Rivestiti: 1 pezzo' : `Rivestiti: ${n} pezzi`);
  }
  // grido d'aiuto: un pulsante grande finché il ladro è in giro
  cryBox(ms, id) {
    clearTimeout(this.cryT);
    this.cryEl?.remove();
    this.cryEl = null;
    if (!ms) return;
    this.cryId = id;
    this.cryEl = h(
      'button',
      { class: 'cryb', onclick: () => this.act('cry') },
      'Grida «guardie!»',
      touch() ? '' : h('kbd', {}, keyOf('cry')),
    );
    this.root.append(this.cryEl);
    this.cryT = setTimeout(() => this.cryBox(0), ms);
  }
  steps(to) {
    const me = this.g.me,
      d = to && me ? Math.max(Math.abs(to[0] - me.x), Math.abs(to[1] - me.y)) : -1;
    return d < 0 ? '' : tr(d < 4 ? 'sei arrivato' : `a ${d} passi`);
  }
  chapter(m) {
    this.notice('cap', 3600, () => this.banner(m.n, `Capitolo ${m.k}`));
  }
  // CromiaNews: una riga in alto. Durante i primi passi aspetta, e si tiene solo l'ultima notizia
  news(x) {
    if (this.g.guide) {
      this.nwKeep = x;
      return;
    }
    const ms = 5200 + x.length * 50;
    this.notice(null, ms, () => {
      if (!this.nwEl) {
        this.nwEl = h(
          'div',
          { class: 'news', title: 'Apri le notizie nel diario', onclick: () => this.g.send({ t: 'diary', k: 'news' }) },
          h('b', {}, 'CromiaNews'),
          h('span', {}),
        );
        this.root.append(this.nwEl);
      }
      this.nwEl.lastChild.textContent = tr(x);
      this.nwEl.classList.remove('on');
      void this.nwEl.offsetWidth;
      this.nwEl.classList.add('on');
      this.sfx('news');
      this.journal(x, '#ffb86a', true);
      setTimeout(() => this.nwEl.classList.remove('on'), ms - 400);
    });
  }
  // --- primi passi e giro della città: una scheda sola, in alto al centro, finché non si finisce o si salta ---
  guideBox(q, was) {
    this.root.classList.toggle('guided', !!q);
    if (!q) {
      this.gdEl?.remove();
      this.gdEl = null;
      if (this.nwKeep) {
        const x = this.nwKeep;
        this.nwKeep = null;
        setTimeout(() => this.news(x), 9000);
      }
      return;
    }
    const T = touch(),
      // sul telefono i tasti non ci sono: si nominano i pulsanti
      K = T
        ? {
            attack: 'Attacca',
            handy: 'Usa',
            loot: 'Prendi tutto',
            last: 'Ultimo',
            bandage: 'la benda nella barra',
            pack: ['Menu', 'Zaino'],
            paper: ['Menu', 'Personaggio'],
            skills: ['Menu', 'Abilità'],
            map: ['Menu', 'Mappa'],
            diary: ['Menu', 'Diario'],
            help: ['Menu', 'Guida'],
          }
        : {},
      word = (k) =>
        Array.isArray(K[k])
          ? K[k].flatMap((n, i) => [i ? ' ' : '', h('kbd', { class: q.got?.includes(k) ? 'got' : '' }, n)])
          : k === 'walk'
            ? T
              ? 'Tieni il dito premuto dalla parte in cui vuoi andare.'
              : [
                  'Tieni premuto il tasto destro del mouse verso dove vuoi andare, oppure usa ',
                  h('kbd', {}, ['up', 'left', 'down', 'right'].map(keyOf).join(' ')),
                  '.',
                ]
            : h(
                'kbd',
                { class: q.got?.includes(k) ? 'got' : '' },
                k.startsWith('hot') ? (T ? `casella ${k.slice(3)}` : keyOf(`hot${+k.slice(3) - 1}`)) : K[k] || keyOf(k),
              );
    if (!this.gdEl) this.root.append((this.gdEl = h('aside', { class: 'guide', 'aria-live': 'polite' })));
    this.gdEl.replaceChildren(
      h(
        'header',
        {},
        h('b', {}, q.n),
        h(
          'span',
          { class: 'pips' },
          Array.from({ length: q.of }, (_, i) => h('i', { class: i < q.i - 1 ? 'f' : i === q.i - 1 ? 'c' : '' })),
        ),
      ),
      h(
        'p',
        {},
        tr(q.x)
          .split(/(\{\w+\})/)
          .flatMap((s) => (s[0] === '{' ? word(s.slice(1, -1)) : s)),
      ),
      h(
        'footer',
        {},
        (this.gdD = h('span', {})),
        h(
          'div',
          {},
          this.guideBtns(q).map(([t, a, c]) =>
            h(
              'button',
              {
                class: c || '',
                onclick: (e) => {
                  e.currentTarget.blur();
                  // un doppio clic non deve saltare anche la tappa appena comparsa
                  if (performance.now() - this.gdT > 350) this.g.send({ t: 'guide', ...a });
                },
              },
              t,
            ),
          ),
        ),
      ),
    );
    if (was?.i !== q.i || was?.k !== q.k) {
      this.gdT = performance.now();
      this.gdEnd = 0;
      this.gdEl.classList.remove('new');
      void this.gdEl.offsetWidth;
      this.gdEl.classList.add('new');
      if (was) this.sfx('up');
    }
    this.jobDist();
    this.guideSeen();
  }
  guideBtns(q) {
    const skip = [q.k ? 'Salta il giro' : 'Salta la guida', { a: 'skip' }];
    return (
      {
        ask: [
          ['Andiamo', { a: 'tour' }, 'pri'],
          ['Più tardi', { a: 'later' }],
        ],
        tour: q.ok ? [skip] : [['Salta la tappa', { a: 'next', i: q.i }], skip],
        end: [
          ['Apri l’elenco', { a: 'list' }, 'pri'],
          ['Chiudi il giro', { a: 'next', i: q.i }],
        ],
      }[q.k] || [skip]
    );
  }
  // Giro della città: il server non sa quali finestre sono aperte, quindi gli si dicono quelle che la tappa aspetta, appena aperte o già
  // aperte da prima. L'elenco finale si apre da solo, ma solo quando si sono chiuse le altre finestre.
  guideSeen() {
    const q = this.g.guide,
      key = {
        pack: `c${this.packId()}`,
        paper: `paper:${this.g.meId}`,
        skills: 'skills',
        map: 'map',
        diary: 'gdiary',
        shop: 'shop',
      };
    for (const k of q?.see || []) if (this.wins.has(key[k])) this.g.send({ t: 'guide', a: 'see', k });
    if (q?.k === 'end' && !q.dead && !this.gdEnd && !this.wins.size) {
      this.gdEnd = 1;
      this.g.send({ t: 'guide', a: 'list' });
    }
  }
  jobDist() {
    const G = this.g.guide;
    if (G && this.gdD)
      this.gdD.textContent = G.ok
        ? tr('Fatto')
        : [G.need > 1 ? tr(`${G.have} di ${G.need}`) : '', this.steps(G.to)].filter(Boolean).join(', ');
    if (this.stD && this.g.story)
      this.stD.textContent = this.g.story.need
        ? tr(`segnale ${Math.round((this.g.story.have / this.g.story.need) * 100)}%`)
        : this.steps(this.g.story.to);
    if (this.evD && this.g.ev) {
      const L = Math.max(0, Math.ceil((this.g.ev.end - performance.now()) / 1000)),
        p = this.steps(this.g.ev.to);
      this.evD.textContent = `${p ? p + ', ' : ''}${tr(`ancora ${L > 90 ? `${Math.round(L / 60)} minuti` : `${L} secondi`}`)}`;
    }
    const me = this.g.me;
    if (this.g.swag && this.swgD && me) {
      const q = [...this.g.swag].sort((a, b) => far(a, me) - far(b, me))[0],
        o = this.g.mobs.get(q[5]),
        c = this.g.swag.reduce((a, r) => a + r[3], 0),
        n = this.g.swag.reduce((a, r) => a + r[4], 0),
        w = [c && `${c} crediti`, n && (n === 1 ? 'un oggetto' : `${n} oggetti`)].filter(Boolean).join(' e '),
        k = this.g.swag.length - 1;
      this.swgT.textContent = tr(
        `${w}, ${q[6] ? 'nei' : 'in mano a'} ${q[0]}${k === 1 ? ' e a un altro' : k > 1 ? ` e ad altri ${k}` : ''}`,
      );
      this.swgD.textContent = this.steps(o ? [o.x, o.y] : [q[1], q[2]]);
    }
    const j = this.g.job;
    if (!j || !this.jobD || !me) return;
    const d = j.to ? Math.max(Math.abs(j.to[0] - me.x), Math.abs(j.to[1] - me.y)) : 0;
    this.jobD.textContent = `${j.need > 1 ? `${j.have}/${j.need}` : ''}${j.to ? `${j.need > 1 ? ', ' : ''}${this.steps(j.to)}` : ''}`;
  }
  partyBox(l) {
    if (!this.ptyEl) {
      this.ptyEl = h('div', { class: 'ptybox' });
      this.root.append(this.ptyEl);
    }
    this.ptyEl.replaceChildren(
      ...l.map((q) =>
        h(
          'div',
          {
            class: q[2] < 0 ? 'off' : q[2] === 0 ? 'dead' : '',
            onclick: () => {
              if (this.g.tgt) this.g.answer({ mob: q[0] });
            },
          },
          h('b', {}, raw(q[1])),
          h('div', { class: 'jbar hp' }, h('i', { style: `width:${Math.max(0, q[2])}%` })),
          h('div', { class: 'jbar mn' }, h('i', { style: `width:${q[3]}%` })),
        ),
      ),
    );
  }
  closeCont(id) {
    this.conts.delete(id);
    this.close('c' + id, true);
  }
  countItem(t) {
    let n = 0;
    const s = (id) => {
      const c = this.conts.get(id);
      if (c)
        for (const it of c.items.values()) {
          if (it.i === t) n += it.n;
          if (ITEMS[it.i].cont) s(it.id);
        }
    };
    s(this.packId());
    return n;
  }

  // ------------------------------------------------------------------ paperdoll
  paper(p) {
    const m = p.m,
      key = 'paper:' + m.id,
      g = this.g;
    if (p.me) this.pk = p.pk;
    const c = portrait(m.b, m.q, {
      w: 204,
      h: 345,
      dir: this.pdir ?? 7.3,
      onturn: (a) => {
        this.pdir = a;
      },
    });
    const slot = (l) => {
      const q = m.q.find((z) => z[0] === l),
        e = h('div', { class: 'eq' });
      this.tipOn(e, () =>
        q ? `${ITEMS[q[1]].n}${q[4] ? ' di ' + METALS[q[4]].n.toLowerCase() : ''}` : LAYER_NAMES[l],
      );
      if (q) {
        const it = { id: q[3], i: q[1], h: q[2], n: 1, nm: ITEMS[q[1]].n };
        const z = this.itemEl(it);
        if (!p.me) z.style.pointerEvents = 'none';
        e.append(z);
      }
      return e;
    };
    const btn = (t, f, c2) => h('button', { class: `pb ${c2 || ''}`, onclick: f }, t);
    const w = this.win(
      key,
      m.n,
      [
        h(
          'div',
          { class: 'pdoll', 'data-doll': m.id },
          h(
            'div',
            { class: 'eqs' },
            ...['head', 'neck', 'torso', 'shirt', 'arms', 'hands'].map(slot),
            h('div', { class: 'eq3' }, slot('ring'), slot('wrist'), slot('ear')),
          ),
          h('div', { class: 'dollbox' }, c),
          h(
            'div',
            { class: 'eqs' },
            ...['over', 'cloak', 'waist', 'legs', 'pants', 'feet'].map(slot),
            h('div', { class: 'eq2' }, slot('rh'), slot('lh')),
          ),
          p.me
            ? h(
                'div',
                { class: 'pbtns' },
                btn('Aiuto', () => g.send({ t: 'help' })),
                btn('Opzioni', () => this.options()),
                btn('Macro', () => this.toggle('mac', () => this.macroWin())),
                btn('Stato', () => this.status()),
                btn('Abilità', () => this.skillsWin()),
                btn('Cyberdeck', () => this.act('deck')),
                btn(m.f & 1 ? 'Guerra' : 'Pace', () => g.war(!g.st.war), m.f & 1 ? 'red' : ''),
                btn('Esci', () => g.onLeave('quit')),
                h(
                  'button',
                  {
                    class: 'packb',
                    title: 'Zaino',
                    ondblclick: () => g.use(p.pk),
                    onclick: () => g.use(p.pk),
                    'data-cont': p.pk,
                  },
                  icon('pack', ITEMS.pack.h),
                ),
              )
            : h(
                'div',
                { class: 'pbtns' },
                p.pk
                  ? h(
                      'button',
                      { class: 'packb', title: 'Sbircia nello zaino', onclick: () => g.use(p.pk) },
                      icon('pack', ITEMS.pack.h),
                    )
                  : '',
              ),
        ),
        h(
          'div',
          { class: 'plate', style: `color:${NOTO_COLOR[m.no]}` },
          h('b', {}, raw(`${p.rt ? tr(p.rt) + ' ' : ''}${who(m)}`)),
          h('span', {}, raw([tr(p.sk), p.g].filter(Boolean).join(', ') || ' ')),
        ),
      ],
      { w: 452, x: 12, y: 134, keep: 1, pos: p.me ? 'paper' : 'paperO' },
    );
    w.pk = p.pk;
    w.lk = JSON.stringify([m.b, m.q.map((q) => [q[0], q[1], q[2]]), m.f & 8, m.mt?.c]);
  }

  // ------------------------------------------------------------------ abilità
  skillName(k) {
    return SKILLS[k]?.name || { str: 'Forza', dex: 'Destrezza', int: 'Intelligenza' }[k] || k;
  }
  skillsWin() {
    const g = this.g,
      op = (this.skOpen = this.skOpen || store.get('skopen', { Combattimento: 1 }));
    const tot = SKILL_IDS.reduce((a, k) => a + (g.skills[k]?.[0] || 0), 0);
    const rows = SKILL_GROUPS.map((gr) => {
      const l = SKILL_IDS.filter((k) => SKILLS[k].group === gr),
        s = l.reduce((a, k) => a + (g.skills[k]?.[0] || 0), 0);
      return h(
        'div',
        { class: 'skg' },
        h(
          'button',
          {
            class: `skt ${op[gr] ? 'o' : ''}`,
            onclick: () => {
              op[gr] = !op[gr];
              store.set('skopen', op);
              this.skillsWin();
            },
          },
          h('span', {}, gr),
          h('b', {}, s.toFixed(1)),
        ),
        op[gr]
          ? l.flatMap((k) => {
              const [v, lk, cp] = g.skills[k] || [0, 0],
                u = SKILLS[k].use,
                r = h(
                  'div',
                  { class: 'skr' },
                  h('button', {
                    class: `gem ${u ? '' : 'off'}`,
                    disabled: !u,
                    title: u ? 'Usa (trascinala nella barra)' : '',
                    onclick: () => g.send({ t: 'skill', k }),
                  }),
                  h(
                    'span',
                    {
                      class: 'skn',
                      onclick: () => {
                        this.skInfo = this.skInfo === k ? null : k;
                        this.tip(null);
                        this.skillsWin();
                      },
                    },
                    SKILLS[k].name,
                    cp ? h('small', { title: 'Tetto alzato da un chip di potenziamento' }, ` max ${cp}`) : '',
                  ),
                  h('b', {}, v.toFixed(1)),
                  h('button', {
                    class: `lk l${lk}`,
                    title: ['Può salire', 'Può scendere', 'Bloccata'][lk],
                    onclick: () => g.send({ t: 'lock', k, v: (lk + 1) % 3 }),
                  }),
                );
              if (u) this.dragHot(r, { k: 'skill', id: k });
              if (this.skInfo === k)
                return [
                  r,
                  h(
                    'div',
                    { class: 'ski' },
                    h('p', {}, SKILLS[k].d),
                    h('p', {}, h('b', {}, 'Cresce '), SKILLS[k].up, '.'),
                  ),
                ];
              this.tipOn(r.querySelector('.skn'), `${SKILLS[k].name}\n${SKILLS[k].d}\nCresce ${SKILLS[k].up}.`);
              return r;
            })
          : '',
      );
    });
    const w = this.wins.get('skills'),
      sc = w?.body.querySelector('.sklist')?.scrollTop || 0;
    this.win(
      'skills',
      'Abilità',
      [
        h('div', { class: 'sklist' }, rows),
        h('div', { class: 'sktot' }, h('span', {}, 'Totale'), h('b', {}, `${tot.toFixed(1)} / 700`)),
        h('p', { class: 'hint' }, 'Clicca un nome per sapere a che cosa serve e come cresce.'),
      ],
      { w: 296, x: innerWidth - 480, y: 16, keep: 1, quiet: !!w },
    );
    this.wins.get('skills').body.querySelector('.sklist').scrollTop = sc;
  }
  skillsChanged() {
    if (this.wins.has('skills')) this.skillsWin();
    const c = this.wins.get('craft');
    if (c) this.craftDraw();
  }

  // ------------------------------------------------------------------ cyberdeck
  deck(m) {
    this.dk = m;
    this.deckDraw();
  }
  deckDraw() {
    const m = this.dk,
      g = this.g,
      c = (this.dkc = this.dkc || 1),
      l = SPELL_IDS.filter((k) => SPELLS[k].c === c);
    this.win(
      'deck',
      'Cyberdeck',
      [
        h(
          'div',
          { class: 'tabs' },
          [1, 2, 3, 4, 5, 6, 7, 8].map((i) =>
            h(
              'button',
              {
                class: i === c ? 'on' : '',
                onclick: () => {
                  this.dkc = i;
                  this.deckDraw();
                },
              },
              `L${i}`,
            ),
          ),
        ),
        h(
          'div',
          { class: 'spells' },
          l.map((k) => {
            const s = SPELLS[k],
              has = m.sp.includes(k),
              e = h(
                'button',
                { class: `spell ${has ? '' : 'no'}`, onclick: () => has && g.castSpell(k) },
                sigil(k),
                h('span', {}, h('b', {}, s.n), h('small', {}, has ? `${s.mana} banda` : 'non installato')),
              );
            this.tipOn(e, `${s.n}\n${s.d}\n$ ${s.w}\nBanda ${s.mana}\n${s.regs.map((r) => ITEMS[r].n).join(', ')}`);
            if (has) this.dragHot(e, { k: 'spell', id: k });
            return e;
          }),
        ),
        h('p', { class: 'hint' }, 'Clic per eseguire. Trascina un programma nella barra rapida.'),
      ],
      { w: 400, x: 394, y: 40, keep: 1, quiet: this.wins.has('deck') },
    );
  }

  // ------------------------------------------------------------------ barra rapida
  drawHot() {
    this.hotEl.replaceChildren(
      ...this.hotD.map((d, i) => {
        const e = h(
          'button',
          {
            class: 'slot',
            'data-i': i,
            onclick: (ev) => {
              ev.currentTarget.blur();
              this.hot(i);
            },
            oncontextmenu: (ev) => {
              ev.preventDefault();
              this.setHot(i, null);
            },
          },
          h('kbd', {}, keyOf(`hot${i}`)),
        );
        if (d) {
          if (d.k === 'spell' && SPELLS[d.id]) e.append(sigil(d.id));
          else if (d.k === 'skill') e.append(h('span', { class: 'sks' }, short(tr(SKILLS[d.id].name))));
          else if (d.k === 'item') {
            e.append(icon(d.i, d.h, 1.6), h('em', {}));
          } else if (d.k === 'macro') e.append(h('span', { class: 'sks mc' }, raw(d.n.slice(0, 5))));
          this.tipOn(
            e,
            d.k === 'spell'
              ? SPELLS[d.id].n
              : d.k === 'skill'
                ? SKILLS[d.id].name
                : d.k === 'item'
                  ? ITEMS[d.i].n
                  : d.n,
          );
        }
        return e;
      }),
    );
    this.drawHotCounts();
  }
  drawHotCounts() {
    this.hotD.forEach((d, i) => {
      if (d?.k === 'item' && ITEMS[d.i].st) {
        const e = this.hotEl.children[i]?.querySelector('em');
        if (e) {
          const n = this.countItem(d.i);
          e.textContent = n || '';
          e.parentElement.classList.toggle('few', n < 10);
        }
      }
    });
  }
  setHot(i, d) {
    this.hotD[i] = d;
    if (this.g.st) store.set('hot:' + this.g.st.n, this.hotD);
    this.drawHot();
    this.sfx('ui_click');
  }
  dragHot(el, d) {
    el.addEventListener('pointerdown', (e) => {
      if (e.button !== 0) return;
      const x = e.clientX,
        y = e.clientY;
      let on = false;
      const mv = (q) => {
          if (!on && Math.hypot(q.clientX - x, q.clientY - y) > 6) {
            on = true;
            this.tip(null);
            this.dragEl.replaceChildren(
              d.k === 'spell' ? sigil(d.id) : h('span', { class: 'sks' }, d.n || SKILLS[d.id].name),
            );
            this.dragEl.classList.add('on');
          }
          if (on) this.dragEl.style.transform = `translate(${q.clientX}px,${q.clientY}px)`;
        },
        up = (q) => {
          window.removeEventListener('pointermove', mv);
          window.removeEventListener('pointerup', up);
          if (!on) return;
          this.dragEl.classList.remove('on');
          this.dragEl.replaceChildren();
          const s = document.elementFromPoint(q.clientX, q.clientY)?.closest('.slot');
          if (s) this.setHot(+s.dataset.i, d);
        };
      window.addEventListener('pointermove', mv);
      window.addEventListener('pointerup', up);
    });
  }
  hot(i) {
    const d = this.hotD[i],
      g = this.g;
    if (!d) return;
    const e = this.hotEl.children[i];
    e.classList.add('fire');
    setTimeout(() => e.classList.remove('fire'), 140);
    if (d.k === 'spell') g.castSpell(d.id);
    else if (d.k === 'skill') g.send({ t: 'skill', k: d.id });
    else if (d.k === 'item') g.send({ t: 'usetype', i: d.i });
    else if (d.k === 'macro') {
      const m = this.macros().find((q) => q.id === d.id);
      if (m) this.runMacro(m);
      else this.setHot(i, null);
    }
  }
  // esegue un'azione: la chiamano i tasti, i pulsanti e le macro
  act(id) {
    const g = this.g,
      P = this.packId();
    if (id.startsWith('hot')) return this.hot(+id.slice(3));
    switch (id) {
      case 'war':
        return g.war(!g.st?.war);
      case 'paper':
        if (this.wins.has('paper:' + g.meId)) this.close('paper:' + g.meId);
        else g.send({ t: 'paper', id: g.meId });
        break;
      case 'pack':
        if (P && this.wins.has('c' + P)) this.close('c' + P);
        else g.use(P);
        break;
      case 'skills':
        this.toggle('skills', () => this.skillsWin());
        break;
      case 'map':
        this.toggle('map', () => this.map());
        break;
      case 'opt':
        this.toggle('opt', () => this.options());
        break;
      case 'perf':
        g.opt.perf = !g.opt.perf;
        g.opt.save();
        this.perf();
        break;
      case 'diary':
        if (this.wins.has('gdiary')) this.close('gdiary');
        else g.send({ t: 'diary' });
        break;
      case 'help':
        this.toggle('help', () => this.help());
        break;
      case 'deck':
        if (this.wins.has('deck')) this.close('deck');
        else g.send({ t: 'usetype', i: 'deck' });
        break;
      case 'last':
        if (g.tgt && g.last.tgt) g.answer(g.last.tgt);
        break;
      case 'self':
        if (g.tgt) g.answer({ mob: g.meId });
        break;
      case 'again':
        if (g.last.use) g.use(g.last.use);
        break;
      case 'spell':
        if (g.last.spell) g.castSpell(g.last.spell);
        break;
      case 'bandage':
        g.send({ t: 'usetype', i: 'medikit' });
        break;
      case 'attack': {
        const n = g.nearest();
        if (n) {
          g.last.atk = n.id;
          g.send({ t: 'atk', id: n.id });
        } else g.sys('Non vedi nessuno da attaccare.');
        break;
      }
      case 'follow': {
        const m = g.hover?.m;
        g.follow = g.follow ? 0 : m && m !== g.me ? m.id : 0;
        if (g.follow) g.sys(`Segui ${m.n}. Premi ${keyOf('follow')} per smettere.`);
        break;
      }
      case 'handy':
        g.handy();
        break;
      case 'cry':
        g.send({ t: 'say', x: tr('Guardie!') });
        break;
      case 'horn':
        if (g.dashV) g.send({ t: 'horn' });
        break;
      case 'vcall':
        g.send({ t: 'vcall' });
        break;
      case 'radio':
        if (g.dashV) g.tune();
        break;
      case 'party':
        g.send({ t: 'party' });
        break;
      case 'cont':
        if (this.wins.has('gcont')) this.close('gcont');
        else g.send({ t: 'cont' });
        break;
      case 'loot':
        for (const [id, c] of [...this.conts].reverse())
          if (c.out) {
            this.lootAll(id);
            break;
          }
        break;
      case 'mv0':
        this.useMove(0);
        break;
      case 'mv1':
        this.useMove(1);
        break;
      case 'log':
        this.chatEl.classList.toggle('big');
        this.logEl.scrollTop = 1e9;
        break;
      default:
    }
  }

  // ------------------------------------------------------------------ finestre definite dal server
  gump(m) {
    let pv = null;
    const f = {},
      g = this.g,
      send = (b) => {
        g.send({ t: 'gump', id: m.id, b, v: Object.fromEntries(Object.entries(f).map(([k, e]) => [k, e()])) });
        this.close('g' + (m.key || m.id), true);
        this.sfx('ui_click');
      };
    const E = {
      p: (q) => hs('p', { style: q.c ? `color:${q.c}` : '' }, q.u ? raw(q.x) : q.x),
      note: (q) =>
        hs(
          'div',
          { class: 'note' },
          // u: l'ha scritto un giocatore
          q.x.split('\n').map((l) => hs('p', {}, q.u ? raw(l) : l)),
        ),
      face: (q) => this.face(q),
      tabs: (q) =>
        hs(
          'div',
          { class: 'tabs', role: 'tablist' },
          q.l.map(([b, x]) =>
            hs(
              'button',
              { role: 'tab', 'aria-selected': String(b === q.v), class: b === q.v ? 'on' : '', onclick: () => send(b) },
              x,
            ),
          ),
        ),
      kv: (q) =>
        hs(
          'div',
          {},
          q.l.map(([a, b]) => hs('div', { class: 'kv' }, hs('span', {}, a), hs('b', {}, b))),
        ),
      btns: (q) =>
        hs(
          'div',
          { class: 'btns' },
          q.l.map(([b, x], i) => hs('button', { class: i ? '' : 'pri', onclick: () => send(b) }, x)),
        ),
      menu: (q) =>
        hs(
          'div',
          { class: `menu${q.l.length > 6 ? ' m2' : ''}` },
          q.l.map(([b, x]) => hs('button', { onclick: () => send(b) }, x)),
        ),
      in: (q) => {
        const e = hs('input', {
          value: q.v ?? '',
          maxLength: 80,
          onkeydown: (ev) => {
            ev.stopPropagation();
            if (ev.key === 'Enter' && m.ent) send(m.ent);
          },
        });
        f[q.id] = () => e.value;
        return hs('label', { class: 'fld' }, hs('span', {}, q.x), e);
      },
      sel: (q) => {
        const e = hs(
          'select',
          { onkeydown: (ev) => ev.stopPropagation() },
          q.l.map(([v, x]) => hs('option', { value: v, selected: v === q.v }, x)),
        );
        f[q.id] = () => e.value;
        return hs('label', { class: 'fld' }, hs('span', {}, q.x), e);
      },
      chk: (q) => {
        const e = hs('input', { type: 'checkbox', checked: !!q.v });
        f[q.id] = () => e.checked;
        return hs('label', { class: 'chk' }, e, q.x);
      },
      list: (q) =>
        hs(
          'div',
          { class: 'glist' },
          q.l.length
            ? q.l.map((r) =>
                hs(
                  'div',
                  { class: 'gr' },
                  r.ic ? icon(r.ic, ITEMS[r.ic].h, 1.6) : '',
                  hs(
                    'div',
                    {},
                    hs('b', {}, mixed(r.x, r.u)),
                    r.g ? this.gearLine(r.g, m.w0) : '',
                    r.s ? hs('small', {}, mixed(r.s, r.us)) : '',
                  ),
                  hs(
                    'div',
                    { class: 'grb' },
                    (r.b || []).map(([b, x]) => hs('button', { onclick: () => send(b) }, x)),
                  ),
                ),
              )
            : hs('p', { class: 'hint' }, 'Niente da mostrare.'),
        ),
      pal: (q) => {
        let v = q.v ?? 0xff3ad0;
        f[q.id] = () => v;
        const box = hs('div', { class: 'pal' });
        const cs = [];
        for (const s of [70, 100])
          for (const l of [28, 45, 62, 78]) for (let u = 0; u < 12; u++) cs.push([u * 30, s, l]);
        for (let i = 0; i < 12; i++) cs.push([260, 8, 8 + i * 7.6]);
        for (const [a, s, l] of cs) {
          const c = hslHex(a, s, l);
          box.append(
            hs('button', {
              style: `background:${hex(c)}`,
              class: c === v ? 'on' : '',
              title: hex(c),
              onclick: (e) => {
                v = c;
                if (pv) {
                  const i = q.id === 'c' ? 0 : 2;
                  pv.col[i] = c;
                  pv.cv.paint(pv.col.slice());
                }
                box.querySelector('.on')?.classList.remove('on');
                e.target.classList.add('on');
              },
            }),
          );
        }
        return q.x ? hs('div', { class: q.sm ? 'palw sm' : 'palw' }, hs('span', { class: 'hint' }, q.x), box) : box;
      },
      area: (q) => areaEl(q, f),
      map: (q) => mapEl(q, g),
      veh: (q) => {
        const cv = portrait(
          q.b,
          [],
          q.big
            ? { w: 390, h: 200, dir: 6.6, k: VEH_K[q.b.v] || 0.42, y: 0.74 }
            : { w: 300, h: 120, dir: 6.6, k: (VEH_K[q.b.v] || 0.42) * 0.98, y: 0.76 },
        );
        pv = { cv, col: q.b.c.slice() };
        return hs('div', { class: 'vbox' }, cv);
      },
      stats: (q) =>
        hs(
          'div',
          { class: 'vstats' },
          q.l.map(([n, v]) =>
            hs(
              'div',
              {},
              hs('span', {}, n),
              hs('i', {}, hs('u', { style: `width:${Math.round(Math.max(6, Math.min(100, v * 100)))}%` })),
            ),
          ),
        ),
    };
    this.win(
      'g' + (m.key || m.id),
      m.u ? raw(m.ti) : m.ti,
      m.el.map((q) => E[q.k]?.(q)),
      {
        w: m.w || 320,
        pos: 'gump:' + (m.key || ''),
        cls: `wgump${m.key === 'todo' ? ' wtodo' : ''}`,
        ...(m.key === 'dlg' && !phone()
          ? { y: innerHeight - 370 }
          : { side: PLACE.has(m.key) || (phone() && m.key !== 'todo') }),
        near: PLACE.has(m.key) || (m.key === 'dlg' && !m.el.some((q) => q.radio)) ? 1 : 0,
        onclose: () => g.send({ t: 'gump', id: m.id, b: '', v: {} }),
      },
    );
  }
  // chi parla: ritratto, voce, e il testo che si scrive da solo. Un clic lo mostra tutto
  face(q) {
    const c = portrait(q.b, q.q, { w: 132, h: 168, dir: 7, k: 2.3, y: 1.7 }),
      t = h('p', { class: 'ftxt' }),
      g = this.g,
      all = tr(q.x),
      W = all.split(/(\s+)/);
    c.style.pointerEvents = 'none';
    let i = 0,
      sp = 0;
    const t0 = performance.now(),
      el = h(
        'div',
        {
          class: `fbox${q.radio ? ' radio' : ''}`,
          onclick: () => {
            i = W.length;
            t.textContent = all;
          },
        },
        h('div', { class: 'fpic' }, c, q.radio ? h('i', {}, 'via radio') : ''),
        h('div', { class: 'fsay' }, h('small', {}, q.n || ''), t),
      );
    const say = { b: q.b, id: q.n?.length || 1 },
      T = setInterval(() => {
        if (!el.isConnected && i) return clearInterval(T);
        if (i >= W.length) {
          t.textContent = all;
          return clearInterval(T);
        }
        i = Math.max(i, 2 * Math.ceil((performance.now() - t0) / 74));
        t.textContent = W.slice(0, i).join('');
        if (performance.now() > sp) {
          sp = performance.now() + 640;
          g.sound.speak(say, W.slice(i, i + 14).join(''), 0, 0, { v: 0.8, radio: q.radio, max: 5 });
        }
      }, 60);
    return el;
  }
  // Danno, velocità e protezione di un pezzo in vendita, con la differenza rispetto a quello che si ha addosso (w, dal server)
  gearLine(q, w) {
    const T = ITEMS[q.i],
      str = T.wp?.str || T.ar?.str || 0,
      L = [],
      put = (x, d) =>
        L.push(
          h(
            'span',
            {},
            x,
            d == null
              ? ''
              : h('b', { class: d > 0 ? 'up' : d < 0 ? 'dn' : 'eq' }, d > 0 ? ` ▲${d}` : d < 0 ? ` ▼${-d}` : ' ='),
          ),
        );
    if (!w || (!T.wp && !T.ar) || q.i === 'deck') return '';
    if (T.wp?.max) {
      const [a, b] = q.d || [T.wp.min, T.wp.max];
      put(`Danno ${a}–${b}`, Math.round((a + b) / 2 - (w.d[0] + w.d[1]) / 2));
      put(`velocità ${T.wp.spd}`, T.wp.spd - w.s);
      if (T.wp.range > 1) put(`gittata ${T.wp.range}`);
    }
    if (T.ar)
      put(`Protezione ${q.ar ?? T.ar.val}`, Math.round((q.ar ?? T.ar.val) - (w.ar[T.shield ? 'shield' : T.ly] || 0)));
    if (str) L.push(h('span', { class: (this.g.st?.s[0] || 0) < str ? 'dn' : '' }, `Forza ${str}`));
    return L.length ? h('small', { class: 'gl' }, L) : '';
  }
  shop(m) {
    const g = this.g,
      cart = new Map(),
      buy = m.m === 'buy',
      key = 'shop';
    let flt = '';
    const tot = () => [...cart].reduce((a, [k, n]) => a + n * m.l.find((q) => (buy ? q.k : q.id) === k).p, 0),
      foot = h('div', { class: 'shopf' }),
      list = h('div', { class: 'shopl' });
    const add = (q, n) => {
      const k = buy ? q.k : q.id,
        mx = buy ? q.a : q.n,
        v = Math.max(0, Math.min(mx, (cart.get(k) || 0) + n));
      if (v) cart.set(k, v);
      else cart.delete(k);
      draw();
    };
    const draw = () => {
      list.replaceChildren(
        ...m.l
          .filter((q) => tr(q.nm).toLowerCase().includes(flt))
          .map((q) => {
            const k = buy ? q.k : q.id,
              n = cart.get(k) || 0,
              st = ITEMS[q.i].st;
            return h(
              'div',
              { class: `gr ${n ? 'on' : ''}` },
              icon(q.i, q.h, 1.5),
              h(
                'div',
                {},
                h('b', {}, q.nm),
                h('small', {}, `${q.p} cr${buy ? `, ${q.a} disponibili` : q.n > 1 ? `, ne hai ${q.n}` : ''}`),
                this.gearLine(q, m.w),
              ),
              h(
                'div',
                { class: 'qty' },
                h('button', { onclick: () => add(q, -(st ? 10 : 1)), disabled: !n }, st ? '−10' : '−'),
                h('b', {}, n),
                h('button', { onclick: () => add(q, 1) }, '+'),
                st ? h('button', { onclick: () => add(q, 10) }, '+10') : '',
                buy ? '' : h('button', { onclick: () => add(q, 1e6) }, 'Tutti'),
              ),
            );
          }),
      );
      foot.replaceChildren(
        h(
          'span',
          { title: 'Frecce: differenza con quello che indossi' },
          buy ? `Hai ${num(m.cr)} cr (${num(m.bk)} in banca)` : 'Il mercante paga la metà del listino',
        ),
        h('b', {}, `${num(tot())} cr`),
        h(
          'button',
          {
            class: 'pri',
            disabled: !cart.size,
            onclick: () => {
              g.send({ t: buy ? 'buy' : 'sell', id: m.v, l: [...cart] });
              this.close(key, true);
            },
          },
          buy ? 'Compra' : 'Vendi',
        ),
      );
    };
    draw();
    this.win(
      key,
      `${buy ? 'Acquisti' : 'Vendite'}: ${m.ti}`,
      [
        m.l.length > 10
          ? h('input', {
              class: 'srch',
              placeholder: 'Cerca',
              oninput: (e) => {
                flt = e.target.value.toLowerCase();
                draw();
              },
              onkeydown: (e) => e.stopPropagation(),
            })
          : '',
        list,
        foot,
      ],
      { w: 430, cls: 'wshop', side: 1, near: m.v },
    );
  }

  // ------------------------------------------------------------------ fabbricazione
  craft(m) {
    const n = this.cr?.sys !== m.sys;
    this.cr = { ...(n ? { cat: 0, rec: CRAFTS[m.sys].cats[0].items[0], mt: 0 } : this.cr), ...m };
    this.crOpen = true;
  }
  craftInv(m) {
    this.inv = m;
    if (this.crOpen || this.wins.has('craft')) {
      this.crOpen = false;
      this.craftDraw();
      if (this.auto) {
        const r = RECIPES[this.cr.rec];
        if (Object.entries(r.res).every(([k, n]) => (k === 'ingot' ? m.me[this.cr.mt] || 0 : m.c[k] || 0) >= n))
          setTimeout(
            () => this.auto && this.g.send({ t: 'craft', r: this.cr.rec, m: this.cr.mt, tool: this.cr.tool }),
            120,
          );
        else this.auto = false;
      }
    }
  }
  craftDraw() {
    const c = this.cr,
      C = CRAFTS[c.sys],
      g = this.g,
      sk = g.skills[C.skill]?.[0] || 0,
      r = RECIPES[c.rec],
      iv = this.inv || { c: {}, me: {} },
      usesM = C.metal && r.res.ingot,
      mt = usesM ? c.mt : 0,
      re = () => this.craftDraw();
    const have = (k) => (k === 'ingot' ? iv.me[mt] || 0 : iv.c[k] || 0),
      ch = craftChance(sk, r, mt ? METALS[mt].sk : 0),
      T = ITEMS[r.out];
    const sc = this.wins.get('craft')?.body.querySelector('.crl')?.scrollTop || 0;
    this.win(
      'craft',
      `${C.n} (${sk.toFixed(1)})`,
      h(
        'div',
        { class: 'craft' },
        h(
          'div',
          { class: 'crc' },
          C.cats.map((q, i) =>
            h(
              'button',
              {
                class: i === c.cat ? 'on' : '',
                onclick: () => {
                  c.cat = i;
                  c.rec = q.items[0];
                  re();
                },
              },
              q.n,
            ),
          ),
        ),
        h(
          'div',
          { class: 'crl' },
          C.cats[c.cat].items.map((id) => {
            const q = RECIPES[id],
              p = craftChance(sk, q, C.metal && q.res.ingot && c.mt ? METALS[c.mt].sk : 0);
            return h(
              'button',
              {
                class: `${id === c.rec ? 'on' : ''} ${p <= 0 ? 'no' : ''}`,
                onclick: () => {
                  c.rec = id;
                  this.auto = false;
                  re();
                },
              },
              icon(q.out, ITEMS[q.out].h, 1.2),
              h('span', {}, recipeName(q).replace('Datashard: ', '')),
              h('small', {}, `${Math.round(p * 100)}%`),
            );
          }),
        ),
        h(
          'div',
          { class: 'crd' },
          h(
            'div',
            { class: 'crh' },
            icon(r.out, usesM && mt ? METALS[mt].h : T.h, 2),
            h(
              'div',
              {},
              h('b', {}, recipeName(r) + (r.n > 1 ? ` ×${r.n}` : '')),
              h('small', {}, `Riuscita ${Math.round(ch * 100)}%`),
            ),
          ),
          T.wp
            ? h('p', { class: 'hint' }, `Danno ${T.wp.min}–${T.wp.max}, velocità ${T.wp.spd}, Forza ${T.wp.str}`)
            : T.ar
              ? h('p', { class: 'hint' }, `Protezione ${T.ar.val}, Forza ${T.ar.str}`)
              : '',
          h(
            'div',
            {},
            Object.entries(r.res).map(([k, n]) =>
              h(
                'div',
                { class: 'kv' },
                h(
                  'span',
                  {},
                  k === 'ingot' && mt ? `lingotti di ${METALS[mt].n.toLowerCase()}` : ITEMS[k].np || ITEMS[k].n,
                ),
                h('b', { class: have(k) < n ? 'over' : '' }, `${have(k)} / ${n}`),
              ),
            ),
            r.mana ? h('div', { class: 'kv' }, h('span', {}, 'banda'), h('b', {}, r.mana)) : '',
          ),
          usesM
            ? h(
                'div',
                { class: 'metals' },
                METALS.map((q, i) =>
                  h('button', {
                    class: `${i === c.mt ? 'on' : ''} ${sk < q.sk ? 'no' : ''}`,
                    title: `${q.n}: abilità ${q.sk}, ne hai ${iv.me[i] || 0}`,
                    style: `--c:${hex(q.h)}`,
                    onclick: () => {
                      c.mt = i;
                      this.auto = false;
                      re();
                    },
                  }),
                ),
              )
            : '',
          h(
            'div',
            { class: 'btns' },
            h(
              'button',
              {
                class: 'pri',
                onclick: () => {
                  this.auto = false;
                  g.send({ t: 'craft', r: c.rec, m: mt, tool: c.tool });
                },
              },
              'Crea',
            ),
            h(
              'button',
              {
                class: this.auto ? 'on' : '',
                onclick: () => {
                  this.auto = !this.auto;
                  if (this.auto) g.send({ t: 'craft', r: c.rec, m: mt, tool: c.tool });
                  re();
                },
              },
              this.auto ? 'Ferma' : 'Crea a oltranza',
            ),
          ),
          h(
            'div',
            { class: 'btns' },
            h('button', { onclick: () => g.send({ t: 'craft', r: 'repair', tool: c.tool }) }, 'Ripara'),
            C.metal ? h('button', { onclick: () => g.send({ t: 'craft', r: 'smelt', tool: c.tool }) }, 'Fondi') : '',
          ),
        ),
      ),
      {
        w: 640,
        keep: 1,
        quiet: this.wins.has('craft'),
        onclose: () => {
          this.auto = false;
        },
      },
    );
    const l = this.wins.get('craft').body.querySelector('.crl');
    if (l) l.scrollTop = sc;
  }

  // ------------------------------------------------------------------ scambio
  trade(m) {
    const g = this.g;
    if (m.a === 'close') {
      this.tradeW = null;
      this.close('trade', true);
      return;
    }
    if (m.a === 'st') {
      const w = this.wins.get('trade');
      if (w) {
        w.me.classList.toggle('on', !!m.me);
        w.ot.classList.toggle('on', !!m.ot);
        w.acc.checked = !!m.me;
      }
      return;
    }
    this.tradeW = m;
    const mk = (id) => {
      const area = h('div', { class: 'cont c-trade', 'data-cont': id });
      this.conts.set(id, { id, area, foot: h('i'), items: new Map() });
      return area;
    };
    const A = mk(m.box),
      B = mk(m.obox),
      acc = h('input', { type: 'checkbox', onchange: () => g.send({ t: 'trade', a: 'acc', v: acc.checked ? 1 : 0 }) }),
      me = h('div', { class: 'tr' }, h('b', {}, 'La tua offerta'), A, h('label', { class: 'chk' }, acc, 'Accetto')),
      ot = h('div', { class: 'tr' }, h('b', {}, raw(m.n)), B, h('span', { class: 'chk' }, 'In attesa di conferma'));
    const w = this.win('trade', `Scambio con ${m.n}`, h('div', { class: 'trade' }, me, ot), {
      w: 440,
      onclose: () => {
        this.tradeW = null;
        g.send({ t: 'trade', a: 'cancel' });
      },
    });
    Object.assign(w, { me, ot, acc });
  }

  // ------------------------------------------------------------------ prestazioni
  // m: misure dell'ultimo mezzo secondo
  perf(m) {
    const g = this.g,
      n = (v) => (lang() === 'it' ? v.toFixed(1).replace('.', ',') : v.toFixed(1));
    if (!g.opt.perf) {
      this.perfEl?.remove();
      this.perfEl = null;
      return;
    }
    if (!this.perfEl) this.regEl.after((this.perfEl = h('div', { class: 'perf' })));
    if (!m) return;
    const { dens, detail, D } = g.r,
      i = dens.indexOf(D),
      row = (a, b, c) => h('div', { class: c || '' }, h('span', {}, a), h('b', {}, b));
    this.perfEl.replaceChildren(
      row('FPS', `${Math.round(m.fps)}`, m.fps < 30 ? 'low' : ''),
      row('Fotogr.', `${n(m.ms)} ms`),
      row('Peggiore', `${n(m.worst)} ms`),
      row('Calcolo', `${n(m.cost)} ms`),
      row('Latenza', g.net.lag != null ? `${g.net.lag} ms` : g.net.world ? 'locale' : '…'),
      row(
        'Dettaglio',
        g.opt.hd ? 'fisso' : !detail.level || i <= 0 ? 'pieno' : i === dens.length - 1 ? 'basso' : 'medio',
      ),
    );
  }
  // ------------------------------------------------------------------ mappa e radar
  tick() {
    this.drawRadar();
    if (this.g.ev) this.jobDist();
    if (this.regEl.lastChild)
      this.regEl.lastChild.textContent = `${this.g.clock()}${this.g.net.lag != null ? `, ${this.g.net.lag} ms` : ''}`;
    if (this.wins.has('map')) this.wmap.draw();
  }
  moved() {
    const n = performance.now();
    this.leaveFar();
    if (n > (this.radT || 0)) {
      this.radT = n + 180;
      this.drawRadar();
      this.jobDist();
      if (this.wins.has('map')) this.wmap.draw();
    }
  }
  drawRadar() {
    this.wmap.radar(this.radar);
  }
  map() {
    const W = Math.round(Math.min(1080, innerWidth * 0.9, (innerHeight * 0.76 * OVER_W) / MAP_H)),
      H = Math.round((W * MAP_H) / OVER_W),
      dp = window.devicePixelRatio || 1,
      c = h('canvas', { class: 'wmap', width: W * dp, height: H * dp, style: `width:${W}px;height:${H}px` }),
      M = this.wmap;
    this.win(
      'map',
      'Il continente di Cromia',
      [
        c,
        h(
          'div',
          { class: 'btns wmapb' },
          h('button', { onclick: () => M.zoom(1.6) }, 'Ingrandisci'),
          h('button', { onclick: () => M.zoom(1 / 1.6) }, 'Riduci'),
          h('button', { onclick: () => M.center() }, 'Dove sono'),
        ),
        h(
          'p',
          { class: 'hint' },
          'Trascina per spostarti, rotella per lo zoom. Croce verde: capsula di clonazione. Cerchio azzurro: pedana per le isole. Rombo: antenna contesa, del colore di chi la tiene.',
        ),
      ],
      { cls: 'wmapw' },
    );
    M.attach(c, W, H, dp);
    M.draw();
  }

  // ------------------------------------------------------------------ opzioni e guida
  options() {
    const o = this.g.opt,
      g = this.g,
      sl = (n, k, a, b, s, f) => {
        const v = h('b', {}, Math.round(o[k] * 100) + '%');
        return h(
          'label',
          { class: 'fld row' },
          h('span', {}, n),
          h('input', {
            type: 'range',
            min: a,
            max: b,
            step: s,
            value: o[k],
            oninput: (e) => {
              o[k] = +e.target.value;
              v.textContent = Math.round(o[k] * 100) + '%';
              o.save();
              f && f();
            },
          }),
          v,
        );
      },
      ck = (n, k) =>
        h(
          'label',
          { class: 'chk' },
          h('input', {
            type: 'checkbox',
            checked: !!o[k],
            onchange: (e) => {
              o[k] = e.target.checked;
              o.save();
            },
          }),
          n,
        ),
      vol = () => g.sound.volumes();
    this.win(
      'opt',
      'Opzioni',
      [
        h(
          'label',
          { class: 'fld row' },
          // in tutte e due le lingue: chi ha sbagliato scelta deve ritrovarla
          h('span', {}, raw('Lingua / Language')),
          h(
            'select',
            { class: 'langsel', onchange: (e) => g.onLeave('lang', e.target.value) },
            Object.entries(LANGS).map(([k, n]) => h('option', { value: k, selected: k === lang() }, raw(n))),
          ),
        ),
        sl('Musica', 'music', 0, 1, 0.05, vol),
        sl('Effetti', 'sfx', 0, 1, 0.05, vol),
        sl('Ambiente', 'amb', 0, 1, 0.05, vol),
        sl('Luminosità', 'gamma', 0.6, 1.8, 0.05),
        h(
          'label',
          { class: 'fld row' },
          h('span', {}, 'Ingrandimento'),
          h(
            'select',
            {
              onchange: (e) => {
                o.zoom = +e.target.value;
                o.save();
                g.r.resize();
              },
            },
            [0, 1, 2, 3, 4].map((z) =>
              h('option', { value: z, selected: (o.zoom || 0) === z }, z ? `${z}×` : 'Automatico'),
            ),
          ),
        ),
        h(
          'label',
          { class: 'fld row' },
          h('span', {}, 'Dettaglio grafico'),
          h(
            'select',
            {
              onchange: (e) => {
                o.hd = +e.target.value;
                o.save();
                g.r.detail.reset();
                g.r.resize();
              },
            },
            ['Automatico', 'Alto', 'Medio', 'Basso'].map((t, z) =>
              h('option', { value: z, selected: (o.hd || 0) === z }, t),
            ),
          ),
        ),
        h(
          'div',
          { class: 'two' },
          ck('Bagliore al neon', 'bloom'),
          ck('Pioggia', 'rain'),
          ck('Nebbia, nuvole e animali', 'air'),
          ck('Voci delle persone', 'voices'),
          ck('Numeri del danno', 'dmg'),
          ck('Barre vita sopra le creature', 'bars'),
          ck('Nomi dei giocatori sempre visibili', 'names'),
          ck('Corri sempre', 'alwaysRun'),
          ck('Apri le porte camminando', 'autodoor'),
          ck('Avvicinati da solo a chi attacchi', 'approach'),
          ck('Riquadro prestazioni: FPS, tempo, latenza', 'perf'),
        ),
        h(
          'div',
          { class: 'btns' },
          h(
            'button',
            {
              onclick: () => {
                this.layout = {};
                store.set('layout', {});
                g.sys('Le finestre torneranno alla posizione iniziale quando le riapri.');
              },
            },
            'Riordina le finestre',
          ),
          h('button', { onclick: () => this.keysWin() }, 'Tasti'),
          h('button', { onclick: () => this.macroWin() }, 'Macro'),
          h('button', { onclick: () => g.onLeave('quit') }, 'Cambia personaggio'),
        ),
        g.net.world && !window.CROMIA_SOLO
          ? h(
              'div',
              { class: 'btns' },
              h('button', { onclick: () => g.onLeave('export') }, 'Esporta salvataggio'),
              h('button', { onclick: () => g.onLeave('import') }, 'Importa salvataggio'),
            )
          : '',
      ],
      { w: 380 },
    );
  }
  // tutti i tasti, per gruppo: si clicca quello da cambiare e si preme il nuovo
  keysWin(note) {
    const G = [...new Set(ACTIONS.map((a) => a[3]))],
      sc = this.wins.get('keys')?.body.querySelector('.keys')?.scrollTop || 0,
      grab = (id, b) => {
        this.keyStop?.();
        b.classList.add('on');
        b.textContent = tr('premi un tasto');
        const on = (e) => {
          e.preventDefault();
          e.stopPropagation();
          this.keyStop();
          if (e.code === 'Escape') return this.keysWin();
          const q = bind(id, e.code),
            n = ACTIONS.find((a) => a[0] === id)[1];
          this.keysWin(
            q.err ||
              `${tr(n)}: ${keyOf(id)}.${q.lost ? ' ' + tr(`Prima era di «${q.lost}», che ora è senza tasto.`) : ''}`,
          );
          this.keysChanged();
        };
        this.keyStop = () => {
          window.removeEventListener('keydown', on, true);
          this.keyStop = null;
        };
        window.addEventListener('keydown', on, true);
      };
    this.win(
      'keys',
      'Tasti',
      [
        h(
          'p',
          { class: `hint${note ? ' say' : ''}`, role: 'status' },
          note || 'Clicca un tasto e premi quello nuovo. Esc annulla. Le frecce muovono sempre.',
        ),
        h(
          'div',
          { class: 'keys' },
          G.map((g) => [
            h('h3', {}, g),
            ...ACTIONS.filter((a) => a[3] === g).map(([id, n]) =>
              h(
                'div',
                { class: 'kv' },
                h('span', {}, n),
                h(
                  'button',
                  {
                    class: `mck${codeOf(id) ? '' : ' none'}`,
                    'data-key': id,
                    onclick: (e) => grab(id, e.currentTarget),
                  },
                  keyOf(id),
                ),
              ),
            ),
          ]).flat(),
        ),
        h(
          'div',
          { class: 'btns' },
          h(
            'button',
            {
              disabled: !isChanged(),
              onclick: () => {
                resetKeys();
                this.keysWin('Sono tornati i tasti di partenza.');
                this.keysChanged();
              },
            },
            'Ripristina i tasti',
          ),
        ),
      ],
      { w: 400, keep: 1, quiet: this.wins.has('keys'), onclose: () => this.keyStop?.() },
    );
    this.wins.get('keys').body.querySelector('.keys').scrollTop = sc;
  }
  // i tasti compaiono in giro: barra, pulsanti, guida
  keysChanged() {
    for (const b of this.dockEl.children) b.title = `${b.textContent} (${keyOf(b.dataset.act)})`;
    this.drawHot();
    this.mvK = null;
    this.moveBtns(this.mvL);
    if (this.g.guide) this.guideBox(this.g.guide, this.g.guide);
    if (this.wins.has('help')) {
      this.close('help', true);
      this.help();
    }
  }
  help() {
    const K = keyOf,
      R = (k, t) => h('div', { class: 'kv' }, h('span', {}, t), h('b', {}, k));
    this.win(
      'help',
      'Guida rapida',
      h(
        'div',
        { class: 'help' },
        this.g.guide
          ? ''
          : h(
              'div',
              { class: 'btns' },
              h(
                'button',
                {
                  onclick: () => {
                    this.close('help');
                    this.g.send({ t: 'guide', a: 'go' });
                  },
                },
                'Rifai i primi passi',
              ),
              ...(this.g.tour
                ? [
                    ['Giro della città', 'tour'],
                    ['Che cosa puoi fare adesso', 'list'],
                  ].map(([t, a]) =>
                    h(
                      'button',
                      {
                        onclick: () => {
                          this.close('help');
                          this.g.send({ t: 'guide', a });
                        },
                      },
                      t,
                    ),
                  )
                : []),
            ),
        h('h3', {}, 'Muoversi'),
        R('tasto destro tenuto', 'Cammina verso il cursore, lontano = corri'),
        R(`${K('up')} ${K('left')} ${K('down')} ${K('right')} o frecce`, 'Movimento da tastiera'),
        R('rotellina', 'Ingrandimento'),
        h('h3', {}, 'Interagire'),
        R('clic', 'Guarda nome e proprietà'),
        R('doppio clic', 'Usa, apri, parla, attacca se in guerra'),
        R('trascina', 'Prendi e sposta oggetti, stacca le barre vita'),
        R('tasto destro su una finestra', 'La chiude'),
        h('h3', {}, 'Combattere'),
        R(K('war'), 'Pace o guerra'),
        R(K('attack'), 'Attacca il nemico più vicino: se è lontano ti avvicini da solo'),
        R(`${K('hot0')}–${K('hot9')}`, 'Barra rapida'),
        R(
          `${K('mv0')} e ${K('mv1')}`,
          'Le due mosse speciali dell’arma: si armano e si pagano in banda se il colpo va a segno',
        ),
        R(K('bandage'), 'Usa una benda'),
        R(K('handy'), 'Usa ciò che hai più vicino: porte, resti, mercanti, mezzi'),
        R(K('loot'), 'Prendi tutto dal contenitore aperto'),
        R(`${K('self')} / ${K('last')}`, 'Bersaglio: te stesso / ultimo'),
        R(`${K('spell')} / ${K('again')}`, 'Ripeti programma / ultimo oggetto'),
        h('h3', {}, 'Pericoli e perdite'),
        R('chi ti uccide', 'Fruga il tuo corpo e si porta via crediti e oggetti: la freccia rossa segna dov’è'),
        R('ladri', 'In città qualcuno può guardarti nello zaino: allontanati prima che allunghi la mano'),
        R(K('cry'), 'Gridi «guardie!» se ti hanno derubato'),
        R(
          'cacciatori rossi',
          'Fuori città chiedono il pizzo: paghi, combatti o scappi. Sulla loro testa c’è una taglia',
        ),
        R('ricettatore', 'Ti rivende la roba che non hai ripreso in tempo'),
        R(
          'omicidi',
          'Con cinque in archivio il nome diventa rosso. La fedina, nella scheda del personaggio, dice quanto manca',
        ),
        h('p', {}, 'I novizi non incontrano né ladri né cacciatori, e nessuno fruga il loro corpo.'),
        h('h3', {}, 'Moto, auto e barche'),
        R(K('handy'), 'Sali o scendi dal mezzo più vicino'),
        R(
          `${K('up')} ${K('left')} ${K('down')} ${K('right')}, ${K('slow')}`,
          `Guidi; con ${K('slow')} vai piano, indietro fai retromarcia`,
        ),
        R(K('vcall'), 'Chiami il tuo mezzo: arriva da solo'),
        R(`${K('horn')} / ${K('radio')}`, 'Clacson / autoradio'),
        h(
          'p',
          {},
          'Si comprano nei garage delle città, le barche dai pescatori con un contratto. La batteria si ricarica alle colonnine e alle stazioni. Se il mezzo viene distrutto lo recuperi in garage pagando; se non ti serve più lo rivendi a metà prezzo. Le auto parcheggiate in strada si possono rubare, ma chi vede chiama le guardie.',
        ),
        h('h3', {}, 'Incarichi e gruppo'),
        R('terminale delle taglie', 'Accetti un incarico: la freccia gialla porta sul posto'),
        R('consegne fra città', 'Niente portali né Rientro con il pacco: si va su strada'),
        R(K('party'), 'Gruppo: inviti, vita e posizione dei compagni, “/p” per parlare'),
        R('doppio clic sulla mappa', 'Mette o toglie un segnaposto'),
        h('h3', {}, 'Con gli altri'),
        R(K('cont'), 'Contatti: chi è in linea, amici, messaggi, ignorati, segnalazioni'),
        R('/m Nome testo', 'Messaggio privato, anche a chi non c’è: lo legge al rientro'),
        R('/r testo', 'Rispondi all’ultimo che ti ha scritto'),
        R('/g e /p', 'Parli alla gilda, al gruppo'),
        R('/sfida Nome posta', 'Duello in arena: non si muore e non si perde niente'),
        R('/classifiche', 'Arena, gilde, incarichi, albo'),
        h(
          'p',
          {},
          'In ogni piazza ci sono il terminale dell’arena (duelli, tornei, simulacri con cui allenarsi) e quello del mercato (cerca nei negozi dei giocatori, aste). Le antenne contese, rombi sulla mappa, si prendono restando sul posto con la gilda o per la propria fazione.',
        ),
        h('h3', {}, 'Mestieri e società'),
        h(
          'p',
          {},
          'Mappe del tesoro da decifrare e scavare, capsule di soccorso da pescare al largo, campi da seminare, lana da filare, trappole da piazzare o spegnere. Dal reclutatore al bar assumi mercenari, dal barbiere cambi taglio, sulle bacheche in piazza lasci annunci. CromiaSec ed Entropia cercano gente: chi si arruola è nemico dell’altra parte ovunque.',
        ),
        h(
          'p',
          {},
          'Metallurgici, armieri, sarti e assemblatori danno commesse: pezzi fatti a mano in cambio di crediti e premi. Nutri un drone per un’ora di gioco e si legherà a te: se lo distruggono, resta il nucleo.',
        ),
        h('h3', {}, 'Operazioni'),
        h(
          'p',
          {},
          'Dal terminale delle taglie, da soli o in gruppo: un sotterraneo intero in un’ora. Tre nodi da spegnere al primo livello, una squadra al secondo, un capo al terzo. Nemici e paga crescono con la squadra.',
        ),
        h('h3', {}, 'Settori infestati'),
        h(
          'p',
          {},
          'Il terminale delle taglie elenca cinque nodi lontani dalle città. Risvegliane uno: quattro ondate, poi un capo. I segni a terra annunciano i suoi colpi. In premio, chip che portano un’abilità oltre 100.',
        ),
        h('h3', {}, 'Storia ed eventi'),
        R(K('diary'), 'Diario: la trama, le memorie ritrovate, le notizie'),
        R('freccia azzurra', 'Porta alla prossima tappa della storia'),
        R('freccia arancione', 'Porta a un evento in corso: capsule, bersagli rari, stazioni occupate'),
        R('freccia rossa', 'Porta a chi ha preso la tua roba, o ai resti in cui si trova'),
        h(
          'p',
          {},
          'Per il continente sono sparse ventiquattro memorie: piccoli schermi accesi, da aprire con un doppio clic.',
        ),
        h('h3', {}, 'Finestre'),
        R(
          ['paper', 'pack', 'skills', 'deck', 'map', 'opt', 'log'].map(K).join(' '),
          'Personaggio, zaino, abilità, cyberdeck, mappa, opzioni, registro',
        ),
        R('Ctrl+Maiusc o Alt', 'Mostra tutti i nomi'),
        R(K('follow'), 'Segui chi è sotto il cursore'),
        R('Opzioni, Tasti', 'Cambi qualsiasi tasto'),
        R('Opzioni, Macro', 'Più azioni in fila con un tasto solo'),
        R('Griglia', 'In ogni contenitore: oggetti in ordine e ricerca'),
        R('icone in alto', 'Effetti attivi e tempo che resta'),
        h('h3', {}, 'Parole utili'),
        h(
          'p',
          {},
          'Vicino ai personaggi: “compra”, “vendi”, “insegna”, “banca”, “ritira 500”, “guardie!”. Ai droni: “tutti seguitemi”, “tutti attaccate”, “tutti guardia”, “tutti fermi”. In casa: “blocca questo”, “sblocca questo”, “proteggi questo”. In gilda: “/g messaggio”. “!” per urlare. Gesti: scrivi “[inchino”, “[saluta”, “[balla”, “[esulta”, “[indica”, “[ruggisci”, “[boh”, oppure “/me” e quello che fai.',
        ),
        h('h3', {}, 'Il continente'),
        h(
          'p',
          {},
          'Dodici città unite dalle strade: segui i lampioni e non ti perdi. Lungo la via trovi capsule di clonazione (croce verde sulla mappa) e stazioni di ricarica. I portali nelle piazze portano da una città all’altra, le pedane azzurre sulla costa portano alle isole. L’acqua bassa si guada, quella profonda no. Più ti allontani dalle città protette, più le creature sono pericolose.',
        ),
        h('h3', {}, 'Primi passi'),
        h(
          'p',
          {},
          'Le abilità crescono usandole: 100 per abilità, 700 in totale. Allenati sui manichini della palestra, poi sulle bestie appena fuori Cromia. Se muori perdi quello che porti: torna al corpo entro sette minuti.',
        ),
      ),
      { w: 440 },
    );
  }
}
Object.assign(UI.prototype, DESK, CLASSIC);
function hslHex(a, s, l) {
  s /= 100;
  l /= 100;
  const f = (n) => {
    const k = (n + a / 30) % 12;
    return Math.round(255 * (l - s * Math.min(l, 1 - l) * Math.max(-1, Math.min(k - 3, 9 - k, 1))));
  };
  return (f(0) << 16) | (f(8) << 8) | f(4);
}
export { itemHue };
