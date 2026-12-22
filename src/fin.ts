import type { Combattant } from "./types";
// Fin du combat : le MJ annonce l'issue (victoire, défaite, fuite) avec le bilan des adversaires vaincus,
// affichée en grand chez toute la table et tracée dans le journal.
import { evenements } from "./bus";
import { jouer } from "./bruitages";
import {
  COMBAT,
  infoCombattant,
  noterCombat,
  rendreArmes,
  rendreConnue,
  afficherCombat,
  rendreArmesFinCombat,
} from "./combat";
import { ajouterEntreeLocale } from "./journal";
import { envoyerReseau } from "./net";
import { $, RESEAU, echapper, estMJ, sauvegarder } from "./state";

const TITRES: Record<string, string> = { victoire: "VICTOIRE !", defaite: "DÉFAITE…", fuite: "REPLI" };
const estHorsCombat = (f: { pv?: number; pvMax?: number } | null | undefined) =>
  !!f && !!f.pvMax && f.pv !== undefined && f.pv <= 0;
/** « Bandit de grand chemin 2 » → « Bandit de grand chemin » ; « Chef des bandits (boss) » → « Chef des bandits ». */
const nomDeBase = (nom: string) =>
  String(nom || "")
    .replace(/\s*\(.*?\)\s*/g, " ")
    .replace(/\s+\d+$/, "")
    .trim();
