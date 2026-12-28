// Tasti: ogni azione ha un nome e un tasto di partenza; quelli cambiati da Opzioni restano nel browser.
import { store } from './store.js';
import { tr } from '../shared/lang.js';

// id, nome, tasto, gruppo
export const ACTIONS = [
  ['up', 'Verso l’alto', 'KeyW', 'Muoversi'],
  ['down', 'Verso il basso', 'KeyS', 'Muoversi'],
  ['left', 'Verso sinistra', 'KeyA', 'Muoversi'],
  ['right', 'Verso destra', 'KeyD', 'Muoversi'],
  ['slow', 'Cammina piano (tenuto)', 'ShiftLeft', 'Muoversi'],
  ['follow', 'Segui chi è sotto il cursore', 'KeyF', 'Muoversi'],
  ['war', 'Pace o guerra', 'Tab', 'Combattere'],
  ['attack', 'Attacca il nemico più vicino', 'Space', 'Combattere'],
  ['mv0', 'Prima mossa speciale', 'Comma', 'Combattere'],
  ['mv1', 'Seconda mossa speciale', 'Period', 'Combattere'],
  ['bandage', 'Usa una benda', 'KeyX', 'Combattere'],
  ['self', 'Bersaglio: te stesso', 'KeyQ', 'Combattere'],
  ['last', 'Bersaglio: l’ultimo', 'KeyT', 'Combattere'],
  ['spell', 'Ripeti l’ultimo programma', 'KeyR', 'Combattere'],
  ['cry', 'Grida «guardie!»', 'Semicolon', 'Combattere'],
  ['handy', 'Usa ciò che hai vicino', 'KeyV', 'Interagire'],
  ['loot', 'Prendi tutto dal contenitore', 'KeyZ', 'Interagire'],
  ['again', 'Ripeti l’ultimo oggetto', 'KeyE', 'Interagire'],
  ['party', 'Gruppo', 'KeyG', 'Interagire'],
  ['cont', 'Contatti e messaggi', 'BracketLeft', 'Interagire'],
  ['vcall', 'Chiama il tuo mezzo', 'KeyU', 'Interagire'],
  ['horn', 'Clacson', 'KeyC', 'Interagire'],
  ['radio', 'Autoradio', 'KeyY', 'Interagire'],
  ['paper', 'Personaggio', 'KeyP', 'Finestre'],
  ['pack', 'Zaino', 'KeyI', 'Finestre'],
  ['skills', 'Abilità', 'KeyK', 'Finestre'],
  ['deck', 'Cyberdeck', 'KeyL', 'Finestre'],
  ['map', 'Mappa', 'KeyM', 'Finestre'],
  ['diary', 'Diario', 'KeyN', 'Finestre'],
  ['opt', 'Opzioni', 'KeyO', 'Finestre'],
  ['help', 'Guida', 'KeyH', 'Finestre'],
  ['log', 'Registro grande', 'KeyJ', 'Finestre'],
  ['perf', 'Prestazioni', 'Backquote', 'Finestre'],
  ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 0].map((n, i) => [`hot${i}`, `Casella ${n}`, `Digit${n}`, 'Barra rapida']),
];
// tasti che non si cambiano: le frecce per muoversi, B per lo zaino, F1–F10 per la barra
const FIXED = {
  ArrowUp: 'up',
  ArrowDown: 'down',
  ArrowLeft: 'left',
  ArrowRight: 'right',
  KeyB: 'pack',
  ShiftRight: 'slow',
};
for (let i = 0; i < 10; i++) FIXED[`F${i + 1}`] = `hot${i}`;
// servono al gioco o al browser: non si possono assegnare
const RESERVED = /^(Escape|Enter|NumpadEnter|Alt|Control|Meta|OS|ContextMenu|CapsLock|F1[0-9]$|F[1-9]$|Arrow)/;

let own = store.get('tasti', {}),
  byCode = new Map();
const build = () => {
  byCode = new Map(Object.entries(FIXED));
  for (const [id, , code] of ACTIONS) {
    const c = id in own ? own[id] : code;
    if (c) byCode.set(c, id);
  }
};
build();
export const codeOf = (id) => (id in own ? own[id] : ACTIONS.find((a) => a[0] === id)?.[2]) || '';
export const actionOf = (code) => byCode.get(code) || null;
export const isChanged = () => Object.keys(own).length > 0;
export function resetKeys() {
  own = {};
  store.set('tasti', own);
  build();
}
// Assegna un tasto. Se era di un'altra azione, quella resta senza: si restituisce chi l'ha perso, o un errore.
export function bind(id, code) {
  if (RESERVED.test(code)) return { err: `${keyName(code)} è riservato: scegline un altro.` };
  const old = ACTIONS.find((a) => a[0] !== id && codeOf(a[0]) === code);
  if (old) own[old[0]] = '';
  own[id] = code;
  for (const [k, , c] of ACTIONS) if (own[k] === c) delete own[k];
  store.set('tasti', own);
  build();
  return { lost: old?.[1] };
}

const NAMES = {
  Space: 'Spazio',
  Tab: 'Tab',
  Comma: ',',
  Period: '.',
  Backquote: 'A sinistra dell’1',
  BracketLeft: 'A destra della P',
  Semicolon: 'A destra della L',
  ShiftLeft: 'Maiusc',
  ShiftRight: 'Maiusc destro',
  Backspace: 'Backspace',
  Delete: 'Canc',
  Insert: 'Ins',
  Home: 'Inizio',
  End: 'Fine',
  PageUp: 'Pag su',
  PageDown: 'Pag giù',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  Escape: 'Esc',
  Enter: 'Invio',
};
// la disposizione vera della tastiera, quando il browser la dice: su una francese KeyW è la Z
let layout = null;
navigator.keyboard?.getLayoutMap?.().then(
  (m) => (layout = m),
  () => {},
);
export function keyName(code) {
  if (!code) return '—';
  if (NAMES[code]) return tr(NAMES[code]);
  const l = layout?.get(code);
  if (l) return l.toUpperCase();
  return code.replace(/^(Key|Digit)/, '').replace(/^Numpad/, 'Num ');
}
export const keyOf = (id) => keyName(codeOf(id));
export const touch = () => matchMedia('(pointer: coarse)').matches;
