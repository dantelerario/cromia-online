// Case piazzabili, oggetti bloccati e protetti, venditori dei giocatori, gilde e guerre.
import { dist, cheb, rnd, clamp } from '../const.js';
import { ITEMS, itemName } from '../items.js';
import { HOUSE_TYPES } from '../map.js';

const MAX_HOUSES = 2,
  DAY = 86400000;

const M = {
  // --- Permessi ------------------------------------------------------------------------------------------------
  isOwner(h, m) {
    return !!h && (h.owner === m.id || !!m.gm || this.players.get(h.owner)?.acct === m.acct);
  },
  isCo(h, m) {
    return this.isOwner(h, m) || h?.co.includes(m.id);
  },
  isFriend(h, m) {
    return this.isCo(h, m) || !!h?.fr.includes(m.id);
  },
  canEnter(h, m) {
    return !h || (!h.ban.includes(m.id) && (h.pub || this.isFriend(h, m)));
  },
  houseOfItem(it) {
    const r = this.root(it);
    if (!r || r.equip) return null;
    const h = this.map.houseAt(r.x, r.y);
    return h ? this.houses.get(h.id) : null;
  },
  canAccess(it, m) {
    const h = this.houseOfItem(it);
    return !h || this.isFriend(h, m);
  },
  canUse(it, m) {
    const h = this.houseOfItem(it);
    return !h || h.pub || this.isFriend(h, m);
  },
  houseStep(m) {
    const q = this.map.houseAt(m.x, m.y),
      id = q ? q.id : 0;
    if (id && !m.gm && !m.dead) {
      const h = this.houses.get(id);
      if (h.ban.includes(m.id)) {
        this.sys(m, 'Sei stato bandito da questa casa.', '#ff5a7a');
        return this.teleport(m, h.x + h.dx, h.y + h.h + 1);
      }
    }
    if (id !== m.inHouse) {
      m.inHouse = id;
      if (id) {
        const h = this.houses.get(id);
        this.sys(m, `Entri in: ${h.name}.`, '#9aa4c8');
        if (this.isFriend(h, m)) h.last = Date.now();
      }
    }
  },
  houseTick() {
    if (this.now < (this.nextHouse || 0)) return;
    this.nextHouse = this.now + 60000;
    const max = this.cfg.houseDecayDays * DAY;
    for (const h of [...this.houses.values()]) if (Date.now() - h.last > max) this.collapse(h);
    for (const m of this.mobs.values())
      if (m.pv && Date.now() - m.feeAt > DAY) {
        m.feeAt = Date.now();
        m.funds = (m.funds || 0) - 100;
      }
  },
  collapse(h) {
    for (const it of [...this.itemsNear(h.x + h.w / 2, h.y + h.h / 2, 14)])
      if (it.gnd && it.x >= h.x && it.x < h.x + h.w && it.y >= h.y && it.y <= h.y + h.h) {
        if (it.hs) this.del(it);
        else {
          it.lock = it.sec = 0;
          it.decay = this.now + 30 * 60000;
          (this.decays = this.decays || new Set()).add(it.id);
          this.itemChanged(it);
        }
      }
    for (const m of [...this.mobs.values()]) if (m.pv && m.hid === h.id) this.fireVendor(m);
    this.map.removeHouse(h.id);
    this.houses.delete(h.id);
    for (const s of this.sessions) if (s.houses?.delete('h' + h.id)) this.out(s, { t: 'hrm', id: h.id });
    this.snd({ x: h.x, y: h.y }, 'boom', 24);
  },

  // --- Acquisto e posa ----------------------------------------------------------------------------------------------
  houseShop(m, v) {
    const P = this.cfg.housePrice;
    this.gump(
      m,
      {
        key: 'hs',
        ti: 'Contratti immobiliari',
        w: 380,
        el: [
          {
            k: 'p',
            x: 'Il contratto si usa fuori città, su un terreno libero e pianeggiante. La porta guarda sempre a sud.',
          },
          {
            k: 'list',
            l: Object.entries(HOUSE_TYPES).map(([k, t]) => ({
              x: `${t.n} (${t.w}×${t.h})`,
              s: `${Math.round(t.price * P)} crediti, ${t.lock} oggetti bloccati, ${t.sec} contenitori protetti`,
              b: [[k, 'Compra']],
            })),
          },
        ],
      },
      (k) => {
        const t = HOUSE_TYPES[k];
        if (!t || dist(m, v) > 8) return;
        if (!this.pay(m, Math.round(t.price * P))) return this.say(v, 'Non hai abbastanza crediti, nemmeno in banca.');
        this.give(m, 'housedeed', 1, { ht: k, bl: 1 });
        this.snd(m, 'coins');
        this.say(v, 'Congratulazioni. Doppio clic sul contratto per scegliere il terreno.');
      },
    );
  },
  useDeed(m, it) {
    const mine = [...this.houses.values()].filter((h) => this.players.get(h.owner)?.acct === m.acct);
    if (mine.length >= MAX_HOUSES && !m.gm) return this.sys(m, `Puoi possedere al massimo ${MAX_HOUSES} case.`);
    const T = HOUSE_TYPES[it.ht];
    this.sys(m, 'Indica dove vuoi la porta.');
    this.target(m, { k: 'house', ht: it.ht }, (r) => {
      if (!r || !this.items.has(it.id) || this.root(it) !== m) return;
      const x = r.x - T.dx,
        y = r.y - (T.h - 1);
      if (cheb(m.x, m.y, r.x, r.y) > 20) return this.sys(m, 'È troppo lontano.');
      const e = this.map.canPlaceHouse(it.ht, x, y);
      if (e) return this.sys(m, e, '#ffb03a');
      // attorno a un'antenna o a un nodo serve spazio per combattere
      if (
        [...this.turf, ...this.swarms].some((q) => q.x > x - 9 && q.y > y - 9 && q.x < x + T.w + 9 && q.y < y + T.h + 9)
      )
        return this.sys(m, 'Troppo vicino a un’antenna o a un nodo infestato.', '#ffb03a');
      for (const o of this.mobsNear(x + T.w / 2, y + T.h / 2, 12))
        if (o.x >= x && o.x < x + T.w && o.y >= y && o.y < y + T.h)
          return this.sys(m, 'C’è qualcuno sul terreno.', '#ffb03a');
      for (const o of [...this.itemsNear(x + T.w / 2, y + T.h / 2, 12)])
        if (o.x >= x && o.x < x + T.w && o.y >= y && o.y < y + T.h) {
          if (o.ns) this.del(o);
          else return this.sys(m, 'Ci sono oggetti sul terreno.', '#ffb03a');
        }
      const h = {
        id: this.id(),
        type: it.ht,
        x,
        y,
        w: T.w,
        h: T.h,
        dx: T.dx,
        seed: rnd(1, 1e6),
        sign: [0x40f0ff, 0xff4ad8, 0x7dff5a, 0xffb03a, 0xa04aff][rnd(0, 4)],
        owner: m.id,
        ownerN: m.name,
        name: `Casa di ${m.name}`,
        co: [],
        fr: [],
        ban: [],
        pub: 0,
        last: Date.now(),
        born: Date.now(),
      };
      this.houses.set(h.id, h);
      this.map.addHouse({ ...h });
      this.del(it);
      this.ground(this.item('door', { nd: 1, hs: h.id, h: h.sign }), x + T.dx, y + T.h - 1);
      this.ground(this.item('housesign', { nd: 1, hs: h.id, nm: h.name, h: h.sign }), x + T.dx + 1, y + T.h);
      for (const s of this.sessions) if (s.mob) this.refreshView(s);
      this.snd(m, 'build', 24);
      this.sys(m, 'La casa è tua! Doppio clic sull’insegna per gestirla.', '#7de8ff');
    });
  },
  lockCount(h) {
    let l = 0,
      s = 0;
    for (const it of this.itemsNear(h.x + h.w / 2, h.y + h.h / 2, 14))
      if (it.lock && this.houseOfItem(it) === h) {
        l++;
        if (it.sec) s++;
      }
    return [l, s];
  },

  houseSpeech(m, l) {
    const cmd = /\b(blocca questo|lock this down)\b/.test(l)
      ? 'lock'
      : /\b(sblocca questo|release this)\b/.test(l)
        ? 'free'
        : /\b(proteggi questo|secure this)\b/.test(l)
          ? 'sec'
          : /\b(ti bandisco|bandisci|i ban thee)\b/.test(l)
            ? 'ban'
            : /\b(fuori di qui|remove thyself)\b/.test(l)
              ? 'kick'
              : null;
    if (!cmd) return false;
    const q = this.map.houseAt(m.x, m.y),
      h = q && this.houses.get(q.id);
    if (!h) return false;
    if (!this.isFriend(h, m)) {
      this.sys(m, 'Questa casa non è tua.');
      return true;
    }
    this.houseCmd(m, h, cmd);
    return true;
  },
  houseCmd(m, h, cmd) {
    if (cmd === 'ban' || cmd === 'kick')
      return this.target(m, { k: 'mob' }, (r) => {
        const t = r?.m;
        if (!t?.pl || t === m || this.isFriend(h, t)) return this.sys(m, 'Non puoi.');
        if (cmd === 'ban' && !h.ban.includes(t.id)) h.ban.push(t.id);
        const q = this.map.houseAt(t.x, t.y);
        if (q && q.id === h.id) this.teleport(t, h.x + h.dx, h.y + h.h + 1);
        this.sys(t, `Sei stato ${cmd === 'ban' ? 'bandito' : 'allontanato'} da ${h.name}.`);
        this.sys(m, 'Fatto.');
      });
    if (!this.isCo(h, m)) return this.sys(m, 'Serve il permesso di coinquilino.');
    this.target(m, { k: 'item' }, (r) => {
      const it = r?.i;
      if (!it || !it.gnd || this.houseOfItem(it) !== h || it.hs)
        return this.sys(m, 'Deve essere a terra in questa casa.');
      const T = HOUSE_TYPES[h.type],
        [n, s] = this.lockCount(h);
      if (cmd === 'free') {
        if (!it.lock) return this.sys(m, 'Non è bloccato.');
        it.lock = it.sec = 0;
      } else {
        if (!it.lock && n >= T.lock) return this.sys(m, 'Hai raggiunto il massimo di oggetti bloccati.');
        if (cmd === 'sec') {
          if (!it.items) return this.sys(m, 'Solo i contenitori possono essere protetti.');
          if (!it.sec && s >= T.sec) return this.sys(m, 'Hai raggiunto il massimo di contenitori protetti.');
          it.sec = 1;
        }
        it.lock = 1;
        it.decay = 0;
      }
      this.itemChanged(it);
      this.snd(m, 'locked', 8);
      this.sys(m, cmd === 'free' ? 'Sbloccato.' : cmd === 'sec' ? 'Contenitore protetto.' : 'Bloccato a terra.');
    });
  },
  houseGump(m, h) {
    if (!h) return;
    const T = HOUSE_TYPES[h.type],
      [n, s] = this.lockCount(h),
      own = this.isOwner(h, m),
      co = this.isCo(h, m),
      fr = this.isFriend(h, m),
      nm = (l) =>
        l
          .map((i) => this.players.get(i)?.name)
          .filter(Boolean)
          .join(', ') || 'nessuno',
      age = (Date.now() - h.last) / (this.cfg.houseDecayDays * DAY);
    const st =
      age < 0.1
        ? 'come nuova'
        : age < 0.4
          ? 'leggermente usurata'
          : age < 0.7
            ? 'usurata'
            : age < 0.9
              ? 'fatiscente'
              : 'sul punto di crollare';
    if (fr) h.last = Date.now();
    const el = [
      {
        k: 'kv',
        l: [
          ['Tipo', T.n],
          ['Proprietario', this.players.get(h.owner)?.name || h.ownerN],
          ['Condizione', st],
          ['Accesso', h.pub ? 'pubblico' : 'privato'],
          ...(fr
            ? [
                ['Oggetti bloccati', `${n}/${T.lock}`],
                ['Contenitori protetti', `${s}/${T.sec}`],
                ['Coinquilini', nm(h.co)],
                ['Amici', nm(h.fr)],
                ['Banditi', nm(h.ban)],
              ]
            : []),
        ],
      },
    ];
    const menu = [];
    if (co)
      menu.push(
        ['lock', 'Blocca un oggetto'],
        ['free', 'Sblocca un oggetto'],
        ['sec', 'Proteggi un contenitore'],
        ['fr', 'Aggiungi un amico'],
        ['frx', 'Azzera gli amici'],
      );
    if (fr) menu.push(['ban', 'Bandisci qualcuno'], ['banx', 'Azzera i banditi']);
    if (own)
      menu.push(
        ['pub', h.pub ? 'Rendi privata' : 'Rendi pubblica'],
        ['co', 'Aggiungi un coinquilino'],
        ['cox', 'Azzera i coinquilini'],
        ['col', 'Cambia colore al neon'],
        ['tr', 'Trasferisci la casa'],
        ['dem', 'Demolisci'],
      );
    if (own)
      el.push({ k: 'in', id: 'n', x: 'Nome sull’insegna', v: h.name }, { k: 'btns', l: [['name', 'Salva nome']] });
    if (menu.length) el.push({ k: 'menu', l: menu });
    this.gump(m, { key: 'house', ti: h.name, w: 360, el }, (b, v) => {
      if (!b || !this.houses.has(h.id) || dist(m, { x: h.x + h.dx, y: h.y + h.h }) > 24) return;
      const add = (list, msg) =>
        this.target(m, { k: 'mob' }, (r) => {
          const t = r?.m;
          if (!t?.pl || t === m) return this.sys(m, 'Indica un altro giocatore.');
          if (!list.includes(t.id)) list.push(t.id);
          h.ban = h.ban.filter((i) => i !== t.id);
          this.sys(m, `${t.name}: ${msg}.`);
          this.sys(t, `Sei stato aggiunto a ${h.name} come ${msg}.`);
        });
      const sign = () => {
        for (const it of this.itemsNear(h.x + h.dx, h.y + h.h, 3))
          if (it.hs === h.id) {
            if (it.t === 'housesign') it.nm = h.name;
            it.h = h.sign;
            this.itemChanged(it);
          }
        const p = this.housePkt(h);
        for (const q of this.sessions) if (q.houses?.has('h' + h.id)) this.out(q, p);
      };
      if (['lock', 'free', 'sec'].includes(b) && co) return this.houseCmd(m, h, b);
      if (b === 'ban' && fr) return this.houseCmd(m, h, 'ban');
      if (b === 'banx' && fr) h.ban = [];
      if (co && b === 'fr') return add(h.fr, 'amico');
      if (co && b === 'frx') h.fr = [];
      if (!own) return;
      if (b === 'name') {
        h.name =
          String(v.n || '')
            .replace(/[\u0000-\u001f<>]/g, '')
            .slice(0, 32) || h.name;
        sign();
      } else if (b === 'pub') {
        h.pub = h.pub ? 0 : 1;
        this.sys(m, h.pub ? 'La casa è aperta a tutti.' : 'La casa è privata.');
      } else if (b === 'co') return add(h.co, 'coinquilino');
      else if (b === 'cox') h.co = [];
      else if (b === 'col')
        return this.gump(
          m,
          {
            key: 'hcol',
            ti: 'Colore al neon',
            w: 320,
            el: [
              { k: 'pal', id: 'c', v: h.sign },
              { k: 'btns', l: [['ok', 'Applica']] },
            ],
          },
          (b2, q) => {
            if (b2 === 'ok') {
              h.sign = clamp(Math.floor(+q.c || 0), 0, 0xffffff);
              sign();
            }
          },
        );
      else if (b === 'tr')
        return this.target(m, { k: 'mob' }, (r) => {
          const t = r?.m;
          if (!t?.pl || t === m || !this.sess(t) || dist(m, t) > 4) return this.sys(m, 'Indica un giocatore vicino.');
          this.gump(
            t,
            {
              key: 'htr',
              ti: 'Trasferimento casa',
              w: 320,
              el: [
                { k: 'p', x: `${m.name} vuole cederti ${h.name}. Accetti?` },
                {
                  k: 'btns',
                  l: [
                    ['ok', 'Accetta'],
                    ['no', 'Rifiuta'],
                  ],
                },
              ],
            },
            (b2) => {
              if (b2 !== 'ok' || h.owner !== m.id) return;
              h.owner = t.id;
              h.ownerN = t.name;
              h.co = [];
              h.fr = [];
              h.ban = [];
              h.last = Date.now();
              this.sys(m, 'Casa trasferita.');
              this.sys(t, `Ora ${h.name} è tua.`, '#7de8ff');
            },
          );
        });
      else if (b === 'dem')
        return this.gump(
          m,
          {
            key: 'hdem',
            ti: 'Demolire la casa?',
            w: 320,
            el: [
              { k: 'p', x: 'Riavrai il contratto. Gli oggetti resteranno a terra e chiunque potrà prenderli.' },
              {
                k: 'btns',
                l: [
                  ['ok', 'Demolisci'],
                  ['no', 'Annulla'],
                ],
              },
            ],
          },
          (b2) => {
            if (b2 !== 'ok' || !this.houses.has(h.id)) return;
            this.collapse(h);
            this.give(m, 'housedeed', 1, { ht: h.type, bl: 1 });
          },
        );
      this.houseGump(m, h);
    });
  },

  // --- Venditori dei giocatori -----------------------------------------------------------------------------------------------
  useVendorDeed(m, it) {
    const q = this.map.houseAt(m.x, m.y),
      h = q && this.houses.get(q.id);
    if (!h || !this.isCo(h, m)) return this.sys(m, 'Devi essere nella tua casa.');
    if ([...this.mobs.values()].filter((o) => o.pv && o.hid === h.id).length >= 8)
      return this.sys(m, 'Hai già troppi venditori qui.');
    this.del(it);
    const v = this.spawnMob('npc', m.x, m.y, {
      npc: 1,
      vendor: 'player',
      pv: 1,
      boss: m.id,
      hid: h.id,
      shop: `Negozio di ${m.name}`,
      funds: 500,
      feeAt: Date.now(),
    });
    v.title = 'venditore';
    const p = this.item('pack', { bl: 1 });
    p.c = v.id;
    v.equip.pack = p.id;
    this.dress(v, 'shirt', 0x40f0ff);
    this.dress(v, 'pants', 0x2a2e4a);
    this.dress(v, 'jacket', h.sign);
    this.dress(v, 'boots', 0x2a2430);
    this.mobChanged(v);
    this.say(v, 'Eccomi, capo. Trascinami addosso la merce e dimmi il prezzo.');
  },
  pvMenu(m, v) {
    if (dist(m, v) > 3) return this.sys(m, 'È troppo lontano.');
    const p = this.items.get(v.equip.pack);
    if (v.boss !== m.id) {
      if (v.funds < 0) return this.say(v, 'Il negozio è chiuso: il capo non mi paga.');
      this.openCont(m, p, v.shop);
      return this.say(v, 'Dai un’occhiata. Doppio clic su un oggetto per comprarlo.');
    }
    this.gump(
      m,
      {
        key: 'pv',
        ti: v.shop,
        w: 300,
        el: [
          {
            k: 'kv',
            l: [
              ['Incasso e fondi', `${v.funds} crediti`],
              ['Paga', '100 crediti al giorno'],
              ['Merce', `${p.items.length} oggetti`],
            ],
          },
          { k: 'in', id: 'n', x: 'Nome del negozio', v: v.shop },
          {
            k: 'menu',
            l: [
              ['name', 'Salva nome'],
              ['open', 'Apri la merce'],
              ['cash', 'Ritira l’incasso'],
              ['fire', 'Congeda il venditore'],
            ],
          },
        ],
      },
      (b, q) => {
        if (v.gone || dist(m, v) > 5) return;
        if (b === 'name') {
          v.shop =
            String(q.n || '')
              .replace(/[\u0000-\u001f<>]/g, '')
              .slice(0, 32) || v.shop;
        } else if (b === 'open') this.openCont(m, p, v.shop);
        else if (b === 'cash') {
          const n = Math.max(0, v.funds - 200);
          if (n) {
            v.funds -= n;
            this.payout(m, n);
            this.snd(m, 'coins');
          }
          this.say(v, n ? `Ecco ${n} crediti, capo.` : 'Non c’è incasso da ritirare.');
        } else if (b === 'fire') {
          this.fireVendor(v, m);
        }
      },
    );
  },
  fireVendor(v, m) {
    const p = this.items.get(v.equip.pack),
      o = m || this.players.get(v.boss),
      c = this.item('crate', { nm: `merce di ${v.name}` });
    if (p)
      for (const i of [...p.items]) {
        const it = this.items.get(i);
        it.pr = 0;
        it.pd = '';
        this.putIn(it, c);
      }
    if (o && v.funds > 0) this.putIn(this.item('credit', { n: v.funds }), c);
    if (o && this.items.get(o.bank)) {
      this.putIn(c, this.items.get(o.bank));
      this.sys(o, 'La merce del venditore è nella tua cassetta di sicurezza.');
    } else this.ground(c, v.x, v.y);
    this.deleteMob(v);
  },
  pvGive(m, v, it) {
    if (v.boss !== m.id) {
      this.say(v, 'Non compro, vendo soltanto.');
      return false;
    }
    if (it.t === 'credit') {
      v.funds += it.n;
      this.items.delete(it.id);
      this.say(v, `Ho in cassa ${v.funds} crediti.`);
      return true;
    }
    if (it.bl) {
      this.say(v, 'Questo è un oggetto personale.');
      return false;
    }
    this.putIn(it, this.items.get(v.equip.pack), null, null, true);
    this.pvPrice(m, v, it);
    return true;
  },
  pvPrice(m, v, it) {
    this.gump(
      m,
      {
        key: 'price',
        ti: itemName(it),
        w: 300,
        el: [
          {
            k: 'in',
            id: 'p',
            x: 'Prezzo in crediti (0 = non in vendita)',
            v: String(it.pr || ITEMS[it.t].p * (it.n || 1) || 10),
          },
          { k: 'in', id: 'd', x: 'Descrizione', v: it.pd || '' },
          { k: 'btns', l: [['ok', 'Metti in vendita']] },
        ],
      },
      (b, q) => {
        if (b !== 'ok' || !this.items.has(it.id) || this.root(it) !== v) return;
        it.pr = clamp(Math.floor(+q.p || 0), 0, 9999999);
        it.pd = String(q.d || '')
          .replace(/[\u0000-\u001f<>]/g, '')
          .slice(0, 40);
        this.itemChanged(it);
        this.say(v, it.pr ? `${itemName(it)}: ${it.pr} crediti.` : 'Lo tengo da parte.');
      },
    );
  },
  vendorItem(m, v, it) {
    if (dist(m, v) > 3) return this.sys(m, 'È troppo lontano.');
    if (it.id === v.equip.pack) return this.pvMenu(m, v);
    if (v.boss === m.id) return this.pvPrice(m, v, it);
    if (!it.pr)
      return it.items && it.id !== v.equip.pack ? this.openCont(m, it) : this.say(v, 'Quello non è in vendita.');
    const pr = it.pr;
    this.gump(
      m,
      {
        key: 'pvb',
        ti: 'Acquisto',
        w: 300,
        el: [
          { k: 'p', x: `Comprare ${itemName(it)} per ${pr} crediti?` },
          ...(it.pd ? [{ k: 'p', x: it.pd }] : []),
          {
            k: 'btns',
            l: [
              ['ok', 'Compra'],
              ['no', 'Annulla'],
            ],
          },
        ],
      },
      (b) => {
        if (b !== 'ok' || !this.items.has(it.id) || this.root(it) !== v || it.pr !== pr || dist(m, v) > 4) return;
        if (!this.pay(m, pr)) return this.say(v, 'Non hai abbastanza crediti.');
        v.funds += pr;
        it.pr = 0;
        it.pd = '';
        this.giveItem(m, it);
        this.snd(m, 'coins');
        this.say(v, 'Affare fatto.');
        const o = this.players.get(v.boss);
        if (!o) return;
        const x = `Il tuo venditore ha venduto ${itemName(it)} per ${pr} crediti.`;
        if (this.sess(o)) this.sys(o, x, '#ffe14d');
        else this.mail(o, v.shop, x);
      },
    );
  },

  // --- Gilde ---------------------------------------------------------------------------------------------------------------------------
  useGuildDeed(m, it) {
    if (m.guild) return this.sys(m, 'Fai già parte di una gilda.');
    const q = this.map.houseAt(m.x, m.y),
      h = q && this.houses.get(q.id);
    if (!h || !this.isOwner(h, m)) return this.sys(m, 'Il terminale di gilda va posato in una casa di tua proprietà.');
    this.gump(
      m,
      {
        key: 'gnew',
        ti: 'Fonda una gilda',
        w: 320,
        el: [
          { k: 'in', id: 'n', x: 'Nome della gilda', v: '' },
          { k: 'in', id: 'a', x: 'Sigla (fino a 4 lettere)', v: '' },
          {
            k: 'btns',
            l: [
              ['ok', 'Fonda'],
              ['no', 'Annulla'],
            ],
          },
        ],
      },
      (b, v) => {
        if (b !== 'ok' || m.guild || !this.items.has(it.id)) return;
        const n = String(v.n || '')
            .replace(/[\u0000-\u001f<>]/g, '')
            .trim()
            .slice(0, 30),
          a = String(v.a || '')
            .replace(/[^\p{L}\p{N}]/gu, '')
            .slice(0, 4);
        if (n.length < 3 || !a) return this.sys(m, 'Nome o sigla non validi.');
        if (
          [...this.guilds.values()].some(
            (g) => g.name.toLowerCase() === n.toLowerCase() || g.abbr.toLowerCase() === a.toLowerCase(),
          )
        )
          return this.sys(m, 'Nome o sigla già in uso.');
        if (this.tileBlocked(m.x, m.y - 1)) return this.sys(m, 'Lascia libero il pavimento davanti a te, a nord.');
        const g = {
          id: this.id(),
          name: n,
          abbr: a,
          leader: m.id,
          members: [m.id],
          cands: [],
          wars: [],
          decl: [],
          allies: [],
          prop: [],
          motto: '',
          kills: {},
          born: Date.now(),
        };
        this.guilds.set(g.id, g);
        m.guild = g.id;
        m.gtitle = 'Fondatore';
        this.del(it);
        const s = this.item('guildstone', { nd: 1, lock: 1, gid: g.id, nm: `terminale della gilda ${n}` });
        this.ground(s, m.x, m.y - 1);
        this.mobChanged(m);
        m.dSt = true;
        this.snd(m, 'build');
        this.sys(m, `La gilda ${n} è nata!`, '#46e07a');
      },
    );
  },
  gtell(g, x) {
    for (const s of this.sessions)
      if (s.mob?.guild === g.id) this.out(s, { t: 'sys', x: `[Gilda] ${x}`, c: '#46e07a' });
  },
  leaveGuild(m, quiet) {
    const g = this.guilds.get(m.guild);
    m.guild = 0;
    m.gtitle = '';
    if (!g) return;
    g.members = g.members.filter((i) => i !== m.id);
    if (!g.members.length) return this.disband(g);
    if (g.leader === m.id) g.leader = g.members[0];
    if (!quiet) this.gtell(g, `${m.name} ha lasciato la gilda.`);
    if (this.mobs.has(m.id)) this.mobChanged(m);
    m.dSt = true;
  },
  disband(g) {
    this.gtell(g, 'La gilda è stata sciolta.');
    for (const i of g.members) {
      const p = this.players.get(i);
      if (p) {
        p.guild = 0;
        p.gtitle = '';
        if (this.mobs.has(p.id)) this.mobChanged(p);
        p.dSt = true;
      }
    }
    for (const o of this.guilds.values()) {
      o.wars = o.wars.filter((i) => i !== g.id);
      o.decl = o.decl.filter((i) => i !== g.id);
      o.allies = o.allies.filter((i) => i !== g.id);
      o.prop = (o.prop || []).filter((i) => i !== g.id);
    }
    this.guilds.delete(g.id);
    for (const it of [...this.items.values()]) if (it.t === 'guildstone' && it.gid === g.id) this.del(it);
  },
  // --- Alleanze: una gilda propone, l'altra accetta; ognuna può uscirne quando vuole ---
  guildRecolor() {
    for (const s of this.sessions)
      if (s.mob) for (const p of this.mobsNear(s.mob.x, s.mob.y, 22)) if (p.pl) this.showMob(s, p);
  },
  unally(g, o) {
    const had = g.allies.includes(o.id);
    for (const [a, b] of [
      [g, o],
      [o, g],
    ]) {
      a.allies = a.allies.filter((i) => i !== b.id);
      a.prop = (a.prop || []).filter((i) => i !== b.id);
    }
    return had;
  },
  guildAllies(m, g, back) {
    const lead = g.leader === m.id,
      N = (i) => this.guilds.get(i),
      row = (o, s, b) => ({ x: `${o.name} [${o.abbr}]`, s, b: lead ? b : [] }),
      again = () => this.guildAllies(m, g, back);
    g.prop = g.prop || [];
    const L = [];
    for (const o of this.guilds.values()) {
      if (o === g || g.wars.includes(o.id)) continue;
      const id = String(o.id);
      if (g.allies.includes(o.id)) L.push(row(o, 'alleata', [['x' + id, 'Sciogli']]));
      else if (o.prop?.includes(g.id))
        L.push(
          row(o, 'vi propone un’alleanza', [
            ['y' + id, 'Accetta'],
            ['x' + id, 'Rifiuta'],
          ]),
        );
      else if (g.prop.includes(o.id)) L.push(row(o, 'proposta inviata, in attesa', [['x' + id, 'Ritira']]));
      else if (lead) L.push(row(o, `${o.members.length} membri`, [['a' + id, 'Proponi']]));
    }
    this.gump(
      m,
      {
        key: 'gl',
        ti: 'Alleanze',
        w: 340,
        el: [
          {
            k: 'p',
            x: 'Gli alleati hanno il nome verde e fra loro possono colpirsi senza diventare criminali, come i compagni di gilda.',
          },
          L.length ? { k: 'list', l: L } : { k: 'p', x: 'Nessuna alleanza.' },
          { k: 'btns', l: [['back', 'Indietro']] },
        ],
      },
      (q) => {
        const o = N(+String(q).slice(1));
        if (q === 'back' || !this.guilds.has(g.id)) return back();
        if (!o || o === g || g.leader !== m.id) return again();
        if (q[0] === 'x') {
          if (this.unally(g, o)) {
            this.gtell(g, `L’alleanza con ${o.name} è finita.`);
            this.gtell(o, `L’alleanza con ${g.name} è finita.`);
            this.guildRecolor();
          }
        } else if (g.wars.includes(o.id) || g.decl.includes(o.id) || o.decl.includes(g.id))
          this.sys(m, 'Prima chiudete la guerra.');
        else if (q[0] === 'y' && o.prop?.includes(g.id)) {
          this.unally(g, o);
          g.allies.push(o.id);
          o.allies.push(g.id);
          this.gtell(g, `Alleanza con ${o.name}!`);
          this.gtell(o, `Alleanza con ${g.name}!`);
          this.guildRecolor();
        } else if (q[0] === 'a' && !g.allies.includes(o.id) && !g.prop.includes(o.id)) {
          g.prop.push(o.id);
          this.gtell(o, `${g.name} vi propone un’alleanza. Il capo può accettare dal terminale.`);
          this.sys(m, 'Proposta inviata.');
        }
        again();
      },
    );
  },
  guildGump(m, st) {
    const g = this.guilds.get(st.gid);
    if (!g) return this.del(st);
    const nm = (i) => this.players.get(i)?.name || '?',
      isM = g.members.includes(m.id),
      lead = g.leader === m.id,
      others = [...this.guilds.values()].filter((o) => o !== g);
    const again = () => this.guildGump(m, st);
    const el = [
      { k: 'p', x: g.motto || 'Nessun motto.' },
      {
        k: 'kv',
        l: [
          ['Sigla', g.abbr],
          ['Capo', nm(g.leader)],
          ['Membri', g.members.length],
          [
            'In guerra con',
            g.wars
              .map((i) => this.guilds.get(i)?.abbr)
              .filter(Boolean)
              .join(', ') || 'nessuno',
          ],
          [
            'Alleata con',
            g.allies
              .map((i) => this.guilds.get(i)?.abbr)
              .filter(Boolean)
              .join(', ') || 'nessuno',
          ],
          [
            'Antenne',
            this.turf
              .filter((T) => T.own === 'g' + g.id)
              .map((T) => T.n)
              .join(', ') || 'nessuna',
          ],
        ],
      },
    ];
    const menu = [
      ['mem', 'Elenco membri'],
      ['wars', 'Guerre'],
    ];
    if (!isM && !m.guild) menu.push(['ask', 'Candidati alla gilda']);
    if (isM)
      menu.push(
        ['ally', 'Alleanze'],
        ['cash', `Cassa: ${g.cr || 0}`],
        ['rec', 'Recluta un giocatore'],
        ['leave', 'Lascia la gilda'],
      );
    if (lead)
      menu.push(
        ['cand', `Candidature (${g.cands.length})`],
        ['war', 'Dichiara guerra o accetta'],
        ['motto', 'Cambia motto'],
        ['title', 'Assegna un titolo'],
        ['kick', 'Espelli un membro'],
        ['pass', 'Cedi il comando'],
        ['disb', 'Sciogli la gilda'],
      );
    el.push({ k: 'menu', l: menu });
    const list = (ti, l, cb) =>
      this.gump(m, { key: 'gl', ti, w: 320, el: [{ k: 'list', l }] }, (b) => {
        cb(b);
      });
    const join = (p) => {
      if (p.guild || g.members.includes(p.id)) return;
      p.guild = g.id;
      p.gtitle = '';
      g.members.push(p.id);
      g.cands = g.cands.filter((i) => i !== p.id);
      if (this.mobs.has(p.id)) this.mobChanged(p);
      p.dSt = true;
      this.gtell(g, `${p.name} è entrato nella gilda.`);
    };
    this.gump(m, { key: 'guild', ti: g.name, w: 340, el }, (b) => {
      if (!this.guilds.has(g.id) || dist(m, st) > 6) return;
      if (b === 'mem')
        return list(
          'Membri',
          g.members.map((i) => ({
            x: nm(i) + (i === g.leader ? ' (capo)' : ''),
            s: this.players.get(i)?.gtitle || '',
            b: [],
          })),
          again,
        );
      if (b === 'wars')
        return list(
          'Guerre',
          [
            ...g.wars.map((i) => ({
              x: this.guilds.get(i)?.name || '?',
              s: `uccisioni: ${g.kills[i] || 0}, subite: ${this.guilds.get(i)?.kills[g.id] || 0}`,
              b: lead ? [['p' + i, 'Chiedi pace']] : [],
            })),
            ...g.decl.map((i) => ({
              x: this.guilds.get(i)?.name || '?',
              s: 'dichiarata, in attesa di risposta',
              b: lead ? [['p' + i, 'Ritira']] : [],
            })),
          ],
          (q) => {
            if (lead && q?.[0] === 'p') {
              const o = this.guilds.get(+q.slice(1));
              if (o) {
                g.wars = g.wars.filter((i) => i !== o.id);
                o.wars = o.wars.filter((i) => i !== g.id);
                g.decl = g.decl.filter((i) => i !== o.id);
                this.gtell(g, `Pace con ${o.name}.`);
                this.gtell(o, `Pace con ${g.name}.`);
                this.guildRecolor();
              }
            }
            again();
          },
        );
      if (b === 'ally' && isM) return this.guildAllies(m, g, again);
      if (b === 'ask' && !m.guild) {
        if (!g.cands.includes(m.id)) g.cands.push(m.id);
        this.gtell(g, `${m.name} si è candidato.`);
        return this.sys(m, 'Candidatura inviata.');
      }
      if (b === 'cash' && isM) return this.guildCash(m, g, again);
      if (b === 'leave' && isM) return this.leaveGuild(m);
      if (b === 'rec' && isM)
        return this.target(m, { k: 'mob' }, (r) => {
          const t = r?.m;
          if (!t?.pl || t.guild || !this.sess(t) || !this.hears(m, t)) return this.sys(m, 'Non può essere reclutato.');
          this.gump(
            t,
            {
              key: 'ginv',
              ti: 'Invito in gilda',
              w: 300,
              el: [
                { k: 'p', x: `${m.name} ti invita nella gilda ${g.name} [${g.abbr}].` },
                {
                  k: 'btns',
                  l: [
                    ['ok', 'Accetta'],
                    ['no', 'Rifiuta'],
                  ],
                },
              ],
            },
            (q) => {
              if (q === 'ok' && this.guilds.has(g.id)) join(t);
            },
          );
        });
      if (!lead) return;
      if (b === 'cand')
        return list(
          'Candidature',
          g.cands.map((i) => ({
            x: nm(i),
            b: [
              ['y' + i, 'Accetta'],
              ['n' + i, 'Rifiuta'],
            ],
          })),
          (q) => {
            const p = this.players.get(+String(q).slice(1));
            if (p) {
              if (q[0] === 'y') join(p);
              else g.cands = g.cands.filter((i) => i !== p.id);
            }
            again();
          },
        );
      if (b === 'war')
        return list(
          'Dichiara guerra',
          others
            .filter((o) => !g.wars.includes(o.id) && !g.decl.includes(o.id))
            .map((o) => ({
              x: `${o.name} [${o.abbr}]`,
              s: o.decl.includes(g.id) ? 'vi ha dichiarato guerra' : `${o.members.length} membri`,
              b: [[String(o.id), o.decl.includes(g.id) ? 'Accetta' : 'Dichiara']],
            })),
          (q) => {
            const o = this.guilds.get(+q);
            if (o) {
              if (this.unally(g, o)) {
                this.gtell(g, `L’alleanza con ${o.name} è finita.`);
                this.gtell(o, `L’alleanza con ${g.name} è finita.`);
                this.guildRecolor();
              }
              if (o.decl.includes(g.id)) {
                o.decl = o.decl.filter((i) => i !== g.id);
                g.wars.push(o.id);
                o.wars.push(g.id);
                this.gtell(g, `Guerra con ${o.name}!`);
                this.gtell(o, `Guerra con ${g.name}!`);
                this.guildRecolor();
              } else {
                g.decl.push(o.id);
                this.gtell(o, `${g.name} vi ha dichiarato guerra. Il capo può accettare dal terminale.`);
                this.sys(m, 'Dichiarazione inviata.');
              }
            }
            again();
          },
        );
      if (b === 'motto')
        return this.gump(
          m,
          {
            key: 'gm',
            ti: 'Motto',
            w: 320,
            el: [
              { k: 'in', id: 'x', x: 'Motto della gilda', v: g.motto },
              { k: 'btns', l: [['ok', 'Salva']] },
            ],
          },
          (q, v) => {
            if (q === 'ok')
              g.motto = String(v.x || '')
                .replace(/[\u0000-\u001f<>]/g, '')
                .slice(0, 80);
            again();
          },
        );
      const pickM = (ti, lab, fn) =>
        list(
          ti,
          g.members
            .filter((i) => i !== m.id || b === 'title')
            .map((i) => ({ x: nm(i), s: this.players.get(i)?.gtitle || '', b: [[String(i), lab]] })),
          (q) => {
            const p = this.players.get(+q);
            if (p && p.guild === g.id) fn(p);
            else again();
          },
        );
      if (b === 'title')
        return pickM('Titoli', 'Scegli', (p) =>
          this.gump(
            m,
            {
              key: 'gt',
              ti: `Titolo per ${p.name}`,
              w: 300,
              el: [
                { k: 'in', id: 'x', x: 'Titolo', v: p.gtitle || '' },
                { k: 'btns', l: [['ok', 'Salva']] },
              ],
            },
            (q, v) => {
              if (q === 'ok') {
                p.gtitle = String(v.x || '')
                  .replace(/[\u0000-\u001f<>]/g, '')
                  .slice(0, 20);
                if (this.mobs.has(p.id)) this.mobChanged(p);
              }
              again();
            },
          ),
        );
      if (b === 'kick')
        return pickM('Espelli', 'Espelli', (p) => {
          this.sys(p, `Sei stato espulso da ${g.name}.`);
          this.leaveGuild(p);
          again();
        });
      if (b === 'pass')
        return pickM('Cedi il comando', 'Nomina capo', (p) => {
          g.leader = p.id;
          this.gtell(g, `${p.name} è il nuovo capo.`);
          again();
        });
      if (b === 'disb')
        return this.gump(
          m,
          {
            key: 'gd',
            ti: 'Sciogliere la gilda?',
            w: 300,
            el: [
              {
                k: 'btns',
                l: [
                  ['ok', 'Sciogli'],
                  ['no', 'Annulla'],
                ],
              },
            ],
          },
          (q) => {
            if (q === 'ok') this.disband(g);
          },
        );
    });
  },
};
export default (W) => Object.assign(W.prototype, M);
