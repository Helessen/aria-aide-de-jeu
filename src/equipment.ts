import type { EmplacementArme, ObjetCatalogue } from "./types";
import { noterJet } from "./journal";
import { estSecret } from "./dice";
import type { Perso } from "./types";
import { ARMES, OBJETS, PROTECTIONS, SERVICES } from "./data/catalogue";
import { ECHECS_CRITIQUES, lancerD100 } from "./dice";
import { ajouterDegats, chargeDe, effetsArme, protectionPassive, specRecharge, texteMod } from "./regles";
import { afficherAtelier } from "./atelier";
import { animerDes, effacerDes } from "./dmgdice";
import {
  munitionsHTML,
  munitionDe,
  recupererMunitions,
  rangerMunitions,
  utilisable,
  utiliserMunition,
  utiliserObjet,
} from "./fluid";
import { jetReseau } from "./net";
import { afficherHistorique, scoreOf } from "./sheet";
import { $, P, PARTIE, RESEAU, borner, echapper, estMJ, sauvegarder, afficherMessage } from "./state";
import { demanderAchat } from "./achats";

export const PIECES: [string, string, number][] = [
  ["co", "Couronnes d'or", 1000],
  ["or", "Orbes d'argent", 100],
  ["sc", "Sceptres de cuivre", 10],
  ["ro", "Rois de fer", 1],
];
export function formaterPrix(r: number) {
  r = Math.round(+r || 0);
  if (!r) return "gratuit";
  const out = [];
  for (const [k, l, v] of PIECES) {
    const n = Math.floor(r / v);
    r -= n * v;
    if (n) out.push(`${n} ${l.split(" ")[0].toLowerCase().replace(/s$/, "")}${n > 1 ? "s" : ""}`);
  }
  return out.join(" ");
}
export const armeParNom = (n: string) => ARMES.find((w) => w.n === n);
export const armureParNom = (n: string | undefined) =>
  PROTECTIONS.find((a) => a.t === "armure" && a.n.toLowerCase() === String(n || "").toLowerCase());
export function assurerEquipement() {
  const p = P();
  if (!Array.isArray(p.armes)) p.armes = [{ w: "" }, { w: "" }];
  while (p.armes.length < 2) p.armes.push({ w: "" });
  if (p.armure == null) p.armure = "";
  if (p.protBonus == null) p.protBonus = 0;
  if (p.blessures == null) p.blessures = 0;
  p.bourse = Object.assign({ co: 0, or: 0, sc: 0, ro: 0 }, p.bourse);
  if (!Array.isArray(p.inv)) p.inv = [];
  normaliserEmplacements(p);
  if (rangerMunitions(p)) sauvegarder(); // anciennes fiches : carquois et lots de 20 deviennent un stock
  if (accorderEquipement(p)) sauvegarder();
}

/* ---------- L'inventaire décide de l'équipement ----------
 * Tout ce que le personnage possède est dans l'inventaire. Les emplacements Arme et Armure ne
 * proposent que ce qu'il possède (le MJ garde tout le catalogue, et ce qu'il équipe s'ajoute à
 * l'inventaire). Un objet équipé porte la mention « équipé » dans l'inventaire.
 */
/** Nom de l'objet d'inventaire correspondant à un emplacement (arme du catalogue ou bouclier). */
const objetDeEmplacement = (w: string) => (w === "__bouclier" ? "Bouclier" : armeParNom(w) ? w : "");
/** Combien d'exemplaires d'un objet dans l'inventaire. */
export const possede = (p: Perso, nom: string) =>
  (p.inv || []).filter((x) => x.n === nom).reduce((t, x) => t + Math.max(0, +x.q || 0), 0);
/** Combien d'exemplaires sont équipés (deux dagues : une dans chaque main). */
const equipes = (p: Perso, nom: string) =>
  (p.armes || []).filter((a) => objetDeEmplacement(a.w) === nom).length + (p.armure === nom ? 1 : 0);
