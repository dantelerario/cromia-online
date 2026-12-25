// Sistemi dell'era classica: mosse, commesse, rubrica GPS, legame, novizi, chip, infestazioni, doni.
import test from 'node:test';
import assert from 'node:assert/strict';
import { makeWorld, Bot, openField, clearing } from './helpers.js';
import { ITEMS, METALS } from '../public/shared/items.js';
import { MOVES, WMOVES } from '../public/shared/moves.js';
import { SLAY, SLAYS, slayOf, SWARMS, BODS } from '../public/shared/classic.js';
import { MOBS } from '../public/shared/mobs.js';
import { RECIPES } from '../public/shared/craft.js';

const field = (w, r = 14) => clearing(w, ...openField(w), r);

test('mosse speciali: due per arma, si armano, costano banda e fanno il loro effetto', () => {
  for (const [k, l] of Object.entries(WMOVES)) { assert.equal(l.length, 2, k); for (const id of l) assert.ok(MOVES[id], id); }
  for (const T of Object.values(ITEMS)) if (T.wp && T.hp && !['wand', 'hatchet', 'pickaxe'].includes(T.id)) assert.ok(WMOVES[T.id], `mosse di ${T.id}`);
  const w = makeWorld(); w.quiet(); const [x, y] = field(w), A = new Bot(w, 'Lama'), B = new Bot(w, 'Bersaglio'); A.god(); B.god(); A.at(x, y); B.at(x + 1, y); w.makeCriminal(B.m); const arm = (t) => { for (const l of ['rh', 'lh']) if (w.eq(A.m, l)) w.del(w.eq(A.m, l)); assert.ok(w.equip(A.m, w.item(t), true), t); }; arm('axe'); A.m.war = 1; const hit = (id) => { A.m.combatant = 0; B.m.hits = 100; B.m.dead = 0; A.m.mana = 100; A.m.mv = null; const L = w.movesOf(A.m), i = L.indexOf(id); A.send({ t: 'mv', i }); assert.equal(A.m.mv, id); for (let k = 0; k < 40 && A.m.mv; k++) w.land(A.m, B.m, w.weapon(A.m), false, 1); assert.equal(A.m.mv, null, id); };
  hit('crush'); assert.ok(A.m.mana < 100); assert.ok(B.m.stam < B.m.maxStam); arm('execaxe'); hit('bleed'); assert.ok(B.m.bled); w.run(2500); assert.ok(B.m.hits < 100); hit('mortal'); const h = B.m.hits; w.heal(B.m, 30); assert.equal(B.m.hits, h); w.run(7000); w.heal(B.m, 30); assert.ok(B.m.hits > h);
  A.m.skills.axe = 0; A.m.skills.swords = 60; A.send({ t: 'mv', i: 0 }); assert.equal(A.m.mv, null); w.run(100); const st = A.log.filter((q) => q.t === 'st').at(-1); assert.equal(st.mv.length, 2); assert.deepEqual(w.errors, []);
});

test('armi specializzate: ogni famiglia esiste e il danno raddoppia solo contro la sua', () => {
  for (const k of SLAYS) for (const t of SLAY[k].m.split(' ')) assert.ok(MOBS[t], `${k}: ${t}`); const w = makeWorld(); w.quiet(); const [x, y] = field(w), A = new Bot(w, 'Specialista'); A.god(); A.at(x, y); w.del(w.eq(A.m, 'rh')); const it = w.item('longsword', { mg: { d: 1, sl: 'sciame' }, idd: 1 }); w.equip(A.m, it, true); assert.match(w.itemLabel(it), /danno doppio contro ragni/); assert.equal(w.slay(A.m, it, w.spawnMob('spider', x + 1, y)), 2); assert.equal(w.slay(A.m, it, w.spawnMob('orc', x - 1, y)), 1); assert.equal(slayOf.dragon, 'volo');
  let n = 0; for (let i = 0; i < 400; i++) { const q = w.magicItem(5); if (q.mg.sl) n++; } assert.ok(n > 10 && n < 140, `${n}`);
});

