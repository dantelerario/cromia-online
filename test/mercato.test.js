// Mercato: ricerca nei negozi dei giocatori, aste con crediti in deposito, salvataggio.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot, clearing } from './helpers.js';

const bank = (w, b) => w.bankCredits(b.m);
const HOUR = 3600000;

test('la ricerca trova la merce nei negozi aperti a chi cerca, in ordine di prezzo, e segna la strada', () => {
  const w = makeWorld();
  w.quiet();
  const [x, y] = [400, 300];
  clearing(w, x, y, 20);
  w.turf = [];
  w.swarms = [];
  const S = new Bot(w, 'Bottegaia'),
    C = new Bot(w, 'Cliente');
  S.at(x, y);
  w.give(S.m, 'housedeed', 1, { ht: 'small', bl: 1 });
  S.send({ t: 'use', id: w.find(S.m, 'housedeed').id });
  S.target({ x, y: y - 3 });
  w.run(100);
  const h = [...w.houses.values()][0];
  S.at(h.x + 3, h.y + 3);
  w.give(S.m, 'vendordeed');
  S.send({ t: 'use', id: w.find(S.m, 'vendordeed').id });
  const v = [...w.mobs.values()].find((m) => m.pv),
    pk = w.items.get(v.equip.pack);
  for (const [t, pr] of [
    ['katana', 900],
    ['katana', 300],
    ['gem', 50],
    ['mace', 0],
  ])
    w.putIn(w.item(t, { pr }), pk, null, null, true);
  const find = (q) => {
    C.gumps.length = 0;
    w.marketGump(C.m);
    C.gump('go', { t: '', k: '', max: '', ...q });
    return C.gumps.at(-1).el.find((e) => e.k === 'list')?.l || [];
  };
  assert.equal(find({ t: 'kàtana' }).length, 0, 'in una casa privata non si entra, quindi non si vede');
  h.pub = 1;
  let L = find({ t: 'katana' });
  assert.equal(L.length, 2);
  assert.match(L[0].s, /^.*300 crediti, Negozio di Bottegaia/s);
  assert.ok(L[0].g.d, 'danno da confrontare');
  assert.equal(find({ t: 'katana', max: '500' }).length, 1);
  assert.equal(find({ k: 'mat' }).length, 1);
  assert.equal(find({}).length, 3, 'la merce senza prezzo non c’è');
  L = find({ t: 'katana' });
  C.gump('v0');
  assert.deepEqual([C.last('way').x, C.last('way').y], [v.x, v.y]);
  // venditore che lavora mentre il padrone non c'è
  const boss = S.m;
  w.disconnect(S.s);
  w.run(61000);
  C.at(v.x, v.y + 1);
  C.send({ t: 'use', id: v.id });
  C.send({ t: 'use', id: pk.items.find((i) => w.items.get(i).t === 'gem') });
  C.gump('ok');
  assert.ok(boss.mbox.some((q) => /venduto gemma|ha venduto/.test(q.x)));
  assert.deepEqual(w.errors, []);
});

test('asta: deposito, rilanci con rimborso, ultimi minuti, consegna in banca, commissione', () => {
  const w = makeWorld();
  w.quiet();
  const S = new Bot(w, 'Astatrice'),
    A = new Bot(w, 'Alto'),
    B = new Bot(w, 'Basso');
  for (const b of [S, A, B]) w.bankPut(b.m, 10000);
  const k = w.give(S.m, 'katana'),
    own = w.give(S.m, 'mace', 1, { bl: 1 });
  assert.match(w.lotNo(S.m, own), /personale/);
  assert.match(w.lotNo(A.m, k), /tuo zaino/);
  const cash = w.credits(S.m);
  w.lotNew(S.m);
  S.target({ it: k.id });
  S.gump('ok', { min: '1000', now: '5000', h: '12' });
  const L = w.lots[0];
  assert.ok(L && !w.find(S.m, 'katana'));
  assert.equal(w.credits(S.m), cash - 20);
  w.lotBid(S.m, L, 2000);
  assert.equal(L.bid, 0, 'non si offre sulla propria roba');
  w.lotBid(A.m, L, 999);
  assert.equal(L.bid, 0);
  w.lotBid(A.m, L, 1000);
  w.lotBid(B.m, L, 1010);
  assert.equal(L.by, A.m.id, 'il rilancio minimo è del 5%');
  const a0 = bank(w, A) + w.credits(A.m);
  w.lotBid(B.m, L, 1100);
  assert.equal(L.by, B.m.id);
  assert.equal(bank(w, A) + w.credits(A.m), a0 + 1000, 'i crediti superati tornano subito');
  const b0 = bank(w, B) + w.credits(B.m);
  w.lotBid(B.m, L, 1500);
  assert.equal(b0 - bank(w, B) - w.credits(B.m), 400, 'su se stessi si paga la differenza');
  // salvataggio a server spento per un giorno: l'asta riprende da dove era
  w.toJSON();
  const js = JSON.parse(JSON.stringify(w.toJSON())),
    w2 = makeWorld();
  js.market.at -= 24 * HOUR;
  js.market.lots[0].end -= 24 * HOUR;
  w2.load(js);
  assert.equal(w2.lots.length, 1);
  assert.ok(w2.lots[0].end - w2.now > 11 * HOUR);
  assert.equal(w2.root(w2.items.get(L.it)).id, -7);
  // ultimi secondi
  L.end = w.now + 30000;
  w.lotBid(A.m, L, 2000);
  assert.ok(L.end - w.now > 110000);
  const s0 = bank(w, S);
  w.run(130000);
  assert.equal(w.lots.length, 0);
  assert.ok([...w.deep(w.items.get(A.m.bank))].some((i) => i.id === k.id));
  assert.equal(bank(w, S) - s0, 1900);
  assert.ok(A.said(/è tuo per 2000/));
  assert.deepEqual([...w.errors, ...w2.errors], []);
});

test('prendere subito, ritirare, asta deserta', () => {
  const w = makeWorld();
  w.quiet();
  const S = new Bot(w, 'Vende'),
    A = new Bot(w, 'Compra');
  w.bankPut(A.m, 5000);
  const lot = (min, now) => w.lotOpen(S.m, w.give(S.m, 'gem', 3), min, now, 24);
  let L = lot(100, 400);
  w.lotGump(A.m, L, 'aste');
  A.gump('now');
  assert.equal(w.lots.length, 0);
  assert.equal(bank(w, S), 380);
  L = lot(100, 0);
  S.gumps.length = 0;
  w.lotGump(S.m, L, 'mie');
  S.gump('del');
  assert.equal(w.lots.length, 0);
  L = lot(100, 0);
  L.end = w.now;
  w.run(6000);
  assert.equal(w.lots.length, 0);
  const g = [...w.deep(w.items.get(S.m.bank))].filter((i) => i.t === 'gem').reduce((n, i) => n + i.n, 0);
  assert.equal(g, 6, 'ritirata e invenduta tornano in banca');
  assert.equal(w.lotOpen(S.m, w.give(S.m, 'gem'), 500, 100, 24), undefined, 'subito non può costare meno della base');
  assert.deepEqual(w.errors, []);
});
