// Il gioco vero in un browser vero: ingresso, movimento, primi passi, attacco, bottino, negozio, linea che cade e torna.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Server, Bridge, Client, wait } from './server-kit.js';
import { browser, Player } from './browser-kit.js';

test('nel browser si entra, ci si muove, si combatte, si compra e si rientra dopo una caduta', async (t) => {
  const b = await browser(t);
  if (!b) return;
  const srv = await new Server().start(),
    net = new Bridge(srv.port),
    q = await Player.open(b, net.port),
    p = q.p;
  try {
    await q.join('primo', 'Samurai', 'Alfa');

    // --- movimento: da tastiera, e il server è d'accordo con quello che si vede
    const a = await q.see((g) => [g.me.x, g.me.y]);
    await p.keyboard.down('KeyS');
    await q.until((g, a) => Math.max(Math.abs(g.me.x - a[0]), Math.abs(g.me.y - a[1])) >= 3, a);
    await p.keyboard.up('KeyS');
    await q.until((g) => g.pend === 0);

    // --- primi passi: una scheda sola, barra già pronta, niente trama finché non si finisce
    assert.ok(await q.see((g) => g.ui.hotD.filter(Boolean).length >= 3 && !g.story));
    assert.equal(await p.locator('.guide').count(), 1);
    await q.say('[gm');
    await q.go(...(await q.see((g) => g.guide.to)));
    await q.until((g) => g.guide.i === 2 && g.guide.to);

    // --- attacco da otto caselle: Spazio sceglie il più vicino, il personaggio si avvicina e colpisce da solo
    const [gx, gy] = await q.see((g) => g.guide.to);
    await q.go(gx, gy - 8);
    await q.say('[gm');
    await q.until((g) => [...g.mobs.values()].some((m) => m.tp === 'mongbat'));
    for (let i = 0; i < 40 && (await q.see((g) => g.guide?.i)) === 2; i++) {
      if (!(await q.see((g) => g.combat && g.mobs.has(g.combat)))) await p.keyboard.press('Space');
      await wait(700);
    }
    await q.until((g) => g.guide?.i === 3);
    if (await q.see((g) => g.st.war)) await p.keyboard.press('Tab');
    await q.until((g) => !g.st.war && !g.chase);

    // --- bottino: V sui resti, Z per prendere tutto; finiti i primi passi arriva la proposta del giro, senza freccia né trama
    const cr0 = await q.see((g) => g.st.cr);
    await q.until((g) => [...g.items.values()].some((i) => i.i === 'corpse' && /vespa/.test(i.nm)));
    await q.go(
      ...(await q.see((g) => {
        const c = [...g.items.values()].find((i) => i.i === 'corpse' && /vespa/.test(i.nm));
        return [c.x, c.y];
      })),
    );
    for (let i = 0; i < 6 && !(await p.locator('.c-corpse').count()); i++) {
      await p.keyboard.press('KeyV');
      await wait(900);
    }
    await p.keyboard.press('KeyZ');
    await q.until((g, cr) => g.st.cr > cr && g.guide?.k === 'ask', cr0);
    await q.go(...a);
    assert.deepEqual(await p.locator('.guide button').allTextContents(), ['Andiamo', 'Più tardi']);
    assert.ok(await q.see((g) => !g.goals().length && !g.story));
    await p.getByRole('button', { name: 'Andiamo' }).click();
    await q.until((g) => g.guide?.k === 'tour' && g.guide.i === 1);
    await p.keyboard.press('KeyI');
    await q.until((g) => g.guide.have === 1);

    // --- negozio: si va dal mercante, si compra, i crediti calano
    await q.say('[gm');
    assert.ok(await q.shop(), 'nessun mercante apre il negozio');
    const cr = await q.see((g) => g.st.cr);
    await p.locator('.shopl .gr').first().getByRole('button', { name: '+', exact: true }).click();
    await p.locator('.shopf .pri').click();
    await q.until((g, cr) => g.st.cr < cr, cr);

    // --- la linea si pianta: avviso, rientro da soli sullo stesso personaggio
    const was = await q.see((g) => [g.meId, g.me.x, g.me.y]),
      t0 = Date.now();
    net.freeze();
    await p.getByText('Connessione persa, riprovo…').waitFor();
    const late = Date.now() - t0;
    assert.ok(late > 6000 && late < 12000, `avviso dopo ${late} ms`);
    net.thaw();
    await p.locator('.lost').waitFor({ state: 'detached' });
    await q.until((g) => g.me && g.st);
    assert.deepEqual(await q.see((g) => [g.meId, g.me.x, g.me.y]), was);
    // il giro riprende da dov'era, poi si chiude da un pulsante
    await q.until((g) => g.guide?.i === 1 && g.guide.have === 1);
    assert.equal(await p.locator('.guide').count(), 1);
    await wait(400);
    await p.getByRole('button', { name: 'Salta il giro' }).click();
    await q.until((g) => !g.guide);
    await p.locator('.guide').waitFor({ state: 'detached' });
    const c = new Client(srv);
    await c.join('secondo', 'Beta');
    await p.keyboard.down('KeyW');
    await q.until((g, a) => g.me.x !== a[1] || g.me.y !== a[2], was);
    await p.keyboard.up('KeyW');
    assert.deepEqual(q.errs, []);
  } catch (e) {
    await q.report(t);
    throw e;
  } finally {
    await b.close();
    net.close();
    srv.clean();
  }
});

test('da soli i progressi restano anche se si chiude o si ricarica la pagina subito dopo averli fatti', async (t) => {
  const b = await browser(t);
  if (!b) return;
  const srv = new Server();
  try {
    await srv.start();
    const cx = await b.newContext({ locale: 'it-IT', viewport: { width: 1280, height: 720 } }),
      enter = async (p) => {
        await p.goto(`http://localhost:${srv.port}/`);
        await p.getByRole('button', { name: 'Entra a Cromia' }).click();
      };
    let p = await cx.newPage();
    await enter(p);
    await p.getByRole('button', { name: 'Samurai', exact: true }).click();
    await p.getByPlaceholder('Nome').fill('Sola');
    await p.getByRole('button', { name: 'Comincia' }).click();
    for (const how of ['ricaricata', 'chiusa']) {
      await p.waitForSelector('.log');
      await wait(1500);
      if (how === 'chiusa') {
        await p.close();
        p = await cx.newPage();
      }
      await enter(p);
      await p.getByRole('button', { name: 'Gioca', exact: true }).click(); // il personaggio c'è ancora
    }
    await p.waitForSelector('.log');
  } finally {
    await b.close();
    srv.clean();
  }
});
