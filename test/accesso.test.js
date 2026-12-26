// Chi si collega: da dove arriva davvero, quanti tentativi può fare, chi resta fuori.
import test from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { addressOf, shortIp, Limiter } from '../server/address.js';
import { Server, Client, wait } from './server-kit.js';

const from = (remoteAddress, headers = {}) => addressOf({ socket: { remoteAddress }, headers });
// un visitatore come lo presenta Caddy: X-Forwarded-For lo scrive lui, il resto arriva dal browser
const via = (ip, more = {}) => ({ 'x-forwarded-for': ip, ...more });
const answer = async (srv, headers, u, p, o) => {
  const c = await new Client(srv, headers).open(u, p, o),
    m = await c.wait((q) => q.t === 'err' || q.t === 'chars');
  c.ws.close();
  return m.t === 'chars' ? 'dentro' : m.x;
};
const page = (srv, p) =>
  new Promise((ok, no) =>
    http.get({ port: srv.port, path: p }, (r) => (r.resume(), r.on('end', () => ok(r.headers)))).on('error', no),
  );

test('l’indirizzo vero si riconosce dietro Caddy e dietro un tunnel, e quello inventato no', () => {
  // collegamento diretto: le intestazioni non contano
  assert.equal(from('93.41.7.20', via('1.1.1.1', { 'cf-connecting-ip': '2.2.2.2' })), '93.41.7.20');
  assert.equal(from('::ffff:192.168.1.30'), '192.168.1.30');
  // Caddy: chi scrive cf-connecting-ip a mano non cambia linea
  assert.equal(from('127.0.0.1', via('93.41.7.20', { 'cf-connecting-ip': '6.6.6.6' })), '93.41.7.20');
  // Cloudflare: aggiunge l'indirizzo vero in fondo a quello che ha scritto il visitatore
  assert.equal(from('::1', via('6.6.6.6, 93.41.7.20', { 'cf-connecting-ip': '93.41.7.20' })), '93.41.7.20');
  assert.equal(from('127.0.0.1', via('93.41.7.20, 127.0.0.1')), '93.41.7.20');
  assert.equal(from('127.0.0.1', { 'cf-connecting-ip': '93.41.7.20' }), '93.41.7.20');
  assert.equal(from('127.0.0.1'), 'locale');
  assert.equal(from('127.0.0.1', via('<script>')), 'locale');
  // in IPv6 una linea di casa ha miliardi di indirizzi: contano come uno
  const a = from('127.0.0.1', via('2001:0db8:0001:0002:aaaa:bbbb:cccc:dddd'));
  assert.equal(a, '2001:db8:1:2::/64');
  assert.equal(from('127.0.0.1', via('2001:db8:1:2::9')), a);
  assert.notEqual(from('127.0.0.1', via('2001:db8:1:3::9')), a);
  assert.equal(shortIp('93.41.7.20'), '93.41.x.x');
  assert.equal(shortIp(a), '2001:db8:…');
  const L = new Limiter(2, 1000);
  L.add('a', 2, 0);
  assert.ok(L.full('a', 500));
  assert.ok(!L.full('a', 1500));
});

