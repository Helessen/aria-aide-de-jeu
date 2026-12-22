import type { CaracKey, Competence, EtatReseau, Partie, Perso } from "./types";
import { COMPETENCES_DEFAUT } from "./data/competences";
import { synchroniserBientot } from "./net";
import { store } from "./store";

export const CARACS: [CaracKey, string][] = [
  ["FOR", "Force"],
  ["DEX", "Dextérité"],
  ["END", "Endurance"],
  ["INT", "Intelligence"],
  ["CHA", "Charisme"],
];
export { COMPETENCES_DEFAUT as DEF_COMPS };
/** Écran de téléphone : mise en page compacte (voir le bloc « Téléphone » de styles.css). */
export const ecranCompact = () => matchMedia("(max-width: 640px)").matches;
export const BONUS_EXEMPLE = {
  "Combat à distance": 15,
  Discrétion: 10,
  Perception: 15,
  Survie: 10,
  Esquiver: 10,
};
export const competencesDefaut = (bonus: Record<string, number> = {}): Competence[] =>
  COMPETENCES_DEFAUT.map(([nom, c1, c2], i) => ({
    id: "c" + i,
    nom,
    c1: c1 as CaracKey,
    c2: c2 as CaracKey,
    bonus: bonus[nom] || 0,
  }));
export const persoExemple = () => ({
  nom: "Elyne Corbeau",
  peuple: "Humaine",
  metier: "Éclaireuse",
  age: "27",
  genial: "Je repère une piste dans la boue la plus fraîche.",
  probleme: "J'ai déserté la garde du baron.",
  carac: { FOR: 10, DEX: 14, END: 11, INT: 12, CHA: 9 },
  pv: 11,
  pvMax: 11,
  notes: "",
  armes: [{ w: "Arc" }, { w: "Dague" }],
  armure: "Cuir souple",
  protBonus: 0,
  blessures: 0,
  bourse: { co: 0, or: 8, sc: 0, ro: 0 },
  inv: [
    { n: "Flèche", q: 12, c: "Munitions" },
    { n: "Cape", q: 1, c: "Vêtements" },
    { n: "Rations de piste", q: 1, c: "Nourriture et boissons" },
  ],
  comps: competencesDefaut(BONUS_EXEMPLE),
  specs: [],
});
export let CLE_STOCKAGE: any;
export function definirCle(k: string) {
  CLE_STOCKAGE = k;
}
export const RESEAU: EtatReseau = {
  on: false,
  ready: false,
  role: null,
  cid: "",
  name: "",
  ws: null,
  last: { p: {} },
  pending: null,
  peers: [],
};
/** État complet de la table (fiches, carte, combat…), sauvegardé dans localStorage. */
export let PARTIE: Partie;
export function normaliserCompetences(p: Perso) {
  const old = Array.isArray(p.comps) ? p.comps : [];
  p.comps = competencesDefaut();
  p.comps.forEach((c) => {
    const o = old.find((x) => x.nom === c.nom);
    if (o) c.bonus = Math.max(0, +o.bonus || 0);
  });
}
export function reparerPerso(p: Partial<Perso>): Perso {
  if (!p.id) p.id = "pj" + Math.random().toString(36).slice(2, 9);
  if (!p.etat) p.etat = "valide"; // fiches existantes : déjà en jeu
  if (Array.isArray(p.langues))
    p.langues = p.langues.map((l: string) => (l === "Langue commune" ? "Parler des ports" : l));
  if (!Array.isArray(p.comps) || p.comps.some((c) => !c.c1)) p.comps = competencesDefaut();
  normaliserCompetences(p as Perso);
  if (!Array.isArray(p.specs)) p.specs = [];
  if (!p.carac) p.carac = { FOR: 10, DEX: 10, END: 10, INT: 10, CHA: 10 };
  return p as Perso;
}
export const P = (): Perso => PARTIE.persos[PARTIE.cur];
export const estMJ = () => PARTIE.mode !== "joueur";
/** Montre ou cache une carte de la fiche, et son raccourci dans la barre des sections. */
export function montrerCarte(id: string, visible: boolean) {
  const c = document.getElementById(id);
  if (c) c.hidden = !visible;
  document
    .querySelectorAll(`[data-fnav][href="#${id}"]`)
    .forEach((a) => ((a as HTMLElement).hidden = !visible));
}
export const persoVide = () =>
  reparerPerso({
    etat: "creation",
    nom: "",
    peuple: "",
    metier: "",
    age: "",
    carac: { FOR: 10, DEX: 10, END: 10, INT: 10, CHA: 10 },
    pv: 10,
    pvMax: 10,
    genial: "",
    probleme: "",
    notes: "",
    comps: competencesDefaut(),
    specs: [],
  });
/** Sauvegarde locale + envoi au serveur. Fournie au store (qui ne connaît pas le navigateur). */
export const sauvegarder = () => {
  try {
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify(PARTIE));
  } catch (e) {}
  synchroniserBientot();
};
export const echapper = (s: unknown) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c as "&"],
  );
export const $ = (id: string): any => document.getElementById(id);
export const borner = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const afficherMessage = (t: string) => {
  const e = $("toast");
  e.textContent = t;
  e.classList.add("on");
  clearTimeout(e._t);
  e._t = setTimeout(() => e.classList.remove("on"), 1800);
};

export function init_state() {
  CLE_STOCKAGE = "aria-fiche-v1";
  try {
    PARTIE = JSON.parse(localStorage.getItem(CLE_STOCKAGE)!);
  } catch (e) {}
  if (!PARTIE || !(PARTIE.perso || PARTIE.persos))
    PARTIE = {
      persos: [persoExemple()],
      cur: 0,
      regles: { crit: 5, fumble: 96, mult: 5 },
      hist: [],
    } as unknown as Partie;
  if (PARTIE.perso && !PARTIE.persos) {
    PARTIE.persos = [PARTIE.perso];
    PARTIE.cur = 0;
  }
  delete PARTIE.perso;
  PARTIE.regles = Object.assign({ calc: "moy", pool: 0, caracPool: "" }, PARTIE.regles);
  PARTIE.persos.forEach(reparerPerso);
  PARTIE.cur = Math.max(0, Math.min(PARTIE.persos.length - 1, PARTIE.cur | 0));
  PARTIE.mode = PARTIE.mode === "joueur" ? "joueur" : "mj";
  PARTIE.best = Array.isArray(PARTIE.best) ? PARTIE.best : null;
  PARTIE.combat = Object.assign({ round: 1, turn: 0, list: [], log: [] }, PARTIE.combat);
  for (const k of ["journal", "notes", "campagne", "actions", "achats", "docs"])
    if (!Array.isArray(PARTIE[k])) PARTIE[k] = [];
  store.init(PARTIE, sauvegarder);
}

export const selection = (sel: string): any => document.querySelector(sel);
export const selectionTous = (sel: string): any[] => Array.from(document.querySelectorAll(sel));
