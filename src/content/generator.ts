// Générateur combinatoire d'événements : source x cible x effet.
// Chaque source a une phrase « ça va monter » et une « ça va descendre », avec {les}, {des} ou {aux} pour la cible.
import { CONFIG } from '../config';
import type { Effect, GameEvent, Target } from '../engine/types';
import { capital, COLORS, formsOf, QUALITIES, SPECIES } from './labels';

interface Source { id: string; icon: string; up: string; down: string; upTitle: string; downTitle: string;
  /** La version « ça descend » se moque clairement du marché : elle seule peut viser une couleur. */
  mild?: true }

export const SOURCES: Source[] = [
  { id: 'chef', icon: '👨‍🍳', upTitle: 'Un chef étoilé craque', downTitle: 'Un chef étoilé boude', up: 'Le chef Gontran Bisquefort a pleuré en direct devant une assiette dédiée {aux}. Il réclame du rab.', down: 'Le chef Gontran Bisquefort a renvoyé en cuisine une assiette dédiée {aux}. C’était chez lui.' },
  { id: 'influ', icon: '🤳', mild: true, upTitle: 'Lola Filtre a parlé', downTitle: 'Lola Filtre se lasse', up: 'L’influenceuse Lola Filtre a posé avec une pancarte « J’aime {les} ». Onze millions de cœurs, dont celui de son dentiste.', down: 'L’influenceuse Lola Filtre trouve {les} « tellement mardi dernier ». On est mercredi.' },
  { id: 'reportage', icon: '🎥', upTitle: 'Reportage choc, mais gentil', downTitle: 'Reportage choc, musique grave', up: 'L’émission « Alerte à Table » a suivi {les} pendant six mois. Le journaliste refuse de rentrer.', down: 'L’émission « Alerte à Table » a filmé {les} au ralenti avec des violoncelles. Tout le pays est inquiet.' },
  { id: 'ministre', icon: '🎙️', upTitle: 'La ministre s’enthousiasme', downTitle: 'La ministre a glissé', up: 'La ministre Édith Moilapaix a promis un avenir radieux {aux}. Elle lisait la fiche d’un autre, mais avec conviction.', down: 'La ministre Édith Moilapaix a glissé pendant un discours consacré {aux}. Il fallait un responsable.' },
  { id: 'etude', icon: '🧑‍🔬', upTitle: 'La science est formelle, enfin presque', downTitle: 'Une étude sème le doute', up: 'Une étude menée sur trois personnes, dont deux cousins, attribue toutes les vertus {aux}.', down: 'Une étude menée un vendredi à 17 h recommande de se méfier {des}. Il manque la page 2.' },
  { id: 'telerealite', icon: '🏝️', upTitle: '« Les Naufragés du Buffet » font fureur', downTitle: '« Les Naufragés du Buffet » dérapent', up: 'Kévin-Ange, candidat des « Naufragés du Buffet », a fait une déclaration d’amour {aux}. Sa fiancée prend note.', down: 'Kévin-Ange, candidat des « Naufragés du Buffet », a hurlé qu’il ne voulait plus entendre parler {des}. Record d’audience.' },
  { id: 'meteo', icon: '🌦️', upTitle: 'La météo s’en mêle', downTitle: 'La météo s’excuse', up: 'Miss Météo annonce un grand soleil réservé {aux}. L’anticyclone a signé un contrat.', down: 'Miss Météo a dessiné un nuage au-dessus {des}. Elle testait juste le feutre.' },
  { id: 'horoscope', icon: '🔮', upTitle: 'Les astres sont d’accord', downTitle: 'Mercure fait des siennes', up: 'Madame Irma-Lise a vu {les} dans sa boule de cristal, avec des paillettes. Les paillettes étaient dans la boule.', down: 'Madame Irma-Lise conseille d’éviter {les} jusqu’à jeudi. Elle n’a pas précisé l’année.' },
  { id: 'mamie', icon: '👵', upTitle: 'Une grand-mère fait sa loi', downTitle: 'Une grand-mère fronce les sourcils', up: 'Mamie Raymonde, 94 ans, attribue sa forme {aux}. Et au tango.', down: 'Mamie Raymonde a dit « bof » en parlant {des}. À la bourse, on évacue.' },
  { id: 'milliardaire', icon: '🚀', mild: true, upTitle: 'Un milliardaire a une idée', downTitle: 'Un milliardaire change d’idée', up: 'Le milliardaire Elton Muscle veut consacrer sa prochaine fusée {aux}. Personne n’a osé demander pourquoi.', down: 'Le milliardaire Elton Muscle a revendu tout ce qui touchait {aux}. Il s’était trompé d’onglet.' },
  { id: 'application', icon: '📱', mild: true, upTitle: 'L’appli du moment', downTitle: 'Bug national', up: 'L’application MiamScore attribue 21 sur 20 {aux}. Une mise à jour est prévue, mais pas tout de suite.', down: 'L’application MiamScore classe {les} parmi les grille-pain. C’est un bug, mais très bien présenté.' },
  { id: 'cantine', icon: '🏫', upTitle: 'La cantine a tranché', downTitle: 'La cantine se rebelle', up: 'Les CE2 de l’école Jean-Moulinette ont applaudi un menu dédié {aux}. Le cuisinier s’est assis pour pleurer.', down: 'Les CE2 de l’école Jean-Moulinette ont voté contre un menu dédié {aux}. Ils ont aussi aboli les épinards.' },
  { id: 'chanteur', icon: '🎤', upTitle: 'Le tube de l’été', downTitle: 'Le tube de trop', up: 'Patrick Trémolo sort une ballade dédiée {aux}. Elle reste en tête, comme un moustique.', down: 'Patrick Trémolo sort une ballade dédiée {aux}. On la passe déjà pour vider les bars.' },
  { id: 'roi', icon: '👑', upTitle: 'Une altesse a souri', downTitle: 'Une altesse a toussé', up: 'Le prince Hubert de Basse-Marée a hoché la tête en entendant parler {des}. Les palais du monde entier s’alignent.', down: 'Le prince Hubert de Basse-Marée a toussé en entendant parler {des}. La diplomatie travaille.' },
  { id: 'coach', icon: '🧘', upTitle: 'Le bien-être a frappé', downTitle: 'Mauvaises ondes', up: 'Le coach Namasté Dupuis enseigne à respirer comme {les}. Les stages sont complets jusqu’en mars.', down: 'Le coach Namasté Dupuis a senti une énergie bizarre autour {des}. C’était le radiateur.' },
  { id: 'norme', icon: '📏', mild: true, upTitle: 'Une norme favorable, par erreur', downTitle: 'Norme 48-bis, alinéa pénible', up: 'Une virgule mal placée dans la norme 48-bis donne tous les droits {aux}. Le stagiaire est un héros.', down: 'La norme 48-bis impose un clignotant {aux}. Les travaux commencent.' },
  { id: 'sportif', icon: '⚽', upTitle: 'Le secret du champion', downTitle: 'Le champion a perdu', up: 'Le buteur Diego Crampon a dédié son triplé {aux}. Son entraîneur parle d’un « déclic marin ».', down: 'Le buteur Diego Crampon met son penalty raté sur le dos {des}. Le ballon, lui, n’a pas commenté.' },
  { id: 'robot', icon: '🤖', mild: true, upTitle: 'L’algorithme a choisi', downTitle: 'L’algorithme a tranché', up: 'L’intelligence artificielle BouillaBot conseille {les} à tout le monde, y compris à ceux qui demandaient l’heure.', down: 'L’intelligence artificielle BouillaBot confond {les} avec des parapluies. Les acheteurs aussi, désormais.' },
  { id: 'touristes', icon: '🚌', upTitle: 'Douze cars de touristes', downTitle: 'Les touristes sont repartis', up: 'Douze cars de touristes se sont garés devant une affiche consacrée {aux}. Ils prennent même le parking en photo.', down: 'Le guide touristique « Le Routinier » déconseille {les}, juste après la page sur le vent.' },
  { id: 'complot', icon: '🛸', upTitle: 'On nous cache tout, sauf ça', downTitle: 'On nous cache tout', up: 'Le blog « Ouvrez les Moules » affirme que les extraterrestres viennent pour {les}. Ils ont bon goût.', down: 'Le blog « Ouvrez les Moules » relie {les} à la disparition des chaussettes. L’enquête avance.' },
  { id: 'facteur', icon: '📬', upTitle: 'Une rumeur part de la Poste', downTitle: 'Une rumeur part du salon de coiffure', up: 'Le facteur a dit du bien {des} à toute la rue. Même le chien n’a pas mordu.', down: 'Au salon Diminu’Tif, on murmure des choses sur le compte {des}. Entre deux séchages, donc mal entendues.' },
  { id: 'feuilleton', icon: '📺', upTitle: 'Rebondissement dans « Plus Belle la Marée »', downTitle: 'Drame dans « Plus Belle la Marée »', up: 'L’héroïne de « Plus Belle la Marée » a choisi son camp : {les}. Son jumeau maléfique aussi.', down: 'Dans « Plus Belle la Marée », tout est la faute {des}. C’était ça ou payer un acteur de plus.' },
];

