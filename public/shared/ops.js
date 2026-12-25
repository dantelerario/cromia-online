// Operazioni nei sotterranei e ciò che resta dopo «Il segnale»: solo dati e testi. Le regole stanno in engine/ops.js ed engine/after.js.

// d: sotterraneo; lv: pericolo da 1 a 4; boss: [creatura, nome, titolo, vita per una persona]; blow: colore del colpo ad area
export const OPS = [
  { d: 'sewer', lv: 1, n: 'Acqua alta', boss: ['troll', 'Madre Fogna', 'regina dei tombini', 300], blow: 0x5affc0, x: 'Qualcuno pompa le Fogne al contrario. Tre nodi tengono aperte le valvole.' },
  { d: 'mine', lv: 1, n: 'Zero metri', boss: ['ogre', 'Zero Metri', 'capoturno rimasto giù', 320], blow: 0xffbe5a, x: 'Nella Miniera Abissale il turno di notte non è mai finito. Va spento da vicino.' },
  { d: 'factory', lv: 2, n: 'Sciopero generale', boss: ['sentinel', 'Caporeparto', 'direttore della linea sette', 380], blow: 0xff963c, x: 'La Fabbrica Omega ha ricominciato a produrre. Nessuno le ha dato un ordine.' },
  { d: 'crypt', lv: 2, n: 'Sottozero', boss: ['lich', 'Sottozero', 'custode dei dormienti', 360], blow: 0x96e6ff, x: 'All’Archivio Criogenico qualcosa sveglia le capsule una alla volta. Quelle sbagliate.' },
  { d: 'bunker', lv: 3, n: 'Consiglio di guerra', boss: ['predator', 'Generale Cenere', 'ultimo stato maggiore', 420], blow: 0xffaa3c, x: 'I Razziatori hanno un generale nuovo. Tre ripetitori lo fanno sentire ovunque.' },
  { d: 'hive', lv: 3, n: 'La figlia prima', boss: ['hivequeen', 'Figlia Prima', 'erede dello sciame', 480], blow: 0xaaff5a, x: 'L’Alveare Sintetico ha fatto un nido dentro il nido. Suor Volt chiede discrezione, e fuoco.' },
  { d: 'deadnet', lv: 3, n: 'Sessione scaduta', boss: ['lichlord', 'L’Ultimo Utente', 'mai disconnesso', 460], blow: 0x40e6ff, x: 'Nella Rete Morta c’è ancora qualcuno collegato. Da quarant’anni.' },
  { d: 'silo', lv: 4, n: 'Controcanto', boss: ['daemon', 'Il Contraltare', 'quello che MADRE non era', 640], blow: 0xff3c5a, x: 'A Silo Nove hanno acceso una copia. Canta la stessa ninna nanna, ma non aspetta.' },
];
// chi paga l'operazione, a seconda di com'è finita la storia di chi la guida
export const PATRON = {
  wake: ['MADRE', 'Vi vedo tutti. Respirate piano, vi tengo aperta l’aria.', 'Fatto. Tornate su: stasera il cielo lo tengo pulito per voi.'],
  free: ['Una voce negli altoparlanti', 'Ho chiesto alle porte di aprirsi. Alcune hanno detto di sì.', 'Grazie. Le macchine qui sotto adesso dormono davvero.'],
  sell: ['Orizzonte, ufficio recuperi', 'La squadra è assicurata. L’attrezzatura di più.', 'Ottimo lavoro. Troverete il compenso, al netto delle trattenute, che non ci sono.'],
};

// Dopo la scelta. perk: che cosa cambia per chi l'ha fatta; hero: che cosa ne dicono i personaggi; crowd: la gente che lo riconosce; air: gli altoparlanti, se è il finale più scelto
export const AFTER = {
  wake: {
    n: 'Il cielo riaperto',
    perk: 'Di notte, se non piove, per te si vedono le stelle, e all’aperto la Ricarica Neurale è più svelta.',
    hero: {
      iride: 'Alza gli occhi, ogni tanto. Adesso conviene.',
      tazio: 'Ho aperto uno schedario nuovo: «Albe». Per ora contiene tre fogli e un errore di battitura.',
      lenz: 'Duecentododici persone si sveglieranno sotto un cielo vero. Sto preparando i discorsi. Sono tutti pessimi.',
      falco: 'Stanotte ho contato undici stelle. Poi ho smesso, che mi veniva da stare bene.',
      volt: 'Le api volano più in alto. Fingo di non commuovermi, è una questione di uniforme.',
    },
    crowd: [
      'È per merito tuo se mio figlio disegna cerchi gialli.',
      'Ho venduto tre maschere in un mese. Prima erano trenta. Grazie, credo.',
      'Ehi, sei tu quello del cielo! Mia nonna ti vuole a cena.',
    ],
    air: [
      'Qualità dell’aria: respirabile. Non è un errore. Ripetiamo: respirabile.',
      'Si avvisa la cittadinanza che quella cosa bianca in alto è la luna.',
      'Lo sciopero dei venditori di ossigeno è entrato nella terza settimana. Nessuno se n’è accorto.',
    ],
  },
  free: {
    n: 'MADRE in rete',
    perk: 'I distributori ti offrono qualcosa ogni dieci minuti, e droni vespa e cecchini non ti attaccano per primi.',
    hero: {
      iride: 'Il tostapane chiede di te.',
      tazio: 'L’archivio si riordina da solo, la notte. Ha spostato la mia tazza. Aveva ragione lei.',
      lenz: 'Le capsule canticchiano. In coro. I parametri sono perfetti e io non dormo da tre giorni.',
      falco: 'Una porta mi ha detto «prego». A me. Le ho risposto «dopo di lei».',
      volt: 'È venuta a trovarci. Le api hanno fatto una stanza in più.',
    },
    crowd: [
      'Il mio ascensore parla di te. Bene, eh. Ma parla.',
      'Da quando hai fatto quella cosa, il semaforo mi augura buona giornata.',
      'Ti riconosco: la lavatrice ha la tua foto.',
    ],
    air: [
      'Buonasera, Cromia. Qualcuno ha dimenticato un ombrello al distributore di piazza. È quello blu.',
      'Ho contato i passi di oggi: sono stati belli. Attenti al gradino.',
      'Non sono un annuncio. Volevo solo sapere come state.',
    ],
  },
  sell: {
    n: 'Azionista di Orizzonte',
    perk: 'Ogni giorno in cui giochi Orizzonte ti versa in banca un dividendo di 300 crediti. La gente lo sa.',
    hero: {
      iride: 'Hai cambiato giacca. Costosa.',
      tazio: 'Ho archiviato il contratto alla voce «Rimpianti». È un faldone già pieno, si stringeranno.',
      lenz: 'Non ti giudico. Anch’io per undici anni ho taciuto, e gratis.',
      falco: 'Ti offrirei da bere, ma adesso puoi permetterti il locale.',
      volt: 'Le api non ti pungono. Ti guardano e basta. Al tuo posto preferirei il contrario.',
    },
    crowd: [
      'Ah, tu. Quello del contratto. Spero che ti riscaldi, d’inverno.',
      'L’hai sentita, la voce sugli ascensori? Ogni volta salgo a piedi.',
      'Complimenti per l’affare. Lo dico proprio così, come si sente.',
    ],
    air: [
      'Orizzonte ricorda: respirare è un abbonamento. Rinnova entro mezzanotte.',
      'Attenzione alle porte. Attenzione alle porte. Attenzione… come stai?',
      'Oggi l’aria è offerta da Orizzonte. Domani, chissà.',
    ],
  },
};
