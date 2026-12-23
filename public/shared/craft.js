// Ricette di fabbricazione. s = [minimo, massimo] di abilità; il 50% di riuscita sta a metà.
import { SPELLS, SPELL_IDS, circleMin, circleMax } from './spells.js';
import { ITEMS } from './items.js';

export const CRAFTS = {
  smith: { n: 'Metallurgia', skill: 'smith', near: ['forge', 'anvil'], metal: true, snd: 'anvil', cats: [] },
  gunsmith: { n: 'Armaiolo', skill: 'gunsmith', near: [], metal: true, snd: 'drill', cats: [] },
  tailor: { n: 'Sartoria', skill: 'tailor', near: [], snd: 'sew', cats: [] },
  tinker: { n: 'Elettronica', skill: 'tinker', near: [], metal: true, snd: 'solder', cats: [] },
  carpentry: { n: 'Assemblaggio', skill: 'carpentry', near: [], snd: 'drill', cats: [] },
  alchemy: { n: 'Chimica', skill: 'alchemy', near: [], snd: 'bubble', cats: [] },
  inscribe: { n: 'Programmazione', skill: 'inscribe', near: [], snd: 'type', cats: [] },
  cooking: { n: 'Cucina', skill: 'cooking', near: ['heat'], snd: 'sizzle', cats: [] },
};
export const RECIPES = {};
const add = (sys, cat, list) => {
  const c = { n: cat, items: [] };
  for (const [out, res, s, o = {}] of list) {
    const id = `${sys}:${o.key || out}`;
    RECIPES[id] = { id, sys, out, n: o.n || 1, res, s, ex: o.ex !== false && !ITEMS[out]?.st, ...o };
    c.items.push(id);
  }
  CRAFTS[sys].cats.push(c);
};
const g = (n) => ({ ingot: n });

add('smith', 'Lame', [
  ['knife', g(3), [-0.4, 49.6]], ['cutlass', g(8), [24.3, 74.3]], ['viking', g(14), [24.3, 74.3]], ['longsword', g(12), [28, 78]],
  ['scimitar', g(10), [31.7, 81.7]], ['broad', g(10), [35.4, 85.4]], ['katana', g(8), [44.1, 94.1]],
  ['armblade', { ingot: 10, spring: 2 }, [48, 98]],
]);
add('smith', 'Seghe, asce e aste', [
  ['axe', g(14), [34.2, 84.2]], ['battleaxe', g(14), [30.5, 80.5]], ['bardiche', g(18), [31.7, 81.7]], ['halberd', g(20), [39.1, 89.1]],
  ['kryss', g(8), [36.7, 86.7]], ['fork', g(12), [42.9, 92.9]], ['shortspear', g(6), [45.3, 95.3]], ['spear', g(12), [49, 99]],
]);
add('smith', 'Contundenti', [
  ['knuckles', { ingot: 4, circuit: 1 }, [8, 58]], ['mace', g(6), [14.5, 64.5]], ['maul', g(10), [19.4, 69.4]], ['warhammer', g(16), [34.2, 84.2]],
]);
add('smith', 'Fibra e composito', [
  ['fib_hands', g(10), [12, 62]], ['fib_arms', g(14), [16.9, 66.9]], ['fib_legs', g(16), [19.4, 69.4]], ['fib_torso', g(18), [21.9, 71.9]],
  ['cmp_head', g(10), [14.5, 64.5]], ['cmp_legs', g(18), [36.7, 86.7]], ['cmp_torso', g(20), [39.1, 89.1]],
]);
add('smith', 'Esoscheletro', [
  ['plt_neck', g(10), [56.4, 106.4]], ['plt_hands', g(12), [58.9, 108.9]], ['plt_head', g(15), [62.6, 112.6]], ['plt_arms', g(18), [66.3, 116.3]],
  ['plt_legs', g(20), [68.8, 118.8]], ['plt_torso', g(25), [75, 125]],
]);
add('smith', 'Scudi', [
  ['buckler', g(10), [-25, 25]], ['riot', g(14), [-10, 40]], ['kite', g(16), [4.6, 54.6]], ['energy', { ingot: 18, circuit: 2 }, [24.3, 74.3]],
]);

