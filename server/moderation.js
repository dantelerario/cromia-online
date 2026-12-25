// Blocco e silenzio degli account. Gli stessi comandi valgono in console e in chat con [ davanti, per gli amministratori.
import { banText, untilText } from './accounts.js';

export const MOD_HELP =
  'blocca <nome> [durata] [motivo], sblocca <nome>, silenzia <nome> [durata], voce <nome>, puniti, segnalazioni, password <nome>. Durata: 30, 2h, 7g. Il nome è quello del personaggio o dell’account; @nome indica sempre l’account';
const MUTE_MIN = 60;
const span = (x) => {
  const q = /^(\d{1,6})(m|h|g)?$/i.exec(x || '');
  return q && +q[1] ? +q[1] * { m: 1, h: 60, g: 1440 }[(q[2] || 'm').toLowerCase()] : 0;
};

export class Moderation {
  constructor(accounts, world, log) {
    this.accounts = accounts;
    this.world = world;
    this.log = log;
  }
  // di chi si parla: prende il nome più lungo che torna, perché i personaggi possono avere degli spazi
  who(a) {
    for (let n = a.length; n > 0; n--) {
      const x = a.slice(0, n).join(' ').toLowerCase(),
        rest = a.slice(n);
      if (x[0] === '@') {
        const q = this.accounts.get(x.slice(1));
        if (q) return { k: q.k, n: q.k, admin: q.admin, rest };
        continue;
      }
      const ac = this.accounts.get(x),
        pg = [...this.world.players.values()].find((m) => m.name.toLowerCase() === x);
      if (ac && pg && pg.acct !== ac.k)
        return {
          err: `«${x}» è sia un account sia un personaggio dell’account «${pg.acct}». Scrivi @${ac.k} oppure @${pg.acct}.`,
        };
      const q = ac || (pg && this.accounts.get(pg.acct));
      if (q) return { k: q.k, n: pg ? `${pg.name} (${q.k})` : q.k, admin: q.admin, rest };
    }
    return { err: a.length ? 'Nessun account o personaggio con questo nome.' : `Manca il nome. ${MOD_HELP}` };
  }
  sessions(k) {
    return [...this.world.sessions].filter((s) => s.acct === k);
  }
  kick(k, x, but) {
    for (const s of this.sessions(k)) {
      if (s === but) continue;
      this.world.out(s, { t: 'kick', x });
      this.world.flush(s);
      this.world.disconnect(s);
      s.drop?.();
    }
  }
  // restituisce il testo da mostrare a chi ha dato il comando, oppure null se il comando non è di queste parti
  run(cmd, args, by) {
    if (cmd === 'puniti') return this.list();
    if (cmd === 'segnalazioni') return this.world.reportText();
    if (!['blocca', 'sblocca', 'silenzia', 'voce', 'password'].includes(cmd)) return null;
    const w = this.who(args);
    if (w.err) return w.err;
    const A = this.accounts,
      W = this.world,
      min = span(w.rest[0]),
      why = (min ? w.rest.slice(1) : w.rest).join(' ').slice(0, 120);
    if (cmd === 'sblocca') {
      const had = A.pardon(w.k, 'ban');
      if (had) this.log(`${w.k} sbloccato da ${by}.`);
      return had ? `${w.n} può rientrare.` : `${w.n} non era bloccato.`;
    }
    if (cmd === 'voce') {
      const had = A.pardon(w.k, 'mute');
      for (const s of this.sessions(w.k)) {
        s.mute = null;
        if (had && s.mob) W.sys(s.mob, 'Puoi di nuovo parlare.', '#5affc0');
      }
      if (had) this.log(`${w.k} può di nuovo parlare, per decisione di ${by}.`);
      return had ? `${w.n} può di nuovo parlare.` : `${w.n} non era silenziato.`;
    }
    if (cmd === 'password') {
      if (w.admin && by !== 'console')
        return `${w.n} è un amministratore: la sua password si reimposta solo dalla console del server.`;
      const p = A.resetPass(w.k);
      this.kick(
        w.k,
        'La password di questo account è stata reimpostata: chiedi quella nuova a chi gestisce il server.',
      );
      this.log(`Password di ${w.k} reimpostata da ${by}.`);
      return `Password provvisoria di ${w.n}: ${p}  Va cambiata al primo accesso.`;
    }
    if (w.admin) return `${w.n} è un amministratore: non si può ${cmd === 'blocca' ? 'bloccare' : 'silenziare'}.`;
    if (cmd === 'silenzia') {
      const p = A.punish(w.k, 'mute', min || MUTE_MIN, why, by);
      for (const s of this.sessions(w.k)) {
        s.mute = p;
        if (s.mob) W.sys(s.mob, `Un amministratore ti ha tolto la parola ${untilText(p)}.`, '#ff5a7a');
      }
      this.log(`${w.k} silenziato ${untilText(p)} da ${by}.`);
      return `${w.n} non può parlare ${untilText(p)}.`;
    }
    const p = A.punish(w.k, 'ban', min, why, by);
    this.kick(w.k, banText(p));
    this.log(`${w.k} bloccato ${untilText(p)} da ${by}.${why ? ` Motivo: ${why}.` : ''}`);
    return `${w.n} è bloccato ${untilText(p)}.`;
  }
  list() {
    const l = [];
    for (const k of Object.keys(this.accounts.d))
      for (const [q, t] of [
        ['ban', 'bloccato'],
        ['mute', 'silenziato'],
      ]) {
        const p = this.accounts.penalty(k, q);
        if (p) l.push(`${k}: ${t} ${untilText(p)}${p.why ? ` (${p.why})` : ''}`);
      }
    return l.join('; ') || 'Nessun account bloccato o silenziato.';
  }
}
