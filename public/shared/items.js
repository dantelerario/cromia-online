// Catalogo oggetti. Chiavi compatte:
// n nome, np plurale, w peso, st impilabile, g grafica, h colore, ly strato, p prezzo base,
// wp arma, ar armatura, u azione al doppio clic, cont contenitore, blk blocca il passo, lt luce.
export const ITEMS = {};
const def = (id, o) => { ITEMS[id] = { id, w: 1, h: 0x9aa4b8, p: 0, ...o }; };

// --- Metalli: come i lingotti colorati, sempre più rari e resistenti -------------------------
export const METALS = [
  { n: 'Acciaio', h: 0x9aa4b8, sk: 0, ar: 0, dmg: 0, w: 50 },
  { n: 'Rame Opaco', h: 0x9a7a62, sk: 65, ar: 2, dmg: 1, w: 12 },
  { n: 'Titanio Nero', h: 0x565d78, sk: 70, ar: 4, dmg: 1, w: 10 },
  { n: 'Rame', h: 0xd9804a, sk: 75, ar: 5, dmg: 2, w: 8 },
  { n: 'Tungsteno', h: 0xb08a50, sk: 80, ar: 6, dmg: 2, w: 7 },
  { n: 'Oro', h: 0xffcf4a, sk: 85, ar: 7, dmg: 3, w: 5 },
  { n: 'Iridio', h: 0xe0688c, sk: 90, ar: 8, dmg: 3, w: 4 },
  { n: 'Cromo', h: 0x7dffb0, sk: 95, ar: 9, dmg: 4, w: 3 },
  { n: 'Quanzio', h: 0x5aa8ff, sk: 99, ar: 10, dmg: 5, w: 1 },
];
export const QUALITY = { '-1': 'scadente', 0: '', 1: 'eccezionale' };

// --- Valuta e materiali -------------------------------------------------------------------------
def('credit', { n: 'credito', np: 'crediti', w: 0.02, st: 1, g: 'credit', h: 0xffd84a, p: 1 });
def('check', { n: 'chip al portatore', w: 1, g: 'chip', h: 0xffd84a, u: 'check' });
def('ore', { n: 'rottame metallico', np: 'rottami metallici', w: 6, st: 1, g: 'ore', p: 3, u: 'ore' });
def('ingot', { n: 'lingotto', np: 'lingotti', w: 0.1, st: 1, g: 'ingot', p: 5, u: 'ingot' });
def('polymer', { n: 'trave di polimero', np: 'travi di polimero', w: 2, st: 1, g: 'log', h: 0x7a8f9e, p: 3 });
def('hide', { n: 'sintopelle grezza', np: 'sintopelli grezze', w: 3, st: 1, g: 'hide', h: 0x8a6a5a, p: 3 });
def('leather', { n: 'sintopelle', np: 'sintopelli', w: 1, st: 1, g: 'leather', h: 0x9a7058, p: 4 });
def('cloth', { n: 'taglio di tessuto', np: 'tagli di tessuto', w: 0.1, st: 1, g: 'cloth', h: 0xb0b8d0, p: 2, dye: 1 });
def('bolt', { n: 'rotolo di tessuto', np: 'rotoli di tessuto', w: 5, st: 1, g: 'bolt', h: 0xb0b8d0, p: 90, dye: 1, u: 'bolt' });
def('circuit', { n: 'circuito', np: 'circuiti', w: 0.5, st: 1, g: 'circuit', h: 0x3ae08a, p: 7 });
def('spring', { n: 'servomotore', np: 'servomotori', w: 1, st: 1, g: 'gear', p: 6 });
def('gem', { n: 'cristallo dati', np: 'cristalli dati', w: 0.1, st: 1, g: 'gem', h: 0x46f0ff, p: 60 });
def('ruby', { n: 'cristallo cremisi', np: 'cristalli cremisi', w: 0.1, st: 1, g: 'gem', h: 0xff3a5a, p: 75 });
def('starsap', { n: 'cristallo stellare', np: 'cristalli stellari', w: 0.1, st: 1, g: 'gem', h: 0x8a7aff, p: 125 });
def('diamond', { n: 'diamante sintetico', np: 'diamanti sintetici', w: 0.1, st: 1, g: 'gem', h: 0xf0faff, p: 200 });
def('vial', { n: 'fiala vuota', np: 'fiale vuote', w: 1, st: 1, g: 'vial', h: 0xaac8d8, p: 5 });
def('blankshard', { n: 'datashard vergine', np: 'datashard vergini', w: 0.5, st: 1, g: 'shard', h: 0xc8d0e0, p: 5 });

// --- Componenti hacking (gli otto reagenti) -------------------------------------------------------
export const REAGENTS = ['silic', 'biogel', 'isolante', 'nanofluid', 'radice', 'neurotox', 'fibra', 'litio'];
def('silic', { n: 'perla di silicio', np: 'perle di silicio', w: 0.1, st: 1, g: 'pearl', h: 0x3a4468, p: 5, reg: 1 });
def('biogel', { n: 'biogel', np: 'dosi di biogel', w: 0.1, st: 1, g: 'blob', h: 0xd83a4a, p: 5, reg: 1 });
def('isolante', { n: 'pasta isolante', np: 'dosi di pasta isolante', w: 0.1, st: 1, g: 'blob', h: 0xf0e8d0, p: 3, reg: 1 });
def('nanofluid', { n: 'nanofluido', np: 'dosi di nanofluido', w: 0.1, st: 1, g: 'vial', h: 0xffb040, p: 3, reg: 1 });
def('radice', { n: 'radice neurale', np: 'radici neurali', w: 0.1, st: 1, g: 'root', h: 0xa86a4a, p: 3, reg: 1 });
def('neurotox', { n: 'neurotossina', np: 'dosi di neurotossina', w: 0.1, st: 1, g: 'blob', h: 0x7a3ad8, p: 3, reg: 1 });
def('fibra', { n: 'fibra ottica', np: 'fibre ottiche', w: 0.1, st: 1, g: 'wire', h: 0xc0f8ff, p: 3, reg: 1 });
def('litio', { n: 'cenere di litio', np: 'dosi di cenere di litio', w: 0.1, st: 1, g: 'powder', h: 0xffd23a, p: 3, reg: 1 });

