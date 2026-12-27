// Les trois votes de la partie.
import { CONFIG } from '../config';
import { describe, SPECIES_LABEL, TRICKS } from '../content/labels';
import { LAW_FATES, MYSTERY, MYSTERY_LAW, MYSTERY_NEWS, NEWS_FATES } from '../content/duels';
import { ABSURD_CHARGES, DECREES, LAWS } from '../content/votes';
import { bump, pay, pick, playerOf, settleMoney, shuffle } from './core';
import { drawHeadlines, drawLaws } from './duels';
import { speciesInPlay } from './resolve';
import type { Ctx, GameState, Player, Vote, VoteKind, VoteOption, VoteOutcome } from './types';

const ORDER: VoteKind[] = ['urssaf', 'referendum', 'president', 'trial', 'jt', 'embargo'];
/** soon : l'annonce faite au JT, avant les choix. */
export const VOTE_TITLES: Record<VoteKind, { icon: string; title: string; ask: string; soon: string }> = {
  urssaf: { icon: '🧮', title: 'Contrôle surprise', ask: 'Chez qui envoyer l’URSSAF ? Eau toxique ou coup bas réussi : amende. Sinon, cadeau d’excuse.', soon: 'Contrôle surprise : la table enverra l’URSSAF chez quelqu’un.' },
  referendum: { icon: '📜', title: 'Référendum', ask: 'Quelle loi pour la manche en cours ?', soon: 'Référendum : une loi tombera sur la manche en cours.' },
  president: { icon: '🎩', title: 'Présidence du syndicat', ask: 'Qui choisira l’impôt de ce soir ? Aucun, jusqu’à 50 % pour les premiers, ou 10 % pour tous avec sa part au passage.', soon: 'Élection : le président décidera des impôts de ce soir.' },
  trial: { icon: '⚖️', title: 'Procès', ask: 'Coupable ou innocent ?', soon: 'Procès : quelqu’un passera à la barre.' },
  jt: { icon: '📺', title: 'Flash spécial', ask: 'Quelle nouvelle de dernière minute ?', soon: 'Flash spécial : la table choisira une nouvelle de dernière minute.' },
  embargo: { icon: '🚫', title: 'Embargo', ask: 'Quelle espèce interdire ? Ses ventes de ce soir seront annulées.', soon: 'Embargo : une espèce sera interdite, et ses ventes de ce soir annulées.' },
};

/** Trois votes différents par partie. Le premier ou le deuxième propose toujours un choix mystère.
 *  L'embargo attend qu'il y ait plusieurs espèces, le procès qu'il y ait des suspects. */
export function planVotes(ctx: Ctx, n: number): VoteKind[] {
  const [mystery, other] = shuffle<VoteKind>(['referendum', 'jt'], ctx.rng);
  const [next, ...rest] = shuffle<VoteKind>([other, 'urssaf', 'president', 'embargo', 'trial'], ctx.rng);
  const early = next !== 'embargo' && next !== 'trial' && ctx.rng() < 0.5;
  return (early ? [next, mystery, ...rest] : [mystery, next, ...rest]).slice(0, n);
}

const asOptions = (players: Player[]): VoteOption[] => players.map((p) => ({ id: p.id, label: p.name, player: p.id }));

/** Le prochain vote de la partie. Pas d'embargo le dernier soir : l'invendu ne vaut rien, ce serait une élimination. */
export function pickVote(state: GameState): VoteKind {
  const kind = state.voteKinds.shift()!;
  if (kind !== 'embargo' || (speciesInPlay(state).length >= 2 && state.round < state.rounds)) return kind;
  return ORDER.find((k) => k !== 'embargo' && k !== 'trial' && !state.voteKinds.includes(k)) ?? 'president';
}

/** Ouvert après les choix secrets : ce qui est voté s'applique à la manche en cours. */
export function openVote(state: GameState, ctx: Ctx, kind: VoteKind): Vote {
  const vote: Vote = { kind, options: [], ballots: {}, outcome: null };
  switch (kind) {
    case 'urssaf': case 'president': return { ...vote, options: asOptions(state.players) };
    case 'referendum': {
      const { ask, options } = drawLaws(state, ctx);
      return { ...vote, ask, options: [...options.map(({ id, label, sub, icon }) => ({ id, label, sub, icon })), MYSTERY_LAW] };
    }
    case 'jt': {
      const { ask, options } = drawHeadlines(state, ctx);
      return { ...vote, ask, events: options, options: [...options.map((e, i) => ({ id: String(i), label: e.title, sub: e.effects.map(describe).join('. '), icon: e.icon })), MYSTERY_NEWS] };
    }
    case 'embargo': return { ...vote, options: speciesInPlay(state).map((s) => ({ id: s, label: `Les ${SPECIES_LABEL[s].many}`, icon: SPECIES_LABEL[s].icon })) };
    case 'trial': return openTrial(state, vote, ctx);
  }
}

