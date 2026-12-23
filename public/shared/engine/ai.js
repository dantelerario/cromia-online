// Creature: generazione, bottino, comportamento, droni domati.
import { MAP_W, DX, DY, dist, cheb, rnd, chance, pick, clamp, dirTo, OVER_W } from '../const.js';
import { ITEMS, METALS } from '../items.js';
import { MOBS } from '../mobs.js';
import { SPELLS, SPELL_IDS, circleMin } from '../spells.js';
import { G, GBLOCK, CITIES } from '../map.js';

const key = (x, y) => y * MAP_W + x;
export const NAMES_M = ['Rocco', 'Dario', 'Ivan', 'Kenji', 'Marco', 'Nico', 'Sasha', 'Teo', 'Bruno', 'Zeno', 'Luca', 'Milo', 'Orso', 'Vasco', 'Elia', 'Tito', 'Ciro', 'Remo', 'Yuri', 'Hiro', 'Dante', 'Sirio', 'Axel', 'Leon'];
export const NAMES_F = ['Nadia', 'Iris', 'Vera', 'Luna', 'Mika', 'Sonia', 'Giada', 'Yuki', 'Irma', 'Zoe', 'Dalia', 'Rita', 'Asia', 'Nora', 'Ada', 'Lena', 'Kira', 'Bianca', 'Selene', 'Livia', 'Tara', 'Alma'];
export const SKINS = [0xf0c8a0, 0xd8a080, 0xb87a58, 0x8a5a40, 0x6a4230, 0xe8b898, 0xc89878];
export const HAIRS = [0xff3ad0, 0x40f0ff, 0x2a2030, 0xe8d0a0, 0x8a4a2a, 0x7dff5a, 0xff8a3a, 0xc8c8d8, 0x6a3aff, 0x4a3020];
const CLOTHES = [0xe03a9a, 0x3a6ad8, 0x3ac8a0, 0xd8a03a, 0x8a3ad8, 0x4a4a5a, 0xc84a3a, 0x2a2e4a, 0xd8d8e8];

const NUKES = { arrow: 1, harm: 2, fireball: 3, poison: 3, lightning: 4, curse: 4, manadrain: 4, mindblast: 5, paralyze: 5, ebolt: 6, explosion: 6, flame: 7 };
const DMG_NAMES = ['', 'di Rovina', 'di Potenza', 'di Forza', 'di Dominio', 'di Annientamento'], AR_NAMES = ['', 'di Difesa', 'di Guardia', 'di Tempra', 'di Fortificazione', 'di Invulnerabilità'];
const WEAPONS = Object.values(ITEMS).filter((t) => t.wp && t.hp).map((t) => t.id), ARMORS = Object.values(ITEMS).filter((t) => t.ar && t.hp).map((t) => t.id);
const REGS = ['silic', 'biogel', 'isolante', 'nanofluid', 'radice', 'neurotox', 'fibra', 'litio'], GEMS = ['gem', 'ruby', 'starsap', 'diamond'], POTS = ['p_heal_l', 'p_heal', 'p_cure', 'p_ref', 'p_str', 'p_agi', 'p_exp'];

