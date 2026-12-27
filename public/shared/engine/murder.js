// Omicidi con memoria. Due conteggi, come dal marzo 1999: quelli recenti decidono che cosa si perde tornando in vita, quelli in archivio
// decidono il colore del nome. Chi torna rosso troppe volte lo resta per sempre. A un assassino, quando muore, cade tutto: anche gli
// oggetti personali.
import { SKILL_IDS } from '../skills.js';
import { clamp } from '../const.js';

const HOUR = 3600000,
  RED = '#ff3355',
  BLUE = '#4fb4ff';
const left = (ms) => {
  const h = Math.max(0, ms) / HOUR;
  if (h < 1) return `${Math.max(1, Math.ceil(h * 60))} minuti`;
  const n = Math.ceil(h);
  return n === 1 ? 'un’ora' : `${n} ore`;
};

const M = {
  // un omicidio in più. Il conto alla rovescia di quelli vecchi non riparte, come negli esempi di UO Second Age
  murder(m) {
    const was = this.isRed(m),
      L = this.cfg.murderLimit;
    if (!m.kills) m.killAt = m.played || 0;
    if (!m.short) m.shortAt = m.played || 0;
    m.kills = (m.kills || 0) + 1;
    m.short = (m.short || 0) + 1;
    if (!was && m.kills >= L) {
      m.reds = (m.reds || 0) + 1;
      if (m.reds >= this.bal.murder.forever) m.perma = 1;
      this.sys(
        m,
        m.perma
          ? 'Ora sei un assassino, e questa volta CromiaSec non lo dimenticherà mai.'
          : 'Ora sei un assassino. Il tuo nome brucia di rosso.',
        RED,
      );
      this.snd(m, 'alarm', 10);
    }
    this.mobChanged(m);
    m.dSt = true;
  },
  // i conteggi scendono solo giocando
  murderDecay(m) {
    const B = this.bal.murder;
    if (m.short > 0 && m.played - (m.shortAt || 0) > B.recent * HOUR) {
      m.short--;
      m.shortAt = (m.shortAt || 0) + B.recent * HOUR;
      if (m.short === this.cfg.murderLimit - 1)
        this.sys(m, 'Gli omicidi recenti sono scesi: ora puoi tornare in vita senza perdere abilità.', BLUE);
      m.dSt = true;
    }
    if (m.kills > 0 && m.played - (m.killAt || 0) > B.archive * HOUR) {
      const was = this.isRed(m);
      m.kills--;
      m.killAt = (m.killAt || 0) + B.archive * HOUR;
      if (was && !this.isRed(m)) this.sys(m, 'CromiaSec ha archiviato il tuo caso: il tuo nome torna blu.', BLUE);
      this.mobChanged(m);
      m.dSt = true;
    }
  },
  // quota di abilità e caratteristiche che si perde tornando in vita adesso
  murderLoss(m) {
    const B = this.bal.murder,
      n = (m.short || 0) - this.cfg.murderLimit;
    return !this.cfg.statLoss || n < 0 ? 0 : Math.min(B.lossMax, B.loss + n * B.lossEach);
  },
  murderPay(m) {
    const q = this.murderLoss(m);
    if (!q) return;
    for (const k of SKILL_IDS) if (m.skills[k] > 0) m.skills[k] = Math.round(m.skills[k] * (1 - q) * 10) / 10;
    for (const k of ['str', 'dex', 'int']) m[k] = Math.max(10, Math.floor(m[k] * (1 - q)));
    const s = this.sess(m);
    if (s) SKILL_IDS.forEach((k) => s.dSk.add(k));
    this.sys(m, `Hai perso il ${Math.round(q * 100)}% di abilità e caratteristiche.`, RED);
  },
  // quanto manca al nome blu, in tempo di gioco
  murderBlue(m) {
    if (!this.isRed(m) || m.perma) return 0;
    const A = this.bal.murder.archive * HOUR;
    return (m.kills - this.cfg.murderLimit + 1) * A - (m.played - (m.killAt || 0));
  },
  // la fedina: da «devo riflettere sui miei peccati» o dalla scheda del personaggio
  sins(m) {
    const B = this.bal.murder,
      L = this.cfg.murderLimit,
      red = this.isRed(m),
      q = this.murderLoss(m),
      sh = m.short || 0,
      kl = m.kills || 0;
    this.sys(
      m,
      kl || sh
        ? `Omicidi recenti: ${sh}. In archivio: ${kl}. ${q ? 'Se muori perderai abilità.' : 'Se muori non perderai abilità.'}`
        : 'La tua coscienza è pulita.',
      q ? RED : BLUE,
    );
    const kv = [
      ['Omicidi recenti', `${sh}, uno in meno ogni ${B.recent} ore di gioco`],
      ['Omicidi in archivio', `${kl}, uno in meno ogni ${B.archive} ore di gioco`],
      ['Volte che sei diventato rosso', `${m.reds || 0} di ${B.forever}`],
    ];
    if (sh) kv.push(['Prossimo recente cancellato', `fra ${left(B.recent * HOUR - (m.played - (m.shortAt || 0)))}`]);
    if (q)
      kv.push([
        'Abilità al sicuro',
        `fra ${left((sh - L + 1) * B.recent * HOUR - (m.played - (m.shortAt || 0)))} di gioco`,
      ]);
    if (red) kv.push(['Nome blu', m.perma ? 'mai più' : `fra ${left(this.murderBlue(m))} di gioco`]);
    this.gump(m, {
      key: 'sins',
      ti: 'Fedina CromiaSec',
      w: 400,
      el: [
        {
          k: 'p',
          c: red ? RED : BLUE,
          x: m.perma
            ? 'Assassino a vita.'
            : red
              ? 'Assassino: chiunque può attaccarti e le guardie sparano a vista.'
              : kl
                ? `Ricordati di fermarti: a ${L} omicidi in archivio il tuo nome diventa rosso.`
                : 'Pulita.',
        },
        { k: 'kv', l: kv },
        {
          k: 'p',
          x: q
            ? `Se torni in vita adesso perdi il ${Math.round(q * 100)}% di abilità e caratteristiche. Da rosso, quando muori, ti cadono anche gli oggetti personali.`
            : red
              ? 'Tornare in vita adesso non costa abilità. Da rosso, quando muori, ti cadono anche gli oggetti personali.'
              : `Con ${L} omicidi recenti, tornare in vita costa abilità e caratteristiche.`,
        },
        { k: 'btns', l: [['no', 'Chiudi']] },
      ],
    });
  },
};

