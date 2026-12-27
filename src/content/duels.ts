// Les votes à choix : deux options qui répondent à la même question, sans jamais avoir le même effet, et une option mystère.
import type { GameEvent } from '../engine/types';
import type { Law } from './votes';

/** Deux options opposées. ids : événements écrits à la main, ou lois. */
export interface Duel { ask: string; ids: [string, string]; minRound?: number; /** Sans intérêt à la dernière manche. */ notLast?: true }

export const NEWS_DUELS: Duel[] = [
  { ask: 'Quelle eau sera à la mode ?', ids: ['bio-mode', 'fluo'] },
  { ask: 'Cru ou cuisiné ?', ids: ['regime', 'micro-ondes'] },
  { ask: 'La casserole ou la nappe blanche ?', ids: ['micro-ondes', 'musee'], minRound: 3 },
  { ask: 'Remplir les bassins ou vider les stocks ?', ids: ['canicule', 'baleine'], notLast: true },
  { ask: 'Une nuit tranquille ou une nuit de complots ?', ids: ['mouettes', 'pleine-lune'] },
  { ask: 'Donner à tous ou prendre au plus riche ?', ids: ['subvention', 'fisc'] },
];
export const SPECIES_ASK = 'Quelle espèce va-t-on s’arracher ?';
export const COLOR_ASK = 'Quelle couleur de crevette sera à la mode ?';

export const LAW_DUELS: Duel[] = [
  { ask: 'Les coups bas, on en fait quoi ?', ids: ['paix', 'jungle'] },
  { ask: 'Quelle eau mérite un coup de pouce ?', ids: ['bio', 'toxique'] },
  { ask: 'Chic ou tout simple ?', ids: ['nappe', 'torchon'], minRound: 3 },
  { ask: 'Vendre ou élever ?', ids: ['marche', 'amour'], notLast: true },
  { ask: 'Que fait-on de l’argent public ?', ids: ['robin', 'prime'] },
  { ask: 'Une grosse marmite ou un joli plateau ?', ids: ['cuisine', 'couleurs'] },
];

export const MYSTERY = 'mystere';
const ODDS = 'Une chance sur deux : miracle ou catastrophe';
export const MYSTERY_NEWS = { id: MYSTERY, icon: '🎁', label: 'La une mystère', sub: ODDS, mystery: true } as const;
export const MYSTERY_LAW = { id: MYSTERY, icon: '🎁', label: 'L’article illisible', sub: ODDS, mystery: true } as const;
export const isMystery = (event: Pick<GameEvent, 'id'>): boolean => event.id.startsWith(`${MYSTERY}-`);

interface Fate<T> { good: T[]; bad: T[] }
const all = { who: 'all' } as const;

/** Plus forts que les événements ordinaires, dans les deux sens. */
export const NEWS_FATES: Fate<GameEvent> = {
  good: [
    { id: 'mystere-tresor', icon: '🏴‍☠️', title: 'Un trésor dormait sous la cantine', body: 'Les pirates avaient laissé un mot : « On repasse mardi. » C’était en 1712. La baie partage.', effects: [{ k: 'grant', on: all, amount: 60 }] },
    { id: 'mystere-paquebot', icon: '🛳️', title: 'Un paquebot affamé s’est trompé de port', body: 'Six mille croisiéristes, un seul buffet, et il est vide. Ils achètent tout, même le décor.', effects: [{ k: 'price', on: all, x: 2 }] },
    { id: 'mystere-cupidon', icon: '💘', title: 'Cupidon est tombé dans un bassin', body: 'Il va bien. Ses flèches aussi, et elles n’ont touché que des romantiques. L’assurance rembourse tout le monde.', effects: [{ k: 'birth', on: all, x: 2 }, { k: 'grant', on: all, amount: 30 }] },
    { id: 'mystere-etoiles', icon: '🌟', title: 'Pluie d’étoiles sur les cuisines', body: 'Le guide gastronomique a renversé sa boîte d’étoiles. Il est trop fier pour les ramasser.', effects: [{ k: 'price', on: { level: 1 }, x: 2 }, { k: 'price', on: { level: 2 }, x: 2 }] },
  ],
  bad: [
    { id: 'mystere-bouchon', icon: '🕳️', title: 'Quelqu’un a retiré le bouchon de la baie', body: 'Il voulait « voir ce que ça faisait ». Ça fait « glou ». Beaucoup d’animaux ont suivi le mouvement.', effects: [{ k: 'death', on: all, share: 0.4 }] },
    { id: 'mystere-krach', icon: '📉', title: 'Krach à la criée : la courbe a percé le plancher', body: 'Elle est actuellement chez le voisin du dessous, qui demande qu’on vienne la chercher.', effects: [{ k: 'price', on: all, x: 0.5 }] },
    { id: 'mystere-facture', icon: '🧾', title: 'La baie reçoit sa facture d’eau depuis 1804', body: 'Avec les pénalités de retard. Le facteur a posé l’enveloppe et il a couru.', effects: [{ k: 'tax', on: all, amount: 40 }] },
    { id: 'mystere-sel', icon: '🧂', title: 'Le sucre et le sel ont été échangés', body: 'Partout, depuis trois jours. Les critiques gastronomiques se rincent la bouche en silence.', effects: [{ k: 'price', on: { level: 1 }, x: 0.5 }, { k: 'price', on: { level: 2 }, x: 0.5 }] },
  ],
};
export const LAW_FATES: Fate<Law> = {
  good: [
    { id: 'mystere-cadeau', icon: '💶', label: 'L’État vous doit un café', sub: 'Tout le monde reçoit 50 €', effects: [{ k: 'grant', on: all, amount: 50 }] },
    { id: 'mystere-festin', icon: '🎉', label: 'Le festin national obligatoire', sub: 'Tous les prix doublés', effects: [{ k: 'price', on: all, x: 2 }] },
  ],
  bad: [
    { id: 'mystere-timbre', icon: '📮', label: 'Le timbre à 30 € sur cette loi', sub: 'Tout le monde paie 30 €', effects: [{ k: 'tax', on: all, amount: 30 }] },
    { id: 'mystere-gratuit', icon: '🏷️', label: 'Le client a toujours raison, même en calcul', sub: 'Tous les prix divisés par 2', effects: [{ k: 'price', on: all, x: 0.5 }] },
  ],
};