// --- Contenitori ------------------------------------------------------------------------------------
def('pack', { n: 'zaino', w: 3, g: 'pack', h: 0x6a5a8a, ly: 'pack', cont: 'pack', p: 15 });
def('bag', { n: 'borsa', w: 2, g: 'bag', h: 0x8a6a4a, cont: 'bag', p: 6, dye: 1 });
def('box', { n: 'cassetta', w: 4, g: 'box', h: 0x7a8498, cont: 'box', p: 14, key: 1 });
def('memory', { n: 'memoria abbandonata', w: 1, g: 'memory', h: 0x40f0ff, p: 0, lt: 3 });
def('pod', { n: 'capsula di rifornimenti', w: 200, g: 'pod', h: 0xffb03a, cont: 'crate', p: 0, blk: 1, lt: 6 });
def('parcel', { n: 'pacco sigillato', w: 3, g: 'box', h: 0xc84a8a, p: 0 });
def('crate', { n: 'cassa', w: 8, g: 'crate', h: 0x8a7a5a, cont: 'crate', p: 20, key: 1 });
def('locker', { n: 'armadietto', w: 25, g: 'locker', h: 0x4a6a9a, cont: 'crate', p: 60, key: 1, dye: 1, blk: 1 });
def('safe', { n: 'cassaforte', w: 25, g: 'safe', h: 0x5a6478, cont: 'safe', p: 120, key: 1 });
def('chest', { n: 'cassa blindata', w: 25, g: 'safe', h: 0xc08a3a, cont: 'safe', p: 100, key: 1 });
def('bankbox', { n: 'cassetta di sicurezza', w: 0, g: 'safe', cont: 'bank' });
def('corpse', { n: 'corpo', w: 100, g: 'corpse', cont: 'corpse' });
def('trashbin', { n: 'inceneritore', w: 10, g: 'trash', h: 0x5a6a5a, cont: 'crate', p: 40, blk: 1 });

// --- Armi: danno [min, max], velocità, Forza richiesta (tabella T2A) ------------------------------
const wp = (id, n, skill, min, max, spd, str, g, p, w, o = {}) =>
  def(id, { n, w, g, p, ly: o.two ? 'lh' : 'rh', two: o.two ? 1 : 0, wp: { skill, min, max, spd, str, range: o.range || 1, ammo: o.ammo, kind: o.kind || g, pen: o.pen || 0, aim: o.aim || 0 }, hp: 45, mat: 'ingot', ...(o.x || {}) });
wp('knife', 'coltello a scatto', 'fencing', 3, 15, 55, 1, 'knife', 21, 1, { x: { blade: 1 } });
wp('cutlass', 'machete a impulsi', 'swords', 7, 27, 45, 10, 'machete', 24, 8, { x: { blade: 1 } });
wp('katana', 'monokatana', 'swords', 6, 24, 58, 10, 'katana', 33, 6, { x: { blade: 1, h: 0x7de8ff } });
wp('armblade', 'lame da braccio', 'swords', 6, 26, 52, 15, 'armblade', 48, 4, { x: { blade: 1, h: 0xff4ad8 } });
wp('scimitar', 'lama termica', 'swords', 6, 30, 43, 10, 'thermo', 36, 5, { x: { blade: 1, h: 0xff7a2a } });
wp('broad', 'mannaia industriale', 'swords', 8, 27, 44, 25, 'cleaver', 35, 6, { x: { blade: 1 } });
wp('longsword', 'lama monofilare', 'swords', 11, 33, 35, 25, 'mono', 55, 7, { x: { blade: 1, h: 0xff4ad8 } });
wp('viking', 'lama al plasma', 'swords', 14, 34, 30, 40, 'plasma', 66, 6, { x: { blade: 1, h: 0xff4ad8 } });
wp('axe', 'troncatrice a disco', 'swords', 14, 30, 37, 35, 'discsaw', 40, 4, { two: 1, x: { blade: 1, axe: 1 } });
wp('battleaxe', 'ascia da irruzione', 'swords', 17, 36, 30, 40, 'breach', 47, 4, { two: 1, x: { blade: 1, axe: 1 } });
wp('bardiche', 'motosega da combattimento', 'swords', 20, 48, 26, 40, 'chainsword', 60, 7, { two: 1, x: { blade: 1 } });
wp('halberd', 'asta a vibrolama', 'swords', 22, 50, 25, 45, 'glaive', 74, 16, { two: 1, x: { blade: 1 } });
wp('knuckles', 'tirapugni elettrico', 'maces', 7, 19, 52, 5, 'knuckles', 18, 2, { x: { h: 0x8ad0ff } });
wp('club', 'mazza chiodata', 'maces', 10, 24, 40, 10, 'club', 16, 9);
wp('mace', 'manganello elettrico', 'maces', 12, 30, 30, 20, 'stunbaton', 28, 14, { x: { h: 0x8ad0ff } });
wp('maul', 'martello pneumatico', 'maces', 13, 31, 30, 20, 'pneu', 21, 10);
wp('warhammer', 'maglio gravitazionale', 'maces', 16, 35, 31, 40, 'hammer', 39, 10, { two: 1, x: { h: 0xb090ff } });
wp('qstaff', 'bastone telescopico', 'maces', 9, 26, 46, 30, 'staff', 19, 4, { two: 1, x: { mat: 'polymer' } });
wp('blackstaff', 'bastone taser', 'maces', 15, 33, 35, 35, 'taserstaff', 34, 6, { two: 1, x: { mat: 'polymer', h: 0x40f0ff } });
wp('kryss', 'stiletto neurale', 'fencing', 4, 26, 53, 10, 'stiletto', 32, 2, { x: { blade: 1, h: 0x7dffb0 } });
wp('fork', 'pungolo ionico', 'fencing', 6, 30, 45, 35, 'prod', 32, 9, { x: { blade: 1 } });
wp('shortspear', 'arpione corto', 'fencing', 8, 32, 50, 15, 'harpoon', 23, 4, { two: 1, x: { blade: 1 } });
wp('spear', 'lancia ad arco voltaico', 'fencing', 9, 35, 46, 30, 'spear', 31, 7, { two: 1, x: { blade: 1, h: 0xffe14d } });
wp('pistol', 'pistola automatica', 'guns', 10, 28, 33, 15, 'pistol', 38, 3, { range: 8, ammo: 'ammo' });
wp('mpistol', 'mitra compatto', 'guns', 9, 24, 45, 20, 'mpistol', 44, 4, { range: 6, ammo: 'ammo' });
wp('revolver', 'revolver pesante', 'guns', 16, 36, 22, 25, 'revolver', 48, 4, { range: 8, ammo: 'ammo' });
wp('smart', 'pistola smart', 'guns', 14, 30, 30, 15, 'smart', 68, 3, { range: 10, aim: 10, ammo: 'cell', x: { h: 0xff4ad8 } });
wp('smg', 'mitraglietta', 'guns', 15, 33, 37, 20, 'smg', 46, 6, { two: 1, range: 8, pen: 0.15, ammo: 'ammo' });
wp('shotgun', 'fucile a pompa', 'guns', 28, 54, 16, 30, 'shotgun', 52, 7, { two: 1, range: 6, ammo: 'ammo' });
wp('assault', 'fucile d’assalto', 'guns', 20, 46, 24, 35, 'assault', 62, 8, { two: 1, range: 10, ammo: 'ammo' });
wp('rifle', 'fucile laser', 'guns', 28, 56, 18, 30, 'rifle', 50, 7, { two: 1, range: 11, ammo: 'cell', x: { h: 0xff4a6a } });
wp('lmg', 'mitragliatrice pesante', 'guns', 26, 54, 18, 60, 'lmg', 84, 18, { two: 1, range: 9, ammo: 'ammo' });
wp('sniper', 'fucile di precisione', 'guns', 42, 66, 12, 35, 'sniper', 88, 9, { two: 1, range: 13, pen: 0.3, ammo: 'ammo' });
wp('tesla', 'fucile tesla', 'guns', 28, 58, 17, 35, 'tesla', 80, 9, { two: 1, range: 7, ammo: 'cell', x: { h: 0xa06aff } });
wp('railgun', 'fucile a rotaia', 'guns', 38, 62, 13, 40, 'railgun', 75, 9, { two: 1, range: 11, pen: 0.5, ammo: 'cell', x: { h: 0x5aa8ff } });
def('ammo', { n: 'proiettile', np: 'proiettili', w: 0.05, st: 1, g: 'ammo', h: 0xd8a850, p: 2 });
def('cell', { n: 'cella energetica', np: 'celle energetiche', w: 0.05, st: 1, g: 'cell', h: 0x46f0ff, p: 3 });

