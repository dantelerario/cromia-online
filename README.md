# Cromia Online

MMO sandbox isometrico in stile cyberpunk, con le regole di Ultima Online del periodo 1997-99: abilità che crescono usandole, PvP aperto fuori città, saccheggio totale, artigianato, case nel mondo, gilde in guerra. Si gioca nel browser.

Nomi, mappa, grafica, musica ed effetti sono originali e generati dal codice: nel repository non ci sono immagini né file audio.

## Il mondo

Un continente di 3456 × 2448 caselle, con circa 3,4 milioni di caselle di terraferma: scudo artico, dorsali montuose con valichi, foreste, deserto, giungla, uno stivale, un arco di isole. Fiumi e laghi seguono i rilievi, il clima dipende da latitudine, quota e umidità. Ci sono 12 città unite da strade, 8 sotterranei da 3 livelli e quasi 300 luoghi d'interesse fra accampamenti, rovine, oasi, torri radio e capsule di clonazione.

La mappa non è un file: nasce da un seme fisso in un paio di secondi, uguale su server e browser. Creature e materiali esistono solo nelle zone vicine ai giocatori, quindi la grandezza del mondo non pesa sul server.

## Personaggi e creature

Persone, vestiti, corazze, armi e creature sono modelli 3D low-poly scolpiti dal codice e disegnati in tempo reale con WebGL2 dentro la scena isometrica: scheletro a 32 ossa, pose fuse fra loro, ombre proiettate, luci al neon. Ogni creatura del bestiario ha il suo modello. Piante, oggetti e icone passano dallo stesso motore: l'icona di un giubbotto è il giubbotto che ti vedi addosso.

Le regole sono quelle di Ultima Online, l'ambientazione no. Al posto di draghi, demoni e orchi ci sono cannoniere d'assalto, cyberpsicopatici, Razziatori, androidi, sciami di droni e IA impazzite. Al posto degli incantesimi, 64 programmi lanciati dal cyberdeck: scariche EMP, lance al plasma, laser orbitali, virus, naniti, entità evocate dalla rete. Le armi sono 51: lame monofilari, motoseghe, asce termiche, martelli pneumatici e bastoni taser accanto a revolver, pistole smart, fucili d'assalto, di precisione, tesla e a rotaia, archi a carrucole e balestre magnetiche per chi non vuole farsi sentire. Sopra i vestiti di strada si portano pelle, kevlar, fibra, chitina coltivata, composito ed esoscheletri, con dieci scudi, caschi, maschere e gioielli. Le creature sono 99, dalle galline da cortile al kraken di rete.

Passo e corsa seguono la meccanica vera: il piede in appoggio resta fermo a terra e rotola dal tallone alla punta, fra un appoggio e l'altro della corsa c'è una fase di volo, le spalle vanno al contrario del bacino, chi accelera allunga la falcata. Nelle svolte la testa arriva prima del corpo; fermandosi si fa l'ultimo passo. Da un movimento all'altro si passa con una molla che conserva la velocità di ogni articolazione, senza dissolvenze.

I colpi si alternano secondo l'arma impugnata e il danno arriva quando la lama arriva. Si schiva, si para, si estrae e si rinfodera; in guerra si cammina con l'arma alta. Chi lavora ha il suo gesto (piccone, sega, canna, martello, cyberdeck, bende), e così le creature: urlano quando ti vedono, balzano, fiutano, cadono in modi diversi.

Senza scheda video il gioco parte lo stesso: disegna gli stessi modelli con il processore, a dettaglio ridotto. Il dettaglio si regola in Opzioni; su *Automatico* scende da solo se il computer non tiene il passo e risale quando c'è margine: prima in prova, e a ogni prova fallita aspetta il triplo, così non va avanti e indietro. Il tasto a sinistra dell'1 (o Opzioni) apre il riquadro delle prestazioni: fotogrammi al secondo, tempo per fotogramma, calcolo, latenza e dettaglio in uso.

## Città, luci ed effetti

Tutto è in scala con una persona alta due caselle: un piano è alto tre, le porte si varcano senza chinarsi, le auto occupano 4 × 2 caselle e nelle discariche ci si gira attorno. Palazzi, torri, vetrine, insegne, auto e porte scorrevoli sono modelli costruiti dal codice in un filo separato, così camminando non si perde un fotogramma. Quando un edificio copre il personaggio si apre un varco attorno a lui e il resto della città resta intero.

Di notte le facciate si riflettono sull'asfalto, di più quando piove; porte e vetrine allargano la loro luce sul marciapiede, i lampioni hanno un cono, e ogni figura prende colore e direzione dalle due luci più forti che ha attorno. Le armi lasciano scie continue, i colpi spostano chi li riceve, volano bossoli, scintille e schegge, a terra restano macchie, fori e bruciature che poi sbiadiscono. In città ogni tanto passa un'auto volante; durante i temporali arrivano lampi e tuoni.

## Aria e vita minuta

