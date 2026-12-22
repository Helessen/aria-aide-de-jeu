import type { CaracKey } from "./types";
import type { ResultatJet } from "./dice";
import type { Competence, Perso, Periode } from "./types";
import { MALUS_NUIT_BLANCHE, categoriesDe, modificateurArmure, scoreDeBase } from "./regles";
import { METIERS } from "./data/metiers";
import { lancerD100 } from "./dice";
import {
  assurerEquipement,
  afficherArmesFiche,
  afficherInventaire,
  afficherBourse,
  afficherBoutique,
  lancerDesDegats,
  afficherDegats,
} from "./equipment";
import { malusMagieDe, afficherMagie } from "./magic";
import { afficherBarrePersos } from "./persos";
import { appliquerVerrou, afficherEtatFiche } from "./etat";
import { afficherPouvoirs } from "./pouvoirs";
import { afficherCompagnons } from "./compagnons";
import { afficherAjustMJ } from "./ajustmj";
import { store } from "./store";
import { avatarDe, choisirImage, imageSure } from "./images";
import { emettre, evenements } from "./bus";
import {
  $,
  CARACS,
  P,
  PARTIE,
  persoExemple,
  borner,
  competencesDefaut,
  persoVide,
  echapper,
  estMJ,
  reparerPerso,
  selectionTous,
  sauvegarder,
  afficherMessage,
} from "./state";

export function afficherCarac() {
  const m = PARTIE.regles.mult;
  $("carac").innerHTML = CARACS.map(
    ([k, n]) => `<div class="c"><div class="med"><b title="${n}">${k}</b>
  <input type="number" min="0" max="30" data-car="${k}" value="${echapper(P().carac[k])}" aria-label="${n}">
  <small id="cs-${k}">${borner(P().carac[k] * m, 0, 100)} %</small></div>
  <button class="die" data-roll-car="${k}" aria-label="Test de ${n}" title="Test de ${n} : 1d100 sous ${k} × ${m}">Test</button></div>`,
  ).join("");
  $("caracNote").textContent =
    `« Test » : jet de caractéristique en cours de partie (1d100 sous la valeur × ${m}). Pour créer les valeurs, ouvre « Déterminer les caractéristiques » ci-dessous ou utilise la création guidée.`;
  afficherGenerateurs();
}

// ---------- Détermination des caractéristiques sur la fiche (règles du livre) ----------
const CMIN = 4,
  CMAX = 18,
  PV_MAX = 14;
