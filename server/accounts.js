// Account con password derivate da scrypt: sul disco non finisce mai la password in chiaro.
import fs from 'node:fs';
import { scrypt, scryptSync, randomBytes, randomInt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';

const kdf = promisify(scrypt);
const FOREVER = 0;
const SHORT = 'La password deve avere da 6 a 64 caratteri.',
  WRONG_SHUT = 'Nome o password non corretti. I nuovi account li apre chi gestisce il server.',
  fits = (p) => p.length >= 6 && p.length <= 64;
// senza lettere che si confondono fra loro: va letta e ricopiata a mano
const ABC = 'abcdefghjkmnpqrstuvwxyz23456789';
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
  get(user) {
    const k = String(user || '')
      .trim()
      .toLowerCase();
    return Object.hasOwn(this.d, k) ? { k, ...this.d[k] } : null;
  }
  // auto: il server accetta account nuovi. create: chi si collega ha confermato di volerne uno.
  // Gli errori portano un codice (k) che dice al client come reagire.
  // mayCreate: false se da quella linea sono già nati troppi account
  async login(user, pass, auto, create, mayCreate = true) {
    const k = user.trim().toLowerCase();
    // __proto__ non sarebbe mai salvato davvero: chiunque ci entrerebbe con qualsiasi password
    if (!/^[a-z0-9_.-]{3,20}$/.test(k) || k === '__proto__')
      return { k: 'auth', err: 'Account non valido: da 3 a 20 lettere o numeri.' };
    if (!fits(pass)) return { k: 'auth', err: SHORT };
    if (!Object.hasOwn(this.d, k)) {
      // a registrazione chiusa la risposta è la stessa di una password sbagliata, e costa lo stesso tempo:
      // altrimenti si potrebbe scoprire chi è iscritto
      if (!auto) {
        await kdf(pass, randomBytes(16), 32);
        return { k: 'auth', bad: 1, err: WRONG_SHUT };
      }
      if (!create) return { k: 'new', err: `L’account «${k}» non esiste.` };
      if (!mayCreate) return { k: 'auth', err: 'Da questa linea sono nati troppi account oggi: riprova domani.' };
      const salt = randomBytes(16),
        h = await kdf(pass, salt, 32);
      if (Object.hasOwn(this.d, k)) return { k: 'auth', err: 'Account appena creato: riprova.' };
      const first = !Object.keys(this.d).length;
      this.d[k] = { s: salt.toString('hex'), h: h.toString('hex'), admin: first, born: new Date().toISOString() };
      this.save();
      return { name: k, admin: first, isNew: true };
    }
    const own = this.d[k],
      h = await kdf(pass, Buffer.from(own.s, 'hex'), 32);
    if (!timingSafeEqual(h, Buffer.from(own.h, 'hex')))
      return { k: 'auth', bad: 1, err: auto ? 'Password errata.' : WRONG_SHUT };
    const b = this.penalty(k, 'ban');
    if (b) return { k: 'ban', err: banText(b) };
    return { name: k, admin: !!own.admin, mute: this.penalty(k, 'mute'), tmp: !!own.tmp };
  }
  // cambio chiesto da chi gioca: serve la password attuale
  async setPass(k, old, pass) {
    if (!Object.hasOwn(this.d, k)) return 'Account inesistente.';
    if (!fits(pass)) return SHORT;
    if (old === pass) return 'La password nuova è uguale a quella attuale.';
    const own = this.d[k],
      h = await kdf(old, Buffer.from(own.s, 'hex'), 32);
    if (!timingSafeEqual(h, Buffer.from(own.h, 'hex'))) return 'La password attuale non è giusta.';
    const salt = randomBytes(16),
      n = await kdf(pass, salt, 32);
    own.s = salt.toString('hex');
    own.h = n.toString('hex');
    delete own.tmp;
    this.save();
    return null;
  }
  // password persa: se ne crea una provvisoria, da cambiare al primo accesso. Si vede solo adesso
  resetPass(k) {
    const pass = Array.from({ length: 10 }, () => ABC[randomInt(ABC.length)]).join(''),
      salt = randomBytes(16),
      own = this.d[k];
    own.s = salt.toString('hex');
    own.h = scryptSync(pass, salt, 32).toString('hex');
    own.tmp = 1;
    this.save();
    return pass;
  }
  async setAdmin(u) {
    const k = String(u || '').toLowerCase();
    if (!Object.hasOwn(this.d, k)) return false;
    this.d[k].admin = true;
    this.save();
    return true;
  }

  // --- Blocchi e silenzi: { until, why, by }, con until 0 se non hanno scadenza ---
  penalty(k, kind) {
    const p = this.d[k]?.[kind];
    return p && (p.until === FOREVER || p.until > Date.now()) ? p : null;
  }
  punish(k, kind, min, why, by) {
    const p = { until: min ? Date.now() + min * 60000 : FOREVER, by, at: new Date().toISOString() };
    if (why) p.why = why;
    this.d[k][kind] = p;
    this.save();
    return p;
  }
  pardon(k, kind) {
    const had = !!this.penalty(k, kind);
    if (this.d[k]?.[kind]) {
      delete this.d[k][kind];
      this.save();
    }
    return had;
  }
}
export const untilText = (p) =>
  p.until === FOREVER
    ? 'senza scadenza'
    : `fino alle ${new Date(p.until).toLocaleString('it-IT', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })}`;
export const banText = (p) => `Questo account è bloccato ${untilText(p)}.${p.why ? ` Motivo: ${p.why}.` : ''}`;
