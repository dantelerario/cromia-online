// Strumenti di prova: un mondo con orologio simulato e giocatori pilotati via messaggi, come un client vero.
import { World } from '../public/shared/engine/world.js';
import { genWorld } from '../public/shared/map.js';
import { SKILL_IDS } from '../public/shared/skills.js';
import { MAP_H, OVER_W } from '../public/shared/const.js';

// la mappa si genera una volta sola: i mondi di prova la condividono, ognuno con le proprie case
let base = null;

export function makeWorld(cfg = {}) {
  base = base || genWorld(); const w = new World({ map: base.view(), events: false, extras: false, fest: false, ...cfg }); w.errors = []; w.error = (k, e) => w.errors.push(`${k}: ${e.stack}`);
  let clock = w.now; w.run = (ms) => { for (let i = 0; i < ms; i += 50) { clock += 50; w.tick(clock); } };
  w.quiet = () => { for (const d of w.defs) d.n = 0; for (const d of w.idefs) d.n = 0; for (const m of [...w.mobs.values()]) if (!m.pl && !m.npc) w.removeMob(m); };
  return w;
}
export class Bot {
  constructor(w, name, o = {}) {
    this.w = w; this.log = []; this.answers = []; this.gumps = [];
    this.s = w.connect((q) => { for (const m of q) this.on(m); }); w.accountReady(this.s, o.acct || name, !!o.admin);
    const [str, dex, int] = o.st || [45, 10, 10]; this.send({ t: 'create', name, str, dex, int, prof: o.prof, skills: o.skills || { swords: 50, tactics: 50 }, city: o.city || 0, female: o.female }); w.run(100); this.m = this.s.mob;
  }
  on(m) { this.log.push(m); if (m.t === 'tgt' && m.id) this.tgt = m; if (m.t === 'gump') this.gumps.push(m); if (this.log.length > 5000) this.log.splice(0, 2500); }
  send(m) { this.w.recv(this.s, JSON.parse(JSON.stringify(m))); }
  last(t) { return this.log.filter((m) => m.t === t).at(-1); }
  waits() { this.w.flush(this.s); return this.tgt; }
  sys() { return this.log.filter((m) => m.t === 'sys').map((m) => m.x); }
  said(re) { return this.sys().some((x) => re.test(x)); }
  target(r) { this.w.flush(this.s); const g = this.tgt; this.tgt = null; if (!g) return false; this.send({ t: 'tgt', id: g.id, ...(r || { cancel: 1 }) }); return true; }
  gump(b, v = {}) { this.w.run(50); const g = this.gumps.pop(); if (!g) return false; this.send({ t: 'gump', id: g.id, b, v }); this.w.run(50); return g; }
  god(v = 100, st = 100) { for (const k of SKILL_IDS) this.m.skills[k] = v; this.m.str = this.m.dex = this.m.int = st; this.w.recalc(this.m); this.m.hits = this.m.maxHits; this.m.mana = this.m.maxMana; this.m.stam = this.m.maxStam; }
  at(x, y) { this.w.teleport(this.m, x, y); this.w.run(50); }
}
// un prato libero lontano da tutto, per le prove isolate
export function openField(w, r = 12) { for (let y = 60; y < MAP_H - 60; y += 5) for (let x = 60; x < OVER_W - 60; x += 5) { if (w.map.cityAt(x, y)) continue; let ok = true; for (let b = -r; b <= r && ok; b++) for (let a = -r; a <= r; a++) if (w.map.blocked(x + a, y + b) || w.map.cityAt(x + a, y + b)) { ok = false; break; } if (ok) return [x, y]; } throw new Error('nessun campo libero'); }
export function clearing(w, x, y, r = 14) { for (let b = -r; b <= r; b++) for (let a = -r; a <= r; a++) { w.map.setS(x + a, y + b, 0); w.map.setG(x + a, y + b, 6); } for (const it of [...w.itemsNear(x, y, r)]) w.del(it); return [x, y]; }
export { genWorld };