Ogni ambiente ha la sua aria: ombre di nuvole che attraversano il terreno, foschia nelle paludi e nei boschi all'alba e al tramonto, raggi di sole fra gli alberi, foglie, braci nella cenere, aurora sulle nevi. In città ci sono strisce pedonali, tombini che sbuffano vapore e cartacce, piccioni che si alzano in volo quando arrivi, topi di notte, droni che portano pacchi; fuori passano stormi, farfalle, pesci che saltano. Si spegne tutto da Opzioni.

## Moto, auto e barche

Undici mezzi: quattro moto, quattro auto, una berlina a propulsori che passa anche sull'acqua bassa, una moto d'acqua e un peschereccio. Si comprano nei garage, si provano con un'anteprima 3D, si colorano. Ognuno ha la sua accelerazione, tenuta e velocità, soffre o no lo sterrato, consuma batteria e si ricarica alle colonnine. Nel bagagliaio si carica roba, sui sedili salgono gli amici, l'autoradio cambia stazione, il pilota automatico te lo porta dove sei. Se investi qualcuno lo senti, se sbatti il mezzo si rompe, se lo distruggono lo riprendi in garage pagando. Quello che non usi più lo rivendi al concessionario a metà prezzo. Le auto parcheggiate per strada si rubano con un grimaldello; poi serve un ricettatore che ripulisca la targa.

## Armi, corazze e mosse

Ogni arma ha un suo posto. Quelle a una mano sono rapide e lasciano libero lo scudo, quelle a due mani picchiano più forte e più piano, le armi da fuoco tengono la distanza ma non sparano in corsa. A pari abilità nessuna domina le altre: i numeri escono da tornei di migliaia di duelli simulati con il motore vero, e un test controlla che restino nei limiti.

**Mosse speciali.** Ogni arma ne ha due fra tredici (perforazione, emorragia, disarmo, disarcionamento, doppio colpo, blocco neurale…): la prima si usa da 70 nell'arma e in Tattica, la seconda da 90. Si armano con `,` e `.`, si pagano in banda solo se il colpo va a segno, e colpire con un'arma ricarica la banda. Perizia Armi le fa costare meno.

**Corazze.** Quattro pezzi della stessa famiglia danno il suo pregio (al composito ne bastano tre).

| Famiglia | Pregio |
|---|---|
| sintopelle | non intralcia Ricarica Neurale né Furtività |
| kevlar | un quinto di danno in meno dai colpi a distanza, non fa rumore |
| fibra | non fa rumore, Ricarica Neurale a metà |
| chitina | metà delle tossine non attecchisce |
| composito | un sesto di danno in meno dai programmi |
| esoscheletro | 40 kg di carico in più, non ti buttano a terra |

**Armi specializzate.** Fra le armi speciali alcune fanno danno doppio contro una famiglia di nemici: ragni e sciami, mech, IA corrotte, Razziatori, cannoniere, nuclei, rettili, cyberpsicopatici.

## Mare, mappe e tesori

In barca si esce dalle acque basse: si pesca al largo, si tirano su capsule di soccorso che indicano un relitto, si gettano reti a impulsi e qualche volta risponde un kraken. Con un plotter si disegnano carte del posto, con segni e nomi. Le mappe del tesoro vanno decifrate con Cartografia, raggiunte e scavate col piccone: il forziere è chiuso, trappolato e sorvegliato.

## Mestieri e vita sociale

Quarantanove abilità e nove mestieri. Si semina e si raccoglie, si tosa, si fila, si tesse; ci si accampa per uscire al sicuro lontano da casa; si piazzano e si disinnescano trappole; si avvelena il cibo e lo si assaggia per scoprirlo; si legge un cadavere per sapere chi è stato. Quaderni da scrivere e sigillare, bacheche in ogni piazza, scacchi, dama e dadi, barbiere, mercenari a giornata, corporazioni di mestiere con sconti. CromiaSec ed Entropia sono due fazioni nemiche con gradi, scudi e pattuglie. Bracciali, anelli, orecchini, collane ed emettitori possono contenere programmi a cariche.

**Commesse.** Metallurgici, armieri, sarti e assemblatori affidano ordini a chi ha la mano: dieci, quindici o venti pezzi fatti da te, a volte in un metallo preciso o solo eccezionali. Pagano in crediti, fama, polvere di rinforzo che allunga la vita dell'equipaggiamento, attrezzi runici che lasciano sempre qualcosa di speciale sul pezzo e, per gli ordini più grossi, chip di potenziamento.

**Droni legati.** Un drone nutrito a lungo si lega a te: se lo distruggono resta il suo nucleo di memoria, da ricostruire con Riparazione Droni o in un garage.

**In viaggio.** Una rubrica GPS tiene sedici tag e venti cariche di Rientro: si apre, si sceglie, si parte. Le bolle di carico trasformano una montagna di lingotti in un foglio, da riaprire in banca.

## Settori infestati

