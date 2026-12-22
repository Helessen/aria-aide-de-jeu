// Noms des munitions : fonctions pures (testées dans tests/munitions.test.ts).
/** Clé de comparaison : « Flèches (20) », « fleche », « Flèches (lot de 20) » → « fleche ». */
export function cleMunition(nom: string) {
  const t = String(nom || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\(.*?\)/g, "")
    .replace(/\s+\d+\s*$/, "")
    .trim();
  if (/^fleche/.test(t)) return "fleche";
  if (/^carreau/.test(t)) return "carreau";
  return t.replace(/(s|x)$/, "");
}
/** Nombre de projectiles d'un lot du catalogue : « Flèches (20) » → 20 ; sinon 0. */
export const tailleLot = (nom: string) => {
  const m = /\((?:lot de\s*)?(\d+)\)/i.exec(String(nom || ""));
  return m ? +m[1] : 0;
};
