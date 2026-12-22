// Achats au catalogue : le MJ valide chaque achat et peut marchander le prix (le catalogue donne un
// prix moyen). Les demandes des joueurs passent une par une, dans l'ordre d'arrivée :
// - en ligne, elles attendent sur le serveur, qui retire l'argent et ajoute l'objet à la fiche ;
// - sur un seul écran (mode joueur), elles attendent dans la partie jusqu'au retour en mode MJ.
import { evenements } from "./bus";
import {
  CATEGORIES_OBJETS,
  PIECES,
  ajouterObjet,
  bourseEnRois,
  formaterPrix,
  reglerBourse,
} from "./equipment";
import { envoyerReseau } from "./net";
import { $, P, PARTIE, RESEAU, echapper, estMJ, afficherMessage, sauvegarder } from "./state";
import type { Perso } from "./types";

type Demande = { id: string; persoId: string; n: string; who?: string };
let enCours: Demande | null = null;
const traitees = new Set<string>(); // demandes déjà décidées, en attente de la mise à jour du serveur

const objet = (n: string) => CATEGORIES_OBJETS.find((o) => o.n === n);
const persoDe = (id: string): Perso | undefined => PARTIE.persos.find((p) => p.id === id);
const enLigneJoueur = () => RESEAU.on && !estMJ();

/** Bouton « Acheter » du catalogue. */
export function demanderAchat(n: string) {
  if (!objet(n)) return;
  if (enLigneJoueur()) {
    envoyerReseau({ t: "achat", persoId: P().id, n });
    afficherMessage(`Demande envoyée au MJ : ${n}`);
    return;
  }
  if (!estMJ()) {
    // même écran, mode joueur : la demande attend que le MJ repasse en mode MJ
    PARTIE.achats = [...(PARTIE.achats || []), { id: "l" + Date.now().toString(36), persoId: P().id, n }];
    sauvegarder();
    afficherMessage(`Demande d'achat enregistrée : le MJ la validera en repassant en mode MJ`);
    return;
  }
  ouvrir({ id: "", persoId: P().id, n });
}

function prixSaisi() {
  return PIECES.reduce(
    (t, [k, , v]) =>
      t + Math.max(0, +($("achatPrix").querySelector(`[data-ap="${k}"]`) as HTMLInputElement).value || 0) * v,
    0,
  );
}
function majBourse() {
  if (!enCours) return;
  const p = persoDe(enCours.persoId);
  if (!p) return;
  const a = bourseEnRois(p),
    prix = prixSaisi();
  $("achatBourse").textContent =
    `Bourse : ${formaterPrix(a)}${a < prix ? " · pas assez d'argent" : ` · reste ${formaterPrix(a - prix)}`}`;
  ($("achatOk") as HTMLButtonElement).disabled = a < prix;
}
function ouvrir(d: Demande) {
  const p = persoDe(d.persoId),
    x = objet(d.n);
  if (!p || !x) {
    if (d.id) decider(d, false, 0);
    return;
  }
  enCours = d;
  const qui = d.who
    ? `${echapper(d.who)} (${echapper(p.nom || "personnage")})`
    : echapper(p.nom || "Le personnage");
  $("achatTxt").innerHTML = `${qui} veut acheter <b>${echapper(x.n)}</b>.`;
  $("achatPrixCat").textContent = `Prix du catalogue : ${formaterPrix(x.prix!)}`;
  let r = Math.round(+x.prix! || 0);
  $("achatPrix").innerHTML = PIECES.map(([k, l, v]) => {
    const n = Math.floor(r / v);
    r -= n * v;
    return `<label>${l}<input type="number" min="0" data-ap="${k}" value="${n}"></label>`;
  }).join("");
  const file = (PARTIE.achats || []).length;
  $("achatFile").textContent =
    d.id && file > 1 ? `${file - 1} autre${file > 2 ? "s" : ""} achat${file > 2 ? "s" : ""} en attente` : "";
  majBourse();
  $("achatOv").hidden = false;
  $("achatOk").focus();
}
function fermer() {
  $("achatOv").hidden = true;
  enCours = null;
  setTimeout(suivante, 50);
}
/** En ligne : la décision part au serveur, qui applique l'achat à la fiche du joueur. */
function decider(d: Demande, ok: boolean, prix: number) {
  traitees.add(d.id);
  const x = objet(d.n);
  envoyerReseau({ t: "achatFin", id: d.id, ok, prix, c: x ? x.c : "Divers", texte: formaterPrix(prix) });
}
const estLocale = (d: Demande) => d.id.startsWith("l");
function retirerLocale(d: Demande) {
  PARTIE.achats = (PARTIE.achats || []).filter((a: Demande) => a.id !== d.id);
  sauvegarder();
}
function valider() {
  const d = enCours;
  if (!d) return;
  const p = persoDe(d.persoId),
    x = objet(d.n);
  const prix = prixSaisi();
  if (!p || !x) {
    if (d.id && estLocale(d)) retirerLocale(d);
    return fermer();
  }
  if (bourseEnRois(p) < prix) return afficherMessage("Pas assez d'argent dans la bourse");
  if (d.id && !estLocale(d)) decider(d, true, prix);
  else {
    if (d.id) retirerLocale(d);
    reglerBourse(bourseEnRois(p) - prix, p);
    ajouterObjet(x, p);
    afficherMessage(`${x.n} acheté pour ${formaterPrix(prix)}`);
  }
  fermer();
}
function refuser() {
  if (enCours && enCours.id) {
    if (estLocale(enCours)) {
      retirerLocale(enCours);
      afficherMessage(`Achat refusé : ${enCours.n}`);
    } else decider(enCours, false, 0);
  }
  fermer();
}
/** MJ : ouvre la prochaine demande de la file (la plus ancienne d'abord). */
function suivante() {
  if (!estMJ() || enCours) return;
  const d = (PARTIE.achats || []).find((a: Demande) => !traitees.has(a.id) && RESEAU.on !== estLocale(a));
  if (d) ouvrir(d);
}

export function init_achats() {
  $("achatOk").onclick = valider;
  $("achatNon").onclick = refuser;
  $("achatPrix").addEventListener("input", majBourse);
  evenements.afterApply.push(suivante);
  evenements.modeChange.push(() => setTimeout(suivante, 100)); // retour en mode MJ : demandes en attente
  setTimeout(suivante, 500);
  evenements.message.achatRep = (m: any) =>
    afficherMessage(
      m.ok
        ? `Achat validé : ${m.n} pour ${m.texte || "?"}`
        : m.err
          ? `Achat impossible : ${m.n} (${m.err})`
          : `Le MJ a refusé l'achat : ${m.n}`,
    );
}
