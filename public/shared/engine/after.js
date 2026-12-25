// Dopo «Il segnale»: la scelta di ognuno cambia qualcosa per lui e, sommata a quella degli altri, il tono della città.
import { pick, rnd, OVER_W } from '../const.js';
import { AFTER } from '../ops.js';

const MIN = 60000,
  GIFT = 10 * MIN,
  SHARE = 300,
  SHY = new Set(['mongbat', 'turretbot']);

const M = {
  // com'è finita la storia di questa persona, oppure niente se non è finita
  endOf(m) {
    const e = m?.pl && m.story?.end;
    return e && !this.stage(m) ? e : null;
  },
  // quante persone hanno scelto che cosa, e quale finale prevale
  fate() {
    if (this.fateC && this.now - this.fateC.t < MIN) return this.fateC;
    const n = { wake: 0, free: 0, sell: 0 };
    for (const m of this.players.values()) {
      const e = this.endOf(m);
      if (e) n[e]++;
    }
    const top = Object.entries(n).sort((a, b) => b[1] - a[1]);
    // in parità la città resta com'è: serve una maggioranza
    this.fateC = { t: this.now, n, top: top[0][1] > top[1][1] ? top[0][0] : null };
    return this.fateC;
  },
  fateLine() {
    const { n, top } = this.fate(),
      L = [
        n.wake && `${n.wake} ${n.wake > 1 ? 'hanno' : 'ha'} riacceso il cielo`,
        n.free && `${n.free} ${n.free > 1 ? 'hanno' : 'ha'} liberato MADRE`,
        n.sell && `${n.sell} ${n.sell > 1 ? 'hanno' : 'ha'} venduto a Orizzonte`,
      ].filter(Boolean);
    if (!L.length) return '';
    return `Finora, in città: ${L.join(', ')}. ${top ? `Prevale: ${AFTER[top].n.toLowerCase()}.` : 'Nessuna scelta prevale.'}`;
  },
  // gli altoparlanti delle piazze parlano come vuole la maggioranza
  speakers() {
    if (this.now < (this.spkT || 0)) return;
    this.spkT = this.now + rnd(4, 7) * MIN;
    const top = this.fate().top;
    if (!top) return;
    const x = pick(AFTER[top].air);
    for (const s of this.sessions)
      if (s.mob && s.mob.x < OVER_W && this.map.cityAt(s.mob.x, s.mob.y)?.guard)
        this.out(s, { t: 'say', id: 0, n: 'Altoparlanti', x, k: 'say', c: '#c8a0ff' });
  },
  dividend(m) {
    if (this.endOf(m) !== 'sell') return;
    const d = this.clock().day;
    if (m.divD === d) return;
    m.divD = d;
    if (this.bankPut(m, SHARE))
      this.sys(m, `Orizzonte ti versa il dividendo di oggi: ${SHARE} crediti, in banca.`, '#ffe14d');
  },
  endPkt(m) {
    const s = this.sess(m);
    if (s) this.out(s, { t: 'end', k: this.endOf(m) });
  },
};

export default (W) => {
  const P = W.prototype,
    { hostile, manaMs, vending, storyEnd, advance, playerLogin, startEvent } = P;
  Object.assign(P, M);
  // le macchine riconoscono chi ha lasciato andare MADRE; se è lui a cominciare, si difendono
  P.hostile = function ho(m, o) {
    if (
      SHY.has(m.tp) &&
      !m.owner &&
      !m.op &&
      !m.holo &&
      !m.job &&
      !m.evt &&
      m.combatant !== o?.id &&
      this.endOf(o) === 'free'
    )
      return false;
    return hostile.call(this, m, o);
  };
  P.manaMs = function mm(m) {
    const v = manaMs.call(this, m);
    if (!m.med || this.endOf(m) !== 'wake' || this.rain || this.daylight() > 0.3) return v;
    return this.map.b(m.x, m.y) || this.map.levelAt(m.x, m.y) || this.map.houseAt(m.x, m.y) ? v : v * 0.8;
  };
  P.vending = function vd(m) {
    if (this.endOf(m) === 'free' && this.now > (m.vndT || 0)) {
      m.vndT = this.now + GIFT;
      const t = pick(['noodles', 'pizza', 'ration', 'beer']);
      this.give(m, t, 1);
      this.snd(m, 'vending');
      return this.sys(m, 'Il distributore lampeggia due volte e lascia cadere qualcosa. «Offro io.»', '#40f0ff');
    }
    return vending.call(this, m);
  };
  P.storyEnd = function se(m) {
    storyEnd.call(this, m);
    this.fateC = null;
  };
  P.advance = function ad(m, S) {
    advance.call(this, m, S);
    if (!S.end) return;
    this.fateC = null;
    this.endPkt(m);
    const e = this.endOf(m);
    if (!e) return;
    this.sys(m, AFTER[e].perk, '#40f0ff');
    this.sys(m, 'Ai terminali delle taglie ci sono operazioni per chi non ha finito di scendere.', '#ffb03a');
    this.dividend(m);
  };
  P.playerLogin = function lg(m) {
    playerLogin.call(this, m);
    this.endPkt(m);
    this.dividend(m);
  };
  // dove il cielo è stato riaperto le notti limpide durano di più
  P.startEvent = function st(k, m) {
    const ok = startEvent.call(this, k, m);
    if (ok && k === 'sky' && this.fate().top === 'wake') {
      this.ev.until += 3 * MIN;
      this.evPkt();
    }
    return ok;
  };
  W.everySlow('altoparlanti', (w) => w.speakers());
  W.everySlow('dividendi', (w) => {
    for (const s of w.sessions) if (s.mob) w.dividend(s.mob);
  });
};