const cgen = {
  mode: "repartition",
  lots: [] as Record<string, number>[],
  prev: null as Record<string, number> | null,
};
const de3d = () => (lancerDesDegats("3d6") || { total: 10 }).total;
function definirCaracs(v: Record<string, number>) {
  const p = P();
  cgen.prev = { ...p.carac };
  Object.assign(p.carac, v);
  p.pvMax = Math.min(+p.carac.END || 0, PV_MAX);
  p.pv = p.pvMax;
  sauvegarder();
  afficherTout();
}
export function afficherGenerateurs() {
  const box: HTMLElement = $("cgenBody");
  if (!box) return;
  const p = P(),
    m = cgen.mode;
  const tot = CLES_CARAC.reduce((t: number, k: CaracKey) => t + (+p.carac[k] || 0), 0);
  const hors = CLES_CARAC.filter((k: CaracKey) => +p.carac[k] < CMIN || +p.carac[k] > CMAX);
  box.innerHTML = `<div class="segs"><button data-cg="repartition" aria-pressed="${m === "repartition"}">Répartir 60 points</button><button data-cg="3d6" aria-pressed="${m === "3d6"}">3d6 par caractéristique</button><button data-cg="trois" aria-pressed="${m === "trois"}">Trois tirages, meilleur lot</button></div>
  ${
    m === "repartition"
      ? `<p class="note" style="margin:6px 0">Tape les valeurs dans les cases ci-dessus : 60 points au total, de ${CMIN} à ${CMAX} chacune. <b class="pool ${tot !== 60 || hors.length ? "ko" : "ok"}">Total ${tot} / 60${tot < 60 ? ` · reste ${60 - tot}` : tot > 60 ? ` · ${tot - 60} en trop` : ""}${hors.length ? ` · ${hors.join(", ")} hors limites` : ""}</b></p>
         <div class="row" style="margin:0"><button data-cgdo="pv">Points de vie = Endurance (14 max.)</button></div>`
      : m === "3d6"
        ? `<p class="note" style="margin:6px 0">Lance 3d6 et additionne, pour chaque caractéristique. Les valeurs actuelles sont remplacées.</p>
         <div class="row" style="margin:0"><button class="main" data-cgdo="3d6">Lancer 3d6 × 5</button></div>`
        : `<p class="note" style="margin:6px 0">Trois tirages complets en 3d6 ; on garde le meilleur <b>lot entier</b> (et non le meilleur chiffre à chaque fois).</p>
         <div class="row" style="margin:0"><button class="main" data-cgdo="trois">Lancer les trois lots</button></div>
         ${
           cgen.lots.length
             ? `<table class="lots"><tr><th></th>${CLES_CARAC.map((k: any) => `<th>${k}</th>`).join("")}<th>Total</th><th></th></tr>${cgen.lots
                 .map(
                   (l, i) =>
                     `<tr><td>Lot ${i + 1}</td>${CLES_CARAC.map((k: string | number) => `<td>${l[k]}</td>`).join("")}<td><b>${CLES_CARAC.reduce((t: number, k: CaracKey) => t + l[k], 0)}</b></td><td><button data-cglot="${i}">Garder</button></td></tr>`,
                 )
                 .join("")}</table>`
             : ""
         }`
  }
  ${cgen.prev ? `<div class="row" style="margin:6px 0 0"><button data-cgdo="undo">Annuler (revenir aux valeurs précédentes)</button></div>` : ""}
  <p class="note" style="margin:6px 0 0">Les points de vie sont mis à l'Endurance (14 au maximum) après un tirage.</p>`;
  box
    .querySelectorAll("[data-cg]")
    .forEach((b: any) => (b.onclick = () => ((cgen.mode = b.dataset.cg), afficherGenerateurs())));
  box.querySelectorAll("[data-cglot]").forEach(
    (b: any) =>
      (b.onclick = () => {
        const i = +b.dataset.cglot;
        const lot = cgen.lots[i];
        cgen.lots = [];
        definirCaracs(lot);
        afficherMessage(`Lot ${i + 1} gardé`);
      }),
  );
  box.querySelectorAll("[data-cgdo]").forEach(
    (b: any) =>
      (b.onclick = () => {
        const a = b.dataset.cgdo;
        if (a === "3d6") {
          definirCaracs(Object.fromEntries(CLES_CARAC.map((k: any) => [k, de3d()])));
          afficherMessage("Caractéristiques tirées (3d6)");
        } else if (a === "trois") {
          cgen.lots = [0, 1, 2].map(() => Object.fromEntries(CLES_CARAC.map((k: any) => [k, de3d()])));
          afficherGenerateurs();
        } else if (a === "pv") {
          const p = P();
          p.pvMax = Math.min(+p.carac.END || 0, PV_MAX);
          p.pv = p.pvMax;
          sauvegarder();
          afficherTout();
        } else if (a === "undo" && cgen.prev) {
          const v = cgen.prev;
          definirCaracs(v);
          cgen.prev = null;
          afficherGenerateurs();
        }
      }),
  );
}
export let CLES_CARAC: any;
/* ---------- Compétences spéciales ----------
 * Une catégorie à part : un nom, un score fixé par le MJ (ou aucun jet) et, si besoin, un nombre
 * d'usages par jour, semaine, mois ou campagne (ex. « Petite flamme : 2 fois par jour »). Elles
 * n'utilisent ni les caractéristiques ni les points de compétence communs.
 * Les sortilèges et potions (rangés au même endroit) gardent leurs propres règles.
 */