add('gunsmith', 'Munizioni', [
  ['ammo', g(1), [0, 40], { n: 5 }], ['cell', { ingot: 1, circuit: 1 }, [20, 60], { n: 10 }],
]);
add('gunsmith', 'Pistole', [
  ['pistol', { ingot: 7, spring: 1 }, [30, 70]], ['mpistol', { ingot: 9, spring: 2 }, [38, 78]], ['revolver', { ingot: 11, spring: 1 }, [44, 84]], ['smart', { ingot: 7, circuit: 6, spring: 1 }, [66, 106]],
]);
add('gunsmith', 'Fucili e mitra', [
  ['smg', { ingot: 10, spring: 2 }, [40, 80]], ['shotgun', { ingot: 12, polymer: 4, spring: 1 }, [50, 90]], ['assault', { ingot: 14, polymer: 3, spring: 2 }, [56, 96]],
  ['rifle', { ingot: 10, circuit: 4, spring: 1 }, [60, 100]], ['lmg', { ingot: 22, spring: 4 }, [74, 114]], ['sniper', { ingot: 16, circuit: 3, gem: 1, spring: 2 }, [78, 118]],
  ['railgun', { ingot: 14, circuit: 6, spring: 2 }, [80, 120]], ['tesla', { ingot: 14, circuit: 8, gem: 1 }, [84, 124]],
]);

const c = (n) => ({ cloth: n }), l = (n) => ({ leather: n });
add('tailor', 'Vestiti', [
  ['bandana', c(2), [0, 25]], ['cap', c(11), [0, 31.2]], ['hood', c(10), [0, 30]], ['tank', c(6), [0, 25]], ['shirt', c(8), [20.7, 45.7]], ['fancyshirt', c(8), [24.8, 49.8]], ['bodysuit', { cloth: 8, fibra: 2 }, [38, 63]],
  ['shorts', c(6), [24.8, 49.8]], ['pants', c(8), [24.8, 49.8]], ['cargo', c(9), [27, 52]], ['techpants', { cloth: 10, leather: 2 }, [42, 67]], ['skirt', c(10), [29, 54]], ['apron', c(6), [20.7, 45.7]],
  ['respirator', { cloth: 2, leather: 3 }, [30, 55]], ['ledmask', { cloth: 2, circuit: 2 }, [48, 73]], ['tacvest', { cloth: 10, leather: 4 }, [46, 71]], ['bomber', { cloth: 14, circuit: 1 }, [50, 75]],
  ['jacket', c(12), [40, 65]], ['cloak', c(14), [41.4, 66.4]], ['robe', c(16), [53.9, 78.9]], ['trench', { cloth: 14, leather: 4 }, [60, 85]],
]);
add('tailor', 'Calzature', [['sneakers', l(4), [12.4, 37.4]], ['boots', l(8), [33.1, 58.1]]]);
add('tailor', 'Sintopelle', [
  ['lea_neck', l(4), [53.9, 78.9]], ['lea_head', l(2), [6.2, 31.2]], ['lea_hands', l(3), [51.8, 76.8]], ['lea_arms', l(4), [53.9, 78.9]],
  ['lea_legs', l(10), [66.3, 91.3]], ['lea_torso', l(12), [70.5, 95.5]],
]);
add('tailor', 'Kevlar', [
  ['kev_neck', { leather: 6, spring: 1 }, [78.8, 103.8]], ['kev_hands', { leather: 8, spring: 1 }, [82.9, 107.9]], ['kev_arms', { leather: 10, spring: 1 }, [87.1, 112.1]],
  ['kev_legs', { leather: 12, spring: 1 }, [91.2, 116.2]], ['kev_torso', { leather: 14, spring: 2 }, [94, 119]],
]);
add('tailor', 'Accessori', [['bag', l(6), [10, 40]], ['pack', l(10), [30, 60]], ['medikit', c(1), [0, 10], { n: 1 }]]);

add('tinker', 'Attrezzi', [
  ['scissors', g(2), [5, 55]], ['mortar', g(3), [20, 70]], ['tinkertools', g(2), [10, 60]], ['sewkit', g(2), [10, 60]], ['nailgun', g(4), [30, 80]],
  ['smithhammer', g(4), [40, 90]], ['gunkit', { ingot: 4, circuit: 1 }, [40, 90]], ['pickaxe', g(4), [40, 90]], ['hatchet', g(4), [30, 80]],
  ['writer', { ingot: 1, circuit: 1 }, [25, 75]], ['skillet', g(4), [30, 80]],
]);
add('tinker', 'Componenti', [
  ['spring', g(2), [5, 55]], ['lockpick', { ingot: 1 }, [45, 95], { n: 1 }], ['vial', g(1), [0, 40], { n: 2 }], ['key', g(3), [20, 70]], ['blankshard', { circuit: 1 }, [10, 50], { n: 2 }],
]);
add('tinker', 'Dispositivi', [
  ['deck', { ingot: 4, circuit: 6 }, [50, 100]], ['gpstag', { ingot: 1, circuit: 2 }, [45, 95]], ['visor', { ingot: 2, circuit: 3 }, [55, 95]], ['shades', { ingot: 1, gem: 1 }, [35, 75]],
  ['torch', { ingot: 1 }, [10, 50]], ['ring', { ingot: 3, gem: 1 }, [60, 100]], ['keytar', { ingot: 6, circuit: 8, polymer: 4 }, [65, 105]], ['drumpad', { ingot: 4, circuit: 6 }, [55, 95]],
]);

