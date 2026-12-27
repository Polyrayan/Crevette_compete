// Les actions d'un joueur. La même fonction sert à vérifier un choix, à prévoir son effet à l'écran
// et à le jouer pour de bon : les trois ne peuvent donc pas se contredire.
import { CONFIG } from '../config';
import { COLORS, count, QUALITIES, QUALITY_LABEL, SPECIES_LABEL, total, TRICKS } from '../content/labels';
import { addCounts, basePrice, basinOf, birthFactor, bump, cookable, isBanned, isSpecies, newBasin, newborns, refuse, settlers, stockOf, takeCounts, takeRandom, trickCost } from './core';
import type { Action, Counts, Effect, GameState, Level, Player, Product, Quality, Species, Tint, Trick } from './types';

export interface Offer extends Product { id: string; counts: Counts }
export interface ActionContext {
  round: number; effects: Effect[];
  /** Absent quand on prévoit : les naissances sont alors inconnues. */
  rng?: () => number;
  offers?: Offer[];
  /** Vrai pendant la résolution : une action devenue impossible est ignorée au lieu d'être refusée. */
  lenient?: boolean;
}
const LEVELS: Level[] = [0, 1, 2];

const TINTS: readonly string[] = [...COLORS, 'nature'];
/** Reconstruit une action reçue du réseau avec les seuls champs connus. Tout le reste est jeté ou refusé. */
export function readAction(raw: unknown): Action {
  const { k, species, quality, level, counts, trick, target } = (typeof raw === 'object' && raw ? raw : {}) as Record<string, unknown>;
  if (k === 'trick') return typeof trick === 'string' && Object.hasOwn(TRICKS, trick) && typeof target === 'string' ? { k, trick: trick as Trick, target } : refuse('Coup bas inconnu.');
  if (!isSpecies(species)) return refuse('Espèce inconnue.');
  if (k === 'raise' || k === 'space') return { k, species };
  if (!QUALITIES.includes(quality as Quality)) return refuse('Eau inconnue.');
  const water = quality as Quality;
  if (k === 'water' || k === 'unlock') return { k, species, quality: water };
  if (!LEVELS.includes(level as Level)) return refuse('Produit inconnu.');
  const product = { species, quality: water, level: level as Level };
  if (k === 'transform') return { k, ...product };
  if (k !== 'sell' || typeof counts !== 'object' || !counts) return refuse('Action inconnue.');
  return { k, ...product, counts: Object.fromEntries(Object.entries(counts).filter(([tint, n]) => TINTS.includes(tint) && Number.isInteger(n) && n > 0)) };
}

/** Applique l'action à une copie de travail du joueur (modifiée sur place). Renvoie faux si elle n'a rien pu faire. */
export function applyAction(player: Player, action: Action, ctx: ActionContext): boolean {
  const fail = (message: string): boolean => (ctx.lenient ? false : refuse(message));
  if ('species' in action && !isSpecies(action.species)) return fail('Espèce inconnue.');
  switch (action.k) {
    case 'raise': return raise(player, action.species, ctx, fail);
    case 'space': {
      const basin = basinOf(player, action.species);
      if (!basin) return fail('Tu n’as pas ce bassin.');
      if (player.cash < CONFIG.expand.spaceCost) return fail('Il te manque quelques euros.');
      player.cash -= CONFIG.expand.spaceCost;
      basin.capacity += CONFIG.expand.spaceStep;
      if (ctx.rng) player.notes.push({ icon: '🧱', text: `${CONFIG.expand.spaceStep} places de plus.`, delta: -CONFIG.expand.spaceCost });
      return true;
    }
    case 'water': {
      const basin = basinOf(player, action.species);
      if (!basin || !QUALITIES.includes(action.quality)) return fail('Eau inconnue.');
      if (Math.abs(QUALITIES.indexOf(basin.quality) - QUALITIES.indexOf(action.quality)) !== 1) return fail('L’eau change d’un cran à la fois.');
      if (player.cash < CONFIG.expand.qualityCost) return fail('Il te manque quelques euros.');
      player.cash -= CONFIG.expand.qualityCost;
      basin.quality = action.quality;
      if (ctx.rng) player.notes.push({ icon: QUALITY_LABEL[action.quality].icon, text: `Nouvelle eau : ${QUALITY_LABEL[action.quality].name.toLowerCase()}.`, delta: -CONFIG.expand.qualityCost });
      return true;
    }
    case 'unlock': return unlock(player, action.species, action.quality, ctx, fail);
    case 'transform': return transform(player, action, ctx, fail);
    case 'sell': return sell(player, action, ctx, fail);
    case 'trick': {
      if (!Object.hasOwn(TRICKS, action.trick)) return fail('Coup bas inconnu.');
      if (action.target === player.id) return fail('Contre toi-même ? Voyons.');
      if (ctx.effects.some((e) => e.k === 'noTricks')) return fail('Pas de coup bas cette manche.');
      const cost = trickCost(ctx.effects, CONFIG.tricks[action.trick].cost);
      if (player.cash < cost) return fail('Il te manque quelques euros.');
      player.cash -= cost;
      if (ctx.rng && cost) player.notes.push({ icon: '🤫', text: `${TRICKS[action.trick].name} : frais discrets.`, delta: -cost });
      return true;
    }
    default: return fail('Action inconnue.');
  }
}

