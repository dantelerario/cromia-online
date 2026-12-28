// Comandi da Game Master: si scrivono in chat con [ davanti. Solo per gli account amministratori.
import { ITEMS } from '../items.js';
import { MOBS } from '../mobs.js';
import { SKILLS, SKILL_IDS } from '../skills.js';
import { SPELL_IDS } from '../spells.js';
import { CITIES, DUNGEONS } from '../map.js';
import { clamp } from '../const.js';
import { inAnyLang } from '../lang.js';

const HELP =
  '[gm, [add <oggetto> [n], [spawn <creatura>, [vai <x> <y>|<luogo>, [tele, [porta <nome>, [vaida <nome>, [res, [uccidi, [rimuovi, [skill <nome> <v>, [tutte <v>, [stat <for> <des> <int>, [deck, [invisibile, [annuncia <testo>, [chi, [ora, [salva, [espelli <nome>, [blocca <nome> [durata] [motivo], [sblocca <nome>, [silenzia <nome> [durata], [voce <nome>, [bloccalinea <nome> [durata], [sbloccalinea <nome>, [puniti, [segnalazioni, [torneo [minuti], [password <nome>, [oggetti, [creature';

// gli stessi comandi in inglese
const EN = {
  items: 'oggetti',
  creatures: 'creature',
  go: 'vai',
  bring: 'porta',
  goto: 'vaida',
  kill: 'uccidi',
  remove: 'rimuovi',
  all: 'tutte',
  invisible: 'invisibile',
  announce: 'annuncia',
  who: 'chi',
  time: 'ora',
  save: 'salva',
  kick: 'espelli',
  ban: 'blocca',
  unban: 'sblocca',
  mute: 'silenzia',
  unmute: 'voce',
  banline: 'bloccalinea',
  unbanline: 'sbloccalinea',
  punished: 'puniti',
  reports: 'segnalazioni',
  tournament: 'torneo',
};
// un nome cercato in italiano o in inglese
const named = (n, q) => !!q && inAnyLang(n).includes(q.toLowerCase());

