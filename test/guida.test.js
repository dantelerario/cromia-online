// I mezzi nel gioco vero: un'auto comprata a Cromia che parte e fa strada, e un furgone che non nasconde chi gli sta dietro.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Server, wait } from './server-kit.js';
import { browser, Player } from './browser-kit.js';

const play = async (t, run) => {
  const b = await browser(t);
  if (!b) return;
  const srv = await new Server().start();
  try {
    const A = await Player.open(b, srv.port);
    await A.join('primo', 'Samurai', 'Nyx Prova');
    await A.see((g) => g.send({ t: 'guide', a: 'skip' }));
    await A.say('[gm');
    await run(A, A.p);
    assert.deepEqual(A.errs, []);
  } finally {
    await b.close();
    srv.clean();
  }
};

test('l’auto comprata in città parte e fa strada tenendo ferma una direzione', (t) =>
  play(t, async (A, p) => {
    await A.say('[stat 100 100 100');
    const [x, y] = await A.see((g) => {
      const d = g.map.npcs.find((d) => d.v === 'garage' && d.city === 0);
      return [d.x, d.y];
    });
    await A.go(x, y + 1);
    await A.say('[add credit 60000');
    await A.until((g) => [...g.mobs.values()].some((m) => /concessionari/.test(m.ti || '')));
    await A.see((g) => g.use([...g.mobs.values()].find((m) => /concessionari/.test(m.ti || '')).id));
    await p.getByRole('button', { name: 'Vedi il listino' }).click();
    await p.locator('.wgump .gr', { hasText: 'Trottola' }).getByRole('button', { name: 'Guarda' }).click();
    await p.getByRole('button', { name: 'Compra', exact: true }).click();
    await A.until((g) => g.vehs?.some((v) => g.mobs.get(v[0])));
    await A.see((g) => [...g.ui.wins.keys()].forEach((k) => g.ui.close(k, true)));
    const car = await A.see((g) => {
        const m = g.vehs.map((v) => g.mobs.get(v[0])).find(Boolean);
        return [m.x, m.y, m.id];
      }),
      pos = () => A.see((g) => [g.me.x, g.me.y]);
    await A.go(car[0], car[1] + 2);
    await A.say('[gm');
    await wait(600);
    await A.see((g, id) => g.send({ t: 'use', id }), car[2]);
    await p.getByRole('button', { name: /guida/ }).first().click();
    await A.until((g) => g.st.vh);
    // le strade vanno in diagonale sullo schermo: servono due tasti insieme
    let far = 0;
    for (const K of [
      ['KeyD', 'KeyS'],
      ['KeyA', 'KeyW'],
      ['KeyA', 'KeyS'],
      ['KeyD', 'KeyW'],
    ]) {
      const a = await pos();
      for (const k of K) await p.keyboard.down(k);
      await wait(6000);
      const z = await pos();
      for (const k of K) await p.keyboard.up(k);
      await wait(700);
      far = Math.max(far, Math.hypot(z[0] - a[0], z[1] - a[1]));
      t.diagnostic(`${K}: ${a} → ${z}`);
      if (far > 30) break;
    }
    assert.ok(far > 30, `al massimo ${far.toFixed(0)} caselle`);
  }));

test('un furgone davanti al personaggio diventa trasparente, e torna pieno appena ci si sposta', (t) =>
  play(t, async (A) => {
    await A.go(1790, 1174);
    await A.say('[spawn mulo');
    // il più vicino: gli altri sono in mostra dal concessionario
    const van = () =>
        A.see((g) => {
          const L = [...g.mobs.values()].filter((m) => m.b.r === 'veh' && m.b.v === 'mulo'),
            far = (m) => Math.max(Math.abs(m.x - 1790), Math.abs(m.y - 1174)),
            m = L.sort((a, b) => far(a) - far(b))[0];
          return m && far(m) < 7 && [m.x, m.y, m.id];
        }),
      alpha = (id) => A.see((g, id) => g.r.fades?.['m' + id] ?? 1, id);
    let v;
    for (let i = 0; i < 60 && !(v = await van()); i++) await wait(100);
    assert.ok(v, 'furgone creato');
    await A.say(`[vai ${v[0] - 1} ${v[1] - 2}`);
    await wait(2500);
    assert.ok((await alpha(v[2])) < 0.5, 'dietro');
    await A.say(`[vai ${v[0] + 2} ${v[1] + 3}`);
    await wait(2500);
    assert.equal(await alpha(v[2]), 1, 'davanti');
  }));
