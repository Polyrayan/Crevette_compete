// TOUS les chiffres d'équilibrage du jeu. Après un changement : npm run simulate
import type { Quality, Species, Trick } from './engine/types';

export const CONFIG = {
  players: { min: 4, max: 12, maxName: 12 },
  game: { rounds: [5, 8], voteRounds: [2, 5, 7], actionsPerRound: 2, maxSpecies: 3 },
  start: { cash: 100, shrimps: 10, capacity: 20 },

  /** Durées en secondes. « Tranquille » les multiplie : choix par paceCool, lecture par paceRead. */
  timers: { setup: 25, plea: 20, vote: 20, decree: 15, voteResult: 10, jt: 16, manage: 45, reveal: 5, recap: 25, aidForm: 10,
    /** Secondes ajoutées à une révélation par ligne à lire. */
    perSale: 0.6, perFact: 1.6,
    /** changeMind : délai une fois que tout le monde a répondu. comeback : attente d'un téléphone qui vient de décrocher. */
    changeMind: 1.5, comeback: 15 },
  paceCool: 1.4,
  paceRead: 2,

  /** price : prix de base brut. birth : naissances par animal. start : animaux livrés avec le bassin. */
  species: {
    crevette: { price: 10, birth: 0.6, capacity: 20, cost: 0, start: 10, fromRound: 1 },
    moule: { price: 9, birth: 0.8, capacity: 24, cost: 60, start: 10, fromRound: 1 },
    huitre: { price: 20, birth: 0.45, capacity: 16, cost: 110, start: 6, fromRound: 1 },
    saumon: { price: 30, birth: 0.4, capacity: 12, cost: 220, start: 5, fromRound: 4 },
  } satisfies Record<Species, { price: number; birth: number; capacity: number; cost: number; start: number; fromRound: number }>,
  minBirths: 3, // élever n'est jamais une manche pour rien
  birthSpread: 0.35, // hasard : de -35 % à +35 %

  /** settlers : multiplie les animaux livrés avec un nouveau bassin. */
  quality: {
    bio: { price: 2, birth: 0.5, disease: 0.2, settlers: 0.6 },
    normal: { price: 1, birth: 1, disease: 0.05, settlers: 1 },
    toxique: { price: 0.7, birth: 2, disease: 0, settlers: 1.5 },
  } satisfies Record<Quality, { price: number; birth: number; disease: number; settlers: number }>,
  diseaseDeath: 0.35,

  expand: { spaceStep: 10, spaceCost: 20, qualityCost: 25 },
  /** keep : animaux toujours laissés dans l'eau pour faire des bébés, quand on cuisine. */
  transform: { lot: 14, factor: 3, keep: 2 },
  pearl: { chance: 0.05, value: 60 },

  /** Prix selon le nombre de vendeurs d'une même espèce : seul, à deux, à trois, à quatre et plus. À deux, on doit déjà perdre au change. */
  market: { bySellers: [1.5, 0.9, 0.65, 0.5] },
  /** Commande du jour : une espèce annoncée la veille se vend plus cher. Pas le luxe : sinon tout le monde le garde en attendant son jour. factor : autant que la cuisine, pour qu'un plat commandé vaille un luxe sans y passer une action de plus. fans : éleveurs qu'il faut pour qu'une espèce soit commandée. */
  order: { factor: 3, maxLevel: 1, fans: 2 },
  diversity: { colors: 3, factor: 1.5 },

  tricks: {
    poison: { cost: 35, death: 0.35 },
    espion: { cost: 10 },
    /** max : butin total. cooked : dont plats cuisinés. other : si la cible n'a plus de crevettes. */
    vol: { cost: 20, max: 5, cooked: 3, other: 2 },
    avis: { cost: 30, factor: 0.5 },
    sabotage: { cost: 25, repair: 25 },
    fraude: { cost: 0, fine: 0.15, minFine: 40, maxFine: 300, reward: 0.5, maxReward: 100, wrong: 30 },
  } satisfies Record<Trick, { cost: number } & Record<string, number>>,
  /** Au-delà, les coups bas contre une même personne échouent (et sont remboursés) : drôle, jamais méchant. */
  maxTricksPerVictim: 2,
  investigation: 20,

  sanitary: { chance: 0.18, fine: 40, death: 0.3 },
  /** Grande finale, à la dernière manche : price multiplie tous les prix, underdog multiplie encore ceux de la moitié la moins riche. */
  finale: { price: 2, underdog: 1.5 },
  /** Impôt sur les ventes du jour, une manche sur « every ». max : taux du premier du classement affiché (caisse et stock estimé) ; le dernier ne paie rien. */
  tax: { every: 1, max: 0.4 },
  aid: { below: 40, full: 60, late: 30 },
  rescue: 4, // crevettes offertes à qui n'a plus rien du tout

  votes: {
    urssaf: { fine: 0.2, minFine: 30, sorry: 40 },
    trial: { fine: 50, wrong: 15, absurdFine: 20, absurdGift: 20 },
    president: { salary: 20, flat: 0.1, heavy: 1.25 },
  },
  /** En cours de partie, le stock compte pour cette part de son prix de base dans le classement. À la fin, l'invendu ne vaut rien. */
  stockWeight: 0.5,

  events: { scripted: 0.6, colorRounds: [3, 6], memory: 60, tax: 25, grant: 30, mortality: 0.4 },
  maxRevealTricks: 8,
} as const;
