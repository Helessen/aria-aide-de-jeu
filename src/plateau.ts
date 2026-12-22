import type { Combattant } from "./types";
// Plateau de combat : un fond (généré ou importé), un quadrillage de cases de 1,5 m
// et un pion par participant du combat, que l'on déplace à la souris.
import { bestiaire } from "./bestiary";
import {
  METRES_PAR_CASE,
  budgetCases,
  coutDeplacement,
  ecartCases,
  metresEnCases,
  porteeEnMetres,
} from "./regles";
import {
  COMBAT,
  aSonTour,
  peutAgir,
  connue,
  armeCourante,
  iconeEtat,
  infoCombattant,
  noterCombat,
  aAttaque,
  persoParId,
  afficherCombat,
  choisirCibleDe,
} from "./combat";
import { infoEmplacement, armeParNom } from "./equipment";
import { TYPES_FOND, planFixe, urlFond } from "./fonds";
import { PLANS_LIEUX_LISTE } from "./fonds_lieux";
import { PLANS_SIRENE_LISTE } from "./fonds_sirene";
import { choisirImage, imageSure } from "./images";
import { envoyerReseau } from "./net";
import { remettrePings } from "./ping";
import { $, RESEAU, PARTIE, borner, echapper, estMJ, sauvegarder, afficherMessage } from "./state";

export { METRES_PAR_CASE as CASE_M };
const identifiantUnique = () => "fd" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);

/** Catégorie proposée selon le type de fond généré ; les plans importés vont dans « Importés ». */
const CAT_DEFAUT: Record<string, string> = {
  foret: "Forêt",
  route: "Forêt",
  plaine: "Plaine",
  ruelle: "Ville",
  taverne: "Ville",
  grotte: "Souterrain",
  sir_place: "Temple de la sirène",
  sir_place_esc: "Temple de la sirène",
  sir_temple: "Temple de la sirène",
  sir_sanctuaire: "Temple de la sirène",
  sir_sortie: "Temple de la sirène",
  ...Object.fromEntries(PLANS_LIEUX_LISTE.map(([gen, , , cat]) => [gen, cat])),
};
const categorieParDefaut = (f: any) => (f.gen ? CAT_DEFAUT[f.gen] || "Divers" : "Importés");
export const categorieDe = (f: any) => (f.cat || "").trim() || categorieParDefaut(f);
/** Catégories existantes, dans l'ordre alphabétique (« Importés » et « Divers » à la fin). */
function categories(): string[] {
  const fin = ["Importés", "Divers"];
  return [...new Set<string>(PARTIE.plateau.fonds.map(categorieDe))].sort((a, b) =>
    fin.includes(a) !== fin.includes(b)
      ? fin.includes(a)
        ? 1
        : -1
      : a.localeCompare(b, "fr", { numeric: true }),
  );
}
/** Le MJ reçoit une bibliothèque de fonds générés ; les joueurs reçoivent celle du MJ. */
export function assurerPlateau() {
  if (!PARTIE.plateau) {
    if (RESEAU.on && RESEAU.role !== "mj") return;
    let n = 1;
    PARTIE.plateau = {
      cur: "",
      grille: true,
      pos: {},
      fonds: [
        ["foret", "Forêt 1"],
        ["foret", "Forêt 2"],
        ["route", "Route forestière"],
        ["plaine", "Plaine"],
        ["ruelle", "Ville – ruelle"],
        ["taverne", "Taverne"],
        ["grotte", "Grotte"],
      ].map(([gen, nom]) => ({ id: identifiantUnique() + n, nom, gen, seed: n++ * 101, cols: 24, rows: 16 })),
    };
  }
  PARTIE.plateau.pos = PARTIE.plateau.pos || {};
  PARTIE.plateau.fonds = PARTIE.plateau.fonds || [];
  // plans du scénario « Temple de la sirène » (ajoutés une seule fois, même aux anciennes parties)
  if (!PARTIE.plateau.sirene && !(RESEAU.on && RESEAU.role !== "mj")) {
    PARTIE.plateau.sirene = 1;
    PLANS_SIRENE_LISTE.forEach(([gen, nom, seed], i) =>
      PARTIE.plateau.fonds.push({
        id: identifiantUnique() + "s" + i,
        nom,
        gen,
        seed,
        cols: 24,
        rows: 18,
        cat: "Temple de la sirène",
      }),
    );
  }
  // plans du village et du donjon (ajoutés une seule fois, même aux anciennes parties)
  if (!PARTIE.plateau.lieux && !(RESEAU.on && RESEAU.role !== "mj")) {
    PARTIE.plateau.lieux = 1;
    PLANS_LIEUX_LISTE.forEach(([gen, nom, seed, cat], i) =>
      PARTIE.plateau.fonds.push({
        id: identifiantUnique() + "l" + i,
        nom,
        gen,
        seed,
        cols: 24,
        rows: 18,
        cat,
      }),
    );
  }
}
const fondParId = (id: any) => PARTIE.plateau && PARTIE.plateau.fonds.find((f: any) => f.id === id);
export const fondCourant = () => PARTIE.plateau && PARTIE.plateau.cur && fondParId(PARTIE.plateau.cur);
/** Le plateau est actif : les portées des armes s'appliquent. */
export const plateauActif = () => !!fondCourant();