export const PERIODES: [Periode, string][] = [
  ["jour", "par jour"],
  ["semaine", "par semaine"],
  ["mois", "par mois"],
  ["campagne", "par campagne"],
];
export const estSpeciale = (c: Competence) => c.pct !== undefined && !c.sort && !c.potion;
/** Anciennes fiches : une compétence spéciale calculée garde son score actuel, désormais fixe. */
export function moderniserSpeciales(p: Perso) {
  let change = false;
  for (const c of p.specs || []) {
    if (c.pct !== undefined || c.sort || c.potion) continue;
    const base = c.capa
      ? null
      : scoreDeBase(c, p.carac, PARTIE.regles) + (+c.bonus || 0) + (+c.mod! || 0) + (+c.prog! || 0);
    Object.assign(c, { pct: base, usages: 0, periode: "jour", restants: 0, c1: "", c2: "", bonus: 0 });
    delete c.fixe;
    delete c.capa;
    delete c.mod;
    delete c.prog;
    change = true;
  }
  return change;
}
/** Recharge les usages : une nouvelle semaine recharge aussi ce qui se recharge chaque jour, etc. */
export function rechargerSpeciales(p: Perso, periode: Periode) {
  const rang = (x?: Periode) => PERIODES.findIndex(([k]) => k === (x || "jour"));
  for (const c of p.specs || [])
    if (estSpeciale(c) && +c.usages! > 0 && rang(c.periode) <= rang(periode)) c.restants = +c.usages!;
}
export function scoreBaseDe(c: Competence, pp?: Perso) {
  if (estSpeciale(c)) return +c.pct! || 0;
  // score fixe de profession ; compétences de mage : « s'ils sont supérieurs aux scores calculés, ils les remplacent »
  return scoreDeBase(c, (pp || P()).carac, PARTIE.regles);
}
export const scoreOf = (c: Competence, pp?: Perso): number => {
  const p = pp || P();
  // armure de plaques : −10 % aux jets de combat, et le porteur ne peut plus esquiver
  const armure = modificateurArmure(c.nom, p.armure);
  if (armure === "impossible") return 0;
  // nuit blanche à l'atelier : −10 % à tous les jets jusqu'au repos
  const fatigue = (p as any).nuitBlanche ? MALUS_NUIT_BLANCHE : 0;
  if (estSpeciale(c)) return (+c.pct! || 0) + (+c.mj! || 0) + fatigue;
  return (
    scoreBaseDe(c, p) +
    (+c.bonus || 0) +
    (+c.mod! || 0) +
    (+c.mj! || 0) +
    (+c.prog! || 0) +
    malusMagieDe(p) +
    armure +
    fatigue
  );
};
/** Niveau d'un score, pour la couleur de sa pastille : fort (70 et plus), moyen (55 à 69), faible. */
export const niveauScore = (s: number) => (s >= 70 ? "n-fort" : s >= 55 ? "n-moyen" : "n-faible");
export const toutesCompetences = () => [...P().comps, ...P().specs];
export const trouverCompetence = (id: string) => toutesCompetences().find((c) => c.id === id);
export function selectionLien(c: Competence, f: "c1" | "c2", none: boolean) {
  return `<select data-cf="${f}" aria-label="Caractéristique liée ${f === "c1" ? 1 : 2}">${none ? `<option value=""${!c[f] ? " selected" : ""}>—</option>` : ""}${CLES_CARAC.map((k: any) => `<option${k === c[f] ? " selected" : ""}>${k}</option>`).join("")}</select>`;
}
/** Catégorie de métier d'une compétence spéciale (Artisan, Médecine…), affichée sous son nom. */
const etiquettesMetier = (nom: string) =>
  categoriesDe(nom)
    .map((m) => `<span class="ftag al" title="${echapper(m.sert)}">Métier : ${echapper(m.nom)}</span>`)
    .join(" ");
