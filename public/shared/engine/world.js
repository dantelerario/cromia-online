// Nucleo del mondo: entità, settori, visibilità, inventario, movimento, sessioni e salvataggi.
// Lo stesso codice gira sul server Node e nel browser in modalità solo.
import {
  MAP_W,
  MAP_H,
  DX,
  DY,
  VIEW,
  SECTOR,
  WALK_MS,
  RUN_MS,
  MWALK_MS,
  MRUN_MS,
  STAT_CAP,
  STAT_MAX,
  SKILL_CAP,
  PACK_MAX,
  DAY_MS,
  LAYERS,
  VERSION,
  dist,
  cheb,
  clamp,
  rnd,
  chance,
  pick,
} from '../const.js';
import { ITEMS, itemName, itemHue, itemWeight, stackKey } from '../items.js';
import { SKILLS, SKILL_IDS, skillTitle, repTitle } from '../skills.js';
import { SPELLS } from '../spells.js';
import { MOBS } from '../mobs.js';
import { genWorld, CITIES, HOUSE_TYPES, MAP_VER } from '../map.js';
import { PROFS, profOf } from '../professions.js';
import { tune } from '../balance.js';
import installCombat from './combat.js';
import installMagic from './magic.js';
import installAI from './ai.js';
import installActions from './actions.js';
import installNpc from './npc.js';
import installHousing from './housing.js';
import installCommands from './commands.js';
import installZones from './zones.js';
import installBrain from './brain.js';
import installCitizens from './citizens.js';
import installContracts from './contracts.js';
import installParty from './party.js';
import installStory from './story.js';
import installEvents from './events.js';
import installVehicles, { veh } from './vehicles.js';
import installMoves from './moves.js';
import installSea from './sea.js';
import installTrades from './trades.js';
import installSocial from './social.js';
import installWild from './wild.js';
import installClassic from './classic.js';
import installSwarm from './swarm.js';
import installGigs from './gigs.js';
import installGuide from './guide.js';
import installTour from './tour.js';
import installMigrate from './migrate.js';
import installContacts from './contacts.js';
import installTurf from './turf.js';
import installArena from './arena.js';
import installMarket from './market.js';
import installOps from './ops.js';
import installAfter from './after.js';
import installScavenge from './scavenge.js';
import installMurder from './murder.js';
import installThieves from './thieves.js';
import installHunters from './hunters.js';

const SW = Math.ceil(MAP_W / SECTOR),
  SH = Math.ceil(MAP_H / SECTOR);
const key = (x, y) => y * MAP_W + x;

// Ritmo del combattimento: punti l'ora a ogni livello di abilità, contro un avversario alla pari.
// Da 45 si arriva a 70 in circa un'ora di combattimento continuo, a 90 in circa cinque, a 100 in circa quindici.
const PACE = [
  [0, 180],
  [30, 75],
  [40, 48],
  [50, 36],
  [60, 27],
  [70, 16],
  [80, 5.5],
  [90, 1.9],
  [95, 1],
  [100, 0.55],
  [120, 0.3],
];
export function pace(v) {
  let i = 1;
  while (i < PACE.length - 1 && v > PACE[i][0]) i++;
  const [a, x] = PACE[i - 1],
    [b, y] = PACE[i];
  return x * (y / x) ** clamp((v - a) / (b - a), 0, 1);
}
// arma di partenza di chi non combatte per mestiere. Lo stiletto resta nello zaino: per borseggiare servono le mani libere
const MILD = {
  tecnico: ['maul', 'maces'],
  synther: ['knuckles', 'maces'],
  dronista: ['qstaff', 'maces'],
  ombra: ['kryss', 'fencing'],
};
export const DEFAULTS = {
  skillGain: 1,
  statGain: 1.5,
  loot: 1,
  decayMin: 10,
  lingerSec: 60,
  statLoss: true,
  murderLimit: 5,
  housePrice: 1,
  houseDecayDays: 14,
  maxCharsPerAccount: 5,
  admins: [],
  motd: 'Benvenuto a Cromia. Occhio ai vicoli.',
  startCredits: 1000,
  zone: 'Europe/Rome', // fuso in cui si leggono assedi, tornei, stagioni
  siege: [21, 23],
};

export class World {
  // Lavori del ciclo lento, uno ogni 5 secondi: ogni modulo registra i suoi e girano in quest'ordine.
  static slow = [
    ['nascite', (w) => w.spawnTick()],
    ['decadimento', (w) => w.decayTick()],
    ['case', (w) => w.houseTick()],
  ];
  static everySlow(name, fn) {
    World.slow.push([name, fn]);
  }
  constructor(cfg = {}) {
    this.cfg = { ...DEFAULTS, ...cfg };
    this.bal = tune(cfg.balance);
    this.map = cfg.map || genWorld();
    this.items = new Map();
    this.mobs = new Map();
    this.players = new Map();
    this.guilds = new Map();
    this.houses = new Map();
    this.bounties = {};
    this.kits = Object.create(null); // dotazioni iniziali già date, per account
    this.serial = 1000;
    this.sessions = new Set();
    this.limbo = new Map();
    this.timers = [];
    this.timerSeq = 0;
    this.now = Date.now();
    this.epoch = this.now;
    this.iSec = Array.from({ length: SW * SH }, () => new Set());
    this.mSec = Array.from({ length: SW * SH }, () => new Set());
    this.blkTiles = new Map();
    this.active = new Set();
    this.nextActive = 0;
    this.nextSlow = 0;
    this.fields = new Map();
    this.harvest = new Map();
    this.rain = false;
    this.initScavenge();
    this.initSpawns();
    this.initNpcs();
    this.initDoors();
    this.initStory();
    this.initVehicles();
    this.initSocial();
    this.initWild();
    this.initSwarms();
    this.initTurf();
    this.initArena();
    this.initMarket();
    this.festTick(true);
    this.after(60000, () => this.weather());
  }

