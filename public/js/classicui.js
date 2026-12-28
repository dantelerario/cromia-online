// Comodità del client classico: mosse speciali, barra degli effetti, contenitori a griglia, registro a schede, riquadro delle infestazioni.
import { ITEMS, SETS } from '../shared/items.js';
import { MOVES, WMOVES, MOVE_REQ } from '../shared/moves.js';
import { store } from './store.js';
import { h, icon } from './ui.js';
import { keyOf } from './keys.js';
import { tr } from '../shared/lang.js';

const hx = (c) => '#' + c.toString(16).padStart(6, '0'),
  G = '#5affc0',
  B = '#ff6a86',
  N = '#8ad0ff',
  Y = '#ffe14d',
  P = '#c8a0ff';
// effetti: sigla, nome, colore, cosa fa
const FX = {
  'str+': ['FOR', 'Potenziamento: Forza', G, 'Forza aumentata.'],
  'dex+': ['DES', 'Riflessi: Destrezza', G, 'Destrezza aumentata.'],
  'int+': ['INT', 'Mente: Intelligenza', G, 'Intelligenza aumentata.'],
  bless: ['SOV', 'Sovraccarico', G, 'Tutte le caratteristiche aumentate.'],
  pot: ['STI', 'Stimolante', G, 'Una caratteristica aumentata.'],
  poly: ['OLO', 'Guscio olografico', P, 'Hai l’aspetto e il fisico di qualcos’altro.'],
  'str-': ['FOR', 'Disattivazione', B, 'Forza ridotta.'],
  'dex-': ['DES', 'Latenza', B, 'Destrezza ridotta.'],
  'int-': ['INT', 'Memoria corrotta', B, 'Intelligenza ridotta.'],
  curse: ['MAL', 'Malware', B, 'Tutte le caratteristiche ridotte.'],
  conc: ['COM', 'Sovraccarico sensoriale', B, 'Intelligenza dimezzata.'],
  reactive: ['REA', 'Scudo reattivo', N, 'Assorbe parte dei colpi in mischia e li restituisce.'],
  protect: [
    'SCH',
    'Schermatura',
    N,
    'I colpi interrompono meno i tuoi programmi, che però compilano più piano. Un po’ di corazza in più.',
  ],
  reflect: ['CTR', 'Contromisure', N, 'Il prossimo programma ostile torna al mittente.'],
  night: ['IR', 'Ottiche a infrarossi', Y, 'Vedi al buio.'],
  hidden: ['INV', 'Invisibile', P, 'Nessuno ti vede finché non fai qualcosa.'],
  med: ['RIC', 'Ricarica Neurale', N, 'La banda torna in fretta finché resti fermo.'],
  poison: ['TOX', 'Avvelenato', '#7dff5a', 'Perdi vita. Un antidoto, un programma o una benda esperta la fermano.'],
  para: ['BLO', 'Bloccato', Y, 'Non puoi muoverti né agire.'],
  bled: ['EMO', 'Emorragia', B, 'Perdi vita finché non ti fasci.'],
  mort: ['MOR', 'Ferita mortale', B, 'Nessuna cura funziona.'],
  noarm: ['DIS', 'Disarmato', B, 'Non puoi ancora impugnare un’arma.'],
  gold: [
    'ORO',
    'Ora d’oro',
    Y,
    'Per la prima ora di gioco del giorno le abilità crescono una volta e mezza più in fretta.',
  ],
  yg: ['NOV', 'Protezione dei novizi', G, 'Clicca per i dettagli o per rinunciare.'],
};
const clock = (ms) => {
  const s = Math.ceil(ms / 1000);
  return s > 5400 ? `${Math.round(s / 3600)}h` : s > 99 ? `${Math.ceil(s / 60)}m` : `${s}`;
};

