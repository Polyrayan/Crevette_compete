import type { Effect } from '../engine/types';

/** Une loi. sub résume ses effets. */
export interface Law { id: string; icon: string; label: string; sub: string; effects: Effect[] }
const all = { who: 'all' } as const;

/** Lois soumises au référendum. Les paires sont dans duels.ts. */
export const LAWS: Law[] = [
  { id: 'nappe', icon: '🥂', label: 'La nappe blanche obligatoire', sub: 'Prix du luxe x 1,5, prix du brut divisé par 2', effects: [{ k: 'price', on: { level: 2 }, x: 1.5 }, { k: 'price', on: { level: 0 }, x: 0.5 }] },
  { id: 'torchon', icon: '🧺', label: 'Le pique-nique d’intérêt général', sub: 'Prix du brut x 1,5, prix du luxe divisé par 2', effects: [{ k: 'price', on: { level: 0 }, x: 1.5 }, { k: 'price', on: { level: 2 }, x: 0.5 }] },
  { id: 'paix', icon: '🕊️', label: 'La trêve des coups bas', sub: 'Aucun coup bas cette manche', effects: [{ k: 'noTricks' }] },
  { id: 'jungle', icon: '🐒', label: 'La liberté totale, on verra bien', sub: 'Les coups bas sont gratuits', effects: [{ k: 'trickCost', x: 0 }] },
  { id: 'amour', icon: '💞', label: 'Le congé sentimental des bassins', sub: 'Naissances doublées', effects: [{ k: 'birth', on: all, x: 2 }] },
  { id: 'bio', icon: '🌿', label: 'Le persil dans la Constitution', sub: 'Prix du bio multiplié par 1,5', effects: [{ k: 'price', on: { quality: 'bio' }, x: 1.5 }] },
  { id: 'toxique', icon: '☢️', label: 'Le droit de briller dans le noir', sub: 'Prix du toxique doublé', effects: [{ k: 'price', on: { quality: 'toxique' }, x: 2 }] },
  { id: 'robin', icon: '🏹', label: 'L’impôt sur le sourire du plus riche', sub: 'Le plus riche paie 50 €, le plus pauvre en reçoit 50', effects: [{ k: 'tax', on: { who: 'richest' }, amount: 50 }, { k: 'grant', on: { who: 'poorest' }, amount: 50 }] },
  { id: 'prime', icon: '🧦', label: 'La prime à la chaussette dépareillée', sub: 'Tout le monde reçoit 20 €', effects: [{ k: 'grant', on: all, amount: 20 }] },
  { id: 'marche', icon: '🛒', label: 'Le grand marché du dimanche', sub: 'Tous les prix x 1,5 : attention à la foule', effects: [{ k: 'price', on: all, x: 1.5 }] },
  { id: 'cuisine', icon: '🍲', label: 'La marmite nationale', sub: 'Transformer traite deux fois plus d’animaux', effects: [{ k: 'bigLots', x: 2 }] },
  { id: 'couleurs', icon: '🌈', label: 'Le plateau de toutes les couleurs', sub: 'Vendre 3 couleurs d’un coup : prix x 1,5', effects: [{ k: 'diversity' }] },
];

export const DECREES = [
  { id: 'none', icon: '🏖️', label: 'Zéro impôt', sub: 'Tout le monde t’adore, au moins ce soir' },
  { id: 'heavy', icon: '🎩', label: 'Les riches paient plus', sub: 'Impôt sur les ventes du jour : jusqu’à 50 % pour le premier' },
  { id: 'flat', icon: '🪙', label: '10 % sur toutes les ventes', sub: 'Et la moitié pour toi, « pour les frais »' },
] as const;

export const ABSURD_CHARGES = [
  'avoir appelé un saumon « Jean-Claude » devant toute sa famille',
  'avoir rendu un parapluie qui n’était pas le bon, et le savoir',
  'avoir applaudi à l’atterrissage d’une mouette',
  'avoir dit « pas plus de cinq minutes » en 2019',
  'avoir klaxonné un pédalo dans une zone de repos',
  'avoir pris la dernière frite sans annonce officielle',
  'avoir chuchoté pendant la minute de bruit',
  'avoir nourri un canard avec un sous-entendu',
];

/** Mini-formulaires absurdes de l'aide d'État : toutes les réponses sont acceptées. */
export const FORMS: { title: string; questions: { q: string; a: string[] }[] }[] = [
  { title: 'Formulaire 12-bis « Je suis à sec »', questions: [
    { q: 'Votre bassin a-t-il des frères et sœurs ?', a: ['Oui', 'Il ne m’en parle jamais'] },
    { q: 'Couleur de votre détresse ?', a: ['Bleu mer', 'Beige'] },
    { q: 'Signez avec une onomatopée.', a: ['Plouf', 'Glou'] } ] },
  { title: 'Cerfa 404 « Argent introuvable »', questions: [
    { q: 'Où avez-vous vu votre argent pour la dernière fois ?', a: ['De dos', 'En vacances'] },
    { q: 'Jurez-vous de dire la vérité à une huître ?', a: ['Je le jure', 'Laquelle ?'] },
    { q: 'Combien font deux crevettes ?', a: ['Deux', 'Ça dépend du ministère'] } ] },
  { title: 'Demande 7-ter « Coup de pince financier »', questions: [
    { q: 'Avez-vous essayé d’être riche ?', a: ['Une fois', 'Il pleuvait'] },
    { q: 'Joignez une photo de votre silence.', a: ['C’est fait', '…'] },
    { q: 'Cochez cette case ou l’autre.', a: ['Cette case', 'L’autre'] } ] },
  { title: 'Attestation 99 « Sur l’honneur, ou presque »', questions: [
    { q: 'Votre voisin est-il un poisson ?', a: ['Pas officiellement', 'Il nage bien'] },
    { q: 'Mot de passe de l’État ?', a: ['1234', 'Marianne1789'] },
    { q: 'Que ferez-vous de cette aide ?', a: ['Des bulles', 'Des folies'] } ] },
];
