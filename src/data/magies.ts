// Types de magiciens jouables à la création. Version publique : seuls les chiffres utiles aux calculs
// (Intelligence minimale, nombre de cartes, scores de départ) sont repris ; les descriptions détaillées
// sont dans le livre de règles.

export type MageType = "" | "etranger" | "academie" | "misericordieux" | "varna" | "kniga";

/** Score plancher : « s'ils sont supérieurs aux scores calculés, ils les remplacent ». */
export interface CompetenceMage {
  n: string;
  score: number;
  /** compétence officielle (plancher) ou compétence spéciale (score fixe) */
  officielle?: boolean;
  desc?: string;
}

export interface MageDef {
  id: MageType;
  n: string;
  ecole: string;
  intMin: number;
  /** cartes au départ (hors joker), null = paquet complet ; absent = pas de cartes */
  cartes?: number | null;
  comps: CompetenceMage[];
  desc: string;
  notes: string[];
}

export const MAGES: MageDef[] = [
  {
    id: "etranger",
    n: "Disciple étranger à l'académie",
    ecole: "Noble magie d'Aria",
    intMin: 14,
    cartes: null,
    comps: [],
    desc: "Mage sans formation : beaucoup de potentiel, peu de maîtrise. Le joueur annonce l'effet voulu, le MJ tranche.",
    notes: ["Commence avec le paquet entier (52 cartes + le joker)."],
  },
  {
    id: "academie",
    n: "Magicien de la couronne ou disciple de l'académie",
    ecole: "Noble magie d'Aria",
    intMin: 14,
    cartes: 25,
    comps: [
      { n: "Modélisation", score: 60 },
      { n: "Connaissance des secrets", score: 60, officielle: true },
      { n: "Lire / Écrire", score: 80, officielle: true },
    ],
    desc: "Mage formé : bonne maîtrise, potentiel plus limité.",
    notes: ["Commence avec 25 cartes tirées au hasard, plus le joker."],
  },
  {
    id: "misericordieux",
    n: "Miséricordieux",
    ecole: "Noble magie d'Aria",
    intMin: 14,
    cartes: 10,
    comps: [
      { n: "Modélisation", score: 80 },
      { n: "Connaissance des secrets", score: 60, officielle: true },
      { n: "Lire / Écrire", score: 80, officielle: true },
      { n: "Voler la magie", score: 30 },
      { n: "Combat rapproché", score: 60, officielle: true },
    ],
    desc: "Mage combattant, au potentiel presque épuisé.",
    notes: ["Commence avec 10 cartes tirées au hasard, plus le joker."],
  },
  {
    id: "varna",
    n: "Mage de l'académie des Cinquante",
    ecole: "Noble magie de Varna",
    intMin: 16,
    comps: [
      { n: "Lire / Écrire", score: 60, officielle: true },
      { n: "Courir / Sauter", score: 70, officielle: true },
    ],
    desc: "Magie par sortilèges appris, un jet par sort.",
    notes: [
      "Commence avec un sortilège à 50 %.",
      "Un sort raté ne peut plus être lancé avant le prochain lever du soleil.",
    ],
  },
  {
    id: "kniga",
    n: "Alchimiste de Kniga",
    ecole: "Noble magie de Kniga",
    intMin: 0,
    comps: [
      { n: "Identifier une substance", score: 40 },
      { n: "Créer une potion", score: 60 },
    ],
    desc: "Magie par l'alchimie : potions préparées à partir de substances.",
    notes: ["Une potion connue se recrée avec une fiole vide et un jet sous sa difficulté."],
  },
];

export const mageDef = (id: string) => MAGES.find((m) => m.id === id);

/** Sortilèges de Varna (le meneur peut en créer d'autres). */
// Version publique : liste à compléter par le MJ (contenu du livre non repris).
export const SORTS_VARNA: { n: string; desc: string }[] = [];

/** Modificateurs de la magie de Varna selon la région (version publique : à compléter par le MJ). */
export const REGIONS_VARNA: [string, number][] = [];

/** Potions de Kniga : nom (souvent à définir par l'alchimiste), effet, composant, difficulté. */
// Version publique : liste à compléter par le MJ (contenu du livre non repris).
export const POTIONS: { n: string; effet: string; composant: string; diff: number; base?: boolean }[] = [];

/** Bonus de profession selon l'orientation du groupe (deux compétences représentatives). */
export const ORIENTATIONS: Record<string, [string, number]> = {
  polyvalent: ["Polyvalent", 10],
  specialise: ["Spécialisé", 15],
  hyper: ["Hyper spécialisé", 20],
};

/** Sortilèges de Varna qui s'excluent (qui connaît l'un ne peut pas apprendre l'autre). */
export const SORTS_EXCLUSIFS: Record<string, string> = {};
