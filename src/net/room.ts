// Arbitre exécuté sur le téléphone de l'hôte. Il ne connaît que des connexions désignées par un
// identifiant et une fonction send(conn, message) : on peut donc le tester sans réseau.
import { botMove, STYLES, type Style } from '../bots/bot';
import { BOT_NAMES } from '../content/avatars';
import * as engine from '../engine';
import type { Ctx, GameState } from '../engine/types';
import type { FromHost, ToHost } from './messages';

type Send = (conn: string, message: FromHost) => void;
interface Options { send?: Send; onChange?: () => void; now?: () => number; rng?: () => number; newToken: () => string; recentEvents?: () => string[] }
export interface Snapshot { state: GameState; tokens: Record<string, string> }

const BOT_DELAY: Partial<Record<GameState['phase'], [number, number]>> = {
  setup: [1500, 4000], plea: [500, 1000], vote: [2500, 7000], decree: [2500, 4000], voteResult: [500, 1500], jt: [500, 1500], manage: [4000, 14000], recap: [500, 1500],
};
const BOT_STYLES = ['equilibre', 'bio', 'crapule', 'toxique', 'normal'];

const MAX_SCREENS = 4;
const MAX_FAILURES = 4; // une seconde de pannes de suite : l'étape est abandonnée

export class Room {
  state: GameState;
  tokens: Record<string, string>; // jeton secret -> id du joueur
  #seats = new Map<string, string>(); // connexion -> id du joueur
  #screens = new Set<string>(); // connexions des télés : elles reçoivent la vue commune et ne peuvent rien demander
  #botAt = new Map<string, number>();
  #botStep = '';
  #failures = 0;
  #send: Send; #onChange: () => void; #now: () => number; #rng: () => number; #newToken: () => string; #recent: () => string[];

