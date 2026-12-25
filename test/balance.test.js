// Equilibrio, con soglie: forniture, rivendita di ciò che si fabbrica, professioni appena create, ritmo di crescita.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot, clearing } from './helpers.js';
import { trial, journey } from './sim.js';
import { PROFS } from '../public/shared/professions.js';
import { RECIPES, recipeName } from '../public/shared/craft.js';
import { SPELLS } from '../public/shared/spells.js';
import { ITEMS } from '../public/shared/items.js';
import { CITIES } from '../public/shared/map.js';
import { SHOPS } from '../public/shared/engine/npc.js';
import { recipeCost, shopCost } from '../public/shared/engine/economy.js';

const X = 400,
  Y = 300,
  arena = () => {
    const w = makeWorld();
    w.quiet();
    clearing(w, X, Y, 40);
    return w;
  };
const LOYAL = 0.95; // un cliente abituale riceve indietro il 5% di quello che spende

test('comprare in negozio e consegnare una fornitura non rende mai', () => {
  const w = arena(),
    b = new Bot(w, 'Fornitore'),
    seen = new Set();
  for (let i = 0; i < 4000; i++) {
    const o = w.needJob(CITIES[i % 12]);
    seen.add(o.it);
    for (const n of [0, 3, 10, 25, 60]) {
      b.m.ctrN = n;
      const pay = w.payOf(o.pay, b.m),
        buy = shopCost(o.it) * o.need * LOYAL;
      assert.ok(pay < buy, `${o.need} ${o.it}: paga ${pay}, comprarli costa ${buy}`);
      // ma a chi li ha raccolti conviene più che venderli a un mercante
      const sell = o.need * w.sellPrice({ t: o.it, n: 1 });
      assert.ok(pay >= sell * 0.95 - 5, `${o.need} ${o.it}: paga ${pay}, il mercante ${sell}`);
    }
  }
  assert.equal(seen.size, 8);
  assert.deepEqual(w.errors, []);
});

test('gli incarichi si rinnovano con il tempo e non cambiando città', () => {
  const w = arena(),
    { m } = new Bot(w, 'Viaggiatore'),
    names = (c) => w.offers(m, CITIES[c]).map((o) => o.n + o.x + o.pay);
  const a = names(0);
  assert.ok(a.length >= 4);
  for (const c of [1, 2, 5, 0]) assert.deepEqual(names(c), a);
  // esaurirli non ne fa comparire altri
  while (m.offers.l.length) {
    w.takeJob(m, m.offers.l[0]);
    w.endJob(m, 0);
  }
  assert.equal(names(3).length, 0);
  w.run(11 * 60000);
  assert.equal(names(4).length, 0);
  w.run(61000);
  assert.ok(names(4).length >= 4, 'dopo dodici minuti ce ne sono di nuovi');
});

test('nessuna ricetta rende comprando i materiali e rivendendo ai mercanti', () => {
  const w = arena(),
    buys = new Set(Object.values(SHOPS).flatMap((s) => s.buy || [])),
    bad = [];
  let n = 0;
  for (const r of Object.values(RECIPES)) {
    if (!buys.has(r.out)) continue;
    const T = ITEMS[r.out],
      fine = r.ex && (T.wp || T.ar || T.cloth || T.furn),
      cost = recipeCost(r) * r.n * LOYAL;
    if (cost === Infinity) continue;
    n++;
    // anche se riuscisse sempre, e sempre eccezionale
    const get = r.n * w.sellPrice({ t: r.out, n: 1, q: fine ? 1 : 0, sp: r.spell });
    if (get >= cost) bad.push(`${recipeName(r)}: costa ${cost.toFixed(1)}, rende ${get}`);
  }
  assert.ok(n > 180, `${n} ricette controllate`);
  assert.deepEqual(bad, []);
  assert.ok(w.sellPrice({ t: 'shard', sp: 'flame', n: 1 }) < SPELLS.flame.c * 13);
});

test('appena creati: chi combatte per mestiere batte un cablato in 10–25 secondi, gli altri le creature deboli', () => {
  const w = arena(),
    at = { x: X, y: Y };
  for (const p of ['samurai', 'netrunner', 'pistolero']) {
    const r = trial(w, p, PROFS[p], 'zombie', 120, at);
    assert.ok(r.win >= 0.8, `${PROFS[p].n}: ${Math.round(r.win * 100)}% contro un cablato`);
    assert.ok(r.sec >= 10 && r.sec <= 25, `${PROFS[p].n}: ${r.sec} secondi`);
  }
  for (const p of ['tecnico', 'ombra', 'synther', 'dronista'])
    for (const foe of ['rat', 'mongbat']) {
      const r = trial(w, p, PROFS[p], foe, 60, at);
      assert.ok(r.win >= 0.8, `${PROFS[p].n}: ${Math.round(r.win * 100)}% contro ${foe}`);
      assert.ok(r.sec <= 15, `${PROFS[p].n}: ${r.sec} secondi contro ${foe}`);
    }
  assert.deepEqual(w.errors, []);
});

test('crescita: 70 in circa un’ora di combattimento, 90 in circa cinque, 100 in circa quindici, con qualsiasi arma', () => {
  const w = arena(),
    b = new Bot(w, 'Allievo'),
    L = [
      ['swords', 'katana'],
      ['swords', 'bardiche'],
      ['maces', 'club'],
      ['guns', 'mpistol'],
      ['guns', 'sniper'],
      ['wrestling', null],
      ['hacking', null],
    ];
  for (const [k, weapon] of L) {
    const r = journey(w, b, k, { x: X, y: Y, weapon, minutes: 25 }),
      say = `${k} ${weapon || ''}: 70 in ${r[70]} ore, 90 in ${r[90]}, 100 in ${r[100]}`;
    assert.ok(r[70] > 0.6 && r[70] < 1.4, say);
    assert.ok(r[90] > 3.3 && r[90] < 6.7, say);
    assert.ok(r[100] > 10.5 && r[100] < 20, say);
  }
  assert.deepEqual(w.errors, []);
});
