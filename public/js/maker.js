// Commesse per l'operaio (citywork.js). Se il browser non lo permette, lo stesso lavoro si fa qui, un pezzo per volta.
import { buildingMesh, carMesh } from './city.js';
import { bakeData } from './stage.js';
export class Maker {
  constructor() { this.n = 0; this.wait = new Map(); this.todo = []; this.w = []; this.i = 0; try { const k = (navigator.hardwareConcurrency || 2) > 4 ? 2 : 1; for (let i = 0; i < k; i++) { const w = new Worker(new URL('./citywork.js', import.meta.url), { type: 'module' }); w.onmessage = (e) => this.got(e.data); w.onerror = (e) => { e.preventDefault?.(); this.fail(); }; this.w.push(w); } } catch { this.w = []; } }
  fail() { for (const w of this.w) w.terminate(); this.w = []; for (const [id, j] of this.wait) this.todo.push([id, j]); this.wait.clear(); }
  got(d) { const j = this.wait.get(d.id); if (!j) return; this.wait.delete(d.id); if (d.err) { console.warn('citywork', d.err); return; } j.cb(d.m, d.P); }
  // k: 'b' edificio, 'c' auto. pix: vuole l'immagine; mesh: vuole il modello
  make(k, a, o, cb) { const id = ++this.n, j = { k, a, o, cb }; if (!this.w.length) { this.todo.push([id, j]); return; } this.wait.set(id, j); this.w[this.i++ % this.w.length].postMessage({ id, k, a, pix: !!o.pix, mesh: !!o.mesh }); }
  // senza operaio: un lavoro per volta, quando c'è tempo
  step() { const q = this.todo.shift(); if (!q) return 0; const t = performance.now(), { k, a, o, cb } = q[1], m = k === 'b' ? buildingMesh(a[0]) : carMesh(...a); cb(o.mesh ? m : null, o.pix ? bakeData(m) : null); return performance.now() - t; }
  get busy() { return this.wait.size + this.todo.length; }
}
