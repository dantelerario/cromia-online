// Che ore sono per chi gioca: il server può stare in un altro fuso, quindi gli orari del gioco si leggono in quello scelto in configurazione.
const F = new Map();
const WD = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
function fmt(zone) {
  if (!F.has(zone)) {
    const o = {
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
    };
    let f;
    try {
      f = new Intl.DateTimeFormat('en-US', { ...o, timeZone: zone });
    } catch {
      f = new Intl.DateTimeFormat('en-US', o); // fuso scritto male: si usa quello del computer
    }
    F.set(zone, f);
  }
  return F.get(zone);
}
// h: ora con i minuti in decimali; wd: 0 = domenica; day e month: chiavi che si ordinano come testo
export function clockAt(t, zone = 'Europe/Rome') {
  const p = {};
  for (const q of fmt(zone).formatToParts(t)) p[q.type] = q.value;
  return {
    h: +p.hour + +p.minute / 60,
    wd: WD[p.weekday],
    day: `${p.year}-${p.month}-${p.day}`,
    month: `${p.year}-${p.month}`,
  };
}
// è compreso nell'orario? Vale anche a cavallo della mezzanotte: [22, 1]
export const within = (h, [a, b]) => (a <= b ? h >= a && h < b : h >= a || h < b);
export const hhmm = (h) => `${Math.floor(h)}${h % 1 ? `:${String(Math.round((h % 1) * 60)).padStart(2, '0')}` : ''}`;
