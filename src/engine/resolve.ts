// Résolution d'une manche : tous les choix secrets sont joués en même temps, puis racontés étape par étape.
import { CONFIG } from '../config';
import { OUTCOMES, type Outcome } from '../content/outcomes';
import { animals, count, productName, total, TRICKS } from '../content/labels';
import { applyAction, defaultPlan, project, type Offer } from './actions';
import { addCounts, basePrice, basinOf, bump, byWealth, finaleFactor, isBanned, marketFactor, moodFactor, orderOf, pay, playerOf, playersHit, shuffle, takeRandom, targets, trickCost } from './core';
import type { Action, Basin, Ctx, GameState, Level, MarketRow, Player, RevealStep, Tint, Trick } from './types';

type TrickAction = Extract<Action, { k: 'trick' }>;
interface Attempt { culprit: Player; victim: Player; trick: Trick; blocked: boolean }
type Fact = { icon: string; text: string; player?: string };

export function resolveRound(state: GameState, ctx: Ctx): void {
  for (const p of state.players) {
    p.notes = []; p.intel = null;
    const chosen = state.plans[p.id] ?? [];
    const missing = CONFIG.game.actionsPerRound - chosen.length;
    if (missing > 0) {
      const spare = defaultPlan(project(p, chosen, state, true), state).filter((a) => a.k === 'sell' ? state.round >= state.rounds || !chosen.some((c) => c.k === 'sell') : !chosen.some((c) => c.k === a.k));
      state.plans[p.id] = [...chosen, ...spare].slice(0, CONFIG.game.actionsPerRound);
      bump(p, 'absent');
      p.notes.push({ icon: '⏰', text: chosen.length ? 'Trop tard ! Ton 1er choix est joué, ton cousin a fait le 2e.' : 'Trop tard ! Ton cousin a choisi à ta place.', bad: true });
    }
  }
  const before = structuredClone(state.players);
  const order = byWealth({ players: before }).map((p) => p.id); // le classement affiché pendant les choix
  const attempts = planTricks(state, ctx);
  const offers = playActions(state, attempts, ctx);
  const market = sellAll(state, offers, attempts, ctx);
  const tricks = attempts.map((attempt) => playTrick(state, attempt, before, ctx));
  const facts = dangers(state, ctx);
  const pledge = judgePledge(state, offers);
  const tax = levyTaxes(state, market, order);
  if (!tax && taxDue(state)) facts.push({ icon: '🏛️', text: 'Le percepteur est passé. Personne n’avait rien vendu : il est reparti avec un stylo.' });
  state.steps = [...market, ...(pledge ? [pledge] : []), ...tricks, ...(facts.length ? [{ k: 'facts' as const, items: facts }] : []), ...(tax ? [tax] : [])];
  state.step = 0;
}

/** Ordre aléatoire ; au-delà du maximum par victime, les coups bas échouent et sont remboursés. */
function planTricks(state: GameState, ctx: Ctx): Attempt[] {
  const hits: Record<string, number> = {};
  const wanted = state.players.flatMap((culprit) => state.plans[culprit.id].filter((a): a is TrickAction => a.k === 'trick').map((a) => ({ culprit, a })));
  if (state.effects.some((e) => e.k === 'noTricks')) return [];
  return shuffle(wanted, ctx.rng).flatMap(({ culprit, a }) => {
    const victim = playerOf(state, a.target);
    if (!victim || victim === culprit) return [];
    const harmful = a.trick !== 'espion';
    const blocked = harmful && (hits[victim.id] ?? 0) >= CONFIG.maxTricksPerVictim;
    if (harmful && !blocked) hits[victim.id] = (hits[victim.id] ?? 0) + 1;
    return [{ culprit, victim, trick: a.trick, blocked }];
  });
}

function playActions(state: GameState, attempts: Attempt[], ctx: Ctx): Offer[] {
  const offers: Offer[] = [];
  for (const player of state.players) {
    const plan = state.plans[player.id];
    const sabotaged = attempts.some((t) => t.trick === 'sabotage' && !t.blocked && t.victim === player);
    const broken = sabotaged ? plan.find((a) => a.k === 'transform') ?? plan.find((a) => a.k === 'raise') : undefined;
    for (const action of plan) {
      if (action === broken) player.notes.push({ icon: '🔧', text: `Matériel en panne : ${action.k === 'raise' ? 'aucune naissance' : 'rien n’est sorti de la cuisine'}.`, bad: true });
      else if (!applyAction(player, action, { round: state.round, effects: state.effects, rng: ctx.rng, offers, lenient: true })) {
        // Un vote tombé après les choix a pu rendre l'action impossible : rien n'est perdu, et on le dit.
        if (action.k === 'sell' && (Object.keys(action.counts) as Tint[]).every((tint) => isBanned(state.effects, { ...action, tint }))) player.notes.push({ icon: '🚫', text: 'Vente annulée : interdite ce soir. Ta marchandise reste chez toi.', bad: true });
        if (action.k === 'trick' && state.effects.some((e) => e.k === 'noTricks')) player.notes.push({ icon: '🕊️', text: 'Coup bas annulé par la trêve. Tu n’as rien payé.' });
      }
    }
    if (player.basins.some((b) => b.quality === 'bio')) bump(player, 'bio');
    if (player.basins.some((b) => b.quality === 'toxique')) bump(player, 'toxic');
  }
  return offers;
}

