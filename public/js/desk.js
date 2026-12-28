// Finestre in più: carte geografiche nelle finestre del server, scacchiera e dama, editor delle macro.
import { actionOf } from './keys.js';
import { ITEMS } from '../shared/items.js';
import { SPELLS, SPELL_IDS } from '../shared/spells.js';
import { SKILLS, SKILL_IDS } from '../shared/skills.js';
import { paintMap } from './worldmap.js';
import { store } from './store.js';
import { h, raw } from './ui.js';
import { tr } from '../shared/lang.js';

const css = (c) => (typeof c === 'number' ? '#' + c.toString(16).padStart(6, '0') : c);
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

// ---------------------------------------------------------------- elementi delle finestre
export const areaEl = (q, f) => {
  const e = h('textarea', {
      value: q.v ?? '',
      maxLength: q.max || 600,
      spellcheck: false,
      style: `height:${q.h || 140}px`,
      onkeydown: (ev) => ev.stopPropagation(),
    }),
    n = h('small', {}, ''),
    up = () => {
      n.textContent = `${e.value.length}/${e.maxLength}`;
    };
  e.addEventListener('input', up);
  up();
  f[q.id] = () => e.value;
  return h('label', { class: 'fld' }, h('span', { class: 'arl' }, q.x || '', n), e);
};
// una carta: rilievo del posto, reticolo e segni. pins: [x, y, colore, 'x' oppure nome]
export function mapEl(q, g) {
  const W = 344,
    H = Math.round(W * 0.8),
    dp = window.devicePixelRatio || 1,
    rx = q.r,
    ry = q.r * 0.8,
    st = Math.max(1, Math.round((rx * 2) / W)),
    c = h('canvas', { class: 'gmap', width: W * dp, height: H * dp, style: `width:${W}px;height:${H}px` }),
    x = c.getContext('2d'),
    P = (a, b) => [(((a + 0.5 - q.x) / rx + 1) * W) / 2, (((b + 0.5 - q.y) / ry + 1) * H) / 2];
  x.scale(dp, dp);
  x.imageSmoothingEnabled = st > 1;
  x.drawImage(
    paintMap(g.map, Math.round(q.x - rx), Math.round(q.y - ry), Math.ceil((rx * 2) / st), Math.ceil((ry * 2) / st), st),
    0,
    0,
    W,
    H,
  );
  x.fillStyle = 'rgba(16,8,34,.22)';
  x.fillRect(0, 0, W, H);
  x.strokeStyle = 'rgba(64,240,255,.16)';
  x.lineWidth = 1;
  for (let i = 1; i < 8; i++) {
    x.beginPath();
    x.moveTo((i * W) / 8, 0);
    x.lineTo((i * W) / 8, H);
    x.stroke();
  }
  for (let i = 1; i < 6; i++) {
    x.beginPath();
    x.moveTo(0, (i * H) / 6);
    x.lineTo(W, (i * H) / 6);
    x.stroke();
  }
  x.font = '600 11px "Chakra Petch",sans-serif';
  x.textAlign = 'center';
  const T = (s, X, Y, col) => {
    x.lineWidth = 3;
    x.strokeStyle = 'rgba(8,4,18,.9)';
    x.strokeText(s, X, Y);
    x.fillStyle = col;
    x.fillText(s, X, Y);
  };
  for (const [a, b, col, n] of q.pins || []) {
    const [X, Y] = P(a, b),
      k = css(col ?? 0xff4ad8);
    if (n === 'x') {
      x.lineCap = 'round';
      for (const [w, s] of [
        [7, '#0a0614'],
        [3.4, k],
      ]) {
        x.lineWidth = w;
        x.strokeStyle = s;
        x.beginPath();
        x.moveTo(X - 7, Y - 7);
        x.lineTo(X + 7, Y + 7);
        x.moveTo(X + 7, Y - 7);
        x.lineTo(X - 7, Y + 7);
        x.stroke();
      }
    } else {
      x.fillStyle = '#0a0614';
      x.beginPath();
      x.arc(X, Y, 6, 0, 7);
      x.fill();
      x.fillStyle = k;
      x.beginPath();
      x.arc(X, Y, 3.8, 0, 7);
      x.fill();
      if (n) T(tr(String(n)), Math.max(40, Math.min(W - 40, X)), Y > 20 ? Y - 9 : Y + 18, '#fff');
    }
  }
  if (q.me && g.me) {
    const [X, Y] = P(g.me.x, g.me.y);
    if (X > 0 && Y > 0 && X < W && Y < H) {
      x.fillStyle = '#0a0614';
      x.beginPath();
      x.arc(X, Y, 6.5, 0, 7);
      x.fill();
      x.fillStyle = '#7dff5a';
      x.beginPath();
      x.arc(X, Y, 4.2, 0, 7);
      x.fill();
      T(tr('sei qui'), X, Y + 18, '#c8ffb8');
    }
  }
  return h('div', { class: 'gmapw' }, c);
}

