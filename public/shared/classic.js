// Dati dei sistemi classici: armi specializzate, commesse, infestazioni, chip di potenziamento.
// Una parola nome e una frase per ogni famiglia di bersagli; l'arma specializzata raddoppia il danno.
export const SLAY = {
  rete: { n: 'Antivirus', d: 'cablati, androidi difettosi e IA corrotte', m: 'headless zombie skeleton ghoul lich lichlord mummy wisp eye elderi' },
  razz: { n: 'Scacciapredoni', d: 'gang, Razziatori e spazzini', m: 'thug gunner runner runnerlord predator ratman orc orccap orcmage lizard' },
  mech: { n: 'Demolitrice', d: 'mech, colossi e sentinelle', m: 'ettin ogre troll cyclops titan frostogre sentinel' },
  sciame: { n: 'Disinfestante', d: 'ragni, scorpioni e sciami', m: 'spider scorpion frostspider dreadspider hivedrone hivewar hivequeen' },
  volo: { n: 'Contraerea', d: 'droni, incursori e cannoniere', m: 'mongbat turretbot gargoyle harpy drake dragon' },
  nuclei: { n: 'Dissipatrice', d: 'nuclei, reattori e ammassi', m: 'earthele fireele waterele airele poisonele bloodele seaele slime' },
  cavi: { n: 'Tranciacavi', d: 'cavi serpente, rettili e bestie di mare', m: 'snake lavasnake icesnake gator toad lavalizard naga nagamage seaserpent deepserpent kraken corpser reaper' },
  psico: { n: 'Antipsicosi', d: 'cyberpsicopatici e prototipi', m: 'daemon balron' },
};
export const SLAYS = Object.keys(SLAY), slayOf = {};
for (const k of SLAYS) for (const t of SLAY[k].m.split(' ')) slayOf[t] = k;

// Chi distribuisce commesse e con quali ricette
export const BODS = {
  smith: { sys: 'smith', n: 'metallurgia' }, arms: { sys: 'gunsmith', n: 'armaiolo' }, tailor: { sys: 'tailor', n: 'sartoria' }, carpenter: { sys: 'carpentry', n: 'assemblaggio' },
};
// Abilità che un chip di potenziamento può portare oltre 100
export const BOOST = ['swords', 'maces', 'fencing', 'guns', 'wrestling', 'tactics', 'anatomy', 'parry', 'healing', 'resist', 'hacking', 'evalint', 'meditation', 'taming', 'lore', 'vet', 'music', 'provoke', 'peace'];

// Infestazioni: quattro ondate e un capo. b = tipo del capo, hp = vita, w = ondate [tipi, quanti]
export const SWARMS = [
  { k: 'sciame', n: 'Il Vespaio', boss: 'Madre Terza', b: 'hivequeen', hp: 1100, c: 0xffe14d, w: [['hivedrone', 16], ['hivedrone spider scorpion', 14], ['hivewar frostspider', 11], ['hivewar frostspider hivewar dreadspider', 6]], x: 'Larve, guerrieri e ragni oracolo.' },
  { k: 'rete', n: 'La Rete Morta', boss: 'Necrologo', b: 'lichlord', hp: 950, c: 0x40f0ff, w: [['zombie headless', 16], ['skeleton zombie', 14], ['skeleton skeleton ghoul', 11], ['mummy ghoul skeleton skeleton lich', 6]], x: 'Cablati, androidi e IA corrotte.' },
  { k: 'razz', n: 'Il Mercato della Carne', boss: 'Re Ruggine', b: 'daemon', hp: 1000, c: 0xff7a3a, w: [['thug orc', 16], ['orc ratman', 14], ['orccap orc gunner', 11], ['predator orccap', 6]], x: 'Gang e Razziatori, con chi li comanda.' },
  { k: 'mech', n: 'Il Cantiere in Rivolta', boss: 'Capocantiere Zero', b: 'titan', hp: 1200, c: 0x8ad0ff, w: [['mongbat headless', 16], ['ettin ogre', 11], ['troll ogre', 9], ['cyclops sentinel', 5]], x: 'Mech e colossi senza più padroni.' },
  { k: 'nuclei', n: 'La Camera Bianca', boss: 'Nucleo Madre', b: 'bloodele', hp: 1100, c: 0xff4ad8, w: [['slime icesnake', 16], ['slime earthele', 12], ['slime earthele earthele waterele', 9], ['earthele earthele waterele airele', 5]], x: 'Reattori, vortici e nuclei instabili.' },
];