type Fail = (message: string) => boolean;

function raise(player: Player, species: Species, ctx: ActionContext, fail: Fail): boolean {
  const basin = basinOf(player, species);
  if (!basin) return fail('Tu n’as pas ce bassin.');
  if (!ctx.rng) return true;
  const alive = total(basin.live);
  const rate = CONFIG.species[species].birth * CONFIG.quality[basin.quality].birth * birthFactor(ctx.effects, basin);
  const luck = 1 + (ctx.rng() * 2 - 1) * CONFIG.birthSpread;
  const wanted = rate === 0 ? 0 : Math.max(CONFIG.minBirths, Math.round(Math.max(alive, 2) * rate * luck));
  const born = Math.min(wanted, basin.capacity - alive);
  addCounts(basin.live, newborns(species, born, ctx.rng));
  if (born > 0) bump(player, 'born', born);
  player.notes.push(born > 0
    ? { icon: '🍼', text: `${count(born, species)} de plus dans ton bassin${born < wanted ? ', qui est plein à craquer' : ''}.` }
    : { icon: '🧱', text: rate === 0 ? 'Aucune naissance cette manche.' : 'Bassin plein : aucune naissance. Agrandis ou vends !', bad: true });
  return born > 0;
}

function unlock(player: Player, species: Species, quality: Player['basins'][number]['quality'], ctx: ActionContext, fail: Fail): boolean {
  const { cost, fromRound } = CONFIG.species[species];
  if (basinOf(player, species)) return fail('Tu as déjà ce bassin.');
  if (!QUALITIES.includes(quality)) return fail('Eau inconnue.');
  if (player.basins.length >= CONFIG.game.maxSpecies) return fail('Trois espèces maximum.');
  if (ctx.round < fromRound) return fail(`Disponible à partir de la manche ${fromRound}.`);
  if (player.cash < cost) return fail('Il te manque quelques euros.');
  player.cash -= cost;
  // En prévision, on annonce les bons effectifs sans tirer de couleurs.
  player.basins.push(newBasin(species, quality, ctx.rng ?? (() => 0)));
  if (ctx.rng) player.notes.push({ icon: SPECIES_LABEL[species].icon, text: `Nouveau bassin : ${count(settlers(species, quality), species)} emménagent.`, delta: -cost });
  return true;
}

