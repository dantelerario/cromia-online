// Azioni dei giocatori: raccogliere, usare oggetti, abilità attive, raccolta, fabbricazione, scambi, parola.
import { strike, shotSound } from '../sounds.js';
import { MAP_W, NOTO, PACK_MAX, dist, cheb, rnd, chance, pick, clamp, dirTo, hash2 } from '../const.js';
import { ITEMS, METALS, itemName, stackKey } from '../items.js';
import { SKILLS, repTitle, skillTitle } from '../skills.js';
import { SPELLS } from '../spells.js';
import { MOBS, bardDiff } from '../mobs.js';
import { CRAFTS, RECIPES, craftChance, recipeName } from '../craft.js';
import { STATICS, S, G, CITIES, isWater } from '../map.js';
import { veh } from './vehicles.js';

const FIXED = new Set(['door', 'housesign', 'field', 'corpse', 'guildstone', 'bankbox']);

const M = {
  // chi è stato silenziato vede le proprie parole e si fa capire dai mercanti, ma nessun altro lo sente
  muted(m) {
    const p = this.sess(m)?.mute;
    return !!p && (!p.until || p.until > this.now);
  },
  noVoice(m) {
    if (!this.muted(m)) return false;
    if (this.now > (m.muteMsg || 0)) {
      m.muteMsg = this.now + 8000;
      this.sys(m, 'Un amministratore ti ha tolto la parola: gli altri giocatori non ti sentono.', '#ff5a7a');
    }
    return true;
  },
  // u: sono parole di chi gioca, da mostrare così come sono in qualunque lingua
  say(m, x, k = 'say', u) {
    const r = k === 'yell' ? 30 : k === 'whisper' ? 2 : 14,
      mute = m.pl && this.noVoice(m);
    for (const s of this.sessions) {
      if (!s.mob || (mute && s.mob !== m) || cheb(s.mob.x, s.mob.y, m.x, m.y) > r || !this.canSee(s.mob, m)) continue;
      if (m.pl && !this.hears(m, s.mob)) continue;
      this.out(s, {
        t: 'say',
        id: m.id,
        x:
          m.dead && s.mob !== m && !s.mob.dead && !(this.now < (s.mob.spiritUntil || 0))
            ? x.replace(/\S/g, () => (chance(0.5) ? 'o' : 'O'))
            : x,
        k,
        n: this.nameOf(m),
        u: u ? 1 : undefined,
      });
      if (m.pl) this.earmark(s, m, x, 'a voce');
    }
  },
  lookMob(m, o, s) {
    const g = o.guild && this.guilds.get(o.guild);
    let x = this.nameOf(o);
    if (o.pl && !o.fake) {
      const r = repTitle(o.fame, o.karma, o.female);
      if (/^Boss/.test(r)) x = `Boss ${x}`;
      if (g) x += ` [${g.abbr}]`;
    } else if (o.title) x += `, ${o.title}`;
    if (o.owner && !o.pl) x += o.summon ? '\n(schierato)' : '\n(sotto controllo)';
    if (o.vendor === 'player') x += `\n${o.shop || ''}`;
    this.out(s, { t: 'lbl', id: o.id, x, no: this.noto(m, o) });
  },
  paperdoll(m, o, s) {
    const r = o.pl ? repTitle(o.fame, o.karma, o.female) : '',
      g = o.guild && this.guilds.get(o.guild);
    this.out(s, {
      t: 'paper',
      m: this.mobPkt(o, m),
      me: o === m ? 1 : 0,
      rt: r,
      sk: o.pl ? skillTitle(o.skills) : o.title || '',
      g: g ? `${o.gtitle ? o.gtitle + ', ' : ''}${g.name}` : '',
      pk: o.equip?.pack || 0,
      kills: o.pl ? o.kills : 0,
    });
  },

  resolveTarget(m, q, opt) {
    if (q.mob) {
      const o = this.mobs.get(q.mob);
      return o && this.canSee(m, o) && !o.gone ? { m: o, x: o.x, y: o.y } : null;
    }
    if (q.it) {
      const i = this.items.get(q.it);
      if (!i) return null;
      const r = this.root(i);
      if (!r) return null;
      if (r.pl && r !== m && dist(r, m) > 2) return null;
      return { i, x: r.x, y: r.y, m: null };
    }
    const x = clamp(q.x | 0, 0, MAP_W - 1),
      y = q.y | 0;
    return { x, y, s: this.map.s(x, y), g: this.map.g(x, y) };
  },

  // --- Trascinamento degli oggetti ---------------------------------------------------------------------------
  pickUp(m, id, n, s) {
    const it = this.items.get(id),
      no = (x) => {
        if (x) this.sys(m, x);
        this.out(s, { t: 'nopick', id });
      };
    if (!it || m.hold) return no();
    if (m.dead) return no('Da morto non puoi toccare nulla.');
    if (this.now < (m.para || 0)) return no('Sei bloccato.');
    if (FIXED.has(it.t) || it.fix) return no('Non si può spostare.');
    if (it.lock) return no('È bloccato a terra.');
    if (it.t === 'pack' && it.ly !== undefined) return no();
    const root = this.root(it);
    if (!root || !this.reach(m, it)) return no('Non ci arrivi.');
    if (it.t === 'pack' && root.equip && root.equip.pack === it.id) return no();
    if (
      root !== m &&
      root.equip &&
      !((root.owner === m.id || root.boss === m.id || (root.veh && this.vehKey(root, m))) && !root.pl)
    )
      return no('Non ti appartiene.');
    if (root.tb && root.tb !== m.id) return no();
    let p = it;
    for (let g = 0; p.c && g++ < 20;) {
      const q = this.items.get(p.c);
      if (!q) break;
      p = q;
      if (p.sec && !this.canAccess(p, m)) return no('È protetto.');
      if (p.lk) return no('È chiuso a chiave.');
      if (p.t === 'corpse' && p.inn && p.player && p.player !== m.id) {
        const v = this.players.get(p.player);
        if (!v || (!this.sameSide(m, v) && !this.atWar(m, v))) this.makeCriminal(m);
      }
    }
    n = clamp(Math.floor(+n || it.n), 1, it.n);
    let h = it;
    const from = { c: it.c, x: it.x, y: it.y, px: it.px, py: it.py };
    if (n < it.n) {
      h = this.item(it.t, { ...it, id: undefined, items: undefined, n, c: 0, gnd: 0, bk: 0 });
      h.id = h.id || this.id();
      this.items.set(h.id, h);
      it.n -= n;
      this.itemChanged(it);
    } else this.detach(it);
    m.hold = { it: h, from };
    this.reveal(m);
    this.out(s, { t: 'held', it: { ...this.itemPkt(h), n: h.n }, src: id });
    m.dSt = true;
    this.snd(m, 'pick', 6);
    if (!from.c) this.anim(m, 'pick');
  },
  dropHeld(m) {
    const h = m.hold;
    if (!h) return;
    m.hold = null;
    const s = this.sess(m);
    if (s) this.out(s, { t: 'unheld' });
    const c = h.from.c && this.items.get(h.from.c);
    if (c && this.root(c) === m) this.putIn(h.it, c, h.from.px, h.from.py);
    else if (!h.from.c && h.from.x && dist(m, h.from) <= 3 && !m.dead) this.ground(h.it, h.from.x, h.from.y);
    else this.giveItem(m, h.it);
  },
  equipHeld(m, id) {
    if (id) {
      const it = this.items.get(id);
      if (it && this.root(it) === m && !this.inBank(it)) this.equip(m, it);
      return;
    }
    const h = m.hold;
    if (!h) return;
    const ly = ITEMS[h.it.t].ly;
    if (!ly || ly === 'pack' || m.dead) return this.dropHeld(m);
    if (!this.equip(m, h.it)) return this.dropHeld(m);
    m.hold = null;
    const s = this.sess(m);
    if (s) this.out(s, { t: 'unheld' });
    this.snd(m, 'equip');
  },
  dropHeldTo(m, q) {
    const h = m.hold;
    if (!h) return;
    const it = h.it,
      s = this.sess(m),
      done = (snd = 'drop') => {
        m.hold = null;
        this.out(s, { t: 'unheld' });
        m.dSt = true;
        this.snd(m, it.t === 'credit' ? 'coins' : snd, 8);
      };
    const bad = (x) => {
      if (x) this.sys(m, x);
      this.dropHeld(m);
    };
    if (q.id) {
      const o = this.mobs.get(q.id);
      if (o?.veh && o.equip.pack && this.vehKey(o, m)) q = { c: o.equip.pack };
      else if (o) {
        if (dist(m, o) > 2 && o !== m) return bad('È troppo lontano.');
        if (o === m) {
          m.hold = null;
          this.out(s, { t: 'unheld' });
          this.giveItem(m, it);
          this.snd(m, 'drop', 8);
          return;
        }
        if (o.pl && !o.dead) {
          m.hold = null;
          this.out(s, { t: 'unheld' });
          return this.startTrade(m, o, it);
        }
        if (this.npcGive(m, o, it)) return done('coins');
        return bad();
      }
      const i = q.id && this.items.get(q.id);
      if (q.id && !i) return bad();
      if (q.id) {
        if (!this.reach(m, i)) return bad('Non ci arrivi.');
        if (i.t === 'deck' && it.t === 'shard') {
          if (i.sp.includes(it.sp)) return bad('Il programma è già nel cyberdeck.');
          i.sp.push(it.sp);
          it.n--;
          m.hold = null;
          this.out(s, { t: 'unheld' });
          if (it.n > 0) this.giveItem(m, it);
          else this.items.delete(it.id);
          this.itemChanged(i);
          this.sys(m, `Hai installato ${SPELLS[i.sp.at(-1)].n}.`, '#40f0ff');
          this.snd(m, 'type');
          this.sendDeck(m, i);
          return;
        }
        if (i.items && !i.lk) q = { c: i.id };
        else if (i.c && this.items.get(i.c)) q = { c: i.c, px: i.px, py: i.py };
        else if (i.gnd) q = { x: i.x, y: i.y };
        else return bad();
      }
    }
    if (q.c) {
      const c = this.items.get(q.c);
      if (!c || !c.items || !this.reach(m, c)) return bad('Non ci arrivi.');
      const root = this.root(c);
      if (c.lk) return bad('È chiuso a chiave.');
      if (c.lock && !this.canAccess(c, m)) return bad('Non puoi metterlo lì.');
      if (root.equip && root !== m && !((root.owner === m.id || (root.veh && this.vehKey(root, m))) && !root.pl))
        return bad('Non puoi metterlo lì.');
      if (root.tb && root.tb !== m.id) return bad();
      if (c.t === 'corpse' && c.player && c.player !== m.id) return bad();
      let p = c;
      for (let g = 0; p && g++ < 20; p = this.items.get(p.c)) if (p === it) return bad();
      const stack =
        ITEMS[it.t].st &&
        c.items.some((k) => {
          const o = this.items.get(k);
          return o && stackKey(o) === stackKey(it);
        });
      if (c.items.length >= PACK_MAX && !stack) return bad('È pieno.');
      if (c.t === 'trashbin') {
        this.sys(m, 'L’inceneritore lo polverizza.');
        this.items.delete(it.id);
        for (const k of it.items || []) this.del(this.items.get(k));
        this.snd(m, 'burn');
        return done('burn');
      }
      if (root.owner === m.id && root.vendor === 'player') return bad();
      if (root.tb) this.tradeTouched(root.tb);
      this.putIn(it, c, q.px, q.py);
      return done();
    }
    const x = q.x | 0,
      y = q.y | 0;
    if (cheb(m.x, m.y, x, y) > 2) return bad('È troppo lontano.');
    if (
      this.map.blocked(x, y) ||
      !this.map.los(m.x, m.y, x, y) ||
      (ITEMS[it.t].blk && (this.tileBlocked(x, y) || this.occupied({}, x, y)))
    )
      return bad('Non puoi metterlo lì.');
    const hs = this.map.houseAt(x, y);
    if (hs && !this.isFriend(this.houses.get(hs.id), m)) return bad('Questa casa non è tua.');
    it.bl && this.sys(m, 'Attenzione: hai lasciato a terra un oggetto personale.', '#ffb03a');
    this.ground(it, x, y);
    done();
  },

  // --- Scambio sicuro ------------------------------------------------------------------------------------------------------
  startTrade(a, b, it) {
    if (a.trade || b.trade) {
      this.sys(a, 'C’è già uno scambio in corso.');
      return this.giveItem(a, it);
    }
    const sa = this.sess(a),
      sb = this.sess(b);
    if (!sa || !sb) return this.giveItem(a, it);
    const mk = (m) => this.item('bag', { ns: 1, tb: m.id, x: m.x, y: m.y });
    const A = mk(a),
      B = mk(b);
    a.trade = { other: b.id, box: A.id, ok: 0 };
    b.trade = { other: a.id, box: B.id, ok: 0 };
    for (const s of [sa, sb]) {
      s.open.set(A.id, 1);
      s.open.set(B.id, 1);
    }
    this.out(sa, { t: 'trade', a: 'open', box: A.id, obox: B.id, n: this.nameOf(b) });
    this.out(sb, { t: 'trade', a: 'open', box: B.id, obox: A.id, n: this.nameOf(a) });
    this.putIn(it, A);
  },
  tradeTouched(id) {
    const m = this.mobs.get(id);
    if (!m?.trade) return;
    const o = this.mobs.get(m.trade.other);
    m.trade.ok = 0;
    if (o?.trade) o.trade.ok = 0;
    this.tradeState(m);
    if (o) this.tradeState(o);
  },
  tradeState(m) {
    const o = this.mobs.get(m.trade?.other),
      s = this.sess(m);
    if (s && o?.trade) this.out(s, { t: 'trade', a: 'st', me: m.trade.ok, ot: o.trade.ok });
  },
  tradeMsg(m, q) {
    if (!m.trade) return;
    if (q.a === 'cancel') return this.cancelTrade(m);
    const o = this.mobs.get(m.trade.other);
    if (!o?.trade) return this.cancelTrade(m);
    m.trade.ok = q.v ? 1 : 0;
    if (!(m.trade.ok && o.trade.ok)) {
      this.tradeState(m);
      this.tradeState(o);
      return;
    }
    const A = this.items.get(m.trade.box),
      B = this.items.get(o.trade.box);
    const ia = [...A.items],
      ib = [...B.items];
    for (const i of ia) this.giveItem(o, this.items.get(i));
    for (const i of ib) this.giveItem(m, this.items.get(i));
    this.snd(m, 'coins');
    this.endTrade(m, o);
  },
  cancelTrade(m) {
    if (!m.trade) return;
    const o = this.mobs.get(m.trade.other) || this.players.get(m.trade.other);
    for (const p of [m, o])
      if (p?.trade) {
        const b = this.items.get(p.trade.box);
        if (b) for (const i of [...b.items]) this.giveItem(p, this.items.get(i));
      }
    this.endTrade(m, o);
  },
  endTrade(m, o) {
    for (const p of [m, o])
      if (p?.trade) {
        const b = p.trade.box;
        p.trade = null;
        this.items.delete(b);
        for (const s of this.sessions) s.open.delete(b);
        const s = this.sess(p);
        if (s) this.out(s, { t: 'trade', a: 'close' });
        p.dSt = true;
      }
  },

  // --- Doppio clic ----------------------------------------------------------------------------------------------------------------
  useObject(m, id, q) {
    const o = this.mobs.get(id);
    if (o) {
      if (m.ride && o !== m) return;
      if (o.veh) return m.dead ? undefined : this.useVeh(m, o, q?.go);
      if (o === m && m.ride) return this.leaveRide(m);
      if (o.pl && o !== m && veh(o) && !m.war && !m.dead) return this.rideWith(m, o);
      if (o === m) {
        if (m.mount && !m.war) return this.dismount(m);
        return this.paperdoll(m, m, m.s);
      }
      if (!this.canSee(m, o)) return;
      if (m.war && !m.dead && !o.vendor) return this.attack(m, o);
      if (o.hero && !m.dead) return this.heroTalk(m, o);
      if (o.vendor && !m.dead) return dist(m, o) <= 6 ? this.vendorMenu(m, o) : this.sys(m, 'È troppo lontano.');
      if (o.owner === m.id && !o.pl && !m.dead) {
        if (MOBS[o.tp].mount) return this.mountUp(m, o);
        if (o.equip.pack && dist(m, o) <= 2)
          return this.openCont(m, this.items.get(o.equip.pack), `Carico di ${this.nameOf(o)}`);
      }
      if (MOBS[o.tp]?.mount && !o.owner) return this.sys(m, 'Non puoi montarla: prima devi domarla o comprarne una.');
      if (o.human || o.pl) this.paperdoll(m, o, m.s);
      return;
    }
    const it = this.items.get(id);
    if (!it) return;
    const T = ITEMS[it.t];
    if (it.t === 'housesign') return dist(m, it) <= 8 ? this.houseGump(m, this.houses.get(it.hs)) : null;
    if (m.dead) return this.sys(m, 'Da morto non puoi farlo.');
    if (this.now < (m.para || 0)) return;
    const root = this.root(it);
    if (!root) return;
    if (root.vendor === 'player' && root.pv) return this.vendorItem(m, root, it);
    if (root.pl && root !== m) return this.snoop(m, root, it);
    if (root.equip && root !== m && root.owner !== m.id && !(root.veh && this.vehKey(root, m))) return;
    if (!this.reach(m, it)) return this.sys(m, 'Non ci arrivi.');
    if (it.t === 'door') return this.useDoor(m, it);
    if (it.lock && T.u && !this.canUse(it, m)) return this.sys(m, 'Non hai accesso a questo oggetto.');
    if (it.t === 'memory') return this.readMemory(m, it.mi, it);
    if (it.items) return this.openBox(m, it);
    const u = USE[T.u];
    if (u) {
      if (T.u !== 'deck') this.reveal(m);
      return u(this, m, it, T);
    }
    if (T.ly && root === m) {
      if (it.c === m.id) {
        if (T.blade) return this.carve(m, it);
        return;
      }
      if (this.equip(m, it)) this.snd(m, 'equip');
    }
  },
  openBox(m, it) {
    if (it.lk) {
      this.sys(m, 'È chiuso a chiave.');
      this.snd(m, 'locked');
      return;
    }
    if (it.sec && !this.canAccess(it, m)) return this.sys(m, 'È un contenitore protetto.');
    if (it.trap) {
      const p = it.trap;
      it.trap = 0;
      this.fx('boom', { x: m.x, y: m.y });
      this.snd(m, 'trap');
      this.snd(m, 'boom');
      this.sys(m, 'Era una trappola!', '#ff5a7a');
      this.damage(m, 10 + p * 12, m, 'trap');
      if (m.dead) return;
    }
    if (it.t === 'pod') this.podOpened(m, it);
    if (it.fix) this.chestOpened(it);
    this.openCont(m, it);
    this.snd(m, it.t === 'corpse' ? 'cloth' : ITEMS[it.t].cont === 'pack' || it.t === 'bag' ? 'bag' : 'box', 8);
  },
  snoop(m, o, it) {
    if (dist(m, o) > 1) return this.sys(m, 'È troppo lontano.');
    if (!it.items) return;
    if (it.t === 'bankbox') return;
    if (this.now < (m.nextSkill || 0)) return this.sys(m, 'Devi aspettare un momento.');
    m.nextSkill = this.now + 1000;
    if (this.check(m, 'snooping', 0, 100)) {
      m.snoopT = o.id;
      this.openCont(m, it, `Zaino di ${this.nameOf(o)}`);
    } else {
      this.sys(m, 'Non riesci a sbirciare nello zaino.');
      if (chance(0.5)) this.sys(o, `${this.nameOf(m)} sta cercando di guardare nel tuo zaino!`, '#ffb03a');
    }
  },
  useDoor(m, it) {
    if (it.hs) {
      const h = this.houses.get(it.hs);
      if (h && !it.o && !h.pub && !this.isFriend(h, m)) {
        this.sys(m, 'La porta è chiusa a chiave.');
        this.snd(m, 'locked');
        return;
      }
      if (h && this.isFriend(h, m)) h.last = Date.now();
    }
    if (it.o) {
      for (const o of this.mobsNear(it.x, it.y, 0)) if (!o.dead) return;
      for (const o of this.itemsNear(it.x, it.y, 0)) if (o !== it) return;
    }
    this.unblock(it);
    it.o = it.o ? 0 : 1;
    this.block(it);
    this.itemChanged(it);
    this.snd(it, it.o ? 'door' : 'door2');
    this.anim(m, 'give', 420);
    if (it.o) {
      const close = () => {
        if (!it.o || !this.items.has(it.id)) return;
        for (const o of this.mobsNear(it.x, it.y, 0)) return void this.after(4000, close);
        it.o = 0;
        this.block(it);
        this.itemChanged(it);
        this.snd(it, 'door2');
      };
      this.after(12000, close);
    }
  },
  useStatic(m, x, y) {
    const s = this.map.s(x, y);
    if (!s) return;
    const T = STATICS[s];
    if (cheb(m.x, m.y, x, y) > 3 || !T.use) return;
    if (T.use === 'res') {
      if (m.dead) {
        if (this.isCrim(m)) return this.sys(m, 'La capsula rifiuta i criminali.');
        return this.offerRes(m, 'La capsula di clonazione');
      }
      return this.sys(m, 'Una capsula di clonazione: serve solo ai morti.');
    }
    if (T.use === 'gate') return this.gateMenu(m, x, y);
    if (m.dead) return;
    if (T.use === 'pump') return this.pump(m);
    if (T.use === 'car') return this.stealCar(m, x, y);
    if (T.use === 'bank') return this.openBank(m);
    if (T.use === 'bounty') return this.bountyBoard(m);
    if (T.use === 'dummy') return this.dummy(m, x, y, T.key === 'target');
    if (T.use === 'loom') return USE.loom(this, m);
    if (T.use === 'vending') return this.vending(m);
    if (T.use === 'arcade') return USE.arcade(this, m);
    if (T.use === 'jukebox') return USE.jukebox(this, m, { x, y });
  },
  dummy(m, x, y, range) {
    if (this.now < (m.nextSwing || 0)) return;
    const w = this.weapon(m),
      W = w ? ITEMS[w.t].wp : null;
    if (range !== !!W?.ammo)
      return this.sys(m, range ? 'Serve un’arma da fuoco.' : 'Usa un’arma da mischia o i pugni.');
    if (cheb(m.x, m.y, x, y) > 1 && !range) return this.sys(m, 'È troppo lontano.');
    m.nextSwing = this.now + 2500;
    m.d = dirTo(m.x, m.y, x, y);
    this.anim(m, range ? 'shoot' : w && ITEMS[w.t].two ? 'atk2' : 'atk');
    this.near(m.x, m.y, { t: 'mv', id: m.id, x: m.x, y: m.y, d: m.d, r: 0 });
    if (range) this.snd(m, shotSound(w.t));
    else this.snd(m, 'sw_' + strike(w?.t)[0]);
    this.after(range ? 90 : 210, () => this.snd({ x, y }, range ? 'hs_metal' : `h_${strike(w?.t)[1]}_metal`));
    const k = this.fightSkill(m);
    if (this.skill(m, k) >= 25) return this.sys(m, 'Hai già imparato tutto quello che un manichino può insegnarti.');
    this.gain(m, k, 0.5, true);
    this.check(m, 'tactics', 0, 25);
  },
  vending(m) {
    this.gump(
      m,
      {
        key: 'vend',
        ti: 'Distributore automatico',
        w: 300,
        el: [
          {
            k: 'list',
            l: [
              ['ration', 6],
              ['noodles', 12],
              ['pizza', 9],
              ['beer', 9],
            ].map(([t, p]) => ({ ic: t, x: ITEMS[t].n, s: `${p} crediti`, b: [[t, 'Compra']] })),
          },
        ],
      },
      (b) => {
        const P = { ration: 6, noodles: 12, pizza: 9, beer: 9 }[b];
        if (!P) return;
        if (!this.pay(m, P, false)) return this.sys(m, 'Crediti insufficienti.');
        this.give(m, b, 1);
        this.snd(m, 'vending');
        this.vending(m);
      },
    );
  },

  // --- Raccolta -----------------------------------------------------------------------------------------------------------------------
  vein(x, y) {
    const cx = x >> 3,
      cy = y >> 3,
      h = hash2(cx, cy, 31) * 100;
    let a = 0;
    for (let i = METALS.length - 1; i > 0; i--) {
      a += METALS[i].w * 0.55;
      if (h < a) return i;
    }
    return 0;
  },
  bankAt(kind, x, y, max) {
    const k = `${kind}${x >> 3},${y >> 3}`;
    let b = this.harvest.get(k);
    if (!b || this.now > b.t) {
      b = { n: rnd(max >> 1, max), t: this.now + 15 * 60000 };
      this.harvest.set(k, b);
    }
    return b;
  },
  gather(m, it, r, o) {
    if (!r || cheb(m.x, m.y, r.x, r.y) > o.range) return this.sys(m, 'È troppo lontano.');
    if (m.busy > this.now) return;
    const X = m.x,
      Y = m.y;
    let left = o.rep;
    const go = () => {
      if (m.dead || m.x !== X || m.y !== Y || !this.items.has(it.id) || this.root(it) !== m || !this.sess(m)) return;
      m.busy = this.now + o.ms;
      m.d = dirTo(m.x, m.y, r.x, r.y);
      this.near(m.x, m.y, { t: 'an', id: m.id, a: o.anim, d: m.d, ms: o.ms, w: it.t });
      this.after(o.ms * (o.at ?? 0.52), () => this.snd(r, o.snd));
      this.after(o.ms, () => {
        if (m.dead || m.x !== X || m.y !== Y || !this.items.has(it.id)) return;
        m.busy = 0;
        const b = this.bankAt(o.kind, r.x, r.y, o.max);
        if (b.n <= 0) return this.sys(m, o.empty);
        const ok = o.done(b);
        if (ITEMS[it.t].uses && --it.uses <= 0) {
          this.sys(m, 'Il tuo attrezzo si è consumato.', '#ff5a7a');
          this.snd(m, 'break');
          this.del(it);
          return;
        }
        if (ok !== 'stop' && --left > 0) go();
      });
    };
    go();
  },
  mine(m, it) {
    this.target(m, { k: 'any' }, (r) => {
      if (!r) return;
      const st = r.s ? STATICS[r.s] : null;
      if (!(st?.mine || r.g === G.ROCK)) return this.sys(m, 'Qui non c’è metallo da recuperare.');
      this.gather(m, it, r, {
        kind: 'm',
        range: 2,
        ms: 1700,
        anim: 'mine',
        snd: 'mine',
        rep: 5,
        max: 34,
        empty: 'Qui non c’è più metallo.',
        done: (b) => {
          const sk = this.skill(m, 'mining');
          let v = this.vein(r.x, r.y);
          if (METALS[v].sk > sk || chance(0.35)) v = 0;
          if (this.weight(m) > this.maxWeight(m) + 30) {
            this.sys(m, 'Sei troppo carico.');
            return 'stop';
          }
          if (
            this.check(m, 'mining', Math.max(0, METALS[v].sk - 25), Math.max(100, METALS[v].sk + 25)) ||
            (v === 0 && chance(0.25 + sk / 200))
          ) {
            b.n--;
            this.give(m, 'ore', 1, v ? { m: v } : {});
            this.sys(m, `Recuperi un rottame di ${METALS[v].n.toLowerCase()}.`);
            if (chance(0.012)) {
              this.give(m, pick(['gem', 'ruby', 'starsap']), 1);
              this.sys(m, 'Trovi un cristallo!', '#40f0ff');
            }
          } else this.sys(m, 'Smuovi le macerie ma non trovi metallo utile.');
        },
      });
    });
  },
  chop(m, it) {
    this.target(m, { k: 'any' }, (r) => {
      if (!r) return;
      if (!(r.s && STATICS[r.s].chop)) return this.sys(m, 'Non puoi ricavarne polimeri.');
      this.gather(m, it, r, {
        kind: 'l',
        range: 2,
        ms: 1800,
        anim: 'sawing',
        at: 0.12,
        snd: 'saw',
        rep: 4,
        max: 45,
        empty: 'Non c’è più polimero da tagliare.',
        done: (b) => {
          if (this.check(m, 'lumber', 0, 100) || chance(0.3)) {
            const n = Math.min(b.n, rnd(4, 10));
            b.n -= n;
            this.give(m, 'polymer', n);
            this.sys(m, 'Metti dei polimeri nello zaino.');
          } else this.sys(m, 'Tagli per un po’ senza ottenere polimero utile.');
        },
      });
    });
  },
  fish(m, it) {
    if (it.c !== m.id && !this.equip(m, it)) return;
    this.target(m, { k: 'loc' }, (r) => {
      if (!r) return;
      if (!isWater(r.g) && r.g !== G.BRIDGE) return this.sys(m, 'Qui non c’è acqua.');
      if (!this.map.los(m.x, m.y, r.x, r.y)) return;
      this.fx('splash', { x: r.x, y: r.y });
      this.gather(m, it, r, {
        kind: 'f',
        range: 5,
        ms: 7000,
        anim: 'fish',
        at: 0.91,
        snd: 'reel',
        rep: 1,
        max: 20,
        empty: 'I pesci non abboccano più qui.',
        done: (b) => {
          const sk = this.skill(m, 'fishing');
          if (this.check(m, 'fishing', 0, 100) || chance(0.3)) {
            b.n--;
            if (this.seaCatch(m, r)) return;
            if (sk > 40 && chance(0.06)) {
              const c = this.item('box', { lk: 0, nm: 'cassa ripescata' });
              this.giveItem(m, c);
              this.putIn(this.item('credit', { n: rnd(60, 300) }), c);
              this.putIn(this.randomLoot(3), c);
              this.sys(m, 'Hai ripescato una cassa!', '#40f0ff');
            } else if (chance(0.08)) {
              this.give(m, pick(['boots', 'bottle' in ITEMS ? 'bottle' : 'vial', 'circuit']), 1);
              this.sys(m, 'Hai pescato... spazzatura.');
            } else {
              this.give(m, 'fish', 1);
              this.sys(m, 'Hai preso un pesce mutante.');
            }
            if (sk > 60 && chance(0.03)) {
              const p = this.freeNear(m.x, m.y, 2);
              if (p) {
                const e = this.spawnMob('waterele', p[0], p[1]);
                e.combatant = m.id;
                this.sys(m, 'Qualcosa di grosso emerge dall’acqua!', '#ff5a7a');
              }
            }
          } else this.sys(m, 'Non abbocca niente.');
        },
      });
    });
  },
  carve(m, w) {
    this.target(m, { k: 'item' }, (r) => {
      const c = r?.i;
      if (!c) return;
      if (c.t === 'fish') return USE.fishcut(this, m, c);
      if (c.t !== 'corpse' || dist(m, c) > 2) return this.sys(m, 'Non puoi usare la lama su questo.');
      if (c.carved) return this.sys(m, 'Non c’è altro da recuperare.');
      this.anim(m, 'carve', 1300);
      this.snd(m, 'carve');
      if (c.player) {
        c.carved = 1;
        const v = this.players.get(c.player);
        const h = this.item('implant', { nm: `impianto cranico di ${c.vic}`, who: c.player });
        this.putIn(h, c);
        this.putIn(this.item('rawmeat', { n: 2 }), c);
        if (c.inn && c.player !== m.id) this.makeCriminal(m);
        return void v;
      }
      const K = MOBS[c.tp]?.carve;
      if (!K) return this.sys(m, 'Non c’è niente da recuperare.');
      c.carved = 1;
      for (const t in K) this.putIn(this.item(t, { n: K[t] }), c);
      this.sys(m, 'Smonti il corpo e lasci i materiali sul posto.');
      this.openCont(m, c);
    });
  },

  // --- Fabbricazione ----------------------------------------------------------------------------------------------------------------------------
  craftGump(m, sys, tool) {
    const s = this.sess(m);
    if (!s) return;
    const C = CRAFTS[sys];
    if (C.near.length)
      for (const n of C.near)
        if (!this.isNear(m, n))
          return this.sys(
            m,
            n === 'heat'
              ? 'Serve una fonte di calore vicina.'
              : n === 'forge'
                ? 'Devi essere vicino a una fornace.'
                : 'Devi essere vicino a un banco da fabbro.',
          );
    m.craftTool = tool.id;
    this.out(s, { t: 'craft', sys, tool: tool.id });
    this.craftInv(m);
  },
  craftInv(m) {
    const s = this.sess(m),
      p = this.pack(m);
    if (!s || !p) return;
    const c = {},
      me = {};
    for (const it of this.deep(p)) {
      if (ITEMS[it.t].st) c[it.t] = (c[it.t] || 0) + it.n;
      if (it.t === 'ingot') me[it.m || 0] = (me[it.m || 0] || 0) + it.n;
    }
    this.out(s, { t: 'cinv', c, me });
  },
  craft(m, rid, metal, toolId) {
    const tool = this.items.get(toolId || m.craftTool);
    if (!tool || this.root(tool) !== m || m.dead) return;
    if (m.busy > this.now) return;
    const sys = ITEMS[tool.t].craft;
    if (!sys) return;
    if (rid === 'smelt' || rid === 'repair') return this.smeltRepair(m, rid, sys, tool);
    const r = RECIPES[rid];
    if (!r || r.sys !== sys) return;
    const C = CRAFTS[sys];
    for (const n of C.near) if (!this.isNear(m, n)) return this.sys(m, 'Sei troppo lontano dall’attrezzatura.');
    if (!C.metal || !r.res.ingot) metal = 0;
    const M0 = METALS[metal] || METALS[0],
      sk = this.skill(m, C.skill),
      ch = craftChance(sk, r, metal ? M0.sk : 0);
    if (ch <= 0) return this.sys(m, 'Non sei abbastanza abile per questo.');
    if (r.mana && m.mana < r.mana) return this.sys(m, 'Banda insufficiente.');
    if (r.spell && !this.knows(m, r.spell)) return this.sys(m, 'Devi avere il programma nel tuo cyberdeck.');
    for (const k in r.res)
      if (this.count(m, k, k === 'ingot' ? metal : null) < r.res[k])
        return this.sys(m, `Ti manca del materiale: ${ITEMS[k].np || ITEMS[k].n}.`);
    m.busy = this.now + 1700;
    {
      const [a, w, t1, t2] =
        sys === 'smith'
          ? ['smith', 'smithhammer', 295, 995]
          : sys === 'inscribe'
            ? ['type', 0, 60, 760]
            : ['craft', 0, 60, 760];
      if (w)
        for (let y = -2; y <= 2; y++)
          for (let x = -2; x <= 2; x++)
            if (this.map.s(m.x + x, m.y + y) === S.anvil) m.d = dirTo(m.x, m.y, m.x + x, m.y + y);
      this.near(m.x, m.y, { t: 'an', id: m.id, a, ms: 1400, w: w || undefined, d: m.d });
      for (const q of [t1, t2]) this.after(q, () => this.snd(m, C.snd));
    }
    this.after(1500, () => {
      m.busy = 0;
      if (m.dead || !this.items.has(tool.id)) return;
      const ok = Math.random() < ch;
      if (sk < r.s[1]) this.gain(m, C.skill, ch, ok);
      for (const k in r.res)
        if (!this.consume(m, k, ok ? r.res[k] : Math.max(1, Math.ceil(r.res[k] / 2)), k === 'ingot' ? metal : null))
          return;
      if (r.mana) {
        m.mana = Math.max(0, m.mana - r.mana);
        m.dSt = true;
      }
      if (--tool.uses <= 0) {
        this.del(tool);
        this.sys(m, 'Il tuo attrezzo si è consumato.', '#ff5a7a');
      }
      if (!ok) {
        this.sys(m, 'Non sei riuscito a creare l’oggetto e hai perso del materiale.', '#ffb03a');
        this.snd(m, 'break');
        return this.craftInv(m);
      }
      const T = ITEMS[r.out],
        o = {};
      if (metal && !T.st) o.m = metal;
      if (r.spell) o.sp = r.spell;
      if (T.dye && r.res.cloth) {
        const c = this.lastCloth;
        if (c) o.h = c;
      }
      let q = 0;
      if (r.ex && (T.wp || T.ar || T.cloth || T.furn)) {
        const ex = clamp((sk - r.s[0] - 40) / 200 + (sk >= 100 ? 0.1 : 0), 0, 0.45);
        if (chance(ex)) q = 1;
        else if (ch < 0.6 && chance(0.15)) q = -1;
      }
      if (q) o.q = q;
      if (q === 1 && sk >= 100) o.by = m.name;
      const it = this.give(m, r.out, r.n, o);
      this.crafted(m, it, r, tool);
      if (T.hp && it.mhp) {
        it.mhp = it.hp = T.hp + q * 10 + (metal ? metal * 4 : 0);
      }
      this.sys(
        m,
        q === 1 ? `Un lavoro eccezionale: ${recipeName(r)}.` : `Hai creato: ${recipeName(r)}.`,
        q === 1 ? '#ffe14d' : '#7de8ff',
      );
      this.snd(m, 'crafted');
      this.craftInv(m);
    });
  },
  smeltRepair(m, k, sys, tool) {
    this.target(m, { k: 'item' }, (r) => {
      const i = r?.i;
      if (!i || this.root(i) !== m) return this.sys(m, 'Deve essere nel tuo zaino.');
      const T = ITEMS[i.t],
        rec = RECIPES[`${sys}:${i.t}`];
      if (!rec) return this.sys(m, 'Non puoi lavorare questo oggetto.');
      if (k === 'smelt') {
        if (!rec.res.ingot) return this.sys(m, 'Non si può fondere.');
        if (i.c === m.id) return this.sys(m, 'Prima devi toglierlo.');
        const n = Math.max(1, Math.floor(rec.res.ingot * 0.66));
        this.snd(m, 'burn');
        const mt = i.m || 0;
        this.del(i);
        this.give(m, 'ingot', n, mt ? { m: mt } : {});
        this.sys(m, 'Fondi l’oggetto e recuperi dei lingotti.');
        return this.craftInv(m);
      }
      if (!i.mhp || i.hp >= i.mhp) return this.sys(m, 'È già in perfette condizioni.');
      const ch = craftChance(this.skill(m, CRAFTS[sys].skill), rec) + 0.2;
      this.snd(m, CRAFTS[sys].snd);
      if (Math.random() < ch) {
        i.hp = i.mhp;
        this.sys(m, 'Hai riparato l’oggetto.', '#7de8ff');
      } else {
        i.mhp--;
        i.hp = Math.min(i.hp, i.mhp);
        this.sys(m, 'Riparazione fallita: l’oggetto si è indebolito.', '#ffb03a');
        if (i.mhp <= 0) this.del(i);
      }
      if (T.uses && --tool.uses <= 0) this.del(tool);
      m.arCache = null;
    });
  },

  // --- Garze ------------------------------------------------------------------------------------------------------------------------------------------
  bandageStart(m, it) {
    this.target(m, { k: 'mob' }, (r) => {
      const t = r?.m;
      if (!t || !this.items.has(it.id)) return;
      if (dist(m, t) > 1) return this.sys(m, 'È troppo lontano.');
      if (!t.pl && !t.owner && !t.npc) return this.sys(m, 'Non puoi curarlo.');
      if (t.pl && t.dead && !(this.skill(m, 'healing') >= 80 && this.skill(m, 'anatomy') >= 80))
        return this.sys(m, 'Non sei abbastanza esperto per rianimare qualcuno.');
      if (!t.dead && t.hits >= t.maxHits && !t.poison) return this.sys(m, 'Non ha bisogno di cure.');
      if (!this.beneficial(m, t)) return;
      this.use1(it);
      const dx = this.stat(m, 'dex'),
        ms = t === m ? Math.max(4000, 9400 + 60 * (120 - dx) * 1) : dx >= 100 ? 3000 : dx >= 40 ? 4000 : 5000;
      m.bandage = { at: this.now + (t.dead ? 10000 : ms), t: t.id, slips: 0 };
      this.sys(m, 'Inizi ad applicare le bende.');
      if (t !== m) this.sys(t, `${this.nameOf(m)} inizia a curarti.`);
      this.out(m.s, { t: 'band', ms: m.bandage.at - this.now });
      this.snd(m, 'cloth', 6);
      this.anim(m, t === m ? 'band' : 'tend', Math.min(4200, m.bandage.at - this.now));
    });
  },
  bandageDone(m) {
    const b = m.bandage;
    m.bandage = null;
    const t = this.mobs.get(b.t);
    if (!t || t.gone) return;
    if (dist(m, t) > 1) return this.sys(m, 'Non sei rimasto abbastanza vicino.');
    const pet = !t.pl && !t.npc,
      k1 = pet ? 'vet' : 'healing',
      k2 = pet ? 'lore' : 'anatomy',
      h = this.skill(m, k1),
      a = this.skill(m, k2);
    if (chance(0.5)) this.give(m, 'medikit_d', 1);
    if (t.dead) {
      if (this.checkP(m, k1, (h - 68) / 50 - b.slips * 0.02)) {
        this.offerRes(t, m.name);
        this.sys(m, 'Riesci a riavviare il paziente!');
      } else this.sys(m, 'Non riesci a rianimare il paziente.');
      return;
    }
    if (t.poison) {
      if (h >= 60 && a >= 60 && this.checkP(m, k1, (h - 30) / 50 - t.poison.lv * 0.1 - b.slips * 0.02)) {
        this.curePoison(t);
        this.sys(m, 'Hai neutralizzato la tossina.');
      } else this.sys(m, 'Non riesci a neutralizzare la tossina.');
      return;
    }
    const c = clamp((h + 30) / 115 - b.slips * 0.02, 0.05, 1);
    this.check(m, k2, 0, 120);
    if (this.checkP(m, k1, c)) {
      let n = a / 5 + h / 5 + 3 + Math.random() * (h * 0.3 + 7);
      if (b.slips) n -= b.slips * n * 0.15;
      n = Math.max(1, n);
      if (pet) n *= 1.4;
      this.heal(t, n);
      this.sys(m, n < 4 ? 'Le bende aiutano appena.' : 'Hai finito di applicare le bende.');
      this.snd(m, 'cloth', 6);
    } else this.sys(m, 'Le bende non sono servite a molto.');
  },

  // --- Abilità attive ------------------------------------------------------------------------------------------------------------------------------------
  useSkill(m, k) {
    if (!SKILLS[k]?.use || m.dead) return;
    if (this.now < (m.nextSkill || 0)) return this.sys(m, 'Devi aspettare un momento prima di usare un’altra abilità.');
    if (this.now < (m.para || 0)) return;
    m.nextSkill = this.now + 1000;
    if (!['hiding', 'stealth', 'meditation', 'stealing'].includes(k)) this.reveal(m);
    SKILL_USE[k](this, m);
  },
  instrument(m) {
    const p = this.pack(m);
    for (const it of this.deep(p)) if (ITEMS[it.t].u === 'instrument') return it;
    return null;
  },
  playMusic(m, it) {
    const ok = this.check(m, 'music', 0, 100);
    this.anim(m, 'play', 1700, it.t === 'keytar' ? 'keytar' : 0);
    this.snd(m, ok ? (it.t === 'drumpad' ? 'drumpad' : 'keytar') : 'badmusic', 16);
    return ok;
  },
  poly(m, r, fn) {
    const it = this.instrument(m);
    if (!it) return this.sys(m, 'Ti serve uno strumento.');
    m.nextSkill = this.now + 8000;
    if (!this.playMusic(m, it)) return this.sys(m, 'Suoni male, e non succede nulla.');
    fn(it);
  },

  // --- Voce --------------------------------------------------------------------------------------------------------------------------------------------------
  speech(m, text, kind) {
    text = text.replace(/[\u0000-\u001f]/g, '').trim();
    if (!text) return;
    if (this.now < (m.nextSay || 0)) return;
    m.nextSay = this.now + 250;
    const l = text.toLowerCase();
    if (l[0] === '[' || l[0] === '.') {
      if (this.emote(m, l.slice(1))) return;
      if (this.command(m, text.slice(1))) return;
    }
    if (l.startsWith('/g ') || text[0] === '\\') {
      const x = text.replace(/^(\/g |\\)/, '');
      if (!m.guild) return this.sys(m, 'Non fai parte di una gilda.');
      if (this.noVoice(m)) return;
      for (const s of this.sessions)
        if (s.mob?.guild === m.guild && this.hears(m, s.mob)) {
          this.out(s, { t: 'sys', x: `[Gilda] ${m.name}: ${x}`, w: ['Gilda', m.name, x], c: '#46e07a' });
          this.earmark(s, m, x, 'in gilda');
        }
      return;
    }
    if (/^\/p\s/.test(l)) return this.partySay(m, text.slice(3));
    if (/^\/(gruppo|group|party)$/.test(l)) return this.partyMenu(m);
    if (l.startsWith('/me ')) {
      this.emote(m, l.slice(4));
      return this.say(m, `*${text.slice(4)}*`, 'emote', 1);
    }
    // una riga che comincia con la barra è un comando: se è sbagliato si avvisa, invece di gridarlo in piazza
    if (/^\/\p{L}/u.test(l)) {
      if (!this.slash(m, text))
        this.sys(
          m,
          'Comando sconosciuto. In chat: /m Nome testo, /r testo, /g gilda, /p gruppo, /online, /amici, /ignora Nome, /segnala Nome motivo.',
          '#ffb03a',
        );
      return;
    }
    if (/^\*.+\*$/.test(l)) {
      this.emote(m, l.slice(1, -1));
      return this.say(m, text, 'emote', 1);
    }
    let k = kind;
    if (l.startsWith('! ')) {
      k = 'yell';
      text = text.slice(2);
    } else if (l.startsWith('; ')) {
      k = 'whisper';
      text = text.slice(2);
    }
    this.say(m, text, ['yell', 'whisper', 'emote'].includes(k) ? k : 'say', 1);
    if (!m.dead && !m.stealth) this.reveal(m);
    if (m.dead) return;
    if (/\b(guardie|guards)\b/.test(l)) this.callGuards(m);
    if (/(devo riflettere sui miei peccati|i must consider my sins)/.test(l)) this.sins(m);
    const c = l.match(
      /^(\S+(?: \S+)?)\s+(uccidi|attacca|uccidete|attaccate|kill|attack|segui|seguite|seguitemi|seguimi|follow|guardia|proteggi|proteggete|guard|protect|resta|restate|fermo|fermi|stay|wait|stop|vieni|venite|come|libero|liberi|release)\b/,
    );
    if (c) {
      const w = /^(tutti|all)$/.test(c[1]) ? 'tutti' : c[1],
        v = c[2],
        cmd = /uccid|attac|kill/.test(v)
          ? 'attack'
          : /segui|follow/.test(v)
            ? 'follow'
            : /guard|prote/.test(v)
              ? 'guard'
              : /rest|ferm|stay|wait/.test(v)
                ? 'stay'
                : v === 'stop'
                  ? 'stop'
                  : /ven|vien|come/.test(v)
                    ? 'come'
                    : 'free';
      if (this.petCommand(m, w, cmd)) return;
    }
    if (this.houseSpeech(m, l)) return;
    this.npcHear(m, l, text);
  },
  // gesti: [inchino, [saluta, [balla... oppure scritti fra asterischi
  emote(m, w) {
    const g = GESTI.find((q) => q[0].test(w));
    if (!g || m.dead) return false;
    if (this.now >= (m.nextEmo || 0)) {
      m.nextEmo = this.now + 700;
      this.anim(m, g[1], g[2]);
      if (!m.stealth) this.reveal(m);
    }
    return true;
  },
  helpStuck(m) {
    this.gump(
      m,
      {
        key: 'stuck',
        ti: 'Assistenza',
        w: 340,
        el: [
          {
            k: 'p',
            x: 'Sei incastrato? Il sistema può spostarti nella piazza della città più vicina. Servono 20 secondi fuori dal combattimento.',
          },
          ...(this.parcelStop(m, 1)
            ? [{ k: 'p', c: '#ffb03a', x: 'Hai una consegna in corso: se ti fai spostare, l’incarico salta.' }]
            : []),
          {
            k: 'btns',
            l: [
              ['go', 'Spostami'],
              ['no', 'Annulla'],
            ],
          },
        ],
      },
      (b) => {
        if (b !== 'go') return;
        if (this.now - (m.lastFight || 0) < 20000 || this.isCrim(m))
          return this.sys(m, 'Non puoi farlo mentre combatti o sei ricercato.');
        this.sys(m, 'Trasferimento fra 20 secondi: resta fermo.');
        const X = m.x,
          Y = m.y;
        this.after(20000, () => {
          if (!this.sess(m) || m.x !== X || m.y !== Y) return;
          let c = CITIES[0],
            d = 1e9;
          const lv = this.map.levelAt(m.x, m.y),
            px = lv ? lv.d.ex : m.x,
            py = lv ? lv.d.ey : m.y;
          for (const q of CITIES) {
            if (this.isRed(m) ? q.guard : !q.guard) continue;
            const e = cheb(px, py, q.cx, q.cy);
            if (e < d) {
              d = e;
              c = q;
            }
          }
          // la strada fa parte della consegna: chi la salta rinuncia alla paga
          if (this.parcelStop(m, 1)) this.endJob(m, 0);
          this.teleport(m, c.plaza.x + 9, c.plaza.y + 14);
        });
      },
    );
  },
  sendDeck(m, it) {
    const s = this.sess(m);
    if (s) this.out(s, { t: 'deck', id: it.id, sp: it.sp });
  },
};

