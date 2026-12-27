// Ce que la table lit quand un coup bas est révélé. Plusieurs versions par issue, jouées à tour de rôle.
export type Outcome =
  | 'blocked' | 'theft' | 'theftEmpty' | 'poison' | 'poisonEmpty' | 'reviews' | 'reviewsIdle' | 'sabotage' | 'repair' | 'spy' | 'fraudYes' | 'fraudNo';

/** {x} est remplacé par ce qui a été perdu ou payé. */
export const OUTCOMES: Record<Outcome, string[]> = {
  blocked: [
    'Il y avait déjà la queue devant le bassin. Les suivants ont pris un ticket et sont repartis.',
    'Trop de monde dans les buissons. On s’est excusé, puis on est rentré.',
    'Le planning des mauvais coups était complet. Repassez demain.',
  ],
  theft: [
    '{x} en moins. Sur place : une épuisette et un mot, « Merci ».',
    '{x} en moins. Des traces de bottes mènent à d’autres traces de bottes.',
    '{x} en moins. La caméra n’a filmé qu’un très gros bonnet.',
    '{x} en moins. Le chien de garde a été payé en croquettes.',
    '{x} en moins. Elles auraient suivi quelqu’un « qui avait l’air gentil ».',
    '{x} en moins. Le voleur a refermé la porte et arrosé les plantes.',
    '{x} en moins. Un témoin décrit « quelqu’un de mouillé ».',
    '{x} en moins. Un reçu a été laissé, signé d’un gribouillis.',
  ],
  theftEmpty: [
    'Le bassin était vide. Le voleur est reparti avec une botte.', 'Rien à prendre. Le voleur a laissé un euro, par pitié.', 'Bassin vide. Il a volé le panneau « Bassin vide ».',
    'Rien dans l’eau. Le voleur a nettoyé le filtre, pour ne pas être venu pour rien.',
  ],
  poison: [
    'Quelqu’un a « assaisonné » le bassin : {x} en moins.',
    'Une soupe de cantine a été versée dans l’eau. {x} en moins, sans laisser d’adresse.',
    'L’eau sent le pied et le romarin. {x} en moins.',
    'On a retrouvé une louche et aucun remords. {x} en moins.',
    'Une main inconnue a ajouté « juste une pincée ». {x} en moins.',
    'Le bassin a eu droit à la soupe de tante Huguette. {x} en moins.',
    'L’eau a changé de couleur, puis d’avis. {x} en moins.',
  ],
  poisonEmpty: [
    'Le bassin était vide. Le bouillon a surpris une chaussette.', 'Personne dans l’eau. Une algue porte plainte.',
    'Bouillon versé dans un bassin désert. Le carrelage n’a pas aimé.',
  ],
  reviews: [
    '« Bassin humide, je ne recommande pas. » 412 avis identiques ont divisé ses ventes par deux.',
    '« Mon chat a fait la moue. » Une étoile sur cinq, et des ventes divisées par deux.',
    '« J’avais commandé une perceuse. » L’avis est faux, la chute des ventes est vraie : moitié moins.',
    '« Accueil froid, crevettes aussi. » Les clients ont lu. Les ventes sont divisées par deux.',
    '« Trop de pattes. » Les clients ont hoché la tête. Ventes divisées par deux.',
    '« Ça sent la mer, c’est louche. » L’avis a reçu 900 pouces. Ventes divisées par deux.',
    '« Je n’y suis jamais allé, mais c’était pire. » Ventes divisées par deux.',
  ],
  reviewsIdle: [
    '412 mauvais avis publiés, mais rien n’était à vendre. Ils attendront la prochaine vente.', 'Des avis terribles sur un étal fermé. Le critique a noté la porte, et il reviendra.',
    'Les faux avis sont arrivés avant la marchandise. Ils patientent, bras croisés.',
  ],
  sabotage: [
    'Un boulon a disparu. Une action de la manche est partie avec.',
    'La machine fait « pouêt ». Une action est perdue.',
    'Quelqu’un a remplacé la notice par une recette de quiche. Une action est perdue.',
    'Tout est monté à l’envers, avec beaucoup de soin. Une action est perdue.',
    'Une chaussette a été retrouvée dans le moteur. Une action est perdue.',
    'La machine tourne à l’envers et range tout. Une action est perdue.',
    'Le bouton « marche » a été repeint en « arrêt ». Une action est perdue.',
  ],
  repair: [
    'La pompe fait « glouglou-clac ». Réparation : {x}.', 'Le tuyau a été noué, avec un joli ruban. Réparation : {x}.', 'La pompe tourne, mais dans la cuisine du voisin. Réparation : {x}.',
    'Un gant de toilette bouchait tout. Réparation : {x}.',
    'La pompe joue maintenant de l’accordéon. Réparation : {x}.',
  ],
  spy: [
    'Un buisson avec des jumelles a été vu devant ses bassins. Le buisson prenait des notes.',
    'Un facteur est passé onze fois. Il n’avait pas de courrier.',
    'Un épouvantail a éternué. Il connaît maintenant tous ses comptes.',
    'Une poubelle a changé trois fois de place. Elle avait un carnet.',
    'Un faux touriste a photographié le bassin 200 fois. Le vrai coucher de soleil était derrière.',
    'Un cerf-volant est resté deux heures au-dessus des bassins. Il a tout noté.',
  ],
  fraudYes: [
    'La lettre disait vrai : l’eau brille. Amende : {x}. L’auteur touche une prime.',
    'Les inspecteurs ont lu le rapport à la lumière du bassin. Amende : {x}, et une prime pour l’auteur.',
    'Une grenouille leur a répondu, en deux langues. Amende : {x}, et une prime pour l’auteur.',
    'L’éprouvette a fait « ding ». Amende : {x}, et une prime pour l’auteur.',
    'L’inspectrice a éteint sa lampe : on y voyait très bien. Amende : {x}, et une prime pour l’auteur.',
  ],
  fraudNo: [
    'Les inspecteurs n’ont trouvé que de l’eau propre et un peu de gêne. L’auteur de la lettre paie les frais.',
    'Fausse alerte : c’était une lampe de poche. L’auteur de la lettre paie les frais.',
    'Tout est propre, même sous le tapis. L’auteur de la lettre paie les frais.',
    'L’eau était si propre que l’inspecteur s’est recoiffé dedans. L’auteur de la lettre paie les frais.',
    'Rien de toxique, à part l’ambiance. L’auteur de la lettre paie les frais.',
  ],
};