const M = {
  spawnMob(tp, x, y, o = {}) {
    const T = MOBS[tp], r = (a) => rnd(a[0], a[1]);
    const m = { id: this.id(), tp, name: T.n, x, y, d: rnd(0, 7), str: r(T.str), dex: r(T.dex), int: r(T.int), skills: {}, equip: {}, mods: [], fame: T.fame, karma: T.karma, kills: 0, home: [x, y], ...o };
    for (const k in T.sk) m.skills[k] = Math.max(0, T.sk[k] + rnd(-5, 5));
    m.maxHits = m.hits = T.hits ? r(T.hits) : m.str; m.maxStam = m.stam = m.dex; m.maxMana = m.mana = m.int; if (T.invul) m.invul = 1;
    if (T.human) {
      m.human = 1; m.female = o.female != null ? o.female : chance(0.45) ? 1 : 0; m.skin = pick(SKINS); m.hair = rnd(1, 7); m.hairC = pick(HAIRS); m.beard = m.female ? 0 : chance(0.3) ? rnd(1, 3) : 0;
      if (!o.name) { m.name = pick(m.female ? NAMES_F : NAMES_M); if (T.n && tp !== 'npc') m.title = T.n.replace(/^un[oa']? ?/, ''); }
      for (const g of T.gear || []) { const t = pick(g); if (t) this.dress(m, t, ITEMS[t].cloth ? pick(CLOTHES) : T.gearHue); }
    }
    if (T.packer) { const p = this.item('pack', { bl: 1 }); p.c = m.id; m.equip.pack = p.id; }
    return this.addMob(m);
  },
  dress(m, t, h) { const l = ITEMS[t].ly; if (!l || m.equip[l]) return null; const it = this.item(t, { h: h == null ? undefined : h }); it.c = m.id; m.equip[l] = it.id; m.arCache = null; return it; },

  initSpawns() {
    this.defs = this.map.spawns.map((s) => ({ ...s, alive: new Set(), next: 0 }));
    for (const s of this.defs) for (let i = 0; i < s.n; i++) this.spawnOne(s);
    this.idefs = this.map.itemSpawns.map((s) => ({ ...s, ids: new Set() })); for (const s of this.idefs) for (let i = 0; i < s.n; i++) this.spawnItem(s);
    for (const c of this.map.chests) this.spawnChest(c);
  },
  spawnOne(s) {
    const animal = MOBS[s.t].ai === 'animal';
    for (let k = 0; k < 24; k++) {
      const x = rnd(s.x, s.x + s.w - 1), y = rnd(s.y, s.y + s.h - 1); if (this.tileBlocked(x, y)) continue;
      if (this.map.b(x, y) || this.map.houseAt(x, y)) continue; const c = this.map.cityAt(x, y); if (c && c.guard && (!animal || MOBS[s.t].aggro)) continue; if (!s.dungeon && (!animal || MOBS[s.t].aggro) && MOBS[s.t].fame >= 400 && this.nearTown(x, y, 14)) continue; if (this.occupied({}, x, y)) continue;
      let close = false; for (const q of this.sessions) if (q.mob && cheb(q.mob.x, q.mob.y, x, y) < 13) close = true; if (close) continue;
      const m = this.spawnMob(s.t, x, y, { spawn: s }); s.alive.add(m.id); return m;
    }
    return null;
  },
  nearTown(x, y, r) { return CITIES.some((c) => c.guard && x > c.x - r && y > c.y - r && x < c.x + c.w + r && y < c.y + c.h + r); },
  spawnItem(s) { for (let k = 0; k < 12; k++) { const x = rnd(s.x, s.x + s.w), y = rnd(s.y, s.y + s.h), g = this.map.g(x, y); if (this.tileBlocked(x, y) || this.map.s(x, y) || GBLOCK[g] || (g !== G.GRASS && g !== G.WASTE && g !== G.ASH && g !== G.SWAMP)) continue; const it = this.item(s.t, { n: rnd(1, s.amt), ns: 1, nd: 1 }); this.ground(it, x, y); s.ids.add(it.id); return; } },
  spawnTick() {
    for (const s of this.defs) if (s.alive.size < s.n && this.now >= s.next) { s.next = this.now + (s.sec * 1000) / Math.max(1, s.n / 3); if (s.primed) this.spawnOne(s); s.primed = 1; }
    for (const s of this.idefs) { for (const id of s.ids) { const it = this.items.get(id); if (!it || it.c) { s.ids.delete(id); if (it) { it.nd = 0; it.ns = 0; } } } if (s.ids.size < s.n && chance(0.3)) this.spawnItem(s); }
  },
  spawnChest(c) {
    const it = this.item('chest', { ns: 1, nd: 1, lk: 30 + c.lv * 20, trap: chance(0.5) ? 1 + c.lv : 0, fix: 1, nm: 'cassa blindata' }); this.ground(it, c.x, c.y);
    this.putIn(this.item('credit', { n: rnd(80, 180) * (c.lv + 1) }), it); for (let i = 0; i < 2 + c.lv * 2; i++) this.putIn(this.randomLoot(c.lv + 2), it);
    c.id = it.id;
  },
  chestOpened(it) { const c = this.map.chests.find((q) => q.id === it.id); if (c && !c.t) c.t = this.after(rnd(8, 14) * 60000, () => { c.t = null; this.del(this.items.get(c.id)); this.spawnChest(c); }); },
  magicItem(lv) {
    const wpn = chance(0.55), t = pick(wpn ? WEAPONS : ARMORS), T = ITEMS[t]; const roll = () => { let k = 0; while (k < 5 && chance(0.22 + lv * 0.055)) k++; return k; };
    const it = this.item(t), a = Math.max(1, roll());
    if (wpn) { it.mg = { d: a, h: chance(0.4) ? rnd(1, Math.max(1, lv - 1)) : 0 }; } else it.mg = { a }; it.idd = 0; it.of = undefined; it.ofn = wpn ? DMG_NAMES[a] : AR_NAMES[a]; if (T.mat === 'ingot' && chance(0.3)) it.m = rnd(1, Math.min(8, lv + 2)); return it;
  },
  randomLoot(lv) {
    const r = Math.random();
    if (r < 0.2) return this.item(pick(GEMS), { n: rnd(1, 2) }); if (r < 0.38) return this.item(pick(REGS), { n: rnd(3, 8 + lv * 2) }); if (r < 0.52) return this.item(pick(POTS), { n: rnd(1, 2) });
    if (r < 0.66) { const c = clamp(rnd(1, lv + 2), 1, 8); return this.item('shard', { sp: pick(SPELL_IDS.filter((q) => SPELLS[q].c === c)) }); }
    if (r < 0.66 + lv * 0.05) return this.magicItem(lv); if (r < 0.92) return this.item(pick(chance(0.5) ? WEAPONS : ARMORS)); return this.item(pick(['circuit', 'spring', 'medikit', 'ammo', 'cell']), { n: rnd(3, 12) });
  },
  fillLoot(m, c) {
    const T = MOBS[m.tp], L = T.loot; const cr = [0, [6, 25], [45, 100], [130, 260], [350, 600], [800, 1300], [2200, 3600]][L];
    if (cr) this.putIn(this.item('credit', { n: Math.round(rnd(cr[0], cr[1]) * this.cfg.loot) }), c);
    const n = [0, 0.25, 0.8, 1.6, 3, 5, 8][L]; for (let i = 0; i < Math.floor(n) + (chance(n % 1) ? 1 : 0); i++) this.putIn(this.randomLoot(L), c);
    if (T.regs) for (let i = 0; i < T.regs * 2; i++) this.putIn(this.item(pick(REGS), { n: rnd(4, 12) }), c); if (T.drop) for (const k in T.drop) this.putIn(this.item(k, { n: rnd(5, T.drop[k]) }), c);
  },

  // --- Movimento ------------------------------------------------------------------------------------------------------
  mstep(m, d) { return this.passable(m, m.x, m.y, d) && !this.occupied(m, m.x + DX[d], m.y + DY[d]) && !this.lawBlock(m, d) && this.step(m, d, (m.pace || 400) < 300); },
  lawBlock(m, d) { if (m.owner || m.npc) return false; const x = m.x + DX[d], y = m.y + DY[d]; if (this.map.houseAt(x, y) && !this.map.houseAt(m.x, m.y)) return true; return !!this.map.b(x, y) && !this.map.b(m.x, m.y); },
  toward(m, x, y, near = 1) {
    if (cheb(m.x, m.y, x, y) <= near) return true;
    if (m.path && m.path.length && m.ptx === x && m.pty === y) { const d = m.path.shift(); if (this.mstep(m, d)) return true; m.path = null; }
    const d = dirTo(m.x, m.y, x, y), s = chance(0.5) ? 1 : -1; const before = cheb(m.x, m.y, x, y);
    if (!m.stuck || m.stuck < 3) for (const k of [0, s, -s, 2 * s, -2 * s]) { const q = (d + k + 8) % 8; if (this.mstep(m, q)) { if (cheb(m.x, m.y, x, y) >= before) m.stuck = (m.stuck || 0) + 1; else m.stuck = 0; return true; } }
    m.stuck = 0; if (this.now < (m.nextPath || 0)) return false; m.nextPath = this.now + 1500; m.path = this.findPath(m, x, y, near); m.ptx = x; m.pty = y; if (m.path && m.path.length) return this.mstep(m, m.path.shift()); return false;
  },
  findPath(m, tx, ty, near = 1, limit = 700) {
    const open = [[cheb(m.x, m.y, tx, ty), 0, m.x, m.y]], from = new Map([[key(m.x, m.y), -1]]), cost = new Map([[key(m.x, m.y), 0]]); let n = 0;
    while (open.length && n++ < limit) {
      let bi = 0; for (let i = 1; i < open.length; i++) if (open[i][0] < open[bi][0]) bi = i; const [, g, x, y] = open.splice(bi, 1)[0];
      if (cheb(x, y, tx, ty) <= near) { const p = []; let cx = x, cy = y; for (;;) { const d = from.get(key(cx, cy)); if (d < 0) break; p.unshift(d); cx -= DX[d]; cy -= DY[d]; } return p; }
      for (let d = 0; d < 8; d++) { if (!this.passable(m, x, y, d)) continue; const nx = x + DX[d], ny = y + DY[d], k = key(nx, ny), c = g + (d & 1 ? 1.4 : 1); if (c >= (cost.get(k) ?? 1e9) || this.occupied(m, nx, ny)) continue; cost.set(k, c); from.set(k, d); open.push([c + cheb(nx, ny, tx, ty), c, nx, ny]); }
    }
    return null;
  },
  away(m, t) { const d = dirTo(t.x, t.y, m.x, m.y); for (const k of [0, 1, -1, 2, -2]) if (this.mstep(m, (d + k + 8) % 8)) return true; return false; },
  wander(m, r = 10) { m.nextMove = this.now + rnd(900, 3200); if (chance(0.4)) return; const h = m.home; let d = rnd(0, 7); if (h && cheb(m.x, m.y, h[0], h[1]) > r) d = dirTo(m.x, m.y, h[0], h[1]); this.mstep(m, d); },

  aggro(t, from, amt) {
    if (t.dead || t === from) return; t.sleep = 0; this.active.add(t.id);
    if (t.npc) { if (t.tp === 'guard') return; t.flee = this.now + 8000; t.fleeFrom = from.id; if (chance(0.3)) this.say(t, pick(['Aiuto!', 'Guardie!', 'Lasciami stare!'])); return; }
    if (t.owner) { if (t.order === 'stay' && chance(0.5)) return; if (!t.combatant && from.id !== t.owner) t.combatant = from.id; return; }
    const cur = this.mobs.get(t.combatant); if (!cur || cur.dead || dist(t, cur) > 12 || (chance(0.25) && amt > 5) || (from.pl && !cur.pl && chance(0.15))) { t.combatant = from.id; t.provoked = 0; }
  },
  hostile(m, o) {
    if (o === m || o.dead || o.gone || o.hidden || o.gm || o.vendor || o.invul || (o.npc && !o.escortOf)) return false; if (o.escortOf) return m.order !== 'wild';
    if (m.order === 'wild') return o.id !== m.owner && !(o.owner && o.owner === m.owner && o.owner) && o.tp !== m.tp;
    return !!o.pl || (!!o.owner && !!this.players.get(o.owner)) || o.order === 'wild';
  },
  acquire(m, r = 10) { let b = null, bd = 99; for (const o of this.mobsNear(m.x, m.y, r)) { if (!this.hostile(m, o)) continue; const d = dist(m, o) + (o.pl ? 0 : 1); if (d < bd && this.canSee(m, o) && this.sees(m, o)) { b = o; bd = d; } } return b; },

  // --- Cervello ---------------------------------------------------------------------------------------------------------------
  think(m) {
    const n = this.now, T = MOBS[m.tp]; if (n < (m.nextThink || 0)) return; m.nextThink = n + 80;
    if (n > (m.regT || 0)) { m.regT = n + 2500; m.regN = (m.regN || 0) + 1; if (!m.poison && m.hits < m.maxHits && m.regN % 3 === 0) { m.hits = Math.min(m.maxHits, m.hits + 1 + Math.floor(m.maxHits / 150)); this.hitsChanged(m); } m.mana = Math.min(m.maxMana, m.mana + 2 + Math.floor(m.maxMana / 60)); m.stam = Math.min(m.maxStam, m.stam + 5); }
    if (n < (m.para || 0)) return;
    if (m.casting) { this.castTick(m); if (m.casting) return; }
    if (n < (m.calm || 0)) { if (n > (m.nextMove || 0)) this.wander(m, 6); return; }
    if (m.npc) return this.npcThink(m);
    if (m.owner && m.order !== 'wild') return this.petThink(m, T);
    let t = this.mobs.get(m.combatant); if (t && (t.dead || t.gone || t.hidden || dist(m, t) > 18)) { t = null; m.combatant = 0; m.path = null; }
    if (!t && n > (m.nextScan || 0)) { m.nextScan = n + 700 + rnd(0, 400); if ((T.ai !== 'animal' || T.aggro) && !T.passive) { t = this.acquire(m, m.order === 'wild' ? 8 : 10); if (t) { m.combatant = t.id; if (T.say && chance(0.4)) this.say(m, pick(T.say)); else this.snd(m, 'mob_' + T.snd); } } }
    if (!t) { if (n > (m.nextMove || 0)) this.wander(m, 12); return; }
    this.fight(m, t, T);
  },
  fight(m, t, T) {
    const n = this.now, d = dist(m, t); m.war = 1;
    const low = m.hits < m.maxHits * 0.18; if (low && (T.ai === 'animal' || (T.human && !T.heals)) && !m.provoked && !m.owner) { if (!m.flee) m.flee = n + 6000; if (n < m.flee) { if (n > (m.nextMove || 0)) { m.nextMove = n + (T.spd || 400); this.away(m, t); } return; } }
    if (T.heals && m.hits < m.maxHits * 0.5 && n > (m.nextHeal || 0)) { m.nextHeal = n + 11000; this.heal(m, 25); this.over(m, '*si applica una garza*', '#c0c8e0'); }
    if (T.breath && d <= 9 && d > 1 && n > (m.nextBreath || 0) && this.sees(m, t)) { m.nextBreath = n + rnd(9000, 15000); m.d = dirTo(m.x, m.y, t.x, t.y); this.anim(m, 'cast', 800); this.fx('proj', { x: m.x, y: m.y, to: [t.x, t.y], tid: t.id, k2: 'breath' }); this.snd(m, 'flame'); this.after(350 + d * 40, () => { if (!t.dead && !m.gone) this.damage(t, clamp(m.hits * 0.08, 5, 42), m, 'magic'); }); }
    if (T.ai === 'mage' && n > (m.nextSpell || 0) && d <= 10 && this.sees(m, t)) { if (this.mobCast(m, t, d)) return; }
    const ranged = T.ai === 'ranged', want = ranged ? T.range - 1 : T.ai === 'mage' && m.mana > 25 ? 5 : 1;
    if (n > (m.nextMove || 0)) {
      const sp = T.spd || 400; m.pace = sp;
      if (d > want || !this.sees(m, t)) { m.nextMove = n + sp; this.toward(m, t.x, t.y, want === 1 ? 1 : this.sees(m, t) ? want : 1); if (T.human && this.openDoorNear) this.openDoorNear(m); } else if ((ranged || want === 5) && d < 3 && chance(0.4)) { m.nextMove = n + sp; this.away(m, t); } else if (d === 0) { m.nextMove = n + sp; this.mstep(m, rnd(0, 7)); }
    }
    this.trySwing(m);
  },
  mobCast(m, t, d) {
    const h = m.skills.hacking || 0; m.nextSpell = this.now + rnd(2200, 4200);
    const cast = (sp, tid) => { const S = SPELLS[sp]; if (m.mana < S.mana) return false; m.casting = { sp, tid, at: this.now + 500 + 250 * S.c }; m.d = dirTo(m.x, m.y, t.x, t.y); this.say(m, S.w, 'spell'); this.anim(m, 'cast', 500 + 250 * S.c); this.snd(m, 'cast'); return true; };
    if (m.poison && chance(0.5)) return cast('cure', m.id); if (m.hits < m.maxHits * 0.45 && chance(0.45)) return cast(h > 55 ? 'gheal' : 'heal', m.id);
    if (t.summon && h > 70 && chance(0.5)) return cast('dispel', t.id);
    const l = Object.keys(NUKES).filter((k) => circleMin(NUKES[k]) + 12 <= h && SPELLS[k].mana <= m.mana && !(k === 'poison' && t.poison) && !(k === 'paralyze' && t.para > this.now) && !(k === 'manadrain' && t.mana < 15)); if (!l.length) return false;
    l.sort((a, b) => NUKES[b] - NUKES[a]); return cast(pick(l.slice(0, 5)), t.id);
  },

  // --- Droni domati ----------------------------------------------------------------------------------------------------------------
  petThink(m, T) {
    const n = this.now, o = this.mobs.get(m.owner); if (m.tamed && n > (m.loyT || 0)) { if (m.loyT) { m.loyal = (m.loyal ?? 100) - 1; if (m.loyal === 20 && o) this.sys(o, `${this.nameOf(m)} ha bisogno di carburante o cibo.`, '#ffb03a'); if (m.loyal <= 0) return this.goWild(m); } m.loyT = n + 180000; }
    let t = this.mobs.get(m.combatant); if (t && (t.dead || t.gone || t.hidden || dist(m, t) > 16)) { t = null; m.combatant = 0; }
    if (!t && m.order === 'attack') m.order = m.prev || 'follow';
    if (!t && m.order === 'guard' && o && n > (m.nextScan || 0)) { m.nextScan = n + 500; for (const q of this.mobsNear(o.x, o.y, 8)) if (q.combatant === o.id && q !== m && !q.dead && q.owner !== o.id && this.canSee(m, q)) { m.combatant = q.id; t = q; break; } }
    if (t) { if (!m.dared && !this.harmful(m, t, true)) { m.combatant = 0; return; } m.dared = 1; return this.fight(m, t, T); } m.dared = 0; m.war = 0;
    if (n < (m.nextMove || 0)) return;
    if ((m.order === 'follow' || m.order === 'guard' || m.order === 'come') && o && !o.gone) { const d = dist(m, o); if (d > 1 && d < 30) { m.pace = d > 3 ? 190 : 340; m.nextMove = n + m.pace; this.toward(m, o.x, o.y, 1); } else { m.nextMove = n + 300; if (m.order === 'come') m.order = 'stay'; } } else if (m.order === 'stay') m.nextMove = n + 800; else { m.home = m.home || [m.x, m.y]; this.wander(m, 6); }
  },
  goWild(m) { const o = this.players.get(m.owner); if (o) this.sys(o, `${this.nameOf(m)} ha perso il segnale ed è tornato selvaggio.`, '#ff5a7a'); m.owner = 0; m.tamed = 0; m.order = null; m.home = [m.x, m.y]; this.mobChanged(m); },
  pets(m) { return [...this.mobs.values()].filter((o) => o.owner === m.id && !o.pl); },
  petCommand(m, who, cmd) {
    const l = this.pets(m).filter((o) => o.order !== 'wild' && dist(m, o) <= 14 && (who === 'tutti' || this.nameOf(o).toLowerCase().includes(who))); if (!l.length) return false;
    if (cmd === 'attack') this.target(m, { k: 'mob', bad: 1 }, (r) => { if (!r?.m || r.m === m) return; for (const o of l) if (!o.gone && r.m !== o && r.m.owner !== m.id && this.harmful(o, r.m)) { o.prev = o.order === 'attack' ? o.prev : o.order; o.order = 'attack'; o.combatant = r.m.id; } });
    else for (const o of l) { o.combatant = 0; if (cmd === 'free') { if (o.summon) this.deleteMob(o); else this.goWild(o); } else { o.order = cmd; if (cmd === 'stay' || cmd === 'stop') o.home = [o.x, o.y]; this.over(o, `*${{ follow: 'segue', guard: 'fa la guardia', stay: 'resta fermo', come: 'arriva', stop: 'si ferma' }[cmd]}*`, '#c0c8e0', m); } }
    return true;
  },
  petsFollow(m, x, y) { for (const o of this.pets(m)) if (dist(o, m) <= 3 && (o.order === 'follow' || o.order === 'guard')) { const p = this.freeNear(x, y, 2); if (p) this.teleport(o, p[0], p[1]); } },
  toLimbo(o, why) { this.removeMob(o); o.limbo = why; o.combatant = 0; this.limbo.set(o.id, o); },
  fromLimbo(o, x, y) { this.limbo.delete(o.id); o.limbo = null; o.x = x; o.y = y; this.addMob(o); return o; },
  stowPet(m, o) { this.toLimbo(o, 'stow'); },
  playerLogin(m) { for (const o of [...this.limbo.values()]) if (o.owner === m.id && o.limbo === 'stow') { const p = this.freeNear(m.x, m.y, 3) || [m.x, m.y]; o.order = 'follow'; this.fromLimbo(o, p[0], p[1]); } },
  mountUp(m, o) { if (m.mount) return this.sys(m, 'Sei già in sella.'); if (dist(m, o) > 1) return this.sys(m, 'È troppo lontano.'); m.mount = o.id; m.mountT = o.tp; this.toLimbo(o, 'mount'); this.mobChanged(m); m.dSt = true; this.snd(m, 'bike'); },
  dismount(m) { const o = this.limbo.get(m.mount); m.mount = 0; m.mountT = null; if (o) { const p = this.freeNear(m.x, m.y, 1, m) || [m.x, m.y]; o.order = 'follow'; this.fromLimbo(o, p[0], p[1]); } this.mobChanged(m); m.dSt = true; },
};
export default (W) => Object.assign(W.prototype, M);
