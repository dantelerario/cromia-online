// Meccanica dei passi, comune a persone e creature.
const { sin, max, min, PI, hypot, sqrt, floor } = Math, lerp = (a, b, t) => a + (b - a) * t, ease = (t) => t * t * (3 - 2 * t);

// Un piede: in appoggio scorre all'indietro alla velocità del terreno, in volo torna avanti piegando il ginocchio. Stacco e appoggio hanno la velocità del terreno, quindi niente strappi.
export function foot(ph, S, duty, lift) { ph -= floor(ph); if (ph < duty) { const t = ph / duty; return [S * (1 - 2 * t), 0, t > 0.62 ? (t - 0.62) * 2.1 : t < 0.14 ? (t - 0.14) * 2.6 : 0]; } const t = (ph - duty) / (1 - duty), m = ((-2 * S) / duty) * (1 - duty) * 0.75, q = t * t, c = q * t; return [S * (6 * q - 4 * c - 1) + m * (2 * c - 3 * q + t), lift * sin(PI * min(1, t * 1.08)) * (1.15 - t * 0.5), lerp(0.85, -0.34, ease(min(1, t * 1.15)))]; }

// Due ossa e un bersaglio: dove va il ginocchio (o il gomito).
export function joint(a, b, l1, l2, bend) {
  let d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = hypot(...d) || 1e-4; const mx = (l1 + l2) * 0.998; if (L > mx) { const k = mx / L; b = [a[0] + d[0] * k, a[1] + d[1] * k, a[2] + d[2] * k]; d = d.map((v) => v * k); L = mx; }
  const u = d.map((v) => v / L), q = (l1 * l1 - l2 * l2 + L * L) / (2 * L), h = sqrt(max(0, l1 * l1 - q * q)), k = bend[0] * u[0] + bend[1] * u[1] + bend[2] * u[2], p = [bend[0] - u[0] * k, bend[1] - u[1] * k, bend[2] - u[2] * k], m = hypot(...p) || 1; return [[a[0] + u[0] * q + (p[0] / m) * h, a[1] + u[1] * q + (p[1] / m) * h, a[2] + u[2] * q + (p[2] / m) * h], b];
}
// Valore su una serie di pose a intervalli regolari, sfumato fra una e l'altra.
export function along(l, f, n) { const t = n > 1 ? (f / (n - 1)) * (l.length - 1) : 0, i = min(l.length - 2, floor(t)); return lerp(l[i], l[i + 1], ease(min(1, t - i))); }
