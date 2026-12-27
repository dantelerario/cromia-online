// Giro della città: proposta dopo i primi passi, sette tappe in tutte le città, salti, morte, uscita, ricercati, due giocatori.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot } from './helpers.js';
import { card, here, see, vendor, walk, stop, DO } from './giro-kit.js';
import { Server, wait } from './server-kit.js';
import { browser, Player } from './browser-kit.js';
import { TOUR, ASK, BARRED, GHOST, RESCUE, ORDER, LOOP, TODO } from '../public/shared/engine/tour.js';
import { PROFS } from '../public/shared/professions.js';
import { CITIES } from '../public/shared/map.js';
import { cheb } from '../public/shared/const.js';

const born = (w, name = 'Turista', o = {}) => {
  const p = PROFS[o.prof || 'samurai'];
  return new Bot(w, name, { skills: p.s, st: [p.str, p.dex, p.int], prof: o.prof || 'samurai', city: o.city });
};
// chi salta i primi passi e chiede il giro dalla Guida
const start = (w, name, o) => {
  const b = born(w, name, o);
  b.send({ t: 'guide', a: 'skip' });
  b.send({ t: 'guide', a: 'tour' });
  return b;
};
test('testi del giro: due frasi e 200 caratteri al massimo, tasti con i segnaposto', () => {
  // sul telefono i segnaposto diventano i nomi dei pulsanti, che sono più lunghi dei tasti
  const T = {
      handy: 'Usa',
      pack: 'Menu Zaino',
      paper: 'Menu Personaggio',
      skills: 'Menu Abilità',
      map: 'Menu Mappa',
      diary: 'Menu Diario',
      help: 'Menu Guida',
    },
    L = [ASK.x, BARRED, GHOST, RESCUE, ...Object.values(TOUR).map((q) => q.x), ...TODO.map((q) => q[2])];
  for (const x of L) {
    const full = x.replace(/\{(\w+)\}/g, (_, k) => {
      assert.ok(T[k], `segnaposto sconosciuto: ${k}`);
      return T[k];
    });
    assert.ok(full.length <= 200, `${full.length} caratteri: ${full}`);
    assert.ok(full.split(/[.!?](?:\s|$)/).filter(Boolean).length <= 2, `più di due frasi: ${full}`);
    assert.doesNotMatch(x, /\b(tasto|premi) [A-Z]\b/, 'tasto scritto a mano');
  }
});

test('in ogni città le sette tappe si raggiungono a piedi e si completano, senza giri inutili', () => {
  const w = makeWorld({ guide: true });
  for (const c of CITIES) {
    const b = start(w, `Turista ${'abcdefghijkl'[c.id]}`, { city: c.guard ? c.id : 0 });
    b.m.yg = 1; // come nel gioco vero: nel Covo, che non ha guardie, le creature non attaccano per prime un novizio
    if (!c.guard) b.at(c.plaza.x + 9, c.plaza.y + 14);
    w.run(600);
    if (!c.guard) {
      b.send({ t: 'guide', a: 'skip' });
      b.send({ t: 'guide', a: 'tour' });
    }
    const t0 = w.now,
      seen = [];
    let n = 0;
    while (b.m.gd) {
      const g = card(b);
      assert.equal(g.of, 7);
      assert.equal(g.i, seen.length + 1);
      if (g.to) assert.equal(w.map.cityAt(...g.to)?.id, c.id, `${c.n}: la freccia resta in città`);
      const kind = { bank: 'banker', heal: 'healer', shop: 'provision' }[here(b)];
      assert.equal(w.mobs.get(g.who)?.vt, kind, `${c.n}: si sa di preciso chi è il mercante`);
      seen.push(here(b));
      n += stop(b);
    }
    assert.deepEqual(seen, ['own', ...(ORDER[c.id] || LOOP), 'bounty', 'books', 'list'], c.n);
    assert.ok(n > 20 && n < 125, `${c.n}: ${n} passi`);
    assert.ok(w.now - t0 < 60000);
    assert.ok(!b.last('guide').n, 'alla fine la scheda sparisce');
    b.send({ t: 'quit' });
  }
  assert.deepEqual(w.errors, []);
});

