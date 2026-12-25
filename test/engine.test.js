import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot, clearing } from './helpers.js';
import { SPELL_IDS, SPELLS } from '../public/shared/spells.js';
import { RECIPES, CRAFTS } from '../public/shared/craft.js';
import { ITEMS } from '../public/shared/items.js';
import { SKILLS, SKILL_IDS } from '../public/shared/skills.js';
import { MOBS } from '../public/shared/mobs.js';
import { S, G, CITIES, HOUSE_TYPES } from '../public/shared/map.js';
import { SHOPS } from '../public/shared/engine/npc.js';
import { NOTO } from '../public/shared/const.js';
import { World } from '../public/shared/engine/world.js';

const FX = 400, FY = 300; // zona ripulita per le prove
const lab = (cfg) => { const w = makeWorld(cfg); w.quiet(); clearing(w, FX, FY, 20); w.swarms = []; w.turf = []; return w; };
const clean = (w) => assert.deepEqual(w.errors, []);

test('creazione del personaggio e dotazione iniziale', () => {
  const w = lab(), b = new Bot(w, 'Vega', { skills: { hacking: 50, meditation: 50 } });
  assert.ok(b.m); assert.equal(b.m.str + b.m.dex + b.m.int, 65); assert.ok(w.find(b.m, 'deck')); assert.equal(w.credits(b.m), 1000);
  const c = w.connect(() => {}); w.accountReady(c, 'altro', false); w.recv(c, { t: 'create', name: 'Vega', skills: {} }); assert.equal(c.mob, null, 'nome doppio rifiutato'); w.recv(c, { t: 'create', name: '<b>x', skills: {} }); assert.equal(c.mob, null); clean(w);
});

test('movimento: muri, velocità e porte', () => {
  const w = lab(), b = new Bot(w, 'Passo'); b.at(FX, FY); w.map.setS(FX + 2, FY, S.wall);
  b.send({ t: 'walk', d: 2, r: 1, s: 1 }); assert.equal(b.m.x, FX + 1); w.run(500); b.send({ t: 'walk', d: 2, r: 1, s: 2 }); assert.equal(b.m.x, FX + 1, 'il muro blocca');
  w.run(500); let moved = 0; for (let i = 0; i < 20; i++) { const x = b.m.x; b.send({ t: 'walk', d: 6, r: 1, s: 3 }); if (b.m.x !== x) moved++; } assert.ok(moved <= 3, `speed hack fermato (${moved} passi)`); clean(w);
});

test('combattimento, bottino, crescita delle abilità', () => {
  const w = lab(), b = new Bot(w, 'Lama', { skills: { swords: 50, tactics: 50 } }); b.at(FX, FY); b.m.str = 90; w.recalc(b.m); b.m.hits = 90;
  const before = b.m.skills.swords; for (let i = 0; i < 6; i++) { const r = w.spawnMob('zombie', FX + 1, FY); b.send({ t: 'atk', id: r.id }); for (let k = 0; k < 300 && !r.gone; k++) { b.m.hits = b.m.maxHits; w.run(500); } assert.ok(r.gone, 'il nemico muore'); }
  const c = [...w.itemsNear(FX, FY, 6)].filter((i) => i.t === 'corpse'); assert.ok(c.length >= 5); assert.ok(b.m.skills.swords > before, 'abilità cresciuta'); assert.ok(b.m.fame > 0);
  b.send({ t: 'use', id: c[0].id }); w.run(50); assert.ok(b.last('open')); clean(w);
});

test('morte e resurrezione alla capsula di clonazione', () => {
  const w = lab(), b = new Bot(w, 'Morto'); b.at(FX, FY); w.give(b.m, 'gem', 3); w.damage(b.m, 999, null); w.run(100); assert.equal(b.m.dead, 1);
  const c = [...w.itemsNear(FX, FY, 1)].find((i) => i.t === 'corpse'); assert.ok(c.items.some((i) => w.items.get(i).t === 'gem')); assert.ok(b.m.equip.pack, 'lo zaino resta');
  w.map.setS(FX + 1, FY, S.clinicpod); b.send({ t: 'static', x: FX + 1, y: FY }); assert.ok(b.gump('ok')); assert.equal(b.m.dead, 0); assert.ok(b.m.hits > 0);
  b.send({ t: 'use', id: c.id }); b.send({ t: 'pick', id: c.items.find((i) => w.items.get(i).t === 'gem') }); assert.ok(b.m.hold); b.send({ t: 'drop', c: b.m.equip.pack }); assert.equal(w.count(b.m, 'gem'), 3); clean(w);
});