// Quattro pezzi della stessa famiglia danno il suo pregio (tre per il composito, che ne ha solo tre)
export const SETS = {
  pelle: { n: 'sintopelle', d: 'non intralcia Ricarica Neurale né Furtività' }, kevlar: { n: 'kevlar', d: 'un quinto di danno in meno dai colpi a distanza, non fa rumore' }, fibra: { n: 'fibra', d: 'non fa rumore, Ricarica Neurale a metà' },
  chitina: { n: 'chitina', d: 'metà delle tossine non attecchisce' }, composito: { n: 'composito', k: 3, d: 'un sesto di danno in meno dai programmi' }, esoscheletro: { n: 'esoscheletro', d: '40 kg di carico in più, non ti buttano a terra' },
};
// --- Armature: valore base, zona coperta, Forza richiesta, penalità Destrezza, medit (0/1) ---------
const ar = (id, n, set, pos, val, str, dex, g, p, w, mat, o = {}) =>
  def(id, { n, w, g, p, h: o.h || 0x9aa4b8, ly: pos, ar: { val, str, dex, set, med: o.med ? 1 : 0 }, hp: 40, mat, dye: mat === 'leather' ? 1 : 0 });
const LEA = { med: 1, h: 0x7a5a6a };
ar('lea_neck', 'collare in sintopelle', 'pelle', 'neck', 13, 10, 0, 'gorget', 74, 1, 'leather', LEA);
ar('lea_hands', 'guanti in sintopelle', 'pelle', 'hands', 13, 10, 0, 'gloves', 60, 1, 'leather', LEA);
ar('lea_arms', 'bracciali in sintopelle', 'pelle', 'arms', 13, 15, 0, 'sleeves', 80, 2, 'leather', LEA);
ar('lea_head', 'cappuccio con maschera', 'pelle', 'head', 13, 15, 0, 'cowl', 58, 1, 'leather', LEA);
ar('lea_legs', 'pantaloni in sintopelle', 'pelle', 'legs', 13, 10, 0, 'leggings', 80, 4, 'leather', LEA);
ar('lea_torso', 'giubbotto in sintopelle', 'pelle', 'torso', 13, 15, 0, 'vest', 101, 6, 'leather', LEA);
const KEV = { h: 0x4a5a48 };
ar('kev_neck', 'collare in kevlar', 'kevlar', 'neck', 16, 25, 0, 'gorget', 73, 1, 'leather', KEV);
ar('kev_hands', 'guanti in kevlar', 'kevlar', 'hands', 16, 25, 0, 'gloves', 79, 1, 'leather', KEV);
ar('kev_arms', 'bracciali in kevlar', 'kevlar', 'arms', 16, 25, 0, 'sleeves', 87, 4, 'leather', KEV);
ar('kev_legs', 'pantaloni antiproiettile', 'kevlar', 'legs', 16, 35, 0, 'leggings', 103, 5, 'leather', KEV);
ar('kev_torso', 'giubbotto antiproiettile', 'kevlar', 'torso', 16, 35, 0, 'vest', 128, 8, 'leather', KEV);
ar('fib_hands', 'guanti in fibra', 'fibra', 'hands', 22, 20, 0, 'gloves', 93, 1, 'ingot');
ar('fib_arms', 'bracciali in fibra', 'fibra', 'arms', 22, 20, 0, 'sleeves', 85, 4, 'ingot');
ar('fib_legs', 'gambali in fibra', 'fibra', 'legs', 22, 20, -1, 'leggings', 90, 5, 'ingot');
ar('fib_torso', 'piastre in fibra di carbonio', 'fibra', 'torso', 22, 20, -2, 'plate', 121, 6, 'ingot');
ar('cmp_head', 'casco composito', 'composito', 'head', 28, 20, 0, 'helm', 60, 3, 'ingot');
ar('cmp_legs', 'gambali compositi', 'composito', 'legs', 28, 20, -2, 'leggings', 149, 7, 'ingot');
ar('cmp_torso', 'corazza composita', 'composito', 'torso', 28, 20, -3, 'plate', 143, 7, 'ingot');
ar('plt_neck', 'collare esoscheletro', 'esoscheletro', 'neck', 40, 30, 0, 'gorget', 104, 2, 'ingot');
ar('plt_hands', 'guanti esoscheletro', 'esoscheletro', 'hands', 40, 30, -1, 'gauntlets', 155, 2, 'ingot');
ar('plt_arms', 'braccia esoscheletro', 'esoscheletro', 'arms', 40, 40, -2, 'pauldrons', 188, 5, 'ingot');
ar('plt_head', 'casco esoscheletro', 'esoscheletro', 'head', 40, 40, -1, 'visorhelm', 140, 5, 'ingot');
ar('plt_legs', 'gambe esoscheletro', 'esoscheletro', 'legs', 40, 60, -4, 'greaves', 218, 7, 'ingot');
ar('plt_torso', 'busto esoscheletro', 'esoscheletro', 'torso', 40, 60, -6, 'plate', 243, 10, 'ingot');
const sh = (id, n, val, str, p, w, g, h) => def(id, { n, w, g, p, h, ly: 'lh', shield: 1, ar: { val, str, dex: 0, set: 'scudo', med: 1 }, hp: 45, mat: 'ingot' });
sh('buckler', 'scudo da polso', 7, 15, 50, 5, 'buckler', 0x8a94a8);
sh('riot', 'scudo antisommossa', 11, 20, 120, 6, 'poly', 0x9ad8f0);
sh('kite', 'scudo balistico', 16, 30, 160, 7, 'riot', 0x6a7488);
sh('energy', 'scudo energetico', 23, 45, 230, 8, 'energyshield', 0x40f0ff);

