import type { MageDef } from "../data/magies";
// Création de personnage : MODÈLE. Brouillon en cours (d), étape (step) et règles de création :
// caractéristiques, magie, affinités, équipement, validation de chaque étape. Aucun accès à l'écran.
// Création de personnage guidée : identité, caractéristiques (répartition ou tirage),
// origine, profession (et professions d'exception), langues, équipement de départ, puis création de la fiche.
import { LANGUES, ORIGINES, PROFESSIONS } from "../data/creation";
import { METIERS } from "../data/metiers";
import { categoriesPourProfession } from "../regles";
import { ARMES, PROTECTIONS } from "../data/catalogue";
import { DEPART, KITS, type KitItem } from "../data/kits";
import { MAGES, ORIENTATIONS, POTIONS, mageDef } from "../data/magies";
import { TYPES_CARTES, creerPaquet, specialitePotion, specialiteSort } from "../magic";
import { brancherRecherche, searchHTML } from "../search";
import { nomMunition, munitionDe, ajouterMunitions, rangerMunitions } from "../fluid";
import { CATEGORIES_OBJETS, armureParNom, lancerDesDegats, armeParNom } from "../equipment";
import { nomPourRejoindre } from "../net";
import {
  $,
  CARACS,
  RESEAU,
  P,
  PARTIE,
  persoVide,
  echapper,
  estMJ,
  sauvegarder,
  afficherMessage,
} from "../state";
import { afficherTout } from "../sheet";
import type { CaracKey, Competence } from "../types";

/** « Quand j'étais petit… » : +10/+20 dans une compétence, autant en moins dans une autre. */
export type Enfance = { plus: string; val: number; moins: string; why: string };

export const CLES_CARAC = CARACS.map((c) => c[0]) as CaracKey[];
export const ETAPES = [
  "Identité",
  "Caractéristiques",
  "Origine",
  "Profession",
  "Magie",
  "Langues",
  "Compétences",
  "Équipement",
  "Résumé",
];
export const MAGIE = 4,
  LANG = 5,
  AFFIN = 6,
  EQ = 7,
  RESUME = 8;
export const PV_MAX = 14;
export const LANGUE_COMMUNE = "Parler des ports"; // langue du commerce international (ajout du MJ)
export const languesMax = () => (brouillonPerso.langPlus ? 3 : 1); // livre : PV = Endurance, 14 au maximum

export let etape = 0;
export let brouillonPerso: any = null;

export function nouveauBrouillon() {
  return {
    nom: "",
    age: "",
    genial: "",
    probleme: "",
    methode: "repartition" as "repartition" | "tirage" | "trois",
    lots: [] as Record<CaracKey, number>[],
    langPlus: false,
    lot: -1,
    metier: "",
    total: PARTIE.regles.caracPool !== "" && PARTIE.regles.caracPool != null ? +PARTIE.regles.caracPool : 60,
    des: "3d6",
    carac: Object.fromEntries(CLES_CARAC.map((k) => [k, 12])) as Record<CaracKey, number>,
    origine: "",
    profession: "",
    exceptions: false,
    /** compétences de métier choisies (catégories génériques) ; mcTouche : le joueur a modifié la sélection */
    metierComps: [] as string[],
    mcTouche: false,
    mcOuvert: false,
    langues: [] as string[],
    pv: null as number | null,
    magie: { type: "" as string, sort: "Flamme", force: false, auto: false },
    affin: {
      orient: (PARTIE.regles.groupe as string) || "polyvalent",
      c1: "",
      c2: "",
      enfance: [] as Enfance[],
      sp: { nom: "", desc: "", lim: "frequence", limTxt: "" },
    },
    eq: {
      mode: "" as "" | "kit" | "libre",
      kit: "",
      arme1: "",
      armesMode: "une" as "une" | "deux",
      armeA: "",
      armeB: "",
      arme2m: "",
      alt: 0,
      libres: {} as Record<string, string>,
      objets: [] as { n: string; q: number }[],
      couronnes: null as number | null,
    },
  };
}
export const origineChoisie = () => ORIGINES.find((o) => o.n === brouillonPerso.origine);
export const professionChoisie = () => PROFESSIONS.find((p) => p.n === brouillonPerso.profession);
/** Idées de professions sans compétence associée (le livre laisse le choix libre). */
export const IDEES = [
  "Soldat",
  "Érudit",
  "Marchand",
  "Diplomate",
  "Mercenaire",
  "Chasseur",
  "Marin",
  "Prêtre",
  "Artisan",
  "Médecin",
  "Ménestrel",
  "Garde",
  "Explorateur",
  "Contrebandier",
  "Cartographe",
  "Herboriste",
  "Caravanier",
  "Espion",
];
export const CMIN = 4,
  CMAX = 18; // livre : répartition de 60 points, de 4 à 18
