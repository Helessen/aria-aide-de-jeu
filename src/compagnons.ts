// Compagnons : le golem de l'inventeur (combat) et les familiers (une compétence utile hors combat).
// Au combat, un compagnon a son pion et ses PV, mais pas de tour à lui : il agit pendant le tour de son
// maître, à la place de son action. Un golem à 0 PV est hors service jusqu'à sa réparation à l'atelier ;
// un familier à 0 PV s'est enfui, blessé. Le golem s'améliore à l'atelier (blindage, renfort…).
import { lancerD100 } from "./dice";
import { ajouterEntreeLocale } from "./journal";
import { envoyerReseau } from "./net";
import { FAMILIER_DEFAUT, GOLEM_DEFAUT, compagnonEffectif, texteMod } from "./regles";
import { afficherTout } from "./sheet";
import { $, RESEAU, P, borner, echapper, estMJ, montrerCarte, sauvegarder } from "./state";
import type { Compagnon, Perso } from "./types";

const identifiantUnique = () => "cp" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
export const compagnonsDuPerso = (p: Perso): Compagnon[] => (Array.isArray(p.compagnons) ? p.compagnons : []);
export const golemsDe = (p: Perso) => compagnonsDuPerso(p).filter((c) => c.type === "golem");
function noter(text: string) {
  if (RESEAU.on) envoyerReseau({ t: "chat", text, kind: "msg" });
  else ajouterEntreeLocale({ kind: "sys", text } as any);
}
const icone = (c: Compagnon) => (c.type === "golem" ? "⚙" : "🐾");

function carteHTML(c: Compagnon, lock: boolean) {
  const e = compagnonEffectif(c);
  const dis = lock ? " disabled" : "";
  const horsService = e.pv <= 0;
  const etat = horsService
    ? `<span class="ftag mort">${c.type === "golem" ? "hors service : à réparer à l'atelier" : "blessé, enfui"}</span>`
    : "";
  return `<li class="cpn${horsService ? " out" : ""}" data-cpid="${echapper(c.id)}">
   <div class="pwhead"><span class="cpico" aria-hidden="true">${icone(c)}</span><input data-cp="nom" value="${echapper(c.nom)}" aria-label="Nom du compagnon"${dis}>
    ${c.comp ? `<button class="main" data-cpjet${horsService ? " disabled" : ""}>${echapper(c.comp)} (${borner(+c.score || 0, 0, 100)} %)</button>` : ""}
    <button class="die" data-cpdel aria-label="Retirer ${echapper(c.nom)}"${dis}>✕</button></div>
   ${etat}
   <div class="pwgrid">
    <label>Type<select data-cp="type"${dis}><option value="golem"${c.type === "golem" ? " selected" : ""}>Golem</option><option value="familier"${c.type === "familier" ? " selected" : ""}>Familier</option></select></label>
    <label>PV<span class="cppv"><input type="number" min="0" data-cp="pv" value="${e.pv}" aria-label="PV actuels"> / ${e.pvMax}</span></label>
    <label>PV max (base)<input type="number" min="1" data-cp="pvMax" value="${+c.pvMax || 1}"${dis}></label>
    <label>Protection<input type="number" min="0" data-cp="prot" value="${+c.prot || 0}"${dis}>${e.prot !== +c.prot ? ` <small>→ ${e.prot}</small>` : ""}</label>
    <label>Attaque (%)<input type="number" min="0" max="100" data-cp="att" value="${+c.att || 0}"${dis}>${e.att !== +c.att ? ` <small>→ ${e.att}</small>` : ""}</label>
    <label>Arme<input data-cp="arme" value="${echapper(c.arme || "")}"${dis}></label>
    <label>Dégâts<input data-cp="deg" value="${echapper(c.deg || "")}"${dis}>${e.deg !== c.deg ? ` <small>→ ${echapper(e.deg)}</small>` : ""}</label>
    <label>Esquive (%)<input type="number" min="0" max="100" data-cp="esquive" value="${+c.esquive || 0}"${dis}></label>
    <label>Compétence utile<input data-cp="comp" value="${echapper(c.comp || "")}" placeholder="Pister, Chasser…"${dis}></label>
    <label>Score (%)<input type="number" min="0" max="100" data-cp="score" value="${+c.score || 0}"${dis}></label>
   </div>
   <label class="chk"><input type="checkbox" data-cp="combat"${c.combat ? " checked" : ""}${dis}> Se bat aux côtés de son maître (ajouté au combat avec lui)</label>
   ${(c.mods || []).length ? `<div class="wmods">${(c.mods || []).map((m) => `<span class="wmod" title="${echapper(texteMod(m))}">⚙ ${echapper(m.nom)} <small>${echapper(texteMod(m))}</small></span>`).join("")}</div>` : ""}
   <input class="pwdesc" data-cp="desc" value="${echapper(c.desc || "")}" placeholder="Description (apparence, caractère, ordres qu'il comprend…)"${dis}>
  </li>`;
}

