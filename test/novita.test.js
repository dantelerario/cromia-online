// Mezzi, mare, mestieri, vita sociale e fauna della 2.0: ogni sistema provato dal motore, come farebbe un giocatore.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot, openField, clearing } from './helpers.js';
import { G, S, CITIES } from '../public/shared/map.js';
import { MAP_W } from '../public/shared/const.js';
import { VEH, VEH_IDS } from '../public/shared/vehicles.js';
import { SPELLS, SPELL_IDS } from '../public/shared/spells.js';
import { SKILL_IDS } from '../public/shared/skills.js';
import { ITEMS } from '../public/shared/items.js';
import { MOBS } from '../public/shared/mobs.js';
import { CRAFTS } from '../public/shared/craft.js';

const vt = (w, v) => [...w.mobs.values()].filter((o) => o.vt === v);
const meet = (w, b, v) => { const f = vt(w, v)[0]; assert.ok(f, `manca ${v}`); b.at(...w.freeNear(f.x, f.y, 2)); b.log.length = 0; b.gumps.length = 0; b.send({ t: 'use', id: f.id }); w.run(100); return b.last('gump'); };
const bare = (w, m) => { for (const l of ['rh', 'lh']) { const e = w.eq(m, l); if (e) w.del(e); } };
// un prato vuoto, col deck pieno e le scorte
function field(w, b) { const m = b.m, f = clearing(w, ...openField(w), 12); for (let y = -12; y <= 12; y++) for (let x = -12; x <= 12; x++) w.map.setG(f[0] + x, f[1] + y, G.GRASS); b.at(...f); w.quiet(); bare(w, m); return f; }

test('mezzi: undici modelli, garage in ogni città, guida, carica, chiave e bagagliaio', () => {
  assert.equal(VEH_IDS.length, 11); const w = makeWorld(), b = new Bot(w, 'Autista'), m = b.m; b.god(); field(w, b); for (const id of VEH_IDS) assert.ok(VEH[id].kind && MOBS[id], id);
  const q = w.vehSpot(VEH.cometa, m.x, m.y, 30), c = w.newVeh('cometa', q[0], q[1], q[2], { vown: m.id }); assert.ok(q && c); b.at(...w.freeNear(c.x, c.y, 3)); b.send({ t: 'use', id: c.id, go: 1 }); w.run(100); assert.equal(m.mount, c.id, 'al volante'); const p = [m.x, m.y]; let gone = 0;
  for (let i = 0; i < 60; i++) { b.send({ t: 'walk', d: m.d, r: 1, s: i }); w.run(80); if (Math.max(Math.abs(m.x - p[0]), Math.abs(m.y - p[1])) > 1) gone = 1; } assert.ok(gone, 'si muove'); b.send({ t: 'use', id: m.id }); w.run(100); assert.ok(!m.mount, 'a terra'); assert.ok(w.mobs.has(c.id), 'il mezzo resta in strada');
  b.at(...w.freeNear(c.x, c.y, 3)); b.send({ t: 'use', id: c.id }); w.run(50); b.gump('bag'); w.run(50); const it = w.give(m, 'cell', 10); b.send({ t: 'pick', id: it.id, n: 10 }); b.send({ t: 'drop', c: c.equip.pack }); w.run(50); assert.equal(w.items.get(c.equip.pack).items.length, 1, 'bagagliaio');
  const d = JSON.parse(JSON.stringify(w.toJSON())), w2 = makeWorld(); w2.load(d); const c2 = [...w2.mobs.values()].find((o) => o.vown); assert.equal(c2?.tp, 'cometa', 'salvata'); assert.equal(w2.items.get(c2.equip.pack).items.length, 1); assert.deepEqual(w.errors, []);
});

test('mezzi: un passeggero viaggia con chi guida, la vetrina non si rompe', () => {
  const w = makeWorld(), b = new Bot(w, 'Pilota'), a = new Bot(w, 'Amico'); b.god(); bare(w, b.m); const q = w.vehSpot(VEH.mulo, b.m.x, b.m.y, 30), c = w.newVeh('mulo', q[0], q[1], q[2], { vown: b.m.id }); c.lockd = 0; b.at(...w.freeNear(c.x, c.y, 3)); a.at(...w.freeNear(c.x, c.y, 3)); b.send({ t: 'use', id: c.id, go: 1 }); w.run(50); a.send({ t: 'use', id: b.m.id }); w.run(50); assert.equal(a.m.ride, b.m.id);
  for (let i = 0; i < 40; i++) { b.send({ t: 'walk', d: b.m.d, r: 1, s: i }); w.run(100); } assert.deepEqual([a.m.x, a.m.y], [b.m.x, b.m.y]); a.send({ t: 'use', id: a.m.id }); w.run(50); assert.ok(!a.m.ride);
  const s = [...w.mobs.values()].find((o) => o.sale), h = s.hits; w.damage(s, 999, b.m, 'phys'); assert.equal(s.hits, h); assert.deepEqual(w.errors, []);
});

