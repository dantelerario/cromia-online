// Il gioco vero in un browser vero: ingresso, movimento, attacco, negozio, linea che cade e torna.
// Usa Chrome o Edge già installati. Se mancano (o manca playwright-core) la prova si salta, tranne nei controlli di GitHub.
import test from 'node:test';
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { Server, Bridge, Client, wait } from './server-kit.js';

const CI = !!process.env.CI;
let why = 'manca playwright-core: npm install';
async function browser() {
  let pw;
  try {
    pw = await import('playwright-core');
  } catch {
    return null;
  }
  const o = { args: ['--mute-audio', ...(CI || process.getuid?.() === 0 ? ['--no-sandbox'] : [])] };
  const ways = [{ channel: 'chrome' }, { channel: 'msedge' }, { channel: 'chromium' }];
  if (process.env.CHROME_PATH) ways.unshift({ executablePath: process.env.CHROME_PATH });
  for (const w of ways)
    try {
      return await pw.chromium.launch({ ...o, ...w });
    } catch (e) {
      why = `nessun browser: ${e.message.split('\n')[0]}`;
    }
  return null;
}

test('nel browser si entra, ci si muove, si combatte, si compra e si rientra dopo una caduta', async (t) => {
  const b = await browser();
  if (!b) {
    if (CI) assert.fail(why);
    return t.skip(why);
  }
  const srv = await new Server().start(),
    net = new Bridge(srv.port),
    errs = [];
  try {
    const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
    p.setDefaultTimeout(30000);
    p.on('pageerror', (e) => errs.push(String(e.stack || e)));
    p.on('console', (m) => m.type() === 'error' && !/WebSocket/.test(m.text()) && errs.push(m.text()));
    // legge lo stato del gioco dalla pagina
    const see = (f, a) => p.evaluate(`(${f})(window.__game, ${JSON.stringify(a ?? null)})`),
      until = (f, a) => p.waitForFunction(`(${f})(window.__game, ${JSON.stringify(a ?? null)})`),
      say = async (x) => {
        await wait(300);
        await p.keyboard.press('Enter');
        await p.keyboard.type(x);
        await p.keyboard.press('Enter');
      };

    // spostamento da amministratore: si aspetta di essere davvero arrivati
    const go = async (x, y) => {
      await say(`[vai ${x} ${y}`);
      await until((g, [x, y]) => Math.max(Math.abs(g.me.x - x), Math.abs(g.me.y - y)) <= 4, [x, y]);
      await wait(400);
    };

    // --- ingresso: l'account nuovo va confermato
    await p.goto(`http://localhost:${net.port}/`);
    await p.locator('input[autocomplete=username]').fill('primo');
    await p.locator('input[type=password]').fill('segreta1');
    await p.getByRole('button', { name: 'Collegati' }).click();
    await p.getByRole('button', { name: 'Crea l’account' }).click();
    await p.getByRole('button', { name: 'Samurai', exact: true }).click();
    await p.getByPlaceholder('Nome').fill('Alfa');
    await p.getByRole('button', { name: 'Comincia' }).click();
    await until((g) => g?.me && g.st && g.items.size > 0);
    await wait(1500);
    await p.keyboard.press('Escape');

    // --- movimento: da tastiera, e il server è d'accordo con quello che si vede
    const a = await see((g) => [g.me.x, g.me.y]);
    await p.keyboard.down('KeyS');
    await until((g, a) => Math.max(Math.abs(g.me.x - a[0]), Math.abs(g.me.y - a[1])) >= 3, a);
    await p.keyboard.up('KeyS');
    await until((g) => g.pend === 0);

    // --- primi passi: una scheda sola, barra già pronta, niente trama finché non si finisce
    assert.ok(await see((g) => g.ui.hotD.filter(Boolean).length >= 3 && !g.story));
    assert.equal(await p.locator('.guide').count(), 1);
    await say('[gm');
    await go(...(await see((g) => g.guide.to)));
    await until((g) => g.guide.i === 2 && g.guide.to);

    // --- attacco da otto caselle: Spazio sceglie il più vicino, il personaggio si avvicina e colpisce da solo
    const [gx, gy] = await see((g) => g.guide.to);
    await go(gx, gy - 8);
    await say('[gm');
    await until((g) => [...g.mobs.values()].some((m) => m.tp === 'mongbat'));
    for (let i = 0; i < 40 && (await see((g) => g.guide?.i)) === 2; i++) {
      if (!(await see((g) => g.combat && g.mobs.has(g.combat)))) await p.keyboard.press('Space');
      await wait(700);
    }
    await until((g) => g.guide?.i === 3);
    if (await see((g) => g.st.war)) await p.keyboard.press('Tab');
    await until((g) => !g.st.war && !g.chase);
    await until((g) => [...g.items.values()].some((i) => i.i === 'corpse' && /vespa/.test(i.nm)));

    // --- bottino: V sui resti, Z per prendere tutto, e la guida finisce
    const cr0 = await see((g) => g.st.cr);
    const [cx, cy] = await see((g) => {
      const c = [...g.items.values()].find((i) => i.i === 'corpse' && /vespa/.test(i.nm));
      return [c.x, c.y];
    });
    await go(cx, cy);
    for (let i = 0; i < 6 && !(await p.locator('.c-corpse').count()); i++) {
      await p.keyboard.press('KeyV');
      await wait(900);
    }
    await p.keyboard.press('KeyZ');
    await until((g, cr) => g.st.cr > cr && !g.guide, cr0);
    await go(...a);

    // --- negozio: si va dal mercante, si compra, i crediti calano
    await until((g) => [...g.mobs.values()].some((m) => m.f & 256));
    await say('[gm');
    const shop = async () => {
      for (const [id, x, y] of await see((g) =>
        [...g.mobs.values()].filter((m) => m.f & 256 && m.b.r === 'human').map((m) => [m.id, m.x, m.y]),
      )) {
        await go(x, y + 1);
        await see((g, id) => g.use(id), id);
        const buy = p.locator('.win button', { hasText: /^Compra$/ }).first();
        try {
          await buy.waitFor({ timeout: 2500 });
        } catch {
          await p.keyboard.press('Escape');
          continue;
        }
        await buy.click();
        await p.locator('.shopl .gr').first().waitFor();
        return true;
      }
      return false;
    };
    assert.ok(await shop(), 'nessun mercante apre il negozio');
    const cr = await see((g) => g.st.cr);
    await p.locator('.shopl .gr').first().getByRole('button', { name: '+', exact: true }).click();
    await p.locator('.shopf .pri').click();
    await until((g, cr) => g.st.cr < cr, cr);

    // --- la linea si pianta: avviso, rientro da soli sullo stesso personaggio
    const was = await see((g) => [g.meId, g.me.x, g.me.y]),
      t0 = Date.now();
    net.freeze();
    await p.getByText('Connessione persa, riprovo…').waitFor();
    const late = Date.now() - t0;
    assert.ok(late > 6000 && late < 12000, `avviso dopo ${late} ms`);
    net.thaw();
    await p.locator('.lost').waitFor({ state: 'detached' });
    await until((g) => g.me && g.st);
    assert.deepEqual(await see((g) => [g.meId, g.me.x, g.me.y]), was);
    const c = new Client(srv);
    await c.join('secondo', 'Beta');
    await p.keyboard.down('KeyW');
    await until((g, a) => g.me.x !== a[1] || g.me.y !== a[2], was);
    await p.keyboard.up('KeyW');
    assert.deepEqual(errs, []);
  } catch (e) {
    // che cosa si vedeva quando è andata male
    const p = b.contexts()[0]?.pages()[0],
      f = path.join(os.tmpdir(), 'cromia-prova-browser.png');
    await p?.screenshot({ path: f }).catch(() => {});
    t.diagnostic(`schermata: ${f}`);
    t.diagnostic(
      `registro: ${await p?.evaluate(() => document.querySelector('.log')?.innerText.slice(-600)).catch(() => '')}`,
    );
    t.diagnostic(`errori: ${errs.join(' | ')}`);
    throw e;
  } finally {
    await b.close();
    net.close();
    srv.clean();
  }
});