export const TARGETS: Target[] = [
  ...SPECIES.map((species) => ({ species })),
  ...QUALITIES.map((quality) => ({ quality })),
  ...COLORS.map((color) => ({ color })),
  { level: 0 }, { level: 1 }, { level: 2 },
  { who: 'richest' }, { who: 'poorest' },
];

export type EffectKind = 'x2' | 'half' | 'ban' | 'birth' | 'death' | 'tax' | 'grant' | 'control';
export const EFFECT_KINDS: EffectKind[] = ['x2', 'half', 'ban', 'birth', 'death', 'tax', 'grant', 'control'];
const GOOD: EffectKind[] = ['x2', 'birth', 'grant'];

/** Toutes les combinaisons n'ont pas de sens : un plat cuisiné ne se reproduit pas. */
export function compatible(target: Target, kind: EffectKind): boolean {
  if ('color' in target) return ['x2', 'half', 'ban'].includes(kind); // seule la mode du marché change, jamais les crevettes
  if ('level' in target) return ['x2', 'half', 'ban'].includes(kind);
  if ('who' in target) return kind === 'tax' ? target.who === 'richest' : kind === 'grant' ? target.who === 'poorest' : kind === 'control' && target.who === 'richest';
  if ('quality' in target) return kind !== 'control' || target.quality === 'toxique';
  return kind !== 'control';
}

