// Création libre : une fiche vierge où tout se règle à la main (caractéristiques, PV, compétences spéciales,
// armes, pouvoirs), sans les limites du livre. La liste de contrôle avertit au lieu de bloquer ;
// la fiche est ensuite soumise au MJ, qui la valide ou la renvoie en création.
import { nomPourRejoindre } from "./net";
import { afficherTout } from "./sheet";
import { $, RESEAU, PARTIE, persoVide, estMJ, selection, sauvegarder, afficherMessage } from "./state";

export function creationLibre(nom = "") {
  const p: any = Object.assign(persoVide(), {
    nom,
    libre: true,
    genial: "",
    probleme: "",
    pouvoirs: [],
  });
  if (RESEAU.on && !estMJ()) p.owner = RESEAU.cid;
  PARTIE.persos.push(p);
  PARTIE.cur = PARTIE.persos.length - 1;
  sauvegarder();
  $("joinOv").hidden = true;
  $("view-fiche").classList.remove("nofiche");
  location.hash = "#fiche";
  afficherTout();
  afficherMessage("Création libre : remplis la fiche à ta façon, ajoute des pouvoirs, puis soumets-la au MJ");
  const n = selection('[data-k="nom"]') as HTMLInputElement;
  if (n && !nom) n.focus();
}

export function init_libre() {
  if ($("pLibre")) $("pLibre").onclick = () => creationLibre();
  if ($("joinLibre")) $("joinLibre").onclick = () => nomPourRejoindre() && creationLibre(RESEAU.name);
}
