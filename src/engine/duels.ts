// Choix des duels soumis au vote : même question, effets différents, et rien que le JT ou la commande du jour ne rende inutile.
import { CONFIG } from '../config';
import { COLOR_ASK, LAW_DUELS, NEWS_DUELS, SPECIES_ASK, type Duel } from '../content/duels';
import { compose, SOURCES } from '../content/generator';
import { SCRIPTED } from '../content/scripted';
import { LAWS, type Law } from '../content/votes';
import { basinOf, orderOf, pick, playersHit, shuffle } from './core';
import { strip } from './news';
import { speciesInPlay } from './resolve';
import type { Color, Ctx, Effect, GameEvent, GameState, Target } from './types';

export interface Choice<T> { ask: string; options: [T, T] }

const subject = (effect: Effect): string => (effect.k === 'noTricks' || effect.k === 'trickCost' ? 'tricks' : `${effect.k}:${'on' in effect ? JSON.stringify(effect.on) : ''}`);
/** Les deux listes parlent de la même chose : la seconde rendrait la première inutile ou la doublerait. */
export const overlap = (a: Effect[], b: Effect[]): boolean => a.some((x) => b.some((y) => subject(x) === subject(y)));

const fits = (state: GameState) => ({ minRound = 1, notLast }: Duel): boolean => state.round >= minRound && !(notLast && state.round >= state.rounds);

export function drawLaws(state: GameState, ctx: Ctx): Choice<Law> {
  const news = state.effects; // ce que le JT et la commande du soir ont déjà décidé
  const duels = LAW_DUELS.filter(fits(state)).map(({ ask, ids }) => ({ ask, options: ids.map((id) => LAWS.find((l) => l.id === id)!) as [Law, Law] }));
  const useful = duels.filter(({ options }) => !options.some((law) => overlap(law.effects, news)));
  return pick(useful.length ? useful : duels, ctx.rng);
}

/** Un flash n'a ni suite ni indice : il tombe une fois, sur la manche en cours. */
const flash = (event: Parameters<typeof strip>[0]): GameEvent => { const { next: _next, hint: _hint, ...rest } = strip(event); return rest; };

export function drawHeadlines(state: GameState, ctx: Ctx): Choice<GameEvent> {
  const last = state.round >= state.rounds;
  const written = NEWS_DUELS.filter(fits(state))
    .map(({ ask, ids }) => ({ ask, options: ids.map((id) => SCRIPTED.find((e) => e.id === id)!) }))
    // Pas de nouvelle déjà vue ou prévue pour demain. Le dernier soir, aucune vente n'est annulée : l'invendu serait perdu.
    .filter(({ options }) => options.every((e) => !state.usedEvents.includes(e.id) && e.id !== state.nextEvent?.id && !(last && e.effects.some((x) => x.k === 'ban'))))
    .map(({ ask, options }): Choice<GameEvent> => ({ ask, options: [flash(options[0]), flash(options[1])] }));

  const spent = state.usedEvents.filter((id) => id.startsWith('gen:')).map((id) => id.split(':')[1]);
  const [one, two] = shuffle(SOURCES.filter((s) => !spent.includes(s.id)), ctx.rng);
  const rivals = (ask: string, a: Target, b: Target): Choice<GameEvent> => ({ ask, options: [compose(one, a, 'x2'), compose(two, b, 'x2')] });
  // D'abord les couleurs que plusieurs joueurs possèdent, sinon l'un des deux choix ne servirait à personne.
  const held = (color: Color) => playersHit(state, { color }).length >= CONFIG.order.fans;
  const [first, second] = [...state.colorQueue.filter(held), ...state.colorQueue.filter((c) => !held(c))];
  const composed = [rivals(COLOR_ASK, { color: first }, { color: second })];
  // Une espèce déjà commandée ce jour-là gagnerait d'avance ; une espèce élevée par une seule personne perdrait d'avance.
  const wanted = shuffle(speciesInPlay(state).filter((s) => s !== orderOf(state.effects) && state.players.filter((p) => basinOf(p, s)).length >= CONFIG.order.fans), ctx.rng);
  if (wanted.length > 1) composed.push(rivals(SPECIES_ASK, { species: wanted[0] }, { species: wanted[1] }));

  const duels = [...written, ...composed];
  const fresh = duels.filter(({ options }) => !options.some((e) => state.recentEvents.includes(e.id)));
  return pick(fresh.length ? fresh : duels, ctx.rng);
}
