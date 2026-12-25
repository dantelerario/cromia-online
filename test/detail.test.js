// Dettaglio automatico: scende se il gioco resta lento, risale quando può, non va avanti e indietro. E il conto dei disegni riuniti.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Detail, Meter } from '../public/js/detail.js';

// fa girare il gioco per un po' su un computer finto: speed(livello, istante) dà [ms fra fotogrammi, ms di calcolo]
function play(d, minutes, speed, n = 3, start = 0) {
  const moves = [];
  let t = 0,
    slow = 0;
  while (t < minutes * 60000) {
    const [dt, cost] = speed(d.level, start + t);
    t += dt;
    if (dt > 34) slow += dt;
    if (d.tick(dt, cost, n)) moves.push([Math.round((start + t) / 1000), d.level]);
  }
  return { moves, slow: slow / t };
}

test('un computer veloce resta al massimo, uno lento scende e ci resta', () => {
  const a = new Detail();
  assert.deepEqual(play(a, 60, () => [16.7, 6]).moves, []);
  // sempre lento: scende fino in fondo in pochi secondi e non risale
  const b = new Detail(),
    r = play(b, 60, () => [70, 60]);
  assert.deepEqual(
    r.moves.map((m) => m[1]),
    [1, 2],
  );
  assert.ok(r.moves[1][0] < 20, `in fondo dopo ${r.moves[1][0]} s`);
});

test('dopo un rallentamento passeggero si torna al massimo', () => {
  // un minuto di fatica (altro programma, piazza piena), poi tutto liscio
  const d = new Detail(),
    r = play(d, 6, (l, t) =>
      t < 60000
        ? [
            [55, 45],
            [38, 30],
            [18, 9],
          ][l]
        : [16.7, 5],
    );
  assert.equal(d.level, 0, JSON.stringify(r.moves));
  assert.ok(r.moves.at(-1)[0] < 240, `al massimo dopo ${r.moves.at(-1)[0]} s`);
});

test('se il livello alto non regge, le prove si diradano invece di oscillare', () => {
  // al livello pieno non ce la fa, a quello sotto va liscio: il caso che farebbe avanti e indietro
  const d = new Detail(),
    r = play(d, 120, (l) => (l ? [16.7, 5] : [48, 14]));
  assert.ok(r.moves.length <= 16, `${r.moves.length} cambi in due ore: ${JSON.stringify(r.moves)}`);
  assert.ok(r.slow < 0.02, `lento per il ${(r.slow * 100).toFixed(1)}% del tempo`);
  // ogni prova arriva più tardi della precedente, fino a una ogni mezz'ora
  const at = r.moves.filter((m) => m[1] === 0).map((m) => m[0]),
    gaps = at.slice(1).map((t, i) => t - at[i]);
  gaps.slice(1).forEach((g, i) => assert.ok(g >= Math.min(1790, gaps[i] * 1.5), `prove a ${at.join(', ')} s`));
  // regge la prova ma cade poco dopo: anche così ci si dirada
  const e = new Detail();
  let up = 0;
  const q = play(e, 120, (l, t) => {
    if (l) return ((up = t), [16.7, 5]);
    return t - up > 25000 ? [48, 14] : [16.7, 9];
  });
  assert.ok(q.moves.length <= 16, `${q.moves.length} cambi`);
});

test('schermi lenti o velocissimi e schede nascoste non ingannano la scelta', () => {
  // telefono in risparmio energia: 30 fotogrammi fissi non sono un rallentamento
  assert.deepEqual(play(new Detail(), 30, () => [33.4, 8]).moves, []);
  // schermo a 144 Hz
  assert.deepEqual(play(new Detail(), 30, () => [6.9, 3]).moves, []);
  // 60 fotogrammi ma con il processore al limite: si resta dove si è
  const d = new Detail();
  play(d, 1, () => [60, 50]);
  const l = d.level;
  assert.ok(l > 0);
  assert.deepEqual(play(d, 20, () => [16.7, 15]).moves, []);
  // la scheda nascosta dà salti di minuti: non contano
  const h = new Detail();
  for (let i = 0; i < 500; i++) h.tick(i % 2 ? 60000 : 16.7, 5, 3);
  assert.equal(h.level, 0);
  // un solo livello possibile: non c'è niente da cambiare
  assert.deepEqual(play(new Detail(), 5, () => [90, 80], 1).moves, []);
});

test('il riquadro delle prestazioni misura giusto', () => {
  const m = new Meter();
  assert.equal(m.read(), null);
  for (let i = 0; i < 29; i++) m.add(20, 5);
  m.add(60, 35);
  m.add(5000, 1); // scheda nascosta
  const r = m.read();
  assert.equal(Math.round(r.fps), 47);
  assert.equal(r.worst, 60);
  assert.equal(r.cost, 6);
  assert.equal(m.read(), null);
});