// ---------- tailles, positions, distances ----------
export function tailleDe(r: Combattant): number {
  if (r.src === "best") {
    const b: any = bestiaire().find((x) => x.id === r.ref);
    return borner(+(b && b.taille) || 1, 1, 4);
  }
  return 1;
}
export const estBoss = (r: Combattant) =>
  r.src === "best" && !!((bestiaire().find((x) => x.id === r.ref) || {}) as any).boss;
const positionDe = (r: Combattant) => (PARTIE.plateau && PARTIE.plateau.pos[r.id]) || null;
/** Nombre de cases entre deux participants (1 = au contact, diagonales comprises). */
export function ecartEnCases(a: Combattant, b: Combattant, posB?: { x: number; y: number }): number | null {
  const pa = positionDe(a),
    pb = posB || positionDe(b);
  if (!pa || !pb) return null;
  return ecartCases(pa, tailleDe(a), pb, tailleDe(b));
}
/** Portée de l'arme en main : au contact pour la mêlée, sinon la portée du livre (« Force x 3 m » compris). */
export function porteeDe(r: Combattant): { cases: number; txt: string } {
  const w: any = armeCourante(r);
  if (w && w.kind === "carte") return { cases: Infinity, txt: "" }; // la magie d'Aria : le MJ juge
  // sorts et objets lancés : portée en mètres (0 = sur soi)
  if (w && w.portee != null) {
    const pm = +w.portee || 0;
    if (!pm) return { cases: 0, txt: "sur soi" };
    if (pm <= METRES_PAR_CASE) return { cases: 1, txt: "contact" };
    return { cases: Math.floor(pm / METRES_PAR_CASE), txt: `${pm} m` };
  }
  // nom du catalogue (une arme peut être renommée) ; portée propre d'une arme forgée
  const cat: any = w && armeParNom(w.base || w.n);
  const dist = w && (w.dist || (cat && cat.type === "distance"));
  if (!dist) return { cases: 1, txt: "contact" };
  const p: any = r.src === "pj" && persoParId(r.ref);
  const m = porteeEnMetres((cat && cat.portee) || w.porteeTxt || "", (p && +p.carac?.FOR) || 10);
  return isFinite(m) ? { cases: metresEnCases(m), txt: `${m} m` } : { cases: Infinity, txt: "" };
}
/** L'arme en main tire-t-elle à distance ? */
export function estADistance(r: Combattant) {
  const w: any = armeCourante(r);
  const cat: any = w && armeParNom(w.base || w.n);
  return !!(w && (w.dist || (cat && cat.type === "distance")));
}
/** La cible est-elle à portée ? Sans plateau (ou pion non placé), tout est permis. */
export function aPortee(a: Combattant, t: Combattant): { ok: boolean; m: number | null } {
  if (!plateauActif()) return { ok: true, m: null };
  const g = ecartEnCases(a, t);
  if (g == null) return { ok: true, m: null };
  return { ok: g <= porteeDe(a).cases, m: g * METRES_PAR_CASE };
}

