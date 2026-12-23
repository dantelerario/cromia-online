// Costruttore di modelli low-poly: sezioni collegate, volumi smussati, lame, tubi, teli. Ogni vertice segue una o due ossa.
// Coordinate in posa di riposo: x = destra, y = avanti, z = alto. Angoli delle sezioni: 0 = davanti, positivi verso destra.
import { mix } from './raster.js';

const { sin, cos, PI, abs, min, max, sqrt, hypot, sign } = Math;
export const TAU = PI * 2;
export const shade = (h, k) => mix(h, k < 0 ? 0x0a0616 : 0xffffff, min(1, abs(k)));
// materiali: lucentezza, metallo, emissione, morbidezza delle facce (0 = sfaccettato, 1 = liscio)
export const MAT = { cloth: [0.05, 0, 0, 0.5], skin: [0.16, 0, 0, 0.82], hair: [0.34, 0, 0, 0.35], leather: [0.34, 0, 0, 0.45], rubber: [0.24, 0, 0, 0.6], metal: [0.8, 1, 0, 0.3], paint: [0.6, 0.35, 0, 0.35], bone: [0.22, 0, 0, 0.4], glow: [0, 0, 1, 1], gem: [0.9, 0, 0.45, 0], wet: [0.95, 0, 0, 0.9], fur: [0.06, 0, 0, 0.3] };

const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], norm = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };

export class Mesh {
  constructor() { this.v = new Float32Array(16 * 6000); this.n = 0; this.bone = 0; this.m = MAT.cloth; this.jit = 0.035; this.f = null; seed = 7; }
  // stato corrente: osso e materiale
  on(bone, mat) { this.bone = bone; if (mat) this.m = MAT[mat]; return this; }
  mat(k) { this.m = MAT[k]; return this; }
  // sistema di riferimento locale per ciò che si aggiunge (origine e assi)
  frame(o, X = [1, 0, 0], Y = [0, 1, 0], Z = [0, 0, 1]) { this.f = o ? { o, X, Y, Z } : null; return this; }
  rot(o, rx = 0, ry = 0, rz = 0) { const R = (v) => { let [x, y, z] = v, t; if (rx) { t = y * cos(rx) - z * sin(rx); z = y * sin(rx) + z * cos(rx); y = t; } if (ry) { t = x * cos(ry) + z * sin(ry); z = -x * sin(ry) + z * cos(ry); x = t; } if (rz) { t = x * cos(rz) - y * sin(rz); y = x * sin(rz) + y * cos(rz); x = t; } return [x, y, z]; }; return this.frame(o, R([1, 0, 0]), R([0, 1, 0]), R([0, 0, 1])); }
  w(p) { const f = this.f; return f ? [f.o[0] + f.X[0] * p[0] + f.Y[0] * p[1] + f.Z[0] * p[2], f.o[1] + f.X[1] * p[0] + f.Y[1] * p[1] + f.Z[1] * p[2], f.o[2] + f.X[2] * p[0] + f.Y[2] * p[1] + f.Z[2] * p[2]] : p; }

