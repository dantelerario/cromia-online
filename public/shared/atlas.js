// Atlante: tipi di terreno, elementi fissi, città, sotterranei, strade e regioni. Solo dati, nessuna dipendenza.

// --- Terreni ---------------------------------------------------------------------------------------
export const G = {
  VOID: 0, ASPHALT: 1, LINE_V: 2, LINE_H: 3, SIDEWALK: 4, CONCRETE: 5, WASTE: 6, GRASS: 7, ASH: 8, SWAMP: 9, WATER: 10, ROCK: 11,
  FL_METAL: 12, FL_TILE: 13, FL_WOOD: 14, FL_CARPET: 15, D_GRATE: 16, D_CONC: 17, D_HEX: 18, D_FLESH: 19, COOLANT: 20, SAND: 21, PLAZA: 22, BRIDGE: 23, JUNK: 24,
  SNOW: 25, SHALLOW: 26, DEEP: 27, DESERT: 28, FOREST: 29, SALT: 30, TUNDRA: 31, JUNGLE: 32,
};
export const GBLOCK = new Uint8Array(64);
for (const g of [G.VOID, G.WATER, G.DEEP, G.ROCK, G.COOLANT]) GBLOCK[g] = 1;
export const isWater = (g) => g === G.WATER || g === G.DEEP || g === G.SHALLOW;

