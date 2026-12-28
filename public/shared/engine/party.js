// Gruppi: fino a sei persone che si vedono la vita, si trovano sulla mappa, si parlano e chiudono insieme gli incarichi.
import { dist } from '../const.js';
const MAX = 6;
const M = {
  partyOf(m) {
    return this.parties?.find((p) => p.ids.includes(m.id)) || null;
  },
  partyNear(m, r) {
    const p = this.partyOf(m);
    return p
      ? p.ids.map((i) => this.players.get(i)).filter((o) => o && o !== m && this.sess(o) && !o.dead && dist(o, m) <= r)
      : [];
  },
  partySay(m, x) {
    const p = this.partyOf(m);
    if (!p) return this.sys(m, 'Non sei in un gruppo. Premi G per crearne uno.');
    if (this.noVoice(m)) return;
    for (const i of p.ids) {
      const o = this.players.get(i);
      if (!o || !this.hears(m, o)) continue;
      const s = this.sess(o);
      if (s) this.out(s, { t: 'sys', x: `[Gruppo] ${m.name}: ${x}`, w: ['Gruppo', m.name, x], c: '#7dc8ff' });
      this.earmark(s, m, x, 'in gruppo');
    }
  },
  partyAll(p, x) {
    for (const i of p.ids) {
      const o = this.players.get(i);
      if (o) this.sys(o, x, '#7dc8ff');
    }
  },
  partyMenu(m) {
    const p = this.partyOf(m),
      lead = !p || p.ids[0] === m.id,
      el = [
        {
          k: 'p',
          x: p
            ? 'Scrivi “/p messaggio” per parlare al gruppo. Chi è vicino divide l’avanzamento degli incarichi di caccia.'
            : 'Invita qualcuno che hai davanti: vedrai la sua vita e la sua posizione sulla mappa.',
        },
      ];
    if (p)
      el.push({
        k: 'list',
        l: p.ids.map((i, k) => {
          const o = this.players.get(i);
          return {
            x: (o?.name || '?') + (k ? '' : ' (guida)'),
            u: o?.name,
            s: o && this.sess(o) ? `${this.map.regionName(o.x, o.y) || 'in viaggio'}` : 'non in linea',
            b: lead && i !== m.id ? [['k' + i, 'Allontana']] : [],
          };
        }),
      });
    const b = [];
    if (lead && (p?.ids.length || 1) < MAX) b.push(['inv', 'Invita']);
    if (p) b.push(['out', 'Lascia il gruppo']);
    if (b.length) el.push({ k: 'btns', l: b });
    this.gump(m, { key: 'party', ti: 'Gruppo', w: 320, el }, (q) => {
      if (q === 'inv') {
        this.sys(m, 'Chi vuoi invitare?');
        this.target(m, { k: 'mob' }, (r) => this.partyInvite(m, r?.m));
      } else if (q === 'out') this.partyLeave(m);
      else if (q?.[0] === 'k') {
        const o = this.players.get(+q.slice(1)),
          P = this.partyOf(m);
        if (o && P && P.ids[0] === m.id && this.partyOf(o) === P) this.partyLeave(o);
      }
    });
  },
  partyInvite(m, o) {
    if (!o?.pl || o === m || !this.sess(o)) return this.sys(m, 'Puoi invitare solo altri giocatori.');
    if (this.partyOf(o)) return this.sys(m, `${o.name} è già in un gruppo.`);
    const p = this.partyOf(m);
    if (p && (p.ids[0] !== m.id || p.ids.length >= MAX)) return this.sys(m, 'Non puoi invitare altre persone.');
    this.sys(m, `Hai invitato ${o.name}.`);
    this.gump(
      o,
      {
        key: 'pinv',
        ti: 'Invito',
        w: 280,
        el: [
          { k: 'p', x: `${m.name} ti invita nel suo gruppo.` },
          {
            k: 'btns',
            l: [
              ['ok', 'Accetta'],
              ['no', 'Rifiuta'],
            ],
          },
        ],
      },
      (b) => {
        if (b !== 'ok') return this.sys(m, `${o.name} ha rifiutato.`);
        if (this.partyOf(o) || !this.sess(m)) return;
        let P = this.partyOf(m);
        if (!P) {
          P = { ids: [m.id] };
          (this.parties = this.parties || []).push(P);
        }
        if (P.ids.length >= MAX) return this.sys(o, 'Il gruppo è pieno.');
        P.ids.push(o.id);
        this.partyAll(P, `${o.name} si unisce al gruppo.`);
      },
    );
  },
  partyLeave(m) {
    const p = this.partyOf(m);
    if (!p) return;
    this.partyAll(p, `${m.name} lascia il gruppo.`);
    p.ids = p.ids.filter((i) => i !== m.id);
    if (p.ids.length < 2) {
      this.partyAll(p, 'Il gruppo si è sciolto.');
      this.parties = this.parties.filter((q) => q !== p);
    }
  },
  partyTick(m, s) {
    if (s.ptyT > this.now) return;
    s.ptyT = this.now + 700;
    const p = this.partyOf(m),
      l = p
        ? p.ids
            .filter((i) => i !== m.id)
            .map((i) => {
              const o = this.players.get(i),
                on = o && this.sess(o);
              return on
                ? [
                    i,
                    o.name,
                    o.dead ? 0 : Math.ceil((o.hits / o.maxHits) * 100),
                    Math.ceil((o.mana / Math.max(1, o.maxMana)) * 100),
                    o.x,
                    o.y,
                  ]
                : [i, o?.name || '?', -1, 0, 0, 0];
            })
        : [],
      k = JSON.stringify(l);
    if (k === (s.ptyK || '[]')) return;
    s.ptyK = k;
    this.out(s, { t: 'pty', l });
  },
};
export default (W) => Object.assign(W.prototype, M);
