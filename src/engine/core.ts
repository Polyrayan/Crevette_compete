// Briques communes du moteur : aucune ne connaît le réseau ni l'écran.
import { CONFIG } from '../config';
import { COLORS, SPECIES, total } from '../content/labels';
import type { Basin, Color, Counts, Ctx, Effect, GameState, Level, PantryRow, Player, Product, Quality, Species, StatKey, Target, Tint } from './types';

export class GameError extends Error {}
export const refuse = (message: string): never => { throw new GameError(message); };

export function shuffle<T>(list: readonly T[], rng: () => number): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i -= 1) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}
export const pick = <T>(list: readonly T[], rng: () => number): T => list[Math.floor(rng() * list.length)];

export const playerOf = (state: Pick<GameState, 'players'>, id: string | null | undefined): Player | undefined => state.players.find((p) => p.id === id);
export const basinOf = (player: Player, species: Species): Basin | undefined => player.basins.find((b) => b.species === species);
export const bump = (player: Player, key: StatKey, n = 1): void => { player.stats[key] = (player.stats[key] ?? 0) + n; };

export const addCounts = (into: Counts, more: Counts): void => {
  for (const [tint, n] of Object.entries(more) as [Tint, number][]) into[tint] = (into[tint] ?? 0) + n;
};
/** Retire au plus ce qui est demandé et renvoie ce qui a vraiment été retiré. */
export function takeCounts(from: Counts, wanted: Counts): Counts {
  const taken: Counts = {};
  for (const [tint, n] of Object.entries(wanted) as [Tint, number][]) {
    const got = Math.min(from[tint] ?? 0, Math.max(0, Math.floor(n)));
    if (!got) continue;
    taken[tint] = got;
    from[tint] = (from[tint] ?? 0) - got;
    if (!from[tint]) delete from[tint];
  }
  return taken;
}
/** Retire n animaux au hasard. */
export function takeRandom(from: Counts, n: number, rng: () => number): Counts {
  const taken: Counts = {};
  for (let i = Math.min(n, total(from)); i > 0; i -= 1) {
    let roll = Math.floor(rng() * total(from));
    const tint = (Object.keys(from) as Tint[]).find((t) => (roll -= from[t] ?? 0) < 0)!;
    addCounts(taken, takeCounts(from, { [tint]: 1 }));
  }
  return taken;
}
export function newborns(species: Species, n: number, rng: () => number): Counts {
  if (species !== 'crevette') return n > 0 ? { nature: n } : {};
  const counts: Counts = {};
  for (let i = 0; i < n; i += 1) addCounts(counts, { [pick(COLORS, rng)]: 1 });
  return counts;
}
export function newBasin(species: Species, quality: Quality, rng: () => number): Basin {
  return { species, quality, capacity: CONFIG.species[species].capacity, live: newborns(species, settlers(species, quality), rng) };
}
/** Animaux livrés avec un nouveau bassin. */
export const settlers = (species: Species, quality: Quality): number =>
  Math.min(CONFIG.species[species].capacity, Math.round(CONFIG.species[species].start * CONFIG.quality[quality].settlers));

// --- Stock, prix et effets ---------------------------------------------------

/** Animaux ou plats disponibles pour un produit donné. */
export function stockOf(player: Player, { species, quality, level }: Product): Counts {
  if (level === 0) {
    const basin = basinOf(player, species);
    return basin?.quality === quality ? basin.live : {};
  }
  return player.fridge.find((l) => l.species === species && l.quality === quality && l.level === level)?.counts ?? {};
}
export function productsOf(player: Player): (Product & { counts: Counts })[] {
  return [
    ...player.basins.map((b) => ({ species: b.species, quality: b.quality, level: 0 as const, counts: b.live })),
    ...player.fridge,
  ].filter((p) => total(p.counts) > 0);
}
export const basePrice = ({ species, quality, level }: Product): number =>
  CONFIG.species[species].price * CONFIG.quality[quality].price * CONFIG.transform.factor ** level;
/** Ce que vaudrait tout le stock au prix de base. */
export const stockWorth = (player: Player): number => Math.round(productsOf(player).reduce((sum, p) => sum + total(p.counts) * basePrice(p), 0));
/** Estimation prudente, pour le classement en cours de partie seulement. */
export const stockValue = (player: Player): number => Math.round(stockWorth(player) * CONFIG.stockWeight);
export const wealth = (player: Player): number => player.cash + stockValue(player);
export const byWealth = (state: Pick<GameState, 'players'>): Player[] => [...state.players].sort((a, b) => wealth(b) - wealth(a));

export function targets(on: Target, item: Product & { tint?: Tint }, who?: { richest: boolean; poorest: boolean }): boolean {
  if ('species' in on) return on.species === item.species;
  if ('quality' in on) return on.quality === item.quality;
  if ('color' in on) return on.color === item.tint;
  if ('level' in on) return on.level === item.level;
  return on.who === 'all' || (on.who === 'richest' ? Boolean(who?.richest) : Boolean(who?.poorest));
}
const sameColors = (effects: Effect[]) => effects.some((e) => e.k === 'sameColors');
export const isBanned = (effects: Effect[], item: Product & { tint: Tint }): boolean =>
  effects.some((e) => e.k === 'ban' && !('color' in e.on && sameColors(effects)) && targets(e.on, item));
