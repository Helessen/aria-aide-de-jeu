import type { Lieu, RelationLieux } from "../types";
export const CARTE_LARGEUR = 1897;
export const CARTE_HAUTEUR = 1310;
export const KM_PAR_PIXEL = 500 / 152;
export let LIEUX: Lieu[];
// Version publique : pas de textes d'univers tirés du livre (seuls les noms et positions des lieux).
export const INFO: Record<
  string,
  { titre: string; resume: string; region?: string; dirigeant?: string; specialite?: string; techno?: string }
> = {};
export const STATUTS: Record<string, [string, string]> = {
  guerre: ["Guerre", "#b3261e"],
  hostile: ["Hostilité", "#d4572a"],
  tension: ["Tension", "#c9a24a"],
  tampon: ["État-tampon", "#7a7f8a"],
  neutre: ["Neutre", "#9a9a9a"],
  commerce: ["Commerce", "#2f6db3"],
  alliance: ["Alliance", "#2f7d64"],
};
export let RELATIONS_OFFICIELLES: RelationLieux[];
export const PLANS: Record<string, string> = {
  aria: "plans/aria.jpg",
  altabianca: "plans/altabianca.jpg",
  varna: "plans/varna.jpg",
  aqabah: "plans/aqabah.jpg",
  irem: "plans/irem.jpg",
  kniga: "plans/kniga.jpg",
};
export const LEGENDS: Record<string, string[]> = {};
export const LIBELLES_TYPES: Record<string, string> = {
  capitale: "Capitale",
  ville: "Ville",
  village: "Village",
  region: "Région",
  perso: "Lieu ajouté",
};
export const TAILLE_EPINGLE: Record<string, number> = {
  capitale: 22,
  ville: 16,
  village: 12,
  region: 18,
  perso: 16,
};

export function init_data_lieux() {
  LIEUX = (
    [
      ["aria", "Aria", "capitale", "Royaume d'Aria", 1092, 535],
      ["lagriffe", "La Griffe", "capitale", "Pays Môn", 579, 413],
      ["varna", "Varna", "capitale", "", 1448, 446],
      ["biga", "Biga", "capitale", "", 1768, 447],
      ["aqabah", "Aqabah", "capitale", "Sultanat d'Aqabah", 399, 673],
      ["altabianca", "Altabianca", "capitale", "", 786, 662],
      ["kniga", "Kniga", "capitale", "Terres Dorées", 752, 886],
      ["malbouzon", "Malbouzon", "ville", "Royaume d'Aria", 906, 238],
      ["rideau", "Rideau", "ville", "Royaume d'Aria", 1110, 361],
      ["claveau", "Claveau", "ville", "Royaume d'Aria", 1260, 279],
      ["naporia", "Naporia", "ville", "Royaume d'Aria", 958, 545],
      ["wandermere", "Wandermere", "ville", "Royaume d'Aria", 813, 543],
      ["fouillat", "Fouillat", "ville", "", 693, 575],
      ["valcouleur", "Valcouleur", "ville", "", 588, 537],
      ["voide", "Voide", "ville", "", 588, 606],
      ["eistenpoli", "Eistenpoli", "ville", "", 1520, 118],
      ["atina", "Atina", "ville", "", 1362, 796],
      ["sannakale", "Sannakale", "ville", "", 1776, 629],
      ["ashanul", "Ashanul", "ville", "Sultanat d'Aqabah", 180, 937],
      ["irem", "Irem", "village", "Sultanat d'Aqabah", 127, 857],
      ["arance", "Arance", "village", "Royaume d'Aria", 1300, 349],
      ["paysmon", "Pays Môn", "region", "", 600, 470],
      ["osmanlie", "Osmanlie", "region", "", 1505, 320],
      ["paysblanc", "Pays Blanc", "region", "", 528, 268],
    ] as [string, string, string, string, number, number][]
  ).map(([id, n, t, r, x, y]) => ({ id, n, t, r, x, y }));
  RELATIONS_OFFICIELLES = ([] as string[][]).map(([a, b, s, n]) => ({ a, b, s, n, off: true }));
}
