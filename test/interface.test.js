// L'interfaccia in un browser vero: telefono dritto e sdraiato, negozi con il confronto, finestre che si fanno da parte, tasti cambiati.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld } from './helpers.js';
import { Server, wait } from './server-kit.js';
import { browser, Player } from './browser-kit.js';

const PHONES = [
  [390, 844],
  [844, 390],
  [360, 740],
  [667, 375],
];
const phone = ([width, height]) => ({
  viewport: { width, height },
  hasTouch: true,
  isMobile: true,
  deviceScaleFactor: 2,
});

// che cosa è troppo piccolo per un dito, che cosa finisce sopra qualcos'altro o fuori dallo schermo
const layout = (q) =>
  q.see(() => {
    const seen = (e) => {
        const r = e.getBoundingClientRect(),
          c = getComputedStyle(e);
        return r.width > 0 && r.height > 0 && c.visibility !== 'hidden' && +c.opacity > 0.05;
      },
      name = (e) => e.textContent.trim().slice(0, 14) || e.className,
      out = [];
    for (const e of [...document.querySelectorAll('#ui button, #ui input:not([type=checkbox], [type=range])')].filter(
      seen,
    )) {
      const r = e.getBoundingClientRect();
      if (r.width < 39.5 || r.height < 39.5) out.push(`${name(e)}: ${Math.round(r.width)}×${Math.round(r.height)}`);
    }
    const S = [
        '.stat',
        '.radar',
        '.reg',
        '.chat',
        '.slot',
        '.warbtn',
        '.buffs',
        '.guide',
        '.jobbox',
        '.mbtn',
        '.pad button',
        '.mv',
      ],
      H = S.flatMap((k) =>
        [...document.querySelectorAll(k)]
          .filter((e) => seen(e) && (e.tagName === 'CANVAS' || k === '.slot' || e.childNodes.length))
          .map((e) => [k === '.slot' ? k : `${k} ${name(e)}`, e.getBoundingClientRect()]),
      );
    H.forEach(([a, r], i) => {
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1) out.push(`fuori: ${a}`);
      for (const [b, s] of H.slice(i + 1))
        if (
          Math.min(r.right, s.right) - Math.max(r.left, s.left) > 1 &&
          Math.min(r.bottom, s.bottom) - Math.max(r.top, s.top) > 1
        )
          out.push(`${a} sopra ${b}`);
    });
    return out;
  });
const small = (x) => /\d×\d/.test(x);
// le finestre aperte stanno nello schermo e lasciano libero il personaggio, che è al centro
const clear = (q) =>
  q.see((g) => {
    const x = innerWidth / 2,
      y = innerHeight / 2;
    return [...g.ui.wins.values()].flatMap((w) => {
      const r = w.el.getBoundingClientRect(),
        out = [];
      if (r.left < -1 || r.top < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1)
        out.push(`${w.key}: fuori`);
      if (r.left < x + 20 && r.right > x - 20 && r.top < y + 20 && r.bottom > y - 60) out.push(`${w.key}: copre`);
      return out;
    });
  });
const shut = (q) =>
  q.see((g) => {
    for (const k of [...g.ui.wins.keys()]) g.ui.close(k);
  });

test('telefono: pulsanti da dito, niente sovrapposizioni, negozio usabile in ogni formato', async (t) => {
  const b = await browser(t);
  if (!b) return;
  const srv = await new Server().start(),
    q = await Player.open(b, srv.port, phone(PHONES[0])),
    p = q.p;
  try {
    await q.join('primo', 'Samurai', 'Alfa');
    for (const f of PHONES) {
      await p.setViewportSize(phone(f).viewport);
      await wait(500);
      assert.deepEqual(await layout(q), [], `${f}: con la guida aperta`);
      await p.locator('.mbtn').tap();
      assert.equal(await p.locator('.dockbar.open button:visible').count(), 8);
      assert.deepEqual((await layout(q)).filter(small), [], `${f}: menu`);
      await p.locator('.mbtn').tap();
    }
    await p.getByRole('button', { name: 'Salta la guida' }).tap();
    await p.locator('.guide').waitFor({ state: 'detached' });
    await q.say('[gm');
    for (const f of PHONES) {
      await shut(q);
      await p.setViewportSize(phone(f).viewport);
      await wait(400);
      assert.deepEqual(await layout(q), [], `${f}: senza guida`);
      assert.ok(await q.shop(), `${f}: nessun mercante apre il negozio`);
      assert.deepEqual(await clear(q), [], `${f}: negozio`);
      assert.deepEqual((await layout(q)).filter(small), [], `${f}: negozio`);
      const pay = await p.locator('.shopf .pri').boundingBox();
      assert.ok(pay.y + pay.height <= f[1] && pay.height >= 39.5, `${f}: il pulsante Compra non si vede`);
      const cr = await q.see((g) => g.st.cr);
      await p.locator('.shopl .gr').first().getByRole('button', { name: '+', exact: true }).tap();
      await p.locator('.shopf .pri').tap();
      await q.until((g, cr) => g.st.cr < cr, cr);
    }
    // con un bersaglio da scegliere i pulsanti cambiano mestiere
    await q.see((g) => g.send({ t: 'usetype', i: 'medikit' }));
    await p.getByRole('button', { name: 'Su di me' }).waitFor();
    assert.deepEqual(await layout(q), []);
    await p.getByRole('button', { name: 'Annulla' }).tap();
    await p.getByRole('button', { name: 'Attacca' }).waitFor();
    assert.deepEqual(q.errs, []);
  } catch (e) {
    await q.report(t);
    throw e;
  } finally {
    await b.close();
    srv.clean();
  }
});