// --- Vestiti (tingibili) ------------------------------------------------------------------------------
const cl = (id, n, ly, g, p, h, o = {}) => def(id, { n, w: o.w || 2, g, p, h, ly, dye: 1, mat: 'cloth', cloth: 1, ...o });
cl('shirt', 'maglietta', 'shirt', 'shirt', 12, 0x5a6ad8);
cl('fancyshirt', 'camicia elegante', 'shirt', 'shirt', 21, 0xe8e0f0);
cl('bodysuit', 'maglia a circuiti', 'shirt', 'shirt', 28, 0x23263a);
cl('tank', 'canotta', 'shirt', 'tank', 9, 0x30344a);
cl('pants', 'pantaloni', 'pants', 'pants', 10, 0x2a2e4a);
cl('cargo', 'pantaloni cargo', 'pants', 'pants', 14, 0x4a4a38);
cl('shorts', 'pantaloncini', 'pants', 'shorts', 7, 0x6a3a5a);
cl('techpants', 'pantaloni tecnici', 'pants', 'pants', 26, 0x23262e);
cl('skirt', 'gonna', 'pants', 'skirt', 12, 0xc83a8a);
cl('jacket', 'giacca olografica', 'over', 'jacket', 45, 0xe03a9a, { w: 3 });
cl('bomber', 'bomber a led', 'over', 'jacket', 52, 0x2a5a4a, { w: 3 });
cl('tacvest', 'gilet tattico', 'over', 'vest', 48, 0x3e4238, { w: 4 });
cl('trench', 'impermeabile lungo', 'over', 'trench', 68, 0x3a3444, { w: 4 });
cl('robe', 'tuta da netrunner', 'over', 'robe', 40, 0x5a3a8a, { w: 3 });
cl('shroud', 'camice clinico', 'over', 'robe', 0, 0x8a8a92, { w: 1 });
cl('cloak', 'mantella termoottica', 'cloak', 'cloak', 43, 0x7a2a4a, { w: 5 });
cl('apron', 'grembiule da officina', 'waist', 'apron', 10, 0x8a6a4a);
cl('bandana', 'bandana', 'head', 'bandana', 7, 0xe03a4a, { w: 1 });
cl('hood', 'cappuccio tecnico', 'head', 'cowl', 11, 0x3a3a52, { w: 1 });
cl('respirator', 'respiratore', 'head', 'cowl', 24, 0x5a5e52, { w: 1 });
cl('ledmask', 'maschera a led', 'head', 'shades', 38, 0x40f0ff, { w: 1 });
cl('cap', 'berretto', 'head', 'cap', 9, 0x3aa0c8, { w: 1 });
def('shades', { n: 'occhiali a specchio', w: 1, g: 'shades', h: 0xff4ad8, ly: 'head', p: 35 });
def('visor', { n: 'visore ottico', w: 1, g: 'visor', h: 0x40f0ff, ly: 'head', p: 60 });
cl('boots', 'anfibi', 'feet', 'boots', 15, 0x2a2430, { w: 3, mat: 'leather' });
cl('sneakers', 'scarpe a led', 'feet', 'sneakers', 9, 0xe8e8f0, { w: 2, mat: 'leather' });
def('ring', { n: 'anello di dati', w: 0.1, g: 'ring', h: 0xffd84a, ly: 'ring', p: 26 });

// --- Medicina, stimolanti e cibo -----------------------------------------------------------------------
def('medikit', { n: 'benda a naniti', np: 'bende a naniti', w: 0.1, st: 1, g: 'bandage', h: 0xf0f0f8, p: 5, u: 'bandage' });
def('medikit_d', { n: 'benda usata', np: 'bende usate', w: 0.1, st: 1, g: 'bandage', h: 0xb04a4a, p: 1, u: 'dirty' });
const pot = (id, n, h, p, fx) => def(id, { n, np: n, w: 1, st: 1, g: 'stim', h, p, u: 'potion', pot: fx });
pot('p_heal_l', 'stimolante curativo leggero', 0xffd23a, 15, { k: 'heal', a: [3, 10] });
pot('p_heal', 'stimolante curativo', 0xffc01a, 30, { k: 'heal', a: [6, 20] });
pot('p_heal_g', 'stimolante curativo forte', 0xffa800, 60, { k: 'heal', a: [9, 30] });
pot('p_cure_l', 'antidoto leggero', 0xffa060, 15, { k: 'cure', a: 1 });
pot('p_cure', 'antidoto', 0xff8a3a, 30, { k: 'cure', a: 2 });
pot('p_cure_g', 'antidoto forte', 0xff6a10, 60, { k: 'cure', a: 4 });
pot('p_ref', 'stimolante energetico', 0xff5a7a, 15, { k: 'ref', a: 0.25 });
pot('p_ref_g', 'stimolante energetico totale', 0xff2a5a, 30, { k: 'ref', a: 1 });
pot('p_agi', 'stimolante di reazione', 0x5a8aff, 15, { k: 'dex', a: 10 });
pot('p_agi_g', 'stimolante di reazione forte', 0x2a5aff, 30, { k: 'dex', a: 20 });
pot('p_str', 'stimolante muscolare', 0xf0f0ff, 15, { k: 'str', a: 10 });
pot('p_str_g', 'stimolante muscolare forte', 0xd0d8ff, 30, { k: 'str', a: 20 });
pot('p_night', 'collirio notturno', 0x3a3a5a, 15, { k: 'night' });
pot('p_exp', 'granata chimica', 0xb040ff, 35, { k: 'boom', a: [15, 30] });
pot('p_exp_g', 'granata chimica forte', 0x8a10ff, 70, { k: 'boom', a: [30, 45] });
pot('p_poi_l', 'tossina leggera', 0x5ad85a, 15, { k: 'poison', a: 1 });
pot('p_poi', 'tossina', 0x3ab83a, 30, { k: 'poison', a: 2 });
pot('p_poi_g', 'tossina forte', 0x1a981a, 60, { k: 'poison', a: 3 });
pot('p_poi_d', 'tossina letale', 0x0a780a, 120, { k: 'poison', a: 4 });
const food = (id, n, np, g, h, p, f) => def(id, { n, np, w: 1, st: 1, g, h, p, u: 'eat', food: f });
food('ration', 'razione sintetica', 'razioni sintetiche', 'ration', 0xb8a070, 4, 3);
food('noodles', 'ciotola di noodles', 'ciotole di noodles', 'bowl', 0xffc870, 9, 5);
food('steak', 'bistecca clonata', 'bistecche clonate', 'steak', 0xc05a4a, 8, 4);
food('fishsteak', 'filetto di pesce', 'filetti di pesce', 'steak', 0xe8a0a0, 6, 3);
food('pizza', 'trancio di pizza', 'tranci di pizza', 'pizza', 0xffb040, 7, 5);
food('burger', 'burger proteico', 'burger proteici', 'burger', 0xc88a4a, 8, 5);
def('rawmeat', { n: 'carne clonata cruda', np: 'carni clonate crude', w: 1, st: 1, g: 'steak', h: 0xff7a7a, p: 2, cook: 'steak' });
def('fish', { n: 'pesce mutante', np: 'pesci mutanti', w: 8, st: 1, g: 'fish', h: 0x7ad8a0, p: 6, u: 'fishcut' });
def('rawfish', { n: 'filetto crudo', np: 'filetti crudi', w: 0.5, st: 1, g: 'steak', h: 0xffc0c0, p: 2, cook: 'fishsteak' });
def('dough', { n: 'pasta proteica', np: 'dosi di pasta proteica', w: 1, st: 1, g: 'blob', h: 0xe8d8b0, p: 3 });
def('beer', { n: 'birra sintetica', np: 'birre sintetiche', w: 1, st: 1, g: 'bottle', h: 0xffb03a, p: 7, u: 'drink' });

