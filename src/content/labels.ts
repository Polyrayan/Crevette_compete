import { CONFIG } from '../config';
import type { Color, Counts, Effect, Level, Quality, Species, Target, Tint, Trick } from '../engine/types';

export const SPECIES: Species[] = ['crevette', 'moule', 'huitre', 'saumon'];
export const QUALITIES: Quality[] = ['bio', 'normal', 'toxique'];
export const COLORS: Color[] = ['rose', 'bleue', 'noire', 'doree', 'albinos'];

export const SPECIES_LABEL: Record<Species, { one: string; many: string; icon: string; fem: boolean }> = {
  crevette: { one: 'crevette', many: 'crevettes', icon: '🦐', fem: true },
  moule: { one: 'moule', many: 'moules', icon: '🐚', fem: true },
  huitre: { one: 'huître', many: 'huîtres', icon: '🦪', fem: true },
  saumon: { one: 'saumon', many: 'saumons', icon: '🐟', fem: false },
};
export const COLOR_LABEL: Record<Tint, { one: string; many: string; hex: string }> = {
  rose: { one: 'rose', many: 'roses', hex: '#ff8f8a' },
  bleue: { one: 'bleue', many: 'bleues', hex: '#3f8fe8' },
  noire: { one: 'noire', many: 'noires', hex: '#3a3d52' },
  doree: { one: 'dorée', many: 'dorées', hex: '#f5b82e' },
  albinos: { one: 'albinos', many: 'albinos', hex: '#fff6ee' },
  nature: { one: 'nature', many: 'nature', hex: '#8fb7c9' },
};
export const QUALITY_LABEL: Record<Quality, { name: string; icon: string; pitch: string; detail: string }> = {
  bio: { name: 'Bio', icon: '🌿', pitch: 'Vendu deux fois plus cher', detail: 'Peu de naissances, santé fragile.' },
  normal: { name: 'Normal', icon: '💧', pitch: 'Ni bien, ni mal', detail: 'Prix moyen, naissances moyennes, sommeil moyen.' },
  toxique: { name: 'Toxique', icon: '☢️', pitch: 'Deux fois plus de naissances', detail: `Prix bas. À chaque manche, 1 risque sur ${Math.round(1 / CONFIG.sanitary.chance)} de contrôle : ${CONFIG.sanitary.fine} € d’amende.` },
};
export const levelWord = (level: Level, species: Species, many = true): string => {
  const { fem } = SPECIES_LABEL[species];
  if (level === 2) return 'de luxe';
  const stem = level === 0 ? 'brut' : 'cuisiné';
  return stem + (fem ? 'e' : '') + (many ? 's' : '');
};
export const LEVEL_NAME = ['Brut', 'Cuisiné', 'Luxe'] as const;
export const productName = (species: Species, level: Level, n = 2): string => `${n > 1 ? SPECIES_LABEL[species].many : SPECIES_LABEL[species].one} ${levelWord(level, species, n > 1)}`;
export const count = (n: number, species: Species): string => `${n} ${n > 1 ? SPECIES_LABEL[species].many : SPECIES_LABEL[species].one}`;
/** Ce que dit le crieur, à glisser après « Ce soir, ». */
export const pledgeWords = (species: Species | null): string => (species ? `je vends des ${SPECIES_LABEL[species].many}` : 'je ne vends rien');
export const animals = (n: number): string => `${n} ${n > 1 ? 'animaux' : 'animal'}`;
export const total = (counts: Counts): number => Object.values(counts).reduce((sum, n) => sum + (n ?? 0), 0);
export const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);

export const TRICKS: Record<Trick, { icon: string; name: string; pitch: string; /** Après le nom du coupable. */ did: string }> = {
  vol: { icon: '🎣', name: 'Épuisette de nuit', pitch: `Vole jusqu’à ${CONFIG.tricks.vol.max} crevettes, dont ${CONFIG.tricks.vol.cooked} déjà cuisinées. Le luxe est sous clé.`, did: 'a volé des crevettes' },
  poison: { icon: '🧪', name: 'Mauvais bouillon', pitch: 'Un bassin perd un tiers de ses animaux.', did: 'a versé un mauvais bouillon' },
  avis: { icon: '⭐', name: 'Faux avis en ligne', pitch: 'Ses ventes de la manche rapportent moitié moins. S’il n’y en a pas, l’effet attend la prochaine.', did: 'a publié de faux avis' },
  sabotage: { icon: '🔧', name: 'Boulon desserré', pitch: 'Fait rater une cuisine ou un élevage cette manche.', did: 'a desserré un boulon' },
  espion: { icon: '🕵️', name: 'Jumelles louches', pitch: 'Un dossier complet sur ses stocks, à lire avant la prochaine manche.', did: 'a sorti les jumelles' },
  fraude: { icon: '📮', name: 'Lettre aux fraudes', pitch: 'S’il y a du toxique chez la cible, prime pour toi. Sinon, tu paies.', did: 'a écrit aux fraudes' },
};

