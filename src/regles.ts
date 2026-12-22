// Règles du jeu sous forme de fonctions pures (sans page ni état global) :
// elles sont utilisées par l'interface et vérifiées par les tests unitaires (tests/*.test.ts).
import { METIERS } from "./data/metiers";
import { PUISSANCES } from "./data/magie";

/** Une case du plateau = 1,5 m. */
export const METRES_PAR_CASE = 1.5;

/** État de santé montré aux joueurs pour un adversaire inconnu (4 paliers, choix du MJ). */
export function etatPV(pv: number, pvMax: number): string {
  if (!pvMax) return "—";
  if (pv <= 0) return "Hors de combat";
  // « au tiers ou moins » : comparaison entière (1/3 = 0,333… dépassait l'ancien seuil 0,33)
  return pv * 3 <= pvMax ? "Grièvement blessé" : pv < pvMax ? "Blessé" : "Indemne";
}

/**
 * Ordre d'initiative (livre) : le plus petit jet de Réflexes agit en premier ;
 * égalité : meilleur pourcentage de Réflexes, puis ordre alphabétique du nom.
 */
export function compareInitiative(
  a: { v: number; refl: number; nom: string },
  b: { v: number; refl: number; nom: string },
): number {
  return a.v - b.v || b.refl - a.refl || a.nom.localeCompare(b.nom, "fr", { sensitivity: "base" });
}

type Pos = { x: number; y: number };
/** Cases entre deux pions (taille en cases) : 1 = au contact, diagonales comprises ; 0 = superposés. */
export function ecartCases(pa: Pos, sa: number, pb: Pos, sb: number): number {
  const dx = Math.max(0, pb.x - (pa.x + sa - 1), pa.x - (pb.x + sb - 1));
  const dy = Math.max(0, pb.y - (pa.y + sa - 1), pa.y - (pb.y + sb - 1));
  return Math.max(dx, dy);
}

/** Coût d'un déplacement : une diagonale compte pour deux cases. */
export const coutDeplacement = (a: Pos, b: Pos) => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);

/**
 * Cases autorisées ce round : vitesse normale (9 m = 6 cases) pendant son tour, ou sprint (double)
 * seulement si le personnage n'a pas encore agi.
 */
export function budgetCases(vitesseM: number, used: number, aAgi: boolean) {
  const norm = Math.floor(Math.max(0, vitesseM) / METRES_PAR_CASE);
  const max = aAgi ? norm : norm * 2;
  return { norm, max, used, reste: Math.max(0, max - used) };
}

/** Portée du catalogue en mètres : « 30 m », « Force x 3 m » (= FOR × 3) ; Infinity si inconnue. */
export function porteeEnMetres(portee: string, force = 10): number {
  const s = String(portee || "");
  const fm = s.match(/force\s*x\s*(\d+)/i);
  if (fm) return (force || 10) * +fm[1];
  const mm = s.match(/(\d+)\s*m/);
  return mm ? +mm[1] : Infinity;
}
/** Mètres → cases de portée (au moins le contact). */
export const metresEnCases = (m: number) =>
  isFinite(m) ? Math.max(1, Math.floor(m / METRES_PAR_CASE)) : Infinity;

/**
 * « Je pare ou je pars ? » : défenses possibles d'une cible.
 * Parade : une fois par round, contre une taille égale ou inférieure, projectile seulement au bouclier.
 * Esquive : −20 % contre une attaque à distance, impossible si l'on a déjà attaqué ce round.
 */
export function optionsDefense(o: {
  distance: boolean;
  bouclier: boolean;
  dejaPare: boolean;
  dejaAttaque: boolean;
  tailleAttaquant: number;
  tailleCible: number;
  parade: number;
  esquive: number;
}) {
  const par = { ok: true, why: "", score: o.parade };
  if (o.distance && !o.bouclier) par.ok = !(par.why = "un projectile ne se pare qu'au bouclier");
  else if (o.dejaPare) par.ok = !(par.why = "déjà utilisée ce round");
  else if (o.tailleAttaquant > o.tailleCible) par.ok = !(par.why = "adversaire trop grand");
  const score = Math.min(100, Math.max(0, o.esquive - (o.distance ? 20 : 0)));
  const esq = { ok: true, why: "", score, dist: o.distance };
  if (o.dejaAttaque) esq.ok = !(esq.why = "a déjà attaqué ce round");
  else if (score <= 0) esq.ok = !(esq.why = "aucune compétence");
  return { par, esq };
}