test('commesse: si ricevono, si riempiono solo con pezzi fatti a mano, si pagano', () => {
  const w = makeWorld(); w.quiet(); const [x, y] = field(w), A = new Bot(w, 'Fabbro'), m = A.m; A.god(); A.at(x, y); for (const B of Object.values(BODS)) for (const sk of [5, 40, 75, 100]) for (let i = 0; i < 60; i++) { const q = w.makeBod(B.sys, sk); if (!q) { assert.ok(sk < 45, `${B.sys} ${sk}`); continue; } for (const [o] of q.ln) { const r = RECIPES[`${B.sys}:${o}`]; assert.ok(r && !ITEMS[o].st, o); if (q.mt) assert.ok(METALS[q.mt].sk <= sk); } }
  const v = w.spawnMob('npc', x + 1, y, { npc: 1, vendor: 'smith', vt: 'smith', city: 0 }); A.send({ t: 'use', id: v.id }); A.gump('bod'); A.gump('ask'); w.run(100); const bod = w.find(m, 'bod'); assert.ok(bod); assert.ok(m.bodT.smith > w.now); Object.assign(bod, { sys: 'smith', ln: [['katana', 0]], q0: 10, ex: 0, mt: 0 });
  for (let i = 0; i < 6; i++) w.give(m, 'katana'); A.send({ t: 'use', id: bod.id }); A.gumps.length = 0; A.send({ t: 'use', id: bod.id }); A.gump('all'); assert.equal(bod.ln[0][1], 0, 'roba comprata non vale'); for (const i of w.deep(w.pack(m))) if (i.t === 'katana') i.mk = 1; A.gumps.length = 0; A.send({ t: 'use', id: bod.id }); A.gump('all'); assert.equal(bod.ln[0][1], 6); const big = w.item('bod', { sys: 'smith', ln: [['katana', 0], ['mace', 10]], q0: 10, ex: 0, mt: 0 }); w.giveItem(m, big); bod.ln[0][1] = 10; assert.equal(w.mergeBod(big, bod), 10); assert.ok(w.bodDone(big)); const c0 = w.credits(m); A.gumps.length = 0; A.send({ t: 'use', id: v.id }); A.gump('bod'); A.gump('give'); assert.ok(w.credits(m) > c0); assert.equal(w.find(m, 'bod'), null);
  const tool = w.item('smithhammer', { ru: 8, uses: 9 }), k = w.item('katana'); w.crafted(m, k, RECIPES['smith:katana'], tool); assert.ok(k.mg.d >= 1 && k.idd && k.mk); assert.match(w.itemLabel(tool), /runico/); const tp = w.item('temper'); w.giveItem(m, tp); w.giveItem(m, k); const h = k.mhp; A.send({ t: 'use', id: tp.id }); A.target({ it: k.id }); assert.equal(k.mhp, h + 10); assert.equal(tp.uses, 4); assert.deepEqual(w.errors, []);
});

test('rubrica GPS: tag, cariche, viaggio con carica e con programma', () => {
  const w = makeWorld(); w.quiet(); const [x, y] = field(w), A = new Bot(w, 'Viaggiatore'), m = A.m; A.god(); A.at(x, y); w.del(w.eq(m, 'rh')); const bk = w.item('gpsbook'), t = w.item('gpstag', { rx: x + 6, ry: y + 6, rn: 'Casa' }), s = w.item('shard', { sp: 'recall', n: 3 }); for (const i of [bk, t, s]) w.giveItem(m, i);
  A.send({ t: 'pick', id: t.id }); A.send({ t: 'drop', id: bk.id }); assert.equal(bk.tg.length, 1); A.send({ t: 'pick', id: s.id }); A.send({ t: 'drop', id: bk.id }); assert.equal(bk.ch, 3); assert.match(w.itemLabel(bk), /1 posti, 3 cariche/);
  A.send({ t: 'use', id: bk.id }); A.gump('c0'); w.run(3000); assert.deepEqual([m.x, m.y], [x + 6, y + 6]); assert.equal(bk.ch, 2); A.at(x, y); w.give(m, 'deck', 1, { sp: ['recall', 'gate'] }); for (const r of ['silic', 'biogel', 'isolante', 'nanofluid', 'radice', 'neurotox', 'fibra', 'litio']) w.give(m, r, 50); let k = 0; while (k++ < 8 && m.x === x) { m.mana = 100; A.gumps.length = 0; A.send({ t: 'use', id: bk.id }); A.gump('r0'); w.run(4000); } assert.deepEqual([m.x, m.y], [x + 6, y + 6]); A.gumps.length = 0; A.send({ t: 'use', id: bk.id }); A.gump('x0'); assert.equal(bk.tg.length, 0); assert.ok(w.find(m, 'gpstag')); assert.deepEqual(w.errors, []);
});