export function afficherCompagnons() {
  const box: HTMLElement = $("compBody");
  const p = P();
  if (!box || !p) return;
  const l = compagnonsDuPerso(p);
  // fiche validée : seul le MJ ajoute ou modifie un compagnon (gagné en jeu)
  const lock = !estMJ(); // seul le MJ ajoute ou modifie un compagnon (gagné en jeu)
  montrerCarte("compagnonCard", !!l.length || estMJ());
  box.innerHTML = `<ul class="pwlist">${l.map((c) => carteHTML(c, lock)).join("") || `<li class="sub">Aucun compagnon. Un golem se bat et se répare à l'atelier ; un familier aide hors combat (pister, chasser, faire le guet).</li>`}</ul>
   ${lock ? "" : `<div class="row" style="margin:0"><button data-cpadd="golem">+ Golem</button><button data-cpadd="familier">+ Familier</button></div>`}`;
}

export function init_compagnons() {
  const box: HTMLElement = $("compBody");
  if (!box) return;
  const cur = (el: any): Compagnon | undefined => {
    const li = el.closest("[data-cpid]");
    return li && compagnonsDuPerso(P()).find((x) => x.id === li.dataset.cpid);
  };
  box.addEventListener("change", (e: Event) => {
    const el = e.target as any,
      c: any = cur(el);
    if (!c || !el.dataset.cp) return;
    const k = el.dataset.cp;
    if (el.type === "checkbox") c[k] = el.checked;
    else if (el.type === "number") c[k] = Math.max(0, Math.round(+el.value || 0));
    else c[k] = String(el.value).trim();
    if (k === "pv") c.pv = Math.min(c.pv, compagnonEffectif(c).pvMax);
    sauvegarder();
    afficherTout();
  });
  box.addEventListener("click", (e: Event) => {
    const t = e.target as any,
      p = P();
    const add = t.closest("[data-cpadd]");
    if (add) {
      const base = add.dataset.cpadd === "golem" ? GOLEM_DEFAUT : FAMILIER_DEFAUT;
      p.compagnons = [...compagnonsDuPerso(p), { id: identifiantUnique(), ...base, mods: [] } as Compagnon];
      sauvegarder();
      afficherTout();
      return;
    }
    const c = cur(t);
    if (!c) return;
    if (t.closest("[data-cpdel]")) {
      if (!confirm(`Retirer « ${c.nom} » ?`)) return;
      p.compagnons = compagnonsDuPerso(p).filter((x) => x !== c);
      sauvegarder();
      afficherTout();
      return;
    }
    if (t.closest("[data-cpjet]"))
      lancerD100(`${c.nom} : ${c.comp}`, borner(+c.score || 0, 0, 100), (res) =>
        noter(
          `${icone(c)} ${c.nom} (${p.nom || "?"}) — ${c.comp} : ${res.cls === "ok" ? "réussi" : "raté"} (${res.total})`,
        ),
      );
  });
}
/** Après un combat, rien à faire : les PV du compagnon sont gardés sur la fiche (réparation à l'atelier). */
export const compagnonParId = (p: Perso, id: string) => compagnonsDuPerso(p).find((c) => c.id === id);
