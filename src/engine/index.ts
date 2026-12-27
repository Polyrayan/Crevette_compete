// Déroulement de la partie. Toutes les fonctions exportées sont pures : elles copient l'état avant d'y toucher.
import { AVATARS } from '../content/avatars';
import { CONFIG } from '../config';
import { COLORS, QUALITIES, total } from '../content/labels';
import { FORMS } from '../content/votes';
import { readAction, applyAction, project } from './actions';
import { pantryOf, bump, byWealth, GameError, isSpecies, newborns, playerOf, refuse, settleMoney, setClock, shuffle, stockValue, stockWorth, wealth } from './core';
import { drawEvent, drawOrder, hintFor, useEvent } from './news';
import { resolveRound, taxDue } from './resolve';
import { closeVote, decree, openVote, pickVote, planVotes } from './voting';
import { giveTrophies } from './finale';
import type { BoardView, Ctx, GameEvent, GameState, Player, Quality, Species, View } from './types';

export { GameError, playerOf, project, wealth, stockValue };
export type * from './types';

const edit = (state: GameState, change: (draft: GameState) => void): GameState => {
  const draft = structuredClone(state);
  change(draft);
  return draft;
};

// --- Salon -------------------------------------------------------------------

export const createGame = (): GameState => ({
  phase: 'lobby', round: 0, rounds: 8, pace: 'normal', hostId: null, nextId: 1, players: [],
  event: null, nextEvent: null, nextOrder: null, usedEvents: [], recentEvents: [], colorQueue: [], effects: [], taxRule: { kind: 'normal' },
  voteKinds: [], voteSoon: null, vote: null, plans: {}, ready: [], cases: [], steps: [], step: 0, final: null, deadline: null, duration: null, paused: null, grace: null, salt: 0, told: {}, crier: null, pledge: null, underdogs: [],
});

export function cleanName(raw: unknown): string {
  const name = (typeof raw === 'string' ? raw : '').replace(/[\p{C}<>]/gu, '').replace(/\s+/g, ' ').trim();
  return [...name].slice(0, CONFIG.players.maxName).join('').trim();
}
const same = (a: string, b: string) => a.localeCompare(b, 'fr', { sensitivity: 'base' }) === 0;
export const findByName = (state: GameState, name: unknown): Player | undefined => state.players.find((p) => same(p.name, cleanName(name)));

const freshStart = (): Pick<Player, 'cash' | 'basins' | 'fridge' | 'stats' | 'notes' | 'intel' | 'aid' | 'badReviews'> =>
  ({ cash: CONFIG.start.cash, basins: [], fridge: [], stats: {}, notes: [], intel: null, aid: null, badReviews: undefined });

export function addPlayer(state: GameState, { name, avatar, bot = false }: { name: unknown; avatar?: unknown; bot?: boolean }): GameState {
  if (state.phase !== 'lobby') refuse('La partie a déjà commencé. Attends la prochaine !');
  if (state.players.length >= CONFIG.players.max) refuse('La table est complète : 12 joueurs maximum.');
  const clean = bot ? String(name) : cleanName(name);
  if (!clean) refuse('Il faut un pseudo pour jouer.');
  if (state.players.some((p) => same(p.name, clean))) refuse('Ce pseudo est déjà pris à cette table.');
  const taken = state.players.map((p) => p.avatar);
  const free = AVATARS.filter((a) => !taken.includes(a.id));
  const look = free.find((a) => a.id === avatar) ?? free[0];
  return edit(state, (s) => {
    const id = `p${s.nextId}`;
    s.nextId += 1; s.hostId ??= id;
    s.players.push({ id, name: clean, avatar: look.id, bot, connected: true, left: false, ...freshStart() });
  });
}
export const removePlayer = (state: GameState, id: string): GameState => edit(state, (s) => { s.players = s.players.filter((p) => p.id !== id); });
export const setConnected = (state: GameState, id: string, connected: boolean, now = 0): GameState =>
  edit(state, (s) => {
    const p = playerOf(s, id);
    if (!p) return;
    p.connected = connected;
    p.awaitedUntil = connected ? undefined : now + CONFIG.timers.comeback * 1000;
    if (connected) p.left = false;
  });
