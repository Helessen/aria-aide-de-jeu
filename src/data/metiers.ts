// Catégories de métier : une seule table pour toutes les professions.
// - competences : compétences spéciales proposées (nom, caractéristiques liées) à la création et sur la fiche ;
// - mots : mots reconnus dans le nom d'une compétence spéciale (sans accents, début de mot) ;
// - professions : mots reconnus dans le nom de la profession, pour proposer la catégorie d'office.
// Une fonction du jeu qui dépend d'un métier demande simplement une catégorie (ex. l'atelier demande « artisan »).
// Ajouter un métier = ajouter une ligne ici, sans toucher au code.

export interface CompetenceMetier {
  n: string;
  c1: string;
  c2: string;
}
export interface CategorieMetier {
  id: string;
  nom: string;
  /** à quoi sert la catégorie dans le jeu */
  sert: string;
  competences: CompetenceMetier[];
  mots: string[];
  professions: string[];
}

export const METIERS: CategorieMetier[] = [
  {
    id: "artisan",
    nom: "Artisan",
    sert: "Atelier : améliorer et forger des armes, améliorer et réparer un golem",
    competences: [
      { n: "Forge", c1: "FOR", c2: "DEX" },
      { n: "Mécanique", c1: "DEX", c2: "INT" },
      { n: "Invention", c1: "INT", c2: "DEX" },
      { n: "Armurerie", c1: "DEX", c2: "FOR" },
      { n: "Horlogerie", c1: "DEX", c2: "INT" },
      { n: "Menuiserie", c1: "DEX", c2: "FOR" },
    ],
    mots: [
      "forge",
      "forgeron",
      "armurier",
      "armurerie",
      "mecanique",
      "mecanicien",
      "ingenierie",
      "ingenieur",
      "invention",
      "inventeur",
      "horlogerie",
      "orfevrerie",
      "serrurerie",
      "menuiserie",
      "ebenisterie",
      "charpenterie",
      "artificier",
    ],
    professions: [
      "forgeron",
      "artisan",
      "automate",
      "mecanicien",
      "inventeu",
      "armurier",
      "horloger",
      "orfevre",
      "menuisier",
      "ingenieur",
    ],
  },
  {
    id: "medecine",
    nom: "Médecine",
    sert: "Soins avancés (à venir)",
    competences: [
      { n: "Médecine", c1: "INT", c2: "DEX" },
      { n: "Chirurgie", c1: "DEX", c2: "INT" },
      { n: "Herboristerie", c1: "INT", c2: "END" },
    ],
    mots: ["medecine", "medecin", "chirurgie", "herboristerie", "apothicaire"],
    professions: ["medecin", "guerisseu", "chirurgien", "apothicaire", "herboriste", "botaniste"],
  },
  {
    id: "navigation",
    nom: "Navigation",
    sert: "Voyages en mer (à venir)",
    competences: [
      { n: "Navigation", c1: "INT", c2: "DEX" },
      { n: "Matelotage", c1: "DEX", c2: "END" },
    ],
    mots: ["navigation", "matelotage", "pilotage"],
    professions: ["marin", "flibust", "pirate", "capitaine", "naufrage", "pecheur"],
  },
  {
    id: "erudition",
    nom: "Érudition",
    sert: "Lire, identifier, se souvenir (à venir)",
    competences: [
      { n: "Histoire", c1: "INT", c2: "INT" },
      { n: "Lire les runes", c1: "INT", c2: "CHA" },
      { n: "Cartographie", c1: "INT", c2: "DEX" },
    ],
    mots: ["histoire", "runes", "cartographie", "heraldique", "theologie"],
    professions: ["erudit", "bibliot", "archijuge", "enseignant", "cartographe", "pretre", "scribe"],
  },
  {
    id: "commerce",
    nom: "Commerce",
    sert: "Acheter, vendre, estimer (à venir)",
    competences: [
      { n: "Marchandage", c1: "CHA", c2: "INT" },
      { n: "Estimer la valeur", c1: "INT", c2: "INT" },
    ],
    mots: ["marchandage", "estimer", "negoce", "comptabilite"],
    professions: ["marchand", "commerc", "negociat", "contrebandier", "diplomate"],
  },
  {
    id: "nature",
    nom: "Nature",
    sert: "Pister, chasser, survivre (à venir)",
    competences: [
      { n: "Pister", c1: "INT", c2: "DEX" },
      { n: "Chasser", c1: "DEX", c2: "INT" },
      { n: "Survie", c1: "END", c2: "INT" },
    ],
    mots: ["pister", "chasser", "survie", "traque"],
    professions: ["chasseur", "traqueu", "explorateur", "eclaireu", "vagabond", "ranger"],
  },
];