const p = (n, o = {}) => ({ polymer: n, ...o });
add('carpentry', 'Contenitori', [['crate', p(15), [21, 46]], ['box', p(10), [21, 46]], ['locker', p(25, { ingot: 4 }), [51.5, 76.5]], ['shelf', p(20), [31.5, 56.5]], ['safe', { polymer: 10, ingot: 20 }, [70, 95]]]);
add('carpentry', 'Arredamento', [
  ['stool', p(9), [11, 36]], ['chair', p(13), [21, 46]], ['table', p(17), [42.1, 67.1]], ['bed', p(25, { cloth: 20 }), [63, 88]], ['sofa', p(20, { cloth: 15 }), [58, 83]],
  ['plant', p(4), [15, 40]], ['rug', { cloth: 20 }, [40, 65]], ['trashbin', p(8, { ingot: 6 }), [40, 65]],
]);
add('carpentry', 'Neon ed elettronica', [
  ['lamp', p(4, { circuit: 2 }), [35, 60]], ['neonsign', p(4, { circuit: 4 }), [50, 75]], ['monitor', p(6, { circuit: 10 }), [65, 90]], ['arcade', p(20, { circuit: 12, ingot: 6 }), [78, 103]], ['jukebox', p(18, { circuit: 14, ingot: 6 }), [84, 109]],
]);
add('carpentry', 'Officina', [['qstaff', p(6), [73.6, 98.6]], ['blackstaff', p(6, { circuit: 2 }), [81.5, 106.5]], ['anvilitem', { ingot: 40 }, [73.6, 98.6]], ['forgeitem', { ingot: 60, circuit: 5 }, [80, 105]], ['trainer', p(50), [68.4, 93.4]]]);

const v = (r) => ({ ...r, vial: 1 });
add('alchemy', 'Cura', [
  ['p_heal_l', v({ nanofluid: 1 }), [-25, 25]], ['p_heal', v({ nanofluid: 3 }), [15, 65]], ['p_heal_g', v({ nanofluid: 7 }), [55, 105]],
  ['p_cure_l', v({ isolante: 1 }), [-10, 40]], ['p_cure', v({ isolante: 3 }), [25, 75]], ['p_cure_g', v({ isolante: 6 }), [65, 115]],
]);
add('alchemy', 'Potenziamento', [
  ['p_ref', v({ silic: 1 }), [-25, 25]], ['p_ref_g', v({ silic: 5 }), [25, 75]], ['p_agi', v({ biogel: 1 }), [15, 65]], ['p_agi_g', v({ biogel: 3 }), [35, 85]],
  ['p_str', v({ radice: 2 }), [25, 75]], ['p_str_g', v({ radice: 5 }), [45, 95]], ['p_night', v({ fibra: 1 }), [-25, 25]],
]);
add('alchemy', 'Offensivi', [
  ['p_poi_l', v({ neurotox: 1 }), [-5, 45]], ['p_poi', v({ neurotox: 2 }), [15, 65]], ['p_poi_g', v({ neurotox: 4 }), [55, 105]], ['p_poi_d', v({ neurotox: 8 }), [90, 140]],
  ['p_exp', v({ litio: 5 }), [35, 85]], ['p_exp_g', v({ litio: 10 }), [65, 115]],
]);

for (let ci = 1; ci <= 8; ci++) {
  add('inscribe', `Livello ${ci}`, SPELL_IDS.filter((s) => SPELLS[s].c === ci).map((s) => {
    const res = { blankshard: 1 };
    for (const r of SPELLS[s].regs) res[r] = (res[r] || 0) + 1;
    return ['shard', res, [circleMin(ci), Math.max(25, circleMax(ci) - 5)], { key: s, spell: s, mana: SPELLS[s].mana }];
  }));
}

add('cooking', 'Piatti', [
  ['steak', { rawmeat: 1 }, [0, 40]], ['fishsteak', { rawfish: 1 }, [0, 40]], ['ration', { dough: 1 }, [0, 30], { n: 2 }],
  ['noodles', { dough: 1, rawfish: 1 }, [25, 65]], ['burger', { dough: 1, rawmeat: 1 }, [30, 70]], ['pizza', { dough: 2, rawmeat: 1 }, [45, 85], { n: 4 }],
]);

export const recipeName = (r) => (r.spell ? `Datashard: ${SPELLS[r.spell].n}` : ITEMS[r.out].n);
export function craftChance(skill, r, matSk = 0) {
  const lo = Math.max(r.s[0], matSk ? matSk - 25 : -99), hi = Math.max(r.s[1], matSk ? matSk + 25 : -99);
  if (skill < lo || skill < matSk) return 0;
  return Math.min(1, (skill - lo) / (hi - lo));
}
