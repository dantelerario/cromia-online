// Programmi del cyberdeck: otto livelli come gli otto circoli.
// tg: 'none' | 'mob' | 'loc' | 'item' ; bad = ostile ; r = componenti (iniziali sotto)
const R = { s: 'silic', b: 'biogel', i: 'isolante', n: 'nanofluid', r: 'radice', x: 'neurotox', f: 'fibra', l: 'litio' };
const raw = [
  // id, nome, livello, comando, componenti, bersaglio, ostile, descrizione
  ['clumsy', 'Latenza', 1, 'lag --target', 'bx', 'mob', 1, 'Riduce la Destrezza del bersaglio.'],
  ['food', 'Razione Stampata', 1, 'print food', 'inr', 'none', 0, 'Stampa del cibo nello zaino.'],
  ['feeble', 'Dati Corrotti', 1, 'corrupt mem', 'nx', 'mob', 1, 'Riduce l’Intelligenza del bersaglio.'],
  ['heal', 'Patch', 1, 'patch apply', 'inf', 'mob', 0, 'Ripara qualche punto vita.'],
  ['arrow', 'Spike', 1, 'ping -f', 'l', 'mob', 1, 'Un piccolo impulso offensivo.'],
  ['night', 'Visione Notturna', 1, 'gamma++', 'fl', 'mob', 0, 'Vedi al buio.'],
  ['reactive', 'Scudo Reattivo', 1, 'shield up', 'ifl', 'mob', 0, 'Assorbe parte dei colpi in mischia e li riflette.'],
  ['weaken', 'Depotenzia', 1, 'nerf str', 'ix', 'mob', 1, 'Riduce la Forza del bersaglio.'],
  ['agility', 'Overclock Riflessi', 2, 'clock dex+', 'br', 'mob', 0, 'Aumenta la Destrezza.'],
  ['cunning', 'Overclock Mente', 2, 'clock int+', 'rx', 'mob', 0, 'Aumenta l’Intelligenza.'],
  ['cure', 'Antivirus', 2, 'av scan', 'in', 'mob', 0, 'Rimuove virus e veleni.'],
  ['harm', 'Cortocircuito', 2, 'short bus', 'xf', 'mob', 1, 'Danno immediato, forte da vicino.'],
  ['protect', 'Buffer', 2, 'buffer on', 'inl', 'mob', 0, 'I colpi non interrompono i tuoi programmi.'],
  ['strength', 'Overclock Muscoli', 2, 'clock str+', 'rx', 'mob', 0, 'Aumenta la Forza.'],
  ['bless', 'Overclock Totale', 3, 'clock all+', 'ir', 'mob', 0, 'Aumenta tutte le caratteristiche.'],
  ['fireball', 'Palla di Plasma', 3, 'plasma.exe', 's', 'mob', 1, 'Proiettile incandescente.'],
  ['poison', 'Virus', 3, 'inject virus', 'x', 'mob', 1, 'Avvelena il bersaglio.'],
  ['teleport', 'Blink', 3, 'jmp', 'br', 'loc', 0, 'Ti sposta a breve distanza.'],
  ['unlock', 'Bypass', 3, 'chmod 777', 'bl', 'item', 0, 'Apre serrature semplici.'],
  ['wall', 'Barriera Solida', 3, 'mkwall', 'bi', 'loc', 0, 'Crea un muro temporaneo.'],
  ['archcure', 'Antivirus di Rete', 4, 'av scan -r', 'inr', 'loc', 0, 'Rimuove i veleni in un’area.'],
  ['curse', 'Malware', 4, 'install mal', 'inlx', 'mob', 1, 'Riduce tutte le caratteristiche.'],
  ['firefield', 'Barriera di Plasma', 4, 'wall plasma', 'sfl', 'loc', 1, 'Una linea di fiamme.'],
  ['gheal', 'Ripristino', 4, 'restore', 'infr', 'mob', 0, 'Ripara molti punti vita.'],
  ['lightning', 'Sovratensione', 4, 'surge', 'rl', 'mob', 1, 'Un fulmine colpisce il bersaglio.'],
  ['manadrain', 'Assorbi Banda', 4, 'sniff', 'srf', 'mob', 1, 'Toglie banda al bersaglio.'],
  ['recall', 'Ritorno GPS', 4, 'goto tag', 'bsr', 'item', 0, 'Ti porta al luogo registrato in un tag GPS.'],
  ['blades', 'Sciame di Lame', 5, 'spawn blades', 'srx', 'loc', 1, 'Evoca lame autonome che attaccano chiunque.'],
  ['dispelfield', 'Cancella Barriera', 5, 'rm field', 'sifl', 'item', 0, 'Rimuove una barriera.'],
  ['incognito', 'Identità Falsa', 5, 'spoof id', 'bix', 'none', 0, 'Nasconde nome e aspetto.'],
  ['reflect', 'Specchio', 5, 'mirror', 'irf', 'none', 0, 'Riflette il prossimo programma ostile.'],
  ['mindblast', 'Mind Hack', 5, 'mindhack', 'srxl', 'mob', 1, 'Danno in base allo squilibrio delle caratteristiche.'],
  ['paralyze', 'Freeze', 5, 'SIGSTOP', 'irf', 'mob', 1, 'Blocca il bersaglio.'],
  ['poisonfield', 'Barriera Virale', 5, 'wall virus', 'sxf', 'loc', 1, 'Una linea di gas tossico.'],
  ['summon', 'Drone di Servizio', 5, 'fork drone', 'brf', 'none', 0, 'Evoca un drone alleato.'],
  ['dispel', 'Kill Process', 6, 'kill -9', 'irl', 'mob', 1, 'Termina una creatura evocata.'],
  ['ebolt', 'Raggio di Energia', 6, 'beam.exe', 'sx', 'mob', 1, 'Potente scarica di energia.'],
  ['explosion', 'Bomba Logica', 6, 'logicbomb', 'br', 'mob', 1, 'Esplode dopo un breve ritardo.'],
  ['invis', 'Mimetica Ottica', 6, 'cloak', 'bx', 'mob', 0, 'Rende invisibile.'],
  ['mark', 'Registra Tag', 6, 'tag here', 'bsr', 'item', 0, 'Registra la posizione in un tag GPS.'],
  ['masscurse', 'Malware di Massa', 6, 'broadcast mal', 'irxl', 'loc', 1, 'Malware su un’area.'],
  ['parafield', 'Barriera Freeze', 6, 'wall stop', 'snf', 'loc', 1, 'Una linea che blocca chi la tocca.'],
  ['reveal', 'Radar', 6, 'nmap', 'bl', 'loc', 0, 'Rivela chi è nascosto.'],
  ['chain', 'Fulmine a Catena', 7, 'surge -r', 'sbrl', 'loc', 1, 'Fulmini su tutti i nemici in un’area.'],
  ['energyfield', 'Barriera di Energia', 7, 'wall solid', 'srfl', 'loc', 0, 'Una linea invalicabile.'],
  ['flame', 'Colonna Incendiaria', 7, 'burn.exe', 'fl', 'mob', 1, 'Fiamma devastante.'],
  ['gate', 'Portale GPS', 7, 'open gate', 'srl', 'item', 0, 'Apre un portale verso un tag GPS.'],
  ['vampire', 'Vampiro di Banda', 7, 'sniff -all', 'sbrf', 'mob', 1, 'Ruba tutta la banda del bersaglio.'],
  ['meteor', 'Pioggia Orbitale', 7, 'orbital', 'brlf', 'loc', 1, 'Detriti in fiamme su un’area.'],
  ['quake', 'Terremoto EMP', 8, 'emp', 'bnrl', 'none', 1, 'Onda d’urto intorno a te.'],
  ['vortex', 'Vortice EMP', 8, 'spawn vortex', 'sbrx', 'loc', 1, 'Evoca un vortice che attacca chiunque.'],
  ['resurrect', 'Reboot', 8, 'reboot', 'bin', 'mob', 0, 'Riporta in vita un giocatore.'],
  ['daemon', 'Evoca Daemon', 8, 'sudo daemon', 'brfl', 'none', 0, 'Evoca un daemon al tuo servizio.'],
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
