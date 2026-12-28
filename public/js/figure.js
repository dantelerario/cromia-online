// Figure in scena: costruisce e conserva i modelli, sceglie la posa del momento e la sfuma con quella precedente.
import { humanMesh, humanSpec } from './people.js';
import { beastMesh, beastBones } from './beasts.js';
import { pose, humanBones, KEYS, LOOPS, REST } from './rig.js';
import { Bones, ID, ease, clamp, lerp } from './bones.js';
import { animation, paces, deathOf, SIZE } from './motion.js';
import { stage } from './stage.js';
import { helm } from './vehicles.js';
import { VEH } from '../shared/vehicles.js';
import { tr } from '../shared/lang.js';

const LEGS = ['sx', 'sy', 'Lx', 'Ly', 'Lz', 'Lp', 'La', 'Rx', 'Ry', 'Rz', 'Rp', 'Ra', 'ride', 'hy', 'pr', 'pp'];
const ARMS = ['lp', 'lr', 'le', 'li', 'rp', 'rr', 're', 'ri', 'wp', 'wy'], wrap = (a) => a - Math.round(a / 6.2832) * 6.2832;
const isMan = (b) => b.r === 'human', TAU = Math.PI * 2;
// Passaggi fra un movimento e l'altro. Niente dissolvenza: la posa nuova parte subito e la differenza con quella vecchia si spegne come una molla,
// conservando la velocità che ogni articolazione aveva. Gambe pronte, busto più pesante, braccia che arrivano per ultime e oscillano appena.
const SPR = [[17, 1], [12.5, 0.78], [11, 0.68], [20, 1]], GROUP = { ln: 1, tw: 1, cr: 1, hp: 1, hw: 1, hr: 1, bk: 1, lp: 2, lr: 2, le: 2, li: 2, lw: 2, rp: 2, rr: 2, re: 2, ri: 2, rw: 2, wp: 1, wy: 1, sx: 0, sy: 0, sz: 0, Lx: 0, Ly: 0, Lz: 0, Lp: 0, La: 0, Rx: 0, Ry: 0, Rz: 0, Rp: 0, Ra: 0, hy: 0, pr: 0, pp: 0 };
const PK = Object.keys(REST).filter((k) => k !== 'wv' && k !== 'drag' && k !== 'sway' && k !== 'flash'), PG = PK.map((k) => GROUP[k] ?? 3), YAW = PK.indexOf('yaw'), LY = PK.indexOf('Ly'), RY = PK.indexOf('Ry');
// evoluzione esatta di una molla smorzata in un tempo T: x' = a x + b v, v' = c x + d v
function damp(w, z, T) { const e = Math.exp(-z * w * T); if (z >= 1) return [e * (1 + w * T), e * T, -e * w * w * T, e * (1 - w * T)]; const q = w * Math.sqrt(1 - z * z), c = Math.cos(q * T), s = Math.sin(q * T); return [e * (c + (z * w * s) / q), (e * s) / q, (-e * w * w * s) / q, e * (c - (z * w * s) / q)]; }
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
    const F = m.fg || (m.fg = { bones: new Bones(32), a: '', ds: 0, dv: 0, ss: 0, sv: 0 }), tool = m.tlk && now < m.anT + m.anD, lk = tool ? m.tlk : m.lk, M = this.mesh(m.b, tool ? m.tq : m.q, lk, must) || F.M; if (!M) return null; if (F.M !== M) { if (!F.man || !isMan(m.b)) F.P = F.old = F.X = null; F.M = M; F.man = isMan(m.b); }
    const car = m.f & 8 && m.mt?.cab ? m.mt : null; if (car) return this.car(m, car, now, must); const an = animation(m, now), soft = !this.st.gl, id = m.id % 997, tag = an.a === 'run' ? 'walk' : an.a + (an.once ? m.anT : ''); let d16 = m.vd ?? m.d * 2, clock = now, t = an.t; if (soft) { d16 = Math.round(d16) & 15; if (an.A?.st) an.A = { run: Math.round(an.A.run), st: Math.max(1, Math.round(an.A.st * 2)) / 2 }; const N = tag === 'walk' ? 12 : 10; t = (Math.floor(t * N) + 0.5) / N; clock = Math.floor(now / 140) % 24 * 140; }
    const ctx = { now: clock, id: soft ? 0 : id, v: soft ? Math.round(m.v || 0) : m.v || 0, turn: soft ? 0 : clamp((m.turn || 0) * (m.b.r === 'veh' || m.mt?.r === 'veh' ? 0.4 : 0.12), -1, 1), roll: soft ? 0 : m.roll || 0, acc: soft ? 0 : m.acc || 0, on: m.f & 8 || m.moving ? 1 : 0 }, mt = m.f & 8 && m.mt && !an.a.startsWith('die'), o = { shadow: !(m.f & 2) && !m.b.ghost, tint: m.castHue, s: (m.b.s || 1) * SIZE, a: m.b.ghost ? 0.82 : 1 }, parts = [{ mesh: M, bones: F.bones }];
    const fresh = tag !== F.tag; if (fresh) { if (F.bones.done) F.old = F.bones.m.slice(); F.t0 = now; F.a = an.a; F.tag = tag; } const dur = an.once && !LOOPS.has(an.a) ? 75 : 170, u = soft ? 1 : (now - F.t0) / dur;
    if (isMan(m.b)) {
      const k = M.k, legs = !mt && m.moving && !m.b.ghost; let P = pose(an.a, t, k, an.A), W = 0;
      if (legs && an.once && !an.a.startsWith('die')) { const R = pose(m.gait, soft ? (Math.floor(m.ph * 8) + 0.5) / 8 : m.ph, k, paces(m)); for (const q of LEGS) P[q] = R[q]; P.sz = R.sz; P.ln = (P.ln + R.ln) / 2; P.drag = Math.max(P.drag, R.drag); W = 1 + Math.floor(m.ph * 8); } // si colpisce anche camminando
      else if (legs && m.f & 1 && !an.once) { const R = pose('war', (clock % 900) / 900, k); const run = m.rb || 0; for (const q of ARMS) P[q] = lerp(P[q], R[q], q[0] === 'l' && !(k.two || k.gun) ? 0.7 - 0.48 * run : 0.78 - 0.2 * run); P.tw = P.tw * 0.5 - 0.1; P.hw = -P.tw * 0.42; P.sz -= 0.015; P.ln += 0.03; W = 20; } // in guerra l'arma resta alta
      if (!soft) this.body(m, F, P, now, an); if (mt && m.mt.v !== 'cormorano') { const R = an.a.startsWith('ride') ? P : pose(m.v > 1.2 ? 'rideM' : 'ride', (now % 900) / 900, k); if (R !== P) { for (const q of LEGS) P[q] = R[q]; P.sz = R.sz; P.ln = (P.ln + R.ln) / 2; P.rein = an.a.startsWith('hit') ? 1 : 0; } }
      if (!soft) this.settle(F, P, now, fresh, an, m); F.P = P; F.W = W; humanBones(P, k, F.bones);
      if (mt) { const B = F.mb || (F.mb = new Bones(32)), V = this.mesh(m.mt, null, 'mt' + JSON.stringify(m.mt), must) || F.V; if (V) { F.V = V; beastBones(m.mt, 'stand', t, ctx, B); F.bones.whole(B.ax(0), B.pt(0, m.mt.r === 'veh' ? helm(m.mt.v).at : [0, 0, 0])); parts.push({ mesh: V, bones: B }); } }
      if (P.strike > 0.34 && P.strike < 0.86 && KEYS[an.a] && !k.gun) o.trail = 1;
    } else { if (m.legs && !soft) ctx.live = (P, fly) => { if (!fly) this.body(m, F, P, now, an); this.settle(F, P, now, fresh, an, m); }; if (an.A?.st) ctx.pace = an.A; beastBones(m.b, an.a, t, ctx, F.bones); if (u < 1 && F.old && !ctx.live && !an.a.startsWith('die')) { const e = ease(clamp(u, 0, 1)), A = F.bones.m, C = F.old; for (let i = 0; i < A.length; i++) A[i] = C[i] + (A[i] - C[i]) * e; } if (F.bones.p?.tip && (an.a === 'atk' || an.a === 'atk2') && t > 0.34 && t < 0.86) o.trail = 1; }
    F.bones.done = 1; if (an.a.startsWith('hit')) o.flash = Math.max(0, 0.5 - t * 1.6); if (m.f & 32) o.cold = 0.5 + 0.2 * Math.sin(now * 0.01); if (soft) o.key = `${lk}|${an.a}|${t}|${d16}|${an.A?.st ? an.A.run + '/' + an.A.st : an.A?.toFixed(1)}|${F.W || 0}|${isMan(m.b) && !mt ? 0 : clock}|${mt ? (m.mt.v || 1) + m.mt.c : 0}|${isMan(m.b) ? 0 : ctx.v}`; if (soft && F.last?.D === this.st.D && F.last.src) o.last = F.last;
    const c = this.st.add(parts, d16, o); if (soft) F.last = c; if (c && o.trail && F.bones.p?.tip) { const T = F.bones.p.tip, H = F.bones.p.mid; c.trail = [this.flat(c, T), this.flat(c, H)]; } return c;
  }
  // abitacolo chiuso: si vede il mezzo, non chi lo guida
  car(m, b, now, must) {
    const F = m.vg3 || (m.vg3 = { bones: new Bones(32) }), k = 'mt' + JSON.stringify(b), M = this.mesh(b, null, k, must) || F.M; if (!M) return null; F.M = M; const soft = !this.st.gl, d16 = soft ? Math.round(m.vd ?? m.d * 2) & 15 : m.vd ?? m.d * 2;
    beastBones(b, 'stand', 0, { now: soft ? 0 : now, id: m.id % 997, v: soft ? 0 : m.v || 0, turn: soft ? 0 : clamp((m.turn || 0) * 0.4, -1, 1), roll: soft ? 0 : m.roll || 0, acc: soft ? 0 : m.acc || 0, on: 1 }, F.bones); return this.st.add([{ mesh: M, bones: F.bones }], d16, { shadow: !(m.f & 2), s: SIZE, key: soft ? `${k}|${d16}` : undefined });
  }
  // differenza con il movimento precedente: si spegne da sola, vedi SPR
  settle(F, P, now, fresh, an, m) {
    const n = PK.length, dt = (now - (F.st ?? now)) / 1000; F.st = now; if (!F.X || dt > 0.3) { F.X = new Float32Array(n); F.Xv = new Float32Array(n); F.O = PK.map((k) => P[k]); F.Ov = new Float32Array(n); F.fast = 1; return; }
    if (fresh) { for (let i = 0; i < n; i++) { let d = F.O[i] - P[PK[i]]; if (i === YAW) d = wrap(d); F.X[i] = d; F.Xv[i] = PG[i] === 3 ? 0 : clamp(F.Ov[i], -14, 14); } F.fast = an.once && !LOOPS.has(an.a) ? 2.3 : 1; if (!m.moving) m.side = F.O[RY] > F.O[LY]; }
    const T = Math.min(dt, 0.1), D = SPR.map(([w, z]) => damp(w * F.fast, F.fast > 1 ? 1 : z, T)); for (let i = 0; i < n; i++) { const [a, b, c, d] = D[PG[i]], x = F.X[i], v = F.Xv[i]; F.X[i] = a * x + b * v; F.Xv[i] = c * x + d * v; const o = P[PK[i]] + F.X[i]; if (T > 0) F.Ov[i] = (o - F.O[i]) / T; F.O[i] = o; P[PK[i]] = o; }
    if (P.le < 0.03) P.le = 0.03; if (P.re < 0.03) P.re = 0.03; if (!m.moving && !P.ride && P.fall < 0.1 && F.fast === 1) { P.Lz += Math.min(0.09, Math.abs(F.X[LY]) * 0.24); P.Rz += Math.min(0.09, Math.abs(F.X[RY]) * 0.24); } if (P.Lz < 0 && P.Lp <= 0) P.Lz = 0; if (P.Rz < 0 && P.Rp <= 0) P.Rz = 0; // fermandosi i piedi fanno l'ultimo passo, non strisciano
  }
  // il corpo sente il movimento: testa e busto guidano la svolta, ci si piega in curva, ci si tuffa in partenza e si frena all'indietro; capelli e mantello inseguono con una molla
  body(m, F, P, now, an) {
    const dt = Math.min(0.05, (now - (F.lt || now)) / 1000), v = Math.min(1, (m.v || 0) / 4), left = -(m.turn || 0) * (Math.PI / 8), spin = m.spin || 0, h = (m.id * 0.618) % 1, q = (m.id * 0.381) % 1; F.lt = now; if (an.a.startsWith('die')) return;
    const go = (x, w, to, W, z) => { const [a, b, c, d] = damp(W, z, dt), e = (F[x] || 0) - to, s = F[w] || 0; F[x] = to + a * e + b * s; F[w] = c * e + d * s; return F[x]; };
    P.bk += go('bs', 'bv', clamp(spin * 0.011, -0.2, 0.2) * v, 13, 0.8); P.hw += clamp(left * 0.4, -0.65, 0.65); P.tw += clamp(left * 0.2, -0.3, 0.3); const al = go('as', 'av', clamp((m.acc || 0) * 0.0075, -0.2, 0.2), 11, 0.6); P.ln += al; P.sy -= al * 0.14;
    if (!an.once) { P.lr += (h - 0.5) * 0.06; P.rr += (h - 0.5) * 0.06; P.hp += (q - 0.5) * 0.07; P.tw *= 0.85 + q * 0.35; P.ln += (h - 0.5) * 0.03; } // ognuno cammina a modo suo
    // fermo: il peso passa da una gamba all'altra, il respiro muove le spalle, lo sguardo vaga appena
    const idle = !m.moving && !P.ride && !an.once && (LOOPS.has(an.a) ? an.a === 'stand' || an.a === 'look' || an.a === 'wrist' : true) && !(m.f & 1), k = go('ik', 'iv', idle ? 1 : 0, 6, 1); if (k > 0.01) { const T = now / 1000 + m.id * 7.3, s = Math.tanh(2.4 * Math.sin((T * TAU) / (14 + h * 9))) * k, sx = 0.032 * s; P.sx += sx; P.Lx += sx * 0.3; P.Rx -= sx * 0.3; P.pr -= 0.055 * s; P.cr += 0.05 * s; P.hr -= 0.02 * s; P.sz -= 0.006 * k; if (s > 0) { P.La += 0.2 * s; P.Ly += 0.03 * s; } else { P.Ra -= 0.2 * s; P.Ry -= 0.05 * s; } P.hw += (0.07 * Math.sin(T * 0.63) + 0.04 * Math.sin(T * 1.31 + 1)) * k; P.hp += 0.025 * Math.sin(T * 0.47 + 2) * k; P.lp += 0.025 * Math.sin(T * 0.9) * k; P.rp += 0.025 * Math.sin(T * 0.8 + 2) * k; }
    // girandosi sul posto si fanno piccoli passi
    const tn = m.moving || P.ride ? 0 : Math.min(1, Math.abs(spin) / 9), tk = go('tk', 'tv', tn, 26, 1); if (tk > 0.02) { F.tp = ((F.tp || 0) + Math.abs(spin) * dt * 0.21) % 1; const s = Math.sin(F.tp * TAU); P.Lz += 0.075 * tk * Math.max(0, s); P.Rz += 0.075 * tk * Math.max(0, -s); P.Lp += 0.3 * tk * Math.max(0, s); P.Rp += 0.3 * tk * Math.max(0, -s); P.sz -= 0.02 * tk; P.sx -= 0.02 * tk * s; }
    if (Math.abs(F.ds - P.drag) > 2) F.ds = P.drag; P.drag = clamp(go('ds', 'dv', P.drag, 10.5, 0.75), -0.1, 1); P.sway = go('ss', 'sv', clamp(-spin * 0.03 * v - (P.tw || 0) * 0.14, -0.6, 0.6), 9.5, 0.38);
  }
  // punto del modello -> schermo, in pixel a zoom 1 rispetto ai piedi
  flat(c, p) { const V = c.V; return [(V[0] * p[0] + V[1] * p[1]) * c.S, -(V[3] * p[0] + V[4] * p[1] + V[5] * p[2]) * c.S]; }
  corpse(it, now, must) {
    const b = it.cb.b, man = isMan(b), F = it.fg || (it.fg = { bones: new Bones(32), b: { ...b, ghost: 0 }, key: '' }); if (!F.key) F.key = man ? keyOf(F.b, it.cb.q) : keyOf(b, it.cb.q); const M = this.mesh(man ? F.b : b, it.cb.q, F.key, must); if (!M) return null; const t = it.fellT ? clamp((now - it.fellT) / 760, 0, 1) : 1, die = deathOf(it.x, it.y);
    if (F.t !== t) { F.t = t; if (man) humanBones(pose(die, t, M.k), M.k, F.bones); else beastBones(b, die, t, { now: 1000, id: it.id % 97, v: 0 }, F.bones); } if (t >= 1) it.fellT = 0; const d = it.vd ?? it.d * 2; return this.st.add([{ mesh: M, bones: F.bones }], d, { shadow: 1, s: (b.s || 1) * SIZE, key: this.st.gl ? undefined : `${F.key}|${die}|${t.toFixed(1)}|${Math.round(d)}` });
  }
}

