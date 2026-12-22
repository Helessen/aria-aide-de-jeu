// Données de magie (cartes). Version publique : pas d'exemples tirés du livre de règles
// (demande d'Elder Craft). Chaque MJ décide de l'effet exact selon la famille et la puissance.
// La version privée (branche main) remplace ce fichier par celui qui contient les exemples du livre.

/** Exemples d'effets par couleur (T, K, C, P) et par valeur de carte (2 à 14). */
export const MAGIE_EX: Record<string, Record<string, string>> = { T: {}, K: {}, C: {}, P: {} };

/** Niveaux de puissance, du plus fort au plus faible : la valeur de la carte atteint `min`. */
export const PUISSANCES: { min: number; n: string; t: string }[] = [
  { min: 15, n: "Joker", t: "Tout est possible." },
  { min: 14, n: "Cataclysmique", t: "Effet d'une ampleur historique, qui peut changer le destin d'un pays." },
  { min: 12, n: "Majeure", t: "Effet très puissant et durable, qui touche une région entière ou une foule." },
  { min: 11, n: "Grande", t: "Effet puissant, qui touche un bâtiment entier ou un petit groupe." },
  { min: 9, n: "Forte", t: "Effet assez fort pour peser sur un combat ou blesser quelqu'un." },
  { min: 7, n: "Moyenne", t: "Effet visible et utile, à l'échelle d'une personne ou d'un objet lourd." },
  { min: 3, n: "Faible", t: "Petit effet pratique, sans danger réel." },
  { min: 0, n: "Infime", t: "Effet à peine perceptible." },
];

/** Exemple affiché pour le jet de Modélisation (donner une forme au sort). */
export const EXEMPLE_MODELISATION = "par exemple donner au feu la forme d'un oiseau";