export const CLASSIC = {
  buildClassic() {
    this.mvEl = h('div', { class: 'mvs' });
    this.warEl.after(this.mvEl);
    this.bfEl = h('div', { class: 'buffs' });
    this.root.append(this.bfEl);
    this.bfL = [];
    this.swEl = h('div', { class: 'swbox' });
    this.tfEl = h('div', { class: 'swbox tfbox' });
    this.duEl = h('div', { class: 'swbox dubox' });
    this.root.append(this.swEl, this.tfEl, this.duEl);
    const T = [
        ['', 'Tutto'],
        ['v', 'Voci'],
        ['s', 'Sistema'],
      ],
      tab = store.get('registro', '');
    this.logTabs = h(
      'div',
      { class: 'ltabs' },
      T.map(([k, n]) =>
        h(
          'button',
          {
            class: k === tab ? 'on' : '',
            onclick: (e) => {
              e.currentTarget.blur();
              store.set('registro', k);
              this.logEl.dataset.f = k;
              [...this.logTabs.children].forEach((b, i) => b.classList.toggle('on', T[i][0] === k));
              this.logEl.scrollTop = 1e9;
            },
          },
          n,
        ),
      ),
    );
    this.logEl.dataset.f = tab;
    this.logEl.before(this.logTabs);
  },
  // --- mosse speciali: due pulsanti accanto a pace e guerra ---
  moveBtns(L) {
    const k = JSON.stringify(L || 0);
    if (k === this.mvK) return;
    this.mvK = k;
    this.mvL = L;
    this.mvEl.replaceChildren(
      ...(L || []).map(([id, c, st], i) => {
        const V = MOVES[id],
          e = h(
            'button',
            {
              class: `mv${st === 2 ? ' on' : st ? '' : ' no'}`,
              style: `--c:${hx(V.c)}`,
              'aria-label': V.n,
              onclick: (ev) => {
                ev.currentTarget.blur();
                this.useMove(i);
              },
            },
            h('kbd', {}, keyOf(`mv${i}`)),
            h('b', {}, V.s),
            h('em', {}, c),
          );
        this.tipOn(
          e,
          `${V.n}\n${V.d}\n${c} di banda quando va a segno${st ? '' : `\nServono ${MOVE_REQ[i]} con l’arma e in Tattica`}`,
        );
        return e;
      }),
    );
  },
  useMove(i) {
    if (this.mvL?.[i]) {
      this.sfx('ui_click');
      this.g.send({ t: 'mv', i });
    }
  },
  // --- barra degli effetti ---
  buffs(L) {
    const n = performance.now();
    this.bfL = (L || []).filter((q) => FX[q[0]]).map((q) => ({ k: q[0], end: q[1] ? n + q[1] : 0, v: q[2] }));
    const k = this.bfL.map((q) => q.k + (q.v ?? '')).join();
    if (k !== this.bfK) {
      this.bfK = k;
      this.bfEl.replaceChildren(
        ...this.bfL.map((q) => {
          const F = FX[q.k],
            e = h(
              'button',
              {
                class: 'bf',
                style: `--c:${F[2]}`,
                'aria-label': F[1],
                onclick: (ev) => {
                  ev.currentTarget.blur();
                  if (q.k === 'yg') this.g.send({ t: 'buff', k: q.k });
                },
              },
              h('b', {}, F[0]),
              h('i', {}, ''),
            );
          this.tipOn(e, () => {
            const o = this.bfL.find((z) => z.k === q.k);
            return `${F[1]}${o?.v ? ` ${o.v}` : ''}\n${F[3]}${o?.end ? `\nAncora ${clock(Math.max(0, o.end - performance.now()))}${o.end - performance.now() > 99000 ? '' : ' secondi'}` : ''}`;
          });
          return e;
        }),
      );
    }
    this.buffTick();
    if (!this.bfT)
      this.bfT = setInterval(() => {
        if (!this.root.isConnected || !this.bfEl.isConnected) {
          clearInterval(this.bfT);
          this.bfT = 0;
          return;
        }
        this.buffTick();
      }, 500);
  },
  buffTick() {
    const n = performance.now();
    this.bfL.forEach((q, i) => {
      const e = this.bfEl.children[i];
      if (!e) return;
      const l = q.end - n,
        t = q.end ? clock(Math.max(0, l)) : q.v ? String(q.v) : '';
      if (e.lastChild.textContent !== t) e.lastChild.textContent = t;
      e.classList.toggle('end', !!q.end && l < 5000);
    });
  },
  // --- infestazione in corso ---
  swBox(s) {
    if (!s) {
      this.swEl.classList.remove('on');
      return;
    }
    const c = hx(s.c),
      boss = s.lv > 3;
    this.swEl.style.setProperty('--c', c);
    this.swEl.classList.add('on');
    this.swEl.replaceChildren(
      h('b', {}, boss ? s.bn : s.n),
      h(
        'div',
        { class: 'pips' },
        [0, 1, 2, 3].map((i) => h('i', { class: i < s.lv ? 'f' : i === s.lv ? 'c' : '' })),
      ),
      h(
        'div',
        { class: 'swbar' },
        h('i', { style: `width:${boss ? (s.boss ?? 100) : Math.min(100, (s.have / Math.max(1, s.need)) * 100)}%` }),
      ),
      h('span', {}, boss ? `Vita ${s.boss ?? 100}%` : `Ondata ${s.lv + 1}: ${s.have} di ${s.need}`),
    );
  },
  // antenna contesa: chi la tiene, che cosa fare, quanto manca a chi la sta prendendo
  turfBox(s) {
    this.tfEl.classList.toggle('on', !!s);
    if (!s) return;
    this.tfEl.style.setProperty('--c', hx(s.c));
    this.tfEl.classList.toggle('hot', !!s.hot);
    this.tfEl.replaceChildren(
      h('b', {}, s.n),
      h('small', {}, s.own),
      s.p ? h('div', { class: 'swbar' }, h('i', { style: `width:${s.p}%;background:${hx(s.pc)}` })) : '',
      h('span', {}, s.x),
    );
  },
  // incontro in arena: i due nomi, le due vite, il tempo
  duelBox(s) {
    this.duEl.classList.toggle('on', !!s);
    if (!s) return;
    const side = ([n, v], c) =>
      h('div', { class: c }, h('b', {}, n), h('div', { class: 'swbar' }, h('i', { style: `width:${v}%` })));
    this.duEl.replaceChildren(
      side(s.a, 'l'),
      h(
        'strong',
        {},
        s.st === 'count'
          ? s.left || ''
          : s.st === 'end'
            ? '—'
            : `${Math.floor(s.left / 60)}:${String(s.left % 60).padStart(2, '0')}`,
      ),
      side(s.b, 'r'),
    );
  },
  // --- contenitori a griglia, con ricerca ---
  gridKey(c) {
    return c.id === this.pk ? 'grigliaZaino' : 'grigliaAltri';
  },
  gridBar(c) {
    const b = h(
        'button',
        {
          class: 'gsw',
          title: 'Passa da oggetti sparsi a griglia ordinata',
          onclick: (e) => {
            e.currentTarget.blur();
            const k = this.gridKey(c);
            store.set(k, !store.get(k, false));
            c.flt = '';
            this.fillCont(c);
          },
        },
        'Griglia',
      ),
      q = h('input', {
        class: 'srch',
        placeholder: 'Cerca',
        'aria-label': 'Cerca negli oggetti',
        oninput: () => {
          c.flt = q.value.trim().toLowerCase();
          this.gridFilter(c);
        },
        onkeydown: (e) => {
          e.stopPropagation();
          if (e.key === 'Escape') {
            q.value = '';
            c.flt = '';
            this.gridFilter(c);
            q.blur();
          }
        },
      });
    c.gb = b;
    c.gq = q;
    return h('div', { class: 'gbar' }, b, q);
  },
  gridOn(c) {
    return !!c.gb && store.get(this.gridKey(c), false);
  },
  // ordine: indossabili, consumabili, materiali; poi per nome
  gridSort(L) {
    const K = (i) => {
      const T = ITEMS[i.i];
      return i.i === 'credit' ? 0 : T.cont ? 1 : T.wp ? 2 : T.ar || T.shield ? 3 : T.ly ? 4 : T.pot ? 5 : T.u ? 6 : 7;
    };
    return L.sort((a, b) => K(a) - K(b) || tr(a.nm || '').localeCompare(tr(b.nm || '')) || a.id - b.id);
  },
  gridFilter(c) {
    for (const e of c.area.children) {
      const it = c.items.get(+e.dataset.id);
      e.classList.toggle('dim', !!c.flt && !`${tr(it?.nm)} ${tr(ITEMS[it?.i]?.n)}`.toLowerCase().includes(c.flt));
    }
  },
  // --- suggerimenti: numeri dell'arma, mosse, pregi delle corazze ---
  tipText(it) {
    const T = ITEMS[it.i];
    let x = it.nm || T.n;
    if (T.wp) {
      const W = T.wp,
        r = W.pen ? `, ignora il ${Math.round(W.pen * 100)}% della corazza` : '',
        m = WMOVES[it.i];
      x += `\nDanno ${W.min}–${W.max}, velocità ${W.spd}${W.range > 1 ? `, gittata ${W.range}` : ''}${W.aim ? `, mira +${W.aim}` : ''}${r}`;
      if (m) x += `\nMosse: ${m.map((k) => MOVES[k].n).join(', ')}`;
    }
    if (T.ar) {
      x += `\nProtezione ${T.ar.val}${T.ar.dex ? `, Destrezza ${T.ar.dex}` : ''}`;
      const S = SETS[T.ar.set];
      if (S) x += `\n${S.k || 4} pezzi in ${S.n}: ${S.d}`;
    }
    return x;
  },
};
void icon;