// ---------- déplacements (9 m par round, sprint 18 m sans action) ----------
/** Vitesse en mètres par round : 9 m pour tous, réglable par créature dans le bestiaire. */
export function vitesse(r: Combattant): number {
  if (r.src === "best") {
    const b: any = bestiaire().find((x) => x.id === r.ref);
    return Math.max(0, +(b && b.depl) || 9);
  }
  return Math.max(0, +r.depl || 9);
}
export const limite = () => plateauActif() && PARTIE.plateau.limite !== false;
/** Cases autorisées ce round : normal, sprint (si pas encore d'action), déjà parcourues. */
export function budgetDeplacement(r: Combattant) {
  const used = r.mv && r.mv.round === COMBAT.round ? +r.mv.used || 0 : 0;
  return budgetCases(vitesse(r), used, aAttaque(r));
}
/** Coût d'un déplacement : une diagonale compte pour deux cases (distance « de Manhattan »). */
const cheb = coutDeplacement;
// un compagnon (golem, familier) bouge pendant le tour de son maître
const estSonTourJoueur = (r: Combattant) => aSonTour(r);
/** Zones atteignables (vert : marche, orange : sprint) autour du pion. */
function zonesHTML(r: Combattant) {
  const fd = fondCourant(),
    p = positionDe(r);
  if (!fd || !p || !limite() || !estSonTourJoueur(r)) return "";
  const b = budgetDeplacement(r),
    s = tailleDe(r);
  const marche = Math.max(0, b.norm - b.used);
  // une case par position atteignable (losange, puisque les diagonales coûtent deux cases)
  let out = "";
  for (let y = Math.max(0, p.y - b.reste); y <= Math.min(fd.rows - s, p.y + b.reste); y++)
    for (let x = Math.max(0, p.x - b.reste); x <= Math.min(fd.cols - s, p.x + b.reste); x++) {
      const d = cheb(p, { x, y });
      if (!d || d > b.reste) continue;
      out += `<div class="pzone ${d <= marche ? "marche" : "sprint"}" style="left:${(x / fd.cols) * 100}%;top:${(y / fd.rows) * 100}%;width:${(s / fd.cols) * 100}%;height:${(s / fd.rows) * 100}%"></div>`;
    }
  return out;
}

/** Case libre au contact d'un participant (là où tombe une arme lancée). */
export function caseLibrePres(t: Combattant): { x: number; y: number } | null {
  const fd = fondCourant(),
    p = positionDe(t);
  if (!fd || !p) return null;
  const s = tailleDe(t),
    occ = new Set<string>();
  COMBAT.list.forEach((o) => combattantsVivants(o) && casesDe(o).forEach((c) => occ.add(c)));
  const cand: { x: number; y: number }[] = [];
  for (let y = p.y - 1; y <= p.y + s; y++)
    for (let x = p.x - 1; x <= p.x + s; x++)
      if (x >= 0 && y >= 0 && x < fd.cols && y < fd.rows && !occ.has(`${x},${y}`)) cand.push({ x, y });
  return cand.length ? cand[Math.floor(Math.random() * cand.length)] : { ...p };
}
/** Armes lancées posées sur le plateau. */
function objetsCampagneHTML() {
  const fd = fondCourant();
  if (!fd) return "";
  return PARTIE.persos
    .flatMap((p: any) =>
      (p.armes || [])
        .filter(
          (a: any) =>
            a.auSol && a.auSol.x != null && COMBAT.list.some((r) => r.src === "pj" && r.ref === p.id),
        )
        .map(
          (a: any) =>
            `<div class="pobjet" title="${echapper(infoEmplacement(a) ? infoEmplacement(a).n : "Arme")} de ${echapper(p.nom || "")}" style="left:${(a.auSol.x / fd.cols) * 100}%;top:${(a.auSol.y / fd.rows) * 100}%;width:${100 / fd.cols}%;height:${100 / fd.rows}%;--pc:${echapper(p.couleur || "#888")}">🗡</div>`,
        ),
    )
    .join("");
}

// ---------- placement ----------
const combattantsVivants = (r: Combattant) => {
  const f = infoCombattant(r);
  return f && !r.fui && !(f.pvMax && f.pv! <= 0);
};
function casesDe(r: Combattant, p = positionDe(r)) {
  const s = tailleDe(r),
    out = [];
  if (p) for (let dy = 0; dy < s; dy++) for (let dx = 0; dx < s; dx++) out.push(`${p.x + dx},${p.y + dy}`);
  return out;
}
/** Peut-on poser ce pion ici ? (dans le plateau, sans chevaucher un combattant debout) */
function tient(r: Combattant, x: number, y: number) {
  const fd = fondCourant(),
    s = tailleDe(r);
  if (!fd || x < 0 || y < 0 || x + s > fd.cols || y + s > fd.rows) return false;
  const mine = new Set(casesDe(r, { x, y }));
  return !COMBAT.list.some(
    (o) => o.id !== r.id && combattantsVivants(o) && casesDe(o).some((c) => mine.has(c)),
  );
}
function placementAuto(r: Combattant, force = false) {
  const fd = fondCourant();
  if (!fd || (!force && positionDe(r))) return;
  const ally = infoCombattant(r) && infoCombattant(r)!.ally,
    neutre = infoCombattant(r) && infoCombattant(r)!.neutre,
    s = tailleDe(r);
  // alliés à gauche, adversaires à droite, figurants neutres au milieu
  const milieu = Math.floor(fd.cols / 2);
  const cols = neutre
    ? [...Array(fd.cols).keys()].sort((a, b) => Math.abs(a - milieu) - Math.abs(b - milieu))
    : ally
      ? [...Array(fd.cols).keys()]
      : [...Array(fd.cols).keys()].reverse();
  const mid = Math.floor(fd.rows / 2);
  const rows = [...Array(fd.rows).keys()].sort((a, b) => Math.abs(a - mid) - Math.abs(b - mid));
  delete PARTIE.plateau.pos[r.id];
  if (neutre) {
    // figurants : éparpillés autour du centre, une case sur deux
    const cases: [number, number][] = [];
    for (let x = 0; x < fd.cols; x++) for (let y = 0; y < fd.rows; y++) cases.push([x, y]);
    const d = ([x, y]: [number, number]) =>
      Math.hypot(x - milieu, (y - mid) * 1.3) + (x % 2 || y % 2 ? 100 : 0);
    cases.sort((p, q) => d(p) - d(q));
    for (const [x, y] of cases) if (tient(r, x, y)) return void (PARTIE.plateau.pos[r.id] = { x, y });
  }
  for (const x0 of neutre ? cols : cols.slice(1)) {
    const x = ally || neutre ? x0 : x0 - s + 1;
    for (const y of rows) if (tient(r, x, y)) return void (PARTIE.plateau.pos[r.id] = { x, y });
  }
}

