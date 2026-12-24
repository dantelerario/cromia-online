// Programmi del cyberdeck: otto livelli come gli otto circoli.
// tg: 'none' | 'mob' | 'loc' | 'item' ; bad = ostile ; r = componenti (iniziali sotto)
const R = { s: 'silic', b: 'biogel', i: 'isolante', n: 'nanofluid', r: 'radice', x: 'neurotox', f: 'fibra', l: 'litio' };
const raw = [
  // id, nome, livello, comando, componenti, bersaglio, ostile, descrizione
  ['clumsy', 'Latenza', 1, 'lag --target', 'bx', 'mob', 1, 'Rallenta i riflessi: riduce la Destrezza del bersaglio.'],
  ['food', 'Biostampa', 1, 'print --food', 'inr', 'none', 0, 'Stampa del cibo nello zaino.'],
  ['feeble', 'Memoria Corrotta', 1, 'corrupt --mem', 'nx', 'mob', 1, 'Riduce l’Intelligenza del bersaglio.'],
  ['heal', 'Naniti Riparatori', 1, 'nano --patch', 'inf', 'mob', 0, 'Uno sciame di naniti ripara qualche punto vita.'],
  ['arrow', 'Spike di Dati', 1, 'ping -f', 'l', 'mob', 1, 'Un piccolo impulso offensivo.'],
  ['night', 'Ottiche Notturne', 1, 'optics --ir', 'fl', 'mob', 0, 'Vedi al buio.'],
  ['reactive', 'Corazza Reattiva', 1, 'armor --react', 'ifl', 'mob', 0, 'Assorbe parte dei colpi in mischia e li riflette.'],
  ['weaken', 'Disattiva Muscoli', 1, 'servo --off', 'ix', 'mob', 1, 'Riduce la Forza del bersaglio.'],
  ['agility', 'Overclock Riflessi', 2, 'clock dex+', 'br', 'mob', 0, 'Aumenta la Destrezza.'],
  ['cunning', 'Overclock Neurale', 2, 'clock int+', 'rx', 'mob', 0, 'Aumenta l’Intelligenza.'],
  ['cure', 'Antivirus', 2, 'av --scan', 'in', 'mob', 0, 'Rimuove virus e tossine.'],
  ['harm', 'Cortocircuito', 2, 'short --bus', 'xf', 'mob', 1, 'Danno immediato, forte da vicino.'],
  ['magictrap', 'Carica Esplosiva', 2, 'arm --mine', 'ils', 'item', 0, 'Mina un contenitore: chi lo apre salta.'],
  ['untrap', 'Disinnesca', 2, 'disarm --mine', 'bl', 'item', 0, 'Rimuove la trappola da un contenitore.'],
  ['protect', 'Buffer Neurale', 2, 'buffer on', 'inl', 'mob', 0, 'I colpi non interrompono i tuoi programmi.'],
  ['strength', 'Overclock Muscoli', 2, 'clock str+', 'rx', 'mob', 0, 'Aumenta la Forza.'],
  ['bless', 'Overclock Totale', 3, 'clock all+', 'ir', 'mob', 0, 'Aumenta tutte le caratteristiche.'],
  ['fireball', 'Surriscaldamento', 3, 'overheat.exe', 's', 'mob', 1, 'Manda in ebollizione gli innesti del bersaglio.'],
  ['maglock', 'Blocca Serratura', 3, 'chmod 000', 'bil', 'item', 0, 'Chiude un contenitore con una serratura cifrata.'],
  ['telekin', 'Braccio Remoto', 3, 'remote --use', 'br', 'item', 0, 'Usa, apre o prende un oggetto a distanza.'],
  ['poison', 'Virus Neurotossico', 3, 'inject virus', 'x', 'mob', 1, 'Avvelena il bersaglio.'],
  ['teleport', 'Scatto Neurale', 3, 'dash --now', 'br', 'loc', 0, 'Ti sposta a breve distanza in un istante.'],
  ['unlock', 'Bypass Serratura', 3, 'chmod 777', 'bl', 'item', 0, 'Apre serrature semplici.'],
  ['wall', 'Barricata Modulare', 3, 'deploy wall', 'bi', 'loc', 0, 'Schiera un muro temporaneo.'],
  ['archcure', 'Antivirus di Rete', 4, 'av --scan -r', 'inr', 'loc', 0, 'Rimuove i veleni in un’area.'],
  ['archprot', 'Buffer di Rete', 4, 'buffer -r', 'inrl', 'loc', 0, 'Protegge tutti gli alleati in un’area.'],
  ['curse', 'Malware', 4, 'install mal', 'inlx', 'mob', 1, 'Riduce tutte le caratteristiche.'],
  ['firefield', 'Griglia al Plasma', 4, 'deploy plasma', 'sfl', 'loc', 1, 'Una linea di getti roventi.'],
  ['gheal', 'Rigenerazione Nanitica', 4, 'nano --restore', 'infr', 'mob', 0, 'Ripara molti punti vita.'],
  ['lightning', 'Scarica EMP', 4, 'emp --target', 'rl', 'mob', 1, 'Un impulso elettromagnetico investe il bersaglio.'],
  ['manadrain', 'Assorbi Banda', 4, 'sniff --drain', 'srf', 'mob', 1, 'Toglie banda al bersaglio.'],
  ['recall', 'Trasferimento al Tag', 4, 'goto tag', 'bsr', 'item', 0, 'Ti porta al luogo registrato in un tag GPS.'],
  ['blades', 'Sciame di Droni Lama', 5, 'spawn swarm', 'srx', 'loc', 1, 'Schiera droni con seghe rotanti che attaccano chiunque.'],
  ['dispelfield', 'Rimuovi Barriera', 5, 'rm --field', 'sifl', 'item', 0, 'Rimuove una barriera.'],
  ['incognito', 'Identità Falsa', 5, 'spoof --id', 'bix', 'none', 0, 'Nasconde nome e aspetto.'],
  ['reflect', 'Contromisure', 5, 'ice --mirror', 'irf', 'none', 0, 'Rimanda indietro il prossimo programma ostile.'],
  ['mindblast', 'Sovraccarico Neurale', 5, 'overload --cortex', 'srxl', 'mob', 1, 'Danno in base allo squilibrio delle caratteristiche.'],
  ['paralyze', 'Blocco Motorio', 5, 'SIGSTOP', 'irf', 'mob', 1, 'Blocca il bersaglio.'],
  ['poisonfield', 'Nebbia Tossica', 5, 'deploy gas', 'sxf', 'loc', 1, 'Una linea di gas tossico.'],
  ['summon', 'Drone di Servizio', 5, 'fork drone', 'brf', 'none', 0, 'Schiera un drone alleato.'],
  ['dispel', 'Termina Processo', 6, 'kill -9', 'irl', 'mob', 1, 'Spegne un’unità schierata.'],
  ['ebolt', 'Lancia al Plasma', 6, 'lance.exe', 'sx', 'mob', 1, 'Un raggio che perfora qualunque corazza.'],
  ['explosion', 'Detonazione Batterie', 6, 'logicbomb', 'br', 'mob', 1, 'Le batterie del bersaglio esplodono dopo un breve ritardo.'],
  ['invis', 'Mimetica Ottica', 6, 'cloak on', 'bx', 'mob', 0, 'Rende invisibile.'],
  ['mark', 'Registra Tag', 6, 'tag here', 'bsr', 'item', 0, 'Registra la posizione in un tag GPS.'],
  ['masscurse', 'Malware di Massa', 6, 'broadcast mal', 'irxl', 'loc', 1, 'Malware su un’area.'],
  ['parafield', 'Rete Taser', 6, 'deploy taser', 'snf', 'loc', 1, 'Una rete elettrica che blocca chi la tocca.'],
  ['reveal', 'Ping di Rete', 6, 'nmap --local', 'bl', 'loc', 0, 'Rivela chi è nascosto.'],
  ['chain', 'Sovraccarico a Catena', 7, 'overload -r', 'sbrl', 'loc', 1, 'Una scarica salta fra tutti i nemici in un’area.'],
  ['energyfield', 'Barriera a Luce Dura', 7, 'deploy hardlight', 'srfl', 'loc', 0, 'Una linea invalicabile.'],
  ['flame', 'Laser Orbitale', 7, 'orbital --laser', 'fl', 'mob', 1, 'Un raggio dal satellite incenerisce il bersaglio.'],
  ['gate', 'Portale di Trasferimento', 7, 'open gate', 'srl', 'item', 0, 'Apre un portale verso un tag GPS.'],
  ['vampire', 'Svuota Banda', 7, 'sniff --all', 'sbrf', 'mob', 1, 'Ruba tutta la banda del bersaglio.'],
  ['massdispel', 'Termina Tutto', 7, 'killall', 'irsl', 'loc', 1, 'Spegne tutte le unità schierate in un’area.'],
  ['polymorph', 'Guscio Olografico', 7, 'skin --swap', 'bfr', 'none', 0, 'Assumi l’aspetto e la forza di una creatura.'],
  ['meteor', 'Attacco Missilistico', 7, 'orbital --strike', 'brlf', 'loc', 1, 'Una salva di missili su un’area.'],
  ['quake', 'Impulso EMP', 8, 'emp --max', 'bnrl', 'none', 1, 'Onda d’urto intorno a te.'],
  ['vortex', 'Drone Tesla', 8, 'spawn tesla', 'sbrx', 'loc', 1, 'Schiera un drone a bobina che folgora chiunque.'],
  ['resurrect', 'Riavvio', 8, 'reboot --life', 'bin', 'mob', 0, 'Riporta in vita un giocatore.'],
  ['daemon', 'Androide da Guerra', 8, 'sudo wardroid', 'brfl', 'none', 0, 'Schiera un androide da combattimento al tuo servizio.'],
  ['airele', 'Vortice Statico', 8, 'spawn storm', 'brf', 'none', 0, 'Schiera un vortice di elettricità statica.'],
  ['earthele', 'Ammasso di Rottami', 8, 'spawn scrap', 'brfn', 'none', 0, 'Schiera un colosso di rottami, lento e robusto.'],
  ['fireele', 'Reattore Portatile', 8, 'spawn reactor', 'brfx', 'none', 0, 'Schiera un reattore che brucia i nemici.'],
  ['waterele', 'Nucleo Criogenico', 8, 'spawn cryo', 'brfi', 'none', 0, 'Schiera un nucleo che congela a distanza.'],
];
export const SPELLS = {};
export const SPELL_IDS = [];
export const MANA = [0, 4, 6, 9, 11, 14, 20, 40, 50];
for (const [id, n, c, w, r, tg, bad, d] of raw) {
  SPELLS[id] = { id, n, c, w, regs: [...r].map((k) => R[k]), tg, bad: !!bad, d, mana: MANA[c], idx: SPELL_IDS.length };
  SPELL_IDS.push(id);
}
export const circleMin = (c) => Math.max(0, (100 / 7) * (c - 1) - 20);
export const circleMax = (c) => (100 / 7) * (c - 1) + 20;
export const castMs = (c) => 500 + 250 * c;