function effectFor(target: Target, kind: EffectKind): Effect {
  const { events } = CONFIG;
  switch (kind) {
    case 'x2': return { k: 'price', on: target, x: 2 };
    case 'half': return { k: 'price', on: target, x: 0.5 };
    case 'ban': return { k: 'ban', on: target };
    case 'birth': return { k: 'birth', on: target, x: 2 };
    case 'death': return { k: 'death', on: target, share: events.mortality };
    case 'tax': return { k: 'tax', on: target, amount: events.tax };
    case 'grant': return { k: 'grant', on: target, amount: events.grant };
    case 'control': return { k: 'control', on: target };
  }
}

const CONSEQUENCES: Record<EffectKind, string[]> = {
  x2: [
    'Les acheteurs se battent, poliment, devant la criée.', 'À la criée, un monsieur a proposé sa voiture. Avec le plein.', 'On en réserve déjà pour des mariages qui n’ont pas eu lieu.',
    'La file d’attente a maintenant son propre code postal.', 'Les prix montent si vite qu’ils ont le vertige.', 'Même les mouettes sortent leur carte bancaire.',
  ],
  half: [
    'À la criée, on brade et on regarde ses chaussures.', 'Deux achetés, trois offerts, et on vous raccompagne.', 'Le crieur ne crie plus, il s’excuse.',
    'Les étiquettes ont été corrigées au stylo rouge, deux fois.', 'On en trouve maintenant au rayon « on ne sait plus quoi en faire ».', 'Un client a négocié sans même parler.',
  ],
  ban: [
    'Plus personne n’en veut, même avec un ruban.', 'Même la caisse automatique a dit non.', 'À la criée, c’est gratuit. On nous en a quand même rendu.',
    'Le mot même fait tousser les vendeurs.', 'Les invendus occupent désormais trois chaises en réunion.', 'Un acheteur a hésité. Sa famille l’a ramené à la maison.',
  ],
  birth: [
    'Côté bassins, l’ambiance est très romantique.', 'Un violoniste a été aperçu près des pompes.', 'Les bassins ont tamisé la lumière.',
    'On manque déjà de prénoms.', 'La maternité de la baie recrute, y compris des pères.', 'Il y a des cœurs dans les bulles.',
  ],
  death: [
    'Le moral des bassins est au plus bas, et le reste aussi.', 'Dans l’eau, beaucoup ont préféré partir vivre ailleurs.', 'Une évasion collective se prépare, avec des valises.',
    'Les bassins se vident sans un mot, juste un « plouf ».', 'Des pancartes « Bail à céder » flottent en surface.', 'On a retrouvé une lettre : « Ne nous cherchez pas. »',
  ],
  tax: [
    'L’État a flairé l’occasion et créé une taxe avant midi.', 'Une taxe est née. Elle a déjà les yeux de son père, le ministre.', 'Le percepteur Yvon Kréancier est arrivé avant la nouvelle.',
    'Il faudra payer, puis signer pour dire que ça va.', 'Le Trésor public remercie tout le monde, surtout vous.', 'La taxe est provisoire, comme celle de 1954.',
  ],
  grant: [
    'Une subvention est tombée. Personne n’a retrouvé le formulaire.', 'L’État verse une prime et demande qu’on ne pose pas de questions.', 'Un chèque géant a été remis. Il ne passe pas la porte.',
    'De l’argent public a été vu courant vers les bassins.', 'La mairie débloque un budget. Il était coincé derrière un radiateur.', 'Une aide arrive, avec une photo du préfet.',
  ],
  control: [
    'Les inspecteurs ont mis leurs bottes propres.', 'L’inspectrice Sylvie Gilance a taillé tous ses crayons.', 'Un contrôle surprise est annoncé pour ce soir, 19 h.',
    'Les blouses blanches ont garé leur camionnette de travers.', 'On conseille de ranger tout ce qui brille.', 'Des gens très calmes posent des questions très calmes.',
  ],
};