  constructor(options: Options, snapshot?: Snapshot) {
    this.state = snapshot?.state ?? engine.createGame();
    this.tokens = snapshot?.tokens ?? {};
    this.#send = options.send ?? (() => {});
    this.#onChange = options.onChange ?? (() => {});
    this.#now = options.now ?? Date.now;
    this.#rng = options.rng ?? Math.random;
    this.#newToken = options.newToken;
    this.#recent = options.recentEvents ?? (() => []);
    if (snapshot) {
      // Reprise après rechargement chez l'hôte : en pause, le temps que chacun revienne.
      const players = this.state.players.map((p) => ({ ...p, connected: p.bot }));
      this.state = engine.pause({ ...this.state, players }, { ...this.#ctx, now: Math.min(this.#now(), this.state.deadline ?? 0) });
    }
  }
  snapshot(): Snapshot { return { state: this.state, tokens: this.tokens }; }
  get #ctx(): Ctx { return { now: this.#now(), rng: this.#rng }; }

  receive(conn: string, raw: unknown): void {
    const message = (typeof raw === 'object' && raw ? raw : {}) as ToHost;
    try {
      const id = this.#seats.get(conn);
      if (message.t === 'watch') this.#watch(conn);
      else if (this.#screens.has(conn)) return;
      else if (message.t === 'join') this.#join(conn, message);
      else if (id) this.#act(id, message);
    } catch (error) {
      const expected = error instanceof engine.GameError;
      if (!expected) console.error('Message non traité', error);
      this.#send(conn, { t: this.#seats.has(conn) ? 'error' : 'refused', message: expected ? error.message : 'Petit couac. Réessaie !' });
    }
  }

  #watch(conn: string): void {
    if (this.#seats.has(conn) || this.#screens.has(conn)) return;
    if (this.#screens.size >= MAX_SCREENS) throw new engine.GameError('Il y a déjà assez de télés à cette table.');
    this.#screens.add(conn);
    this.#send(conn, { t: 'board', view: engine.boardFor(this.state, this.#now()) });
    for (const [seat, id] of this.#seats) if (id === this.state.hostId) this.#send(seat, { t: 'note', message: 'La télé est branchée !' });
  }

  #join(conn: string, { name, avatar, token }: Extract<ToHost, { t: 'join' }>): void {
    if (this.#seats.has(conn)) return;
    let player = typeof token === 'string' && Object.hasOwn(this.tokens, token) ? engine.playerOf(this.state, this.tokens[token]) : undefined;
    const byToken = Boolean(player);
    let takenByName = false;
    if (!player) {
      // Même pseudo, hors ligne : c'est un joueur qui revient, par exemple depuis un autre navigateur.
      const existing = engine.findByName(this.state, name);
      if (existing && !existing.connected && !existing.bot && existing.id !== this.state.hostId) { player = existing; takenByName = true; }
      else if (existing?.connected && !existing.bot && existing.id !== this.state.hostId) throw new engine.GameError(`Le pseudo ${existing.name} est déjà pris à cette table. Si c’est toi, réessaie dans dix secondes.`);
      else {
        this.state = engine.addPlayer(this.state, { name, avatar });
        player = this.state.players[this.state.players.length - 1];
      }
    }
    const { id } = player;
    // Reprise par pseudo : nouveau jeton. Celui du propriétaire reste valable, et dès qu'il revient, les autres tombent.
    const mine = byToken ? (token as string) : this.#newToken();
    const others = Object.entries(this.tokens).filter(([, seat]) => !byToken || seat !== id);
    this.tokens = { ...Object.fromEntries(others), [mine]: id };
    for (const [other, seat] of this.#seats) if (seat === id) { this.#seats.delete(other); this.#send(other, { t: 'replaced' }); }
    this.#seats.set(conn, id);
    this.#send(conn, { t: 'welcome', token: mine });
    this.#commit(engine.setConnected(this.state, id, true));
    // Autour d'une table, l'annoncer suffit à démasquer quelqu'un qui prendrait la place d'un autre.
    if (takenByName) for (const other of this.#seats.keys()) if (other !== conn) this.#send(other, { t: 'note', message: `${player.name} revient depuis un autre écran.` });
  }

  #act(id: string, message: ToHost): void {
    const { state } = this;
    const ctx = this.#ctx;
    const settled = (next: GameState) => this.#commit(engine.settle(next, ctx));
    switch (message.t) {
      case 'avatar': return this.#commit(engine.pickAvatar(state, id, message.avatar));
      case 'water': return settled(engine.chooseWater(state, id, message.quality));
      case 'ready': return settled(engine.markReady(state, id));
      case 'announce': return settled(engine.announce(state, id, message.species));
      case 'plan': return settled(engine.setPlan(state, id, message.plan));
      case 'vote': return settled(engine.castVote(state, id, message.option));
      case 'decree': return this.#commit(engine.signDecree(state, id, message.choice, ctx));
      case 'aid': return this.#commit(engine.fileAid(state, id, message.onTime === true));
      case 'investigate': return this.#commit(engine.investigate(state, id, message.caseId));
      case 'leave': return this.#leave(id);
      default: return this.#actAsHost(id, message, ctx);
    }
  }

  #actAsHost(id: string, message: ToHost, ctx: Ctx): void {
    const { state } = this;
    if (id !== state.hostId) throw new engine.GameError('Seul l’hôte peut faire ça.');
    switch (message.t) {
      case 'settings': return this.#commit(engine.setSettings(state, message));
      case 'start': return this.#commit(engine.startGame(state, ctx, this.#recent()));
      // step évite qu'un double appui saute deux étapes.
      case 'skip': return message.step === stepOf(state) ? this.#commit(engine.advance(engine.resume(state, ctx), ctx)) : undefined;
      case 'pause': return this.#commit(engine.pause(state, ctx));
      case 'resume': return this.#commit(engine.settle(engine.resume(state, ctx), ctx));
      case 'replay': return this.#commit(engine.backToLobby(state));
      case 'bot': return this.#addBot();
      case 'kick': return this.#kick(message.id);
      default: throw new engine.GameError('Action inconnue.');
    }
  }

  #addBot(): void {
    const name = BOT_NAMES.find((n) => !this.state.players.some((p) => p.name === n));
    if (!name) throw new engine.GameError('Plus aucun robot en stock.');
    this.#commit(engine.addPlayer(this.state, { name, bot: true }));
  }

  #kick(id: string): void {
    if (id === this.state.hostId) throw new engine.GameError('L’hôte ne peut pas s’éjecter.');
    if (this.state.phase !== 'lobby') throw new engine.GameError('Impossible en pleine partie.');
    this.#forget(id, { t: 'kicked' });
    this.#commit(engine.removePlayer(this.state, id));
  }

  #leave(id: string): void {
    if (id === this.state.hostId) return; // l'hôte ferme la table avec close()
    const lobby = this.state.phase === 'lobby';
    if (lobby) this.#forget(id);
    else for (const [conn, seat] of this.#seats) if (seat === id) this.#seats.delete(conn);
    this.#commit(lobby ? engine.removePlayer(this.state, id) : engine.settle(engine.markLeft(this.state, id), this.#ctx));
  }

  #forget(id: string, farewell?: FromHost): void {
    for (const [conn, seat] of this.#seats) {
      if (seat !== id) continue;
      this.#seats.delete(conn);
      if (farewell) this.#send(conn, farewell);
    }
    this.tokens = Object.fromEntries(Object.entries(this.tokens).filter(([, seat]) => seat !== id));
  }

  disconnected(conn: string): void {
    if (this.#screens.delete(conn)) return; // une télé débranchée ne retarde personne
    const id = this.#seats.get(conn);
    if (!id) return;
    this.#seats.delete(conn);
    this.#commit(engine.settle(engine.setConnected(this.state, id, false, this.#now()), this.#ctx));
  }

  /** À appeler plusieurs fois par seconde : chronos et robots. */
  tick(): void {
    try {
      const next = engine.tick(engine.settle(this.state, this.#ctx), this.#ctx); // settle : un absent n'est plus attendu
      if (next !== this.state) this.#commit(next);
      this.#failures = 0;
    } catch (error) { this.#recover(error); return; }
    try { this.#runBots(); } catch (error) { console.error('Robot en panne', error); } // son tour sera joué par défaut à la fin du chrono
  }

  /** Une étape plante : on retente avec un autre tirage, puis on passe à la suite plutôt que de figer la table. */
  #recover(error: unknown): void {
    console.error('Étape en panne', error);
    this.#failures += 1;
    if (this.#failures < MAX_FAILURES) return;
    this.#failures = 0;
    this.#commit(engine.rescue(this.state, this.#ctx));
    for (const conn of this.#seats.keys()) this.#send(conn, { t: 'note', message: 'Petit couac : on passe à la suite. Rien n’est perdu !' });
  }

  #runBots(): void {
    const range = BOT_DELAY[this.state.phase];
    if (this.state.paused !== null || !range) return;
    const now = this.#now();
    const idle = this.state.players.filter((p) => p.bot && !engine.hasAnswered(this.state, p.id));
    if (this.#botStep !== stepOf(this.state)) {
      this.#botStep = stepOf(this.state);
      this.#botAt = new Map(this.state.players.filter((p) => p.bot).map((b) => [b.id, now + range[0] + this.#rng() * (range[1] - range[0])]));
    }
    const due = idle.find((b) => now >= (this.#botAt.get(b.id) ?? 0)); // un seul à la fois : l'étape peut changer
    if (!due) return;
    const style: Style = STYLES[BOT_STYLES[Number(due.id.slice(1)) % BOT_STYLES.length]];
    const move = botMove(engine.viewFor(this.state, due.id, now), this.#rng, style);
    this.#botAt.set(due.id, now + 1000); // refus ou panne : il laisse passer les autres et réessaie
    if (move) this.#act(due.id, move as unknown as ToHost);
  }

  close(): void {
    for (const conn of [...this.#seats.keys(), ...this.#screens]) this.#send(conn, { t: 'closed' });
    this.#seats.clear(); this.#screens.clear();
  }

  #commit(state: GameState): void {
    this.state = state;
    const now = this.#now();
    for (const [conn, id] of this.#seats) this.#send(conn, { t: 'view', view: engine.viewFor(state, id, now) });
    if (this.#screens.size) { const view = engine.boardFor(state, now); for (const conn of this.#screens) this.#send(conn, { t: 'board', view }); }
    this.#onChange();
  }
}

export const stepOf = ({ phase, round, step }: Pick<GameState, 'phase' | 'round' | 'step'>): string => `${phase}-${round}-${step}`;