test('password a tentativi: ci si ferma a dieci per linea, e su un account anche cambiando linea; chi è di casa entra', async () => {
  const srv = await new Server({ newPerIp: 2 }).start(),
    HOME = via('93.41.7.20');
  try {
    assert.equal(await answer(srv, HOME, 'vera', 'segreta1'), 'dentro');
    // un'intestazione inventata diversa ogni volta non serve a niente
    const L = [];
    for (let i = 0; i < 13; i++)
      L.push(await answer(srv, via('5.5.5.5', { 'cf-connecting-ip': `9.9.9.${i}` }), 'vera', `sbagliata${i}`));
    assert.equal(L.filter((x) => /errata/.test(x)).length, 10);
    assert.match(L.at(-1), /aspetta un minuto/);
    // entrare con un account proprio non azzera il conto degli errori
    assert.equal(await answer(srv, via('7.7.7.7'), 'mio', 'segreta1'), 'dentro');
    const M = [];
    for (let i = 0; i < 12; i++) {
      M.push(await answer(srv, via('7.7.7.7'), 'altro', 'x'));
      if (i % 4 === 3) await answer(srv, via('7.7.7.7'), 'mio', 'segreta1');
    }
    assert.match(M.at(-1), /aspetta un minuto/);
    // da molte linee: dopo venti errori l'account si chiude a chi non è di casa
    const N = [];
    for (let i = 0; i < 12; i++) N.push(await answer(srv, via(`8.8.${i}.1`), 'vera', `ancora${i}`));
    assert.equal(N.filter((x) => /errata/.test(x)).length, 10);
    assert.match(N.at(-1), /su questo account/);
    assert.match(await answer(srv, via('8.8.99.1'), 'vera', 'segreta1'), /su questo account/);
    assert.equal(await answer(srv, HOME, 'vera', 'segreta1'), 'dentro');
    assert.match(await answer(srv, via('3.3.3.3'), '__proto__', 'segreta1'), /non valido/);
    // account nuovi: due al giorno per linea
    assert.equal(await answer(srv, via('4.4.4.4'), 'nuovo1', 'segreta1'), 'dentro');
    assert.equal(await answer(srv, via('4.4.4.4'), 'nuovo2', 'segreta1'), 'dentro');
    assert.match(await answer(srv, via('4.4.4.4'), 'nuovo3', 'segreta1'), /troppi account/);
    assert.equal(await answer(srv, via('4.4.4.4'), 'nuovo1', 'segreta1'), 'dentro');
    // nel registro l'indirizzo non è intero
    assert.match(srv.out, /93\.41\.x\.x/);
    assert.doesNotMatch(srv.out, /93\.41\.7\.20/);
  } finally {
    srv.clean();
  }
});

test('linea bloccata, registrazione chiusa, siti ammessi, intestazioni della pagina', async () => {
  const srv = await new Server().start(),
    BAD = via('66.6.6.6');
  try {
    // il primo account è l'amministratore, e gioca dal computer del server
    const me = new Client(srv);
    await me.join('padrone', 'Padrone');
    const c = new Client(srv, BAD);
    await c.join('molesto', 'Molesto');
    await srv.type('bloccalinea padrone', /quella linea non si chiude/);
    await srv.type('bloccalinea molesto 2h', /linea di Molesto \(molesto\) è bloccata/);
    assert.match((await c.wait((m) => m.t === 'kick')).x, /Da questa linea/);
    assert.match(await answer(srv, BAD, 'altro', 'segreta1'), /Da questa linea non si può entrare/);
    assert.equal(await answer(srv, via('66.6.6.7'), 'altro', 'segreta1'), 'dentro');
    // sul disco c'è un'impronta, non l'indirizzo; e il blocco resta dopo un riavvio
    assert.doesNotMatch(srv.data('linee.json'), /66\.6/);
    await srv.stop();
    await srv.start();
    assert.match(await answer(srv, BAD, 'altro', 'segreta1'), /Da questa linea/);
    await srv.type('puniti', /linea di molesto: bloccata/);
    await srv.type('sbloccalinea molesto', /di nuovo aperta/);
    assert.equal(await answer(srv, BAD, 'altro', 'segreta1'), 'dentro');
    const h = await page(srv, '/');
    assert.match(h['content-security-policy'], /default-src 'self'.*frame-ancestors 'self'/);
    assert.equal((await page(srv, '/js/main.js'))['content-security-policy'], undefined);
    await srv.stop();
  } finally {
    srv.clean();
  }
  const shut = await new Server({ autoAccounts: false, origins: ['https://gioco.example.it'] }).start();
  try {
    // a registrazione chiusa non si capisce se un nome esiste
    assert.match(await answer(shut, {}, 'chiunque', 'segreta1'), /Nome o password non corretti/);
    const o = (origin) => answer(shut, { origin }, 'chiunque', 'segreta1').catch((e) => String(e));
    assert.match(await o('https://gioco.example.it'), /non corretti/);
    assert.match(await o(`http://127.0.0.1:${shut.port}`), /non corretti/, 'la pagina servita dal server stesso');
    assert.match(await o('https://altrove.example'), /401/);
    await wait(50);
  } finally {
    shut.clean();
  }
});
