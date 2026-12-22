# Aria — table de jeu (aide de jeu non officielle)

[![CI](https://github.com/Helessen/aria-aide-de-jeu-non-officielle/actions/workflows/ci.yml/badge.svg)](https://github.com/Helessen/aria-aide-de-jeu-non-officielle/actions/workflows/ci.yml)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6)
![Licence GPL-3.0](https://img.shields.io/badge/licence-GPL--3.0-blue)

> **Aide de jeu non officielle.** Aria est une création de FibreTigre, publiée par Elder Craft d'après
> l'actual play Game of Rôles produit par Gozulting. Cette application ne remplace pas le livre de
> règles : elle automatise les jets et le suivi de partie. Pour jouer, procurez-vous le livre sur
> [elder-craft.com](https://www.elder-craft.com).

Application web gratuite pour jouer au jeu de rôle **Aria** autour d'une table ou à distance.
Le MJ lance un petit serveur sur son PC ; les joueurs se connectent avec leur navigateur, sur
ordinateur ou sur téléphone.

<!-- Captures d'écran : ajouter ici 2 ou 3 images (fiche, combat, carte), par exemple
![Fiche de personnage](docs/fiche.png) -->

## Fonctions

- **Fiche de personnage** : caractéristiques, 20 compétences, compétences spéciales, équipement,
  bourse, inventaire, export PDF ; création guidée ou libre.
- **Dés d100 en 3D**, critiques, jets cachés du MJ, historique partagé.
- **Combat** : initiative, tour par tour, choix de la cible et de l'arme, dégâts et protection
  calculés, défense en réaction, plateau quadrillé avec pions.
- **Magie** : paquet de cartes de la noble magie (pioche, cartes perdues, folie), sortilèges et
  potions saisis par le MJ.
- **Carte du monde** avec brouillard de guerre, lieux ajoutés par le MJ, mesure des distances
  (estimation).
- **Outils du MJ** : bestiaire, quêtes, journal, carnet, groupes de joueurs, générateurs,
  sauvegardes automatiques.
- **Partie en réseau** : serveur Node.js (WebSocket), mot de passe de table, les secrets du MJ ne
  sont jamais envoyés aux joueurs ; accès par Internet via un tunnel Cloudflare.

## Démarrage rapide

Prérequis : [Node.js](https://nodejs.org) 22 ou plus (version LTS conseillée).

```bash
npm install
npm run build
npm start          # puis ouvrir http://localhost:3000
```

Sous Windows, un double-clic sur `lancer-partie.bat` fait tout cela et propose la partie à la
maison ou par Internet. Mode d'emploi complet : [LISEZMOI.md](LISEZMOI.md).

**Nouveau MJ, pas à l'aise avec l'informatique ?** Le [guide du MJ pas à pas (PDF)](docs/Guide-MJ-Aria.pdf)
explique tout en images : installer Node.js, télécharger l'application, lancer la première partie.

## Développement

| Commande | Rôle |
|---|---|
| `npm run dev` | Serveur Vite avec rechargement à chaud |
| `npm run typecheck` | Vérification TypeScript (mode strict) |
| `npm test` | Tests unitaires (Vitest) |
| `npm run build` | Construit `dist/index.html` (fichier unique) |
| `npm run format` | Mise en forme avec Prettier |

Technologies : TypeScript, Vite, three.js (dés 3D), Leaflet (carte), Node.js + `ws` (réseau),
Vitest. Le code est nommé en français. Architecture détaillée dans [LISEZMOI.md](LISEZMOI.md).

## Contenu repris et crédits

- **Aria** (nom, régions, univers) : FibreTigre et Elder Craft. Avec leur accord, cette version reprend
  les caractéristiques des armes et armures, les noms d'Aria et de ses régions, et les visuels de carte
  de l'application Elder Craft. Elle ne contient pas de textes du livre de règles.
- Données de jeu (équipement, noms des origines et des langues) reprises du système Foundry VTT
  communautaire « Aria – GOR » (Dilomos, GPL-3.0).
- Polices : Cinzel, Alegreya Sans et Atkinson Hyperlegible (SIL Open Font License), via Fontsource.

## Licence

Code sous licence [GPL-3.0](LICENSE). Les noms, l'univers et les visuels d'Aria restent la propriété de
leurs auteurs et éditeurs ; ils ne sont pas couverts par cette licence.