// --- Elementi fissi ---------------------------------------------------------------------------------
const st = [null];
export const S = {};
const ds = (key, o = {}) => { S[key] = st.length; st.push({ key, g: key, blk: 1, ...o }); };
ds('wall', { opq: 1 }); ds('tower', { opq: 1 }); ds('dwall', { opq: 1 });
ds('boulder', { n: 'macerie', mine: 1 }); ds('treedead', { n: 'albero morto', chop: 1 }); ds('treeneon', { n: 'albero sintetico', chop: 1, lt: [3, 0xff4ad8, 0.5] });
ds('pylon', { n: 'traliccio', chop: 1, lt: [2, 0xff3a3a, 0.4] }); ds('scrap', { n: 'cumulo di rottami', mine: 1 }); ds('wreck', { n: 'carcassa d’auto', mine: 1 });
ds('streetlamp', { n: 'lampione', lt: [6, 0xffb868, 0.95] }); ds('holo', { n: 'ologramma pubblicitario', lt: [6, 0x40f0ff, 0.8] }); ds('vending', { n: 'distributore automatico', lt: [3, 0xff4a8a, 0.8], use: 'vending' });
ds('bench', { n: 'panchina', blk: 0 }); ds('dumpster', { n: 'cassonetto' }); ds('barrel', { n: 'bidone' }); ds('barrier', { n: 'transenna' });
ds('forge', { n: 'forno al plasma', lt: [5, 0xff7a2a, 1], near: 'forge', heat: 1 }); ds('anvil', { n: 'pressa da officina', near: 'anvil' }); ds('workbench', { n: 'banco da lavoro' });
ds('bankterm', { n: 'terminale bancario', lt: [3, 0xffe14d, 0.7], use: 'bank' }); ds('clinicpod', { n: 'capsula di clonazione', lt: [4, 0x5affc0, 0.9], use: 'res' });
ds('fountain', { n: 'fontana olografica', lt: [7, 0x5a8aff, 0.9] }); ds('antenna', { n: 'antenna', lt: [2, 0xff3a3a, 0.5] }); ds('crates', { n: 'casse' }); ds('server', { n: 'rack di server', lt: [2, 0x40f0ff, 0.6] });
ds('table', { n: 'tavolo' }); ds('chair', { n: 'sedia', blk: 0 }); ds('bed', { n: 'capsula letto' }); ds('plant', { n: 'pianta sintetica' }); ds('monitor', { n: 'parete di monitor', lt: [4, 0x5aa8ff, 0.8] });
ds('counter', { n: 'bancone' }); ds('shelf', { n: 'scaffale' }); ds('stove', { n: 'piastra da cucina', lt: [3, 0xff6a3a, 0.7], heat: 1 }); ds('gate', { n: 'portale quantico', blk: 0, lt: [6, 0x8a5aff, 1], use: 'gate' });
ds('stairsdown', { n: 'scala verso il basso', blk: 0 }); ds('stairsup', { n: 'scala verso l’alto', blk: 0, lt: [4, 0xa0d0ff, 0.8] }); ds('neonpole', { n: 'insegna al neon', lt: [5, 0xff3ad0, 0.9] });
ds('arcade', { n: 'cabinato arcade', lt: [3, 0xa04aff, 0.8], use: 'arcade' }); ds('jukebox', { n: 'jukebox', lt: [4, 0xff8a3a, 0.8], use: 'jukebox' }); ds('sofa', { n: 'divano' }); ds('bush', { n: 'cespuglio di fibre', blk: 0 });
ds('crystal', { n: 'cristalli di dati', lt: [4, 0x40f0ff, 0.8] }); ds('pipes', { n: 'tubature' }); ds('vat', { n: 'vasca chimica', lt: [4, 0x7dff3a, 0.8] }); ds('bounty', { n: 'terminale delle taglie', lt: [3, 0xff3a5a, 0.8], use: 'bounty' });
ds('dummy', { n: 'manichino da allenamento', use: 'dummy' }); ds('cables', { n: 'cavi', blk: 0 }); ds('bones', { n: 'resti', blk: 0 }); ds('cactus', { n: 'cactus fluorescente', lt: [2, 0x7dff5a, 0.5] }); ds('reactor', { n: 'reattore', lt: [7, 0x40ff9a, 1] });
ds('loom', { n: 'telaio automatico', use: 'loom' }); ds('target', { n: 'bersaglio da tiro', use: 'dummy' }); ds('altar', { n: 'terminale corrotto', lt: [5, 0xff2a4a, 0.9] });
// natura e luoghi del mondo esterno
ds('pine', { n: 'pino di fibra', chop: 1 }); ds('oak', { n: 'quercia sintetica', chop: 1 }); ds('palm', { n: 'palma al neon', chop: 1, lt: [2, 0xff4ad8, 0.4] }); ds('jungle', { n: 'albero rampicante', chop: 1 }); ds('birch', { n: 'betulla chiara', chop: 1 });
ds('iceshard', { n: 'lama di ghiaccio', lt: [2, 0x9ae8ff, 0.45] }); ds('snowrock', { n: 'masso innevato', mine: 1 }); ds('redrock', { n: 'roccia arenaria', mine: 1 }); ds('fern', { n: 'felce', blk: 0 }); ds('reed', { n: 'canne', blk: 0 }); ds('mushroom', { n: 'funghi luminosi', blk: 0, lt: [2, 0x5affc0, 0.5] });
ds('pad', { n: 'pedana di trasferimento', blk: 0, lt: [5, 0x40f0ff, 0.9] }); ds('campfire', { n: 'fuoco da campo', lt: [6, 0xff8a3a, 1], heat: 1 }); ds('tent', { n: 'tenda' }); ds('ruin', { n: 'muro diroccato' }); ds('solar', { n: 'pannello solare' }); ds('bigmast', { n: 'torre radio', lt: [4, 0xff3a3a, 0.7] }); ds('tomb', { n: 'lapide digitale', lt: [2, 0x40f0ff, 0.4] }); ds('billboard', { n: 'cartellone olografico', lt: [6, 0xff4ad8, 0.8] }); ds('pump', { n: 'colonnina di ricarica', use: 'pump', lt: [3, 0x7dff5a, 0.7] }); ds('turbine', { n: 'turbina eolica', lt: [3, 0xff3a3a, 0.4] });
// automobili: 4 caselle per 2. La prima casella porta il modello, le altre servono solo a occupare il posto
ds('wreckb', { n: 'carcassa d’auto', mine: 1, g: null }); ds('car', { n: 'auto parcheggiata', use: 'car', lt: [3, 0xff4ad8, 0.35] }); ds('carb', { n: 'auto parcheggiata', g: null, use: 'car' }); ds('moto', { n: 'moto da rottamare', mine: 1 });
export const STATICS = st;