// --- Strumenti --------------------------------------------------------------------------------------------
const tool = (id, n, g, p, o) => def(id, { n, w: 3, g, p, uses: 50, ...o });
tool('pickaxe', 'piccone a percussione', 'pickaxe', 25, { u: 'mine', ly: 'rh', w: 8, wp: { skill: 'swords', min: 1, max: 15, spd: 35, str: 25, range: 1, kind: 'axe' } });
tool('hatchet', 'sega al plasma', 'saw', 25, { u: 'chop', ly: 'lh', two: 1, axe: 1, blade: 1, w: 4, h: 0xff8a3a, wp: { skill: 'swords', min: 2, max: 17, spd: 40, str: 15, range: 1, kind: 'axe' } });
tool('smithhammer', 'martello da officina', 'hammer1', 23, { u: 'craft', craft: 'smith', ly: 'rh', w: 8, wp: { skill: 'maces', min: 6, max: 18, spd: 30, str: 30, range: 1, kind: 'mace' } });
tool('gunkit', 'kit da armaiolo', 'toolkit', 28, { u: 'craft', craft: 'gunsmith', h: 0xc85a3a });
tool('sewkit', 'kit da sarto', 'sewkit', 5, { u: 'craft', craft: 'tailor', h: 0xe05aa8 });
tool('scissors', 'forbici laser', 'scissors', 11, { u: 'scissors', w: 1 });
tool('tinkertools', 'saldatore', 'solder', 7, { u: 'craft', craft: 'tinker', h: 0x3ac8e0 });
tool('nailgun', 'pistola sparachiodi', 'nailgun', 17, { u: 'craft', craft: 'carpentry', h: 0xe0a03a });
tool('mortar', 'centrifuga da chimico', 'mortar', 8, { u: 'craft', craft: 'alchemy', h: 0xa8d0c0 });
tool('writer', 'scrittore di shard', 'writer', 9, { u: 'craft', craft: 'inscribe', h: 0xb0a0ff });
tool('skillet', 'piastra a induzione', 'skillet', 8, { u: 'craft', craft: 'cooking', h: 0x5a5a6a });
def('lockpick', { n: 'grimaldello elettronico', np: 'grimaldelli elettronici', w: 0.1, st: 1, g: 'lockpick', p: 12, h: 0x9ad0ff, u: 'lockpick' });
def('rod', { n: 'canna magnetica', w: 8, g: 'rod', p: 18, h: 0x8ad0a0, ly: 'lh', two: 1, u: 'fish' });
def('dyes', { n: 'tintura', w: 3, g: 'dyes', p: 8, h: 0xff5ad8, u: 'dyes' });
def('torch', { n: 'torcia al neon', w: 1, g: 'glowstick', p: 6, h: 0x7dff5a, ly: 'lh', u: 'equip', lt: 5 });
def('keytar', { n: 'keytar', w: 5, g: 'keytar', p: 120, h: 0xff3ad0, u: 'instrument' });
def('drumpad', { n: 'drum machine', w: 4, g: 'drumpad', p: 80, h: 0x40e0ff, u: 'instrument' });
def('key', { n: 'chiave magnetica', w: 0.1, g: 'key', p: 2, h: 0xffd84a, u: 'key' });
def('gpstag', { n: 'tag GPS', w: 1, g: 'tag', p: 15, h: 0x9aa4c8, u: 'tag' });
def('deck', { n: 'cyberdeck', w: 3, g: 'deck', p: 18, h: 0x40f0ff, ly: 'rh', u: 'deck', ar: null });
def('shard', { n: 'datashard', np: 'datashard', w: 0.5, st: 1, g: 'shard', p: 8, h: 0xb0a0ff, u: 'shard' });
def('trainer', { n: 'manichino da allenamento', w: 30, g: 'dummy', p: 200, h: 0xb08a5a, u: 'dummy', blk: 1 });

// --- Case, gilde, commercio --------------------------------------------------------------------------------
def('housedeed', { n: 'contratto immobiliare', w: 1, g: 'deed', p: 0, h: 0x40f0ff, u: 'housedeed' });
def('boatdeed', { n: 'contratto di imbarcazione', w: 1, g: 'deed', p: 0, h: 0x3aa0ff, u: 'launch' });
def('vendordeed', { n: 'contratto venditore', w: 1, g: 'deed', p: 1250, h: 0xffd84a, u: 'vendordeed' });
def('guilddeed', { n: 'atto di fondazione gilda', w: 1, g: 'deed', p: 25000, h: 0xff4ad8, u: 'guilddeed' });
def('guildstone', { n: 'terminale di gilda', w: 50, g: 'guildstone', h: 0xff4ad8, u: 'guildstone', blk: 1, lt: 3 });
def('housesign', { n: 'insegna', w: 1, g: 'sign', h: 0x40f0ff, u: 'housesign', lt: 2 });
def('door', { n: 'porta', w: 1, g: 'door', u: 'door', blk: 1 });
def('implant', { n: 'impianto cranico', w: 2, g: 'implant', h: 0xff3a5a });