// ================================================================================================ oggetti
const GESTI = [
  [/^((si )?inchin|bow)/, 'bow', 1900],
  [/^(fa (un )?cenno|(si )?salut|ciao|wave|greet)/, 'wave', 1700],
  [/^(attenti|saluto militare|attention)/, 'salute', 1500],
  [/^(ball|danc)/, 'dance', 6400],
  [/^(esult|cheer)/, 'cheer', 1900],
  [/^(indica|punta|point)/, 'point', 1100],
  [/^(ruggi|urla|roar|shout)/, 'roar', 1500],
  [/^(alza le spalle|boh|shrug)/, 'shrug', 1500],
  [/^(incrocia|braccia conserte|cross)/, 'cross', 5200],
  [/^((si )?stira|stretch)/, 'stretch', 2300],
];
const USE = {
  equip(w, m, it) {
    if (it.c !== m.id) w.equip(m, it);
  },
  mine: (w, m, it) => w.mine(m, it),
  chop: (w, m, it) => w.chop(m, it),
  fish: (w, m, it) => w.fish(m, it),
  craft(w, m, it, T) {
    w.craftGump(m, T.craft, it);
  },
  bandage: (w, m, it) => w.bandageStart(m, it),
  deck: (w, m, it) => w.sendDeck(m, it),
  shard(w, m, it) {
    w.castSpell(m, it.sp, it);
  },
  check(w, m, it) {
    if (!w.inBank(it)) return w.sys(m, 'Puoi incassarlo solo nella tua cassetta di sicurezza.');
    const b = w.items.get(m.bank);
    let v = it.val;
    w.del(it);
    while (v > 0) {
      const k = Math.min(v, 60000);
      w.putIn(w.item('credit', { n: k }), b);
      v -= k;
    }
    w.snd(m, 'coins');
  },
  ore(w, m, it) {
    if (!w.isNear(m, 'forge')) return w.sys(m, 'Devi essere vicino a una fornace.');
    const mt = METALS[it.m || 0],
      sk = w.skill(m, 'mining');
    if (sk < mt.sk) return w.sys(m, 'Non sai come lavorare questo metallo.');
    const n = it.n;
    w.snd(m, 'burn');
    if (mt.sk === 0 ? w.check(m, 'mining', -25, 50) || true : w.check(m, 'mining', mt.sk - 25, mt.sk + 25)) {
      const M0 = it.m;
      w.del(it);
      w.give(m, 'ingot', n * 2, M0 ? { m: M0 } : {});
      w.sys(m, `Fondi il rottame e ottieni ${n * 2} lingotti.`);
    } else {
      const l = Math.ceil(n / 2);
      it.n -= l;
      w.itemChanged(it);
      w.sys(m, 'Bruci parte del metallo.', '#ffb03a');
    }
  },
  ingot(w, m) {
    w.sys(m, 'Usa un martello da officina per lavorare i lingotti.');
  },
  bolt(w, m) {
    w.sys(m, 'Usa delle forbici per tagliare il rotolo.');
  },
  dirty(w, m, it) {
    if (!w.map.near(m.x, m.y, 'fountain', 3) && !w.near4Water(m)) return w.sys(m, 'Ti serve dell’acqua per lavarle.');
    const n = it.n;
    w.del(it);
    w.give(m, 'medikit', n);
    w.sys(m, 'Sterilizzi le bende.');
  },
  fishcut(w, m, it) {
    const n = it.n;
    w.del(it);
    w.give(m, 'rawfish', n * 4);
    w.sys(m, 'Tagli il pesce in filetti.');
    w.snd(m, 'carve');
  },
  eat(w, m, it, T) {
    if (m.food >= 20) return w.sys(m, 'Sei troppo sazio per mangiare ancora.');
    {
      const pt = it.pt;
      w.use1(it);
      if (pt) {
        w.sys(m, 'Ha un sapore orribile!', '#7dff5a');
        w.poisonMob(m, pt, m);
      }
    }
    m.food = Math.min(20, m.food + T.food);
    m.stam = Math.min(m.maxStam, m.stam + rnd(6, 10));
    m.dSt = true;
    w.anim(m, 'eat');
    w.snd(m, 'eat', 8);
    w.sys(m, m.food >= 20 ? 'Sei sazio.' : m.food > 12 ? 'Ti senti soddisfatto.' : 'Mangi, ma hai ancora fame.');
  },
  drink(w, m, it) {
    w.use1(it);
    m.stam = Math.min(m.maxStam, m.stam + 8);
    m.drunk = w.now + 40000;
    m.dSt = true;
    w.anim(m, 'drink');
    w.snd(m, 'drink', 8);
    if (chance(0.4)) w.after(1500, () => w.say(m, '*hic!*', 'emote'));
  },
  potion(w, m, it, T) {
    const P = T.pot;
    const drink = () => {
      w.use1(it);
      w.give(m, 'vial', 1);
      w.anim(m, 'inject');
      w.snd(m, 'inject', 8);
    };
    if (P.k === 'heal') {
      if (m.poison) return w.sys(m, 'Non puoi curarti mentre sei avvelenato.');
      if (m.hits >= m.maxHits) return w.sys(m, 'Sei già in piena salute.');
      if (w.now < (m.potT || 0)) return w.sys(m, 'Devi aspettare prima di un altro stimolante curativo.');
      m.potT = w.now + 10000;
      drink();
      w.heal(m, rnd(...P.a));
      w.fx('heal', { x: m.x, y: m.y, id: m.id });
    } else if (P.k === 'cure') {
      if (!m.poison) return w.sys(m, 'Non sei avvelenato.');
      drink();
      if (chance(clamp(1 - (m.poison.lv - P.a) * 0.4, 0.1, 1))) w.curePoison(m);
      else w.sys(m, 'L’antidoto non è bastato.');
    } else if (P.k === 'ref') {
      if (m.stam >= m.maxStam) return w.sys(m, 'Sei già al massimo delle energie.');
      drink();
      m.stam = Math.min(m.maxStam, m.stam + Math.ceil(m.maxStam * P.a));
      m.dSt = true;
    } else if (P.k === 'str' || P.k === 'dex') {
      drink();
      w.addMod(m, 'pot', P.k, P.a, 120000);
      w.fx('buff', { x: m.x, y: m.y, id: m.id });
    } else if (P.k === 'night') {
      drink();
      m.night = w.now + 20 * 60000;
      m.dSt = true;
    } else if (P.k === 'poison') w.sys(m, 'Usa l’abilità Tossine per applicarla a una lama.');
    else if (P.k === 'boom')
      w.target(m, { k: 'loc', bad: 1 }, (r) => {
        if (!r || !w.items.has(it.id) || cheb(m.x, m.y, r.x, r.y) > 11 || !w.map.los(m.x, m.y, r.x, r.y)) return;
        w.use1(it);
        w.anim(m, 'throw', 520);
        w.snd(m, 'sw_fist', 8);
        w.fx('proj', { x: m.x, y: m.y, to: [r.x, r.y], k2: 'bomb' });
        w.after(1100, () => {
          w.fx('boom', { x: r.x, y: r.y });
          w.snd(r, 'boom');
          for (const o of [...w.mobsNear(r.x, r.y, 2)])
            if (!o.dead && !o.vendor && w.canSee(m, o) && (o === m || w.harmful(m, o, true)))
              w.damage(o, rnd(...P.a) * (0.6 + w.skill(m, 'alchemy') / 250), m, 'magic');
        });
      });
  },
  scissors(w, m, it) {
    w.target(m, { k: 'any' }, (r) => {
      if (r?.m && MOBS[r.m.tp]?.wool) return w.shear(m, r.m);
      const i = r?.i;
      if (!i || w.root(i) !== m) return w.sys(m, 'Deve essere nel tuo zaino.');
      w.snd(m, 'snip', 8);
      const T = ITEMS[i.t];
      if (i.t === 'cloth') {
        const n = i.n;
        w.del(i);
        w.give(m, 'medikit', n);
        return w.sys(m, 'Ricavi delle bende.');
      }
      if (i.t === 'bolt') {
        const n = i.n,
          h = i.h;
        w.del(i);
        w.give(m, 'cloth', n * 50, h != null ? { h } : {});
        return;
      }
      if (i.t === 'hide') {
        const n = i.n;
        w.del(i);
        w.give(m, 'leather', n);
        return w.sys(m, 'Tagli la sintopelle.');
      }
      if ((T.mat === 'cloth' || T.mat === 'leather') && i.c !== m.id && !i.bl) {
        const rec = RECIPES['tailor:' + i.t],
          n = rec ? Math.max(1, Math.floor((rec.res.cloth || rec.res.leather || 2) / 2)) : 1;
        w.del(i);
        w.give(m, T.mat, n);
        return;
      }
      w.sys(m, 'Non puoi tagliarlo.');
    });
  },
  lockpick(w, m, it) {
    w.target(m, { k: 'item' }, (r) => {
      const i = r?.i;
      if (!i || !i.lk) return w.sys(m, 'Non è chiuso a chiave.');
      if (dist(m, w.root(i)) > 1) return w.sys(m, 'È troppo lontano.');
      const sk = w.skill(m, 'lockpick');
      if (sk < i.lk - 15) return w.sys(m, 'Questa serratura è oltre le tue capacità.');
      w.anim(m, 'lock', 1500);
      w.snd(m, 'lockpick');
      w.after(1600, () => {
        if (!w.items.has(it.id) || !i.lk) return;
        if (w.check(m, 'lockpick', i.lk - 15, i.lk + 35)) {
          i.lk = 0;
          i.pkd = m.name;
          w.itemChanged(i);
          w.sys(m, 'La serratura cede.', '#7de8ff');
          w.snd(m, 'unlock');
          w.unlocked(m, i);
        } else {
          w.sys(m, 'Non riesci ad aprirla.');
          if (chance(0.5)) {
            w.use1(it);
            w.sys(m, 'Rompi un grimaldello.');
            w.snd(m, 'break', 6);
          }
        }
      });
    });
  },
  dyes(w, m, it) {
    w.gump(
      m,
      {
        key: 'dye',
        ti: 'Tintura',
        w: 320,
        el: [
          { k: 'p', x: 'Scegli un colore, poi indica un vestito, un tessuto o un arredo.' },
          { k: 'pal', id: 'c', v: 0xff3ad0 },
          {
            k: 'btns',
            l: [
              ['ok', 'Applica'],
              ['no', 'Annulla'],
            ],
          },
        ],
      },
      (b, v) => {
        if (b !== 'ok') return;
        const h = clamp(Math.floor(+v.c || 0), 0, 0xffffff);
        w.target(m, { k: 'item' }, (r) => {
          const i = r?.i;
          if (!i || !w.items.has(it.id) || !ITEMS[i.t].dye || (w.root(i) !== m && !(i.lock && w.canUse(i, m))))
            return w.sys(m, 'Non puoi tingerlo.');
          i.h = h;
          w.itemChanged(i);
          if (i.c === m.id) w.lookChanged(m);
          w.snd(m, 'splash', 6);
        });
      },
    );
  },
  instrument(w, m, it) {
    if (w.now < (m.nextPlay || 0)) return;
    m.nextPlay = w.now + 1500;
    w.playMusic(m, it);
  },
  key(w, m, it) {
    w.target(m, { k: 'item' }, (r) => {
      const i = r?.i;
      if (!i || !ITEMS[i.t].key) return w.sys(m, 'Non ha una serratura.');
      if (dist(m, w.root(i)) > 2) return;
      if (!i.kid && !it.kid) {
        i.kid = it.kid = w.id();
        it.h = rnd(0x404040, 0xffffff);
        w.itemChanged(it);
      }
      if (i.kid !== it.kid) return w.sys(m, 'La chiave non corrisponde.');
      i.lk = i.lk ? 0 : 60;
      w.itemChanged(i);
      w.snd(m, i.lk ? 'locked' : 'unlock');
      w.sys(m, i.lk ? 'Chiudi la serratura.' : 'Apri la serratura.');
    });
  },
  tag(w, m, it) {
    if (!it.rx) return w.sys(m, 'Il tag è vuoto: registralo con il programma Registra Tag.');
    w.gump(
      m,
      {
        key: 'tag',
        ti: 'Tag GPS',
        w: 300,
        el: [
          { k: 'in', id: 'n', x: 'Nome del luogo', v: it.rn || '' },
          {
            k: 'btns',
            l: [
              ['ok', 'Salva'],
              ['go', 'Ritorno GPS'],
              ['no', 'Chiudi'],
            ],
          },
        ],
      },
      (b, v) => {
        if (b === 'ok' && w.items.has(it.id)) {
          it.rn = String(v.n || '').slice(0, 30);
          w.itemChanged(it);
        }
      },
    );
  },
  launch: (w, m, it) => w.launch(m, it),
  housedeed: (w, m, it) => w.useDeed(m, it),
  vendordeed: (w, m, it) => w.useVendorDeed(m, it),
  guilddeed: (w, m, it) => w.useGuildDeed(m, it),
  guildstone: (w, m, it) => w.guildGump(m, it),
  dummy: (w, m, it) => w.dummy(m, it.x, it.y, false),
  arcade(w, m) {
    if (!w.pay(m, 1, false)) return w.sys(m, 'Serve un credito.');
    w.snd(m, 'arcade');
    const n = rnd(1, 9999) * 10;
    w.say(m, `*gioca al cabinato: ${n} punti*`, 'emote');
    if (n > (w.hiscore?.n || 60000)) {
      w.hiscore = { n, who: m.name };
      w.cast({ t: 'sys', x: `Nuovo record in sala giochi: ${m.name}, ${n} punti!`, c: '#ffe14d' });
    }
  },
  jukebox(w, m, it) {
    const L = [
      ['city', 'Luci di Cromia'],
      ['cityn', 'Ultima Metro'],
      ['bar', 'Happy Hour'],
      ['lagoon', 'Laguna Neon'],
      ['oasis', 'Miraggio al Cromo'],
      ['coast', 'Onda Corta'],
      ['port', 'Ruggine e Sale'],
      ['node', 'Segnale Zero'],
      ['frost', 'Zero Kelvin'],
      ['wild', 'Autostrada Magenta'],
      ['wild2', 'Pioggia sul Parabrezza'],
      ['den', 'Senza Nome'],
      ['title', 'Alba al Neon'],
      ['off', 'Musica della zona'],
    ];
    w.gump(
      m,
      { key: 'juke', ti: 'Jukebox', w: 280, el: [{ k: 'list', l: L.map(([k, n]) => ({ x: n, b: [[k, 'Suona']] })) }] },
      (b) => {
        if (L.some((q) => q[0] === b)) w.near(it.x || m.x, it.y || m.y, { t: 'music', k: b }, 14);
      },
    );
  },
};
M.near4Water = function near4Water(m) {
  for (let y = -3; y <= 3; y++)
    for (let x = -3; x <= 3; x++)
      if (isWater(this.map.g(m.x + x, m.y + y)) || this.map.s(m.x + x, m.y + y) === S.fountain) return true;
  return false;
};

