// PNJ du combat : alliés, figurants d'une scène (taverne, marché…) ou adversaires sans fiche de bestiaire.
// Caractéristiques génériques, volontairement simples : le MJ les ajuste dans la ligne du combat.
import type { Combattant } from "./types";

export type Camp = "allie" | "neutre" | "ennemi";
export const CAMPS: [Camp, string][] = [
  ["allie", "Allié"],
  ["neutre", "Neutre (scène)"],
  ["ennemi", "Ennemi"],
];

/** Modèle de PNJ : rôle, PV, attaque %, dégâts, protection, arme. */
type Modele = [string, number, number, string, number, string];
export const MODELES_PNJ: Modele[] = [
  ["Villageois", 8, 30, "1d4", 0, "Poings"],
  ["Aubergiste", 10, 40, "1d6", 0, "Gourdin"],
  ["Serveuse", 8, 30, "1d4", 0, "Plateau"],
  ["Marchand", 8, 25, "1d4", 0, "Dague"],
  ["Ivrogne", 9, 25, "1d4", 0, "Chope"],
  ["Barde", 9, 35, "1d4", 0, "Dague"],
  ["Prêtre", 10, 30, "1d4", 0, "Bâton"],
  ["Noble", 9, 35, "1d6", 1, "Rapière"],
  ["Chasseur", 11, 55, "1d6", 1, "Arc"],
  ["Voleur des rues", 9, 50, "1d4+1", 0, "Dague"],
  ["Garde du village", 12, 50, "1d6+1", 2, "Lance"],
  ["Mercenaire", 14, 60, "1d8", 2, "Épée"],
  ["PNJ", 10, 40, "1d6", 0, "Attaque"],
];

/** Scènes toutes prêtes : [nom, [rôle, nombre][]], ajoutées en neutres. */
export const SCENES_PNJ: [string, [string, number][]][] = [
  [
    "Taverne",
    [
      ["Aubergiste", 1],
      ["Serveuse", 1],
      ["Ivrogne", 2],
      ["Barde", 1],
      ["Villageois", 2],
    ],
  ],
  [
    "Marché",
    [
      ["Marchand", 3],
      ["Villageois", 3],
      ["Voleur des rues", 1],
      ["Garde du village", 1],
    ],
  ],
  [
    "Place du village",
    [
      ["Villageois", 4],
      ["Prêtre", 1],
      ["Garde du village", 2],
    ],
  ],
  [
    "Escorte",
    [
      ["Noble", 1],
      ["Mercenaire", 2],
    ],
  ],
];

/** Nouveau combattant PNJ à partir d'un modèle (rôle). */
export function creerPnj(role: string, camp: Camp, nom = ""): Partial<Combattant> & { src: string } {
  const m = MODELES_PNJ.find((x) => x[0] === role) || MODELES_PNJ[MODELES_PNJ.length - 1];
  const [r, pv, att, deg, prot, arme] = m;
  return { src: "pnj", role: r, camp, nom: nom.trim() || r, pv, pvMax: pv, att, deg, prot, arme };
}
