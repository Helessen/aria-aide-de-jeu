import type { Combattant } from "./types";
import type { Perso } from "./types";
// Magie d'Aria (cartes) : on pioche, on choisit la carte (tirée ou en main), on lit le rappel de son effet,
// puis on l'utilise ou on la jette. Dans tous les cas elle est perdue ; la validation sert au journal.
// Le joueur décrit l'effet à l'oral, le MJ décide des conséquences (PV, déplacement, état…).
import { EXEMPLE_MODELISATION, MAGIE_EX } from "./data/magie";
import { puissance } from "./regles";
import { COMBAT, infoCombattant, noterCombat, afficherCombat } from "./combat";
import { ajouterEntreeLocale } from "./journal";
import { RANGS, COULEURS_CARTES, infoCarte, magieRestante, afficherMagie } from "./magic";
import { envoyerReseau } from "./net";
import { rafraichirScores, scoreOf } from "./sheet";
import { lancerD100 } from "./dice";
import { $, RESEAU, P, borner, echapper, estMJ, sauvegarder, afficherMessage } from "./state";

/** Ce que chaque couleur permet, en clair. */
const DOMAINES: Record<string, string> = {
  T: "Faire apparaître ou dompter les éléments : feu, eau, air, terre, météo.",
  K: "Déplacer, briser ou transformer la matière : objets, portes, murs, bâtiments.",
  C: "Agir sur les émotions et l'esprit des vivants : sommeil, dégoût, sympathie, peur, charme.",
  P: "Toucher au monde des esprits et des morts : esprits, souvenirs des lieux, cadavres, gardiens.",
};
export { puissance }; // (défini dans regles.ts, réexporté pour compatibilité)
const mageDe = (p: Perso) => p && p.magie;
/** Personnage qui pratique la magie des cartes (pas Varna ni Kniga), encore sain d'esprit. */
export const estMageACartes = (p: Perso) => {
  const m = mageDe(p);
  return !!(m && m.actif && m.type !== "varna" && m.type !== "kniga" && !m.folie);
};

/** Compétence Modélisation du mage (sert seulement à la forme du sort, pas à sa réussite). */
function modelisation(p: Perso) {
  const c = (p.comps || []).concat(p.specs || []).find((x) => String(x.nom).toLowerCase() === "modélisation");
  return c ? { c, sc: borner(scoreOf(c, p), 0, 100) } : null;
}
let CTX: { p: any; r?: any; sel?: string } | null = null;