/** Ajoute un objet du catalogue à l'inventaire (sans rien afficher). */
function mettreEnInventaire(p: Perso, nom: string) {
  const x = CATEGORIES_OBJETS.find((o) => o.n === nom);
  const it = (p.inv || []).find((o) => o.n === nom);
  if (it) it.q = (+it.q || 0) + 1;
  else (p.inv = p.inv || []).push({ n: nom, q: 1, c: x ? x.c : "Armes" });
}
/**
 * Accorde les emplacements et l'inventaire. Une seule fois par fiche : ce qui est équipé sans être
 * dans l'inventaire y est ajouté (anciennes fiches, création). Ensuite : un objet retiré de
 * l'inventaire (vendu, perdu) n'est plus équipé.
 */
function accorderEquipement(p: Perso) {
  let change = false;
  const noms = [
    ...(p.armes || []).map((a) => objetDeEmplacement(a.w)),
    armureParNom(p.armure) ? p.armure! : "",
  ].filter(Boolean);
  if (!(p as any).equipInv) {
    for (const n of new Set(noms)) while (possede(p, n) < equipes(p, n)) mettreEnInventaire(p, n);
    (p as any).equipInv = 1;
    return true;
  }
  for (const n of new Set(noms)) {
    while (possede(p, n) < equipes(p, n)) {
      if (p.armure === n) p.armure = "";
      else {
        const i = (p.armes || []).map((a) => objetDeEmplacement(a.w)).lastIndexOf(n);
        if (i >= 0) p.armes![i] = { w: "" };
      }
      change = true;
    }
  }
  return change;
}
/** Équipe un objet : le MJ peut prendre dans tout le catalogue (l'objet rejoint alors l'inventaire). */
function equiperDepuisCatalogue(p: Perso, nom: string) {
  if (nom && possede(p, nom) < equipes(p, nom)) mettreEnInventaire(p, nom);
}
/** Arme de base d'un emplacement : catalogue, arme personnalisée (forgée, inventée) ou bouclier. */
function armeDeBase(a: EmplacementArme | null | undefined): any {
  if (!a || !a.w) return null;
  if (a.w === "__bouclier") return { n: "Bouclier", bouclier: true, m: 1 };
  if (a.w === "__perso")
    return {
      n: a.n || "Arme personnalisée",
      d: a.d || "1d6",
      type: a.type || "mêlée",
      m: +a.m! || 1,
      recharge: Math.max(0, Math.round(+a.recharge! || 0)),
      ...(a.portee ? { portee: a.portee } : {}),
      // munition d'une arme personnalisée à distance : flèches, carreaux, ou un nom libre
      munition:
        a.type === "distance"
          ? (a as any).munition === "__autre"
            ? (a as any).munitionAutre || ""
            : (a as any).munition || ""
          : "",
    };
  return armeParNom(a.w) || null;
}
/**
 * Arme d'un emplacement, telle qu'on s'en sert : nom donné par le joueur, dégâts et attaque avec les
 * modificateurs de l'atelier (affûtage, améliorations). base = nom du catalogue (munitions, portée).
 */
