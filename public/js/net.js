// Trasporto: WebSocket verso il server oppure mondo locale nel browser. Stessi messaggi in entrambi i casi.

export class RemoteNet {
  constructor(url, onMsg, onClose) {
    this.url = url;
    this.onMsg = onMsg;
    this.onClose = onClose;
    this.q = [];
  }
  connect(user, pass) {
    return new Promise((ok, no) => {
      let ws;
      try {
        ws = new WebSocket(this.url);
      } catch {
        return no(new Error('Indirizzo del server non valido.'));
      }
      this.ws = ws;
      const to = setTimeout(() => {
        ws.close();
        no(new Error('Il server non risponde.'));
      }, 9000);
      ws.onopen = () => ws.send(JSON.stringify({ t: 'login', u: user, p: pass }));
      ws.onmessage = (e) => {
        let l;
        try {
          l = JSON.parse(e.data);
        } catch {
          return;
        }
        for (const m of l) {
          if (!this.in) {
            if (m.t === 'err') {
              clearTimeout(to);
              no(new Error(m.x));
              ws.close();
              return;
            }
            if (m.t === 'chars') {
              this.in = true;
              clearTimeout(to);
              ok();
            }
          }
          this.onMsg(m);
        }
      };
      ws.onerror = () => {
        clearTimeout(to);
        no(new Error('Connessione al server non riuscita.'));
      };
      ws.onclose = () => {
        if (this.in && !this.bye) this.onClose();
      };
    });
  }
  send(m) {
    if (this.ws?.readyState === 1) this.ws.send(JSON.stringify(m));
  }
  close() {
    this.bye = true;
    this.ws?.close();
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
let mem = null;
export async function saveLocal(d) {
  mem = d;
  try {
    const db = await idb();
    await new Promise((ok, no) => {
      const t = db.transaction(ST, 'readwrite');
      t.objectStore(ST).put(d, 'mondo');
      t.oncomplete = ok;
      t.onerror = () => no(t.error);
    });
    db.close();
    return true;
  } catch {
    return false;
  }
}
export async function loadLocal() {
  try {
    const db = await idb();
    const d = await new Promise((ok, no) => {
      const r = db.transaction(ST).objectStore(ST).get('mondo');
      r.onsuccess = () => ok(r.result);
      r.onerror = () => no(r.error);
    });
    db.close();
    return d || mem;
  } catch {
    return mem;
  }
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
    this.hide = () => {
      if (document.visibilityState === 'hidden') this.save();
    };
    document.addEventListener('visibilitychange', this.hide);
    window.addEventListener('pagehide', this.hide);
  }
  send(m) {
    this.world.recv(this.s, JSON.parse(JSON.stringify(m)));
  }
  save() {
    try {
      return saveLocal(JSON.parse(JSON.stringify(this.world.toJSON())));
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
