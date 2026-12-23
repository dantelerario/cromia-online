// Abilità: si migliorano usandole, tetto totale 700, 100 per singola abilità.
// g = peso di crescita [Forza, Destrezza, Intelligenza]; use = attivabile dalla finestra abilità.
const L = [
  ['tactics', 'Tattica', 'Combattimento', [1, 0, 0], 'Tattico'],
  ['anatomy', 'Anatomia', 'Combattimento', [0, 0, 1], 'Biologo', 1],
  ['swords', 'Lame', 'Combattimento', [0.75, 0.25, 0], 'Spadaccino'],
  ['maces', 'Armi Contundenti', 'Combattimento', [0.9, 0.1, 0], 'Demolitore'],
  ['fencing', 'Armi da Affondo', 'Combattimento', [0.45, 0.55, 0], 'Schermidore'],
  ['guns', 'Armi da Fuoco', 'Combattimento', [0.25, 0.75, 0], 'Pistolero'],
  ['wrestling', 'Rissa', 'Combattimento', [0.9, 0.1, 0], 'Picchiatore'],
  ['parry', 'Parata', 'Combattimento', [0.75, 0.25, 0], 'Scudiero'],
  ['healing', 'Medicina', 'Combattimento', [0.6, 0.3, 0.1], 'Ripperdoc'],
  ['hacking', 'Hacking', 'Rete', [0, 0, 1], 'Netrunner'],
  ['evalint', 'Analisi Sistemi', 'Rete', [0, 0, 1], 'Analista', 1],
  ['resist', 'Firewall', 'Rete', [0.25, 0.25, 0.5], 'Schermato'],
  ['meditation', 'Meditazione Neurale', 'Rete', [0, 0, 1], 'Asceta', 1],
  ['inscribe', 'Programmazione', 'Rete', [0, 0.2, 0.8], 'Programmatore', 1],
  ['spirit', 'Eco Digitale', 'Rete', [0, 0, 1], 'Medium', 1],
  ['hiding', 'Occultamento', 'Ombra', [0, 0.8, 0.2], 'Ombra', 1],
  ['stealth', 'Furtività', 'Ombra', [0, 1, 0], 'Infiltrato', 1],
  ['stealing', 'Borseggio', 'Ombra', [0, 1, 0], 'Ladro', 1],
  ['snooping', 'Curiosare', 'Ombra', [0, 0.75, 0.25], 'Spia'],
  ['lockpick', 'Scasso Elettronico', 'Ombra', [0, 0.75, 0.25], 'Scassinatore'],
  ['poison', 'Tossine', 'Ombra', [0, 0.4, 0.6], 'Avvelenatore', 1],
  ['detect', 'Scansione', 'Ombra', [0, 0.4, 0.6], 'Esploratore', 1],
  ['tracking', 'Tracciamento', 'Ombra', [0.1, 0.1, 0.8], 'Segugio', 1],
  ['begging', 'Elemosina', 'Ombra', [0, 0, 1], 'Mendicante', 1],
  ['taming', 'Domare Droni', 'Droni e Suono', [0.6, 0.2, 0.2], 'Domatore', 1],
  ['lore', 'Conoscenza Droni', 'Droni e Suono', [0, 0, 1], 'Naturalista', 1],
  ['vet', 'Riparazione Droni', 'Droni e Suono', [0.4, 0.4, 0.2], 'Riparatore'],
  ['music', 'Musica Synth', 'Droni e Suono', [0, 0.8, 0.2], 'Synther'],
  ['provoke', 'Provocazione', 'Droni e Suono', [0, 0.4, 0.6], 'Agitatore', 1],
  ['peace', 'Pacificazione', 'Droni e Suono', [0, 0.4, 0.6], 'Paciere', 1],
  ['mining', 'Recupero Metalli', 'Mestieri', [1, 0, 0], 'Recuperante'],
  ['lumber', 'Taglio Polimeri', 'Mestieri', [1, 0, 0], 'Tagliatore'],
  ['smith', 'Metallurgia', 'Mestieri', [1, 0, 0], 'Fabbro'],
  ['gunsmith', 'Armaiolo', 'Mestieri', [0.6, 0.4, 0], 'Armaiolo'],
  ['tailor', 'Sartoria', 'Mestieri', [0.2, 0.5, 0.3], 'Sarto'],
  ['tinker', 'Elettronica', 'Mestieri', [0.5, 0.2, 0.3], 'Elettronico'],
  ['carpentry', 'Assemblaggio', 'Mestieri', [0.7, 0.3, 0], 'Assemblatore'],
  ['alchemy', 'Chimica', 'Mestieri', [0, 0.4, 0.6], 'Chimico'],
  ['cooking', 'Cucina', 'Mestieri', [0, 0.2, 0.8], 'Cuoco'],
  ['fishing', 'Pesca', 'Mestieri', [0.5, 0.5, 0], 'Pescatore'],
  ['armslore', 'Conoscenza Armi', 'Mestieri', [0.4, 0.2, 0.4], 'Perito', 1],
];