export function infoEmplacement(a: EmplacementArme | null | undefined): any {
  const b = armeDeBase(a);
  if (!b || b.bouclier) return b;
  const e = effetsArme(a!.mods);
  return {
    ...b,
    base: a!.w === "__perso" ? "" : b.n,
    n: (a!.w !== "__perso" && String(a!.nom || "").trim()) || b.n,
    dBase: b.d,
    d: ajouterDegats(b.d, e.deg),
    attBonus: e.att,
    perce: e.perce,
    effets: e.txt,
    mods: a!.mods || [],
    // rechargement : tours et tirs avant de recharger
    rech: specRecharge(+b.recharge || 0, a!.mods),
  };
}
/** Deux emplacements : l'arme principale et l'arme secondaire (le bouclier est une arme secondaire). */
export const EMPLACEMENTS = ["Arme principale", "Arme secondaire"];
/** Remet le bouclier en arme secondaire (anciennes fiches). */
export function normaliserEmplacements(p: any) {
  if (!Array.isArray(p.armes)) return;
  while (p.armes.length < 2) p.armes.push({ w: "" });
  if (p.armes[0] && p.armes[0].w === "__bouclier") p.armes = [p.armes[1] || { w: "" }, p.armes[0]];
}
/** Le bouclier ne protège que s'il est en arme secondaire et que l'arme principale se tient à une main. */
export function bouclierEnMain(p: any) {
  if (!Array.isArray(p.armes) || !p.armes[1] || p.armes[1].w !== "__bouclier") return false;
  const w = infoEmplacement(p.armes[0]);
  return !(w && +w.m === 2);
}
export function competenceAttaque(w: any, pp?: Perso) {
  pp = pp || P();
  const nom = w.type === "distance" ? "Combat à distance" : "Combat rapproché";
  const c = pp.comps.find((c) => c.nom === nom);
  // modificateurs de l'arme (atelier) : attaque en plus
  return { nom, score: c ? borner(scoreOf(c, pp) + (+w.attBonus || 0), 0, 100) : 0 };
}
export function protectionTotaleDe(pp?: Perso) {
  const p = pp || P();
  // pouvoirs passifs (création libre) : protection en plus
  const pass = protectionPassive(p.pouvoirs);
  if (!Array.isArray(p.armes)) return (+p.protBonus! || 0) + pass;
  const a = armureParNom(p.armure);
  return (a ? a.p : 0) + (bouclierEnMain(p) ? 1 : 0) + (+p.protBonus! || 0) + pass;
}
/** Choix de la munition d'une arme personnalisée à distance. */
function munitionPersoHTML(a: any) {
  const v = a.munition || "";
  const opt = (val: string, txt: string) =>
    `<option value="${val}"${v === val ? " selected" : ""}>${txt}</option>`;
  return `<label class="wmun">Munition<select data-wp="munition" aria-label="Munition de l'arme">${opt("", "aucune (arme de jet, cailloux…)")}${opt("Flèches", "flèches")}${opt("Carreaux", "carreaux")}${opt("__autre", "autre…")}</select></label>${
    v === "__autre"
      ? `<input data-wp="munitionAutre" value="${echapper(a.munitionAutre || "")}" placeholder="ex. billes de fronde" aria-label="Nom de la munition">`
      : ""
  }`;
}
export function afficherArmesFiche() {
  assurerEquipement();
  const p = P();
  // joueur : seulement les armes de son inventaire (encore libres) ; MJ : tout le catalogue
  const mj = estMJ();
  const dispo = (n: string, sel: string) => n === sel || mj || possede(p, n) > equipes(p, n);
  const groupe = (titre: string, type: string, sel: string) => {
    const l = ARMES.filter((w) => w.type === type && dispo(w.n, sel));
    return l.length
      ? `<optgroup label="${titre}">${l.map((w) => `<option${w.n === sel ? " selected" : ""}>${echapper(w.n)}</option>`).join("")}</optgroup>`
      : "";
  };
  const opts = (sel: string, i: number) => {
    const autres = [
      i === 1 && (sel === "__bouclier" || mj || possede(p, "Bouclier") > equipes(p, "Bouclier"))
        ? `<option value="__bouclier"${sel === "__bouclier" ? " selected" : ""}>Bouclier (+1 protection)</option>`
        : "",
      mj || sel === "__perso"
        ? `<option value="__perso"${sel === "__perso" ? " selected" : ""}>Arme personnalisée…</option>`
        : "",
    ].join("");
    return `<option value="">— Aucune —</option>${groupe("Mêlée", "mêlée", sel)}${groupe("Distance", "distance", sel)}${autres ? `<optgroup label="Autre">${autres}</optgroup>` : ""}`;
  };
  const infos = p.armes!.map(infoEmplacement);
  $("weapons").innerHTML = p
    .armes!.slice(0, 2)
    .map((a, i) => {
      const w = infos[i];
      let meta = "";
      if (w && w.bouclier)
        meta = bouclierEnMain(p)
          ? `<div class="wmeta">Ajoute <b>+1</b> à la protection</div>`
          : `<div class="wmeta">Inutilisable avec une arme principale à deux mains : pas de +1 à la protection.</div>`;
      else if (w) {
        const sk = competenceAttaque(w);
        meta = `<div class="wmeta">${w.base && w.n !== w.base ? `${echapper(w.base)} · ` : ""}Dégâts <b>${echapper(w.d)}</b>${w.d !== w.dBase ? ` <small>(${echapper(w.dBase)})</small>` : ""} · ${w.m === 2 ? "deux mains" : "une main"}${w.portee ? ` · portée ${echapper(w.portee)}` : ""} · ${echapper(sk.nom)} <b>${sk.score}</b>%${w.perce ? ` · ignore ${w.perce} pt d'armure` : ""}${rechargeHTML(a, w)}${w.note ? `<br>${echapper(w.note)}` : ""}</div>${modificationsHTML(a)}`;
      }
      return `<div class="wslot" data-slot="${i}">
   <label>${EMPLACEMENTS[i]}<select data-wsel="${i}">${opts(a.w, i)}</select></label>
   ${a.w === "__perso" ? `<div class="wperso"><input data-wp="n" value="${echapper(a.n || "")}" placeholder="Nom" aria-label="Nom de l'arme"><input data-wp="d" value="${echapper(a.d || "1d6")}" placeholder="1d6+1" aria-label="Dégâts"><select data-wp="type" aria-label="Type"><option${a.type !== "distance" ? " selected" : ""}>mêlée</option><option${a.type === "distance" ? " selected" : ""}>distance</option></select><input data-wp="portee" value="${echapper(a.portee || "")}" placeholder="portée (30 m)" aria-label="Portée"><label class="wrech">Recharge<input type="number" min="0" max="5" data-wp="recharge" value="${+a.recharge! || 0}" aria-label="Tours pour recharger (0 = aucun)"> tour(s)</label>${a.type === "distance" ? munitionPersoHTML(a) : ""}</div>` : w && !w.bouclier ? `<input class="wnom" data-wp="nom" value="${echapper(a.nom || "")}" placeholder="Nom de l'arme (facultatif)" aria-label="Nom donné à l'arme">` : ""}
   ${meta}
   ${munitionsHTML(p, i)}
   ${a.auSol ? `<p class="sub" style="margin:0">🗡 Lancée : au sol${a.auSol.pres ? ` près de ${echapper(a.auSol.pres)}` : ""} (à ramasser en combat)</p>` : ""}
   ${w && !w.bouclier && !a.auSol ? `<div class="row" style="margin:0"><button class="main" data-att="${i}" style="flex:1">Attaquer</button><button data-dmg="${i}">Dégâts seuls</button></div>` : ""}
  </div>`;
    })
    .join("");
  $("armorSel").innerHTML =
    `<option value="">Aucune</option>` +
    PROTECTIONS.filter((a) => a.t === "armure" && (a.n === p.armure || estMJ() || possede(p, a.n) > 0))
      .map(
        (a) =>
          `<option value="${echapper(a.n)}"${a.n === p.armure ? " selected" : ""}>${echapper(a.n)} (protection ${a.p})</option>`,
      )
      .join("");
  $("protBonus").value = p.protBonus;
  afficherProtection();
  $("blOut").textContent = p.blessures;
  afficherAtelier();
}
export function lancerDesDegats(expr: string) {
  const m = String(expr)
    .replace(/\s/g, "")
    .match(/^(\d*)d(\d+)([+-]\d+)?$/i);
  if (!m) return null;
  const n = +(m[1] || 1),
    f = +m[2],
    b = +(m[3] || 0),
    dice = [...Array(Math.min(n, 50))].map(() => 1 + Math.floor(Math.random() * f));
  return { dice, b, sides: f, total: dice.reduce((a, c) => a + c, 0) + b };
}
export function afficherDegats(t: string) {
  $("dmgOut").textContent = t;
  $("frDmg").textContent = t;
  if (!t) effacerDes();
}
export function montrerDegats(w: any) {
  const r = lancerDesDegats(w.d);
  if (!r) {
    afficherDegats(`Dégâts « ${w.d} » illisibles (format attendu : 2d6+1).`);
    return null;
  }
  animerDes({ sides: r.sides, dice: r.dice, b: r.b, total: r.total, label: w.n });
  afficherDegats(
    `Dégâts ${w.n} (${w.d}) : ${r.dice.join(" + ")}${r.b ? ` ${r.b > 0 ? "+" : "−"} ${Math.abs(r.b)}` : ""} = ${r.total}`,
  );
  PARTIE.hist.unshift({ label: `Dégâts ${w.n}`, t: null, total: r.total, v: w.d, cls: "" });
  PARTIE.hist = PARTIE.hist.slice(0, 30);
  sauvegarder();
  afficherHistorique();
  const secret = estSecret();
  jetReseau({
    label: `Dégâts ${w.n}`,
    total: r.total,
    v: w.d,
    cls: "",
    dmg: $("dmgOut").textContent,
    secret,
  });
  noterJet($("dmgOut").textContent, r.total, "", secret);
  return r.total;
}
/** Succès critique en attaque : dégâts normaux (protection déduite) + un second jet qui ignore l'armure. */
export function degatsCritiques(w: any): { d: number; d2: number } | null {
  const d = montrerDegats(w);
  if (d == null) return null;
  const r2 = lancerDesDegats(w.d);
  const d2 = r2 ? r2.total : 0;
  if (r2)
    animerDes(
      { sides: r2.sides, dice: r2.dice, b: r2.b, total: d2, label: "Critique, sans armure", crit: true },
      true,
    );
  afficherDegats(
    `${$("dmgOut").textContent}  ·  Succès critique : second jet ${w.d} = ${d2}, sans protection.`,
  );
  const secret = estSecret();
  jetReseau({ label: `Critique ${w.n} (ignore l'armure)`, total: d2, v: w.d, cls: "ok", secret });
  noterJet(`Succès critique : second jet de dégâts ${w.n} = ${d2} (ignore l'armure)`, d2, "ok", secret);
  return { d, d2 };
}
/** Texte d'un échec critique en combat. */
export function texteEchecCritique() {
  const i = Math.floor(Math.random() * ECHECS_CRITIQUES.length);
  return `Échec critique ! Idée : ${ECHECS_CRITIQUES[i]}. (Le MJ décrit : ce sont les circonstances, pas l'incompétence.)`;
}
export function afficherBourse() {
  const b = P().bourse;
  $("purse").innerHTML = PIECES.map(
    ([k, l]) => `<label>${l}<input type="number" min="0" data-coin="${k}" value="${b![k] || 0}"></label>`,
  ).join("");
  majTotalBourse();
}
export const bourseEnRois = (pp?: Perso) =>
  PIECES.reduce((t, [k, , v]) => t + (+((pp || P()).bourse || {})[k] || 0) * v, 0);