// ---------- affichage ----------
let SEL = ""; // pion sélectionné (affiche sa portée)
const SKULL = `<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#f3eee2" stroke="#1d1416" stroke-width="1.4" d="M12 2.5c-4.7 0-8 3.2-8 7.6 0 2.6 1.2 4.4 3 5.4v2.8c0 .6.4 1 1 1h1.2v1.7h1.6v-1.7h2.4v1.7h1.6v-1.7H16c.6 0 1-.4 1-1v-2.8c1.8-1 3-2.8 3-5.4 0-4.4-3.3-7.6-8-7.6z"/><circle cx="8.8" cy="11" r="2.2" fill="#1d1416"/><circle cx="15.2" cy="11" r="2.2" fill="#1d1416"/><path d="M12 13.4l-1.2 2.2h2.4z" fill="#1d1416"/></svg>`;
const STOP = new Set(["de", "du", "des", "la", "le", "les", "d'", "l'", "et"]);
function sigle(nom: string) {
  const mots = String(nom || "?")
    .replace(/\(.*?\)/g, "")
    .trim()
    .split(/\s+/);
  const num = /^\d+$/.test(mots[mots.length - 1]) ? mots.pop() : "";
  const ini = mots
    .filter((w) => !STOP.has(w.toLowerCase()))
    .slice(0, 2)
    .map((w) => w[0].toUpperCase())
    .join("");
  return { ini, num };
}
const deplacable = (r: Combattant) => peutAgir(r) && (estMJ() || r.src === "pj" || r.src === "comp");

