// Le tutoriel jouable : trois manches écrites d'avance, avec les vrais écrans. Un guide dit quoi toucher et pourquoi.
import { CONFIG } from '../config';

export type Focus = 'raise' | 'sell' | 'cook' | 'trick' | 'any';
/** Une consigne : ce qu'on demande, et la réponse si le joueur fait autre chose. */
export interface Beat { focus: Focus; text: string; nudge: string }
export interface Lesson { title: string; beats: [Beat, Beat]; ready: string; market: string; trick?: string }

export const RIVALS = [{ name: 'Capitaine Vis', avatar: 'fumee' }, { name: 'Tata Suzanne', avatar: 'guimauve' }, { name: 'Homardino', avatar: 'lagon' }];
const { factor } = CONFIG.order;

export const LESSONS: Lesson[] = [
  {
    title: 'Élever et cuisiner',
    beats: [
      { focus: 'raise', text: 'Voici ton bassin. À chaque manche, tu choisis deux actions. D’abord, touche Élever : tu auras des bébés.', nudge: 'Commence par Élever, pour remplir le bassin.' },
      { focus: 'cook', text: 'Maintenant, touche Cuisiner. Tes crevettes vaudront trois fois plus cher.', nudge: 'Pas tout de suite. Touche Cuisiner, puis tes crevettes.' },
    ],
    ready: 'Tes deux choix sont faits. Tout le monde joue en même temps, en secret. Regardons !',
    market: 'Trois vendeurs le même jour : ils se partagent les clients et les prix s’écroulent. Toi, tu as attendu. Bien vu.',
  },
  {
    title: 'Vendre au bon moment',
    beats: [
      { focus: 'sell', text: `Aujourd’hui, les clients veulent des crevettes : prix x ${factor} ! Touche Vendre et choisis tes crevettes cuisinées.`, nudge: 'Vends plutôt les crevettes cuisinées : elles valent trois fois plus.' },
      { focus: 'raise', text: 'Il ne reste presque personne dans l’eau. Touche Élever pour préparer la suite.', nudge: 'Touche Élever : ton bassin est presque vide.' },
    ],
    ready: 'Seras-tu seul à y avoir pensé ? Suspense…',
    market: `Seul à vendre, le jour de la commande : jackpot ! Avec de vrais voisins, attends-toi à de la compagnie. Alors parlez, promettez, mentez.`,
  },
  {
    title: 'Faire une crasse',
    beats: [
      { focus: 'trick', text: 'Capitaine Vis cache du luxe et va sûrement vendre. Touche Coup bas, choisis « Faux avis en ligne », puis lui.', nudge: 'Commence par le coup bas. Il l’a bien cherché.' },
      { focus: 'any', text: 'Dernier choix : fais ce que tu veux. Personne ne te regarde.', nudge: 'Ce choix-là n’est pas possible.' },
    ],
    ready: 'C’est envoyé. Prends un air innocent.',
    market: 'Voilà ce qui s’est vendu. Un faux avis fait perdre la moitié de la recette à sa victime.',
    trick: `Toute la table voit la crasse, mais pas qui l’a faite. La victime peut payer ${CONFIG.investigation} € pour enquêter.`,
  },
];
export const OTHER_STEP = 'Chaque manche se termine par ces révélations. C’est le moment de râler.';

export const INTRO = { title: 'Une partie pour de faux', text: 'Trois manches contre des robots, sans chrono. Tu touches, tu vois ce qui se passe, et tu as compris.' };
/** Ce que les trois manches ne montrent pas. */
export const EXTRAS: { icon: string; title: string; text: string }[] = [
  { icon: '🥂', title: 'Le luxe', text: 'Cuisine deux fois : le prix triple encore.' },
  { icon: '🐚', title: 'D’autres espèces', text: 'Agrandis pour élever ce que les autres n’ont pas.' },
  { icon: '📺', title: 'Le JT', text: 'Chaque manche, une nouvelle bouscule les prix.' },
  { icon: '🗳️', title: 'Les votes', text: 'Trois fois par partie, après les choix secrets. De quoi tout chambouler.' },
  { icon: '🏛️', title: 'Les impôts', text: 'Sur tes ventes du soir seulement. Plus tu es haut au classement, plus tu paies.' },
];