/** Protection totale, sur la carte des armes et dans le bandeau d'identité. */
function afficherProtection() {
  const v = String(protectionTotaleDe());
  $("protOut").textContent = v;
  const m = document.getElementById("protMini");
  if (m) m.textContent = v;
}
export function majTotalBourse() {
  const m = document.getElementById("bourseMini");
  if (m) m.textContent = bourseEnRois() ? formaterPrix(bourseEnRois()) : "vide";
  $("purseTotal").textContent =
    `Valeur totale : ${formaterPrix(bourseEnRois())} · 1 couronne = 10 orbes = 100 sceptres = 1000 rois.`;
}
export let CATEGORIES_OBJETS: ObjetCatalogue[];
/** Objets à lancer : dégâts selon la taille (rien n'est précisé dans le livre). */
export const LANCER: [string, string][] = [
  ["", "Ne se lance pas"],
  ["1d3", "À lancer · petit (1d3)"],
  ["1d4", "À lancer · moyen (1d4)"],
  ["1d6", "À lancer · gros (1d6)"],
  ["0", "À lancer · effet seul"],
];
/** « équipé » à côté d'un objet équipé (arme à une ou deux mains, bouclier, armure). */
function mentionEquipe(nom: string) {
  const p = P(),
    n = equipes(p, nom);
  if (!n) return "";
  const txt = n > 1 ? `${n} équipés` : "équipé";
  return ` <span class="ftag al equipe" title="Équipé (carte « Vivre ou survivre »)">${txt}</span>`;
}
export function afficherInventaire() {
  const inv = P().inv;
  $("inv").innerHTML = inv!.length
    ? inv!
        .map(
          (it, i) =>
            `<tr data-i="${i}"><td><input data-iv="n" value="${echapper(it.n)}" aria-label="Objet">${mentionEquipe(it.n)}</td><td class="sub">${echapper(it.c || "")}</td><td class="q"><input type="number" min="0" data-iv="q" value="${echapper(it.q)}" aria-label="Quantité"></td><td class="lan"><select data-iv="lancer" aria-label="Objet à lancer en combat" title="Objet à lancer en combat (Combat à distance, portée Force × 2 m)">${LANCER.map(([v, l]) => `<option value="${v}"${(it.lancer || "") === v ? " selected" : ""}>${l}</option>`).join("")}</select></td><td class="a" style="width:${utilisable(it.n) ? 128 : 48}px">${utilisable(it.n) ? `<button data-iuse="${i}" title="Soigne 1d4 points de vie">Utiliser</button> ` : ""}<button class="die" data-idel="${i}" aria-label="Retirer ${echapper(it.n)}">✕</button></td></tr>`,
        )
        .join("")
    : `<tr><td colspan="5" class="sub">Sac vide. Ajoute des objets depuis le catalogue.</td></tr>`;
}
export function afficherBoutique() {
  const q = $("shopQ").value.trim().toLowerCase(),
    c = $("shopCat").value;
  const list = CATEGORIES_OBJETS.filter((x) => (!c || x.c === c) && (!q || x.n.toLowerCase().includes(q)));
  const ajoutLibre = estMJ(); // un joueur passe par l'achat validé par le MJ
  $("shopList").innerHTML =
    list
      .slice(0, 80)
      .map(
        (x, i: any) =>
          `<li><div><b>${echapper(x.n)}</b><small>${echapper(x.c)}${x.note ? " · " + echapper(x.note) : ""}</small></div><span class="p">${formaterPrix(x.prix!)}</span><span style="display:flex;gap:4px">${ajoutLibre ? `<button data-shop="add" data-n="${echapper(x.n)}" title="Ajouter sans payer (butin, cadeau)">Ajouter</button>` : ""}<button data-shop="buy" data-n="${echapper(x.n)}">Acheter</button></span></li>`,
      )
      .join("") || `<li class="sub">Rien trouvé.</li>`;
}
export function ajouterObjet(x: ObjetCatalogue, p: Perso = P()) {
  const inv = p.inv || (p.inv = []),
    f = inv.find((it) => it.n === x.n);
  if (f) f.q = (+f.q || 0) + 1;
  else inv.push({ n: x.n, q: 1, c: x.c });
  rangerMunitions(p); // un lot de 20 flèches rejoint le stock de flèches
  sauvegarder();
  if (p === P()) (afficherInventaire(), afficherArmesFiche());
}
export function reglerBourse(r: number, p: Perso = P()) {
  let t = r;
  const b: any = {};
  for (const [k, , v] of PIECES) {
    b[k] = Math.floor(t / v);
    t -= b[k] * v;
  }
  p.bourse = b;
  sauvegarder();
  if (p === P()) afficherBourse();
}

