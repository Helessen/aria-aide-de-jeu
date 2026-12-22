// Création de personnage : CONTRÔLEUR. Ouvre et ferme l'assistant, réagit aux saisies et aux clics,
// fait avancer les étapes et crée la fiche à la fin.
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
import { nomMunition, munitionDe } from "../fluid";
import { CATEGORIES_OBJETS, armureParNom, lancerDesDegats, armeParNom } from "../equipment";
import { nomPourRejoindre } from "../net";
import { store } from "../store";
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
import {
  AFFIN,
  EQ,
  CLES_CARAC,
  LANGUE_COMMUNE,
  MAGIE,
  ETAPES,
  appliquerAffinites,
  appliquerEquipement,
  appliquerMagie,
  autoMetier,
  brouillonPerso,
  dropPretire,
  etapePrecedente,
  etapeSuivante,
  caracFinale,
  kitChoisi,
  languesMax,
  estMage,
  mageFromProfession,
  objetsMax,
  nouvelleCreation,
  origineChoisie,
  professionChoisie,
  definirMage,
  etape,
  etapeValide,
} from "./modele";
import { afficherEtape, surRendu } from "./vue";

export function ouvrirCreation() {
  nouvelleCreation();
  $("creaOv").hidden = false;
  afficherEtape();
}
export function fermerCreation() {
  $("creaOv").hidden = true;
}

