// Ajustements de compétences par le MJ : échange de points, handicap (perte définitive),
// apprentissage (gain). Hors points bonus de création ; chaque ajustement est noté et annulable.
import type { AjustementMJ, Competence } from "./types";
import { $, P, echapper, estMJ, sauvegarder, afficherMessage } from "./state";
import { estVerrouille } from "./etat";
import { store } from "./store";
import { evenements } from "./bus";

const TYPES: Record<AjustementMJ["type"], string> = {
  echange: "Échange de points",
  handicap: "Handicap (perte)",
  apprentissage: "Apprentissage (gain)",
  autre: "Autre ajustement",
};
let type: AjustementMJ["type"] = "echange";

const competencesUtilisables = (): Competence[] => [...P().comps, ...P().specs].filter((c) => !c.capa);
const optionsSelect = (sel = "") =>
  competencesUtilisables()
    .map(
      (c) =>
        `<option value="${echapper(c.id)}"${c.id === sel ? " selected" : ""}>${echapper(c.nom)}</option>`,
    )
    .join("");
const signe = (n: number) => (n > 0 ? "+" + n : String(n));
const quand = (t: number) => new Date(t).toLocaleDateString("fr-FR");

function historique(mj: boolean) {
  const h = P().ajust || [];
  if (!h.length) return "";
  return `<ul class="ajlist">${h
    .slice()
    .reverse()
    .map(
      (a) =>
        `<li><span><b>${echapper(TYPES[a.type] || "Ajustement")}</b> · ${a.lignes
          .map((l) => `${echapper(l.nom)} ${signe(l.delta)}`)
          .join(
            ", ",
          )}${a.raison ? ` · <i>${echapper(a.raison)}</i>` : ""} <small class="sub">(${quand(a.t)})</small></span>${
          mj
            ? `<button class="die" data-ajdel="${echapper(a.id)}" title="Annuler cet ajustement">✕</button>`
            : ""
        }</li>`,
    )
    .join("")}</ul>`;
}

export function afficherAjustMJ() {
  const box: HTMLElement = $("ajustMJ");
  if (!box || !P()) return;
  const mj = estMJ() && !estVerrouille();
  const h = historique(mj);
  if (!mj) {
    box.innerHTML = h ? `<h3 class="ajh">Ajustements du MJ</h3>${h}` : "";
    return;
  }
  const deux = type === "echange";
  box.innerHTML = `<details class="ajmj"${(P().ajust || []).length ? " open" : ""}><summary>Ajuster les compétences (MJ)</summary>
   <p class="note">Hors points bonus : échange demandé par le joueur, handicap définitif ou apprentissage. Chaque ajustement reste noté sur la fiche et peut être annulé.</p>
   <div class="row ajrow">
     <label>Type<select id="ajType">${Object.entries(TYPES)
       .map(([k, n]) => `<option value="${k}"${k === type ? " selected" : ""}>${n}</option>`)
       .join("")}</select></label>
     <label>Points<input type="number" id="ajPts" min="1" max="100" value="5"></label>
     ${
       type === "autre"
         ? `<label>Sens<select id="ajSens"><option value="1">Gagne</option><option value="-1">Perd</option></select></label>`
         : ""
     }
   </div>
   <div class="row ajrow">
     <label>${deux ? "Retirer de" : type === "handicap" ? "Compétence touchée" : "Compétence"}<select id="ajA">${optionsSelect()}</select></label>
     ${deux ? `<label>Ajouter à<select id="ajB">${optionsSelect(competencesUtilisables()[1] ? competencesUtilisables()[1].id : "")}</select></label>` : ""}
   </div>
   <div class="row ajrow">
     <label style="flex:1 1 260px">Raison<input id="ajRaison" placeholder="ex. ancien voleur des docks, main blessée, formé par un maître…"></label>
     <button id="ajGo">Appliquer</button>
   </div>
   ${h ? `<h3 class="ajh">Historique</h3>${h}` : ""}
  </details>`;
  ($("ajType") as HTMLSelectElement).onchange = (e: any) => {
    type = e.target.value;
    afficherAjustMJ();
    (box.querySelector("details") as any).open = true;
  };
  $("ajGo").onclick = appliquer;
}

function appliquer() {
  const p = P();
  const n = Math.round(+($("ajPts") as HTMLInputElement).value || 0);
  if (n <= 0) return afficherMessage("Indique un nombre de points");
  const a = competencesUtilisables().find((c) => c.id === ($("ajA") as HTMLSelectElement).value);
  if (!a) return afficherMessage("Choisis une compétence");
  const lignes: AjustementMJ["lignes"] = [];
  if (type === "echange") {
    const b = competencesUtilisables().find((c) => c.id === ($("ajB") as HTMLSelectElement).value);
    if (!b || b === a) return afficherMessage("Choisis deux compétences différentes");
    lignes.push({ comp: a.id, nom: a.nom, delta: -n }, { comp: b.id, nom: b.nom, delta: n });
  } else {
    const sens =
      type === "handicap"
        ? -1
        : type === "apprentissage"
          ? 1
          : +($("ajSens") as HTMLSelectElement).value || 1;
    lignes.push({ comp: a.id, nom: a.nom, delta: sens * n });
  }
  lignes.forEach((l) => {
    const c = competencesUtilisables().find((x) => x.id === l.comp);
    if (c) c.mj = (+c.mj! || 0) + l.delta;
  });
  const raison = ($("ajRaison") as HTMLInputElement).value.trim().slice(0, 200);
  (p.ajust = p.ajust || []).push({ id: Date.now().toString(36), t: Date.now(), type, raison, lignes });
  store.valider(`ajustementMJ:${type}`, "fiche");
  afficherMessage(lignes.map((l) => `${l.nom} ${signe(l.delta)}`).join(" · "));
}

// annuler un ajustement : on retire exactement ce qu'il avait ajouté
function surClic(e: MouseEvent) {
  const b = (e.target as HTMLElement).closest("[data-ajdel]") as HTMLElement | null;
  if (!b || !estMJ()) return;
  const p = P();
  const a = (p.ajust || []).find((x) => x.id === b.dataset.ajdel);
  if (!a) return;
  a.lignes.forEach((l) => {
    const c = competencesUtilisables().find((x) => x.id === l.comp);
    if (c) c.mj = (+c.mj! || 0) - l.delta || undefined;
  });
  p.ajust = (p.ajust || []).filter((x) => x !== a);
  store.valider("annulerAjustementMJ", "fiche");
  afficherMessage("Ajustement annulé");
}

export function init_ajustmj() {
  document.addEventListener("click", surClic);
  // passer en mode MJ ou joueur affiche ou masque le panneau
  evenements.modeChange.push(() => afficherAjustMJ());
}