function transform(player: Player, { species, quality, level }: Product, ctx: ActionContext, fail: Fail): boolean {
  if (level !== 0 && level !== 1) return fail('Impossible de faire plus luxueux.');
  const source = stockOf(player, { species, quality, level });
  const amount = cookable(total(source), level, ctx.effects);
  if (!amount) return fail('Il n’y a rien à transformer.');
  // Mélange de couleurs fixe : ce que l'écran a montré est exactement ce qui sort de la cuisine.
  let roll = 0;
  const lot = takeRandom(source, amount, () => (roll = (roll + 0.618) % 1));
  const next = (level + 1) as 1 | 2;
  const shelf = player.fridge.find((l) => l.species === species && l.quality === quality && l.level === next);
  if (shelf) addCounts(shelf.counts, lot);
  else player.fridge.push({ species, quality, level: next, counts: lot });
  player.fridge = player.fridge.filter((l) => total(l.counts) > 0);
  if (ctx.rng) {
    bump(player, 'transforms');
    player.notes.push({ icon: next === 2 ? '🥂' : '🍳', text: `${count(amount, species)} ${next === 2 ? 'en version luxe' : 'en cuisine'} : la valeur triple.` });
  }
  return true;
}

function sell(player: Player, action: Product & { counts: Counts }, ctx: ActionContext, fail: Fail): boolean {
  if (!LEVELS.includes(action.level) || typeof action.counts !== 'object' || !action.counts) return fail('Produit inconnu.');
  const { species, quality, level } = action;
  const wanted = Object.fromEntries(Object.entries(action.counts).filter(([tint, n]) => Number.isFinite(n) && !isBanned(ctx.effects, { species, quality, level, tint: tint as Tint })));
  const sold = takeCounts(stockOf(player, { species, quality, level }), wanted);
  player.fridge = player.fridge.filter((l) => total(l.counts) > 0);
  if (!total(sold)) return fail('Choisis au moins un produit à vendre.');
  const offers = ctx.offers?.find((o) => o.id === player.id && o.species === species && o.quality === quality && o.level === level);
  if (offers) addCounts(offers.counts, sold);
  else ctx.offers?.push({ id: player.id, species, quality, level, counts: sold });
  return true;
}

/** État du joueur après ses premiers choix, pour préparer le suivant. Lève une GameError si un choix est interdit,
 *  sauf avec lenient : un vote tombé après coup a pu rendre un choix impossible, il est alors simplement ignoré. */
export function project(player: Player, actions: Action[], state: Pick<GameState, 'round' | 'effects'>, lenient = false): Player {
  const draft = structuredClone(player);
  for (const action of actions) applyAction(draft, action, { round: state.round, effects: state.effects, lenient });
  return draft;
}

/** Choix joué à la place d'un joueur absent : on élève, et on vend une partie du meilleur produit.
 *  Le dernier soir, l'invendu est perdu : on vend les deux lots qui valent le plus. */
export function defaultPlan(player: Player, state: Pick<GameState, 'round' | 'rounds' | 'effects'>): Action[] {
  const last = state.round >= state.rounds;
  const roomy = [...player.basins].sort((a, b) => (b.capacity - total(b.live)) - (a.capacity - total(a.live)))[0];
  const plan: Action[] = [{ k: 'raise', species: roomy.species }];
  const goods = [
    ...player.fridge.map((l) => ({ ...l, keep: 0 })),
    ...player.basins.map((b) => ({ species: b.species, quality: b.quality, level: 0 as const, counts: b.live, keep: last ? 0 : Math.ceil(total(b.live) / 2) })),
  ];
  const sales: Extract<Action, { k: 'sell' }>[] = [];
  for (const { keep, counts, ...product } of goods) {
    let left = total(counts) - keep;
    const chosen: Counts = {};
    for (const [tint, n] of Object.entries(counts) as [Tint, number][]) {
      if (left <= 0 || isBanned(state.effects, { ...product, tint })) continue;
      chosen[tint] = Math.min(n, left);
      left -= n;
    }
    if (total(chosen)) sales.push({ k: 'sell', species: product.species, quality: product.quality, level: product.level, counts: chosen });
  }
  const worth = (sale: (typeof sales)[number]) => total(sale.counts) * basePrice(sale);
  if (last) return [...[...sales].sort((a, b) => worth(b) - worth(a)), ...plan, ...plan].slice(0, CONFIG.game.actionsPerRound);
  return [...plan, sales[0] ?? { k: 'raise', species: player.basins[0].species }];
}
