// Robots : pour essayer le jeu tout seul, compléter une table et simuler des parties.
// Ils ne trichent pas : ils ne décident qu'à partir de la vue d'un joueur ordinaire.
import { CONFIG } from '../config';
import { QUALITIES, total } from '../content/labels';
import { DECREES } from '../content/votes';
import { project } from '../engine/actions';
import { basePrice, birthFactor, cookable, finaleFactor, isBanned, moodFactor, pick, productsOf, settlers, trickCost } from '../engine/core';
import type { Action, Counts, Player, Quality, Tint, Trick, View } from '../engine/types';

/** Tempérament d'un robot. trick : chance de tenter un coup bas à chaque manche. noise : part d'improvisation. */
export interface Style { name: string; water: Quality | null; trick: number; luxury: number; grow: number; noise: number }
export const STYLES: Record<string, Style> = {
  equilibre: { name: 'équilibré', water: null, trick: 0.3, luxury: 1, grow: 1, noise: 0.35 },
  bio: { name: 'bio', water: 'bio', trick: 0.15, luxury: 1.1, grow: 1, noise: 0.25 },
  normal: { name: 'normal', water: 'normal', trick: 0.15, luxury: 1, grow: 1, noise: 0.25 },
  toxique: { name: 'toxique', water: 'toxique', trick: 0.25, luxury: 1, grow: 1, noise: 0.25 },
  crapule: { name: 'crapule', water: null, trick: 0.75, luxury: 0.9, grow: 0.8, noise: 0.35 },
  brut: { name: 'vend brut', water: 'normal', trick: 0.05, luxury: 0.15, grow: 1, noise: 0.25 },
  hasard: { name: 'au hasard', water: null, trick: 0.4, luxury: 1, grow: 1, noise: 5 },
};
const TRICK_VALUE: Record<Trick, number> = { vol: 45, poison: 35, avis: 45, sabotage: 35, espion: 8, fraude: 14 };

type Scored = { action: Action; value: number };

function saleValue(view: View, sale: Extract<Action, { k: 'sell' }>): number {
  const revenue = (Object.entries(sale.counts) as [Tint, number][]).reduce((sum, [tint, n]) => sum + n * basePrice(sale) * moodFactor(view.effects, { ...sale, tint }, sale.counts), 0);
  const parents = sale.level === 0 && view.round < view.rounds ? total(sale.counts) * basePrice(sale) * 0.55 : 0;
  const later = sale.level === 1 && view.round < view.rounds - 1 ? revenue * 0.35 : 0;
  // La commande de demain paiera mieux ce qui n'est pas du luxe : autant patienter.
  const wait = view.nextOrder === sale.species && sale.level <= CONFIG.order.maxLevel ? revenue * 0.4 : 0;
  // Les impôts ne frappent que les ventes du jour : en tête du classement, autant vendre un autre soir.
  const rank = Math.max(0, view.podium?.indexOf(view.you) ?? 0);
  const { flat, heavy } = CONFIG.votes.president;
  const rate = !view.taxDue ? 0 : view.taxRule.kind === 'flat' ? flat : CONFIG.tax.max * (1 - rank / Math.max(1, view.players.length - 1)) * (view.taxRule.kind === 'heavy' ? heavy : 1);
  return revenue * finaleFactor(view, view.you) * (1 - Math.min(1, rate)) - parents - later - wait;
}

/** On s'en prend surtout à la tête du classement, ou à quelqu'un qu'une enquête vient de démasquer. */
function chooseRival(view: View, rng: () => number): string {
  const others = (view.podium ?? view.players.map((p) => p.id)).filter((id) => id !== view.you);
  const enemy = view.cases.find((c) => c.victim === view.you && c.culprit)?.culprit;
  if (enemy && rng() < 0.6) return enemy;
  return rng() < 0.4 ? others[0] : pick(others, rng);
}

