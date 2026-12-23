// Che suono fa un'arma quando fende l'aria e quando arriva, e di che cosa è fatto chi viene colpito.
import { ITEMS } from './items.js';
import { MOBS } from './mobs.js';

// classe -> [fendente, impatto]
const CLS = { knife: ['knife', 'stab'], spear: ['spear', 'stab'], blade: ['blade', 'cut'], katana: ['katana', 'katana'], plasma: ['plasma', 'plasma'], heavy: ['heavy', 'heavy'], vibro: ['heavy', 'katana'], saw: ['saw', 'saw'], blunt: ['blunt', 'blunt'], taser: ['taser', 'taser'], shock: ['fist', 'taser'], crush: ['heavy', 'crush'], staff: ['staff', 'staff'], fist: ['fist', 'fist'], claw: ['claw', 'claw'], bite: ['fist', 'bite'], big: ['big', 'crush'] };
const KIND = { knife: 'knife', stiletto: 'knife', prod: 'taser', harpoon: 'spear', spear: 'spear', machete: 'blade', cleaver: 'heavy', katana: 'katana', mono: 'katana', armblade: 'katana', thermo: 'plasma', plasma: 'plasma', discsaw: 'saw', chainsword: 'saw', breach: 'heavy', glaive: 'vibro', axe: 'heavy', club: 'blunt', stunbaton: 'taser', mace: 'blunt', pneu: 'crush', hammer: 'crush', staff: 'staff', taserstaff: 'taser', knuckles: 'shock' };
const BY = { smithhammer: 'blunt', hatchet: 'saw' };
const MOB = { rat: 'bite', cat: 'claw', dog: 'bite', boar: 'bite', wolf: 'bite', panther: 'claw', bear: 'claw', snake: 'taser', spider: 'taser', pigeon: 'bite', mongbat: 'taser', headless: 'big', zombie: 'fist', ratman: 'knife', lizard: 'spear', orc: 'blunt', orccap: 'heavy', orcmage: 'taser', skeleton: 'blade', ghoul: 'taser', slime: 'claw', gargoyle: 'blunt', ettin: 'big', ogre: 'big', troll: 'big', earthele: 'big', sentinel: 'big', fireele: 'plasma', waterele: 'crush', drake: 'big', dragon: 'big', daemon: 'katana', balron: 'plasma', sdaemon: 'plasma', wisp: 'taser', svortex: 'taser', sdrone: 'taser', eye: 'taser', sblades: 'katana', lich: 'taser', lichlord: 'taser', strider: 'crush', strider2: 'crush', mule: 'crush' };
export const strike = (item, tp) => CLS[item ? BY[item] || KIND[ITEMS[item].wp?.kind] || 'fist' : MOB[tp] || 'fist'];
const GUN = Object.fromEntries(['pistol', 'mpistol', 'revolver', 'smart', 'smg', 'shotgun', 'assault', 'rifle', 'lmg', 'sniper', 'railgun', 'tesla'].map((k) => [k, 'g_' + k]));
export const shotSound = (item, tp) => (item ? GUN[ITEMS[item].wp?.kind] || 'g_pistol' : tp === 'turretbot' ? 'g_turret' : 'g_pistol');

const MAT = { metal: 'pigeon strider strider2 mule mongbat skeleton turretbot ettin ogre troll sentinel eye sdrone sblades snake dog sdaemon svortex earthele fireele waterele lich lichlord drake dragon', armor: 'gargoyle daemon balron spider orccap', energy: 'ghoul wisp', slime: 'slime' }, OF = {};
for (const k in MAT) for (const t of MAT[k].split(' ')) OF[t] = k;
// torso: oggetto indossato sul busto, se c'è
export const material = (tp, torso) => (tp && !MOBS[tp]?.human ? OF[tp] || 'flesh' : torso && ITEMS[torso]?.ar && ITEMS[torso].mat === 'ingot' ? 'armor' : 'flesh');
export const bulletHit = (m) => (m === 'metal' || m === 'armor' || m === 'stone' ? 'hs_metal' : m === 'energy' ? 'hs_energy' : 'hs_flesh');
export const castSound = (c) => (c <= 3 ? 'cast' : c <= 6 ? 'cast2' : 'cast3');
