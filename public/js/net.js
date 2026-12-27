// Trasporto: WebSocket verso il server oppure mondo locale nel browser. Stessi messaggi in entrambi i casi.
import { VERSION } from '../shared/const.js';

const SILENCE = 8000, // senza notizie dal server per questo tempo, la connessione è persa
  BEAT = 2000, // ogni quanto si chiede al server se c'è
  WAITS = [600, 1500, 3000, 5000]; // pause fra un tentativo di rientro e il successivo
// con questi rifiuti non serve riprovare: lo deve sapere chi gioca
const FINAL = ['auth', 'new', 'ban', 'ver'];
const LOST = 'Connessione persa, riprovo…',
  RESTART = 'Il server si riavvia, riprovo…';

export class RemoteNet {
  // ev: lost(testo, tentativo, motivo) la linea è caduta e si riprova, back() si è rientrati, end(testo) si rinuncia
  constructor(url, onMsg, ev) {
    this.url = url;
    this.onMsg = onMsg;
    this.ev = ev;
    this.state = 'off';
    this.char = 0;
    this.lag = null;
    this.online = () => this.wake?.();
    window.addEventListener('online', this.online);
  }
  async connect(user, pass, fresh) {
    this.user = user;
    this.pass = pass;
    const m = await this.open(fresh);
    this.state = 'in';
    this.onMsg(m);
  }
  // Apre il collegamento e fa l'accesso. Si risolve con l'elenco dei personaggi.
  open(fresh) {
    return new Promise((ok, no) => {
      let ws,
        done = false;
      const fail = (x, k) => {
        if (done) return;
        done = true;
        clearTimeout(to);
        this.drop(ws);
        no(Object.assign(new Error(x), { k }));
      };
      const to = setTimeout(() => fail('Il server non risponde.'), this.state === 'lost' ? 6000 : 9000);
      try {
        ws = new WebSocket(this.url);
      } catch {
        return fail('Indirizzo del server non valido.', 'auth');
      }
      this.ws = ws;
      ws.onopen = () =>
        ws.send(JSON.stringify({ t: 'login', u: this.user, p: this.pass, v: VERSION, nw: fresh ? 1 : undefined }));
      ws.onmessage = (e) => {
        this.heard = performance.now();
        let l;
        try {
          l = JSON.parse(e.data);
        } catch {
          return;
        }
        for (const m of l) {
          if (ws !== this.ws) return;
          if (done) {
            this.got(m);
            continue;
          }
          if (m.t === 'err') return fail(m.x, m.k);
          if (m.t !== 'chars') continue;
          if (m.v !== VERSION)
            return fail(
              `Il server è alla versione ${m.v || 'precedente'}, il tuo client alla ${VERSION}. Aggiorna il server o ricarica la pagina con Ctrl+F5.`,
              'ver',
            );
          done = true;
          clearTimeout(to);
          this.watch();
          ok(m);
        }
      };
      ws.onerror = () => fail('Connessione al server non riuscita.');
      ws.onclose = () => (done ? ws === this.ws && this.lost() : fail('Il server ha chiuso il collegamento.'));
    });
  }
  got(m) {
    if (m.t === 'pong') {
      this.lag = Math.round(performance.now() - m.c);
      return;
    }
    if (m.t === 'kick' && m.re) return this.lost(RESTART);
    if (m.t === 'enter') this.char = m.id;
    if (m.t === 'chars') this.char = 0;
    this.onMsg(m);
    if (m.t === 'enter' && this.state === 'lost') this.back();
  }
  // Chiede ogni due secondi al server se c'è. Un browser in secondo piano o un PC appena sveglio saltano dei giri:
  // in quel caso prima si chiede di nuovo e poi si giudica.
  watch() {
    this.unwatch();
    this.heard = this.beatT = performance.now();
    this.pingT = 0;
    this.timer = setInterval(() => {
      const n = performance.now(),
        gap = n - this.beatT;
      this.beatT = n;
      if (gap > SILENCE / 2) this.heard = n;
      if (n - this.heard > SILENCE) return this.lost();
      if (n - this.pingT >= BEAT - 100) {
        this.pingT = n;
        this.raw({ t: 'ping', c: n });
      }
    }, 500);
  }
  unwatch() {
    clearInterval(this.timer);
    this.timer = 0;
  }
  drop(ws) {
    if (ws === this.ws) this.ws = null;
    this.unwatch();
    if (!ws) return;
    ws.onopen = ws.onmessage = ws.onerror = ws.onclose = null;
    try {
      ws.close();
    } catch {
      /* già chiuso */
    }
  }
  // La linea è caduta: si riprova finché non si rientra sullo stesso personaggio o chi gioca rinuncia.
  async lost(text = LOST) {
    this.drop(this.ws);
    this.lag = null;
    if (this.state === 'off') return;
    this.state = 'lost';
    if (this.trying) return;
    this.trying = true;
    let why = '';
    for (let n = 0; this.state === 'lost'; n++) {
      this.ev.lost(text, n, why);
      await new Promise((r) => {
        const t = setTimeout(r, WAITS[Math.min(n, WAITS.length - 1)]);
        this.wake = () => {
          clearTimeout(t);
          r();
        };
      });
      this.wake = null;
      if (this.state !== 'lost') break;
      let m;
      try {
        m = await this.open();
      } catch (e) {
        if (this.state !== 'lost') break;
        why = e.k === 'full' ? e.message : '';
        if (!FINAL.includes(e.k)) continue;
        this.close();
        this.trying = false;
        return this.ev.end(e.message);
      }
      if (this.state !== 'lost') break;
      // si torna sullo stesso personaggio; se si era alla scelta, si torna alla scelta
      if (this.char && m.l.some((c) => c.id === this.char)) {
        this.raw({ t: 'play', id: this.char });
        const t0 = performance.now();
        while (this.state === 'lost' && this.ws && performance.now() - t0 < SILENCE)
          await new Promise((r) => setTimeout(r, 60));
        if (this.state === 'lost') this.drop(this.ws);
      } else {
        this.back();
        this.char = 0;
        this.onMsg(m);
      }
    }
    this.trying = false;
  }
  back() {
    this.state = 'in';
    this.ev.back();
  }
  raw(m) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m));
  }
  send(m) {
    if (this.state === 'in') this.raw(m);
  }
  close() {
    this.state = 'off';
    window.removeEventListener('online', this.online);
    this.wake?.();
    this.drop(this.ws);
  }
}

