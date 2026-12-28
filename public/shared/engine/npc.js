// Personaggi non giocanti: mercanti, banca, garage, medici, scorte, portali, taglie, porte.
import { dist, cheb, rnd, chance, pick, clamp, dirTo } from '../const.js';
import { ITEMS, METALS, REAGENTS, itemName, itemHue } from '../items.js';
import { SKILLS } from '../skills.js';
import { SPELLS, SPELL_IDS } from '../spells.js';
import { MOBS } from '../mobs.js';
import { CITIES } from '../map.js';
import { resaleCap, craftCost, MEMBER } from './economy.js';

const W = (k) =>
  Object.values(ITEMS)
    .filter(k)
    .map((t) => t.id);
const melee = W((t) => t.wp && t.hp && !t.wp.ammo && t.mat === 'ingot'),
  guns = W((t) => t.wp?.ammo),
  plate = W((t) => t.ar && t.mat === 'ingot'),
  soft = W((t) => t.ar && t.mat === 'leather'),
  clothes = W((t) => t.cloth && t.p > 0);
const GEM = ['gem', 'ruby', 'starsap', 'diamond'],
  FOOD = ['ration', 'noodles', 'steak', 'pizza', 'burger', 'fishsteak'],
  FURN = W((t) => t.furn);

export const SHOPS = {
  banker: { ti: 'consulente bancario', cl: [0x2a2e4a, 0xffe14d], teach: [], say: ['Benvenuto alla Banca Cromia.'] },
  healer: {
    ti: 'ripperdoc',
    cl: [0xe8f0f0, 0x5affc0],
    sell: ['medikit', 'p_heal_l', 'p_heal', 'p_cure_l', 'p_cure', 'p_ref', 'nanofluid', 'isolante'],
    buy: ['medikit', 'p_heal_l', 'p_heal', 'p_heal_g', 'p_cure', 'p_cure_g'],
    teach: ['healing', 'anatomy', 'spirit'],
  },
  smith: {
    ti: 'metallurgico',
    cl: [0x6a4a3a, 0xff7a2a],
    sell: [
      'ingot',
      'smithhammer',
      'pickaxe',
      'tinkertools',
      ...melee.slice(0, 8),
      'buckler',
      'riot',
      'kite',
      'anvilitem',
      'forgeitem',
    ],
    buy: ['ingot', 'ore', ...melee, ...plate, 'smithhammer', 'pickaxe'],
    teach: ['smith', 'mining', 'armslore'],
  },
  arms: {
    ti: 'armiere',
    cl: [0x3a3a48, 0xff3a5a],
    sell: [...melee, ...guns, 'ammo', 'cell', 'gunkit', 'qstaff'],
    buy: [...melee, ...guns, 'ammo', 'cell', 'qstaff', 'blackstaff'],
    teach: ['swords', 'maces', 'fencing', 'guns', 'tactics', 'gunsmith', 'armslore'],
  },
  armor: {
    ti: 'corazziere',
    cl: [0x4a5a6a, 0x7ac8ff],
    sell: [
      ...soft,
      'fib_hands',
      'fib_arms',
      'fib_legs',
      'fib_torso',
      'cmp_head',
      'cmp_legs',
      'cmp_torso',
      'plt_neck',
      'plt_hands',
      'plt_arms',
      'plt_head',
      'plt_legs',
      'plt_torso',
      'buckler',
      'riot',
      'kite',
      'energy',
    ],
    buy: [...soft, ...plate],
    teach: ['parry', 'tactics', 'armslore'],
  },
  tailor: {
    ti: 'sarto',
    cl: [0xc83a8a, 0xffffff],
    sell: [...clothes, 'shades', 'bolt', 'cloth', 'sewkit', 'scissors', 'dyes', 'boots', 'sneakers'],
    buy: [...clothes, 'cloth', 'bolt', 'leather', 'hide', ...soft],
    teach: ['tailor'],
  },
  chem: {
    ti: 'chimico',
    cl: [0xe0f0d0, 0x7dff3a],
    sell: [
      'vial',
      'mortar',
      'p_heal_l',
      'p_cure_l',
      'p_ref',
      'p_agi',
      'p_str',
      'p_night',
      'p_exp',
      'p_poi_l',
      ...REAGENTS,
    ],
    buy: ['vial', ...W((t) => t.pot)],
    teach: ['alchemy', 'poison'],
  },
  hacker: {
    ti: 'netrunner',
    cl: [0x2a2440, 0x40f0ff],
    sell: ['deck', 'gpstag', 'writer', 'blankshard', 'robe', 'visor', ...REAGENTS],
    shards: 4,
    buy: ['deck', 'gpstag', 'blankshard', 'shard', ...REAGENTS],
    teach: ['hacking', 'evalint', 'resist', 'meditation', 'inscribe'],
  },
  provision: {
    ti: 'negoziante',
    cl: [0x8a6a3a, 0xffb03a],
    sell: [
      'bag',
      'pack',
      'box',
      'crate',
      'torch',
      'ration',
      'noodles',
      'pickaxe',
      'hatchet',
      'scissors',
      'sewkit',
      'rod',
      'key',
      'lockpick',
      'dyes',
      'medikit',
      'ammo',
      'skillet',
      'dough',
    ],
    buy: ['bag', 'pack', 'box', 'crate', 'torch', 'rod', 'polymer', 'gem', 'circuit', 'spring', ...FOOD],
    teach: ['lumber', 'cooking', 'tracking'],
  },
  tinker: {
    ti: 'elettronico',
    cl: [0x3a5a6a, 0x3ac8e0],
    sell: [
      'tinkertools',
      'circuit',
      'spring',
      'lockpick',
      'visor',
      'key',
      'nailgun',
      'gunkit',
      'scissors',
      'pickaxe',
      'hatchet',
      'deck',
      'gpstag',
      'keytar',
      'drumpad',
    ],
    buy: ['circuit', 'spring', 'lockpick', 'visor', 'tinkertools', 'keytar', 'drumpad', 'gpstag', 'ring', 'shades'],
    teach: ['tinker', 'lockpick', 'detect'],
  },
  estate: { ti: 'agente immobiliare', cl: [0x2a4a6a, 0x40f0ff], say: ['Una casa tutta tua, lontano dai vicoli.'] },
  bar: {
    ti: 'barista',
    cl: [0x2a2030, 0xff3ad0],
    sell: ['beer', 'burger', 'pizza', 'noodles'],
    buy: ['fishsteak', 'steak'],
    teach: ['begging', 'music', 'snooping'],
    say: ['Cosa ti verso?', 'Qui la musica non si ferma mai.'],
  },
  garage: {
    ti: 'maestro di droni',
    cl: [0x6a5a3a, 0xffb03a],
    sell: ['ration'],
    buy: [],
    teach: ['taming', 'lore', 'vet'],
  },
  dealer: { ti: 'concessionaria di veicoli', cl: [0x1c2a4a, 0x40f0ff], sell: [], buy: [], teach: [] },
  carpenter: {
    ti: 'assemblatore',
    cl: [0x7a5a3a, 0xe0a03a],
    sell: ['nailgun', 'polymer', 'hatchet', ...FURN.slice(0, 9), 'trainer'],
    buy: ['polymer', 'crate', 'box', 'locker', ...FURN],
    teach: ['carpentry', 'lumber'],
  },
  jeweler: {
    ti: 'gioielliere',
    cl: [0x4a3a8a, 0xb0a0ff],
    sell: [...GEM, 'ring', 'shades'],
    buy: [...GEM, 'ring', 'shades'],
    teach: ['armslore'],
  },
  noodle: {
    ti: 'cuoco',
    cl: [0xf0e8d8, 0xff5a3a],
    sell: ['noodles', 'steak', 'fishsteak', 'dough', 'skillet', 'rawmeat', 'burger'],
    buy: ['fish', 'rawfish', 'rawmeat', ...FOOD],
    teach: ['cooking'],
  },
  music: {
    ti: 'synther',
    cl: [0xff4ad8, 0x40e0ff],
    sell: ['keytar', 'drumpad'],
    buy: ['keytar', 'drumpad'],
    teach: ['music', 'provoke', 'peace'],
  },
  guild: {
    ti: 'notaio delle gilde',
    cl: [0x5a2a5a, 0xff4ad8],
    sell: ['guilddeed', 'vendordeed', 'trashbin'],
    buy: [],
    say: ['Fondare una gilda richiede un nome e molti amici.'],
  },
  hotel: {
    ti: 'portiere',
    cl: [0x4a2a6a, 0xa04aff],
    sell: ['ration', 'beer'],
    buy: [],
    say: ['Qui puoi disconnetterti al sicuro.'],
  },
  trainer: {
    ti: 'istruttore',
    cl: [0x8a2a2a, 0xffffff],
    sell: ['qstaff', 'buckler', 'medikit', 'trainer'],
    buy: [],
    teach: ['swords', 'maces', 'fencing', 'guns', 'wrestling', 'tactics', 'parry', 'anatomy', 'healing'],
  },
  fisher: {
    ti: 'pescatore',
    cl: [0x3a5a7a, 0x3aa0ff],
    sell: ['rod', 'fishsteak', 'rawfish'],
    buy: ['fish', 'rawfish', 'fishsteak'],
    teach: ['fishing'],
  },
  fence: {
    ti: 'ricettatore',
    cl: [0x2a1a3a, 0xb04aff],
    sell: [
      'lockpick',
      'p_poi_l',
      'p_poi',
      'p_exp',
      'hood',
      'knife',
      'kryss',
      'knuckles',
      'armblade',
      'mpistol',
      'vendordeed',
    ],
    buy: [...melee, ...guns, ...plate, ...soft, ...GEM, 'deck', 'gpstag', 'ring', 'visor', 'circuit'],
    teach: ['stealing', 'snooping', 'hiding', 'stealth', 'lockpick', 'poison'],
  },
  smuggler: {
    ti: 'contrabbandiera',
    cl: [0x1a1a24, 0xff3a5a],
    sell: ['p_heal_g', 'p_cure_g', 'p_exp', 'p_str', 'p_agi', 'lockpick', 'cell', 'ammo', 'medikit', 'gpstag', ...GEM],
    shards: 8,
    buy: [...melee, ...guns, ...plate, ...GEM, 'ring', 'visor', 'deck'],
    teach: ['lockpick', 'hiding', 'stealth'],
  },
  wanderhealer: {
    ti: 'medico errante',
    cl: [0xd8e0e0, 0x5affc0],
    sell: ['medikit', 'p_heal_l', 'p_cure_l'],
    buy: [],
    teach: ['healing', 'anatomy'],
  },
};
export const toCity = (i) =>
  i === 4 ? 'al Covo dei Senza Nome' : `${/^A/.test(CITIES[i].n) ? 'ad' : 'a'} ${CITIES[i].n}`;