export const markLeft = (state: GameState, id: string): GameState => edit(state, (s) => { Object.assign(playerOf(s, id)!, { connected: false, left: true, awaitedUntil: undefined }); });

export function pickAvatar(state: GameState, id: string, avatar: unknown): GameState {
  if (state.phase !== 'lobby') refuse('Trop tard pour changer de tête.');
  if (!AVATARS.some((a) => a.id === avatar)) refuse('Crevette inconnue.');
  if (state.players.some((p) => p.avatar === avatar && p.id !== id)) refuse('Cette crevette est déjà prise.');
  return edit(state, (s) => { playerOf(s, id)!.avatar = avatar as string; });
}
export function setSettings(state: GameState, { rounds = state.rounds, pace = state.pace }: { rounds?: unknown; pace?: unknown }): GameState {
  if (state.phase !== 'lobby') refuse('La partie a déjà commencé.');
  if (!(CONFIG.game.rounds as readonly unknown[]).includes(rounds) || (pace !== 'normal' && pace !== 'cool')) refuse('Réglage inconnu.');
  return { ...state, rounds: rounds as number, pace: pace as GameState['pace'] };
}

export function startGame(state: GameState, ctx: Ctx, recentEvents: string[] = []): GameState {
  if (state.phase !== 'lobby') refuse('La partie a déjà commencé.');
  if (state.players.length < CONFIG.players.min) refuse('Il faut au moins 4 joueurs. Ajoute des robots !');
  return edit({ ...createGame(), rounds: state.rounds, pace: state.pace, hostId: state.hostId, nextId: state.nextId, players: state.players, recentEvents }, (s) => {
    for (const p of s.players) {
      Object.assign(p, freshStart());
      p.basins = [{ species: 'crevette', quality: 'normal', capacity: CONFIG.start.capacity, live: newborns('crevette', CONFIG.start.shrimps, ctx.rng) }];
    }
    s.colorQueue = shuffle(COLORS, ctx.rng);
    s.voteKinds = planVotes(ctx, CONFIG.game.voteRounds.length);
    s.salt = Math.floor(ctx.rng() * 1000);
    s.phase = 'setup';
    setClock(s, CONFIG.timers.setup, ctx);
  });
}

export function backToLobby(state: GameState): GameState {
  const players = state.players.filter((p) => !p.left).map((p) => ({ ...p, ...freshStart() }));
  return { ...createGame(), rounds: state.rounds, pace: state.pace, hostId: state.hostId, nextId: state.nextId, players };
}

// --- Enchaînement des étapes -------------------------------------------------

function goTo(s: GameState, phase: GameState['phase'], seconds: number, ctx: Ctx): void {
  s.phase = phase;
  setClock(s, seconds, ctx);
}
/** Plus il y a de lignes à lire, plus la carte reste. */
function revealSeconds({ steps, step }: GameState): number {
  const card = steps[step];
  const { reveal, perSale, perFact } = CONFIG.timers;
  return reveal + (card.k === 'market' || card.k === 'tax' ? card.rows.length * perSale : card.k === 'facts' ? card.items.length * perFact : 0);
}
const { timers } = CONFIG;

function openRound(s: GameState, ctx: Ctx): void {
  s.round += 1;
  s.crier = crierOf(s);
  Object.assign(s, { effects: [], taxRule: { kind: 'normal' }, plans: {}, vote: null, voteSoon: null, steps: [], step: 0, pledge: null });
  for (const p of s.players) {
    p.notes = [];
    if (!p.fridge.length && !p.basins.some((b) => total(b.live))) p.basins[0].live = newborns(p.basins[0].species, CONFIG.rescue, ctx.rng);
  }
  openNews(s, ctx);
}
/** Les choix sont faits : on révèle. */
function reveal(s: GameState, ctx: Ctx): void {
  resolveRound(s, ctx);
  goTo(s, 'reveal', revealSeconds(s), ctx);
}

