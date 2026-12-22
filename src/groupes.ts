// Groupes de joueurs (une table, une campagne, un jour de séance) : le MJ range les personnages,
// les déplace d'un groupe à l'autre (glisser-déposer ou menu) et choisit le groupe de la séance.
import { afficherCombat } from "./combat";
import { afficherBarrePersos } from "./persos";
import { afficherCouleur } from "./sheet";
import { $, PARTIE, echapper, estMJ, sauvegarder, afficherMessage } from "./state";

type InfoGroupe = { seance?: string };
const infos = (): Record<string, InfoGroupe> => (PARTIE.regles.groupes = PARTIE.regles.groupes || {});
/** Tous les groupes : ceux déclarés (même vides) et ceux portés par une fiche. */
export function listeGroupes(): string[] {
  const s = new Set<string>(Object.keys(infos()));
  PARTIE.persos.forEach((p: any) => p.groupe && s.add(p.groupe));
  return [...s].sort((a, b) => a.localeCompare(b));
}
const membres = (g: string) => PARTIE.persos.filter((p: any) => (p.groupe || "") === g);
const statut = (p: any) =>
  p.etat === "creation"
    ? "en création"
    : p.mort
      ? "✝ mort"
      : +p.pvMax > 0 && +p.pv <= 0
        ? "à terre"
        : p.etat === "soumis"
          ? "à valider"
          : "";

function deplacer(id: string, g: string) {
  const p: any = PARTIE.persos.find((x) => x.id === id);
  if (!p || (p.groupe || "") === g) return;
  // la couleur doit rester unique dans le nouveau groupe
  if (
    p.couleur &&
    PARTIE.persos.some((x: any) => x !== p && (x.groupe || "") === g && x.couleur === p.couleur)
  ) {
    p.couleur = "";
    afficherMessage(
      `${p.nom || "Ce personnage"} perd sa couleur (déjà prise dans « ${g || "Sans groupe"} »)`,
    );
  }
  p.groupe = g;
  apresModif();
  afficherMessage(`${p.nom || "Sans nom"} → ${g || "Sans groupe"}`);
}
function apresModif() {
  sauvegarder();
  afficherGroupes();
  afficherBarrePersos();
  afficherCouleur();
  afficherCombat();
}

export function afficherGroupes() {
  const box: HTMLElement = $("grpBody");
  if (!box || !estMJ()) return;
  const gs = listeGroupes();
  const actif = PARTIE.regles.groupe || "";
  const col = (g: string) => {
    const l = membres(g);
    const info = infos()[g] || {};
    return `<div class="gcol${g && g === actif ? " actif" : ""}" data-gdrop="${echapper(g)}">
      <div class="ghead">${
        g
          ? `<input class="gnom" data-grename="${echapper(g)}" value="${echapper(g)}" aria-label="Nom du groupe">`
          : `<b>Sans groupe</b>`
      }<span class="sub">${l.length} perso${l.length > 1 ? "s" : ""}</span></div>
      ${g ? `<input class="gseance" data-gseance="${echapper(g)}" value="${echapper(info.seance || "")}" placeholder="Séance : ex. mardi soir, tous les 15 jours" aria-label="Séance du groupe">` : ""}
      <ul>${
        l
          .map(
            (p: any) =>
              `<li draggable="true" data-gdrag="${echapper(p.id)}" style="--pc:${echapper(p.couleur || "transparent")}"><span class="gdot"></span><span><b>${echapper(p.nom || "Sans nom")}</b>${statut(p) ? ` <small class="sub">${statut(p)}</small>` : ""}</span>
              <select data-gmove="${echapper(p.id)}" aria-label="Déplacer ${echapper(p.nom || "")}"><option value="">Déplacer vers…</option>${[
                "",
                ...gs,
              ]
                .filter((x) => x !== g)
                .map((x) => `<option value="${echapper(x)}">${x ? echapper(x) : "Sans groupe"}</option>`)
                .join("")}<option value="__nouveau">+ Nouveau groupe…</option></select></li>`,
          )
          .join("") || `<li class="sub vide">Aucun personnage${g ? " — glisse-en un ici" : ""}</li>`
      }</ul>
      ${
        g
          ? `<div class="row" style="margin:6px 0 0">${g === actif ? `<span class="tagactif">★ Groupe de la séance</span>` : `<button data-gactif="${echapper(g)}">Jouer avec ce groupe</button>`}${l.length ? "" : `<button data-gdel="${echapper(g)}">Supprimer</button>`}</div>`
          : ""
      }
    </div>`;
  };
  box.innerHTML = `<div class="row" style="margin:0 0 10px;align-items:end">
     <label style="flex:1 1 220px">Nouveau groupe<input id="grpNew" placeholder="ex. Groupe du mardi"></label>
     <button class="main" id="grpAdd">Créer</button>
     ${actif ? `<button id="grpAll">Tous les groupes en séance</button>` : ""}
   </div>
   <div class="gcols">${gs.map(col).join("")}${membres("").length || !gs.length ? col("") : ""}</div>
   <p class="note" style="margin:6px 0 0">Glisse un personnage d'un groupe à l'autre, ou utilise « Déplacer vers… ». Le groupe de la séance est celui que « + Personnages » ajoute au combat.</p>`;
}