test('legame: un drone legato lascia il nucleo e si ricostruisce, anche dopo un salvataggio', () => {
  const w = makeWorld(); w.quiet(); const [x, y] = field(w), A = new Bot(w, 'Domatore'), m = A.m; A.god(); A.at(x, y); const o = w.spawnMob('dog', x + 1, y, { owner: m.id, tamed: 1, order: 'follow', loyal: 100 }); w.npcGive(m, o, w.item('circuit')); assert.ok(o.bd0 != null && !o.bond); m.played += 61 * 60000; w.npcGive(m, o, w.item('circuit')); assert.equal(o.bond, 1); w.damage(o, 999, m); assert.ok(!w.mobs.has(o.id)); assert.equal(w.limbo.get(o.id).limbo, 'core'); const c = w.find(m, 'petcore'); assert.ok(c);
  const w2 = makeWorld(); w2.load(JSON.parse(JSON.stringify(w.toJSON()))); assert.equal(w2.limbo.get(o.id).limbo, 'core'); w.give(m, 'circuit', 60); let k = 0; while (k++ < 12 && !w.mobs.has(o.id)) { A.send({ t: 'use', id: c.id }); w.run(3200); } assert.ok(w.mobs.has(o.id)); assert.ok(o.hits > 0 && o.hits < o.maxHits); assert.equal(w.find(m, 'petcore'), null); assert.deepEqual(w.errors, []);
});

test('novizi: niente PvP, le creature non cominciano, il soccorso arriva, finisce da sola', () => {
  const w = makeWorld({ young: true, extras: true }); w.quiet(); const [x, y] = field(w), A = new Bot(w, 'Pivello'), B = new Bot(w, 'Lupo'); assert.equal(A.m.yg, 1); B.m.yg = 0; A.at(x, y); B.at(x + 1, y); assert.equal(w.harmful(B.m, A.m), false); assert.equal(w.harmful(A.m, B.m), false); const o = w.spawnMob('orc', x + 3, y); assert.equal(w.hostile(o, A.m), false); assert.equal(w.hostile(o, B.m), true); o.combatant = A.m.id; assert.equal(w.hostile(o, A.m), true); const b = w.spawnMob('orc', x - 3, y, { boss: 1 }); assert.equal(w.hostile(b, A.m), true); w.removeMob(b); w.removeMob(o);
  w.damage(A.m, 999, null); assert.equal(A.m.dead, 1); w.run(5600); assert.ok(A.gumps.some((g) => g.key === 'res')); A.gump('ok'); assert.equal(A.m.dead, 0); w.run(1000); const st = A.log.filter((q) => q.t === 'st').at(-1); assert.ok(st.bf.some((q) => q[0] === 'yg') && st.bf.some((q) => q[0] === 'gold')); A.m.skills.swords = 71; w.run(6000); assert.equal(A.m.yg, 0); assert.equal(w.harmful(B.m, A.m), true); assert.deepEqual(w.errors, []);
});

test('infestazioni: cinque nodi raggiungibili, ondate, capo, chip che alzano il tetto', () => {
  const w = makeWorld(); assert.equal(w.swarms.length, SWARMS.length); for (const S of SWARMS) { assert.ok(MOBS[S.b]); for (const [t] of S.w) for (const k of t.split(' ')) assert.ok(MOBS[k], k); } w.quiet(); const A = new Bot(w, 'Sterminatrice'), m = A.m, S = w.swarms[0]; A.god(); m.gm = 1; A.at(S.x + 2, S.y); A.send({ t: 'use', id: S.it }); A.gump('go'); w.run(2000); assert.ok(S.on && S.mobs.size > 3);
  let n = 0; while (S.on && n++ < 500) { for (const i of [...S.mobs]) { const o = w.mobs.get(i); if (o) w.damage(o, 900, m, 'melee'); } if (S.bid) w.damage(w.mobs.get(S.bid), 90, m, 'melee'); w.run(1000); } assert.ok(!S.on && S.cool > w.now); const c = w.find(m, 'pchip'); assert.ok(c); assert.ok(A.log.some((q) => q.t === 'sw' && q.boss != null)); const k = c.sk; A.gumps.length = 0; A.send({ t: 'use', id: c.id }); A.gump('ok'); assert.ok(m.caps[k] >= 105); for (const q in m.skills) m.skills[q] = 0; m.skills[k] = 100; for (let i = 0; i < 4000; i++) w.gain(m, k, 0.5, true); assert.ok(m.skills[k] > 100 && m.skills[k] <= m.caps[k]); assert.deepEqual(w.skPkt(m, k).length, 3);
  w.swarmStart(S, m); w.run(1000); A.at(...openField(w)); w.run(200000); assert.equal(S.on, 0); assert.equal(S.mobs.size, 0); assert.deepEqual(w.errors, []);
});