test('la proposta si rimanda, il giro si riapre dalla Guida, si salta una tappa o tutto', () => {
  const w = makeWorld({ guide: true }),
    b = born(w);
  b.m.gd = { ask: 1 };
  assert.equal(card(b).k, 'ask');
  b.send({ t: 'guide', a: 'later' });
  assert.ok(!card(b).n && b.said(/resta nella Guida/));
  w.run(12000);
  assert.ok(b.last('story')?.n, 'chi rimanda sente subito la radio');

  b.send({ t: 'guide', a: 'tour' });
  assert.equal(card(b).i, 1);
  b.send({ t: 'guide', a: 'go' });
  assert.equal(card(b).k, 'tour', 'i primi passi non partono sopra il giro');
  b.send({ t: 'guide', a: 'next', i: 1 });
  assert.equal(card(b).i, 2);
  b.send({ t: 'guide', a: 'next', i: 1 });
  assert.equal(card(b).i, 2, 'un salto in ritardo non conta');
  b.send({ t: 'guide', a: 'skip' });
  assert.ok(!card(b).n && b.said(/Giro chiuso/));
  b.send({ t: 'guide', a: 'tour' });
  assert.equal(card(b).i, 1);
  for (let i = 1; i < 8; i++) b.send({ t: 'guide', a: 'next', i });
  assert.ok(!b.m.gd, 'saltandole tutte si arriva in fondo');
  assert.deepEqual(w.errors, []);
});

test('le finestre valgono solo nella loro tappa, e quelle già aperte bastano', () => {
  const w = makeWorld({ guide: true }),
    b = start(w);
  see(b, 'map', 'skills', 'shop', 'pippo', { a: 1 }, null);
  assert.equal(card(b).have, 0);
  see(b, 'pack', 'pack', 'pack');
  let g = card(b);
  assert.deepEqual([g.have, g.need, g.see, g.got], [1, 2, ['paper'], ['pack']]);
  see(b, 'paper');
  g = card(b);
  assert.ok(g.ok && !g.to, 'si vede che è fatta');
  w.run(3000);
  assert.equal(here(b), 'bank');
  see(b, 'bank');
  assert.equal(here(b), 'bank', 'la cassetta va aperta davvero');

  // cassetta aperta e menu del ripperdoc aperto prima di arrivare alla tappa
  walk(b, card(b).to);
  b.m.gd.i = 0;
  w.tourEnter(b.m);
  DO.bank(b);
  b.send({ t: 'guide', a: 'next', i: 1 });
  assert.ok(card(b).ok, 'la cassetta già aperta vale');
  w.run(3000);
  assert.equal(here(b), 'heal');
  walk(b, card(b).to);
  b.m.gd.i = 1;
  w.tourEnter(b.m);
  DO.heal(b);
  b.send({ t: 'guide', a: 'next', i: 2 });
  w.run(3000);
  assert.equal(here(b), 'shop', 'il menu già aperto vale');

  // «Compra» dal ripperdoc non è il negoziante
  b.gump('buy');
  assert.equal(b.last('shop').m, 'buy');
  see(b, 'shop');
  assert.ok(!card(b).ok);
  walk(b, card(b).to);
  see(b, 'shop');
  assert.ok(!card(b).ok, 'e nemmeno il negoziante, se non si è scelto Compra');
  DO.shop(b);
  assert.ok(card(b).ok);
  w.run(3000);
  b.m.gd.i = 3;
  w.tourEnter(b.m);
  walk(b, w.tourNear(b.m, 'bounty', 0), 1);
  w.bountyBoard(b.m);
  b.send({ t: 'guide', a: 'next', i: 4 });
  assert.ok(card(b).ok, 'il terminale già aperto vale');
  assert.deepEqual(w.errors, []);
});