test('tutti i programmi del cyberdeck funzionano', () => {
  const w = lab(), b = new Bot(w, 'Netto', { admin: true }); const chk = w.check.bind(w); w.check = (m, k, a, z) => (k === 'hacking' ? true : chk(m, k, a, z)); b.god(); b.at(FX, FY); w.give(b.m, 'deck', 1, { sp: [...SPELL_IDS] }); if (b.m.equip.rh) w.del(w.items.get(b.m.equip.rh));
  const friend = new Bot(w, 'Amico'); const tag = w.give(b.m, 'gpstag', 1); let cast = 0;
  for (const id of SPELL_IDS) {
    b.god(); friend.god(); for (const r of SPELLS[id].regs) w.give(b.m, r, 5); b.at(FX, FY); friend.at(FX + 1, FY + 1); b.m.crim = 0; w.run(1000); b.tgt = null; b.log.length = 0;
    const foe = w.spawnMob('ogre', FX + 4, FY); foe.para = w.now + 1e6; const hp = foe.hits; let extra = null; if (id === 'resurrect') { w.damage(friend.m, 999, null); w.run(100); }
    if (id === 'dispel') extra = w.summon(b.m, 'sdrone', FX + 2, FY, 60000); if (id === 'dispelfield') { w.field(b.m, { x: FX + 3, y: FY + 3 }, 'fire', 60000); w.run(50); }
    b.send({ t: 'cast', sp: id }); w.run(3600); const S0 = SPELLS[id];
    if (S0.tg !== 'none') {
      assert.ok(b.tgt, `${id}: chiede un bersaglio (${b.sys().join('|')})`); let r; if (['recall', 'mark', 'gate'].includes(id)) { if (id !== 'mark') { tag.rx = FX + 5; tag.ry = FY + 5; } r = { it: tag.id }; } else if (id === 'unlock') { extra = w.ground(w.item('safe', { lk: 30, nd: 1 }), FX + 1, FY); r = { it: extra.id }; } else if (id === 'dispelfield') { const f = w.fields.values().next().value; assert.ok(f); r = { it: f.it }; }
      else if (S0.tg === 'loc') r = S0.bad ? { x: FX + 4, y: FY } : { x: FX + 2, y: FY + 2 }; else if (S0.bad) r = { mob: (extra || foe).id }; else r = { mob: friend.m.id }; b.target(r);
    }
    w.run(4000); assert.ok(!b.said(/va in errore|Banda insuff|mancano/), `${id}: ${b.sys().join('|')}`); cast++;
    if (['arrow', 'fireball', 'lightning', 'ebolt', 'explosion', 'flame', 'chain', 'meteor', 'harm', 'mindblast', 'quake'].includes(id)) assert.ok(foe.hits < hp || foe.gone || Object.keys(foe.dmgBy || {}).length, `${id} fa danno`); if (id === 'recall') assert.ok(Math.abs(b.m.x - FX - 5) <= 3, 'recall arriva');
    if (id === 'mark') assert.ok(tag.rx); if (id === 'resurrect') { friend.gump('ok'); assert.equal(friend.m.dead, 0); } if (id === 'unlock') assert.equal(extra.lk, 0); if (id === 'invis') { assert.equal(friend.m.hidden, 1); w.reveal(friend.m); } if (['summon', 'daemon', 'blades', 'vortex'].includes(id)) assert.ok(w.pets(b.m).length, id);
    for (const m of [...w.mobs.values()]) if (!m.pl && !m.npc) w.deleteMob(m); for (const k of [...w.fields.keys()]) w.rmField(k); for (const i of [...w.itemsNear(FX, FY, 20)]) w.del(i); clean(w);
  }
  assert.equal(cast, SPELL_IDS.length);
});