export function init_groupes() {
  const box: HTMLElement = $("grpBody");
  if (!box) return;
  box.addEventListener("click", (e: Event) => {
    const b = (e.target as any).closest("button");
    if (!b) return;
    if (b.id === "grpAdd") {
      const n = ($("grpNew") as HTMLInputElement).value.trim();
      if (!n) return afficherMessage("Donne un nom au groupe");
      if (listeGroupes().includes(n)) return afficherMessage("Ce groupe existe déjà");
      infos()[n] = {};
      return apresModif();
    }
    if (b.id === "grpAll") {
      PARTIE.regles.groupe = "";
      return apresModif();
    }
    if (b.dataset.gactif != null) {
      PARTIE.regles.groupe = b.dataset.gactif;
      afficherMessage(`Séance : « ${b.dataset.gactif} »`);
      return apresModif();
    }
    if (b.dataset.gdel != null) {
      delete infos()[b.dataset.gdel];
      if (PARTIE.regles.groupe === b.dataset.gdel) PARTIE.regles.groupe = "";
      return apresModif();
    }
  });
  box.addEventListener("change", (e: Event) => {
    const el = e.target as any;
    if (el.dataset.gmove != null) {
      let g = el.value;
      if (g === "__nouveau") {
        g = (prompt("Nom du nouveau groupe") || "").trim();
        if (!g) return afficherGroupes();
        infos()[g] = infos()[g] || {};
      }
      return deplacer(el.dataset.gmove, g);
    }
    if (el.dataset.grename != null) {
      // renommer : toutes les fiches du groupe suivent
      const old = el.dataset.grename,
        n = el.value.trim();
      if (!n || n === old) return afficherGroupes();
      if (listeGroupes().includes(n)) {
        afficherMessage("Ce nom est déjà pris");
        return afficherGroupes();
      }
      membres(old).forEach((p: any) => (p.groupe = n));
      infos()[n] = infos()[old] || {};
      delete infos()[old];
      if (PARTIE.regles.groupe === old) PARTIE.regles.groupe = n;
      return apresModif();
    }
    if (el.dataset.gseance != null) {
      (infos()[el.dataset.gseance] = infos()[el.dataset.gseance] || {}).seance = el.value.trim();
      sauvegarder();
    }
  });
  // glisser-déposer
  box.addEventListener("dragstart", (e: any) => {
    const li = e.target.closest("[data-gdrag]");
    if (li) e.dataTransfer.setData("text/plain", li.dataset.gdrag);
  });
  box.addEventListener("dragover", (e: any) => {
    const c = e.target.closest("[data-gdrop]");
    if (!c) return;
    e.preventDefault();
    c.classList.add("over");
  });
  box.addEventListener("dragleave", (e: any) => {
    const c = e.target.closest("[data-gdrop]");
    if (c && !c.contains(e.relatedTarget)) c.classList.remove("over");
  });
  box.addEventListener("drop", (e: any) => {
    const c = e.target.closest("[data-gdrop]");
    if (!c) return;
    e.preventDefault();
    deplacer(e.dataTransfer.getData("text/plain"), c.dataset.gdrop);
  });
}