/** L'annonce du crieur face à ses ventes réelles. */
function judgePledge(state: GameState, offers: Offer[]): RevealStep | null {
  const player = playerOf(state, state.pledge?.id);
  if (!state.pledge || !player) return null;
  const { species } = state.pledge;
  // On juge l'intention : une vente annulée par un vote n'est pas un mensonge.
  const tried = (state.plans[player.id] ?? []).flatMap((a) => (a.k === 'sell' ? [a.species] : []));
  const sold = [...new Set([...tried, ...offers.filter((o) => o.id === player.id).map((o) => o.species)])];
  const kept = species === null ? sold.length === 0 : sold.includes(species);
  bump(player, kept ? 'kept' : 'lies');
  return { k: 'pledge', player: player.id, species, sold, kept };
}

function sellAll(state: GameState, offers: Offer[], attempts: Attempt[], ctx: Ctx): RevealStep[] {
  if (!offers.length) return [{ k: 'nosale' }];
  const ranked = byWealth(state);
  // Un étal par espèce : brut, cuisiné et luxe se disputent les mêmes clients.
  const stalls = new Map<string, Offer[]>();
  for (const offer of offers) stalls.set(offer.species, [...(stalls.get(offer.species) ?? []), offer]);

  const steps = [...stalls.values()].map((group): RevealStep & { k: 'market' } => {
    const { species } = group[0];
    const sellers = [...new Set(group.map((o) => o.id))];
    const factor = marketFactor(sellers.length);
    const rows = sellers.map((id): MarketRow => {
      const player = playerOf(state, id)!;
      const mine = group.filter((o) => o.id === id);
      const who = { richest: ranked[0] === player, poorest: ranked[ranked.length - 1] === player };
      const fakeReviews = Boolean(player.badReviews) || attempts.some((t) => t.trick === 'avis' && !t.blocked && t.victim === player);
      const pearls = species === 'huitre' ? findPearls(state, mine.reduce((n, o) => n + total(o.counts), 0), ctx) : 0;
      const items = mine.map((offer) => {
        const boost = finaleFactor(state, player.id);
        const whole = boost * state.effects.reduce((x, e) => (e.k === 'price' && 'who' in e.on && e.on.who !== 'all' && targets(e.on, offer, who) ? x * e.x : x), 1);
        const gross = (Object.entries(offer.counts) as [Tint, number][]).reduce((sum, [tint, n]) => sum + n * basePrice(offer) * factor * whole * moodFactor(state.effects, { ...offer, tint }, offer.counts), 0);
        return { level: offer.level, qty: total(offer.counts), revenue: Math.round(gross * (fakeReviews ? CONFIG.tricks.avis.factor : 1)) };
      });
      for (const { level, qty, revenue } of items) {
        player.notes.push({ icon: '💰', text: `Vente : ${qty} ${productName(species, level, qty)}${fakeReviews ? ', à moitié prix à cause de faux avis' : ''}.`, delta: revenue });
        if (level === 2) bump(player, 'luxury', qty);
      }
      if (pearls) { player.notes.push({ icon: '📿', text: `${pearls} perle${pearls > 1 ? 's' : ''} dans les huîtres !`, delta: pearls * CONFIG.pearl.value }); bump(player, 'pearls', pearls); }
      const revenue = items.reduce((sum, i) => sum + i.revenue, 0) + pearls * CONFIG.pearl.value;
      player.cash += revenue;
      bump(player, 'revenue', revenue);
      if (sellers.length === 1) bump(player, 'solo');
      if (factor < 0.8) bump(player, 'crowd');
      return { id, items: items.map(({ level, qty }) => ({ level, qty })), revenue, fakeReviews, pearls };
    });
    const level = group.reduce<Level>((top, o) => (o.level > top ? o.level : top), 0);
    return { k: 'market', species, level, factor, order: orderOf(state.effects) === species && group.some((o) => o.level <= CONFIG.order.maxLevel), rows: rows.sort((x, y) => x.revenue - y.revenue) };
  });
  for (const { id } of offers) delete playerOf(state, id)!.badReviews; // les faux avis ne servent qu'une fois
  return steps.sort((x, y) => Math.max(...x.rows.map((r) => r.revenue)) - Math.max(...y.rows.map((r) => r.revenue)));
}