/** Taxes et primes d'un événement ou d'une loi : elles tombent tout de suite. */
export function settleMoney(state: GameState, effects: Effect[]): void {
  for (const effect of effects) {
    if (effect.k !== 'tax' && effect.k !== 'grant') continue;
    for (const p of playersHit(state, effect.on)) {
      if (effect.k === 'grant') p.cash += effect.amount;
      else bump(p, 'taxes', pay(p, effect.amount));
    }
  }
}
/** Grande finale : à la dernière manche tous les prix montent, et ceux de la moitié la moins riche encore plus. */
export const finaleFactor = ({ round, rounds, underdogs }: Pick<GameState, 'round' | 'rounds' | 'underdogs'>, id: string): number =>
  (round < rounds ? 1 : CONFIG.finale.price * ((underdogs ?? []).includes(id) ? CONFIG.finale.underdog : 1));
/** L'espèce de la commande du jour. */
export const orderOf = (effects: Effect[]): Species | null => effects.reduce<Species | null>((found, e) => (e.k === 'order' ? e.species : found), null);
/** Multiplicateur de prix dû aux événements et aux lois. */
export function moodFactor(effects: Effect[], item: Product & { tint: Tint }, counts: Counts): number {
  const flat = sameColors(effects);
  let factor = effects.reduce((x, e) => (e.k === 'price' && !('color' in e.on && flat) && targets(e.on, item) ? x * e.x : x), 1);
  if (item.level <= CONFIG.order.maxLevel && orderOf(effects) === item.species) factor *= CONFIG.order.factor;
  const colors = Object.entries(counts).filter(([tint, n]) => tint !== 'nature' && (n ?? 0) > 0).length;
  if (colors >= CONFIG.diversity.colors && effects.some((e) => e.k === 'diversity')) factor *= CONFIG.diversity.factor;
  return factor;
}
/** Ce que cachent les frigos de la baie, sans nom ni quantité. Le luxe d'abord : c'est lui qui rapporte. */
export const pantryOf = (players: Player[]): PantryRow[] =>
  ([2, 1] as const).flatMap((level) => SPECIES.map((species) => ({ species, level, holders: players.filter((p) => p.fridge.some((l) => l.species === species && l.level === level && total(l.counts) > 0)).length }))).filter((row) => row.holders > 0);
/** Prix fort pour un vendeur seul, puis chute dès le deuxième, quelle que soit la taille de la table. */
export function marketFactor(sellers: number): number {
  const { bySellers } = CONFIG.market;
  return bySellers[Math.max(1, Math.min(sellers, bySellers.length)) - 1];
}
export const birthFactor = (effects: Effect[], basin: Basin): number =>
  effects.reduce((x, e) => (e.k === 'birth' && targets(e.on, { species: basin.species, quality: basin.quality, level: 0 }) ? x * e.x : x), 1);
export const lotSize = (effects: Effect[]): number => effects.reduce<number>((n, e) => (e.k === 'bigLots' ? n * e.x : n), CONFIG.transform.lot);
/** Combien d'unités partent en cuisine : on laisse toujours un petit couple dans l'eau. */
export const cookable = (stock: number, level: Level, effects: Effect[]): number =>
  Math.min(lotSize(effects), level === 0 ? Math.max(Math.min(1, stock), stock - CONFIG.transform.keep) : stock);
export const trickCost = (effects: Effect[], base: number): number => Math.round(effects.reduce((n, e) => (e.k === 'trickCost' ? n * e.x : n), base));

/** Joueurs visés par une taxe, une prime ou un contrôle. */
export function playersHit(state: GameState, on: Target): Player[] {
  if ('who' in on) {
    if (on.who === 'all') return state.players;
    const ranked = byWealth(state);
    return [on.who === 'richest' ? ranked[0] : ranked[ranked.length - 1]];
  }
  if ('color' in on) return state.players.filter((p) => productsOf(p).some((x) => (x.counts[on.color] ?? 0) > 0));
  if ('level' in on && on.level > 0) return state.players.filter((p) => p.fridge.some((l) => l.level === on.level && total(l.counts) > 0));
  if ('level' in on) return state.players;
  return state.players.filter((p) => p.basins.some((b) => targets(on, { species: b.species, quality: b.quality, level: 0 })));
}

export const pay = (player: Player, amount: number): number => {
  const paid = Math.min(player.cash, Math.max(0, Math.round(amount)));
  player.cash -= paid;
  return paid;
};
export const setClock = (state: GameState, seconds: number, ctx: Ctx): void => {
  const reading = ['jt', 'reveal', 'recap', 'voteResult'].includes(state.phase);
  const duration = seconds * 1000 * (state.pace === 'normal' ? 1 : reading ? CONFIG.paceRead : CONFIG.paceCool);
  Object.assign(state, { duration, deadline: ctx.now + duration, paused: null, grace: null, ready: [] });
};
export const isColor = (value: unknown): value is Color => COLORS.includes(value as Color);
export const isSpecies = (value: unknown): value is Species => SPECIES.includes(value as Species);