Cinque nodi dormono lontano dalle città; il terminale delle taglie li elenca e ne segna uno sulla mappa. Chi ne risveglia uno affronta quattro ondate e un capo che chiama rinforzi e carica colpi ad area, annunciati a terra per chi ha i riflessi di spostarsi. Le ondate crescono con il numero di chi combatte. In premio ci sono crediti che piovono, un'arma specializzata e i **chip di potenziamento**, che portano il tetto di un'abilità da 100 a 105, 110, 115 o 120.

## Contatti e messaggi

Il tasto `È` (`[` sulle tastiere americane) apre i Contatti: chi è in linea, amici, messaggi, ignorati. `/m Nome testo` scrive in privato a chiunque: chi non c'è trova il messaggio al rientro. Un amico si vede dov'è solo se l'amicizia è ricambiata, e dall'elenco di chi è in linea ci si può togliere. Ignorare vale per tutti i personaggi di quell'account e per ogni canale. Una segnalazione arriva a chi gestisce il server con le ultime frasi sentite.

La password si cambia dalla schermata dei personaggi.

## Antenne contese

Sei antenne fuori città, rombi colorati sulla mappa. Le tengono all'inizio le due fazioni, con una guarnigione; una gilda, o chi milita nell'altra fazione, se le prende restando sul posto due minuti in uno, meno in più persone. Una gilda ne ricava 60 crediti l'ora ciascuna, nella propria cassa. Quelle prese da giocatori si attaccano solo fra le 21 e le 23, così nessuno le perde mentre dorme; se per tre giorni non passa nessuno tornano alla fazione.

## Arena Zero

In ogni piazza un terminale porta a una sala dove si combatte senza morire e senza perdere niente.

- **Duelli** su invito (`/sfida Nome posta`), con una posta in crediti se si vuole.
- **Classificata:** una coda che abbina per punteggio.
- **Simulacri:** otto avversari finti, uno più duro dell'altro, per provare un personaggio anche da soli.
- **Tornei** la domenica alle 18, da quattro iscritti in su, 200 crediti a testa che finiscono nel premio.
- **Stagioni** di un mese per arena e gilde, con premi e albo d'oro. Le classifiche si aprono con `/classifiche`.

## Mercato

Un terminale in ogni piazza cerca fra i negozi di tutti i giocatori e tiene le aste. Chi vende lascia l'oggetto in deposito, chi offre lascia i crediti: se viene superato gli tornano in banca. Un'offerta negli ultimi due minuti allunga l'asta. Mettere all'asta costa il 2% della base, vendere il 5% del ricavato.

## Operazioni

Il terminale delle taglie propone anche otto operazioni, una per sotterraneo, da fare in un'ora, da soli o in gruppo: tre nodi da spegnere al primo livello, una squadra da eliminare al secondo, un capo al terzo. Nemici e capo crescono con la squadra. Le più facili si fanno da soli con un personaggio formato; l'ultima, a Silo Nove, è pensata per quattro.

## Storia, memorie ed eventi

**Il segnale** è una trama in 13 capitoli: comincia da una radio che suona da sola al Bar Frequenza di Cromia e porta fra città, sotterranei e accampamenti, con cinque personaggi da incontrare e tre finali. Il finale scelto resta: cambiano ciò che dicono i cinque personaggi, chi paga le operazioni, come ti accoglie la gente, che cosa annunciano gli altoparlanti secondo la scelta più votata, e ognuno dei tre porta un suo piccolo vantaggio. Una freccia azzurra indica la prossima tappa. Per il continente sono sparse 24 **memorie**, piccoli schermi lasciati da chi è passato prima. Trama, memorie e notizie stanno nel diario (N).

Ogni sette-tredici minuti succede qualcosa: cade una capsula di rifornimenti, una città resta al buio e arrivano i saccheggiatori, si avvista un bersaglio raro, una stazione viene occupata, passa una contrabbandiera, il cielo si apre. CromiaNews lo annuncia e la gente ne parla. La gente parla anche di te: riconosce chi ha fatto un'impresa, e dopo un po' di acquisti i mercanti ti trattano da cliente abituale e ti scontano qualcosa.

## La gente e i nemici

I cittadini hanno da fare: vanno al bar, comprano al distributore, si siedono, giocano, parlano fra loro, si riparano dalla pioggia, commentano chi passa e scappano se si spara. I mercanti lavorano e salutano, gli agenti pattugliano e fermano anche le bestie che entrano in città.

I nemici dello stesso gruppo si avvisano, accerchiano prendendo ognuno un lato, i tiratori tengono la distanza e cambiano posto dopo il colpo, gli hacker riparano i compagni. Chi è ferito si ritira verso i suoi e torna con loro; chi ti perde di vista va dove ti ha visto l'ultima volta. Spari ed esplosioni attirano chi è nei paraggi.

**Chi ti uccide ti fruga.** Bruti, bande, IA corrotte e altre creature raccolgono dai corpi, a cominciare dai crediti. Una freccia rossa porta a chi ha la tua roba: lo abbatti e la riprendi. Dopo venti minuti finisce dal ricettatore, che te la rivende.

