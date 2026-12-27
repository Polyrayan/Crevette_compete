// Événements écrits à la main. next : suite obligatoire à la manche suivante.
// chained : ne sort que comme suite d'un autre événement.
import type { Color, Effect, GameEvent, Quality, Species, Target } from '../engine/types';
import { COLOR_LABEL, COLORS } from './labels';

const all: Target = { who: 'all' };
const sp = (species: Species): Target => ({ species });
const q = (quality: Quality): Target => ({ quality });
const price = (on: Target, x: number): Effect => ({ k: 'price', on, x });
const ban = (on: Target): Effect => ({ k: 'ban', on });
const birth = (on: Target, x: number): Effect => ({ k: 'birth', on, x });
const death = (on: Target, share: number): Effect => ({ k: 'death', on, share });
const tax = (on: Target, amount: number): Effect => ({ k: 'tax', on, amount });
const grant = (on: Target, amount: number): Effect => ({ k: 'grant', on, amount });
const control = (on: Target): Effect => ({ k: 'control', on });

export type ScriptedEvent = GameEvent & { chained?: boolean; minRound?: number };
const e = (id: string, icon: string, title: string, body: string, effects: Effect[], extra: Partial<ScriptedEvent> = {}): ScriptedEvent => ({ id, icon, title, body, effects, ...extra });

