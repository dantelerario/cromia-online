// Contatti: messaggi privati (anche a chi non c'è), chi è in linea, amici, ignorati, segnalazioni a chi gestisce il server.
import { skillTitle } from '../skills.js';

const MIN = 60000,
  PINK = '#ff9af0',
  GOLD = '#ffe14d',
  RED = '#ff5a7a',
  BOX = 30, // messaggi conservati per personaggio
  FROM1 = 5, // messaggi non letti che la stessa persona può lasciare a chi non c'è
  EAR = 40, // righe sentite che si conservano per allegarle a una segnalazione
  REPORTS = 200;
const clean = (x, n) =>
  String(x ?? '')
    .replace(/[\u0000-\u001f]/g, ' ')
    .trim()
    .slice(0, n);
export const ago = (ms) => {
  const m = Math.max(0, ms) / MIN;
  if (m < 1) return 'adesso';
  if (m < 60) return `${Math.floor(m)} min fa`;
  if (m < 120) return 'un’ora fa';
  if (m < 1440) return `${Math.floor(m / 60)} ore fa`;
  return m < 2880 ? 'ieri' : `${Math.floor(m / 1440)} giorni fa`;
};

const M = {
  // --- Chi sente chi ---------------------------------------------------------------------------------------------------
  // si ignora l'account, non il personaggio: altrimenti basterebbe rientrare con un altro nome
  ignores(a, b) {
    return !!a?.ign?.some((q) => q.a === b?.acct);
  },
  hears(from, to) {
    return from === to || !this.ignores(to, from);
  },
  isPal(a, b) {
    return !!a.frl?.includes(b.id);
  },
  // ciò che una persona ha appena sentito da un'altra: serve solo se poi la segnala
  earmark(s, from, x, k) {
    if (!s || s.mob === from) return;
    const E = (s.ear = s.ear || []);
    E.push({ t: this.now, a: from.acct, n: from.name, x: x.slice(0, 160), k });
    if (E.length > EAR) E.shift();
  },
  // il nome più lungo che torna, perché i personaggi possono avere degli spazi
  whoIs(line) {
    const W = String(line || '')
      .trim()
      .split(/\s+/);
    for (let n = Math.min(W.length, 5); n > 0; n--) {
      const x = W.slice(0, n).join(' ').toLowerCase();
      if (!x) break;
      for (const m of this.players.values()) if (m.name.toLowerCase() === x) return { m, rest: W.slice(n).join(' ') };
    }
    return null;
  },

  // --- Messaggi privati --------------------------------------------------------------------------------------------------
  pm(m, o, x) {
    x = clean(x, 160);
    if (!x) return this.prefill(m, `/m ${o.name} `);
    if (o === m) return this.sys(m, 'Parlare da soli va bene, ma a voce alta.');
    if (this.noVoice(m)) return;
    if (this.ignores(m, o)) return this.sys(m, `${o.name} è fra i tuoi ignorati: toglilo dall’elenco per scrivergli.`);
    // chi è ignorato e chi scrive a una porta chiusa leggono la stessa risposta
    if (!this.hears(m, o) || (o.pmPal && !this.isPal(o, m)))
      return this.sys(m, `${o.name} non riceve messaggi da te in questo momento.`, RED);
    const s = this.sess(m),
      z = this.sess(o),
      B = (o.mbox = o.mbox || []);
    if (!z && B.filter((q) => q.f === m.id && !q.rd).length >= FROM1)
      return this.sys(m, `${o.name} non ha ancora letto i tuoi ultimi messaggi.`, RED);
    B.push({ f: m.id, n: m.name, x, t: this.now, rd: z ? 1 : 0 });
    if (B.length > BOX) B.splice(0, B.length - BOX);
    if (s) {
      s.pmTo = o.id;
      this.out(s, { t: 'pm', n: o.name, x, me: 1 });
      if (!z && !o.hideOn) this.sys(m, `${o.name} non è in linea: lo leggerà al prossimo accesso.`);
    }
    if (z) {
      z.pmTo = m.id;
      this.out(z, { t: 'pm', n: m.name, x });
      this.earmark(z, m, x, 'privato');
    }
  },
  // avvisi del gioco che devono arrivare anche a chi non è collegato: aste, territori, tornei
  mail(o, who, x) {
    if (!o) return;
    const on = !!this.sess(o),
      B = (o.mbox = o.mbox || []);
    B.push({ f: 0, n: who, x, t: this.now, rd: on ? 1 : 0 });
    if (B.length > BOX) B.splice(0, B.length - BOX);
    if (on) this.sys(o, `[${who}] ${x}`, GOLD);
  },
  prefill(m, x) {
    const s = this.sess(m);
    if (s) this.out(s, { t: 'chat', x });
  },
  // comandi scritti in chat con la barra davanti. true se la riga era un comando
  slash(m, text) {
    const q = /^\/(\p{L}+)(?:\s+(.*))?$/su.exec(text);
    if (!q) return false;
    const c = q[1].toLowerCase(),
      a = (q[2] || '').trim(),
      find = (fn) => {
        const w = this.whoIs(a);
        if (!w) this.sys(m, a ? 'Nessun personaggio con questo nome.' : `Manca il nome: /${c} Nome`, RED);
        else fn(w.m, w.rest);
      };
    if (c === 'm' || c === 'msg') find((o, x) => this.pm(m, o, x));
    else if (c === 'r') {
      const o = this.players.get(this.sess(m)?.pmTo);
      if (o) this.pm(m, o, a);
      else this.sys(m, 'Nessuno a cui rispondere, per ora.');
    } else if (c === 'online' || c === 'contatti' || c === 'contacts') this.contacts(m, 'on');
    else if (c === 'amici' || c === 'friends') this.contacts(m, 'fr');
    else if (c === 'amico' || c === 'friend') find((o) => this.addPal(m, o));
    else if (c === 'ignora' || c === 'ignore') find((o) => this.setIgnore(m, o, !this.ignores(m, o)));
    else if (c === 'segnala' || c === 'report') find((o, x) => (x ? this.report(m, o, x) : this.reportGump(m, o)));
    else return this.slashMore?.(m, c, a, find) || false;
    return true;
  },

  // --- Amici e ignorati ---------------------------------------------------------------------------------------------------
  addPal(m, o) {
    if (o.acct === m.acct) return this.sys(m, 'È un tuo personaggio.');
    const L = (m.frl = m.frl || []);
    if (L.includes(o.id)) return this.sys(m, `${o.name} è già fra i tuoi amici.`);
    if (L.length >= 60) return this.sys(m, 'L’elenco degli amici è pieno.');
    if (this.ignores(m, o)) this.setIgnore(m, o, false);
    L.push(o.id);
    this.sys(m, `${o.name} è fra i tuoi amici. Se anche lui aggiunge te, vedrete dove siete.`, '#5affc0');
    if (this.sess(o) && this.hears(m, o) && !this.isPal(o, m))
      this.sys(o, `${m.name} ti ha aggiunto agli amici.`, '#5affc0');
  },
  setIgnore(m, o, on) {
    if (o.acct === m.acct) return this.sys(m, 'Non puoi ignorare te stesso.');
    m.ign = (m.ign || []).filter((q) => q.a !== o.acct);
    if (!on) return this.sys(m, `Senti di nuovo ${o.name}.`);
    if (m.ign.length >= 100) m.ign.shift();
    m.ign.push({ a: o.acct, n: o.name });
    m.frl = (m.frl || []).filter((i) => this.players.get(i)?.acct !== o.acct);
    if (this.partyOf(m) && this.partyOf(m) === this.partyOf(o)) this.partyLeave(m);
    this.sys(m, `Non sentirai più ${o.name}, con nessuno dei suoi personaggi.`);
  },
  // il posto lo vede solo chi è amico ricambiato, compagno di gruppo o di gilda
  placeFor(m, o) {
    const near =
      (this.isPal(m, o) && this.isPal(o, m)) ||
      (m.guild && m.guild === o.guild) ||
      (this.partyOf(m) && this.partyOf(m) === this.partyOf(o));
    return near ? this.map.regionName(o.x, o.y) || 'in viaggio' : '';
  },
  onlineFor(m) {
    return [...this.sessions]
      .map((s) => s.mob)
      .filter((o) => o && (o === m || !o.hideOn || this.isPal(o, m) || m.gm))
      .sort((a, b) => a.name.localeCompare(b.name, 'it'));
  },
  contacts(m, tab = 'on') {
    const L = this.onlineFor(m),
      B = m.mbox || [],
      fresh = B.filter((q) => !q.rd).length,
      row = (o) => {
        const g = o.guild && this.guilds.get(o.guild),
          on = !!this.sess(o),
          pl = on && o !== m && this.placeFor(m, o);
        return {
          x: `${o.name}${g ? ` [${g.abbr}]` : ''}${o === m ? ' (tu)' : ''}`,
          u: `${o.name}${g ? ` [${g.abbr}]` : ''}`,
          s: [on ? '' : 'non in linea', skillTitle(o.skills), pl].filter(Boolean).join(', '),
          b:
            o === m
              ? []
              : [
                  ['w' + o.id, 'Scrivi'],
                  ['c' + o.id, 'Altro'],
                ],
        };
      },
      el = [
        {
          k: 'tabs',
          v: tab,
          l: [
            ['on', `In linea ${L.length}`],
            ['fr', 'Amici'],
            ['ms', fresh ? `Messaggi ${fresh}` : 'Messaggi'],
            ['ig', 'Ignorati'],
          ],
        },
      ];
    if (tab === 'on')
      el.push(
        { k: 'list', l: L.map(row) },
        { k: 'chk', id: 'hide', x: 'Non mostrarmi nell’elenco, tranne agli amici', v: !!m.hideOn },
        { k: 'chk', id: 'pal', x: 'Ricevo messaggi privati solo dagli amici', v: !!m.pmPal },
        { k: 'btns', l: [['set', 'Salva le scelte']] },
      );
    else if (tab === 'fr') {
      const F = (m.frl || []).map((i) => this.players.get(i)).filter(Boolean);
      F.sort((a, b) => !!this.sess(b) - !!this.sess(a) || a.name.localeCompare(b.name, 'it'));
      if (F.length) el.push({ k: 'list', l: F.map(row) });
      else el.push({ k: 'p', x: 'Ancora nessuno. Aggiungi qualcuno per nome, anche se adesso non è in linea.' });
      el.push({ k: 'in', id: 'n', x: 'Nome del personaggio', v: '' }, { k: 'btns', l: [['add', 'Aggiungi']] });
    } else if (tab === 'ms') {
      el.push(
        B.length
          ? {
              k: 'list',
              l: B.slice()
                .reverse()
                .map((q) => ({
                  x: `${q.n}${q.rd ? '' : ' (nuovo)'}`,
                  s: `${q.x}\n${ago(this.now - q.t)}`,
                  // i messaggi di una persona restano come sono; quelli del gioco (f: 0) si traducono
                  ...(q.f ? { u: q.n, us: q.x } : {}),
                  b: q.f && this.players.has(q.f) ? [['w' + q.f, 'Rispondi']] : [],
                })),
            }
          : { k: 'p', x: 'Nessun messaggio. Per scrivere a qualcuno: /m Nome testo. Per rispondere: /r testo.' },
      );
      if (B.length) el.push({ k: 'btns', l: [['wipe', 'Cancella tutti']] });
      for (const q of B) q.rd = 1;
    } else {
      const I = m.ign || [];
      el.push(
        I.length
          ? { k: 'list', l: I.map((q, i) => ({ x: q.n, u: q.n, s: '', b: [['i' + i, 'Torna a sentirlo']] })) }
          : { k: 'p', x: 'Non ignori nessuno.' },
      );
    }
    this.gump(m, { key: 'cont', ti: 'Contatti', w: 380, el }, (b, v) => {
      if (!b) return;
      if (['on', 'fr', 'ms', 'ig'].includes(b)) return this.contacts(m, b);
      const o = this.players.get(+b.slice(1));
      if (b === 'set') {
        m.hideOn = v.hide ? 1 : 0;
        m.pmPal = v.pal ? 1 : 0;
        this.sys(m, 'Scelte salvate.');
        return this.contacts(m, 'on');
      }
      if (b === 'add') {
        const w = this.whoIs(v.n);
        if (w) this.addPal(m, w.m);
        else this.sys(m, 'Nessun personaggio con questo nome.', RED);
        return this.contacts(m, 'fr');
      }
      if (b === 'wipe') {
        m.mbox = [];
        return this.contacts(m, 'ms');
      }
      if (b[0] === 'i') {
        const q = m.ign?.[+b.slice(1)];
        if (q) {
          m.ign = m.ign.filter((z) => z !== q);
          this.sys(m, `Senti di nuovo ${q.n}.`);
        }
        return this.contacts(m, 'ig');
      }
      if (b[0] === 'w' && o) return this.prefill(m, `/m ${o.name} `);
      if (b[0] === 'c' && o) return this.contactCard(m, o, tab);
    });
  },
  contactCard(m, o, tab = 'on') {
    const g = o.guild && this.guilds.get(o.guild),
      on = !!this.sess(o),
      pal = this.isPal(m, o),
      ig = this.ignores(m, o),
      L = [['w', 'Scrivi un messaggio']];
    if (on && !this.partyOf(o)) L.push(['p', 'Invita nel gruppo']);
    if (on) L.push(...this.cardMore(m, o));
    L.push(['f', pal ? 'Togli dagli amici' : 'Aggiungi agli amici'], ['i', ig ? 'Torna a sentirlo' : 'Ignora']);
    L.push(['s', 'Segnala'], ['<', 'Torna all’elenco']);
    this.gump(
      m,
      {
        key: 'cont',
        ti: o.name,
        w: 340,
        el: [
          {
            k: 'kv',
            l: [
              ['Mestiere', skillTitle(o.skills) || 'nessuna specialità'],
              ...(g ? [['Gilda', g.name]] : []),
              ['Stato', on ? this.placeFor(m, o) || 'in linea' : 'non in linea'],
            ],
          },
          { k: 'menu', l: L },
        ],
      },
      (b) => {
        if (!b) return;
        if (!this.players.has(o.id) || b === '<') return this.contacts(m, tab);
        if (b === 'w') return this.prefill(m, `/m ${o.name} `);
        if (b === 'p') return this.partyInvite(m, o);
        if (b === 'f') {
          if (pal) {
            m.frl = m.frl.filter((i) => i !== o.id);
            this.sys(m, `${o.name} non è più fra i tuoi amici.`);
          } else this.addPal(m, o);
          return this.contactCard(m, o, tab);
        }
        if (b === 'i') {
          this.setIgnore(m, o, !ig);
          return this.contactCard(m, o, tab);
        }
        if (b === 's') return this.reportGump(m, o);
        this.cardPick(m, o, b);
      },
    );
  },
  // altre voci della scheda: le aggiungono gli altri moduli
  cardMore() {
    return [];
  },
  cardPick() {},

  // --- Segnalazioni ----------------------------------------------------------------------------------------------------------
  reportGump(m, o) {
    this.gump(
      m,
      {
        key: 'rep',
        ti: `Segnala ${o.name}`,
        w: 360,
        el: [
          {
            k: 'p',
            x: 'Scrivi che cosa è successo. Chi gestisce il server riceve il tuo testo e le ultime cose che questa persona ti ha detto.',
          },
          { k: 'area', id: 'x', x: 'Motivo', v: '', max: 300, h: 90 },
          {
            k: 'btns',
            l: [
              ['ok', 'Invia'],
              ['no', 'Annulla'],
            ],
          },
        ],
      },
      (b, v) => {
        if (b === 'ok') this.report(m, o, v.x);
      },
    );
  },
  report(m, o, why) {
    why = clean(why, 300);
    if (o.acct === m.acct) return this.sys(m, 'Non puoi segnalare te stesso.');
    if (why.length < 4) return this.sys(m, 'Scrivi in due parole che cosa è successo.', RED);
    const L = (this.reports = this.reports || []);
    if (L.filter((r) => r.ba === m.acct && this.now - r.t < 10 * MIN).length >= 3)
      return this.sys(m, 'Hai già inviato tre segnalazioni: aspetta qualche minuto.', RED);
    const r = {
      id: (L.at(-1)?.id || 0) + 1,
      t: this.now,
      by: m.name,
      ba: m.acct,
      who: o.name,
      wa: o.acct,
      why,
      at: this.map.regionName(o.x, o.y) || '',
      x: o.x,
      y: o.y,
      ear: (this.sess(m)?.ear || []).filter((q) => q.a === o.acct).slice(-12),
    };
    L.push(r);
    if (L.length > REPORTS) L.shift();
    this.sys(
      m,
      'Segnalazione inviata. Se non vuoi più sentire questa persona, puoi ignorarla dai Contatti.',
      '#5affc0',
    );
    for (const s of this.sessions)
      if (s.admin && s.mob) this.sys(s.mob, `${m.name} ha segnalato ${o.name}. Scrivi [segnalazioni.`, GOLD);
    this.onReport?.(r);
  },
  openReports() {
    return (this.reports || []).filter((r) => !r.ok);
  },
  // per la console del server
  reportText() {
    const L = this.openReports();
    if (!L.length) return 'Nessuna segnalazione aperta.';
    return L.map(
      (r) =>
        `#${r.id} ${ago(this.now - r.t)}: ${r.by} (${r.ba}) segnala ${r.who} (${r.wa}): ${r.why}${r.ear.map((q) => `\n     ${q.n}, ${q.k}: ${q.x}`).join('')}`,
    ).join('\n');
  },
  reportsGump(m) {
    const L = this.openReports();
    this.gump(
      m,
      {
        key: 'reps',
        ti: 'Segnalazioni',
        w: 420,
        el: L.length
          ? [
              {
                k: 'list',
                l: L.slice()
                  .reverse()
                  .map((r) => ({
                    x: `${r.who}, da ${r.by}`,
                    s: `${r.why}\n${ago(this.now - r.t)}`,
                    b: [['r' + r.id, 'Apri']],
                  })),
              },
            ]
          : [{ k: 'p', x: 'Nessuna segnalazione aperta.' }],
      },
      (b) => {
        const r = b && this.reports.find((q) => q.id === +b.slice(1));
        if (r) this.reportCard(m, r);
      },
    );
  },
  reportCard(m, r) {
    if (!this.sess(m)?.admin) return;
    const all = this.reports.filter((q) => q.wa === r.wa).length;
    this.gump(
      m,
      {
        key: 'reps',
        ti: `Segnalazione ${r.id}`,
        w: 420,
        el: [
          {
            k: 'kv',
            l: [
              ['Segnalato', `${r.who} (${r.wa})`],
              ['Da', `${r.by} (${r.ba})`],
              ['Quando', ago(this.now - r.t)],
              ['Dove', r.at || '?'],
              ['Segnalazioni ricevute', all],
            ],
          },
          { k: 'note', x: r.why, u: 1 },
          r.ear.length
            ? { k: 'note', x: r.ear.map((q) => `${q.n} (${q.k}): ${q.x}`).join('\n'), u: 1 }
            : { k: 'p', x: 'Non risulta che gli abbia detto qualcosa in questa sessione.' },
          {
            k: 'menu',
            l: [
              ['mute', 'Silenzia per un’ora'],
              ['ban', 'Blocca per un giorno'],
              ['go', 'Vai sul posto'],
              ['ok', 'Archivia'],
              ['<', 'Torna all’elenco'],
            ],
          },
        ],
      },
      (b) => {
        if (!b || !this.sess(m)?.admin) return;
        if (b === 'go') return this.teleport(m, r.x, r.y);
        if (b === 'mute' || b === 'ban') {
          const x = this.moderate
            ? this.moderate(b === 'mute' ? 'silenzia' : 'blocca', [`@${r.wa}`, b === 'mute' ? '1h' : '1g'], m.name)
            : 'Serve solo sul server: qui giochi da solo.';
          this.sys(m, x, GOLD);
          r.ok = m.name;
        }
        if (b === 'ok') r.ok = m.name;
        this.reportsGump(m);
      },
    );
  },
};