**Ladri.** Nelle città ogni tanto qualcuno guarda nello zaino e prova a sfilare qualcosa. Ci si allontana in tempo, lo si insegue, oppure si grida «guardie!» (tasto a destra della L, o il pulsante che compare).

**Cacciatori rossi.** Otto assassini con nome e taglia girano fuori città. Chiedono il pizzo: si paga, si combatte o si scappa. Se vincono portano tutto in un covo e la loro taglia sale; se perdono, il loro impianto cranico si incassa al terminale delle taglie.

**Omicidi.** Ogni omicidio resta otto ore fra i recenti e quaranta in archivio, contando solo il tempo di gioco. Con cinque in archivio il nome è rosso; con cinque recenti tornare in vita costa dal 10 al 20% delle abilità; alla quinta volta che si diventa rossi lo si resta. A un rosso cadono anche gli oggetti personali.

## I primi passi

Chi crea un personaggio trova la barra rapida già pronta e una guida di tre o quattro passi, diversa per mestiere: si impara a muoversi, si fa la prima cosa del proprio lavoro e si incassano i primi crediti. Il Samurai abbatte e fruga, il Netrunner lancia programmi, il Tecnico fabbrica e vende, il Dronista collega un drone e lo cede, l'Ombra scassina cassette per conto di un negozio, il Synther suona per le mance. Si salta con un pulsante e si riapre dalla Guida (H). La trama comincia solo dopo, e trama, incarico ed evento non stanno mai aperti tutti insieme.

**Il giro della città.** Finiti i primi passi la stessa scheda propone un giro di sette tappe, meno di cinque minuti: zaino e personaggio, banca, ripperdoc, negoziante, terminale delle taglie, poi abilità, mappa e diario. Una freccia porta sul posto e ogni tappa si chiude quando si fa la cosa, non premendo «Avanti». L'ultima è «Che cosa puoi fare adesso»: otto voci, dalla caccia alle gilde, ognuna con un pulsante che segna sulla mappa il posto più vicino, o la città in cui si trova. Si può rimandare, saltare una tappa o tutto; morte, uscite e viaggi non fanno perdere il punto. Chi ha già un personaggio trova giro ed elenco nella Guida.

Attaccando qualcuno fuori portata il personaggio si avvicina da solo, aggirando gli ostacoli; se non c'è strada lo dice. Si spegne da Opzioni.

Le abilità salgono usandole: con un combattimento continuo la principale arriva a 70 in circa un'ora, a 90 in cinque, a 100 in quindici. La finestra delle abilità (K) spiega a che cosa serve ognuna delle 49 e come cresce.

## Novizi

Un personaggio nuovo parte protetto: in superficie le creature non lo attaccano per prime, nessun giocatore può fargli del male (né lui a loro), ladri e cacciatori lo ignorano, nessuno fruga il suo corpo, e se muore un'unità medica lo raggiunge sul posto. Finisce dopo tre ore di gioco, quando un'abilità di combattimento arriva a 70, o quando ci rinuncia cliccando sull'icona NOV. Ogni giorno, per tutti, la prima ora di gioco vale una volta e mezza per le abilità.

Dal 15 dicembre al 6 gennaio in ogni piazza c'è un albero di luci, e chi entra trova un pacco nello zaino.

## Incarichi e gruppi

Ai terminali delle taglie si accettano incarichi, uno alla volta: caccia, nidi con un capo da ripulire, consegne, forniture. Le consegne fra città si fanno su strada: portali, Rientro e rubrica respingono il pacco, e qualcuno proverà a prenderselo. Una freccia porta sul posto; la paga cresce con la reputazione. Le offerte cambiano ogni dodici minuti e sono le stesse in tutte le città. Le forniture convengono a chi raccoglie: comprare in negozio e consegnare non rende. Fino a sei persone possono formare un gruppo: si vedono vita e posizione, si parla con `/p` e la caccia vale per tutti quelli vicini.

## Italiano e inglese

Il gioco è in due lingue: interfaccia, oggetti, creature, luoghi, trama, dialoghi, insegne e messaggi di sistema. Al primo avvio segue la lingua del browser (italiano se è italiano, altrimenti inglese); si cambia dalla schermata d'ingresso o da *Opzioni*, anche durante la partita, e la scelta resta nel browser. Ognuno ha la sua: sullo stesso server chi gioca in italiano e chi gioca in inglese si incontrano nello stesso mondo. Quello che scrivono le persone (chat, nomi, gilde, quaderni) non viene tradotto. Le righe già uscite nel registro restano nella lingua di prima.

In inglese i luoghi hanno un altro nome (Porto Ruggine è Rust Harbor, Altoforno è Blastforge), ma sono gli stessi: i salvataggi non cambiano.

## Suono