function openNews(s: GameState, ctx: Ctx): void {
  const event = s.nextEvent ?? drawEvent(s, s.round, ctx);
  useEvent(s, event);
  s.nextEvent = s.round < s.rounds ? drawEvent(s, s.round + 1, ctx) : null;
  s.effects.push(...event.effects);
  // Une espèce interdite à la vente ne peut pas être commandée : la commande est annulée.
  const order = s.nextOrder;
  if (order && !s.effects.some((e) => e.k === 'ban' && 'species' in e.on && e.on.species === order)) s.effects.push({ k: 'order', species: order });
  s.nextOrder = s.round < s.rounds ? drawOrder(s, ctx) : null;
  if (s.round >= s.rounds) {
    // Grande finale : tout vaut plus cher (voir finaleFactor), et les moins riches reçoivent un coup de pouce annoncé à tous.
    const ranked = byWealth(s);
    s.underdogs = ranked.slice(Math.ceil(ranked.length / 2)).map((p) => p.id);
  }
  settleMoney(s, s.effects);
  // Trois fois par partie, la table votera après les choix secrets : on l'annonce dès le JT.
  s.voteSoon = (CONFIG.game.voteRounds as readonly number[]).includes(s.round) && s.voteKinds.length ? pickVote(s) : null;
  goTo(s, 'jt', timers.jt, ctx);
}

function openManage(s: GameState, ctx: Ctx): void {
  for (const p of s.players) {
    p.aid = p.cash < CONFIG.aid.below ? Math.floor(ctx.rng() * FORMS.length) : null;
    if (p.aid !== null && (p.bot || !p.connected)) giveAid(p, p.bot);
  }
  goTo(s, 'manage', timers.manage, ctx);
}
function giveAid(p: Player, onTime: boolean): void {
  p.cash += onTime ? CONFIG.aid.full : CONFIG.aid.late;
  p.aid = null;
  bump(p, 'aid');
}