// ---------------------------------------------------------------- macro
const WINS = [
  ['P', 'Scheda del personaggio', 'paper'],
  ['I', 'Zaino', 'pack'],
  ['L', 'Cyberdeck', 'deck'],
  ['K', 'Abilità', 'skills'],
  ['M', 'Mappa', 'map'],
  ['N', 'Diario', 'diary'],
];
const CMDS = {
  spell: ['Esegui programma', 'spell'],
  skill: ['Usa abilità', 'skill'],
  item: ['Usa o impugna oggetto', 'item'],
  say: ['Di’', 'text'],
  self: ['Bersaglio: te stesso'],
  last: ['Bersaglio: l’ultimo'],
  near: ['Attacca il più vicino'],
  again: ['Attacca l’ultimo'],
  stow: ['Riponi le armi'],
  mv1: ['Prima mossa speciale'],
  mv2: ['Seconda mossa speciale'],
  war: ['Passa a guerra o pace'],
  lastobj: ['Riusa l’ultimo oggetto'],
  lastspell: ['Ripeti l’ultimo programma'],
  handy: ['Usa ciò che è vicino, sali o scendi'],
  loot: ['Prendi tutto'],
  win: ['Apri o chiudi finestra', 'win'],
  pause: ['Aspetta (millisecondi)', 'num'],
};
const KN = (k) =>
    !k
      ? tr('nessun tasto')
      : k
          .replace(/(Key|Digit)(?=\w)/, '')
          .replace('Numpad', 'Tn ')
          .replace('Backquote', '\\')
          .replace('Maiusc+', tr('Maiusc+'))
          .replace('Space', tr('Spazio')),
  RES = /^(Arrow|Tab|Enter|NumpadEnter|Escape|Shift|Control|Alt|Meta)/;
export const comboOf = (e) =>
  (e.ctrlKey ? 'Ctrl+' : '') + (e.altKey ? 'Alt+' : '') + (e.shiftKey ? 'Maiusc+' : '') + e.code;