export default (W) => {
  W.prototype.command = function command(m, line) {
    const s = this.sess(m);
    if (!s?.admin) return false;
    const [c0, ...a] = line.trim().split(/\s+/),
      c = Object.hasOwn(EN, (c0 || '').toLowerCase()) ? EN[c0.toLowerCase()] : c0,
      say = (x) => this.sys(m, x, '#ffe14d'),
      rest = a.join(' '),
      who = (n) =>
        [...this.sessions].map((q) => q.mob).find((p) => p && p.name.toLowerCase() === String(n).toLowerCase());
    switch ((c || '').toLowerCase()) {
      case 'aiuto':
      case 'help':
      case '':
        say(HELP);
        break;
      case 'gm':
        m.gm = !m.gm;
        say(m.gm ? 'Modalità GM attiva: sei intoccabile e vedi tutto.' : 'Modalità GM disattivata.');
        this.refreshView(s);
        m.dSt = true;
        break;
      case 'add':
        if (!ITEMS[a[0]] || a[0] === 'field') return (say('Oggetto sconosciuto. Scrivi [oggetti per la lista.'), true);
        {
          const o = {};
          if (a[0] === 'housedeed') o.ht = a[1] || 'small';
          if (a[0] === 'shard') o.sp = a[1] || 'recall';
          this.give(m, a[0], ITEMS[a[0]].st && !o.sp ? clamp(+a[1] || 1, 1, 60000) : 1, o);
        }
        break;
      case 'oggetti':
        say(Object.keys(ITEMS).join(' '));
        break;
      case 'creature':
        say(Object.keys(MOBS).join(' '));
        break;
      case 'spawn':
        {
          const q = a.join(' ').toLowerCase(),
            tp = MOBS[a[0]] ? a[0] : Object.keys(MOBS).find((k) => named(MOBS[k].n, q));
          if (!tp) return (say('Creatura sconosciuta. Scrivi [creature per la lista.'), true);
          if (MOBS[tp].swim) {
            if (!this.surface(m, tp, m.x, m.y)) say('Serve l’acqua.');
            break;
          }
          const p = this.freeNear(m.x, m.y, 3);
          if (p) this.spawnMob(tp, p[0], p[1]);
        }
        break;
      case 'vai': {
        const x = +a[0],
          y = +a[1];
        if (Number.isFinite(x) && Number.isFinite(y)) this.teleport(m, x, y);
        else {
          const q = CITIES.find((k) => named(k.n, rest)),
            d = DUNGEONS.find((k) => named(k.n, rest));
          if (q) this.teleport(m, q.plaza.x + 9, q.plaza.y + 14);
          else if (d) this.teleport(m, d.ex, d.ey + 2);
          else say('Luogo sconosciuto.');
        }
        break;
      }
      case 'tele':
        this.target(m, { k: 'loc' }, (r) => r && this.teleport(m, r.x, r.y));
        break;
      case 'porta': {
        const p = who(rest);
        if (p) this.teleport(p, m.x, m.y);
        else say('Giocatore non trovato.');
        break;
      }
      case 'vaida': {
        const p = who(rest);
        if (p) this.teleport(m, p.x, p.y);
        else say('Giocatore non trovato.');
        break;
      }
      case 'res':
        this.target(m, { k: 'mob' }, (r) => {
          if (r?.m?.pl) {
            this.resurrect(r.m);
            this.heal(r.m, 999);
          }
        });
        break;
      case 'uccidi':
        this.target(m, { k: 'mob' }, (r) => {
          if (r?.m) {
            r.m.gm = 0;
            this.damage(r.m, 99999, m, 'guard');
          }
        });
        break;
      case 'rimuovi':
        this.target(m, { k: 'any' }, (r) => {
          if (r?.i) this.del(r.i);
          else if (r?.m && !r.m.pl) this.deleteMob(r.m);
        });
        break;
      case 'skill': {
        const k = SKILL_IDS.find(
          (q) =>
            q === a[0] ||
            inAnyLang(SKILLS[q].name)
              .split('\n')
              .some((n) => n.startsWith((a.slice(0, -1).join(' ') || a[0] || '').toLowerCase())),
        );
        if (!k) return (say('Abilità sconosciuta.'), true);
        m.skills[k] = clamp(+a.at(-1) || 0, 0, 100);
        s.dSk.add(k);
        m.dSt = true;
        break;
      }
      case 'tutte':
        for (const k of SKILL_IDS) {
          m.skills[k] = clamp(+a[0] || 0, 0, 100);
          s.dSk.add(k);
        }
        m.dSt = true;
        break;
      case 'stat':
        ['str', 'dex', 'int'].forEach((k, i) => {
          if (a[i]) m[k] = clamp(+a[i], 10, 100);
        });
        this.recalc(m);
        m.hits = m.maxHits;
        m.stam = m.maxStam;
        m.mana = m.maxMana;
        break;
      case 'deck':
        this.give(m, 'deck', 1, { sp: [...SPELL_IDS] });
        break;
      case 'invisibile':
        m.hidden = m.hidden ? 0 : 1;
        this.mobChanged(m);
        m.dSt = true;
        break;
      case 'annuncia':
        this.cast({ t: 'sys', x: `[CromiaSec] ${rest}`, c: '#ffe14d', big: 1 });
        break;
      case 'chi':
        say(
          [...this.sessions]
            .filter((q) => q.mob)
            .map((q) => `${q.mob.name} (${this.map.regionName(q.mob.x, q.mob.y)})`)
            .join(', '),
        );
        break;
      case 'ora':
        this.epoch -= 6 * 60000;
        this.cast({ t: 'time', time: this.now - this.epoch });
        break;
      case 'salva':
        if (this.onSave) {
          this.onSave();
          say('Mondo salvato.');
        }
        break;
      case 'torneo':
        if (!this.cupOpen(clamp(+a[0] || 5, 0.2, 120))) say('C’è già un torneo aperto o in corso.');
        break;
      case 'segnalazioni':
        this.reportsGump(m);
        break;
      case 'espelli': {
        const p = who(rest);
        if (p?.s) {
          const q = p.s;
          this.out(q, { t: 'kick', x: 'Sei stato espulso da un amministratore.' });
          this.flush(q);
          this.logout(q);
          q.drop?.();
        } else say('Giocatore non trovato.');
        break;
      }
      case 'blocca':
      case 'sblocca':
      case 'silenzia':
      case 'voce':
      case 'bloccalinea':
      case 'sbloccalinea':
      case 'puniti':
      case 'password':
        say(this.moderate ? this.moderate(c.toLowerCase(), a, m.name) : 'Serve solo sul server: qui giochi da solo.');
        break;
      default:
        say('Comando sconosciuto. Scrivi [aiuto.');
    }
    return true;
  };
};
