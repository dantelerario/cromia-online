// Quanto va fluido il gioco: misure per il riquadro delle prestazioni e scelta automatica del dettaglio.

export class Meter {
  constructor() {
    this.clear();
  }
  clear() {
    this.n = this.sum = this.worst = this.cost = 0;
  }
  add(dt, cost) {
    if (!(dt > 0) || dt > 1000) return; // scheda nascosta
    this.n++;
    this.sum += dt;
    this.cost += cost;
    if (dt > this.worst) this.worst = dt;
  }
  // media dall'ultima lettura
  read() {
    if (!this.n) return null;
    const { n, sum, worst, cost } = this;
    this.clear();
    return { fps: (1000 * n) / sum, ms: sum / n, worst, cost: cost / n };
  }
}

const FIRST = 30000, // quanto deve andare liscio prima di riprovare un livello più alto
  LAST = 30 * 60000,
  TRIAL = 8000, // prova del livello più alto
  CALM = 3000, // dopo un cambio si rifanno le immagini: non si giudica
  KEPT = 5 * 60000; // un livello tenuto così a lungo è quello giusto

// Livello 0 = pieno. Si scende quando il gioco resta lento; si risale solo se c'è margine, in prova, e ogni prova fallita
// allontana la successiva: 30 secondi, un minuto e mezzo, quattro e mezzo... Così non si va avanti e indietro.
export class Detail {
  constructor() {
    this.level = 0;
    this.best = 34;
    this.recent = [];
    this.reset();
  }
  reset() {
    this.level = 0;
    this.wait = FIRST;
    this.held = this.trial = 0;
    this.settle();
  }
  settle() {
    this.quiet = CALM;
    this.avg = this.load = null;
    this.bad = this.good = 0;
  }
  // dt: dall'ultimo fotogramma; cost: quanto ha lavorato il gioco; n: livelli diversi su questo schermo. true se il livello cambia
  tick(dt, cost, n) {
    if (!(dt > 0) || dt > 400) return false;
    if (this.level > n - 1) this.level = Math.max(0, n - 1);
    // il ritmo dello schermo: il più svelto che si vede con regolarità
    this.recent.push(dt);
    if (this.recent.length >= 60) {
      const p = this.recent.sort((a, b) => a - b)[6];
      this.best = Math.max(4, Math.min(34, p, this.best * 1.05));
      this.recent = [];
    }
    if (this.quiet > 0) {
      this.quiet -= dt;
      return false;
    }
    const k = this.avg === null ? 1 : 1 - Math.exp(-dt / 1000);
    this.avg = (this.avg ?? 0) + (Math.min(dt, 150) - (this.avg ?? 0)) * k;
    this.load = (this.load ?? 0) + (Math.min(cost, 150) - (this.load ?? 0)) * k;
    const trying = this.trial > 0;
    this.bad =
      this.avg > Math.min(40, trying ? Math.max(25, this.best * 1.4) : Math.max(34, this.best * 1.5))
        ? this.bad + dt
        : Math.max(0, this.bad - dt * 1.5);
    if (this.bad > (trying ? 1500 : 3000) && this.level < n - 1) {
      // fallita la prova, o caduta poco dopo averla passata: la prossima si allontana
      if (trying || (this.held > 0 && this.held < KEPT)) this.wait = Math.min(LAST, this.wait * 3);
      this.level++;
      this.trial = this.held = 0;
      this.settle();
      return true;
    }
    if (trying) {
      this.trial -= dt;
      if (this.trial <= 0) this.held = 1;
      return false;
    }
    if (this.held > 0 && (this.held += dt) > KEPT) {
      this.held = 0;
      this.wait = FIRST;
    }
    if (!this.level) return false;
    const easy = this.avg < Math.max(21, this.best * 1.2) && this.load < this.best * 0.6;
    this.good = easy ? this.good + dt : Math.max(0, this.good - dt * 3);
    if (this.good < this.wait) return false;
    this.level--;
    this.trial = TRIAL;
    this.held = 0;
    this.settle();
    return true;
  }
}