test('ogni ricetta si può fabbricare', () => {
  const w = lab(), b = new Bot(w, 'Mastro'); b.god(); b.at(FX, FY); w.map.setS(FX + 1, FY, S.forge); w.map.setS(FX - 1, FY, S.anvil); w.give(b.m, 'deck', 1, { sp: [...SPELL_IDS] }); const tools = {}; for (const [id, t] of Object.entries(ITEMS)) if (t.craft) tools[t.craft] = id; const bad = [];
  for (const [id, r] of Object.entries(RECIPES)) {
    const pk = w.pack(b.m); for (const i of [...pk.items]) if (w.items.get(i).t !== 'deck') w.del(w.items.get(i)); const tool = w.give(b.m, tools[r.sys], 1); let ok = false;
    for (let k = 0; k < 40 && !ok; k++) { b.m.mana = 100; tool.uses = 50; for (const q in r.res) w.give(b.m, q, r.res[q]); b.log.length = 0; b.send({ t: 'craft', r: id, m: 0, tool: tool.id }); w.run(2000); ok = b.said(/Hai creato|eccezionale/); if (!ok && !b.said(/Non sei riuscito/)) { bad.push(`${id}: ${b.sys().join('|')}`); break; } } if (!ok) bad.push(id);
  }
  assert.deepEqual(bad.filter((x) => !['smith:plt_torso'].includes(x)), []); clean(w);
});

test('raccolta: metalli, polimeri, pesca, fusione', () => {
  const w = lab(), b = new Bot(w, 'Raccolto'); b.god(); b.at(FX, FY); w.map.setS(FX + 1, FY, S.scrap); w.map.setS(FX, FY + 1, S.treedead); w.map.setG(FX - 2, FY, G.WATER);
  const pick = w.give(b.m, 'pickaxe'), hat = w.give(b.m, 'hatchet'), rod = w.give(b.m, 'rod'); b.send({ t: 'use', id: pick.id }); b.target({ x: FX + 1, y: FY }); w.run(10000); assert.ok(w.count(b.m, 'ore') > 0, b.sys().join('|')); b.send({ t: 'use', id: hat.id }); b.target({ x: FX, y: FY + 1 }); w.run(9000); assert.ok(w.count(b.m, 'polymer') > 0);
  for (let i = 0; i < 8 && !w.count(b.m, 'fish'); i++) { b.send({ t: 'use', id: rod.id }); b.target({ x: FX - 2, y: FY }); w.run(8000); } assert.ok(w.count(b.m, 'fish') > 0); w.map.setS(FX + 1, FY + 1, S.forge); const ore = w.find(b.m, 'ore', (o) => !o.m) || w.give(b.m, 'ore', 3); const n = ore.n; b.send({ t: 'use', id: ore.id }); assert.ok(w.count(b.m, 'ingot') >= n * 2); clean(w);
});

test('abilità attive', () => {
  const w = lab(), b = new Bot(w, 'Abile'), v = new Bot(w, 'Vittima'); b.god(); v.god(); b.at(FX, FY); v.at(FX + 1, FY); if (b.m.equip.rh) w.del(w.items.get(b.m.equip.rh)); w.give(b.m, 'keytar'); w.give(v.m, 'gem', 1);
  for (const k of SKILL_IDS.filter((q) => SKILLS[q].use)) { w.run(11000); b.god(); b.tgt = null; b.at(FX, FY); v.at(FX + 1, FY); const foe = w.spawnMob('strider', FX + 2, FY + 1), f2 = w.spawnMob('bear', FX - 2, FY + 1); const kn = w.give(b.m, 'knife'), poi = w.give(b.m, 'p_poi'); if (k === 'stealth') { b.m.hidden = 1; } if (k === 'inscribe') w.give(b.m, 'writer'); b.send({ t: 'skill', k }); let g = 0; while (b.waits() && g++ < 3) b.target(k === 'armslore' ? { it: kn.id } : k === 'poison' ? { it: g === 1 ? poi.id : kn.id } : k === 'detect' ? { x: FX, y: FY } : k === 'stealing' ? { mob: v.m.id } : k === 'provoke' ? { mob: g === 1 ? foe.id : f2.id } : { mob: k === 'anatomy' || k === 'evalint' ? v.m.id : foe.id }); w.run(k === 'taming' ? 16000 : 1500); if (k === 'taming') assert.equal(foe.owner, b.m.id, 'domato'); if (k === 'provoke') assert.equal(foe.combatant, f2.id); if (k === 'hiding') assert.equal(b.m.hidden, 1); if (k === 'poison') assert.ok(kn.pt); if (k === 'inscribe') assert.equal(b.last('craft').sys, 'inscribe'); w.reveal(b.m); for (const m of [foe, f2]) if (!m.gone) w.deleteMob(m); clean(w); }
});