const BULKY = 60; // pezzi non impilabili per volta: riempiono lo zaino
const PETS = { strider: 700, strider2: 2400, mule: 650, dog: 170, cat: 132 };
export const BARKS = [
  'Hai sentito? Un’altra IA è impazzita alla Fabbrica Omega.',
  'La pioggia acida rovina i circuiti.',
  'Non passare di lì dopo il tramonto.',
  'CromiaSec arriva sempre dopo. Tranne quando serve a loro.',
  'Dicono che nel Silo Nove ci sia una cannoniera d’assalto che pensa da sola.',
  'Mio cugino ha comprato casa in periferia. Non l’ho più visto.',
  'Occhio allo zaino, qui rubano tutto.',
  'I noodles sono buoni, ma non chiedere cosa c’è dentro.',
  'Il Covo dei Senza Nome? Mai sentito.',
  'Ho visto un predone rosso sulla statale.',
  'Le hoverbike del garage sono a buon prezzo.',
  'La Banca Cromia non dorme mai.',
  'Se muori, cerca una capsula di clonazione.',
  'Stasera al Bar Frequenza suonano dal vivo.',
  'Il chip di memoria mi pizzica. Cambia il tempo.',
  'A Kelvin raffreddano i server aprendo la finestra.',
  'Per Isola Cobalto c’è il ponte, ma io prendo il portale.',
  'Oltre la Dorsale il segnale sparisce. E anche la gente.',
  'A Miraggio l’acqua costa più dei chip.',
  'Se resti senza vita fuori città, segui i lampioni: portano sempre a una capsula.',
  'Le pedane blu sulla costa portano alle isole. Alcune, almeno.',
];

