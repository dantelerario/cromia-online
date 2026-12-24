// Regia del suono: miscelatore, stanze di riverbero, effetti posizionati nello spazio, sottofondi e brani.
// Tutto è calcolato: i brani in music.js, gli effetti in bank.js e bankfx.js. Nessun file esterno.
import { BANK, render, hasVoice } from './bank.js';
import { BEDS, renderBed } from './bankfx.js';
import { TRACKS } from './tracks.js';
import { Deck, FIGHT } from './music.js';
export { TRACKS };

// nomi composti: un suono del gioco può essere fatto di più strati
const MIX = { hitblade: ['hw_cut', 'hm_flesh'], hitblunt: ['hw_blunt', 'hm_flesh'], punch: ['hw_fist', 'hm_flesh'], hitshot: ['hs_flesh'], swing: ['sw_blade'], gun: ['g_pistol'], laser: ['g_rifle'], shotgun: ['g_shotgun'], step: ['st_hard'], dieM: ['v_male_die'], dieF: ['v_female_die'] };
export function layers(k) {
  if (BANK[k]) return [k]; if (MIX[k]) return MIX[k]; const p = k.split('_');
  if (p[0] === 'h') return [`hw_${p[1]}`, `hm_${p[2]}`].filter((q) => BANK[q]); if (p[0] === 'mob' || p[0] === 'die') { const v = `v_${p[1]}_${p[0] === 'die' ? 'die' : 'alert'}`; return BANK[v] ? [v] : p[0] === 'die' ? ['v_male_die'] : []; } return [];
}
const VOW = { a: 0, à: 0, e: 1, è: 1, é: 1, i: 2, ì: 2, o: 3, ò: 3, u: 4, ù: 4 };
const FAR = { boom: 3, podfall: 5, thunder: 4, quake: 4, g_railgun: 2, g_shotgun: 1.6, v_dragon_alert: 3, v_dragon_die: 3, v_demon_alert: 2.4, v_demon_die: 2.4, v_howl_alert: 2, v_mech_alert: 2, v_mech_die: 2, flame: 1.7, alarm: 2, fallmech: 1.6, build: 1.6 };
const WARM = ['sy_m', 'sy_f', 'st_hard', 'st_grass', 'st_grav', 'st_metal', 'st_sand', 'st_armor', 'ui_open', 'ui_close', 'ui_click', 'sw_blade', 'sw_fist', 'sw_katana', 'hw_cut', 'hw_fist', 'hm_flesh', 'hm_metal', 'v_male_hurt', 'v_male_atk', 'v_female_hurt', 'draw_blade', 'draw_fist', 'sheathe', 'pick', 'drop', 'bag', 'door', 'coins', 'cast', 'dodge', 'miss', 'g_pistol', 'v_male_die', 'fall', 'heal'];
const ROOMS = { open: { open: 0.2 }, street: { street: 0.5, open: 0.12 }, valley: { valley: 0.6 }, room: { room: 0.5 }, cave: { cave: 0.75 } };
const idle = (f) => (window.requestIdleCallback ? requestIdleCallback(f, { timeout: 900 }) : setTimeout(f, 60));