export function init_equipment() {
  CATEGORIES_OBJETS = [
    ...ARMES.map((w) => ({
      n: w.n,
      c: "Armes",
      prix: w.prix,
      note: `${w.d} · ${w.m === 2 ? "deux mains" : "une main"}${w.portee ? " · portée " + w.portee : ""}`,
    })),
    ...PROTECTIONS.map((a) => ({
      n: a.n,
      c: a.t === "bouclier" ? "Armes" : "Armures",
      prix: a.prix,
      note: `protection ${a.t === "bouclier" ? "+" : ""}${a.p}`,
    })),
    ...OBJETS,
    ...SERVICES,
  ];
  $("shopCat").innerHTML =
    `<option value="">Toutes catégories</option>` +
    [...new Set(CATEGORIES_OBJETS.map((x) => x.c))].map((c) => `<option>${echapper(c)}</option>`).join("");
  $("shopQ").oninput = afficherBoutique;
  $("shopCat").onchange = afficherBoutique;
  $("shopList").onclick = (e: Event) => {
    const b = (e.target as any).closest("[data-shop]");
    if (!b) return;
    const x = CATEGORIES_OBJETS.find((x) => x.n === b.dataset.n);
    if (!x) return;
    // achat : le MJ valide et peut marchander (voir achats.ts)
    if (b.dataset.shop === "buy") return demanderAchat(x.n);
    afficherMessage(`${x.n} ajouté`);
    ajouterObjet(x);
  };
  $("invAdd").onclick = () => {
    P().inv!.push({ n: "Nouvel objet", q: 1, c: "Divers" });
    sauvegarder();
    afficherInventaire();
    $("inv").lastElementChild.querySelector("input").select();
  };
  $("inv").addEventListener("input", (e: Event) => {
    const el = e.target as any,
      tr = el.closest("tr");
    if (!tr || !el.dataset.iv) return;
    const it = P().inv![+tr.dataset.i];
    (it as any)[el.dataset.iv] = el.dataset.iv === "q" ? Math.max(0, +el.value || 0) : el.value;
    sauvegarder();
  });
  // une ligne « flèches 15 » ou un lot acheté rejoint le stock de munitions existant
  $("inv").addEventListener("change", () => {
    if (rangerMunitions(P()) || accorderEquipement(P())) {
      sauvegarder();
      afficherInventaire();
      afficherArmesFiche();
    }
  });
  $("inv").addEventListener("click", (e: Event) => {
    const ub = (e.target as any).closest("[data-iuse]");
    if (ub) return utiliserObjet(P(), +ub.dataset.iuse);
    const b = (e.target as any).closest("[data-idel]");
    if (!b) return;
    P().inv!.splice(+b.dataset.idel, 1);
    accorderEquipement(P()); // un objet équipé qu'on retire est déséquipé
    sauvegarder();
    afficherInventaire();
    afficherArmesFiche();
  });
  $("purse").addEventListener("input", (e: Event) => {
    const k = (e.target as any).dataset.coin;
    if (!k) return;
    P().bourse![k] = Math.max(0, +(e.target as any).value || 0);
    sauvegarder();
    majTotalBourse();
  });
  $("weapons").addEventListener("change", (e: Event) => {
    const el = e.target as any,
      p = P();
    if (el.dataset.wsel) {
      const i = +el.dataset.wsel;
      // une arme améliorée à l'atelier est unique : on prévient avant de la remplacer
      const old: any = p.armes![i];
      if (
        old &&
        (old.mods || []).length &&
        !confirm(`Remplacer ${infoEmplacement(old).n} ? Ses améliorations seront perdues.`)
      ) {
        afficherArmesFiche();
        return;
      }
      p.armes![i] =
        el.value === "__perso" ? { w: "__perso", n: "", d: "1d6", type: "mêlée" } : { w: el.value };
      equiperDepuisCatalogue(p, objetDeEmplacement(el.value));
      sauvegarder();
      afficherArmesFiche();
      afficherInventaire();
    } else if (el.dataset.wp) {
      const i = +el.closest("[data-slot]").dataset.slot;
      (p.armes![i] as any)[el.dataset.wp] = el.value;
      sauvegarder();
      afficherArmesFiche();
    }
  });
  $("weapons").addEventListener("click", (e: Event) => {
    const rc = (e.target as any).closest("[data-wrecharge]");
    if (rc) {
      const a: any = P().armes![+rc.closest("[data-slot]").dataset.slot];
      delete a.charge;
      delete a.armement;
      sauvegarder();
      afficherArmesFiche();
      return afficherMessage("Arme rechargée");
    }
    const md = (e.target as any).closest("[data-wmoddel]");
    if (md) {
      const a: any = P().armes![+md.closest("[data-slot]").dataset.slot];
      const m = (a.mods || []).find((x: ObjetCatalogue) => x.id === md.dataset.wmoddel);
      if (m && confirm(`Retirer « ${m.nom} » de cette arme ?`)) {
        a.mods = a.mods.filter((x: any) => x !== m);
        sauvegarder();
        afficherArmesFiche();
      }
      return;
    }
    const rcu = (e.target as any).closest("[data-recup]");
    if (rcu) {
      const a = P().armes![+rcu.dataset.recup];
      const { n, tires } = recupererMunitions(P(), a);
      sauvegarder();
      afficherMessage(`${n} récupéré${n > 1 ? "s" : ""} sur ${tires} tiré${tires > 1 ? "s" : ""}`);
      afficherArmesFiche();
      return;
    }
    const b = (e.target as any).closest("[data-att],[data-dmg]");
    if (!b) return;
    const i = +(b.dataset.att ?? b.dataset.dmg),
      w = infoEmplacement(P().armes![i]);
    if (!w) return;
    if (b.dataset.dmg != null) {
      montrerDegats(w);
      return;
    }
    const sk = competenceAttaque(w);
    const p = P();
    if (!utiliserMunition(p, i)) return;
    if (munitionDe(w)) (afficherArmesFiche(), afficherInventaire()); // compteur de flèches à jour
    lancerD100(
      `Attaque ${w.n} (${sk.nom})`,
      sk.score,
      (res) => {
        if (res.crit === "succes") degatsCritiques(w);
        else if (res.cls === "ok") montrerDegats(w);
        else afficherDegats(res.crit === "echec" ? texteEchecCritique() : "Attaque manquée : pas de dégâts.");
      },
      { perso: p, comp: p.comps.find((c) => c.nom === sk.nom) },
    );
  });
  $("armorSel").onchange = (e: Event) => {
    P().armure = (e.target as any).value;
    equiperDepuisCatalogue(P(), P().armure!);
    sauvegarder();
    afficherArmesFiche();
    afficherInventaire();
  };
  $("protBonus").oninput = (e: Event) => {
    P().protBonus = +(e.target as any).value || 0;
    sauvegarder();
    afficherProtection();
  };
  $("combatCard").addEventListener("click", (e: Event) => {
    const b = (e.target as any).closest("[data-bl]");
    if (!b) return;
    P().blessures = Math.max(0, P().blessures! + +b.dataset.bl);
    sauvegarder();
    $("blOut").textContent = P().blessures;
  });
}

