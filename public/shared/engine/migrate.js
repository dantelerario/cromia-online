// Salvataggi nati su una geografia precedente: nessuno perde niente.
// I personaggi vanno nella piazza della loro città, le case tornano contratto e il contenuto finisce in banca.
import { CITIES } from '../map.js';
import { MOBS } from '../mobs.js';
import { DMG_NAMES, AR_NAMES } from './ai.js';

const OLD = [
  [0, 258, 270, 125, 101],
  [1, 72, 455, 77, 53],
  [2, 455, 80, 77, 53],
  [3, 505, 455, 77, 53],
  [4, 95, 95, 53, 53],
]; // città della versione 1.0

// nomi usati fino alla 1.3: chi ha ancora un oggetto speciale o un drone con quei nomi li ritrova aggiornati
const WAS = {
  'di Rovina': DMG_NAMES[1],
  'di Potenza': DMG_NAMES[2],
  'di Forza': DMG_NAMES[3],
  'di Dominio': DMG_NAMES[4],
  'di Annientamento': DMG_NAMES[5],
  'di Difesa': AR_NAMES[1],
  'di Guardia': AR_NAMES[2],
  'di Tempra': AR_NAMES[3],
  'di Fortificazione': AR_NAMES[4],
  'di Invulnerabilità': AR_NAMES[5],
};
const WERE = {
  wolf: 'un lupo di latta',
  slime: 'una melma chimica',
  drake: 'un draco militare',
  dragon: 'un drago cromato',
};

export default (W) => {
  W.prototype.rename = function rename() {
    for (const it of this.items.values()) {
      if (WAS[it.of]) it.of = WAS[it.of];
      if (WAS[it.ofn]) it.ofn = WAS[it.ofn];
    }
    for (const l of [this.mobs, this.limbo])
      for (const m of l.values()) if (!m.pl && WERE[m.tp] && m.name === WERE[m.tp]) m.name = MOBS[m.tp].n;
  };
  W.prototype.relocate = function relocate() {
    const spot = (m) => {
      const c = OLD.find(([, x, y, w, h]) => m.x >= x - 3 && y - 3 <= m.y && m.x < x + w + 3 && m.y < y + h + 3),
        q = CITIES[(m.kills || 0) >= 5 ? 4 : c ? c[0] : 0];
      return [q.plaza.x + 9, q.plaza.y + 14];
    };
    for (const m of this.players.values()) {
      [m.x, m.y] = spot(m);
      m.home = null;
      m.moved = 1;
    }
    for (const m of [...this.mobs.values()])
      if (m.pv) this.fireVendor(m);
      else if (m.tamed && !m.pl) {
        if (this.players.has(m.owner)) this.toLimbo(m, 'stow');
        else this.deleteMob(m);
      }
    for (const h of [...this.houses.values()]) {
      const o = this.players.get(h.owner),
        bank = o && this.items.get(o.bank),
        box = this.item('crate', { nm: `trasloco da ${h.name || 'casa'}` });
      for (const it of [...this.items.values()])
        if (it.gnd && it.x >= h.x && it.x < h.x + h.w && it.y >= h.y && it.y <= h.y + h.h) {
          if (it.hs || it.t === 'door') this.del(it);
          else {
            it.lock = it.sec = 0;
            this.putIn(it, box);
          }
        }
      this.houses.delete(h.id);
      if (!bank) {
        this.del(box);
        continue;
      }
      this.putIn(this.item('housedeed', { ht: h.type, bl: 1 }), bank);
      if (box.items.length) this.putIn(box, bank);
      else this.del(box);
      o.houseMoved = 1;
    }
    for (const it of [...this.items.values()]) {
      if (it.t === 'gpstag' && it.rx) {
        it.rx = it.ry = undefined;
        it.rn = undefined;
      }
      if (it.gnd && !it.ns && !it.nd) this.del(it);
    }
  };
};
