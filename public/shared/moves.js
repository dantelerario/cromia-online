// Mosse speciali: ogni arma ne ha due. La prima si usa da 70 di abilità con l'arma e in Tattica, la seconda da 90.
// b = banda spesa quando il colpo va a segno. Perizia Armi la riduce fino a un quarto.
export const MOVES = {
  pierce: { n: 'Perforazione', b: 20, s: 'PRF', c: 0x8ad0ff, d: 'Il colpo passa la corazza quasi per intero.' },
  bleed: { n: 'Emorragia', b: 15, s: 'EMO', c: 0xff4a5a, d: 'Il bersaglio perde vita per dieci secondi, finché non si fascia.' },
  crush: { n: 'Colpo Demolitore', b: 18, s: 'DEM', c: 0xffb03a, d: 'Metà danno in più e meno stamina a chi lo prende.' },
  conc: { n: 'Sovraccarico Sensoriale', b: 12, s: 'SOV', c: 0xb06aff, d: 'Dimezza l’Intelligenza per venti secondi e brucia banda.' },
  disarm: { n: 'Disarmo', b: 15, s: 'DIS', c: 0xffe14d, d: 'L’arma finisce nello zaino e per tre secondi non torna in mano.' },
  dismount: { n: 'Disarcionamento', b: 10, s: 'GIÙ', c: 0xff9a5a, d: 'Butta giù da moto e cavalcature; chi è a piedi perde stamina.' },
  double: { n: 'Doppio Colpo', b: 18, s: 'DOP', c: 0x40f0ff, d: 'Un secondo colpo parte subito dopo il primo.' },
  infect: { n: 'Contagio', b: 8, s: 'TOX', c: 0x7dff5a, d: 'La tossina sulla lama attecchisce di sicuro e un grado più forte.' },
  mortal: { n: 'Colpo Mortale', b: 18, s: 'MOR', c: 0xff3a8a, d: 'Per sei secondi il bersaglio non può essere curato in nessun modo.' },
  moving: { n: 'Tiro in Corsa', b: 8, s: 'COR', c: 0x5affc0, d: 'Spari senza fermarti, con un po’ meno mira.' },
  para: { n: 'Blocco Neurale', b: 20, s: 'BLO', c: 0x7a8aff, d: 'Immobilizza per tre secondi, cinque le creature, o fino al prossimo colpo.' },
  shadow: { n: 'Colpo Fantasma', b: 14, s: 'OMB', c: 0x9a8ac8, d: 'Un quinto di danno in più; con 60 in Occultamento sparisci.' },
  whirl: { n: 'Turbine', b: 12, s: 'TUR', c: 0xff6ad8, d: 'Colpisce anche chi sta intorno.' },
};
const P = {
  katana: 'double pierce', cutlass: 'bleed shadow', armblade: 'double bleed', scimitar: 'double para', broad: 'crush pierce', longsword: 'pierce conc', viking: 'crush para',
  axe: 'crush dismount', battleaxe: 'bleed conc', dblaxe: 'double whirl', execaxe: 'bleed mortal', lbaxe: 'whirl bleed', thaxe: 'double shadow', bardiche: 'para dismount', halberd: 'whirl conc',
  knuckles: 'double disarm', club: 'shadow dismount', mace: 'conc disarm', maul: 'crush conc', waraxe: 'pierce bleed', hampick: 'pierce mortal', warmace: 'crush mortal', warhammer: 'whirl crush', qstaff: 'double conc', blackstaff: 'whirl para', gnarled: 'conc para', crook: 'crush disarm',
  knife: 'infect shadow', kryss: 'pierce infect', fork: 'bleed disarm', shortspear: 'shadow mortal', spear: 'pierce para', pitchfork: 'bleed dismount', skinner: 'shadow bleed', butcher: 'infect disarm', chopper: 'infect bleed',
  pistol: 'moving disarm', mpistol: 'double moving', revolver: 'crush mortal', smart: 'pierce moving', smg: 'double moving', shotgun: 'dismount crush', assault: 'double conc', rifle: 'pierce para', lmg: 'whirl double', sniper: 'mortal pierce', tesla: 'para whirl', railgun: 'pierce dismount', bow: 'para mortal', xbow: 'conc mortal',
  fists: 'disarm para',
};
export const WMOVES = Object.fromEntries(Object.entries(P).map(([k, v]) => [k, v.split(' ')]));
export const moveCost = (id, lore) => Math.max(4, Math.round(MOVES[id].b * (1 - (lore || 0) / 400)));
export const MOVE_REQ = [70, 90];
