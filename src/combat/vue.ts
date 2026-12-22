import { CAMPS } from "../pnj";
import type { Combattant } from "../types";
// Combat : VUE. Fabrique le HTML du combat (tableau des participants, cibles, défense,
// jet d'opposition, annonce de l'initiative) à partir du modèle. Ne modifie pas l'état.
import { bestiaire } from "../bestiary";
import {
  chargeDe,
  compagnonEffectif,
  compareInitiative,
  etatPV,
  optionsDefense,
  peutTirer,
  rechargerTout,
  rechargerUnTour,
  specRecharge,
  tirer,
  pouvoirUtilisable,
  protectionPercee,
  usagesRestants,
  modificateursActifs,
} from "../regles";
import { compDuPouvoir, depenser, pouvoirsDe, scorePouvoir } from "../pouvoirs";
import { lancerD100, forcerSecret } from "../dice";
import {
  EMPLACEMENTS,
  afficherInventaire,
  bouclierEnMain,
  armeParNom,
  competenceAttaque,
  degatsCritiques,
  texteEchecCritique,
  protectionTotaleDe,
  afficherDegats,
  montrerDegats,
  infoEmplacement,
} from "../equipment";
import { nomMunition, munitionDe, recupererMunitions, utiliserMunition } from "../fluid";
import { afficherTout, afficherChamps, afficherPV } from "../sheet";
import { $, RESEAU, P, PARTIE, borner, echapper, estMJ, sauvegarder, afficherMessage } from "../state";
import { envoyerReseau } from "../net";
import { avatarDe } from "../images";
import { scoreOf } from "../sheet";
import { evenements } from "../bus";
import {
  CASE_M,
  annulerDeplacement,
  plateauActif,
  caseLibrePres,
  ecartEnCases,
  aPortee,
  estBoss,
  estADistance,
  peutAnnulerDeplacement,
  porteeDe,
  afficherPlateau,
  tailleDe,
} from "../plateau";
import { magieRestante, modificateurVarna } from "../magic";
import { estMageACartes, ouvrirCartes } from "../cartes";
import { bilan } from "../fin";
import { bruitagesCombat } from "../bruitages";
import {
  ETATS,
  COMBAT,
  aRecharger,
  aSonTour,
  armesAuSol,
  peutAgir,
  peutSeDefendre,
  choixDe,
  connue,
  armeCourante,
  optionsDefenseDe,
  esquiveDe,
  iconeEtat,
  libelleEtat,
  etatDe,
  etatRecharge,
  infoCombattant,
  groupesCombat,
  aAttaque,
  persoParId,
  joueurEnLigne,
  atteignables,
  reflexesDe,
  defenseEnvoyee,
  ciblesDe,
  armesDe,
} from "./modele";