const pluriel = (nom: string, n: number) => {
  if (n < 2) return nom;
  const [w, ...rest] = nom.split(" ");
  return [/[sxz]$/i.test(w) ? w : w + "s", ...rest].join(" ");
};
const liste = (l: string[]) =>
  l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} et ${l[l.length - 1]}`;

/** Bilan du combat : issue probable et adversaires vaincus, regroupés par type. */
export function bilan() {
  const ennemis = COMBAT.list.filter(
    (r) => infoCombattant(r) && !infoCombattant(r)!.ally && !infoCombattant(r)!.neutre,
  );
  const allies = COMBAT.list.filter((r) => infoCombattant(r) && infoCombattant(r)!.ally);
  const grouper = (l: any[]) => {
    const m = new Map<string, number>();
    l.forEach((r: Combattant) =>
      m.set(nomDeBase(infoCombattant(r)!.nom), (m.get(nomDeBase(infoCombattant(r)!.nom)) || 0) + 1),
    );
    return liste([...m].map(([n, k]) => `${k} ${pluriel(n, k)}`));
  };
  const vaincus = ennemis.filter((r) => estHorsCombat(infoCombattant(r)));
  const fuis = ennemis.filter((r) => r.fui && !estHorsCombat(infoCombattant(r)));
  const restants = ennemis.filter((r) => !r.fui && !estHorsCombat(infoCombattant(r))).length;
  const perdus = allies.length && allies.every((r) => estHorsCombat(infoCombattant(r)) || r.fui);
  return {
    issue: perdus ? "defaite" : "victoire",
    tableau: grouper(vaincus),
    fuite: grouper(fuis),
    nFuite: fuis.length,
    restants,
    // tous les adversaires vaincus ou en fuite : le combat est gagné
    gagne: !!ennemis.length && !restants,
  };
}
function texteDe(issue: string) {
  const b = bilan();
  if (issue === "defaite")
    return "Vos héros sont tombés… Le destin d'Aria est désormais entre les mains du MJ.";
  if (issue === "fuite")
    return `Vous battez en retraite${b.tableau ? ` après avoir vaincu ${b.tableau}` : ""}.`;
  const fuite = b.nFuite ? ` ${b.fuite} ${b.nFuite > 1 ? "prennent" : "prend"} la fuite.` : "";
  const reste = b.restants
    ? ` ${b.restants > 1 ? "Les survivants prennent" : "Le survivant prend"} la fuite.`
    : "";
  return b.tableau
    ? `Vous avez vaincu ${b.tableau}.${fuite}${reste}`
    : fuite
      ? fuite.trim()
      : "Vos ennemis prennent la fuite !";
}
function editer() {
  const b = bilan();
  $("finBody").innerHTML = `<h2>Fin du combat</h2>
   <div class="row" style="align-items:end">
    <label>Issue<select id="finIssue">${Object.entries({
      victoire: "Victoire",
      fuite: "Repli des héros",
      defaite: "Défaite",
    })
      .map(([k, n]) => `<option value="${k}"${k === b.issue ? " selected" : ""}>${n}</option>`)
      .join("")}</select></label>
   </div>
   <label>Message affiché à la table<textarea id="finTxt" rows="3">${echapper(texteDe(b.issue))}</textarea></label>
   <div class="row"><button class="main" data-fin="annonce">Annoncer à la table</button><button data-fin="vider">Annoncer et vider le combat</button><button data-fin="close">Annuler</button></div>
   <p class="note" style="margin:0">Le message s'affiche en grand chez tous les joueurs et reste dans le journal.</p>`;
  $("finOv").classList.remove("annonce");
  $("finOv").hidden = false;
  $("finIssue").onchange = (e: Event) =>
    (($("finTxt") as HTMLTextAreaElement).value = texteDe((e.target as HTMLInputElement).value));
}
function afficher(issue: string, titre: string, texte: string) {
  jouer(issue === "defaite" ? "defaite" : issue === "victoire" ? "victoire" : "rate");
  const em = { victoire: "⚔", defaite: "✝", fuite: "➶" }[issue] || "⚔";
  // cadre décoré : coins ornés, emblème et filets, couleurs selon l'issue
  $("finBody").innerHTML = `<div class="fincadre ${echapper(issue)}">
    <i class="coin hg"></i><i class="coin hd"></i><i class="coin bg"></i><i class="coin bd"></i>
    <div class="finembleme">${em}</div>
    <div class="fintitre ${echapper(issue)}">${echapper(titre)}</div>
    <div class="finfilet"><span></span>${em}<span></span></div>
    <p class="fintexte">${echapper(texte)}</p>
    <button class="main" data-fin="close">Fermer</button>
  </div>`;
  $("finOv").classList.add("annonce");
  $("finOv").dataset.issue = issue;
  $("finOv").hidden = false;
}
function annoncer(vider: boolean) {
  const issue = ($("finIssue") as HTMLSelectElement).value,
    texte = ($("finTxt") as HTMLTextAreaElement).value.trim(),
    titre = TITRES[issue];
  if (RESEAU.on) envoyerReseau({ t: "annonce", issue, titre, texte });
  else ajouterEntreeLocale({ kind: "sys", text: `${titre} — ${texte}` } as any);
  noterCombat(`${titre} ${texte}`);
  // fin du combat : les armes lancées reviennent à leurs propriétaires
  rendreArmes();
  // affûtage et autres bonus « prochain combat » : terminés
  rendreArmesFinCombat();
  // une victoire apprend aux héros à connaître les créatures vaincues
  if (issue === "victoire")
    COMBAT.list
      .filter(
        (r) =>
          r.src === "best" &&
          infoCombattant(r) &&
          !infoCombattant(r)!.ally &&
          estHorsCombat(infoCombattant(r)),
      )
      .forEach((r) => rendreConnue(r.ref!, "Victoire"));
  if (vider) {
    COMBAT.list = [];
    COMBAT.turn = 0;
    COMBAT.round = 1;
    COMBAT.log = [];
    COMBAT.def = null;
  }
  sauvegarder();
  afficherCombat();
  afficher(issue, titre, texte);
}
export function init_fin() {
  $("cReset").onclick = () => (estMJ() ? editer() : null);
  $("finOv").addEventListener("click", (e: Event) => {
    if (e.target === $("finOv")) return ($("finOv").hidden = true);
    const b = (e.target as any).closest("[data-fin]");
    if (!b) return;
    const k = b.dataset.fin;
    if (k === "close") $("finOv").hidden = true;
    if (k === "annonce") annoncer(false);
    if (k === "vider") annoncer(true);
  });
  evenements.message.annonce = (m) => afficher(m.issue, m.titre, m.texte);
}