function options(view: View, player: Player, style: Style, rng: () => number): Scored[] {
  const left = view.rounds - view.round;
  const list: Scored[] = [];
  for (const b of player.basins) {
    const { birth } = CONFIG.species[b.species];
    const alive = total(b.live);
    const born = Math.min(b.capacity - alive, Math.max(alive, 2) * birth * CONFIG.quality[b.quality].birth * birthFactor(view.effects, b));
    const unit = basePrice({ species: b.species, quality: b.quality, level: 0 });
    list.push({ action: { k: 'raise', species: b.species }, value: left ? born * unit * (left > 1 ? 1.7 : 1) : 0 });
    if (left > 2 && alive > b.capacity * 0.7) list.push({ action: { k: 'space', species: b.species }, value: style.grow * 12 * left });
    const wanted = style.water && style.water !== b.quality ? QUALITIES[QUALITIES.indexOf(b.quality) + Math.sign(QUALITIES.indexOf(style.water) - QUALITIES.indexOf(b.quality))] : null;
    if (wanted && left > 3) list.push({ action: { k: 'water', species: b.species, quality: wanted }, value: 60 });
  }
  if (left > 2) for (const species of ['moule', 'huitre', 'saumon'] as const) {
    const { cost } = CONFIG.species[species];
    const water = style.water ?? 'normal';
    const herd = settlers(species, water) * basePrice({ species, quality: water, level: 0 });
    list.push({ action: { k: 'unlock', species, quality: water }, value: style.grow * (herd * 1.6 - cost * 0.75 + left * 8) });
  }
  for (const item of productsOf(player)) {
    const { counts, ...product } = item;
    const unit = basePrice(product);
    if (item.level < 2 && left > 0) {
      const lot = cookable(total(counts), item.level, view.effects);
      list.push({ action: { k: 'transform', ...product }, value: style.luxury * lot * unit * 2 * (left > 1 ? 0.75 : 0.6) });
    }
    const keep = item.level === 0 && left > 0 ? Math.min(6, Math.floor(total(counts) / 2)) : 0;
    let room = total(counts) - keep;
    const chosen: Counts = {};
    for (const [tint, n] of Object.entries(counts) as [Tint, number][]) {
      if (room <= 0 || isBanned(view.effects, { ...product, tint })) continue;
      chosen[tint] = Math.min(n, room); room -= n;
    }
    if (total(chosen)) { const sale = { k: 'sell' as const, ...product, counts: chosen }; list.push({ action: sale, value: saleValue(view, sale) }); }
  }
  if (!view.effects.some((e) => e.k === 'noTricks')) {
    const rival = chooseRival(view, rng);
    const tempted = rng() < style.trick;
    for (const trick of Object.keys(TRICK_VALUE) as Trick[]) {
      if (trick === 'espion' && !left) continue;
      const cost = trickCost(view.effects, CONFIG.tricks[trick].cost);
      list.push({ action: { k: 'trick', trick, target: rival }, value: tempted ? 10_000 + TRICK_VALUE[trick] : TRICK_VALUE[trick] - cost - 40 });
    }
  }
  return list;
}

export function botPlan(view: View, rng: () => number, style: Style = STYLES.equilibre): Action[] {
  const plan: Action[] = [];
  while (plan.length < CONFIG.game.actionsPerRound) {
    const player = project(view.me, plan, view);
    const ranked = options(view, player, style, rng)
      .filter(({ action }) => { try { project(player, [action], view); return true; } catch { return false; } })
      .filter(({ action }) => !(action.k === 'trick' && plan.some((a) => a.k === 'trick')))
      .map((o) => ({ ...o, value: o.value * (1 + (rng() * 2 - 1) * Math.min(1, style.noise)) + (style.noise > 1 ? rng() * 1000 : 0) }))
      .sort((a, b) => b.value - a.value);
    plan.push(ranked[0].action); // élever est toujours possible : il y a forcément un choix
  }
  return plan;
}

/** Message que le robot enverrait à cette étape, ou null s'il n'a rien à faire. */
export function botMove(view: View, rng: () => number, style: Style = STYLES.equilibre): { t: string } & Record<string, unknown> | null {
  switch (view.phase) {
    case 'setup': return { t: 'water', quality: style.water ?? pick(QUALITIES, rng) };
    case 'manage': return { t: 'plan', plan: botPlan(view, rng, style) };
    case 'vote': return { t: 'vote', option: pick(view.vote!.options.filter((o) => o.id !== view.you), rng).id };
    case 'decree': return { t: 'decree', choice: pick(DECREES, rng).id };
    case 'jt': case 'recap': case 'voteResult': case 'plea': return { t: 'ready' };
    default: return null;
  }
}
