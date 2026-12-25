// La gente di Cromia: chi lavora, chi passeggia, chi aspetta la pioggia sotto una tettoia. Ognuno ha qualcosa da fare e reagisce a quello che gli succede attorno.
import { AFTER as FATE } from '../ops.js';
import { DX, DY, dist, cheb, rnd, chance, pick, dirTo } from '../const.js';
import { MOBS } from '../mobs.js';
import { CITIES, STATICS } from '../map.js';
import { BARKS } from './npc.js';

// mestieri: gesto, durata, suono, attrezzo in mano
const WORK = {
  smith: [['smith', 1700, 'anvil', 'smithhammer']],
  arms: [
    ['craft', 1400, 'drill'],
    ['look', 1800],
  ],
  armor: [['craft', 1400, 'drill']],
  tinker: [['craft', 1400, 'solder']],
  carpenter: [['craft', 1400, 'drill']],
  tailor: [['craft', 1400, 'sew']],
  chem: [['craft', 1400, 'bubble']],
  hacker: [['type', 1200, 'type']],
  noodle: [['craft', 1400, 'sizzle']],
  bar: [
    ['craft', 1400],
    ['drink', 1300],
  ],
  garage: [['craft', 1400, 'solder']],
  music: [['play', 1700]],
  banker: [['type', 1200, 'type']],
  healer: [
    ['type', 1200, 'type'],
    ['look', 1800],
  ],
  trainer: [
    ['stretch', 2300],
    ['salute', 1500],
  ],
  fisher: [['stretch', 2300]],
  hotel: [['type', 1200, 'type']],
  guild: [['type', 1200, 'type']],
};
const HELLO = {
  banker: ['Buongiorno. Conto o cassetta?', 'La sua pratica è già pronta.'],
  healer: ['Siediti, ti do un’occhiata.', 'Quella ferita non mi piace.'],
  smith: ['Metallo buono, prezzi onesti.', 'Attento alle scintille.'],
  arms: ['Tutto con numero di serie. Quasi.', 'Provala pure, ma non qui dentro.'],
  armor: ['Una piastra in più non ha mai ucciso nessuno.'],
  tailor: ['Quella giacca ha visto giorni migliori.', 'Ho un taglio perfetto per te.'],
  chem: ['Non toccare le fiale verdi.'],
  hacker: ['Entra, chiudi, non parlare al telefono.', 'Hai patchato il deck?'],
  bar: ['Cosa ti verso?', 'Il solito?', 'Sgabello libero in fondo.'],
  noodle: ['Brodo fresco di stamattina.', 'Piccante o molto piccante?'],
  garage: ['Attento, quella morde.', 'La tua moto fa un rumore strano.'],
  music: ['Senti che bassi.'],
  hotel: ['Una stanza? Ne ho una senza finestre.'],
  jeweler: ['Guardare non costa. Toccare sì.'],
  fence: ['Io non ti ho visto, tu non hai visto me.'],
  provision: ['C’è tutto, basta cercare.'],
  carpenter: ['Montaggio incluso.'],
  trainer: ['Schiena dritta!'],
  estate: ['Vuoi una casa con vista smog?'],
  fisher: ['Oggi abboccano. Non chiedere cosa.'],
};
const HI = ['Ciao.', 'Serata lunga, eh?', 'Occhio là fuori.', 'Ehi.', 'Come butta?'],
  NAMED = [(n) => `Salve, ${n}.`, (n) => `Oh, ${n}. Buona serata.`, (n) => `Ma tu sei ${n}!`];
const SEE = {
  war: ['Ehi, giù quell’arma.', 'Non sparare, me ne vado!', 'Tranquillo, eh?'],
  hurt: ['Perdi sangue, lo sai?', 'Ti serve un medico, subito.', 'C’è un ripperdoc qui vicino.'],
  ride: ['Bella moto.', 'Quanto fa in rettilineo?', 'Parcheggiala lontano dai ladri.'],
  red: ['È lui! L’assassino!', 'Non guardarlo negli occhi.'],
  naked: ['Ti hanno rubato anche i pantaloni?'],
  rain: ['Copriti, questa pioggia scioglie la vernice.'],
  ghost: ['Hai sentito freddo anche tu?'],
  fame: ['È quello delle notizie!', 'Mi fai un autografo sul visore?'],
};
const DUCK = ['Sparano!', 'Tutti giù!', 'Di nuovo?!', 'Chiamate CromiaSec!', 'Via, via!'],
  AFTER = ['Se ne sono andati?', 'Io cambio quartiere.', 'Un’altra serata tranquilla a Cromia.', 'L’ho ripreso tutto.'];