// `at` è il centro; `lit` decide il carattere dei blocchi liberi: t = torri, h = case, p = parchi.
export const CITIES = [
  { id: 0, n: 'Cromia', at: [1836, 1150], kx: 7, ky: 6, guard: 1, music: 'city', floor: G.CONCRETE, lit: 'ttttph',
    needs: ['bank:w', 'clinic:w', 'smith:w', 'arms:s', 'armor:s', 'tailor:s', 'chem:s', 'hacker:w', 'provision:s', 'tinker:s', 'estate:w', 'bar:w', 'garage:w', 'carpenter:s', 'jeweler:s', 'noodle:s', 'music:s', 'guild:w', 'hotel:l', 'police:w', 'gym:l', 'arcade:w', 'home:s', 'home:s', 'home:s', 'home:s', 'home:s', 'home:s', 'noodle:s', 'bar:w', 'tailor:s', 'library:l', 'bank:w', 'clinic:s'] },
  { id: 1, n: 'Porto Ruggine', at: [742, 1212], kx: 4, ky: 3, guard: 1, music: 'port', floor: G.CONCRETE, lit: 'hhp',
    needs: ['bank:w', 'clinic:s', 'fisher:s', 'provision:s', 'smith:w', 'bar:w', 'tailor:s', 'carpenter:s', 'garage:w', 'home:s', 'home:s', 'home:s'] },
  { id: 2, n: 'Nodo Zero', at: [1790, 690], kx: 4, ky: 3, guard: 1, music: 'node', floor: G.CONCRETE, lit: 'tth',
    needs: ['bank:w', 'clinic:s', 'hacker:w', 'chem:s', 'tinker:s', 'provision:s', 'library:l', 'jeweler:s', 'noodle:s', 'tailor:s', 'home:s', 'home:s'] },
  { id: 3, n: 'Altoforno', at: [2290, 800], kx: 4, ky: 3, guard: 1, music: 'forge', floor: G.CONCRETE, lit: 'hth',
    needs: ['bank:w', 'clinic:s', 'smith:w', 'arms:s', 'armor:s', 'tinker:s', 'bar:w', 'provision:s', 'gym:l', 'garage:w', 'home:s', 'home:s'] },
  { id: 4, n: 'Covo dei Senza Nome', at: [566, 800], kx: 3, ky: 2, guard: 0, music: 'den', floor: G.WASTE, lit: 'h',
    needs: ['bank:w', 'clinic:s', 'fence:s', 'bar:w', 'arms:s', 'chem:s', 'provision:s', 'hacker:s', 'home:s'] },
  { id: 5, n: 'Kelvin', at: [1500, 372], kx: 3, ky: 3, guard: 1, music: 'frost', floor: G.CONCRETE, lit: 'hh',
    needs: ['bank:w', 'clinic:s', 'hacker:w', 'tailor:s', 'provision:s', 'bar:w', 'library:l', 'garage:w', 'home:s', 'home:s'] },
  { id: 6, n: 'Miraggio', at: [1772, 1690], kx: 4, ky: 3, guard: 1, music: 'oasis', floor: G.CONCRETE, lit: 'php',
    needs: ['bank:w', 'clinic:s', 'jeweler:s', 'arms:s', 'tinker:s', 'garage:w', 'bar:w', 'provision:s', 'chem:s', 'hotel:l', 'home:s', 'home:s'] },
  { id: 7, n: 'Laguna Neon', at: [1938, 2160], kx: 4, ky: 3, guard: 1, music: 'lagoon', floor: G.CONCRETE, lit: 'ptp',
    needs: ['bank:w', 'clinic:s', 'bar:w', 'arcade:w', 'music:s', 'noodle:s', 'fisher:s', 'tailor:s', 'provision:s', 'hotel:l', 'home:s', 'home:s'] },
  { id: 8, n: 'Boscoluce', at: [2880, 800], kx: 3, ky: 3, guard: 1, music: 'grove', floor: G.CONCRETE, lit: 'pp',
    needs: ['bank:w', 'clinic:s', 'carpenter:s', 'chem:s', 'provision:s', 'tailor:s', 'bar:w', 'garage:w', 'home:s', 'home:s'] },
  { id: 9, n: 'Isola Cobalto', at: [776, 1770], kx: 4, ky: 3, guard: 1, music: 'lagoon', floor: G.CONCRETE, lit: 'pht',
    needs: ['bank:w', 'clinic:s', 'hacker:w', 'fisher:s', 'jeweler:s', 'smith:w', 'provision:s', 'bar:w', 'estate:w', 'home:s', 'home:s'] },
  { id: 10, n: 'Passo Titanio', at: [1404, 860], kx: 3, ky: 2, guard: 1, music: 'forge', floor: G.CONCRETE, lit: 'h',
    needs: ['bank:w', 'clinic:s', 'smith:w', 'armor:s', 'tinker:s', 'bar:w', 'provision:s', 'home:s'] },
  { id: 11, n: 'Capo Tempesta', at: [2596, 1420], kx: 3, ky: 3, guard: 1, music: 'port', floor: G.CONCRETE, lit: 'hp',
    needs: ['bank:w', 'clinic:s', 'fisher:s', 'arms:s', 'provision:s', 'garage:w', 'bar:w', 'carpenter:s', 'home:s', 'home:s'] },
];
for (const c of CITIES) { c.w = c.kx * 24 + 5; c.h = c.ky * 24 + 5; c.x = c.at[0] - (c.w >> 1); c.y = c.at[1] - (c.h >> 1); c.cx = c.x + (c.w >> 1); c.cy = c.y + (c.h >> 1); }