test('mare: barca al largo, mostri, relitto, rete a impulsi, strumenti', () => {
  const w = makeWorld(), b = new Bot(w, 'Marinaio'), m = b.m; b.god(); bare(w, m); const s = w.seaSpot(), q = w.vehSpot(VEH.cormorano, s[0], s[1], 20), c = w.newVeh('cormorano', q[0], q[1], q[2], { vown: m.id }); w.teleport(m, q[0] + 1, q[1]); w.enterVeh(m, c); w.run(100); assert.ok(w.atSea(m)); m.gm = 1; c.hits = c.maxHits = 9999;
  const rod = w.give(m, 'rod', 1), so = w.sosItem(); so.tx = m.x + 3; so.ty = m.y; w.giveItem(m, so); b.send({ t: 'use', id: so.id }); w.run(50); assert.ok(b.last('gump').el.some((e) => e.k === 'map'), 'carta del relitto'); const hold = w.items.get(c.equip.pack);
  for (let i = 0; i < 80 && !hold.items.length; i++) { b.send({ t: 'use', id: rod.id }); w.run(50); b.target({ x: m.x + 3, y: m.y + 3 }); w.run(7100); } assert.ok(hold.items.length, 'cassa recuperata'); const net = w.give(m, 'spnet', 1); b.send({ t: 'use', id: net.id }); w.run(50); b.target({ x: m.x + 4, y: m.y + 2 }); w.run(6500); assert.ok([...w.mobsNear(m.x, m.y, 18)].some((o) => MOBS[o.tp]?.swim), 'la rete chiama qualcosa');
  for (const o of [...w.mobs.values()]) if (MOBS[o.tp]?.swim) assert.ok([G.DEEP, G.WATER, G.SHALLOW].includes(w.map.g(o.x, o.y)), `${o.tp} fuori dall’acqua`); b.send({ t: 'use', id: w.give(m, 'sextant', 1).id }); w.run(50); assert.match(b.sys().at(-1), /[NS], /); assert.deepEqual(w.errors, []);
});

test('tesori: mappa cifrata, scavo, forziere chiuso e guardiani', () => {
  const w = makeWorld(), b = new Bot(w, 'Cercatore'), m = b.m; b.god(); m.gm = 1; const t = w.tmapItem(3); w.giveItem(m, t); for (let i = 0; i < 30 && !t.dec; i++) { b.send({ t: 'use', id: t.id }); w.run(1700); } assert.ok(t.dec, 'decifrata'); b.at(t.tx, t.ty); w.give(m, 'pickaxe', 1); b.send({ t: 'use', id: t.id }); w.run(50); b.gump('dig'); w.run(7000);
  const c = [...w.items.values()].find((i) => i.t === 'dugchest'); assert.ok(c && c.lk && c.trap && c.items.length > 6, 'forziere'); assert.ok(!w.items.has(t.id)); assert.ok([...w.mobsNear(m.x, m.y, 9)].filter((o) => !o.pl).length >= 3, 'guardiani'); const g = w.give(m, 'tmap', 1); b.send({ t: 'use', id: g.id }); w.run(50); assert.ok(g.tx > 0, 'una mappa senza meta ne trova una'); assert.deepEqual(w.errors, []);
});