/** Ligne d'une compétence spéciale : nom, score (MJ), usages restants, jet. */
function speciale2HTML(c: Competence) {
  const mj = estMJ();
  const u = +c.usages! || 0,
    r = Math.max(0, +c.restants! || 0);
  const sansJet = c.pct == null;
  return `<tr data-id="${echapper(c.id)}" class="spe">
  <td colspan="6"><div class="spe2">
   <div class="spen">${
     mj
       ? `<input data-cf="nom" value="${echapper(c.nom)}" aria-label="Nom de la compétence spéciale">${etiquettesMetier(c.nom)}
    <input class="spedesc" data-cf="desc" value="${echapper(c.desc || "")}" placeholder="effet (ex. une petite flamme au bout du doigt pour allumer un feu)" aria-label="Effet">`
       : `<b class="cname">${echapper(c.nom)}</b>${etiquettesMetier(c.nom)}${c.desc ? `<span class="sub">${echapper(c.desc)}</span>` : ""}`
   }</div>
   ${
     mj
       ? `<label class="spep">Score<span><input type="number" min="0" max="100" data-cf="pct" value="${sansJet ? "" : echapper(c.pct)}" placeholder="sans jet" aria-label="Score en %"> %</span></label>
   <label class="speu">Usages<span><input type="number" min="0" max="99" data-cf="usages" value="${u || ""}" placeholder="∞" aria-label="Nombre d'usages (vide = illimité)"><select data-cf="periode" aria-label="Période">${PERIODES.map(([k, t]) => `<option value="${k}"${(c.periode || "jour") === k ? " selected" : ""}>${t}</option>`).join("")}</select></span></label>`
       : `<span class="spep">${sansJet ? "Sans jet" : `Score ${scoreOf(c)} %`}</span><span class="speu">${u ? `${u} ${(PERIODES.find(([k]) => k === c.periode) || PERIODES[0])[1]}` : "Usages illimités"}</span>`
   }
   <div class="spea">${u ? `<span class="sper${r ? "" : " vide"}" title="Usages restants">${r} / ${u}</span>` : ""}${sansJet ? (u ? `<button class="die" data-use-spe>Utiliser</button>` : "") : `<span data-score class="niv ${niveauScore(scoreOf(c))}">${scoreOf(c)}</span><button class="die" data-roll-comp aria-label="Lancer ${echapper(c.nom)}">Jet</button>`}${u && mj ? `<button class="die" data-recharge-spe title="Recharger ses usages" aria-label="Recharger ${echapper(c.nom)}">↺</button>` : ""}${mj ? `<button class="die" data-del aria-label="Supprimer ${echapper(c.nom)}">✕</button>` : ""}</div>
  </div></td></tr>`;
}
export function ligneHTML(c: Competence, sp: boolean) {
  if (sp && estSpeciale(c)) return speciale2HTML(c);
  if (c.capa)
    // capacité de profession sans jet : on affiche son effet
    return `<tr data-id="${echapper(c.id)}" class="capa">
  <td colspan="5"><span class="cname">${echapper(c.nom)}</span> <span class="ftag al">Capacité</span>${c.desc ? `<div class="sub" style="font-size:14px">${echapper(c.desc)}</div>` : ""}</td>
  <td class="a"><button class="die" data-del aria-label="Supprimer ${echapper(c.nom)}">✕</button></td></tr>`;
  const fixe = c.fixe != null;
  return `<tr data-id="${echapper(c.id)}"${c.desc ? ` title="${echapper(c.desc)}"` : ""}>
  <td>${sp ? `<input data-cf="nom" list="metierSugg" value="${echapper(c.nom)}" aria-label="Nom de la compétence">${etiquettesMetier(c.nom)}` : `<span class="cname">${echapper(c.nom)}</span>`}</td>
  <td>${sp && !fixe ? `<div class="liens">${selectionLien(c, "c1", true)}<span>/</span>${selectionLien(c, "c2", true)}</div>` : fixe ? `<span class="lfix">score de profession</span>` : `<span class="lfix">${echapper(c.c1)} / ${echapper(c.c2)}</span>`}</td>
  <td class="num" data-base>${scoreBaseDe(c)}</td>
  <td class="bon"><input type="number" min="0" data-cf="bonus" value="${echapper(c.bonus)}" aria-label="Bonus de ${echapper(c.nom)}"></td>
  <td class="sc"><span data-score class="niv ${niveauScore(scoreOf(c))}">${scoreOf(c)}</span>${c.mj ? `<small class="cmod mjadj" title="Ajustement du MJ (échange, handicap, apprentissage)">MJ ${c.mj > 0 ? "+" : ""}${c.mj}</small>` : ""}${c.mod ? `<small class="cmod" title="Modificateur de création (profession, enfance)">${c.mod > 0 ? "+" : ""}${c.mod}</small>` : ""}${c.min != null ? `<small class="cmod" title="Score de mage : remplace le calcul s'il est supérieur">≥${c.min}</small>` : ""}${c.prog ? `<small class="cmod" title="Progression par les succès et échecs critiques">prog. +${c.prog}</small>` : ""}</td>
  <td class="a"><button class="die" data-roll-comp aria-label="Lancer ${echapper(c.nom)}">Jet</button>${sp ? ` <button class="die" data-del aria-label="Supprimer ${echapper(c.nom)}">✕</button>` : ""}</td></tr>`;
}
let redessinPrevu = false;
function redessinerSpecsEnSortant() {
  const t = $("specs");
  if (redessinPrevu) return;
  const go = () => {
    redessinPrevu = false;
    afficherTout();
  };
  if (!t.contains(document.activeElement)) return void setTimeout(go, 0);
  redessinPrevu = true;
  const sortie = (e: FocusEvent) => {
    if (e.relatedTarget && t.contains(e.relatedTarget as Node)) return;
    t.removeEventListener("focusout", sortie);
    setTimeout(go, 0);
  };
  t.addEventListener("focusout", sortie);
}
/** Un usage de moins ; false (et un message) s'il n'en reste plus. */
function utiliserSpeciale(c: Competence) {
  if (!(+c.usages! > 0)) return true;
  if (!(+c.restants! > 0)) {
    afficherMessage(
      `${c.nom} : plus d'usage disponible (${PERIODES.find(([k]) => k === c.periode)?.[1] || "par jour"})`,
    );
    return false;
  }
  c.restants = +c.restants! - 1;
  return true;
}
export function afficherCompetences() {
  if (moderniserSpeciales(P())) sauvegarder();
  $("comps").innerHTML = P()
    .comps.map((c) => ligneHTML(c, false))
    .join("");
  $("specs").innerHTML = P().specs.length
    ? P()
        .specs.map((c) => ligneHTML(c, true))
        .join("")
    : `<tr><td class="vide"><b>Aucune pour l'instant</b><span>Petite flamme au bout du doigt, langue rare, technique apprise en jeu… Le MJ les ajoute : un score fixe (ou aucun jet) et, si besoin, un nombre d'usages par jour, semaine, mois ou campagne.</span></td></tr>`;
  $("speRecharge").hidden = !estMJ() || !P().specs.some((c) => estSpeciale(c) && +c.usages! > 0);
  $("calcSel").value = PARTIE.regles.calc;
  afficherAjustMJ();
  rafraichirScores();
  appliquerVerrou();
}
export function rafraichirScores() {
  selectionTous("#comps tr[data-id],#specs tr[data-id]").forEach((tr) => {
    const c = trouverCompetence(tr.dataset.id);
    if (!c || c.capa) return;
    if (estSpeciale(c)) {
      const sc = tr.querySelector("[data-score]");
      if (sc) ((sc.textContent = scoreOf(c)), (sc.className = "niv " + niveauScore(scoreOf(c))));
      return;
    }
    tr.querySelector("[data-base]").textContent = scoreBaseDe(c);
    const sc = tr.querySelector("[data-score]"),
      v = scoreOf(c);
    sc.textContent = v;
    sc.className = "niv " + niveauScore(v);
  });
  const used = toutesCompetences().reduce((t, c) => t + (+c.bonus || 0), 0),
    left = (+PARTIE.regles.pool || 0) - used;
  const o = $("poolOut");
  o.textContent =
    left >= 0
      ? `${left} point${left > 1 ? "s" : ""} bonus restant${left > 1 ? "s" : ""}`
      : `${-left} point${-left > 1 ? "s" : ""} en trop`;
  o.className = "pool " + (left < 0 ? "ko" : left === 0 ? "ok" : "");
  const tot = CLES_CARAC.reduce((t: number, k: CaracKey) => t + (+P().carac[k] || 0), 0),
    cp = PARTIE.regles.caracPool;
  const ct = $("caracTotal");
  if (cp === "" || cp == null) {
    ct.textContent = `Total : ${tot}`;
    ct.className = "pool";
  } else {
    const r = +cp - tot;
    ct.textContent = r >= 0 ? `Total : ${tot} · reste ${r}` : `Total : ${tot} · ${-r} en trop`;
    ct.className = "pool " + (r < 0 ? "ko" : r === 0 ? "ok" : "");
  }
  if (P().armes && $("weapons")) afficherArmesFiche();
  if (P() && P().etat === "creation") afficherEtatFiche();
}
export function afficherPV() {
  const p = P();
  const pct = p.pvMax > 0 ? borner((p.pv / p.pvMax) * 100, 0, 100) : 0;
  $("pvBar").style.width = pct + "%";
  $("pvBar").style.background = pct <= 25 ? "var(--ko)" : pct <= 50 ? "var(--gold)" : "var(--ok)";
  if (P()) afficherEtatFiche(); // liste de contrôle, bandeau de mort
}
/** met à jour les autres endroits où apparaît le portrait (combat, carte) */
export function afficherImagesPerso() {
  emettre(evenements.portrait);
}
export function afficherPortrait() {
  const box: HTMLElement = $("portrait"),
    p = P();
  if (!box || !p) return;
  const has = !!imageSure(p.portrait);
  box.innerHTML = `${avatarDe(p.portrait, p.nom, "pimg")}
   <div class="pbtns"><button data-por="pick">${has ? "Changer" : "Ajouter un portrait"}</button>${has ? `<button data-por="del">Retirer</button>` : ""}</div>`;
}
/** Couleurs des personnages (fond de leur ligne en combat). Deux personnages ne peuvent pas avoir la même. */
export const COULEURS: [string, string][] = [
  ["Rouge", "#c0392b"],
  ["Bleu", "#2e6fd6"],
  ["Vert", "#2e9e5b"],
  ["Violet", "#8e44ad"],
  ["Orange", "#e67e22"],
  ["Jaune", "#d4ac0d"],
  ["Turquoise", "#16a3a3"],
  ["Rose", "#d63384"],
  ["Brun", "#8b5a2b"],
  ["Ardoise", "#5d6d7e"],
];
/** Personnage (autre que p) qui porte déjà cette couleur. */
/** Couleur déjà portée par un personnage du même groupe de joueurs. */
const couleurPrise = (c: string, p: Perso) =>
  PARTIE.persos.find((x: any) => x !== p && x.couleur === c && (x.groupe || "") === (p.groupe || ""));