// ================================================================================================ abilità attive
const SKILL_USE = {
  hiding(w, m) {
    m.nextSkill = w.now + 9000;
    for (const o of w.mobsNear(m.x, m.y, 8))
      if (o.combatant === m.id && !o.dead && w.sees(o, m))
        return w.sys(m, 'Non puoi nasconderti: qualcuno ti sta attaccando.');
    if (w.check(m, 'hiding', 0, 100)) {
      m.war = 0;
      m.combatant = 0;
      m.hidden = 1;
      m.stealth = 0;
      w.sys(m, 'Ti sei nascosto bene.', '#7de8ff');
      w.snd(m, 'cloak', 4);
      w.mobChanged(m);
      m.dSt = true;
      w.guideDo(m, 'hide');
    } else w.sys(m, 'Non riesci a nasconderti qui.');
  },
  stealth(w, m) {
    if (!m.hidden) return w.sys(m, 'Prima devi essere nascosto.');
    if (w.skill(m, 'hiding') < 80) return w.sys(m, 'Non sei abbastanza bravo a nasconderti (serve 80).');
    if (w.noisy(m)) return w.sys(m, 'La tua armatura fa troppo rumore.');
    m.nextSkill = w.now + 4000;
    if (w.check(m, 'stealth', 0, 100)) {
      m.stealth = Math.max(1, Math.floor(w.skill(m, 'stealth') / 5));
      w.sys(m, `Ti muovi in silenzio: ${m.stealth} passi.`);
    } else {
      w.sys(m, 'Fai rumore e vieni scoperto.');
      w.reveal(m);
    }
  },
  meditation(w, m) {
    m.nextSkill = w.now + 5000;
    if (m.mana >= m.maxMana) return w.sys(m, 'La banda è già al massimo.');
    if (w.heavyArmor(m)) return w.sys(m, 'La corazza scherma l’impianto: non puoi ricaricare.');
    const r = w.eq(m, 'rh');
    if ((r && r.t !== 'deck') || (w.eq(m, 'lh') && !ITEMS[w.eq(m, 'lh').t].shield))
      return w.sys(m, 'Devi avere le mani libere.');
    if (w.check(m, 'meditation', 0, 100)) {
      m.med = 1;
      w.mobChanged(m);
      w.sys(m, 'Avvii la ricarica neurale.', '#7de8ff');
      w.snd(m, 'meditate', 6);
    } else w.sys(m, 'Troppo rumore sulla linea.');
  },
  stealing(w, m) {
    w.target(m, { k: 'any' }, (r) => {
      if (!r) return;
      if (w.eq(m, 'rh') || (w.eq(m, 'lh') && !ITEMS[w.eq(m, 'lh').t].shield))
        return w.sys(m, 'Devi avere le mani libere.');
      m.nextSkill = w.now + 9000;
      let it = r.i,
        v = r.m || (it && w.root(it));
      if (!v || !v.equip || v === m || v.dead || v.vendor || v.owner) return w.sys(m, 'Non puoi rubarlo.');
      if (w.inHall(m)) return w.sys(m, 'In arena hai gli occhi di tutti addosso.');
      if (v.pl && m.ng !== 'fence')
        return w.sys(
          m,
          'Per borseggiare un altro giocatore devi essere iscritto al Sindacato delle Ombre: chiedi a un ricettatore.',
        );
      if (dist(m, v) > 1) return w.sys(m, 'Devi essere accanto alla vittima.');
      const p = w.pack(v);
      if (!it) {
        if (!p || !p.items.length) {
          if (v.npc && !(v.robbed > w.now)) {
            v.robbed = w.now + 600000;
            it = w.item(pick(['credit', 'credit', 'gem', 'circuit']), { n: rnd(1, 3) });
            if (it.t === 'credit') it.n = rnd(10, 60);
          } else return w.sys(m, 'Non ha niente da rubare.');
        } else it = w.items.get(pick(p.items));
      } else if (it.c === v.id) return w.sys(m, 'Non puoi rubare un oggetto indossato.');
      if (!it || it.bl || it.items) return w.sys(m, 'Non puoi rubare questo oggetto.');
      const wt = (ITEMS[it.t].w || 1) * it.n,
        sk = w.skill(m, 'stealing');
      if (wt > 1 + sk / 10 && !ITEMS[it.t].st) return w.sys(m, 'È troppo pesante da rubare.');
      let take = it;
      if (ITEMS[it.t].st && wt > 1 + sk / 10) {
        const n = Math.max(1, Math.floor((1 + sk / 10) / (ITEMS[it.t].w || 0.1)));
        if (n < it.n) {
          take = w.item(it.t, { ...it, id: undefined, n, c: 0 });
          take.id = w.id();
          w.items.set(take.id, take);
          it.n -= n;
          w.itemChanged(it);
        }
      }
      const lw = Math.min(wt, 1 + sk / 10) * 10,
        ok = w.check(m, 'stealing', lw - 22.5, lw + 27.5),
        caught = Math.random() * 150 > sk;
      if (ok) {
        if (take.c) w.detach(take);
        w.giveItem(m, take);
        w.sys(m, `Hai rubato: ${itemName(take)}.`, '#7de8ff');
        w.snd(m, 'steal', 3);
      } else {
        w.sys(m, 'Non riesci a rubare l’oggetto.');
        if (take !== it) {
          it.n += take.n;
          w.items.delete(take.id);
          w.itemChanged(it);
        }
      }
      w.reveal(m);
      if (caught) {
        if (v.pl) {
          w.sys(v, `${w.nameOf(m)} ha cercato di derubarti!`, '#ff5a7a');
        } else w.say(v, 'Al ladro!');
        if (w.noto(m, v) === NOTO.INNOCENT) w.makeCriminal(m);
        if (v.pl) {
          v.aggr = v.aggr || {};
          v.aggr[m.id] = w.now + 120000;
        }
      }
    });
  },
  detect(w, m) {
    w.target(m, { k: 'loc' }, (r) => {
      if (!r) return;
      m.nextSkill = w.now + 6000;
      const sk = w.skill(m, 'detect'),
        rad = 1 + Math.floor(sk / 14);
      w.check(m, 'detect', 0, 100);
      let n = 0;
      for (const o of [...w.mobsNear(r.x, r.y, rad)])
        if (o.hidden && !o.gm && sk + rnd(0, 20) >= w.skill(o, 'hiding') - 10 + rnd(0, 20)) {
          w.reveal(o);
          w.sys(o, 'Sei stato scoperto!');
          n++;
        }
      for (const i of w.itemsNear(r.x, r.y, 2))
        if (i.trap && sk > 30) {
          w.over({ id: i.id }, '[trappola]', '#ff5a7a', m);
          n++;
        }
      w.fx('scan', { x: r.x, y: r.y });
      w.snd(m, 'scan');
      if (!n) w.sys(m, 'Non trovi nulla di nascosto.');
    });
  },
  tracking(w, m) {
    m.nextSkill = w.now + 8000;
    w.check(m, 'tracking', 0, 100);
    const sk = w.skill(m, 'tracking'),
      l = [...w.mobsNear(m.x, m.y, 10 + Math.floor(sk / 2.5))]
        .filter((o) => o !== m && !o.dead && !o.npc && !o.veh && !o.hidden && !o.vendor && !(o.owner === m.id))
        .sort((a, b) => dist(m, a) - dist(m, b))
        .slice(0, 14);
    if (!l.length) return w.sys(m, 'Non trovi tracce.');
    w.gump(
      m,
      {
        key: 'track',
        ti: 'Tracciamento',
        w: 300,
        el: [
          {
            k: 'list',
            l: l.map((o) => ({ x: w.nameOf(o), s: `a ${dist(m, o)} passi`, b: [[String(o.id), 'Segui']] })),
          },
        ],
      },
      (b) => {
        const o = w.mobs.get(+b);
        if (!o) return;
        const end = w.now + 60000;
        const beat = () => {
          const s = w.sess(m);
          if (!s) return;
          if (o.gone || o.hidden || w.now > end || dist(m, o) > 80 || m.trk !== o.id) return w.out(s, { t: 'trk' });
          w.out(s, { t: 'trk', x: o.x, y: o.y });
          w.after(1500, beat);
        };
        m.trk = o.id;
        beat();
      },
    );
  },
  begging(w, m) {
    w.target(m, { k: 'mob' }, (r) => {
      const t = r?.m;
      if (!t || !t.npc || dist(m, t) > 2) return w.sys(m, 'Non ottieni niente.');
      m.nextSkill = w.now + 9000;
      w.say(m, pick(['Hai qualche credito, amico?', 'Una monetina per la metro?', 'Ho fame, dai.']));
      w.after(1500, () => {
        if (w.now < (t.begT || 0)) return w.say(t, 'Ti ho già dato qualcosa.');
        if (w.check(m, 'begging', 0, 100)) {
          t.begT = w.now + 300000;
          const n = rnd(3, 10 + Math.floor(w.skill(m, 'begging') / 3));
          w.give(m, 'credit', n);
          w.say(t, 'Tieni, e sparisci.');
          m.karma = Math.max(-32000, m.karma - 5);
        } else w.say(t, pick(['Trovati un lavoro.', 'Non ho spiccioli.', 'Girati, che è meglio.']));
      });
    });
  },
  anatomy(w, m) {
    w.target(m, { k: 'mob' }, (r) => {
      const t = r?.m;
      if (!t) return;
      if (!w.check(m, 'anatomy', 0, 100)) return w.sys(m, 'Non riesci a capirne la costituzione.');
      const q = (v) =>
        ['trascurabile', 'scarsa', 'discreta', 'buona', 'notevole', 'eccezionale', 'sovrumana'][
          clamp(Math.floor(v / 20), 0, 6)
        ];
      w.over(t, `Forza ${q(t.str)}, Destrezza ${q(t.dex)}`, '#c0c8e0', m);
    });
  },
  evalint(w, m) {
    w.target(m, { k: 'mob' }, (r) => {
      const t = r?.m;
      if (!t) return;
      if (!w.check(m, 'evalint', 0, 100)) return w.sys(m, 'Non riesci ad analizzarne i sistemi.');
      w.over(
        t,
        `Intelligenza ~${Math.max(0, t.int + rnd(-8, 8))}, banda al ${Math.round((t.mana / t.maxMana) * 100)}%`,
        '#c0c8e0',
        m,
      );
    });
  },
  armslore(w, m) {
    w.target(m, { k: 'item' }, (r) => {
      const i = r?.i;
      if (!i) return;
      const T = ITEMS[i.t];
      if (!T.wp && !T.ar) return w.sys(m, 'Non è un’arma né un’armatura.');
      if (!w.check(m, 'armslore', 0, 100)) return w.sys(m, 'Non sei sicuro delle sue qualità.');
      if (i.mg && !i.idd) {
        i.idd = 1;
        i.of = i.ofn;
        w.itemChanged(i);
      }
      const a = [];
      if (T.wp) a.push(`Danno ${T.wp.min}-${T.wp.max}, velocità ${T.wp.spd}, Forza ${T.wp.str}`);
      if (T.ar) a.push(`Protezione ${Math.round(w.pieceAR(i))}, Forza ${T.ar.str}`);
      if (i.mhp) a.push(`Condizione ${i.hp}/${i.mhp}`);
      if (i.pt) a.push(`Tossina: ${i.pc} dosi`);
      w.sys(m, `${itemName(i)}: ${a.join('; ')}.`, '#7de8ff');
    });
  },
  lore(w, m) {
    w.target(m, { k: 'mob' }, (r) => {
      const t = r?.m;
      if (!t || t.pl || t.human) return w.sys(m, 'Non è un drone né una creatura.');
      if (!w.check(m, 'lore', 0, 100)) return w.sys(m, 'Non ti viene in mente nulla di utile.');
      const T = MOBS[t.tp];
      w.gump(m, {
        key: 'lore',
        ti: w.nameOf(t),
        w: 280,
        el: [
          {
            k: 'kv',
            l: [
              ['Integrità', `${Math.ceil(t.hits)}/${t.maxHits}`],
              ['Forza', t.str],
              ['Destrezza', t.dex],
              ['Intelligenza', t.int],
              ['Danno', T.dmg.join('-')],
              ['Protezione', T.va],
              ['Corpo a corpo', Math.round(t.skills.wrestling || 0)],
              ['Firewall', Math.round(t.skills.resist || 0)],
              ['Controllo droni', T.tame != null ? Math.max(0, T.tame) : 'impossibile'],
              ...(t.tamed ? [['Sincronia', `${t.loyal ?? 100}%`]] : []),
            ],
          },
        ],
      });
    });
  },
  taming(w, m) {
    w.sys(m, 'Quale drone o creatura vuoi controllare?');
    w.target(m, { k: 'mob' }, (r) => {
      const t = r?.m;
      if (!t || t.pl) return;
      const T = MOBS[t.tp];
      if (T.tame == null) return w.sys(m, 'Non ha un’interfaccia a cui collegarsi.');
      if (t.owner) return w.sys(m, 'Risponde già a un altro operatore.');
      if (dist(m, t) > 3) return w.sys(m, 'È troppo lontano.');
      if (w.pets(m).length >= 5) return w.sys(m, 'Hai già troppi droni.');
      const sk = w.skill(m, 'taming');
      if (sk < T.tame) return w.sys(m, 'Il suo firmware è fuori dalla tua portata.');
      if (t.tamer && t.tamer !== m.id && t.tamT > w.now) return w.sys(m, 'Qualcuno si sta già collegando.');
      m.nextSkill = w.now + 9000;
      t.tamer = m.id;
      t.tamT = w.now + 14000;
      if (T.aggro && chance(0.7)) {
        t.combatant = m.id;
        w.sys(m, 'Ha rilevato l’intrusione!');
      }
      let n = rnd(3, 4);
      const L = [
        'Handshake in corso...',
        'Ti aggiorno il firmware, non ti farà male.',
        'Riconosci la mia frequenza.',
        'Calmo. Ti tolgo solo il blocco.',
        'Accetta la connessione.',
      ];
      const go = () => {
        if (t.dead || t.gone || m.dead || t.owner || !w.sess(m)) return;
        t.goal = null;
        if (!t.combatant) t.nextMove = Math.max(t.nextMove || 0, w.now + 2600);
        if (dist(m, t) > 6) return w.sys(m, 'Ti sei allontanato troppo.');
        w.say(m, pick(L));
        w.anim(m, 'tend', 1500);
        if (--n > 0) return void w.after(3000, go);
        t.tamer = 0;
        w.check(m, 'lore', 0, 100);
        const q = T.tame;
        if (w.check(m, 'taming', q - 25, q + 25) || (q < 0 && chance(0.6))) {
          if (t.spawn) t.spawn.alive.delete(t.id);
          t.spawn = null;
          t.owner = m.id;
          t.tamed = 1;
          t.combatant = 0;
          t.order = 'follow';
          t.loyal = 100;
          t.war = 0;
          w.mobChanged(t);
          w.fx('buff', { x: t.x, y: t.y, id: t.id });
          w.snd(t, 'tamed');
          w.sys(m, 'Collegamento riuscito: ora risponde a te.', '#7de8ff');
          w.guideDo(m, 'tame');
        } else w.sys(m, 'Il collegamento cade.');
      };
      go();
    });
  },
  provoke(w, m) {
    w.sys(m, 'Chi vuoi disturbare?');
    w.target(m, { k: 'mob' }, (r) => {
      const a = r?.m;
      if (!a || a.pl || a.npc || a.vendor || a.owner) return w.sys(m, 'Il segnale non ha effetto su di lui.');
      w.sys(m, 'Il disturbo lo manda in tilt. Contro chi?');
      w.target(m, { k: 'mob' }, (q) => {
        const b = q?.m;
        if (!b || b === a || dist(m, a) > 10 || dist(a, b) > 12 || b.vendor) return w.sys(m, 'Non funziona.');
        w.poly(m, r, () => {
          const d =
            (bardDiff(a) +
              bardDiff(b.pl ? { maxHits: b.maxHits, maxStam: b.maxStam, maxMana: b.maxMana, skills: b.skills } : b)) /
              2 -
            5;
          if (w.check(m, 'provoke', d - 25, d + 25)) {
            if (b.pl && !w.harmful(m, b)) return;
            a.combatant = b.id;
            a.provoked = 1;
            a.calm = 0;
            if (!b.pl) {
              b.combatant = a.id;
              b.provoked = 1;
              b.calm = 0;
            }
            w.active.add(a.id);
            w.active.add(b.id);
            w.sys(m, 'Il disturbo li mette uno contro l’altro.', '#7de8ff');
          } else {
            w.sys(m, 'Il disturbo non aggancia i loro sensori.');
            a.combatant = m.id;
          }
        });
      });
    });
  },
  peace(w, m) {
    w.target(m, { k: 'mob' }, (r) => {
      const t = r?.m;
      if (!t) return;
      w.poly(m, r, () => {
        if (t === m) {
          if (!w.check(m, 'peace', 0, 120)) return w.sys(m, 'Nessuno ti ascolta.');
          let n = 0;
          for (const o of [...w.mobsNear(m.x, m.y, 8)])
            if (!o.pl && !o.npc && !o.owner && !o.vendor) {
              o.combatant = 0;
              o.calm = w.now + 2500;
              n++;
            } else if (o.pl && o !== m && o.war) {
              o.war = 0;
              o.combatant = 0;
              o.dSt = true;
              w.mobChanged(o);
              w.sys(o, 'La frequenza ti fa abbassare le armi.');
            }
          return w.sys(m, n ? 'La frequenza placa gli animi.' : 'Una bella melodia si diffonde.', '#7de8ff');
        }
        if (t.pl || t.npc) return;
        const d = bardDiff(t) - 10;
        if (w.check(m, 'peace', d - 25, d + 25)) {
          t.combatant = 0;
          t.calm = w.now + clamp(100 - d, 10, 60) * 1000;
          w.sys(m, 'Lo hai calmato.', '#7de8ff');
        } else {
          w.sys(m, 'Non riesci a calmarlo.');
          if (!t.combatant) t.combatant = m.id;
        }
      });
    });
  },
  poison(w, m) {
    w.sys(m, 'Quale tossina vuoi usare?');
    w.target(m, { k: 'item' }, (r) => {
      const p = r?.i;
      if (!p || ITEMS[p.t].pot?.k !== 'poison' || w.root(p) !== m) return w.sys(m, 'Non è una tossina.');
      w.sys(m, 'Su cosa vuoi applicarla?');
      w.target(m, { k: 'item' }, (q) => {
        const i = q?.i;
        if (!i || w.root(i) !== m || !w.items.has(p.id) || !((ITEMS[i.t].blade && ITEMS[i.t].wp) || ITEMS[i.t].food))
          return w.sys(m, 'Puoi avvelenare solo lame e cibo.');
        m.nextSkill = w.now + 9000;
        const lv = ITEMS[p.t].pot.a,
          d = [0, 10, 40, 70, 95][lv];
        w.use1(p);
        w.give(m, 'vial', 1);
        if (w.check(m, 'poison', d - 30, d + 30)) {
          i.pt = lv;
          if (!ITEMS[i.t].food) i.pc = 18 - lv * 2;
          w.itemChanged(i);
          w.sys(m, ITEMS[i.t].food ? 'Il cibo è avvelenato. Non assaggiarlo.' : 'La lama è avvelenata.', '#7dff5a');
          w.snd(m, 'poison', 6);
        } else {
          w.sys(m, 'Non riesci ad applicare la tossina.');
          if (chance(0.05)) w.poisonMob(m, lv, m);
        }
      });
    });
  },
  inscribe(w, m) {
    const t = w.find(m, 'writer');
    if (!t) return w.sys(m, 'Ti serve uno scrittore di shard.');
    w.craftGump(m, 'inscribe', t);
  },
  spirit(w, m) {
    m.nextSkill = w.now + 5000;
    if (w.check(m, 'spirit', 0, 100)) {
      m.spiritUntil = w.now + 15000 + w.skill(m, 'spirit') * 1500;
      w.sys(m, 'Intercetti gli echi dei morti nella rete.', '#a0d0ff');
      w.snd(m, 'glitch', 6);
      const s = w.sess(m);
      w.refreshView(s);
      w.after(m.spiritUntil - w.now + 50, () => {
        const q = w.sess(m);
        if (q) w.refreshView(q);
      });
    } else w.sys(m, 'Solo rumore statico.');
  },
};
export { USE, SKILL_USE };
export default (W) => Object.assign(W.prototype, M);
