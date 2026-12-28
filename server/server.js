// Server di Cromia Online: serve il client, gestisce gli account e fa girare il mondo autoritativo.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline';
import zlib from 'node:zlib';
import { promisify } from 'node:util';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { World } from '../public/shared/engine/world.js';
import { VERSION } from '../public/shared/const.js';
import { loadLang } from '../public/shared/lang.js';
import { Accounts, untilText } from './accounts.js';
import { Moderation, MOD_HELP } from './moderation.js';
import { Store } from './storage.js';
import { addressOf, shortIp, Limiter, Lines } from './address.js';

const DIR = path.dirname(fileURLToPath(import.meta.url)),
  ROOT = path.join(DIR, '..', 'public');
const CONF = process.env.CROMIA_CONFIG || path.join(DIR, 'config.json'),
  BASE = JSON.parse(fs.readFileSync(path.join(DIR, 'config.example.json'), 'utf8'));
let conf = BASE;
try {
  conf = { ...BASE, ...JSON.parse(fs.readFileSync(CONF, 'utf8')) };
} catch (e) {
  if (e.code !== 'ENOENT') {
    console.error(`config.json non è valido: ${e.message}`);
    process.exit(1);
  }
  fs.writeFileSync(CONF, JSON.stringify(BASE, null, 2));
}
const PORT = +(process.env.PORT || conf.port),
  DATA = path.resolve(process.env.CROMIA_DATA || path.join(DIR, '..', 'data'));
fs.mkdirSync(DATA, { recursive: true });
const log = (...a) => console.log(new Date().toLocaleTimeString('it-IT'), ...a);

// --- mondo -------------------------------------------------------------------------------------------
const accounts = new Accounts(path.join(DATA, 'accounts.json')),
  store = new Store(path.join(DATA, 'mondo.json'), conf.backups, conf.dailyBackups);
await loadLang('en'); // per riconoscere oggetti, luoghi e creature cercati in inglese
log('Genero il mondo…');
const world = new World(conf.world);
const saved = store.load();
if (saved) {
  world.load(saved);
  log(`Salvataggio caricato: ${world.players.size} personaggi, ${world.houses.size} case.`);
}
const save = async (why = 'automatico') => {
  const t = Date.now();
  try {
    await store.save(world.toJSON());
    log(`Mondo salvato (${why}) in ${Date.now() - t} ms.`);
    return true;
  } catch (e) {
    console.error('Salvataggio fallito:', e);
    return false;
  }
};
world.onSave = () => save('comando');
const lines = new Lines(path.join(DATA, 'linee.json')),
  // da dove ogni account è già entrato con la password giusta: chi prova a indovinarla da fuori non chiude fuori il proprietario
  homes = new Map(),
  mod = new Moderation(accounts, world, log, lines, homes);
world.moderate = (cmd, args, by) => mod.run(cmd, args, by);
world.onReport = (r) => log(`Segnalazione ${r.id}: ${r.by} (${r.ba}) segnala ${r.who} (${r.wa}): ${r.why}`);
let slow = 0;
const loop = setInterval(() => {
  const t = Date.now();
  // ogni sistema del mondo isola già i propri errori: questa è l'ultima rete
  try {
    world.tick(t);
  } catch (e) {
    world.error('ciclo', e);
  }
  const d = Date.now() - t;
  if (d > 80 && ++slow % 20 === 1) log(`Ciclo lento: ${d} ms con ${world.sessions.size} collegati.`);
}, 50);
const saver = setInterval(() => save(), conf.saveMinutes * 60000);

const brotli = promisify(zlib.brotliCompress),
  BR = { params: { [zlib.constants.BROTLI_PARAM_QUALITY]: 6 } };