/** Niveau de puissance d'une carte de magie selon sa valeur (2 à 14, joker 15), d'après les exemples du livre. */
export function puissance(v: number) {
  const p = PUISSANCES.find((x) => v >= x.min) || PUISSANCES[PUISSANCES.length - 1];
  return { n: p.n, t: p.t };
}

/** Profession d'un prétiré de mage → type de magie (sinon "" : pas mage). */
export function mageFromProfession(n: string): string {
  if (/alchimiste/i.test(n)) return "kniga";
  if (/varna/i.test(n) && /mage/i.test(n)) return "varna";
  if (/miséricordieu/i.test(n)) return "misericordieux";
  if (/académie d'Aria|serviteur divin|mage figuratif/i.test(n)) return "academie";
  return "";
}

type MageDefMin = { comps: { n: string; officielle?: boolean }[] } | null | undefined;
/** Compétences données par la magie : compétences du type de mage, sorts, potions, « Runes de Kniga ». */
export function partiesMagiques(p: { specs: any[] }, def: MageDefMin): any[] {
  const noms = new Set(
    [...(def ? def.comps.filter((c) => !c.officielle).map((c) => c.n) : []), "Runes de Kniga"].map((n) =>
      n.toLowerCase(),
    ),
  );
  return p.specs.filter((c) => c.potion || c.sort || noms.has(String(c.nom || "").toLowerCase()));
}

/**
 * Retire la magie d'un personnage et tout ce qu'elle lui avait donné : compétences magiques du type de mage,
 * sorts, potions, « Runes de Kniga », planchers des compétences officielles. Renvoie les compétences retirées.
 */
export function retirerMagieDe(p: { specs: any[]; comps: any[]; magie?: any }, def: MageDefMin): any[] {
  const parties = partiesMagiques(p, def);
  p.specs = p.specs.filter((c) => !parties.includes(c));
  if (def)
    for (const c of def.comps.filter((x) => x.officielle)) {
      const o = p.comps.find((x) => x.nom === c.n);
      if (o) delete o.min;
    }
  Object.assign(p.magie, { type: "", actif: false, pioche: [], main: [], def: [], epuises: [] });
  delete p.magie.tiree;
  return parties;
}

// ---------------------------------------------------------------- jets, dés, protection, scores
// (fonctions retrouvées dans la dernière version compilée : elles manquaient dans ce fichier)

/** Jugement d'un jet de d100 : critiques d'abord (réglables), puis réussite sous le seuil. */
export function jugerJet(total: number, seuil: number | null, crit = 5, fumble = 96) {
  if (total <= crit) return { label: "Réussite critique", cls: "ok", crit: "succes" as const };
  if (total >= fumble) return { label: "Échec critique", cls: "ko", crit: "echec" as const };
  if (seuil == null) return { label: "Jet libre", cls: "", crit: "" as const };
  return total <= seuil
    ? { label: "Réussite", cls: "ok", crit: "" as const }
    : { label: "Échec", cls: "ko", crit: "" as const };
}

/** Progression par les critiques : +5 % sur un succès critique, +1 % sur un échec critique. */
export function gainProgression(crit: string, comp: any): number {
  if (!crit || !comp || comp.capa || comp.potion) return 0;
  return crit === "succes" ? 5 : 1;
}

/** « 2d6+1 » → { n: 2, faces: 6, bonus: 1 } ; null si illisible (50 dés au plus). */
export function lireDes(expr: any) {
  const m = String(expr ?? "")
    .replace(/\s/g, "")
    .match(/^(\d*)d(\d+)([+-]\d+)?$/i);
  return m ? { n: Math.min(+(m[1] || 1), 50), faces: +m[2], bonus: +(m[3] || 0) } : null;
}

export function lancerDes(expr: any, rnd: () => number = Math.random) {
  const d = lireDes(expr);
  if (!d) return null;
  const dice = [...Array(d.n)].map(() => 1 + Math.floor(rnd() * d.faces));
  return { dice, b: d.bonus, sides: d.faces, total: dice.reduce((a, c) => a + c, 0) + d.bonus };
}

/** Le bouclier protège seulement si l'arme principale se tient à une main. */
export const bouclierActif = (bouclier: boolean, mainsArmePrincipale: any) =>
  !!bouclier && +(mainsArmePrincipale || 1) !== 2;

export const protectionTotale = (armure: number, bouclier: boolean, bonus = 0) =>
  (+armure || 0) + (bouclier ? 1 : 0) + (+bonus || 0);

/** Dégâts subis : protection retirée (jamais négatif), plus le second jet d'un succès critique. */
export function degatsSubis(degats: number, protection: number, avecProtection = true, sansArmure = 0) {
  return Math.max(0, degats - (avecProtection ? protection : 0)) + Math.max(0, sansArmure || 0);
}

const CARS = ["FOR", "DEX", "END", "INT", "CHA"];
/** Score de base d'une compétence : moyenne × 5 ou somme × 2 ; score fixe de profession ; plancher de mage. */
export function scoreDeBase(c: any, carac: any, regles: any = {}): number {
  if (c.fixe != null) return +c.fixe || 0;
  const a = CARS.includes(c.c1) ? +carac[c.c1] || 0 : null,
    b = CARS.includes(c.c2) ? +carac[c.c2] || 0 : null;
  if (a == null && b == null) return 0;
  const s =
    a == null || b == null
      ? Math.floor((a ?? b)! * (regles.mult ?? 5))
      : regles.calc === "som"
        ? (a + b) * 2
        : Math.floor(((a + b) / 2) * 5);
  return c.min != null ? Math.max(s, +c.min) : s;
}

const estPlaques = (armure: any) => String(armure || "").toLowerCase() === "armure de plaques";
/** Armure de plaques : −10 % aux jets de combat, Esquiver impossible. */
export function modificateurArmure(nomComp: string, armure: any): number | "impossible" {
  if (!estPlaques(armure)) return 0;
  if (nomComp === "Esquiver") return "impossible";
  return /^Combat (rapproché|à distance)$/.test(nomComp) ? -10 : 0;
}

/** Cartes restantes d'un mage d'Aria : pioche + main + carte tirée. */
export const cartesRestantes = (m: any) =>
  m ? (m.pioche?.length || 0) + (m.main?.length || 0) + (m.tiree ? 1 : 0) : 0;
/** Folie de la fin : −20 quand il ne reste qu'une carte. */
export const malusMagie = (m: any) => (m && m.actif && !m.folie && cartesRestantes(m) === 1 ? -20 : 0);

/** Arme de corps à corps qui se lance (harpon, lance…) : portée du catalogue en mètres ; sinon null. */
export function porteeLancerArme(w: any): number | null {
  if (!w || w.type === "distance" || /fouet/i.test(w.n || "")) return null;
  const m = String(w.portee || "").match(/(\d+)\s*m/);
  return m ? +m[1] : null;
}
/** Objet lancé : Force × 2 mètres. */
export const porteeObjetLance = (force: number) => (+force || 10) * 2;
export const DEGATS_LANCER = { petit: "1d3", moyen: "1d4", gros: "1d6", effet: "0" };

// ---------------------------------------------------------------- atelier : armes nommées et modificateurs

/** Modificateur d'une arme : effets cumulables ; combats = nombre de combats restants (absent = permanent). */
export interface ModArme {
  id: string;
  nom: string;
  /** dégâts en plus */
  deg?: number;
  /** attaque en plus (%) */
  att?: number;
  /** points d'armure ignorés */
  perce?: number;
  /** effet décrit, arbitré par le MJ (portée…) */
  txt?: string;
  /** tours de recharge en plus (négatif : recharge plus rapide) */
  rech?: number;
  /** tirs en plus avant de recharger (double chambre…) */
  cap?: number;
  /** compagnon (golem) : protection et PV max en plus */
  prot?: number;
  pv?: number;
  combats?: number;
}

/** « 1d4 » + 2 → « 1d4+2 » ; « 1d6+1 » − 1 → « 1d6 ». Expression illisible : bonus écrit à la suite. */
export function ajouterDegats(expr: string, n: number): string {
  n = Math.round(+n || 0);
  if (!n) return expr;
  const d = lireDes(expr);
  if (!d) return `${expr}${n > 0 ? "+" : ""}${n}`;
  const b = d.bonus + n;
  return `${d.n}d${d.faces}${b ? (b > 0 ? "+" : "") + b : ""}`;
}

/** Somme des effets des modificateurs d'une arme. */
export function effetsArme(mods: ModArme[] | undefined) {
  const e = { deg: 0, att: 0, perce: 0, rech: 0, cap: 0, prot: 0, pv: 0, txt: [] as string[] };
  for (const m of mods || []) {
    e.deg += +m.deg! || 0;
    e.att += +m.att! || 0;
    e.perce += Math.max(0, +m.perce! || 0);
    e.rech += +m.rech! || 0;
    e.cap += Math.max(0, +m.cap! || 0);
    e.prot += +m.prot! || 0;
    e.pv += +m.pv! || 0;
    if (m.txt) e.txt.push(m.txt);
  }
  return e;
}

/** Fin d'un combat : les modificateurs temporaires perdent un combat et disparaissent à 0. */
export function modificateursActifs(mods: ModArme[] | undefined): ModArme[] {
  return (mods || [])
    .map((m) => (m.combats == null ? m : { ...m, combats: +m.combats - 1 }))
    .filter((m) => m.combats == null || m.combats > 0);
}

/** Résumé lisible d'un modificateur : « +2 dégâts, ignore 1 pt d'armure ». */
export function texteMod(m: ModArme): string {
  const l: string[] = [];
  if (+m.deg!) l.push(`${+m.deg! > 0 ? "+" : ""}${+m.deg!} dégâts`);
  if (+m.att!) l.push(`${+m.att! > 0 ? "+" : ""}${+m.att!} % attaque`);
  if (+m.perce!) l.push(`ignore ${+m.perce!} pt d'armure`);
  if (+m.rech!)
    l.push(
      +m.rech! < 0
        ? `recharge ${-m.rech!} tour${-m.rech! > 1 ? "s" : ""} plus vite`
        : `recharge +${m.rech} tour`,
    );
  if (+m.cap!) l.push(`+${m.cap} tir${+m.cap! > 1 ? "s" : ""} avant de recharger`);
  if (+m.prot!) l.push(`${+m.prot! > 0 ? "+" : ""}${+m.prot!} protection`);
  if (+m.pv!) l.push(`${+m.pv! > 0 ? "+" : ""}${+m.pv!} PV max`);
  if (m.txt) l.push(m.txt);
  if (m.combats != null) l.push(+m.combats === 1 ? "prochain combat" : `${+m.combats} combats`);
  return l.join(", ");
}

/** Amélioration (règle de l'inventeur) : 20 % au départ, +10 % à chaque échec, retour à 20 % après une réussite. */
export const CHANCE_DEPART = 20;
export const CHANCE_PAS = 10;
export const chanceSuivante = (chance: number, reussi: boolean) =>
  reussi ? CHANCE_DEPART : Math.min(100, (+chance || CHANCE_DEPART) + CHANCE_PAS);

/** Nuit blanche passée à l'atelier : −10 % à tous les jets jusqu'au repos. */
export const MALUS_NUIT_BLANCHE = -10;

/** Dégâts subis avec une arme perçante : la protection est réduite de « perce » points (jamais sous 0). */
export const protectionPercee = (protection: number, perce = 0) =>
  Math.max(0, (+protection || 0) - Math.max(0, +perce || 0));

// ---------------------------------------------------------------- création libre : pouvoirs

type PouvoirMin = { effet: string; d?: string; usages?: number | null; utilises?: number };
/** Utilisations restantes aujourd'hui (Infinity si illimité). */
export function usagesRestants(pw: PouvoirMin): number {
  if (pw.usages == null || (pw.usages as any) === "") return Infinity;
  return Math.max(0, Math.round(+pw.usages || 0) - Math.round(+pw.utilises! || 0));
}
/** Protection donnée par les pouvoirs passifs (« Combinaison spatiale : +2 »). */
export function protectionPassive(pouvoirs: PouvoirMin[] | undefined): number {
  return (pouvoirs || [])
    .filter((p) => p.effet === "passif")
    .reduce((t, p) => t + (Math.round(+(p.d || 0)) || 0), 0);
}
/** Le pouvoir est-il prêt à servir (actif, pas épuisé, dés lisibles quand il en faut) ? */
export function pouvoirUtilisable(pw: PouvoirMin): boolean {
  if (pw.effet === "passif" || usagesRestants(pw) <= 0) return false;
  if (pw.effet === "offensif" || pw.effet === "soin")
    return !!lireDes(pw.d) || /^\d+$/.test(String(pw.d || ""));
  return true;
}

// ---------------------------------------------------------------- rechargement (arbalète, armes forgées)

/**
 * Arme à recharger : « tours » tours de recharge (0 = jamais), « capacite » tirs avant de recharger.
 * Choix du MJ : arbalète 1 tour ; une amélioration « Recharge rapide » retire un tour, « Double chambre » ajoute un tir.
 */
export function specRecharge(toursBase: number, mods?: ModArme[]) {
  const e = effetsArme(mods);
  const base = Math.max(0, Math.round(+toursBase || 0));
  if (!base) return { tours: 0, capacite: 1 + e.cap };
  return { tours: Math.max(0, base + e.rech), capacite: 1 + e.cap };
}
/** État d'une arme : « charge » tirs prêts (absent = pleine), « armement » tours de recharge déjà faits. */
export interface EtatRecharge {
  charge?: number;
  armement?: number;
}
export const chargeDe = (e: EtatRecharge, cap: number) =>
  e.charge == null ? cap : Math.max(0, Math.min(cap, +e.charge || 0));
/** Peut-on tirer ? Une arme sans recharge tire toujours. */
export const peutTirer = (e: EtatRecharge, s: { tours: number; capacite: number }) =>
  !s.tours || chargeDe(e, s.capacite) > 0;
/** Un tir : un coup de moins dans l'arme. */
export function tirer(e: EtatRecharge, s: { tours: number; capacite: number }) {
  if (!s.tours) return;
  e.charge = Math.max(0, chargeDe(e, s.capacite) - 1);
  e.armement = 0;
}
/** Un tour passé à recharger ; true quand l'arme est de nouveau pleine. */
export function rechargerUnTour(e: EtatRecharge, s: { tours: number; capacite: number }): boolean {
  if (!s.tours || chargeDe(e, s.capacite) >= s.capacite) return true;
  e.armement = (+e.armement! || 0) + 1;
  if (e.armement >= s.tours) {
    e.charge = s.capacite;
    e.armement = 0;
    return true;
  }
  return false;
}
/** Hors combat, on a tout le temps de recharger. */
export function rechargerTout(e: EtatRecharge) {
  delete e.charge;
  delete e.armement;
}

// ---------------------------------------------------------------- compagnons : golem, familier

export const GOLEM_DEFAUT = {
  type: "golem" as const,
  nom: "Golem",
  pv: 6,
  pvMax: 6,
  prot: 1,
  att: 40,
  arme: "Poings",
  deg: "1d3",
  esquive: 0,
  comp: "",
  score: 0,
  combat: true,
};
export const FAMILIER_DEFAUT = {
  type: "familier" as const,
  nom: "Familier",
  pv: 4,
  pvMax: 4,
  prot: 0,
  att: 30,
  arme: "Morsure",
  deg: "1d3",
  esquive: 50,
  comp: "Pister",
  score: 50,
  combat: false,
};
/** Valeurs d'un compagnon avec ses améliorations (golem) : protection, PV max, dégâts, attaque. */
export function compagnonEffectif(c: any) {
  const e = effetsArme(c.mods);
  const pvMax = Math.max(1, (+c.pvMax || 1) + e.pv);
  return {
    pvMax,
    pv: Math.min(pvMax, c.pv == null ? pvMax : +c.pv),
    prot: Math.max(0, (+c.prot || 0) + e.prot),
    att: Math.max(0, Math.min(100, (+c.att || 0) + e.att)),
    deg: ajouterDegats(c.deg || "1d3", e.deg),
  };
}

// ---------------------------------------------------------------- catégories de métier (génériques)

const sansAccent = (t: string) =>
  String(t || "")
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
const commencePar = (texte: string, mot: string) =>
  new RegExp(`(^|[^a-z])${sansAccent(mot)}`).test(sansAccent(texte));
const categorie = (id: string) => METIERS.find((m) => m.id === id);

/** La compétence spéciale (par son nom) relève-t-elle de cette catégorie de métier ? */
export function estCompetenceDe(nom: string, cat: string): boolean {
  const m = categorie(cat);
  if (!m) return false;
  return [...m.mots, ...m.competences.map((c) => c.n)].some((mot) => commencePar(nom, mot));
}
/** Catégories de métier d'une compétence spéciale (pour l'afficher sur la fiche). */
export const categoriesDe = (nom: string) => METIERS.filter((m) => estCompetenceDe(nom, m.id));
/** Le personnage a-t-il une compétence spéciale (avec jet) de cette catégorie ? */
export const competencesDe = (p: any, cat: string) =>
  ((p && p.specs) || []).filter((c: any) => !c.capa && estCompetenceDe(c.nom, cat));
export const aCompetenceDe = (p: any, cat: string) => competencesDe(p, cat).length > 0;
/** Catégories proposées d'office pour un nom de profession (« Forgeron » → artisan). */
export const categoriesPourProfession = (profession: string) =>
  METIERS.filter((m) => m.professions.some((mot) => commencePar(profession, mot)));
/** Compatibilité : l'atelier demande la catégorie « artisan ». */
export const estCompetenceArtisan = (nom: string) => estCompetenceDe(nom, "artisan");