test('programmi: sessantaquattro, le quattro entità, trappole e telecinesi', () => {
  assert.equal(SPELL_IDS.length, 64); for (let c = 1; c <= 8; c++) assert.equal(SPELL_IDS.filter((k) => SPELLS[k].c === c).length, 8, `livello ${c}`);
  const w = makeWorld(), b = new Bot(w, 'Netrunner'), m = b.m; b.god(); field(w, b); w.give(m, 'deck', 1, { sp: [...SPELL_IDS] }); for (const r of ['silic', 'biogel', 'isolante', 'nanofluid', 'radice', 'neurotox', 'fibra', 'litio']) w.give(m, r, 400); const cast = (sp, t) => { m.mana = 100; for (let i = 0; i < 6; i++) { b.send({ t: 'cast', sp }); w.run(4200); if (!t || b.last('tgt')?.id) break; } if (t) { b.target(t); w.run(600); } };
  for (const sp of ['airele', 'earthele', 'fireele', 'waterele']) { for (let i = 0; i < 15 && !w.pets(m).length; i++) cast(sp); const p = w.pets(m); assert.ok(p.length, sp); for (const o of p) w.deleteMob(o); }
  const x = w.item('box'); w.ground(x, m.x + 1, m.y); w.runSpell(m, SPELLS.magictrap, { i: x, x: x.x, y: x.y }); assert.ok(x.trap, 'trappola'); w.runSpell(m, SPELLS.untrap, { i: x, x: x.x, y: x.y }); assert.ok(!x.trap, 'disinnescata'); w.runSpell(m, SPELLS.maglock, { i: x, x: x.x, y: x.y }); assert.ok(x.lk, 'chiusa'); assert.deepEqual(w.errors, []);
});

test('mestieri: quarantanove abilità, lana e tela, semina, bivacco, disinnesco', () => {
  assert.equal(SKILL_IDS.length, 49); const w = makeWorld(), b = new Bot(w, 'Tuttofare'), m = b.m; b.god(); field(w, b); const sk = (k) => { m.nextSkill = 0; m.busy = 0; b.send({ t: 'skill', k }); w.run(100); };
  w.give(m, 'kindling', 20); for (let i = 0; i < 8 && ![...w.itemsNear(m.x, m.y, 3)].some((q) => q.t === 'campfire'); i++) { sk('camping'); w.run(2000); } w.run(31000); assert.ok(w.safeCamp(m), 'campo sicuro');
  const sh = w.spawnMob('sheep', m.x + 2, m.y), sc = w.give(m, 'scissors', 1); b.send({ t: 'use', id: sc.id }); w.run(50); b.target({ mob: sh.id }); w.run(50); assert.ok(w.count(m, 'wool') > 0, 'vello'); const wh = w.item('spinwheel'), lo = w.item('loomitem'); w.ground(wh, m.x, m.y + 1); w.ground(lo, m.x + 1, m.y + 1); w.give(m, 'wool', 6); b.send({ t: 'use', id: wh.id }); w.run(20000); const y = w.count(m, 'yarn'); assert.ok(y > 0, 'filato'); b.send({ t: 'use', id: lo.id }); w.run(12000); assert.ok(w.count(m, 'bolt') > 0, 'tela');
  const se = w.give(m, 'seeds', 3, { crop: 'cotton' }); b.send({ t: 'use', id: se.id }); w.run(50); b.target({ x: m.x - 1, y: m.y }); w.run(50); const cr = [...w.itemsNear(m.x, m.y, 3)].find((q) => q.t === 'crop'); assert.ok(cr, 'seminato'); w.run(6 * 60000 + 6000); b.send({ t: 'use', id: cr.id }); w.run(100); assert.ok(w.count(m, 'cotton') > 0, 'raccolto');
  const bx = w.item('box'); w.ground(bx, m.x + 1, m.y); const tk = w.give(m, 'trap_exp', 1); b.send({ t: 'use', id: tk.id }); w.run(50); b.target({ it: bx.id }); w.run(50); assert.ok(bx.trap); for (let i = 0; i < 12 && bx.trap; i++) { bx.trw = 0; sk('disarm'); b.target({ it: bx.id }); w.run(2500); m.hits = m.maxHits; } assert.ok(!bx.trap, 'disinnescata'); assert.deepEqual(w.errors, []);
});