// pas de bonus d'origine dans le livre : l'origine est un choix d'histoire (et de langue)
export const caracFinale = (k: CaracKey) => +brouillonPerso.carac[k] || 0;
export const sommeCarac = () => CLES_CARAC.reduce((t, k) => t + (+brouillonPerso.carac[k] || 0), 0);

// ---------- Magie ----------
export const estMage = () => mageDef(brouillonPerso.magie.type);
export const intelligenceSuffisante = (m: MageDef) => caracFinale("INT") >= m.intMin;
/** profession de mage → type proposé d'office */
export function mageFromProfession(n: string) {
  if (/alchimiste/i.test(n)) return "kniga";
  if (/varna/i.test(n) && /mage/i.test(n)) return "varna";
  if (/miséricordieu/i.test(n)) return "misericordieux";
  if (/académie d'Aria|serviteur divin|mage figuratif/i.test(n)) return "academie";
  return "";
}
/** Le nom de profession est celui d'un mage ou d'un prétiré (pas un nom saisi par le joueur). */
export const autoMetier = () =>
  MAGES.some((m) => m.n === brouillonPerso.metier) ||
  PROFESSIONS.some((p) => p.n === brouillonPerso.metier) ||
  IDEES.includes(brouillonPerso.metier);
export function definirMage(t: string) {
  if (brouillonPerso.magie.type !== t) brouillonPerso.magie.force = false;
  brouillonPerso.magie.type = t;
}
export function dropPretire() {
  if (brouillonPerso.profession && brouillonPerso.metier === brouillonPerso.profession)
    brouillonPerso.metier = "";
  brouillonPerso.profession = "";
}
export function magieValide() {
  const def = estMage();
  if (def && !intelligenceSuffisante(def) && !brouillonPerso.magie.force)
    return `${def.n} : il faut ${def.intMin} en Intelligence (ou une exception du MJ)`;
  return "";
}
export function ajouterSpecialite(p: any, c: any) {
  const f = p.specs.find((x: Competence) => x.nom.toLowerCase() === c.nom.toLowerCase());
  if (!f) return p.specs.push(c);
  if (c.fixe != null) f.fixe = Math.max(+f.fixe || 0, +c.fixe);
  f.capa = false;
  if (c.sort) f.sort = true;
  if (c.desc && !f.desc) f.desc = c.desc;
}
export function appliquerMagie(p: any) {
  const def = estMage();
  if (!def) return;
  const sid = () => "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  for (const c of def.comps) {
    if (c.officielle) {
      const o = p.comps.find((x: Competence) => x.nom === c.n);
      if (o) o.min = Math.max(+o.min || 0, c.score);
    } else
      ajouterSpecialite(p, {
        id: sid(),
        nom: c.n,
        c1: "",
        c2: "",
        bonus: 0,
        fixe: c.score,
        desc: c.desc || "",
      });
  }
  if (def.id === "varna") ajouterSpecialite(p, specialiteSort(brouillonPerso.magie.sort));
  if (def.id === "kniga") {
    POTIONS.filter((x) => x.base).forEach((x) => p.specs.push(specialitePotion(x)));
    ajouterSpecialite(p, {
      id: sid(),
      nom: "Runes de Kniga",
      c1: "",
      c2: "",
      bonus: 0,
      capa: true,
      desc: "Lit parfaitement les runes étranges de Kniga, quelle que soit leur difficulté (n'aide pas à lire les lettres communes).",
    });
  }
  p.magie = {
    type: def.id,
    actif: TYPES_CARTES.includes(def.id),
    pioche: TYPES_CARTES.includes(def.id) ? creerPaquet(def.id) : [],
    main: [],
    def: [],
    folie: false,
    region: def.id === "varna" ? "Varna" : "",
    ceremonie: true,
    epuises: [],
  };
  p.notes = [p.notes, `${def.n} (${def.ecole}) :`, ...def.notes.map((n) => "• " + n)]
    .filter(Boolean)
    .join("\n");
}

// ---------- Compétences : orientation du groupe, enfance, compétence spéciale ----------
export const OFFICIELLES = () => persoVide().comps.map((c) => c.nom);
/** compétences déjà utilisées dans « Quand j'étais petit », sauf le champ en cours */
export const prisEnfance = (i: number, k: string) =>
  brouillonPerso.affin.enfance
    .flatMap((e: Enfance, j: number) =>
      ["plus", "moins"].filter((f) => !(j === i && f === k)).map((f) => e[f as "plus" | "moins"]),
    )
    .filter(Boolean);