// --- http: file statici del client -----------------------------------------------------------------------
const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.woff2': 'font/woff2',
  '.json': 'application/json',
  '.txt': 'text/plain; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
};
// La pagina carica solo file suoi e non si può mettere dentro un altro sito. Si collega invece dove vuole chi gioca: il server è una sua scelta
const GUARD = {
  'content-security-policy':
    "default-src 'self'; img-src 'self' data:; connect-src 'self' ws: wss:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'",
  'referrer-policy': 'no-referrer',
  'x-frame-options': 'SAMEORIGIN',
};
// i file del gioco stanno in memoria, già compressi: pesano un quarto e la linea di casa ringrazia
const packs = new Map();
function pack(f, etag, enc) {
  const k = `${enc ? 'br:' : ''}${f}`,
    old = packs.get(k);
  if (old?.etag === etag) return old.d;
  const d = fs.promises.readFile(f).then((b) => (enc ? brotli(b, BR) : b));
  packs.set(k, { etag, d });
  d.catch(() => packs.delete(k));
  return d;
}
const server = http.createServer((q, r) => {
  let p;
  try {
    p = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  } catch {
    r.writeHead(400).end();
    return;
  }
  if (p === '/stato') {
    r.writeHead(200, { 'content-type': 'application/json', 'access-control-allow-origin': '*' }).end(
      JSON.stringify({ nome: conf.name, giocatori: [...world.sessions].filter((s) => s.mob).length }),
    );
    return;
  }
  if (p.endsWith('/')) p += 'index.html';
  const f = path.normalize(path.join(ROOT, p));
  if (!f.startsWith(ROOT + path.sep) || (q.method !== 'GET' && q.method !== 'HEAD')) {
    r.writeHead(404).end();
    return;
  }
  fs.stat(f, (e, st) => {
    if (e || !st.isFile()) {
      r.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Non trovato');
      return;
    }
    const etag = `"${st.size.toString(36)}-${Math.round(st.mtimeMs).toString(36)}"`,
      type = TYPES[path.extname(f)] || 'application/octet-stream',
      head = {
        'content-type': type,
        'cache-control': 'no-cache',
        'x-content-type-options': 'nosniff',
        etag,
        vary: 'accept-encoding',
        ...(type.startsWith('text/html') ? GUARD : {}),
      };
    // il browser chiede sempre se il file è cambiato, ma se non lo è non lo riscarica
    if (q.headers['if-none-match'] === etag) {
      r.writeHead(304, head).end();
      return;
    }
    const enc = /text|javascript|json|svg/.test(type) && /\bbr\b/.test(q.headers['accept-encoding'] || '');
    pack(f, etag, enc)
      .then((d) => {
        r.writeHead(200, { ...head, 'content-length': d.length, ...(enc ? { 'content-encoding': 'br' } : {}) });
        r.end(q.method === 'HEAD' ? undefined : d);
      })
      .catch(() => (r.headersSent ? r.destroy() : r.writeHead(500).end()));
  });
});

// --- websocket ----------------------------------------------------------------------------------------------
// origins: da quali siti può arrivare il gioco. Vuoto = da ovunque, perché la pagina può stare su GitHub o su un altro indirizzo
const knownSite = (q) => {
  const L = conf.origins || [],
    o = q.headers.origin;
  if (!L.length || !o) return true;
  try {
    return new URL(o).host === q.headers.host || L.includes(o);
  } catch {
    return false;
  }
};
const wss = new WebSocketServer({
    server,
    path: '/ws',
    maxPayload: 16 * 1024,
    perMessageDeflate: { threshold: 1024 },
    verifyClient: ({ req }) => knownSite(req),
  }),
  perIp = new Map(),
  MIN = 60000,
  // tentativi per linea; password sbagliate per account, da linee che non sono la sua; account nuovi per linea
  tries = new Limiter(10, MIN),
  misses = new Limiter(20, 15 * MIN),
  births = new Limiter(conf.newPerIp || Infinity, 24 * 60 * MIN);
