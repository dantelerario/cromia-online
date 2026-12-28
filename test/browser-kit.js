// Apre un browser vero per le prove. Usa Chrome o Edge già installati; se mancano (o manca playwright-core) la prova si salta,
// tranne nei controlli di GitHub, dove deve esserci.
import assert from 'node:assert/strict';
import os from 'node:os';
import path from 'node:path';
import { wait } from './server-kit.js';

const CI = !!process.env.CI;
export async function browser(t) {
  let pw,
    why = 'manca playwright-core: npm install';
  try {
    pw = await import('playwright-core');
  } catch {
    pw = null;
  }
  if (pw) {
    const o = { args: ['--mute-audio', ...(CI || process.getuid?.() === 0 ? ['--no-sandbox'] : [])] },
      ways = [{ channel: 'chrome' }, { channel: 'msedge' }, { channel: 'chromium' }];
    if (process.env.CHROME_PATH) ways.unshift({ executablePath: process.env.CHROME_PATH });
    for (const w of ways)
      try {
        return await pw.chromium.launch({ ...o, ...w });
      } catch (e) {
        why = `nessun browser: ${e.message.split('\n')[0]}`;
      }
  }
  if (CI) assert.fail(why);
  t.skip(why);
  return null;
}
// una scheda con il gioco e gli strumenti per leggerlo e comandarlo
export class Player {
  static async open(b, port, o = {}) {
    const q = new Player();
    // il gioco parte nella lingua del browser: le prove leggono i testi in italiano
    q.p = await b.newPage({ viewport: { width: 1280, height: 720 }, locale: 'it-IT', ...o });
    q.p.setDefaultTimeout(30000);
    q.errs = [];
    q.p.on('pageerror', (e) => q.errs.push(String(e.stack || e)));
    q.p.on('console', (m) => m.type() === 'error' && !/WebSocket/.test(m.text()) && q.errs.push(m.text()));
    await q.p.goto(`http://localhost:${port}/`);
    return q;
  }
  // accesso con un account nuovo, che va confermato, e creazione del personaggio
  async join(user, prof, name) {
    const p = this.p;
    await p.locator('input[autocomplete=username]').fill(user);
    await p.locator('input[type=password]').fill('segreta1');
    await p.getByRole('button', { name: 'Collegati' }).click();
    await p.getByRole('button', { name: 'Crea l’account' }).click();
    await p.getByRole('button', { name: prof, exact: true }).click();
    await p.getByPlaceholder('Nome').fill(name);
    await p.getByRole('button', { name: 'Comincia' }).click();
    await this.ready();
  }
  async ready() {
    await this.until((g) => g?.me && g.st && g.items.size > 0);
    await wait(1500);
  }
  see(f, a) {
    return this.p.evaluate(`(${f})(window.__game, ${JSON.stringify(a ?? null)})`);
  }
  // aspetta che una condizione sia vera. Non si usa waitForFunction, che passa da eval: la pagina lo vieta, e deve restare vietato
  async until(f, a, ms = 30000) {
    for (const end = Date.now() + ms; ; await wait(60)) {
      if (await this.see(f, a)) return true;
      if (Date.now() > end) throw Error(`Attesa scaduta: ${f}`);
    }
  }
  // un comando in chat, dalla porta principale e senza passare dalla tastiera
  async say(x) {
    await wait(300);
    await this.see((g, x) => g.send({ t: 'say', x }), x);
  }
  // spostamento da amministratore: si aspetta di essere davvero arrivati
  async go(x, y) {
    await this.say(`[vai ${x} ${y}`);
    await this.until((g, [x, y]) => Math.max(Math.abs(g.me.x - x), Math.abs(g.me.y - y)) <= 4, [x, y]);
    await wait(400);
  }
  // apre il negozio del primo mercante che risponde e restituisce chi è
  async shop(kinds) {
    await this.until((g) => [...g.mobs.values()].some((m) => m.f & 256));
    const L = await this.see(
      (g, re) =>
        [...g.mobs.values()]
          .filter((m) => m.f & 256 && m.b.r === 'human' && (!re || new RegExp(re, 'i').test(`${m.nm} ${m.ti}`)))
          .map((m) => [m.id, m.x, m.y]),
      kinds,
    );
    for (const [id, x, y] of L) {
      await this.go(x, y + 1);
      await this.see((g, id) => g.use(id), id);
      const buy = this.p.locator('.win button', { hasText: /^Compra$/ }).first();
      try {
        await buy.waitFor({ timeout: 2500 });
      } catch {
        continue;
      }
      await this.see((g) => (g.menuBox = [...g.ui.wins.values()].at(-1).el.getBoundingClientRect().toJSON()));
      await buy.click();
      await this.p.locator('.shopl .gr').first().waitFor();
      return id;
    }
    return 0;
  }
  // che cosa si vedeva quando è andata male
  async report(t) {
    const f = path.join(os.tmpdir(), `cromia-prova-${process.pid}.png`);
    await this.p.screenshot({ path: f }).catch(() => {});
    t.diagnostic(`schermata: ${f}`);
    t.diagnostic(
      `registro: ${await this.see(() => document.querySelector('.log')?.innerText.slice(-600)).catch(() => '')}`,
    );
    t.diagnostic(`errori: ${this.errs.join(' | ')}`);
  }
}
