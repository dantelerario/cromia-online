// Contatti: messaggi privati, amici, ignorati, segnalazioni. E, con il server vero, la password che si cambia e si reimposta.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot } from './helpers.js';
import { Server, Client, err, wait } from './server-kit.js';

const crowd = (w, ...names) => names.map((n, i) => new Bot(w, n, { acct: `conto${i}` }));
const pms = (b) => b.log.filter((m) => m.t === 'pm').map((m) => m.x);

test('messaggi privati: chi c’è, chi non c’è, risposta, nomi con lo spazio', () => {
  const w = makeWorld();
  const [A, B, C] = crowd(w, 'Anna Bruni', 'Bruno', 'Anna');
  w.run(300);
  A.send({ t: 'say', x: '/m Bruno ci vediamo al molo' });
  w.run(300);
  assert.deepEqual(pms(B), ['ci vediamo al molo']);
  assert.deepEqual(pms(C), [], 'gli altri non leggono');
  assert.ok(!C.log.some((m) => m.t === 'say' && /molo/.test(m.x)), 'e non lo sentono dire');
  B.send({ t: 'say', x: '/r arrivo' });
  w.run(300);
  assert.equal(pms(A).at(-1), 'arrivo', 'si risponde a chi ha scritto per ultimo');
  B.send({ t: 'say', x: '/m anna bruni due parole' });
  w.run(300);
  assert.equal(pms(A).at(-1), 'due parole', 'vince il nome più lungo');
  assert.deepEqual(pms(C), []);
  // chi non è in linea li trova al rientro, ma non può esserne sommerso
  const id = B.m.id;
  w.disconnect(B.s);
  for (let i = 0; i < 8; i++) {
    A.send({ t: 'say', x: `/m Bruno numero ${i}` });
    w.run(300);
  }
  assert.equal(w.players.get(id).mbox.filter((q) => !q.rd).length, 5);
  assert.ok(A.said(/non ha ancora letto/));
  const s = w.connect((q) => q.forEach((m) => B.on(m)));
  w.accountReady(s, 'conto1', false);
  B.s = s;
  B.log.length = 0;
  B.send({ t: 'play', id });
  w.run(200);
  assert.ok(B.said(/Hai 5 messaggi nuovi/));
  assert.equal(B.sys().filter((x) => /numero \d/.test(x)).length, 5);
  A.send({ t: 'say', x: '/mm Bruno segreto' });
  w.run(300);
  assert.ok(A.said(/Comando sconosciuto/));
  assert.ok(!B.log.some((m) => /segreto/.test(m.x || '')), 'un comando sbagliato non finisce in piazza');
  assert.deepEqual(w.errors, []);
});

test('ignorare vale per l’account intero e per ogni canale; segnalare allega ciò che si è sentito', () => {
  const w = makeWorld();
  const [A, B, G] = crowd(w, 'Vittima', 'Rumore', 'Gestore');
  const B2 = new Bot(w, 'Rumore Due', { acct: 'conto1' });
  G.s.admin = true;
  w.run(300);
  for (const b of [A, B, B2, G]) b.at(1845, 1160);
  B.send({ t: 'say', x: 'insulto in piazza' });
  w.run(300);
  B.send({ t: 'say', x: '/m Vittima insulto privato' });
  w.run(300);
  A.send({ t: 'say', x: '/segnala Rumore mi insulta da un’ora' });
  w.run(100);
  assert.equal(w.reports.length, 1);
  assert.deepEqual(
    w.reports[0].ear.map((q) => q.x),
    ['insulto in piazza', 'insulto privato'],
  );
  assert.ok(G.said(/Vittima ha segnalato Rumore/));
  const w2 = makeWorld();
  w2.load(JSON.parse(JSON.stringify(w.toJSON())));
  assert.equal(w2.openReports().length, 1, 'le segnalazioni restano nel salvataggio');
  G.send({ t: 'say', x: '[segnalazioni' });
  G.gump('r1');
  G.gump('ok');
  assert.equal(w.openReports().length, 0);
  // da qui in poi silenzio, anche dall'altro personaggio dello stesso account
  A.send({ t: 'say', x: '/ignora Rumore' });
  w.run(100);
  A.log.length = 0;
  for (const b of [B, B2]) {
    b.send({ t: 'say', x: 'mi senti?' });
    w.run(300);
    b.send({ t: 'say', x: '/m Vittima mi senti?' });
    w.run(300);
    w.partyInvite(b.m, A.m);
    assert.ok(b.said(/non riceve messaggi da te/));
  }
  w.run(100);
  assert.ok(!A.log.some((m) => /mi senti/.test(m.x || '')));
  assert.ok(!A.gumps.some((g) => g.key === 'pinv'));
  assert.ok(
    G.log.some((m) => m.t === 'say' && /mi senti/.test(m.x)),
    'gli altri continuano a sentirlo',
  );
  A.send({ t: 'say', x: '/ignora Rumore' });
  B.send({ t: 'say', x: 'e adesso?' });
  w.run(300);
  assert.ok(A.log.some((m) => m.t === 'say' && m.x === 'e adesso?'));
  assert.deepEqual(w.errors, []);
});