export class Sound {
  constructor(opt) { this.opt = opt; this.ctx = null; this.cur = null; this.want = null; this.last = {}; this.vi = {}; this.buf = new Map(); this.bl = {}; this.decks = []; this.mem = {}; this.live = 0; this.amb = {}; this.mode = {}; }
  start() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.init(new AC());
    if (this.want) this.play(this.want, this.mode); this.timer = setInterval(() => this.sched(), 45); this.prep(WARM);
  }
  // prepara in anticipo, nei momenti liberi, i suoni che stanno per servire: niente scatti alla prima volta
  prep(l) { this.pq = this.pq || []; for (const k of l) if (BANK[k] && !this.pq.includes(k)) this.pq.push(k); if (!this.ctx || this.pg) return; const go = () => { const k = this.pq.shift(); if (!k) { this.pg = 0; return; } this.pg = 1; for (let i = 0; i < BANK[k].n; i++) this.sample(k, i); idle(go); }; this.pg = 1; idle(go); }
  init(c) {
    // compressore, poi un ginocchio morbido: anche con draghi ed esplosioni insieme il suono non gracchia
    this.ctx = c; const G = (v, d) => { const g = c.createGain(); g.gain.value = v; if (d) g.connect(d); return g; }; const comp = c.createDynamicsCompressor(); comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.18; const lim = c.createWaveShaper(), cv = new Float32Array(4097); for (let i = 0; i < 4097; i++) { const x = ((i - 2048) / 2048) * 2, a = Math.abs(x); cv[i] = a < 0.7 ? x : Math.sign(x) * (0.7 + 0.28 * Math.tanh((a - 0.7) / 0.28)); } lim.curve = cv; lim.connect(c.destination); const mast = G(0.45, lim); comp.connect(mast); this.master = comp; const O = this.opt;
    this.mus = G(O.music, comp); this.sfx = G(O.sfx, comp); this.bed = G((O.amb ?? 0.8) * O.sfx, comp);
    // riverbero della musica
    this.rev = c.createConvolver(); this.rev.buffer = this.ir(2, 2.6, 1, 400); this.rev.connect(G(0.5, comp));
    // stanze per gli effetti: aperto, strada, valle, stanza, caverna
    this.rooms = {}; this.send = G(O.sfx); const R = { open: [1.1, 3.4, 0.5, 900], street: [0.9, 3, 0.8, 200, [0.055, 0.09, 0.14, 0.21]], valley: [2.6, 2.2, 0.5, 2000, [0.24, 0.43, 0.71]], room: [0.42, 2.2, 1, 60, [0.012, 0.021]], cave: [3, 2, 0.45, 500, [0.07, 0.13, 0.2]] }; for (const k in R) { const v = c.createConvolver(), g = G(0, comp); v.buffer = this.ir(...R[k]); this.send.connect(v); v.connect(g); this.rooms[k] = g; } this.room('open');
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), nd = n.getChannelData(0); for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1; this.nb = n;
  }
  // risposta di una stanza: durata, curva, brillantezza, attacco in campioni, echi isolati
  ir(d, p, br, at, ec = []) { const c = this.ctx, n = Math.floor(c.sampleRate * d), b = c.createBuffer(2, n, c.sampleRate); for (let k = 0; k < 2; k++) { const x = b.getChannelData(k); let l = 0; for (let i = 0; i < n; i++) { const w = (Math.random() * 2 - 1) * (1 - i / n) ** p * (i < at ? i / at : 1), q = br * (1 - (i / n) * 0.6); l += (w - l) * q; x[i] = l; } ec.forEach((t, j) => { const s = Math.floor((t + k * 0.006) * c.sampleRate); for (let i = 0; i < 500 && s + i < n; i++) x[s + i] += (Math.random() * 2 - 1) * (1 - i / 500) * 0.9 * 0.72 ** j; }); } return b; }
  room(k) { if (!this.ctx || this.rk === k) return; this.rk = k; const t = this.ctx.currentTime, R = ROOMS[k] || ROOMS.open; for (const q in this.rooms) this.rooms[q].gain.setTargetAtTime(R[q] || 0, t, 0.35); }
  volumes() { if (!this.ctx) return; const t = this.ctx.currentTime, O = this.opt; this.mus.gain.setTargetAtTime(O.music, t, 0.05); this.sfx.gain.setTargetAtTime(O.sfx, t, 0.05); this.send.gain.setTargetAtTime(O.sfx, t, 0.05); this.bed.gain.setTargetAtTime((O.amb ?? 0.8) * O.sfx, t, 0.05); for (const d of this.decks) if (!d.dead) d.mrev.gain.setTargetAtTime(d.vol * 0.45 * O.music, t, 0.05); }

  // --- musica -----------------------------------------------------------------------------------------------
  // o: { war, night }. Lo stesso brano cambia assetto alla battuta seguente; un brano nuovo entra a tempo, i combattimenti subito.
  play(k, o = {}) {
    this.want = k; this.mode = o; if (!this.ctx) return; const c = this.ctx, now = c.currentTime, D = this.deck; if (D && D.k === k) { D.war(o.war); D.night = o.night; return; } if (!TRACKS[k]) return;
    const cut = FIGHT.has(k), was = D && FIGHT.has(D.k); if (D) this.mem[D.k] = [D.step - (D.step % 16), now]; const m = this.mem[k], step = !cut && m && now - m[1] < 600 ? m[0] : 0; let at = now + 0.08; if (D && !cut && !was) { const b = D.bar(); if (b - now < 3) at = Math.max(at, b); }
    this.deck = new Deck(this, k, { step, at, war: o.war, night: o.night, fade: cut ? 0.05 : D ? (was ? 3.4 : 2.2) : 1.5 }); if (D) D.stop(cut ? 0.5 : (at - now) + (was ? 2.6 : 1.8)); if (cut && D) this.deck.drop(at); this.decks = this.decks.filter((q) => !q.dead || q.dead > now); this.decks.push(this.deck); this.cur = k; this.onplay?.(k, TRACKS[k].n);
  }
  sting(k) { if (!this.ctx || this.opt.music <= 0) return; this.sg = this.sg || new Deck(this, null, { fade: 0.02 }); this.sg.sting(k, this.ctx.currentTime + 0.06); }
  sched(until) { if (!this.ctx) return; const now = this.ctx.currentTime, lim = until ?? now + (typeof document !== 'undefined' && document.hidden ? 1.4 : 0.18); for (const d of this.decks) d.sched(lim, until != null ? -1 : now); }

  // --- effetti -------------------------------------------------------------------------------------------------
  sample(k, i) { const id = k + ':' + i; let b = this.buf.get(id); if (!b) { const d = render(k, i); b = this.ctx.createBuffer(1, d.length, BANK[k].rate || 44100); b.copyToChannel(d, 0); if (this.buf.size > 320) for (const q of this.buf.keys()) if (!q.startsWith('bed:')) { this.buf.delete(q); break; } } else this.buf.delete(id); this.buf.set(id, b); return b; }
  // o: v volume, r altezza, wall suono dietro un muro, at ritardo in secondi, gap silenzio minimo tra due uguali
  fx(k, dx = 0, dy = 0, o = {}) { const l = layers(k); let ok = 0; for (const q of l) ok = this.one(q, dx, dy, o) || ok; return ok; }
  one(k, dx, dy, o) {
    const c = this.ctx; if (!c || c.state === 'closed' || (c.state !== 'running' && !this.off) || this.opt.sfx <= 0) return 0; const B = BANK[k], far = FAR[k] || 1, now = this.off ? c.currentTime * 1000 : performance.now(), d = Math.hypot(dx, dy); if (d > 22 * Math.min(2, far)) return 0; if (now - (this.last[k] || -1e9) < (o.gap ?? 38)) return 0; this.last[k] = now; if (this.live > 42 && d > 3) return 0;
    let i = o.i ?? Math.floor(Math.random() * B.n); if (o.i === undefined && B.n > 1 && i === this.vi[k]) i = (i + 1) % B.n; this.vi[k] = i; const s = c.createBufferSource(), g = c.createGain(), p = c.createStereoPanner(), t = c.currentTime + (o.at || 0); s.buffer = this.sample(k, i); s.playbackRate.value = (o.r || 1) * (B.w < 0.3 ? 1 : 0.95 + Math.random() * 0.1);
    g.gain.value = ((o.v ?? 1) * (o.wall ? 0.5 : 1)) / (1 + (d / (4.6 * far)) ** 1.7); p.pan.value = Math.max(-0.85, Math.min(0.85, (dx - dy) / 15)); const cut = Math.min(o.wall ? 780 : 20000, 21000 * Math.exp(-d / (9 * far))); let n = s; if (cut < 15000) { const f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = Math.max(400, cut); f.Q.value = 0.5; n.connect(f); n = f; } if (o.radio) { const f = c.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1650; f.Q.value = 1.1; n.connect(f); n = f; g.gain.value *= 1.7; } n.connect(g); g.connect(p); p.connect(this.sfx);
    const w = B.w * (0.5 + Math.min(1.3, d / 8)); if (w > 0.2) { const q = c.createGain(); q.gain.value = w * 0.55; p.connect(q); q.connect(this.send); } this.live++; s.onended = () => { this.live--; }; s.start(t); return 1;
  }
  // voce di una creatura: state idle, alert, atk, hurt, die
  voice(v, state, dx, dy, o = {}) { if (!hasVoice(v)) return 0; return this.fx(`v_${v}_${state}`, dx, dy, { gap: 120, ...o }); }

  // parlato: una sillaba per vocale, con l'altezza propria di ciascuno e l'intonazione della frase. o: { b, id }
  speak(o, x, dx, dy, q = {}) {
    if (!this.ctx || this.opt.voices === false) return 0; const now = performance.now(), d = Math.hypot(dx, dy); if (d > 13) return 0; this.spk = (this.spk || []).filter((t) => now - t < 1100); if (this.spk.length > 2 && d > 3) return 0; this.spk.push(now);
    const L = x.toLowerCase(), f = o.b.f ? 'sy_f' : 'sy_m', id = o.id || 1, own = (0.87 + ((id * 13) % 27) / 100) / (o.b.s || 1) ** 0.4, ask = x.includes('?'), hot = x.includes('!'), M = q.max || 12; let t = q.at || 0, n = 0;
    for (let i = 0; i < L.length && n < M; i++) { const c = L[i], v = VOW[c]; if (c === ' ') t += 0.028; else if ('.,;:!?…'.includes(c)) t += 0.17; if (v === undefined || VOW[L[i + 1]] !== undefined) continue; const end = i > L.length * 0.7 || n > M - 4, p = own * (1 + 0.075 * Math.sin(n * 2.1 + id) + (ask && end ? 0.16 : end ? -0.07 : 0.02) + (hot ? 0.08 : 0)); this.one(f, dx, dy, { i: v + ('sfzcgvrlmn'.includes(L[i - 1] || ' ') ? 5 : 0), r: p, v: (q.v ?? 1) * (0.72 + Math.random() * 0.3) * (d < 1 ? 0.8 : 1), at: t, gap: -1, wall: q.wall, radio: q.radio }); t += 0.1 + Math.random() * 0.035; n++; } return n;
  }

  // --- motore del mezzo che si guida: due oscillatori, aria e gomme. k: m moto, c auto, h propulsori, b barca, null spento
  engine(k, v = 0, acc = 0, dead = false) {
    const c = this.ctx; let E = this.eng; if (!c || c.state !== 'running') return; const t = c.currentTime; if (!k) { if (E) { E.g.gain.setTargetAtTime(0, t, 0.09); E.n.forEach((s) => s.stop(t + 0.8)); this.eng = null; } return; }
    if (E && E.k !== k) { this.engine(null); E = null; } const P = { m: [62, 210, 5, 1500, 0.05], c: [38, 104, 5, 760, 0.075], h: [92, 250, 1, 1900, 0.05], b: [44, 118, 3, 900, 0.065] }[k];
    if (!E) { const g = c.createGain(), f = c.createBiquadFilter(), a = c.createOscillator(), b = c.createOscillator(), l = c.createOscillator(), lg = c.createGain(), w = c.createBufferSource(), wf = c.createBiquadFilter(), wg = c.createGain(), bg = c.createGain(); a.type = k === 'h' ? 'triangle' : 'sawtooth'; b.type = k === 'h' ? 'sine' : 'square'; bg.gain.value = k === 'h' ? 0.9 : 0.45; l.type = 'sine'; l.frequency.value = k === 'h' ? 6 : 17; lg.gain.value = 0; l.connect(lg); lg.connect(a.frequency); f.type = 'lowpass'; f.Q.value = k === 'c' ? 1.2 : 2.4; a.connect(f); b.connect(bg); bg.connect(f); f.connect(g); w.buffer = this.nb; w.loop = true; wf.type = 'bandpass'; wf.Q.value = 0.6; wg.gain.value = 0; w.connect(wf); wf.connect(wg); wg.connect(this.sfx); g.gain.value = 0; g.connect(this.sfx); for (const s of [a, b, l, w]) s.start(t); E = this.eng = { k, g, f, a, b, lg, wf, wg, n: [a, b, l, w], t: 0 }; }
    if (t - E.t < 0.045) return; E.t = t; const u = Math.min(1.1, v / 16), n = P[2], q = u * n, gear = Math.min(n - 1, Math.floor(q)), r = n === 1 ? u : (0.34 + 0.12 * gear / n) + (q - gear) * (0.62 - 0.06 * gear), push = Math.max(0, Math.min(1, acc / 14)), hz = P[0] + (P[1] - P[0]) * Math.max(u > 0.02 ? r : 0, 0), vol = dead ? P[4] * 0.25 : P[4] * (0.5 + 0.4 * r + 0.5 * push);
    E.a.frequency.setTargetAtTime(hz, t, 0.05); E.b.frequency.setTargetAtTime(hz * (k === 'h' ? 2.01 : 0.5), t, 0.05); E.lg.gain.setTargetAtTime(u < 0.03 ? hz * 0.035 : hz * 0.008, t, 0.1); E.f.frequency.setTargetAtTime(220 + P[3] * (0.25 + 0.75 * r) * (0.75 + 0.6 * push), t, 0.06); E.g.gain.setTargetAtTime(vol, t, 0.07); E.wf.frequency.setTargetAtTime(k === 'b' ? 620 + 900 * u : 380 + 1500 * u, t, 0.1); E.wg.gain.setTargetAtTime((k === 'b' ? 0.1 : 0.05) * u * u, t, 0.12);
  }
  // --- sottofondi continui: { nome: volume }. Chi non c'è più sfuma
  beds(want) {
    if (!this.ctx) return; const t = this.ctx.currentTime; for (const k in this.bl) if (!want[k]) { const l = this.bl[k]; if (l.v) { l.v = 0; l.g?.gain.setTargetAtTime(0, t, 0.9); l.end = t + 6; } else if (l.end && t > l.end) { l.src?.forEach((s) => s.stop()); l.g?.disconnect(); delete this.bl[k]; } }
    for (const k in want) { if (!BEDS[k]) continue; let l = this.bl[k]; if (!l) { l = this.bl[k] = { v: 0 }; idle(() => this.mkbed(k, l)); } l.end = 0; if (Math.abs(l.v - want[k]) > 0.015) { l.v = want[k]; l.g?.gain.setTargetAtTime(l.v, t, 0.9); } }
  }
  mkbed(k, l) { const c = this.ctx, id = 'bed:' + k; let b = this.buf.get(id); if (!b) { const r = renderBed(k); b = c.createBuffer(1, r.d.length, r.rate); b.copyToChannel(r.d, 0); this.buf.set(id, b); } l.g = c.createGain(); l.g.gain.value = 0; l.g.connect(this.bed); l.src = [-0.7, 0.7].map((q, i) => { const s = c.createBufferSource(), p = c.createStereoPanner(); s.buffer = b; s.loop = true; p.pan.value = q; s.connect(p); p.connect(l.g); s.start(c.currentTime, (i * b.duration) / 2.3); return s; }); l.g.gain.setTargetAtTime(l.v, c.currentTime, 0.9); }
  // suoni sparsi dell'ambiente, a distanza e direzione casuali
  scatter(list, now, rate = 1) { if (!this.ctx || !list.length || (this.opt.amb ?? 0.8) <= 0 || now < (this.scT || 0)) return; const first = !this.scT; this.scT = now + (2200 + Math.random() * 5200) / rate; if (first) return; let w = list.reduce((a, q) => a + q[1], 0) * Math.random(); for (const [k, q] of list) if ((w -= q) <= 0) { const a = Math.random() * 6.28, d = 5 + Math.random() * 8; this.fx('a_' + k, Math.cos(a) * d, Math.sin(a) * d, { v: 1.5 * (this.opt.amb ?? 0.8) }); return; } }
  quiet() { this.beds({}); this.engine(null); }
}
