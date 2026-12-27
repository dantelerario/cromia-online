// Valori di bilanciamento degli interventi nati dal confronto con Ultima Online T2A (docs/CONFRONTO.md).
// Qui solo numeri: la logica sta nei moduli del motore. Si possono cambiare anche da server/config.json, nella sezione
// world.balance, scrivendo solo le voci da modificare. Per esempio: "balance": { "thieves": { "on": false } }.
export const BALANCE = {
  // Il ritmo della caccia: quanto si divide il danno di armi e pugni, e quanti crediti lascia una creatura
  hunt: {
    player: 2, // contro un giocatore
    one: 1.05, // una mano o pugni, contro una creatura comune. In T2A il danno era intero
    two: 1.5, // due mani e armi da fuoco: qui picchiano già più che in T2A
    toughOne: 1.65, // capi, operazioni, infestazioni, antenne e simulacri restano com'erano
    toughTwo: 1.85,
    // crediti per grado di bottino, da 0 a 6
    credits: [0, [8, 30], [35, 80], [80, 210], [260, 400], [440, 720], [950, 1700]],
    // oggetti per grado di bottino: la parte decimale è una probabilità
    things: [0, 0.25, 0.8, 1.6, 3, 5, 8],
  },
  // Chi ti uccide ti fruga: in T2A queste creature raccoglievano dai cadaveri, dal 1997 al 22 dicembre 1999
  scavenge: {
    on: true,
    who: 'orc orccap orcmage troll ettin lizard ratman harpy lich lichlord mongbat headless daemon thug gunner runner runnerlord predator',
    sight: 9, // da quante caselle vedono un corpo
    wait: 3500, // quanto resta intatto un corpo appena caduto, in millisecondi
    every: [1700, 3000], // tempo per ogni oggetto
    pieces: 6, // quanti pezzi porta ciascuno
    keep: 20, // minuti prima che la roba finisca dal ricettatore. I crediti a quel punto sono spesi
    dress: 10, // minuti in cui si può rivestirsi con un tocco dopo una morte
  },
  // Ladri nelle città protette. I minuti sono quelli passati in città a piedi, per ogni giocatore
  thieves: {
    on: true,
    first: 5, // minuti prima del primo tentativo
    every: [11, 19], // minuti fra un tentativo e il successivo
    peek: 2600, // quanto guarda nello zaino prima di allungare la mano: è il tempo per scansarsi
    notice: 0.6, // probabilità di accorgersi che guarda, più Scansione o Scansione Tasche diviso 250
    success: 0.8, // probabilità che il furto riesca
    seen: 0.7, // probabilità di accorgersene subito; altrimenti lo si scopre dopo `late`
    late: 5000,
    credits: 60, // sotto questa cifra i crediti non interessano
    share: [6, 16], // percentuale dei crediti addosso
    most: 400,
    weight: 10, // peso massimo di un oggetto
    worth: 400, // prezzo di listino massimo di un oggetto
    spare: ['check', 'deck', 'gpsbook', 'gpstag', 'housedeed', 'key'], // roba che non toccano
    wanted: 45, // secondi di fuga prima che sparisca
    lose: 32, // caselle oltre le quali lo si è perso
    hear: 24, // caselle a cui arriva il grido: lascia circa cinque secondi per decidere
    pace: 215, // millisecondi per passo: chi corre a piedi ne fa uno ogni 200
    trip: 0.045, // probabilità di inciampare a ogni passo
  },
  // Cacciatori rossi: assassini che si incontrano fuori città. I minuti sono quelli passati fuori, a piedi, per ogni
  // giocatore; contano anche i combattimenti, ma nessuno si fa avanti finché non sono finiti
  hunters: {
    on: true,
    first: 14,
    every: [20, 35],
    hot: 1.7, // il tempo corre di più vicino agli ingressi dei sotterranei
    idle: 90, // secondi: chi è fermo da più tempo viene lasciato in pace
    grudge: 0.5, // probabilità che torni qualcuno già incontrato
    from: [19, 24], // caselle a cui compaiono
    speak: 8, // caselle a cui parlano
    pace: 230, // millisecondi per passo mentre seguono
    ask: 0.25, // quota dei crediti addosso che chiedono
    askMin: 40, // sotto questa cifra non trattano
    wait: 14000, // tempo per rispondere
    chase: 70, // secondi di inseguimento prima di lasciar perdere
    hide: 10, // minuti nel nascondiglio prima di vendere la roba
    rest: 40, // minuti prima che un cacciatore abbattuto torni con un'altra identità
    grow: 0.35, // quanto sale la taglia a ogni vittima
    top: 12000,
    // Forza secondo l'abilità di combattimento del bersaglio: abilità, vita, danno, taglia di partenza, compari.
    // Fra una riga e l'altra si interpola. Chi combatte sul posto, bendandosi, vince in media sette volte su dieci: nove contro
    // i programmi a 45, quattro contro i programmi a 100 (300 scontri simulati per tipo)
    power: [
      [0, 35, 34, 0.5, 120, 0],
      [45, 48, 58, 0.7, 200, 0],
      [62, 62, 88, 0.92, 400, 0],
      [76, 76, 116, 1.05, 700, 0],
      [88, 86, 125, 0.95, 1200, 1],
      [100, 97, 165, 1.22, 1800, 1],
    ],
    // correzioni per chi combatte in mischia, con armi da fuoco, con i programmi: vita, danno
    style: { predator: [1, 1], gunner: [1.2, 2.0], runner: [0.8, 0.34] },
    mate: 0.55, // forza dei compari rispetto a chi li guida
    sack: { every: [700, 1200], pieces: 60, wait: 1500, sight: 14 }, // come svuotano un corpo
  },
  // Omicidi: due conteggi, dalle note del 28 marzo 1999. Ore di gioco, non di orologio
  murder: {
    recent: 8, // ore per cancellare un omicidio recente: finché sono cinque, tornare in vita costa abilità
    archive: 40, // ore per cancellarne uno in archivio: finché sono cinque, il nome è rosso
    forever: 5, // alla quinta volta che si diventa rossi lo si resta
    loss: 0.1, // quota persa con cinque omicidi recenti
    lossEach: 0.01, // in più per ogni altro
    lossMax: 0.2,
    dropAll: true, // a un assassino cadono anche gli oggetti personali
  },
  // Il ricettatore rivende al proprietario quello che gli è stato rubato
  fence: { days: 3, ask: 1.25, max: 40 }, // giorni di attesa, prezzo rispetto a quanto pagherebbe un mercante, pezzi a testa
};

// unisce le modifiche della configurazione ai valori di partenza, senza toccare gli originali
export function tune(over, base = BALANCE) {
  const r = {};
  for (const k in base) {
    const a = base[k],
      b = over?.[k];
    r[k] = a && typeof a === 'object' && !Array.isArray(a) ? tune(b, a) : b === undefined ? a : b;
  }
  return r;
}
