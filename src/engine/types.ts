export type Species = 'crevette' | 'moule' | 'huitre' | 'saumon';
export type Quality = 'bio' | 'normal' | 'toxique';
export type Color = 'rose' | 'bleue' | 'noire' | 'doree' | 'albinos';
/** Seules les crevettes ont une couleur ; les autres espèces sont « nature ». */
export type Tint = Color | 'nature';
export type Level = 0 | 1 | 2;
export type Trick = 'poison' | 'espion' | 'vol' | 'avis' | 'sabotage' | 'fraude';
export type Counts = Partial<Record<Tint, number>>;

export interface Basin { species: Species; quality: Quality; capacity: number; live: Counts }
/** Produits cuisinés ou de luxe : ils ne se reproduisent plus et ne prennent plus de place. */
export interface Lot { species: Species; quality: Quality; level: 1 | 2; counts: Counts }

export interface Product { species: Species; quality: Quality; level: Level }
export type Action =
  | { k: 'raise'; species: Species }
  | { k: 'space'; species: Species }
  | { k: 'water'; species: Species; quality: Quality }
  | { k: 'unlock'; species: Species; quality: Quality }
  | ({ k: 'transform' } & Product)
  | ({ k: 'sell'; counts: Counts } & Product)
  | { k: 'trick'; trick: Trick; target: string };

export type Who = 'richest' | 'poorest' | 'all';
export type Target = { species: Species } | { quality: Quality } | { color: Color } | { level: Level } | { who: Who };
export type Effect =
  | { k: 'price'; on: Target; x: number }
  | { k: 'order'; species: Species }
  | { k: 'ban'; on: Target }
  | { k: 'birth'; on: Target; x: number }
  | { k: 'death'; on: Target; share: number }
  | { k: 'tax'; on: Target; amount: number }
  | { k: 'grant'; on: Target; amount: number }
  | { k: 'control'; on: Target }
  | { k: 'sameColors' }
  | { k: 'diversity' }
  | { k: 'trickCost'; x: number }
  | { k: 'noTricks' }
  | { k: 'bigLots'; x: number }
  | { k: 'pearls'; x: number };

export interface GameEvent { id: string; icon: string; title: string; body: string; effects: Effect[]; next?: string; hint?: string }

export type StatKey =
  | 'poison' | 'espion' | 'vol' | 'avis' | 'sabotage' | 'fraudeOk' | 'fraudeKo' | 'victim' | 'toxic' | 'bio' | 'fines' | 'revenue'
  | 'aid' | 'taxes' | 'pearls' | 'transforms' | 'born' | 'dead' | 'solo' | 'crowd' | 'probes' | 'luxury' | 'convicted' | 'wronged' | 'elected' | 'absent' | 'hoard' | 'lies' | 'kept';
export type Stats = Partial<Record<StatKey, number>>;

export interface Note { icon: string; text: string; delta?: number; bad?: boolean }
export interface Intel { target: string; round: number; cash: number; basins: Basin[]; fridge: Lot[]; actions: Action[] }

export interface Player {
  id: string; name: string; avatar: string; bot: boolean; connected: boolean; left: boolean;
  /** Connexion perdue : on l'attend encore jusqu'à cette heure. */
  awaitedUntil?: number;
  cash: number; basins: Basin[]; fridge: Lot[]; stats: Stats; notes: Note[]; intel: Intel | null; aid: number | null;
  /** De faux avis attendent sa prochaine vente. */
  badReviews?: boolean;
}

export type VoteKind = 'urssaf' | 'referendum' | 'president' | 'trial' | 'jt' | 'embargo';
export interface VoteOption { id: string; label: string; sub?: string; icon?: string; player?: string; mystery?: true }
export interface VoteOutcome { title: string; text: string; icon: string; winner: string | null; player?: string; tally: Record<string, number>; mood: 'good' | 'bad' | 'neutral' }
export interface Vote {
  kind: VoteKind; options: VoteOption[]; ballots: Record<string, string>; outcome: VoteOutcome | null;
  accused?: string; charge?: string; caseId?: string; /** Question propre à ce vote, à la place de la question habituelle. */ ask?: string; events?: [GameEvent, GameEvent]; president?: string;
}

/** Coup bas commis. culprit reste secret tant que solved est faux. */
export interface Case { id: string; round: number; trick: Trick; culprit: string; victim: string; solved: boolean; ok: boolean }

