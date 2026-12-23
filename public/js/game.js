// Stato del client: riceve i messaggi del server, tiene il mondo visibile, gestisce mouse, tastiera e movimento.
import { DX, DY, NOTO_COLOR, WALK_MS, RUN_MS, MWALK_MS, MRUN_MS, DAY_MS, MAP_W, SECTOR, dirTo, cheb } from '../shared/const.js';
import { ITEMS } from '../shared/items.js';
import { SPELLS } from '../shared/spells.js';
import { STATICS } from '../shared/map.js';
import { Renderer } from './render.js';
import { UI } from './ui.js';
import { move, place, slide, gesture } from './motion.js';

const key = (x, y) => y * MAP_W + x;
const COL = { say: '#f4f0ff', yell: '#ffb03a', whisper: '#9a94c0', emote: '#c8a0ff', spell: '#40f0ff', over: '#c0c8e0' };
export class Game {
  constructor({ net, map, sound, opt, dom, onLeave }) {
    this.net = net; this.map = map; this.sound = sound; this.opt = opt; this.dom = dom; this.onLeave = onLeave; this.mobs = new Map(); this.items = new Map(); this.me = null; this.meId = 0; this.st = null; this.skills = {}; this.dmgs = []; this.combat = 0; this.mx = innerWidth / 2; this.my = innerHeight / 2; this.keys = new Set(); this.nextStep = 0; this.seq = 0; this.pend = 0; this.tgt = null; this.held = null; this.rain = false; this.time0 = performance.now(); this.t0 = 0; this.hover = null; this.last = {}; this.log = [];
    this.r = new Renderer(this, dom.view, dom.ov); this.ui = new UI(this); this.bind(); this.run = true; const loop = () => { if (!this.run) return; try { this.frame(); } catch (e) { if (!this.errN || this.errN++ < 5) { this.errN = this.errN || 1; console.error(e); } } this.raf = requestAnimationFrame(loop); }; this.raf = requestAnimationFrame(loop);
  }
  destroy() { this.run = false; cancelAnimationFrame(this.raf); for (const [t, e, f, o] of this.ls) t.removeEventListener(e, f, o); this.ui.destroy(); for (const k of ['rain', 'city', 'dungeon']) this.sound.loop(k, 0); }
  send(m) { this.net.send(m); }
  notoColor(m) { return NOTO_COLOR[m.no] || '#fff'; }
  daylight() { const p = ((this.t0 + performance.now() - this.time0) % DAY_MS) / DAY_MS; return Math.max(0, Math.min(1, 0.5 - 0.5 * Math.cos(p * Math.PI * 2 + Math.PI * 1.2))); }
  clock() { const p = ((this.t0 + performance.now() - this.time0) % DAY_MS) / DAY_MS, m = Math.floor(((p + 0.6) % 1) * 1440); return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`; }
  sys(x, c) { this.ui.journal(x, c || '#a8a0d0'); }

  // ============================================================ messaggi dal server
  on(m) { const h = this['m_' + m.t]; if (h) h.call(this, m); }
  m_enter(m) { this.meId = m.id; this.t0 = m.time; this.time0 = performance.now(); this.rain = m.rain; this.admin = m.admin; this.mobs.clear(); this.items.clear(); this.pos = { x: m.x, y: m.y, d: m.d }; this.ui.enter(m); }
  look(m) { m.lk = JSON.stringify([m.b, m.q.map((q) => [q[0], q[1], q[2]]), m.f & 8, m.mt?.c]); }
  m_mob(m) {
    let o = this.mobs.get(m.id); if (!o) { o = { id: m.id, rx: m.x, ry: m.y, fx: m.x, fy: m.y, mt0: 0, dur: 1, dist: 0, say: [] }; this.mobs.set(m.id, o); } const self = m.id === this.meId; const px = o.x, py = o.y, pd = o.d; Object.assign(o, m); if (self && this.me) { o.x = px; o.y = py; o.d = pd; } else if (px !== undefined && (px !== m.x || py !== m.y)) { if (cheb(px, py, m.x, m.y) > 2) { place(o, m.x, m.y); } else this.slide(o, 200); }
    this.look(o); if (self) { this.me = o; this.eqLight = 0; for (const q of o.q) if (ITEMS[q[1]].lt) this.eqLight = q[2]; } this.ui.mobUpdate(o);
  }
  slide(o, dur) { slide(o, performance.now(), dur); }
  m_mv(m) { const o = this.mobs.get(m.id); if (!o) return; if (o.id === this.meId) { o.d = m.d; return; } const moved = o.x !== m.x || o.y !== m.y; o.d = m.d; if (!moved) return; const far = cheb(o.rx, o.ry, m.x, m.y) > 3, now = performance.now(), gap = now - (o.lastMv || 0); o.lastMv = now; o.x = m.x; o.y = m.y; o.run = m.r; if (far) { place(o, m.x, m.y); return; } this.slide(o, Math.max(90, Math.min(440, gap < 520 ? gap * 1.04 : m.r ? 210 : 400))); if (cheb(this.me.x, this.me.y, m.x, m.y) < 9 && o.b.r === 'human' && !(o.f & 12)) this.sfx('step', m.x, m.y); }
  m_rm(m) { if (this.mobs.delete(m.id)) this.ui.mobGone(m.id); this.items.delete(m.id); }
  m_it(m) { if (m.c) return; const o = this.items.get(m.id) || {}; if (m.i === 'corpse' && !o.id) { const q = this.fell?.find((f) => f[0] === m.x && f[1] === m.y); if (q) o.fellT = q[2]; } this.items.set(m.id, Object.assign(o, { o: undefined, ...m })); }
  m_ci(m) { this.ui.contItem(m.c, m.it); } m_ir(m) { this.ui.contRemove(m.id); } m_open(m) { this.ui.openCont(m); } m_close(m) { this.ui.closeCont(m.id); }
  m_hp(m) { const o = this.mobs.get(m.id); if (o) { o.h = m.h; this.ui.mobUpdate(o); } }
  m_st(m) { const p = this.st; this.st = m; if (this.me) this.me.poi = m.poi; this.ui.stat(m, p); this.music(); }
  m_sk(m) { Object.assign(this.skills, m.k); this.ui.skillsChanged(); }
  m_up(m) { this.sfx('up'); const s = this.ui.skillName(m.k); this.sys(`${s}: ${typeof m.v === 'number' && s.length > 14 ? m.v.toFixed(1) : m.v}`, '#7de8ff'); }
  m_say(m) { const o = this.mobs.get(m.id), c = m.c || COL[m.k] || COL.say; if (o) { const f = m.k === 'spell' ? 'italic 600 13px "Chakra Petch",sans-serif' : m.k === 'yell' ? '700 16px "Chakra Petch",sans-serif' : m.k === 'whisper' ? '400 12px "Chakra Petch",sans-serif' : '600 14px "Chakra Petch",sans-serif'; const w = m.x.split(' '), l = ['']; for (const q of w) { if ((l.at(-1) + q).length > 34) l.push(''); l[l.length - 1] += (l.at(-1) ? ' ' : '') + q; } o.say.push({ l, c, f, t: performance.now() + 2600 + m.x.length * 55 }); if (o.say.length > 4) o.say.shift(); } if (m.k !== 'over' && m.k !== 'spell') this.ui.journal(`${m.n || o?.n || '?'}: ${m.x}`, m.k === 'say' ? (o ? this.notoColor(o) : c) : c); }
  m_sys(m) { this.ui.journal(m.x, m.c || '#a8a0d0', true); if (m.big) this.ui.banner(m.x, ''); }
  m_lbl(m) { const o = this.mobs.get(m.id) || this.items.get(m.id); if (o) { o.lbl = m.x; o.lblT = performance.now() + 3600; } else this.ui.itemLabel(m.id, m.x); this.ui.journal(`Vedi: ${m.x.replace(/\n/g, ', ')}`, '#8a84b0'); }
  m_snd(m) { this.sfx(m.k, m.x, m.y); }
  sfx(k, x, y) { if (x == null || !this.me) return this.sound.fx(k); this.sound.fx(k, x - this.me.x, y - this.me.y); }
  m_an(m) { const o = this.mobs.get(m.id); if (!o) return; if (m.d != null) o.d = m.d; const now = performance.now(); if (m.a === 'die') this.fell = [...(this.fell || []).filter((q) => now - q[2] < 900), [o.x, o.y, now, o.vd]]; if (m.a === 'hit' && o.an && now < o.anT + o.anD) return; o.an = gesture(o, m.a); o.anT = now; o.anD = m.ms || { atk: 460, atk2: 560, shoot: 440, hit: 260, die: 760, cast: 900 }[m.a] || 400; }
  m_fx(m) { this.r.fx.add(m); if (m.k === 'boom' || m.k === 'quake') this.r.shake = Math.max(this.r.shake, 4); }
  m_dmg(m) { const o = this.mobs.get(m.id); if (!o || !this.opt.dmg) return; this.dmgs.push({ m: o, n: m.n, t: performance.now(), o: (Math.random() - 0.5) * 24, c: m.id === this.meId ? '#ff4a6a' : '#ffe14d' }); }
  m_cmb(m) { this.combat = m.id; if (m.id) { this.last.atk = m.id; this.ui.healthBar(m.id, true); } this.fightT = performance.now(); this.music(); }
  m_gump(m) { this.ui.gump(m); } m_shop(m) { this.ui.shop(m); } m_craft(m) { this.ui.craft(m); } m_cinv(m) { this.ui.craftInv(m); } m_deck(m) { this.ui.deck(m); } m_paper(m) { this.ui.paper(m); } m_trade(m) { this.ui.trade(m); }
  m_tgt(m) { if (!m.id) { this.tgt = null; this.placing = false; } else { this.tgt = m; this.placing = m.k === 'house'; this.sfx('ui_click'); if (m.sp && this.queued) { const q = this.queued; this.queued = null; this.answer(q === 'me' ? { mob: this.meId } : { mob: this.last.tgt?.mob || this.last.atk }); } } this.cursor(); }
  m_cast(m) { this.casting = m.ms ? performance.now() + m.ms : 0; this.castMs = m.ms; if (this.me && !m.ms) this.me.an = this.me.an === 'cast' ? null : this.me.an; this.ui.castBar(m.ms); }
  m_band(m) { this.ui.castBar(m.ms, 'Garze', '#5affc0'); }
  m_pos(m) { const o = this.me; this.pend = 0; if (!o) { this.pos = m; return; } const far = m.tp || cheb(o.rx, o.ry, m.x, m.y) > 2; o.x = m.x; o.y = m.y; o.d = m.d; if (far) { place(o, m.x, m.y); this.r.fx.clear(); this.r.frame = 0; } else this.slide(o, 90); this.nextStep = performance.now() + 120; this.music(); this.radT = 0; this.ui.moved(); }
  m_ok() { this.pend = Math.max(0, this.pend - 1); }
  m_reg(m) { this.region = m.n; this.ui.region(m.n); this.music(); }
  m_weather(m) { this.rain = m.rain; this.music(); } m_time(m) { this.t0 = m.time; this.time0 = performance.now(); }
  m_house(m) { this.map.removeHouse(m.id); this.map.addHouse(m); this.houseChunks(m); } m_hrm(m) { const h = this.map.houses.get(m.id); this.map.removeHouse(m.id); if (h) this.houseChunks(h); }
  houseChunks(h) { for (let y = (h.y - 1) >> 3; y <= (h.y + h.h) >> 3; y++) for (let x = (h.x - 1) >> 3; x <= (h.x + h.w) >> 3; x++) this.r.chunks.m.delete(x * 1000 + y); }
  m_held(m) { this.held = m.it; this.ui.held(m.it, m.src); } m_unheld() { this.held = null; this.ui.held(null); } m_nopick() { this.held = null; this.ui.held(null); }
  m_death() { this.sound.fx('death'); this.ui.banner('SEI MORTO', 'Cerca un medico o una capsula di clonazione'); this.music(); } m_alive() { this.ui.banner('REBOOT COMPLETATO', ''); this.music(); }
  m_chars(m) { this.onLeave('chars', m); } m_kick(m) { this.onLeave('kick', m); } m_err(m) { this.onLeave('err', m); }
  m_trk(m) { this.track = m.x != null ? [m.x, m.y] : null; } m_music(m) { this.juke = m.k === 'off' ? null : m.k; this.jukeAt = this.me ? [this.me.x, this.me.y] : null; this.music(); } m_pong(m) { this.lag = Math.round(performance.now() - m.c); }

  // ============================================================ musica e sottofondi
  music() {
    if (!this.me) return; const c = this.map.cityAt(this.me.x, this.me.y), l = this.map.levelAt(this.me.x, this.me.y), now = performance.now(); if (this.juke && this.jukeAt && cheb(this.me.x, this.me.y, ...this.jukeAt) > 22) this.juke = null; let k;
    if (this.st?.dead) k = 'death'; else if (this.combat && now - (this.fightT || 0) < 20000 && !(c && c.guard)) k = 'combat'; else if (this.juke) k = this.juke; else if (l) k = l.d.music; else if (c) k = c.music; else k = this.daylight() > 0.45 && !this.rain ? 'wild' : 'wild2'; if (k !== this.mk && !(this.mk === 'combat' && now < (this.mkT || 0))) { this.mk = k; this.mkT = now + 9000; this.sound.play(k); }
    const ins = this.r.inside; this.sound.loop('rain', this.rain && !l && this.opt.rain ? (ins ? 0.02 : 0.075) : 0); this.sound.loop('city', c && !l ? 0.07 : 0); this.sound.loop('dungeon', l ? 0.09 : 0);
  }

  // ============================================================ ciclo
  frame() {
    const now = performance.now(); if (!this.me) return; const dt = Math.min(80, now - (this.lastF || now)); this.lastF = now; for (const m of this.mobs.values()) move(m, now, dt);
    this.steer(now); if (now > (this.hovT || 0)) { this.hovT = now + 70; this.hover = this.over ? this.r.pick(this.mx, this.my) : null; this.cursor(); if (this.combat) { const t = this.mobs.get(this.combat); if (!t || (now - (this.fightT || 0) > 20000 && t.h === (this.fh || 0))) { if (this.mk === 'combat') { this.fightT = 0; this.music(); } } else if (t.h !== this.fh) { this.fh = t.h; this.fightT = now; } } }
    if (now > (this.musT || 0)) { this.musT = now + 4000; this.music(); this.send({ t: 'ping', c: now }); this.ui.tick(); } this.r.draw(now);
  }
  blocked(x, y, d) {
    const gh = this.st?.dead, B = (a, b) => this.map.blocked(a, b) || (!gh && this.solidItem(a, b)); const nx = x + DX[d], ny = y + DY[d]; if (B(nx, ny)) return true; if (d & 1 && (B(x + DX[d], y) || B(x, y + DY[d]))) return true; if (!gh && this.st && this.st.sm[0] < this.st.sm[1]) for (const m of this.mobs.values()) if (m !== this.me && m.x === nx && m.y === ny && !m.b.ghost && !(m.f & 2)) return true; return false;
  }
  solidItem(x, y) { for (const it of this.items.values()) if (it.x === x && it.y === y) { const T = ITEMS[it.i]; if (T.blk && !(it.i === 'door' && it.o)) return it; if (it.fc === 'wall' || it.fc === 'energy') return it; } return null; }
  steer(now) {
    if (now < this.nextStep || !this.st || this.st.para > 0 || (this.casting && now < this.casting) || this.pend > 5) return; let d = -1, run = true; const k = this.keys, U = k.has('KeyW') || k.has('ArrowUp'), D = k.has('KeyS') || k.has('ArrowDown'), L = k.has('KeyA') || k.has('ArrowLeft'), R = k.has('KeyD') || k.has('ArrowRight');
    if (this.moveBtn) { const dx = this.mx - innerWidth / 2, dy = (this.my - innerHeight / 2 - 10) * 2, r = Math.hypot(dx, dy); if (r < 14) return; const a = Math.atan2(dy, dx); d = (Math.round((a * 4) / Math.PI) + 9 + 8) % 8; run = r > Math.min(230, innerWidth * 0.17); } else if (U || D || L || R) { const x = (R ? 1 : 0) - (L ? 1 : 0), y = (D ? 1 : 0) - (U ? 1 : 0); if (!x && !y) return; d = { '0,-1': 7, '1,-1': 0, '1,0': 1, '1,1': 2, '0,1': 3, '-1,1': 4, '-1,0': 5, '-1,-1': 6 }[`${x},${y}`]; run = !k.has('ShiftLeft') && !k.has('ShiftRight'); } else if (this.follow) { const m = this.mobs.get(this.follow); if (!m || cheb(m.x, m.y, this.me.x, this.me.y) <= 1) return; d = dirTo(this.me.x, this.me.y, m.x, m.y); } else return;
    if (this.opt.alwaysRun) run = true; if (this.st.sm[0] <= 0 && !this.st.dead) { this.nextStep = now + 500; this.send({ t: 'walk', d, r: 0, s: ++this.seq }); return; } const me = this.me; let q = -1; for (const o of [0, 1, -1]) { const e = (d + o + 8) % 8; if (!this.blocked(me.x, me.y, e)) { q = e; break; } }
    // se urti il muro accanto a una porta, ti allinei da solo
    if (q < 0 && !(d & 1)) for (const o of [2, -2]) { const e = (d + o + 8) % 8, X = me.x + DX[e] + DX[d], Y = me.y + DY[e] + DY[d]; if ([...this.items.values()].some((i) => i.i === 'door' && i.x === X && i.y === Y) && !this.blocked(me.x, me.y, e)) { q = e; break; } }
    if (q < 0) { if (me.d !== d) { me.d = d; this.send({ t: 'turn', d }); } const it = this.solidItem(me.x + DX[d], me.y + DY[d]) || (d & 1 ? this.solidItem(me.x + DX[d], me.y) || this.solidItem(me.x, me.y + DY[d]) : null); if (it && it.i === 'door' && now > (this.doorT || 0) && this.opt.autodoor) { this.doorT = now + 900; this.send({ t: 'use', id: it.id }); } this.nextStep = now + 80; return; }
    const mt = me.f & 8 || this.st.dead, dl = this.st.dead ? 200 : mt ? (run ? MRUN_MS : MWALK_MS) : run ? RUN_MS : WALK_MS; me.x += DX[q]; me.y += DY[q]; me.d = q; me.run = run; slide(me, now, dl + 12); this.nextStep = Math.max(now, this.nextStep + dl) - (now - this.nextStep < 40 ? 0 : 0); if (this.nextStep < now + dl - 30) this.nextStep = now + dl; this.pend++; this.send({ t: 'walk', d: q, r: run ? 1 : 0, s: ++this.seq }); if (!mt && !(me.f & 2)) { this.stp = (this.stp || 0) + 1; if (this.stp % (run ? 2 : 1) === 0) this.sound.fx('step'); } this.ui.moved();
  }

  // ============================================================ bersaglio e uso
  answer(q) { const t = this.tgt; if (!t) return; if (!q.cancel && (q.mob || q.it)) this.last.tgt = q; this.tgt = null; this.placing = false; this.cursor(); this.send({ t: 'tgt', id: t.id, ...q }); }
  cancelTarget() { if (this.tgt) this.answer({ cancel: 1 }); }
  targetWorld() { const t = this.tgt, p = this.r.pick(this.mx, this.my, t.k === 'mob' ? { mobs: 1 } : {}); if (t.k !== 'loc' && t.k !== 'house') { if (p?.m) return this.answer({ mob: p.m.id }); if (p?.it && p.it.i !== 'door') return this.answer({ it: p.it.id }); if (t.k === 'mob') return this.sys('Devi indicare una persona o una creatura.'); if (p?.st) return this.answer({ x: p.tx, y: p.ty }); if (t.k === 'item') return this.answer({ cancel: 1 }); } else if (t.k === 'loc' && p?.m) return this.answer({ x: p.m.x, y: p.m.y }); const [x, y] = this.r.toTile(this.mx, this.my); this.answer({ x, y }); }
  use(id) { this.last.use = id; this.send({ t: 'use', id }); }
  castSpell(id) { this.last.spell = id; this.send({ t: 'cast', sp: id }); }
  war(v) { this.send({ t: 'war', v: v ? 1 : 0 }); if (this.me) this.me.f = v ? this.me.f | 1 : this.me.f & ~1; if (this.st) this.st.war = v ? 1 : 0; if (!v) this.combat = 0; this.cursor(); this.ui.stat(this.st, this.st); }
  cursor() { const v = this.dom.stage, c = this.tgt ? (this.tgt.bad ? 'tgtbad' : 'tgt') : this.st?.war ? 'war' : 'norm'; if (v.dataset.cur !== c) v.dataset.cur = c; }
  nearest() { let b = null, bd = 99; for (const m of this.mobs.values()) { if (m === this.me || m.b.ghost || m.no === 7 || m.no === 1 || m.no === 2 || m.vis === false || m.f & 64) continue; const d = cheb(m.x, m.y, this.me.x, this.me.y); if (d < bd) { bd = d; b = m; } } return b; }

  // ============================================================ mouse, tocco, tastiera
  bind() {
    this.ls = []; const on = (t, e, f, o) => { t.addEventListener(e, f, o); this.ls.push([t, e, f, o]); }, S = this.dom.stage; let down = null, tap = null;
    on(S, 'contextmenu', (e) => e.preventDefault()); on(window, 'pointermove', (e) => { this.mx = e.clientX; this.my = e.clientY; this.over = e.target === S || e.target === this.dom.view || e.target === this.dom.ov; if (down && !this.held && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 7) { const p = down.p; if (down.touch) { this.moveBtn = true; } else if (p?.it && p.it.i !== 'door') { down = null; this.ui.beginDrag(p.it, false); return; } else if (p?.m && p.m !== this.me) { this.ui.healthBar(p.m.id, false, e.clientX, e.clientY); down = null; } if (!down?.touch) down = null; } this.ui.dragMove(e); });
    on(S, 'pointerdown', (e) => { this.sound.start(); this.ui.blurChat(); this.mx = e.clientX; this.my = e.clientY; if (e.pointerType === 'touch') { const p = this.r.pick(this.mx, this.my); down = { x: e.clientX, y: e.clientY, p: null, touch: 1, tp: p, t: performance.now() }; this.holdT = setTimeout(() => { if (down?.touch && !p) this.moveBtn = true; }, 170); return; } if (e.button === 2) { this.moveBtn = true; this.follow = 0; return; } if (e.button !== 0) return; if (this.tgt) return this.targetWorld(); if (this.held) return; down = { x: e.clientX, y: e.clientY, p: this.r.pick(e.clientX, e.clientY) }; });
    on(window, 'pointerup', (e) => {
      clearTimeout(this.holdT); if (e.pointerType === 'touch') { const mv = this.moveBtn; this.moveBtn = false; if (down?.touch && !mv) { if (this.tgt) { down = null; return this.targetWorld(); } const p = down.tp, now = performance.now(); if (tap && now - tap.t < 420) { this.click(p, true); tap = null; } else { this.click(p, false); tap = { t: now }; } } down = null; this.ui.drop(e); return; } if (e.button === 2) { this.moveBtn = false; return; } if (this.held || this.ui.drag) { this.ui.drop(e); down = null; return; } if (down) { this.click(down.p, false); down = null; }
    });
    on(S, 'dblclick', (e) => { if (e.button === 0 && !this.tgt) this.click(this.r.pick(e.clientX, e.clientY), true); }); on(window, 'blur', () => { this.keys.clear(); this.moveBtn = false; this.allNames = false; }); on(window, 'resize', () => { this.r.resize(); this.ui.resize(); }); on(S, 'wheel', (e) => { const z = Math.max(1, Math.min(5, this.r.zoom + (e.deltaY < 0 ? 1 : -1))); if (z !== this.r.zoom) { this.opt.zoom = z; this.opt.save(); this.r.resize(); } }, { passive: true });
    on(window, 'keydown', (e) => { const T = e.target; if (T.tagName === 'INPUT' || T.tagName === 'TEXTAREA' || T.tagName === 'SELECT') { return; } this.sound.start(); if (e.code === 'Tab') { e.preventDefault(); if (!e.repeat) this.war(!this.st?.war); return; } if (e.code === 'Escape') { if (this.tgt) return this.cancelTarget(); return this.ui.closeTop(); } if (e.code === 'Enter' || e.code === 'NumpadEnter') { e.preventDefault(); return this.ui.focusChat(); } if (e.ctrlKey && e.shiftKey) this.allNames = true; if (e.code === 'AltLeft' || e.code === 'AltRight') { e.preventDefault(); this.allNames = true; return; } if (e.ctrlKey || e.metaKey) return; if (/^(Key[WASD]|Arrow)/.test(e.code)) { this.keys.add(e.code); e.preventDefault(); return; } if (/^Shift/.test(e.code)) { this.keys.add(e.code); return; } if (e.repeat) return; const fk = e.code.match(/^F(\d+)$/); const dg = e.code.match(/^Digit(\d)$/); if (dg || (fk && +fk[1] <= 10)) { e.preventDefault(); return this.ui.hot(dg ? (+dg[1] + 9) % 10 : +fk[1] - 1); } if (this.ui.hotkey(e.code)) e.preventDefault(); });
    on(window, 'keyup', (e) => { this.keys.delete(e.code); if (/^(Alt|Control|Shift)/.test(e.code)) this.allNames = false; });
  }
  click(p, dbl) {
    if (!p) return; if (p.m) { if (dbl) { if (p.m === this.me) return this.use(this.meId); this.use(p.m.id); if (this.st?.war) this.last.atk = p.m.id; } else this.send({ t: 'look', id: p.m.id }); return; } if (p.it) { if (dbl) this.use(p.it.id); else if (p.it.i !== 'door') this.send({ t: 'look', id: p.it.id }); return; }
    if (p.st) { if (dbl) this.send({ t: 'static', x: p.tx, y: p.ty }); else { const T = STATICS[p.st], [x, y] = this.r.toScreen(p.tx + 0.5, p.ty + 0.5); this.ui.float(T.n, x, y - 60); } }
  }
}
export { SPELLS, SECTOR, key };