/** Ouvre la fenêtre de magie. r = participant du combat (l'utilisation compte alors comme son action). */
export function ouvrirCartes(p: Perso, r?: Combattant | undefined, sel?: string) {
  if (!estMageACartes(p)) return afficherMessage("Ce personnage ne pratique pas la magie des cartes");
  CTX = { p, r, sel };
  $("cardOv").hidden = false;
  afficherCartesMain();
}
const fermer = () => {
  $("cardOv").hidden = true;
  CTX = null;
};
function echelle(k: string, v: number) {
  // niveaux de puissance, valeurs identiques regroupées (3–6, 7–8…)
  const rows: [number, number, string][] = [];
  for (let i = 2; i <= 14; i++) {
    const ex = MAGIE_EX[k][i] || puissance(i).t;
    const last = rows[rows.length - 1];
    if (last && last[2] === ex && i !== 14) last[1] = i;
    else rows.push([i, i, ex]);
  }
  const lab = (a: number) => (RANGS[a] ? RANGS[a] : String(a));
  return `<ul class="cladder">${rows
    .map(
      ([a, b, ex]) =>
        `<li class="${v >= a && v <= b ? "on" : ""}"><b>${a === b ? lab(a) : `${lab(a)}–${lab(b)}`}</b> ${echapper(ex)}</li>`,
    )
    .join("")}</ul>`;
}
function afficherCartesMain() {
  if (!CTX) return;
  const { p, r } = CTX;
  const m = mageDe(p);
  const cartes = [
    ...(m!.tiree ? [{ id: m!.tiree, src: "tiree" }] : []),
    ...m!.main.map((id) => ({ id, src: "main" })),
  ];
  if (!cartes.some((c) => c.id === CTX!.sel)) CTX.sel = cartes.length === 1 ? cartes[0].id : "";
  const sel = CTX.sel,
    c = sel ? infoCarte(sel) : null;
  const src = cartes.find((x) => x.id === sel);
  const targets = r && COMBAT.list.filter((x) => infoCombattant(x) && !(x.cache && infoCombattant(r)!.ally));
  const pw = c ? puissance(c.val) : null;
  $("cardBody").innerHTML = `<h2>✨ Magie d'Aria — ${echapper(p.nom || "Mage")}</h2>
   <p class="sub" style="margin:0 0 8px">${magieRestante(p)} carte${magieRestante(p) > 1 ? "s" : ""} restante${magieRestante(p) > 1 ? "s" : ""} · ${m!.pioche.length} dans le paquet${r ? " · action de combat" : ""}</p>
   ${
     !m!.tiree && m!.pioche.length
       ? `<div class="row"><button class="main" data-cg="draw">Prendre la première carte du paquet</button></div>`
       : ""
   }
   ${
     cartes.length
       ? `<div class="mhand cpick">${cartes
           .map(({ id, src }) => {
             const x = infoCarte(id);
             return `<button class="mcard${id === sel ? " csel" : ""}" style="--c:${x.col}" data-cg="pick" data-id="${id}" aria-pressed="${id === sel}"><span class="mrank">${x.short}<span>${x.sym}</span></span><b>${echapper(x.nom)}</b><small>${src === "tiree" ? "Tirée du paquet" : "En main"}</small></button>`;
           })
           .join("")}</div>`
       : `<p class="sub">Aucune carte : prends la première carte du paquet.</p>`
   }
   ${
     c
       ? `<div class="cdetail" style="--c:${c.col}">
     <h3>${c.sym} ${echapper(c.nom)} — ${echapper(c.dom)}</h3>
     ${sel![0] !== "J" ? `<p>${echapper(DOMAINES[sel![0]] || "")}</p>` : ""}
     <p><b>Puissance ${echapper(pw!.n.toLowerCase())}</b> : ${echapper(pw!.t)}</p>
     ${c.ex ? `<p class="sub">Exemple : ${echapper(c.ex)}</p>` : ""}
     ${sel![0] !== "J" ? `<details><summary>Toute l'échelle ${echapper(COULEURS_CARTES[sel![0]][0].toLowerCase() === "cœur" ? "de cœur" : "de " + COULEURS_CARTES[sel![0]][0].toLowerCase())}</summary>${echelle(sel![0], c.val)}</details>` : ""}
     <div class="row" style="align-items:end;margin-top:8px">
      ${targets ? `<label>Cible<select id="cgTarget"><option value="">— Aucune / zone —</option>${targets.map((x: Combattant) => `<option value="${echapper(x.id)}">${echapper(infoCombattant(x)!.nom)}</option>`).join("")}</select></label>` : ""}
      <label style="flex:1 1 240px">Effet annoncé <small class="sub">(facultatif, sinon à l'oral)</small><input id="cgDesc" placeholder="ex. une boule de feu sur le chef"></label>
     </div>
     ${modelisation(p) ? `<div class="row" style="align-items:center"><button data-cg="model">Jet de Modélisation (${modelisation(p)!.sc} %)</button><span class="sub" style="flex:1 1 260px">Facultatif : donner une forme voulue au sort (${echapper(EXEMPLE_MODELISATION)}). Raté, le sort garde sa forme brute, avec la même puissance.</span></div>` : ""}
     <div class="row"><button class="main" data-cg="use">Utiliser cette carte</button>${src && src.src === "tiree" ? `<button data-cg="drop">Jeter la carte</button>` : ""}<button data-cg="close">Plus tard</button></div>
     <p class="note" style="margin:0">Utilisée ou jetée, la carte est perdue à jamais. Le joueur décrit l'effet, le MJ en décide les conséquences (PV, déplacement, état…).</p>
    </div>`
       : ""
   }`;
}
function journal(text: string) {
  if (RESEAU.on) envoyerReseau({ t: "magie", text });
  else ajouterEntreeLocale({ kind: "sys", text } as any);
}
/** La carte quitte la partie ; la dernière carte utilisée déclenche la folie. */
function perdre(p: Perso, id: string, utilisee: boolean) {
  const m = mageDe(p);
  if (m!.tiree === id) m!.tiree = "";
  else m!.main = m!.main.filter((x: string, i) => !(x === id && i === m!.main.indexOf(id)));
  m!.def.push(id);
  if (utilisee && magieRestante(p) === 0) {
    m!.folie = true;
    afficherMessage("Dernière carte utilisée : folie !");
  }
  sauvegarder();
  if (p === P()) {
    afficherMagie();
    rafraichirScores();
  }
}
function valider(utilisee: boolean) {
  const { p, r, sel } = CTX!;
  const c = infoCarte(sel!),
    pw = puissance(c.val);
  const tId = ($("cgTarget") as HTMLSelectElement)?.value;
  const t = tId && COMBAT.list.find((x) => x.id === tId);
  const desc = (($("cgDesc") as HTMLInputElement)?.value || "").trim();
  const nom = p.nom || "Le mage";
  const text = utilisee
    ? `✨ ${nom} utilise ${c.nom} (${c.dom}, puissance ${pw.n.toLowerCase()})${t ? ` sur ${infoCombattant(t)!.nom}` : ""}${desc ? ` : ${desc}` : ""}`
    : `${nom} jette ${c.nom} sans l'utiliser`;
  perdre(p, sel!, utilisee);
  journal(text);
  if (r) {
    // l'utilisation de la magie est l'action du round
    if (RESEAU.on && !estMJ()) envoyerReseau({ t: "action", action: { kind: "magie", from: r.id, text } });
    else {
      noterCombat(text);
      if (utilisee) r.attRound = COMBAT.round;
      sauvegarder();
      afficherCombat();
    }
  }
  afficherMessage(utilisee ? `${c.nom} utilisée` : `${c.nom} jetée`);
  if (utilisee || !mageDe(p)!.pioche.length) fermer();
  else afficherCartesMain();
}
export function init_cartes() {
  $("cardOv").addEventListener("click", (e: Event) => {
    if (e.target === $("cardOv")) return fermer();
    const b = (e.target as any).closest("[data-cg]");
    if (!b || !CTX) return;
    const m = mageDe(CTX.p);
    const k = b.dataset.cg;
    if (k === "close") return fermer();
    if (k === "draw") {
      m!.tiree = m!.pioche.shift() || "";
      CTX.sel = m!.tiree;
      sauvegarder();
      if (CTX.p === P()) afficherMagie();
      return afficherCartesMain();
    }
    if (k === "pick") {
      CTX.sel = b.dataset.id;
      return afficherCartesMain();
    }
    if (k === "model") {
      const md = modelisation(CTX.p);
      if (md)
        lancerD100(
          "Modélisation (forme du sort)",
          md.sc,
          (res) =>
            afficherMessage(
              res.cls === "ok"
                ? "Le sort prend la forme voulue"
                : "Le sort garde sa forme brute (même puissance)",
            ),
          { perso: CTX.p, comp: md.c },
        );
      return;
    }
    if (k === "use") return valider(true);
    if (k === "drop") return valider(false);
  });
  $("cardClose").onclick = fermer;
}
