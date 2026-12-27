# Cromia Online e Ultima Online T2A: confronto

Cromia 2.3.2 (commit `b03810e`), confronto del 27 dicembre 2026. La tabella descrive quella versione. Gli interventi fatti dopo, versione 2.4.0, sono in fondo con le misure prima e dopo.

## Data di riferimento: 23 novembre 1999

È il giorno del Publish 1, l'ultimo grande aggiornamento del 1999. L'ho scelto per tre motivi.

1. A quella data ci sono tutte le regole che chi ha giocato T2A ricorda: ricarica del mana con Meditazione e colpi che dipendono dalla stamina (2 febbraio 1999), furtività e gilda dei ladri (24 febbraio), doppio conteggio degli omicidi (28 marzo), protezione dei novizi (25 agosto).
2. Le note ufficiali di quel giorno danno numeri precisi per case, contenitori e abilità.
3. È lo stesso periodo che insegue UO Second Age, il server amatoriale più rigoroso su quest'epoca.

Ho scartato tutto ciò che è venuto dopo: dal 22 dicembre 1999 i mostri non raccolgono più oggetti, ad aprile 2000 arriva Renaissance con il mondo senza PvP. Ho scartato anche ciò che c'era prima ed era già cambiato.

## Quanto sono affidabili i dati

- **A**: confermato da fonti indipendenti.
- **B**: una fonte sola. RunUO e ModernUO contano come una fonte sola, perché il secondo nasce dal primo.
- **C**: stima mia.

