// Gli interventi nati dal confronto con Ultima Online T2A (docs/CONFRONTO.md): ritmo della caccia, saccheggio dei corpi,
// omicidi con memoria, ladri in città, cacciatori rossi.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot, clearing } from './helpers.js';
import { BALANCE, tune } from '../public/shared/balance.js';
import { MOBS } from '../public/shared/mobs.js';

const X = 400,
  Y = 300,
  field = (cfg) => {
    const w = makeWorld(cfg);
    w.quiet();
    clearing(w, X, Y, 40);
    return w;
  };
const rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));

// --- 1. Il ritmo della caccia ------------------------------------------------------------------------------------
// secondi medi per abbattere una creatura con le formule e la tabella armi dell'epoca
function classic([lo, hi, spd], v, T) {
  const PART = [
      [0.07, 0.07],
      [0.14, 0.07],
      [0.28, 0.14],
      [0.43, 0.15],
      [0.65, 0.22],
      [1, 0.35],
    ],
    N = 1500;
  let sum = 0;
  for (let i = 0; i < N; i++) {
    let hp = (T.hits[0] + T.hits[1]) / 2;
    while (hp > 0) {
      sum += 15000 / Math.floor((v + 100) * spd);
      if (Math.random() >= (v + 50) / ((T.sk.wrestling + 50) * 2)) continue;
      let d = rnd(lo, hi);
      d += d * ((v - 50) / 100);
      d += d * (v / 250);
      const r = Math.random(),
        q = T.va * PART.find((p) => r < p[0])[1];
      hp -= Math.max(1, Math.floor(d) - rnd(Math.floor(q / 2), Math.floor(q)));
    }
  }
  return sum / N;
}
function mine(w, b, weapon, v, tp, n = 40) {
  const m = b.m;
  let sum = 0;
  for (let i = 0; i < n; i++) {
    for (const l of ['rh', 'lh']) if (w.eq(m, l)) w.del(w.eq(m, l));
    Object.assign(m, { str: v, dex: v, int: 25, slock: { str: 2, dex: 2, int: 2 } });
    for (const k in m.skills) m.skills[k] = 0;
    for (const k of ['swords', 'tactics', 'anatomy']) {
      m.skills[k] = v;
      m.locks[k] = 2;
    }
    w.recalc(m);
    w.equip(m, w.item(weapon), true);
    b.at(X, Y);
    const o = w.spawnMob(tp, X + 1, Y);
    b.send({ t: 'atk', id: o.id });
    const t0 = w.now;
    while (!o.dead && !o.gone && w.now - t0 < 400000) {
      o.nextThink = Infinity;
      m.hits = m.maxHits;
      m.stam = m.maxStam;
      w.run(50);
    }
    sum += w.now - t0;
    for (const c of [...w.itemsNear(X, Y, 5)]) w.del(c);
  }
  return sum / n / 1000;
}
test('contro le creature comuni uno scontro dura quanto nell’originale, entro un terzo', () => {
  const w = field(),
    b = new Bot(w, 'Cacciatore');
  for (const [weapon, T2A] of [
    ['katana', [5, 26, 58]],
    ['halberd', [5, 49, 25]],
  ])
    for (const [v, tp] of [
      [50, 'orc'],
      [100, 'ogre'],
      [100, 'dragon'],
    ]) {
      const a = classic(T2A, v, MOBS[tp]),
        c = mine(w, b, weapon, v, tp, tp === 'dragon' ? 12 : 40);
      assert.ok(
        c > a * 0.67 && c < a * 1.33,
        `${weapon} ${v} contro ${tp}: ${a.toFixed(1)} s allora, ${c.toFixed(1)} adesso`,
      );
    }
  assert.deepEqual(w.errors, []);
});
test('capi, simulacri e infestazioni reggono come prima; fra giocatori il danno resta la metà', () => {
  const w = field(),
    b = new Bot(w, 'Metro');
  assert.equal(w.temper(b.m, true), 2);
  for (const o of [{ boss: 1 }, { op: 1 }, { sw: 'x' }, { turf: 'x' }, { holo: 1 }]) {
    assert.equal(w.temper(o, false), 1.65);
    assert.equal(w.temper(o, true), 1.85);
  }
  assert.ok(w.temper({}, false) < 1.2);
});
test('i numeri stanno nella configurazione, e il server ne cambia uno senza toccare gli altri', () => {
  const w = field({ balance: { hunt: { credits: [0, [1, 1], [2, 2], [3, 3], [4, 4], [5, 5], [6, 6]] } } }),
    c = w.item('corpse', {});
  w.fillLoot({ tp: 'dragon' }, c);
  const cr = [...c.items].map((i) => w.items.get(i)).find((i) => i.t === 'credit');
  assert.equal(cr.n, 6);
  assert.equal(w.bal.hunt.one, BALANCE.hunt.one);
  assert.deepEqual(tune(null), BALANCE);
  assert.notEqual(BALANCE.hunt.credits[6][1], 6);
});
test('«Prendi tutto» dice quanti crediti si sono presi', () => {
  const w = field(),
    b = new Bot(w, 'Contabile'),
    c = w.item('corpse', {});
  b.at(X, Y);
  w.putIn(w.item('credit', { n: 72 }), c);
  w.putIn(w.item('gem', { n: 1 }), c);
  w.ground(c, X, Y);
  w.lootAll(b.m, c.id, b.s);
  w.flush(b.s);
  assert.ok(b.said(/Prendi un oggetto e 72 crediti/));
});