export function afficherCouleur() {
  const box: HTMLElement = $("couleur"),
    p: any = P();
  if (!box || !p) return;
  const nom = (COULEURS.find((c) => c[1] === p.couleur) || [""])[0];
  box.innerHTML = `<span class="sub">Couleur du personnage${nom ? ` : <b>${nom}</b>` : " (à choisir)"}</span>
   <div class="swatches">${COULEURS.map(([n, c]) => {
     const o: any = couleurPrise(c, p);
     return `<button class="coulsw${p.couleur === c ? " on" : ""}" data-coul="${c}" style="--sw:${c}" ${o ? `disabled title="${echapper(n)} : déjà prise par ${echapper(o.nom || "un autre personnage")}"` : `title="${echapper(n)}"`} aria-label="${echapper(n)}${o ? " (prise)" : ""}" aria-pressed="${p.couleur === c}"></button>`;
   }).join("")}</div>
   ${
     estMJ()
       ? `<label class="grp">Groupe de joueurs <small class="sub">(MJ)</small><input id="pGroupe" list="grpList" value="${echapper(p.groupe || "")}" placeholder="ex. Groupe du mardi"><datalist id="grpList">${[
           ...new Set([
             ...PARTIE.persos.map((x: any) => x.groupe).filter(Boolean),
             ...Object.keys(PARTIE.regles.groupes || {}),
           ]),
         ]
           .map((g) => `<option value="${echapper(g)}">`)
           .join("")}</datalist></label>`
       : p.groupe
         ? `<span class="sub">Groupe : <b>${echapper(p.groupe)}</b></span>`
         : ""
   }`;
}
/** Compétence Soigner (livre) : réussite = 1d6 PV rendus ; échec = le blessé peut perdre 1d3 PV. */
function effetSoigner(res: ResultatJet) {
  const ok = res.cls === "ok";
  const r = lancerDesDegats(ok ? "1d6" : "1d3");
  const n = r ? r.total : 1;
  afficherDegats(
    ok
      ? `Soins réussis : le blessé récupère ${n} PV (1d6).`
      : `Soins ratés : le blessé peut perdre ${n} PV (1d3).`,
  );
  afficherMessage(ok ? `Soins : +${n} PV` : `Soins ratés : −${n} PV possibles`);
}
export function afficherChamps() {
  afficherPortrait();
  afficherCouleur();
  selectionTous("[data-k]").forEach((el) => {
    el.value = (P() as any)[el.dataset.k] ?? "";
  });
  selectionTous("[data-r]").forEach((el) => {
    el.value = PARTIE.regles[el.dataset.r];
  });
  $("animOn").checked = PARTIE.regles.anim !== false;
  const p = P();
  const bits = [
    p.origine ? `Origine : ${p.origine}` : "",
    p.langues && p.langues.length ? `Langues : ${p.langues.join(", ")}` : "",
  ].filter(Boolean);
  $("idExtra").textContent = bits.join(" · ");
  $("idExtra").hidden = !bits.length;
}
export function afficherHistorique() {
  $("hist").innerHTML = PARTIE.hist.length
    ? PARTIE.hist
        .map(
          (h) =>
            `<li><span>${echapper(h.label)}${h.t != null ? ` <span class="sub">(≤ ${h.t})</span>` : ""}</span><span class="${h.cls}">${h.total} · ${echapper(h.v)}</span></li>`,
        )
        .join("")
    : `<li><span class="sub">Aucun jet pour l'instant.</span></li>`;
}
export function afficherTout() {
  if (!P()) return;
  assurerEquipement();
  afficherBarrePersos();
  afficherEtatFiche();
  afficherMagie();
  afficherPouvoirs();
  afficherCompagnons();
  afficherChamps();
  afficherCarac();
  afficherCompetences();
  afficherPV();
  afficherHistorique();
  afficherArmesFiche();
  afficherBourse();
  afficherInventaire();
  afficherBoutique();
  appliquerVerrou();
}

