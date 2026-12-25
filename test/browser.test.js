// Il gioco vero in un browser vero: ingresso, movimento, attacco, negozio, linea che cade e torna.
// Usa Chrome o Edge già installati. Se mancano (o manca playwright-core) la prova si salta, tranne nei controlli di GitHub.
import test from 'node:test';
import assert from 'node:assert/strict';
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

    // --- attacco: Spazio sceglie il nemico più vicino, il colpo arriva
    await say('[spawn rat');
    await until((g) => [...g.mobs.values()].some((m) => m.tp === 'rat'));
    await p.keyboard.press('Space');
    await until((g) => g.st.war && g.combat);
    const rat = await see((g) => g.combat);
    await until((g, id) => !g.mobs.has(id) || g.mobs.get(id).h < 100, rat);
    await p.keyboard.press('Tab');

    // --- negozio: si va dal mercante, si compra, i crediti calano
    await until((g) => [...g.mobs.values()].some((m) => m.f & 256));
    await say('[gm');
    const shop = async () => {
      for (const [id, x, y] of await see((g) =>
        [...g.mobs.values()].filter((m) => m.f & 256 && m.b.r === 'human').map((m) => [m.id, m.x, m.y]),
      )) {
        await say(`[vai ${x} ${y + 1}`);
        await wait(500);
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
  } finally {
    await b.close();
    net.close();
    srv.clean();
  }
});