// --- Arredamento ---------------------------------------------------------------------------------------------
const fur = (id, n, g, p, h, o = {}) => def(id, { n, w: 10, g, p, h, dye: 1, furn: 1, ...o });
fur('chair', 'sedia', 'chair', 20, 0x9a5ad8);
fur('stool', 'sgabello', 'stool', 12, 0xd85a8a);
fur('table', 'tavolo', 'table', 35, 0x5a6a88, { blk: 1 });
fur('shelf', 'scaffale', 'shelf', 45, 0x7a6a8a, { blk: 1, cont: 'crate' });
fur('bed', 'capsula letto', 'bed', 80, 0x4a8ad8, { blk: 1 });
fur('sofa', 'divano', 'sofa', 65, 0xc83a7a, { blk: 1 });
fur('lamp', 'lampada al neon', 'lamp', 40, 0xff4ad8, { lt: 5 });
fur('neonsign', 'insegna al neon', 'neon', 90, 0x40f0ff, { lt: 5 });
fur('plant', 'pianta sintetica', 'plant', 25, 0x3ad87a);
fur('arcade', 'cabinato arcade', 'arcade', 220, 0x8a3aff, { blk: 1, lt: 3, u: 'arcade' });
fur('jukebox', 'jukebox', 'jukebox', 260, 0xff8a3a, { blk: 1, lt: 4, u: 'jukebox' });
fur('monitor', 'parete di monitor', 'monitor', 140, 0x40f0ff, { blk: 1, lt: 4 });
fur('rug', 'tappeto', 'rug', 60, 0x6a2a8a, { flat: 1, w: 5 });
fur('forgeitem', 'forno al plasma portatile', 'forge', 400, 0xff7a2a, { blk: 1, lt: 5, w: 40 });
fur('anvilitem', 'pressa da officina', 'anvil', 300, 0x7a8498, { blk: 1, w: 40 });

