// Ossa: ogni osso porta i vertici dalla posa di riposo a quella attuale (matrice 3x4 per righe). A riposo gli assi coincidono con quelli del modello.
const { sin, cos, hypot, abs, max, min } = Math;
export const lerp = (a, b, t) => a + (b - a) * t, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ease = (t) => t * t * (3 - 2 * t);
export const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], norm = (a) => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
// terne di assi [X, Y, Z]. pitch > 0 inclina in avanti, roll > 0 verso destra, yaw antiorario
export const ID = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
export const Rz = (a) => { const c = cos(a), s = sin(a); return [[c, s, 0], [-s, c, 0], [0, 0, 1]]; }, Rx = (a) => { const c = cos(a), s = sin(a); return [[1, 0, 0], [0, c, -s], [0, s, c]]; }, Ry = (a) => { const c = cos(a), s = sin(a); return [[c, 0, -s], [0, 1, 0], [s, 0, c]]; };
export const app = (A, v) => [A[0][0] * v[0] + A[1][0] * v[1] + A[2][0] * v[2], A[0][1] * v[0] + A[1][1] * v[1] + A[2][1] * v[2], A[0][2] * v[0] + A[1][2] * v[1] + A[2][2] * v[2]];
export const mul = (A, B, C) => { const r = [app(A, B[0]), app(A, B[1]), app(A, B[2])]; return C ? mul(r, C) : r; };
// assi di un segmento che punta verso d (a riposo punta in basso): X resta vicino alla guida
export function limb(d, gx) { d = norm(d); const k = dot(d, gx), Z = [-d[0], -d[1], -d[2]]; let X = norm(add(gx, d, -k)); if (abs(k) > 0.8) { const c = -d[2], w = [d[1], -d[0], 0], t = min(1, (abs(k) - 0.8) / 0.15), q = 1 / max(0.05, 1 + c), S = hypot(w[0], w[1]) < 1e-4 ? [1, 0, 0] : [c + w[0] * w[0] * q, w[0] * w[1] * q, -w[1]]; X = mix3(X, S, t); X = norm(add(X, d, -dot(X, d))); } return [X, cross(Z, X), Z]; }
// assi con Z e Y dati (Y viene raddrizzato)
export function aim(z, y) { const Z = norm(z); let Y = add(y, Z, -dot(y, Z)); if (hypot(...Y) < 0.05) Y = add([0, 0, 1], Z, -Z[2]); if (hypot(...Y) < 0.05) Y = [0, 1, 0]; Y = norm(Y); return [cross(Y, Z), Y, Z]; }

export class Bones {
  constructor(n = 32) { this.n = n; this.m = new Float32Array(n * 12); }
  // o: origine a riposo; A: assi; p: origine nella posa; s: scala
  set(i, o, A, p, s = 1) { const m = this.m, k = i * 12; for (let r = 0; r < 3; r++) { const a = A[0][r] * s, b = A[1][r] * s, c = A[2][r] * s; m[k + r * 4] = a; m[k + r * 4 + 1] = b; m[k + r * 4 + 2] = c; m[k + r * 4 + 3] = p[r] - a * o[0] - b * o[1] - c * o[2]; } return this; }
  hide(i) { this.m.fill(0, i * 12, i * 12 + 12); const m = this.m, k = i * 12; m[k + 3] = m[3]; m[k + 7] = m[7]; m[k + 11] = m[11] + 0.9; return this; }
  pt(i, p) { const m = this.m, k = i * 12; return [m[k] * p[0] + m[k + 1] * p[1] + m[k + 2] * p[2] + m[k + 3], m[k + 4] * p[0] + m[k + 5] * p[1] + m[k + 6] * p[2] + m[k + 7], m[k + 8] * p[0] + m[k + 9] * p[1] + m[k + 10] * p[2] + m[k + 11]]; }
  ax(i) { const m = this.m, k = i * 12; return [[m[k], m[k + 4], m[k + 8]], [m[k + 1], m[k + 5], m[k + 9]], [m[k + 2], m[k + 6], m[k + 10]]]; }
  // osso figlio: ruota attorno a o, seguendo il padre; d: spostamento locale
  child(i, pa, o, A = ID, d = null, s = 1) { return this.set(i, o, mul(this.ax(pa), A), this.pt(pa, d ? add(o, d) : o), s); }
  // applica una trasformazione a tutto il corpo
  whole(A, t) { const m = this.m; for (let k = 0; k < this.n * 12; k += 12) for (let c = 0; c < 4; c++) { const v = app(A, [m[k + c], m[k + 4 + c], m[k + 8 + c]]); for (let r = 0; r < 3; r++) m[k + r * 4 + c] = v[r] + (c === 3 ? t[r] : 0); } return this; }
}
export const SIZE = 1.16; // le figure sono un po' più grandi delle caselle: si leggono meglio