export default (W) => {
  const P = W.prototype,
    { playerLogin, logout, toJSON, load, partyInvite, startTrade } = P;
  Object.assign(P, M);
  P.playerLogin = function lg(m) {
    playerLogin.call(this, m);
    // chi rientra subito dopo una caduta non va annunciato di nuovo
    if (this.now - (m.offAt || 0) > MIN)
      for (const s of this.sessions) {
        const o = s.mob;
        if (o && o !== m && this.isPal(o, m) && this.hears(m, o) && (!m.hideOn || this.isPal(m, o)))
          this.sys(o, `${m.name} è in linea.`, '#5affc0');
      }
    const B = (m.mbox || []).filter((q) => !q.rd);
    if (B.length) {
      this.sys(m, B.length > 1 ? `Hai ${B.length} messaggi nuovi:` : 'Hai un messaggio nuovo:', PINK);
      for (const q of B) {
        this.sys(m, `${q.n}, ${ago(this.now - q.t)}: ${q.x}`, q.f ? PINK : GOLD);
        q.rd = 1;
      }
    }
    const n = this.sess(m)?.admin && this.openReports().length;
    if (n) this.sys(m, `Segnalazioni aperte: ${n}. Scrivi [segnalazioni.`, GOLD);
  };
  P.logout = function bye(s) {
    if (s.mob) s.mob.offAt = this.now;
    return logout.call(this, s);
  };
  P.partyInvite = function inv(m, o) {
    if (o?.pl && (!this.hears(m, o) || this.ignores(m, o)))
      return this.sys(m, `${o.name} non accetta inviti da te in questo momento.`, RED);
    return partyInvite.call(this, m, o);
  };
  P.startTrade = function tr(a, b, it) {
    if (!this.hears(a, b)) {
      this.sys(a, `${b.name} non accetta scambi da te in questo momento.`, RED);
      return this.giveItem(a, it);
    }
    return startTrade.call(this, a, b, it);
  };
  P.toJSON = function tj() {
    return { ...toJSON.call(this), reports: this.reports || [] };
  };
  P.load = function ld(d) {
    load.call(this, d);
    this.reports = d?.reports || [];
  };
};