/** Barre de PV au-dessus du pion : alliés pour tous, adversaires pour le MJ seulement. */
function barrePV(r: Combattant, f: any) {
  if (!f.pvMax || r.fui || (!f.ally && !estMJ() && !connue(r))) return "";
  const pct = Math.max(0, Math.min(100, (f.pv / f.pvMax) * 100));
  return `<span class="ppv" title="${f.pv} / ${f.pvMax} PV"><i style="width:${pct}%;background:${pct <= 25 ? "#d33" : pct <= 50 ? "#e0a92a" : "#3fae5a"}"></i></span>`;
}
/** Bandeau du groupe à côté du plateau : PV et états de chaque allié d'un coup d'œil. */
function afficherGroupePlateau() {
  const box: HTMLElement = $("plParty");
  if (!box) return;
  const allies = COMBAT.list.filter((r) => {
    const f = infoCombattant(r);
    return f && f.ally && !r.fui;
  });
  box.hidden = !allies.length || !fondCourant();
  const cur = COMBAT.list[COMBAT.turn];
  box.innerHTML = allies
    .map((r) => {
      const f = infoCombattant(r),
        col = r.src === "pj" ? (persoParId(r.ref) || ({} as any)).couleur : "";
      const pct = f!.pvMax ? Math.max(0, Math.min(100, (f!.pv! / f!.pvMax) * 100)) : 0;
      const out = f!.pvMax && f!.pv! <= 0;
      return `<div class="pmember${cur && cur.id === r.id ? " cur" : ""}${out ? " out" : ""}" style="${col ? `--pc:${echapper(col)}` : ""}" data-pid="${echapper(r.id)}">
        <b>${echapper(f!.nom)}</b><span class="pmpv">${out ? "✝" : `${f!.pv} / ${f!.pvMax}`}</span>
        <span class="pmbar"><i style="width:${pct}%;background:${pct <= 25 ? "#d33" : pct <= 50 ? "#e0a92a" : "#3fae5a"}"></i></span>
        ${(r.etats || []).length ? `<span class="pmetats">${r.etats!.map(iconeEtat).join("")}</span>` : ""}
      </div>`;
    })
    .join("");
}
export function afficherPlateau() {
  queueMicrotask(afficherGroupePlateau);
  const card = $("plCard");
  if (!card) return;
  assurerPlateau();
  const mj = estMJ(),
    pl = PARTIE.plateau;
  if (!pl) return void (card.hidden = true);
  const fd = fondCourant();
  card.hidden = !fd && !mj;
  if (mj) afficherCommandes();
  const board = $("plBoard");
  if (!fd) {
    board.hidden = true;
    $("pboardAide").hidden = true;
    $("pboardHint").hidden = true;
    return;
  }
  board.hidden = false;
  $("pboardAide").hidden = false;
  // pions oubliés : le MJ les place automatiquement ; positions des participants retirés : nettoyées
  if (mj) {
    let ch = false;
    COMBAT.list.forEach((r) => {
      if (infoCombattant(r) && !positionDe(r)) (placementAuto(r), (ch = true));
    });
    Object.keys(pl.pos).forEach((k) => {
      if (!COMBAT.list.some((r) => r.id === k)) (delete pl.pos[k], (ch = true));
    });
    if (ch) sauvegarder();
  }
  const src = fd.img ? imageSure(fd.img) : urlFond(fd.gen, fd.seed, fd.cols, fd.rows);
  board.style.setProperty("--cols", fd.cols);
  board.style.setProperty("--rows", fd.rows);
  board.classList.toggle("grille", pl.grille !== false);
  const cur = COMBAT.list[COMBAT.turn];
  const sel = COMBAT.list.find((r) => r.id === SEL);
  let range = "";
  if (sel && positionDe(sel)) {
    const re = porteeDe(sel),
      p = positionDe(sel),
      s = tailleDe(sel);
    if (isFinite(re.cases)) {
      const x0 = Math.max(0, p.x - re.cases),
        y0 = Math.max(0, p.y - re.cases),
        x1 = Math.min(fd.cols, p.x + s + re.cases),
        y1 = Math.min(fd.rows, p.y + s + re.cases);
      range = `<div class="prange" style="left:${(x0 / fd.cols) * 100}%;top:${(y0 / fd.rows) * 100}%;width:${((x1 - x0) / fd.cols) * 100}%;height:${((y1 - y0) / fd.rows) * 100}%"></div>`;
    }
  }
  const pions = COMBAT.list
    .map((r) => {
      const f = infoCombattant(r),
        p = positionDe(r);
      if (!f || !p || r.fui || (r.cache && !estMJ())) return "";
      const s = tailleDe(r),
        { ini, num } = sigle(f.nom);
      const col = r.src === "pj" || r.src === "comp" ? (persoParId(r.ref) || ({} as any)).couleur : "";
      const cls = [
        "pion",
        r.src === "pj" ? "pj" : r.src === "comp" ? "pj comp" : f.ally ? "al" : f.neutre ? "ne" : "en",
        cur && cur.id === r.id ? "cur" : "",
        f.pvMax && f.pv! <= 0 ? "out" : "",
        deplacable(r) ? "mov" : "",
        estBoss(r) ? "boss" : "",
        r.cache ? "cache" : "",
        SEL === r.id ? "sel" : "",
        sel &&
        sel.id !== r.id &&
        infoCombattant(sel) &&
        infoCombattant(sel)!.ally !== f.ally &&
        !aPortee(sel, r).ok
          ? "far"
          : "",
      ]
        .filter(Boolean)
        .join(" ");
      const img = imageSure(f.img);
      return `<div class="${cls}" data-pid="${echapper(r.id)}" title="${echapper(f.nom)}" style="left:${(p.x / fd.cols) * 100}%;top:${(p.y / fd.rows) * 100}%;width:${(s / fd.cols) * 100}%;height:${(s / fd.rows) * 100}%;${col ? `--pc:${echapper(col)};` : ""}z-index:${cur && cur.id === r.id ? 30 : 20 - s + (estBoss(r) ? 5 : 0)}">
      <div class="pi">${img ? `<img src="${img}" alt="" draggable="false">` : `<span>${echapper(r.src === "pj" ? sigle(f.nom).ini : ini)}</span>`}</div>${num ? `<b class="pnum">${num}</b>` : ""}${estBoss(r) ? `<i class="pboss" title="Boss">${SKULL}</i>` : ""}${barrePV(r, f)}${(r.etats || []).length ? `<span class="petats">${r.etats!.map(iconeEtat).join("")}</span>` : ""}</div>`;
    })
    .join("");
  const zones = sel ? zonesHTML(sel) : "";
  board.innerHTML = `<img class="pfond" src="${src}" alt="" draggable="false"><div class="pgrid"></div>${zones}${range}${objetsCampagneHTML()}${pions}`;
  remettrePings(board); // les pings en cours survivent au réaffichage du plateau
}
function afficherCommandes() {
  const pl = PARTIE.plateau,
    fd = fondCourant();
  // fonds rangés par catégorie (forêt, ville, donjon n°1…)
  const cats = categories();
  $("plFond").innerHTML =
    `<option value="">— Pas de plateau —</option>` +
    cats
      .map(
        (c) =>
          `<optgroup label="${echapper(c)}">${pl.fonds
            .filter((f: any) => categorieDe(f) === c)
            .sort((a: { nom: string }, b: { nom: string }) =>
              a.nom.localeCompare(b.nom, "fr", { numeric: true }),
            )
            .map(
              (f: any) =>
                `<option value="${echapper(f.id)}"${f.id === pl.cur ? " selected" : ""}>${echapper(f.nom)}</option>`,
            )
            .join("")}</optgroup>`,
      )
      .join("");
  $("plCatList").innerHTML = [...new Set([...cats, ...Object.values(CAT_DEFAUT)])]
    .map((c) => `<option value="${echapper(c)}">`)
    .join("");
  $("plGen").innerHTML = Object.entries(TYPES_FOND)
    .map(([k, n]) => `<option value="${k}">${echapper(n)}</option>`)
    .join("");
  $("plEdit").hidden = !fd;
  if (!fd) return;
  const a: any = document.activeElement;
  if (a !== $("plNom")) $("plNom").value = fd.nom;
  if (a !== $("plCat")) $("plCat").value = categorieDe(fd);
  if (a !== $("plCols")) $("plCols").value = fd.cols;
  if (a !== $("plRows")) $("plRows").value = fd.rows;
  const plan = !!(fd.gen && planFixe(fd.gen)); // plan sur mesure : taille et dessin fixes
  $("plVar").hidden = !fd.gen || plan;
  $("plCols").disabled = $("plRows").disabled = plan;
  $("plGrid").checked = pl.grille !== false;
  $("plLim").checked = pl.limite !== false;
}

