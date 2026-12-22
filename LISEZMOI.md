# Aria — table de jeu (aide de jeu non officielle)

> Aide de jeu non officielle. Aria est une création de FibreTigre, publiée par Elder Craft d'après
> l'actual play Game of Rôles produit par Gozulting. Cette application ne remplace pas le livre de
> règles : elle automatise les jets et le suivi de partie. Pour jouer, procurez-vous le livre sur
> [elder-craft.com](https://www.elder-craft.com).

Application gratuite. Fiche de personnage, dés d100 en 3D, carte du monde et plans, équipement, magie,
combat, bestiaire, journal de table, carnet (notes et campagne), outils du MJ, jeu en réseau.

## Lancer une partie (Windows)

Double-clic sur `lancer-partie.bat`, puis tape **1** ou **2** :

- **1. Partie à la maison** : les joueurs sont sur le même Wi-Fi. Ils ouvrent l'adresse affichée
  dans la fenêtre (http://192.168.x.x:3000).
- **2. Partie par Internet** : l'application ouvre elle-même un accès sécurisé (tunnel Cloudflare,
  gratuit, sans compte et sans toucher à ta box). La fenêtre affiche le **lien à envoyer aux
  joueurs** (https://…trycloudflare.com), déjà copié dans le presse-papiers. La première fois,
  l'outil `cloudflared` s'installe tout seul. Le lien change à chaque lancement.

Toi (MJ), tu restes sur http://localhost:3000. Depuis un autre appareil, ajoute `?mj=CODE` à l'adresse
(code affiché au démarrage). La première fois, il installe les dépendances (`npm install`) ; à chaque
lancement, il reconstruit l'application (`npm run build`, quelques secondes). Garde la fenêtre ouverte : la fermer arrête la partie.

Après une modification du code, relance `npm run build` (ou supprime le dossier `dist`).

## Les joueurs

Ils ouvrent l'adresse, donnent leur prénom, puis jouent un personnage préparé par le MJ, lancent la
création guidée ou partent d'une fiche vierge. Chacun ne modifie que ses fiches. Les secrets (jets
cachés, chuchotements, notes privées, intrigues, lieux cachés, PV des adversaires) ne sont jamais
envoyés aux joueurs.

## Sécurité

- **Partie par Internet : mot de passe obligatoire.** S'il n'y en a pas, un mot de passe est créé
  au lancement et affiché dans la fenêtre. Tu peux le changer dans « Outils MJ ».
- Le rôle de MJ est réservé à ce PC (http://localhost:3000) ou au code MJ (8 caractères). Après
  5 codes MJ faux, l'adresse est bloquée 15 minutes.
- Un autre site ouvert dans ton navigateur ne peut pas se connecter à la partie à ta place.
- Les joueurs ne reçoivent jamais les secrets du MJ, et `partie.json` n'est jamais envoyé.
- N'ouvre pas les ports de ta box : le choix 2 n'en a pas besoin. Alternative : **Tailscale**
  (réseau privé entre toi et les joueurs, `http://100.x.y.z:3000`).

## Pare-feu Windows

Au premier lancement, Windows peut demander d'autoriser Node.js : coche **Réseaux privés**.

## Mot de passe de la table

Dans « Outils MJ », tu peux définir un mot de passe : les joueurs devront le saisir pour rejoindre
la partie (ils restent joueurs). Toi, sur ce PC ou avec le code MJ, tu n'en as pas besoin.
Il est enregistré haché dans `partie.json`, jamais en clair.

## Ambiance sonore

Dépose tes fichiers audio (mp3, ogg, wav, m4a) dans le dossier `sons/`, puis « Outils MJ » >
« Ambiance sonore » > « Actualiser ». « Ambiance » joue en boucle, « Effet » joue une fois ;
en réseau, les joueurs entendent la même chose. Voir `sons/LISEZMOI.txt` pour trouver des sons.

## Atelier (armes nommées et améliorations)

Carte « Atelier » sous « Vivre ou survivre » :

- **Affûter / entretenir** : jet de compétence (Artisanat / Construire par défaut) ; réussite = +1 aux
  dégâts pour le prochain combat (le bonus disparaît à l'annonce de fin du combat).
- **Améliorer** (dans un atelier) : 20 % de chance, +10 % à chaque échec, retour à 20 % après une
  réussite (chance propre à chaque arme). Améliorations proposées dans `src/data/atelier.ts`, ou
  « Autre » à décrire (dégâts, attaque, armure ignorée, effet en texte arbitré par le MJ).
- **Forger / inventer** (dans un atelier) : jet de compétence ; réussite = nouvelle arme nommée.
- « Travailler la nuit » : nuit blanche, −10 % à tous les jets jusqu'à « Se reposer ».
- Le coût des matériaux est retiré de la bourse. Chaque résultat va dans le journal : le MJ valide,
  et peut retirer un modificateur avec ✕ sur l'arme. Toute arme peut aussi recevoir un nom.

En combat, les dégâts et l'attaque tiennent compte des modificateurs ; une arme perçante réduit la
protection de la cible.

**Réservé aux artisans** : la carte Atelier n'apparaît que sur la fiche d'un personnage qui a une
compétence spéciale de la catégorie « Artisan » (Forge, Mécanique, Invention, Armurerie, Horlogerie…).
Affûter peut se faire avec n'importe quelle compétence ; les autres projets lancent la compétence
d'artisan. Artisanat / Construire reste une compétence de base, pour les situations imprévues.

## Catégories de métier

Une seule table pour tous les métiers : `src/data/metiers.ts` (Artisan, Médecine, Navigation,
Érudition, Commerce, Nature). Chaque catégorie a ses compétences proposées (avec caractéristiques
liées), les mots qui la font reconnaître dans le nom d'une compétence spéciale, et les mots de
profession qui la font proposer d'office. Une fonction du jeu qui dépend d'un métier demande une
catégorie (`aCompetenceDe(perso, "artisan")` dans `src/regles.ts`). Ajouter un métier = une ligne de
données.

- Création guidée, étape Profession : « Compétences de métier » proposées selon la profession
  (« Forgeron » → Forge cochée d'office), les autres métiers dans « Autres métiers ».
- Fiche : le nom d'une compétence spéciale propose ces compétences (liste) et affiche « Métier : … ».

## Ajustements de compétences (MJ)

En mode MJ, sur une fiche en création ou déverrouillée (« Déverrouiller (MJ) »), le panneau
« Ajuster les compétences (MJ) » sous les compétences permet, hors points bonus :

- **Échange de points** : par exemple −5 en Artisanat, +5 en Voler (demande du joueur, avec son histoire) ;
- **Handicap** : perte définitive de points (blessure, malédiction…) ;
- **Apprentissage** : gain de points (formation auprès d'un maître…) ;
- **Autre** : gain ou perte libre.

Chaque ajustement est noté avec sa raison et sa date, s'affiche sur la fiche (« MJ +5 ») et peut être
annulé. Les joueurs voient l'historique, sans pouvoir le modifier.

## Création libre et pouvoirs

« Création libre » (à côté de « Création guidée », et sur l'écran d'accueil des joueurs) : fiche vierge
où tout se règle à la main (caractéristiques, PV, compétences spéciales, armes, pouvoirs), hors des
règles du livre. La liste de contrôle avertit au lieu de bloquer ; la fiche est soumise au MJ.

Carte « Pouvoirs » : nom, compétence du jet, effet (dégâts, soin, protection, effet décrit, ou passif
qui ajoute de la protection en permanence), dés ou bonus, portée, utilisations par jour (« Nouveau
jour » recharge). Les pouvoirs actifs apparaissent dans les actions de combat.

## Achats et munitions

- **Achats** : « Acheter » dans le catalogue ouvre une fenêtre de validation pour le MJ, qui peut
  marchander le prix (le catalogue donne un prix moyen). En ligne, les demandes des joueurs attendent sur
  le serveur et passent une par une, dans l'ordre d'arrivée ; le serveur retire l'argent et ajoute
  l'objet à la fiche. « Ajouter » (sans payer, pour le butin) reste réservé au MJ en ligne.
- **Munitions** : un seul stock par type, la ligne de l'inventaire (« Flèches × 32 »), dont la quantité est
  le nombre de projectiles. L'arc ne prend que des flèches, l'arbalète que des carreaux. Un lot acheté
  ajoute 20 ; une ligne écrite « flèches 15 » rejoint le stock. Une arme personnalisée à distance choisit
  sa munition (flèches, carreaux ou un nom libre). Les anciennes fiches (carquois et lots de 20) sont
  converties automatiquement.

## Plans de combat dessinés

En plus des fonds générés (forêt, route, plaine, ruelle, taverne, grotte) et des cinq plans du temple
de la sirène, le plateau propose des plans dessinés sur mesure (24 × 18 cases, `src/fonds_lieux.ts`) :

- **Village** : place du puits, maison (intérieur), taverne du gué (salle et réserve, trappe), cave de la
  taverne (l'échelle est sous la trappe).
- **Donjon** (six salles qui se raccordent, sorties marquées « vers … ») : entrée, couloir, salle des
  gardes, cachots, grande salle du boss, salle au trésor secrète (derrière le trône).

## PNJ dans les combats

« + PNJ… » (onglet Combat, MJ) ajoute des PNJ à partir de modèles (villageois, aubergiste, garde,
mercenaire…), un ou plusieurs à la fois, avec un camp :

- **Allié** : se bat aux côtés des joueurs (initiative, tour, vu en entier par les joueurs) ;
- **Neutre (scène)** : figurant d'une scène (taverne, marché…), sans tour de jeu, placé au milieu du
  plateau ; tout le monde peut le viser ; il compte ni comme allié ni comme adversaire dans le bilan ;
- **Ennemi** : un adversaire sans fiche de bestiaire.

« Remplir la scène » ajoute d'un coup une scène toute prête (taverne, marché, place du village,
escorte). Nom, camp, attaque, dégâts et protection se modifient dans la ligne du PNJ.

## Fiche : équipement, compétences spéciales, cartes réservées

- **L'inventaire décide de l'équipement** : les emplacements Arme et Armure ne proposent au joueur que ce
  qu'il possède ; ce que le MJ équipe depuis le catalogue rejoint l'inventaire ; un objet équipé y porte
  la mention « équipé », et le retirer de l'inventaire le déséquipe.
- **Compétences spéciales** (catégorie à part) : un nom, un effet, un score fixé par le MJ (ou aucun jet)
  et, si besoin, des usages par jour, semaine, mois ou campagne (ex. « Petite flamme : 2 fois par
  jour »). Elles n'utilisent ni les caractéristiques ni les points bonus. Le joueur les utilise et les
  lance ; le MJ les crée, les règle et recharge les usages (« Nouveau jour », « Nouvelle semaine »…).
  Les anciennes compétences spéciales gardent leur score, désormais fixe.
- **Cartes réservées** : Magie, Pouvoirs et Compagnons n'apparaissent au joueur que si son personnage en
  a (seul le MJ les donne) ; l'Atelier, que pour les artisans.
- **Achats sur un seul écran** : en mode joueur, la demande attend que le MJ repasse en mode MJ.

## Rechargement (arbalète)

- L'arbalète demande **1 tour** pour être rechargée après chaque tir (choix du MJ, réglable dans
  `src/data/catalogue.ts`, champ `recharge`). Une arme forgée a son propre champ « Recharge (tours) ».
- En combat : après un tir, « Attaquer » est grisé (« à recharger ») et **⟳ Recharger** prend l'action du
  tour. À l'atelier, « Double chambre » ajoute un tir avant de recharger, « Recharge rapide » retire un tour.
- Les créatures du bestiaire armées d'une arbalète suivent la même règle. Hors combat et à la fin d'un
  combat, les armes sont rechargées.
- Le bouton des munitions (carquois) s'appelle désormais « Réapprovisionner +20 ».

## Compagnons : golem et familiers

- Carte « Compagnons » sur la fiche : **+ Golem** (6 PV, protection 1, attaque 40 %, poings 1d3) ou
  **+ Familier** (4 PV, compétence utile Pister 50 %, ne se bat pas par défaut). Sur une fiche validée,
  seul le MJ en ajoute (on les gagne en jeu).
- Au combat (« + Tous les personnages ») : le compagnon qui « se bat aux côtés de son maître » a son pion
  et ses PV, mais **pas de tour à lui** : il agit et se déplace pendant le tour de son maître, **à la place
  de son action** (une seule action pour les deux). À 0 PV, un golem est hors service, un familier s'enfuit.
- Atelier : « Améliorer un golem » (Blindage +1 protection, Renfort +3 PV max, Poings d'acier +1 dégât,
  Engrenages réglés +5 % ; règle de l'inventeur 20 % +10 %/échec) et « Réparer un golem » (jet de
  compétence, tous ses PV).

## Ping et annulation du déplacement

- **Ping** : clic droit, appui long (téléphone) ou Alt + clic sur le plateau, la carte du monde ou un plan.
  Un cercle de la couleur du personnage (doré pour le MJ) apparaît chez tout le monde pendant 3 s ;
  ceux qui regardent ailleurs voient un message. Un ping par seconde au plus, rien n'est enregistré.
- **↩ Annuler le déplacement** (ligne du combat) : pendant son tour, tant que le personnage n'a ni
  attaqué, ni lancé de sort, ni utilisé d'objet, ni esquivé ; le pion revient à sa case du début du
  tour et retrouve tous ses mètres (le sprint est annulé). Le serveur vérifie les mêmes conditions.

## Sur téléphone (joueurs)

Le téléphone, sur le même Wi-Fi, ouvre l'adresse « Joueurs » affichée au démarrage. Sous 640 px de
large : onglets en bas, raccourcis dans la fiche (Dés, Compétences, Armes, Pouvoirs…), compétences et
inventaire en cartes, résultat des dés dans un bandeau, combat en cartes, plateau défilable au doigt.
Le MJ reste sur PC (rien ne change à l'affichage sur ordinateur).

## Sans serveur

`dist/index.html` s'ouvre aussi par double-clic (mode solo, sauvegarde dans le navigateur,
export/import JSON dans « Outils MJ »).

## Développement

| Commande | Rôle |
|---|---|
| `npm run dev` | Vite avec rechargement à chaud (lance aussi `npm start` pour le réseau) |
| `npm run build` | Vérifie les types puis produit `dist/index.html` |
| `npm run typecheck` | Vérification TypeScript seule |
| `npm test` | Tests unitaires (Vitest) : règles (`src/regles.ts`), filtre du serveur (`vue-joueur.cjs`), données — dossier `tests/` |
| `npm start` | Serveur de partie (`server.cjs`) |
| `npm run format` | Mise en forme Prettier (`format:check` pour vérifier seulement) |

Structure :

- `index.html` : squelette de la page (source Vite)
- `src/main.ts` : point d'entrée, initialise les modules dans l'ordre
- `src/state.ts`, `types.ts`, `bus.ts` : état, types, bus d'événements
- `src/sheet.ts`, `equipment.ts`, `atelier.ts`, `pouvoirs.ts`, `libre.ts`, `compagnons.ts`, `persos.ts`, `magic.ts`, `creation.ts` : personnages
- `src/dice*.ts` : dés et animation 3D (three.js)
- `src/map.ts`, `plans.ts`, `show.ts` : carte (Leaflet), plans, « montrer aux joueurs »
- `src/combat.ts`, `bestiary.ts` : combat partagé, bestiaire
- `src/net.ts`, `journal.ts` : réseau, journal / chat
- `src/carnet.ts`, `outils.ts`, `print.ts` : notes, campagne, sauvegardes, générateurs, impression
- `src/data/` : données (lieux, catalogue, origines, professions, langues, générateurs)
- `public/` : carte et plans
- `server.cjs` : serveur Node (WebSocket), filtre ce que voit chaque joueur

## Sauvegardes

La partie est dans `partie.json`. Des copies datées vont dans `sauvegardes/` : au démarrage,
toutes les 20 minutes s'il y a eu des changements, et à la demande (« Outils MJ »).
On peut restaurer une sauvegarde depuis « Outils MJ » (les 60 dernières sont conservées).

## Sources

Données d'équipement et noms des origines et des langues : système Foundry VTT communautaire
« Aria – GOR » (Dilomos, GPL-3.0). Le code de l'application est sous licence GPL-3.0 (fichier `LICENSE`).

## Contenu de la version publique

Avec l'accord d'Elder Craft, cette version reprend les caractéristiques des armes et armures, les noms
d'Aria et de ses régions, et les visuels de carte de l'application Elder Craft. Elle ne contient pas de
textes du livre : pas d'exemples de magie, pas de liste de sortilèges ni de potions (le MJ les saisit),
pas de descriptions des lieux, des origines ni des langues, pas de prétirés ni de capacités
spéciales, pas de détails des écoles de magie (seuls les chiffres utiles aux calculs). Les distances de la carte sont des estimations : la carte n'est pas à
l'échelle exacte.

## Architecture du code (combat et création)

Le combat est rangé en couches dans `src/combat/`, sur le modèle MVC :

| Fichier | Rôle | Dépend de |
|---|---|---|
| `calculs.ts` | calculs purs (cible possible, tour, dégâts subis), testés | règles uniquement |
| `modele.ts` | état du combat et règles : participants, armes, cibles, défenses, armes au sol | calculs |
| `vue.ts` | fabrique le HTML (tableau, cibles, défense, opposition, initiative) | modèle |
| `controleur.ts` | réagit aux clics et au réseau, lance les dés, applique les dégâts | modèle, vue |

Les dépendances vont dans un seul sens (contrôleur → vue → modèle → calculs). `src/combat.ts`
réexporte le tout : le reste de l'application importe toujours depuis `./combat`.

La création de personnage suit le même découpage dans `src/creation/` : `modele.ts` (brouillon,
étapes, règles de création), `vue.ts` (HTML de chaque étape) et `controleur.ts` (ouverture, saisies,
création de la fiche). La vue ne connaît pas le contrôleur : celui-ci s'inscrit auprès d'elle
(`surRendu`) pour brancher ses écouteurs après chaque rendu.

## Deux branches : `public` et `main`

Le code est **identique** sur les deux branches. Seul le dossier `src/data/` diffère :

- `public` : données sans contenu du livre (version diffusable, accord d'Elder Craft) ;
- `main` : données complètes du livre (usage privé : exemples de magie, sortilèges, potions,
  descriptions des lieux…).

Le code s'adapte aux données : une liste vide donne une saisie libre, une liste remplie propose en
plus ses choix (sortilèges de Varna, potions de Kniga, exemples de magie par couleur).

**Travailler** : on développe sur `public`, puis on reporte sur `main` en une commande, sans toucher
aux données privées :

```
git checkout public
git add . && git commit -m "…"
git checkout main
git checkout public -- . ":(exclude)src/data"
git add . && git commit -m "Report depuis public"
npm run build
```

**Publier la version publique** : le dépôt public est un dépôt à part, sans l'historique du dépôt
privé. Après un commit sur `public`, `publier-version-publique.bat` (non versionné) recopie la
branche `public` dans le dossier `public-version/` ; on y vérifie (`npm test`), puis on commit et on
pousse vers le dépôt public. Un fichier supprimé sur `public` est à supprimer aussi à la main dans
`public-version/`.

`lancer-partie.bat` reconstruit l'application à chaque lancement : la version affichée est toujours
celle de la branche en cours. Sans le `.bat`, lancer `npm run build` après un changement de branche.

## Store central

`src/store.ts` est le seul propriétaire de l'état de la partie. Un module ne redessine plus les
autres : il déclare une **action** (`store.agir(nom, sujets, modif)` ou `store.valider(nom, ...sujets)`
après une modification), le store sauvegarde, note l'action dans son journal, puis prévient les
vues abonnées aux sujets touchés (`store.abonner("combat", renderFight)`,
`store.abonner("fiche", renderAll)`). Le store ne connaît ni l'écran ni le navigateur : la sauvegarde
lui est fournie par `state.ts`, et il est testé seul (`tests/store.test.ts`).

Migrés sur le store : combat, création de personnage, ajustements du MJ. Les autres modules
appellent encore `save()` et leurs fonctions d'affichage directement ; ils passeront au store au fil
des modifications, avec le même schéma.

## Qualité du code

- **TypeScript strict** (`"strict": true`) : aucune erreur de compilation (`npx tsc --noEmit`).
  Les données de la partie sont typées dans `src/types.ts` (`Partie`, `Perso`, `Combattant`,
  `EtatCombat`, `Lieu`, `EtatCarte`…). Il reste des `any` explicites, surtout autour du DOM
  (`$()` renvoie un élément quelconque) et de données peu structurées (plateau, documents) :
  à réduire progressivement.
- **Nommage en français** pour tout le code (fonctions, constantes, types) : `afficherCombat`,
  `ajouterCombattant`, `infoCombattant`, `lancerD100`… Les noms des champs enregistrés
  (`pv`, `list`, `turn`, `round`…) et des messages réseau ne changent pas : ils sont stockés dans
  `partie.json` et échangés avec le serveur, les renommer casserait les parties existantes.
- **Tests** : `npm test` (Vitest).

## Accessibilité

Le menu **Affichage** (en haut à droite) regroupe le **thème** (parchemin ou sombre) et l'interrupteur
**Police lisible**, qui passe toute l'application dans une police très
lisible : **Verdana** si elle est installée (Windows, macOS), sinon **Atkinson Hyperlegible**, police
libre (licence OFL) conçue pour les personnes malvoyantes et intégrée à l'application. Les titres
perdent leur police décorative et le texte est plus aéré. Le choix est gardé sur l'appareil.
