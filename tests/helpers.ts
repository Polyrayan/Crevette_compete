import * as engine from '../src/engine';
import type { Ctx, GameState } from '../src/engine/types';

export function seeded(seed = 1): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const ctxOf = (seed = 1, now = 0): Ctx => ({ now, rng: seeded(seed) });
/** rng = 0.99 : ni maladie, ni contrôle, ni perle. */
export const calm: Ctx = { now: 0, rng: () => 0.99 };

export function lobby(n = 4): GameState {
  let s = engine.createGame();
  for (let i = 1; i <= n; i += 1) s = engine.addPlayer(s, { name: `Joueur ${i}` });
  return s;
}
/** Partie arrêtée au moment des choix secrets, sans événement ni impôt, avec des stocks connus. */
export function managing(n = 4, change: (s: GameState) => void = () => {}): GameState {
  const s = structuredClone(engine.startGame(lobby(n), ctxOf()));
  Object.assign(s, { phase: 'manage', round: 1, effects: [], taxRule: { kind: 'none' }, event: null, nextEvent: null, deadline: 45_000, duration: 45_000, ready: [] });
  for (const p of s.players) p.basins[0].live = { rose: 4, bleue: 3, noire: 3 };
  change(s);
  return s;
}
export const idle = { k: 'raise', species: 'crevette' } as const;
