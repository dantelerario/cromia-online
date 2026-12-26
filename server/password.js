// Reimposta la password di un account a server spento: npm run password -- nome
// Serve soprattutto a chi amministra un server senza console, per rientrare se ha perso la propria.
import fs from 'node:fs';
import path from 'node:path';
import { Accounts } from './accounts.js';

const dir = path.resolve(process.env.CROMIA_DATA || path.join(import.meta.dirname, '..', 'data')),
  file = path.join(dir, 'accounts.json'),
  name = String(process.argv[2] || '')
    .trim()
    .toLowerCase();
if (!name) {
  console.error('Manca il nome: npm run password -- nome');
  process.exit(1);
}
if (!fs.existsSync(file)) {
  console.error(`Non trovo ${file}.`);
  process.exit(1);
}
const A = new Accounts(file);
if (!A.get(name)) {
  console.error(`L’account «${name}» non esiste.`);
  process.exit(1);
}
console.log(`Password provvisoria di ${name}: ${A.resetPass(name)}`);
console.log('Va cambiata al primo accesso. Se il server era acceso, riavvialo adesso: tiene gli account in memoria.');
