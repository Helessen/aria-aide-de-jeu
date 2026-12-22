// Pouvoirs libres (création libre) : technologie, don, magie inventée… Chaque pouvoir a un nom, une compétence
// pour le jet, un effet (dégâts, soin, protection, effet décrit, ou passif), une portée et, s'il le faut, un
// nombre d'utilisations par jour. Les pouvoirs actifs apparaissent dans les actions de combat ; les passifs
// ajoutent leur protection. Comme le reste de la fiche, ils se modifient en création puis sont validés par le MJ.
import { lancerD100 } from "./dice";
import { afficherDegats, montrerDegats } from "./equipment";
import { estVerrouille } from "./etat";
import { ajouterEntreeLocale } from "./journal";
import { envoyerReseau } from "./net";
import { usagesRestants } from "./regles";
import { afficherTout, scoreOf } from "./sheet";
import { $, RESEAU, P, borner, echapper, estMJ, montrerCarte, sauvegarder, afficherMessage } from "./state";
import type { Perso, Pouvoir } from "./types";

export const EFFETS_POUVOIR: [Pouvoir["effet"], string][] = [
  ["offensif", "Dégâts"],
  ["soin", "Soin (PV rendus)"],
  ["protection", "Protection (jusqu'au prochain tour)"],
  ["effet", "Effet décrit (le MJ arbitre)"],
  ["passif", "Passif (protection permanente, sans jet)"],
];
const identifiantUnique = () => "pw" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
export const pouvoirsDe = (p: Perso): Pouvoir[] => (Array.isArray(p.pouvoirs) ? p.pouvoirs : []);
/** Compétence du jet d'un pouvoir (compétence officielle ou spéciale, par son nom). */
export const compDuPouvoir = (p: Perso, pw: Pouvoir) =>
  [...p.comps, ...p.specs].find((c) => c.nom === pw.comp && !c.capa);
export const scorePouvoir = (p: Perso, pw: Pouvoir) => {
  const c = compDuPouvoir(p, pw);
  return c ? borner(scoreOf(c, p), 0, 100) : 0;
};
/** Une utilisation de plus aujourd'hui (pouvoir limité). */
export function depenser(pw: Pouvoir) {
  if (pw.usages != null && (pw.usages as any) !== "") pw.utilises = (+pw.utilises! || 0) + 1;
}
function noter(text: string) {
  if (RESEAU.on) envoyerReseau({ t: "chat", text, kind: "msg" });
  else ajouterEntreeLocale({ kind: "sys", text } as any);
}
const indicationDes = (e: string) =>
  e === "protection" || e === "passif" ? "2" : e === "effet" ? "" : "1d6";