export default (W) => {
  Object.assign(W.prototype, M);
  const P = W.prototype,
    { playerDeath, statPkt, load } = P;
  P.isRed = ((isRed) =>
    function red(m) {
      return m.pl ? !!m.perma || (m.kills || 0) >= this.cfg.murderLimit : isRed.call(this, m);
    })(P.isRed);
  // a un assassino non resta niente: gli oggetti personali finiscono nel corpo, ma restano invendibili
  P.playerDeath = function pd(t, K) {
    const L = [];
    if (this.bal.murder.dropAll && this.isRed(t)) {
      const p = this.pack(t);
      for (const it of [...Object.values(t.equip).map((i) => this.items.get(i)), ...(p ? this.deep(p) : [])])
        if (it?.bl && it !== p && it.t !== 'shroud') {
          it.bl = 0;
          L.push(it);
        }
    }
    playerDeath.call(this, t, K);
    for (const it of L) if (this.items.has(it.id)) it.bl = 1;
  };
  P.statPkt = function sp(m) {
    const p = statPkt.call(this, m);
    if (this.isRed(m)) p.red = 1;
    if (m.short) p.short = m.short;
    return p;
  };
  // salvataggi di prima: l'unico conteggio di allora vale per entrambi
  P.load = function ld(d) {
    load.call(this, d);
    for (const m of this.players.values())
      if (m.kills > 0 && m.short == null) {
        m.short = m.kills;
        m.shortAt = m.killAt;
        m.reds = clamp(m.kills >= this.cfg.murderLimit ? 1 : 0, 0, 1);
      }
  };
};