export const LIMITES: Record<string, string> = {
  frequence: "Limitation de fréquence (ex. une seule fois par jour)",
  succes: "Limitation de succès : 50 % de réussite, conséquences désastreuses en cas d'échec",
  nombre: "Limitation du nombre d'utilisations (ensuite, plus utilisable)",
};
export function affinitesValides() {
  const a = brouillonPerso.affin;
  if (!estMage() && ORIENTATIONS[a.orient]) {
    if (!a.c1 || !a.c2) return "Choisis les deux compétences représentatives de la profession";
    if (a.c1 === a.c2) return "Choisis deux compétences différentes";
  }
  const vus = new Set<string>();
  for (const e of a.enfance) {
    if (!e.plus || !e.moins) return "Complète chaque bonus / malus (ou retire la ligne)";
    if (e.plus === e.moins) return "Le malus doit porter sur une autre compétence";
    for (const n of [e.plus, e.moins]) {
      if (vus.has(n)) return `${n} est utilisée deux fois dans « Quand j'étais petit… »`;
      vus.add(n);
    }
  }
  return "";
}
export function appliquerAffinites(p: any) {
  const a = brouillonPerso.affin;
  const add = (n: string, v: number) => {
    const c = p.comps.find((x: Competence) => x.nom === n);
    if (c) c.mod = (+c.mod || 0) + v;
  };
  const o = ORIENTATIONS[a.orient];
  if (!estMage() && o && a.c1 && a.c2) {
    add(a.c1, o[1]);
    add(a.c2, o[1]);
    PARTIE.regles.groupe = a.orient;
  }
  const why = [];
  for (const e of a.enfance) {
    add(e.plus, e.val);
    add(e.moins, -e.val);
    why.push(`• ${e.plus} +${e.val}, ${e.moins} −${e.val}${e.why ? ` : ${e.why}` : ""}`);
  }
  if (why.length) p.notes = [p.notes, "Quand j'étais petit…", ...why].filter(Boolean).join("\n");
  if (a.sp.nom.trim()) {
    const lim = `Limitation : ${LIMITES[a.sp.lim].split(" (")[0].split(" :")[0].toLowerCase()}${a.sp.limTxt ? ` (${a.sp.limTxt})` : ""}.`;
    p.specs.push({
      id: "s" + Date.now().toString(36) + "sp",
      nom: a.sp.nom.trim(),
      c1: "",
      c2: "",
      bonus: 0,
      fixe: a.sp.lim === "succes" ? 50 : null,
      capa: a.sp.lim !== "succes",
      desc: [a.sp.desc.trim(), lim].filter(Boolean).join(" — "),
    });
  }
}

// ---------- Équipement de départ ----------
export const kitChoisi = () => KITS.find((k) => k.n === brouillonPerso.eq.kit);
export const objetsMax = () =>
  brouillonPerso.eq.mode === "kit" ? DEPART.objetsAvecKit : DEPART.objetsLibres;
export const objetsArmes = (mains: number) =>
  ARMES.filter((w) => w.m === mains).map((w) => ({
    n: w.n,
    sub: `${w.d} · ${w.type === "distance" ? "à distance" : "corps à corps"}${w.portee ? " · " + w.portee : ""}`,
  }));
export function equipementValide() {
  const e = brouillonPerso.eq;
  if (!e.mode) return "Choisis un kit ou des possessions libres";
  if (e.mode === "kit") {
    const k = kitChoisi();
    if (!k) return "Choisis un kit";
    for (const it of k.items) {
      if (!("choix" in it)) continue;
      if (it.choix === "arme1" && !e.arme1) return "Choisis l'arme à une main du kit";
      if (it.choix === "armes" && e.armesMode === "une" && (!e.armeA || !e.armeB))
        return "Choisis les deux armes à une main du kit";
      if (it.choix === "armes" && e.armesMode === "deux" && !e.arme2m)
        return "Choisis l'arme à deux mains du kit";
    }
  }
  if (e.objets.length > objetsMax()) return `${objetsMax()} objets au maximum`;
  if (e.couronnes == null) return `Lance ${DEPART.argent} pour la bourse (ou saisis le montant)`;
  return "";
}

