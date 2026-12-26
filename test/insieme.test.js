// Due persone insieme in due browser veri, una al computer e una al telefono: contatti, messaggi, sfida in arena, mercato, antenna.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Server, wait } from './server-kit.js';
import { browser, Player } from './browser-kit.js';

test('due giocatori si scrivono, si sfidano, comprano all’asta e trovano un’antenna', async (t) => {
  const b = await browser(t);
  if (!b) return;
  const srv = await new Server().start();
  let A, B;
  // riquadri che si vedono insieme non devono coprirsi
  const clash = (q) =>
    q.see(() => {
      const L = [...document.querySelectorAll('.stat, .radbox, .buffs, .swbox.on, .chat, .bottom')]
          .map((e) => [e.className, e.getBoundingClientRect()])
          .filter(([, r]) => r.width && r.height),
        out = [];
      for (let i = 0; i < L.length; i++)
        for (let j = i + 1; j < L.length; j++) {
          const [a, r] = L[i],
            [c, s] = L[j];
          if (r.left < s.right - 1 && s.left < r.right - 1 && r.top < s.bottom - 1 && s.top < r.bottom - 1)
            out.push(`${a} × ${c}`);
        }
      return out;
    });
  try {
    A = await Player.open(b, srv.port);
    await A.join('primo', 'Samurai', 'Alfa Uno');
    B = await Player.open(b, srv.port, { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    await B.join('secondo', 'Pistolero', 'Beta Due');
    for (const q of [A, B]) await q.see((g) => g.send({ t: 'guide', a: 'skip' }));

    // --- contatti e messaggi
    await A.p.keyboard.press('BracketLeft');
    await A.p.locator('.wgump .gr', { hasText: 'Beta Due' }).getByRole('button', { name: 'Scrivi' }).click();
    await A.p.waitForFunction(() => document.querySelector('.chatin').value === '/m Beta Due ');
    await A.p.keyboard.type('ci sei?');
    await A.p.keyboard.press('Enter');
    await B.p.locator('.log .pm', { hasText: 'Alfa Uno ti scrive: ci sei?' }).tap();
    assert.equal(await B.p.locator('.chatin').inputValue(), '/m Alfa Uno ');
    await B.p.locator('.chatin').fill('');
    await B.p.locator('.chatin').press('Enter');

    // --- mercato: chi è al telefono compra subito all'asta
    await A.say('[add katana');
    await A.p.keyboard.press('KeyI');
    await A.p.locator('.cont .it').first().waitFor();
    const term = await A.see((g) => {
      const c = g.map.gates[0];
      return [c.x - 6, c.y - 13];
    });
    await A.go(...term);
    await A.say('[porta Beta Due');
    await B.until((g, p) => Math.abs(g.me.x - p[0]) < 6 && Math.abs(g.me.y - p[1]) < 6, term);
    const open = (q, k) => q.see((g, k) => g.use([...g.items.values()].find((i) => i.i === k).id), k);
    await A.until((g) => [...g.items.values()].some((i) => i.i === 'markterm'));
    await open(A, 'markterm');
    await A.p.getByRole('tab', { name: 'Le mie' }).click();
    await A.p.getByRole('button', { name: 'Metti all’asta' }).click();
    await A.until((g) => g.tgt);
    await A.see((g) => {
      for (const c of g.ui.conts.values())
        for (const [id, i] of c.items) if (i.i === 'katana') return g.answer({ it: id });
    });
    const f = A.p.locator('.wgump input');
    await f.nth(1).waitFor();
    await f.nth(0).fill('100');
    await f.nth(1).fill('250');
    await A.p.getByRole('button', { name: 'Apri l’asta' }).click();
    await A.p.locator('.wgump .gr', { hasText: 'monokatana' }).waitFor();
    await open(B, 'markterm');
    await B.p.locator('.wgump input').first().fill('katana');
    await B.p.getByRole('button', { name: 'Cerca', exact: true }).tap();
    await B.p.getByRole('button', { name: 'Apri' }).tap();
    await B.p.getByRole('button', { name: 'Prendi subito a 250' }).tap();
    await A.p.locator('.log p', { hasText: 'venduto a Beta Due per 250 crediti' }).waitFor();
    assert.ok(await B.see((g) => g.st.cr <= 750));

    // --- sfida: si va in arena, si combatte, si torna
    for (const q of [A, B]) await q.see((g) => [...g.ui.wins.keys()].forEach((k) => g.ui.close(k)));
    const from = await B.see((g) => [g.me.x, g.me.y]);
    await A.say('/sfida Beta Due 50');
    await B.p.getByRole('button', { name: 'Accetta' }).tap();
    await B.p.locator('.dubox.on').waitFor();
    await B.p.waitForFunction(() => /\d:\d\d/.test(document.querySelector('.dubox strong')?.textContent || ''));
    await wait(1500);
    for (const q of [A, B]) assert.deepEqual(await clash(q), [], 'tabellone');
    await A.say('[tutte 100');
    for (let i = 0; i < 60 && (await A.see((g) => g.ui.duEl.classList.contains('on'))); i++) {
      if (!(await A.see((g) => g.combat))) await A.p.keyboard.press('Space');
      await wait(700);
    }
    await B.p
      .locator('.dubox.on')
      .waitFor({ state: 'detached' })
      .catch(() => {});
    await B.until((g) => !g.ui.duEl.classList.contains('on'));
    assert.deepEqual(await B.see((g) => [g.me.x, g.me.y]), from, 'si torna dov’eri');
    assert.equal(await B.see((g) => g.st.dead), 0);

    // --- antenna: sulla mappa ci sono tutte, e da vicino compare il riquadro
    assert.equal(await A.see((g) => g.turfs.length), 6);
    await A.say('[gm');
    await A.go(...(await A.see((g) => [g.turfs[0][0] + 4, g.turfs[0][1] + 4])));
    await A.p.locator('.tfbox.on').waitFor();
    await A.say('[porta Beta Due');
    await B.p.locator('.tfbox.on').waitFor();
    await wait(1200);
    for (const q of [A, B]) assert.deepEqual(await clash(q), [], 'antenna');
    // il telefono in ogni formato, anche di traverso
    for (const [width, height] of [
      [320, 568],
      [360, 740],
      [844, 390],
      [740, 360],
    ]) {
      await B.p.setViewportSize({ width, height });
      await wait(400);
      assert.deepEqual(await clash(B), [], `antenna, ${width}×${height}`);
    }
    for (const q of [A, B]) assert.deepEqual(q.errs, []);
  } catch (e) {
    for (const q of [A, B]) if (q) await q.report(t);
    throw e;
  } finally {
    await b.close();
    srv.clean();
  }
});