function findPearls(state: GameState, oysters: number, ctx: Ctx): number {
  const chance = state.effects.reduce<number>((x, e) => (e.k === 'pearls' ? x * e.x : x), CONFIG.pearl.chance);
  return Array.from({ length: oysters }).filter(() => ctx.rng() < chance).length;
}

const biggest = (player: Player): Basin => [...player.basins].sort((a, b) => total(b.live) - total(a.live))[0];

function playTrick(state: GameState, { culprit, victim, trick, blocked }: Attempt, before: Player[], ctx: Ctx): RevealStep {
  const caseId = `${state.round}-${state.cases.filter((c) => c.round === state.round).length}`;
  const cost = trickCost(state.effects, CONFIG.tricks[trick].cost);
  const report = (ok: boolean, text: string): RevealStep => {
    state.cases.push({ id: caseId, round: state.round, trick, culprit: culprit.id, victim: victim.id, solved: false, ok });
    return { k: 'trick', caseId, trick, victim: victim.id, ok, text };
  };
  const story = (kind: Outcome, x = ''): string => {
    const told = state.told[kind] ?? 0;
    state.told[kind] = told + 1;
    return OUTCOMES[kind][(state.salt + told) % OUTCOMES[kind].length].replace('{x}', x);
  };
  const tell = (text: string, delta?: number, bad = false) => culprit.notes.push({ icon: TRICKS[trick].icon, text, delta, bad });
  if (blocked) {
    culprit.cash += cost;
    tell(`Trop de monde chez ${victim.name} : coup annulé et remboursé.`, cost || undefined);
    return report(false, story('blocked'));
  }
  if (trick !== 'fraude' && trick !== 'vol') bump(culprit, trick);
  if (trick !== 'espion' && trick !== 'fraude') bump(victim, 'victim');

  switch (trick) {
    case 'vol': {
      // Les plats qui refroidissent partent d'abord. Le luxe, lui, est sous clé.
      const { max, cooked: maxCooked, other } = CONFIG.tricks.vol;
      const dish = victim.fridge.find((l) => l.species === 'crevette' && l.level === 1);
      const plates = dish ? takeRandom(dish.counts, maxCooked, ctx.rng) : {};
      victim.fridge = victim.fridge.filter((l) => total(l.counts) > 0);
      const shrimps = basinOf(victim, 'crevette');
      const pond = shrimps && total(shrimps.live) ? shrimps : biggest(victim);
      const loot = takeRandom(pond.live, pond.species === 'crevette' ? max - total(plates) : total(plates) ? 0 : other, ctx.rng);
      const n = total(loot); const all = n + total(plates);
      if (!all) { tell(`Rien à voler chez ${victim.name}.`, undefined, true); return report(false, story('theftEmpty')); }
      bump(culprit, 'vol', all);
      if (dish && total(plates)) {
        const shelf = culprit.fridge.find((l) => l.species === 'crevette' && l.level === 1 && l.quality === dish.quality);
        if (shelf) addCounts(shelf.counts, plates); else culprit.fridge.push({ species: 'crevette', quality: dish.quality, level: 1, counts: plates });
      }
      const home = basinOf(culprit, pond.species);
      const room = home ? Math.min(n, Math.max(0, home.capacity - total(home.live))) : 0;
      if (home) addCounts(home.live, takeRandom(loot, room, ctx.rng));
      const cash = (n - room) * CONFIG.species[pond.species].price; // plus de place : le surplus part sous le manteau
      culprit.cash += cash;
      const cookedToo = total(plates) ? `, dont ${total(plates)} déjà cuisinée${total(plates) > 1 ? 's' : ''}` : '';
      const what = `${count(all, pond.species === 'crevette' || !n ? 'crevette' : pond.species)}${cookedToo}`;
      tell(`Butin : ${what}${cash ? '. Le surplus part sous le manteau' : ''}.`, cash || undefined);
      victim.notes.push({ icon: '🎣', text: `On t’a volé ${what} !`, bad: true });
      return report(true, story('theft', what));
    }
    case 'poison': {
      const pond = biggest(victim);
      const n = Math.ceil(total(pond.live) * CONFIG.tricks.poison.death);
      takeRandom(pond.live, n, ctx.rng);
      if (n) bump(victim, 'dead', n);
      tell(`Le bouillon a fait son effet chez ${victim.name}.`);
      victim.notes.push({ icon: '🧪', text: `Mauvais bouillon : ${count(n, pond.species)} en moins.`, bad: true });
      return report(n > 0, n ? story('poison', count(n, pond.species)) : story('poisonEmpty'));
    }
    case 'avis': {
      const sold = state.plans[victim.id].some((a) => a.k === 'sell');
      if (!sold) {
        victim.badReviews = true;
        victim.notes.push({ icon: '⭐', text: 'De faux avis t’attendent : le prochain soir où tu vends, toutes tes ventes rapporteront moitié moins.', bad: true });
      }
      tell(sold ? `Les ventes de ${victim.name} ont pris une étoile en moins.` : `${victim.name} ne vendait rien. Tes avis attendent sa prochaine vente.`);
      return report(true, story(sold ? 'reviews' : 'reviewsIdle'));
    }
    case 'sabotage': {
      const broken = state.plans[victim.id].some((a) => a.k === 'transform' || a.k === 'raise');
      if (broken) { tell(`Chez ${victim.name}, plus rien ne tourne rond.`); return report(true, story('sabotage')); }
      const paid = pay(victim, CONFIG.tricks.sabotage.repair);
      victim.notes.push({ icon: '🔧', text: 'Réparation de la pompe.', delta: -paid, bad: true });
      tell(`${victim.name} a dû payer une réparation.`);
      return report(true, story('repair', `${paid} €`));
    }
    case 'espion': {
      const seen = before.find((p) => p.id === victim.id)!;
      culprit.intel = { target: victim.id, round: state.round, cash: victim.cash, basins: structuredClone(victim.basins), fridge: structuredClone(victim.fridge), actions: state.plans[seen.id] };
      tell(`Tu sais tout sur ${victim.name}. Le dossier est ci-dessous.`);
      return report(true, story('spy'));
    }
    case 'fraude': return denounce(culprit, victim, tell, report, story);
  }
}

