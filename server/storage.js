// Salvataggio atomico del mondo su file JSON, con copie di riserva a rotazione.
import fs from 'node:fs';

export class Store {
  constructor(file, backups = 5) {
    this.file = file;
    this.n = backups;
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
      await fs.promises.writeFile(t, JSON.stringify(d));
      for (let i = this.n - 1; i >= 1; i--)
        await fs.promises.rename(`${this.file}.${i}`, `${this.file}.${i + 1}`).catch(() => {});
      if (this.n) await fs.promises.copyFile(this.file, `${this.file}.1`).catch(() => {});
      await fs.promises.rename(t, this.file);
    } finally {
      this.busy = null;
      done();
    }
  }
}