Tutto è sintetizzato, campione per campione. I passi cambiano con il terreno e con chi cammina; ogni impatto unisce il suono dell'arma a quello del materiale colpito; le voci hanno una gola con formanti. Chi parla si sente: ogni frase diventa sillabe, con l'altezza propria di quella persona e l'intonazione della frase; dove c'è gente c'è brusio. I suoni lontani si smorzano, quelli dietro un muro arrivano ovattati, l'eco dipende dal posto: strada, valle, stanza, caverna. Ogni bioma e ogni sotterraneo ha il suo sottofondo.

I brani sono 36: città, territori, sotterranei, bar, combattimenti. In modalità guerra (Tab) il brano del posto si carica di tamburi, basso e chitarre alla battuta successiva; quando ci si batte entra un tema di combattimento, diverso fra città, natura e sotterranei, con uno apposta per i nemici più grossi. Di notte le musiche si alleggeriscono.

## Avviarlo sul tuo PC

Serve [Node.js](https://nodejs.org) 20 o più recente.

- **Windows:** doppio clic su `avvia-server.bat`
- **macOS e Linux:** `./avvia-server.sh`
- **A mano:** `npm install` e poi `npm start`

Apri `http://localhost:8787`. Un nome mai usato crea un account nuovo, dopo una conferma, e **il primo account in assoluto diventa amministratore**: registra il tuo prima di invitare qualcuno.

## Far entrare gli amici

**Stessa rete di casa.** All'avvio il server stampa l'indirizzo da dare agli altri, per esempio `http://192.168.1.20:8787`. Windows può chiedere di autorizzare Node.js nel firewall.

**Da internet.** Il modo più semplice, senza toccare il router, è un tunnel Cloudflare:

```
cloudflared tunnel --url http://localhost:8787
```

Il comando stampa un indirizzo `https://….trycloudflare.com`: chi lo apre trova client e server insieme. L'indirizzo cambia a ogni avvio del tunnel; per averne uno fisso serve un tunnel con nome e un dominio.

**Se la linea cade.** Dopo 8 secondi senza risposta compare «Connessione persa, riprovo…» e il gioco si ricollega da solo, sullo stesso personaggio e nello stesso punto. Vale anche quando riavvii il server, che prima di chiudersi salva. Il gioco e il server devono avere la stessa versione: se non coincidono l'ingresso è bloccato e un messaggio dice chi dei due va aggiornato.

**Sempre acceso.** Per tenerlo su un VPS, con un indirizzo fisso e a PC spento, i passi sono in [deploy/LEGGIMI.md](deploy/LEGGIMI.md), con il servizio di sistema e la configurazione di Caddy già pronti.

## GitHub Pages

1. Crea il repository e carica il progetto sul ramo `main`.
2. In **Settings > Pages** scegli **GitHub Actions** come sorgente.
3. A ogni push il workflow esegue i test e pubblica `public/`.

Con la sorgente «Deploy from a branch» il sito funziona lo stesso: `index.html` nella radice rimanda a `public/`. In quel caso però i test non bloccano la pubblicazione.

Dalla pagina pubblicata la modalità solitaria funziona subito. Per collegarsi al tuo PC, scrivi l'indirizzo del server nella schermata di accesso, oppure mettilo in `public/config.js` così è già compilato per tutti. Una pagina `https` accetta solo indirizzi `wss://`, quindi da fuori serve il tunnel: `wss://….trycloudflare.com/ws`.

## Comandi

Questi sono i tasti di partenza: si cambiano tutti da *Opzioni > Tasti*. Sul telefono c'è un menu a scomparsa e i pulsanti Attacca, Usa e Prendi.

| Tasto | Azione |
|---|---|
| destro tenuto, WASD, frecce | movimento (lontano dal personaggio = corsa) |
| clic / doppio clic | guarda / usa, apri, parla, attacca se in guerra |
| trascina | sposta oggetti, stacca le barre vita |
| Tab, Spazio | guerra o pace, attacca il più vicino |
| `,` e `.` | prima e seconda mossa speciale dell'arma |
| 1–0 | barra rapida: ci trascini programmi, abilità e oggetti |
| Q, T | bersaglio: te stesso, ultimo |
| V, Z | usa ciò che hai più vicino (sali e scendi dai mezzi), prendi tutto dal contenitore aperto |
| U, C, Y | chiama il tuo mezzo, clacson, autoradio |
| È, G, N | contatti, gruppo, diario |
| doppio clic sulla mappa | mette o toglie un segnaposto |
| P I K L M J O H | personaggio, zaino, abilità, cyberdeck, mappa, registro, opzioni, guida |
| tasto a sinistra dell'1 | riquadro delle prestazioni |

**Finestre.** Nei negozi ogni arma e corazza mostra danno, velocità, protezione e la differenza con ciò che indossi. Le finestre di mercanti e terminali si aprono accanto al personaggio e si chiudono quando te ne vai. In alto, accanto alla vita, ci sono gli effetti attivi con il tempo che resta. Ogni contenitore si può vedere sparso o a griglia ordinata, con la ricerca. Il registro (J) si filtra fra voci e sistema.

**Macro.** Da *Opzioni > Macro*: una sequenza di azioni (programma, abilità, oggetto, frase, bersaglio, attesa) su un tasto a scelta o nella barra rapida.

Parole che funzionano parlando: `compra`, `vendi`, `insegna`, `banca`, `ritira 500`, `guardie`, `tutti seguitemi`, `tutti attaccate`, `blocca questo`, `proteggi questo`.

Comandi in chat:

| Comando | Effetto |
|---|---|
| `/m Nome testo`, `/r testo` | messaggio privato, risposta all'ultimo |
| `/g testo`, `/p testo` | parla alla gilda, al gruppo |
| `/online`, `/amici` | chi è in linea, i tuoi amici |
| `/amico Nome`, `/ignora Nome`, `/segnala Nome motivo` | amici, ignorati, segnalazioni |
| `/sfida Nome posta`, `/arena`, `/classifiche` | duelli e classifiche |

Tutto vale anche in inglese, qualunque sia la lingua scelta: `buy`, `sell`, `train`, `bank`, `withdraw 500`, `guards`, `all follow me`, `/friends`, `/ignore`, `/report`, `/duel`, `/rankings`, `/market`, `[bow`, `[wave`, `[dance`.

Gesti: `[inchino`, `[saluta`, `[balla`, `[esulta`, `[indica`, `[ruggisci`, `[boh`, oppure la parola fra asterischi. Su panchine e sedie ci si siede fermandosi.

## Configurazione

`server/config.json` nasce al primo avvio come copia di `config.example.json`.

| Chiave | Significato |
|---|---|
| `port`, `maxPlayers` | porta e numero massimo di giocatori |
| `maxPerIp`, `newPerIp` | collegamenti insieme (8) e account nuovi in un giorno (5) dalla stessa linea; il computer del server non ha limite sugli account |
| `origins` | siti da cui ci si può collegare, per esempio `["https://tuonome.github.io"]`; vuoto = da ovunque. La pagina servita dal server stesso vale sempre |
| `autoAccounts` | `false` blocca la registrazione di nuovi account |
| `saveMinutes`, `backups` | frequenza dei salvataggi e copie conservate |
| `dailyBackups` | copie giornaliere compresse da tenere in `data/giorni/` (7) |
| `world.skillGain` | ritmo delle abilità: con 1 si arriva a 100 in circa 15 ore di combattimento, con numeri più alti si fa prima |
| `world.loot`, `world.housePrice` | moltiplicatori di crediti e prezzo delle case |
| `world.events` | `false` spegne gli eventi del mondo |
| `world.guide` | `false` toglie la guida dei primi passi e il giro della città |
| `world.young` | `false` toglie la protezione ai personaggi nuovi |
| `world.zone` | fuso orario di assedi, tornei e stagioni (`Europe/Rome`) |
| `world.siege` | ore in cui si attaccano le antenne prese da giocatori: `[21, 23]`, `true` sempre, `false` mai |
| `world.garrison` | `false` toglie le guarnigioni dalle antenne |
| `world.cup` | tornei: `days` (0 è domenica), `h` l'ora, `min` gli iscritti minimi; `false` li spegne |
| `world.fest` | `false` spegne alberi e pacchi di fine anno |
| `world.bodMin`, `world.swarmMin` | minuti fra due commesse (20) e di riposo di un nodo infestato (25) |
| `world.statLoss`, `world.murderLimit` | penalità e soglia per gli assassini |
| `world.balance` | danno alle creature, bottino, saccheggio, ladri, cacciatori, omicidi, ricettatore. Si scrivono solo le voci da cambiare rispetto a `public/shared/balance.js`, per esempio `{ "hunters": { "every": [40, 60] }, "thieves": { "on": false } }` |

Nella console del server: `chi`, `annuncia <testo>`, `admin <account>`, `salva`, `esci`. In gioco gli amministratori scrivono `[aiuto` in chat per i comandi da Game Master.

**Moderazione**, in console oppure in chat con `[` davanti:

| Comando | Effetto |
|---|---|
| `blocca <nome> [durata] [motivo]` | chiude la sessione e impedisce l'accesso; senza durata è per sempre |
| `sblocca <nome>` | toglie il blocco |
| `silenzia <nome> [durata]` | non può parlare; senza durata un'ora |
| `voce <nome>` | ridà la parola |
| `bloccalinea <nome> [durata]` | chiude la linea internet da cui è entrato: serve contro chi, bloccato, registra un altro account. Resta fuori anche chi vive con lui |
| `sbloccalinea <nome>` | la riapre |
| `puniti` | elenco di chi è bloccato o silenziato, linee comprese |
| `segnalazioni` | le ultime segnalazioni dei giocatori, con ciò che avevano sentito |
| `password <nome>` | dà una password provvisoria, da cambiare al primo ingresso |

La durata si scrive `30` (minuti), `2h`, `7g`. Il nome può essere quello del personaggio o dell'account; con `@nome` si indica sempre l'account. La password di un amministratore si reimposta solo dalla console; a server spento, con `npm run password -- nome`. Dopo dieci password sbagliate in un minuto dalla stessa linea bisogna aspettare; dopo venti sullo stesso account, da linee diverse, l'account si chiude per un quarto d'ora a tutti tranne che alle linee da cui il proprietario è già entrato. In chat, `[torneo 10` apre un torneo che comincia dopo dieci minuti.

I dati stanno in `data/`: `mondo.json` con le copie numerate, `giorni/` con una copia al giorno, `accounts.json`, dove le password sono derivate con scrypt, e `linee.json` con le linee bloccate, scritte come impronte e non come indirizzi. La cartella è esclusa da git: non pubblicarla.

## Com'è fatto

```
public/shared/          dati e regole, usati da server e browser
public/shared/atlas.js  città, sotterranei, strade, regioni, tipi di terreno
public/shared/geo.js    forma del continente, rilievi, fiumi, clima
public/shared/engine/   il motore: combattimento, hacking, IA, artigianato, case, gilde
                        brain.js: creature e nemici; citizens.js: gente e guardie; contracts.js: incarichi; party.js: gruppi
                        story.js: trama e memorie; events.js: eventi e notizie
                        vehicles.js: mezzi; sea.js: mare, carte e tesori; trades.js: mestieri, abilità e programmi in più
                        social.js: fazioni, mercenari, libri, giochi; wild.js: fauna, fattorie, piastre dei sotterranei
                        moves.js: mosse speciali; classic.js: commesse, rubrica, droni legati, novizi; swarm.js: infestazioni
                        guide.js: primi passi; tour.js: giro della città; gigs.js: mance, cassette, droni venduti; economy.js: costo di ricette e merci
                        contacts.js: messaggi, amici, segnalazioni; turf.js: antenne; arena.js: duelli, tornei, stagioni
                        market.js: negozi e aste; ops.js: operazioni; after.js: dopo il finale; clock.js: ora del fuso scelto
                        scavenge.js: chi fruga i corpi, ricettatore; murder.js: omicidi; thieves.js: ladri; hunters.js: cacciatori rossi
public/shared/balance.js  i numeri di danno, bottino, saccheggio, ladri, cacciatori e omicidi, tutti in un posto
public/shared/rivals.js antenne, simulacri, premi; ops.js: operazioni e testi dei tre finali
public/shared/professions.js  le professioni: abilità, dotazione, barra; skills.js: le abilità e la loro descrizione
public/shared/moves.js  le mosse e quali ha ogni arma; classic.js: famiglie di nemici, commesse, ondate
public/shared/vehicles.js  i mezzi e come si guidano
public/shared/lore.js   i testi: personaggi, capitoli, memorie
public/shared/lang.js   le lingue: come si traducono le frasi; lang/en.js: il dizionario inglese
public/js/              client: renderer, interfaccia, audio
public/js/stage.js      motore 3D (WebGL2, con ripiego sul processore)
public/js/mesh.js       costruttore di modelli; bones.js e rig.js: scheletro e pose
public/js/locomotion.js passo e corsa: appoggio, volo, falcata; gait.js: zampe delle creature
public/js/moves.js      gesti: lavoro, colpi, reazioni, morti, saluti; motion.js: quando usarli
public/js/people.js     corpi, volti, capelli, vestiti, corazze; wardrobe.js: cappelli, maschere, gioielli; arms.js: armi e scudi
public/js/beasts.js     quadrupedi e droni; fauna.js: fattoria, rettili, mostri marini; biped.js: mech; cyborgs.js: gang, androidi, cyborg; machines.js: cannoniere, sciami, IA
public/js/vehicles.js   moto, auto e barche; drive.js: guida, cruscotto, fari e scie
public/js/classicui.js  mosse, barra degli effetti, contenitori a griglia, schede del registro
public/js/net.js        connessione, avviso di caduta e rientro; keys.js: i tasti; chase.js: avvicinamento al bersaglio
public/js/desk.js       macro, scacchiera, carte; models.js e things.js: oggetti e arredi
public/js/fx.js         effetti dei programmi, colpi, barriere
public/js/city.js       edifici, porte, auto; maker.js e citywork.js: chi li costruisce fuori dal filo principale
public/js/still.js      ciò che sta fermo, disegnato una volta sola; detail.js: misure e dettaglio automatico
public/js/light.js      riflessi, chiazze di luce, coni, ombre degli edifici
public/js/air.js        nebbie, nuvole, aurora; life.js: animali di strada e dettagli delle vie
public/js/dsp.js        sintesi del suono; bank.js e bankfx.js: il banco degli effetti
public/js/tracks.js     i brani; music.js: chi li suona; audio.js: miscelatore e spazio
public/js/ambience.js   che musica e che suoni ha ogni luogo
server/                 HTTP, WebSocket, account, salvataggi; moderation.js: blocchi, silenzi, segnalazioni; password.js: password persa; address.js: da dove arriva chi si collega e quanto può provare
deploy/                 servizio di sistema, Caddy e guida per un VPS
test/                   regole, ricette, programmi, messaggi casuali, server reale, modelli, suoni, trama, eventi, mezzi, mare, mestieri, mosse, commesse, infestazioni, bilanciamento, primi passi, giro della città, crescita, dettaglio, contatti, antenne, arena, mercato, operazioni, copie, accesso, difetti corretti, e il gioco vero in un browser, anche in due
```

Il motore è uno solo. Sul server decide tutto lui e il client manda soltanto intenzioni; in solitaria gira dentro la pagina e salva in IndexedDB. La mappa nasce da un seme fisso, quindi client e server la calcolano uguale senza scaricarla.

- **Aggiungere un oggetto:** una riga in `shared/items.js`, ed eventualmente la ricetta in `shared/craft.js`.
- **Una creatura:** una voce in `shared/mobs.js` e il terreno in cui compare nella tabella `FAUNA` di `shared/terrain.js`. Il campo `v` del corpo sceglie il modello in `js/beasts.js`, `js/fauna.js`, `js/biped.js`, `js/cyborgs.js` o `js/machines.js`; se manca si usa `r`.
- **Un vestito o un'arma:** la forma in `js/people.js`, `js/wardrobe.js` o `js/arms.js`. Con `as` un vestito riprende il taglio di un altro.
- **Un'infestazione:** una voce in `SWARMS` di `shared/classic.js`, con ondate e capo.
- **Un'operazione o un'antenna:** una voce in `OPS` di `shared/ops.js` o in `TURFS` di `shared/rivals.js`.
- **Un mezzo:** numeri in `shared/vehicles.js`, forma in `js/vehicles.js`.
- **Una città o un sotterraneo:** `shared/atlas.js`; per la forma del continente, `shared/geo.js`. Se la geografia cambia, aumenta `MAP_VER`: i salvataggi vecchi si convertono da soli.
- **Un capitolo o una memoria:** `shared/lore.js`.
- **Un evento del mondo:** una funzione `ev_nome` in `shared/engine/events.js`, più il nome nella lista di `eventTick`.
- **Un'animazione:** le pose di base sono in `js/rig.js`, i gesti in `js/moves.js`; la scelta di quando usarle è in `js/motion.js`.
- **Un brano:** accordi e melodia in `js/tracks.js`; dove si sente lo decidono `shared/atlas.js` (città e sotterranei) e `js/ambience.js` (biomi).
- **Una frase nuova:** si scrive in italiano, dove serve. Poi si aggiunge la coppia `['italiano', 'inglese']` in `shared/lang/en.js`; i pezzi variabili diventano `{0}`, `{1}` (`{0#}` accetta solo un numero, `{0!}` lascia il pezzo com'è, per i nomi delle persone). Motore, server e salvataggi parlano sempre italiano: traduce il client, quando mostra. `test/lingua.test.js` elenca le frasi rimaste senza inglese.
- **Un'altra lingua:** un file come `shared/lang/en.js` e una riga in `LANGS` e `LOCALE` di `shared/lang.js`. L'ordine delle parole nei nomi degli oggetti (`good` e `rank`) oggi è quello inglese e andrebbe adattato.
- **Un effetto:** una ricetta in `js/bank.js` o `js/bankfx.js`. Che suono fa ogni arma e su quale materiale: `shared/sounds.js`.

`npm test` esegue tutti i test. Alcuni aprono il gioco in Chrome o Edge, quelli già installati (`CHROME_PATH` ne indica un altro); se non ci sono si saltano. `npm run format` sistema la forma del codice di server, motore e interfaccia; i file dei modelli 3D si lasciano come sono.

## Differenze da UO

Il confronto punto per punto, con fonti e misure, è in [docs/CONFRONTO.md](docs/CONFRONTO.md).

Le regole ricalcano quelle del 1999, con quello che è arrivato subito dopo: mosse delle armi, commesse, legame con gli animali, infestazioni con i loro premi, protezione dei novizi. Restano fuori i dislivelli del terreno e i piani superiori calpestabili (il mondo è piatto, le scale portano ai sotterranei), gli oggetti impilati in altezza dentro le case, un continente separato come le Terre Perdute (le sue creature sono sparse nel nostro) e il backgammon. Le fazioni sono una via di mezzo fra le gilde dell'Ordine e del Caos e quelle venute dopo.

In più ci sono i mezzi a motore, la storia, gli eventi del mondo, gli incarichi, le operazioni, l'arena, il mercato con le aste, la barra rapida, le barre vita sopra le creature e i numeri del danno; barre e numeri si spengono dalle opzioni.

## Licenza

Copyright © 2026 dantelerario. **Tutti i diritti riservati.** Il codice si può leggere, e al gioco si può giocare dal sito o da un server autorizzato; per copiarlo, modificarlo, ridistribuirlo o aprirne un server serve un permesso scritto. Il testo completo è in [LICENSE](LICENSE). I caratteri Chakra Petch restano sotto la SIL Open Font License.

*All rights reserved. This is not open source software: see [LICENSE](LICENSE).*