test('società: barbiere, mercenario, corporazione, fazione, bacheca, quaderno, scacchi', () => {
  const w = makeWorld(), b = new Bot(w, 'Cittadino'), m = b.m; b.god(); w.payout(m, 60000); for (const v of ['barber', 'mapper', 'farmer', 'mercboss']) assert.ok(vt(w, v).length >= 10, v);
  meet(w, b, 'barber'); b.gump('barb'); b.gump('h3', { c: 0xff0000 }); assert.equal(m.hair, 3); assert.equal(m.hairC, 0xff0000); meet(w, b, 'mercboss'); b.gump('hire'); b.gump('2'); w.run(200); assert.ok(w.pets(m).some((o) => o.hire), 'assunto'); meet(w, b, 'recorder'); b.gump('fac'); b.gump('in'); w.run(50); assert.equal(m.fac, 'order'); meet(w, b, 'smith'); b.gump('ng'); b.gump('in'); assert.equal(m.ng, 'metal');
  const bk = w.give(m, 'book', 1); b.send({ t: 'use', id: bk.id }); b.gump('new', { ti: 'Diario', tx: 'Riga' }); w.run(50); b.gump('seal', { ti: 'Diario', tx: 'Fine' }); assert.deepEqual(bk.pages, ['Riga', 'Fine']); assert.ok(bk.seal);
  const L = [...w.items.values()].filter((i) => i.t === 'bboard' && i.city != null); assert.equal(L.length, CITIES.length); const bb = L[0]; b.at(...w.freeNear(bb.x, bb.y, 2)); b.send({ t: 'use', id: bb.id }); w.run(50); b.gump('new'); b.gump('ok', { ti: 'Vendo', tx: 'Tutto' }); w.run(50); assert.equal(w.boards[bb.city].filter((q) => q.ti === 'Vendo').length, 1); const w2 = makeWorld(); w2.load(JSON.parse(JSON.stringify(w.toJSON()))); assert.equal(w2.boards[bb.city].filter((q) => q.ti === 'Vendo').length, 1, 'annuncio salvato');
  const ch = w.give(m, 'chess', 1); b.send({ t: 'use', id: ch.id }); w.run(50); assert.equal(b.last('gb').bd.length, 64); b.send({ t: 'gb', id: ch.id, f: 52, to: 36 }); w.run(50); assert.equal(b.last('gb').bd[36], 'P'); assert.equal(b.last('gb').bd[52], '.'); b.send({ t: 'gb', id: ch.id, f: 99, to: -5 }); b.send({ t: 'gb', id: 'x' }); w.run(50); b.send({ t: 'stow' }); w.run(50); assert.ok(!w.eq(m, 'rh')); assert.deepEqual(w.errors, []);
});

test('fauna: zone in ogni terreno, fattorie, nessuna creatura senza casa', () => {
  const w = makeWorld(), n = {}; for (const d of w.defs) n[d.t] = (n[d.t] || 0) + d.n; for (const k of ['sheep', 'cow', 'chicken', 'deer', 'gator', 'scorpion', 'hivewar', 'naga', 'titan', 'mummy', 'reaper', 'harpy', 'cyclops']) assert.ok(n[k] > 0, k); assert.ok(w.farms.length >= 12); const b = new Bot(w, 'Contadino'); b.god(); b.m.gm = 1; const F = w.farms[0]; b.at(F.x, F.y + 3); w.run(6000); assert.ok([...w.itemsNear(F.x, F.y, 10)].filter((i) => i.t === 'crop').length > 5, 'coltura'); assert.deepEqual(w.errors, []);
});

test('sotterranei: le piastre scattano sotto i piedi e si possono spegnere', () => {
  const w = makeWorld(), b = new Bot(w, 'Ladro'), m = b.m; b.god(); assert.ok(w.plates.size > 150); for (const k of ['gas', 'shock', 'mine', 'blade']) { const p = [...w.plates.values()].find((q) => q.pk === k); b.at(p.x, p.y + 1); w.quiet(); m.hits = m.maxHits; m.poison = null; w.place(m, p.x, p.y); w.stepped(m, 1); w.run(50); assert.ok(m.hits < m.maxHits || m.poison, k); m.poison = null; }
  const p = [...w.plates.values()].find((q) => q.pl_ === 1); b.at(p.x, p.y + 1); for (let i = 0; i < 25 && !(p.off > w.now + 10000); i++) { m.nextSkill = 0; b.send({ t: 'skill', k: 'disarm' }); b.target({ it: p.id }); w.run(1800); m.hits = m.maxHits; } assert.ok(p.off > w.now + 60000, 'spenta'); assert.deepEqual(w.errors, []);
});

test('oggetti: ogni ricetta porta a qualcosa che esiste', () => { for (const c in CRAFTS) for (const g of CRAFTS[c].cats) for (const r of g.items || g.l || []) { const t = r.id || r.t || r.i; if (typeof t === 'string') assert.ok(ITEMS[t] || r.nm, `${c}: ${t}`); } assert.ok(S.loom && MAP_W); });