function next(s: GameState, ctx: Ctx): void {
  switch (s.phase) {
    case 'setup': return openRound(s, ctx);
    case 'plea': return goTo(s, 'vote', timers.vote, ctx);
    case 'vote':
      closeVote(s, ctx);
      return s.vote!.president ? goTo(s, 'decree', timers.decree, ctx) : goTo(s, 'voteResult', timers.voteResult, ctx);
    case 'decree':
      decree(s, 'none');
      return goTo(s, 'voteResult', timers.voteResult, ctx);
    case 'voteResult': return reveal(s, ctx);
    case 'jt': return openManage(s, ctx);
    case 'manage':
      for (const p of s.players) if (p.aid !== null) giveAid(p, false);
      if (!s.voteSoon) return reveal(s, ctx);
      // Coup de théâtre : les choix sont verrouillés, le vote peut encore tout changer.
      s.vote = openVote(s, ctx, s.voteSoon);
      s.voteSoon = null;
      return goTo(s, s.vote.kind === 'trial' ? 'plea' : 'vote', s.vote.kind === 'trial' ? timers.plea : timers.vote, ctx);
    case 'reveal':
      if (s.step + 1 < s.steps.length) { s.step += 1; return setClock(s, revealSeconds(s), ctx); }
      return goTo(s, 'recap', timers.recap, ctx);
    case 'recap':
      if (s.round < s.rounds) return openRound(s, ctx);
      for (const p of s.players) if (stockWorth(p)) bump(p, 'hoard', stockWorth(p));
      s.final = giveTrophies(s);
      return void Object.assign(s, { phase: 'end', deadline: null, duration: null, ready: [] });
    default:
  }
}
/** Passe à l'étape suivante : tout le monde a répondu, le temps est écoulé, ou l'hôte le demande. */
export const advance = (state: GameState, ctx: Ctx): GameState => (['lobby', 'end'].includes(state.phase) ? state : edit(state, (s) => next(s, ctx)));
const CALM_SEA: GameEvent = { id: 'couac', icon: '🛟', title: 'Mer calme sur toute la baie', body: 'Rien à signaler. Même les mouettes s’ennuient.', effects: [] };
/** Secours : une étape impossible à calculer ne doit jamais figer la table. On abandonne la manche en cours et on passe à la suite. */
export const rescue = (state: GameState, ctx: Ctx): GameState => edit(state, (s) => {
  const between = s.phase === 'recap' || s.phase === 'setup'; // c'est l'ouverture de la manche suivante qui bloque
  if (between) s.round += 1;
  Object.assign(s, { plans: {}, effects: [], taxRule: { kind: 'normal' }, vote: null, steps: [], step: 0, nextEvent: null, nextOrder: null, event: CALM_SEA, pledge: null, voteSoon: null });
  if (s.round > s.rounds) { s.round = s.rounds; s.final = giveTrophies(s); Object.assign(s, { phase: 'end', deadline: null, duration: null, grace: null, ready: [] }); return; }
  if (between) openManage(s, ctx); else goTo(s, 'recap', timers.recap, ctx);
});
export const tick = (state: GameState, ctx: Ctx): GameState =>
  (state.paused !== null || state.deadline === null || ctx.now < Math.min(state.deadline, state.grace ?? Infinity) ? state : advance(state, ctx));
export const pause = (state: GameState, ctx: Ctx): GameState =>
  (state.deadline === null || state.paused !== null ? state : { ...state, grace: null, paused: Math.max(1000, state.deadline - ctx.now) });
export const resume = (state: GameState, ctx: Ctx): GameState => (state.paused === null ? state : { ...state, deadline: ctx.now + state.paused, paused: null });

export function hasAnswered(state: GameState, id: string): boolean {
  if (state.phase === 'manage') return state.plans[id]?.length === CONFIG.game.actionsPerRound;
  if (state.phase === 'vote') return id in state.vote!.ballots || (state.vote!.kind === 'trial' && state.vote!.accused === id);
  if (state.phase === 'decree') return state.vote!.president !== id;
  if (state.phase === 'plea') return state.vote!.accused !== id || state.ready.includes(id);
  return state.ready.includes(id);
}
const WAITS = ['setup', 'plea', 'vote', 'voteResult', 'jt', 'manage', 'recap'];
/** Avance dès que plus personne ne manque à l'appel. Laisse une petite seconde pour changer d'avis sur un choix. */
export function settle(state: GameState, ctx: Ctx): GameState {
  if (!WAITS.includes(state.phase) || state.paused !== null) return state;
  const awaited = state.players.filter((p) => p.connected || (p.awaitedUntil ?? 0) > ctx.now);
  if (!state.players.some((p) => p.connected && !p.bot) || !awaited.every((p) => hasAnswered(state, p.id))) return state.grace === null ? state : { ...state, grace: null };
  if (state.phase !== 'manage' && state.phase !== 'vote') return advance(state, ctx);
  return state.grace === null ? { ...state, grace: ctx.now + CONFIG.timers.changeMind * 1000 } : state;
}

// --- Actions des joueurs -----------------------------------------------------

export const markReady = (state: GameState, id: string): GameState =>
  (!['jt', 'recap', 'voteResult', 'plea'].includes(state.phase) || state.ready.includes(id) ? state : { ...state, ready: [...state.ready, id] });