// un client di un'altra versione potrebbe avere una mappa diversa: lo si ferma sulla porta e gli si dice che cosa fare
const newer = (a, b) => {
  const [x, y] = [a, b].map((v) => v.split(/[.-]/).map((n) => parseInt(n, 10) || 0));
  for (let i = 0; i < 3; i++) if ((x[i] || 0) !== (y[i] || 0)) return (x[i] || 0) > (y[i] || 0);
  return false;
};
const wrongVersion = (v) => {
  const c = /^\d+\.\d+\.\d+[\w.-]{0,12}$/.test(v || '') ? v : '';
  return c && newer(c, VERSION)
    ? `Il server è alla versione ${VERSION}, il tuo client alla ${c}. Chi gestisce il server deve aggiornarlo.`
    : `Il server è alla versione ${VERSION}, il tuo client ${c ? `alla ${c}` : 'è più vecchio'}. Ricarica la pagina con Ctrl+F5.`;
};
wss.on('connection', (ws, req) => {
  const ip = addressOf(req),
    shut = lines.of(ip),
    n = (perIp.get(ip) || 0) + 1;
  if (shut) {
    ws.send(JSON.stringify([{ t: 'err', k: 'ban', x: `Da questa linea non si può entrare ${untilText(shut)}.` }]));
    ws.close();
    return;
  }
  if (n > conf.maxPerIp || wss.clients.size > conf.maxPlayers + 20) {
    ws.send(JSON.stringify([{ t: 'err', k: 'full', x: 'Troppi collegamenti: riprova più tardi.' }]));
    ws.close();
    return;
  }
  perIp.set(ip, n);
  let s = null,
    busy = false,
    tok = 80,
    tt = Date.now(),
    bad = 0;
  ws.alive = true;
  ws.on('pong', () => {
    ws.alive = true;
  });
  const fail = (x, k) => {
    if (ws.readyState === 1) ws.send(JSON.stringify([{ t: 'err', x, k }]));
    setTimeout(() => ws.close(), 200);
  };
  const idle = setTimeout(() => {
    if (!s) ws.close();
  }, 20000);
  const enter = async (m, now) => {
    if (m.v !== VERSION) return fail(wrongVersion(m.v), 'ver');
    if (tries.add(ip, 1, now) > 10) return fail('Troppi tentativi: aspetta un minuto.', 'full');
    const u = String(m.u || '')
        .trim()
        .toLowerCase()
        .slice(0, 40),
      home = homes.get(u)?.has(ip);
    if (!home && misses.full(u, now))
      return fail('Troppi tentativi su questo account: riprova fra un quarto d’ora.', 'full');
    const r = await accounts.login(
      u,
      String(m.p || ''),
      conf.autoAccounts,
      !!m.nw,
      ip === 'locale' || !births.full(ip),
    );
    if (r.bad && !home) misses.add(u);
    if (ws.readyState !== 1) return;
    if (r.err) return fail(r.err, r.k);
    // chi rientra dopo una caduta ha ancora il personaggio nel mondo: non conta come uno in più
    const others = [...world.sessions].filter((q) => q.mob && q.acct !== r.name).length;
    if (others >= conf.maxPlayers && !r.admin) return fail('Il server è pieno.', 'full');
    // un accesso riuscito non conta come tentativo, ma non cancella quelli sbagliati
    tries.add(ip, -1);
    if (r.isNew) births.add(ip);
    // l'ultima linea usata sta in fondo; se ne ricordano poche
    const H = homes.get(r.name) || new Set();
    H.delete(ip);
    H.add(ip);
    if (H.size > 8) H.delete(H.values().next().value);
    homes.set(r.name, H);
    clearTimeout(idle);
    s = world.connect(
      (l) => {
        if (ws.readyState !== 1) return;
        if (ws.bufferedAmount > 4e6) return ws.terminate();
        ws.send(JSON.stringify(l));
      },
      { ip, mute: r.mute || null, tmp: r.tmp, drop: () => setTimeout(() => ws.close(), 200) },
    );
    world.accountReady(s, r.name, r.admin || conf.world.admins?.includes(r.name));
    log(`${r.isNew ? 'Nuovo account' : 'Accesso'}: ${r.name} (${shortIp(ip)})`);
  };
  let wrong = 0,
    changing = false;
  const passwd = async (m) => {
    if (changing) return;
    changing = true;
    try {
      const me = s,
        x = await accounts.setPass(me.acct, String(m.o || ''), String(m.p || ''));
      if (ws.readyState !== 1) return;
      ws.send(JSON.stringify([{ t: 'pass', x: x || undefined }]));
      if (x) {
        if (++wrong >= 5) fail('Troppi tentativi: riprova più tardi.', 'full');
        return;
      }
      wrong = 0;
      me.tmp = false;
      mod.kick(me.acct, 'La password è stata cambiata da un’altra finestra: accedi con quella nuova.', me);
      log(`Password cambiata: ${me.acct}`);
    } catch (e) {
      console.error('Cambio password fallito:', e);
      if (ws.readyState === 1)
        ws.send(JSON.stringify([{ t: 'pass', x: 'Errore del server: la password non è cambiata.' }]));
    } finally {
      changing = false;
    }
  };
  ws.on('message', (raw) => {
    const now = Date.now();
    tok = Math.min(80, tok + ((now - tt) / 1000) * 40);
    tt = now;
    if (--tok < 0) {
      if (++bad > 200) ws.terminate();
      return;
    }
    let m;
    try {
      m = JSON.parse(raw);
    } catch {
      return;
    }
    if (s) {
      if (m?.t === 'passwd') return passwd(m);
      // con una password provvisoria si può solo cambiarla
      if (s.tmp && m?.t !== 'ping') return;
      return world.recv(s, m);
    }
    if (busy || m?.t !== 'login') return;
    busy = true;
    enter(m, now).catch((e) => {
      console.error('Accesso fallito:', e);
      fail('Errore del server durante l’accesso: riprova.', 'full');
    });
  });
  ws.on('close', () => {
    clearTimeout(idle);
    const c = (perIp.get(ip) || 1) - 1;
    if (c > 0) perIp.set(ip, c);
    else perIp.delete(ip);
    if (s) {
      const q = s;
      s = null;
      try {
        world.disconnect(q);
      } catch (e) {
        world.error('uscita', e);
      }
    }
  });
  ws.on('error', () => ws.terminate());
});
const beat = setInterval(() => {
  for (const ws of wss.clients) {
    if (!ws.alive) {
      ws.terminate();
      continue;
    }
    ws.alive = false;
    ws.ping();
  }
  for (const L of [tries, misses, births]) L.sweep();
}, 15000);
server.on('error', (e) => {
  console.error(
    e.code === 'EADDRINUSE' ? `La porta ${PORT} è già occupata: cambiala in server/config.json.` : e.message,
  );
  process.exit(1);
});
server.listen(PORT, conf.host, () => {
  const p = PORT;
  log(`${conf.name} è aperto.`);
  console.log(`\n  Sul tuo PC:        http://localhost:${p}`);
  for (const l of Object.values(os.networkInterfaces()).flat())
    if (l.family === 'IPv4' && !l.internal) console.log(`  Nella tua rete:    http://${l.address}:${p}`);
  console.log(
    '\n  Comandi: chi, annuncia <testo>, admin <account>, blocca, sblocca, silenzia, voce, bloccalinea, sbloccalinea, puniti, segnalazioni, password <nome>, salva, esci\n',
  );
});