test('morte, uscita e cambio di città: si riprende dalla stessa tappa', () => {
  const w = makeWorld({ guide: true }),
    b = start(w, 'Sfortunato');
  stop(b);
  assert.equal(here(b), 'bank');
  const to = card(b).to;

  // morte: la scheda manda da chi rianima, poi torna alla banca
  w.kill(b.m, null);
  let g = card(b);
  assert.ok(b.m.dead && g.dead && g.i === 2);
  assert.equal(g.x, GHOST);
  assert.ok(g.to && cheb(...g.to, b.m.x, b.m.y) < 120);
  b.send({ t: 'guide', a: 'see', k: 'bank' });
  w.resurrect(b.m);
  g = card(b);
  assert.deepEqual([g.i, g.to, g.dead], [2, to, undefined]);
  // un novizio aspetta il medico, e ha la freccia solo se non è bastato
  b.m.yg = 1;
  w.kill(b.m, null);
  g = card(b);
  assert.deepEqual([g.x, g.to], [RESCUE, null]);
  b.at(CITIES[0].plaza.x + 9, CITIES[0].plaza.y + 14); // lontano dal soccorso, che allora non arriva
  w.run(20000);
  assert.ok(b.m.dead);
  assert.equal(card(b).x, GHOST);
  assert.ok(card(b).to);
  w.resurrect(b.m);
  b.m.yg = 0;
  w.run(600);

  // uscita e rientro, anche dopo un riavvio del server e subito dopo aver chiuso la tappa
  const again = (W) => {
    const s = W.connect((L) => L.forEach((q) => b.on(q)));
    W.accountReady(s, 'Sfortunato', false);
    W.play(s, b.m.id);
    b.w = W;
    b.s = s;
    b.m = s.mob;
    b.log.length = 0;
    return card(b);
  };
  b.send({ t: 'quit' });
  g = again(w);
  assert.deepEqual([g.i, g.to], [2, to]);
  walk(b, to);
  DO.bank(b);
  assert.equal(b.m.gd.ok, 1);
  const w2 = makeWorld({ guide: true });
  w2.load(JSON.parse(JSON.stringify(w.toJSON())));
  g = again(w2);
  assert.deepEqual([g.i, here(b)], [3, 'heal']);

  // fuori città la freccia resta sull'ultima, in un'altra città si sposta
  const d = card(b).to;
  b.at(1836, 1400);
  assert.ok(!w2.map.cityAt(b.m.x, b.m.y));
  assert.deepEqual(card(b).to, d);
  b.at(CITIES[3].plaza.x + 9, CITIES[3].plaza.y + 14);
  assert.equal(w2.map.cityAt(...card(b).to).id, 3);
  // sottoterra porta prima all'uscita
  const L = w2.map.levels[0];
  b.at(...w2.freeNear(L.up[0], L.up[1], 4));
  assert.deepEqual(card(b).to, L.up);
  assert.deepEqual([...w.errors, ...w2.errors], []);
});

test('un ricercato davanti alla banca non resta bloccato', () => {
  const w = makeWorld({ guide: true }),
    b = start(w, 'Ombroso', { prof: 'ombra' });
  stop(b);
  walk(b, card(b).to);
  b.m.crim = w.now + 120000;
  b.send({ t: 'use', id: vendor(b, 'banker').id });
  b.gump('bank');
  assert.ok(b.said(/non serve i criminali/));
  assert.equal(b.last('guide').x, BARRED);
  assert.ok(!b.s.open.has(b.m.bank), 'la cassetta resta chiusa');
  w.run(6000);
  assert.notEqual(here(b), 'bank');
  assert.deepEqual(w.errors, []);
});

test('un assassino fa il giro nell’unica città senza guardie', () => {
  const w = makeWorld({ guide: true }),
    b = born(w, 'Rosso');
  b.m.kills = 9;
  b.m.gd = null;
  b.at(1836, 1400);
  b.send({ t: 'guide', a: 'tour' });
  b.send({ t: 'guide', a: 'next', i: 1 });
  assert.equal(w.map.cityAt(...card(b).to).id, 4);
});

test('due giocatori insieme: ognuno ha il suo giro', () => {
  const w = makeWorld({ guide: true }),
    a = start(w, 'Alfa'),
    b = start(w, 'Beta');
  stop(a);
  stop(a);
  assert.deepEqual([here(a), here(b)], ['heal', 'own']);
  assert.equal(card(b).i, 1);
  stop(b);
  assert.deepEqual([card(a).i, card(b).i], [3, 2]);
  assert.notDeepEqual(card(a).to, card(b).to);
  a.send({ t: 'guide', a: 'skip' });
  assert.ok(!card(a).n);
  assert.equal(card(b).i, 2);
  assert.deepEqual(w.errors, []);
});

