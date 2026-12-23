// Figure in scena: costruisce e conserva i modelli, sceglie la posa del momento e la sfuma con quella precedente.
import { humanMesh, humanSpec } from './people.js';
import { beastMesh, beastBones } from './beasts.js';
import { pose, humanBones, mixP, KEYS, LOOPS } from './rig.js';
import { Bones, ID, ease, clamp } from './bones.js';
import { animation } from './motion.js';
import { stage } from './stage.js';

const LEGS = ['sx', 'sy', 'Lx', 'Ly', 'Lz', 'Lp', 'La', 'Rx', 'Ry', 'Rz', 'Rp', 'Ra', 'ride', 'hy'];
const isMan = (b) => b.r === 'human', SIZE = 1.16; // un po' più grandi delle caselle: si leggono meglio
export const keyOf = (b, q) => JSON.stringify([b, (q || []).map((x) => [x[0], x[1], x[2]])]);

export class Figures {
  constructor(r) { this.r = r; this.st = stage(); this.m = new Map(); this.ep = this.st.epoch; }
  // modello dal catalogo; se il tempo del fotogramma è finito restituisce null e si riprova al prossimo
  mesh(b, q, key, must) {
    if (this.ep !== this.st.epoch) { this.m.clear(); this.ep = this.st.epoch; } let M = this.m.get(key); if (M) { this.m.delete(key); this.m.set(key, M); return M; } if (!must && this.r && this.r.budget < 0) return null; const t = performance.now();
    if (isMan(b)) { const sp = humanSpec(b, q); M = humanMesh(b, sp); M.k = sp.k; } else M = beastMesh(b); M.key = key; this.m.set(key, M); if (this.m.size > 130) { const [k, o] = this.m.entries().next().value; this.st.free(o); this.m.delete(k); } if (this.r) this.r.budget -= performance.now() - t; return M;
  }
  // una creatura o un giocatore: parti da disegnare e opzioni
  mob(m, now, must) {
    const F = m.fg || (m.fg = { bones: new Bones(32), a: '' }), M = this.mesh(m.b, m.q, m.lk, must) || F.M; if (!M) return null; if (F.M !== M) { F.M = M; F.P = F.from = F.old = null; }
    const an = animation(m, now), soft = !this.st.gl, id = m.id % 997, tag = an.a + (an.once ? m.anT : ''); let d16 = m.vd ?? m.d * 2, clock = now, t = an.t; if (soft) { d16 = Math.round(d16) & 15; t = (Math.floor(t * 10) + 0.5) / 10; clock = Math.floor(now / 140) % 24 * 140; }
    const ctx = { now: clock, id: soft ? 0 : id, v: soft ? Math.round(m.v || 0) : m.v || 0, turn: soft ? 0 : clamp((m.turn || 0) * 0.12, -1, 1) }, mt = m.f & 8 && m.mt && an.a !== 'die', o = { shadow: !(m.f & 2) && !m.b.ghost, tint: m.castHue, s: (m.b.s || 1) * SIZE, a: m.b.ghost ? 0.82 : 1 }, parts = [{ mesh: M, bones: F.bones }];
    if (an.a !== F.a || tag !== F.tag) { F.from = F.P; if (F.bones.done) F.old = F.bones.m.slice(); F.t0 = now; F.a = an.a; F.tag = tag; } const dur = an.once && !LOOPS.has(an.a) ? 75 : 170, u = soft ? 1 : (now - F.t0) / dur;
    if (isMan(m.b)) {
      const k = M.k; let P = pose(an.a, t, k, an.A); if (mt) { const R = an.a.startsWith('ride') ? P : pose(m.v > 1.2 ? 'rideM' : 'ride', (now % 900) / 900, k); if (R !== P) { for (const q of LEGS) P[q] = R[q]; P.sz = R.sz; P.ln = (P.ln + R.ln) / 2; P.rein = an.a === 'hit' ? 1 : 0; } }
      if (u < 1 && F.from) P = mixP(F.from, P, ease(u)); F.P = P; humanBones(P, k, F.bones);
      if (mt) { const B = F.mb || (F.mb = new Bones(32)), V = this.mesh(m.mt, null, 'mt' + JSON.stringify(m.mt), must) || F.V; if (V) { F.V = V; beastBones(m.mt, 'stand', t, ctx, B); F.bones.whole(B.ax(0), B.pt(0, [0, 0, 0])); parts.push({ mesh: V, bones: B }); } }
      if (P.strike > 0.34 && P.strike < 0.86 && KEYS[an.a] && !k.gun) o.trail = 1;
    } else { beastBones(m.b, an.a, t, ctx, F.bones); if (u < 1 && F.old && an.a !== 'die') { const e = ease(clamp(u, 0, 1)), A = F.bones.m, C = F.old; for (let i = 0; i < A.length; i++) A[i] = C[i] + (A[i] - C[i]) * e; } if (F.bones.p?.tip && (an.a === 'atk' || an.a === 'atk2') && t > 0.34 && t < 0.86) o.trail = 1; }
    F.bones.done = 1; if (an.a === 'hit') o.flash = Math.max(0, 0.5 - t * 1.6); if (m.f & 32) o.cold = 0.5 + 0.2 * Math.sin(now * 0.01); if (soft) o.key = `${m.lk}|${an.a}|${t}|${d16}|${an.A?.toFixed(1)}|${isMan(m.b) && !mt ? 0 : clock}|${mt ? 1 : 0}|${isMan(m.b) ? 0 : ctx.v}`; if (soft && F.last?.D === this.st.D && F.last.src) o.last = F.last;
    const c = this.st.add(parts, d16, o); if (soft) F.last = c; if (c && o.trail && F.bones.p) { const T = F.bones.p.tip, H = F.bones.p.mid; c.trail = [this.flat(c, T), this.flat(c, H)]; } return c;
  }
  // punto del modello -> schermo, in pixel a zoom 1 rispetto ai piedi
  flat(c, p) { const V = c.V; return [(V[0] * p[0] + V[1] * p[1]) * c.S, -(V[3] * p[0] + V[4] * p[1] + V[5] * p[2]) * c.S]; }
  corpse(it, now, must) {
    const b = it.cb.b, man = isMan(b), F = it.fg || (it.fg = { bones: new Bones(32), b: { ...b, ghost: 0 }, key: '' }); if (!F.key) F.key = man ? keyOf(F.b, it.cb.q) : keyOf(b, it.cb.q); const M = this.mesh(man ? F.b : b, it.cb.q, F.key, must); if (!M) return null; const t = it.fellT ? clamp((now - it.fellT) / (man ? 760 : 620), 0, 1) : 1;
    if (F.t !== t) { F.t = t; if (man) humanBones(pose('die', t, M.k), M.k, F.bones); else beastBones(b, 'die', t, { now: 1000, id: it.id % 97, v: 0 }, F.bones); } if (t >= 1) it.fellT = 0; const d = it.vd ?? it.d * 2; return this.st.add([{ mesh: M, bones: F.bones }], d, { shadow: 1, s: (b.s || 1) * SIZE, key: this.st.gl ? undefined : `${F.key}|die|${t.toFixed(1)}|${Math.round(d)}` });
  }
}