export interface MarketRow { id: string; items: { level: Level; qty: number }[]; revenue: number; fakeReviews: boolean; pearls: number }
export type RevealStep =
  | { k: 'market'; species: Species; /** Le niveau le plus raffiné sur l'étal. */ level: Level; factor: number; /** C'était l'espèce de la commande du jour. */ order: boolean; rows: MarketRow[] }
  | { k: 'nosale' }
  /** L'annonce de la manche, confrontée à ce qui a vraiment été vendu. */
  | { k: 'pledge'; player: string; species: Species | null; sold: Species[]; kept: boolean }
  | { k: 'trick'; caseId: string; trick: Trick; victim: string; ok: boolean; text: string }
  | { k: 'facts'; items: { icon: string; text: string; player?: string }[] }
  | { k: 'tax'; title: string; rows: { id: string; amount: number }[] };

/** Annonce publique du crieur : l'espèce qu'il dit vendre ce soir, ou null pour « rien ». Rien ne l'oblige à la tenir. */
export interface Pledge { id: string; species: Species | null }

export type Phase = 'lobby' | 'setup' | 'plea' | 'vote' | 'decree' | 'voteResult' | 'jt' | 'manage' | 'reveal' | 'recap' | 'end';
export interface TaxRule { kind: 'normal' | 'none' | 'heavy' | 'flat'; president?: string }
export interface FinalRow { id: string; rank: number; cash: number; stock: number; total: number; trophy: { icon: string; name: string; why: string } }

export interface GameState {
  phase: Phase; round: number; rounds: number; pace: 'normal' | 'cool'; hostId: string | null; nextId: number; players: Player[];
  event: GameEvent | null; nextEvent: GameEvent | null; usedEvents: string[]; recentEvents: string[]; colorQueue: Color[];
  /** Effets actifs pendant la manche : événement du JT, loi votée, embargo. */
  effects: Effect[]; taxRule: TaxRule;
  /** Espèce que les clients commanderont à la manche suivante, connue de tous. */
  nextOrder: Species | null;
  voteKinds: VoteKind[]; /** Le vote qui tombera après les choix secrets de cette manche : annoncé au JT, joué avant les révélations. */ voteSoon: VoteKind | null; vote: Vote | null; plans: Record<string, Action[]>; ready: string[];
  cases: Case[]; steps: RevealStep[]; step: number; final: FinalRow[] | null;
  deadline: number | null; duration: number | null; paused: number | null;
  /** Tout le monde a répondu : on avance à cette heure-là, sauf si quelqu'un change d'avis. */
  grace: number | null;
  /** Décale les textes à variantes d'une partie à l'autre. */
  salt: number;
  /** Combien de fois chaque type de texte a déjà servi. */
  told: Record<string, number>;
  /** Qui annonce ses ventes à voix haute cette manche. */
  crier: string | null;
  pledge: Pledge | null;
  /** Grande finale : la moitié la moins riche au début de la dernière manche, dont les prix montent encore. */
  underdogs: string[];
}
export interface Ctx { now: number; rng: () => number }

/** Un plat en réserve quelque part : combien de joueurs en ont, jamais qui ni combien de pièces. */
export interface PantryRow { species: Species; level: 1 | 2; holders: number }
/** Un joueur vu par les autres. */
export interface PublicPlayer { id: string; name: string; avatar: string; bot: boolean; connected: boolean; answered: boolean }
/** Ce que toute la table peut voir. C'est tout ce que reçoit la télé : rien de privé ne doit entrer ici. */
export interface BoardView {
  phase: Phase; round: number; rounds: number; pace: 'normal' | 'cool'; hostId: string | null; players: PublicPlayer[];
  event: GameEvent | null; hint: string | null; effects: Effect[]; nextOrder: Species | null; taxRule: TaxRule; taxDue: boolean; vote: Vote | null;
  steps: RevealStep[]; step: number; stepCount: number; cases: (Omit<Case, 'culprit'> & { culprit?: string })[]; podium: string[] | null; final: FinalRow[] | null;
  pantry: PantryRow[];
  /** Le vote qui suivra les choix de la manche. */
  voteSoon: VoteKind | null;
  remaining: number | null; duration: number | null; paused: boolean;
  /** Celui ou celle qui annonce ses ventes à voix haute, vraies ou fausses. */
  crier: string | null;
  pledge: Pledge | null;
  /** Grande finale : ceux dont les prix montent encore plus. */
  underdogs: string[];
}
/** Ce qu'un joueur a le droit de voir : la table, plus ses propres affaires. */
export interface View extends BoardView { you: string; me: Player; plan: Action[] | null; myVote: string | null }