  // P: punti; F: facce [indici..., ] ; C(i faccia, k vertice) -> [colore, luce]
  add(P, F, C, o = {}) {
    const m = o.m ? MAT[o.m] : this.m; if (this.skip && (m === MAT.skin || m === MAT.hair)) return this; // icone dei vestiti: solo il capo, senza il corpo
    const k = o.k ?? m[3], al = (o.a ?? 1) * 255, jit = o.jit ?? (m[2] > 0.9 ? 0 : this.jit), e = o.e ?? m[2], b = o.b ?? this.bone, np = P.length, fr = this.f, wp = this.warp, bs = new Array(np), Q = new Array(np), S = new Float64Array(np * 3), nf = F.length, N = new Float64Array(nf * 3); let nv = 0;
    for (let i = 0; i < np; i++) { const p = P[i]; let q = typeof b === 'function' ? b(p[0], p[1], p[2], i) : b; if (typeof q === 'number') q = [q, q, 0]; bs[i] = q; let w = fr ? this.w(p) : p; if (wp) w = wp(w, q[2] > 0.5 ? q[1] : q[0]); Q[i] = w; }
    for (let j = 0; j < nf; j++) {
      const f = F[j], A = Q[f[0]], B = Q[f[1]], D = Q[f[2]], n = f.length; nv += (n - 2) * 3; const ux = B[0] - A[0], uy = B[1] - A[1], uz = B[2] - A[2], vx = D[0] - A[0], vy = D[1] - A[1], vz = D[2] - A[2]; let x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; if (n > 3) { const E = Q[f[3]], wx = E[0] - A[0], wy = E[1] - A[1], wz = E[2] - A[2]; x += vy * wz - vz * wy; y += vz * wx - vx * wz; z += vx * wy - vy * wx; }
      const l = sqrt(x * x + y * y + z * z) || 1; N[j * 3] = x / l; N[j * 3 + 1] = y / l; N[j * 3 + 2] = z / l; for (let q = 0; q < n; q++) { const i = f[q] * 3; S[i] += x; S[i + 1] += y; S[i + 2] += z; }
    }
    for (let i = 0; i < np * 3; i += 3) { const l = sqrt(S[i] * S[i] + S[i + 1] * S[i + 1] + S[i + 2] * S[i + 2]) || 1; S[i] /= l; S[i + 1] /= l; S[i + 2] /= l; }
    const need = (this.n + nv) * 16; if (need > this.v.length) { const g = new Float32Array(max(need, this.v.length * 2)); g.set(this.v); this.v = g; } const V = this.v; let c = this.n * 16;
    for (let j = 0; j < nf; j++) {
      const f = F[j], n = f.length, jt = 1 + (rnd() - 0.5) * 2 * jit, a = Q[f[0]], nx = N[j * 3], ny = N[j * 3 + 1], nz = N[j * 3 + 2];
      for (let t = 1; t < n - 1; t++) { const B = Q[f[t]], D = Q[f[t + 1]], ux = B[0] - a[0], uy = B[1] - a[1], uz = B[2] - a[2], vx = D[0] - a[0], vy = D[1] - a[1], vz = D[2] - a[2], X = uy * vz - uz * vy, Y = uz * vx - ux * vz, Zz = ux * vy - uy * vx; if (X * X + Y * Y + Zz * Zz < 1e-18) continue;
        for (let h = 0; h < 3; h++) { const q = h === 0 ? 0 : t + h - 1, i = f[q], g = C(j, q, i), p = Q[i], col = g[0], L = (g[1] ?? 1) * jt, w = bs[i], x = nx + (S[i * 3] - nx) * k, y = ny + (S[i * 3 + 1] - ny) * k, z = nz + (S[i * 3 + 2] - nz) * k, l = sqrt(x * x + y * y + z * z) || 1, r = (col >> 16 & 255) * L, gg = (col >> 8 & 255) * L, bb = (col & 255) * L;
          V[c] = p[0]; V[c + 1] = p[1]; V[c + 2] = p[2]; V[c + 3] = x / l; V[c + 4] = y / l; V[c + 5] = z / l; V[c + 6] = r > 255 ? 255 : r; V[c + 7] = gg > 255 ? 255 : gg; V[c + 8] = bb > 255 ? 255 : bb; V[c + 9] = al; V[c + 10] = m[0]; V[c + 11] = m[1]; V[c + 12] = e; V[c + 13] = w[0]; V[c + 14] = w[1]; V[c + 15] = w[2]; c += 16; } }
    }
    this.n = c / 16; return this;
  }