function denounce(culprit: Player, victim: Player, tell: (text: string, delta?: number, bad?: boolean) => void, report: (ok: boolean, text: string) => RevealStep, story: (kind: Outcome, x?: string) => string): RevealStep {
  const { fine, minFine, maxFine, reward, maxReward, wrong } = CONFIG.tricks.fraude;
  if (victim.basins.some((b) => b.quality === 'toxique')) {
    const paid = pay(victim, Math.min(maxFine, Math.max(minFine, victim.cash * fine)));
    const bonus = Math.min(maxReward, Math.max(minFine / 2, Math.round(paid * reward)));
    culprit.cash += bonus;
    bump(culprit, 'fraudeOk'); bump(victim, 'fines', paid);
    tell(`Bien vu : il y avait du toxique chez ${victim.name}. Prime !`, bonus);
    victim.notes.push({ icon: '📮', text: 'Une lettre anonyme a parlé de ton eau fluo.', delta: -paid, bad: true });
    return report(true, story('fraudYes', `${paid} €`));
  }
  const paid = pay(culprit, wrong);
  bump(culprit, 'fraudeKo');
  tell(`Aucun toxique chez ${victim.name}. Frais de dossier.`, -paid, true);
  return report(false, story('fraudNo'));
}

/** Maladies, contrôles sanitaires et fin de manche des événements. */
function dangers(state: GameState, ctx: Ctx): Fact[] {
  const facts: Fact[] = [];
  const raids: { player: Player; seized: number; paid: number }[] = [];
  const kill = (player: Player, basin: Basin, share: number) => {
    const n = Math.min(total(basin.live), Math.round(total(basin.live) * share));
    takeRandom(basin.live, n, ctx.rng);
    if (n) bump(player, 'dead', n);
    return n;
  };
  for (const effect of state.effects) {
    if (effect.k !== 'death') continue;
    let sum = 0;
    for (const p of state.players) for (const b of p.basins) {
      if (!targets(effect.on, { species: b.species, quality: b.quality, level: 0 })) continue;
      const n = kill(p, b, effect.share);
      sum += n;
      if (n) p.notes.push({ icon: state.event?.icon ?? '🌪️', text: `L’événement du JT emporte ${count(n, b.species)}.`, bad: true });
    }
    facts.push({ icon: state.event?.icon ?? '🌪️', text: sum ? `L’événement du JT a frappé : ${animals(sum)} en moins dans la baie.` : 'L’événement du JT a frappé dans le vide. Bien joué.' });
  }
  const called = new Set(state.effects.filter((e) => e.k === 'control').flatMap((e) => playersHit(state, e.on).map((p) => p.id)));
  for (const p of state.players) {
    for (const b of p.basins) {
      if (ctx.rng() < CONFIG.quality[b.quality].disease) {
        const n = kill(p, b, CONFIG.diseaseDeath);
        if (!n) continue;
        p.notes.push({ icon: '🤒', text: `Petite épidémie : ${count(n, b.species)} en moins.`, bad: true });
        facts.push({ icon: '🤒', player: p.id, text: `Rhume des bassins : ${count(n, b.species)} en moins${b.quality === 'bio' ? '. Le bio a la santé fragile' : ''}.` });
      }
    }
    const toxic = p.basins.filter((b) => b.quality === 'toxique');
    if (toxic.length && (called.has(p.id) || ctx.rng() < CONFIG.sanitary.chance)) {
      const n = toxic.reduce((sum, b) => sum + kill(p, b, CONFIG.sanitary.death), 0);
      const paid = pay(p, CONFIG.sanitary.fine);
      bump(p, 'fines', paid);
      p.notes.push({ icon: '🥽', text: `Contrôle sanitaire de ton eau toxique : ${n ? `${animals(n)} en moins, et ` : ''}une amende.`, delta: -paid, bad: true });
      raids.push({ player: p, seized: n, paid });
    } else if (called.has(p.id)) facts.push({ icon: '✅', player: p.id, text: 'Contrôle sanitaire : rien à signaler. L’inspecteur est presque déçu.' });
  }
  if (raids.length === 1) {
    const [{ player, seized, paid }] = raids;
    facts.unshift({ icon: '🥽', player: player.id, text: `Contrôle sanitaire : l’eau toxique éclairait la rue. ${seized ? `${animals(seized)} en moins, ` : ''}${paid} € d’amende.` });
  } else if (raids.length) {
    const names = raids.map((r) => r.player.name);
    facts.unshift({ icon: '🥽', text: `Contrôle sanitaire chez ${names.slice(0, -1).join(', ')} et ${names.at(-1)}. L’eau toxique brillait : jusqu’à ${CONFIG.sanitary.fine} € d’amende chacun.` });
  }
  return facts;
}

