// Avvia il server vero su una porta libera e ci collega client WebSocket: accesso, versioni, moderazione, rientro, guasti.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Server, Client, err, wait } from './server-kit.js';
import { VERSION } from '../public/shared/const.js';

test('due giocatori sullo stesso server, password, salvataggio', async () => {
  const srv = await new Server().start();
  try {
    const url = `http://127.0.0.1:${srv.port}`,
      page = await fetch(url + '/');
    assert.equal(page.status, 200);
    assert.match(await page.text(), /Cromia/);
    assert.equal((await fetch(`${url}/..%2fserver%2fserver.js`)).status, 404);
    const a = new Client(srv),
      b = new Client(srv);
    assert.equal((await a.join('primo', 'Alfa')).admin, 1, 'il primo account è amministratore');
    assert.equal((await b.join('secondo', 'Beta', { skills: { hacking: 50 } })).admin, 0);
    await a.wait((m) => m.t === 'mob' && m.n === 'Beta');
    b.send({ t: 'say', x: 'Ci sei?' });
    await a.wait((m) => m.t === 'say' && m.x === 'Ci sei?');
    await wait(500);
    b.send({ t: 'say', x: '[gm' });
    await a.wait((m) => m.t === 'say' && m.x === '[gm'); // senza permessi il comando resta una frase qualunque
    assert.match((await err(srv, 'primo', 'sbagliata')).x, /Password/);
    a.ws.close();
    b.ws.close();
    assert.equal(await srv.stop(), 0);
    await srv.start();
    const d = await new Client(srv).open('secondo', 'segreta1'),
      ch = await d.wait((m) => m.t === 'chars');
    assert.equal(ch.l[0].n, 'Beta');
    assert.ok(!srv.data('accounts.json').includes('segreta'), 'nessuna password in chiaro');
  } finally {
    srv.clean();
  }
});

test('versioni diverse non entrano, e un account nuovo va confermato', async () => {
  const srv = await new Server().start();
  try {
    const old = await err(srv, 'primo', 'segreta1', { v: '2.1.0' });
    assert.equal(old.k, 'ver');
    assert.match(old.x, new RegExp(`${VERSION.replaceAll('.', '\\.')}.*2\\.1\\.0.*Ricarica`));
    assert.match((await err(srv, 'primo', 'segreta1', { v: undefined })).x, /più vecchio/);
    assert.match((await err(srv, 'primo', 'segreta1', { v: '99.0.0' })).x, /deve aggiornarlo/);
    const ask = await err(srv, 'prmio', 'segreta1', { nw: undefined });
    assert.equal(ask.k, 'new');
    assert.ok(!fs.existsSync(path.join(srv.dir, 'data/accounts.json')), 'nessun account creato senza conferma');
    const ok = await new Client(srv).open('primo', 'segreta1');
    assert.equal((await ok.wait((m) => m.t === 'chars')).v, VERSION);
    assert.deepEqual(Object.keys(JSON.parse(srv.data('accounts.json'))), ['primo']);
  } finally {
    srv.clean();
  }
});

test('un account si blocca, si sblocca e si silenzia, anche dopo un riavvio', async () => {
  const srv = await new Server().start();
  try {
    const a = new Client(srv),
      b = new Client(srv),
      c = new Client(srv);
    await a.join('capo', 'Vera');
    await b.join('molesto', 'Tizio Rumore');
    await c.join('teste', 'Caio');
    await a.wait((m) => m.t === 'mob' && m.n === 'Tizio Rumore');
    // silenziato dalla chat: gli altri non lo sentono, lui sì
    a.send({ t: 'say', x: '[silenzia Tizio Rumore 30' });
    await b.wait((m) => m.t === 'sys' && /tolto la parola/.test(m.x));
    b.send({ t: 'say', x: 'messaggio sgradito' });
    await b.wait((m) => m.t === 'say' && m.x === 'messaggio sgradito');
    await srv.type('voce molesto', /può di nuovo parlare/);
    await wait(300);
    b.send({ t: 'say', x: 'ora mi sentite' });
    await c.wait((m) => m.t === 'say' && m.x === 'ora mi sentite');
    assert.ok(!c.l.some((m) => m.x === 'messaggio sgradito'), 'il silenziato non si sente');
    // chi non è amministratore non può farlo, e un amministratore non si blocca
    c.send({ t: 'say', x: '[blocca capo' });
    await srv.type('blocca capo', /è un amministratore/);
    // bloccato dalla console: esce subito e non rientra
    await srv.type('blocca Tizio Rumore 2h insulti in piazza', /è bloccato fino alle/);
    assert.match((await b.wait((m) => m.t === 'kick')).x, /bloccato.*insulti in piazza/);
    await b.closed;
    assert.equal((await err(srv, 'molesto', 'sbagliata')).k, 'auth', 'il blocco si rivela solo a chi sa la password');
    assert.equal(await srv.stop(), 0);
    await srv.start();
    assert.equal((await err(srv, 'molesto', 'segreta1')).k, 'ban', 'il blocco resta dopo un riavvio');
    await srv.type('puniti', /molesto: bloccato/);
    await srv.type('sblocca molesto', /può rientrare/);
    await (await new Client(srv).open('molesto', 'segreta1')).wait((m) => m.t === 'chars');
  } finally {
    srv.clean();
  }
});

test('chi rientra dopo una caduta ritrova il personaggio dov’era, senza doppioni', async () => {
  const srv = await new Server().start();
  try {
    const a = new Client(srv),
      b = new Client(srv),
      ea = await a.join('primo', 'Alfa');
    await b.join('secondo', 'Beta');
    // la linea di Alfa si pianta: per il server è ancora collegato
    a.ws._socket.pause();
    const c = await new Client(srv).open('primo', 'segreta1');
    await c.wait((m) => m.t === 'chars');
    c.send({ t: 'play', id: ea.id });
    const again = await c.wait((m) => m.t === 'enter');
    assert.deepEqual([again.id, again.x, again.y], [ea.id, ea.x, ea.y]);
    c.send({ t: 'say', x: 'sono tornato' });
    await b.wait((m) => m.t === 'say' && m.x === 'sono tornato');
    await srv.type('chi', /Alfa \(primo\), Beta \(secondo\)|Beta \(secondo\), Alfa \(primo\)/);
  } finally {
    srv.clean();
  }
});

test('se il server deve chiudersi per un errore, prima salva e avvisa i client', async () => {
  const srv = await new Server().start();
  try {
    const a = new Client(srv);
    await a.join('primo', 'Alfa');
    assert.equal(await srv.boom(), 1);
    assert.equal(a.l.find((m) => m.t === 'kick')?.re, 1, 'il client sa che può riprovare');
    assert.match(srv.out, /guasto di prova/);
    assert.ok(JSON.parse(srv.data('mondo.json')).mobs.some((m) => m.name === 'Alfa'));
  } finally {
    srv.clean();
  }
});
