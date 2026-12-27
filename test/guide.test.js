// Prima mezz'ora: guida per mestiere, barra pronta, consigli uno alla volta, descrizioni, modi di guadagnare.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot } from './helpers.js';
import { stop } from './giro-kit.js';
import { SKILLS, SKILL_IDS } from '../public/shared/skills.js';
import { PROFS, profOf, starterBar } from '../public/shared/professions.js';
import { SHOPS } from '../public/shared/engine/npc.js';
import { CITIES } from '../public/shared/map.js';
import { cheb } from '../public/shared/const.js';

const start = (prof, o = {}) => {
  const w = makeWorld({ guide: true, ...o.cfg }),
    p = PROFS[prof];
  const b = new Bot(w, o.name || 'Novizio', { skills: p.s, st: [p.str, p.dex, p.int], prof, city: o.city });
  b.m.yg = 1; // come nel gioco vero: le creature non attaccano per prime un novizio
  return { w, b, m: b.m };
};
const step = (b) => {
  b.w.run(1500);
  return b.last('guide');
};
// il mercante più vicino di un certo tipo
const vendor = (b, v) =>
  [...b.w.mobsNear(b.m.x, b.m.y, 12)]
    .filter((o) => v.includes(o.vt))
    .sort((a, c) => cheb(a.x, a.y, b.m.x, b.m.y) - cheb(c.x, c.y, b.m.x, b.m.y))[0];
const choose = (b, v, k) => {
  b.at(v.x, v.y + 1);
  b.send({ t: 'use', id: v.id });
  b.gump(k);
};

// come si supera ogni tipo di passo, con i messaggi che manderebbe il client
const DO = {
  walk: (b, g) => b.at(...g.to),
  kill(b, g) {
    b.at(...g.to);
    b.w.run(1000);
    const o = [...b.w.mobsNear(b.m.x, b.m.y, 10)].find((q) => q.tp === 'mongbat');
    assert.ok(o, 'le prede aspettano sul posto');
    b.at(o.x, o.y + 1);
    b.w.damage(o, 99, b.m);
  },
  loot(b) {
    const c = [...b.w.itemsNear(b.m.x, b.m.y, 10)].find((i) => i.t === 'corpse');
    b.at(c.x, c.y);
    b.send({ t: 'lootall', id: c.id });
  },
  craft(b, g) {
    if (g.to) b.at(...g.to);
    const { rec } = b.m.gd,
      tool = b.w.find(b.m, { smith: 'smithhammer', tinker: 'tinkertools' }[rec.split(':')[0]]);
    assert.match(g.x, new RegExp(`Apri lo zaino`));
    for (let i = 0; i < 25 && b.m.gd.i === 1; i++) {
      b.send({ t: 'use', id: tool.id });
      b.send({ t: 'craft', r: rec, m: 0, tool: tool.id });
      b.w.run(2000);
    }
  },
  sell(b, g) {
    const t = b.m.gd.made;
    b.at(...g.to);
    const v = vendor(
      b,
      Object.keys(SHOPS).filter((k) => SHOPS[k].buy?.includes(t)),
    );
    choose(b, v, 'sell');
    const s = b.last('shop');
    b.send({ t: 'sell', id: v.id, l: [[s.l.find((q) => q.i === t).id, 1]] });
  },
  play(b) {
    b.w.run(1600);
    b.send({ t: 'usetype', i: 'keytar' });
  },
  tip(b, g) {
    b.at(...g.to);
    DO.play(b);
    b.w.run(1000);
  },
  tame(b, g) {
    b.at(...g.to);
    b.w.run(1000);
    const o = [...b.w.mobsNear(b.m.x, b.m.y, 10)].find((q) => q.tp === 'mongbat');
    b.at(o.x, o.y + 1);
    b.send({ t: 'skill', k: 'taming' });
    b.target({ mob: o.id });
    b.w.run(14000);
  },
  petsell(b, g) {
    b.at(...g.to);
    const v = vendor(b, ['garage', 'provision']),
      o = b.w.pets(b.m)[0];
    if (!o) return b.w.run(1000); // capita che per strada lo distruggano
    b.w.teleport(o, v.x + 1, v.y);
    choose(b, v, 'petsell');
    b.target({ mob: o.id });
    b.gump('ok');
  },
  hide(b) {
    b.w.run(9100);
    b.send({ t: 'skill', k: 'hiding' });
  },
  box(b, g) {
    b.at(...g.to);
    choose(b, vendor(b, ['provision']), 'crack');
  },
  crack(b) {
    b.send({ t: 'usetype', i: 'lockpick' });
    b.target({ it: b.w.find(b.m, 'box', (i) => i.gig).id });
    b.w.run(1700);
  },
};
for (const prof of Object.keys(PROFS).filter((k) => k !== 'libero'))
  test(`primi passi: ${PROFS[prof].n} impara il mestiere, guadagna, fa il giro della città e poi sente la radio`, () => {
    const { w, b, m } = start(prof),
      cr = w.credits(m);
    assert.equal(m.prof, prof);
    let g = step(b),
      seen = new Set();
    assert.ok(g.n && g.x && g.to, 'il primo passo ha testo e meta');
    w.run(30000);
    assert.ok(!b.last('story'), 'la trama aspetta');
    for (let i = 0; i < 90 && m.gd.p; i++) {
      const st = w.guideSteps(m)[m.gd.i];
      seen.add(st.do);
      DO[st.do](b, b.last('guide'));
      g = step(b);
    }
    assert.ok(m.gd.ask, `bloccato su ${JSON.stringify(m.gd)}`);
    assert.ok(seen.size >= 2 && seen.size <= 4, [...seen].join());
    assert.ok(w.credits(m) > cr, 'il primo guadagno c’è');
    // finiti i primi passi c'è la proposta, senza freccia, e la trama aspetta ancora
    assert.deepEqual([g.k, g.to], ['ask', undefined]);
    w.run(40000);
    assert.ok(m.gd.ask && !b.last('story'), 'la trama aspetta la risposta');
    // qui sopra ci si sposta di colpo anche dietro i banconi, dove si resta chiusi: il giro comincia dalla piazza
    b.at(CITIES[0].plaza.x + 9, CITIES[0].plaza.y + 14);
    b.send({ t: 'guide', a: 'tour' });
    for (let i = 0; i < 7; i++) {
      stop(b);
      assert.ok(i === 6 || !b.last('story'), 'la trama aspetta la fine del giro');
    }
    assert.ok(!m.gd && !b.last('guide').n, `bloccato su ${JSON.stringify(m.gd)}`);
    w.run(12000);
    assert.ok(b.last('story')?.n, 'poi comincia la trama');
    assert.deepEqual(w.errors, []);
  });