// ================================================================ quello che a UO non mancava
// --- Armi: asce, coltelli da lavoro, bastoni, tiro silenzioso ---
wp('skinner', 'bisturi da recupero', 'swords', 1, 10, 40, 5, 'scalpel', 14, 1, { x: { blade: 1 } });
wp('butcher', 'coltello da macello', 'swords', 2, 14, 40, 5, 'butcher', 13, 1, { x: { blade: 1 } });
wp('chopper', 'trinciante da cucina', 'swords', 2, 13, 40, 10, 'chopper', 15, 2, { x: { blade: 1 } });
wp('dblaxe', 'ascia a doppio disco', 'swords', 15, 34, 33, 45, 'twindisc', 52, 8, { two: 1, x: { blade: 1, axe: 1 } });
wp('execaxe', 'mannaia termica', 'swords', 16, 31, 37, 35, 'thermaxe', 48, 8, { two: 1, x: { blade: 1, axe: 1, h: 0xff7a2a } });
wp('lbaxe', 'ascia d’assedio', 'swords', 16, 37, 30, 40, 'siegeaxe', 55, 6, { two: 1, x: { blade: 1, axe: 1 } });
wp('thaxe', 'ascia a impulsi', 'swords', 12, 41, 30, 35, 'pulseaxe', 58, 8, { two: 1, x: { blade: 1, axe: 1, h: 0x8ad0ff } });
wp('waraxe', 'piccozza cinetica', 'maces', 10, 26, 40, 35, 'icepick', 42, 8, { x: { blade: 1 } });
wp('hampick', 'becco da demolizione', 'maces', 13, 31, 30, 35, 'hampick', 46, 8, { pen: 0.35 });
wp('warmace', 'mazza a massa variabile', 'maces', 13, 29, 32, 30, 'flange', 44, 17, { x: { h: 0xb090ff } });
wp('gnarled', 'bastone di cavi', 'maces', 13, 33, 33, 20, 'cablestaff', 26, 3, { two: 1, x: { mat: 'polymer' } });
wp('crook', 'bastone da richiamo', 'maces', 3, 12, 30, 10, 'crook', 22, 4, { two: 1, x: { mat: 'polymer', h: 0x7dff5a, u: 'herd' } });
wp('pitchfork', 'forcone a induzione', 'fencing', 8, 22, 45, 15, 'trident', 24, 11, { two: 1, x: { blade: 1 } });
wp('bow', 'arco a carrucole', 'guns', 22, 49, 24, 20, 'cbow', 46, 6, { two: 1, range: 10, ammo: 'arrow', x: { quiet: 1, mat: 'polymer' } });
wp('xbow', 'balestra magnetica', 'guns', 30, 56, 17, 30, 'xbow', 58, 7, { two: 1, range: 9, ammo: 'arrow', x: { quiet: 1, mat: 'polymer' } });
def('arrow', { n: 'freccia in carbonio', np: 'frecce in carbonio', w: 0.1, st: 1, g: 'arrows', h: 0x40f0ff, p: 3 });
def('wand', { n: 'emettitore monouso', w: 1, g: 'wand', h: 0x40f0ff, p: 120, ly: 'rh', u: 'wand', wp: { skill: 'maces', min: 2, max: 8, spd: 35, str: 5, range: 1, kind: 'wand' }, hp: 30 });
// --- Corazza biotech: chitina coltivata sul corpo di qualcun altro ---
def('chitin', { n: 'placca di chitina', np: 'placche di chitina', w: 1, st: 1, g: 'chitin', h: 0x7a9a5a, p: 9 });
const BIO = { h: 0x7a9a5a };
ar('bio_hands', 'artigli di chitina', 'chitina', 'hands', 30, 40, -1, 'gauntlets', 71, 2, 'leather', BIO);
ar('bio_arms', 'bracciali di chitina', 'chitina', 'arms', 30, 40, -1, 'pauldrons', 87, 4, 'leather', BIO);
ar('bio_head', 'cranio di chitina', 'chitina', 'head', 30, 40, 0, 'helm', 76, 3, 'leather', BIO);
ar('bio_legs', 'gambali di chitina', 'chitina', 'legs', 30, 40, -3, 'greaves', 118, 7, 'leather', BIO);
ar('bio_torso', 'carapace di chitina', 'chitina', 'torso', 30, 40, -4, 'plate', 142, 11, 'leather', BIO);
// --- Elmi e scudi ---
ar('hlm_street', 'casco da strada', 'composito', 'head', 20, 25, 0, 'helm', 32, 4, 'ingot', { h: 0xe8b83a });
ar('hlm_optic', 'casco ottico', 'composito', 'head', 26, 40, 0, 'helm', 54, 5, 'ingot');
ar('hlm_full', 'casco integrale', 'composito', 'head', 30, 40, 0, 'visorhelm', 78, 5, 'ingot', { h: 0x3a4a6a });
ar('hlm_ant', 'casco con antenne', 'composito', 'head', 30, 40, 0, 'helm', 82, 5, 'ingot', { h: 0x5a6a5a });
sh('sh_wood', 'scudo in polimero', 8, 20, 35, 5, 'woodsh', 0x7a6a5a);
sh('sh_bronze', 'scudo di rottami', 10, 35, 66, 6, 'roundsh', 0xb08a50);
sh('sh_metal', 'scudo in lamiera', 11, 45, 121, 6, 'roundsh', 0x8a94a8);
sh('sh_heater', 'scudo a goccia', 23, 60, 231, 8, 'heatersh', 0x6a7488);
sh('sh_order', 'scudo Aegis di CromiaSec', 30, 70, 0, 7, 'heatersh', 0x3a5ad8);
sh('sh_chaos', 'scudo Entropia', 32, 70, 0, 5, 'chaossh', 0xff3a5a);
// --- Vestiti. as: di quale capo riprende il taglio ---
cl('cowboy', 'cappello da cowboy', 'head', 'hatw', 26, 0x6a4a38, { w: 1 });
cl('kasa', 'kasa al neon', 'head', 'hatc', 30, 0xc8a86a, { w: 1 });
cl('tophat', 'cilindro a led', 'head', 'hatt', 44, 0x2a2438, { w: 1 });
cl('beanie', 'zuccotto', 'head', 'cap', 8, 0x3a3a4a, { w: 1 });
cl('headband', 'fascia a led', 'head', 'bandana', 12, 0xe8e8f0, { w: 1 });
cl('glitchhat', 'berretto da giullare glitch', 'head', 'hatj', 40, 0xff4ad8, { w: 1 });
cl('oni', 'maschera oni', 'head', 'mask', 64, 0xd02a3a, { w: 1 });
cl('foxmask', 'maschera da volpe', 'head', 'mask', 58, 0xf0e8e0, { w: 1 });
cl('bearmask', 'testa di orso industriale', 'head', 'mask', 90, 0x8a5a3a, { w: 3 });
cl('tunic', 'tunica smanicata', 'shirt', 'shirt', 18, 0x6a8a5a, { as: 'tank' });
cl('doublet', 'panciotto imbottito', 'shirt', 'vest', 25, 0x5a3a6a, { as: 'fancyshirt' });
cl('surcoat', 'casacca di gilda', 'waist', 'apron', 32, 0x3a5ad8);
cl('sash', 'tracolla luminosa', 'waist', 'sash', 20, 0xff4ad8, { w: 1 });
cl('kilt', 'kilt tattico', 'pants', 'skirt', 24, 0x4a4238, { as: 'skirt' });
cl('gown', 'abito da sera a led', 'over', 'robe', 90, 0x3a1a5a, { as: 'shroud' });
cl('kimono', 'kimono da strada', 'over', 'robe', 74, 0x2a3a6a, { w: 3, as: 'trench' });
cl('sandals', 'sandali in gomma', 'feet', 'sneakers', 7, 0x5a4a3a, { w: 1, mat: 'leather' });
cl('tallboots', 'stivali alti', 'feet', 'boots', 26, 0x3a2430, { w: 4, mat: 'leather', as: 'boots' });
def('bracelet', { n: 'bracciale biometrico', w: 0.1, g: 'bracelet', h: 0xffd84a, ly: 'wrist', p: 27 });
def('earrings', { n: 'orecchini a induzione', w: 0.1, g: 'earrings', h: 0x40f0ff, ly: 'ear', p: 30 });
def('necklace', { n: 'collana di fibre', w: 0.1, g: 'necklace', h: 0xff4ad8, ly: 'neck', p: 34 });
// --- Mare, mappe, tesori ---
tool('maptool', 'plotter cartografico', 'plotter', 12, { u: 'craft', craft: 'carto', w: 1, h: 0x40c8ff });
def('blankmap', { n: 'membrana vergine', np: 'membrane vergini', w: 0.2, st: 1, g: 'chart', h: 0xc8d0e0, p: 4 });
def('chart', { n: 'mappa digitale', w: 1, g: 'chart', h: 0x40c8ff, p: 20, u: 'chart' });
def('tmap', { n: 'mappa cifrata', w: 1, g: 'chart', h: 0xffb03a, p: 60, u: 'tmap' });
def('sosbottle', { n: 'capsula di soccorso', w: 1, g: 'capsule', h: 0xff8a3a, p: 40, u: 'sosopen' });
def('sos', { n: 'richiesta di soccorso', w: 1, g: 'chart', h: 0xff5a5a, p: 40, u: 'sosread' });
def('spnet', { n: 'rete a impulsi', w: 6, g: 'net', h: 0x7de8ff, p: 180, u: 'spnet' });
def('sextant', { n: 'sestante satellitare', w: 2, g: 'sextant', h: 0xffd84a, p: 26, u: 'sextant' });
def('spyglass', { n: 'binocolo digitale', w: 2, g: 'spyglass', h: 0x8a94a8, p: 32, u: 'spyglass' });
def('clock', { n: 'orologio analogico', w: 1, g: 'clock', h: 0xffd84a, p: 22, u: 'clock' });
def('dugchest', { n: 'forziere interrato', w: 200, g: 'safe', h: 0xd8a03a, cont: 'safe', p: 0 });
// --- Campi, filati, bivacco ---
def('seeds', { n: 'capsula di semi', np: 'capsule di semi', w: 0.1, st: 1, g: 'seeds', h: 0x7dff5a, p: 6, u: 'seeds' });
// piastra a pressione nei sotterranei: chi sa disinnescare la mette a dormire
def('ftrap', { n: 'piastra sospetta', w: 255, g: 'ftrap', h: 0xff5a5a, p: 0 });
def('crop', { n: 'coltura', w: 50, g: 'crop', h: 0x7dff5a, u: 'crop' });
def('wool', { n: 'vello sintetico', np: 'velli sintetici', w: 1, st: 1, g: 'wool', h: 0xf0f0f8, p: 8, u: 'spin' });
def('cotton', { n: 'balla di cotone', np: 'balle di cotone', w: 1, st: 1, g: 'wool', h: 0xe8f0e0, p: 7, u: 'spin' });
def('yarn', { n: 'bobina di filato', np: 'bobine di filato', w: 0.3, st: 1, g: 'yarn', h: 0xd8c8f0, p: 14, u: 'weave' });
def('wheat', { n: 'spiga idroponica', np: 'spighe idroponiche', w: 0.3, st: 1, g: 'wheat', h: 0xffd86a, p: 3, u: 'grind' });
food('veg', 'verdura idroponica', 'verdure idroponiche', 'veg', 0x6ad84a, 4, 3);
food('pie', 'torta sintetica', 'torte sintetiche', 'pizza', 0xd88a4a, 14, 8);
food('omelette', 'frittata clonata', 'frittate clonate', 'pizza', 0xffe06a, 8, 5);
def('egg', { n: 'uovo clonato', np: 'uova clonate', w: 0.2, st: 1, g: 'pearl', h: 0xf0e8d8, p: 3 });
def('campfire', { n: 'fuoco da bivacco', w: 10, g: 'campfire', h: 0xff8a3a, lt: 6, u: 'none' });
def('kindling', { n: 'accenditore', np: 'accenditori', w: 0.5, st: 1, g: 'kindling', h: 0xff8a3a, p: 3, u: 'kindling' });
def('bedroll', { n: 'sacco termico', w: 5, g: 'bedroll', h: 0x3a5a8a, p: 24, u: 'bedroll', dye: 1 });
// --- Trappole, fusti, bellezza ---
const trapk = (id, n, h, p, k) => def(id, { n, w: 2, g: 'trapkit', h, p, u: 'trapkit', trap: k });
trapk('trap_exp', 'carica per contenitori', 0xff7a2a, 28, 'exp'); trapk('trap_dart', 'dardo per contenitori', 0x8ad0ff, 18, 'dart'); trapk('trap_poi', 'fiala tossica per contenitori', 0x5ad85a, 34, 'poi');
def('keg', { n: 'fusto di stimolanti', w: 15, g: 'keg', h: 0x8a94a8, p: 90, u: 'keg' });
def('hairdye', { n: 'tintura per capelli', w: 1, g: 'dyes', h: 0xff3ad0, p: 30, u: 'hairdye' });
// --- Carta, giochi, vita di società ---
def('book', { n: 'quaderno digitale', w: 1, g: 'book', h: 0x5a8ad8, p: 12, u: 'book', dye: 1 });
def('dice', { n: 'dadi a led', w: 0.5, g: 'dice', h: 0x40f0ff, p: 8, u: 'dice' });
def('chess', { n: 'scacchiera olografica', w: 3, g: 'gameb', h: 0x40f0ff, p: 45, u: 'gameb', bd: 'chess' });
def('checkers', { n: 'dama olografica', w: 3, g: 'gameb', h: 0xff4ad8, p: 35, u: 'gameb', bd: 'dama' });
def('bboard', { n: 'bacheca cittadina', w: 80, g: 'bboard', h: 0x40f0ff, p: 120, u: 'bboard', blk: 1, lt: 3, furn: 1 });
// --- Arredi in più ---
fur('armoire', 'armadio a muro', 'armoire', 90, 0x4a5a7a, { blk: 1, cont: 'crate' });
fur('barrel', 'fusto da carico', 'barrel', 30, 0xc87a3a, { blk: 1, cont: 'crate' });
fur('desk', 'scrivania con terminale', 'desk', 110, 0x4a4a6a, { blk: 1, lt: 2 });
fur('throne', 'poltrona da corpo', 'throne', 240, 0xb83a5a);
fur('nightstand', 'comodino', 'nightst', 28, 0x6a5a8a, { blk: 1, cont: 'box' });
fur('statue', 'statua olografica', 'statue', 320, 0x40f0ff, { blk: 1, lt: 4 });
fur('aquarium', 'acquario mutante', 'aquarium', 280, 0x3aa0ff, { blk: 1, lt: 4 });
fur('foldscreen', 'paravento a led', 'foldscr', 70, 0xff4ad8, { blk: 1 });
fur('spinwheel', 'filatrice', 'spinwheel', 160, 0x8a94a8, { blk: 1, u: 'wheel', w: 20 });
fur('loomitem', 'telaio da casa', 'loom', 220, 0x8a7a5a, { blk: 1, u: 'loom', w: 30 });

