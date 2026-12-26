// Da dove arriva chi si collega, e chi non può entrare. Davanti al server può esserci un tunnel di Cloudflare oppure Caddy.
import fs from 'node:fs';
import { createHmac, randomBytes } from 'node:crypto';
import { untilText } from './accounts.js';

const isLoop = (a) => /^(::1|127\.|::ffff:127\.)/.test(a || '');
// Una casa in IPv6 ha miliardi di indirizzi: contano le prime quattro parti, che sono la sua linea
function line(a) {
  const x = String(a || '')
    .trim()
    .toLowerCase()
    .replace(/^::ffff:(?=\d+\.\d+\.\d+\.\d+$)/, '')
    .replace(/%.*$/, '');
  if (!/^[0-9a-f.:]{2,45}$/.test(x)) return '';
  if (!x.includes(':')) return x;
  const [h, t] = x.split('::'),
    L = h ? h.split(':') : [],
    R = t ? t.split(':') : [],
    all = x.includes('::') ? [...L, ...Array(Math.max(0, 8 - L.length - R.length)).fill('0'), ...R] : L;
  return `${all
    .slice(0, 4)
    .map((p) => p.replace(/^0+(?=.)/, ''))
    .join(':')}::/64`;
}
// L'indirizzo vero sta in un'intestazione solo se a passare la richiesta è un programma su questa macchina.
// Delle intestazioni chiunque può scrivere quello che vuole: ci si fida soltanto dell'ultima voce di X-Forwarded-For,
// che è quella aggiunta da chi sta davanti al server. cf-connecting-ip vale se non c'è altro.
export function addressOf(req) {
  const a = req.socket.remoteAddress || '?';
  if (!isLoop(a)) return line(a) || '?';
  const f = String(req.headers['x-forwarded-for'] || '')
    .split(',')
    .map((x) => x.trim())
    .filter((x) => x && !isLoop(x))
    .at(-1);
  return line(f) || line(req.headers['cf-connecting-ip']) || 'locale';
}
// per il registro: basta a riconoscere una linea, non a sapere di chi è
export const shortIp = (a) =>
  a === 'locale' || a === '?'
    ? a
    : a.includes(':')
      ? `${a.split(':').slice(0, 2).join(':')}:…`
      : a.replace(/\.\d+\.\d+$/, '.x.x');

// Quante volte in un certo tempo: tentativi di accesso, account nuovi
export class Limiter {
  constructor(max, ms) {
    this.max = max;
    this.ms = ms;
    this.m = new Map();
  }
  row(k, now = Date.now()) {
    let r = this.m.get(k);
    if (!r || now - r.t > this.ms) this.m.set(k, (r = { n: 0, t: now }));
    return r;
  }
  full(k, now) {
    return this.row(k, now).n >= this.max;
  }
  add(k, n = 1, now) {
    const r = this.row(k, now);
    r.n = Math.max(0, r.n + n);
    return r.n;
  }
  sweep(now = Date.now()) {
    for (const [k, r] of this.m) if (now - r.t > this.ms) this.m.delete(k);
  }
}

// Linee che non possono entrare. Sul disco non c'è l'indirizzo ma la sua impronta, fatta con una chiave di questo server
export class Lines {
  constructor(file) {
    this.file = file;
    this.d = { key: '', l: [] };
    try {
      this.d = { ...this.d, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
    if (!this.d.key) this.d.key = randomBytes(32).toString('hex');
  }
  save() {
    const t = `${this.file}.tmp`;
    fs.writeFileSync(t, JSON.stringify(this.d, null, 1), { mode: 0o600 });
    fs.renameSync(t, this.file);
  }
  mark(ip) {
    return createHmac('sha256', this.d.key).update(ip).digest('hex').slice(0, 32);
  }
  of(ip) {
    const h = this.mark(ip);
    return this.d.l.find((q) => q.h === h && (!q.until || q.until > Date.now())) || null;
  }
  // who: l'account da cui si è partiti, per ritrovare la riga
  block(ip, who, min, by) {
    const h = this.mark(ip),
      p = { h, who, until: min ? Date.now() + min * 60000 : 0, by, at: new Date().toISOString() };
    this.d.l = [...this.d.l.filter((q) => q.h !== h && (!q.until || q.until > Date.now())), p];
    this.save();
    return p;
  }
  free(who) {
    const n = this.d.l.length;
    this.d.l = this.d.l.filter((q) => q.who !== who);
    if (this.d.l.length === n) return false;
    this.save();
    return true;
  }
  text() {
    return this.d.l
      .filter((q) => !q.until || q.until > Date.now())
      .map((q) => `linea di ${q.who}: bloccata ${untilText(q)}`);
  }
}