test('se il drone va distrutto prima della vendita, la guida torna a farne collegare un altro', () => {
  const { w, b, m } = start('dronista');
  for (let i = 0; i < 60 && w.guideSteps(m)[m.gd.i].do !== 'petsell'; i++) {
    DO[w.guideSteps(m)[m.gd.i].do](b, b.last('guide'));
    step(b);
  }
  assert.ok(w.pets(m).length);
  w.kill(w.pets(m)[0], null);
  w.run(2000);
  assert.equal(w.guideSteps(m)[m.gd.i].do, 'tame');
  assert.match(b.last('guide').x, /droni vespa/);
  assert.deepEqual(w.errors, []);
});

test('la guida parte in ogni città, si salta e si riapre', () => {
  for (const c of CITIES.filter((q) => q.guard))
    for (const prof of ['tecnico', 'dronista']) {
      const { w, b, m } = start(prof, { city: c.id });
      assert.equal(w.map.cityAt(m.x, m.y)?.id, c.id);
      const t0 = performance.now();
      m.gd.i = 1;
      w.guideEnter(m);
      assert.ok(performance.now() - t0 < 400, `${c.n}: ${performance.now() - t0} ms`);
      const g = step(b);
      if (prof === 'dronista') assert.ok(g.to && !w.map.cityAt(...g.to), `${c.n}: le prede stanno fuori`);
      else {
        assert.ok(m.gd.rec, `${c.n}: c’è qualcosa da fabbricare`);
        m.gd.i = 2;
        w.guideEnter(m);
        assert.ok(m.gd.to, `${c.n}: qualcuno compra ${m.gd.made}`);
      }
      b.send({ t: 'guide', a: 'skip' });
      w.run(500);
      assert.ok(!m.gd && !b.last('guide').n);
      b.send({ t: 'guide', a: 'go' });
      assert.equal(step(b).i, 1);
    }
});

test('i consigli arrivano uno alla volta e mai durante la guida', () => {
  const { w, b, m } = start('samurai', { cfg: { extras: true, fest: true, young: true, date: '2026-12-25' } }),
    tips = () => b.sys().filter((x) => /Ora d’oro|Buone feste|Sei un novizio/.test(x)).length;
  w.run(20000);
  assert.equal(tips(), 0);
  // nemmeno durante la proposta e il giro
  m.gd = { ask: 1 };
  w.run(15000);
  b.send({ t: 'guide', a: 'tour' });
  w.run(15000);
  assert.equal(tips(), 0);
  b.send({ t: 'guide', a: 'skip' });
  w.run(1000);
  assert.equal(tips(), 1);
  w.run(6000);
  assert.equal(tips(), 1);
  w.run(30000);
  assert.equal(tips(), 3);
  assert.deepEqual(w.errors, []);
});

test('ogni mestiere parte con la barra pronta e solo con cose che possiede', () => {
  const want = {
    samurai: 'medikit',
    netrunner: 'arrow',
    pistolero: 'medikit',
    tecnico: 'pickaxe',
    synther: 'music',
    dronista: 'taming',
    ombra: 'hiding',
  };
  for (const prof in want) {
    const { w, b, m } = start(prof),
      bar = b.last('enter').bar;
    assert.equal(bar.length, 10);
    const L = bar.filter(Boolean);
    assert.ok(L.length >= 3, `${prof}: ${L.length} caselle`);
    for (const q of L)
      if (q.k === 'item')
        assert.ok(w.find(m, q.i) || Object.values(m.equip).some((i) => w.items.get(i).t === q.i), q.i);
      else if (q.k === 'skill') assert.ok(m.skills[q.id] && SKILLS[q.id].use, q.id);
      else assert.ok(w.find(m, 'deck').sp.includes(q.id), q.id);
    if (prof !== 'synther') assert.equal(L[0].id || L[0].i, want[prof]);
  }
  assert.ok(start('pistolero').m.equip.rh, 'la pistola è già in mano');
  assert.equal(
    starterBar(
      {},
      () => false,
      () => false,
      () => false,
    ),
    null,
  );
  assert.equal(profOf({ tailor: 50, swords: 20 }), 'tecnico');
});

test('tutte le 49 abilità dicono a che cosa servono e come crescono', () => {
  assert.equal(SKILL_IDS.length, 49);
  for (const k of SKILL_IDS) {
    assert.ok(SKILLS[k].d.length > 30, k);
    assert.ok(SKILLS[k].up.length > 5 && /^[a-zà-ù]/.test(SKILLS[k].up), k);
  }
});