test('elenco di chi è in linea: ci si può nascondere, e il posto lo vedono solo gli amici ricambiati', () => {
  const w = makeWorld();
  const [A, B] = crowd(w, 'Ada', 'Berto');
  w.run(200);
  const rows = (b, tab) => {
    b.gumps.length = 0;
    w.contacts(b.m, tab);
    w.run(50);
    return b.gumps.at(-1).el.find((e) => e.k === 'list').l;
  };
  const berto = () => rows(A, 'on').find((r) => r.x.startsWith('Berto'));
  assert.ok(berto());
  assert.doesNotMatch(berto().s, /Cromia/, 'da estranei non si sa dove sia');
  w.addPal(A.m, B.m);
  assert.doesNotMatch(berto().s, /Cromia/, 'non basta che lo aggiunga io');
  w.addPal(B.m, A.m);
  assert.match(berto().s, /Cromia/);
  B.m.frl = [];
  B.m.hideOn = 1;
  assert.equal(berto(), undefined);
  assert.deepEqual(w.errors, []);
});

test('password: si cambia da soli, si reimposta dalla console, la provvisoria obbliga a cambiarla', async () => {
  const srv = await new Server().start();
  try {
    const a = new Client(srv),
      b = new Client(srv),
      c = new Client(srv);
    await a.join('capo', 'Vera');
    await b.join('smemorato', 'Tizio');
    const pass = (q, o, p) => {
      q.l = q.l.filter((m) => m.t !== 'pass');
      q.send({ t: 'passwd', o, p });
      return q.wait((m) => m.t === 'pass');
    };
    assert.match((await pass(b, 'sbagliata', 'nuovissima')).x, /attuale non è giusta/);
    assert.match((await pass(b, 'segreta1', 'abc')).x, /da 6 a 64/);
    assert.match((await err(srv, 'smemorato', 'nuovissima')).x, /errata/);
    assert.equal((await pass(b, 'segreta1', 'nuovissima')).x, undefined);
    assert.match((await err(srv, 'smemorato', 'segreta1')).x, /errata/);
    // persa: la reimposta chi gestisce il server
    await srv.type('password smemorato', /provvisoria di smemorato: \w{10}/);
    const tmp = /provvisoria di smemorato: (\w{10})/.exec(srv.out)[1];
    assert.match((await b.wait((m) => m.t === 'kick')).x, /reimpostata/);
    await c.open('smemorato', tmp);
    assert.equal((await c.wait((m) => m.t === 'chars')).pw, 1);
    const id = c.l.find((m) => m.t === 'chars').l[0].id;
    c.send({ t: 'play', id });
    await wait(400);
    assert.ok(!c.l.some((m) => m.t === 'enter'), 'con la provvisoria non si gioca');
    assert.equal((await pass(c, tmp, 'definitiva')).x, undefined);
    c.send({ t: 'play', id });
    await c.wait((m) => m.t === 'enter');
    assert.ok(!srv.data('accounts.json').includes(tmp) && !srv.data('accounts.json').includes('definitiva'));
    a.send({ t: 'say', x: '[password capo' });
    assert.ok(await a.wait((m) => m.t === 'sys' && /solo dalla console/.test(m.x)));
  } finally {
    srv.clean();
  }
});