/** Pour une couleur, la chute vise toujours le marché, jamais les crevettes. */
const FASHION = [
  'Le marché a suivi, sans savoir qui.', 'Demain, il jurera n’avoir jamais dit ça.', 'Les acheteurs hochent la tête. Personne n’a écouté.',
  'Trois experts confirment. Ils parlaient d’autre chose.', 'La bourse a changé d’avis pendant cette phrase.', 'Un acheteur a demandé pourquoi. On l’a applaudi.',
];

export function compose(source: Source, target: Target, kind: EffectKind): GameEvent {
  const good = GOOD.includes(kind);
  const forms = formsOf(target);
  const endings = 'color' in target ? FASHION : CONSEQUENCES[kind];
  const text = (good ? source.up : source.down).replace(/\{(les|des|aux)\}/g, (_, form: 'les' | 'des' | 'aux') => forms[form]);
  return {
    id: `gen:${source.id}:${Object.values(target)[0]}:${kind}`,
    icon: source.icon,
    title: good ? source.upTitle : source.downTitle,
    body: `${capital(text)} ${endings[(SOURCES.indexOf(source) + TARGETS.findIndex((t) => String(Object.values(t)[0]) === String(Object.values(target)[0]))) % endings.length]}`,
    effects: [effectFor(target, kind)],
  };
}

export function allCombinations(): { source: Source; target: Target; kind: EffectKind }[] {
  return SOURCES.flatMap((source) => TARGETS.flatMap((target) => EFFECT_KINDS.filter((kind) => compatible(target, kind) && (source.mild || GOOD.includes(kind) || !('color' in target))).map((kind) => ({ source, target, kind }))));
}
