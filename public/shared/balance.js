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
