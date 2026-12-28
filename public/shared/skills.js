// Abilità: si migliorano usandole, tetto totale 700, 100 per singola abilità.
// g = peso di crescita [Forza, Destrezza, Intelligenza]; use = attivabile dalla finestra abilità.
const L = [
  ['tactics', 'Tattica', 'Combattimento', [1, 0, 0], 'Tattico'],
  ['anatomy', 'Anatomia', 'Combattimento', [0, 0, 1], 'Biologo', 1],
  ['swords', 'Lame', 'Combattimento', [0.75, 0.25, 0], 'Samurai di Strada'],
  ['maces', 'Armi Contundenti', 'Combattimento', [0.9, 0.1, 0], 'Demolitore'],
  ['fencing', 'Armi da Affondo', 'Combattimento', [0.45, 0.55, 0], 'Infilzatore'],
  ['guns', 'Armi da Fuoco', 'Combattimento', [0.25, 0.75, 0], 'Pistolero'],
  ['wrestling', 'Corpo a Corpo', 'Combattimento', [0.9, 0.1, 0], 'Picchiatore'],
  ['parry', 'Parata', 'Combattimento', [0.75, 0.25, 0], 'Baluardo'],
  ['healing', 'Medicina', 'Combattimento', [0.6, 0.3, 0.1], 'Ripperdoc'],
  ['hacking', 'Hacking', 'Rete', [0, 0, 1], 'Netrunner'],
  ['evalint', 'Analisi Sistemi', 'Rete', [0, 0, 1], 'Analista', 1],
  ['resist', 'Firewall', 'Rete', [0.25, 0.25, 0.5], 'Schermato'],
  ['meditation', 'Ricarica Neurale', 'Rete', [0, 0, 1], 'Sincronizzato', 1],
  ['inscribe', 'Programmazione', 'Rete', [0, 0.2, 0.8], 'Programmatore', 1],
  ['spirit', 'Eco Digitale', 'Rete', [0, 0, 1], 'Intercettatore', 1],
  ['hiding', 'Occultamento', 'Ombra', [0, 0.8, 0.2], 'Ombra', 1],
  ['stealth', 'Furtività', 'Ombra', [0, 1, 0], 'Infiltrato', 1],
  ['stealing', 'Borseggio', 'Ombra', [0, 1, 0], 'Ladro', 1],
  ['snooping', 'Scansione Tasche', 'Ombra', [0, 0.75, 0.25], 'Spia'],
  ['lockpick', 'Scasso Elettronico', 'Ombra', [0, 0.75, 0.25], 'Scassinatore'],
  ['poison', 'Tossine', 'Ombra', [0, 0.4, 0.6], 'Avvelenatore', 1],
  ['detect', 'Scansione', 'Ombra', [0, 0.4, 0.6], 'Esploratore', 1],
  ['tracking', 'Tracciamento', 'Ombra', [0.1, 0.1, 0.8], 'Cacciatore di Taglie', 1],
  ['begging', 'Ingegneria Sociale', 'Ombra', [0, 0, 1], 'Truffatore', 1],
  ['disarm', 'Disinnesco', 'Ombra', [0, 0.6, 0.4], 'Artificiere', 1],
  ['forensic', 'Analisi Forense', 'Ombra', [0, 0.2, 0.8], 'Investigatore', 1],
  ['taming', 'Controllo Droni', 'Droni e Suono', [0.6, 0.2, 0.2], 'Dronista', 1],
  ['lore', 'Analisi Droni', 'Droni e Suono', [0, 0, 1], 'Dronologo', 1],
  ['vet', 'Riparazione Droni', 'Droni e Suono', [0.4, 0.4, 0.2], 'Riparatore'],
  ['music', 'Musica Synth', 'Droni e Suono', [0, 0.8, 0.2], 'Synther'],
  ['provoke', 'Disturbo Acustico', 'Droni e Suono', [0, 0.4, 0.6], 'Agitatore', 1],
  ['peace', 'Frequenza Calmante', 'Droni e Suono', [0, 0.4, 0.6], 'Modulatore', 1],
  ['entice', 'Segnale di Richiamo', 'Droni e Suono', [0, 0.4, 0.6], 'Incantatore', 1],
  ['herding', 'Conduzione', 'Droni e Suono', [0.4, 0.2, 0.4], 'Mandriano', 1],
  ['mining', 'Recupero Metalli', 'Mestieri', [1, 0, 0], 'Recuperante'],
  ['lumber', 'Recupero Polimeri', 'Mestieri', [1, 0, 0], 'Riciclatore'],
  ['smith', 'Metallurgia', 'Mestieri', [1, 0, 0], 'Metallurgico'],
  ['gunsmith', 'Armaiolo', 'Mestieri', [0.6, 0.4, 0], 'Armaiolo'],
  ['tailor', 'Sartoria', 'Mestieri', [0.2, 0.5, 0.3], 'Sarto'],
  ['tinker', 'Elettronica', 'Mestieri', [0.5, 0.2, 0.3], 'Elettronico'],
  ['carpentry', 'Assemblaggio', 'Mestieri', [0.7, 0.3, 0], 'Assemblatore'],
  ['alchemy', 'Chimica', 'Mestieri', [0, 0.4, 0.6], 'Chimico'],
  ['cooking', 'Cucina', 'Mestieri', [0, 0.2, 0.8], 'Cuoco'],
  ['fishing', 'Pesca', 'Mestieri', [0.5, 0.5, 0], 'Pescatore'],
  ['armslore', 'Perizia Armi', 'Mestieri', [0.4, 0.2, 0.4], 'Perito', 1],
  ['itemid', 'Identificazione', 'Mestieri', [0, 0, 1], 'Antiquario', 1],
  ['taste', 'Analisi Chimica', 'Mestieri', [0.2, 0, 0.8], 'Assaggiatore', 1],
  ['carto', 'Cartografia', 'Mestieri', [0, 0.4, 0.6], 'Cartografo', 1],
  ['camping', 'Bivacco', 'Mestieri', [0.4, 0.2, 0.4], 'Nomade', 1],
];