/** Formes grammaticales d'une cible : « les moules », « des moules », « aux moules ». */
export interface Forms { les: string; des: string; aux: string; owners: string; plural: boolean }
export function formsOf(target: Target): Forms {
  const plural = (noun: string, owners: string): Forms => ({ les: `les ${noun}`, des: `des ${noun}`, aux: `aux ${noun}`, owners, plural: true });
  if ('species' in target) {
    const { many } = SPECIES_LABEL[target.species];
    return plural(many, `qui élève des ${many}`);
  }
  if ('quality' in target) {
    const noun = { bio: 'produits bio', normal: 'produits tout à fait normaux', toxique: 'produits toxiques' }[target.quality];
    const owner = { bio: 'qui a un bassin bio', normal: 'qui a un bassin normal', toxique: 'qui a un bassin toxique' }[target.quality];
    return plural(noun, owner);
  }
  if ('color' in target) return plural(`crevettes ${COLOR_LABEL[target.color].many}`, `qui a des crevettes ${COLOR_LABEL[target.color].many}`);
  if ('level' in target) return plural(['produits bruts', 'plats cuisinés', 'produits de luxe'][target.level], ['qui a des animaux', 'qui stocke des plats cuisinés', 'qui stocke du luxe'][target.level]);
  if (target.who === 'all') return { les: 'toute la baie', des: 'de toute la baie', aux: 'à toute la baie', owners: 'tout le monde', plural: false };
  const noun = target.who === 'richest' ? 'la plus grosse fortune de la baie' : 'la plus petite caisse de la baie';
  return { les: noun, des: `de ${noun}`, aux: `à ${noun}`, owners: target.who === 'richest' ? 'le plus riche' : 'le plus pauvre', plural: false };
}

const isWho = (target: Target): target is { who: 'richest' | 'poorest' | 'all' } => 'who' in target;
const everyone = (target: Target, verb: string) => {
  const { owners } = formsOf(target);
  return isWho(target) ? `${capital(owners)} ${verb}` : `Chaque joueur ${owners} ${verb}`;
};
const fr = (x: number) => String(x).replace('.', ',');
const change = (x: number, plural = false) => {
  const s = plural ? 's' : '';
  if (x === 2) return `doublé${s}`;
  if (x === 0.5) return `divisé${s} par 2`;
  return x > 1 ? `multiplié${s} par ${fr(x)}` : `en baisse de ${Math.round((1 - x) * 100)} %`;
};
const births = (x: number) => (x === 0 ? 'aucune' : x === 2 ? 'doublées' : x > 1 ? `multipliées par ${fr(x)}` : 'divisées par 2');

/** La règle en clair, affichée sous chaque événement. */
export function describe(effect: Effect): string {
  switch (effect.k) {
    case 'price':
      if (!isWho(effect.on)) return `Prix ${formsOf(effect.on).des} ${change(effect.x, true)}`;
      return effect.on.who === 'all' ? `Tous les prix ${change(effect.x, true)}` : `Prix de vente ${change(effect.x, true)} pour ${formsOf(effect.on).owners}`;
    case 'order': return `Commande du jour : ${SPECIES_LABEL[effect.species].many}. Prix ${change(CONFIG.order.factor, true)}, sauf le luxe`;
    case 'ban': return `${capital(formsOf(effect.on).les)} : invendables cette manche${'level' in effect.on && effect.on.level === 1 ? ' (mais pas le luxe)' : ''}`;
    case 'birth': return isWho(effect.on) ? `Naissances ${births(effect.x)}` : `Naissances ${formsOf(effect.on).des} ${births(effect.x)}`;
    case 'death': {
      const share = `${Math.round(effect.share * 100)} %`;
      if (isWho(effect.on)) return `En fin de manche, chaque bassin perd ${share} de ses animaux`;
      if ('quality' in effect.on) return `En fin de manche, chaque bassin ${QUALITY_LABEL[effect.on.quality].name.toLowerCase()} perd ${share} de ses animaux`;
      return `En fin de manche, ${share} ${formsOf(effect.on).des} encore dans l’eau disparaissent`;
    }
    case 'tax': return everyone(effect.on, `paie ${effect.amount} €`);
    case 'grant': return everyone(effect.on, `reçoit ${effect.amount} €`);
    case 'control': return `Contrôle sanitaire en fin de manche : ${isWho(effect.on) ? formsOf(effect.on).owners : `chaque joueur ${formsOf(effect.on).owners}`}. Seul le toxique est puni.`;
    case 'sameColors': return 'Toutes les couleurs au même prix : aucune mode ne compte';
    case 'diversity': return `Vendre ${CONFIG.diversity.colors} couleurs d’un coup : prix multiplié par ${String(CONFIG.diversity.factor).replace('.', ',')}`;
    case 'trickCost': return effect.x === 0 ? 'Les coups bas sont gratuits' : `Coups bas : tarif ${change(effect.x)}`;
    case 'noTricks': return 'Aucun coup bas possible cette manche';
    case 'bigLots': return `Transformer traite ${effect.x === 2 ? 'deux' : effect.x} fois plus d’animaux d’un coup`;
    case 'pearls': return `Perles dans les huîtres : ${effect.x} fois plus de chances`;
  }
}