  // --- Timer --------------------------------------------------------------------------------------
  after(ms, fn) {
    const h = this.timers,
      e = { t: this.now + ms, s: this.timerSeq++, fn, dead: false };
    let i = h.push(e) - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (h[p].t < e.t || (h[p].t === e.t && h[p].s < e.s)) break;
      h[i] = h[p];
      i = p;
    }
    h[i] = e;
    return e;
  }
  runTimers() {
    const h = this.timers;
    while (h.length && h[0].t <= this.now) {
      const top = h[0],
        last = h.pop();
      if (h.length) {
        let i = 0;
        const n = h.length;
        for (;;) {
          let c = i * 2 + 1;
          if (c >= n) break;
          if (c + 1 < n && (h[c + 1].t < h[c].t || (h[c + 1].t === h[c].t && h[c + 1].s < h[c].s))) c++;
          if (last.t < h[c].t || (last.t === h[c].t && last.s < h[c].s)) break;
          h[i] = h[c];
          i = c;
        }
        h[i] = last;
      }
      if (!top.dead) {
        try {
          top.fn();
        } catch (err) {
          this.error('timer', err);
        }
      }
    }
  }
  // lo stesso errore si scrive al massimo una volta al minuto, con il conto delle ripetizioni
  error(where, err) {
    const k = `${where}: ${err?.message}`,
      E = (this.errs = this.errs || new Map()),
      q = E.get(k);
    if (q && this.now - q.t < 60000) {
      q.n++;
      return;
    }
    if (E.size > 200) E.clear();
    E.set(k, { t: this.now, n: 0 });
    console.error(`[mondo:${where}]${q?.n ? ` (ripetuto altre ${q.n} volte)` : ''}`, err);
  }
  // un guasto resta chiuso nel sistema che lo ha avuto
  safe(where, fn) {
    try {
      return fn();
    } catch (err) {
      this.error(where, err);
    }
  }

  weather() {
    this.rain = !this.rain && this.ev?.k !== 'sky' && chance(0.6);
    this.cast({ t: 'weather', rain: this.rain });
    this.after(rnd(120, 420) * 1000, () => this.weather());
  }
  // 0 = notte fonda, 1 = pieno giorno (sempre filtrato dallo smog)
  daylight() {
    const p = ((this.now - this.epoch) % DAY_MS) / DAY_MS;
    return clamp(0.5 - 0.5 * Math.cos(p * Math.PI * 2 + Math.PI * 1.2), 0, 1);
  }

  // --- Ciclo principale -----------------------------------------------------------------------------
  tick(now = Date.now()) {
    this.now = now;
    this.runTimers();
    if (now >= this.nextActive) {
      this.nextActive = now + 1000;
      this.safe('zone attive', () => this.refreshActive());
    }
    for (const id of this.active) {
      const m = this.mobs.get(id);
      if (!m || m.gone) {
        this.active.delete(id);
        continue;
      }
      try {
        this.think(m);
      } catch (err) {
        this.error('ia', err);
      }
    }
    for (const s of this.sessions)
      if (s.mob) {
        try {
          this.playerTick(s.mob, s);
        } catch (err) {
          this.error('giocatore', err);
        }
      }
    if (now >= this.nextSlow) {
      this.nextSlow = now + 5000;
      this.slowTick();
    }
    for (const s of this.sessions) this.safe('invio', () => this.flush(s));
  }
  refreshActive() {
    const act = new Set();
    for (const s of this.sessions) {
      if (!s.mob) continue;
      this.wakeAt(s.mob.x, s.mob.y);
      const sx = Math.floor(s.mob.x / SECTOR),
        sy = Math.floor(s.mob.y / SECTOR);
      for (let y = Math.max(0, sy - 2); y <= Math.min(SH - 1, sy + 2); y++)
        for (let x = Math.max(0, sx - 2); x <= Math.min(SW - 1, sx + 2); x++)
          for (const id of this.mSec[y * SW + x]) {
            const m = this.mobs.get(id);
            if (m && !m.pl) act.add(id);
          }
    }
    for (const id of act)
      if (!this.active.has(id)) {
        const m = this.mobs.get(id);
        if (m.sleep && this.now - m.sleep > 60000) {
          m.hits = m.maxHits;
          m.mana = m.maxMana;
          m.stam = m.maxStam;
        }
        m.sleep = 0;
      }
    for (const id of this.active)
      if (!act.has(id)) {
        const m = this.mobs.get(id);
        if (m) {
          m.sleep = this.now;
          if (!m.owner) m.combatant = 0;
        }
      }
    this.active = act;
  }
  slowTick() {
    for (const [name, fn] of World.slow) this.safe(name, () => fn(this));
  }
  decayTick() {
    if (!this.decays) this.decays = new Set();
    for (const id of this.decays) {
      const it = this.items.get(id);
      if (!it || !it.decay) {
        this.decays.delete(id);
        continue;
      }
      if (this.now < it.decay) continue;
      // prima fuori dall'elenco: un oggetto difettoso non deve tornare a ogni giro né fermare gli altri
      this.decays.delete(id);
      this.safe(`decadimento di ${it.t}`, () => {
        if (it.t === 'corpse')
          for (const c of [...it.items]) {
            const o = this.items.get(c);
            if (o && it.player) this.ground(o, it.x, it.y);
          }
        this.del(it);
      });
    }
  }

  // --- Settori -----------------------------------------------------------------------------------------
  secOf(x, y) {
    return Math.floor(y / SECTOR) * SW + Math.floor(x / SECTOR);
  }
  *mobsNear(x, y, r) {
    const x0 = Math.max(0, Math.floor((x - r) / SECTOR)),
      x1 = Math.min(SW - 1, Math.floor((x + r) / SECTOR)),
      y0 = Math.max(0, Math.floor((y - r) / SECTOR)),
      y1 = Math.min(SH - 1, Math.floor((y + r) / SECTOR));
    for (let sy = y0; sy <= y1; sy++)
      for (let sx = x0; sx <= x1; sx++)
        for (const id of this.mSec[sy * SW + sx]) {
          const m = this.mobs.get(id);
          if (m && Math.abs(m.x - x) <= r && Math.abs(m.y - y) <= r) yield m;
        }
  }
  *itemsNear(x, y, r) {
    const x0 = Math.max(0, Math.floor((x - r) / SECTOR)),
      x1 = Math.min(SW - 1, Math.floor((x + r) / SECTOR)),
      y0 = Math.max(0, Math.floor((y - r) / SECTOR)),
      y1 = Math.min(SH - 1, Math.floor((y + r) / SECTOR));
    for (let sy = y0; sy <= y1; sy++)
      for (let sx = x0; sx <= x1; sx++)
        for (const id of this.iSec[sy * SW + sx]) {
          const m = this.items.get(id);
          if (m && Math.abs(m.x - x) <= r && Math.abs(m.y - y) <= r) yield m;
        }
  }
  nearItem(m, tpls, r = 2) {
    for (const it of this.itemsNear(m.x, m.y, r)) if (tpls.includes(it.t)) return it;
    return null;
  }
  isNear(m, k) {
    if (this.map.near(m.x, m.y, k, 2)) return true;
    return !!this.nearItem(
      m,
      k === 'forge' ? ['forgeitem'] : k === 'anvil' ? ['anvilitem'] : k === 'heat' ? ['forgeitem', 'campfire'] : [],
    );
  }

  // --- Rete ----------------------------------------------------------------------------------------------
  connect(send, info = {}) {
    const s = {
      send,
      q: [],
      mob: null,
      acct: null,
      known: new Set(),
      open: new Map(),
      gumps: new Map(),
      tgt: null,
      gid: 0,
      info,
      ...info,
    };
    this.sessions.add(s);
    return s;
  }
  disconnect(s) {
    if (!this.sessions.has(s)) return;
    this.sessions.delete(s);
    if (s.mob) this.logout(s);
  }
  out(s, msg) {
    s.q.push(msg);
    if (s.q.length > 4000) s.q.splice(0, 2000);
  }
  flush(s) {
    const m = s.mob;
    if (m) {
      if (m.dSt) {
        m.dSt = false;
        s.q.push(this.statPkt(m));
      }
      if (s.dSk && s.dSk.size) {
        const k = {};
        for (const id of s.dSk) k[id] = this.skPkt(m, id);
        s.dSk.clear();
        s.q.push({ t: 'sk', k });
      }
    }
    if (s.q.length) {
      const q = s.q;
      s.q = [];
      s.send(q);
    }
  }
  sess(m) {
    return m && m.s && this.sessions.has(m.s) ? m.s : null;
  }
  sys(m, text, c) {
    const s = this.sess(m);
    if (s) this.out(s, { t: 'sys', x: text, c });
  }
  over(m, text, c, who) {
    const s = this.sess(who || m);
    if (s) this.out(s, { t: 'say', id: m.id, x: text, k: 'over', c });
  }
  cast(msg) {
    for (const s of this.sessions) if (s.mob) this.out(s, msg);
  }
  near(x, y, msg, r = VIEW, except) {
    for (const s of this.sessions) if (s.mob && s !== except && cheb(s.mob.x, s.mob.y, x, y) <= r) this.out(s, msg);
  }
  snd(o, k, r = 14) {
    this.near(o.x, o.y, { t: 'snd', k, x: o.x, y: o.y }, r);
  }
  endMed(m) {
    if (m.med) {
      m.med = 0;
      this.mobChanged(m);
    }
  }
  anim(m, a, ms, w) {
    this.near(m.x, m.y, { t: 'an', id: m.id, a, ms, w: w || undefined });
  }
  fx(k, o) {
    this.near(o.x, o.y, { t: 'fx', k, ...o });
  }
  // Finestre dinamiche definite dal server, come i gump di UO
  gump(m, spec, cb) {
    const s = this.sess(m);
    if (!s) return;
    if (spec.key) for (const [i, g] of s.gumps) if (g.key === spec.key) s.gumps.delete(i);
    const id = ++s.gid;
    s.gumps.set(id, { cb, key: spec.key });
    if (s.gumps.size > 30) s.gumps.delete(s.gumps.keys().next().value);
    this.out(s, { t: 'gump', id, ...spec });
  }
  target(m, opt, cb) {
    const s = this.sess(m);
    if (!s) return;
    const id = ++s.gid;
    s.tgt = { id, cb, opt };
    this.out(s, { t: 'tgt', id, ...opt });
  }

  // --- Creazione di entità --------------------------------------------------------------------------------
  id() {
    return ++this.serial;
  }
  item(t, o = {}) {
    const T = ITEMS[t];
    if (!T) throw new Error('oggetto sconosciuto ' + t);
    const it = { t, n: 1, c: 0, x: 0, y: 0, ...o };
    it.id = o.id || this.id();
    if (T.cont) it.items = it.items || [];
    if (T.hp && it.hp == null) {
      it.mhp = T.hp;
      it.hp = T.hp;
    }
    if (T.uses && it.uses == null) it.uses = T.uses;
    if (t === 'deck' && it.sp == null) it.sp = [];
    this.items.set(it.id, it);
    return it;
  }
  get(id) {
    return this.items.get(id);
  }

  // --- Contenitori ---------------------------------------------------------------------------------------------
  bearer(id) {
    return this.mobs.get(id) || this.players.get(id) || this.limbo.get(id) || null;
  }
  root(it) {
    let g = 0;
    while (it && it.c && g++ < 20) {
      const p = this.items.get(it.c);
      if (p) {
        it = p;
        continue;
      }
      return this.bearer(it.c);
    }
    return it;
  }
  inBank(it) {
    let g = 0;
    while (it && it.c && g++ < 20) {
      if (it.t === 'bankbox') return true;
      it = this.items.get(it.c);
    }
    return !!it && it.t === 'bankbox';
  }
  pack(m) {
    return m.equip.pack ? this.items.get(m.equip.pack) : null;
  }
  detach(it) {
    if (it.c) {
      const p = this.items.get(it.c);
      if (p) {
        const i = p.items.indexOf(it.id);
        if (i >= 0) p.items.splice(i, 1);
        this.contMsg(p, { t: 'ir', id: it.id });
        this.dirtyOwner(p);
      } else {
        const m = this.bearer(it.c);
        if (m) {
          for (const l in m.equip) if (m.equip[l] === it.id) delete m.equip[l];
          if (it.dexPen) it.dexPen = 0;
          this.lookChanged(m);
        }
      }
      it.c = 0;
    } else if (it.gnd) {
      it.gnd = 0;
      this.iSec[this.secOf(it.x, it.y)].delete(it.id);
      this.unblock(it);
      for (const s of this.sessions) if (s.known.delete(it.id)) this.out(s, { t: 'rm', id: it.id });
    }
    it.decay = 0;
  }
  blockKind(it) {
    return ITEMS[it.t].blk && !(it.t === 'door' && it.o);
  }
  block(it) {
    if (this.blockKind(it)) {
      const k = key(it.x, it.y);
      this.blkTiles.set(k, (this.blkTiles.get(k) || 0) + 1);
      it.bk = 1;
    }
  }
  unblock(it) {
    if (it.bk) {
      const k = key(it.x, it.y),
        n = (this.blkTiles.get(k) || 1) - 1;
      if (n > 0) this.blkTiles.set(k, n);
      else this.blkTiles.delete(k);
      it.bk = 0;
    }
  }
  ground(it, x, y) {
    this.detach(it);
    it.c = 0;
    it.x = x;
    it.y = y;
    it.gnd = 1;
    // impila con un mucchio uguale già a terra
    if (ITEMS[it.t].st)
      for (const id of this.iSec[this.secOf(x, y)]) {
        const o = this.items.get(id);
        if (o && o.x === x && o.y === y && o !== it && !o.lock && stackKey(o) === stackKey(it) && o.n + it.n <= 60000) {
          o.n += it.n;
          this.items.delete(it.id);
          it.gnd = 0;
          this.itemChanged(o);
          return o;
        }
      }
    this.iSec[this.secOf(x, y)].add(it.id);
    this.block(it);
    if (!it.lock && !it.nd && !ITEMS[it.t].nd && !this.map.houseAt(x, y)) {
      it.decay = this.now + this.cfg.decayMin * 60000;
      if (!this.decays) this.decays = new Set();
      this.decays.add(it.id);
    }
    const p = this.itemPkt(it);
    for (const s of this.sessions)
      if (s.mob && cheb(s.mob.x, s.mob.y, x, y) <= VIEW) {
        s.known.add(it.id);
        this.out(s, p);
      }
    return it;
  }
  putIn(it, cont, px, py, noStack) {
    if (it === cont) return it;
    if (ITEMS[it.t].st && !noStack)
      for (const id of cont.items) {
        const o = this.items.get(id);
        if (o && o !== it && !o.pr && stackKey(o) === stackKey(it) && o.n + it.n <= 60000) {
          this.detach(it);
          o.n += it.n;
          this.items.delete(it.id);
          this.itemChanged(o);
          return o;
        }
      }
    this.detach(it);
    it.c = cont.id;
    if (px == null) [px, py] = this.freeSpot(cont);
    it.px = clamp(+px || 0, 0, 100);
    it.py = clamp(+py || 0, 0, 100);
    cont.items.push(it.id);
    this.contMsg(cont, { t: 'ci', c: cont.id, it: this.itemPkt(it) });
    this.dirtyOwner(cont);
    return it;
  }
  // posto libero nel contenitore: il migliore fra alcuni a caso, per non coprire gli altri oggetti
  freeSpot(cont) {
    let b = [50, 50],
      bd = -1;
    for (let k = 0; k < 10; k++) {
      const x = rnd(3, 84),
        y = rnd(3, 80);
      let d = 1e4;
      for (const id of cont.items) {
        const o = this.items.get(id);
        if (o) d = Math.min(d, (o.px - x) ** 2 + (o.py - y) ** 2);
      }
      if (d > bd) {
        bd = d;
        b = [x, y];
      }
      if (d > 500) break;
    }
    return b;
  }
  contMsg(cont, msg) {
    for (const s of this.sessions) if (s.open.has(cont.id)) this.out(s, msg);
  }
  dirtyOwner(it) {
    const r = this.root(it);
    if (r && r.pl) r.dSt = true;
  }
  itemChanged(it) {
    if (it.n <= 0) return this.del(it);
    if (it.c) {
      const p = this.items.get(it.c);
      if (p) {
        this.contMsg(p, { t: 'ci', c: p.id, it: this.itemPkt(it) });
        this.dirtyOwner(p);
      } else {
        const m = this.mobs.get(it.c);
        if (m) this.lookChanged(m);
      }
    } else if (it.gnd) {
      const p = this.itemPkt(it);
      for (const s of this.sessions) if (s.known.has(it.id)) this.out(s, p);
    }
  }
  del(it) {
    if (!it || !this.items.has(it.id)) return;
    if (it.items) for (const c of [...it.items]) this.del(this.items.get(c));
    this.detach(it);
    this.items.delete(it.id);
  }
  *deep(cont) {
    for (const id of cont.items) {
      const it = this.items.get(id);
      if (!it) continue;
      yield it;
      if (it.items) yield* this.deep(it);
    }
  }
  count(m, t, metal) {
    const p = this.pack(m);
    let n = 0;
    if (p) for (const it of this.deep(p)) if (it.t === t && (metal == null || (it.m || 0) === metal)) n += it.n;
    return n;
  }
  find(m, t, fn) {
    const p = this.pack(m);
    if (p) for (const it of this.deep(p)) if (it.t === t && (!fn || fn(it))) return it;
    return null;
  }
  consumeFrom(cont, t, n, metal) {
    let have = 0;
    const l = [];
    for (const it of this.deep(cont))
      if (it.t === t && (metal == null || (it.m || 0) === metal)) {
        l.push(it);
        have += it.n;
        if (have >= n) break;
      }
    if (have < n) return false;
    for (const it of l) {
      const k = Math.min(n, it.n);
      it.n -= k;
      n -= k;
      this.itemChanged(it);
      if (!n) break;
    }
    return true;
  }
  consume(m, t, n = 1, metal) {
    const p = this.pack(m);
    return p ? this.consumeFrom(p, t, n, metal) : false;
  }
  use1(it) {
    it.n--;
    this.itemChanged(it);
  }
  give(m, t, n = 1, o = {}) {
    const it = this.item(t, { n, ...o }),
      p = this.pack(m);
    if (p && (p.items.length < PACK_MAX || ITEMS[t].st)) return this.putIn(it, p);
    return this.ground(it, m.x, m.y);
  }
  giveItem(m, it) {
    const p = this.pack(m);
    return p && p.items.length < PACK_MAX ? this.putIn(it, p) : this.ground(it, m.x, m.y);
  }
  // Pagamenti: prima lo zaino, poi la banca (come i mercanti di UO per cifre alte)
  credits(m) {
    return this.count(m, 'credit');
  }
  bankCredits(m) {
    const b = this.items.get(m.bank);
    let n = 0;
    if (b)
      for (const it of this.deep(b))
        if (it.t === 'credit') n += it.n;
        else if (it.t === 'check') n += it.val;
    return n;
  }
  pay(m, n, bankOk = true) {
    if (n <= 0) return true;
    if (this.consume(m, 'credit', n)) return true;
    if (!bankOk) return false;
    const b = this.items.get(m.bank);
    if (!b) return false;
    if (this.consumeFrom(b, 'credit', n)) return true;
    let tot = 0;
    const ch = [];
    for (const it of this.deep(b))
      if (it.t === 'check') {
        ch.push(it);
        tot += it.val;
      }
    const cash = this.bankCredits(m) - tot;
    if (cash + tot < n) return false;
    if (cash) this.consumeFrom(b, 'credit', Math.min(cash, n));
    n -= Math.min(cash, n);
    for (const it of ch) {
      const k = Math.min(n, it.val);
      it.val -= k;
      n -= k;
      if (it.val <= 0) this.del(it);
      else this.itemChanged(it);
      if (!n) break;
    }
    return true;
  }
  payout(m, n) {
    while (n > 0) {
      const k = Math.min(n, 60000);
      this.give(m, 'credit', k);
      n -= k;
    }
  }

  // --- Equipaggiamento --------------------------------------------------------------------------------------------
  eq(m, l) {
    return m.equip[l] ? this.items.get(m.equip[l]) : null;
  }
  weapon(m) {
    const r = this.eq(m, 'rh'),
      l = this.eq(m, 'lh');
    return r && ITEMS[r.t].wp ? r : l && ITEMS[l.t].wp ? l : null;
  }
  shield(m) {
    const l = this.eq(m, 'lh');
    return l && ITEMS[l.t].shield ? l : null;
  }
  equip(m, it, quiet) {
    const T = ITEMS[it.t],
      l = T.ly;
    if (!l || l === 'pack') return false;
    const need = T.wp?.str || T.ar?.str || 0;
    if (m.pl && this.stat(m, 'str') < need) {
      this.sys(m, 'Non sei abbastanza forte per usarlo.');
      return false;
    }
    const clash = [l];
    if (T.two) clash.push('rh');
    if (l === 'rh') {
      const o = this.eq(m, 'lh');
      if (o && ITEMS[o.t].two) clash.push('lh');
    }
    for (const c of clash) {
      const o = this.eq(m, c);
      if (o && o !== it) {
        if (quiet) return false;
        this.giveItem(m, o);
      }
    }
    this.detach(it);
    it.c = m.id;
    m.equip[l] = it.id;
    if (T.wp) m.nextSwing = Math.max(m.nextSwing || 0, this.now + 500);
    this.lookChanged(m);
    return true;
  }
  lookChanged(m) {
    m.dSt = true;
    m.arCache = null;
    if (this.mobs.has(m.id)) this.mobChanged(m);
  }

  // --- Caratteristiche ------------------------------------------------------------------------------------------------
  stat(m, k) {
    let v = m[k];
    if (m.mods) for (const q of m.mods) if (q.k === k) v += q.v;
    if (k === 'dex' && m.pl) v += this.dexPenalty(m);
    return Math.max(1, v);
  }
  dexPenalty(m) {
    let d = 0;
    for (const l in m.equip) {
      const it = this.items.get(m.equip[l]);
      const a = it && ITEMS[it.t].ar;
      if (a) d += a.dex;
    }
    return d;
  }
  addMod(m, tag, k, v, ms) {
    m.mods = (m.mods || []).filter((q) => !(q.tag === tag && q.k === k));
    const q = { tag, k, v, until: this.now + ms };
    m.mods.push(q);
    this.recalc(m);
    this.after(ms + 20, () => {
      if (m.mods && m.mods.includes(q)) {
        m.mods = m.mods.filter((z) => z !== q);
        this.recalc(m);
      }
    });
  }
  recalc(m) {
    if (m.pl) {
      m.maxHits = this.stat(m, 'str');
      m.maxStam = this.stat(m, 'dex');
      m.maxMana = this.stat(m, 'int');
    }
    m.hits = Math.min(m.hits, m.maxHits);
    m.stam = Math.min(m.stam, m.maxStam);
    m.mana = Math.min(m.mana, m.maxMana);
    m.dSt = true;
  }
  skill(m, k) {
    return m.skills[k] || 0;
  }
  weight(m) {
    let w = 0;
    const add = (it) => {
      w += itemWeight(it);
      if (it.items && it.t !== 'bankbox')
        for (const c of it.items) {
          const o = this.items.get(c);
          if (o) add(o);
        }
    };
    for (const l in m.equip) {
      const it = this.items.get(m.equip[l]);
      if (it) add(it);
    }
    return Math.round(w);
  }
  maxWeight(m) {
    return 40 + Math.floor(3.5 * this.stat(m, 'str')) + (this.setOf(m) === 'esoscheletro' ? 40 : 0);
  }

  skPkt(m, k) {
    const c = m.caps?.[k];
    return c ? [m.skills[k] || 0, m.locks[k] || 0, c] : [m.skills[k] || 0, m.locks[k] || 0];
  }

  // Prova di abilità con crescita (formula classica: più sei alto e più è facile, meno impari)
  // sec: per ciò che si impara combattendo, quanti secondi di combattimento vale la prova
  check(m, k, min, max, noGain, f, sec) {
    const v = this.skill(m, k);
    if (v < min) return false;
    if (v >= max) {
      if (sec && !noGain) this.gain(m, k, 1, true, f, sec);
      return true;
    }
    const c = (v - min) / (max - min),
      ok = Math.random() < c;
    if (!noGain) this.gain(m, k, c, ok, f, sec);
    return ok;
  }
  checkP(m, k, c, sec) {
    c = clamp(c, 0, 1);
    const ok = Math.random() < c;
    this.gain(m, k, c, ok, 1, sec);
    return ok;
  }
  total(m) {
    let t = 0;
    for (const k of SKILL_IDS) t += m.skills[k] || 0;
    return t;
  }
  // c: quanto era facile. Con sec si segue il ritmo del combattimento, che non dipende da quanto è lenta l'arma;
  // senza, la formula classica dei mestieri
  gain(m, k, c, ok, f = 1, sec = 0) {
    if (!m.pl || m.dead) return;
    const v = this.skill(m, k),
      tot = this.total(m),
      cap = this.capOf(m, k);
    let g;
    if (sec) g = ((pace(v) * sec) / 360) * (1.5 - c);
    else {
      g = ((SKILL_CAP - tot) / SKILL_CAP + (100 - v) / 100) / 2;
      g = Math.max(0.01, (g + (1 - c) * (ok ? 0.5 : 0.2)) / 2);
    }
    g *= this.cfg.skillGain;
    const lock = m.locks[k] || 0;
    // un programma che costa mezzo minuto di banda può valere più di un decimo di punto
    const n = sec
      ? Math.min(10, Math.floor(g * f) + (Math.random() < (g * f) % 1 ? 1 : 0))
      : Math.random() < g * f
        ? 1
        : 0;
    if (lock === 0 && v < cap && (v < 10 || n)) {
      let add = v < 10 ? rnd(1, 4) / 10 : n / 10;
      if (tot + add > SKILL_CAP) {
        const down = SKILL_IDS.find((q) => q !== k && m.locks[q] === 1 && (m.skills[q] || 0) >= add);
        if (down) {
          m.skills[down] = Math.round((m.skills[down] - add) * 10) / 10;
          this.sess(m)?.dSk?.add(down);
        } else add = 0;
      }
      if (add) {
        m.skills[k] = Math.min(cap, Math.round((v + add) * 10) / 10);
        const s = this.sess(m);
        if (s) {
          (s.dSk = s.dSk || new Set()).add(k);
          this.out(s, { t: 'up', k, v: m.skills[k] });
        }
      }
    }
    const w = SKILLS[k].g,
      sf = sec ? clamp(sec / 2.5, 0.3, 2.5) : 1;
    ['str', 'dex', 'int'].forEach((q, i) => {
      if (Math.random() < (w[i] / 33.3) * this.cfg.statGain * f * sf) this.gainStat(m, q);
    });
  }
  gainStat(m, k) {
    if ((m.slock[k] || 0) !== 0 || m[k] >= STAT_MAX) return;
    if (m.str + m.dex + m.int >= STAT_CAP) {
      const d = ['str', 'dex', 'int'].find((q) => q !== k && m.slock[q] === 1 && m[q] > 10);
      if (!d) return;
      m[d]--;
    }
    m[k]++;
    this.recalc(m);
    const s = this.sess(m);
    if (s) this.out(s, { t: 'up', k, v: m[k] });
  }

  // --- Pacchetti --------------------------------------------------------------------------------------------------------------
  itemLabel(it) {
    let n = itemName(it);
    if (it.by) n += `\ncreato da ${it.by}`;
    if (it.mg && it.idd)
      n += `\n[${it.mg.d ? `danno +${it.mg.d * 2 - 1}` : ''}${it.mg.a ? `protezione +${it.mg.a * 2}` : ''}${it.mg.h ? ` mira +${it.mg.h * 5}` : ''}]`;
    else if (it.mg) n += '\n[da analizzare]';
    if (it.t === 'shard' && it.sp) n = `${it.n > 1 ? it.n + ' ' : ''}datashard: ${SPELLS[it.sp].n}`;
    if (it.t === 'gpstag') n = it.rx ? `tag GPS: ${it.rn || 'senza nome'}` : 'tag GPS vuoto';
    if (it.t === 'deck') n += ` (${it.sp.length} programmi)`;
    if (it.t === 'check') n += `: ${it.val} crediti`;
    if (it.t === 'housedeed') n += `: ${HOUSE_TYPES[it.ht].n}`;
    if (it.items && it.t !== 'corpse') n += `\n(${it.items.length} oggetti)`;
    if (it.pt && it.pc) n += `\navvelenata (${it.pc})`;
    if (it.pr) n += `\nPrezzo: ${it.pr} crediti${it.pd ? `\n${it.pd}` : ''}`;
    if (it.lock) n += it.sec ? '\n(protetto)' : '\n(bloccato)';
    if (it.bl) n += '\n(personale)';
    return n;
  }
  itemPkt(it) {
    const p = { t: 'it', id: it.id, i: it.t, n: it.n, h: itemHue(it), x: it.x, y: it.y, nm: this.itemLabel(it) };
    if (it.c) {
      p.c = it.c;
      p.px = it.px;
      p.py = it.py;
      p.x = p.y = undefined;
    }
    if (it.t === 'corpse') {
      p.cb = it.cb;
      p.d = it.d;
    }
    if (it.t === 'door') {
      p.o = it.o ? 1 : 0;
      p.bl = it.b;
      p.hs = it.hs;
    }
    if (it.t === 'housesign') p.hs = it.hs;
    if (it.m) p.m = it.m;
    if (it.pr) p.pr = it.pr;
    if (it.lock) p.lk = 1;
    if (it.fc) p.fc = it.fc;
    return p;
  }
  bodyOf(m) {
    if (m.pl || m.human)
      return m.dead
        ? { r: 'human', ghost: 1, f: m.female }
        : { r: 'human', f: m.female, sk: m.skin, hr: m.hair, hc: m.hairC, bd: m.beard, s: m.scale };
    return MOBS[m.tp].body;
  }
  nameOf(m) {
    return m.fake ? m.fake : m.name;
  }
  mobPkt(m, v) {
    const q = [];
    if (!m.dead)
      for (const l of LAYERS) {
        const id = m.equip[l];
        if (id && l !== 'pack') {
          const it = this.items.get(id);
          if (it) q.push([l, it.t, itemHue(it), it.id, it.m || 0]);
        }
      }
    const g = m.guild && this.guilds.get(m.guild);
    return {
      t: 'mob',
      id: m.id,
      n: this.nameOf(m),
      ti: m.title || (m.pl && !m.fake ? this.fullTitle(m, g) : ''),
      b: this.bodyOf(m),
      x: m.x,
      y: m.y,
      d: m.d,
      q,
      no: this.noto(v, m),
      h: Math.ceil((m.hits / m.maxHits) * 100),
      f:
        (m.war ? 1 : 0) |
        (m.hidden ? 2 : 0) |
        (m.dead ? 4 : 0) |
        (m.mount ? 8 : 0) |
        (m.poison ? 16 : 0) |
        (this.now < (m.para || 0) ? 32 : 0) |
        (m.owner === v.id ? 64 : 0) |
        (m.pl ? 128 : 0) |
        (m.vendor ? 256 : 0) |
        (m.med ? 512 : 0),
      mt: m.mount ? MOBS[m.mountT]?.body : undefined,
      tp: m.tp,
      lt: MOBS[m.tp]?.lt,
    };
  }
  fullTitle(m, g) {
    const a = [];
    if (g) a.push(`[${m.gtitle ? m.gtitle + ', ' : ''}${g.abbr}]`);
    const t = skillTitle(m.skills);
    if (t) a.push(t);
    if (m.deed) a.push(`· ${m.deed}`);
    return a.join(' ');
  }
  statPkt(m) {
    return {
      t: 'st',
      id: m.id,
      n: m.name,
      rt: repTitle(m.fame, m.karma, m.female),
      sk: skillTitle(m.skills),
      s: [this.stat(m, 'str'), this.stat(m, 'dex'), this.stat(m, 'int')],
      bs: [m.str, m.dex, m.int],
      sl: [m.slock.str || 0, m.slock.dex || 0, m.slock.int || 0],
      h: [Math.ceil(m.hits), m.maxHits],
      sm: [Math.floor(m.stam), m.maxStam],
      mn: [Math.floor(m.mana), m.maxMana],
      w: [this.weight(m), this.maxWeight(m)],
      ar: Math.round(this.armor(m)),
      cr: this.credits(m),
      fame: m.fame,
      karma: m.karma,
      kills: m.kills,
      war: m.war ? 1 : 0,
      dead: m.dead ? 1 : 0,
      hid: m.hidden ? 1 : 0,
      poi: m.poison ? m.poison.lv : 0,
      para: Math.max(0, (m.para || 0) - this.now),
      crim: this.now < (m.crim || 0) ? 1 : 0,
      food: m.food,
      mt: m.mount ? 1 : 0,
      guild: m.guild && this.guilds.get(m.guild) ? this.guilds.get(m.guild).name : '',
      night: m.night > this.now ? 1 : 0,
    };
  }

  // --- Visibilità -------------------------------------------------------------------------------------------------------------------
  canSee(v, m) {
    if (v === m || v.gm) return true;
    if (m.hidden) return false;
    if (m.dead) return v.dead || m.war || this.now < (v.spiritUntil || 0) || this.skill(v, 'spirit') >= 100;
    return true;
  }
  showMob(s, m) {
    const v = s.mob;
    if (!v) return;
    const see = cheb(v.x, v.y, m.x, m.y) <= VIEW && this.canSee(v, m) && !m.gone;
    if (see) {
      s.known.add(m.id);
      this.out(s, this.mobPkt(m, v));
    } else if (s.known.delete(m.id)) this.out(s, { t: 'rm', id: m.id });
  }
  mobChanged(m) {
    for (const s of this.sessions) if (s.mob) this.showMob(s, m);
  }
  hitsChanged(m) {
    m.dSt = true;
    const h = Math.ceil((m.hits / m.maxHits) * 100);
    if (h === m.lastH) return;
    m.lastH = h;
    for (const s of this.sessions) if (s.known.has(m.id)) this.out(s, { t: 'hp', id: m.id, h });
  }
  addMob(m) {
    m.gone = 0;
    this.mobs.set(m.id, m);
    this.mSec[this.secOf(m.x, m.y)].add(m.id);
    this.mobChanged(m);
    return m;
  }
  removeMob(m) {
    m.gone = 1;
    this.mSec[this.secOf(m.x, m.y)].delete(m.id);
    this.mobs.delete(m.id);
    this.active.delete(m.id);
    for (const s of this.sessions) if (s.known.delete(m.id)) this.out(s, { t: 'rm', id: m.id });
  }
  deleteMob(m) {
    for (const l in m.equip) this.del(this.items.get(m.equip[l]));
    if (m.bank) this.del(this.items.get(m.bank));
    this.removeMob(m);
  }
  refreshView(s) {
    const v = s.mob,
      seen = new Set();
    for (const m of this.mobsNear(v.x, v.y, VIEW))
      if (this.canSee(v, m)) {
        seen.add(m.id);
        if (!s.known.has(m.id)) {
          s.known.add(m.id);
          this.out(s, this.mobPkt(m, v));
        }
      }
    for (const it of this.itemsNear(v.x, v.y, VIEW)) {
      seen.add(it.id);
      if (!s.known.has(it.id)) {
        s.known.add(it.id);
        this.out(s, this.itemPkt(it));
      }
    }
    for (const id of s.known)
      if (!seen.has(id)) {
        s.known.delete(id);
        this.out(s, { t: 'rm', id });
      }
    for (const h of this.houses.values()) {
      const n = v.x > h.x - 34 && v.x < h.x + h.w + 34 && v.y > h.y - 34 && v.y < h.y + h.h + 34,
        k = 'h' + h.id;
      if (n && !s.houses?.has(k)) {
        (s.houses = s.houses || new Set()).add(k);
        this.out(s, this.housePkt(h));
      } else if (!n && s.houses?.has(k)) {
        s.houses.delete(k);
        this.out(s, { t: 'hrm', id: h.id });
      }
    }
  }
  housePkt(h) {
    return { t: 'house', id: h.id, x: h.x, y: h.y, w: h.w, h: h.h, dx: h.dx, type: h.type, seed: h.seed, sign: h.sign };
  }

  // --- Movimento --------------------------------------------------------------------------------------------------------------------------
  tileBlocked(x, y, ghost) {
    if (this.map.blocked(x, y)) return true;
    return !ghost && this.blkTiles.has(key(x, y));
  }
  passable(m, x, y, d) {
    const nx = x + DX[d],
      ny = y + DY[d],
      gh = m.dead;
    if (this.tileBlocked(nx, ny, gh)) return false;
    if (d & 1) {
      const a = this.tileBlocked(x + DX[d], y, gh),
        b = this.tileBlocked(x, y + DY[d], gh);
      if (m.pl ? a || b : a && b) return false;
    }
    const f = this.fields.get(key(nx, ny));
    if (f && f.solid) return false;
    return true;
  }
  occupied(m, x, y) {
    for (const id of this.mSec[this.secOf(x, y)]) {
      const o = this.mobs.get(id);
      if (o && o !== m && o.x === x && o.y === y && !o.dead && !o.hidden && o.id !== m.mount) return o;
    }
    return null;
  }
  stepDelay(m, run) {
    return m.mount || m.dead ? (run ? MRUN_MS * (m.dead ? 2 : 1) : MWALK_MS) : run ? RUN_MS : WALK_MS;
  }
  place(m, x, y) {
    const a = this.secOf(m.x, m.y),
      b = this.secOf(x, y);
    m.x = x;
    m.y = y;
    if (a !== b) {
      this.mSec[a].delete(m.id);
      this.mSec[b].add(m.id);
    }
  }
  step(m, d, run) {
    if (!this.passable(m, m.x, m.y, d)) return false;
    const nx = m.x + DX[d],
      ny = m.y + DY[d];
    if (!m.dead) {
      const o = this.occupied(m, nx, ny);
      if (o) {
        if (!m.pl || m.stam < m.maxStam || o.t === 'guard') return false;
        m.stam = Math.max(0, m.stam - 10);
        this.sys(m, o.hidden ? 'Urti qualcosa di invisibile.' : 'Ti fai largo a spintoni.');
        m.dSt = true;
      }
    }
    m.d = d;
    this.place(m, nx, ny);
    for (const s of this.sessions) {
      const v = s.mob;
      if (!v || v === m) continue;
      const now = cheb(v.x, v.y, nx, ny) <= VIEW && this.canSee(v, m),
        was = s.known.has(m.id);
      if (was && now) this.out(s, { t: 'mv', id: m.id, x: nx, y: ny, d, r: run ? 1 : 0 });
      else if (was || now) this.showMob(s, m);
    }
    this.stepped(m, run);
    return true;
  }
  stepped(m, run) {
    const f = this.fields.get(key(m.x, m.y));
    if (f && !m.dead) this.fieldHit(f, m);
    m.movedAt = this.now;
    if (m.pl) {
      if (m.hidden && !m.gm) {
        if (m.stealth > 0 && !run) m.stealth--;
        else this.reveal(m);
      }
      const t = this.map.tele.get(key(m.x, m.y));
      if (t) {
        this.teleport(m, t.x, t.y);
        this.snd(m, 'stairs');
      }
      m.steps = (m.steps || 0) + 1;
      const w = this.weight(m),
        mw = this.maxWeight(m);
      if (!m.dead && !veh(m)) {
        if (w > mw && m.steps % 2 === 0) {
          m.stam = Math.max(0, m.stam - Math.ceil((w - mw) / 25) - 1);
          m.dSt = true;
        } else if (run && !m.mount && m.steps % 12 === 0) {
          m.stam = Math.max(0, m.stam - 1);
          m.dSt = true;
        }
      }
      const s = this.sess(m);
      if (s) {
        this.refreshView(s);
        this.closeFar(s);
        this.regionCheck(m, s);
        this.houseStep(m);
      }
    }
  }
  regionCheck(m, s) {
    const n = this.map.regionName(m.x, m.y),
      g = this.map.guarded(m.x, m.y);
    if (n !== m.region) {
      m.region = n;
      this.out(s, { t: 'reg', n });
    }
    if (g !== m.inGuard) {
      if (m.inGuard != null)
        this.sys(
          m,
          g ? 'Sei sotto la protezione di CromiaSec.' : 'Hai lasciato la protezione di CromiaSec.',
          '#7de8ff',
        );
      m.inGuard = g;
      if (g && m.red) this.after(400, () => this.guardCheck(m));
    }
  }
  closeFar(s) {
    for (const [id] of s.open) {
      const it = this.items.get(id);
      if (!it) {
        s.open.delete(id);
        continue;
      }
      if (it.tb) continue;
      if (this.inBank(it) || !this.reach(s.mob, it, 3)) {
        s.open.delete(id);
        this.out(s, { t: 'close', id });
      }
    }
    if (s.mob.trade) {
      const o = this.mobs.get(s.mob.trade.other);
      if (!o || dist(s.mob, o) > 3) this.cancelTrade(s.mob);
    }
    s.mob.bankAt = 0;
  }
  teleport(m, x, y) {
    let bx = x,
      by = y;
    if (this.tileBlocked(x, y)) {
      const p = this.freeNear(x, y, 4);
      if (p) [bx, by] = p;
    }
    if (m.pl) this.wakeAt(bx, by);
    this.place(m, bx, by);
    const s = this.sess(m);
    for (const o of this.sessions) if (o.mob && o !== s) this.showMob(o, m);
    if (s) {
      this.out(s, { t: 'pos', x: bx, y: by, d: m.d, tp: 1 });
      this.refreshView(s);
      this.closeFar(s);
      this.regionCheck(m, s);
    }
    m.dSt = true;
  }
  freeNear(x, y, r = 3, m) {
    for (let k = 0; k <= r; k++) {
      const c = [];
      for (let yy = -k; yy <= k; yy++)
        for (let xx = -k; xx <= k; xx++)
          if (
            Math.max(Math.abs(xx), Math.abs(yy)) === k &&
            !this.tileBlocked(x + xx, y + yy) &&
            !this.occupied(m || {}, x + xx, y + yy)
          )
            c.push([x + xx, y + yy]);
      if (c.length) return pick(c);
    }
    return null;
  }
  reveal(m) {
    if (!m.hidden) return;
    m.hidden = 0;
    m.stealth = 0;
    this.mobChanged(m);
    m.dSt = true;
  }
  sees(a, b) {
    return this.map.los(a.x, a.y, b.x, b.y, (x, y) => {
      const k = this.blkTiles.has(key(x, y));
      if (!k) return false;
      for (const id of this.iSec[this.secOf(x, y)]) {
        const o = this.items.get(id);
        if (o && o.x === x && o.y === y && o.t === 'door' && !o.o) return true;
      }
      return false;
    });
  }
  reach(m, it, r = 2) {
    const root = this.root(it);
    if (!root) return false;
    if (root === m) return !this.inBank(it) || m.bankAt > 0;
    if (this.inBank(it)) return false;
    if (root.veh) r += 3;
    return dist(m, root) <= r && this.sees(m, root);
  }

  // --- Contenitori aperti ---------------------------------------------------------------------------------------------------------------------
  openCont(m, it, title, opt = {}) {
    const s = this.sess(m);
    if (!s) return;
    s.open.set(it.id, 1);
    this.out(s, {
      t: 'open',
      id: it.id,
      g: ITEMS[it.t].cont,
      ti: title || this.itemLabel(it).split('\n')[0],
      items: it.items
        .map((c) => this.items.get(c))
        .filter(Boolean)
        .map((c) => this.itemPkt(c)),
      out: !it.tb && !this.inBank(it) && this.root(it) !== s.mob ? 1 : undefined,
      ...opt,
    });
  }

  // --- Accesso e personaggi ----------------------------------------------------------------------------------------------------------------------
  accountReady(s, acct, admin) {
    s.acct = acct;
    s.admin = admin;
    this.sendChars(s);
  }
  sendChars(s) {
    const l = [];
    for (const m of this.players.values())
      if (m.acct === s.acct)
        l.push({
          id: m.id,
          n: m.name,
          ti: skillTitle(m.skills),
          where: this.map.regionName(m.x, m.y),
          kills: m.kills,
          b: this.bodyOf({ ...m, dead: 0 }),
          q: this.mobPkt({ ...m, dead: 0 }, m).q,
        });
    this.out(s, {
      t: 'chars',
      l,
      max: this.cfg.maxCharsPerAccount,
      v: VERSION,
      // password provvisoria: prima di giocare va cambiata
      pw: s.tmp ? 1 : undefined,
      cities: CITIES.filter((c) => c.guard).map((c) => ({ id: c.id, n: c.n })),
    });
    this.flush(s);
  }
  createChar(s, d) {
    const mine = [...this.players.values()].filter((m) => m.acct === s.acct);
    if (mine.length >= this.cfg.maxCharsPerAccount)
      return this.out(s, { t: 'err', x: 'Hai raggiunto il numero massimo di personaggi.' });
    const name = String(d.name || '')
      .trim()
      .replace(/\s+/g, ' ');
    if (!/^[\p{L}][\p{L}' -]{1,17}$/u.test(name))
      return this.out(s, { t: 'err', x: 'Nome non valido: da 2 a 18 lettere.' });
    if ([...this.players.values()].some((m) => m.name.toLowerCase() === name.toLowerCase()))
      return this.out(s, { t: 'err', x: 'Questo nome è già in uso.' });
    let st = ['str', 'dex', 'int'].map((k) => clamp(Math.floor(+d[k] || 10), 10, 45));
    if (st[0] + st[1] + st[2] > 65) st = [25, 20, 20];
    const skills = {};
    let left = 100,
      cnt = 0;
    for (const [k, v] of Object.entries(d.skills || {}))
      if (SKILLS[k] && cnt < 4) {
        const q = clamp(Math.floor(+v || 0), 0, Math.min(50, left));
        if (q) {
          skills[k] = q;
          left -= q;
          cnt++;
        }
      }
    const full = this.starterKit(s.acct),
      c = CITIES.find((q) => q.id === d.city && q.guard) || CITIES[0],
      num = (v, z) => (Number.isFinite(+v) ? clamp(Math.floor(+v), 0, 0xffffff) : z);
    const m = {
      id: this.id(),
      pl: 1,
      acct: s.acct,
      name,
      female: d.female ? 1 : 0,
      skin: num(d.skin, 0xd8a080),
      hair: clamp(num(d.hair, 1), 0, 7),
      hairC: num(d.hairC, 0xff3ad0),
      beard: d.female ? 0 : clamp(num(d.beard, 0), 0, 3),
      x: c.plaza.x + 9 + rnd(-3, 3),
      y: c.plaza.y + 14,
      d: 4,
      str: st[0],
      dex: st[1],
      int: st[2],
      skills,
      prof: PROFS[d.prof] && d.prof !== 'libero' ? d.prof : profOf(skills),
      locks: {},
      slock: {},
      equip: {},
      fame: 0,
      karma: 0,
      kills: 0,
      food: 20,
      born: this.now,
      played: 0,
      hits: st[0],
      stam: st[1],
      mana: st[2],
      mods: [],
    };
    this.players.set(m.id, m);
    this.recalc(m);
    m.hits = m.maxHits;
    m.stam = m.maxStam;
    m.mana = m.maxMana;
    this.startGear(m, num(d.cloth, 0x5a6ad8), num(d.pants, 0x2a2e4a));
    if (!full) this.leanStart(m);
    this.play(s, m.id);
    if (!full)
      this.sys(
        m,
        'Hai creato molti personaggi in poco tempo: questo comincia con il minimo e senza crediti. Torna una dotazione completa al giorno.',
        '#ffb03a',
      );
  }
  // Ogni account ha tante dotazioni complete quanti sono i posti per i personaggi, poi ne torna una al giorno:
  // altrimenti basterebbe creare e cancellare per avere crediti senza fine
  starterKit(acct) {
    const k = this.kits[acct] || (this.kits[acct] = { n: 0, t: this.now }),
      days = Math.floor((this.now - k.t) / (24 * 3600000));
    if (days > 0) {
      k.n = Math.max(0, k.n - days);
      k.t += days * 24 * 3600000;
    }
    if (!k.n) k.t = this.now;
    if (k.n >= this.cfg.maxCharsPerAccount) return false;
    k.n++;
    return true;
  }
  // il minimo per cavarsela, tutto personale: non si vende e non si lascia ad altri
  leanStart(m) {
    for (const it of [...this.deep(this.pack(m))]) {
      if (it.t === 'credit') {
        this.del(it);
        continue;
      }
      it.bl = 1;
      it.n = Math.min(it.n, 10);
    }
    m.fest = this.festYear?.() || 0;
  }
  // che cosa va sistemato prima di poter eliminare un personaggio
  tiesOf(c) {
    const L = [];
    if ([...this.houses.values()].some((h) => h.owner === c.id)) L.push('una casa');
    if ([...this.mobs.values()].some((o) => o.pv && o.boss === c.id)) L.push('un venditore');
    if (this.lots?.some((l) => l.own === c.id || l.by === c.id)) L.push('un’asta aperta');
    return L;
  }
  deleteChar(s, id) {
    const c = this.players.get(id);
    if (!c || c.acct !== s.acct || c.s) return;
    const T = this.tiesOf(c);
    if (T.length) {
      const x = T.length > 1 ? `${T.slice(0, -1).join(', ')} e ${T.at(-1)}` : T[0];
      this.out(s, {
        t: 'err',
        x: `${c.name} ha ancora ${x}. Entra e sistema tutto (cedi, chiudi o aspetta la fine), poi potrai eliminarlo.`,
      });
      return this.flush(s);
    }
    this.leaveGuild(c, true);
    this.players.delete(c.id);
    if (this.mobs.has(c.id)) this.removeMob(c);
    for (const Q of [this.mobs, this.limbo])
      for (const o of [...Q.values()]) if (o.owner === c.id || o.vown === c.id) this.scrapPet(o);
    for (const l in c.equip) this.del(this.items.get(c.equip[l]));
    this.del(this.items.get(c.bank));
    this.sendChars(s);
  }
  startGear(m, c1, c2) {
    const put = (t, o) => {
      const it = this.item(t, { bl: 1, ...o });
      it.c = m.id;
      m.equip[ITEMS[t].ly] = it.id;
    };
    put('pack');
    put('shirt', { h: c1 });
    put('pants', { h: c2 });
    put('sneakers');
    const b = this.item('bankbox', { bl: 1 });
    b.c = m.id;
    m.bank = b.id;
    const g = (t, n, o) => this.give(m, t, n, o),
      sk = m.skills;
    // in mano se c'è posto e forza, altrimenti nello zaino
    const arm = (t) => {
      const free = !m.equip[ITEMS[t].ly] && !(ITEMS[t].two && m.equip.rh);
      if (free && m.str >= (ITEMS[t].wp?.str || 0)) put(t);
      else g(t, 1, { bl: 1 });
    };
    g('credit', this.cfg.startCredits);
    g('ration', 3);
    g('torch', 1, { bl: 1 });
    const T = {
      swords: () => arm('cutlass'),
      maces: () => arm('club'),
      fencing: () => arm('kryss'),
      guns: () => {
        arm('mpistol');
        g('ammo', 100);
      },
      parry: () => arm('buckler'),
      healing: () => {
        g('medikit', 60);
        g('scissors', 1, { bl: 1 });
      },
      hacking: () => {
        const d = this.item('deck', {
          bl: 1,
          sp: ['clumsy', 'heal', 'arrow', 'night', 'weaken', 'harm', 'cure', 'reactive'],
        });
        this.giveItem(m, d);
        for (const r of ['silic', 'biogel', 'isolante', 'nanofluid', 'radice', 'neurotox', 'fibra', 'litio']) g(r, 30);
      },
      music: () => g('keytar', 1, { bl: 1 }),
      mining: () => g('pickaxe', 1, { bl: 1 }),
      lumber: () => g('hatchet', 1, { bl: 1 }),
      smith: () => {
        g('smithhammer', 1, { bl: 1 });
        g('ingot', 50);
      },
      tailor: () => {
        g('sewkit');
        g('cloth', 60);
        g('scissors');
      },
      tinker: () => {
        g('tinkertools');
        g('ingot', 40);
        g('circuit', 20);
      },
      carpentry: () => {
        g('nailgun');
        g('polymer', 40);
      },
      alchemy: () => {
        g('mortar');
        g('vial', 20);
        g('nanofluid', 20);
        g('isolante', 20);
      },
      inscribe: () => {
        g('writer');
        g('blankshard', 20);
      },
      cooking: () => {
        g('skillet');
        g('rawmeat', 10);
      },
      fishing: () => g('rod', 1, { bl: 1 }),
      taming: () => g('ration', 10),
      vet: () => g('medikit', 30),
      stealing: () => g('lockpick', 10),
      lockpick: () => g('lockpick', 25),
      gunsmith: () => {
        g('gunkit');
        g('ingot', 30);
        g('spring', 10);
      },
      hiding: () => g('hood'),
      poison: () => g('p_poi_l', 5),
    };
    let armed = false;
    for (const k of Object.keys(sk))
      if (T[k]) {
        T[k]();
        if (['swords', 'maces', 'fencing', 'guns'].includes(k)) armed = true;
      }
    // chi vive d'altro ha comunque un'arma adatta e quel minimo per cavarsela con le creature più deboli
    if (!armed && !sk.hacking) {
      const [t, k] = MILD[profOf(sk)] || ['knife', 'fencing'],
        ok = m.str >= ITEMS[t].wp.str;
      if (ok && t !== 'kryss') arm(t);
      else g(ok ? t : 'knife', 1, { bl: 1 });
      sk[ok ? k : 'fencing'] = 20;
      sk.tactics = Math.max(sk.tactics || 0, 15);
    } else if (!armed) g('knife', 1, { bl: 1 });
  }
  play(s, id) {
    const m = this.players.get(id);
    if (!m || m.acct !== s.acct || s.mob) return;
    if (m.s && m.s !== s && this.sessions.has(m.s)) {
      const o = m.s;
      this.cancelTrade(m);
      this.dropHeld(m);
      this.out(o, { t: 'kick', x: 'Accesso eseguito da un’altra finestra.' });
      this.flush(o);
      o.mob = null;
    }
    if (m.lingerT) {
      m.lingerT.dead = true;
      m.lingerT = null;
    }
    s.mob = m;
    m.s = s;
    s.known.clear();
    s.houses = new Set();
    s.dSk = new Set();
    m.gm = m.gm && s.admin;
    m.region = null;
    m.inGuard = null;
    m.war = 0;
    m.combatant = 0;
    m.mods = m.mods || [];
    m.aggr = {};
    if (this.map.blocked(m.x, m.y)) {
      const p = this.freeNear(m.x, m.y, 8);
      if (p) [m.x, m.y] = p;
    }
    if (!this.mobs.has(m.id)) this.addMob(m);
    this.wakeAt(m.x, m.y);
    this.recalc(m);
    m.loginAt = this.now;
    this.out(s, {
      t: 'enter',
      id: m.id,
      x: m.x,
      y: m.y,
      d: m.d,
      time: this.now - this.epoch,
      rain: this.rain,
      admin: s.admin ? 1 : 0,
      v: VERSION,
      pk: m.equip.pack,
      bar: this.barOf(m),
      tour: this.tourOn() ? 1 : 0,
    });
    this.out(s, { t: 'sk', k: Object.fromEntries(SKILL_IDS.map((k) => [k, this.skPkt(m, k)])) });
    this.refreshView(s);
    this.out(s, this.mobPkt(m, m));
    this.regionCheck(m, s);
    m.dSt = true;
    this.sys(m, this.cfg.motd, '#ff7ae0');
    for (const o of this.mobs.values()) if (o.owner === m.id && !o.pl) this.showMob(s, o);
    const n = [...this.sessions].filter((q) => q.mob).length;
    this.sys(m, n > 1 ? `Giocatori collegati: ${n}.` : 'Sei l’unico collegato in questo momento.', '#9aa4c8');
    this.playerLogin(m);
    if (m.moved) {
      m.moved = 0;
      this.sys(
        m,
        'Il mondo è cambiato: Cromia ora è un continente intero. Ti sei risvegliato nella piazza della tua città.',
        '#ffe14d',
      );
      if (m.houseMoved) {
        m.houseMoved = 0;
        this.sys(m, 'La tua casa è tornata un contratto: lo trovi in banca con tutto il suo contenuto.', '#ffe14d');
      }
    }
  }
  logout(s) {
    const m = s.mob;
    s.mob = null;
    if (!m) return;
    m.s = null;
    this.cancelTrade(m);
    m.war = 0;
    m.combatant = 0;
    m.casting = null;
    this.dropHeld(m);
    const leave = () => {
      if (m.s) return;
      if (m.poison) m.poison = null;
      m.lingerT = null;
      for (const o of [...this.mobs.values()]) if (o.owner === m.id && !o.pl && !o.summon) this.stowPet(m, o);
      if (this.mobs.has(m.id)) this.removeMob(m);
    };
    const h = this.map.houseAt(m.x, m.y),
      safe =
        m.dead ||
        this.safeCamp(m) ||
        this.map.guarded(m.x, m.y) ||
        (h && this.houses.get(h.id) && this.isFriend(this.houses.get(h.id), m));
    if (safe && this.now > (m.lastFight || 0) + 10000) leave();
    else m.lingerT = this.after(this.cfg.lingerSec * 1000, leave);
  }

  // --- Messaggi dal client ---------------------------------------------------------------------------------------------------------------------------
  recv(s, msg) {
    if (!msg || typeof msg !== 'object') return;
    try {
      if (msg.t === 'ping') return this.out(s, { t: 'pong', c: msg.c });
      const m = s.mob;
      if (!m) {
        if (!s.acct) return;
        if (msg.t === 'create') this.createChar(s, msg);
        else if (msg.t === 'play') this.play(s, msg.id);
        else if (msg.t === 'delchar') this.deleteChar(s, msg.id);
        return;
      }
      const h = Object.hasOwn(HANDLERS, msg.t) && HANDLERS[msg.t];
      if (h) h(this, m, msg, s);
    } catch (err) {
      this.error('messaggio ' + msg.t, err);
    }
  }

  // --- Salvataggio --------------------------------------------------------------------------------------------------------------------------------------------
  toJSON() {
    const keepMob = (m) => m && (m.pl || m.pv || m.tamed || (m.veh && m.vown)),
      items = [],
      mobs = [];
    for (const m of this.players.values())
      this.safe('salvataggio', () => {
        if (m.trade) this.cancelTrade(m);
        if (m.hold) this.dropHeld(m);
      });
    for (const it of this.items.values()) {
      if (it.ns) continue;
      let r = it,
        skip = false,
        g = 0;
      while (r.c && g++ < 20) {
        const p = this.items.get(r.c);
        if (p) {
          if (p.ns) {
            skip = true;
            break;
          }
          r = p;
          continue;
        }
        skip = !keepMob(this.bearer(r.c));
        break;
      }
      if (!skip && !(r === it && !it.c && !it.gnd)) items.push(clean(it));
    }
    for (const m of this.players.values()) mobs.push(clean(m));
    for (const m of this.mobs.values())
      if (!m.pl && (m.pv || m.tamed || (m.veh && m.vown)) && !m.summon) mobs.push(clean(m));
    for (const m of this.limbo.values()) mobs.push(clean(m));
    return {
      v: 1,
      map: MAP_VER,
      serial: this.serial,
      epoch: this.now - this.epoch,
      items,
      mobs,
      houses: [...this.houses.values()].map(clean),
      guilds: [...this.guilds.values()],
      bounties: this.bounties,
      kits: this.kits,
    };
  }
  load(d) {
    if (!d || !d.items) return;
    const shift = this.now;
    this.serial = Math.max(this.serial, d.serial) + 100000;
    this.epoch = this.now - (d.epoch || 0);
    this.bounties = d.bounties || {};
    this.kits = Object.assign(Object.create(null), d.kits);
    for (const g of d.guilds || []) this.guilds.set(g.id, g);
    const old = (d.map || 1) !== MAP_VER;
    for (const h of d.houses || []) {
      this.houses.set(h.id, h);
      if (!old) this.map.addHouse({ ...h });
    }
    // i mostri generati all'avvio usano seriali bassi: li sposto se collidono
    for (const { id } of [...d.items, ...d.mobs]) {
      if (this.items.has(id)) this.reserial(id);
      if (this.mobs.has(id)) this.reserialMob(id);
    }
    for (const it of d.items) this.items.set(it.id, it);
    for (const m of d.mobs) {
      // i salvataggi fino alla 2.3.0 tenevano anche effetti a tempo che non scadevano più
      for (const k of SKIP) delete m[k];
      m.mods = [];
      m.para = 0;
      m.casting = null;
      m.equip = m.equip || {};
      m.aggr = {};
      if (m.pl) this.players.set(m.id, m);
      else if (m.limbo) this.limbo.set(m.id, m);
      else this.addMob(m);
    }
    for (const it of d.items)
      if (it.gnd) {
        this.iSec[this.secOf(it.x, it.y)].add(it.id);
        it.bk = 0;
        this.block(it);
        if (it.decay) {
          it.decay = shift + this.cfg.decayMin * 60000;
          (this.decays = this.decays || new Set()).add(it.id);
        }
      }
    this.rename();
    if (old) this.relocate();
  }
  reserial(id) {
    const it = this.items.get(id);
    this.items.delete(id);
    const n = this.id();
    it.id = n;
    if (it.t === 'chest') for (const c of this.map.chests) if (c.id === id) c.id = n;
    this.items.set(n, it);
    if (it.gnd) {
      const s = this.iSec[this.secOf(it.x, it.y)];
      s.delete(id);
      s.add(n);
    }
    if (it.items) for (const c of it.items) this.items.get(c).c = n;
    if (it.c) {
      const p = this.items.get(it.c);
      if (p) p.items[p.items.indexOf(id)] = n;
      else {
        const m = this.mobs.get(it.c);
        if (m) for (const l in m.equip) if (m.equip[l] === id) m.equip[l] = n;
      }
    }
  }
  reserialMob(id) {
    const m = this.mobs.get(id);
    this.mobs.delete(id);
    const n = this.id();
    this.mSec[this.secOf(m.x, m.y)].delete(id);
    m.id = n;
    this.mobs.set(n, m);
    this.mSec[this.secOf(m.x, m.y)].add(n);
    for (const l in m.equip) {
      const it = this.items.get(m.equip[l]);
      if (it) it.c = n;
    }
  }
}

const SKIP = new Set([
  's',
  'muteMsg',
  'aggr',
  'mods',
  'casting',
  'trade',
  'lingerT',
  'hold',
  'arCache',
  'path',
  'dSt',
  'inner',
  'poison',
  'pals',
  'spawn',
  'bt',
  'pass',
  'vg',
  'auto',
  'bled',
  'mv',
  'mort',
  'noArm',
  'noMount',
  'bookT',
  'slT',
  'setC',
  'duel',
  // effetti a tempo: chi li toglie è un timer, che con il riavvio si perde
  'fake',
  'shape',
  'arBonus',
]);
function clean(o) {
  const r = {};
  for (const k in o) if (!SKIP.has(k) && o[k] !== undefined && typeof o[k] !== 'function') r[k] = o[k];
  return r;
}

// Ogni messaggio del client passa da qui: il server ricontrolla sempre tutto.
const HANDLERS = {
  walk(w, m, q, s) {
    if (m.ride) return;
    if (veh(m)) return w.vehWalk(m, q, s);
    const d = q.d & 7,
      run = !!q.r,
      now = w.now,
      rej = () => w.out(s, { t: 'pos', x: m.x, y: m.y, d: m.d, s: q.s });
    if (now < (m.para || 0) || (m.casting && !m.casting.free) || now < (m.frozen || 0)) return rej();
    if (!m.dead && m.stam <= 0) {
      if (now > (m.tiredMsg || 0)) {
        m.tiredMsg = now + 3000;
        w.sys(m, 'Sei troppo stanco per muoverti.');
      }
      return rej();
    }
    const delay = w.stepDelay(m, run);
    const nx = Math.max(now, m.nextStep || 0);
    if (nx - now > 350) return rej();
    if (!w.step(m, d, run)) return rej();
    m.nextStep = nx + delay - 6;
    w.out(s, { t: 'ok', s: q.s });
    w.endMed(m);
  },
  turn(w, m, q) {
    m.d = q.d & 7;
    for (const s of w.sessions)
      if (s.mob !== m && s.known.has(m.id)) w.out(s, { t: 'mv', id: m.id, x: m.x, y: m.y, d: m.d, r: 0 });
  },
  look(w, m, q, s) {
    const it = w.items.get(q.id);
    if (it) return w.out(s, { t: 'lbl', id: it.id, x: w.itemLabel(it) });
    const o = w.mobs.get(q.id);
    if (o) w.lookMob(m, o, s);
  },
  use(w, m, q) {
    w.useObject(m, q.id, q);
  },
  usetype(w, m, q) {
    if (!ITEMS[q.i]) return;
    for (const l in m.equip) {
      const it = w.items.get(m.equip[l]);
      if (it && it.t === q.i) return w.useObject(m, it.id);
    }
    const it = w.find(m, q.i);
    if (it) w.useObject(m, it.id);
    else w.sys(m, `Non hai: ${ITEMS[q.i].n}.`);
  },
  static(w, m, q) {
    w.useStatic(m, q.x | 0, q.y | 0);
  },
  pick(w, m, q, s) {
    w.pickUp(m, q.id, q.n, s);
  },
  drop(w, m, q) {
    w.dropHeldTo(m, q);
  },
  equip(w, m, q) {
    w.equipHeld(m, q.id);
  },
  say(w, m, q) {
    w.speech(m, String(q.x || '').slice(0, 160), q.k);
  },
  war(w, m, q) {
    m.war = q.v ? 1 : 0;
    if (!m.war) {
      m.combatant = 0;
    }
    m.dSt = true;
    w.mobChanged(m);
  },
  atk(w, m, q) {
    const o = w.mobs.get(q.id);
    if (o) {
      m.war = 1;
      w.attack(m, o);
      m.dSt = true;
      w.mobChanged(m);
    }
  },
  cast(w, m, q) {
    w.castSpell(m, q.sp);
  },
  skill(w, m, q) {
    w.useSkill(m, q.k);
  },
  buff(w, m, q) {
    if (q.k === 'yg') w.youngGump(m);
  },
  tgt(w, m, q, s) {
    const T = s.tgt;
    if (!T || T.id !== q.id) return;
    s.tgt = null;
    if (q.cancel) {
      if (T.opt.onCancel) T.opt.onCancel();
      return;
    }
    T.cb(w.resolveTarget(m, q, T.opt));
  },
  gump(w, m, q, s) {
    const g = s.gumps.get(q.id);
    if (!g) return;
    s.gumps.delete(q.id);
    // le finestre si aspettano una voce scritta e campi semplici: quello che arriva storto diventa vuoto
    const v = {};
    if (q.v && typeof q.v === 'object')
      for (const k of Object.keys(q.v).slice(0, 60))
        v[k] =
          typeof q.v[k] === 'boolean' ? q.v[k] : ['string', 'number'].includes(typeof q.v[k]) ? String(q.v[k]) : '';
    if (g.cb) g.cb(['string', 'number'].includes(typeof q.b) ? String(q.b) : '', v);
  },
  lock(w, m, q) {
    const v = clamp(q.v | 0, 0, 2);
    if (SKILLS[q.k]) {
      m.locks[q.k] = v;
      m.s.dSk.add(q.k);
    } else if (['str', 'dex', 'int'].includes(q.k)) {
      m.slock[q.k] = v;
      m.dSt = true;
    }
  },
  buy(w, m, q) {
    w.buyItems(m, q.id, q.l);
  },
  sell(w, m, q) {
    w.sellItems(m, q.id, q.l);
  },
  craft(w, m, q) {
    w.craft(m, q.r, q.m | 0, q.tool);
  },
  trade(w, m, q) {
    w.tradeMsg(m, q);
  },
  closec(w, m, q, s) {
    s.open.delete(q.id);
    if (m.trade && q.id === m.trade.box) w.cancelTrade(m);
  },
  help(w, m) {
    w.helpStuck(m);
  },
  guide(w, m, q) {
    if (q.a === 'skip') w.guideEnd(m, false);
    else if (q.a === 'go' && !m.gd) w.guideStart(m);
    else w.tourMsg(m, q);
  },
  lootall(w, m, q, s) {
    w.lootAll(m, q.id, s);
  },
  dress(w, m) {
    w.redress(m);
  },
  sins(w, m) {
    w.sins(m);
  },
  party(w, m) {
    w.partyMenu(m);
  },
  cont(w, m) {
    w.contacts(m);
  },
  vcall(w, m) {
    w.callVeh(m);
  },
  mv(w, m, q) {
    w.armMove(m, q.i ? 1 : 0);
  },
  stow(w, m) {
    let n = 0;
    for (const l of ['rh', 'lh']) {
      const it = w.eq(m, l);
      if (it) {
        w.giveItem(m, it);
        n = 1;
      }
    }
    if (n) {
      w.snd(m, 'equip', 6);
      w.lookChanged(m);
    }
  },
  horn(w, m) {
    w.horn(m);
  },
  gb(w, m, q) {
    w.gameMove(m, q);
  },
  diary(w, m, q) {
    w.diary(m, q.k === 'news' ? 'news' : undefined);
  },
  paper(w, m, q, s) {
    const o = w.mobs.get(q.id);
    if (o) w.paperdoll(m, o, s);
  },

  quit(w, m, q, s) {
    w.logout(s);
    s.known.clear();
    s.open.clear();
    s.gumps.clear();
    s.tgt = null;
    w.sendChars(s);
  },
};

installCombat(World);
installMagic(World);
installAI(World);
installActions(World);
installNpc(World);
installHousing(World);
installCommands(World);
installZones(World);
installBrain(World);
installCitizens(World);
installContracts(World);
installParty(World);
installStory(World);
installEvents(World);
installVehicles(World);
installMoves(World);
installSea(World);
installTrades(World);
installSocial(World);
installWild(World);
installClassic(World);
installSwarm(World);
installGigs(World);
installGuide(World);
installTour(World);
installMigrate(World);
installContacts(World);
installTurf(World);
installArena(World);
installMarket(World);
installOps(World);
installAfter(World);
installScavenge(World);
installMurder(World);
installThieves(World);
installHunters(World);