/** Une attaque par round : mémorisée dans le combat (MJ) et localement (joueur en attente de validation). */
/** Bouton « Recharger » : à son tour, avant d'agir, si l'arme n'est pas pleine. */
export function boutonRecharge(r: Combattant, i: number) {
  const e = etatRecharge(r);
  if (!e || i !== COMBAT.turn || !peutAgir(r)) return "";
  const c = chargeDe(e.etat, e.spec.capacite);
  if (c >= e.spec.capacite) return "";
  const fait = +e.etat.armement || 0;
  const attr = aAttaque(r)
    ? ` disabled title="Action déjà faite ce round"`
    : ` title="Prend l'action du tour"`;
  return `<button class="${c ? "alt" : "main"}" data-frech${attr}>⟳ Recharger${e.spec.tours > 1 ? ` (${fait}/${e.spec.tours})` : ""}</button>`;
}
export function choixArmeSelect(r: Combattant) {
  const l = armesDe(r);
  if (l.length < 2) return "";
  const k = l[choixDe(r).w] ? choixDe(r).w : 0;
  return `<select class="ftarget" data-fweap aria-label="Arme de ${echapper(infoCombattant(r)!.nom)}">${l
    .map(
      (w, i) =>
        `<option value="${i}"${i === k ? " selected" : ""}>${echapper(w.n)}${w.dist && w.kind !== "jet" ? " (distance)" : ""}</option>`,
    )
    .join("")}</select>`;
}
/** Identification par Connaissance de la nature : le personnage dont c'est le tour peut tenter. */
export function boutonIdentifier(r: Combattant, f: NonNullable<ReturnType<typeof infoCombattant>>) {
  if (f.ally || r.src !== "best" || connue(r) || r.fui) return "";
  const cur = COMBAT.list[COMBAT.turn];
  if (!cur || cur.src !== "pj" || !peutAgir(cur)) return "";
  const p = persoParId(cur.ref),
    c = p && p.comps.find((x) => x.nom === "Connaissance de la nature");
  if (!c || choixDe(cur)[`id_${r.ref}`] === COMBAT.round) return "";
  return `<button class="ident" data-fident title="${echapper(infoCombattant(cur)!.nom)} tente d'identifier cette créature (ne compte pas comme action)">🔍 Identifier (${borner(scoreOf(c, p), 0, 100)} %)</button>`;
}
/** Scores utilisables en opposition pour un participant. */
export function choixOpposition(r: Combattant) {
  const f = infoCombattant(r);
  if (!f) return [];
  if (r.src === "pj") {
    const p = persoParId(r.ref);
    return [...p!.comps, ...p!.specs.filter((c) => !c.capa)].map((c) => ({
      n: c.nom,
      v: borner(scoreOf(c, p), 0, 100),
      c,
      p,
    }));
  }
  return [
    ...(f.att != null ? [{ n: "Attaque", v: +f.att }] : []),
    { n: "Réflexes", v: reflexesDe(r) },
    { n: "Esquiver", v: esquiveDe(r) },
  ];
}
export function afficherOpposition() {
  const box: HTMLElement = $("cOppo");
  if (!box) return;
  const opt = COMBAT.list
    .map((r) => {
      const f = infoCombattant(r);
      return f ? `<option value="${echapper(r.id)}">${echapper(f.nom)}</option>` : "";
    })
    .join("");
  for (const k of ["A", "B"]) {
    const sel = $("op" + k),
      cur = sel.value;
    sel.innerHTML = opt;
    if ([...sel.options].some((o: any) => o.value === cur)) sel.value = cur;
    else if (k === "B" && sel.options.length > 1) sel.selectedIndex = 1;
    remplirOpposition(k);
  }
}
export let derniereAnnonceInitiative = 0;
export function annoncerInitiative() {
  const s = COMBAT.initShow;
  if (!s || !s.order) return;
  derniereAnnonceInitiative = s.t;
  const mj = estMJ();
  $("initList").innerHTML = s.order
    .map((o, i: number) => {
      const r = COMBAT.list.find((x) => x.id === o.id);
      const f = r && infoCombattant(r);
      return `<li class="${o.ally ? "al" : o.neutre ? "ne" : "en"}" style="animation-delay:${i * 0.35}s"><span class="rk">${i + 1}</span>${avatarDe(f && f.img, o.nom, "av")}<b>${echapper(o.nom)}</b><span class="iv" data-v="${o.v}">?</span>${mj ? `<small>Réflexes ${o.refl} %</small>` : ""}</li>`;
    })
    .join("");
  $("initOv").hidden = false;
  // petit défilement des dés avant d'afficher le résultat
  $("initList")
    .querySelectorAll(".iv")
    .forEach((el: any, i: number) => {
      const fin = +el.dataset.v;
      const start = performance.now() + i * 350;
      const tick = (t: number) => {
        if (t < start) return requestAnimationFrame(tick);
        const k = (t - start) / 650;
        if (k >= 1) {
          el.textContent = fin;
          el.classList.add("done");
          return;
        }
        el.textContent = 1 + Math.floor(Math.random() * 100);
        requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
}
export function etatsHTML(r: Combattant, mj: boolean) {
  const l = r.etats || [];
  return `<div class="fetats">${l
    .map(
      (k) =>
        `<button class="etat" ${mj ? `data-fetatdel="${k}" title="Retirer l'état"` : "disabled"}>${iconeEtat(k)} ${echapper(libelleEtat(k))}${mj ? " ✕" : ""}</button>`,
    )
    .join("")}${
    mj
      ? `<select class="fetatadd" data-fetat aria-label="Ajouter un état"><option value="">+ État…</option>${ETATS.filter(
          ([k]) => !l.includes(k),
        )
          .map(([k, i, n]) => `<option value="${k}">${i} ${n}</option>`)
          .join("")}</select>`
      : ""
  }</div>`;
}
export function afficherGroupes() {
  const sel = $("cGroupe") as HTMLSelectElement;
  if (!sel) return;
  const g = PARTIE.regles.groupe || "",
    l = groupesCombat();
  if (g && !l.includes(g)) l.push(g);
  sel.innerHTML = `<option value="">Tous les groupes</option>${l.map((x) => `<option${x === g ? " selected" : ""}>${echapper(x)}</option>`).join("")}`;
  sel.hidden = !l.length;
  $("cAddPJ").textContent = g ? `+ Personnages de « ${g} »` : "+ Tous les personnages";
}
export function afficherCombat() {
  queueMicrotask(afficherOpposition);
  queueMicrotask(afficherGroupes);
  queueMicrotask(() => (($("cJetsVis") as HTMLInputElement).checked = !!PARTIE.regles.jetsCreatures));
  queueMicrotask(() => bruitagesCombat(COMBAT.log || []));
  // tous les adversaires vaincus ou en fuite : le bouton « Fin du combat » s'illumine
  queueMicrotask(() => $("cReset").classList.toggle("pulse", estMJ() && bilan().gagne));
  queueMicrotask(afficherPlateau);
  const mj = estMJ();
  $("cRound").textContent = COMBAT.round;
  if (COMBAT.turn >= COMBAT.list.length) COMBAT.turn = 0;
  const bsel = $("cBestSel") as HTMLSelectElement,
    keep = bsel.value;
  bsel.innerHTML = bestiaire()
    .map((b) => `<option value="${echapper(b.id)}">${echapper(b.nom)}</option>`)
    .join("");
  if (keep && bestiaire().some((b) => b.id === keep)) bsel.value = keep;
  $("cRows").innerHTML = COMBAT.list.length
    ? COMBAT.list
        .map((r, i) => {
          const f = infoCombattant(r);
          // unité dissimulée : invisible en mode joueur, même sur l'écran du MJ
          if (!f || (r.cache && !mj)) return "";
          const show = mj || f.ally || connue(r);
          const pct = f.pvMax ? borner((f.pv! / f.pvMax) * 100, 0, 100) : 0;
          const col = r.src === "pj" ? (persoParId(r.ref) || ({} as any)).couleur : "";
          return `<tr data-fid="${echapper(r.id)}" class="${i === COMBAT.turn ? "cur" : ""}${f.pv! <= 0 && f.pvMax ? " out" : ""}${r.fui ? " fled" : ""}${r.cache ? " hid" : ""}${col ? " pcol" : ""}${COMBAT.def && COMBAT.def.target === r.id ? " defr" : ""}"${col ? ` style="--pc:${echapper(col)}"` : ""}>
   <td class="ini"><input type="number" data-ff="init" value="${echapper(r.init)}" aria-label="Initiative"${mj ? "" : " disabled"}><span class="mv mj-only"><button class="die" data-fmv="-1" aria-label="Monter">▲</button><button class="die" data-fmv="1" aria-label="Descendre">▼</button></span></td>
   <td>${i === COMBAT.turn ? `<div class="aton">▶ À son tour</div>` : ""}${avatarDe(f.img, f.nom, "av sm")}<b>${echapper(f.nom)}</b> <span class="ftag ${f.ally ? "al" : f.neutre ? "ne" : "en"}">${echapper(f.tag)}</span>${estBoss(r) ? ` <span class="ftag boss">☠ Boss</span>` : ""}${f.tag === "PJ" && f.pvMax && f.pv! <= 0 ? (r.src === "pj" && persoParId(r.ref)?.mort ? ` <span class="ftag mort">✝ mort</span>` : ` <span class="ftag mort">à terre</span>`) : ""}${r.fui ? ` <span class="ftag fui">en fuite</span>` : ""}${r.cache ? ` <span class="ftag cache">dissimulé</span>` : ""}${r.src === "best" && connue(r) && !f.ally ? ` <span class="ftag connue" title="Connue des joueurs">📖</span>` : ""}${boutonIdentifier(r, f)}${etatsHTML(r, mj)}${(r.src === "libre" || r.src === "pnj") && mj ? `<div class="free${r.src === "pnj" ? " pnj" : ""}"><input data-ff="nom" value="${echapper(r.nom)}" aria-label="Nom">${r.src === "pnj" ? `<select data-ff="camp" aria-label="Camp">${CAMPS.map(([k, n]) => `<option value="${k}"${r.camp === k ? " selected" : ""}>${n}</option>`).join("")}</select>` : ""}<input type="number" data-ff="att" value="${echapper(r.att)}" aria-label="Attaque %" placeholder="att %"><input data-ff="deg" value="${echapper(r.deg)}" aria-label="Dégâts" placeholder="1d6"><input type="number" data-ff="prot" value="${echapper(r.prot)}" aria-label="Protection" placeholder="prot"></div>` : ""}</td>
   <td class="pvc">${show ? `<div class="pvl"><input type="number" data-ff="pv" value="${f.pv}" aria-label="PV"${peutAgir(r) ? "" : " disabled"}> / ${r.src === "pj" || r.src === "comp" ? f.pvMax : `<input type="number" data-ff="pvMax" value="${f.pvMax}" aria-label="PV max"${mj ? "" : " disabled"}>`}</div><div class="bar"><i style="width:${pct}%;background:${pct <= 25 ? "var(--ko)" : pct <= 50 ? "var(--gold)" : "var(--ok)"}"></i></div>` : `<b>${etatDe(f)}</b>`}</td>
   <td class="num">${show ? f.prot : "?"}</td>
   <td class="actc">${
     f.att != null && peutAgir(r)
       ? `<button class="${aSonTour(r) ? "main" : "alt"}" data-fatt${
           !aSonTour(r)
             ? ` disabled title="Ce n'est pas son tour"`
             : r.src === "comp" && f.pvMax && f.pv! <= 0
               ? ` disabled title="Hors de combat"`
               : r.sprintRound === COMBAT.round
                 ? ` disabled title="A sprinté ce round : pas d'action"`
                 : aAttaque(r)
                   ? ` disabled title="A déjà attaqué ce round"`
                   : r.esqRound === COMBAT.round
                     ? ` disabled title="A esquivé ce round : ne peut plus attaquer"`
                     : COMBAT.def
                       ? ` disabled title="Une défense est en cours"`
                       : aRecharger(r)
                         ? ` disabled title="${echapper(f.arme || "L'arme")} doit être rechargée"`
                         : plateauActif() && !atteignables(r).length
                           ? ` disabled title="Aucun ennemi à portée de ${echapper(f.arme || "l'arme")}"`
                           : ""
         }>${verbe(r)}</button>${boutonRecharge(r, i)}${r.esqRound === COMBAT.round ? `<div class="sub" style="font-size:12px">A esquivé ce round</div>` : ""}${r.sprintRound === COMBAT.round ? `<div class="sub" style="font-size:12px">A sprinté ce round</div>` : ""}${armesAuSol(r)}${choixArmeSelect(r)}<div class="sub" style="font-size:13px">${
           (armeCourante(r) || ({} as any)).kind === "carte"
             ? `Magie d'Aria · ${echapper((armeCourante(r) as any).label)} restantes`
             : `${echapper(f.arme || "")} ${f.att} % · ${echapper(f.deg || "")}${aRecharger(r) ? ` · <b class="ko">à recharger</b>` : ""}`
         }${
           plateauActif()
             ? ` · ${(() => {
                 const t = porteeDe(r).txt;
                 return t === "contact" ? "au contact" : t ? "portée " + t : "portée libre";
               })()}`
             : ""
         }</div>${choixCible(r)}`
       : ""
   }${aSonTour(r) && peutAnnulerDeplacement(r) ? `<button class="undo" data-fundo title="Revenir à la case du début du tour (avant toute action)">Annuler le déplacement</button>` : ""}${i === COMBAT.turn && peutAgir(r) ? `<button class="pass${aAttaque(r) ? " main" : ""}" data-fpass title="${aAttaque(r) ? "Fin de son tour" : "Ne rien faire ce tour (trop loin, attendre…)"}">${aAttaque(r) ? "Terminer son tour" : "Passer son tour"}</button>` : ""}</td>
   <td class="dmgc mj-only"><div class="dmgw"><input type="number" min="0" data-fdmg placeholder="Points" aria-label="Points" title="Points de dégâts ou de soins"><button data-fhit title="Retire ces points de PV (moins la protection si la case est cochée)">Infliger</button><button data-fheal title="Rend ces points de PV">Soigner</button></div></td>
   <td class="etc"><input data-ff="etat" value="${echapper(r.etat || "")}"${mj ? "" : " disabled"} placeholder="à terre, empoisonné…" aria-label="État"></td>
   <td class="mj-only mjc"><div class="mjw">${r.src !== "pj" && r.src !== "comp" ? `<button class="fuir" data-fcache title="${r.cache ? "Révéler aux joueurs" : "Dissimuler l'unité aux joueurs (embuscade)"}">${r.cache ? "Révéler" : "Dissimuler l'unité"}</button>` : ""}${r.src !== "pj" && r.src !== "comp" && !(f.pvMax && f.pv! <= 0) ? `<button class="fuir" data-ffuite title="${r.fui ? "Revient au combat" : "Prend la fuite : quitte le combat et le plateau"}">${r.fui ? "Revient" : "Fuite"}</button>` : ""}<button class="die" data-fdel aria-label="Retirer du combat" title="Retirer du combat">✕</button></div></td></tr>`;
        })
        .join("")
    : `<tr><td colspan="8" class="sub">Aucun participant. ${mj ? "Ajoute les personnages et des adversaires du bestiaire." : "Le MJ prépare le combat."}</td></tr>`;
  $("cLog").innerHTML =
    COMBAT.log.map((t) => `<li>${echapper(t)}</li>`).join("") || `<li class="sub">Rien pour l'instant.</li>`;
  const cur = COMBAT.list[COMBAT.turn];
  $("cTurn").textContent = cur && infoCombattant(cur) ? `Au tour de : ${infoCombattant(cur)!.nom}` : "";
  // tour d'un joueur en réseau
  const myTurn = joueurEnLigne() && cur && cur.src === "pj" && peutAgir(cur);
  $("cEndTurn").hidden = !myTurn;
  $("cMine").textContent = myTurn ? "C'est ton tour !" : "";
  afficherEnAttente();
  afficherDefense();
}

/** Verbe du bouton d'action selon l'arme, le sort ou l'objet en main. */
export function verbe(r: Combattant) {
  const w: any = armeCourante(r) || {};
  return w.kind === "carte"
    ? "Utiliser la magie"
    : w.kind === "soigner"
      ? "Soigner"
      : w.effet === "soin"
        ? "Soigner"
        : w.effet === "protection"
          ? "Protéger"
          : w.kind === "sort"
            ? "Lancer le sort"
            : w.kind === "lancer"
              ? "Lancer"
              : "Attaquer";
}
export function choixCible(r: Combattant) {
  const foes = ciblesDe(r);
  if (!foes.length) return `<div class="sub" style="font-size:12px">Aucune cible</div>`;
  const ok = atteignables(r);
  const cur = ok.some((x) => x.id === choixDe(r).cible) ? choixDe(r).cible : ok.length ? ok[0].id : "";
  return `<select class="ftarget" data-ftarget aria-label="Cible de ${echapper(infoCombattant(r)!.nom)}">${foes
    .map((x) => {
      const re = aPortee(r, x);
      return `<option value="${echapper(x.id)}"${x.id === cur ? " selected" : ""}${re.ok ? "" : " disabled"}>Cible : ${echapper(infoCombattant(x)!.nom)}${re.ok ? "" : ` — hors de portée (${String(re.m).replace(".", ",")} m)`}</option>`;
    })
    .join(
      "",
    )}${ok.length ? "" : `<option value="" selected disabled>Aucun ennemi à portée</option>`}</select>`;
}
export function afficherEnAttente() {
  const box: HTMLElement = $("cPending");
  const list = RESEAU.on
    ? (PARTIE.actions || []).filter((a) => !["defense", "magie", "identifier"].includes(a.kind))
    : [];
  box.hidden = !list.length;
  if (!list.length) return (box.innerHTML = "");
  box.innerHTML =
    `<b>${estMJ() ? "Actions des joueurs à valider" : "En attente de validation par le MJ"}</b>` +
    list
      .map(
        (a) =>
          `<div class="pa"><span>${echapper(a.who)} · ${echapper(a.text)}</span>${estMJ() ? `<span class="row" style="margin:0"><button class="main" data-aok="${echapper(a.id)}">Valider</button><button data-ano="${echapper(a.id)}">Refuser</button></span>` : ""}</div>`,
      )
      .join("");
}
export function afficherDefense() {
  const box: HTMLElement = $("cDef"),
    d = COMBAT.def;
  const a = d && COMBAT.list.find((x) => x.id === d.from),
    t = d && COMBAT.list.find((x) => x.id === d.target);
  if (!d || !a || !t || !infoCombattant(t)) return ((box.hidden = true), (box.innerHTML = ""));
  box.hidden = false;
  const nt = infoCombattant(t)!.nom,
    o = optionsDefenseDe(a, t);
  const mine = peutSeDefendre(t) && defenseEnvoyee !== d.id;
  const p = t.src === "pj" && persoParId(t.ref);
  const absent = estMJ() && RESEAU.on && p && p.owner && p.owner !== RESEAU.cid;
  const btn = (k: string, lab: string, x: { ok: boolean; why?: string; score: number } | null) =>
    `<button class="${k === "encaisser" ? "" : "main"}" data-fdef="${k}"${x && !x.ok ? ` disabled title="${echapper(x.why)}"` : ""}>${lab}${x ? ` ${x.score} %` : ""}${x && !x.ok ? ` <small>(${echapper(x.why)})</small>` : ""}</button>`;
  box.innerHTML = `<b>⚔ ${echapper(infoCombattant(a)!.nom)} touche ${echapper(nt)}</b> : ${d.dmg} dégâts${d.dmg2 ? ` + ${d.dmg2} sans armure` : ""}${+d.perce ? ` (ignore ${+d.perce} pt d'armure)` : ""} si la défense échoue.
   ${
     mine
       ? `<div class="row" style="margin:6px 0 0">${btn("parade", "Parer", o.par)}${btn("esquive", "Esquiver", o.esq)}${btn("encaisser", "Encaisser", null)}</div>
          <p class="sub" style="margin:4px 0 0">Parer : Combat rapproché, une fois par round, permet d'attaquer quand même${o.esq.dist ? " ; contre un projectile, seulement avec un bouclier" : ""}. Esquiver : on renonce à attaquer ce round${o.esq.dist ? " (−20 % contre une attaque à distance)" : ""}.${absent ? ` ${echapper(nt)} peut aussi répondre depuis son écran.` : ""}</p>`
       : `<p class="sub" style="margin:4px 0 0">${defenseEnvoyee === d.id ? "Défense envoyée au MJ…" : `${echapper(nt)} choisit sa défense…`}</p>`
   }`;
}
export function remplirOpposition(k: string) {
  const r = COMBAT.list.find((x) => x.id === $("op" + k).value);
  const sel = $("op" + k + "c"),
    cur = sel.value;
  sel.innerHTML = r
    ? choixOpposition(r)
        .map((c) => `<option>${echapper(c.n)}</option>`)
        .join("")
    : "";
  if ([...sel.options].some((o: any) => o.value === cur)) sel.value = cur;
}
