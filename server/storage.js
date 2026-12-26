// Salvataggio atomico del mondo su file JSON, con copie di riserva a rotazione.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { promisify } from 'node:util';

const gzip = promisify(zlib.gzip),
  today = () => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

export class Store {
  // backups: copie a rotazione, una per salvataggio. days: una copia compressa al giorno, per gli errori che si scoprono tardi
  constructor(file, backups = 5, days = 7) {
    this.file = file;
    this.n = backups;
    this.days = days;
    this.dir = path.join(path.dirname(file), 'giorni');
    this.busy = null;
  }
  load() {
    for (const f of [this.file, ...Array.from({ length: this.n }, (_, i) => `${this.file}.${i + 1}`)]) {
      try {
        return JSON.parse(fs.readFileSync(f, 'utf8'));
      } catch (e) {
        if (e.code !== 'ENOENT') console.error(`${f} è illeggibile, provo la copia precedente.`);
      }
    }
    return null;
  }
  async save(d) {
    while (this.busy) await this.busy;
    let done;
    this.busy = new Promise((r) => {
      done = r;
    });
    try {
      const t = `${this.file}.tmp`;
      const x = JSON.stringify(d);
      await fs.promises.writeFile(t, x);
      for (let i = this.n - 1; i >= 1; i--)
        await fs.promises.rename(`${this.file}.${i}`, `${this.file}.${i + 1}`).catch(() => {});
      if (this.n) await fs.promises.copyFile(this.file, `${this.file}.1`).catch(() => {});
      await fs.promises.rename(t, this.file);
      // la copia del giorno non deve mai far fallire il salvataggio vero
      await this.daily(x).catch((e) => console.error('Copia giornaliera non riuscita:', e.message));
    } finally {
      this.busy = null;
      done();
    }
  }
  async daily(x) {
    if (!(this.days > 0)) return;
    const f = path.join(this.dir, `mondo-${today()}.json.gz`);
    if (fs.existsSync(f)) return;
    await fs.promises.mkdir(this.dir, { recursive: true });
    await fs.promises.writeFile(`${f}.tmp`, await gzip(x));
    await fs.promises.rename(`${f}.tmp`, f);
    const L = (await fs.promises.readdir(this.dir)).filter((n) => /^mondo-\d{4}-\d\d-\d\d\.json\.gz$/.test(n)).sort();
    for (const n of L.slice(0, -this.days)) await fs.promises.unlink(path.join(this.dir, n));
  }
}