test('elenco finale: in ogni città ogni voce segna il posto giusto o dice in quale città si trova', () => {
  const w = makeWorld({ guide: true }),
    b = start(w);
  b.send({ t: 'guide', a: 'skip' });
  const at = (k) => {
    b.gumps.length = 0;
    b.send({ t: 'guide', a: 'list' });
    const g = b.gump(k);
    assert.equal(g.key, 'todo');
    return g.el[0].l;
  };
  for (const c of CITIES) {
    b.at(c.plaza.x + 9, c.plaza.y + 14);
    const L = at('');
    assert.deepEqual(
      L.map((r) => r.x),
      [
        'Caccia e operazioni',
        'Raccogliere e fabbricare',
        'Moto e auto',
        'Casa',
        'Arena Zero',
        'Mercato fra giocatori',
        'Gilde',
        'Trama',
      ],
    );
    for (const r of L) {
      const [k, t] = r.b[0];
      assert.equal(t, 'Segna sulla mappa');
      at(k);
      const { x, y } = b.last('way'),
        city = w.map.cityAt(x, y);
      if (city.id === c.id) assert.doesNotMatch(r.s, /Qui non c’è/, `${c.n}, ${r.x}`);
      else assert.ok(r.s.includes('Qui non c’è') && r.s.includes(city.n), `${c.n}, ${r.x}: ${r.s}`);
      const kind = { ride: 'garage', home: 'estate', guild: 'guild' }[k];
      if (kind) {
        // se in città c'è, si resta in città
        assert.equal(
          city.id === c.id,
          w.map.npcs.some((d) => d.v === kind && d.city === c.id),
          `${c.n}, ${r.x}`,
        );
        assert.ok(w.map.npcs.some((d) => d.v === kind && d.x === x && d.y === y));
      }
      if (['bounty', 'arena', 'market'].includes(k)) assert.equal(city.id, c.id);
      if (k === 'arena' || k === 'market')
        assert.ok([...w.itemsNear(x, y, 0)].some((i) => i.t === (k === 'arena' ? 'arenaterm' : 'markterm')));
      if (k === 'craft') assert.ok(w.map.near(x, y, 'forge', 2) && w.map.near(x, y, 'anvil', 2));
    }
  }
  b.at(1836, 1400);
  assert.match(at('')[2].s, /Il posto più vicino è a Cromia/);
  // a trama avviata, senza una tappa da raggiungere e a trama finita
  b.m.story = { i: 1, on: 1 };
  assert.match(at('')[7].s, /in corso/);
  b.m.story = { i: 99 };
  const end = at('')[7];
  assert.ok(/è finito/.test(end.s) && !end.b.length);
  b.send({ t: 'guide', a: 'list' });
  for (const k of ['toString', '__proto__', 'x']) b.gump(k);
  assert.deepEqual(w.errors, []);
});

test('segnare un posto dall’elenco chiude il giro; guardarlo durante un’altra tappa no', () => {
  const w = makeWorld({ guide: true }),
    b = start(w);
  b.send({ t: 'guide', a: 'list' });
  b.gump('');
  assert.equal(card(b).i, 1);
  for (let i = 1; i < 7; i++) b.send({ t: 'guide', a: 'next', i });
  assert.equal(card(b).k, 'end');
  b.send({ t: 'guide', a: 'list' });
  b.gump('ride');
  assert.ok(b.last('way') && !card(b).n && b.said(/Il giro è finito/));
});

test('world.guide: false spegne anche il giro', () => {
  const w = makeWorld({ guide: false }),
    b = born(w);
  assert.ok(!b.m.gd && !b.last('enter').tour);
  for (const a of ['tour', 'list', 'later', 'next', 'see']) b.send({ t: 'guide', a, i: 1, k: 'pack' });
  assert.ok(!b.m.gd && !b.last('guide') && !b.gumps.length);
  // chi rifà i primi passi li finisce senza proposte
  b.send({ t: 'guide', a: 'go' });
  w.run(600);
  b.m.gd.i = w.guideSteps(b.m).length - 1;
  w.guideDo(b.m, w.guideSteps(b.m).at(-1).do, 9);
  assert.ok(!b.m.gd);
  const on = makeWorld({ guide: true });
  assert.equal(born(on).last('enter').tour, 1);
});