const SINGLES: ScriptedEvent[] = [
  // Météo et nature
  e('canicule', '☀️', 'Canicule : les bassins réclament des glaçons', 'L’eau est à 31 degrés. Les crevettes ont sorti les transats et se tiennent par la pince.', [birth(all, 2)], { next: 'orage', hint: 'Le ciel devient tout noir.' }),
  e('orage', '⛈️', 'Orage : le ciel présente la facture de la canicule', 'Les transats se sont envolés. Une crevette a été vue passant au-dessus de la mairie, digne.', [death(all, 0.2)], { chained: true }),
  e('maree-noire', '🛢️', 'Marée noire : le pétrolier « Tout Va Bien » a coulé', 'Le capitaine assure avoir « juste un peu touché le bord ». Le bord de quoi, il ne sait plus.', [death(q('bio'), 0.4)], { next: 'nettoyage', hint: 'On cherche des bénévoles avec des éponges.' }),
  e('nettoyage', '🧽', 'Grand nettoyage : la baie sent le citron', 'Dix mille bénévoles ont tout frotté. Même les mouettes brillent. Elles détestent.', [price(q('bio'), 1.5)], { chained: true }),
  e('tempete', '🌬️', 'Tempête Jean-Michel : il voulait juste dire bonjour', 'Des rafales à 140 km/h. Le port a changé de commune.', [death(sp('moule'), 0.4), price(sp('moule'), 2)]),
  e('crabes', '🦀', 'Invasion de crabes : ils sont venus de côté', 'Personne ne les a vus arriver, car tout le monde regardait en face.', [death(sp('crevette'), 0.25)], { next: 'crabes-fin', hint: 'Les crabes regardent leur montre.' }),
  e('crabes-fin', '🧳', 'Les crabes s’en vont et laissent un pourboire', 'Ils remercient la baie pour l’accueil et notent le séjour quatre étoiles sur cinq.', [grant(all, 20)], { chained: true }),
  e('gel', '🧊', 'Coup de froid : on patine sur les bassins', 'Les huîtres portent un bonnet. Certaines refusent de l’enlever à table.', [birth(all, 0.5), price(sp('huitre'), 1.5)]),
  e('meduses', '🪼', 'Les méduses ouvrent un restaurant', 'Le concept : personne ne voit le serveur. Trois mois d’attente.', [price({ level: 1 }, 0.5)]),
  e('mouettes', '🐦', 'Les mouettes se syndiquent', 'Elles exigent des frites plus longues et une pause de midi à 14 h.', [{ k: 'noTricks' }]),
  e('baleine', '🐋', 'Une baleine s’est garée dans la baie', 'Elle ne gêne pas, dit-elle. Les touristes arrivent par trains entiers.', [price(all, 1.5)]),
  e('pleine-lune', '🌕', 'Pleine lune : personne ne dort, tout le monde complote', 'Les jumelles sont en rupture de stock. Les alibis aussi.', [{ k: 'trickCost', x: 0.5 }]),
  e('plancton', '🦠', 'Le plancton est particulièrement réussi cette année', 'Les gourmets parlent de notes boisées. Les moules parlent la bouche pleine.', [birth(sp('moule'), 2), birth(sp('huitre'), 2)]),
  e('requin', '🦈', 'Un requin aperçu ! C’était un pédalo', 'Trop tard : les saumons ont déménagé chez des amis.', [price(sp('saumon'), 2)], { minRound: 5 }),

  // Marché et mode
  e('routiers', '🚚', 'Grève des routiers : la baie découvre la brouette', 'Un éleveur a tenté la livraison à dos de poney. Le poney négocie.', [price(all, 0.5)], { next: 'reprise', hint: 'On entend des klaxons au loin.' }),
  e('reprise', '📯', 'Les camions repartent : la France avait faim', 'Les clients embrassent les chauffeurs, puis les glacières, puis les chauffeurs.', [price(all, 1.5)], { chained: true }),
  e('noel', '🎄', 'Noël est avancé, le Père Noël avait un empêchement', 'Il fallait poser ses congés plus tôt. Les plateaux de fête partent par palettes.', [price({ level: 2 }, 1.5), price(sp('huitre'), 1.5)]),
  e('regime', '🥗', 'La France se met au régime à 9 h, craque à 11 h', 'Entre les deux, tout ce qui était simple et nature a été acheté.', [price({ level: 0 }, 2)]),
  e('micro-ondes', '📡', 'Panne mondiale de micro-ondes', 'Des millions de gens découvrent la casserole. Certains la caressent.', [price({ level: 1 }, 2)]),
  e('crise-luxe', '💎', 'Le luxe est « vulgaire », dit une dame très chère', 'La baronne Apolline de Montcornichon ne jure plus que par le torchon.', [price({ level: 2 }, 0.5)], { next: 'retour-luxe', hint: 'Une baronne a été vue au rayon caviar.' }),
  e('retour-luxe', '🥂', 'La baronne a changé d’avis : le torchon grattait', 'Le luxe est de retour. Les dorures aussi. Il en reste dans les cheveux.', [price({ level: 2 }, 1.5)], { chained: true }),
  e('mariage', '💍', 'Mariage géant : 4 000 invités et une seule table', 'Les mariés ont dit « on fera simple ». Le traiteur est injoignable.', [price(all, 1.5)]),
  e('etude-sante', '🧠', 'Étude : les crevettes rendraient intelligent', 'Le professeur Zouc l’affirme, un bol de crevettes sur la tête.', [price(sp('crevette'), 2)], { next: 'etude-dementie', hint: 'Le professeur Zouc relit ses notes.' }),
  e('etude-dementie', '🙈', 'Étude démentie : le professeur avait mal lu', 'Il fallait lire « crêpes ». Les scientifiques se penchent sur le sirop.', [price(sp('crevette'), 0.5)], { chained: true }),
  e('boom-moules', '🍟', 'La Belgique a faim', 'Un pays entier s’est mis à table en même temps. Les friteuses sont en alerte.', [price(sp('moule'), 2)]),
  e('allergie', '🤧', 'Une star éternue près d’une huître', 'L’acteur Brice Mâchoire précise qu’il avait un rhume. Personne n’écoute la fin.', [price(sp('huitre'), 0.5)]),
  e('perles', '📿', 'La perle revient à la mode, surtout chez les bouledogues', 'Le salon Toutou Chic dévalise les parcs à huîtres.', [{ k: 'pearls', x: 4 }]),
  e('vegan', '🥕', 'Le steak de crevette sans crevette fait un carton', 'Il contient des traces de crevette, « pour le goût ». Le marché tremble.', [ban({ level: 1 })]),
  e('bio-mode', '🌿', 'Tout doit être bio, même les parkings', 'Le maire a planté du persil sur le rond-point et refuse d’en parler.', [price(q('bio'), 1.5), price(q('toxique'), 0.5)]),
  e('fluo', '🪩', 'La mode est au fluo : le toxique se porte en soirée', 'Les clients trouvent pratique de voir leur dîner dans le noir.', [price(q('toxique'), 2)], { next: 'fluo-fin', hint: 'Certains clients brillent encore un peu.' }),
  e('fluo-fin', '💡', 'Les clients du fluo n’ont plus besoin de lampe', 'Ils vont bien, ils éclairent. Les inspecteurs, eux, ont des questions.', [control(all)], { chained: true }),
  e('normal', '😐', 'Journée nationale du normal', 'Un défilé correct, un discours passable, un buffet honnête. Ovation tiède.', [price(q('normal'), 2)]),
  e('barquette', '📦', 'La barquette familiale est de retour', 'Contient 40 portions, dont une qui disparaît toujours avant la caisse.', [{ k: 'bigLots', x: 2 }]),
  e('criee', '🔔', 'Le crieur de la criée a perdu sa voix', 'Il vend en langue des signes. Un monsieur qui se grattait a acheté un chalutier.', [price(all, 0.75)]),
  e('soldes', '🏷️', 'Soldes flottants, puis soldes coulants', 'Une cliente a acheté le vendeur. Il était à moins 50 %.', [price(all, 0.75), birth(all, 2)]),
  e('emission', '🍳', '« Top Chaudron » arrive dans la baie', 'Le jury exige du cuisiné, du dressé, du flambé. Les pompiers font partie du jury.', [price({ level: 1 }, 1.5), price({ level: 2 }, 1.5)]),

  // État et règlements
  e('norme-ue', '🇪🇺', 'Norme européenne : les bassins doivent être rectangulaires, mais ronds', 'La brochure fait 900 pages. Le résumé, 1 200.', [tax(all, 15)], { next: 'norme-annulee', hint: 'À Bruxelles, quelqu’un cherche une gomme.' }),
  e('norme-annulee', '🗑️', 'La norme est annulée : c’était un brouillon', 'Bruxelles rembourse, avec un petit mot et des chocolats.', [grant(all, 25)], { chained: true }),
  e('fisc', '🧾', 'Erreur du fisc : un zéro en trop', 'Le percepteur Yvon Kréancier reconnaît avoir « été un peu généreux avec le clavier ».', [tax({ who: 'richest' }, 60)], { next: 'fisc-excuse', hint: 'Au fisc, on cherche une virgule.' }),
  e('fisc-excuse', '💐', 'Le fisc s’excuse, et c’est très gênant pour tout le monde', 'Yvon Kréancier a envoyé des fleurs, à déclarer avant le 15.', [grant(all, 20)], { chained: true }),
  e('subvention', '💶', 'Subvention surprise : il fallait finir le budget', 'Il restait de l’argent dans un tiroir. Le tiroir a été félicité.', [grant(all, 30)]),
  e('solidarite', '🤝', 'La baie organise un loto pour les petits bassins', 'Le gros lot était un jambon. Il a été converti, avec regret.', [grant({ who: 'poorest' }, 60)]),
  e('inspection', '🥾', 'Grande inspection : les bottes sont cirées', 'L’inspectrice Sylvie Gilance contrôle même les bassins en photo.', [control(all)]),
  e('taxe-bassin', '🫧', 'Taxe sur les bulles', 'Chaque bulle doit être déclarée avant d’éclater. L’administration recrute.', [tax(all, 20)]),
  e('elections', '🗳️', 'Élections : tous les candidats adorent les crevettes', 'Ils en ont mangé sur douze marchés. Trois sont devenus roses.', [price(sp('crevette'), 1.5)]),
  e('police', '🚨', 'La police patrouille en pédalo', 'La poursuite la plus longue a duré quatre mètres.', [{ k: 'noTricks' }], { next: 'police-fin', hint: 'Le pédalo de la police prend l’eau.' }),
  e('police-fin', '🛟', 'Le pédalo de la police a coulé', 'Les agents vont bien. Leur autorité, moins.', [{ k: 'trickCost', x: 0.5 }], { chained: true }),
  e('toxique-loi', '⚠️', 'Une étiquette « Contient du bizarre » devient obligatoire', 'Elle est très jolie. C’est bien le problème.', [price(q('toxique'), 0.5)]),
  e('sieste', '😴', 'La sieste devient obligatoire', 'Le décret a été signé allongé. Les crevettes appliquent avec zèle.', [birth(all, 0.5), grant(all, 20)]),

  // Absurde
  e('ovni', '🛸', 'Un ovni achète tout le stock et paie avec une chaussure', 'La chaussure vaut une fortune. C’est la gauche.', [price(all, 1.5)]),
  e('lettre', '💌', 'Une crevette écrit au président', 'Il a répondu. Elle est déçue par le style.', [price(sp('crevette'), 1.5), birth(sp('crevette'), 0.5)]),
  e('yoga', '🧘', 'Le yoga des moules envahit les plages', 'La position principale : rester fermé. Tout le monde y arrive.', [birth(sp('moule'), 2)]),
  e('saumon-retour', '🎽', 'Les saumons remontent le courant, puis l’autoroute', 'Le péage leur a fait un tarif groupe.', [birth(sp('saumon'), 2)], { minRound: 5 }),
  e('jumelage', '🎉', 'La baie se jumelle avec une piscine municipale', 'Échange culturel : ils ont le bonnet obligatoire, nous avons les frites.', [grant(all, 15), birth(all, 1.5)]),
  e('musee', '🖼️', 'Une boîte vide vendue 3 millions au musée', 'L’artiste Klaus Trophobe y voit « le silence de la sardine ».', [price({ level: 2 }, 2)]),
  e('coupure', '🕯️', 'Coupure de courant : tout le monde mange froid', 'Le romantisme progresse. La cuisine, non.', [ban({ level: 1 }), price({ level: 0 }, 1.5)]),
  e('trefle', '🍀', 'Journée porte-bonheur : il ne s’est rien passé', 'Les experts appellent ça « une excellente nouvelle ».', []),
];