// --- Sistemi classici: commesse, rubrica GPS, chip, nuclei di memoria, bolle di carico ---
def('bod', { n: 'commessa', w: 1, g: 'bod', h: 0xffd84a, p: 0, u: 'bod' });
def('gpsbook', { n: 'rubrica GPS', w: 1, g: 'gpsbook', h: 0x40f0ff, p: 380, u: 'gpsbook', dye: 1 });
def('pchip', { n: 'chip di potenziamento', w: 0.1, g: 'pchip', h: 0xff4ad8, p: 0, u: 'pchip' });
def('temper', { n: 'polvere di rinforzo', w: 1, g: 'temper', h: 0x8ad0ff, p: 0, u: 'temper', uses: 5 });
def('petcore', { n: 'nucleo di memoria', w: 1, g: 'petcore', h: 0x7dff5a, p: 0, u: 'petcore' });
def('commod', { n: 'bolla di carico', w: 1, g: 'bod', h: 0x8a94a8, p: 6, u: 'commod' });
def('swnode', { n: 'nodo infestato', w: 255, g: 'swnode', h: 0xffe14d, blk: 1, lt: 6, u: 'swnode' });
// --- Territori, arena, mercato, operazioni ---
def('relay', { n: 'antenna contesa', w: 255, g: 'relay', h: 0x40f0ff, blk: 1, lt: 6, u: 'relay' });
def('arenaterm', { n: 'terminale dell’arena', w: 255, g: 'arenaterm', h: 0xff4a5a, blk: 1, lt: 4, u: 'arenaterm' });
def('markterm', { n: 'terminale del mercato', w: 255, g: 'markterm', h: 0xffb03a, blk: 1, lt: 4, u: 'markterm' });
def('opnode', { n: 'nodo di controllo', w: 255, g: 'opnode', h: 0xff7a3a, blk: 1, lt: 5, u: 'opnode' });
// --- Fine anno ---
def('gift', { n: 'pacco di fine anno', w: 3, g: 'gift', h: 0xff3a5a, p: 0, cont: 'box' });
def('snowpile', { n: 'mucchio di neve', w: 2, g: 'snowpile', h: 0xf0f8ff, p: 0, u: 'snowball' });
def('globe', { n: 'sfera di neve', w: 1, g: 'globe', h: 0x40f0ff, p: 40, lt: 2, u: 'globe' });
food('panettone', 'panettone sintetico', 'panettoni sintetici', 'panettone', 0xd89a4a, 30, 12);
fur('xtree', 'albero di luci', 'xtree', 0, 0x3adf8a, { blk: 1, lt: 6 });

def('field', { n: 'barriera', w: 0, g: 'field' });

export function itemName(it, withAmt = true) {
  const t = ITEMS[it.t]; if (!t) return '?';
  if (it.nm) return it.nm;
  let n = t.n;
  const a = it.n || 1;
  if (t.st && a > 1) n = t.np || t.n;
  if (it.m && METALS[it.m]) n += ` di ${METALS[it.m].n.toLowerCase()}`;
  if (it.q) n += ` ${QUALITY[it.q]}`;
  if (it.of) n += ` ${it.of}`;
  if (withAmt && t.st && a > 1) n = `${a} ${n}`;
  return n;
}
export function itemHue(it) {
  if (it.h != null) return it.h;
  const t = ITEMS[it.t];
  if (it.m && METALS[it.m]) return METALS[it.m].h;
  return t.h;
}
export const itemWeight = (it) => (ITEMS[it.t].w || 0) * (it.n || 1);
export const stackKey = (it) => `${it.t}|${it.m || 0}|${it.h == null ? '' : it.h}|${it.sp == null ? '' : it.sp}|${it.nm || ''}`;