// dialoghi a turni
const CHAT = [
    ['Hai visto la partita?', 'Quale? Quella truccata?', 'Tutte, allora.'],
    ['Mi hanno aumentato l’affitto.', 'A te? A me hanno tolto la finestra.', 'Però il neon entra lo stesso.'],
    ['Il mio chip parla nel sonno.', 'E cosa dice?', 'Pubblicità, soprattutto.'],
    ['Domani lavori?', 'Se il capo si ricorda di accendermi.', 'Beato te, io sono sempre acceso.'],
    ['Senti che odore di noodles.', 'È l’unica cosa vera rimasta in questa via.', 'Vera… non esageriamo.'],
    ['Dicono che i Razziatori si stiano riunendo.', 'Dicono, dicono. E CromiaSec?', 'CromiaSec prende nota.'],
    ['Mio fratello è andato oltre la Dorsale.', 'E ha scritto?', 'Una volta. Solo la lettera “a”.'],
    ['Ho comprato un occhio nuovo.', 'Usato?', 'Come nuovo. Vede ancora le cose del vecchio proprietario.'],
    [
      'C’è un contratto sulla bacheca, pagano bene.',
      'Se pagano bene, qualcuno non torna.',
      'Appunto. Meno concorrenza.',
    ],
    [
      'Ti ricordi il sole?',
      'Quello arancione dietro lo smog?',
      'No, quello prima.',
      'Nessuno si ricorda quello prima.',
    ],
    ['Hai una sigaretta?', 'Ho smesso.', 'Anch’io. Era per tenerla in mano.'],
    ['Stasera suonano al Bar Frequenza.', 'Quella che canta coi modem?', 'È ipnotica, giuro.'],
    ['La mia IA di casa mi ha bloccato fuori.', 'Di nuovo?', 'Dice che devo riflettere.'],
    ['Hai aggiornato il firmware del braccio?', 'Sì, ora saluta da solo.', 'Lo vedo.'],
    ['Vendono ossigeno alla spina, adesso.', 'E com’è?', 'Un po’ frizzante.'],
  ],
  RAIN = [
    ['Pioggia acida, che novità.', 'Almeno lava i marciapiedi.', 'E li consuma.'],
    ['Il mio ombrello è sotto brevetto.', 'Nel senso?', 'Si apre solo se pago.'],
  ];