const RUMORS: Record<Color, [string, string, string]> = {
  rose: ['Le rose serait « trop rose », selon un nuancier', 'Le nuancier était posé à l’envers.', 'Le nuancier fait son autocritique'],
  bleue: ['On ne verrait pas les bleues sur une assiette bleue', 'Personne n’a pensé à changer d’assiette.', 'Quelqu’un a changé d’assiette'],
  noire: ['Les noires ne seraient pas assorties aux rideaux du ministère', 'Les rideaux, eux, ne sont assortis à rien.', 'Le ministère change de rideaux'],
  doree: ['Les dorées déclencheraient les portiques d’aéroport', 'Les vendeurs de portiques n’ont pas démenti.', 'Les portiques étaient débranchés'],
  albinos: ['Les albinos feraient de l’ombre à la mayonnaise', 'Contactée, la mayonnaise refuse de commenter.', 'La mayonnaise dément tout'],
};

/** Pour chaque couleur : une rumeur absurde, puis le retour de bâton à la manche suivante. */
const COLOR_STORIES: ScriptedEvent[] = COLORS.flatMap((color) => {
  const { many } = COLOR_LABEL[color];
  const [title, body, comeback] = RUMORS[color];
  return [
    e(`rumeur-${color}`, '🗣️', title, `${body} Du jour au lendemain, le marché n’en veut plus. Aucune raison valable n’a été trouvée, malgré des recherches.`, [ban({ color })], { next: `retour-${color}`, hint: 'Le marché commence à se sentir un peu bête.' }),
    e(`retour-${color}`, '🔄', `${comeback} : on s’arrache les ${many}`, 'Ceux qui n’en voulaient plus hier font la queue depuis l’aube. Ils disent avoir toujours cru en elles.', [price({ color }, 2)], { chained: true }),
  ];
});

const COLOR_LAWS: ScriptedEvent[] = [
  e('se-valent', '⚖️', 'Loi : « Toutes les crevettes se valent »', 'Votée à l’unanimité, moins un député qui cherchait les toilettes. Les vendeurs de nuanciers manifestent.', [{ k: 'sameColors' }, price(sp('crevette'), 1.5)]),
  e('arc-en-ciel', '🌈', 'Le plateau arc-en-ciel fait fureur', 'Les clients ont remarqué qu’un assortiment, c’est joli. Il aura fallu une commission de quarante experts.', [{ k: 'diversity' }]),
];

export const SCRIPTED: ScriptedEvent[] = [...SINGLES, ...COLOR_STORIES, ...COLOR_LAWS];
export const isColorEvent = (event: GameEvent): boolean =>
  event.effects.some((x) => x.k === 'sameColors' || x.k === 'diversity' || ('on' in x && 'color' in x.on));