// ---------------------------------------------------------------- ritratto girevole per le finestre
export function portrait(b, q, o = {}) {
  const cv = document.createElement('canvas'), dpr = Math.min(3, window.devicePixelRatio || 1), W = o.w || 230, H = o.h || 330, x = cv.getContext('2d'); cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.className = 'doll'; cv.title = 'Trascina per girare';
  const S = stage(), sp = humanSpec(b, q || []); let M = humanMesh(b, sp), ep = S.epoch; const B = new Bones(32); let a = o.dir ?? 8.9, drag = null, seen = 0, last = 0, vel = 0; const Z = (H / 71) * (o.k || 1), t0 = performance.now();
  cv.addEventListener('pointerdown', (e) => { drag = [e.clientX, a]; vel = 0; cv.setPointerCapture(e.pointerId); e.stopPropagation(); }); cv.addEventListener('pointermove', (e) => { if (drag) { const n = drag[1] - (e.clientX - drag[0]) * 0.045; vel = n - a; a = n; o.onturn?.(a); } }); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => { drag = null; });
  const draw = (now) => { if (ep !== S.epoch || (!M.buf && !S.gl)) { M = humanMesh(b, sp); ep = S.epoch; } const T = now - t0, an = !b.ghost && T % 9000 > 5600 && T % 9000 < 8300 ? 'look' : 'stand', t = an === 'look' ? ((T % 9000) - 5600) / 2700 : (T % 2560) / 2560, P = pose(an, t, sp.k); humanBones(P, sp.k, B); if (!drag) { a += vel; vel *= 0.92; } const ss = S.gl ? 1 : 2; S.begin(Z * dpr * ss); const c = S.add([{ mesh: M, bones: B }], ((a % 16) + 16) % 16, { a: b.ghost ? 0.8 : 1, s: b.s || 1 }); if (!c) return; const sh = S.flush({ line: dpr > 1 ? 2 : 1 }); x.clearRect(0, 0, cv.width, cv.height); const X = cv.width / 2, Y = cv.height * 0.915; x.save(); x.translate(X, Y); x.scale(1, 0.5); const g = x.createRadialGradient(0, 0, 0, 0, 0, W * dpr * 0.32); g.addColorStop(0, 'rgba(4,0,14,.75)'); g.addColorStop(1, 'rgba(4,0,14,0)'); x.fillStyle = g; x.fillRect(-X, -Y, X * 2, Y * 2); x.restore(); if (S.gl) x.drawImage(sh, c.x, c.y, c.w, c.h, Math.round(X - c.ox), Math.round(Y - c.oy), c.w, c.h); else { x.imageSmoothingQuality = 'high'; x.drawImage(c.src || sh, c.src ? 0 : c.x, c.src ? 0 : c.y, c.w, c.h, Math.round(X - c.ox / 2), Math.round(Y - c.oy / 2), c.w / 2, c.h / 2); } }; // senza scheda video: doppia risoluzione ridotta, bordi puliti
  const loop = (now) => { if (!cv.isConnected || (seen && !cv.getClientRects().length)) { if (seen || now - t0 > 4000) { S.free(M); return; } } else seen = 1; if (now - last > (S.gl ? 30 : 120) && (cv.isConnected || !last)) { last = now; try { draw(now); } catch (e) { console.error(e); return; } } requestAnimationFrame(loop); }; draw(performance.now()); requestAnimationFrame(loop); return cv;
}
export { ID };
