// Passo e corsa: piedi fermi in appoggio, fase di volo, spalle opposte al bacino, nessuno strappo fra un movimento e l'altro.
import test from 'node:test';
import assert from 'node:assert';
import { pose, humanBones, Z } from '../public/js/rig.js';
import { strideAt } from '../public/js/locomotion.js';
import { move, slide, place, animation } from '../public/js/motion.js';
import { DX, DY } from '../public/shared/const.js';

const HX = 0.09, at = (t, o) => { const P = pose('run', t, {}, o), B = humanBones(P, {}); const sole = (b, s) => [B.pt(b, [s * HX, -0.058, 0]), B.pt(b, [s * HX, 0.085, 0]), B.pt(b + 1, [s * HX, 0.168, 0])]; return { P, B, L: sole(13, -1), R: sole(17, 1) }; };
const low = (S) => S.reduce((m, q, i) => (q[2] < S[m][2] - 0.0005 ? i : m), 0);

for (const [name, v, run] of [['passo', 2.5, 0], ['passo in diagonale', 3.54, 0], ['corsa', 5, 1], ['corsa in diagonale', 7.07, 1], ['corsa lenta', 3, 1]]) test(`${name}: i piedi in appoggio non scivolano e non entrano nel terreno`, () => {
  const o = { st: strideAt(v, run) / 1.16, run }, N = 200, e = 0.0005; let air = 0, bad = 0, on = 0, z0 = null, jump = 0;
  for (let i = 0; i < N; i++) {
    const t = i / N, a = at(t, o), b = at(t + e, o); for (const s of ['L', 'R']) { const m = low(a[s]); assert.ok(a[s][m][2] > -0.012, `piede a ${a[s][m][2]} in ${t}`); if (a[s][m][2] < 0.0008 && b[s][m][2] < 0.0008) { on++; if (Math.abs((b[s][m][1] - a[s][m][1]) / e / o.st + 1) > 0.08) bad++; } }
    if (Math.min(...a.L.map((q) => q[2]), ...a.R.map((q) => q[2])) > 0.004) air++; const z = a.B.pt(0, [0, 0, Z.hip])[2]; if (z0 !== null) jump = Math.max(jump, Math.abs(z - z0)); z0 = z;
  }
  assert.ok(bad / on < 0.09, `scivola in ${bad} istanti su ${on}`); assert.ok(run ? air / N > (v > 4 ? 0.2 : 0.08) : air / N < 0.07, `in volo ${air / N}`); assert.ok(jump < 0.006, `il bacino salta di ${jump}`);
});

test('quando la gamba sinistra è avanti lo sono anche il bacino sinistro e il braccio destro', () => {
  for (const [v, run] of [[2.5, 0], [5, 1]]) { const a = at(0.96, { st: strideAt(v, run) / 1.16, run }).B, hip = a.pt(0, [-HX, 0, Z.hip])[1] - a.pt(0, [HX, 0, Z.hip])[1], sho = a.pt(2, [-0.19, 0, Z.sho])[1] - a.pt(2, [0.19, 0, Z.sho])[1], han = a.pt(6, [-0.19, 0, Z.wri])[1] - a.pt(9, [0.19, 0, Z.wri])[1]; assert.ok(a.pt(13, [-HX, 0, Z.ank])[1] > a.pt(17, [HX, 0, Z.ank])[1]); assert.ok(hip > 0.01 && sho < -0.03 && han < -0.2, [hip, sho, han].join()); }
});

test('camminando in diagonale si resta al passo, la svolta è continua e prende la via più corta', () => {
  const m = { id: 3, b: { r: 'human' }, q: [], x: 0, y: 0, rx: 0, ry: 0, d: 1, f: 0, mt0: 0, dur: 1 }; place(m, 0, 0); let next = 0, was = m.d * 2;
  for (let t = 0; t < 2400; t += 16) { if (t >= next) { const d = t < 1200 ? 1 : 7; m.d = d; m.x += DX[d]; m.y += DY[d]; slide(m, t, 412); next += 400; } move(m, t, 16); const a = animation(m, t); if (t > 100) assert.equal(a.a, 'walk'); let g = Math.abs(m.vd - was); g = Math.min(g, 16 - g); assert.ok(g < 1.2, `scatto di ${g} a ${t} ms`); was = m.vd; assert.ok(m.vd >= 0 && m.vd < 16 && Number.isFinite(m.ph)); }
  assert.ok(Math.abs(m.vd - 14) < 0.05);
});