export const BTYPES = {
  bank: { n: 'Banca Cromia', fl: G.FL_TILE, sign: 0xffe14d, st: 'glass' }, clinic: { n: 'Clinica Reboot', fl: G.FL_TILE, sign: 0x5affc0, st: 'clean' }, smith: { n: 'Officina Metallurgica', fl: G.FL_METAL, sign: 0xff7a2a, st: 'brick' },
  arms: { n: 'Armeria', fl: G.FL_METAL, sign: 0xff3a5a, st: 'panel' }, armor: { n: 'Corazze e Scudi', fl: G.FL_METAL, sign: 0x7ac8ff, st: 'panel' }, tailor: { n: 'Sartoria Trama', fl: G.FL_WOOD, sign: 0xff4ad8, st: 'panel' },
  chem: { n: 'Laboratorio Chimico', fl: G.FL_TILE, sign: 0x7dff3a, st: 'clean' }, hacker: { n: 'Emporio del Netrunner', fl: G.FL_CARPET, sign: 0x40f0ff, st: 'glass' }, provision: { n: 'Forniture Generali', fl: G.FL_WOOD, sign: 0xffb03a, st: 'brick' },
  tinker: { n: 'Riparazioni Elettroniche', fl: G.FL_METAL, sign: 0x3ac8e0, st: 'panel' }, estate: { n: 'Agenzia Immobiliare Orizzonte', fl: G.FL_CARPET, sign: 0x40f0ff, st: 'glass' }, bar: { n: 'Bar Frequenza', fl: G.FL_WOOD, sign: 0xff3ad0, st: 'brick' },
  garage: { n: 'Garage Droni', fl: G.FL_METAL, sign: 0xffb03a, st: 'panel' }, carpenter: { n: 'Assemblaggi e Arredi', fl: G.FL_WOOD, sign: 0xe0a03a, st: 'brick' }, jeweler: { n: 'Cristalli e Gioielli', fl: G.FL_CARPET, sign: 0x8a7aff, st: 'glass' },
  noodle: { n: 'Noodles 24 Ore', fl: G.FL_TILE, sign: 0xff5a3a, st: 'brick' }, music: { n: 'Negozio di Sintetizzatori', fl: G.FL_WOOD, sign: 0xff4ad8, st: 'panel' }, guild: { n: 'Registro delle Gilde', fl: G.FL_CARPET, sign: 0xff4ad8, st: 'glass' },
  hotel: { n: 'Capsule Hotel', fl: G.FL_CARPET, sign: 0xa04aff, st: 'panel' }, police: { n: 'Comando CromiaSec', fl: G.FL_TILE, sign: 0x3a7aff, st: 'clean' }, gym: { n: 'Palestra Pugno di Ferro', fl: G.FL_METAL, sign: 0xff3a3a, st: 'brick' },
  arcade: { n: 'Sala Giochi Pixel', fl: G.FL_CARPET, sign: 0xa04aff, st: 'panel' }, home: { n: 'Appartamento', fl: G.FL_WOOD, sign: 0, st: 'brick' }, fisher: { n: 'Pescheria del Molo', fl: G.FL_WOOD, sign: 0x3aa0ff, st: 'panel' },
  library: { n: 'Archivio Centrale', fl: G.FL_CARPET, sign: 0x40f0ff, st: 'glass' }, fence: { n: 'Ricettatore', fl: G.FL_METAL, sign: 0xb04aff, st: 'brick' }, tower: { n: 'Torre', fl: 0, sign: 0, st: 'tower' },
};
// Chi sta dietro al bancone, per tipo di edificio.
export const STAFF = {
  bank: ['banker', 'banker'], clinic: ['healer'], smith: ['smith', 'smith'], arms: ['arms'], armor: ['armor'], tailor: ['tailor'], chem: ['chem'], hacker: ['hacker'], provision: ['provision'], tinker: ['tinker'],
  estate: ['estate'], bar: ['bar'], garage: ['garage'], carpenter: ['carpenter'], jeweler: ['jeweler'], noodle: ['noodle'], music: ['music'], guild: ['guild'], hotel: ['hotel'], gym: ['trainer'], fisher: ['fisher'], library: ['hacker'], fence: ['fence'],
};