export function brancherMagie(b: HTMLElement) {
  b.querySelectorAll<HTMLInputElement>('[name="mgSort"]').forEach(
    (x) => (x.onchange = () => (brouillonPerso.magie.sort = x.value)),
  );
  if ($("mgForce")) $("mgForce").onchange = (e: any) => (brouillonPerso.magie.force = e.target.checked);
}
export function brancherAffinites(b: HTMLElement) {
  const a = brouillonPerso.affin;
  if ($("afOrient")) $("afOrient").onchange = (e: any) => ((a.orient = e.target.value), afficherEtape());
  b.querySelectorAll<HTMLInputElement>("[data-af]").forEach(
    (x) => (x.onchange = () => ((a[x.dataset.af!] = x.value), afficherEtape())),
  );
  b.querySelectorAll<HTMLInputElement>("[data-en]").forEach(
    (x) =>
      (x[x.tagName === "INPUT" ? "oninput" : "onchange"] = () => {
        const e = a.enfance[+x.dataset.en!];
        e[x.dataset.k!] = x.dataset.k === "val" ? +x.value : x.value;
        if (x.tagName === "SELECT" && x.dataset.k !== "val") afficherEtape();
      }),
  );
  b.querySelectorAll<HTMLInputElement>("[data-endel]").forEach(
    (x) => (x.onclick = () => (a.enfance.splice(+x.dataset.endel!, 1), afficherEtape())),
  );
  if ($("afEnf"))
    $("afEnf").onclick = () => (a.enfance.push({ plus: "", val: 10, moins: "", why: "" }), afficherEtape());
  $("afSpNom").oninput = (e: any) => (a.sp.nom = e.target.value);
  $("afSpDesc").oninput = (e: any) => (a.sp.desc = e.target.value);
  $("afSpLim").onchange = (e: any) => (a.sp.lim = e.target.value);
  $("afSpLimTxt").oninput = (e: any) => (a.sp.limTxt = e.target.value);
}
export function brancher() {
  const b: HTMLElement = $("creaBody");
  const val = (id: string, k: string) =>
    $(id) && ($(id).oninput = (e: any) => (brouillonPerso[k] = e.target.value));
  val("cwNom", "nom");
  val("cwAge", "age");
  val("cwGenial", "genial");
  val("cwProb", "probleme");
  if ($("cwTotal"))
    $("cwTotal").onchange = (e: any) => ((brouillonPerso.total = +e.target.value || 0), afficherEtape());
  if ($("cwDes")) $("cwDes").oninput = (e: any) => (brouillonPerso.des = e.target.value);
  if ($("cwPv")) $("cwPv").oninput = (e: any) => (brouillonPerso.pv = +e.target.value || 0);
  if ($("cwExc"))
    $("cwExc").onchange = (e: any) => ((brouillonPerso.exceptions = e.target.checked), afficherEtape());
  if ($("cwRollAll"))
    $("cwRollAll").onclick = () => {
      CLES_CARAC.forEach(tirerCarac);
      afficherEtape();
    };
  b.querySelectorAll<HTMLInputElement>("[data-cwm]").forEach(
    (x) => (x.onclick = () => ((brouillonPerso.methode = x.dataset.cwm), afficherEtape())),
  );
  b.querySelectorAll<HTMLInputElement>("[data-cwc]").forEach((x) =>
    x.addEventListener(
      "change",
      () => ((brouillonPerso.carac[x.dataset.cwc!] = +x.value || 0), afficherEtape()),
    ),
  );
  b.querySelectorAll<HTMLInputElement>("[data-cwi]").forEach(
    (x) =>
      (x.onclick = () => (
        (brouillonPerso.metier = x.dataset.cwi),
        definirMage(""),
        dropPretire(),
        afficherEtape()
      )),
  );
  if ($("cwMetier")) {
    $("cwMetier").oninput = (e: any) => (brouillonPerso.metier = e.target.value);
    // la profession saisie change les compétences de métier proposées
    $("cwMetier").onchange = () => afficherEtape();
  }
  const ma = b.querySelector(".mautres") as HTMLDetailsElement | null;
  if (ma) ma.ontoggle = () => (brouillonPerso.mcOuvert = ma.open);
  b.querySelectorAll("[data-cwmc]").forEach(
    (x: any) =>
      (x.onchange = () => {
        const n = x.dataset.cwmc;
        brouillonPerso.metierComps = x.checked
          ? [...new Set([...brouillonPerso.metierComps, n])]
          : brouillonPerso.metierComps.filter((c: any) => c !== n);
        brouillonPerso.mcTouche = true;
        afficherEtape();
      }),
  );
  if ($("cwTrois"))
    $("cwTrois").onclick = () => {
      brouillonPerso.lots = [0, 1, 2].map(
        () =>
          Object.fromEntries(
            CLES_CARAC.map((k) => [k, (lancerDesDegats("3d6") || { total: 10 }).total]),
          ) as Record<CaracKey, number>,
      );
      brouillonPerso.lot = -1;
      afficherEtape();
    };
  b.querySelectorAll<HTMLInputElement>("[data-lot]").forEach(
    (x) =>
      (x.onclick = () => (
        (brouillonPerso.lot = +x.dataset.lot!),
        (brouillonPerso.carac = { ...brouillonPerso.lots[brouillonPerso.lot] }),
        afficherEtape()
      )),
  );
  b.querySelectorAll<HTMLInputElement>("[data-cwr]").forEach(
    (x) => (x.onclick = () => (tirerCarac(x.dataset.cwr!), afficherEtape())),
  );
  b.querySelectorAll<HTMLInputElement>("[data-cwo]").forEach(
    (x) =>
      (x.onclick = () => {
        brouillonPerso.origine = x.dataset.cwo;
        // la langue de l'origine est cochée d'office (dans la limite autorisée)
        brouillonPerso.langues = [
          ...new Set([...origineChoisie()!.langues, ...brouillonPerso.langues]),
        ].slice(0, languesMax());
        afficherEtape();
      }),
  );
  b.querySelectorAll<HTMLInputElement>("[data-cwp]").forEach(
    (x) =>
      (x.onclick = () => {
        const prev = brouillonPerso.profession;
        brouillonPerso.profession = prev === x.dataset.cwp ? "" : x.dataset.cwp;
        if (!brouillonPerso.metier.trim() || brouillonPerso.metier === prev || autoMetier())
          brouillonPerso.metier = brouillonPerso.profession;
        // un prétiré de mage fixe le type de magie ; un autre prétiré n'est pas mage
        definirMage(brouillonPerso.profession ? mageFromProfession(brouillonPerso.profession) : "");
        if (/bouclier/i.test(brouillonPerso.profession)) brouillonPerso.magie.sort = "Bouclier";
        afficherEtape();
      }),
  );
  b.querySelectorAll<HTMLInputElement>("[data-cwmg]").forEach(
    (x) =>
      (x.onclick = () => {
        const t = brouillonPerso.magie.type === x.dataset.cwmg ? "" : x.dataset.cwmg;
        if (!t) {
          if (autoMetier()) brouillonPerso.metier = "";
          definirMage("");
          if (brouillonPerso.profession && mageFromProfession(brouillonPerso.profession)) dropPretire();
        } else {
          // un prétiré non-mage (ou d'une autre magie) ne se cumule pas avec le mage
          if (brouillonPerso.profession && mageFromProfession(brouillonPerso.profession) !== t) dropPretire();
          if (!brouillonPerso.metier.trim() || autoMetier() || !brouillonPerso.profession)
            brouillonPerso.metier = mageDef(t)!.n;
          definirMage(t);
        }
        afficherEtape();
      }),
  );
  if (etape === EQ) brancherEquipement(b);
  if (etape === MAGIE) brancherMagie(b);
  if (etape === AFFIN) brancherAffinites(b);
  b.querySelectorAll<HTMLInputElement>("[data-cwl]").forEach((x) =>
    x.addEventListener("change", () => {
      brouillonPerso.langues = x.checked
        ? [...new Set([...brouillonPerso.langues, x.dataset.cwl])]
        : brouillonPerso.langues.filter((l: any) => l !== x.dataset.cwl);
      afficherEtape();
    }),
  );
  if ($("cwLangPlus"))
    $("cwLangPlus").onchange = (e: any) => {
      brouillonPerso.langPlus = e.target.checked;
      if (!brouillonPerso.langPlus) brouillonPerso.langues = brouillonPerso.langues.slice(0, 1);
      afficherEtape();
    };
}
export function brancherEquipement(b: HTMLElement) {
  const e = brouillonPerso.eq;
  b.querySelectorAll<HTMLInputElement>("[data-eqm]").forEach(
    (x) => (x.onclick = () => ((e.mode = x.dataset.eqm), afficherEtape())),
  );
  b.querySelectorAll<HTMLInputElement>("[data-kit]").forEach(
    (x) => (x.onclick = () => ((e.kit = x.dataset.kit), afficherEtape())),
  );
  b.querySelectorAll<HTMLInputElement>("[data-eqv]").forEach(
    (x) => (x.onchange = () => ((e[x.dataset.eqv!] = x.value), afficherEtape())),
  );
  b.querySelectorAll<HTMLInputElement>("[data-eqv-m]").forEach(
    (x) => (x.onclick = () => ((e.armesMode = x.dataset.eqvM), afficherEtape())),
  );
  b.querySelectorAll<HTMLInputElement>("[data-eqlib]").forEach(
    (x) => (x.oninput = () => (e.libres[x.dataset.eqlib!] = x.value)),
  );
  b.querySelectorAll<HTMLInputElement>("[data-eqdel]").forEach(
    (x) => (x.onclick = () => (e.objets.splice(+x.dataset.eqdel!, 1), afficherEtape())),
  );
  b.querySelectorAll<HTMLInputElement>("[data-eqq]").forEach(
    (x) => (x.onchange = () => (e.objets[+x.dataset.eqq!].q = Math.max(1, +x.value || 1))),
  );
  const add = () => {
    const n = $("eqNew").value.trim();
    if (!n) return;
    if (e.objets.length >= objetsMax()) return afficherMessage(`${objetsMax()} objets au maximum`);
    const known = CATEGORIES_OBJETS.find((x) => x.n.toLowerCase() === n.toLowerCase());
    e.objets.push({ n: known ? known.n : n, q: Math.max(1, +$("eqNewQ").value || 1) });
    afficherEtape();
    $("eqNew") && $("eqNew").focus();
  };
  if ($("eqAdd")) $("eqAdd").onclick = add;
  if ($("eqNew")) {
    brancherRecherche(
      $("eqNew"),
      CATEGORIES_OBJETS.filter((x) => x.c !== "Services").map((x) => ({
        n: x.n,
        sub: x.c + (x.note ? " · " + x.note : ""),
      })),
      () => {},
    );
    $("eqNew").addEventListener(
      "keydown",
      (ev: KeyboardEvent) => ev.key === "Enter" && (ev.preventDefault(), add()),
    );
  }
  b.querySelectorAll("[data-eqw]").forEach(
    (x: any) =>
      (x.onchange = () => {
        e[x.dataset.eqw] = x.value;
        afficherEtape();
      }),
  );
  if ($("eqRoll"))
    $("eqRoll").onclick = () => {
      const r = lancerDesDegats(DEPART.argent);
      e.couronnes = r ? r.total : 1;
      afficherEtape();
      afficherMessage(`${DEPART.argent} : ${e.couronnes} couronne${e.couronnes > 1 ? "s" : ""} d'or`);
    };
  if ($("eqCo"))
    $("eqCo").oninput = (ev: any) =>
      (e.couronnes = ev.target.value === "" ? null : Math.max(0, +ev.target.value || 0));
}

