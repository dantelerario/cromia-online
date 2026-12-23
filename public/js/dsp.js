// Sintesi campione per campione: oscillatori puliti, soffi filtrati, corpi risonanti, granelli e voci con formanti.
// Funziona anche fuori dal browser, così i test possono misurare ogni suono.
const { sin, cos, tan, exp, min, max, abs, floor, ceil, sqrt, tanh, PI } = Math, TAU = PI * 2;
export const RATE = 44100;
export const rng = (a) => () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
// un numero, oppure una serie di valori attraversata nel tempo (interpolazione geometrica: giusta per le frequenze)
const curve = (c) => (typeof c === 'number' ? () => c : (x) => { const q = x * (c.length - 1), i = min(c.length - 2, floor(q)); return c[i] * (c[i + 1] / c[i]) ** (q - i); });
const blep = (t, dt) => { if (t < dt) { t /= dt; return t + t - t * t - 1; } if (t > 1 - dt) { t = (t - 1) / dt; return t * t + t + t + 1; } return 0; };
const BODY = { bar: [1, 2.756, 5.404, 8.933, 13.34], plate: [1, 1.594, 2.136, 2.653, 2.918, 3.5, 4.06, 4.6, 5.21, 6.1, 7.3], bell: [0.5, 1, 1.19, 1.5, 2, 2.51, 2.66, 3.01, 4.1], wood: [1, 2.57, 4.2], tube: [1, 2.01, 3.03, 4.17, 5.43, 6.8], glass: [1, 2.32, 4.25, 6.63, 9.38] };
const VOWEL = { a: [780, 1220, 2600, 3600], e: [500, 1800, 2550, 3500], i: [300, 2250, 2950, 3600], o: [480, 880, 2450, 3300], u: [320, 760, 2300, 3300], r: [480, 1300, 1750, 3200] };

export class Syn {
  constructor(dur, seed = 1, rate = RATE) { this.R = rate; this.d = new Float32Array(ceil(dur * rate)); this.r = rng(seed * 7919 + 13); }
  j(a = 0.06) { return 1 + (this.r() * 2 - 1) * a; }
  span(o, d) { const s = max(0, floor((o.at || 0) * this.R)); return [s, max(0, min(floor(d * this.R), this.d.length - s))]; }
  // inviluppo: a attacco, h tenuta, k rapidità della coda
  env(o, d) { const R = this.R, a = max(1, (o.a ?? 0.002) * R), h = a + (o.h || 0) * R, n = max(1, d * R - h), k = o.k ?? 5, z = exp(-k), g = 1 / (1 - z); return (i) => (i < a ? i / a : i < h ? 1 : (exp((-k * (i - h)) / n) - z) * g); }
  filter(ty, f, q) { const R = this.R, F = curve(f), k = 1 / q; let a1 = 0, a2 = 0, a3 = 0, x1 = 0, x2 = 0; const lim = R * 0.46; return { set(x) { const g = tan((PI * min(lim, max(18, F(x)))) / R); a1 = 1 / (1 + g * (g + k)); a2 = g * a1; a3 = g * a2; }, run(v) { const v3 = v - x2, v1 = a1 * x1 + a2 * v3, v2 = x2 + a2 * x1 + a3 * v3; x1 = 2 * v1 - x1; x2 = 2 * v2 - x2; return ty === 'lp' ? v2 : ty === 'bp' ? v1 * k : v - k * v1 - v2; } }; }

