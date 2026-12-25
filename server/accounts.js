// Account con password derivate da scrypt: sul disco non finisce mai la password in chiaro.
import fs from 'node:fs';
import { scrypt, randomBytes, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const kdf = promisify(scrypt);
export class Accounts {
  constructor(file) {
    this.file = file;
    this.d = {};
    try {
      this.d = JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch (e) {
      if (e.code !== 'ENOENT') throw e;
    }
  }
  save() {
    const t = this.file + '.tmp';
    fs.writeFileSync(t, JSON.stringify(this.d, null, 1), { mode: 0o600 });
    fs.renameSync(t, this.file);
  }
  async login(user, pass, auto) {
    const k = user.trim().toLowerCase();
    if (!/^[a-z0-9_.-]{3,20}$/.test(k)) return { err: 'Account non valido: da 3 a 20 lettere o numeri.' };
    if (pass.length < 6 || pass.length > 64) return { err: 'La password deve avere almeno 6 caratteri.' };
    const own = Object.hasOwn(this.d, k) ? this.d[k] : null;
    if (!own) {
      if (!auto) return { err: 'Account inesistente.' };
      const salt = randomBytes(16),
        h = await kdf(pass, salt, 32);
      if (Object.hasOwn(this.d, k)) return { err: 'Account appena creato: riprova.' };
      const first = !Object.keys(this.d).length;
      this.d[k] = { s: salt.toString('hex'), h: h.toString('hex'), admin: first, born: new Date().toISOString() };
      this.save();
      return { name: k, admin: first, isNew: true };
    }
    const h = await kdf(pass, Buffer.from(own.s, 'hex'), 32);
    if (!timingSafeEqual(h, Buffer.from(own.h, 'hex'))) return { err: 'Password errata.' };
    return { name: k, admin: !!own.admin };
  }
  async setAdmin(u) {
    const k = String(u || '').toLowerCase();
    if (!Object.hasOwn(this.d, k)) return false;
    this.d[k].admin = true;
    this.save();
    return true;
  }
}