function ligneTableHTML(p: Perso, pw: Pouvoir, lock: boolean) {
  const dis = lock ? " disabled" : "";
  const reste = usagesRestants(pw);
  const comps = [...p.comps, ...p.specs].filter((c) => !c.capa);
  const trouve = compDuPouvoir(p, pw);
  const passif = pw.effet === "passif";
  return `<li class="pw" data-pwid="${echapper(pw.id)}">
   <div class="pwhead"><input data-pw="nom" value="${echapper(pw.nom)}" placeholder="Nom du pouvoir" aria-label="Nom du pouvoir"${dis}>
    ${passif ? `<span class="ftag al">Passif : +${Math.round(+(pw.d || 0)) || 0} protection</span>` : `<button class="main" data-pwuse${reste <= 0 ? " disabled" : ""}>${reste <= 0 ? "Épuisé aujourd'hui" : `Utiliser (${scorePouvoir(p, pw)} %)`}</button>`}
    <button class="die" data-pwdel aria-label="Supprimer ${echapper(pw.nom)}"${dis}>✕</button></div>
   <div class="pwgrid">
    <label>Effet<select data-pw="effet"${dis}>${EFFETS_POUVOIR.map(([k, l]) => `<option value="${k}"${pw.effet === k ? " selected" : ""}>${l}</option>`).join("")}</select></label>
    ${
      passif
        ? ""
        : `<label>Compétence<select data-pw="comp"${dis}>${trouve ? "" : `<option value="">— à choisir —</option>`}${comps.map((c) => `<option${c.nom === pw.comp ? " selected" : ""}>${echapper(c.nom)}</option>`).join("")}</select></label>`
    }
    ${pw.effet === "effet" ? "" : `<label>${pw.effet === "protection" || passif ? "Bonus" : "Dés"}<input data-pw="d" value="${echapper(pw.d || "")}" placeholder="${indicationDes(pw.effet)}"${dis}></label>`}
    ${passif ? "" : `<label>Portée (m)<input type="number" min="0" data-pw="portee" value="${echapper(pw.portee ?? "")}" placeholder="0 = contact / soi"${dis}></label>`}
    ${passif ? "" : `<label>Par jour<input type="number" min="0" data-pw="usages" value="${echapper(pw.usages ?? "")}" placeholder="illimité"${dis}></label>`}
   </div>
   <input class="pwdesc" data-pw="desc" value="${echapper(pw.desc || "")}" placeholder="Description (ce que le pouvoir fait, d'où il vient)" aria-label="Description"${dis}>
   ${!passif && pw.usages != null && (pw.usages as any) !== "" ? `<small class="sub">Utilisations aujourd'hui : ${+pw.utilises! || 0} / ${+pw.usages}</small>` : ""}
  </li>`;
}

export function afficherPouvoirs() {
  const box: HTMLElement = $("pouvoirBody");
  const p = P();
  if (!box || !p) return;
  const l = pouvoirsDe(p);
  // fiche validée : seul le MJ ajoute ou modifie un pouvoir (gagné en jeu)
  const lock = estVerrouille(p) && !estMJ();
  // côté joueur, la carte n'apparaît que si le personnage a des pouvoirs (seul le MJ en donne),
  // sauf en création libre où le joueur propose les siens
  montrerCarte("pouvoirCard", !!l.length || !!p.libre || estMJ());
  box.innerHTML = `${p.libre ? `<p class="pwlibre">✦ <b>Création libre</b> : ce personnage sort des règles du livre. Le MJ valide ses pouvoirs, ses armes et ses chiffres.</p>` : ""}
   <ul class="pwlist">${l.map((pw) => ligneTableHTML(p, pw, lock)).join("") || `<li class="sub">Aucun pouvoir. Exemples : « Pistolet laser » (Combat à distance, 1d8, 40 m), « Combinaison spatiale » (passif, +2 protection), « Don de guérison » (Soigner, 1d6, 2 par jour).</li>`}</ul>
   <div class="row" style="margin:0">${lock ? "" : `<button data-pwadd>+ Ajouter un pouvoir</button>`}${l.some((x) => x.usages != null && (x.usages as any) !== "") ? `<button data-pwjour>Nouveau jour (pouvoirs rechargés)</button>` : ""}</div>`;
}

function utiliser(p: Perso, pw: Pouvoir) {
  if (usagesRestants(pw) <= 0) return afficherMessage(`${pw.nom} : plus d'utilisation aujourd'hui`);
  const c = compDuPouvoir(p, pw);
  if (!c) return afficherMessage("Choisis la compétence du jet");
  depenser(pw);
  sauvegarder();
  afficherPouvoirs();
  lancerD100(
    `${pw.nom} (${c.nom})`,
    scorePouvoir(p, pw),
    (res) => {
      const ok = res.cls === "ok";
      if (!ok) {
        noter(`✦ ${p.nom || "?"} rate ${pw.nom}`);
        return afficherDegats("Raté.");
      }
      if ((pw.effet === "offensif" || pw.effet === "soin") && pw.d && !/^\d+$/.test(pw.d)) {
        const v = montrerDegats({ n: pw.nom, d: pw.d });
        noter(
          `✦ ${p.nom || "?"} utilise ${pw.nom} : ${v ?? "?"} ${pw.effet === "soin" ? "PV rendus" : "dégâts"}`,
        );
      } else
        noter(
          `✦ ${p.nom || "?"} utilise ${pw.nom}${pw.effet === "protection" ? ` : +${pw.d || 0} protection` : pw.d ? ` : ${pw.d}` : ""}${pw.desc ? ` (${pw.desc})` : ""}`,
        );
    },
    { perso: p, comp: c },
  );
}

export function init_pouvoirs() {
  const box: HTMLElement = $("pouvoirBody");
  if (!box) return;
  const cur = (el: any): Pouvoir | undefined => {
    const li = el.closest("[data-pwid]");
    return li && pouvoirsDe(P()).find((x) => x.id === li.dataset.pwid);
  };
  box.addEventListener("change", (e: Event) => {
    const el = e.target as any,
      pw = cur(el);
    if (!pw || !el.dataset.pw) return;
    const k = el.dataset.pw;
    if (k === "portee") pw.portee = Math.max(0, +el.value || 0);
    else if (k === "usages") {
      pw.usages = el.value === "" ? null : Math.max(0, Math.round(+el.value || 0));
      pw.utilises = Math.min(+pw.utilises! || 0, pw.usages ?? Infinity);
    } else (pw as any)[k] = String(el.value).trim();
    if (k === "effet" && !pw.d) pw.d = indicationDes(pw.effet);
    sauvegarder();
    // la protection passive change le score de protection : on réaffiche tout
    afficherTout();
  });
  box.addEventListener("click", (e: Event) => {
    const t = e.target as any,
      p = P();
    if (t.closest("[data-pwadd]")) {
      p.pouvoirs = [
        ...pouvoirsDe(p),
        {
          id: identifiantUnique(),
          nom: "Nouveau pouvoir",
          comp: "",
          effet: "offensif",
          d: "1d6",
          portee: 0,
          usages: null,
        },
      ];
      sauvegarder();
      afficherPouvoirs();
      const ins = (box as HTMLElement).querySelectorAll('[data-pw="nom"]') as NodeListOf<HTMLInputElement>;
      ins[ins.length - 1]?.select();
      return;
    }
    if (t.closest("[data-pwjour]")) {
      pouvoirsDe(p).forEach((x) => (x.utilises = 0));
      sauvegarder();
      afficherPouvoirs();
      return afficherMessage("Pouvoirs rechargés");
    }
    const pw = cur(t);
    if (!pw) return;
    if (t.closest("[data-pwdel]")) {
      if (!confirm(`Supprimer le pouvoir « ${pw.nom} » ?`)) return;
      p.pouvoirs = pouvoirsDe(p).filter((x) => x !== pw);
      sauvegarder();
      afficherTout();
    } else if (t.closest("[data-pwuse]")) utiliser(p, pw);
  });
}
