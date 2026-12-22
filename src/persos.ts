import type { Perso } from "./types";
import { afficherTout } from "./sheet";
import { ouvrirConnexion } from "./net";
import {
  $,
  RESEAU,
  P,
  PARTIE,
  persoVide,
  echapper,
  reparerPerso,
  selection,
  sauvegarder,
  afficherMessage,
} from "./state";

export const peutModifierPerso = (p: Perso) => !RESEAU.on || RESEAU.role === "mj" || p.owner === RESEAU.cid;
// confirmation de suppression : gardée même si la barre est redessinée (mise à jour réseau)
let armed: { id: string; until: number } | null = null;
const estArme = () => !!armed && P() && armed.id === P().id && Date.now() < armed.until;

export function afficherBarrePersos() {
  const vis = PARTIE.persos.map((p, i) => i).filter((i) => peutModifierPerso(PARTIE.persos[i]));
  const opt = (i: number) => {
    const p = PARTIE.persos[i];
    const et = p.etat === "creation" ? " · en création" : p.etat === "soumis" ? " · à valider" : "";
    return `<option value="${i}"${i === PARTIE.cur ? " selected" : ""}>${echapper(p.nom || "Sans nom")}${p.metier ? " — " + echapper(p.metier) : ""}${et}</option>`;
  };
  // rangés par groupe de joueurs (le groupe de la séance en premier)
  const gs: string[] = [...new Set<string>(vis.map((i) => (PARTIE.persos[i] as any).groupe || ""))].sort(
    (a, b) =>
      a === (PARTIE.regles.groupe || "")
        ? -1
        : b === (PARTIE.regles.groupe || "")
          ? 1
          : !a
            ? 1
            : !b
              ? -1
              : a.localeCompare(b),
  );
  $("persoSel").innerHTML =
    gs.length > 1 || gs[0]
      ? gs
          .map(
            (g) =>
              `<optgroup label="${echapper(g || "Sans groupe")}${g && g === PARTIE.regles.groupe ? " ★ séance" : ""}">${vis
                .filter((i) => ((PARTIE.persos[i] as any).groupe || "") === g)
                .map(opt)
                .join("")}</optgroup>`,
          )
          .join("")
      : vis.map(opt).join("");
  const b: HTMLButtonElement = $("pDelP");
  b.disabled = !P() || !peutModifierPerso(P()) || (!RESEAU.on && PARTIE.persos.length < 2);
  b.textContent = estArme() ? "Confirmer la suppression" : "Supprimer";
  b.classList.toggle("danger", estArme());
}

function supprimerCourant() {
  const p = P();
  const id = p.id,
    nom = p.nom || "Sans nom";
  armed = null;
  PARTIE.persos.splice(PARTIE.cur, 1);
  if (RESEAU.on) (RESEAU.gone = RESEAU.gone || new Set()).add(id);
  if (PARTIE.combat && Array.isArray(PARTIE.combat.list))
    PARTIE.combat.list = PARTIE.combat.list.filter((r) => !(r.src === "pj" && r.ref === id));
  // fiche suivante modifiable, sinon une fiche vierge (ou, pour un joueur, l'accueil)
  let i = PARTIE.persos.findIndex(peutModifierPerso);
  if (i < 0 && !(RESEAU.on && RESEAU.role !== "mj")) {
    PARTIE.persos.push(persoVide());
    i = PARTIE.persos.length - 1;
  }
  PARTIE.cur = Math.max(0, i);
  sauvegarder();
  afficherTout();
  afficherMessage(`${nom} supprimé·e`);
  if (i < 0) ouvrirConnexion();
}
export function init_persos() {
  $("persoSel").onchange = (e: Event) => {
    PARTIE.cur = +(e.target as any).value;
    sauvegarder();
    afficherTout();
  };
  $("pNew").onclick = () => {
    PARTIE.persos.push(
      Object.assign(
        persoVide(),
        { nom: "Nouveau personnage" },
        RESEAU.on && RESEAU.role !== "mj" ? { owner: RESEAU.cid } : {},
      ),
    );
    PARTIE.cur = PARTIE.persos.length - 1;
    sauvegarder();
    afficherTout();
    selection('[data-k="nom"]').select();
  };
  $("pDup").onclick = () => {
    const c = JSON.parse(JSON.stringify(P()));
    c.id = "";
    c.nom = (c.nom || "Personnage") + " (copie)";
    c.etat = "creation";
    if (RESEAU.on && RESEAU.role !== "mj") c.owner = RESEAU.cid;
    PARTIE.persos.push(reparerPerso(c));
    PARTIE.cur = PARTIE.persos.length - 1;
    sauvegarder();
    afficherTout();
    afficherMessage("Fiche dupliquée");
  };
  $("pDelP").onclick = () => {
    if (!P() || !peutModifierPerso(P())) return;
    if (!estArme()) {
      armed = { id: P().id, until: Date.now() + 5000 };
      afficherBarrePersos();
      setTimeout(() => !estArme() && afficherBarrePersos(), 5100);
      return;
    }
    supprimerCourant();
  };
}