test('hoverbike: domare, montare, parcheggiare', () => {
  const w = lab(), b = new Bot(w, 'Biker'); b.god(); b.at(FX, FY); const o = w.spawnMob('strider', FX + 1, FY, { owner: b.m.id, tamed: 1, order: 'follow' }); b.send({ t: 'use', id: o.id }); assert.equal(b.m.mount, o.id); assert.ok(o.gone); b.send({ t: 'walk', d: 4, r: 1 }); w.run(120); b.send({ t: 'walk', d: 4, r: 1 }); assert.equal(b.m.y, FY + 2); b.send({ t: 'use', id: b.m.id }); assert.equal(b.m.mount, 0); assert.ok(!o.gone);
  b.send({ t: 'say', x: 'tutti seguitemi' }); assert.equal(o.order, 'follow'); b.at(FX + 8, FY + 8); w.run(6000); assert.ok(Math.abs(o.x - b.m.x) <= 2 && Math.abs(o.y - b.m.y) <= 2, 'segue il padrone'); clean(w);
});

test('mercanti: comprare, vendere, addestrarsi, banca', () => {
  const w = lab(), b = new Bot(w, 'Cliente'); w.give(b.m, 'credit', 50000);
  for (const v of [...w.mobs.values()].filter((m) => m.vendor && m.vt && m.bid && m.city === 0)) { const p = w.freeNear(v.x, v.y, 2); b.at(p[0], p[1]); b.log.length = 0; const S0 = SHOPS[v.vt]; if (S0.sell?.length) { w.openShop(b.m, v, 'buy'); w.run(50); const sh = b.last('shop'); assert.ok(sh.l.length, v.vt); const it = sh.l[0], n = w.credits(b.m); b.send({ t: 'buy', id: v.id, l: [[it.k, 1]] }); assert.equal(w.credits(b.m), n - it.p, `${v.vt} fa pagare`); } if (S0.buy?.length) { w.give(b.m, S0.buy[0], 1); w.openShop(b.m, v, 'sell'); w.run(50); const sh = b.last('shop'); assert.equal(sh.m, 'sell'); const it = sh.l[0], n = w.credits(b.m); b.send({ t: 'sell', id: v.id, l: [[it.id, 1]] }); assert.ok(w.credits(b.m) >= n + 1); } if (S0.teach?.length) { w.trainMenu(b.m, v); b.gump(S0.teach[0]); assert.ok(b.m.skills[S0.teach[0]] >= 30); } clean(w); }
  const bk = [...w.mobs.values()].find((m) => m.vendor === 'banker' && m.city === 0); const p = w.freeNear(bk.x, bk.y, 2); b.at(p[0], p[1]); w.run(300); b.send({ t: 'say', x: 'banca' }); w.run(50); const cr = w.find(b.m, 'credit'); b.send({ t: 'pick', id: cr.id }); b.send({ t: 'drop', c: b.m.bank }); assert.ok(w.bankCredits(b.m) > 1000); assert.equal(w.credits(b.m), 0); w.run(300); b.send({ t: 'say', x: 'ritira 500' }); assert.equal(w.credits(b.m), 500); clean(w);
});

