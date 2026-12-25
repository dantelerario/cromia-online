// Lavoretti: come guadagnano i mestieri che non combattono. Mance a chi suona, cassette senza chiave da aprire, droni domati da rivendere.
import { MOBS } from '../mobs.js';
import { dist, rnd, chance, pick, clamp } from '../const.js';

const MIN = 60000,
  THANKS = [
    'Bella questa. Tieni.',
    'La suonava mio padre.',
    'Per il caffè.',
    'Ancora un po’ e ballo.',
    'Finalmente qualcosa che non è pubblicità.',
  ];

const M = {
  // --- Mance: ogni passante paga una volta ogni sei minuti, due al massimo per brano ---
  busk(m) {
    if (!this.map.cityAt(m.x, m.y) || m.hidden) return;
    const L = [...this.mobsNear(m.x, m.y, 7)]
      .filter((o) => o.npc && !o.vendor && !o.hero && !o.dead && o.tp === 'npc' && this.sees(o, m))
      .sort((a, b) => dist(m, a) - dist(m, b));
    if (!L.length) return;
    const fresh = L.filter((o) => this.now > (o.tipT || 0)).slice(0, 2);
    if (!fresh.length) {
      if (this.now > (m.buskMsg || 0)) {
        m.buskMsg = this.now + 20000;
        this.sys(m, 'Chi sta qui attorno ha già pagato: aspetta gente nuova o cambia angolo.');
      }
      return;
    }
    let tot = 0;
    for (const o of fresh) {
      o.tipT = this.now + 6 * MIN;
      tot += rnd(2, 4 + Math.floor(this.skill(m, 'music') / 12));
    }
    this.after(900, () => {
      if (m.dead || !this.sess(m)) return;
      this.payout(m, tot);
      this.snd(m, 'coins', 6);
      this.sys(m, `Ti lasciano ${tot} crediti di mancia.`, '#5affc0');
      if (chance(0.5)) this.say(fresh[0], pick(THANKS));
      this.guideDo(m, 'tip');
    });
  },

  // --- Cassette senza chiave: il negoziante le affida, chi le apre si tiene una parte ---
  boxGig(m, v) {
    const old = this.find(m, 'box', (i) => i.gig);
    if (old) return this.say(v, 'Prima apri quella che ti ho già dato.');
    if (this.now < (m.gigT || 0))
      return this.say(v, `Per adesso è l’ultima. Ripassa fra ${Math.ceil((m.gigT - this.now) / MIN)} minuti.`);
    const lk = Math.round(clamp(this.skill(m, 'lockpick') - 12, 5, 90));
    this.give(m, 'box', 1, { bl: 1, lk, gig: Math.round(16 + lk * 0.8 + rnd(0, 10)), nm: 'cassetta senza chiave' });
    m.gigT = this.now + 3 * MIN;
    if (!this.find(m, 'lockpick')) this.give(m, 'lockpick', 2);
    this.say(
      v,
      'Il proprietario ha perso la chiave. Aprila e riportami il metallo: parte di quello che c’è dentro è tua.',
    );
    this.guideDo(m, 'box');
  },
  // chiamata da chiunque apra una serratura, con le mani o con un programma
  unlocked(m, i) {
    if (!i.gig) return;
    const n = i.gig;
    this.del(i);
    this.payout(m, n);
    this.snd(m, 'coins', 6);
    this.sys(m, `Dentro ci sono ${n} crediti per te. La cassetta torna al negoziante.`, '#5affc0');
    this.guideDo(m, 'crack');
  },

  // --- Rivendita dei droni domati ---
  petValue(o) {
    const t = Math.max(0, MOBS[o.tp].tame || 0);
    return Math.round(10 + t * 0.6 + t * t * 0.025);
  },
  buysPets(v) {
    if (v.vt === 'garage') return true;
    return v.vt === 'provision' && !this.map.npcs.some((d) => d.v === 'garage' && d.city === v.city);
  },
  petSell(m, v) {
    this.sys(m, 'Quale drone o creatura vuoi vendere?');
    this.target(m, { k: 'mob' }, (r) => {
      const o = r?.m;
      if (!o || o.owner !== m.id || !o.tamed || o.summon || o.merc || o.pl) return this.say(v, 'Quello non è tuo.');
      if (dist(o, v) > 8) return this.say(v, 'Portalo più vicino.');
      if (o.equip.pack && this.items.get(o.equip.pack)?.items.length) return this.say(v, 'Prima svuota il carico.');
      const n = this.petValue(o),
        nm = this.nameOf(o);
      this.gump(
        m,
        {
          key: 'petsell',
          ti: 'Vendi un drone',
          w: 300,
          el: [
            {
              k: 'p',
              x: `${v.name} offre ${n} crediti per ${nm}.${o.bond ? ' È legato a te: venderlo spezza il legame.' : ''}`,
            },
            {
              k: 'btns',
              l: [
                ['ok', 'Vendi'],
                ['no', 'Lo tengo'],
              ],
            },
          ],
        },
        (b) => {
          if (b !== 'ok' || o.gone || o.owner !== m.id || dist(m, v) > 8 || dist(o, v) > 10) return;
          this.deleteMob(o);
          this.payout(m, n);
          this.snd(m, 'coins', 6);
          this.say(v, pick(['Affare fatto.', 'Gli troverò una casa.', 'Buona fattura. Ecco i crediti.']));
          this.guideDo(m, 'petsell');
        },
      );
    });
  },
};
export default (W) => {
  Object.assign(W.prototype, M);
  const P = W.prototype,
    { extraMenu, extraPick, playMusic } = P;
  P.extraMenu = function em(m, v) {
    const L = extraMenu.call(this, m, v);
    if ((v.vt === 'provision' || v.vt === 'fence') && this.skill(m, 'lockpick') >= 10)
      L.push(['crack', 'Cassette da aprire']);
    if (this.buysPets(v) && this.pets(m).some((o) => o.tamed && !o.summon)) L.push(['petsell', 'Vendi un drone']);
    return L;
  };
  P.extraPick = function ep(m, v, k) {
    if (k === 'crack') this.boxGig(m, v);
    else if (k === 'petsell') this.petSell(m, v);
    else return extraPick.call(this, m, v, k);
    return true;
  };
  P.playMusic = function pm(m, it) {
    const ok = playMusic.call(this, m, it);
    if (ok) this.busk(m);
    this.guideDo(m, 'play');
    return ok;
  };
};