const M = {
  initDoors() {
    this.doorIds = [];
    for (const d of this.map.doors) {
      const it = this.item('door', { ns: 1, nd: 1, b: d.b, h: this.map.buildings[d.b].sign || 0x6a7488 });
      this.ground(it, d.x, d.y);
    }
  },
  initNpcs() {
    for (const d of this.map.npcs) this.spawnNpc(d);
  },
  spawnNpc(d) {
    let x = d.x,
      y = d.y;
    if (this.tileBlocked(x, y) || this.occupied({}, x, y)) {
      const p = this.freeNear(x, y, 4);
      if (!p) return;
      [x, y] = p;
    }
    if (d.v === 'patrol') {
      const g = this.spawnMob('guard', x, y, { npc: 1, npcDef: d, city: d.city, r: d.w });
      g.title = 'agente CromiaSec';
      return;
    }
    const S = SHOPS[d.v];
    const m = this.spawnMob('npc', x, y, { npc: 1, npcDef: d, city: d.city, r: d.w || 2, bid: d.b });
    const c1 = S ? S.cl[0] : undefined;
    if (S) {
      m.vendor = d.v === 'wanderhealer' ? 'healer' : d.v;
      m.vt = d.v;
      m.title = S.ti;
      m.stock = null;
    } else if (d.v === 'escort') this.makeEscort(m);
    else
      m.title = pick(
        [
          'programmatore',
          'corriere',
          'operaio',
          'turista',
          'fattorino',
          'grafico',
          'tecnico',
          'spacciatore di ricambi',
          'studentessa',
          'tassista',
        ].filter((t) => (m.female ? t !== 'fattorino' : t !== 'studentessa')),
      );
    this.dress(
      m,
      chance(0.5) ? 'shirt' : 'tank',
      S ? S.cl[1] : pick([0xe03a9a, 0x3a6ad8, 0xd8a03a, 0x4a4a5a, 0xd8d8e8, 0x3ac8a0]),
    );
    this.dress(m, m.female && chance(0.4) ? 'skirt' : 'pants', pick([0x2a2e4a, 0x3a3a3a, 0x4a3a5a, 0x5a5a6a]));
    this.dress(m, chance(0.5) ? 'boots' : 'sneakers', pick([0x2a2430, 0xe8e8f0]));
    if (S || chance(0.55))
      this.dress(
        m,
        ['healer', 'hacker', 'chem', 'wanderhealer', 'estate', 'banker'].includes(d.v) ? 'trench' : 'jacket',
        c1 ?? pick([0x3a3444, 0xe03a9a, 0x2a4a6a, 0x6a2a2a, 0xd8a03a]),
      );
    if (chance(0.3)) this.dress(m, pick(['shades', 'visor', 'cap', 'bandana']), pick([0x40f0ff, 0xff4ad8, 0xffb03a]));
    if (['smith', 'noodle', 'bar', 'fisher'].includes(d.v)) this.dress(m, 'apron', S.cl[0]);
    this.mobChanged(m);
  },
  makeEscort(m) {
    const h = CITIES[m.city] || CITIES[0],
      far = (c) => cheb(c.cx, c.cy, h.cx, h.cy),
      o = CITIES.filter((c) => c.id !== m.city)
        .sort((a, b) => far(a) - far(b))
        .slice(0, 3);
    m.escort = pick(o).id;
    m.fare = Math.round(320 + far(CITIES[m.escort]) * 1.6);
    m.title = 'in cerca di una scorta';
    m.escortOf = 0;
  },

  escortThink(m) {
    const n = this.now;
    const o = this.mobs.get(m.escortOf);
    if (!o || o.dead || dist(m, o) > 30) {
      this.say(m, 'Mi hai abbandonato! Troverò qualcun altro.');
      m.escortOf = 0;
      return this.recycle(m, 20000);
    }
    if (n > (m.nextMove || 0) && dist(m, o) > 1) {
      m.pace = dist(m, o) > 3 ? 200 : 360;
      m.nextMove = n + m.pace;
      this.toward(m, o.x, o.y, 1);
    }
    const c = this.map.cityAt(m.x, m.y);
    if (c && c.id === m.escort) {
      const pay = m.fare + rnd(0, 200);
      this.say(m, `Eccoci ${toCity(c.id)}! Grazie, ecco ${pay} crediti.`);
      this.payout(o, pay);
      this.award(o, Math.min(o.fame + 1500, 6000), Math.min(o.karma + 2000, 8000));
      this.snd(o, 'coins');
      m.escortOf = 0;
      m.escort = null;
      this.recycle(m, 25000);
    }
  },
  recycle(m, ms) {
    const d = m.npcDef;
    this.after(ms, () => {
      if (!m.gone) this.deleteMob(m);
      this.spawnNpc(d);
    });
  },

  // --- Ascolto delle parole chiave -----------------------------------------------------------------------------
  npcHear(m, l) {
    let v = null,
      bd = 99;
    for (const o of this.mobsNear(m.x, m.y, 6))
      if ((o.vendor || o.escort != null) && o !== m && !o.dead) {
        const d = dist(m, o);
        if (d < bd) {
          bd = d;
          v = o;
        }
      }
    if (/\b(banca|banco|bank)\b/.test(l)) {
      for (const o of this.mobsNear(m.x, m.y, 8)) if (o.vendor === 'banker') return this.openBank(m);
    }
    const amt = l.match(/\b(ritira|withdraw|assegno|check)\s+(\d+)/);
    if (amt)
      for (const o of this.mobsNear(m.x, m.y, 8))
        if (o.vendor === 'banker') return this.withdraw(m, o, +amt[2], /assegno|check/.test(amt[1]));
    if (/\b(saldo|balance)\b/.test(l))
      for (const o of this.mobsNear(m.x, m.y, 8))
        if (o.vendor === 'banker') return this.say(o, `Il tuo saldo è di ${this.bankCredits(m)} crediti.`);
    if (!v) return;
    if (v.escort != null && !v.vendor && /\b(accetto|vengo|ti porto|i accept|i will take (thee|you))\b/.test(l))
      return this.startEscort(m, v);
    if (v.escort != null && !v.vendor && /\b(dove|destinazione|where|destination)\b/.test(l))
      return this.say(v, `Devo andare ${toCity(v.escort)}. Mi accompagni?`);
    if (/\b(compra|comprare|buy)\b/.test(l)) return this.openShop(m, v, 'buy');
    if (/\b(vendi|vendere|vendo|sell)\b/.test(l)) return this.openShop(m, v, 'sell');
    if (/\b(insegna|impara|imparare|train|teach|learn)\b/.test(l)) return this.trainMenu(m, v);
    if (/\b(garage|parcheggia|park|stable|claim|ritira)\b/.test(l) && v.vendor === 'garage')
      return this.garageMenu(m, v);
    if (/\b(ciao|salve|buonasera|hello|hi|hail)\b/.test(l)) {
      v.d = dirTo(v.x, v.y, m.x, m.y);
      return this.say(v, pick([`Ciao, ${m.name}.`, 'Salve. Hai bisogno di qualcosa?', 'Buonasera, straniero.']));
    }
  },
  startEscort(m, v) {
    if (v.escortOf) return this.say(v, 'Ho già una scorta.');
    for (const o of this.mobs.values()) if (o.escortOf === m.id) return this.say(v, 'Stai già accompagnando qualcuno.');
    v.escortOf = m.id;
    this.say(v, `Fai strada! Andiamo ${toCity(v.escort)}.`);
  },

  // --- Menu del mercante ----------------------------------------------------------------------------------------------
  vendorMenu(m, v) {
    if (v.vendor === 'player') return this.pvMenu(m, v);
    if (v.vt === 'dealer') return this.dealerMenu(m, v);
    const S = SHOPS[v.vt || v.vendor];
    if (!S) return;
    v.d = dirTo(v.x, v.y, m.x, m.y);
    this.near(v.x, v.y, { t: 'mv', id: v.id, x: v.x, y: v.y, d: v.d, r: 0 });
    const b = [];
    if (v.vendor === 'banker')
      b.push(['bank', 'Apri la cassetta di sicurezza'], ['bal', 'Saldo'], ['chk', 'Crea chip al portatore']);
    if (v.vendor === 'garage')
      b.push(
        ['pets', 'Compra un drone o una hoverbike'],
        ['stable', 'Parcheggia un drone'],
        ['claim', 'Ritira un drone'],
      );
    if (v.vendor === 'estate') b.push(['house', 'Contratti immobiliari']);
    if (S.sell?.length) b.push(['buy', 'Compra']);
    if (S.buy?.length) b.push(['sell', 'Vendi']);
    if (S.teach?.length) b.push(['train', 'Addestrati']);
    if (v.vendor === 'healer') b.push(['heal', 'Curami (gratis)']);
    b.push(...this.extraMenu(m, v));
    this.gump(
      m,
      {
        key: 'vm',
        ti: `${v.name}, ${v.title}`,
        w: 280,
        el: [
          { k: 'p', x: pick(S.say || ['Dimmi pure.', 'Guarda con calma.', 'Prezzi onesti, o quasi.']) },
          { k: 'menu', l: b },
        ],
      },
      (k) => {
        if (v.gone || dist(m, v) > 8) return;
        if (this.extraPick(m, v, k)) return;
        if (k === 'buy' || k === 'sell') return this.openShop(m, v, k);
        if (k === 'train') return this.trainMenu(m, v);
        if (k === 'bank') return this.openBank(m);
        if (k === 'bal') return this.say(v, `Il tuo saldo è di ${this.bankCredits(m)} crediti.`);
        if (k === 'pets') return this.petShop(m, v);
        if (k === 'stable') return this.stablePet(m, v);
        if (k === 'claim') return this.garageMenu(m, v);
        if (k === 'house') return this.houseShop(m, v);
        if (k === 'chk')
          return this.gump(
            m,
            {
              key: 'chk',
              ti: 'Chip al portatore',
              w: 280,
              el: [
                { k: 'in', id: 'n', x: 'Importo (minimo 5000)', v: '5000' },
                {
                  k: 'btns',
                  l: [
                    ['ok', 'Crea'],
                    ['no', 'Annulla'],
                  ],
                },
              ],
            },
            (b2, q) => {
              if (b2 === 'ok') this.withdraw(m, v, Math.floor(+q.n || 0), true);
            },
          );
        if (k === 'heal') {
          if (this.isCrim(m) || this.isRed(m)) return this.say(v, 'Non curo i criminali.');
          if (m.poison) this.curePoison(m);
          if (m.hits < m.maxHits) {
            m.hits = m.maxHits;
            this.hitsChanged(m);
            this.fx('heal', { x: m.x, y: m.y, id: m.id, big: 1 });
            this.snd(m, 'heal');
          }
          this.say(v, 'Come nuovo. O quasi.');
        }
      },
    );
  },
  // voci in più di qualche mestiere
  extraMenu(m, v) {
    const L = [];
    if (v.vt === 'fisher') L.push(['boats', 'Barche']);
    if (v.vt === 'fisher' && this.sellVehs(m, v).length) L.push(['bsell', 'Vendi una barca']);
    if (v.vt === 'fence') L.push(['clean', 'Ripulisci un veicolo rubato']);
    return L;
  },
  extraPick(m, v, k) {
    if (k === 'boats') this.catalog(m, 1);
    else if (k === 'bsell') this.sellVehGump(m, v);
    else if (k === 'clean') this.cleanVeh(m, v);
    else return false;
    return true;
  },
  stockOf(v) {
    const S = SHOPS[v.vt || v.vendor];
    if (!v.stock || this.now > v.restock) {
      v.restock = this.now + 12 * 60000;
      const old = v.stock || {};
      v.stock = {};
      for (const t of new Set(S.sell || [])) {
        const max = Math.min(999, old[t] && old[t].n <= 0 ? old[t].max * 2 : old[t]?.max || (ITEMS[t].st ? 200 : 20));
        v.stock[t] = { n: max, max };
      }
      if (S.shards) {
        v.shardL = SPELL_IDS.filter((q) => SPELLS[q].c <= S.shards);
      }
    }
    return v.stock;
  },
  price(t) {
    return Math.max(1, ITEMS[t].p);
  },
  openShop(m, v, k) {
    const S = SHOPS[v.vt || v.vendor];
    if (!S || v.vendor === 'player') return;
    const s = this.sess(m);
    if (!s) return;
    if (k === 'buy') {
      if (!S.sell?.length) return this.say(v, 'Non vendo nulla.');
      const st = this.stockOf(v);
      this.out(s, {
        t: 'shop',
        m: 'buy',
        v: v.id,
        ti: `${v.name}, ${v.title}`,
        cr: this.credits(m),
        bk: this.bankCredits(m),
        w: this.gearNow(m),
        l: [
          ...Object.entries(st).map(([t, q]) => ({
            k: t,
            i: t,
            nm: ITEMS[t].n,
            h: ITEMS[t].h,
            p: this.price(t),
            a: q.n,
          })),
          ...(v.shardL || []).map((sp) => ({
            k: 'sp:' + sp,
            i: 'shard',
            nm: `datashard: ${SPELLS[sp].n}`,
            h: ITEMS.shard.h,
            p: SPELLS[sp].c * 13 + 1,
            a: 20,
          })),
        ],
      });
    } else {
      if (!S.buy?.length) return this.say(v, 'Non compro nulla.');
      const p = this.pack(m),
        l = [];
      for (const it of this.deep(p))
        if (S.buy.includes(it.t) && !it.bl && !(it.items && it.items.length) && l.length < 60)
          l.push({
            id: it.id,
            i: it.t,
            nm: itemName(it, false),
            h: itemHue(it),
            n: it.n,
            p: this.sellPrice(it),
            ...this.gearStats(it),
          });
      if (!l.length) return this.say(v, 'Non hai niente che mi interessi.');
      this.out(s, { t: 'shop', m: 'sell', v: v.id, ti: `${v.name}, ${v.title}`, w: this.gearNow(m), l });
    }
  },
  // danno e protezione di un pezzo vero, con metallo, fattura e pregi già riconosciuti
  gearStats(it) {
    const T = ITEMS[it.t],
      r = {};
    if (T.wp?.max) {
      const plus = (it.m ? METALS[it.m].dmg : 0) + (it.mg?.d && it.idd ? it.mg.d * 2 - 1 : 0),
        q = 1 + (it.q || 0) * 0.15;
      r.d = [T.wp.min, T.wp.max].map((n) => Math.round(n * q + plus));
    }
    if (T.ar) r.ar = Math.round(this.pieceAR(it.mg && !it.idd ? { ...it, mg: null } : it));
    return r;
  },
  // quello che si ha addosso, per il confronto nei negozi: arma (o pugni) e protezione di ogni pezzo
  gearNow(m) {
    const w = this.weapon(m),
      fist = this.skill(m, 'wrestling'),
      ar = {};
    for (const l of ['neck', 'hands', 'arms', 'head', 'legs', 'torso']) {
      const it = this.eq(m, l);
      if (it) ar[l] = this.gearStats(it).ar || 0;
    }
    const sh = this.shield(m);
    if (sh) ar.shield = this.gearStats(sh).ar || 0;
    return {
      d: w ? this.gearStats(w).d : [2 + Math.floor(fist / 16), 4 + Math.floor(fist / 6)],
      s: w ? ITEMS[w.t].wp.spd : Math.round(30 + fist / 5),
      ar,
    };
  },
  sellPrice(it) {
    let p = it.t === 'shard' && it.sp ? (SPELLS[it.sp].c * 13) / 2 : ITEMS[it.t].p / 2;
    p = Math.min(p, resaleCap(it.t, it.t === 'shard' ? it.sp : null));
    if (it.m) p *= 1 + it.m * 0.25;
    if (it.q === 1) p *= 1.3;
    if (it.q === -1) p *= 0.6;
    if (it.mg) p += (it.mg.d || it.mg.a || 0) * 60;
    return Math.max(1, Math.floor(p));
  },
  buyItems(m, id, l) {
    const v = this.mobs.get(id);
    if (!v || !v.vendor || v.vendor === 'player' || dist(m, v) > 8 || m.dead || !Array.isArray(l)) return;
    if (!SHOPS[v.vt || v.vendor]) return;
    const st = this.stockOf(v);
    let tot = 0;
    const ok = [];
    for (const [k, c] of l.filter(Array.isArray).slice(0, 40)) {
      const n = clamp(Math.floor(+c || 0), 0, 999);
      if (!n) continue;
      if (String(k).startsWith('sp:')) {
        const sp = k.slice(3);
        if (!v.shardL?.includes(sp)) continue;
        const q = Math.min(n, 20);
        tot += q * (SPELLS[sp].c * 13 + 1);
        ok.push(['shard', q, { sp }]);
      } else {
        const S = st[k];
        if (!S) continue;
        // quello che non si impila si consegna un pezzo alla volta: c'è un limite, e si paga solo ciò che si riceve
        const max = ITEMS[k].st ? 999 : BULKY,
          q = Math.min(n, S.n, max);
        if (!q) continue;
        if (n > max && S.n > max) this.say(v, `Più di ${max} pezzi per volta non te li posso dare.`);
        tot += q * this.price(k);
        ok.push([k, q]);
      }
    }
    if (!tot) return;
    if (!this.pay(m, tot)) return this.say(v, 'Non hai abbastanza crediti.');
    for (const [t, n, o] of ok) {
      if (st[t] && !o) st[t].n -= n;
      if (ITEMS[t].st) this.give(m, t, n, o || {});
      else for (let i = 0; i < n; i++) this.give(m, t, 1, o || {});
    }
    {
      const R = m.reg || (m.reg = {}),
        k = `${v.city}.${v.vt || v.vendor}`;
      R[k] = (R[k] || 0) + 1;
      const cut = R[k] > 8 ? Math.floor(tot * 0.05) : 0;
      if (cut) this.payout(m, cut);
      this.say(
        v,
        `In totale ${tot} crediti. ${cut ? `Per te ${cut} indietro: sei di casa.` : 'Grazie per l’acquisto.'}`,
      );
    }
    this.snd(m, 'coins');
  },
  // quota per chi è iscritto alla corporazione del mercante: un decimo in più, ma mai tanto da guadagnare
  // su un pezzo fatto con materiali comprati, che un iscritto paga meno degli altri
  guildShare(it, p) {
    const c = it.m || it.mg ? Infinity : craftCost(it.t, it.t === 'shard' ? it.sp : null);
    return Math.max(0, Math.min(p * 0.1, c * MEMBER - p));
  },
  sellItems(m, id, l) {
    const v = this.mobs.get(id);
    if (!v || !v.vendor || v.vendor === 'player' || dist(m, v) > 8 || m.dead || !Array.isArray(l)) return;
    const S = SHOPS[v.vt || v.vendor];
    if (!S) return;
    let tot = 0,
      share = 0;
    for (const [i, c] of l.filter(Array.isArray).slice(0, 60)) {
      const it = this.items.get(i);
      if (
        !it ||
        this.root(it) !== m ||
        this.inBank(it) ||
        it.c === m.id ||
        it.bl ||
        !S.buy?.includes(it.t) ||
        it.items?.length
      )
        continue;
      const n = clamp(Math.floor(+c || 0), 0, it.n);
      if (!n) continue;
      const p = this.sellPrice(it);
      tot += n * p;
      share += n * this.guildShare(it, p);
      it.n -= n;
      this.itemChanged(it);
    }
    this.share = Math.floor(share + 1e-9);
    if (tot) {
      this.payout(m, tot);
      this.say(v, `Ecco ${tot} crediti.`);
      this.snd(m, 'coins');
    }
  },
  trainMenu(m, v) {
    const S = SHOPS[v.vt || v.vendor];
    if (!S?.teach?.length) return this.say(v, 'Non ho nulla da insegnarti.');
    const l = S.teach.map((k) => {
      const c = this.skill(m, k),
        t = Math.min(30, 100),
        n = Math.max(0, Math.round((t - c) * 10));
      return {
        x: SKILLS[k].name,
        s: n > 0 ? `da ${c.toFixed(1)} a 30.0 per ${n} crediti` : 'Sai già tutto quello che posso insegnarti',
        b: n > 0 ? [[k, 'Impara']] : [],
      };
    });
    this.gump(m, { key: 'train', ti: 'Addestramento', w: 340, el: [{ k: 'list', l }] }, (k) => {
      if (!S.teach.includes(k) || dist(m, v) > 8) return;
      let n = Math.max(0, Math.round((30 - this.skill(m, k)) * 10));
      n = Math.min(n, Math.round((700 - this.total(m)) * 10));
      if (n <= 0) return this.sys(m, 'Hai raggiunto il limite totale di abilità.');
      if (!this.pay(m, n)) return this.say(v, 'Non hai abbastanza crediti.');
      m.skills[k] = Math.round((this.skill(m, k) + n / 10) * 10) / 10;
      m.s.dSk.add(k);
      m.dSt = true;
      this.snd(m, 'coins');
      this.say(v, 'Ecco, ora ne sai quanto basta per non farti male.');
    });
  },

  openBank(m) {
    if (m.dead) return;
    if (this.isCrim(m)) return this.sys(m, 'La banca non serve i criminali.');
    m.bankAt = 1;
    const b = this.items.get(m.bank);
    this.openCont(m, b, 'Cassetta di sicurezza');
    this.snd(m, 'box', 6);
  },
  withdraw(m, v, n, chk) {
    if (!(n > 0)) return;
    if (chk && n < 5000) return this.say(v, 'Un chip vale almeno 5000 crediti.');
    if (this.isCrim(m)) return;
    if (this.bankCredits(m) < n || !this.payBank(m, n)) return this.say(v, 'Fondi insufficienti.');
    if (chk) {
      m.bankAt = 1;
      this.putIn(this.item('check', { val: n }), this.items.get(m.bank));
      this.say(v, `Ho messo un chip da ${n} crediti nella tua cassetta.`);
    } else {
      this.payout(m, n);
      this.say(v, `Ecco ${n} crediti.`);
    }
    this.snd(m, 'coins');
  },

  petShop(m, v) {
    this.gump(
      m,
      {
        key: 'petshop',
        ti: 'Droni e hoverbike',
        w: 320,
        el: [
          {
            k: 'list',
            l: Object.entries(PETS).map(([k, p]) => ({
              x: MOBS[k].n.replace(/^un[oa']? /, ''),
              s: `${p} crediti`,
              b: [[k, 'Compra']],
            })),
          },
        ],
      },
      (k) => {
        if (!PETS[k] || dist(m, v) > 8) return;
        if (this.pets(m).length >= 5) return this.say(v, 'Hai già troppi droni al seguito.');
        if (!this.pay(m, PETS[k])) return this.say(v, 'Non hai abbastanza crediti.');
        const p = this.freeNear(m.x, m.y, 2) || [m.x, m.y];
        const o = this.spawnMob(k, p[0], p[1], { owner: m.id, tamed: 1, order: 'follow', loyal: 100 });
        this.mobChanged(o);
        this.snd(m, 'coins');
        this.say(v, 'Trattalo bene. Doppio clic per salire in sella o aprire il carico.');
      },
    );
  },
  stablePet(m, v) {
    this.sys(m, 'Quale drone vuoi parcheggiare?');
    this.target(m, { k: 'mob' }, (r) => {
      const o = r?.m;
      if (!o || o.owner !== m.id || o.summon || o.pl) return this.say(v, 'Quello non è tuo.');
      if (dist(o, v) > 8) return this.say(v, 'Portalo più vicino.');
      if ([...this.limbo.values()].filter((q) => q.owner === m.id && q.limbo === 'stable').length >= 8)
        return this.say(v, 'Hai già troppi droni parcheggiati.');
      if (o.equip.pack && this.items.get(o.equip.pack).items.length) return this.say(v, 'Prima svuota il carico.');
      if (!this.pay(m, 30)) return this.say(v, 'Costa 30 crediti.');
      this.toLimbo(o, 'stable');
      this.say(v, 'Lo tengo al sicuro.');
    });
  },
  garageMenu(m, v) {
    const l = [...this.limbo.values()].filter((o) => o.owner === m.id && o.limbo === 'stable');
    if (!l.length) return this.say(v, 'Non hai droni parcheggiati.');
    this.gump(
      m,
      {
        key: 'gar',
        ti: 'Droni parcheggiati',
        w: 300,
        el: [{ k: 'list', l: l.map((o) => ({ x: this.nameOf(o), b: [[String(o.id), 'Ritira']] })) }],
      },
      (k) => {
        const o = this.limbo.get(+k);
        if (!o || o.owner !== m.id || o.limbo !== 'stable') return;
        if (this.pets(m).length >= 5) return this.say(v, 'Hai già troppi droni al seguito.');
        const p = this.freeNear(m.x, m.y, 2) || [m.x, m.y];
        o.order = 'follow';
        o.hits = o.maxHits;
        o.loyal = 100;
        this.fromLimbo(o, p[0], p[1]);
      },
    );
  },

  npcGive(m, o, it) {
    if (o.owner === m.id && !o.pl) {
      if (ITEMS[it.t].food || ['circuit', 'rawmeat', 'cell', 'fish', 'rawfish'].includes(it.t)) {
        o.loyal = 100;
        this.items.delete(it.id);
        this.over(o, '*sembra soddisfatto*', '#7dff5a', m);
        o.hits = Math.min(o.maxHits, o.hits + 10);
        this.hitsChanged(o);
        return true;
      }
      if (o.equip.pack) {
        this.putIn(it, this.items.get(o.equip.pack));
        return true;
      }
      return false;
    }
    if (o.vendor === 'player') return this.pvGive(m, o, it);
    if ((o.tp === 'guard' || o.vendor === 'banker') && it.t === 'implant') return this.claimBounty(m, it, o);
    if (o.vendor && it.t === 'credit') {
      const S = SHOPS[o.vt || o.vendor];
      if (S?.teach?.length) {
        this.trainMenu(m, o);
        return false;
      }
    }
    this.sys(m, 'Non lo vuole.');
    return false;
  },
  claimBounty(m, it, o) {
    const b = this.bounties[it.who],
      tell = (x) => (o ? this.say(o, x) : this.sys(m, x, '#5affc0')); // senza un agente risponde il terminale
    if (!b) {
      tell('Non c’è nessuna taglia su questa persona.');
      return false;
    }
    if (it.who === m.id || this.isCrim(m) || this.isRed(m)) {
      tell('Bel tentativo.');
      return false;
    }
    delete this.bounties[it.who];
    this.items.delete(it.id);
    this.payout(m, b.v);
    m.karma = Math.min(32000, m.karma + 100);
    this.snd(m, 'coins');
    tell(`Giustizia è fatta. ${b.v} crediti per la testa di ${b.n}.`);
    return true;
  },
  gateMenu(m, x, y) {
    if (this.isCrim(m)) return this.sys(m, 'Sei ricercato: il portale non risponde.');
    if (this.parcelStop(m)) return;
    const red = this.isRed(m);
    this.gump(
      m,
      {
        key: 'gate',
        ti: 'Portale quantico',
        w: 300,
        el: [
          { k: 'p', x: 'Scegli una destinazione.' },
          {
            k: 'menu',
            l: this.map.gates
              .filter((g) => !(g.x === x && g.y === y) && !(red && CITIES[g.city].guard))
              .map((g) => [String(g.city), g.n]),
          },
        ],
      },
      (k) => {
        const g = this.map.gates.find((q) => String(q.city) === k);
        // tutto si ricontrolla adesso: fra l'apertura e la scelta può essere passato del tempo
        if (this.isCrim(m)) return this.sys(m, 'Sei ricercato: il portale non risponde.');
        if (this.parcelStop(m)) return;
        if (g && this.isRed(m) && CITIES[g.city].guard) return this.sys(m, 'Lì ti aspettano. Il portale non si apre.');
        if (!g || cheb(m.x, m.y, x, y) > 2 || (this.now - (m.lastFight || 0) < 10000 && !m.dead))
          return this.sys(m, 'Non puoi usare il portale adesso.');
        this.fx('tele', { x: m.x, y: m.y });
        this.petsFollow(m, g.x, g.y);
        this.teleport(m, g.x, g.y);
        this.fx('tele', { x: m.x, y: m.y });
        this.snd(m, 'gate');
      },
    );
  },
};
export default (Wd) => Object.assign(Wd.prototype, M);