/** Liste complète des objets de départ (kit + objets choisis). */
export const sacs = new Set<string>();
export function listeEquipement(): { n: string; q: number }[] {
  const e = brouillonPerso.eq,
    out: { n: string; q: number }[] = [];
  const push = (n: string, q = 1) => {
    if (!n) return;
    const f = out.find((x) => x.n === n);
    if (f) f.q += q;
    else out.push({ n, q });
  };
  const k = e.mode === "kit" ? kitChoisi() : null;
  if (k) {
    push(k.sac);
    sacs.add(k.sac);
    for (const it of k.items) {
      if ("choix" in it) {
        if (it.choix === "arme1") push(e.arme1);
        else if (it.choix === "armes")
          e.armesMode === "une" ? (push(e.armeA), push(e.armeB)) : push(e.arme2m);
        else {
          const o = it.options[+e.alt || 0];
          push(o.n, o.q);
        }
      } else {
        const lib = it.libre && (e.libres[it.n] || "").trim();
        push(`${it.n}${lib ? ` (${lib})` : it.note ? ` (${it.note})` : ""}`, it.q || 1);
      }
    }
  }
  e.objets.forEach((o: { n: string; q: number }) => push(o.n, o.q));
  return out;
}

/** Range l'équipement de départ : arme principale, arme secondaire (ou bouclier), armure portée,
 *  le reste dans l'inventaire. */
export function appliquerEquipement(p: any) {
  let armure = "",
    bouclier = false;
  const armes: string[] = [];
  const inv: { n: string; q: number; c?: string }[] = [];
  const toInv = (n: string, q: number, c?: string) => {
    const f = inv.find((x) => x.n === n);
    if (f) f.q += q;
    else inv.push({ n, q, c });
  };
  for (const it of listeEquipement()) {
    for (let i = 0; i < it.q; i++) {
      const w = armeParNom(it.n);
      const a = armureParNom(it.n);
      const isB = PROTECTIONS.some((x) => x.t === "bouclier" && x.n === it.n);
      if (w) armes.push(w.n);
      else if (a && !armure) armure = a.n;
      else if (isB && !bouclier) bouclier = true;
      else {
        const c = CATEGORIES_OBJETS.find((x) => x.n === it.n);
        toInv(it.n, 1, c ? c.c : a ? "Armures" : isB ? "Armes" : sacs.has(it.n) ? "Contenant" : "Objet");
      }
    }
  }
  // le bouclier prend la place d'arme secondaire ; les armes en plus vont dans l'inventaire
  const principale = armes.shift() || "";
  const secondaire = bouclier ? "__bouclier" : armes.shift() || "";
  armes.forEach((n) => toInv(n, 1, "Armes"));
  p.armes = [{ w: principale }, { w: secondaire }];
  p.inv = inv.filter((x) => x.q > 0);
  // arc et arbalète sont fournis avec 20 flèches ou carreaux, rangés dans l'inventaire
  p.armes.forEach((a: any) => {
    const m = munitionDe(armeParNom(a.w));
    if (m) ajouterMunitions(p, m, 20);
  });
  rangerMunitions(p);
  p.armure = armure;
  p.bourse = { co: +brouillonPerso.eq.couronnes || 0, or: 0, sc: 0, ro: 0 };
}

export function etapeValide() {
  if (etape === 0 && !brouillonPerso.nom.trim()) return "Donne un nom au personnage";
  if (etape === 1 && brouillonPerso.methode === "repartition") {
    if (sommeCarac() !== brouillonPerso.total)
      return `La répartition doit faire ${brouillonPerso.total} points (actuellement ${sommeCarac()})`;
    const k = CLES_CARAC.find((k) => +brouillonPerso.carac[k] < CMIN || +brouillonPerso.carac[k] > CMAX);
    if (k) return `${k} doit être entre ${CMIN} et ${CMAX}`;
  }
  if (etape === 1 && brouillonPerso.methode === "trois" && brouillonPerso.lot < 0)
    return "Lance les trois lots puis choisis-en un";
  if (etape === 2 && !brouillonPerso.origine) return "Choisis une origine";
  if (etape === 3 && !brouillonPerso.metier.trim())
    return "Donne une profession au personnage (libre, ou choisis une idée)";
  if (etape === MAGIE) return magieValide();
  if (etape === AFFIN) return affinitesValides();
  if (etape === EQ) return equipementValide();
  return "";
}

/** Nouveau brouillon, à la première étape. */
export function nouvelleCreation() {
  brouillonPerso = nouveauBrouillon();
  etape = 0;
}
/** Étape précédente (l'étape Magie est sautée pour qui n'est pas mage). */
export function etapePrecedente() {
  if (etape > 0) etape--;
  if (etape === MAGIE && !estMage()) etape--;
}
/** Étape suivante (l'étape Magie est sautée pour qui n'est pas mage). */
export function etapeSuivante() {
  etape++;
  if (etape === MAGIE && !estMage()) etape++;
}