/** Modificateurs d'une arme (atelier) : un ✕ retire le modificateur. */
function modificationsHTML(a: any) {
  const l = (a && a.mods) || [];
  if (!l.length) return "";
  return `<div class="wmods">${l
    .map(
      (m: any) =>
        `<span class="wmod${m.combats != null ? " tmp" : ""}" title="${echapper(texteMod(m))}">⚙ ${echapper(m.nom)} <small>${echapper(texteMod(m))}</small><button class="die" data-wmoddel="${echapper(m.id)}" aria-label="Retirer ${echapper(m.nom)}">✕</button></span>`,
    )
    .join("")}</div>`;
}

/** État de rechargement d'une arme (arbalète…) : prête, ou à recharger (bouton hors combat). */
function rechargeHTML(a: any, w: any) {
  const s = w.rech;
  if (!s || !s.tours) return "";
  const c = chargeDe(a, s.capacite);
  const etat =
    c > 0
      ? `chargée${s.capacite > 1 ? ` ${c}/${s.capacite}` : ""}`
      : `<b class="ko">à recharger</b>${+a.armement ? ` (${+a.armement}/${s.tours})` : ""}`;
  return ` · recharge ${s.tours} tour${s.tours > 1 ? "s" : ""} : ${etat}${c < s.capacite ? ` <button class="die" data-wrecharge title="Hors combat : on a le temps de recharger">⟳ Recharger</button>` : ""}`;
}
