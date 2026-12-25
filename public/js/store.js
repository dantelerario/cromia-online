// Preferenze locali. Se il browser vieta localStorage si continua in memoria.
const mem = {};
export const store = {
  get(k, d) { try { const v = localStorage.getItem('cromia:' + k); return v == null ? (k in mem ? mem[k] : d) : JSON.parse(v); } catch { return k in mem ? mem[k] : d; } },
  set(k, v) { mem[k] = v; try { localStorage.setItem('cromia:' + k, JSON.stringify(v)); } catch { /* memoria soltanto */ } },
};
export const options = { music: 0.55, sfx: 0.7, amb: 0.8, gamma: 1, zoom: 0, hd: 0, bloom: true, rain: true, dmg: true, bars: true, names: true, alwaysRun: false, autodoor: true, approach: true, air: true, voices: true, perf: false, ...store.get('opt', {}), save() { const o = { ...this }; delete o.save; store.set('opt', o); } };
