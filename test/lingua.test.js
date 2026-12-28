// Lingua inglese: ogni frase del codice ha la sua traduzione, le frasi composte dal motore si traducono intere,
// le parole di chi gioca restano come sono, e in chat valgono anche i comandi inglesi.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { Dict, fill, inAnyLang, isPlayer, lang, named, setLang, tr } from '../public/shared/lang.js';
import pairs from '../public/shared/lang/en.js';
import { ITEMS } from '../public/shared/items.js';
import { MOBS } from '../public/shared/mobs.js';
import { MOVES } from '../public/shared/moves.js';
import { SKILLS } from '../public/shared/skills.js';
import { SPELLS } from '../public/shared/spells.js';
import { VEH } from '../public/shared/vehicles.js';
import { CITIES, DUNGEONS, REGIONS, STATICS } from '../public/shared/map.js';
import { Bot, makeWorld } from './helpers.js';
import { browser, Player } from './browser-kit.js';
import { Server } from './server-kit.js';

const root = path.join(import.meta.dirname, '..');
const holes = (s) => (s.match(/\{\w+/g) || []).sort().join();

test('dizionario: niente doppioni, niente vuoti, stessi pezzi variabili nelle due lingue', () => {
  const seen = new Set();
  for (const [a, b] of pairs) {
    assert.ok(a && b, `coppia vuota: ${a}`);
    assert.ok(!seen.has(a), `doppione: ${a}`);
    seen.add(a);
    for (const h of b.match(/\{\w+/g) || []) assert.ok(holes(a).includes(h), `«${h}}» non c’è in: ${a}`);
    assert.equal((a.match(/\n/g) || []).length, (b.match(/\n/g) || []).length, `righe diverse: ${a}`);
  }
});

// --- tutte le frasi scritte nel codice ---
// testi che il giocatore non vede, o che sono uguali in tutte le lingue
const ONLY = {
  'server.js': /^(Il server|Troppi|Da questa linea|La password|Errore del server|Il collegamento)/,
};
const FILES = [
  ...['ui', 'classicui', 'desk', 'game', 'main', 'net', 'keys', 'drive', 'chase', 'worldmap', 'figure', 'tracks'].map(
    (f) => `public/js/${f}.js`,
  ),
  ...['public/shared', 'public/shared/engine'].flatMap((d) =>
    fs
      .readdirSync(path.join(root, d))
      .filter((f) => f.endsWith('.js') && f !== 'lang.js')
      .map((f) => `${d}/${f}`),
  ),
  'server/accounts.js',
  'server/moderation.js',
  'server/server.js',
];
const ids = new Set([...Object.keys(MOBS), ...Object.keys(MOVES), ...Object.keys(ITEMS)]);
// una frase è italiano da tradurre se ha uno spazio, un accento o un’iniziale maiuscola, e non è una sigla, un colore o un elenco di id
const phrase = (s) => {
  const x = s.replace(/\{\d\}/g, ' ').trim();
  if (
    !/[a-zà-ú]{3}/i.test(x) ||
    /^[\x20-\x7e]*[#<>{};=]|^--|px|sans-serif|^width:|rgba?\(|\[data-|^\(|^[-:|.\dA-G# ]+$/.test(x)
  )
    return false;
  if (/^[a-z\d_.\-:/|+* ]+$/.test(x)) {
    // tutto minuscolo e senza accenti: classi e id, a meno che non ci siano parole italiane riconoscibili
    if (x.split(/\s+/).every((w) => ids.has(w) || w.length < 3)) return false;
    return (
      /(^| )(un[oa]?|di|del|della|dei|da|in|con|per|non|a|al|alla|il|la|i|e|sei|hai|ha|più) /.test(` ${x} `) &&
      / /.test(x)
    );
  }
  return / |[à-ú]|^[A-Z][a-z]{3}/.test(x);
};
// nomi propri, brani di codice e parole che in inglese non cambiano
const SAME =
  /^(Key|Digit|Arrow|Shift|Numpad|Control|Escape|Enter|Backspace|Backquote|Bracket|Semicolon|Comma|Period|Page|Home|Insert|Delete|Space|Europe\/|text\/|application\/|default-src|Ctrl\+$|Lingua \/ Language$|[a-z]+-[a-z]+$)/;

test('ogni frase del codice ha la traduzione inglese', async (t) => {
  let acorn;
  try {
    acorn = (await import('prettier/plugins/acorn')).parsers.acorn;
  } catch {
    return t.skip('manca prettier: npm install');
  }
  const D = new Dict(pairs),
    known = (s) =>
      D.forms.has(s.trim()) || D.forms.has(s.trim().replace(/\{(\d)\}/g, '{$1#}')) || D.word(s.trim()) != null,
    isStr = (q) =>
      (q.type === 'Literal' && typeof q.value === 'string') ||
      q.type === 'TemplateLiteral' ||
      (q.type === 'BinaryExpression' && q.operator === '+' && (isStr(q.left) || isStr(q.right))),
    miss = [];
  for (const f of FILES) {
    const src = fs.readFileSync(path.join(root, f), 'utf8'),
      only = ONLY[path.basename(f)],
      names = /engine\/ai\.js$/.test(f), // elenco dei nomi di battesimo
      add = (s, at) => {
        if (!phrase(s) || SAME.test(s) || known(s) || (only && !only.test(s))) return;
        if (names && /^[A-Z][a-z]+$/.test(s)) return;
        miss.push(`${f}:${src.slice(0, at).split('\n').length} ${JSON.stringify(s)}`);
      },
      walk = (n) => {
        if (!n || typeof n !== 'object') return;
        if (Array.isArray(n)) return n.forEach(walk);
        if (/^(Import|ExportAll)/.test(n.type) || (n.type === 'ExportNamedDeclaration' && n.source)) return;
        if (
          n.type === 'CallExpression' &&
          /^(console|log|report|safe|error|everySlow)$/.test(
            n.callee.object?.name || n.callee.name || n.callee.property?.name,
          )
        ) {
          // registro del server e nomi dei lavori periodici: li legge solo chi gestisce il gioco
          n.arguments.forEach((q) => !isStr(q) && walk(q));
          return;
        }
        if (isStr(n)) {
          const inner = [];
          let s = '';
          const go = (q) => {
            if (q.type === 'Literal') s += q.value;
            else if (q.type === 'TemplateLiteral')
              q.quasis.forEach((z, i) => {
                s += z.value.cooked;
                if (q.expressions[i]) go(q.expressions[i]);
              });
            else if (isStr(q)) (go(q.left), go(q.right));
            else {
              s += `{${inner.length}}`;
              inner.push(q);
            }
          };
          go(n);
          add(s, n.start);
          return inner.forEach(walk);
        }
        for (const k in n) {
          if (k === 'loc' || k === 'range' || k === 'comments' || k === 'tokens') continue;
          if ((n.type === 'Property' && k === 'key' && !n.computed) || (n.type === 'SwitchCase' && k === 'test'))
            continue;
          if (n[k] && typeof n[k] === 'object' && !(n[k] instanceof RegExp)) walk(n[k]);
        }
      };
    walk(await acorn.parse(src, {}));
  }
  assert.deepEqual(miss, [], `aggiungi queste frasi a public/shared/lang/en.js:\n${miss.join('\n')}`);
});

test('nomi di oggetti, creature, luoghi, abilità e programmi: tutti in inglese', () => {
  const D = new Dict(pairs),
    same = new Set(['Cromia', 'Kelvin', 'Arena Zero']),
    miss = [];
  const see = (n, where) => n && D.word(n) == null && !same.has(n) && miss.push(`${where}: ${n}`);
  for (const k in ITEMS) (see(ITEMS[k].n, 'oggetto'), see(ITEMS[k].np, 'oggetto'));
  for (const k in MOBS) {
    see(MOBS[k].n, 'creatura');
    for (const x of [MOBS[k].say || []].flat()) if (typeof x === 'string') see(x, 'battuta');
  }
  for (const q of CITIES) (see(q.n, 'città'), q.b?.forEach?.((b) => see(b.n, 'edificio')));
  for (const q of DUNGEONS) see(q.n, 'sotterraneo');
  for (const q of REGIONS) see(q[2], 'regione');
  for (const q of Object.values(STATICS)) see(q?.n, 'arredo');
  for (const q of Object.values(SKILLS)) [q.name, q.group, q.title, q.d, q.up].forEach((n) => see(n, 'abilità'));
  for (const q of Object.values(SPELLS)) (see(q.n, 'programma'), see(q.d, 'programma'));
  for (const q of Object.values(MOVES)) (see(q.n, 'mossa'), see(q.d, 'mossa'));
  for (const q of Object.values(VEH)) (see(q.n, 'mezzo'), see(q.d, 'mezzo'));
  assert.deepEqual(miss, []);
});

test('frasi composte dal motore: si traducono anche i pezzi, nell’ordine inglese', () => {
  const D = new Dict(pairs);
  for (const [a, b] of [
    ['3 lingotti di rame', '3 copper ingots'],
    ['monokatana di tungsteno eccezionale', 'exceptional tungsten monokatana'],
    ['Resti di drone vespa', 'Wasp drone remains'],
    ['Veterano Samurai di Strada', 'Veteran Street Samurai'],
    [
      'Un drone vespa ha preso la tua roba! Segui la freccia rossa per riprendertela.',
      'A wasp drone took your stuff! Follow the red arrow to get it back.',
    ],
    ['Devo andare ad Altoforno. Mi accompagni?', 'I need to go to Blastforge. Will you come with me?'],
    [
      'Devo andare al Covo dei Senza Nome. Mi accompagni?',
      'I need to go to the Den of the Nameless. Will you come with me?',
    ],
    [
      'Danno 5–9, velocità 40, gittata 8, ignora il 20% della corazza',
      'Damage 5–9, speed 40, range 8, ignores 20% of armor',
    ],
    [
      'emettitore monouso di Latenza\n[12 cariche]\n(personale)',
      'disposable emitter of Latency\n[12 charges]\n(personal)',
    ],
    ['*colpo mortale*', '*mortal strike*'],
    ['LAMA AL PLASMA', 'PLASMA BLADE'],
    [
      'Commessa consegnata: 500 crediti e martello da officina runico di rame.',
      'Order delivered: 500 credits and workshop hammer (runic, copper).',
    ],
  ])
    assert.equal(D.text(a), b);
  // quello che non si riconosce resta com’è
  assert.equal(D.text('Zxq wvut'), 'Zxq wvut');
});

test('in italiano non cambia niente; i nomi dei giocatori non si traducono', async () => {
  assert.equal(await setLang('it'), 'it');
  assert.equal(tr('Zaino'), 'Zaino');
  assert.equal(await setLang('en'), 'en');
  assert.equal(tr('Zaino'), 'Backpack');
  assert.equal(tr('Zaino di Vetro'), 'Glass’s backpack');
  isPlayer('Vetro');
  assert.equal(tr('Zaino di Vetro'), 'Vetro’s backpack');
  // un’etichetta resta un’etichetta anche se qualcuno si chiama così
  isPlayer('Zaino');
  assert.equal(tr('Zaino'), 'Backpack');
  assert.equal(named('Zaino'), 'Zaino');
  assert.equal(tr('Zaino ti invita nel suo gruppo.'), 'Zaino invites you to join their group.');
  assert.equal(fill('{0} ti scrive: {1}', 'Ombra', 'ciao, zaino'), 'Ombra writes to you: ciao, zaino');
  assert.ok(inAnyLang('lama termica').includes('thermal blade'));
  assert.equal(await setLang('xx'), 'it', 'una lingua sconosciuta torna all’italiano');
  assert.equal(lang(), 'it');
});

test('in chat valgono anche i comandi inglesi, e le parole di chi gioca viaggiano segnate', async () => {
  await setLang('en'); // il server carica il dizionario per capire i nomi inglesi
  const w = makeWorld(),
    a = new Bot(w, 'Alba', { admin: true }),
    b = new Bot(w, 'Berto');
  w.run(500);
  b.at(a.m.x + 1, a.m.y);
  const say = (q, x) => (q.send({ t: 'say', x }), w.run(400));
  say(a, 'hello, zaino');
  const heard = b.log.filter((m) => m.t === 'say' && m.id === a.m.id).at(-1);
  assert.equal(heard.x, 'hello, zaino');
  assert.equal(heard.u, 1, 'le parole di un giocatore non si traducono');
  for (const [x, key] of [
    ['/friends', 'cont'],
    ['/contacts', 'cont'],
    ['/group', 'party'],
    ['/rankings', 'ranks'],
  ]) {
    b.gumps.length = 0;
    say(b, x);
    assert.ok(b.gumps.length, `${x} non apre niente (${key})`);
  }
  say(b, '/ignore Alba');
  assert.ok(w.ignores(b.m, a.m));
  say(b, '/ignore Alba');
  assert.ok(!w.ignores(b.m, a.m));
  b.log.length = 0;
  say(b, '[wave');
  assert.ok(b.log.some((m) => m.t === 'an' && m.a === 'wave'));
  // comandi di chi amministra, con nomi inglesi di luoghi e creature
  say(a, '[go rust harbor');
  assert.equal(w.map.cityAt(a.m.x, a.m.y)?.n, 'Porto Ruggine');
  const n = w.mobs.size;
  say(a, '[spawn wasp drone');
  assert.equal(w.mobs.size, n + 1);
  // un drone si chiama con il suo nome in tutte e due le lingue
  const o = [...w.mobs.values()].at(-1);
  o.owner = a.m.id;
  o.tamed = 1;
  o.x = a.m.x;
  o.y = a.m.y;
  say(a, 'wasp stay');
  assert.equal(o.order, 'stay');
  say(a, 'vespa seguimi');
  assert.equal(o.order, 'follow');
  assert.deepEqual(w.errors, []);
  await setLang('it');
});

test('nel browser: si sceglie la lingua all’ingresso, si cambia in partita e resta scelta', async (t) => {
  const b = await browser(t);
  if (!b) return;
  const s = await new Server({ world: { events: false } }).start();
  let q;
  try {
    q = await Player.open(b, s.port, { locale: 'en-US' });
    const p = q.p,
      has = (n) => p.getByRole('button', { name: n, exact: true }).first().waitFor(),
      pick = () => p.locator('.langsel');
    // chi ha il browser in inglese parte in inglese; il bottone cambia subito la pagina
    await has('Connect');
    await p.locator('.langs button', { hasText: 'Italiano' }).click();
    await has('Collegati');
    assert.equal(await p.evaluate(() => document.documentElement.lang), 'it');
    await p.reload();
    await has('Collegati');
    await q.join('lingue', 'Samurai', 'Zaino');
    await q.say('ciao a tutti');
    await q.until(() => /ciao a tutti/.test(document.querySelector('.log').innerText));
    await q.see((g) => g.ui.act('opt'));
    await pick().selectOption('en');
    await q.until(() => document.documentElement.lang === 'en' && document.querySelector('.langsel')?.value === 'en');
    const x = await p.evaluate(() => document.querySelector('#ui').innerText);
    assert.match(x, /Backpack/);
    assert.doesNotMatch(x, /Abilità|Opzioni/);
    // il nome scelto da chi gioca e le sue parole restano quelli
    assert.match(x, /Zaino/);
    assert.match(x, /ciao a tutti/);
    await pick().selectOption('it');
    await q.until(() => /Opzioni/.test(document.querySelector('#ui').innerText));
    assert.deepEqual(q.errs, []);
  } catch (e) {
    await q?.report(t);
    throw e;
  } finally {
    await b.close();
    await s.stop();
  }
});