| Sigla | Fonte |
|---|---|
| P1 | [Publish 1, 23 novembre 1999](https://uo.com/wiki/ultima-online-wiki/technical/previous-publishes/1999-2/1999-publish-01-23rd-november/), note ufficiali |
| AG | [Aggiornamento del 25 agosto 1999](https://uo.com/?p=11132), note ufficiali |
| N99, N97 | Note di aggiornamento [1999](https://wiki.uosecondage.com/1999_Patch_Notes) e [1997](https://wiki.uosecondage.com/1997_Patch_Notes), copiate sul wiki di UO Second Age |
| ST, MG, RS | Wiki di UO Second Age: [caratteristiche e omicidi](https://wiki.uosecondage.com/Stats), [mago](https://wiki.uosecondage.com/Mage), [resistenza](https://wiki.uosecondage.com/Resisting_spells) |
| HD | [Discussione sul decadimento delle case](https://forum.uosecondage.com/viewtopic.php?p=355238), forum di UO Second Age |
| LL | [Regole di UO Lost Lands](https://uolostlands.com/forum/showthread.php?tid=142), altro server dell'epoca |
| EM | Codice di [RunUO](https://github.com/runuo/runuo) e [ModernUO](https://github.com/modernuo/ModernUO), rami delle regole precedenti ad Age of Shadows |
| VE | Racconti di chi giocava: [Engadget](https://www.engadget.com/2010/05/11/the-game-archaeologist-and-the-ultima-prize-the-players/), [AnandTech](https://forums.anandtech.com/threads/mmos-are-currently-massively-disappointing-to-an-old-uo-player.2216576/post-32809615), [Raph Koster](https://raphkoster.com/gaming/pkphilosophy.shtml) |
| RE | Recensioni: [GameSpot](https://www.gamespot.com/pc/rpg/ultimaonline/review.html), [GameSpot su Renaissance](https://gamespot.com/reviews/ultima-online-renaissance-review/1900-2593371/) |

### Dove le fonti si contraddicono

- **Quanto perde un assassino quando torna in vita.** LL dice dal 9 al 20% secondo gli omicidi; il codice di EM fa dal 5 al 15%; ST dice che la perdita c'è ma non quanto vale.
- **Quando scatta.** ST scrive «più di 5» in un punto e «5» negli esempi; LL ed EM dicono 5 o più. Ho usato 5.
- **Decadimento delle case.** Il wiki di UO Second Age dice 14 giorni, una nota del 1998 dice circa 11.
- **Mana del quinto circolo.** 14 secondo EM, 15 secondo MG.
- **Bende su sé stessi.** N99 (25 maggio 1999) dice 15 secondi fissi; EM li fa dipendere dalla destrezza, da 10,6 a 100 fino a 15,1 a 25.
- **Mostri che frugano i cadaveri.** N97 lo introduce e N99 lo toglie dal 22 dicembre 1999. Nessuno dei due emulatori lo riproduce.

### Che cosa non ho potuto consultare

- L'archivio del 1999 di Stratics con i bottini mostro per mostro, citato da LL: il sito dell'archivio non è raggiungibile da qui.
- Il manuale stampato e la guida ufficiale di The Second Age.
- I bottini della tabella vengono quindi dagli emulatori e sono la parte meno sicura.

## Tabella

Impatto sul divertimento e costo vanno da 1 (poco) a 5 (molto). Dove siamo fedeli, l'impatto dice quanto conta la meccanica e il costo è vuoto.

### Crescita

| Meccanica | Originale | Cromia (file e valore) | Stato | Impatto | Costo |
|---|---|---|---|---|---|
| Totale abilità | 700 (P1, A) | 700, `const.js` `SKILL_CAP` | fedele | 4 | |
| Massimo per abilità | 100 (EM, ST, A) | 100, fino a 120 con i chip, `classic.js` `capOf` | diverso per scelta (2.1.0) | 2 | |
| Caratteristiche | 225 in totale, 100 ciascuna (ST, EM, A) | 225 e 100, `const.js` | fedele | 4 | |
| Frecce su, giù, ferma | sì (P1, A) | sì, `world.js` `gain` | fedele | 3 | |
| Velocità di crescita | dipende dalla difficoltà e dal totale; ultimo decimo circa 1% a tentativo (EM, B) | combattimento a tempo: 70 in 1 ora, 90 in 5, 100 in 15, `world.js` `PACE` | diverso per scelta (2.2.0) | 4 | |
| Insegnanti | fino a circa 30 (C) | fino a 30, 1 credito per decimo, `npc.js` `trainMenu` | fedele | 2 | |

### Combattimento

| Meccanica | Originale | Cromia (file e valore) | Stato | Impatto | Costo |
|---|---|---|---|---|---|
| Tempo fra i colpi | 15000 / ((stamina + 100) × velocità) secondi (EM, B); la dipendenza dalla stamina è in N99 (A) | stessa formula, minimo 0,9 s, `combat.js` `swingDelay` | fedele | 5 | |
| Probabilità di colpire | (attacco + 50) / ((difesa + 50) × 2) (EM, B) | uguale, più mira dell'arma, `combat.js` `land` | fedele | 5 | |
| Bonus al danno | Tattica da −50% a +50%, Forza 1% ogni 5, Anatomia 1% ogni 5 (EM, B) | uguale, più 10% ad Anatomia 100 | fedele | 4 | |
| Danno contro i giocatori | dimezzato (EM, B) | diviso 2 | fedele | 4 | |
| **Danno contro le creature** | **intero (EM, B)** | **diviso 1,65 (una mano) o 1,85 (due mani e fuoco)**, `combat.js` `land` | **diverso** | **5** | **2** |
| Tabella armi: katana | 5–26, velocità 58 (EM, B) | 6–24, velocità 58, `items.js` | diverso per scelta (2.1.0) | 3 | |
| Tabella armi: alabarda | 5–49, velocità 25 (EM, B) | 22–50, velocità 25 | diverso per scelta (2.1.0) | 3 | |
| Armatura | si tira la zona colpita, il pezzo assorbe da metà a tutto il suo valore (EM, B) | stessa scelta della zona, il pezzo assorbe dal 20 al 40%; un quinto del danno passa sempre | diverso per scelta (2.1.0) | 3 | 3 |
| Pausa dopo aver impugnato un'arma | breve, durata non detta (N99, B) | 0,5 s, `world.js` `equip` | fedele | 2 | |
| Mazze: tolgono stamina | sì (N99, B) | 3–5 a colpo | fedele | 2 | |
| Bende | altri 5 s, sé stessi 15 s (N99, B; EM diverso) | altri 3–5 s, sé stessi 9,4 + 0,06 × (120 − destrezza) | fedele a EM | 4 | |
| Passo | corsa 200 ms, cammino 400, in sella la metà (EM, B) | uguale, `const.js` | fedele | 4 | |

### Magie

| Meccanica | Originale | Cromia (file e valore) | Stato | Impatto | Costo |
|---|---|---|---|---|---|
| Lancio | 0,5 + 0,25 × (circolo − 1) secondi (EM, B) | 0,5 + 0,25 × circolo, `spells.js` `castMs` | quasi uguale (+0,25 s) | 4 | 1 |
| Mana | 4, 6, 9, 11, 14, 20, 40, 50 (EM e MG, A tranne il quinto) | uguale | fedele | 4 | |
| Abilità richiesta | dal primo all'ottavo: 1/40 fino a 80/oltre 100 (MG, B) | 0/20 fino a 80/120, `circleMin` | quasi uguale | 3 | |
| Interruzione | qualsiasi danno, e impugnare un oggetto (EM, B) | qualsiasi danno; impugnare non interrompe | diverso solo sul secondo punto | 2 | 1 |
| Fermi durante il lancio | sì (EM, B) | sì, `world.js` `walk` | fedele | 4 | |
| Bersaglio pronto in mano | sì, la base dei duelli fra maghi (VE, EM, A) | sì, senza scadenza | fedele | 4 | |
| Otto reagenti, 3–5 monete | sì (EM, B) | otto componenti, 3–5 crediti | fedele | 3 | |
| Portata | 10 caselle (N99, EM, A) | 12, `magic.js` `castTick` | diverso | 2 | 1 |
| Danno doppio sulle creature | sì (EM, B) | sì, `spellScalar` | fedele | 3 | |

### Reputazione, guardie, furto, saccheggio

| Meccanica | Originale | Cromia (file e valore) | Stato | Impatto | Costo |
|---|---|---|---|---|---|
| Criminale e grigio | 2 minuti (EM, B; N99 cita 2 minuti per chi è derubato) | 120 s, `combat.js` `makeCriminal` | fedele | 4 | |
| Guardie che uccidono sul colpo | sì, se chiamate o se un cittadino vede (N97, A) | sì, `guardCheck`, `callGuards` | fedele | 4 | |
| **Conteggio degli omicidi** | **due: breve, 8 ore l'uno, e lungo, 40 ore l'uno; rossi a 5 lunghi (N99, ST, LL, A)** | **uno solo da 8 ore**, `combat.js` `playerTick` | **diverso** | **3** | **2** |
| **Rosso per sempre** | **alla quinta volta che si diventa rossi (N99, LL, A)** | **no** | **assente** | **2** | **1** |
| **Perdita alla resurrezione** | **solo con 5 conteggi brevi; dal 5 al 20% (fonti discordi)** | **10% di abilità, 5% di caratteristiche, a ogni rosso** | **diverso** | **3** | **1** |
| **Oggetti personali di un assassino** | **cadono nel corpo (N97, N99, A)** | **restano sempre a lui** | **diverso** | **2** | **1** |
| Taglie | sì, si porta la testa a una guardia (EM, B) | sì, impianto cranico, `claimBounty` | fedele | 3 | |
| Saccheggio totale | sì (VE, EM, A) | sì, `playerDeath` | fedele | 5 | |
| **Chi uccide fruga il corpo: creature** | **orchi, troll, ettin, uomini lucertola, uomini ratto, arpie, lich, mongbat, headless, demoni raccolgono dai cadaveri (N97: dal 25 settembre e 10 ottobre 1997; tolto il 22 dicembre 1999, N99; A)** | **nessuna creatura tocca nulla** | **assente** | **5** | **3** |
| **Assassini che ti aspettano fuori città** | **altri giocatori, ovunque (VE, RE, A)** | **solo giocatori veri; i predoni rossi stanno in 10 zone su 981, nessuna vicino a Cromia** | **assente da soli o in pochi** | **5** | **4** |
| **Ladri in banca** | **altri giocatori (VE, A); furto con quattro esiti (N99)** | **solo giocatori veri; i passanti dicono «qui rubano tutto», ma non succede mai** | **assente da soli o in pochi** | **4** | **3** |
| Protezione dei novizi | 40 ore, o 350 punti di abilità; niente saccheggio (AG, N99, A) | 3 ore, o 70 in un'abilità di combattimento, `classic.js` `youngTick` | diverso per scelta | 3 | 1 |

### Raccolta, mestieri, economia

| Meccanica | Originale | Cromia (file e valore) | Stato | Impatto | Costo |
|---|---|---|---|---|---|
| Vena | area 8 × 8, 10–34 pezzi, torna in 10–20 minuti (EM, B) | 8 × 8, 17–34, 15 minuti, `actions.js` `bankAt` | fedele | 3 | |
| Metalli colorati | otto, da 65 a 99 di abilità (N99, EM, A) | otto, da 65 a 99, `items.js` `METALS` | fedele | 3 | |
| Pezzi eccezionali con firma | sì, a 100 (N99, P1, A) | sì, `craft` | fedele | 3 | |
| Fusti da 100 dosi, rubrica da 16 posti | sì (P1, A) | sì, `trades.js`, `classic.js` | fedele | 2 | |
| **Bottino: orco** | **30–75 monete (EM, B)** | **45–100**, `ai.js` `fillLoot` | **diverso** | **4** | **1** |
| **Bottino: lich, drago** | **260–350; 804–1.300 (EM, B)** | **350–600; 2.200–3.600** | **diverso** | **4** | **1** |
| Mercanti: prezzo che scende se si vende tanto | sì, i prezzi seguivano le scorte (N97, B); la formula non l'ho trovata | sempre metà del listino: quaranta katane, 16 crediti l'una | assente | 3 | 3 |
| Venditori dei giocatori | 100 al giorno più 1% delle merci (N97, B) | 100 al giorno, `housing.js` | quasi uguale | 2 | 1 |

### Case e gilde

| Meccanica | Originale | Cromia (file e valore) | Stato | Impatto | Costo |
|---|---|---|---|---|---|
| Prezzo della casa piccola | 43.800 (EM, B) | 43.800, `map.js` `HOUSE_TYPES` | fedele | 4 | |
| Torre, fortezza | 433.200; 665.200 (EM, B) | 366.500; 665.000 | quasi uguale | 2 | |
| Oggetti bloccati | 425 la piccola, 2.119 la torre, 2.625 la fortezza (P1, N99, A) | 60, 400, 700 | diverso | 2 | 2 |
| Contenitori protetti | 3, 15, 18 (P1, N99, A) | 2, 10, 16 | quasi uguale | 2 | 1 |
| Decadimento | 11 o 14 giorni (HD, fonti discordi) | 14, `world.js` `houseDecayDays` | fedele | 3 | |
| Coinquilini, amici, banditi | sì (P1, A) | sì, `housing.js` | fedele | 3 | |
| Guerre fra gilde | sì (N99, A) | sì, più alleanze | fedele | 3 | |
| Schieramenti Ordine e Caos | sì, 7 giorni per cambiare (N99, B) | fazioni CromiaSec ed Entropia, `social.js` | diverso per scelta | 2 | |

### Creature

| Meccanica | Originale | Cromia (file e valore) | Stato | Impatto | Costo |
|---|---|---|---|---|---|
| Valori | orco 58–72 vita, drago 478–495, 16–22 di danno (EM, B) | uguali, `mobs.js` | fedele | 4 | |
| Domare, cavalcare, stalla | sì (N99, A) | sì | fedele | 3 | |
| Durata dei resti | 7 minuti (EM, B) | giocatori 7, creature 5 | fedele | 3 | |

## Tempo per abbattere, numeri contro numeri

Secondi in media, a pari abilità e caratteristiche. La colonna T2A è calcolata con le formule di EM, quella di Cromia è misurata sul motore.

| | T2A | Cromia 2.3.2 |
|---|---|---|
| Katana a 50 contro un orco | 20,1 | 44,1 |
| Katana a 50 contro un ogre | 37,8 | 86,3 |
| Alabarda a 50 contro un orco | 26,6 | 36,5 |
| Katana a 100 contro un drago | 53,7 | 112,5 |
| Alabarda a 100 contro un drago | 62,0 | 83,6 |

Medie di 400 scontri per riga, 150 per il drago.

Con una lama a una mano le creature reggono il doppio. I programmi invece fanno già danno intero: chi combatte in mischia oggi è svantaggiato.

## Che cosa provava chi giocava

- **Uscire dalla banca.** Perdere tutto rendeva ogni uscita una scelta: che cosa porto, quanto tengo, quando torno. I racconti parlano di adrenalina, e della voglia di tornare in banca con un pezzo buono addosso (VE).
- **Il nome rosso al bordo dello schermo.** Bastava vederlo per decidere in un secondo se combattere, scappare o pagare. È anche ciò che fece andare via molti giocatori (VE, RE).
- **Il corpo da riprendere.** Morire apriva una corsa: arrivare prima che qualcuno, o qualcosa, svuotasse i resti.
- **La borsa in piazza.** Il messaggio di chi ti guardava nello zaino e il grido «guardie» facevano della banca un posto vivo.
- **Il rosso che costa.** Con quaranta ore a omicidio, uccidere era una scelta di vita e non una serata. I cacciatori di assassini nascevano da lì.
- **L'arma lenta o quella svelta.** Danno alto e raro contro colpi continui che interrompono le magie.
- **Fermi durante il lancio.** Un mago scambiava la mobilità con la potenza, e il bersaglio tenuto pronto creava i finali a sorpresa.
- **La prima casa.** Un traguardo lontano che dava senso a ogni moneta.

## Giocando la 2.3.2

Prova nel browser vero, da nuovo giocatore: un Samurai dalla guida alla morte e ritorno, un Tecnico dalla fabbricazione alla vendita. Del Netrunner ho visto solo la creazione.

- Guida: primo combattimento dopo circa 40 secondi, primo bottino entro due minuti e mezzo. Chiara.
- Morte: uccisa da un cablato con 1.048 crediti addosso. Il medico dei novizi è arrivato in un secondo; venti secondi dopo avevo di nuovo tutto. **Morire non è costato niente**, e chi mi ha uccisa si è allontanato lasciando i crediti a terra.
- Misura sul motore, senza protezione dei novizi: 1.000 crediti e 5 oggetti nel corpo, ancora 1.000 e 5 dopo due minuti accanto a tre bruti, tre teppisti o tre IA corrotte.
- Dopo la resurrezione vestiti e arma restano nello zaino: cinque doppi clic per rivestirsi, e chi non lo sa torna a combattere a pugni.
- «Prendi 5 oggetti» non dice quanti crediti c'erano.
- Fabbricare, vendere, banca, mappa: nessun intoppo.
- Prestazioni senza scheda video, 1280×720, dettaglio basso: 60 fotogrammi al secondo, il peggiore 24 ms.
- Errori nella console: nessuno. Prove automatiche: 153 su 153.
- Da soli, chiudendo o ricaricando la pagina si perdeva tutto ciò che era successo dopo l'ultimo salvataggio, fino a 45 secondi: quattro prove su quattro. L'ho scoperto solo nel controllo finale.

## Che cosa facciamo già meglio

- Una guida diversa per mestiere, un diario, frecce verso gli obiettivi. T2A era difficile da imparare anche per i recensori (RE).
- Musica, suoni, luci e animazioni che reagiscono a quello che succede.
- Nemici che si chiamano, accerchiano e si ritirano.
- Tasti modificabili, «Prendi tutto», avvicinamento automatico, telefono.
- La crescita non chiede di ripetere la stessa azione per giorni.
- Mercato con ricerca, messaggi a chi non c'è, gruppi.
- Rientro automatico quando cade la linea.
- Trama, eventi e incarichi per chi gioca da solo.

## Che cosa era invecchiato male e non va copiato

- Allenarsi con programmi esterni o ripetendo gesti senza rischio (ST lo consiglia ancora oggi).
- Uccidere i novizi appena creati fuori dalle mura.
- Le chiavi di casa nello zaino: chi le rubava svuotava la casa.
- Mostri che cancellavano gli oggetti raccolti da terra (N99, febbraio 1999): da noi chi ruba si può sempre inseguire.
- Raccogliere il bottino un oggetto alla volta.
- Case ovunque e nessun terreno libero (C).
- Gridare «vendor buy guards bank» a ogni passo.
- I ritardi della rete, il difetto più citato dalle recensioni del 1997 (RE).

## I cinque interventi proposti

In ordine di rapporto fra impatto e costo, tenendo insieme le voci che si toccano. I file sono quelli previsti prima di cominciare; quelli toccati davvero si leggono nei commit.

### 1. Il ritmo della caccia (impatto 5, costo 2)

- **Per chi gioca:** gli scontri con le creature comuni durano quanto nell'originale, circa la metà con le armi a una mano. Ogni corpo rende meno ai gradi alti e un po' di più ai bassi, così il guadagno all'ora resta simile e i primi livelli sono meno lenti. Il bottino dice quanti crediti hai preso.
- **File:** nuovo `shared/balance.js`, `engine/combat.js`, `engine/ai.js`, `engine/contracts.js`.
- **Rischi:** capi, simulacri, infestazioni e antenne diventerebbero facili: tengono i valori di prima. La crescita delle abilità non cambia perché segue il tempo.
- **Verifica:** tabella dei secondi entro il 20% da T2A; prove di equilibrio ancora valide.

### 2. Chi ti uccide ti fruga (impatto 5, costo 3)

- **Per chi gioca:** chi ha le mani raccoglie dal tuo corpo, a cominciare dai crediti. Vedi chi ha la tua roba e dove va, lo raggiungi e te la riprendi. Riprendendo le tue cose ti rivesti da solo.
- **File:** nuovo `engine/scavenge.js`, `brain.js`, `zones.js`, interfaccia.
- **Rischi:** oggetti persi se il server si spegne o se la zona si addormenta; perdite troppo dure per chi comincia. I novizi restano protetti come nell'originale.
- **Verifica:** nessun oggetto creato o perso in un giro completo con salvataggio.

### 3. Omicidi con memoria (impatto 3, costo 2)

- **Per chi gioca:** due conteggi, uno da 8 e uno da 40 ore. Alla quinta ricaduta si resta rossi. Si perdono abilità solo con cinque omicidi recenti. Una fedina leggibile dice quanto manca.
- **File:** `combat.js`, `actions.js`, `migrate.js`, scheda del personaggio.
- **Rischi:** i personaggi già rossi nei salvataggi: il conteggio attuale vale per entrambi.
- **Verifica:** gli scenari del wiki di UO Second Age riprodotti in una prova.

### 4. Ladri in piazza e «guardie!» (impatto 4, costo 3)

- **Per chi gioca:** ogni tanto in città qualcuno ti si avvicina, guarda nello zaino e prova a sfilarti qualcosa. Puoi scansarti, inseguirlo o gridare. Se scappa, la tua roba finisce dal ricettatore e la puoi ricomprare.
- **File:** nuovo `engine/thieves.js`, `social.js` o `npc.js`, interfaccia.
- **Rischi:** fastidio se capita spesso: uno per volta, mai ai novizi, frequenza in configurazione.
- **Verifica:** i tre finali provati uno per uno.

### 5. Cacciatori rossi (impatto 5, costo 4)

- **Per chi gioca:** fuori città puoi incontrare un assassino con nome, taglia e memoria. Chiede il pizzo: paghi, combatti o scappi. Se ti uccide ti svuota e la sua taglia sale; se lo abbatti incassi.
- **File:** nuovo `engine/hunters.js`, `brain.js`, terminale delle taglie, interfaccia.
- **Rischi:** essere assaliti mentre si fa altro; forza sbagliata. Mai i novizi, chi è in casa, in arena o su un mezzo; forza legata alle abilità del bersaglio.
- **Verifica:** scontri simulati a più livelli, e una caccia completa nel browser.

### Rimasti fuori

Prezzi dei mercanti che seguono le scorte, più oggetti bloccabili in casa, lancio interrotto da chi impugna un'arma. Sono i prossimi per rapporto fra impatto e costo.

## Dopo gli interventi: versione 2.4.0

Tutti e cinque sono fatti, un commit ciascuno. I numeri da regolare stanno in `public/shared/balance.js` e si cambiano da `server/config.json`, sezione `world.balance`.

### Prima e dopo

| Che cosa | T2A | 2.3.2 | 2.4.0 |
|---|---|---|---|
| Katana a 50 contro un orco | 20,1 s | 44,1 s | 22,7 s |
| Katana a 50 contro un ogre | 37,8 s | 86,3 s | 43,0 s |
| Alabarda a 50 contro un orco | 26,6 s | 36,5 s | 28,5 s |
| Katana a 100 contro un drago | 53,7 s | 112,5 s | 56,2 s |
| Alabarda a 100 contro un drago | 62,0 s | 83,6 s | 65,6 s |
| Crediti di un orco, in media | 52 | 72 | 57 |
| Crediti di un lich | 305 | 474 | 330 |
| Crediti di un drago | 1.052 | 2.884 | 1.332 |
| Crediti rimasti nel corpo dopo 30 s accanto a tre orchi, teppisti, pistoleri o lich | 0 o quasi (N97, senza tempi) | 1.000 su 1.000 | 0 |
| Ore di gioco per tornare blu dopo cinque omicidi | 40 | 8 | 40 |
| Rosso per sempre | quinta ricaduta | mai | quinta ricaduta |
| Abilità perse tornando in vita con cinque omicidi recenti | dal 5 al 9% (fonti discordi) | 10% | 10%, fino al 20% con quindici |
| Ladri incontrati in città | altri giocatori | nessuno | uno ogni 11–19 minuti in città |
| Assassini incontrati fuori città | altri giocatori | nessuno vicino a Cromia | uno ogni 20–35 minuti fuori |

Le quattordici combinazioni di arma, abilità e creatura provate stanno tutte entro il 20% da T2A; la più lontana è l'alabarda a 100 contro uno zombie, 18% più svelta.

### Come sono andate le prove nel browser

- **Saccheggio:** uccisa da due bruti, che si dividono crediti e oggetti. Seguendo la freccia rossa ho ripreso tutto in 18 secondi.
- **Omicidi:** con due giocatori collegati, denuncia della vittima, nome rosso e fedina leggibile.
- **Ladri:** sguardo nello zaino, furto, grido, guardia, roba restituita. Alla prima prova il ladro usciva subito dalla portata del grido: ora ci sono circa cinque secondi per decidere.
- **Cacciatori:** pagato il pizzo; rifiutato e uccisa in 21 secondi; ritrovato nel covo, abbattuto, roba ripresa e taglia di 510 crediti incassata al terminale. Provato anche con lo schermo di un telefono.
- **Forza dei cacciatori:** 300 scontri simulati per tipo, con un personaggio che resta fermo e si benda. Vince fra il 41 e il 90% delle volte: il caso più facile è a 76 contro le armi da fuoco, il più duro a 100 contro i programmi.

### Controllo finale di tutto il gioco

- **Prove automatiche:** 176 su 176, di cui 23 nuove.
- **Salvataggi:** un mondo salvato dalla 2.3.2 e il salvataggio più vecchio delle prove si aprono, girano e si risalvano senza perdere crediti o abilità. Chi aveva omicidi li ritrova in entrambi i conteggi.
- **Difetto corretto:** da soli, chiudere la pagina non fa più perdere gli ultimi progressi. La prova automatica nel browser è riuscita dieci volte su dieci.
- **Difetto corretto:** nella prima stesura i minuti dei cacciatori si fermavano durante i combattimenti, e chi cacciava senza sosta non ne avrebbe quasi mai incontrati.
- **Fotogrammi:** uguali a prima, senza scheda video. In piazza fra 46 e 55 al secondo, in periferia 60. Il numero della 2.3.2 scritto sopra era preso fuori dalla piazza.
- **Motore:** con 40 giocatori simulati un passo dura 1,2 ms contro 1,1, su 50 disponibili.
- **Prova lunga:** tre ore simulate, dodici giocatori in movimento, due volte: nessun errore.
- **Comandi:** i tasti delle finestre rispondono; il nuovo tasto per gridare è a destra della L e si può cambiare.
- **Audio:** ogni suono usato dai moduli nuovi esiste nel banco dei suoni e la prova automatica ora li controlla. Non li ho ascoltati.

## Che cosa resta lontano dall'originale

- **La paura delle altre persone.** Ladri e cacciatori comandati dal gioco ne danno un'idea, ma ripetono schemi. Un assassino vero mentiva, aspettava, tornava con gli amici.
- **L'economia.** I mercanti pagano sempre metà del listino: quaranta katane, 16 crediti l'una. In T2A i prezzi seguivano le scorte.
- **Le case.** 60 oggetti bloccati nella piccola contro 425, 700 nella fortezza contro 2.625.
- **I duelli fra maghi.** Impugnare un oggetto non interrompe il lancio, la portata è 12 caselle e non 10, ogni lancio dura 0,25 secondi in più.
- **L'armatura.** Assorbe dal 20 al 40% del suo valore, in T2A da metà a tutto: è una scelta della 2.1.0.
- **I novizi.** Protetti 3 ore e non 40.
- **La crescita.** Segue il tempo di combattimento e non la difficoltà di ogni gesto.

## Che cosa non ho potuto verificare

- I bottini creatura per creatura: vengono dai soli emulatori.
- Il manuale stampato e la guida ufficiale.
- Che i mostri frugassero ancora i corpi proprio il 23 novembre 1999: lo deduco dalla nota del 1997 che lo introduce e da quella del 22 dicembre 1999 che lo toglie.
- Una partita con più persone vere: bilanciamento di ladri, cacciatori e omicidi in un mondo affollato.
- Un telefono e una scheda video veri: ho usato schermo e tocco simulati.
- Se i nuovi pericoli divertono o stancano dopo molte ore. Le frequenze sono una mia stima.
