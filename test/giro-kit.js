// Come si fa il giro della città nelle prove: si cammina davvero fino alla freccia e si mandano i messaggi che manderebbe il client.
import assert from 'node:assert/strict';
import { cheb, DX, DY } from '../public/shared/const.js';

export const card = (b) => {
  b.w.run(600);
  return b.last('guide');
};
export const here = (b) => b.m.gd?.ord?.[b.m.gd.i];
export const see = (b, ...L) => L.forEach((k) => b.send({ t: 'guide', a: 'see', k }));
export const vendor = (b, vt) =>
  [...b.w.mobsNear(b.m.x, b.m.y, 6)]
    .filter((o) => o.vt === vt)
    .sort((a, c) => cheb(a.x, a.y, b.m.x, b.m.y) - cheb(c.x, c.y, b.m.x, b.m.y))[0];
// cammina davvero fino al posto segnato, porte comprese, e restituisce i passi fatti
export const walk = (b, [x, y], near = 3) => {
  const { m, w } = b;
  let p = null;
  // se qualcuno sbarra il passaggio si aspetta che si sposti
  for (let i = 0; i < 20 && !(p = w.findPath({ x: m.x, y: m.y, human: 1 }, x, y, near, 60000)); i++) w.run(1500);
  assert.ok(p, `nessuna strada da ${m.x},${m.y} a ${x},${y}`);
  let [a, c] = [m.x, m.y];
  for (const d of p) {
    a += DX[d];
    c += DY[d];
  }
  b.at(a, c);
  return p.length;
};
// come si chiude ogni tappa, con i messaggi che manderebbe il client
export const DO = {
  own: (b) => see(b, 'pack', 'paper'),
  bank(b) {
    b.send({ t: 'use', id: vendor(b, 'banker').id });
    b.gump('bank');
  },
  heal: (b) => b.send({ t: 'use', id: vendor(b, 'healer').id }),
  shop(b) {
    b.send({ t: 'use', id: vendor(b, 'provision').id });
    b.gump('buy');
    assert.equal(b.last('shop').m, 'buy');
    see(b, 'shop');
  },
  bounty(b) {
    const [x, y] = b.m.gd.to;
    b.send({ t: 'static', x, y });
  },
  books: (b) => see(b, 'skills', 'map', 'diary'),
  list(b) {
    b.send({ t: 'guide', a: 'list' });
    assert.equal(b.gump('').key, 'todo');
  },
};
// una tappa intera: si va sul posto se c'è una freccia, si fa la cosa, si aspetta quella dopo
export const stop = (b) => {
  const k = here(b),
    g = card(b);
  let n = 0;
  if (g.to) n = walk(b, g.to, k === 'bounty' ? 1 : 3);
  DO[k](b);
  b.w.run(3000);
  assert.notEqual(here(b), k, `${k}: la tappa non si chiude`);
  return n;
};
