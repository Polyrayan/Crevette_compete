import { SPARE_TROPHY, TROPHIES } from '../content/trophies';
import { stockWorth } from './core';
import type { FinalRow, GameState } from './types';

/** Classement final et un trophée pour chacun. Seule la caisse compte : stock est la valeur des invendus, perdue. */
export function giveTrophies(state: GameState): FinalRow[] {
  const given: Record<string, FinalRow['trophy']> = {};
  const used = new Set<string>();
  // D'abord à qui a vraiment le record de la table, ensuite au meilleur de ceux qui n'ont encore rien.
  for (const records of [true, false]) for (const { icon, name, score, why } of TROPHIES) {
    if (used.has(name)) continue;
    const top = Math.max(...state.players.map((p) => score(p.stats)));
    const [best] = state.players.filter((p) => !given[p.id] && score(p.stats) > 0 && (!records || score(p.stats) === top)).sort((a, b) => score(b.stats) - score(a.stats));
    if (!best) continue;
    used.add(name);
    given[best.id] = { icon, name, why: why(score(best.stats)) };
  }
  const rows = state.players.map((p) => ({ id: p.id, cash: p.cash, stock: stockWorth(p), total: p.cash, trophy: given[p.id] ?? SPARE_TROPHY }));
  return rows.map((row) => ({ ...row, rank: rows.filter((r) => r.total > row.total).length + 1 })).sort((a, b) => a.rank - b.rank);
}