export const DESK = {
  // --- scacchiera ---
  board(m) {
    let B = this.gbW;
    if (!m.open && !(B && B.id === m.id && this.wins.has('gb'))) return;
    const g = this.g,
      ch = m.k === 'chess',
      GL = { k: '♚', q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' };
    if (!B || B.id !== m.id || !this.wins.has('gb')) {
      B = this.gbW = { id: m.id, sel: -1, flip: false };
      const grid = (B.grid = h('div', { class: 'gb' })),
        who = (B.who = h('p', { class: 'hint' }, '')),
        send = (o) => g.send({ t: 'gb', id: m.id, ...o });
      B.draw = () => {
        grid.replaceChildren(
          ...Array.from({ length: 64 }, (_, n) => {
            const i = B.flip ? 63 - n : n,
              p = B.bd[i],
              pl = p !== '.' && p,
              dark = ((i >> 3) + (i & 7)) & 1,
              wh = pl && (ch ? p < 'a' : /o/i.test(p));
            return h(
              'button',
              {
                class: `${dark ? 'd' : ''}${B.sel === i ? ' sel' : ''}`,
                'aria-label': `${'abcdefgh'[i & 7]}${8 - (i >> 3)}`,
                onclick: () => {
                  if (B.sel >= 0 && B.sel !== i) {
                    send({ f: B.sel, to: i });
                    B.sel = -1;
                  } else if (B.sel === i) B.sel = -1;
                  else if (pl) B.sel = i;
                  this.sfx('ui_tick');
                  B.draw();
                },
              },
              pl
                ? ch
                  ? h('i', { class: wh ? 'w' : 'b' }, GL[p.toLowerCase()] + '\ufe0e')
                  : h('u', { class: (wh ? 'w' : 'b') + (p === 'O' || p === 'X' ? ' k' : '') })
                : '',
            );
          }),
        );
      };
      this.win(
        'gb',
        ch ? 'Scacchiera olografica' : 'Dama olografica',
        [
          grid,
          who,
          h(
            'div',
            { class: 'btns' },
            h(
              'button',
              {
                onclick: () => {
                  if (B.sel >= 0) {
                    send({ f: B.sel, to: -1 });
                    B.sel = -1;
                  } else g.sys('Scegli prima il pezzo da togliere.');
                },
              },
              'Togli il pezzo',
            ),
            h(
              'button',
              {
                onclick: () => {
                  B.flip = !B.flip;
                  B.draw();
                },
              },
              'Gira',
            ),
            h('button', { onclick: () => send({ a: 'new' }) }, 'Nuova partita'),
          ),
        ],
        { w: 372, pos: 'gb' },
      );
    }
    B.bd = m.bd;
    if (B.sel >= 0 && B.bd[B.sel] === '.') B.sel = -1;
    B.who.textContent = tr(m.who || 'Tocca un pezzo, poi la casella dove portarlo. Alle regole pensate voi.');
    B.draw();
  },

  // --- macro: una sequenza di azioni su un tasto o nella barra rapida ---
  macros() {
    const n = this.g.st?.n;
    if (this.mcN !== n) {
      this.mcN = n;
      this.mc = store.get('macro:' + n, []);
    }
    return this.mc;
  },
  saveMacros() {
    store.set('macro:' + this.g.st?.n, this.mc);
  },
  macroKey(e) {
    if (e.repeat || !this.g.st) return false;
    const k = comboOf(e),
      m = this.macros().find((q) => q.key && q.key === k);
    if (!m) return false;
    this.runMacro(m);
    return true;
  },
  async runMacro(m) {
    const g = this.g,
      T = (this.mcRun = {}),
      on = () => this.mcRun === T && g.st,
      tgt = async () => {
        const t0 = performance.now();
        while (on() && !g.tgt && performance.now() - t0 < 6000) await wait(40);
        return on() && g.tgt;
      };
    for (const [k, v] of m.st) {
      if (!on()) return;
      if (k === 'pause') {
        await wait(Math.max(50, Math.min(20000, +v || 500)));
        continue;
      }
      if (g.tgt && ['spell', 'skill', 'item'].includes(k)) g.cancelTarget();
      switch (k) {
        case 'spell':
          if (SPELLS[v]) g.castSpell(v);
          break;
        case 'skill':
          g.send({ t: 'skill', k: v });
          break;
        case 'item':
          g.send({ t: 'usetype', i: v });
          break;
        case 'say':
          if (v) g.send({ t: 'say', x: String(v).slice(0, 160) });
          break;
        case 'self':
          if (await tgt()) g.answer({ mob: g.meId });
          break;
        case 'last':
          if (await tgt()) {
            if (g.last.tgt) g.answer(g.last.tgt);
            else return g.sys('Non hai ancora un ultimo bersaglio.');
          }
          break;
        case 'near':
          this.act('attack');
          break;
        case 'again':
          if (g.last.atk) g.send({ t: 'atk', id: g.last.atk });
          break;
        case 'stow':
          g.send({ t: 'stow' });
          break;
        case 'mv1':
          this.useMove(0);
          break;
        case 'mv2':
          this.useMove(1);
          break;
        case 'war':
          g.war(!g.st.war);
          break;
        case 'lastobj':
          this.act('again');
          break;
        case 'lastspell':
          this.act('spell');
          break;
        case 'handy':
          g.handy();
          break;
        case 'loot':
          this.act('loot');
          break;
        case 'win':
          this.act(WINS.find((q) => q[0] === v)?.[2] || 'paper');
          break;
        default:
      }
      await wait(60);
    }
  },
  macroWin() {
    const L = this.macros(),
      g = this.g;
    this.win(
      'mac',
      'Macro',
      [
        h(
          'p',
          { class: 'hint' },
          'Una macro esegue più azioni in fila con un tasto solo. Si può anche trascinare nella barra rapida.',
        ),
        h(
          'div',
          { class: 'glist' },
          L.length
            ? L.map((m) => {
                const nm = h(
                  'div',
                  { class: 'mcn' },
                  h('b', {}, raw(m.n)),
                  h('small', {}, `${KN(m.key)}, ${m.st.length} ${tr(m.st.length === 1 ? 'azione' : 'azioni')}`),
                );
                this.dragHot(nm, { k: 'macro', id: m.id, n: m.n });
                return h(
                  'div',
                  { class: 'gr' },
                  nm,
                  h(
                    'div',
                    { class: 'grb' },
                    h('button', { onclick: () => this.runMacro(m) }, 'Prova'),
                    h('button', { onclick: () => this.macroEdit(m) }, 'Modifica'),
                    h(
                      'button',
                      {
                        onclick: () => {
                          L.splice(L.indexOf(m), 1);
                          this.saveMacros();
                          this.hotD.forEach((d, i) => {
                            if (d?.k === 'macro' && d.id === m.id) this.setHot(i, null);
                          });
                          this.macroWin();
                        },
                      },
                      'Elimina',
                    ),
                  ),
                );
              })
            : h('p', { class: 'hint' }, 'Non hai ancora macro.'),
        ),
        h(
          'div',
          { class: 'btns' },
          h(
            'button',
            {
              class: 'pri',
              onclick: () => {
                if (L.length >= 40) return g.sys('Hai già quaranta macro.');
                this.macroEdit({ id: Date.now(), n: tr(`Macro ${L.length + 1}`), key: '', st: [] }, 1);
              },
            },
            'Nuova macro',
          ),
          h(
            'button',
            {
              onclick: () => {
                for (const q of EXAMPLES)
                  if (!L.some((m) => m.n === tr(q.n)))
                    L.push({ ...JSON.parse(JSON.stringify(q)), n: tr(q.n), id: Date.now() + L.length });
                this.saveMacros();
                this.macroWin();
              },
            },
            'Aggiungi gli esempi',
          ),
        ),
      ],
      { w: 430, keep: 1, quiet: this.wins.has('mac') },
    );
  },
  macroEdit(m0, isNew) {
    const m = JSON.parse(JSON.stringify(m0)),
      g = this.g,
      box = h('div', { class: 'mcs' }),
      carried = () => {
        const S = new Set();
        for (const q of g.me?.q || []) S.add(q[1]);
        for (const c of this.conts.values()) if (!c.out) for (const it of c.items.values()) S.add(it.i);
        for (const d of this.hotD) if (d?.k === 'item') S.add(d.i);
        for (const [k, v] of m.st) if (k === 'item' && v) S.add(v);
        return [...S]
          .filter((t) => ITEMS[t] && t !== 'pack' && (ITEMS[t].u || ITEMS[t].ly || ITEMS[t].wp))
          .sort((a, b) => tr(ITEMS[a].n).localeCompare(tr(ITEMS[b].n)));
      };
    const sel = (list, v, f) =>
        h(
          'select',
          { onchange: (e) => f(e.target.value) },
          list.map(([a, b]) => h('option', { value: a, selected: a === v }, b)),
        ),
      arg = (s) => {
        const t = CMDS[s[0]]?.[1];
        if (t === 'spell')
          return sel(
            SPELL_IDS.map((k) => [k, SPELLS[k].n]),
            s[1],
            (v) => (s[1] = v),
          );
        if (t === 'skill')
          return sel(
            SKILL_IDS.filter((k) => SKILLS[k].use).map((k) => [k, SKILLS[k].name]),
            s[1],
            (v) => (s[1] = v),
          );
        if (t === 'item')
          return sel(
            carried().map((k) => [k, ITEMS[k].n]),
            s[1],
            (v) => (s[1] = v),
          );
        if (t === 'win') return sel(WINS, s[1], (v) => (s[1] = v));
        if (t === 'num' || t === 'text')
          return h('input', {
            type: t === 'num' ? 'number' : 'text',
            value: s[1] ?? '',
            maxLength: 160,
            min: 50,
            max: 20000,
            step: 50,
            onkeydown: (e) => e.stopPropagation(),
            oninput: (e) => (s[1] = e.target.value),
          });
        return h('span');
      };
    const def = (k) => ({ spell: 'heal', skill: 'hiding', item: carried()[0], win: 'I', pause: 500, say: '' })[k],
      draw = () => {
        box.replaceChildren(
          ...m.st.map((s, i) =>
            h(
              'div',
              { class: 'mcr' },
              h('em', {}, i + 1),
              sel(
                Object.entries(CMDS).map(([k, v]) => [k, v[0]]),
                s[0],
                (v) => {
                  m.st[i] = [v, def(v)];
                  draw();
                },
              ),
              arg(s),
              h(
                'button',
                {
                  title: 'Sposta su',
                  disabled: !i,
                  onclick: () => {
                    m.st.splice(i - 1, 0, ...m.st.splice(i, 1));
                    draw();
                  },
                },
                '↑',
              ),
              h(
                'button',
                {
                  title: 'Togli',
                  onclick: () => {
                    m.st.splice(i, 1);
                    draw();
                  },
                },
                '×',
              ),
            ),
          ),
        );
        if (!m.st.length) box.append(h('p', { class: 'hint' }, 'Aggiungi la prima azione.'));
      };
    const key = h('button', { class: 'mck' }, KN(m.key));
    let cap = false;
    const stop = () => {
        cap = false;
        key.classList.remove('on');
        key.textContent = KN(m.key);
        window.removeEventListener('keydown', grab, true);
      },
      grab = (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (/^(Shift|Control|Alt|Meta)/.test(e.code)) return;
        if (e.code === 'Escape') {
          m.key = '';
          return stop();
        }
        if ((RES.test(e.code) || /^(up|down|left|right|slow|war)$/.test(actionOf(e.code))) && !e.ctrlKey && !e.altKey) {
          key.textContent = tr('tasto riservato, provane un altro');
          return;
        }
        m.key = comboOf(e);
        stop();
      };
    key.addEventListener('click', () => {
      if (cap) return stop();
      cap = true;
      key.classList.add('on');
      key.textContent = tr('premi un tasto (Esc: nessuno)');
      window.addEventListener('keydown', grab, true);
    });
    const nm = h('input', {
      value: m.n,
      maxLength: 24,
      onkeydown: (e) => e.stopPropagation(),
      oninput: (e) => (m.n = e.target.value),
    });
    draw();
    this.win(
      'macE',
      isNew ? 'Nuova macro' : 'Modifica macro',
      [
        h(
          'div',
          { class: 'two' },
          h('label', { class: 'fld' }, h('span', {}, 'Nome'), nm),
          h('div', { class: 'fld' }, h('span', {}, 'Tasto'), key),
        ),
        box,
        h(
          'div',
          { class: 'btns' },
          h(
            'button',
            {
              onclick: () => {
                if (m.st.length < 24) {
                  m.st.push(['spell', def('spell')]);
                  draw();
                  box.scrollTop = 1e6;
                }
              },
            },
            'Aggiungi azione',
          ),
        ),
        h(
          'div',
          { class: 'btns' },
          h(
            'button',
            {
              class: 'pri',
              onclick: () => {
                m.n = (m.n || '').trim() || 'Macro';
                const L = this.macros(),
                  i = L.findIndex((q) => q.id === m.id);
                for (const q of L) if (q.id !== m.id && m.key && q.key === m.key) q.key = '';
                if (i < 0) L.push(m);
                else L[i] = m;
                this.saveMacros();
                this.hotD.forEach((d, j) => {
                  if (d?.k === 'macro' && d.id === m.id) this.setHot(j, { k: 'macro', id: m.id, n: m.n });
                });
                this.close('macE');
                this.macroWin();
              },
            },
            'Salva',
          ),
          h('button', { onclick: () => this.close('macE') }, 'Annulla'),
        ),
      ],
      { w: 460, onclose: stop },
    );
  },
};
const EXAMPLES = [
  { n: 'Cura te stesso', key: '', st: [['spell', 'gheal'], ['self']] },
  { n: 'Garza su di te', key: '', st: [['item', 'medikit'], ['self']] },
  { n: 'Colpo sull’ultimo', key: '', st: [['spell', 'ebolt'], ['last']] },
];