// --- Salvataggi locali: IndexedDB, con ripiego in memoria se il browser lo vieta ---
const DB = 'cromia',
  ST = 'saves';
const idb = () =>
  new Promise((ok, no) => {
    try {
      const r = indexedDB.open(DB, 1);
      r.onupgradeneeded = () => r.result.createObjectStore(ST);
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
      r.onblocked = () => no(new Error('bloccato'));
    } catch (e) {
      no(e);
    }
  });
let mem = null,
  open = null;
async function archive() {
  if (open) return open;
  const db = await idb(),
    lost = () => (open = null);
  db.onclose = lost;
  db.onversionchange = () => {
    db.close();
    lost();
  };
  return (open = db);
}
const put = (db, d) =>
  new Promise((ok, no) => {
    const t = db.transaction(ST, 'readwrite');
    t.oncomplete = ok;
    t.onerror = t.onabort = () => no(t.error);
    t.objectStore(ST).put(d, 'mondo');
    t.commit?.();
  });
// Alla chiusura della pagina l'archivio non fa sempre in tempo a finire: una copia va anche in localStorage, che scrive
// subito. Alla riapertura vale la più recente delle due; la copia si toglie al primo salvataggio riuscito
const EXIT = 'cromia:uscita';
const parting = () => {
  try {
    return JSON.parse(localStorage.getItem(EXIT));
  } catch {
    return null;
  }
};
export function saveNow(d) {
  d.at = Date.now();
  try {
    localStorage.setItem(EXIT, JSON.stringify(d));
  } catch {
    /* vietato o pieno: resta l'archivio */
  }
  return saveLocal(d, true);
}
export async function saveLocal(d, leaving) {
  mem = d;
  d.at = Date.now();
  try {
    try {
      await put(open || (await archive()), d);
    } catch {
      open = null; // chiuso dal browser: si riapre
      await put(await archive(), d);
    }
    if (!leaving && !(parting()?.at > d.at)) localStorage.removeItem(EXIT);
    return true;
  } catch {
    return false;
  }
}
export async function loadLocal() {
  const last = parting();
  let d = null;
  try {
    const db = await archive();
    d = await new Promise((ok, no) => {
      const r = db.transaction(ST).objectStore(ST).get('mondo');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
  } catch {
    /* archivio vietato */
  }
  if (last?.items && last.at > (d?.at || 0)) return last;
  return d || mem;
}

export class LocalNet {
  constructor(onMsg, opt = {}) {
    this.onMsg = onMsg;
    this.opt = opt;
  }
  async connect(map) {
    const { World } = await import('../shared/engine/world.js');
    const save = await loadLocal();
    const w = (this.world = new World({ map, motd: 'Benvenuto a Cromia. Occhio ai vicoli.', ...(this.opt.cfg || {}) }));
    if (save) {
      try {
        w.load(save);
      } catch (e) {
        console.error('salvataggio illeggibile', e);
      }
    }
    this.s = w.connect((q) => {
      const l = JSON.parse(JSON.stringify(q));
      queueMicrotask(() => {
        for (const m of l) this.onMsg(m);
      });
    });
    w.onSave = () => this.save();
    w.accountReady(this.s, 'solo', !!this.opt.gm);
    this.timer = setInterval(() => {
      const t = Date.now();
      w.tick(t);
    }, 50);
    this.saver = setInterval(() => this.save(), 45000);
    this.hide = (e) => {
      if (e.type === 'pagehide' || document.visibilityState === 'hidden') this.save(true);
    };
    document.addEventListener('visibilitychange', this.hide);
    window.addEventListener('pagehide', this.hide);
  }
  send(m) {
    this.world.recv(this.s, JSON.parse(JSON.stringify(m)));
  }
  save(leaving) {
    try {
      return (leaving ? saveNow : saveLocal)(JSON.parse(JSON.stringify(this.world.toJSON())));
    } catch (e) {
      console.error(e);
      return false;
    }
  }
  close() {
    clearInterval(this.timer);
    clearInterval(this.saver);
    document.removeEventListener('visibilitychange', this.hide);
    window.removeEventListener('pagehide', this.hide);
    this.world.disconnect(this.s);
    this.save();
  }
}
