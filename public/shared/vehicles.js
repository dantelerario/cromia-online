// Mezzi di trasporto: moto, auto, barche. Schede, ingombro e passo di marcia sono gli stessi su server e client.
import { DX, DY } from './const.js';
import { G, isWater } from './atlas.js';

// slow/fast: millisecondi per casella da fermi e a tavoletta. up: caselle per arrivare in velocità. off: quanto rallenta fuori strada.
// km: autonomia in caselle. seat: posti. cab: abitacolo chiuso. ram: danno a chi viene investito. dmg: quota dei colpi che prende il mezzo
export const VEH = {
  vespide: { n: 'Vespide 50', kind: 'moto', d: 'Scooter da città: piccolo, onesto, consuma niente.', p: 1800, hp: 60, slow: 170, fast: 82, up: 7, off: 1.25, km: 2600, seat: 1, ram: 8, dmg: 0.2, turn: 0.95, snd: 'm', c: [0x3ac8a0, 0xe8e0f0, 0xff4ad8] },
  duna: { n: 'Duna X', kind: 'moto', d: 'Enduro con gomme tassellate: sabbia e neve non la fermano.', p: 5200, hp: 95, slow: 160, fast: 72, up: 8, off: 1.04, km: 2400, seat: 1, ram: 14, dmg: 0.25, turn: 0.92, snd: 'm', c: [0xe0a03a, 0x2a2e3a, 0x7dff5a] },
  corvo: { n: 'Corvo', kind: 'moto', d: 'Chopper lunga e bassa. Non ha fretta, ma arriva.', p: 6200, hp: 130, slow: 170, fast: 70, up: 11, off: 1.4, km: 2800, seat: 1, ram: 20, dmg: 0.3, turn: 0.82, snd: 'm', c: [0x2a2430, 0xb8c0d0, 0xff3a4a] },
  lama: { n: 'Lama R', kind: 'moto', d: 'Sportiva con ruote senza mozzo. La cosa più veloce su due cerchi di luce.', p: 9800, hp: 80, slow: 150, fast: 58, up: 9, off: 1.7, km: 1900, seat: 1, ram: 16, dmg: 0.2, turn: 0.86, snd: 'm', c: [0xc82a4a, 0x1c1a26, 0x40f0ff] },
  trottola: { n: 'Trottola', kind: 'auto', d: 'Berlina squadrata a quattro posti. La vedi ovunque, e c’è un motivo.', p: 14000, hp: 260, slow: 210, fast: 78, up: 12, off: 1.35, km: 3200, seat: 4, trunk: 1, cab: 1, ram: 45, dmg: 0.75, turn: 0.72, snd: 'c', car: 0, c: [0x3c6488, 0, 0xff4ad8] },
  mulo: { n: 'Mulo da Carico', kind: 'auto', d: 'Furgone: porta tutto, compresi i problemi degli altri.', p: 21000, hp: 380, slow: 240, fast: 92, up: 14, off: 1.4, km: 3600, seat: 3, trunk: 2, cab: 1, ram: 60, dmg: 0.8, turn: 0.66, snd: 'c', car: 1, c: [0x8c90a0, 0, 0xffb03a] },
  bisonte: { n: 'Bisonte', kind: 'auto', d: 'Pick-up a trazione integrale, col cassone sempre pieno.', p: 26000, hp: 420, slow: 220, fast: 80, up: 13, off: 1.1, km: 3000, seat: 2, trunk: 2, cab: 1, ram: 65, dmg: 0.8, turn: 0.7, snd: 'c', car: 3, c: [0x8a3c3c, 0, 0x7dff5a] },
  cometa: { n: 'Cometa GT', kind: 'auto', d: 'Cuneo sportivo a due posti. Il tettuccio è ottimismo.', p: 48000, hp: 220, slow: 180, fast: 60, up: 10, off: 1.8, km: 2400, seat: 2, trunk: 1, cab: 1, ram: 45, dmg: 0.7, turn: 0.78, snd: 'c', car: 2, c: [0xd8a83a, 0, 0x40f0ff] },
  zaffiro: { n: 'Zaffiro', kind: 'auto', d: 'Berlina a propulsori: niente ruote, niente buche, acqua bassa compresa.', p: 82000, hp: 320, slow: 180, fast: 66, up: 12, off: 1, km: 3000, seat: 4, trunk: 1, cab: 1, ram: 40, dmg: 0.7, turn: 0.8, snd: 'h', car: 0, fly: 1, c: [0x5c4a80, 0, 0x40f0ff] },
  razza: { n: 'Razza', kind: 'barca', d: 'Moto d’acqua a getto. Piccola, nervosa, bagnata.', p: 7500, hp: 110, slow: 190, fast: 72, up: 9, off: 1, km: 2600, seat: 1, water: 1, ram: 14, dmg: 0.3, turn: 0.85, snd: 'b', c: [0x2a8ac8, 0xe8f0f8, 0xff4ad8] },
  cormorano: { n: 'Cormorano', kind: 'barca', d: 'Peschereccio con stiva, argano e faro. Regge il mare grosso.', p: 24000, hp: 420, slow: 300, fast: 122, up: 12, off: 1, km: 6000, seat: 5, trunk: 2, water: 1, ram: 40, dmg: 0.5, turn: 0.75, snd: 'b', c: [0xb04a3a, 0xe8e0d0, 0xffb03a] },
};
export const VEH_IDS = Object.keys(VEH);
// quale scheda corrisponde a un'auto parcheggiata lungo la strada, per forma della carrozzeria
export const PARKED = ['trottola', 'mulo', 'cometa', 'bisonte'];
const ROAD = new Set([G.ASPHALT, G.LINE_V, G.LINE_H, G.SIDEWALK, G.CONCRETE, G.PLAZA, G.BRIDGE]);

