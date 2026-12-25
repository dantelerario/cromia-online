// Dati di territori e arena: antenne contese, avversari simulati, premi. Le regole stanno in engine/turf.js ed engine/arena.js.

// Antenne: k resta nei salvataggi. city: attorno a quale città sorge; own: la fazione che la tiene se nessuno la prende.
export const TURFS = [
  { k: 'ago', n: 'Ago di Cromia', city: 0, own: 'order' },
  { k: 'faro', n: 'Faro dei Cavi', city: 1, own: 'order' },
  { k: 'venti', n: 'Ripetitore Ventisette', city: 2, own: 'chaos' },
  { k: 'sordo', n: 'Traliccio Sordo', city: 3, own: 'chaos' },
  { k: 'muta', n: 'Torre Muta', city: 6, own: 'chaos' },
  { k: 'vetro', n: 'Orecchio di Vetro', city: 8, own: 'order' },
];
// colori delle gilde sulla mappa, scelti dal numero della gilda
export const GUILD_HUES = [0x5affc0, 0xffe14d, 0xff9a3c, 0xb48aff, 0x7dff5a, 0xff7ae0, 0x8ad0ff, 0xffb8a0];

// Scala dei simulacri: [creatura, nome, vita moltiplicata, premio della prima vittoria]
export const LADDER = [
  ['skeleton', 'Ferrovecchio', 1, 150],
  ['thug', 'Fiato Corto', 0.8, 250],
  ['runner', 'Riga di Codice', 1.2, 400],
  ['gunner', 'Miralunga', 1, 600],
  ['orccap', 'Il Capotreno', 1.1, 900],
  ['runnerlord', 'La Prof', 1.4, 1300],
  ['predator', 'Seta', 1.05, 1800],
  ['sentinel', 'Portinaio', 0.65, 2600],
];
export const SEASON_PAY = [5000, 2500, 1000];
export const MONTHS = [
  'gennaio',
  'febbraio',
  'marzo',
  'aprile',
  'maggio',
  'giugno',
  'luglio',
  'agosto',
  'settembre',
  'ottobre',
  'novembre',
  'dicembre',
];