// A che cosa serve e come cresce, in parole: si legge passando sull'abilità nella sua finestra e quando si crea il personaggio.
const D = {
  tactics: [
    'Decide quanto male fanno i colpi: a 50 il danno di base, a 100 metà in più. Con l’arma a 70 e a 90 apre le mosse speciali.',
    'a ogni colpo che va a segno; i manichini la portano fino a 25',
  ],
  anatomy: [
    'Aggiunge danno ai colpi, fino a quasi un terzo in più, e rende le bende molto più efficaci. Usata su qualcuno ne stima Forza e Destrezza.',
    'colpendo, bendando e studiando persone e creature',
  ],
  swords: [
    'Precisione e difesa con lame, asce e motoseghe: colpisci più spesso e vieni colpito di meno.',
    'a ogni colpo con una lama, di più contro chi è bravo quanto te; i manichini la portano fino a 25',
  ],
  maces: [
    'Precisione e difesa con mazze, martelli e bastoni. Ogni colpo toglie anche stamina a chi lo riceve.',
    'a ogni colpo con un’arma contundente; i manichini la portano fino a 25',
  ],
  fencing: [
    'Precisione e difesa con stiletti, arpioni e lance, le armi più svelte. Quelle a due mani a volte paralizzano.',
    'a ogni colpo con un’arma da affondo; i manichini la portano fino a 25',
  ],
  guns: [
    'Precisione con armi da fuoco, archi e balestre. Si spara da fermi e servono munizioni.',
    'a ogni colpo sparato; i bersagli del poligono la portano fino a 25',
  ],
  wrestling: [
    'Colpire e difendersi a mani nude. È la tua difesa ogni volta che non impugni un’arma, quindi serve anche a chi lancia programmi.',
    'combattendo a mani vuote, anche solo schivando',
  ],
  parry: [
    'Con uno scudo al braccio ferma parte dei colpi e fa valere di più la sua protezione.',
    'quando ti colpiscono mentre imbracci uno scudo',
  ],
  healing: [
    'Fa funzionare le bende, su di te e su chi ti sta accanto. Con Anatomia a 60 ferma le tossine, a 80 rianima i caduti.',
    'fasciando chi è ferito',
  ],
  hacking: [
    'Lancia i programmi del cyberdeck. Salendo riescono quelli dei livelli più alti e gli effetti sono più forti.',
    'a ogni lancio, soprattutto con i programmi al limite della tua portata',
  ],
  evalint: [
    'Aumenta il danno dei tuoi programmi contro chi ha un Firewall più debole. Usata su qualcuno ne stima Intelligenza e banda.',
    'lanciando programmi d’attacco e analizzando gli altri',
  ],
  resist: [
    'Riduce il danno dei programmi ostili e ogni tanto li respinge in parte.',
    'quando un programma nemico ti colpisce',
  ],
  meditation: [
    'Fa tornare prima la banda, sempre. Attivandola torna il doppio più in fretta finché resti fermo. Le corazze pesanti la annullano.',
    'mentre la banda si ricarica e a ogni attivazione',
  ],
  inscribe: [
    'Scrive datashard da usare, installare o vendere. Rinforza anche la Schermatura.',
    'scrivendo datashard: servono uno scrittore, shard vuoti, componenti e il programma nel cyberdeck',
  ],
  spirit: [
    'Per un po’ vedi i morti che si aggirano nella rete e capisci quello che dicono.',
    'a ogni uso',
  ],
  hiding: [
    'Ti rende invisibile finché resti fermo e non fai niente. Non riesce se qualcuno ti sta attaccando. A 80 apre Furtività.',
    'a ogni tentativo, riuscito o no',
  ],
  stealth: [
    'Permette di camminare restando nascosto: un passo ogni 5 punti. Serve Occultamento a 80 e nessuna corazza rumorosa.',
    'attivandola mentre sei nascosto',
  ],
  stealing: [
    'Sfila qualcosa dalle tasche di chi hai accanto, a mani libere. Se ti vedono diventi un ricercato, e in città arrivano le guardie.',
    'rubando cose di peso adatto: né troppo leggere né troppo pesanti per te',
  ],
  snooping: [
    'Apre lo zaino degli altri giocatori per vedere che cosa portano.',
    'ogni volta che provi a sbirciare in uno zaino altrui',
  ],
  lockpick: [
    'Apre casse e serrature con i grimaldelli, e le auto parcheggiate. I negozianti ti affidano cassette senza chiave.',
    'a ogni tentativo su una serratura alla tua portata',
  ],
  poison: [
    'Applica tossine a lame e cibo. Insieme a Hacking rende più forti i programmi tossici.',
    'applicando tossine adatte al tuo livello',
  ],
  detect: [
    'Scopre chi è nascosto nel punto che indichi e segnala le trappole. Il raggio cresce con l’abilità.',
    'a ogni uso',
  ],
  tracking: [
    'Elenca chi c’è nei dintorni, anche fuori dallo schermo, e una freccia ti porta da quello che scegli.',
    'a ogni uso',
  ],
  begging: [
    'Chiede qualche credito ai cittadini. Costa un filo di karma.',
    'a ogni richiesta, anche quando ti dicono di no',
  ],
  disarm: [
    'Toglie le trappole da casse e contenitori e spegne le piastre dei sotterranei.',
    'disinnescando trappole alla tua portata',
  ],
  forensic: [
    'Legge un corpo, una serratura o un volto: chi ha ucciso, chi ha frugato, chi vive di furti.',
    'a ogni esame',
  ],
  taming: [
    'Prende il controllo di droni e creature, che poi ti seguono, combattono e portano carichi. Fino a cinque insieme; i maestri di droni li comprano.',
    'collegandoti a creature vicine al tuo livello',
  ],
  lore: [
    'Mostra i dati di una creatura e quanto è difficile controllarla. Rende più efficaci le bende sui droni.',
    'a ogni analisi, a ogni collegamento e curando i droni',
  ],
  vet: [
    'Ripara i tuoi droni con le bende. A 60, insieme ad Analisi Droni, ricostruisce quelli legati a te.',
    'fasciando droni danneggiati',
  ],
  music: [
    'È la base di Disturbo, Frequenza Calmante e Richiamo: se suoni male non succede nulla. In città la gente lascia qualche mancia.',
    'ogni volta che suoni uno strumento',
  ],
  provoke: [
    'Mette due creature una contro l’altra. Prima deve riuscire Musica Synth.',
    'provandoci su creature adatte al tuo livello',
  ],
  peace: [
    'Calma una creatura, oppure tutti quelli attorno se scegli te stesso. Prima deve riuscire Musica Synth.',
    'calmando creature adatte al tuo livello, o la folla attorno a te',
  ],
  entice: [
    'Attira verso di te una creatura o un passante. Prima deve riuscire Musica Synth.',
    'provandoci su bersagli adatti al tuo livello',
  ],
  herding: [
    'Conduce gli animali dove indichi, con un bastone da richiamo in mano.',
    'conducendo animali adatti al tuo livello',
  ],
  mining: [
    'Recupera rottami da rocce e macerie con il piccone, e li fonde in lingotti. Salendo trovi metalli più pregiati.',
    'scavando e fondendo',
  ],
  lumber: [
    'Ricava polimeri da alberi e tronchi con la sega. Aggiunge danno alle asce.',
    'tagliando',
  ],
  smith: [
    'Forgia armi da mischia, corazze e scudi accanto a fornace e banco. Ripara e rifonde il metallo.',
    'forgiando oggetti che non ti riescono sempre',
  ],
  gunsmith: [
    'Costruisce armi da fuoco, archi e munizioni con il kit da armaiolo.',
    'costruendo oggetti che non ti riescono sempre',
  ],
  tailor: [
    'Cuce vestiti, borse e corazze leggere con il kit da cucito.',
    'cucendo oggetti che non ti riescono sempre',
  ],
  tinker: [
    'Fabbrica attrezzi, molle, trappole, gioielli e dispositivi. Ripara i mezzi.',
    'fabbricando oggetti che non ti riescono sempre',
  ],
  carpentry: [
    'Assembla mobili, contenitori e bastoni in polimero con la sparachiodi.',
    'assemblando oggetti che non ti riescono sempre',
  ],
  alchemy: [
    'Prepara cure, stimolanti, tossine ed esplosivi con il mortaio. Rende più forti gli esplosivi che lanci.',
    'preparando miscele che non ti riescono sempre',
  ],
  cooking: [
    'Cucina cibo che sazia, vicino a una fonte di calore.',
    'cucinando ciò che non ti riesce sempre',
  ],
  fishing: [
    'Pesca pesci e, con un po’ di mano, anche casse. Al largo si recuperano messaggi e relitti.',
    'a ogni lancio della lenza',
  ],
  armslore: [
    'Fa costare meno le mosse speciali. Usata su un’arma o una corazza ne mostra qualità e condizioni e la identifica.',
    'usando le mosse speciali ed esaminando armi e corazze',
  ],
  itemid: [
    'Riconosce gli oggetti speciali, anche i gioielli, e ne stima il valore.',
    'a ogni esame',
  ],
  taste: [
    'Scopre se un cibo è avvelenato e che cosa fa uno stimolante.',
    'a ogni assaggio',
  ],
  carto: [
    'Disegna carte dei luoghi e decifra le mappe del tesoro con un plotter.',
    'disegnando carte e decifrando mappe',
  ],
  camping: [
    'Accende un fuoco con gli accenditori: dopo mezzo minuto riposi in fretta e puoi uscire dal gioco al sicuro anche nei boschi.',
    'a ogni fuoco che provi ad accendere',
  ],
};

