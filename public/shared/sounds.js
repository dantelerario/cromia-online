// Che suono fa un'arma quando fende l'aria e quando arriva, e di che cosa è fatto chi viene colpito.
import { ITEMS } from './items.js';
import { MOBS } from './mobs.js';

// classe -> [fendente, impatto]
const CLS = { knife: ['knife', 'stab'], spear: ['spear', 'stab'], blade: ['blade', 'cut'], katana: ['katana', 'katana'], plasma: ['plasma', 'plasma'], heavy: ['heavy', 'heavy'], blunt: ['blunt', 'blunt'], taser: ['taser', 'taser'], crush: ['heavy', 'crush'], staff: ['staff', 'staff'], fist: ['fist', 'fist'], claw: ['claw', 'claw'], bite: ['fist', 'bite'], big: ['big', 'crush'] };
const KIND = { knife: 'knife', kryss: 'knife', fork: 'spear', spear: 'spear', saber: 'blade', katana: 'katana', broad: 'blade', sword: 'blade', plasma: 'plasma', axe: 'heavy', axe2: 'heavy', pole: 'heavy', halberd: 'heavy', club: 'blunt', mace: 'taser', maul: 'crush', hammer: 'crush', staff: 'staff' };
const BY = { smithhammer: 'blunt', blackstaff: 'taser' };
const MOB = { rat: 'bite', cat: 'claw', dog: 'bite', boar: 'bite', wolf: 'bite', panther: 'claw', bear: 'claw', snake: 'bite', spider: 'bite', pigeon: 'bite', mongbat: 'bite', ratman: 'knife', lizard: 'spear', orc: 'blunt', orccap: 'heavy', orcmage: 'staff', skeleton: 'blade', ghoul: 'claw', gargoyle: 'claw', ettin: 'big', ogre: 'big', troll: 'big', earthele: 'big', sentinel: 'big', fireele: 'plasma', drake: 'big', dragon: 'big', daemon: 'plasma', balron: 'plasma', sdaemon: 'plasma', wisp: 'taser', svortex: 'taser', sdrone: 'taser', eye: 'taser', sblades: 'katana', lich: 'staff', lichlord: 'staff', strider: 'crush', strider2: 'crush', mule: 'crush' };
export const strike = (item, tp) => CLS[item ? BY[item] || KIND[ITEMS[item].wp?.kind] || 'fist' : MOB[tp] || 'fist'];
const GUN = { pistol: 'g_pistol', smg: 'g_smg', shotgun: 'g_shotgun', rifle: 'g_rifle', railgun: 'g_railgun' };
export const shotSound = (item, tp) => (item ? GUN[ITEMS[item].wp?.kind] || 'g_pistol' : tp === 'turretbot' ? 'g_turret' : 'g_pistol');

const MAT = { metal: 'pigeon strider strider2 mule mongbat skeleton turretbot ettin ogre troll sentinel eye sdrone sblades snake dog', armor: 'gargoyle daemon balron sdaemon drake dragon spider', energy: 'ghoul lich lichlord wisp svortex fireele', slime: 'slime waterele', stone: 'earthele' }, OF = {};
for (const k in MAT) for (const t of MAT[k].split(' ')) OF[t] = k;
// torso: oggetto indossato sul busto, se c'è
export const material = (tp, torso) => (tp && !MOBS[tp]?.human ? OF[tp] || 'flesh' : torso && ITEMS[torso]?.ar && ITEMS[torso].mat === 'ingot' ? 'armor' : 'flesh');
export const bulletHit = (m) => (m === 'metal' || m === 'armor' || m === 'stone' ? 'hs_metal' : m === 'energy' ? 'hs_energy' : 'hs_flesh');
export const castSound = (c) => (c <= 3 ? 'cast' : c <= 6 ? 'cast2' : 'cast3');