// ---------- interactions ----------
function caseSousPointeur(e: PointerEvent, board: HTMLElement, grab: { x: number; y: number }) {
  const fd = fondCourant(),
    b = board.getBoundingClientRect();
  return {
    x: Math.floor(((e.clientX - b.left) / b.width) * fd.cols) - grab.x,
    y: Math.floor(((e.clientY - b.top) / b.height) * fd.rows) - grab.y,
  };
}
function deplacerPion(r: Combattant, x: any, y: any, libre = false) {
  if (!libre && estSonTourJoueur(r)) {
    // position du début du tour, gardée pour « Annuler le déplacement »
    const cur = r.mv && r.mv.round === COMBAT.round ? r.mv : null;
    const depart = (cur && cur.depart) || positionDe(r);
    r.mv = {
      round: COMBAT.round,
      used: cur ? +cur.used || 0 : 0,
      ...(depart ? { depart: { ...depart } } : {}),
    };
    if (limite()) {
      const d = cheb(positionDe(r) || { x, y }, { x, y }),
        b = budgetDeplacement(r);
      r.mv.used = b.used + d;
      if (r.mv.used > b.norm && r.sprintRound !== COMBAT.round) {
        r.sprintRound = COMBAT.round;
        if (!RESEAU.on || estMJ()) noterCombat(`${infoCombattant(r)!.nom} sprinte : pas d'action ce round`);
      }
    }
  }
  PARTIE.plateau.pos[r.id] = { x, y };
  if (RESEAU.on && !estMJ()) envoyerReseau({ t: "pion", id: r.id, x, y });
  else sauvegarder();
}
/**
 * Annuler le déplacement : pendant son tour, tant que le personnage n'a pas agi (attaque, sort, objet,
 * esquive). Le pion revient à sa case du début du tour et retrouve tous ses mètres.
 */
