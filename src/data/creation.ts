/* Création de personnage : origines, professions et langues.
   Version publique : seuls les noms (et les chiffres utiles aux calculs) sont repris ; les textes d'univers,
   les prétirés et leurs capacités spéciales sont dans le livre de règles. Le MJ peut compléter ces listes. */
export interface Origine {
  n: string;
  desc: string;
  bonus: Partial<Record<"FOR" | "DEX" | "END" | "INT" | "CHA", number>>;
  langues: string[];
}
export interface CompetenceProfession {
  n: string;
  score: number | null;
  desc: string;
}
export interface Profession {
  n: string;
  exception: boolean;
  desc: string;
  comps: CompetenceProfession[];
}
export interface Langue {
  n: string;
  desc: string;
}
export const ORIGINES: Origine[] = [
  { n: "Altabianca", desc: "", bonus: {}, langues: ["Altabiancais"] },
  { n: "Altanegra", desc: "", bonus: {}, langues: ["Altanegrais"] },
  { n: "Aqabah", desc: "", bonus: { FOR: -2, CHA: 2 }, langues: ["Aqab"] },
  { n: "Arance", desc: "", bonus: {}, langues: [] },
  { n: "Aria", desc: "", bonus: { FOR: -2, INT: 2 }, langues: [] },
  { n: "Ashanul", desc: "", bonus: {}, langues: ["Aqab"] },
  { n: "Atina", desc: "", bonus: {}, langues: [] },
  { n: "Biga", desc: "", bonus: {}, langues: ["Osmanlien"] },
  { n: "Claveau", desc: "", bonus: {}, langues: [] },
  { n: "Eistenpoli", desc: "", bonus: {}, langues: ["Osmanlien"] },
  { n: "Esperanza", desc: "", bonus: { FOR: -2, DEX: 2 }, langues: ["Esperan"] },
  { n: "Fouillat", desc: "", bonus: {}, langues: [] },
  { n: "Irem", desc: "", bonus: {}, langues: ["Aqab"] },
  { n: "Kniga", desc: "", bonus: { DEX: -2, END: 2 }, langues: ["Knigien"] },
  { n: "Kohest", desc: "", bonus: {}, langues: ["Kohestien"] },
  { n: "L'île aux ours", desc: "", bonus: {}, langues: [] },
  { n: "La Griffe", desc: "", bonus: {}, langues: ["Mon"] },
  { n: "Malbouzon", desc: "", bonus: {}, langues: [] },
  { n: "Naporia", desc: "", bonus: { END: -2 }, langues: [] },
  { n: "Osmanlie", desc: "", bonus: {}, langues: ["Osmanlien"] },
  { n: "Pays Blanc", desc: "", bonus: {}, langues: ["Blanc"] },
  { n: "Pays Môn", desc: "", bonus: {}, langues: ["Mon"] },
  { n: "Rideau", desc: "", bonus: {}, langues: [] },
  { n: "Sannakale", desc: "", bonus: {}, langues: ["Osmanlien"] },
  { n: "Valcouleur", desc: "", bonus: {}, langues: ["Mon"] },
  { n: "Varna", desc: "", bonus: { FOR: 2, INT: -2, CHA: -2 }, langues: [] },
  { n: "Voide", desc: "", bonus: {}, langues: [] },
  { n: "Wandermere", desc: "", bonus: { FOR: -2, DEX: 2 }, langues: [] },
];

/** Prétirés et professions d'exemple : non repris dans la version publique (contenu du livre). */
export const PROFESSIONS: Profession[] = [];

export const LANGUES: Langue[] = [
  { n: "Altabiancais", desc: "" },
  { n: "Altanegrais", desc: "" },
  { n: "Aqab", desc: "" },
  { n: "Blanc", desc: "" },
  { n: "Carredas", desc: "" },
  { n: "Esperan", desc: "" },
  { n: "Knigien", desc: "" },
  { n: "Kohestien", desc: "" },
  { n: "Mon", desc: "" },
  { n: "Nok", desc: "" },
  { n: "Osmanlien", desc: "" },
  { n: "Staum", desc: "" },
];
