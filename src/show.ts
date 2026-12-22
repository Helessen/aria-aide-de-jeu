// « Montrer aux joueurs » : le MJ ouvre un lieu ou un plan chez toute la table.
import { evenements } from "./bus";
import { initCarte, lieuParId, selectionnerLieu } from "./map";
import { envoyerReseau } from "./net";
import { ouvrirPlan, contextePlan } from "./plans";
import { $, RESEAU, echapper, estMJ, afficherMessage } from "./state";
import { imageSure } from "./images";

export function montrerAuxJoueurs(kind: "place" | "plan", id: string, label: string) {
  if (!RESEAU.on || !estMJ()) return;
  envoyerReseau({ t: "show", kind, id, label });
  afficherMessage(kind === "plan" ? `Plan de ${label} montré aux joueurs` : `${label} montré aux joueurs`);
}

/** Montre une créature du bestiaire : image, nom, type et description (pas les statistiques). */
export function montrerCreature(b: any) {
  if (!RESEAU.on || !estMJ()) return afficherMessage("« Montrer » fonctionne en partie réseau");
  envoyerReseau({
    t: "show",
    kind: "creature",
    id: b.id,
    label: b.nom,
    img: imageSure(b.img),
    desc: b.desc || "",
    type: b.kind || "",
  });
  afficherMessage(`${b.nom} montré·e aux joueurs`);
}
function recevoirCreature(m: any) {
  const ov = $("showOv");
  const img = imageSure(m.img);
  $("showBody").innerHTML =
    `${img ? `<img src="${img}" alt="${echapper(m.label)}">` : ""}<h2>${echapper(m.label)}</h2>${m.type ? `<p class="sub">${echapper(m.type)}</p>` : ""}${m.desc ? `<p>${echapper(m.desc)}</p>` : ""}`;
  ov.hidden = false;
  afficherMessage(`Le MJ vous montre : ${m.label}`);
}

function recevoirAffichage(m: { kind: string; id: string; label: string }) {
  if (m.kind === "creature" || m.kind === "doc") return recevoirCreature(m);
  if (location.hash !== "#carte") location.hash = "#carte";
  setTimeout(() => {
    initCarte();
    const p = lieuParId(m.id);
    if (!p) return;
    selectionnerLieu(p.id, true);
    if (m.kind === "plan") ouvrirPlan(p);
    afficherMessage(`Le MJ vous montre ${m.kind === "plan" ? "le plan de " : ""}${m.label}`);
  }, 120);
}

export function init_show() {
  evenements.message.show = recevoirAffichage;
  $("showClose").onclick = () => ($("showOv").hidden = true);
  $("showOv").onclick = (e: Event) => e.target === $("showOv") && ($("showOv").hidden = true);
  $("plShow").onclick = () => {
    if (!contextePlan) return;
    const p = lieuParId(contextePlan.pid);
    if (p) montrerAuxJoueurs("plan", p.id, p.id === "lagriffe" ? "Pays Môn" : p.n);
  };
}
