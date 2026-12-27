// Le déroulé du tutoriel : une vraie partie du moteur, dont les voisins et la chance sont réglés d'avance.
import { LESSONS, RIVALS } from '../content/lesson';
import * as engine from './index';
import type { Action, Ctx, GameEvent, GameState } from './types';

/** Un hasard toujours moyen : des bébés de toutes les couleurs, jamais de maladie. */
function fairLuck(): Ctx {
  let turn = 0;
  return { now: 0, rng: () => [0.3, 0.7, 0.5, 0.9, 0.2][(turn += 1) % 5] };
}
const raise: Action = { k: 'raise', species: 'crevette' };
const sellRaw: Action = { k: 'sell', species: 'crevette', quality: 'normal', level: 0, counts: { rose: 3, bleue: 3 } };
const sellLuxury: Action = { k: 'sell', species: 'moule', quality: 'normal', level: 2, counts: { nature: 8 } };
const PLANS: Action[][][] = [
  [[sellRaw, raise], [raise, sellRaw], [sellRaw, raise]],
  [[raise, raise], [raise, raise], [raise, raise]],
  [[sellLuxury, raise], [raise, raise], [raise, raise]],
];
const NEWS: GameEvent[] = [
  { id: 'lecon-1', icon: '☀️', title: 'Grand beau temps sur la baie', body: 'Il ne se passe rien. Profites-en, ça ne dure jamais.', effects: [], hint: 'Demain, les clients voudront des crevettes.' },
  { id: 'lecon-2', icon: '🦐', title: 'La baie a faim de crevettes', body: 'Les clients font la queue depuis l’aube. Certains ont apporté leur mayonnaise.', effects: [], hint: 'Quelqu’un prépare un gros coup.' },
  { id: 'lecon-3', icon: '🕶️', title: 'Le Capitaine Vis a l’air très content', body: 'Il siffle en fermant son frigo à clé. C’est louche.', effects: [], hint: 'C’est la fin de l’entraînement.' },
];

/** Prépare la manche n (à partir de 1) : les voisins ont déjà choisi. */
export function openLesson(state: GameState, n: number): GameState {
  const [, ...rivals] = state.players;
  const ready: GameState = {
    ...state, phase: 'manage', round: n, event: NEWS[n - 1], nextEvent: null, effects: n === 2 ? [{ k: 'order', species: 'crevette' }] : [], nextOrder: n === 1 ? 'crevette' : null,
    taxRule: { kind: 'none' }, voteKinds: [], voteSoon: null, vote: null, plans: {}, steps: [], step: 0, ready: [], crier: null, pledge: null, underdogs: [], deadline: null, duration: null, grace: null,
    players: state.players.map((p) => ({ ...p, notes: [], aid: null })),
  };
  return rivals.reduce((s, p, i) => engine.setPlan(s, p.id, PLANS[n - 1][i]), ready);
}

export function startLesson(me: { name: string; avatar: string }): GameState {
  const clean = engine.cleanName(me.name);
  const name = !clean || RIVALS.some((r) => r.name.toLowerCase() === clean.toLowerCase()) ? 'Toi' : clean;
  const seated = [{ name, avatar: me.avatar }, ...RIVALS.map((r) => ({ ...r, bot: true }))].reduce((s, p) => engine.addPlayer(s, p), engine.createGame());
  const s = engine.startGame(seated, fairLuck());
  const players = s.players.map((p, i) => ({
    ...p, basins: [{ ...p.basins[0], quality: 'normal' as const, live: { rose: 3, bleue: 3, noire: 2, doree: 1, albinos: 1 } }],
    fridge: i === 1 ? [{ species: 'moule' as const, quality: 'normal' as const, level: 2 as const, counts: { nature: 8 } }] : [],
  }));
  return openLesson({ ...s, players }, 1);
}

/** Ce que le guide attend pour chaque choix. */
const WANTED: ((action: Action) => boolean)[][] = [
  [(a) => a.k === 'raise', (a) => a.k === 'transform'],
  [(a) => a.k === 'sell' && a.level === 1, (a) => a.k === 'raise'],
  [(a) => a.k === 'trick', () => true],
];
/** Le premier choix qui ne suit pas la consigne, ou -1. */
export const strayed = (round: number, plan: Action[]): number => plan.findIndex((action, i) => !WANTED[round - 1][i]?.(action));

/** Révélation suivante, ou manche suivante. null : l'entraînement est fini. */
export function nextLesson(state: GameState): GameState | null {
  const after = engine.advance(state, fairLuck());
  if (after.phase === 'reveal') return after;
  return state.round < LESSONS.length ? openLesson(after, state.round + 1) : null;
}
