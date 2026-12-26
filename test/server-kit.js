// Strumenti per le prove con il server vero: un processo a sé, client WebSocket e un ponte che simula la rete che si pianta.
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import { WebSocket } from 'ws';
import { VERSION } from '../public/shared/const.js';

const root = path.join(import.meta.dirname, '..');
let port = 18000 + (process.pid % 900) * 10; // ogni file di prova gira in un processo suo: porte lontane fra loro
// un server con la sua cartella dati; boom() gli fa lanciare un errore che nessuno raccoglie
export class Server {
  constructor(conf) {
    this.port = ++port;
    this.dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cromia-'));
    if (conf) fs.writeFileSync(path.join(this.dir, 'config.json'), JSON.stringify(conf));
  }
  start() {
    const bomb = "process.on('message',()=>setImmediate(()=>{throw new Error('guasto di prova')}))";
    return new Promise((ok, no) => {
      this.out = '';
      const p = (this.p = spawn(
        process.execPath,
        ['--import', `data:text/javascript,${encodeURIComponent(bomb)}`, path.join(root, 'server/server.js')],
        {
          env: {
            ...process.env,
            PORT: this.port,
            CROMIA_DATA: path.join(this.dir, 'data'),
            CROMIA_CONFIG: path.join(this.dir, 'config.json'),
          },
          stdio: ['pipe', 'pipe', 'pipe', 'ipc'],
        },
      ));
      p.stderr.on('data', (d) => (this.out += d));
      p.stdout.on('data', (d) => {
        this.out += d;
        if (String(d).includes('Comandi')) ok(this);
      });
      this.end = new Promise((r) => p.on('exit', (c) => r(c)));
      this.end.then(() => no(new Error(this.out || 'chiuso')));
    });
  }
  stop() {
    this.p.kill('SIGTERM');
    return this.end;
  }
  boom() {
    this.p.send('boom');
    return this.end;
  }
  // scrive un comando nella console e aspetta la risposta
  async type(l, re) {
    const n = this.out.length;
    this.p.stdin.write(l + '\n');
    for (let i = 0; i < 100; i++) {
      if (re.test(this.out.slice(n))) return;
      await wait(50);
    }
    assert.fail(`«${l}» non ha risposto ${re}: ${this.out.slice(n)}`);
  }
  data(f) {
    return fs.readFileSync(path.join(this.dir, 'data', f), 'utf8');
  }
  clean() {
    this.p.kill('SIGKILL');
    fs.rmSync(this.dir, { recursive: true, force: true });
  }
}
export const wait = (ms) => new Promise((r) => setTimeout(r, ms));
export class Client {
  // headers: come se davanti al server ci fosse un tunnel o Caddy
  constructor(srv, headers = {}) {
    this.port = srv.port;
    this.headers = headers;
    this.l = [];
    this.w = [];
  }
  open(u, p, o = {}) {
    return new Promise((ok, no) => {
      this.ws = new WebSocket(`ws://127.0.0.1:${this.port}/ws`, { headers: this.headers });
      this.closed = new Promise((r) => this.ws.on('close', r));
      this.ws.on('open', () => {
        this.send({ t: 'login', u, p, v: VERSION, nw: 1, ...o });
        ok(this);
      });
      this.ws.on('error', no);
      this.ws.on('message', (d) => {
        for (const m of JSON.parse(d)) {
          this.l.push(m);
          this.w = this.w.filter((q) => {
            if (!q.f(m)) return true;
            q.ok(m);
            return false;
          });
        }
      });
    });
  }
  send(m) {
    this.ws.send(JSON.stringify(m));
  }
  wait(f, ms = 8000) {
    const h = this.l.find(f);
    if (h) return Promise.resolve(h);
    return new Promise((ok, no) => {
      const t = setTimeout(() => no(new Error('attesa scaduta: ' + f)), ms);
      this.w.push({
        f,
        ok: (m) => {
          clearTimeout(t);
          ok(m);
        },
      });
    });
  }
  // accesso e nuovo personaggio
  async join(u, name, o = {}) {
    await this.open(u, 'segreta1');
    await this.wait((m) => m.t === 'chars');
    this.send({ t: 'create', name, skills: { swords: 50 }, city: 0, ...o });
    return this.wait((m) => m.t === 'enter');
  }
}
export const err = async (srv, u, p, o) => (await new Client(srv).open(u, p, o)).wait((m) => m.t === 'err');
// ponte TCP verso il server. freeze: i collegamenti restano aperti ma non passa più niente; cut: cadono tutti
export class Bridge {
  constructor(to) {
    this.port = ++port;
    this.pairs = new Set();
    this.srv = net
      .createServer((a) => {
        const b = net.connect(to, '127.0.0.1'),
          p = [a, b];
        this.pairs.add(p);
        a.on('data', (d) => b.write(d));
        b.on('data', (d) => a.write(d));
        for (const q of p) {
          if (this.ice) q.pause();
          for (const e of ['close', 'error'])
            q.on(e, () => {
              p.forEach((z) => z.destroy());
              this.pairs.delete(p);
            });
        }
      })
      .listen(this.port);
  }
  each(f) {
    for (const p of this.pairs) p.forEach((q) => q[f]());
  }
  freeze() {
    this.ice = true;
    this.each('pause');
  }
  thaw() {
    this.ice = false;
    this.each('resume');
  }
  cut() {
    this.each('destroy');
  }
  close() {
    this.cut();
    this.srv.close();
  }
}