function openTrial(state: GameState, vote: Vote, ctx: Ctx): Vote {
  const options: VoteOption[] = [{ id: 'guilty', label: 'Coupable', icon: '👎' }, { id: 'innocent', label: 'Innocent', icon: '👍' }];
  const cold = state.cases.filter((c) => !c.solved && c.ok && c.trick !== 'fraude');
  const here = state.players.filter((p) => p.connected && !p.bot);
  if (!cold.length) return { ...vote, options, accused: pick(here.length ? here : state.players, ctx.rng).id, charge: `d’${pick(ABSURD_CHARGES, ctx.rng)}` };
  const file = pick(cold, ctx.rng);
  // Une fois sur deux, la police tient la bonne personne.
  const others = state.players.filter((p) => p.id !== file.victim && p.id !== file.culprit);
  const accused = ctx.rng() < 0.5 || !others.length ? file.culprit : pick(others, ctx.rng).id;
  const { name } = TRICKS[file.trick];
  return { ...vote, options, accused, caseId: file.id, charge: `du coup « ${name} » contre ${playerOf(state, file.victim)!.name}, à la manche ${file.round}` };
}

/** Tiré à la clôture du vote : tant qu'on vote, personne ne peut le connaître, pas même l'hôte. */
const fateOf = <T>({ good, bad }: { good: T[]; bad: T[] }, ctx: Ctx) => (ctx.rng() < 0.5 ? { lucky: true, prize: pick(good, ctx.rng) } : { lucky: false, prize: pick(bad, ctx.rng) });

export function closeVote(state: GameState, ctx: Ctx): void {
  const vote = state.vote!;
  const tally: Record<string, number> = {};
  for (const choice of Object.values(vote.ballots)) tally[choice] = (tally[choice] ?? 0) + 1;
  const best = Math.max(0, ...Object.values(tally));
  const leaders = best ? Object.keys(tally).filter((id) => tally[id] === best) : [];
  const winner = leaders.length ? pick(leaders, ctx.rng) : null;
  const tie = leaders.length > 1 ? ' Égalité parfaite : on a tiré à la crevette courte.' : '';
  const done = (outcome: Omit<VoteOutcome, 'tally' | 'winner'>) => { vote.outcome = { ...outcome, text: outcome.text + tie, winner, tally }; };

  switch (vote.kind) {
    case 'urssaf': return done(inspect(state, winner));
    case 'referendum': {
      if (winner === MYSTERY) {
        const { lucky, prize } = fateOf(LAW_FATES, ctx);
        state.effects.push(...prize.effects); settleMoney(state, prize.effects);
        return done({ icon: prize.icon, title: lucky ? 'Article illisible, mais génial !' : 'Il fallait lire l’article !', text: `« ${prize.label} » : ${prize.sub.charAt(0).toLowerCase()}${prize.sub.slice(1)}.`, mood: lucky ? 'good' : 'bad' });
      }
      const law = LAWS.find((l) => l.id === (winner ?? vote.options[0].id))!;
      state.effects.push(...law.effects); settleMoney(state, law.effects);
      return done({ icon: law.icon, title: 'La loi est votée', text: `« ${law.label} » : ${law.sub}.`, mood: 'neutral' });
    }
    case 'jt': {
      if (!winner) return done({ icon: '📺', title: 'Pas de flash', text: 'Personne n’a voté. Le présentateur est reparti se recoiffer.', mood: 'neutral' });
      const fate = winner === MYSTERY ? fateOf(NEWS_FATES, ctx) : null;
      const flash = fate ? fate.prize : vote.events![Number(winner)];
      // La nouvelle tombe sur la manche en cours, choix déjà faits.
      state.effects.push(...flash.effects); settleMoney(state, flash.effects);
      state.usedEvents = [...state.usedEvents, flash.id];
      const rules = flash.effects.map(describe).join('. ');
      return done({ icon: flash.icon, title: fate ? (fate.lucky ? 'Enveloppe : miracle !' : 'Enveloppe : catastrophe !') : 'Flash spécial !', text: `« ${flash.title} ». ${rules}.`, mood: fate ? (fate.lucky ? 'good' : 'bad') : 'neutral' });
    }
    case 'embargo': {
      if (!winner) return done({ icon: '🚫', title: 'Pas d’embargo', text: 'Personne n’a voté. Les douaniers rentrent dîner.', mood: 'neutral' });
      const species = winner as keyof typeof SPECIES_LABEL;
      state.effects.push({ k: 'ban', on: { species } });
      return done({ icon: '🚫', title: 'Embargo !', text: `Les ${SPECIES_LABEL[species].many} sont interdit${SPECIES_LABEL[species].fem ? 'e' : ''}s à la vente ce soir. Les ventes prévues sont annulées : la marchandise reste chez son propriétaire.`, mood: 'bad' });
    }
    case 'president': {
      const boss = playerOf(state, winner);
      if (!boss) return done({ icon: '🎩', title: 'Fauteuil vide', text: 'Personne n’a voté. Le syndicat est dirigé par une plante verte.', mood: 'neutral' });
      const { salary } = CONFIG.votes.president;
      vote.president = boss.id; boss.cash += salary; bump(boss, 'elected');
      return done({ icon: '🎩', title: 'Victoire au syndicat', player: boss.id, text: `${boss.name} prend la présidence, ${salary} € et un très grand chapeau.`, mood: 'good' });
    }
    case 'trial': return done(judge(state, tally));
  }
}