export function peutAnnulerDeplacement(r: Combattant): boolean {
  const mv = r.mv;
  if (
    !plateauActif() ||
    !estSonTourJoueur(r) ||
    !peutAgir(r) ||
    !mv ||
    mv.round !== COMBAT.round ||
    !mv.depart
  )
    return false;
  if (aAttaque(r) || r.esqRound === COMBAT.round) return false;
  const p = positionDe(r);
  return !!p && (p.x !== mv.depart.x || p.y !== mv.depart.y);
}
export function annulerDeplacement(r: Combattant) {
  if (!peutAnnulerDeplacement(r)) return;
  if (RESEAU.on && !estMJ()) return envoyerReseau({ t: "pionAnnule", id: r.id });
  PARTIE.plateau.pos[r.id] = { ...r.mv.depart };
  r.mv = { round: COMBAT.round, used: 0, depart: { ...r.mv.depart } };
  if (r.sprintRound === COMBAT.round) delete r.sprintRound;
  noterCombat(`${infoCombattant(r)!.nom} annule son déplacement`);
  sauvegarder();
  afficherCombat();
}
export function init_plateau() {
  assurerPlateau();
  const board = $("plBoard");
  let drag: any = null;
  board.addEventListener("pointerdown", (e: PointerEvent) => {
    const el = (e.target as any).closest(".pion");
    if (!el) {
      if (SEL) ((SEL = ""), afficherPlateau());
      return;
    }
    const r = COMBAT.list.find((x) => x.id === el.dataset.pid);
    if (!r) return;
    const fd = fondCourant(),
      b = board.getBoundingClientRect(),
      p = positionDe(r);
    drag = {
      r,
      el,
      moved: false,
      sx: e.clientX,
      sy: e.clientY,
      // case du pion saisie (utile pour les grands monstres)
      grab: {
        x: Math.floor(((e.clientX - b.left) / b.width) * fd.cols) - p.x,
        y: Math.floor(((e.clientY - b.top) / b.height) * fd.rows) - p.y,
      },
    };
    // déplacement libre : MJ hors du tour de la créature, ou avec Maj (chute, poussée…)
    drag.libre = !limite() || (estMJ() && (e.shiftKey || !estSonTourJoueur(r)));
    if (deplacable(r)) el.setPointerCapture(e.pointerId);
  });
  board.addEventListener("pointermove", (e: PointerEvent) => {
    if (!drag || !deplacable(drag.r)) return;
    if (!drag.moved && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) < 5) return;
    if (!drag.moved) {
      if (!drag.libre && !estSonTourJoueur(drag.r)) {
        afficherMessage("Tu ne peux déplacer ton pion que pendant ton tour");
        drag = null;
        return;
      }
      if (!drag.libre)
        board.insertAdjacentHTML("afterbegin", `<div class="pzones">${zonesHTML(drag.r)}</div>`);
    }
    drag.moved = true;
    const fd = fondCourant(),
      c = caseSousPointeur(e, board, drag.grab),
      s = tailleDe(drag.r);
    const x = borner(c.x, 0, fd.cols - s),
      y = borner(c.y, 0, fd.rows - s);
    drag.el.style.left = (x / fd.cols) * 100 + "%";
    drag.el.style.top = (y / fd.rows) * 100 + "%";
    drag.el.classList.add("drag");
    drag.el.classList.toggle(
      "bad",
      !tient(drag.r, x, y) ||
        (!drag.libre && cheb(positionDe(drag.r), { x, y }) > budgetDeplacement(drag.r).reste),
    );
    drag.to = { x, y };
  });
  const end = () => {
    if (!drag) return;
    const d = drag;
    drag = null;
    if (d.moved && d.to) {
      const b = budgetDeplacement(d.r);
      if (!tient(d.r, d.to.x, d.to.y)) afficherMessage("Case occupée");
      else if (!d.libre && cheb(positionDe(d.r), d.to) > b.reste)
        afficherMessage(
          `Trop loin : encore ${b.reste} case${b.reste > 1 ? "s" : ""} (${String(b.reste * METRES_PAR_CASE).replace(".", ",")} m) ce round`,
        );
      else deplacerPion(d.r, d.to.x, d.to.y, d.libre);
      return afficherCombat();
    }
    // simple clic : sélection, ou choix de la cible du pion sélectionné
    const sel = COMBAT.list.find((x) => x.id === SEL);
    if (
      sel &&
      sel.id !== d.r.id &&
      peutAgir(sel) &&
      infoCombattant(sel)!.ally !== infoCombattant(d.r)!.ally &&
      !(d.r.cache && infoCombattant(sel)!.ally)
    ) {
      if (!aPortee(sel, d.r).ok) afficherMessage(`${infoCombattant(d.r)!.nom} est hors de portée`);
      else {
        choisirCibleDe(sel, d.r.id);
        afficherMessage(`Cible de ${infoCombattant(sel)!.nom} : ${infoCombattant(d.r)!.nom}`);
      }
    } else SEL = SEL === d.r.id ? "" : d.r.id;
    afficherCombat();
  };
  board.addEventListener("pointerup", end);
  board.addEventListener("pointercancel", () => ((drag = null), afficherCombat()));

  // commandes du MJ
  $("plFond").onchange = (e: Event) => {
    PARTIE.plateau.cur = (e.target as HTMLInputElement).value;
    if (PARTIE.plateau.cur) COMBAT.list.forEach((r) => placementAuto(r, true));
    sauvegarder();
    afficherCombat();
  };
  $("pbAdd").onclick = () => {
    const gen = $("plGen").value,
      n = PARTIE.plateau.fonds.filter((f: any) => f.gen === gen).length + 1;
    const f = {
      id: identifiantUnique(),
      nom: `${TYPES_FOND[gen]} ${n}`,
      gen,
      seed: Math.floor(Math.random() * 1e6),
      cols: 24,
      rows: 16,
    };
    PARTIE.plateau.fonds.push(f);
    PARTIE.plateau.cur = f.id;
    COMBAT.list.forEach((r) => placementAuto(r, true));
    sauvegarder();
    afficherCombat();
  };
  $("plImp").onclick = async () => {
    const img = await choisirImage(1800);
    if (!img) return;
    const im = new Image();
    im.onload = () => {
      const cols = 24,
        rows = borner(Math.round((cols * im.height) / im.width), 4, 60);
      const f = {
        id: identifiantUnique(),
        nom: `Plan importé ${PARTIE.plateau.fonds.filter((x: any) => x.img).length + 1}`,
        img,
        cols,
        rows,
      };
      PARTIE.plateau.fonds.push(f);
      PARTIE.plateau.cur = f.id;
      COMBAT.list.forEach((r) => placementAuto(r, true));
      sauvegarder();
      afficherCombat();
      afficherMessage("Plan importé : ajuste le nombre de cases pour caler le quadrillage");
    };
    im.src = img;
  };
  $("plVar").onclick = () => {
    const fd = fondCourant();
    if (fd && fd.gen && !planFixe(fd.gen)) fd.seed = Math.floor(Math.random() * 1e6);
    sauvegarder();
    afficherCombat();
  };
  $("plNom").oninput = (e: Event) => {
    const fd = fondCourant();
    if (fd) fd.nom = (e.target as HTMLInputElement).value;
    sauvegarder();
  };
  $("plNom").onchange = () => afficherCommandes();
  $("plCat").onchange = (e: Event) => {
    const fd = fondCourant();
    if (!fd) return;
    fd.cat = (e.target as HTMLInputElement).value.trim() || categorieParDefaut(fd);
    sauvegarder();
    afficherCommandes();
  };
  const dim = (k: string) => (e: Event) => {
    const fd = fondCourant();
    if (!fd) return;
    fd[k] = borner(+(e.target as HTMLInputElement).value || 0, 4, 60);
    COMBAT.list.forEach((r) => {
      const p = positionDe(r);
      if (p && !tient(r, p.x, p.y)) placementAuto(r, true);
    });
    sauvegarder();
    afficherCombat();
  };
  $("plCols").onchange = dim("cols");
  $("plRows").onchange = dim("rows");
  $("plLim").onchange = (e: Event) => {
    PARTIE.plateau.limite = (e.target as HTMLInputElement).checked;
    sauvegarder();
    afficherCombat();
  };
  $("plGrid").onchange = (e: Event) => {
    PARTIE.plateau.grille = (e.target as HTMLInputElement).checked;
    sauvegarder();
    afficherCombat();
  };
  $("plAuto").onclick = () => {
    Object.keys(PARTIE.plateau.pos).forEach((k) => delete PARTIE.plateau.pos[k]);
    COMBAT.list.forEach((r) => placementAuto(r, true));
    sauvegarder();
    afficherCombat();
  };
  $("plDel").onclick = () => {
    const fd = fondCourant();
    if (!fd) return;
    const b: HTMLElement = $("plDel");
    if (!b.dataset.arm) {
      b.dataset.arm = "1";
      b.textContent = "Confirmer la suppression";
      setTimeout(() => {
        delete b.dataset.arm;
        b.textContent = "Supprimer ce fond";
      }, 3000);
      return;
    }
    delete b.dataset.arm;
    b.textContent = "Supprimer ce fond";
    PARTIE.plateau.fonds = PARTIE.plateau.fonds.filter((f: any) => f !== fd);
    PARTIE.plateau.cur = "";
    sauvegarder();
    afficherCombat();
  };
}