const M = {
  // luoghi interessanti di una città, trovati una volta sola
  spotsOf(c) {
    this.spotC = this.spotC || new Map();
    let L = this.spotC.get(c.id);
    if (L) return L;
    L = [];
    const K = {
      bench: 'sit',
      vending: 'vend',
      holo: 'watch',
      arcade: 'play',
      jukebox: 'dance',
      fountain: 'watch',
      billboard: 'watch',
      bounty: 'read',
      streetlamp: 'lean',
    };
    for (let y = c.y; y < c.y + c.h; y++)
      for (let x = c.x; x < c.x + c.w; x++) {
        const s = this.map.s(x, y),
          k = s && K[STATICS[s].key];
        if (!k || (k === 'lean' && (x * 7 + y * 13) % 5)) continue;
        if (k === 'sit') {
          L.push({ k, x, y, d: 4 });
          continue;
        }
        for (const d of [4, 2, 6, 0]) {
          const a = x + DX[d],
            b = y + DY[d];
          if (!this.map.blocked(a, b)) {
            L.push({ k, x: a, y: b, d: (d + 4) & 7, b: this.map.b(a, b) });
            break;
          }
        }
      }
    for (const b of this.map.buildings) {
      if (!b || b.tower || b.x < c.x || b.y < c.y || b.x >= c.x + c.w || b.y >= c.y + c.h || b.type === 'police')
        continue;
      const y = b.y + b.h - 1;
      for (let i = 0; i < 3; i++) {
        const a = b.x + 1 + (((b.seed || 1) * (i + 3) * 7) % Math.max(1, b.w - 2)),
          q = y - 1 - (i % Math.max(1, Math.min(3, b.h - 3)));
        if (!this.map.blocked(a, q) && this.map.b(a, q))
          L.push({
            k: ['bar', 'noodle', 'club'].includes(b.type) ? 'drink' : 'shop',
            x: a,
            y: q,
            d: 0,
            b: b.id,
            in: 1,
          });
      }
    }
    this.spotC.set(c.id, L);
    return L;
  },
  taken(m, x, y) {
    for (const o of this.mobsNear(x, y, 1))
      if (o !== m && ((o.x === x && o.y === y) || (o.job && o.job.x === x && o.job.y === y))) return true;
    return false;
  },
  pickJob(m) {
    const c = CITIES[m.city],
      n = this.now,
      night = this.daylight() < 0.34;
    if (!c) return null;
    const L = this.spotsOf(c),
      C = [];
    let sum = 0;
    for (const s of L) {
      const d = cheb(m.x, m.y, s.x, s.y);
      if (d < 3 || d > 26 || (m.lastJob && m.lastJob[0] === s.x && m.lastJob[1] === s.y)) continue;
      let w =
        { sit: 3, vend: 2, watch: 1.2, play: 2, dance: 1, read: 0.8, lean: 0.8, shop: 1.4, drink: 1.6 }[s.k] /
        (1 + d / 12);
      if (this.rain) w *= s.in || s.b ? 3 : 0.25;
      if (night) w *= s.k === 'drink' || s.k === 'dance' || s.k === 'play' ? 3 : s.k === 'sit' ? 0.5 : 1;
      C.push([s, w]);
      sum += w;
    }
    if (!C.length) return null;
    let r = Math.random() * sum;
    for (const [s, w] of C)
      if ((r -= w) <= 0)
        return this.taken(m, s.x, s.y)
          ? null
          : { ...s, go: 1, pace: this.rain && !s.b ? 260 : 440 + (m.id % 9) * 22, give: n + 45000, f: 0 };
    return null;
  },
  face(m, o) {
    const d = dirTo(m.x, m.y, o.x, o.y);
    if (d === m.d) return;
    m.d = d;
    this.near(m.x, m.y, { t: 'mv', id: m.id, x: m.x, y: m.y, d, r: 0 });
  },
  // paura: si scappa, ci si abbassa, qualcuno filma
  scare(m, x, y) {
    if (m.tp === 'guard' || m.escortOf || (m.flee || 0) > this.now) return;
    if (m.vendor && m.bid) {
      if (chance(0.3)) this.say(m, pick(DUCK), 'chat');
      return;
    }
    m.job = null;
    m.talk = 0;
    if (chance(0.16)) {
      this.anim(m, 'wrist', 2700);
      m.nextMove = this.now + 2800;
      this.face(m, { x, y });
      return;
    }
    m.flee = this.now + rnd(4500, 8500);
    m.nextMove = Math.min(m.nextMove || 0, this.now + rnd(100, 500));
    m.fleeFrom = 0;
    m.fleeAt = [x, y];
    m.shaken = 1;
    if (chance(0.3)) this.say(m, pick(DUCK), 'chat');
  },
  // due che si fermano a parlare
  startTalk(a, b) {
    const nw = this.newsL?.length && chance(0.4) ? pick(this.newsL.slice(-6)) : null,
      L =
        nw && this.now - nw.t < 40 * 60000
          ? [
              `Hai sentito? ${nw.x}`,
              pick(['Ma va.', 'Lo dicono tutti.', 'E tu ci credi?', 'Finalmente qualcosa.']),
              pick([
                'Io ci credo. Mi serve crederci.',
                'Aspetta domani, diranno il contrario.',
                'Me l’ha detto uno che c’era.',
              ]),
            ]
          : pick(this.rain && chance(0.5) ? RAIN : CHAT),
      id = (this.talkN = (this.talkN || 0) + 1),
      n = this.now;
    let at = 500;
    for (const m of [a, b]) {
      m.talk = id;
      m.job = null;
      m.goal = null;
      m.nextMove = n + 3400 * L.length + 1500;
      m.talkT = n + 60000 + rnd(0, 60000);
    }
    this.face(a, b);
    this.face(b, a);
    L.forEach((x, i) => {
      const q = i & 1 ? b : a,
        o = i & 1 ? a : b;
      this.after(at, () => {
        if (a.talk !== id || b.talk !== id || q.gone || o.gone || q.dead || o.dead || dist(q, o) > 3) return;
        this.face(q, o);
        this.say(q, x, 'chat');
        if (chance(0.25))
          this.after(1500, () => {
            if (o.talk === id && !o.gone) this.anim(o, pick(['shrug', 'look']), 1500);
          });
      });
      at += 1700 + x.length * 48;
    });
    this.after(at, () => {
      for (const m of [a, b])
        if (m.talk === id) {
          m.talk = 0;
          m.nextMove = this.now + rnd(500, 2500);
        }
    });
  },
  // un commento su chi passa, senza esagerare
  notice(m) {
    const n = this.now;
    if (n < (m.eyeT || 0)) return;
    m.eyeT = n + 900;
    let p = null,
      bd = 4;
    for (const o of this.mobsNear(m.x, m.y, 3))
      if (o.pl && !o.hidden && this.sees(m, o)) {
        const d = dist(m, o);
        if (d < bd) {
          bd = d;
          p = o;
        }
      }
    if (!p) {
      m.eye = 0;
      return;
    }
    if (m.eye === p.id) return;
    m.eye = p.id;
    if (!m.job?.go && !m.talk) this.face(m, p);
    const M0 = m.met || (m.met = {});
    if (n - (M0[p.id] || 0) < 150000 || n < (p.barkT || 0)) return;
    const shop = m.vendor && m.bid,
      red = this.isRed(p) || this.isCrim(p);
    if (!shop && !red && chance(0.55)) {
      M0[p.id] = n - 90000;
      return;
    }
    M0[p.id] = n;
    p.barkT = n + (shop ? 2500 : 7000);
    const naked = !p.equip.torso && !p.equip.shirt && !p.equip.robe && !p.equip.legs && !p.equip.pants;
    const F = !p.dead && this.fameOf(p),
      reg = shop && p.reg?.[`${m.city}.${m.vt || m.vendor}`];
    const E = !p.dead && !red && this.endOf(p);
    const x =
      E && chance(0.3)
        ? pick(FATE[E].crowd)
        : F && chance(0.6)
          ? pick([
              `Ma tu sei ${p.name}! ${p.female ? 'Quella' : 'Quello'} che ${F}.`,
              `Si parla di te, ${p.name}. Dicono che ${F.replace(/^ha /, 'hai ')}.`,
            ])
          : reg > 2
            ? pick([
                `${p.name}! Il solito?`,
                `Di nuovo qui, ${p.name}. Ti ho tenuto da parte la roba buona.`,
                'Ah, il mio cliente preferito. Lo dico a tutti, ma con te è vero.',
              ])
            : p.dead
              ? pick(SEE.ghost)
              : red && m.city !== 4
                ? pick(SEE.red)
                : p.war && this.weapon(p)
                  ? pick(SEE.war)
                  : p.hits < p.maxHits * 0.4
                    ? pick(SEE.hurt)
                    : shop
                      ? chance(0.6) && HELLO[m.vt || m.vendor]
                        ? pick(HELLO[m.vt || m.vendor])
                        : pick(NAMED)(p.name)
                      : naked
                        ? pick(SEE.naked)
                        : p.mount
                          ? pick(SEE.ride)
                          : p.fame > 8000 && chance(0.5)
                            ? pick(SEE.fame)
                            : this.rain && !this.map.b(m.x, m.y) && chance(0.4)
                              ? pick(SEE.rain)
                              : chance(0.45)
                                ? pick(BARKS)
                                : pick(HI);
    this.say(m, x, shop ? 'say' : 'chat');
    if (!m.moving && !p.dead && !red)
      this.after(200, () => {
        if (!m.gone && !m.talk) this.anim(m, shop && chance(0.4) ? 'bow' : chance(0.4) ? 'wave' : 'talk', 1700);
      });
  },
  npcThink(m) {
    const n = this.now;
    if (m.temp || m.vendor === 'player') return;
    if (m.tp === 'guard') return this.guardThink(m);
    if (m.flee > n) {
      if (n > (m.nextMove || 0)) {
        const f = this.mobs.get(m.fleeFrom) || (m.fleeAt && { x: m.fleeAt[0], y: m.fleeAt[1] });
        m.pace = 230;
        m.nextMove = n + 250;
        if (f) this.away(m, f);
      }
      return;
    }
    if (m.shaken && !m.escortOf) {
      m.shaken = 0;
      m.nextMove = n + rnd(1200, 3000);
      this.anim(m, 'look', 2200);
      if (chance(0.35))
        this.after(900, () => {
          if (!m.gone) this.say(m, pick(AFTER), 'chat');
        });
      return;
    }
    if (m.escortOf) return this.escortThink(m);
    if (!m.talk) this.notice(m);
    if (n < (m.nextMove || 0)) return;
    if (m.hero) {
      m.nextMove = n + rnd(5000, 12000);
      this.anim(m, { iride: 'type', tazio: 'look', lenz: 'type', falco: 'drink', volt: 'stretch' }[m.hero], 1500);
      return;
    }
    if (m.vendor && m.bid) {
      // al banco: si lavora
      m.nextMove = n + rnd(6000, 16000);
      if (chance(0.3)) {
        const d = rnd(0, 7),
          x = m.x + DX[d],
          y = m.y + DY[d];
        if (cheb(x, y, m.home[0], m.home[1]) <= 1 && this.map.b(x, y) === m.bid) {
          m.pace = 480;
          this.mstep(m, d);
        }
        return;
      }
      const W = WORK[m.vt || m.vendor],
        q = W ? pick(W) : ['look', 1800];
      this.anim(m, q[0], q[1], q[3]);
      if (q[2])
        this.after(q[1] * 0.4, () => {
          if (!m.gone) this.snd(m, q[2], 7);
        });
      return;
    }
    if (m.escort != null || m.vendor) {
      this.wander(m, m.r);
      if (m.escort != null && chance(0.02))
        for (const s of this.sessions)
          if (s.mob && dist(s.mob, m) < 7) {
            this.say(m, this.escortLine(m));
            break;
          }
      return;
    }
    this.citizenThink(m, n);
  },
  citizenThink(m, n) {
    if (m.talk) return;
    const J = m.job;
    if (!J) {
      if (n > (m.talkT || 0))
        for (const o of this.mobsNear(m.x, m.y, 2))
          if (
            o !== m &&
            o.npc &&
            o.tp === 'npc' &&
            !o.vendor &&
            o.escort == null &&
            !o.talk &&
            !(o.flee > n) &&
            n > (o.talkT || 0) &&
            !o.job?.go &&
            this.sees(m, o) &&
            chance(0.5)
          )
            return this.startTalk(m, o);
      m.job = chance(0.82) ? this.pickJob(m) : null;
      if (!m.job) {
        this.wander(m, 9);
        if (this.map.b(m.x, m.y) && !m.bid && !m.goal) m.nextMove = n + 600;
      }
      return;
    }
    if (J.go) {
      if (n > J.give || J.f > 7) {
        m.job = null;
        m.nextMove = n + rnd(400, 1500);
        return;
      }
      if (m.x === J.x && m.y === J.y) {
        J.go = 0;
        J.until =
          n +
          {
            sit: rnd(14000, 40000),
            vend: 5200,
            watch: rnd(7000, 16000),
            play: rnd(10000, 26000),
            dance: rnd(12000, 28000),
            read: rnd(6000, 11000),
            lean: rnd(9000, 22000),
            shop: rnd(9000, 20000),
            drink: rnd(14000, 34000),
          }[J.k];
        J.n = 0;
        m.d = J.d;
        this.near(m.x, m.y, { t: 'mv', id: m.id, x: m.x, y: m.y, d: m.d, r: 0 });
        m.nextMove = n + 700;
        return;
      }
      m.pace = J.pace;
      m.nextMove = n + J.pace;
      const x = m.x,
        y = m.y;
      this.toward(m, J.x, J.y, 0);
      if (m.x === x && m.y === y && m.nextMove <= n + J.pace) J.f++;
      else J.f = Math.max(0, J.f - 0.3);
      return;
    }
    if (n > J.until || (this.rain && J.k === 'sit' && !J.b)) {
      m.lastJob = [J.x, J.y];
      m.job = null;
      m.nextMove = n + rnd(300, 1500);
      return;
    }
    J.n++;
    m.nextMove = n + rnd(2600, 6200);
    switch (J.k) {
      case 'vend':
        if (J.n === 1) {
          this.anim(m, 'type', 1000);
          this.snd(m, 'vending', 7);
          m.nextMove = n + 1700;
        } else {
          this.anim(m, 'drink', 1300);
          m.nextMove = n + 3200;
        }
        break;
      case 'play':
        this.anim(m, 'type', 1200);
        if (chance(0.3)) this.snd(m, 'arcade', 6);
        if (chance(0.12)) {
          this.anim(m, 'cheer', 1900);
          this.say(m, pick(['Nuovo record!', 'Sì!', 'Ancora una.']), 'chat');
        }
        break;
      case 'dance':
        this.anim(m, 'dance', 6400);
        m.nextMove = n + 6400;
        break;
      case 'drink':
        this.anim(m, pick(['drink', 'drink', 'eat', 'look']), 1500);
        break;
      case 'shop':
        this.anim(m, pick(['look', 'point', 'look', 'pick']), 1500);
        if (chance(0.3)) this.face(m, { x: m.x + rnd(-2, 2), y: m.y - 2 });
        break;
      case 'read':
        this.anim(m, pick(['point', 'look', 'type']), 1300);
        break;
      case 'watch':
        this.anim(m, pick(['look', 'point', 'wrist']), 2000);
        break;
      case 'lean':
        this.anim(m, pick(['wrist', 'look', 'stretch']), 2500);
        break;
      default:
        if (chance(0.3)) this.anim(m, pick(['look', 'wrist']), 2500);
    }
  },
  escortLine(m) {
    const i = m.escort;
    return `Cerco qualcuno che mi scorti ${i === 4 ? 'al Covo dei Senza Nome' : `${/^A/.test(CITIES[i].n) ? 'ad' : 'a'} ${CITIES[i].n}`}.`;
  },
  // agenti: pattuglie vere, occhio a criminali e a bestie che entrano in città
  guardThink(m) {
    const n = this.now;
    if (n > (m.nextScan || 0)) {
      m.nextScan = n + 1200;
      const G = this.map.guarded(m.x, m.y);
      for (const o of this.mobsNear(m.x, m.y, 9)) {
        if (o.dead || o.npc || o.vendor || o.hidden || o.gm) continue;
        if (o.pl) {
          if ((this.isRed(o) || this.isCrim(o)) && this.sees(m, o)) {
            this.face(m, o);
            this.anim(m, 'point', 1000);
            this.guardStrike(o);
            return;
          }
        } else if (G && !o.owner && MOBS[o.tp]?.ai !== 'animal' && this.map.guarded(o.x, o.y) && this.sees(m, o)) {
          this.face(m, o);
          this.say(m, pick(['Minaccia in area protetta.', 'Bersaglio agganciato.', 'Sgomberate la strada!']));
          this.guardStrike(o);
          return;
        }
      }
    }
    if (n < (m.nextMove || 0)) return;
    for (const o of this.mobsNear(m.x, m.y, 2))
      if (o.pl && !o.dead && !o.hidden && n - ((m.met || (m.met = {}))[o.id] || 0) > 240000) {
        m.met[o.id] = n;
        this.face(m, o);
        this.anim(m, 'salute', 1500);
        m.goal = null;
        m.nextMove = n + 2000;
        if (chance(0.5))
          this.say(
            m,
            o.war
              ? pick(['Arma nel fodero, cittadino.', 'Niente scherzi qui.'])
              : pick([
                  'Circolare.',
                  'Tutto tranquillo, per ora.',
                  'Documenti in regola? Bene.',
                  'Buona serata, cittadino.',
                ]),
            'chat',
          );
        return;
      }
    this.wander(m, Math.max(m.r || 6, 9));
  },
};
export default (W) => Object.assign(W.prototype, M);