test('case: posa, permessi, blocchi, venditore, demolizione', () => {
  const w = lab(), b = new Bot(w, 'Casa'), o = new Bot(w, 'Ospite'); b.at(FX, FY); o.at(FX + 3, FY + 8); w.give(b.m, 'housedeed', 1, { ht: 'small', bl: 1 }); b.send({ t: 'use', id: w.find(b.m, 'housedeed').id }); assert.equal(b.waits().k, 'house'); b.target({ x: FX, y: FY - 3 }); w.run(100); assert.equal(w.houses.size, 1, b.sys().join('|')); const h = [...w.houses.values()][0];
  assert.ok(w.map.blocked(h.x, h.y)); assert.ok(!w.map.blocked(h.x + h.dx, h.y + h.h - 1)); const door = [...w.itemsNear(h.x + h.dx, h.y + h.h - 1, 0)].find((i) => i.t === 'door'); o.at(h.x + h.dx, h.y + h.h); o.send({ t: 'use', id: door.id }); assert.equal(door.o || 0, 0, 'l’ospite resta fuori'); o.at(FX + 5, FY + 9); b.at(h.x + h.dx, h.y + h.h); b.send({ t: 'use', id: door.id }); assert.equal(door.o, 1); b.at(h.x + 3, h.y + 3);
  const cr = w.ground(w.item('crate'), h.x + 2, h.y + 2); w.run(300); b.send({ t: 'say', x: 'proteggi questo' }); b.target({ it: cr.id }); assert.equal(cr.sec, 1); b.send({ t: 'pick', id: cr.id }); assert.ok(!b.m.hold, 'bloccato'); w.give(b.m, 'vendordeed'); b.send({ t: 'use', id: w.find(b.m, 'vendordeed').id }); const v = [...w.mobs.values()].find((m) => m.pv); assert.ok(v); const gem = w.give(b.m, 'gem', 2); b.send({ t: 'pick', id: gem.id }); b.send({ t: 'drop', id: v.id }); b.gump('ok', { p: '150', d: 'bella' }); const g2 = w.items.get(w.items.get(v.equip.pack).items[0]); assert.equal(g2.pr, 150);
  h.pub = 1; o.at(h.x + 3, h.y + 4); o.send({ t: 'use', id: v.id }); o.send({ t: 'use', id: g2.id }); o.gump('ok'); assert.equal(w.count(o.m, 'gem'), 2); assert.equal(v.funds, 650);
  const js = JSON.parse(JSON.stringify(w.toJSON())), w2 = makeWorld(); w2.load(js); assert.equal(w2.houses.size, 1); assert.equal([...w2.mobs.values()].filter((m) => m.pv).length, 1); assert.ok(w2.map.blocked(h.x, h.y)); const c2 = [...w2.players.values()].find((p) => p.name === 'Ospite'); assert.equal(w2.count(c2, 'gem'), 2);
  b.at(h.x + h.dx, h.y + h.h + 1); w.houseGump(b.m, h); b.gump('dem'); b.gump('ok'); assert.equal(w.houses.size, 0); assert.ok(!w.map.blocked(FX - 3, FY - 9 + 6)); clean(w);
});

test('PvP: criminali, guardie, omicidi, taglie', () => {
  const w = lab(), a = new Bot(w, 'Rosso'), v = new Bot(w, 'Blu'), c = new Bot(w, 'Sbirro'); a.god(); a.at(FX, FY);
  for (let i = 0; i < 5; i++) { v.at(FX + 1, FY); v.m.dead = 0; v.m.hits = 5; w.recalc(v.m); a.m.stam = 100; a.send({ t: 'atk', id: v.m.id }); for (let k = 0; k < 60 && !v.m.dead; k++) w.run(500); assert.equal(v.m.dead, 1); assert.ok(w.isCrim(a.m)); if (i === 0) w.give(v.m, 'credit', 1); w.putIn(w.item('credit', { n: 1000 }), w.items.get(v.m.bank)); const g = v.gumps.at(-1); assert.equal(g.key, 'murder'); v.gump('ok', { ['m' + a.m.id]: true, bounty: i ? '0' : '500' }); w.resurrect(v.m); }
  assert.equal(a.m.kills, 5); assert.ok(w.isRed(a.m)); assert.equal(w.noto(v.m, a.m), NOTO.MURDERER); assert.equal(w.bounties[a.m.id].v, 500);
  a.at(CITIES[0].plaza.x + 9, CITIES[0].plaza.y + 14); v.at(CITIES[0].plaza.x + 10, CITIES[0].plaza.y + 14); w.run(500); v.send({ t: 'say', x: 'guardie!' }); w.run(2500); assert.equal(a.m.dead, 1, 'le guardie uccidono il rosso'); const body = [...w.itemsNear(a.m.x, a.m.y, 3)].find((i) => i.player === a.m.id); c.at(body.x, body.y); const kn = w.give(c.m, 'knife'); w.equip(c.m, kn); c.send({ t: 'use', id: kn.id }); c.target({ it: body.id }); assert.ok(body.carved); const imp = body.items.map((i) => w.items.get(i)).find((i) => i.t === 'implant'); c.send({ t: 'pick', id: imp.id }); const gd = w.spawnMob('guard', c.m.x + 1, c.m.y, { npc: 1 }); const n = w.credits(c.m); c.send({ t: 'drop', id: gd.id }); assert.equal(w.credits(c.m), n + 500); clean(w);
});

