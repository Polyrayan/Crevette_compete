# Décisions de conception

Le brief laissait des questions ouvertes. Voici ce qui a été tranché, et pourquoi. Tous les chiffres cités vivent dans `src/config.ts`.

## Règles

| Sujet | Choix | Raison |
| --- | --- | --- |
| Bassins | Un bassin par espèce, chacun avec sa qualité | On voit d'un coup d'œil ce qu'on possède, et mélanger bio et toxique devient une vraie stratégie |
| Transformer | Traite un lot d'animaux et laisse toujours 2 reproducteurs | Sans ça, une seule action pouvait vider un bassin et bloquer le joueur |
| Vendre | Propose la moitié du stock, tout à la dernière manche | Le réglage par défaut ne doit jamais ruiner un débutant |
| Fin de partie | Seule la caisse compte : le stock invendu est perdu. Pas d'embargo voté le dernier soir, et la télé comme les téléphones préviennent une manche avant | Racheté à moitié prix, un luxe gardé au frigo rapportait parfois plus que vendu, et la dernière manche était molle. En cours de partie, le classement compte encore le stock à moitié prix, comme estimation |
| Marché | On compte les vendeurs par espèce, que ce soit brut, cuisiné ou de luxe | Compter par produit laissait la plupart des vendeurs sans concurrence : plus aucune raison de négocier |
| Concurrence | Seul : x 1,5. À deux : x 0,9. À trois : x 0,65. À quatre et plus : x 0,5, quelle que soit la taille de la table. Aucun événement ni aucune loi ne peut suspendre cette règle | À six, deux vendeurs touchaient encore x 1,23 : personne n'avait de raison de céder. Et le « prix fixe » éteignait la concurrence pile aux plus grosses ventes |
| Commande du jour | Une espèce, annoncée la veille, se vend trois fois plus cher en brut ou en cuisiné, jamais en luxe. Elle est choisie parmi celles qu'au moins deux joueurs élèvent, et annulée si l'espèce est interdite à la vente | Tout le monde est tenté par le même étal, donc on se surveille et on ment. À x 2, un plat commandé (x 6) valait moins qu'un luxe (x 9) : six joueuses sur six l'ont ignorée. À x 3, il vaut autant, avec une action de moins |
| Télé | Elle regarde la partie avec le code, sans prendre de place. L'hôte lui envoie une vue à part, sans caisse, stock, choix ni coupable | Un plateau commun, qui reste facultatif : les téléphones montrent toujours tout |
| Saumon | Prix de base 30 €, bassin à 220 € | À 45 €, deux joueuses ont gagné la partie en une seule vente |
| Parole | À chaque manche, une personne annonce sur son téléphone, et à voix haute, ce qu'elle vendra : une espèce, ou rien. Elle a le droit de mentir. Après les étals, une carte confronte l'annonce aux ventes et tamponne « Menti ! » ou « Parole tenue » | Pendant les choix, tout le monde regarde son écran : il fallait une raison de parler. Les meilleurs moments cités par les testeuses étaient presque tous des mensonges découverts |
| Impôts | Chaque soir, sur les ventes du jour seulement : 40 % pour le premier du classement affiché (caisse et stock estimé), de moins en moins ensuite, rien pour le dernier. Le taux est connu avant de vendre. Le décret « les riches paient plus » le porte à 50 % | Taxer toute la caisse reprenait plusieurs fois le même argent et poussait à se cacher. Une cagnotte reversée aux moins riches a été essayée puis retirée : six joueuses sur six l'ont jugée trop forte, rester pauvre sans vendre rapportait jusqu'à 57 % d'un score |
| Grande finale | À la dernière manche, tous les prix x 2, et x 3 pour la seconde moitié du classement affiché, nommée à tous dès le JT | Sans impôt sur la caisse, les simulations donnaient la victoire au meneur de l'avant-dernière manche 84 à 91 fois sur 100. Avec la finale : 44 à 62 fois, et un joueur de la seconde moitié gagne 14 à 38 fois sur 100 |
| Naissances | 3 au minimum quand on élève | Une action ne doit jamais être perdue |
| Vol | Cinq bêtes au plus, dont trois plats cuisinés pris en premier, jamais le luxe | Garder du stock devient un vrai risque, sans ruiner deux manches de travail |
| Faux avis | S'ils tombent à plat, ils attendent la prochaine manche où la victime vend, et touchent toutes ses ventes de cette manche, même plusieurs manches plus tard | Ils rataient leur cible plus d'une fois sur deux |
| Frigos | Toute la table voit quels plats cuisinés ou de luxe attendent en réserve et chez combien de joueurs, jamais chez qui ni en quelle quantité | Une joueuse a vendu seule pour 8 910 € de luxe que personne n'avait vu venir. Avec les noms, il n'y aurait plus rien à deviner et les jumelles ne serviraient plus |
| Jumelles | Le dossier reste lisible pendant la manche suivante | Il arrivait trop tard pour servir |
| Coups bas | 2 au maximum par victime et par manche | Personne ne passe sa soirée à servir de cible |
| Enquête | Le résultat est annoncé à toute la table | C'est plus drôle, et la vengeance devient l'affaire de tous |
| Classement final | Caché au dernier bilan, puis révélé du dernier au premier | Le bilan gâchait le podium |
| Votes | Aux manches 2, 5 et 7, après les choix secrets et avant les révélations. Le type de vote est annoncé dès le JT. Ce qui est voté s'applique à la manche en cours : un embargo annule les ventes déjà décidées (la marchandise reste chez son propriétaire), une trêve annule les coups bas sans les faire payer | Voté avant les choix, un vote n'était qu'une règle de plus. Voté après, c'est un coup de théâtre : chacun vote en sachant ce qu'il a joué, sans savoir ce qu'ont joué les autres |
| Flash spécial et référendum | Deux options écrites pour s'opposer sur une même question, jamais avec le même effet, plus un choix mystère : une chance sur deux d'un gros bonus ou d'une catastrophe, tirés après le vote. Le flash est une nouvelle de plus, qui tombe sur la manche en cours ; le JT du lendemain reste tiré normalement | Tirées au hasard, les deux options pouvaient donner exactement la même chose, et voter ne servait à rien |
| Choix mystère | Présent dans le premier ou le deuxième vote de chaque partie | Avec un tirage libre, une partie sur cinq n'en proposait aucun |
| Dernier soir | Le JT n'interdit jamais une vente tirée au sort à la dernière manche | Trois joueuses y ont perdu leur meilleur stock sans pouvoir réagir |
| Tutoriel | Trois manches guidées sur les vrais écrans du jeu, avant ou en attendant la partie | On retient mieux en touchant qu'en lisant, et les règles en bref restent disponibles |
| Durée | 8 manches, ou 5 en version courte | La version courte convient aux enfants et à une première partie |
| Rythme | Option « Tranquille », avec 40 % de temps en plus pour choisir et deux fois plus pour lire | Pour jouer avec des grands-parents ou des lecteurs débutants |