// caselle che devono essere libere per stare in (x, y) col muso verso d. rev: si va all'indietro
export function vehTiles(V, x, y, d, rev) {
  if (V.kind === 'moto' || (V.water && !V.trunk)) return [[x, y]]; const s = rev ? -1 : 1, fx = DX[d], fy = DY[d], L = [[x, y], [x + fx * s, y + fy * s]];
  if (d & 1) L.push([x + fx, y], [x, y + fy], [x - fx, y], [x, y - fy]); else { L.push([x - fy, y + fx], [x + fy, y - fx], [x + 2 * fx * s, y + 2 * fy * s]); } return L;
}
// caselle occupate da un mezzo fermo
export function vehBody(V, x, y, d) { if (V.kind === 'moto' || !V.trunk) return [[x, y]]; const fx = DX[d], fy = DY[d], L = [[x, y], [x + fx, y + fy], [x - fx, y - fy]]; if (d & 1) L.push([x + fx, y], [x, y + fy], [x - fx, y], [x, y - fy]); else L.push([x - fy, y + fx], [x + fy, y - fx], [x + fx - fy, y + fy + fx], [x + fx + fy, y + fy - fx], [x - fx - fy, y - fy + fx], [x - fx + fy, y - fy - fx]); return L; }
// il terreno regge questo mezzo?
export const vehGround = (V, g) => (V.water ? isWater(g) : true);
// si può passare in (x, y)? solid(x, y): ostacoli di terra. Se si è già incastrati basta che sia libero il centro, così se ne esce sempre
export function vehFits(V, map, solid, x, y, d, rev, from) {
  const bad = (a, b) => (V.water ? !isWater(map.g(a, b)) || !!map.s(a, b) : solid(a, b)); if (bad(x, y)) return false; const T = vehTiles(V, x, y, d, rev); if (!T.some(([a, b]) => bad(a, b))) return true;
  return !!from && vehTiles(V, from[0], from[1], d, rev).some(([a, b]) => bad(a, b)) && !(d & 1 && (bad(x, from[1]) || bad(from[0], y)));
}
// passo di marcia: quanto dura questa casella. S = { g marcia, t istante previsto della prossima, d direzione }
export function vehPace(V, S, now, d, ground, o = {}) {
  const late = now - (S.t || 0); if (late > 170) S.g = Math.max(0, (S.g || 0) - Math.floor(late / 45)); if (S.d !== undefined && S.d !== d) S.g *= V.turn; S.d = d; const top = o.rev ? V.up * 0.3 : o.slow ? V.up * 0.3 : V.up; S.g = S.g > top ? Math.max(top, S.g - 1.5) : Math.min(top, (S.g || 0) + 1);
  let ms = V.fast + (V.slow - V.fast) * (1 - S.g / V.up) ** 1.5; if (!V.water && !ROAD.has(ground)) ms *= V.off; if (o.empty) ms = Math.max(ms, 300); ms = Math.round(ms * (d & 1 ? 1.18 : 1)); S.t = now + ms; return ms;
}
// limite del server: mai più veloce di così
export const vehFloor = (V, d, ground, empty) => (empty ? 280 : V.fast * (!V.water && !ROAD.has(ground) ? V.off : 1) * (d & 1 ? 1.18 : 1) * 0.93);
export const kmh = (V, ms) => Math.round((3600 / ms) * 2.05);