export function init_sheet() {
  // la fiche suit le store : toute action sur la fiche la redessine
  store.abonner("fiche", afficherTout);
  $("couleur").addEventListener("change", (e: Event) => {
    const el = e.target as any;
    if (el.id !== "pGroupe") return;
    (P() as any).groupe = el.value.trim();
    sauvegarder();
    afficherTout();
  });
  $("couleur").addEventListener("click", (e: Event) => {
    const b = (e.target as any).closest("[data-coul]");
    if (!b || b.disabled) return;
    const p: any = P(),
      c = b.dataset.coul;
    if (couleurPrise(c, p)) return afficherMessage("Couleur déjà prise par un autre personnage");
    p.couleur = p.couleur === c ? "" : c;
    sauvegarder();
    afficherCouleur();
  });
  $("portrait").addEventListener("click", async (e: Event) => {
    const b = (e.target as any).closest("[data-por]");
    if (!b) return;
    const p = P();
    if (b.dataset.por === "del") delete p.portrait;
    else {
      const src = await choisirImage();
      if (!src) return;
      p.portrait = src;
    }
    sauvegarder();
    afficherPortrait();
    afficherImagesPerso();
  });
  CLES_CARAC = CARACS.map((c) => c[0]);
  // suggestions de compétences de métier pour les compétences spéciales (une liste pour tous les métiers)
  if ($("metierSugg"))
    $("metierSugg").innerHTML = METIERS.flatMap((m) =>
      m.competences.map(
        (c) => `<option value="${echapper(c.n)}">${echapper(m.nom)} · ${c.c1}/${c.c2}</option>`,
      ),
    ).join("");
  // nom d'une compétence spéciale validé : on réaffiche sa catégorie de métier
  document.addEventListener("change", (e) => {
    const el = e.target as any;
    // (et l'atelier, réservé aux artisans, peut apparaître ou disparaître)
    // après coup : le « change » peut venir d'un blur pendant qu'on réaffiche déjà la liste
    // compétence spéciale : nom, score, usages ou période validés → on redessine (jet, compteur, atelier),
    // mais seulement quand on quitte le tableau, pour ne pas voler le champ en cours de saisie
    if (el.dataset && ["nom", "pct", "usages", "periode"].includes(el.dataset.cf) && el.closest("#specs"))
      redessinerSpecsEnSortant();
  });
  document.addEventListener("input", (e) => {
    const el = e.target as any,
      p = P();
    if (el.dataset.k) {
      const k = el.dataset.k;
      (p as any)[k] = k === "pv" || k === "pvMax" ? +el.value || 0 : el.value;
      if (k.startsWith("pv")) afficherPV();
      if (k === "nom" || k === "metier") afficherBarrePersos();
    } else if (el.dataset.car) {
      const car = el.dataset.car as CaracKey;
      p.carac[car] = +el.value || 0;
      $("cs-" + car).textContent = borner(p.carac[car] * PARTIE.regles.mult, 0, 100) + " %";
      if (cgen.mode === "repartition") afficherGenerateurs();
      rafraichirScores();
    } else if (el.dataset.cf) {
      const c = trouverCompetence(el.closest("tr").dataset.id);
      if (!c) return;
      const cf = el.dataset.cf;
      if (cf === "pct") c.pct = el.value === "" ? null : borner(Math.round(+el.value || 0), 0, 100);
      else if (cf === "usages") {
        c.usages = Math.max(0, Math.round(+el.value || 0));
        c.restants = c.usages; // nouvelle limite : usages pleins
      } else (c as any)[cf] = cf === "bonus" ? Math.max(0, +el.value || 0) : el.value;
      // compétence de métier choisie dans la liste : ses caractéristiques liées, si elles sont vides
      if (el.dataset.cf === "nom") {
        const def = METIERS.flatMap((m) => m.competences).find((x) => x.n === String(el.value).trim());
        if (def && !c.c1 && !c.c2 && c.fixe == null) {
          Object.assign(c, { c1: def.c1, c2: def.c2 });
          afficherCompetences();
        }
      }
      rafraichirScores();
    } else if (el.dataset.r) {
      const r = el.dataset.r;
      PARTIE.regles[r] = r === "caracPool" && el.value === "" ? "" : +el.value || 0;
      if (r === "mult") afficherCarac();
      rafraichirScores();
    } else if (el.id === "calcSel") {
      PARTIE.regles.calc = el.value;
      // livre : 50 points à répartir avec la somme ×2, aucun avec la moyenne ×5 (calculs prêts à jouer)
      PARTIE.regles.pool = el.value === "som" ? 50 : 0;
      selectionTous('[data-r="pool"]').forEach((x) => (x.value = PARTIE.regles.pool));
      rafraichirScores();
    } else return;
    sauvegarder();
    if (P().etat === "creation") afficherEtatFiche();
  });
  document.addEventListener("click", (e) => {
    const b = (e.target as any).closest("button");
    if (!b) return;
    const p = P();
    if (b.dataset.rollCar) {
      const k = b.dataset.rollCar as CaracKey;
      lancerD100(CARACS.find((c) => c[0] === k)![1], borner(p.carac[k] * PARTIE.regles.mult, 0, 100));
    } else if (b.hasAttribute("data-use-spe") || b.hasAttribute("data-recharge-spe")) {
      const c = trouverCompetence(b.closest("tr").dataset.id);
      if (!c) return;
      if (b.hasAttribute("data-recharge-spe")) c.restants = +c.usages! || 0;
      else if (!utiliserSpeciale(c)) return;
      sauvegarder();
      afficherCompetences();
    } else if (b.dataset.rechargeTout) {
      rechargerSpeciales(p, b.dataset.rechargeTout as Periode);
      afficherMessage(`Compétences spéciales rechargées (${b.textContent})`);
      sauvegarder();
      afficherCompetences();
    } else if (b.hasAttribute("data-roll-comp")) {
      const c = trouverCompetence(b.closest("tr").dataset.id);
      // compétence spéciale à usages limités : un usage par jet
      if (c && estSpeciale(c) && +c.usages! > 0) {
        if (!utiliserSpeciale(c)) return;
        sauvegarder();
        afficherCompetences();
      }
      lancerD100(
        c!.nom || "Compétence",
        borner(scoreOf(c!), 0, 100),
        c!.nom === "Soigner" ? effetSoigner : undefined,
        {
          perso: p,
          comp: c,
        },
      );
    } else if (b.hasAttribute("data-del")) {
      const id = b.closest("tr").dataset.id;
      p.specs = p.specs.filter((c) => c.id !== id);
      afficherTout(); // l'atelier dépend des compétences de métier
      sauvegarder();
    } else if (b.dataset.pv) {
      p.pv = borner(p.pv + +b.dataset.pv, -99, p.pvMax);
      afficherChamps();
      afficherPV();
      sauvegarder();
    } else return;
  });
  // passage MJ ↔ joueur : les cartes réservées (magie, pouvoirs, compagnons) et les droits changent
  evenements.modeChange.push(() => afficherTout());
  $("addComp").onclick = () => {
    P().specs.push({
      id: "s" + Date.now(),
      nom: "Nouvelle compétence spéciale",
      c1: "",
      c2: "",
      bonus: 0,
      pct: 50,
      usages: 0,
      periode: "jour",
      restants: 0,
    });
    afficherCompetences();
    sauvegarder();
    $("specs").lastElementChild.querySelector("input").select();
  };
  $("freeRoll").onclick = () => {
    const v = $("freeT").value;
    lancerD100("Jet libre", v === "" ? null : borner(+v, 0, 100));
  };
  $("animOn").onchange = (e: Event) => {
    PARTIE.regles.anim = (e.target as any).checked;
    sauvegarder();
  };
  $("clearH").onclick = () => {
    PARTIE.hist = [];
    sauvegarder();
    afficherHistorique();
  };
  $("reset").onclick = () => {
    const id = P().id;
    PARTIE.persos[PARTIE.cur] = Object.assign(persoVide(), { id });
    sauvegarder();
    afficherTout();
    afficherMessage("Fiche vidée");
  };
  $("copyJson").onclick = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(P(), null, 2));
      afficherMessage("Fiche copiée");
    } catch (e) {
      afficherMessage("Copie refusée par le navigateur");
    }
  };
  $("fileIn").onchange = async (e: Event) => {
    const f = (e.target as any).files[0];
    if (!f) return;
    try {
      const d = JSON.parse(await f.text());
      if (!d || !d.carac || !Array.isArray(d.comps)) throw 0;
      const fix = (c: Competence, i: string, pre: string) => ({
        id: pre + i + "-" + Date.now(),
        nom: String(c.nom ?? ""),
        c1: CLES_CARAC.includes(c.c1) ? c.c1 : "",
        c2: CLES_CARAC.includes(c.c2) ? c.c2 : "",
        bonus: Math.max(0, +c.bonus || 0),
      });
      d.comps = d.comps.some((c: Competence) => !c.c1)
        ? competencesDefaut()
        : d.comps.map((c: any, i: any) => fix(c, i, "c"));
      d.specs = Array.isArray(d.specs) ? d.specs.map((c: any, i: any) => fix(c, i, "s")) : [];
      PARTIE.persos[PARTIE.cur] = reparerPerso(Object.assign(persoExemple(), d, { id: P().id }));
      sauvegarder();
      afficherTout();
      afficherMessage("Fiche importée");
    } catch (err) {
      afficherMessage("Fichier JSON invalide");
    }
    (e.target as any).value = "";
  };
}