/** Le crieur annonce à toute la table ce qu'il vendra ce soir. Il a le droit de mentir : la révélation tranchera. */
export function announce(state: GameState, id: string, species: unknown): GameState {
  if (state.phase !== 'jt' || state.crier !== id) refuse('Ce n’est pas à toi de parler.');
  if (state.pledge) return state;
  if (species !== null && !isSpecies(species)) refuse('Annonce inconnue.');
  return { ...state, pledge: { id, species: species as Species | null }, ready: state.ready.includes(id) ? state.ready : [...state.ready, id] };
}

export function chooseWater(state: GameState, id: string, quality: unknown): GameState {
  if (state.phase !== 'setup') refuse('Les robinets sont déjà ouverts.');
  if (!QUALITIES.includes(quality as Quality)) refuse('Eau inconnue.');
  return edit(state, (s) => { playerOf(s, id)!.basins[0].quality = quality as Quality; if (!s.ready.includes(id)) s.ready.push(id); });
}

/** Un seul choix est accepté aussi : si le temps s'écoule, il sera joué et seul le second sera complété. */
export function setPlan(state: GameState, id: string, plan: unknown): GameState {
  if (state.phase !== 'manage') refuse('Trop tard, la manche est lancée.');
  if (plan === null) return edit(state, (s) => { delete s.plans[id]; });
  if (!Array.isArray(plan) || !plan.length || plan.length > CONFIG.game.actionsPerRound || plan.some((a) => typeof a !== 'object' || !a)) return refuse('Il faut choisir une ou deux actions.');
  const actions = plan.map(readAction);
  const draft = structuredClone(playerOf(state, id)!);
  for (const action of actions) {
    if (action.k === 'trick' && !playerOf(state, action.target)) refuse('Cible inconnue.');
    applyAction(draft, action, { round: state.round, effects: state.effects });
  }
  return edit(state, (s) => { s.plans[id] = actions; });
}

export function castVote(state: GameState, id: string, option: unknown): GameState {
  if (state.phase !== 'vote') refuse('Le vote est terminé.');
  const vote = state.vote!;
  if (!vote.options.some((o) => o.id === option)) refuse('Choix inconnu.');
  if (option === id) refuse('Voter pour soi, c’est très mal vu ici.');
  if (vote.kind === 'trial' && vote.accused === id) refuse('L’accusé ne vote pas à son propre procès.');
  return edit(state, (s) => { s.vote!.ballots[id] = option as string; });
}

export function signDecree(state: GameState, id: string, choice: unknown, ctx: Ctx): GameState {
  if (state.phase !== 'decree' || state.vote!.president !== id) refuse('Ce n’est pas à toi de signer.');
  return edit(state, (s) => { decree(s, typeof choice === 'string' ? choice : 'none'); goTo(s, 'voteResult', timers.voteResult, ctx); });
}

export const fileAid = (state: GameState, id: string, onTime: boolean): GameState =>
  (state.phase !== 'manage' || state.paused !== null || playerOf(state, id)!.aid === null ? state : edit(state, (s) => giveAid(playerOf(s, id)!, onTime)));

export function investigate(state: GameState, id: string, caseId: unknown): GameState {
  const file = state.cases.find((c) => c.id === caseId);
  if (state.phase !== 'recap' || !file || file.round !== state.round || file.victim !== id || file.solved) return refuse('Aucune enquête possible.');
  if (playerOf(state, id)!.cash < CONFIG.investigation) refuse('Le détective ne travaille pas à crédit.');
  return edit(state, (s) => {
    const me = playerOf(s, id)!;
    me.cash -= CONFIG.investigation; bump(me, 'probes');
    me.notes.push({ icon: '🔍', text: 'Le détective a envoyé sa facture.', delta: -CONFIG.investigation });
    s.cases.find((c) => c.id === caseId)!.solved = true;
    s.deadline = Math.max(s.deadline!, s.deadline! + 5000); // le temps de savourer
  });
}

// --- Ce que chaque joueur a le droit de voir ---------------------------------