test('un salvataggio della 2.4.0 con i primi passi a metà li continua, poi riceve la proposta', () => {
  const w = makeWorld({ guide: true }),
    b = born(w);
  w.run(600);
  const S = JSON.parse(JSON.stringify(w.toJSON()));
  const p = S.mobs.find((q) => q.id === b.m.id);
  p.gd = { p: 'samurai', i: 1, n: 1, to: [1700, 1150], mobs: [123456], cr: 1000 }; // com'era scritto dalla 2.4.0
  const w2 = makeWorld({ guide: true });
  w2.load(S);
  const s = w2.connect((L) => L.forEach((q) => b.on(q)));
  w2.accountReady(s, 'Turista', false);
  w2.play(s, b.m.id);
  Object.assign(b, { w: w2, s, m: s.mob });
  b.log.length = 0;
  const g = card(b);
  assert.deepEqual([g.i, g.of, g.have, g.k], [2, 3, 1, undefined]);
  w2.guideDo(b.m, 'kill', 1);
  w2.run(1000);
  assert.equal(b.m.gd.i, 2);
  w2.guideDo(b.m, 'loot');
  assert.equal(card(b).k, 'ask');
  assert.deepEqual(w2.errors, []);
});

// --- nel browser vero, con i pulsanti e le finestre veri ---
const KEY = { pack: 'KeyI', paper: 'KeyP', skills: 'KeyK', map: 'KeyM', diary: 'KeyN', help: 'KeyH' },
  NAME = { pack: 'Zaino', paper: 'Personaggio', skills: 'Abilità', map: 'Mappa', diary: 'Diario', help: 'Guida' },
  WIN = { pack: '.wcont', paper: '.pdoll', skills: '.sklist', map: '.wmap', diary: '.wgump', help: '.help' };
// quanti punti della finestra che contiene un elemento finiscono sotto la scheda del giro
const hidden = (q, sel) =>
  q.see((g, sel) => {
    const r = [...document.querySelectorAll(sel)].at(-1).closest('.win').getBoundingClientRect();
    let n = 0;
    for (let i = 1; i < 20; i++)
      for (let k = 1; k < 20; k++)
        if (document.elementFromPoint(r.left + (r.width * i) / 20, r.top + (r.height * k) / 20)?.closest('.guide')) n++;
    return n;
  }, sel);
const shut = (q) =>
  q.see((g) => {
    for (const k of [...g.ui.wins.keys()]) g.ui.close(k);
  });