export const SKILLS = {};
export const SKILL_IDS = [];
for (const [id, name, group, g, title, use] of L) {
  SKILLS[id] = { id, name, group, g, title, use: !!use, d: D[id][0], up: D[id][1] };
  SKILL_IDS.push(id);
}
export const SKILL_GROUPS = [...new Set(L.map((l) => l[2]))];

export const RANKS = [[100, 'Leggendario'], [90, 'Maestro'], [80, 'Veterano'], [70, 'Esperto'], [60, 'Abile'], [50, 'Competente'], [40, 'Praticante'], [30, 'Principiante']];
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
  ['Reietto', 'Ricercato', 'Spietato', 'Temuto', 'Intoccabile'],
  ['Spregevole', 'Crudele', 'Brutale', 'Letale', 'Spietato'],
  ['Canaglia', 'Infame', 'Feroce', 'Sinistro', 'Sinistro'],
  ['Disonesto', 'Corrotto', 'Bruciato', 'Famigerato', 'Famigerato'],
  ['Rude', 'Sgarbato', 'Losco', 'Ambiguo', 'Ambiguo'],
  ['', 'Noto', 'Rinomato', 'Celebre', 'Celebre'],
  ['Corretto', 'Affidabile', 'Rispettabile', 'Stimato', 'Stimato'],
  ['Onesto', 'Solidale', 'Schietto', 'Ammirevole', 'Ammirevole'],
  ['Pulito', 'Leale', 'Ammirato', 'Illustre', 'Illustre'],
  ['Altruista', 'Coraggioso', 'Esemplare', 'Eroico', 'Eroico'],
  ['Integro', 'Incorruttibile', 'Acclamato', 'Iconico', 'Leggendario'],
];
export function repTitle(fame, karma, female) {
  let k = 0; while (k < KARMA_STEPS.length && karma > KARMA_STEPS[k]) k++;
  let f = 0; while (f < FAME_STEPS.length && fame >= FAME_STEPS[f]) f++;
  let t = REP[k][f];
  if (female && /o$/.test(t)) t = t.replace(/o$/, 'a');
  if (fame >= 10000) t = 'Boss' + (t ? ' ' + t : '');
  return t;
}