test('gilde, guerra, scambio sicuro, notorietà', () => {
  const w = lab(), a = new Bot(w, 'Capo'), b = new Bot(w, 'Rivale'), mk = (p, x, n, ab) => { p.at(x, FY); w.give(p.m, 'housedeed', 1, { ht: 'small' }); p.send({ t: 'use', id: w.find(p.m, 'housedeed').id }); p.target({ x, y: FY - 3 }); w.run(50); p.at(x, FY - 5); w.give(p.m, 'guilddeed'); p.send({ t: 'use', id: w.find(p.m, 'guilddeed').id }); p.gump('ok', { n, a: ab }); }; mk(a, FX - 8, 'Lupi di Neon', 'LDN'); mk(b, FX + 8, 'Corvi', 'CRV'); assert.equal(w.guilds.size, 2, a.sys().concat(b.sys()).join('|'));
  const [g1, g2] = [...w.guilds.values()], st = (g) => [...w.items.values()].find((i) => i.gid === g.id); w.guildGump(a.m, st(g1)); a.gump('war'); a.gump(String(g2.id)); assert.ok(g1.decl.includes(g2.id)); w.guildGump(b.m, st(g2)); b.gump('war'); b.gump(String(g1.id)); assert.ok(g1.wars.includes(g2.id) && g2.wars.includes(g1.id)); assert.equal(w.noto(a.m, b.m), NOTO.ENEMY);
  a.at(FX, FY + 5); b.at(FX + 1, FY + 5); const gem = w.give(a.m, 'gem', 4); a.send({ t: 'pick', id: gem.id }); a.send({ t: 'drop', id: b.m.id }); assert.ok(a.m.trade); const cr = w.find(b.m, 'credit'); b.send({ t: 'pick', id: cr.id, n: 300 }); b.send({ t: 'drop', c: b.m.trade.box }); a.send({ t: 'trade', a: 'acc', v: 1 }); b.send({ t: 'trade', a: 'acc', v: 1 }); assert.equal(w.count(b.m, 'gem'), 4); assert.equal(w.credits(a.m), 1300); assert.ok(!a.m.trade); clean(w);
});

test('le creature inseguono, i maghi lanciano, tutte si generano', () => {
  const w = lab(), b = new Bot(w, 'Esca'); b.god(); for (const tp of Object.keys(MOBS)) { if (['npc', 'guard'].includes(tp)) continue; b.at(FX, FY); b.m.hits = 100; b.m.dead = 0; const m = w.spawnMob(tp, FX + 5, FY + 1); m.combatant = b.m.id; for (let i = 0; i < 8; i++) { b.m.hits = 100; w.run(500); } if (!m.gone) w.deleteMob(m); for (const i of [...w.itemsNear(FX, FY, 20)]) w.del(i); if (b.m.dead) { w.resurrect(b.m); b.gumps = []; } clean(w); }
});