function inspect(state: GameState, id: string | null): Omit<VoteOutcome, 'tally' | 'winner'> {
  const player = playerOf(state, id);
  if (!player) return { icon: '🧮', title: 'Visite annulée', text: 'Personne n’a voté. L’inspecteur a fait des mots croisés.', mood: 'neutral' };
  const { fine, minFine, sorry } = CONFIG.votes.urssaf;
  const toxic = player.basins.some((b) => b.quality === 'toxique');
  const shady = state.cases.some((c) => c.culprit === player.id && c.trick !== 'fraude' && c.ok);
  if (toxic || shady) {
    const paid = pay(player, Math.max(minFine, player.cash * fine));
    bump(player, 'fines', paid);
    return { icon: '🧮', title: 'La pince dans le sac !', player: player.id, text: `On a trouvé ${toxic ? 'de l’eau qui brille' : 'du matériel de coup bas dans un placard'}. ${player.name} paie ${paid} €.`, mood: 'bad' };
  }
  player.cash += sorry;
  return { icon: '💐', title: 'Tout est en règle', player: player.id, text: `Rien à reprocher à ${player.name}. L’URSSAF s’excuse et verse ${sorry} €.`, mood: 'good' };
}

function judge(state: GameState, tally: Record<string, number>): Omit<VoteOutcome, 'tally' | 'winner'> {
  const vote = state.vote!;
  const accused = playerOf(state, vote.accused)!;
  const { fine, wrong, absurdFine, absurdGift } = CONFIG.votes.trial;
  const guilty = (tally.guilty ?? 0) > (tally.innocent ?? 0); // le doute profite à l'accusé
  const file = state.cases.find((c) => c.id === vote.caseId);
  const base = { player: accused.id };
  if (!file) {
    if (guilty) { const paid = pay(accused, absurdFine); return { ...base, icon: '👎', title: 'Coupable !', text: `C’était grave. ${accused.name} paie ${paid} € et présente ses excuses au public.`, mood: 'bad' }; }
    accused.cash += absurdGift;
    return { ...base, icon: '👍', title: 'Acquittement !', text: `La salle se lève. ${accused.name} reçoit ${absurdGift} € et une plante.`, mood: 'good' };
  }
  if (!guilty) return { ...base, icon: '👍', title: 'Acquittement !', text: `${accused.name} repart libre. La vérité, elle, reste au fond du bassin.`, mood: 'good' };
  if (file.culprit === accused.id) {
    file.solved = true;
    const paid = pay(accused, fine);
    playerOf(state, file.victim)!.cash += paid;
    bump(accused, 'convicted');
    return { ...base, icon: '👎', title: 'Coupable, et c’était vrai !', text: `${accused.name} verse ${paid} € à ${playerOf(state, file.victim)!.name}. La justice triomphe, pour une fois.`, mood: 'bad' };
  }
  const voters = state.players.filter((p) => vote.ballots[p.id] === 'guilty' && p !== accused);
  const sum = voters.reduce((n, p) => n + pay(p, wrong), 0);
  accused.cash += sum;
  bump(accused, 'wronged');
  return { ...base, icon: '😇', title: 'Erreur judiciaire !', text: `Ce n’était pas ${accused.name} ! Les accusateurs lui versent ${sum} € en tout.`, mood: 'good' };
}

export function decree(state: GameState, id: string): void {
  const choice = DECREES.find((d) => d.id === id) ?? DECREES[0];
  const boss = playerOf(state, state.vote!.president)!;
  state.taxRule = { kind: choice.id, president: boss.id };
  state.vote!.outcome = { ...state.vote!.outcome!, icon: choice.icon, title: `Décret : ${choice.label.toLowerCase()}`, text: `${boss.name} a signé avec un feutre doré. ${choice.sub.replace('t’adore', 'l’adore').replace('pour toi', 'pour sa poche')}.` };
}