test('negozio con danno e confronto, finestre che si chiudono da lontano, registro leggibile, tasti cambiati', async (t) => {
  const b = await browser(t);
  if (!b) return;
  const srv = await new Server().start(),
    q = await Player.open(b, srv.port),
    p = q.p;
  try {
    await q.join('primo', 'Samurai', 'Alfa');
    await q.say('[gm');

    // --- l'armiere dice danno, velocità, forza e differenza con quello che si impugna
    const v = [...makeWorld().mobs.values()].find((m) => m.vendor === 'arms' && m.city === 0);
    await q.go(v.x, v.y + 1);
    assert.ok(await q.shop('armiere'), 'l’armiere non risponde');
    const L = await p.locator('.shopl .gl').allInnerTexts();
    assert.ok(L.length > 5, `solo ${L.length} oggetti con le caratteristiche`);
    assert.ok(L.every((x) => /Danno \d+–\d+/.test(x) && /velocità \d+/.test(x)));
    assert.ok(L.some((x) => /▲\d/.test(x)) && L.some((x) => /▼\d/.test(x)), L.join(' | '));
    assert.deepEqual(await clear(q), []);

    // --- si resta in zona e la finestra resta; ci si allontana e si chiude
    const at = await q.see((g) => [g.me.x, g.me.y]);
    await q.go(at[0], at[1] + 3);
    assert.equal(await p.locator('.shopl').count(), 1);
    await q.go(at[0], at[1] + 14);
    await p.locator('.shopl').waitFor({ state: 'detached' });
    assert.deepEqual(await q.see((g) => [...g.ui.wins.keys()]), []);

    // --- ogni riga del registro si legge anche sopra un tetto bianco
    const bad = await q.see((g) => {
      for (const c of ['#ff2e88', '#3a6ea8', '#8a2be2', '#ff4a6a', '#5a5a7a', '#ffd23c']) g.ui.journal(`prova ${c}`, c);
      const lin = (k) => (k <= 0.04045 ? k / 12.92 : ((k + 0.055) / 1.055) ** 2.4),
        lum = (c) => 0.2126 * lin(c[0] / 255) + 0.7152 * lin(c[1] / 255) + 0.0722 * lin(c[2] / 255),
        nums = (c) => c.match(/[\d.]+/g).map(Number);
      return [...document.querySelectorAll('.log p')].flatMap((e) => {
        const s = getComputedStyle(e),
          [r, g, b, a = 1] = nums(s.backgroundColor),
          back = [r, g, b].map((k) => k * a + 255 * (1 - a)),
          k = (lum(nums(s.color)) + 0.05) / (lum(back) + 0.05);
        return k < 4.5 ? [`${e.innerText.slice(0, 30)}: ${k.toFixed(2)}`] : [];
      });
    });
    assert.deepEqual(bad, []);

    // --- un tasto cambiato vale subito, resta dopo un ricarico e si può rimettere com'era
    const has = (k) => q.see((g, k) => g.ui.wins.has(k), k);
    await p.keyboard.press('KeyO');
    await p.locator('.win').getByRole('button', { name: 'Tasti', exact: true }).click();
    await p.locator('[data-key=skills]').click();
    await p.keyboard.press('KeyM');
    await p.getByText('Prima era di «Mappa»').waitFor();
    assert.equal(await p.locator('[data-key=skills]').innerText(), 'M');
    await shut(q);
    await p.keyboard.press('KeyM');
    await q.until((g) => g.ui.wins.size === 1);
    assert.ok(await has('skills'));
    await p.reload();
    await p.locator('input[type=password]').fill('segreta1');
    await p.getByRole('button', { name: 'Collegati' }).click();
    await p.getByRole('button', { name: 'Gioca', exact: true }).click();
    await q.ready();
    await shut(q);
    await p.keyboard.press('KeyM');
    await q.until((g) => g.ui.wins.has('skills'));
    await shut(q);
    await q.see((g) => g.ui.keysWin());
    await p.getByRole('button', { name: 'Ripristina i tasti' }).click();
    assert.equal(await p.locator('[data-key=skills]').innerText(), 'K');
    assert.deepEqual(q.errs, []);
  } catch (e) {
    await q.report(t);
    throw e;
  } finally {
    await b.close();
    srv.clean();
  }
});