export const SKILLS = {};
export const SKILL_IDS = [];
for (const [id, name, group, g, title, use] of L) {
  SKILLS[id] = { id, name, group, g, title, use: !!use };
  SKILL_IDS.push(id);
}
export const SKILL_GROUPS = [...new Set(L.map((l) => l[2]))];

const RANKS = [[100, 'Gran Maestro'], [90, 'Maestro'], [80, 'Veterano'], [70, 'Esperto'], [60, 'Praticante'], [50, 'Apprendista'], [40, 'Novizio'], [30, 'Neofita']];
export function skillTitle(skills) {
  let best = null, bv = 0;
  for (const id of SKILL_IDS) if ((skills[id] || 0) > bv) { bv = skills[id]; best = id; }
  if (!best || bv < 30) return '';
  for (const [v, r] of RANKS) if (bv >= v) return `${r} ${SKILLS[best].title}`;
  return '';
}

// Titoli di reputazione: riga = karma (dal peggiore al migliore), colonna = fama.
const KARMA_STEPS = [-10000, -5000, -2500, -1000, -625, 624, 1249, 2499, 4999, 9999];
const FAME_STEPS = [1250, 2500, 5000, 10000];
const REP = [
  ['Reietto', 'Vile', 'Malvagio', 'Temuto', 'Flagello'],
  ['Spregevole', 'Crudele', 'Spietato', 'Nefasto', 'Oscuro'],
  ['Canaglia', 'Infame', 'Feroce', 'Sinistro', 'Sinistro'],
  ['Disonesto', 'Disonorevole', 'Ignobile', 'Famigerato', 'Famigerato'],
  ['Rude', 'Sgarbato', 'Losco', 'Ambiguo', 'Ambiguo'],
  ['', 'Noto', 'Rinomato', 'Celebre', 'Celebre'],
  ['Corretto', 'Affidabile', 'Rispettabile', 'Stimato', 'Stimato'],
  ['Onesto', 'Lodevole', 'Onorevole', 'Ammirevole', 'Ammirevole'],
  ['Buono', 'Leale', 'Ammirato', 'Illustre', 'Illustre'],
  ['Gentile', 'Valoroso', 'Nobile', 'Eroico', 'Eroico'],
  ['Integro', 'Virtuoso', 'Magnanimo', 'Glorioso', 'Leggendario'],
];
export function repTitle(fame, karma, female) {
  let k = 0; while (k < KARMA_STEPS.length && karma > KARMA_STEPS[k]) k++;
  let f = 0; while (f < FAME_STEPS.length && fame >= FAME_STEPS[f]) f++;
  let t = REP[k][f];
  if (female && /o$/.test(t)) t = t.replace(/o$/, 'a');
  if (fame >= 10000) t = (female ? 'Lady' : 'Lord') + (t ? ' ' + t : '');
  return t;
}
