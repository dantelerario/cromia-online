// Avvicinamento al bersaglio, provato con la mappa vera e senza browser: strada, porte, portata, bersagli irraggiungibili.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHASE } from '../public/js/chase.js';
import { genWorld, S } from '../public/shared/map.js';
import { DX, DY, cheb } from '../public/shared/const.js';

const map = genWorld().view(),
  X = 400,
  Y = 300;
for (let y = -20; y <= 20; y++)
  for (let x = -20; x <= 20; x++) {
    map.setS(X + x, Y + y, 0);
    map.setG(X + x, Y + y, 6);
  }
// un muro lungo undici caselle fra chi attacca e il bersaglio
for (let y = -5; y <= 5; y++) map.setS(X + 3, Y + y, S.wall);
const game = (q = [], o = {}) => ({
  ...CHASE,
  map,
  me: { x: X, y: Y, f: 0, q },
  st: { war: 1 },
  skills: {},
  items: new Map(),
  mobs: new Map(),
  opt: { approach: true, autodoor: true },
  log: [],
  sys(x) {
    this.log.push(x);
  },
  sfx() {},
  vehTile: () => false,
  ...o,
});
const foe = (g, x, y) => g.mobs.set(7, { id: 7, n: 'un cablato', x, y, b: { r: 'wired' } }).get(7);
// segue i passi proposti e controlla che ognuno sia lecito
const follow = (g, max = 60) => {
  let n = 0;
  for (let t = 0; n < max && g.chase; t += 200) {
    const w = g.chaseWish(t);
    if (!w) {
      if (g.inReach(g.mobs.get(7))) break;
      continue;
    }
    const x = g.me.x + DX[w.d],
      y = g.me.y + DY[w.d],
      door = [...g.items.values()].find((i) => i.i === 'door' && !i.o && i.x === x && i.y === y);
    if (door) {
      door.o = 1;
      g.chP = null;
      continue;
    }
    assert.ok(!map.blocked(x, y), `passo dentro un ostacolo in ${x},${y}`);
    if (w.d & 1) assert.ok(!map.blocked(x, g.me.y) && !map.blocked(g.me.x, y), 'spigolo tagliato');
    g.me.x = x;
    g.me.y = y;
    g.chased(w.d);
    n++;
  }
  return n;
};

test('chi attacca da lontano arriva accanto al bersaglio aggirando il muro', () => {
  const g = game([['rh', 'cutlass']]);
  foe(g, X + 6, Y);
  g.engage(7);
  const n = follow(g);
  assert.ok(g.inReach(g.mobs.get(7)), 'è a tiro');
  assert.ok(n >= 8 && n <= 16, `${n} passi`);
  // il bersaglio scappa: lo insegue
  g.mobs.get(7).x += 5;
  assert.ok(follow(g) >= 4);
  assert.ok(g.inReach(g.mobs.get(7)));
});
test('con un’arma da fuoco ci si ferma appena si ha la linea di tiro', () => {
  const g = game([['rh', 'pistol']]);
  foe(g, X + 6, Y);
  g.engage(7);
  follow(g);
  assert.ok(g.inReach(g.mobs.get(7)));
  assert.ok(cheb(g.me.x, g.me.y, X + 6, Y) > 2, 'non serve andargli addosso');
});
test('una porta chiusa si apre passando dritti, quella di una casa altrui no', () => {
  const door = (hs) => {
    const g = game([['rh', 'cutlass']]);
    // una stanza chiusa attorno al bersaglio, con una porta sola
    for (let y = -2; y <= 2; y++)
      for (let x = -2; x <= 2; x++) if (Math.max(Math.abs(x), Math.abs(y)) === 2) map.setS(X - 8 + x, Y + y, S.wall);
    map.setS(X - 6, Y, 0);
    g.items.set(1, { id: 1, i: 'door', x: X - 6, y: Y, o: 0, hs });
    foe(g, X - 9, Y);
    g.engage(7);
    return g;
  };
  const g = door();
  assert.ok(follow(g) > 4 && g.items.get(1).o && g.inReach(g.mobs.get(7)));
  const k = door(5);
  follow(k);
  assert.equal(k.chase, 0);
  assert.match(k.log[0], /Non riesci a raggiungere un cablato/);
});
test('opzione spenta, programmi e pace: nessun passo da soli', () => {
  const off = game([['rh', 'cutlass']], { opt: { approach: false } });
  foe(off, X + 2, Y + 6);
  off.engage(7);
  assert.equal(off.chase, 0);
  assert.match(off.log[0], /fuori portata/);
  const net = game([], { skills: { hacking: [50] } });
  foe(net, X + 2, Y + 6);
  net.engage(7);
  assert.equal(net.chase, 0, 'chi lancia programmi tiene le distanze');
  const p = game([['rh', 'cutlass']]);
  foe(p, X + 2, Y + 6);
  p.engage(7);
  p.st.war = 0;
  assert.equal(p.chaseWish(0), null);
  assert.equal(p.chase, 0);
});
