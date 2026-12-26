// Prezzi che tengono insieme negozi, fabbricazione e incarichi: comprare i materiali non deve mai bastare per guadagnare.
import { ITEMS } from '../items.js';
import { RECIPES } from '../craft.js';
import { SHOPS } from './npc.js';

let cost = null;
// Quanto costa, al minimo, procurarsi un pezzo solo comprando nei negozi: già fatto, oppure fabbricandolo con materiali comprati.
// Infinito se serve qualcosa che si può solo raccogliere.
function build() {
  cost = {};
  const sold = new Set(Object.values(SHOPS).flatMap((s) => s.sell || []));
  for (const t in ITEMS) cost[t] = sold.has(t) ? Math.max(1, ITEMS[t].p) : Infinity;
  // un rotolo si taglia in cinquanta pezze, le pezze in bende
  cost.cloth = Math.min(cost.cloth, cost.bolt / 50);
  cost.medikit = Math.min(cost.medikit, cost.cloth);
  for (let again = true; again;) {
    again = false;
    for (const r of Object.values(RECIPES)) {
      const c = matsOf(r);
      if (!r.spell && c < cost[r.out] - 1e-9) {
        cost[r.out] = c;
        again = true;
      }
    }
  }
}
const matsOf = (r) => Object.entries(r.res).reduce((a, [k, n]) => a + cost[k] * n, 0) / r.n;

export function shopCost(t) {
  if (!cost) build();
  return cost[t] ?? Infinity;
}
// Materiali comprati per un pezzo di quella ricetta
export function recipeCost(r) {
  if (!cost) build();
  return matsOf(r);
}
// Quanto paga i materiali chi ha tutti gli sconti: il 5% da cliente abituale e poi il 10% da iscritto alla corporazione
export const BEST = 0.95 * 0.9;
// Quello che un iscritto può incassare per un pezzo, quota compresa: poco meno di quanto gli sono costati i materiali
export const MEMBER = 0.85;
const recipesOf = (t, spell) => Object.values(RECIPES).filter((r) => r.out === t && (!spell || r.spell === spell));
// Materiali comprati per un pezzo, con la ricetta più conveniente. Infinito se non si fabbrica
export const craftCost = (t, spell) => Math.min(Infinity, ...recipesOf(t, spell).map(recipeCost));
// Il massimo che un mercante paga un oggetto comune: meno dei materiali che ci vogliono, anche a chi li compra con tutti gli sconti.
// I pezzi che possono riuscire eccezionali valgono il 30% in più: per loro il margine è più largo.
const caps = new Map();
export function resaleCap(t, spell) {
  const key = spell ? `${t}:${spell}` : t;
  if (caps.has(key)) return caps.get(key);
  let cap = Infinity;
  for (const r of recipesOf(t, spell)) {
    const T = ITEMS[r.out],
      fine = r.ex && (T.wp || T.ar || T.cloth || T.furn);
    cap = Math.min(cap, recipeCost(r) * (fine ? 0.65 : 0.84));
  }
  caps.set(key, cap);
  return cap;
}
