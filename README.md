# Les Crevettes de Compète

Un jeu de société d'ambiance, de 4 à 12 joueurs, chacun sur son téléphone, en moins de 30 minutes. On élève des crevettes, on les vend au bon moment, et on se fait des crasses anonymes.

Le site est statique : la partie tourne sur le téléphone de l'hôte, les autres s'y connectent directement.

## Jouer

1. L'hôte touche **Créer une partie**, puis partage le code à 4 lettres, le lien ou le QR code.
2. Chacun choisit un pseudo et une crevette.
3. À chaque manche : le JT annonce l'événement, chacun fait **2 choix secrets**, puis tout est révélé.
4. Aux manches 2, 5 et 7, la table vote **après** les choix secrets : le résultat s'applique aussitôt et peut tout chambouler.
5. À chaque manche, une personne annonce ce qu'elle vendra. Elle peut mentir : la table le saura.
6. La dernière manche est une grande finale : prix doublés, triplés pour les moins riches.
7. La plus grosse caisse à la fin gagne : ce qui n'est pas vendu ne compte pas.

**L'hôte garde le jeu ouvert à l'écran.** S'il change d'application, la partie se met en pause et repart à son retour, même après un rechargement.

### Apprendre avant de jouer

**Apprendre à jouer**, sur l'accueil, lance trois manches guidées contre des robots, en deux minutes. L'adresse du site suivie de `#tuto` y mène directement : pratique à envoyer la veille. Quand la vraie partie commence, l'entraînement se ferme tout seul.

### Avant la première soirée

Fais une répétition de cinq minutes avec deux ou trois vrais téléphones, sur le Wi-Fi du jour J. C'est la seule chose que les tests automatiques ne vérifient pas.

### Avec une télé

Sur la télé, ou un ordinateur branché dessus, ouvre le site, choisis **Cet écran est la télé** et tape le code de la table. Elle affiche le QR code, le chrono, le JT, la commande du jour, ce qui attend dans les frigos (sans dire chez qui), les votes, les révélations et le podium. Elle ne compte pas comme un joueur et ne montre aucun secret. On peut la brancher ou l'éteindre en pleine partie.

Pour essayer seul, crée une partie et ajoute des robots avec le bouton **+** du salon.

## Mettre en ligne

1. Crée un dépôt **public** vide sur GitHub.
2. Dans ce dossier :

   ```bash
   git init -b main
   git add .
   git commit -m "feat: crevettes et coups bas"
   git remote add origin https://github.com/TON-COMPTE/TON-DEPOT.git
   ```

3. Sur GitHub : **Settings → Pages → Source : GitHub Actions**.
4. `git push -u origin main`

Ensuite, chaque envoi sur `main` lance les tests puis met le site à jour tout seul.

## Développer

```bash
npm install
npm run dev        # affiche aussi l'adresse à ouvrir sur un téléphone du même Wi-Fi
npm test           # règles, événements et arbitre
npm run test:e2e   # plusieurs téléphones simulés dans Chrome, demande internet
node scripts/monkey.mjs http://localhost:4173/ chromium 3 5   # un singe joue sur de vrais navigateurs (après npm run build et npx vite preview)
FUZZ=4000 node scripts/test.mjs tests/robust.test.ts          # 4 000 parties chaotiques sur l'arbitre
npm run simulate   # parties entre robots pour l'équilibrage
npx tsx scripts/phrases.ts 30   # relire des événements au hasard
npx tsx scripts/table.ts journal.jsonl 5311 Ana,Lou,Max,Zoé   # une table en mode texte, pour faire jouer des agents
```

| Dossier | Rôle |
| --- | --- |
| `src/config.ts` | **Tous** les chiffres d'équilibrage |
| `src/content/` | Tous les textes : événements, lois, trophées, formulaires |
| `src/engine/` | Règles pures, sans réseau ni écran |
| `src/bots/` | Robots, qui n'ont que la vue d'un joueur ordinaire |
| `src/net/` | Arbitre chez l'hôte et connexions PeerJS |
| `src/ui/`, `src/styles/` | Écrans, dessins, bassin animé, sons |

Les choix faits là où le brief laissait une question ouverte sont dans [docs/DECISIONS.md](docs/DECISIONS.md).

## Limites connues

- La mise en relation passe par le serveur public gratuit de [PeerJS](https://peerjs.com). S'il est en panne, personne ne peut rejoindre ; les parties en cours continuent.
- Certains réseaux mobiles ou d'entreprise bloquent les connexions directes. Mettre tout le monde sur le même Wi-Fi règle presque toujours le problème. Sinon, ajoute un relais TURN dans `src/net/peer.ts`.
- Le navigateur intégré de certaines télés est trop ancien pour se connecter aux téléphones. Dans ce cas, branche un ordinateur sur la télé.
- Si l'hôte ferme définitivement son navigateur, la partie s'arrête.
- L'hôte arbitre depuis son téléphone : quelqu'un qui sait modifier le code pourrait tricher.