/** La parole tourne entre les humains présents. Un robot n'a pas de voix. */
function crierOf(state: GameState): string | null {
  const voices = state.players.filter((p) => !p.bot && !p.left && p.connected);
  return voices.length > 1 ? voices[(state.round - 1) % voices.length].id : null;
}

/** La vue commune. id : le joueur qui regarde, qui reconnaît en plus ses propres coups bas. */
function boardView(state: GameState, now: number, id: string | null): BoardView {
  const { phase, vote } = state;
  const over = phase === 'end';
  const shown = phase === 'reveal' ? state.steps.slice(0, state.step + 1) : phase === 'recap' ? state.steps : [];
  const visible = shown.flatMap((x) => (x.k === 'trick' ? [x.caseId] : []));
  return {
    phase, round: state.round, rounds: state.rounds, pace: state.pace, hostId: state.hostId,
    players: state.players.map((p) => ({ id: p.id, name: p.name, avatar: p.avatar, bot: p.bot, connected: p.connected, answered: hasAnswered(state, p.id) })),
    event: ['jt', 'manage', 'reveal', 'recap'].includes(phase) ? state.event : null,
    hint: phase === 'jt' || phase === 'manage' ? (state.event?.hint ?? (state.nextEvent ? hintFor(state.nextEvent, state.salt + state.round) : 'Dernière manche : ce qui n’est pas vendu ce soir est perdu !')) : null,
    effects: state.effects, nextOrder: ['jt', 'manage', 'recap'].includes(phase) ? state.nextOrder ?? null : null, taxRule: state.taxRule, taxDue: taxDue(state),
    vote: vote && ['plea', 'vote', 'decree', 'voteResult'].includes(phase)
      ? { ...vote, ballots: {}, caseId: undefined, events: undefined, outcome: phase === 'voteResult' || phase === 'decree' ? vote.outcome : null } : null,
    steps: shown, step: state.step, stepCount: state.steps.length,
    cases: state.cases.filter((c) => over || (c.round === state.round && visible.includes(c.id)))
      .map(({ culprit, ...c }) => (over || c.solved || (id !== null && culprit === id) ? { ...c, culprit } : c)),
    podium: phase === 'recap' || phase === 'manage' ? byWealth(state).map((p) => p.id) : null,
    final: state.final,
    // Pas pendant les révélations : les frigos ont déjà changé, et cela gâcherait la suite.
    pantry: ['jt', 'manage', 'recap'].includes(phase) ? pantryOf(state.players) : [],
    voteSoon: phase === 'jt' || phase === 'manage' ? state.voteSoon ?? null : null,
    remaining: state.deadline === null ? null : state.paused ?? Math.max(0, state.deadline - now), duration: state.duration, paused: state.paused !== null,
    crier: phase === 'jt' || phase === 'manage' ? state.crier : null,
    pledge: phase === 'jt' || phase === 'manage' ? state.pledge ?? null : null,
    underdogs: phase === 'jt' || phase === 'manage' ? state.underdogs ?? [] : [],
  };
}

/** Pour la télé. Au dernier bilan, le classement reste secret jusqu'au podium. */
export function boardFor(state: GameState, now: number): BoardView {
  const board = boardView(state, now, null);
  return state.phase === 'recap' && state.round >= state.rounds ? { ...board, podium: null } : board;
}

export function viewFor(state: GameState, id: string, now: number): View {
  const me = playerOf(state, id)!;
  return {
    ...boardView(state, now, id), you: id,
    // Pendant les révélations, l'argent et les notes restent cachés pour ne pas gâcher la surprise.
    me: state.phase === 'reveal' ? { ...me, notes: [], intel: null, cash: -1 } : me,
    plan: state.phase === 'manage' ? state.plans[id] ?? null : null,
    myVote: state.phase === 'vote' ? state.vote!.ballots[id] ?? null : null,
  };
}