## Satire

- Les personnages sont tous inventés.
- Un événement ne change jamais les crevettes d'une couleur, seulement ce que le marché en pense. Chaque couleur a exactement la même rumeur et le même retour en grâce, et un test le vérifie.
- Les événements négatifs sur une couleur n'utilisent que des sources où l'absurde vient du marché : bug, erreur d'onglet, nuage dessiné par mégarde.

## Tests par profils

Des agents IA ont joué des parties complètes contre des robots, chacun dans un rôle : conceptrice de jeux, joueur de 31 ans, joueuse de 63 ans, enfant de 9 ans et sa mère, puis, sur la version corrigée, joueur de 66 ans, joueuse experte de 32 ans et ado de 14 ans. Leurs retours expliquent une bonne partie des règles ci-dessus. Ce ne sont pas de vraies personnes : l'ambiance autour d'une table, le bluff et les rancunes restent à tester entre humains.

## Technique

- **PeerJS** : il gère la mise en relation et fournit un relais public par défaut, sans serveur à maintenir.
- **L'hôte arbitre tout.** Les autres téléphones envoient des intentions et reçoivent une vue filtrée : les choix secrets et les auteurs de coups bas n'en font pas partie.
- **Preact** plutôt que React : même façon d'écrire, bien plus léger à charger en 4G.
- **Aucune image ni aucun son à télécharger** : dessins en SVG et canvas, sons synthétisés.
- **Aucune panne ne doit figer la table.** Une étape impossible à calculer est retentée, puis abandonnée au profit de la suivante. Un écran qui plante recharge la page et retrouve sa place.
- **Reconnexion** : chaque téléphone garde un jeton de sa place. L'hôte sauvegarde la partie sur son appareil et peut la reprendre après un rechargement.

### La concurrence, testée par six joueuses à la même table

Quatre parties de six joueuses de 32 ans, jouées par des agents IA sans robots, avec `scripts/table.ts`. Elles ne savaient pas ce qui était mesuré.

| | Avant | Prix plus durs à partir de deux vendeuses | Plus « prix fixe » retiré et commande du jour à x 2 | Plus commande à x 3, frigos visibles et nouveaux votes |
| --- | --- | --- | --- | --- |
| Ventes sans concurrente | 8 sur 20 | 4 sur 17 | 3 sur 17 | 6 sur 22 |
| Concurrence ressentie, sur 10 | 3,7 | 4,5 | 6,3 | 6,3 |
| Note du jeu, sur 10 | 6,5 | 6,8 | 7 | 6,5 |
| Manches sans aucune vente | 3 | 1 | 4 | 1 |

Une seule partie par version, avec des agents IA : c'est une tendance, pas une preuve. Dans la deuxième partie, le « prix fixe » est tombé trois fois et les six ont demandé sa suppression.

Dans la troisième, la commande a nourri les annonces et les mensonges, mais presque aucune vente : elle a été relevée à x 3 ensuite.

Dans la quatrième, le marché a repris vie : une seule manche sans vente, et les six ont lu les frigos à chaque manche. La note recule pourtant, surtout à cause des impôts : la même caisse est taxée plusieurs fois, ce qui pousse à stocker sans vendre en fin de partie. Depuis, l'impôt ne touche plus que les ventes du jour, l'invendu ne compte plus à la fin, l'annonce est tamponnée et la dernière manche est une grande finale. Les votes ont aussi été déplacés après les choix secrets.

Une cinquième partie à six a joué cette version : note moyenne 7,6 sur 10 (la meilleure), concurrence ressentie 6,2, deux manches sans vente, six revanches demandées. Le tampon « Menti ! » et la grande finale ont plu aux six. La cagnotte des impôts, essayée dans cette partie, a été retirée ensuite, et le décret du président plafonné à 50 %. Trois limites : aux manches 5 et 6 presque personne ne vendait (trois joueuses gardaient tout pour la finale) ; les votes tirés (trêve, URSSAF, présidence) n'ont annulé aucune vente, donc l'embargo et le flash n'ont été joués que par les tests automatiques ; et **la version sans cagnotte n'a été vérifiée que par des simulations entre robots**.
