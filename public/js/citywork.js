// Operaio in un filo separato: costruisce edifici e auto senza far saltare fotogrammi al gioco.
import { buildingMesh, carMesh } from './city.js';
import { bakeData } from './stage.js';
self.onmessage = ({ data: { id, k, a, pix, mesh } }) => {
  try {
    const m = k === 'b' ? buildingMesh(a[0]) : carMesh(...a), P = pix ? bakeData(m) : null, out = { id, P, m: mesh ? { buf: m.buf, n: m.n, opaque: m.opaque, sph: m.sph, box: m.box, zs: m.zs } : null }, T = []; if (P) T.push(P.a.buffer, P.b.buffer, P.hit.buffer); if (mesh) T.push(m.buf); self.postMessage(out, T);
  } catch (e) { self.postMessage({ id, err: String(e) }); }
};