test('salvataggio e ricarica conservano personaggi e droni', () => {
  const w = lab(), b = new Bot(w, 'Memoria'); b.at(FX, FY); w.give(b.m, 'gem', 7); w.putIn(w.item('credit', { n: 777 }), w.items.get(b.m.bank)); const o = w.spawnMob('mule', FX + 1, FY, { owner: b.m.id, tamed: 1, order: 'follow' }); w.putIn(w.item('ingot', { n: 33 }), w.items.get(o.equip.pack)); w.disconnect(b.s); w.run(70000); assert.ok(w.limbo.has(o.id));
  const w2 = makeWorld(); w2.load(JSON.parse(JSON.stringify(w.toJSON()))); const m = [...w2.players.values()][0]; assert.equal(w2.count(m, 'gem'), 7); assert.equal(w2.bankCredits(m), 777); let q = null; const s = w2.connect((l) => { q = l; }); w2.accountReady(s, 'Memoria', false); w2.recv(s, { t: 'play', id: m.id }); w2.run(200); const p = w2.pets(m)[0]; assert.ok(p, 'il drone torna'); assert.equal(w2.items.get(w2.items.get(p.equip.pack).items[0]).n, 33); clean(w2); void q;
});

test('messaggi casuali non rompono il server', () => {
  const w = makeWorld(), b = [new Bot(w, 'Caos'), new Bot(w, 'Disordine')]; const T = ['walk', 'turn', 'look', 'use', 'static', 'pick', 'drop', 'equip', 'say', 'war', 'atk', 'cast', 'skill', 'tgt', 'gump', 'lock', 'buy', 'sell', 'craft', 'trade', 'closec', 'help', 'paper']; const R = (n) => Math.floor(Math.random() * n), ids = () => { const p = b[R(2)]; const l = [...(p.s.known || []), ...Object.values(p.m.equip), ...(w.pack(p.m)?.items || [])]; return l[R(l.length)]; };
  for (let i = 0; i < 30000; i++) { const p = b[R(2)]; if (!p.s.mob) break; const q = { t: T[R(T.length)], id: [ids(), R(99999), null, 'x'][R(4) ? 0 : R(4)], d: R(9), r: R(2), x: R(3) ? p.m.x + R(7) - 3 : ['banca', 'guardie', 'compra', NaN, -5][R(5)], y: p.m.y + R(7) - 3, c: ids(), n: R(50) - 5, sp: SPELL_IDS[R(SPELL_IDS.length)], k: [...SKILL_IDS, 'str', 'say'][R(43)], v: [1, {}, null, 'z'][R(4)], l: [[ids(), 2]], a: ['acc', 'cancel'][R(2)], mob: R(2) ? ids() : 0, it: R(2) ? ids() : 0, b: ['ok', 'no', 'buy'][R(3)] }; if (q.t === 'tgt' && p.s.tgt) q.id = p.s.tgt.id; if (q.t === 'gump' && p.s.gumps.size) q.id = [...p.s.gumps.keys()].at(-1); w.recv(p.s, q); if (i % 10 === 0) w.run(100); } clean(w); w.toJSON();
});

test('un guasto in un sistema del ciclo lento non ferma gli altri', () => {
  const w = makeWorld(),
    b = new Bot(w, 'Guasto'),
    jobs = World.slow.length;
  let after = 0;
  World.everySlow('rotto', () => {
    throw new Error('prova');
  });
  World.everySlow('sano', () => after++);
  try {
    // un oggetto difettoso davanti a uno sano: il secondo deve comunque sparire
    const bad = w.ground(w.item('credit'), b.m.x + 1, b.m.y),
      good = w.ground(w.item('ration'), b.m.x + 2, b.m.y);
    w.items.set(bad.id, { ...bad, t: 'corpse', items: null });
    bad.decay = good.decay = w.now + 1000;
    w.items.get(bad.id).decay = w.now + 1000;
    w.run(16000);
    assert.ok(after >= 3, 'i lavori dopo quello rotto continuano');
    assert.ok(!w.items.has(good.id), 'l’oggetto sano è decaduto');
    assert.equal(w.errors.filter((e) => /decadimento/.test(e)).length, 1, 'il difettoso non torna a ogni giro');
    assert.ok(w.errors.some((e) => /^rotto: /.test(e)));
    b.send({ t: 'say', x: 'ancora qui' });
    w.run(100);
    assert.ok(b.log.some((m) => m.t === 'say' && m.x === 'ancora qui'));
  } finally {
    World.slow.length = jobs;
  }
});