  // Sezioni collegate. R = [{ x, y, z, a, f, k, q, c, s, b, g, U, V }]: a = mezza larghezza, f = davanti, k = dietro, q = squadratura
  loft(R, o = {}) {
    const n = o.n || 10, arc = o.arc, full = !arc, nv = full ? n : n + 1, P = [], B = [], F = [], C = [], base = o.c ?? 0x888888, off = o.off ?? 0.5;
    const U0 = o.axis === 'y' ? [1, 0, 0] : o.axis === 'x' ? [0, 1, 0] : [1, 0, 0], V0 = o.axis === 'y' ? [0, 0, 1] : o.axis === 'x' ? [0, 0, 1] : [0, 1, 0];
    for (const r of R) for (let j = 0; j < nv; j++) {
      const t = full ? ((j + off) / n) * TAU : arc[0] + ((arc[1] - arc[0]) * j) / n, tt = t > PI ? t - TAU : t, S = sin(t), K = cos(t), q = 2 / (r.q || 2), g = r.g ? r.g(tt, r) : 1, u = sign(S) * abs(S) ** q * r.a * g, v = sign(K) * abs(K) ** q * (K >= 0 ? r.f ?? r.a : r.k ?? r.f ?? r.a) * g, U = r.U || U0, V = r.V || V0; P.push([(r.x || 0) + U[0] * u + V[0] * v, (r.y || 0) + U[1] * u + V[1] * v, (r.z || 0) + U[2] * u + V[2] * v]); B.push(r.b);
    }
    const ax = cross(R[0].V || V0, R[0].U || U0), L = R.length - 1, up = (R[L].x || 0) * ax[0] + (R[L].y || 0) * ax[1] + (R[L].z || 0) * ax[2] - (R[0].x || 0) * ax[0] - (R[0].y || 0) * ax[1] - (R[0].z || 0) * ax[2], flip = (up < 0) !== !!o.inv, face = (l, c) => { F.push(flip ? l.slice().reverse() : l); C.push(c); };
    for (let i = 0; i < L; i++) for (let j = 0; j < n; j++) { const j1 = full ? (j + 1) % n : j + 1, a = i * nv + j, b = i * nv + j1, c = (i + 1) * nv + j1, d = (i + 1) * nv + j, r = R[i], q = R[i + 1], col = o.col ? o.col(i, j) : r.c ?? base; face([a, b, c, d], [col, r.s ?? 1, q.s ?? 1, i]); if (o.dbl) { F.push((flip ? [a, b, c, d] : [d, c, b, a])); C.push([o.in ?? shade(col, -0.35), r.s ?? 1, q.s ?? 1, i]); } }
    if (full && o.cap !== 0) { const e0 = [], e1 = []; for (let j = 0; j < n; j++) { e0.push(j); e1.push(L * nv + j); } if (o.cap !== 2) face(e0.reverse(), [R[0].cc ?? R[0].c ?? base, R[0].s ?? 1, R[0].s ?? 1, 0]); if (o.cap !== 1) face(e1, [R[L].c ?? R[max(0, L - 1)].c ?? base, R[L].s ?? 1, R[L].s ?? 1, L]); }
    return this.add(P, F, (f, k, i) => { const c = C[f], ri = (i / nv) | 0; return [c[0], ri <= c[3] ? c[1] : c[2]]; }, { ...o, b: R[0].b !== undefined ? (x, y, z, i) => { const q = B[i]; return typeof q === 'function' ? q(x, y, z) : q ?? this.bone; } : o.b });
  }
  // ellissoide sfaccettato; h limita la parte (es. [0, 1] = solo la metà alta)
  ball(x, y, z, a, b, c, col, o = {}) { const m = o.m2 || 5, h = o.h || [-1, 1], R = []; for (let i = 0; i <= m; i++) { const t = -PI / 2 + (PI * i) / m, s = sin(t), q = max(h[0], min(h[1], s)), w = sqrt(max(0, 1 - q * q)); if (R.length && abs(R[R.length - 1].t - q) < 1e-6) continue; R.push({ t: q, x, y, z: z + q * c, a: max(0.0004, a * w), f: max(0.0004, b * w), c: col, s: 0.93 + 0.07 * q }); } return this.loft(R, { n: o.n || 8, cap: 3, ...o, col: o.col, h: undefined }); }
  // scatola con spigoli smussati
  box(x, y, z, hx, hy, hz, col, o = {}) { const v = min(hx, hy, hz) * 2 * (o.bev ?? 0.22), tp = o.taper ?? 1, ring = (zz, s, t = 1) => { const a = hx * t - s, b = hy * t - s; return [[a - v + s * 0.3, b], [a, b - v + s * 0.3], [a, -b + v - s * 0.3], [a - v + s * 0.3, -b], [-a + v - s * 0.3, -b], [-a, -b + v - s * 0.3], [-a, b - v + s * 0.3], [-a + v - s * 0.3, b]].map(([p, q]) => [x + p, y + q, z + zz]); }, P = [...ring(-hz, v), ...ring(-hz + v, 0), ...ring(hz - v, 0, tp), ...ring(hz, v * tp, tp)], F = [], C = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 8; j++) { const k = (j + 1) % 8; F.push([i * 8 + k, i * 8 + j, i * 8 + 8 + j, i * 8 + 8 + k]); C.push(i === 2 ? 1.1 : i === 0 ? 0.86 : 1); } F.push([0, 1, 2, 3, 4, 5, 6, 7], [31, 30, 29, 28, 27, 26, 25, 24]); C.push(0.8, 1.06); return this.add(P, F, (f) => [o.top !== undefined && (f >= 16 && f < 24 || f === 25) ? o.top : col, C[f]], { k: 0, ...o }); }
  // tubo lungo una serie di punti
  tube(pts, rad, col, o = {}) { const R = []; let U = null; for (let i = 0; i < pts.length; i++) { const a = pts[max(0, i - 1)], b = pts[min(pts.length - 1, i + 1)], T = norm(sub(b, a)); let V = U ? norm(cross(T, U)) : norm(cross(T, abs(T[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1])); U = norm(cross(V, T)); const r = Array.isArray(rad) ? rad[i] : rad; R.push({ x: pts[i][0], y: pts[i][1], z: pts[i][2], a: r, f: r, U, V, c: Array.isArray(col) ? col[i % col.length] : col, b: o.bs ? o.bs[i] : undefined }); } const ax = cross(R[0].V, R[0].U), d = sub(pts[1], pts[0]); return this.loft(R, { n: 6, ...o, inv: (ax[0] * d[0] + ax[1] * d[1] + ax[2] * d[2] < 0) !== ((R[R.length - 1].x - R[0].x) * ax[0] + (R[R.length - 1].y - R[0].y) * ax[1] + (R[R.length - 1].z - R[0].z) * ax[2] < 0) }); }
  // ciocca, punta, artiglio: un tubo a quattro lati che finisce a zero
  spike(a, b, r, col, o = {}) { const m = [(a[0] + b[0]) / 2 + (o.bend?.[0] || 0), (a[1] + b[1]) / 2 + (o.bend?.[1] || 0), (a[2] + b[2]) / 2 + (o.bend?.[2] || 0)]; return this.tube([a, m, b], [r, r * (o.mid ?? 0.72), 0.001], col, { n: 4, k: 0.15, ...o }); }
  // poligono orientato verso l'esterno rispetto a un centro
  poly(pts, col, o = {}) { const c = o.out || [0, 0, 0], n = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])), d = sub(pts[0], c), l = n[0] * d[0] + n[1] * d[1] + n[2] * d[2] < 0 ? pts.slice().reverse() : pts, F = [l.map((_, i) => i)]; if (o.dbl) F.push(l.map((_, i) => l.length - 1 - i)); return this.add(l, F, () => [col, o.s ?? 1], { k: 0, ...o }); }
  // telo a griglia: rows[i][j] = punto; doppia faccia
  sheet(rows, col, o = {}) { const n = rows[0].length, P = rows.flat(), F = [], C = []; for (let i = 0; i < rows.length - 1; i++) for (let j = 0; j < n - 1; j++) { const a = i * n + j, q = [a, a + 1, a + n + 1, a + n], c = typeof col === 'function' ? col(i, j) : col; F.push(q); C.push(c); if (!o.one) { F.push(q.slice().reverse()); C.push(o.in ?? shade(c, -0.3)); } } return this.add(P, F, (f, k, i) => [C[f], 0.92 + 0.1 * (((i / n) | 0) / rows.length)], { k: 0.4, ...o }); }
  // lama: sezione a rombo lungo Z, filo su Y. S = [[z, filo, dorso, spessore]]
  blade(S, col, o = {}) { const P = [], F = [], C = []; for (const [z, e, d, t] of S) P.push([0, e, z], [t, (e - d) * 0.25, z], [0, -d, z], [-t, (e - d) * 0.25, z]); for (let i = 0; i < S.length - 1; i++) for (let j = 0; j < 4; j++) { const a = i * 4 + j, b = i * 4 + ((j + 1) % 4); F.push([b, a, a + 4, b + 4]); C.push(j === 0 || j === 3 ? 1.12 : 0.88); } F.push([0, 1, 2, 3]); C.push(1); const l = P.length; F.push([l - 1, l - 2, l - 3, l - 4]); C.push(1); return this.add(P, F, (f) => [col, C[f]], { m: 'metal', k: 0, ...o }); }

  build() { // compatta in un buffer, triangoli opachi prima e trasparenti dopo; intanto misura l'ingombro di ogni osso
    const V = this.v, nt = this.n / 3, ord = new Uint32Array(nt); let c = 0; for (let t = 0; t < nt; t++) if (V[t * 48 + 9] >= 250) ord[c++] = t; this.opaque = c * 3; for (let t = 0; t < nt; t++) if (V[t * 48 + 9] < 250) ord[c++] = t;
    const buf = new ArrayBuffer(this.n * 32), f = new Float32Array(buf), u = new Uint8Array(buf), i8 = new Int8Array(buf), bb = new Float32Array(32 * 6), used = new Uint8Array(32), tn = this.tn; for (let i = 0; i < 32; i++) for (let a = 0; a < 3; a++) { bb[i * 6 + a] = 1e9; bb[i * 6 + 3 + a] = -1e9; } let o = 0;
    for (let q = 0; q < nt; q++) { const t = ord[q]; let ti = 0; if (tn) for (const r of tn) if (t * 3 >= r[0] && t * 3 < r[1]) ti = 255; for (let k = 0; k < 3; k++) { const i = (t * 3 + k) * 16, F = o >> 2; f[F] = V[i]; f[F + 1] = V[i + 1]; f[F + 2] = V[i + 2]; i8[o + 12] = V[i + 3] * 127; i8[o + 13] = V[i + 4] * 127; i8[o + 14] = V[i + 5] * 127; for (let a = 0; a < 4; a++) u[o + 16 + a] = V[i + 6 + a]; u[o + 20] = V[i + 10] * 255; u[o + 21] = V[i + 11] * 255; u[o + 22] = V[i + 12] * 255; u[o + 23] = ti; u[o + 24] = V[i + 13]; u[o + 25] = V[i + 14]; u[o + 26] = V[i + 15] * 255; o += 32; const b = V[i + 15] > 0.5 ? V[i + 14] : V[i + 13], B = b * 6; used[b] = 1; for (let a = 0; a < 3; a++) { const v = V[i + a]; if (v < bb[B + a]) bb[B + a] = v; if (v > bb[B + 3 + a]) bb[B + 3 + a] = v; } } }
    const sph = []; for (let b = 0; b < 32; b++) if (used[b]) { const q = bb.subarray(b * 6, b * 6 + 6); sph.push([b, (q[0] + q[3]) / 2, (q[1] + q[4]) / 2, (q[2] + q[5]) / 2, hypot(q[3] - q[0], q[4] - q[1], q[5] - q[2]) / 2]); } return { buf, n: this.n, opaque: this.opaque, sph };
  }
}
export { cross, sub, norm };
