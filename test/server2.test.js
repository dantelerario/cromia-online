// Consegne senza scorciatoie, e il server pronto per stare acceso altrove: file compressi, copie giornaliere, password da riga di comando.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import zlib from 'node:zlib';
import { spawnSync } from 'node:child_process';
import { makeWorld, Bot } from './helpers.js';
import { Server, Client, err } from './server-kit.js';
import { Store } from '../server/storage.js';
import { CITIES } from '../public/shared/map.js';

test('una consegna fra città non passa da portali, Rientro né rubrica; le altre strade restano aperte', () => {
  const w = makeWorld();
  w.quiet();
  const A = new Bot(w, 'Corriere'),
    m = A.m;
  A.god();
  const o = w.runJob(CITIES[0], 2);
  assert.match(o.x, /Portali e Rientro respingono il pacco/);
  m.offers = { l: [o], t: w.now };
  w.takeJob(m, o);
  assert.ok(w.find(m, 'parcel'));
  const g = w.map.gates.find((q) => q.city === 0);
  A.at(g.x, g.y);
  A.gumps.length = 0;
  w.gateMenu(m, g.x, g.y);
  w.run(100);
  assert.ok(!A.gumps.some((q) => q.key === 'gate'));
  assert.ok(A.said(/fa scattare i filtri/));
  assert.equal(w.travelOk(m, 400, 300), false);
  const [x, y] = [m.x, m.y];
  w.fieldHit({ kind: 'gate', x, y, to: { x: 400, y: 300 } }, m);
  w.run(200);
  assert.deepEqual([m.x, m.y], [x, y], 'nemmeno dal varco aperto da un altro');
  // metterlo in banca non basta: conta la consegna in corso
  w.putIn(w.find(m, 'parcel'), w.items.get(m.bank));
  assert.equal(w.travelOk(m, 400, 300), false);
  w.endJob(m, 0);
  assert.equal(w.travelOk(m, 400, 300), true);
  // quelle dentro la stessa città non sono un viaggio
  const near = w.runJob(CITIES[0], 0);
  assert.doesNotMatch(near.x, /Portali/);
  m.ctr = { ...near };
  assert.equal(w.travelOk(m, 400, 300), true);
  assert.deepEqual(w.errors, []);
});

test('copie giornaliere: una al giorno, compressa, e restano le ultime', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cromia-copie-')),
    s = new Store(path.join(dir, 'mondo.json'), 2, 3);
  try {
    fs.mkdirSync(path.join(dir, 'giorni'));
    for (const d of ['01', '02', '03', '04'])
      fs.writeFileSync(path.join(dir, 'giorni', `mondo-2026-01-${d}.json.gz`), 'x');
    fs.writeFileSync(path.join(dir, 'giorni', 'appunti.txt'), 'miei');
    await s.save({ a: 1 });
    await s.save({ a: 2 });
    const L = fs.readdirSync(path.join(dir, 'giorni')).sort();
    assert.equal(L.length, 4, L.join());
    assert.ok(
      L.includes('appunti.txt') && L.includes('mondo-2026-01-04.json.gz') && !L.includes('mondo-2026-01-02.json.gz'),
    );
    const f = L.filter((n) => n.startsWith('mondo')).at(-1);
    assert.deepEqual(
      JSON.parse(zlib.gunzipSync(fs.readFileSync(path.join(dir, 'giorni', f)))),
      { a: 1 },
      'la prima del giorno',
    );
    assert.deepEqual(s.load(), { a: 2 });
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('file del gioco compressi e non riscaricati se non cambiano; password persa a server spento', async () => {
  const srv = await new Server().start(),
    get = (p, headers = {}) =>
      new Promise((ok, no) =>
        http
          .get({ port: srv.port, path: p, headers }, (r) => {
            const L = [];
            r.on('data', (d) => L.push(d)).on('end', () => ok({ s: r.statusCode, h: r.headers, d: Buffer.concat(L) }));
          })
          .on('error', no),
      );
  try {
    const raw = await get('/js/render.js'),
      br = await get('/js/render.js', { 'accept-encoding': 'gzip, br' });
    assert.equal(raw.h['content-encoding'], undefined);
    assert.equal(br.h['content-encoding'], 'br');
    assert.ok(br.d.length < raw.d.length * 0.45, `${br.d.length} su ${raw.d.length}`);
    assert.ok(zlib.brotliDecompressSync(br.d).equals(raw.d));
    const again = await get('/js/render.js', { 'accept-encoding': 'br', 'if-none-match': br.h.etag });
    assert.deepEqual([again.s, again.d.length], [304, 0]);
    assert.equal((await get('/../server/accounts.js')).s, 404);
    const a = new Client(srv);
    await a.join('capo', 'Vera');
    a.ws.close();
    await srv.stop();
    const run = (n) =>
      spawnSync(process.execPath, ['server/password.js', n], {
        cwd: path.join(import.meta.dirname, '..'),
        env: { ...process.env, CROMIA_DATA: path.join(srv.dir, 'data') },
        encoding: 'utf8',
      });
    assert.equal(run('nessuno').status, 1);
    const tmp = /di capo: (\w{10})/.exec(run('capo').stdout)[1];
    await srv.start();
    assert.match((await err(srv, 'capo', 'segreta1')).x, /errata/);
    const b = await new Client(srv).open('capo', tmp);
    assert.equal((await b.wait((m) => m.t === 'chars')).pw, 1);
    assert.equal(fs.readdirSync(path.join(srv.dir, 'data', 'giorni')).length, 1);
  } finally {
    srv.clean();
  }
});
