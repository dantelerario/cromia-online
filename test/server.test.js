// Avvia il server vero su una porta libera e ci collega due client WebSocket.
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';

const PORT = 18000 + Math.floor(Math.random() * 2000), dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cromia-')), root = path.join(import.meta.dirname, '..');
const start = () => new Promise((ok, no) => { const p = spawn(process.execPath, [path.join(root, 'server/server.js')], { env: { ...process.env, PORT, CROMIA_DATA: path.join(dir, 'data'), CROMIA_CONFIG: path.join(dir, 'config.json') } }); let e = ''; p.stderr.on('data', (d) => { e += d; }); p.stdout.on('data', (d) => { if (String(d).includes('Comandi')) ok(p); }); p.on('exit', () => no(new Error(e || 'chiuso'))); });
const stop = (p) => new Promise((ok) => { p.removeAllListeners('exit'); p.on('exit', ok); p.kill('SIGTERM'); });
class Client {
  constructor() { this.l = []; this.w = []; } open(u, p) { return new Promise((ok, no) => { this.ws = new WebSocket(`ws://127.0.0.1:${PORT}/ws`); this.ws.on('open', () => { this.send({ t: 'login', u, p }); ok(); }); this.ws.on('error', no); this.ws.on('message', (d) => { for (const m of JSON.parse(d)) { this.l.push(m); this.w = this.w.filter((q) => { if (!q.f(m)) return true; q.ok(m); return false; }); } }); }); }
  send(m) { this.ws.send(JSON.stringify(m)); } wait(f, ms = 8000) { const h = this.l.find(f); if (h) return Promise.resolve(h); return new Promise((ok, no) => { const t = setTimeout(() => no(new Error('attesa scaduta: ' + f)), ms); this.w.push({ f, ok: (m) => { clearTimeout(t); ok(m); } }); }); }
}
test('due giocatori sullo stesso server, password, salvataggio', async () => {
  let srv = await start();
  try {
    const page = await fetch(`http://127.0.0.1:${PORT}/`); assert.equal(page.status, 200); assert.match(await page.text(), /Cromia/); assert.equal((await fetch(`http://127.0.0.1:${PORT}/..%2fserver%2fserver.js`)).status, 404);
    const a = new Client(), b = new Client(); await a.open('primo', 'segreta1'); await a.wait((m) => m.t === 'chars'); a.send({ t: 'create', name: 'Alfa', skills: { swords: 50 }, city: 0 }); const ea = await a.wait((m) => m.t === 'enter'); assert.equal(ea.admin, 1, 'il primo account è amministratore');
    await b.open('secondo', 'segreta2'); await b.wait((m) => m.t === 'chars'); b.send({ t: 'create', name: 'Beta', skills: { hacking: 50 }, city: 0 }); const eb = await b.wait((m) => m.t === 'enter'); assert.equal(eb.admin, 0); await a.wait((m) => m.t === 'mob' && m.n === 'Beta'); b.send({ t: 'say', x: 'Ci sei?' }); await a.wait((m) => m.t === 'say' && m.x === 'Ci sei?'); await new Promise((r) => setTimeout(r, 500)); b.send({ t: 'say', x: '[gm' }); await a.wait((m) => m.t === 'say' && m.x === '[gm'); // senza permessi il comando resta una frase qualunque
    const c = new Client(); await c.open('primo', 'sbagliata'); const e = await c.wait((m) => m.t === 'err'); assert.match(e.x, /Password/); a.ws.close(); b.ws.close(); await stop(srv); srv = await start(); const d = new Client(); await d.open('secondo', 'segreta2'); const ch = await d.wait((m) => m.t === 'chars'); assert.equal(ch.l[0].n, 'Beta'); d.ws.close(); const acc = fs.readFileSync(path.join(dir, 'data/accounts.json'), 'utf8'); assert.ok(!acc.includes('segreta'), 'nessuna password in chiaro');
  } finally { await stop(srv); fs.rmSync(dir, { recursive: true, force: true }); }
});