  // oscillatore: vib [Hz, quota], fm [rapporto, indice, rapidità], am [Hz, quota], f filtro [tipo, curva, q], rough tremolio di periodo
  osc(ty, f, d, v, o = {}) {
    const [s, n] = this.span(o, d), R = this.R, D = this.d, F = curve(f), E = this.env(o, d), [vr, vd] = o.vib || [0, 0], [fr, fi, fk] = o.fm || [0, 0, 0], [ar, ad] = o.am || [0, 0], flt = o.f && this.filter(o.f[0], o.f[1], o.f[2] || 0.8), ro = o.rough || 0; let p = o.ph ?? (ty === 'sin' ? 0 : this.r()), q = 0, dt = 0, jt = 1;
    for (let i = 0; i < n; i++) {
      if (!(i & 15)) { dt = (F(i / n) * (vd ? 1 + vd * sin((TAU * vr * i) / R) : 1) * jt) / R; flt?.set(i / n); } p += dt; if (p >= 1) { p -= 1; if (ro) jt = 1 + (this.r() - 0.5) * ro; }
      let y; if (ty === 'sin') { if (fr) { q += dt * fr; y = sin(TAU * (p + fi * exp((-fk * i) / n) * sin(TAU * q) * 0.159)); } else y = sin(TAU * p); } else if (ty === 'saw') y = 2 * p - 1 - blep(p, dt); else if (ty === 'sq') y = (p < 0.5 ? 1 : -1) + blep(p, dt) - blep((p + 0.5) % 1, dt); else y = 4 * abs(p - 0.5) - 1;
      if (flt) y = flt.run(y); D[s + i] += y * v * E(i) * (ad ? 1 - ad * (0.5 + 0.5 * sin((TAU * ar * i) / R)) : 1);
    } return this;
  }
  // soffio filtrato; o.col = 1 toglie acuti alla sorgente
  noise(ty, f, q, d, v, o = {}) {
    const [s, n] = this.span(o, d), R = this.R, D = this.d, E = this.env(o, d), flt = this.filter(ty, f, q), [ar, ad] = o.am || [0, 0], c = o.col ? 0.94 : 0; let b = 0;
    for (let i = 0; i < n; i++) { if (!(i & 31)) flt.set(i / n); let w = this.r() * 2 - 1; if (c) { b = b * c + w * (1 - c) * 5; w = b; } D[s + i] += flt.run(w) * v * E(i) * (ad ? 1 - ad * (0.5 + 0.5 * sin((TAU * ar * i) / R)) : 1); } return this;
  }
  // corpo colpito: somma di modi che si spengono, gli acuti per primi
  ring(b, f, d, v, o = {}) {
    const L = BODY[b], R = this.R, D = this.d, s = floor((o.at || 0) * R), sl = o.sl ?? 0.75, at = max(1, (o.a ?? 0.0006) * R); L.forEach((m, i) => { const F = f * m * this.j(o.j ?? 0.02); if (F > R * 0.45) return; const A = (v * this.j(0.3)) / (i + 1) ** sl, dd = d / (1 + i * (o.dk ?? 0.35)), r = exp(-6.9 / (dd * R)), w = (TAU * F) / R, c = cos(w) * r, z = sin(w) * r, n = min(D.length - s, floor(dd * R)); let x = 0, y = A; for (let k = 0; k < n; k++) { const t = x * c + y * z; y = y * c - x * z; x = t; D[s + k] += k < at ? (x * k) / at : x; } }); return this;
  }
  // manciata di granelli: ghiaia, neve, scintille, vetri
  grain(n, d, v, lo, hi, o = {}) { const L = o.len || 0.004; for (let i = 0; i < n; i++) { const u = this.r(), t = (o.at || 0) + d * (o.pw ? u ** o.pw : u), f = lo * (hi / lo) ** this.r(); this.noise(o.ty || 'bp', f, o.q || 1.6, L * (0.6 + this.r()), v * (0.3 + 0.7 * this.r()) * (o.fade ? 1 - (t - (o.at || 0)) / (d * 1.05) : 1), { at: t, a: 0.0004, k: 4 }); } return this; }
  // voce: sorgente glottale e quattro formanti. s taglia della gola (grande = grave), rough raucedine, br fiato, sub ottava sotto
  vox(f0, vow, d, v, o = {}) {
    const [s, n] = this.span(o, d), R = this.R, D = this.d, F = curve(f0), E = this.env({ a: 0.02, k: 3.5, ...o }, d), V = vow.split('>').map((c) => VOWEL[c]), sc = 1 / (o.s || 1), ro = o.rough || 0, br = o.br ?? 0.12, G = [1, 0.62, 0.3, 0.16], fl = [0, 1, 2, 3].map((k) => this.filter('bp', V.length > 1 ? V.map((q) => q[k] * sc) : V[0][k] * sc, [6, 9, 11, 12][k])), [ar, ad] = o.am || [0, 0]; let p = this.r(), dt = 0, jt = 1, am = 1, alt = 0, lp = 0;
    for (let i = 0; i < n; i++) {
      if (!(i & 15)) { dt = (F(i / n) * jt * (o.vib ? 1 + o.vib[1] * sin((TAU * o.vib[0] * i) / R) : 1)) / R; for (const q of fl) q.set(i / n); } p += dt; if (p >= 1) { p -= 1; jt = 1 + (this.r() - 0.5) * (0.02 + ro * 0.16); alt ^= 1; am = 1 - ro * (alt ? 0.55 : 0) - ro * 0.3 * this.r(); }
      let x = (2 * p - 1 - blep(p, dt)) * am; lp += (x - lp) * 0.35; x = lp + (this.r() * 2 - 1) * br * (0.5 + 0.5 * p); let y = 0; for (let k = 0; k < 4; k++) y += fl[k].run(x) * G[k]; D[s + i] += (y * 1.6 + x * (o.dry ?? 0.06)) * v * E(i) * (ad ? 1 - ad * (0.5 + 0.5 * sin((TAU * ar * i) / R)) : 1);
    } return this;
  }
  // --- lavorazioni sull'intero suono
  sat(k) { const D = this.d, g = 1 / tanh(k); for (let i = 0; i < D.length; i++) D[i] = tanh(D[i] * k) * g; return this; }
  eq(ty, f, q = 0.7) { const F = this.filter(ty, f, q), D = this.d, n = D.length; for (let i = 0; i < n; i++) { if (!(i & 63)) F.set(i / n); D[i] = F.run(D[i]); } return this; }
  crush(h, b = 5) { const D = this.d, q = 2 ** b; let l = 0; for (let i = 0; i < D.length; i++) { if (!(i % h)) l = Math.round(D[i] * q) / q; D[i] = l; } return this; }
  echo(t, fb, mix = 1) { const D = this.d, k = floor(t * this.R); for (let i = k; i < D.length; i++) D[i] += D[i - k] * fb * mix; return this; }
  verb(t = 0.6, mix = 0.3, tone = 0.4) { const D = this.d, n = D.length, R = this.R, W = new Float32Array(n); for (const m of [0.0297, 0.0371, 0.0411, 0.0437, 0.0533]) { const k = floor(m * R), g = 10 ** ((-3 * m) / t), b = new Float32Array(k); let p = 0, l = 0; for (let i = 0; i < n; i++) { const y = b[p]; l += (y - l) * tone; b[p] = D[i] + l * g; if (++p >= k) p = 0; W[i] += y * 0.2; } } for (const m of [0.005, 0.0017]) { const k = floor(m * R), b = new Float32Array(k); let p = 0; for (let i = 0; i < n; i++) { const y = b[p], x = W[i] + y * -0.6; b[p] = x; W[i] = y + x * 0.6; if (++p >= k) p = 0; } } for (let i = 0; i < n; i++) D[i] += W[i] * mix; return this; }
  // volume percepito: la finestra di 50 ms più forte, trascurando i bassi profondi
  loud() { const D = this.d, R = this.R, w = floor(R * 0.05), h = floor(R * 0.01), c = 1 - exp((-TAU * 110) / R); let l = 0, best = 0; const q = new Float32Array(ceil(D.length / h)); for (let i = 0; i < D.length; i++) { l += (D[i] - l) * c; const y = D[i] - l * 0.8; q[floor(i / h)] += y * y; } const m = max(1, Math.round(w / h)); for (let i = 0; i < q.length; i++) { let s = 0; for (let k = 0; k < m; k++) s += q[i + k] || 0; best = max(best, s); } return sqrt(best / w); }
  norm(l, tail = 0.006) { const D = this.d, n = D.length, g = l / (this.loud() || 1), e = min(n, floor(this.R * tail)); let dc = 0; for (let i = 0; i < n; i++) dc += D[i]; dc /= n; for (let i = 0; i < n; i++) { let y = (D[i] - dc) * g; const a = abs(y); if (a > 0.75) y = Math.sign(y) * (0.75 + 0.24 * tanh((a - 0.75) / 0.24)); D[i] = i < n - e ? y : (y * (n - i)) / e; } return D; }
  // chiude il suono ad anello: la coda sfuma nell'inizio
  loop(x) { const D = this.d, k = floor(x * this.R), n = D.length - k, O = new Float32Array(n); O.set(D.subarray(0, n)); for (let i = 0; i < k; i++) { const a = i / k; O[i] = D[i] * sqrt(a) + D[n + i] * sqrt(1 - a); } this.d = O; return this; }
}
