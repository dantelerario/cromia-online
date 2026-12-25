// Server di Cromia Online: serve il client, gestisce gli account e fa girare il mondo autoritativo.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { World } from '../public/shared/engine/world.js';
import { Accounts } from './accounts.js';
import { Store } from './storage.js';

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
  store = new Store(path.join(DATA, 'mondo.json'), conf.backups);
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
  } catch (e) {
    console.error('Salvataggio fallito:', e.message);
  }
};
world.onSave = () => save('comando');
let last = Date.now(),
  slow = 0;
const loop = setInterval(() => {
  const t = Date.now();
  world.tick(t);
  const d = Date.now() - t;
  if (d > 80 && ++slow % 20 === 1) log(`Ciclo lento: ${d} ms con ${world.sessions.size} collegati.`);
  last = t;
}, 50);
const saver = setInterval(() => save(), conf.saveMinutes * 60000);
void last;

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
    r.writeHead(200, {
      'content-type': TYPES[path.extname(f)] || 'application/octet-stream',
      'content-length': st.size,
      'cache-control': 'no-cache',
      'x-content-type-options': 'nosniff',
    });
    if (q.method === 'HEAD') r.end();
    else fs.createReadStream(f).pipe(r);
  });
});

// --- websocket ----------------------------------------------------------------------------------------------
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 16 * 1024, perMessageDeflate: { threshold: 1024 } }),
  perIp = new Map(),
  tries = new Map();
// dietro a un tunnel l'indirizzo vero arriva nell'intestazione, ma ci fidiamo solo se il collegamento è locale
const ipOf = (q) => {
  const a = q.socket.remoteAddress || '?',
    loc = /^(::1|127\.|::ffff:127\.)/.test(a);
  return (
    (loc &&
      (q.headers['cf-connecting-ip'] ||
        String(q.headers['x-forwarded-for'] || '')
          .split(',')[0]
          .trim())) ||
    a
  );
};
wss.on('connection', (ws, req) => {
  const ip = ipOf(req),
    n = (perIp.get(ip) || 0) + 1;
  if (n > conf.maxPerIp || wss.clients.size > conf.maxPlayers + 20) {
    ws.send(JSON.stringify([{ t: 'err', x: 'Troppi collegamenti: riprova più tardi.' }]));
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
  const fail = (x) => {
    ws.send(JSON.stringify([{ t: 'err', x }]));
    setTimeout(() => ws.close(), 200);
  };
  const idle = setTimeout(() => {
    if (!s) ws.close();
  }, 20000);
  ws.on('message', async (raw) => {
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
    if (s) return world.recv(s, m);
    if (busy || m?.t !== 'login') return;
    busy = true;
    const k = tries.get(ip) || { n: 0, t: now };
    if (now - k.t > 60000) {
      k.n = 0;
      k.t = now;
    }
    tries.set(ip, k);
    if (++k.n > 10) return fail('Troppi tentativi: aspetta un minuto.');
    const r = await accounts.login(String(m.u || ''), String(m.p || ''), conf.autoAccounts);
    if (ws.readyState !== 1) return;
    if (r.err) return fail(r.err);
    if ([...world.sessions].filter((q) => q.mob).length >= conf.maxPlayers && !r.admin)
      return fail('Il server è pieno.');
    k.n = 0;
    clearTimeout(idle);
    s = world.connect((l) => {
      if (ws.readyState !== 1) return;
      if (ws.bufferedAmount > 4e6) return ws.terminate();
      ws.send(JSON.stringify(l));
    });
    world.accountReady(s, r.name, r.admin || conf.world.admins?.includes(r.name));
    log(`${r.isNew ? 'Nuovo account' : 'Accesso'}: ${r.name} (${ip})`);
  });
  ws.on('close', () => {
    clearTimeout(idle);
    const c = (perIp.get(ip) || 1) - 1;
    if (c > 0) perIp.set(ip, c);
    else perIp.delete(ip);
    if (s) {
      world.disconnect(s);
      s = null;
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
}, 30000);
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
  console.log('\n  Comandi: chi, annuncia <testo>, admin <account>, salva, esci\n');
});

// --- chiusura e console -----------------------------------------------------------------------------------------
let closing = false;
async function shutdown() {
  if (closing) return;
  closing = true;
  log('Chiusura in corso…');
  clearInterval(loop);
  clearInterval(saver);
  clearInterval(beat);
  for (const s of [...world.sessions]) {
    world.out(s, { t: 'kick', x: 'Il server si sta riavviando: torna fra poco.' });
    world.flush(s);
    world.disconnect(s);
  }
  await save('chiusura');
  for (const c of wss.clients) c.close();
  server.close();
  setTimeout(() => process.exit(0), 300);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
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
  else log('Comandi: chi, annuncia <testo>, admin <account>, salva, esci');
});