// --- chiusura e console -----------------------------------------------------------------------------------------
let closing = false;
async function shutdown(code = 0) {
  if (closing) return;
  closing = true;
  log('Chiusura in corso…');
  clearInterval(loop);
  clearInterval(saver);
  clearInterval(beat);
  // se qualcosa si pianta mentre si chiude, dopo un po' si esce comunque
  setTimeout(() => process.exit(1), 20000).unref();
  for (const s of [...world.sessions]) {
    try {
      world.out(s, { t: 'kick', re: 1, x: 'Il server si sta riavviando: torna fra poco.' });
      world.flush(s);
      world.disconnect(s);
    } catch (e) {
      world.error('chiusura', e);
    }
  }
  // si salva prima di tutto il resto; se va male si riprova una volta
  if (!(await save('chiusura'))) await save('chiusura, secondo tentativo');
  for (const c of wss.clients) c.close();
  server.close();
  setTimeout(() => process.exit(code), 300);
}
for (const k of ['SIGINT', 'SIGTERM', 'SIGBREAK']) process.on(k, () => shutdown());
// finestra della console chiusa: si salva. Con nohup (senza terminale) il server deve invece restare acceso
if (process.platform === 'win32' || process.stdin.isTTY) process.on('SIGHUP', () => shutdown());
// un errore che nessuno ha raccolto: non si sa in che stato è il processo, quindi si salva e si chiude
for (const k of ['uncaughtException', 'unhandledRejection'])
  process.on(k, (e) => {
    console.error('Errore imprevisto, salvo e chiudo:', e);
    shutdown(1);
  });
readline.createInterface({ input: process.stdin }).on('line', async (l) => {
  const [c, ...a] = l.trim().split(/\s+/);
  if (!c) return;
  if (c === 'chi')
    log(
      [...world.sessions]
        .filter((s) => s.mob)
        .map((s) => `${s.mob.name} (${s.acct})`)
        .join(', ') || 'Nessuno.',
    );
  else if (c === 'annuncia') world.cast({ t: 'sys', x: `[CromiaSec] ${a.join(' ')}`, c: '#ffe14d', big: 1 });
  else if (c === 'admin')
    log(
      (await accounts.setAdmin(a[0])) ? `${a[0]} ora è amministratore (dal prossimo accesso).` : 'Account inesistente.',
    );
  else if (c === 'salva') save('console');
  else if (c === 'esci') shutdown();
  else log(mod.run(c, a, 'console') ?? `Comandi: chi, annuncia <testo>, admin <account>, salva, esci, ${MOD_HELP}`);
});