// ---------------------------------------------------------------- ritratto girevole per le finestre
export function portrait(b, q, o = {}) {
  const cv = document.createElement('canvas'), dpr = Math.min(3, window.devicePixelRatio || 1), W = o.w || 230, H = o.h || 330, x = cv.getContext('2d'); cv.width = W * dpr; cv.height = H * dpr; cv.style.width = W + 'px'; cv.style.height = H + 'px'; cv.className = 'doll'; cv.title = tr('Trascina per girare');
  const S = stage(), V = b.r === 'human' ? null : VEH[b.v] || b, sp = V ? null : humanSpec(b, q || []), make = () => (V ? beastMesh(b) : humanMesh(b, sp)); let M = make(), ep = S.epoch; cv.paint = (c) => { b = { ...b, c }; S.free(M); M = make(); last = 0; }; const B = new Bones(32); let a = o.dir ?? 8.9, drag = null, seen = 0, last = 0, vel = 0; const Z = (H / 71) * (o.k || 1), t0 = performance.now();
  cv.addEventListener('pointerdown', (e) => { drag = [e.clientX, a]; vel = 0; cv.setPointerCapture(e.pointerId); e.stopPropagation(); }); cv.addEventListener('pointermove', (e) => { if (drag) { const n = drag[1] - (e.clientX - drag[0]) * 0.045; vel = n - a; a = n; o.onturn?.(a); } }); for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, () => { drag = null; });
  const draw = (now) => { if (ep !== S.epoch || (!M.buf && !S.gl && !V)) { M = make(); ep = S.epoch; } const T = now - t0, an = !b.ghost && T % 9000 > 5600 && T % 9000 < 8300 ? 'look' : 'stand', t = an === 'look' ? ((T % 9000) - 5600) / 2700 : (T % 2560) / 2560, P = V ? null : pose(an, t, sp.k); if (V) beastBones(b, o.anim || 'stand', ((now - t0) % 1200) / 1200, { now, id: 1, v: 0, turn: 0, roll: 0, on: 1 }, B); else humanBones(P, sp.k, B); if (!drag) { a += vel + (V ? 0.05 : 0); vel *= 0.92; } const ss = S.gl ? 1 : 2; S.begin(Z * dpr * ss); const c = S.add([{ mesh: M, bones: B }], ((a % 16) + 16) % 16, { a: b.ghost ? 0.8 : 1, s: b.s || 1 }); if (!c) return; const sh = S.flush({ line: dpr > 1 ? 2 : 1 }); x.clearRect(0, 0, cv.width, cv.height); const X = cv.width / 2, Y = cv.height * (o.y || 0.915); x.save(); x.translate(X, Y); x.scale(1, 0.5); const g = x.createRadialGradient(0, 0, 0, 0, 0, W * dpr * 0.32); g.addColorStop(0, 'rgba(4,0,14,.75)'); g.addColorStop(1, 'rgba(4,0,14,0)'); x.fillStyle = g; x.fillRect(-X, -Y, X * 2, Y * 2); x.restore(); if (S.gl) x.drawImage(sh, c.x, c.y, c.w, c.h, Math.round(X - c.ox), Math.round(Y - c.oy), c.w, c.h); else { x.imageSmoothingQuality = 'high'; x.drawImage(c.src || sh, c.src ? 0 : c.x, c.src ? 0 : c.y, c.w, c.h, Math.round(X - c.ox / 2), Math.round(Y - c.oy / 2), c.w / 2, c.h / 2); } }; // senza scheda video: doppia risoluzione ridotta, bordi puliti
  const loop = (now) => { if (!cv.isConnected || (seen && !cv.getClientRects().length)) { if (seen || now - t0 > 4000) { S.free(M); return; } } else seen = 1; if (now - last > (S.gl ? 30 : 120) && (cv.isConnected || !last)) { last = now; try { draw(now); } catch (e) { console.error(e); return; } } requestAnimationFrame(loop); }; draw(performance.now()); requestAnimationFrame(loop); return cv;
}
export { ID };
