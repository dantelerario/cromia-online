// Le professioni di partenza: caratteristiche, abilità e testo della scelta. Il resto (dotazione, barra, guida) segue dalle abilità.
export const PROFS = {
  samurai: {
    n: 'Samurai',
    str: 35,
    dex: 20,
    int: 10,
    s: { swords: 45, tactics: 40, healing: 15 },
    d: 'Lame, tattica e bende. Il modo più diretto di sopravvivere.',
    show: ['rh', 'cutlass', 0x9aa4b8],
  },
  netrunner: {
    n: 'Netrunner',
    str: 25,
    dex: 10,
    int: 30,
    s: { hacking: 50, meditation: 30, evalint: 20 },
    d: 'Lancia programmi dal cyberdeck: patch, plasma, trappole e portali.',
    show: ['rh', 'deck', 0x40f0ff],
  },
  pistolero: {
    n: 'Pistolero',
    str: 25,
    dex: 30,
    int: 10,
    s: { guns: 50, tactics: 40, healing: 10 },
    d: 'Colpisce da lontano, ma le munizioni costano.',
    show: ['rh', 'mpistol', 0x9aa4b8],
  },
  tecnico: {
    n: 'Tecnico',
    str: 40,
    dex: 15,
    int: 10,
    s: { mining: 40, smith: 40, tinker: 20 },
    d: 'Recupera rottami, li fonde e fabbrica armi e corazze. In combattimento è fragile.',
    show: ['rh', 'smithhammer', 0x9aa4b8],
  },
  synther: {
    n: 'Synther',
    str: 25,
    dex: 15,
    int: 25,
    s: { music: 40, provoke: 35, peace: 25 },
    d: 'Con la keytar mette i nemici uno contro l’altro, e in piazza raccoglie mance.',
  },
  dronista: {
    n: 'Dronista',
    str: 30,
    dex: 10,
    int: 25,
    s: { taming: 45, lore: 35, vet: 20 },
    d: 'Riprogramma droni e creature, li fa combattere o li rivende.',
  },
  ombra: {
    n: 'Ombra',
    str: 25,
    dex: 30,
    int: 10,
    s: { hiding: 35, stealing: 35, lockpick: 30 },
    d: 'Si nasconde, ruba, scassina. Le guardie non apprezzano.',
  },
  libero: {
    n: 'Personalizzato',
    str: 25,
    dex: 20,
    int: 20,
    s: { swords: 40, tactics: 30, healing: 30 },
    d: 'Scegli tu tre abilità e le caratteristiche.',
  },
};
// a quale mestiere somiglia un personaggio, dalle abilità che ha: serve a chi se le è scelte da solo
const FAMILY = {
  netrunner: ['hacking'],
  pistolero: ['guns'],
  tecnico: ['mining', 'smith', 'tinker', 'tailor', 'carpentry', 'alchemy', 'gunsmith'],
  synther: ['music'],
  dronista: ['taming'],
  ombra: ['hiding', 'lockpick', 'stealing'],
  samurai: ['swords', 'maces', 'fencing', 'wrestling'],
};
export function profOf(skills) {
  let best = 'samurai',
    top = 0;
  for (const k in FAMILY) {
    const v = Math.max(...FAMILY[k].map((q) => skills[q] || 0));
    if (v > top) {
      top = v;
      best = k;
    }
  }
  return best;
}

// Barra rapida già pronta: prima i programmi, poi le abilità che si attivano, gli attrezzi e infine cure e scorte.
const SPELLS = ['arrow', 'harm', 'fireball', 'heal', 'cure', 'reactive', 'weaken', 'clumsy'],
  TOOLS = [
    'keytar',
    'drumpad',
    'pickaxe',
    'hatchet',
    'smithhammer',
    'tinkertools',
    'sewkit',
    'nailgun',
    'mortar',
    'gunkit',
    'writer',
    'skillet',
    'rod',
    'lockpick',
  ],
  STOCK = ['kryss', 'medikit', 'ration', 'torch'],
  // utili ma non in una barra: si usano di rado, o passano da un attrezzo che c'è già
  LESS = new Set(['inscribe', 'camping', 'carto', 'armslore', 'itemid', 'herding']);
// has(oggetto) dice se lo possiede, knows(programma) se è installato, use(abilità) se si attiva
export function starterBar(skills, has, knows, use) {
  const act = Object.keys(skills)
    .filter((k) => skills[k] >= 15 && use(k) && !LESS.has(k))
    .sort((a, b) => skills[b] - skills[a]);
  const bar = [
    ...SPELLS.filter(knows).map((id) => ({ k: 'spell', id })),
    ...act.map((id) => ({ k: 'skill', id })),
    ...[...TOOLS, ...STOCK].filter(has).map((i) => ({ k: 'item', i })),
  ].slice(0, 10);
  return bar.length ? [...bar, ...Array(10 - bar.length).fill(null)] : null;
}