export const taxDue = (state: Pick<GameState, 'round' | 'taxRule'>): boolean =>
  state.taxRule.kind !== 'none' && (state.taxRule.kind !== 'normal' || state.round % CONFIG.tax.every === 0);

/** L'impôt ne touche que les ventes du jour : qui ne vend rien ne paie rien, et le même argent n'est jamais taxé deux fois.
 *  Le taux suit le classement que chacun avait sous les yeux en choisissant (order), pas celui d'après les ventes. */
function levyTaxes(state: GameState, market: RevealStep[], order: string[]): RevealStep | null {
  if (!taxDue(state)) return null;
  const earned = new Map<string, number>();
  for (const step of market) if (step.k === 'market') for (const row of step.rows) earned.set(row.id, (earned.get(row.id) ?? 0) + row.revenue);
  if (!earned.size) return null;
  const { kind, president } = state.taxRule;
  const { flat, heavy } = CONFIG.votes.president;
  const rows = order.map((id, i) => {
    const p = playerOf(state, id)!;
    const progressive = CONFIG.tax.max * (1 - i / Math.max(1, order.length - 1)) * (kind === 'heavy' ? heavy : 1);
    const amount = pay(p, (earned.get(id) ?? 0) * (kind === 'flat' ? flat : progressive));
    bump(p, 'taxes', amount);
    if (amount) p.notes.push({ icon: '🏛️', text: 'Impôts sur tes ventes du jour.', delta: -amount });
    return { id, amount };
  });
  const boss = kind === 'flat' ? playerOf(state, president) : undefined;
  if (boss) {
    const cut = Math.round(rows.reduce((sum, r) => sum + r.amount, 0) / 2);
    boss.cash += cut;
    boss.notes.push({ icon: '🎩', text: 'Tes « frais » de présidence.', delta: cut });
  }
  return { k: 'tax', title: kind === 'heavy' ? 'Les riches paient plus' : kind === 'flat' ? `10 % des ventes${boss ? `, et la moitié pour ${boss.name}` : ''}` : 'Impôts sur les ventes du jour', rows };
}

export const speciesInPlay = (state: GameState) => [...new Set(state.players.flatMap((p) => [...p.basins.map((b) => b.species), ...p.fridge.map((l) => l.species)]))];
