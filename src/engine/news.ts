// Tirage des événements du JT : sans répétition dans une partie, et en évitant ceux des parties récentes.
import { CONFIG } from '../config';
import { allCombinations, compose } from '../content/generator';
import { SPECIES } from '../content/labels';
import { isColorEvent, SCRIPTED, type ScriptedEvent } from '../content/scripted';
import { basinOf, orderOf, pick, shuffle } from './core';
import type { Color, Ctx, Effect, GameEvent, GameState, Species } from './types';

const COMBINATIONS = allCombinations();
export const strip = ({ chained: _chained, minRound: _minRound, ...event }: ScriptedEvent): GameEvent => event;
const colorOf = (event: GameEvent): Color | null => {
  const effect = event.effects.find((x) => 'on' in x && 'color' in x.on);
  return effect && 'on' in effect && 'color' in effect.on ? effect.on.color : null;
};

export function drawEvent(state: GameState, round: number, ctx: Ctx): GameEvent {
  const follow = state.event?.next && round === state.round + 1 ? SCRIPTED.find((e) => e.id === state.event!.next) : undefined;
  if (follow) return strip(follow);
  const used = state.usedEvents;
  // Une histoire en deux temps ne commence pas s'il n'y a pas de place pour sa suite.
  const last = round >= state.rounds;
  // Pas d'interdiction de vente surprise le dernier soir : personne ne pourrait plus se rattraper.
  const fair = (kinds: string[]) => round < state.rounds || !kinds.includes('ban');
  const free = SCRIPTED.filter((e) => fair(e.effects.map((x) => x.k)) && !e.chained && !used.includes(e.id) && (e.minRound ?? 1) <= round && !(last && e.next));
  const fresh = <T extends { id: string }>(list: T[]) => { const news = list.filter((e) => !state.recentEvents.includes(e.id)); return news.length ? news : list; };

  if ((CONFIG.events.colorRounds as readonly number[]).includes(round)) {
    const wanted = state.colorQueue[0];
    const stories = fresh(free.filter((e) => isColorEvent(e) && (colorOf(e) === null || colorOf(e) === wanted)));
    if (stories.length) return strip(pick(stories, ctx.rng));
  }
  if (ctx.rng() < CONFIG.events.scripted) return strip(pick(fresh(free.filter((e) => !isColorEvent(e))), ctx.rng));

  // Le générateur ne réutilise ni la même source ni la même cible dans une partie.
  const seen = used.filter((id) => id.startsWith('gen:')).map((id) => id.split(':'));
  const options = COMBINATIONS.filter(({ source, target, kind }) => {
    if (!fair([kind])) return false;
    const aim = String(Object.values(target)[0]);
    if (seen.some(([, s, t]) => s === source.id || t === aim)) return false;
    if ('color' in target && target.color !== state.colorQueue[0]) return false; // chaque couleur à son tour
    if ('level' in target && target.level >= round) return false; // personne n'a encore pu cuisiner
    if ('species' in target && round < CONFIG.species[target.species].fromRound) return false;
    if ('species' in target && !state.players.some((p) => p.basins.some((b) => b.species === target.species)) && !['x2', 'birth'].includes(kind)) return false;
    return true;
  });
  return compose(...tuple(pick(shuffle(options, ctx.rng), ctx.rng)));
}
const tuple = (c: (typeof COMBINATIONS)[number]) => [c.source, c.target, c.kind] as const;

/** À appeler quand l'événement entre en jeu : il ne reviendra plus, et sa couleur repasse en fin de file. */
export function useEvent(state: GameState, event: GameEvent): void {
  state.event = event;
  state.usedEvents = [...state.usedEvents, event.id];
  const color = colorOf(event);
  if (color) state.colorQueue = [...state.colorQueue.filter((c) => c !== color), color];
}

/** L'espèce commandée à la manche suivante : assez répandue pour que plusieurs la convoitent, et que le JT ne vise pas déjà. */
export function drawOrder(state: GameState, ctx: Ctx): Species {
  const today = orderOf(state.effects);
  const inNews = (state.nextEvent?.effects ?? []).flatMap((e) => ('on' in e && 'species' in e.on ? [e.on.species] : []));
  const popular = SPECIES.filter((s) => state.players.filter((p) => basinOf(p, s)).length >= CONFIG.order.fans);
  const free = popular.filter((s) => !inNews.includes(s));
  const fresh = free.filter((s) => s !== today);
  return pick([fresh, free, popular].find((list) => list.length)!, ctx.rng); // tout le monde a des crevettes : il y a toujours une réponse
}

const vary = (turn: number, texts: string[]): string => texts[turn % texts.length];
/** Indice volontairement vague sur la manche suivante. */
export function hintFor(event: GameEvent, turn = 0): string {
  const effect: Effect | undefined = event.effects[0];
  if (!effect) return 'Il ne devrait rien se passer. C’est louche.';
  switch (effect.k) {
    case 'price': case 'ban': {
      const good = effect.k === 'price' && effect.x > 1;
      if ('color' in effect.on) return vary(turn, ['Le marché regarde les couleurs de travers.', 'La mode va encore changer d’avis.', 'Un acheteur a sorti son nuancier.', 'Les étiquettes vont changer de couleur.', 'Quelqu’un a dit « c’est tendance », puis « ou pas ».']);
      if ('species' in effect.on) return good ? 'Une espèce va faire tourner les têtes.' : 'Une espèce ferait bien de se faire discrète.';
      if ('quality' in effect.on) return vary(turn, ['On va parler de la qualité de l’eau.', 'Quelqu’un va goûter l’eau d’un bassin.', 'Tout va dépendre de ton eau.', 'Une éprouvette a été aperçue en ville.', 'Les robinets font la une.']);
      if ('level' in effect.on) return vary(turn, ['Ça s’agite du côté des cuisines.', 'Les casseroles font un bruit de pièces.', 'Un chef aiguise quelque chose. Son avis, sans doute.', 'Une odeur de beurre traverse la baie.', 'Les cuisiniers chuchotent en remuant.']);
      return good ? 'Les acheteurs comptent leurs billets en souriant.' : 'Les acheteurs ont mal au portefeuille.';
    }
    case 'birth': return effect.x > 1 ? 'Il y a de l’amour dans l’eau.' : 'Les bassins ont la tête ailleurs.';
    case 'death': return 'Ça sent la mauvaise surprise pour qui garde trop d’animaux.';
    case 'tax': return 'Un percepteur taille son crayon.';
    case 'grant': return 'On entend un tiroir-caisse s’ouvrir, dans le bon sens.';
    case 'control': return 'Des bottes en caoutchouc approchent.';
    case 'order': return 'Les clients savent déjà ce qu’ils veulent.';
    case 'sameColors': case 'diversity': return 'Le marché regarde les couleurs autrement.';
    case 'noTricks': case 'trickCost': return 'L’ambiance entre voisins va changer.';
    default: return 'Les cuisiniers et les vendeurs ont un drôle de sourire.';
  }
}
