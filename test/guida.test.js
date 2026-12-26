// Il gioco vero, visto da chi gioca: un'auto comprata a Cromia che parte e fa strada, un furgone che non nasconde chi gli sta dietro,
// le frasi che si leggono anche sullo schermo stretto di un telefono.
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
      });
    let v;
    for (let i = 0; i < 60 && !(v = await van()); i++) await wait(100);
    assert.ok(v, 'furgone creato');
    await A.say(`[vai ${v[0] - 1} ${v[1] - 2}`);
    await A.until((g, id) => g.r.fades?.['m' + id]?.a < 0.5, v[2]);
    await A.say(`[vai ${v[0] + 2} ${v[1] + 3}`);
    await A.until((g, id) => g.mobs.has(id) && !g.r.fades?.['m' + id], v[2]);
  }));

test('sul telefono le frasi di chi è vicino al bordo restano dentro lo schermo', (t) =>
  play(t, async (A, p) => {
    await p.setViewportSize({ width: 390, height: 780 });
    await wait(400);
    const L = await A.see((g) => {
      const r = g.r,
        out = [],
        was = r.oc.fillText,
        long = ['Una frase abbastanza lunga da uscire', 'dallo schermo di un telefono'],
        now = performance.now();
      r.oc.fillText = function (s, x, y) {
        if (long.includes(s)) out.push([x - this.measureText(s).width / 2, x + this.measureText(s).width / 2, r.cw, x]);
        return was.call(this, s, x, y);
      };
      // una persona al bordo sinistro, una al destro e una in mezzo
      const m = { ...g.me, say: [{ l: long, c: '#fff', t: now + 9999 }] },
        pos = r.toScreen;
      for (const X of [4, r.cw - 4, r.cw / 2]) {
        g.mobs.set(-1, m);
        r.toScreen = (x, y) => (r.toScreen.on ? [X, 300] : pos.call(r, x, y));
        r.toScreen.on = 1;
        r.overlay(now);
        g.mobs.delete(-1);
      }
      delete r.toScreen;
      delete r.oc.fillText;
      return out;
    });
    assert.equal(L.length, 6);
    for (const [a, b, w] of L) assert.ok(a >= 0 && b <= w, `da ${a.toFixed(0)} a ${b.toFixed(0)} su ${w}`);
    // le due righe di una frase restano allineate fra loro
    for (const i of [0, 2, 4]) assert.equal(L[i][3], L[i + 1][3]);
  }));
