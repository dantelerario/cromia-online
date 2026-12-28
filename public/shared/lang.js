// Lingue. L'italiano è la lingua in cui il gioco è scritto: motore, server e salvataggi usano sempre quella.
// Chi gioca in inglese traduce le frasi solo quando le mostra, quindi sullo stesso server ognuno ha la sua lingua.
// Il dizionario (`lang/en.js`) è un elenco di coppie [italiano, inglese]. {0}, {1}… sono i pezzi che cambiano:
// quello che ci cade dentro si traduce a sua volta. {0#} in italiano accetta solo un numero, {0!} in inglese vuol dire
// «lascialo com'è» (parole e nomi scelti da chi gioca).
import { ITEMS, METALS, QUALITY } from './items.js';
import { RANKS } from './skills.js';

export const LANGS = { it: 'Italiano', en: 'English' };
export const LOCALE = { it: 'it-IT', en: 'en-US' };

const letters = (s) => s.replace(/[^\p{L}]/gu, '').length;
const up = (s) => s && s[0].toUpperCase() + s.slice(1);
const low = (s) => s && s[0].toLowerCase() + s.slice(1);
const isUp = (c) => c !== c.toLowerCase();
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const HOLE = /\{(\d)([!#]?)\}/;
const WEAK = 4; // con meno lettere fisse di così un modello è troppo generico: si prova per ultimo

export class Dict {
  // tidy: ritocchi della lingua a frase finita, come i singolari
  constructor(pairs, names = new Set(), tidy = (s) => s) {
    this.tidy = tidy;
    this.exact = new Map();
    this.forms = new Map(); // modelli da riempire a mano, con fill()
    this.fold = new Map(); // tutto minuscolo -> [italiano, inglese]
    this.pats = [];
    this.names = names; // nomi di giocatori: non si traducono mai
    this.memo = new Map();
    for (const [a, b, only] of pairs) only ? this.forms.set(a, b) : this.add(a, b);
    // «Bruno ha chiuso una caccia.» torna nelle chiacchiere come «quello che ha chiuso…» e «dicono che hai chiuso…»
    for (const [a, b] of pairs) {
      const q = /^\{0\} ha (.+)\.$/.exec(a),
        z = /^\{0!?\} (.+)\.$/.exec(b);
      if (q && z) for (const v of ['ha', 'hai']) this.add(`${v} ${q[1]}`, z[1]);
    }
    // «un drone vespa» serve anche senza articolo: «resti di drone vespa»
    for (const [a, b] of [...this.exact]) {
      const q = /^(?:un[oa]? |un’|il |lo |la |l’|i |gli |le )(.+)$/i.exec(a),
        z = /^(?:an? |the )(.+)$/i.exec(b);
      if (q && z && !this.fold.has(q[1].toLowerCase()) && !/[.!?]$/.test(a)) this.put(q[1], z[1]);
    }
    this.pats.sort((p, q) => q.w - p.w);
    this.strong = this.pats.filter((p) => p.w >= WEAK);
    this.weak = this.pats.filter((p) => p.w < WEAK);
    // nomi degli oggetti: si compongono come in `itemName`, ma in inglese l'ordine è un altro
    this.goods = new Map();
    for (const k in ITEMS)
      for (const n of [ITEMS[k].n, ITEMS[k].np]) if (n) this.goods.set(n.toLowerCase(), this.word(n) ?? n);
    this.metal = METALS.map((q) => [` di ${q.n.toLowerCase()}`, (this.word(q.n) ?? q.n).toLowerCase()]);
    this.qual = Object.values(QUALITY)
      .filter(Boolean)
      .map((q) => [` ${q}`, this.word(q) ?? q]);
  }
  put(a, b) {
    if (!this.exact.has(a)) this.exact.set(a, b);
    const f = a.toLowerCase();
    if (!this.fold.has(f)) this.fold.set(f, [a, b]);
  }
  add(a, b) {
    a = a.trim();
    b = b.trim();
    // la virgola in testa si toglie se la frase arriva già divisa
    const p = /^[,:] /.exec(a)?.[0];
    if (p && b.startsWith(p)) this.add(a.slice(2), b.slice(2));
    if (!HOLE.test(a)) return this.put(a, b);
    this.forms.set(a, b);
    const ids = [];
    let re = '';
    for (const s of a.split(/(\{\d#?\})/)) {
      const q = HOLE.exec(s);
      if (q) ids.push(+q[1]);
      re += !q ? esc(s) : q[2] ? '([\\d.,]+)' : '([\\s\\S]*?)';
    }
    this.pats.push({
      re: new RegExp(`^${re}$`, 'iu'),
      cs: new RegExp(`^${re}$`, 'u'),
      ids,
      out: b.split(/(\{\d!?\})/).map((s) => {
        const q = HOLE.exec(s);
        return q ? { i: +q[1], raw: !!q[2] } : s;
      }),
      c: a[0],
      // un numero obbligato è più preciso di un pezzo qualsiasi
      w: letters(a.replace(/\{\d#?\}/g, '')) + (a.match(/#\}/g)?.length || 0) / 10,
      nl: a.includes('\n'),
    });
  }
  // una frase intera, con le maiuscole di come è scritta
  word(s) {
    const x = this.exact.get(s);
    if (x != null) return x;
    const f = s.toLowerCase(),
      q = this.fold.get(f);
    if (!q) return null;
    if (s === f) return q[1].toLowerCase();
    if (s === s.toUpperCase()) return q[1].toUpperCase();
    return isUp(s[0]) ? up(q[1]) : low(q[1]);
  }
  // «3 lingotti di rame», «katana di tungsteno eccezionale serie Guardia»
  good(s) {
    const n = /^(\d+) /.exec(s)?.[0] || '';
    let t = s.slice(n.length),
      cut = t.length,
      b;
    const f = t.toLowerCase();
    for (;;) {
      b = this.goods.get(f.slice(0, cut));
      if (b) break;
      cut = f.lastIndexOf(' ', cut - 1);
      if (cut <= 0) return null;
    }
    let r = f.slice(cut),
      m = '',
      q = '',
      o = '';
    for (const [a, e] of this.metal) if (r === a || r.startsWith(a + ' ')) [m, r] = [e + ' ', r.slice(a.length)];
    for (const [a, e] of this.qual) if (r === a || r.startsWith(a + ' ')) [q, r] = [e + ' ', r.slice(a.length)];
    if (r) {
      o = this.word(t.slice(t.length - r.length).trim());
      if (o == null) return null;
      o = ' ' + o;
    }
    t = n + q + m + b + o;
    return isUp(s[0]) && !n ? up(t) : t;
  }
  // «Veterano Samurai di Strada»: grado e mestiere
  rank(s) {
    const r = RANKS.find(([, n]) => s.startsWith(n + ' '))?.[1],
      x = r && this.word(s.slice(r.length + 1));
    return x == null ? null : `${this.word(r)} ${x}`;
  }
  // Ogni regola restituisce [testo, pezzi rimasti in italiano]: vince quella che ne lascia meno.
  match(s, L) {
    let best = null;
    for (const p of L) {
      if (p.nl && !s.includes('\n')) continue;
      const m = p.re.exec(s);
      if (!m) continue;
      const v = [];
      p.ids.forEach((i, k) => (v[i] = m[k + 1]));
      let left = 0,
        r = '';
      for (const q of p.out)
        if (typeof q === 'string') r += q;
        else if (q.raw) r += v[q.i];
        else {
          const [x, n] = this.full(v[q.i]);
          r += x;
          left += n;
        }
      // a parità di altro vince chi ha anche le stesse maiuscole
      if (!p.cs.test(s)) left += 0.1;
      if (/\p{L}/u.test(p.c) && /\p{L}/u.test(s[0]) && isUp(p.c) !== isUp(s[0])) r = isUp(s[0]) ? up(r) : low(r);
      if (!best || left < best[1]) best = [r, left];
      if (!left) break;
    }
    return best;
  }
  // pezzi separati: basta che se ne riconosca uno
  parts(s, cut, glue) {
    const L = s.split(cut);
    if (L.length < 2) return null;
    let ok = false,
      left = 0;
    const R = L.map((q) => {
      const r = this.one(q.trim());
      if (r) ok = true;
      left += r ? r[1] : this.known(q) ? 0 : 1;
      return r ? r[0] : q;
    });
    return ok ? [R.join(glue), left] : null;
  }
  known(s) {
    return !/\p{L}/u.test(s) || this.names.has(s.trim());
  }
  // una frase senza spazi intorno, o null se non la si riconosce
  one(s, strict) {
    if (!s || this.known(s)) return null;
    const x = this.word(s) ?? this.good(s) ?? this.rank(s);
    if (x != null) return [x, 0];
    const q = /^([*«“[(])([\s\S]+)([*»”\])])$/.exec(s);
    if (q && '*«“[('.indexOf(q[1]) === '*»”])'.indexOf(q[3])) {
      const r = this.one(q[2], strict);
      if (r) return [(q[1] === '«' ? '“' : q[1]) + r[0] + (q[3] === '»' ? '”' : q[3]), r[1]];
    }
    // canale davanti alla frase: «[Gilda] …»
    const c = /^\[([^\]]+)\] ([\s\S]+)$/.exec(s),
      k = c && this.word(c[1]);
    if (k != null) {
      const [r, n] = this.full(c[2], strict);
      return [`[${k}] ${r}`, n];
    }
    let best = null;
    const nl = s.includes('\n'),
      tries = nl
        ? [
            () =>
              this.match(
                s,
                this.strong.filter((p) => p.nl),
              ),
            () => this.parts(s, '\n', '\n'),
          ]
        : [
            () => this.match(s, this.strong),
            () => this.parts(s, /(?<=[.!?…][»”]?)\s+/, ' '),
            () => this.parts(s, '; ', '; '),
            () => this.match(s, this.weak),
            () => this.parts(s, ', ', ', '),
          ];
    for (const f of strict ? tries.slice(0, 1) : tries) {
      const r = f();
      if (r && (!best || r[1] < best[1])) best = r;
      if (best && !best[1]) break;
    }
    return best;
  }
  full(s, strict) {
    s = String(s ?? '');
    const k = strict ? '\u0000' + s : s,
      c = this.memo.get(k);
    if (c) return c;
    const [, a, x, z] = /^(\s*)([\s\S]*?)(\s*)$/.exec(s),
      r = this.one(x, strict),
      o = r ? [a + this.tidy(r[0]) + z, r[1]] : [s, this.known(x) ? 0 : 1];
    if (this.memo.size > 6000) this.memo.clear();
    this.memo.set(k, o);
    return o;
  }
  text(s, strict) {
    // «Zaino» da solo è un'etichetta anche se in giro c'è chi si chiama così; dentro una frase invece vince il nome
    if (this.names.has(s)) return this.word(s) ?? s;
    const [r, left] = this.full(s, strict);
    if (left >= 1) this.miss?.(s, r);
    return r;
  }
}

// --- lingua di chi guarda ---
let cur = 'it',
  D = null;
const loaded = new Map(),
  names = new Set();
export async function loadLang(k) {
  if (k === 'it') return null;
  if (!loaded.has(k)) loaded.set(k, await import(`./lang/${k}.js`).then((m) => new Dict(m.default, names, m.tidy)));
  return loaded.get(k);
}
export async function setLang(k) {
  D = await loadLang(LANGS[k] ? k : 'it');
  cur = D ? k : 'it';
  return cur;
}
export const lang = () => cur;
export const locale = () => LOCALE[cur];
// frase del gioco nella lingua scelta; `strict` rinuncia alle regole più larghe, per le frasi che possono essere di un giocatore
export const tr = (s, strict) => (D && typeof s === 'string' ? D.text(s, strict) : s);
// come tr() su un modello, ma ciò che ci si mette dentro resta com'è: nomi e parole di chi gioca
export const fill = (t, ...a) => (D?.forms.get(t) ?? t).replace(/\{(\d)!?\}/g, (_, i) => a[i]);
// testo del motore che può essere soltanto il nome di qualcuno, come una riga di classifica
export const named = (s) => (names.has(s) ? s : tr(s));
export function isPlayer(n) {
  if (!n || names.has(n)) return;
  names.add(n);
  for (const d of loaded.values()) d.memo.clear();
}
// il motore cerca oggetti e droni per nome in tutte le lingue caricate
export const inAnyLang = (s) => [s, ...[...loaded.values()].map((d) => d.text(s))].join('\n').toLowerCase();