test('fine anno e bolle di carico', () => {
  const w = makeWorld({ fest: true, extras: true, date: '2026-12-24T12:00:00' }); assert.equal(w.trees.length, 12); const A = new Bot(w, 'Festaiolo'), m = A.m; w.run(3000); assert.ok(w.find(m, 'gift') && w.find(m, 'globe') && w.find(m, 'snowpile')); w.festGift(m); assert.equal([...w.deep(w.pack(m))].filter((i) => i.t === 'gift').length, 1); w.cfg.date = '2027-02-01'; w.festT = 0; w.festTick(); assert.equal(w.trees, null);
  const d = w.item('commod'), g = w.item('ingot', { n: 500, m: 3 }); w.giveItem(m, d); w.putIn(g, w.pack(m)); A.send({ t: 'use', id: d.id }); A.target({ it: g.id }); assert.equal(d.cd.n, 500); assert.ok(!w.items.has(g.id)); m.bankAt = 1; w.putIn(d, w.items.get(m.bank)); w.useCommod(m, d); assert.ok([...w.deep(w.items.get(m.bank))].some((i) => i.t === 'ingot' && i.n === 500 && i.m === 3)); assert.deepEqual(w.errors, []);
});

test('bilanciamento: dentro ogni classe nessuna arma è fuori scala, le corazze salgono con peso e requisiti', () => {
  const TOOL = new Set(['wand', 'hatchet', 'pickaxe', 'skinner', 'butcher', 'chopper', 'knife', 'crook', 'trainer']), C = {}; for (const T of Object.values(ITEMS)) if (T.wp && T.hp && !TOOL.has(T.id)) (C[T.wp.ammo ? 'fuoco' : T.two ? 'due mani' : 'una mano'] ||= []).push([T.id, ((T.wp.min + T.wp.max) / 2) * T.wp.spd, T.wp.spd]);
  assert.deepEqual(Object.keys(C).sort(), ['due mani', 'fuoco', 'una mano']); for (const [k, L] of Object.entries(C)) { const v = L.map((q) => q[1]).sort((a, b) => a - b), m = v[v.length >> 1]; for (const [id, q] of L) assert.ok(q > m * 0.72 && q < m * 1.42, `${k}: ${id} vale ${(q / m).toFixed(2)} volte la mediana`); }
  const med = (k) => { const v = C[k].map((q) => q[1]).sort((a, b) => a - b); return v[v.length >> 1]; }; assert.ok(med('due mani') > med('una mano') * 1.05 && med('due mani') < med('una mano') * 1.6);
  // duelli veri: nessuna arma vince o perde quasi sempre contro una della sua classe
  const w = makeWorld({ statLoss: false }); w.quiet(); w.gain = () => {}; w.wear = () => {}; const [x, y] = field(w), A = new Bot(w, 'Sfidante'), B = new Bot(w, 'Campione'); const kit = (P, wp, sh) => { for (const l in P.m.equip) if (l !== 'pack') { w.del(w.items.get(P.m.equip[l])); delete P.m.equip[l]; } for (const t of ['kev_neck', 'kev_hands', 'kev_arms', 'lea_head', 'kev_legs', 'kev_torso', wp, sh]) if (t) assert.ok(w.equip(P.m, w.item(t), true), t); P.god(); for (const q of ['ammo', 'cell']) if (!w.find(P.m, q)) w.give(P.m, q, 500); P.m.arCache = null; };
  for (const [wp, sh, vs = 'halberd'] of [['maul'], ['spear'], ['bardiche'], ['lmg', null, 'assault'], ['rifle', null, 'assault'], ['mace', 'kite', 'katana'], ['viking', 'kite', 'katana'], ['kryss', 'kite', 'katana']]) { let win = 0; const N = 160; for (let i = 0; i < N; i++) { kit(A, wp, sh); kit(B, vs, sh); for (const P of [A, B]) { P.m.dead = 0; P.m.poison = null; P.m.para = 0; P.m.bled = null; P.m.nextSwing = 0; P.m.war = 1; P.m.mv = null; } A.at(x, y); B.at(x + 1, y); let a = 100, b = 100; const dmg = w.damage; w.damage = (t, n) => { if (t === A.m) a -= n; else if (t === B.m) b -= n; }; for (let t = 0; t < 1200 && a > 0 && b > 0; t++) { A.m.combatant = B.m.id; B.m.combatant = A.m.id; w.run(100); } delete w.damage; assert.equal(w.damage, dmg); if (b <= 0 && a > 0) win++; } assert.ok(win >= N / 8 && win <= N - N / 8, `${wp}: ${win} vittorie su ${N}`); }
});