export const DUNGEONS = [
  { id: 'sewer', n: 'Fogne di Cromia', ex: 2010, ey: 1010, from: 0, fl: G.D_CONC, liq: G.WATER, light: 0.30, music: 'dungeon', lv: [
    [['rat', 6], ['slime', 5], ['zombie', 5], ['headless', 4], ['snake', 3]], [['ratman', 8], ['lizard', 5], ['zombie', 5], ['spider', 3]], [['ratman', 6], ['lizard', 8], ['eye', 2], ['waterele', 3]]] },
  { id: 'factory', n: 'Fabbrica Omega', ex: 2440, ey: 935, from: 3, fl: G.D_GRATE, liq: G.COOLANT, light: 0.38, music: 'dungeon2', lv: [
    [['skeleton', 10], ['mongbat', 6], ['spider', 4]], [['skeleton', 6], ['ettin', 5], ['turretbot', 4], ['earthele', 3]], [['ogre', 5], ['troll', 5], ['sentinel', 3], ['fireele', 3]]] },
  { id: 'deadnet', n: 'Rete Morta', ex: 1700, ey: 520, from: 2, fl: G.D_HEX, liq: G.VOID, light: 0.34, music: 'd_net', lv: [
    [['skeleton', 8], ['ghoul', 6], ['zombie', 5]], [['ghoul', 7], ['eye', 4], ['runner', 4], ['lich', 2]], [['lich', 7], ['lichlord', 2], ['ghoul', 5], ['wisp', 1]]] },
  { id: 'silo', n: 'Silo Nove', ex: 900, ey: 846, from: 4, fl: G.D_FLESH, liq: G.COOLANT, light: 0.28, music: 'd_silo', lv: [
    [['gargoyle', 6], ['orc', 6], ['orcmage', 3], ['drake', 1]], [['gargoyle', 5], ['daemon', 3], ['drake', 4], ['fireele', 4]], [['daemon', 5], ['dragon', 3], ['drake', 3], ['balron', 1]]] },
  { id: 'mine', n: 'Miniera Abissale', ex: 1250, ey: 905, from: 10, fl: G.D_CONC, liq: G.WATER, light: 0.26, music: 'd_mine', lv: [
    [['rat', 6], ['mongbat', 6], ['spider', 5], ['earthele', 2]], [['earthele', 6], ['ettin', 4], ['spider', 6]], [['earthele', 7], ['ogre', 4], ['ettin', 4], ['gargoyle', 3]]] },
  { id: 'crypt', n: 'Archivio Criogenico', ex: 2170, ey: 250, from: 5, fl: G.D_HEX, liq: G.WATER, light: 0.36, music: 'd_ice', lv: [
    [['skeleton', 9], ['zombie', 6], ['wolf', 4]], [['ghoul', 7], ['waterele', 4], ['skeleton', 5]], [['waterele', 5], ['lich', 5], ['lichlord', 1], ['ghoul', 5]]] },
  { id: 'hive', n: 'Alveare Sintetico', ex: 890, ey: 2080, from: 9, fl: G.D_FLESH, liq: G.COOLANT, light: 0.3, music: 'd_hive', lv: [
    [['spider', 8], ['snake', 6], ['slime', 5]], [['spider', 8], ['lizard', 6], ['orcmage', 3], ['eye', 3]], [['spider', 9], ['gargoyle', 4], ['drake', 2], ['daemon', 2]]] },
  { id: 'bunker', n: 'Bunker dei Razziatori', ex: 1850, ey: 1905, from: 6, fl: G.D_GRATE, liq: G.COOLANT, light: 0.4, music: 'd_bunk', lv: [
    [['orc', 9], ['thug', 5], ['orccap', 2]], [['orc', 6], ['orcmage', 4], ['orccap', 4], ['gunner', 5]], [['gunner', 6], ['predator', 4], ['orccap', 4], ['runnerlord', 1], ['turretbot', 4]]] },
];
// Collegamenti stradali principali, per numero di città.
export const ROADS = [[0, 2], [0, 10], [10, 1], [1, 4], [4, 10], [2, 5], [2, 3], [0, 3], [3, 8], [3, 11], [0, 6], [6, 7], [2, 10], [1, 9]];
// Regioni: il nome che compare entrando è quello del centro più vicino.
export const REGIONS = [
  [1836, 1150, 'Periferia di Cromia'], [2010, 1000, 'Valle dei Condensatori'], [742, 1212, 'Costa Acida'], [470, 1260, 'Penisola del Rame'], [566, 800, 'Terre Senza Segnale'], [760, 640, 'Foresta di Rete'], [330, 470, 'Scogliere Mute'], [1000, 500, 'Tundra Statica'],
  [1500, 330, 'Distesa Bianca'], [1300, 180, 'Baia dei Relitti'], [1790, 690, 'Altopiano delle Antenne'], [1620, 820, 'Dorsale Titanica'], [1200, 880, 'Dorsale Titanica'], [2160, 170, 'Penisola del Gelo'], [2290, 800, 'Distretto delle Scorie'], [2480, 620, 'Monti Ferrosi'], [2880, 800, 'Selva Fosforica'],
  [2950, 420, 'Capo Boreale'], [3080, 980, 'Costa delle Sentinelle'], [2420, 1230, 'Lo Stivale'], [2596, 1420, 'Capo Tempesta'], [1500, 1180, 'Pianura dei Cavi'], [1420, 1420, 'Cordigliera di Silicio'], [1772, 1600, 'Deserto Elettrico'], [1800, 1880, 'Dune di Vetro'], [1938, 2160, 'Giungla di Laguna'],
  [776, 1770, 'Isola Cobalto'], [890, 2080, 'Giungla Cobalto'], [420, 1600, 'Isolotto del Faro'], [250, 380, 'Isole di Nebbia'], [3080, 1500, 'Arco delle Isole Rosse'], [2700, 2020, 'Arco delle Isole Rosse'], [2250, 1880, 'Secche dei Naufraghi'], [1400, 2120, 'Secche dei Naufraghi'], [3230, 300, 'Isole del Silenzio'],
];
export const MAP_VER = 2; // cambia quando la geografia cambia: serve a convertire i vecchi salvataggi