export function tirerCarac(k: string) {
  const r = lancerDesDegats(brouillonPerso.des);
  if (!r) return afficherMessage(`Formule de dés illisible : « ${brouillonPerso.des} » (ex. 3d6 ou 2d6+6)`);
  brouillonPerso.carac[k] = r.total;
}

export function creerPersonnage() {
  const p = persoVide();
  const prof = professionChoisie();
  Object.assign(p, {
    nom: brouillonPerso.nom.trim(),
    age: brouillonPerso.age,
    genial: brouillonPerso.genial,
    probleme: brouillonPerso.probleme,
    origine: brouillonPerso.origine,
    peuple: brouillonPerso.origine,
    metier: brouillonPerso.metier.trim() || (prof ? prof.n : ""),
    langues: [LANGUE_COMMUNE, ...brouillonPerso.langues],
    pv: +brouillonPerso.pv || 0,
    pvMax: +brouillonPerso.pv || 0,
    carac: Object.fromEntries(CLES_CARAC.map((k) => [k, caracFinale(k)])),
  });
  p.specs = (prof ? prof.comps : []).map((c, i): Competence => ({
    id: "s" + Date.now().toString(36) + i,
    nom: c.n,
    c1: "",
    c2: "",
    bonus: 0,
    fixe: c.score,
    capa: c.score == null,
    desc: c.desc,
  }));
  // compétences de métier (catégories génériques : artisan, médecine…), sauf pour un mage
  if (!estMage())
    brouillonPerso.metierComps.forEach((n: string, i: string) => {
      if (p.specs.some((c: any) => c.nom === n)) return;
      const def = METIERS.flatMap((m) => m.competences).find((c) => c.n === n);
      p.specs.push({
        id: "s" + Date.now().toString(36) + "m" + i,
        nom: n,
        c1: (def ? def.c1 : "") as CaracKey | "",
        c2: (def ? def.c2 : "") as CaracKey | "",
        bonus: 0,
      });
    });
  appliquerMagie(p);
  appliquerAffinites(p);
  appliquerEquipement(p);
  if (RESEAU.on && !estMJ()) p.owner = RESEAU.cid;
  PARTIE.persos.push(p);
  PARTIE.cur = PARTIE.persos.length - 1;
  fermerCreation();
  $("joinOv").hidden = true;
  $("view-fiche").classList.remove("nofiche");
  location.hash = "#fiche";
  // action sur le store : sauvegarde, puis la fiche (abonnée) se redessine
  store.valider("creerPersonnage", "fiche");
  afficherMessage(`${p.nom} est prêt·e : répartis maintenant les points bonus des compétences`);
}

export function init_creation() {
  surRendu(brancher);
  $("pCrea").onclick = ouvrirCreation;
  $("creaClose").onclick = fermerCreation;
  $("creaPrev").onclick = () => {
    etapePrecedente();
    afficherEtape();
  };
  $("creaNext").onclick = () => {
    const err = etapeValide();
    if (err) return afficherMessage(err);
    if (etape === ETAPES.length - 1) return creerPersonnage();
    etapeSuivante(); // pas mage : l'étape Magie est sautée
    afficherEtape();
  };
  if ($("joinCrea")) $("joinCrea").onclick = () => nomPourRejoindre() && ouvrirCreation();
  void P;
}
