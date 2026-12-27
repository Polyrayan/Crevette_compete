import type { StatKey, Stats } from '../engine/types';

const s = (n: number) => (n > 1 ? 's' : '');
interface Trophy { icon: string; name: string; score: (stats: Stats) => number; why: (n: number) => string }
const by = (key: StatKey, icon: string, name: string, why: (n: number) => string): Trophy => ({ icon, name, score: (stats) => stats[key] ?? 0, why });

/** Du plus savoureux au plus banal : chacun reçoit le premier trophée où il est en tête. */
export const TROPHIES: Trophy[] = [
  by('poison', '🧪', 'Bouillon qui pue, mention très bien', (n) => `${n} mauvais bouillon${s(n)} servi${s(n)}`),
  by('vol', '🎣', 'Épuisette d’or', (n) => `${n} crevette${s(n)} empruntée${s(n)} pour toujours`),
  by('fraudeOk', '📮', 'Balance officielle', (n) => `${n} dénonciation${s(n)} réussie${s(n)}`),
  by('fines', '🧾', 'Abonnement aux amendes', (n) => `${n} € d’amendes`),
  by('hoard', '🧊', 'Frigo le mieux garni du cimetière', (n) => `${n} € d’invendus, perdus à jamais`),
  by('lies', '🤥', 'Nez qui s’allonge', (n) => `${n} annonce${s(n)} mensongère${s(n)} devant toute la table`),
  by('avis', '⭐', 'Critique gastronomique bidon', (n) => `${n} vague${s(n)} de faux avis`),
  by('sabotage', '🔧', 'Clé de douze en liberté', (n) => `${n} sabotage${s(n)}`),
  by('fraudeKo', '🫣', 'Délation à l’aveugle', (n) => `${n} dénonciation${s(n)} complètement à côté`),
  by('wronged', '😇', 'Tête de coupable', (n) => `${n} condamnation${s(n)} à tort`),
  by('victim', '🩹', 'Buffet à volonté', (n) => `${n} coup${s(n)} bas encaissé${s(n)}`),
  by('espion', '🕵️', 'Jumelles de platine', (n) => `${n} filature${s(n)}`),
  by('pearls', '📿', 'Chasse aux perles', (n) => `${n} perle${s(n)} trouvée${s(n)}`),
  by('luxury', '🥂', 'Goûts de luxe', (n) => `${n} produit${s(n)} de luxe vendu${s(n)}`),
  by('bio', '🌿', 'Roi ou reine du bio', (n) => `${n} manche${s(n)} avec un bassin bio`),
  by('toxic', '☢️', 'Ça brille, c’est normal', (n) => `${n} manche${s(n)} avec un bassin toxique`),
  by('crowd', '🐦', 'Pigeon du marché', (n) => `${n} vente${s(n)} au pire moment`),
  by('solo', '🦄', 'Flair commercial', (n) => `${n} vente${s(n)} sans concurrence`),
  by('probes', '🔍', 'Loupe d’argent', (n) => `${n} enquête${s(n)} payée${s(n)}`),
  by('kept', '🤝', 'Parole d’écailler', (n) => `${n} promesse${s(n)} tenue${s(n)}`),
  by('elected', '🎩', 'Bête de scrutin', (n) => `${n} élection${s(n)} gagnée${s(n)}`),
  by('aid', '🏛️', 'Diplôme du formulaire', (n) => `${n} aide${s(n)} d’État`),
  by('dead', '🪦', 'Minute de silence', (n) => `${n} ${n > 1 ? 'animaux perdus' : 'animal perdu'}`),
  by('born', '🍼', 'Maternité de la baie', (n) => `${n} naissance${s(n)}`),
  by('taxes', '🫡', 'Contribuable modèle', (n) => `${n} € d’impôts`),
  by('transforms', '🍳', 'Toque en or', (n) => `${n} passage${s(n)} en cuisine`),
];
export const SPARE_TROPHY = { icon: '🌊', name: 'Force tranquille', why: 'Personne n’a rien remarqué' };