for (const [name, sizes] of [
  ['computer 1280×720', [[1280, 720]]],
  [
    'telefono 390×844 e 844×390',
    [
      [390, 844],
      [844, 390],
    ],
  ],
])
  test(`giro nel browser, ${name}: la scheda non copre ciò che chiede di aprire e ogni tappa si chiude da sola`, async (t) => {
    const b = await browser(t);
    if (!b) return;
    const srv = await new Server().start(),
      touch = sizes.length > 1,
      view = ([width, height]) => ({ width, height }),
      q = await Player.open(b, srv.port, {
        viewport: view(sizes[0]),
        ...(touch ? { hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : {}),
      }),
      p = q.p,
      tap = (l) => (touch ? l.tap() : l.click()),
      // come aprirebbe una finestra chi gioca: un tasto, o Menu e poi il pulsante
      open = async (k) => {
        if (touch) {
          await tap(p.locator('.mbtn'));
          await tap(p.locator('.dockbar.open').getByRole('button', { name: NAME[k], exact: true }));
        } else await p.keyboard.press(KEY[k]);
        await p.locator(WIN[k]).first().waitFor();
        assert.equal(await hidden(q, WIN[k]), 0, `la scheda copre ${NAME[k]}`);
      },
      step = async (i) => {
        await q.until((g, i) => g.guide?.i === i && !g.guide.ok, i);
        assert.equal(await p.locator('.guide').count(), 1);
        assert.ok((await q.see((g) => g.goals().length)) <= 1, 'una freccia sola');
        const small = await q.see(() =>
          [...document.querySelectorAll('.guide button')]
            .map((e) => e.getBoundingClientRect())
            .filter((r) => r.height < 39.5 || r.width < 39.5 || r.right > innerWidth || r.bottom > innerHeight),
        );
        if (touch) assert.deepEqual(small, [], `tappa ${i}: pulsanti piccoli o fuori`);
      },
      // davanti a chi indica la freccia, con «Usa ciò che hai vicino», anche se in mezzo c'è un altro mercante
      meet = async (who) => {
        const to = await q.see((g) => g.guide.to);
        await q.go(to[0], to[1] + 1);
        const sent = await q.see((g) => {
          const L = [],
            [x, y] = [g.me.x + Math.sign(g.guide.to[0] - g.me.x || 1), g.me.y + 1];
          g.mobs.set(-9, { id: -9, x, y, f: 256, b: { r: 'human' } });
          g.send = (m) => L.push(m);
          g.handy();
          delete g.send;
          g.mobs.delete(-9);
          return L;
        });
        assert.ok(sent.length && sent[0].id !== -9, `«Usa» sceglie chi passa: ${JSON.stringify(sent)}`);
        for (let i = 0; i < 6 && !(await p.locator('.wgump').count()); i++) {
          if (touch) await tap(p.locator('.pu'));
          else await p.keyboard.press('KeyV');
          await wait(700);
        }
        assert.match(await p.locator('.wgump .wt').innerText(), who);
        assert.equal(await hidden(q, '.wgump'), 0);
      };
    try {
      await q.join('turista', 'Samurai', 'Turista');
      await q.say('[gm');
      await tap(p.getByRole('button', { name: 'Salta la guida' }));
      await p.locator('.guide').waitFor({ state: 'detached' });
      for (const size of sizes) {
        await p.setViewportSize(view(size));
        await wait(500);
        await open('help');
        assert.ok(await p.getByRole('button', { name: 'Rifai i primi passi' }).isVisible());
        await tap(p.getByRole('button', { name: 'Giro della città' }));
        await step(1);
        await open('pack');
        await q.until((g) => g.guide.have === 1);
        await shut(q);
        await open('paper');
        await step(2);
        await shut(q);
        await meet(/consulente bancario/);
        await tap(p.getByRole('button', { name: 'Apri la cassetta di sicurezza' }));
        await p.locator('.c-bank').waitFor();
        assert.equal(await hidden(q, '.c-bank'), 0);
        await step(3);
        await shut(q);
        await meet(/ripperdoc/);
        await step(4);
        await shut(q);
        await meet(/negoziante/);
        await tap(p.locator('.wgump').getByRole('button', { name: 'Compra', exact: true }));
        await p.locator('.shopl').waitFor();
        assert.equal(await hidden(q, '.shopl'), 0);
        await step(5);
        await shut(q);
        await meet(/Terminale delle taglie/);
        await step(6);
        await shut(q);
        for (const k of ['skills', 'map', 'diary']) {
          await open(k);
          if (k !== 'diary') await shut(q);
        }
        await step(7);
        // l'elenco non si apre sopra una finestra che si sta leggendo: aspetta che si chiuda
        assert.equal(await p.locator('.wtodo').count(), 0);
        assert.ok(await p.getByRole('button', { name: 'Apri l’elenco' }).isVisible());
        await shut(q);
        await p.locator('.wtodo').waitFor();
        assert.ok(!(await p.locator('.guide').isVisible()), 'davanti all’elenco la scheda si fa da parte');
        assert.equal(await p.locator('.wtodo .gr').count(), 8);
        const box = await p.locator('.wtodo').boundingBox();
        assert.ok(box.x >= 0 && box.y >= 0 && box.x + box.width <= size[0] && box.y + box.height <= size[1]);
        if (touch) assert.ok((await p.locator('.wtodo .gr button').first().boundingBox()).height >= 39.5);
        await tap(p.locator('.wtodo .gr', { hasText: 'Moto e auto' }).getByRole('button'));
        await q.until((g) => !g.guide && g.way);
        await p.locator('.guide').waitFor({ state: 'detached' });
        await shut(q);
        await q.go(1836, 1143);
      }
      assert.deepEqual(q.errs, []);
    } catch (e) {
      await q.report(t);
      throw e;
    } finally {
      await b.close();
      srv.clean();
    }
  });
