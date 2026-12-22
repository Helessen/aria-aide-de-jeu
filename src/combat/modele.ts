import type { Compagnon } from "../types";
import type { ModArme } from "../regles";
import type { Perso } from "../types";
import type { Combattant } from "../types";
// Combat : MODÈLE. État du combat (F) et règles qui en découlent : qui agit, armes, cibles,
// dégâts, armes au sol, défenses possibles. Aucun accès à l'écran ici : pas de HTML, pas de clic.
import type { EtatCombat } from "../types";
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
import { estCiblePossible, estSonTour } from "./calculs";

export let COMBAT: EtatCombat;
/** Relie le modèle à l'état du combat de la partie (S.combat). */
export function lierCombat(c: EtatCombat) {
  COMBAT = c;
}
export const persoParId = (id: string | undefined) => PARTIE.persos.find((p) => p.id === id);
/** Compagnon (golem, familier) d'une ligne du combat : son maître et sa fiche. */
export function competenceDe(r: Combattant): { p: any; c: any } | null {
  if (!r || r.src !== "comp") return null;
  const p: any = persoParId(r.ref);
  const c = p && (p.compagnons || []).find((x: Compagnon | ModArme) => x.id === r.cid);
  return c ? { p, c } : null;
}
/** Ligne du maître d'un compagnon. */
export const maitreDe = (r: Combattant | null | undefined) =>
  r && r.src === "comp" ? COMBAT.list.find((x) => x.src === "pj" && x.ref === r.ref) : null;
/** Compagnons au combat d'un personnage. */
export const compagnonsDe = (r: Combattant | null | undefined) =>
  r && r.src === "pj" ? COMBAT.list.filter((x) => x.src === "comp" && x.ref === r.ref) : [];
/** À son tour : le sien, ou celui de son maître pour un compagnon (qui agit à la place du maître). */
export function aSonTour(r: Combattant): boolean {
  return estSonTour(COMBAT.list[COMBAT.turn], r);
}
/** Compagnons rangés juste après leur maître (ils n'ont pas de tour à eux). */
export function rangerCompagnons() {
  const comps = COMBAT.list.filter((x) => x.src === "comp");
  if (!comps.length) return;
  const cur = COMBAT.list[COMBAT.turn];
  const out: any[] = [];
  COMBAT.list
    .filter((x) => x.src !== "comp")
    .forEach((r) => {
      out.push(r);
      if (r.src === "pj") comps.filter((c) => c.ref === r.ref).forEach((c) => out.push(c));
    });
  comps.filter((c) => !out.includes(c)).forEach((c) => out.push(c));
  COMBAT.list = out;
  const k = cur ? COMBAT.list.indexOf(cur) : 0;
  COMBAT.turn = k < 0 ? 0 : k;
}
/** Choix locaux de chaque poste (arme en main, cible) : survivent aux mises à jour du réseau. */
export const CHOIX_TOUR: Record<string, any> = {};
export const choixDe = (r: Combattant) => (CHOIX_TOUR[r.id] = CHOIX_TOUR[r.id] || {});
export const choisirCibleDe = (r: Combattant, id: any) => (choixDe(r).cible = id);
/** Arme à recharger en main (arbalète…) : l'objet qui garde son état, et ses tours / tirs. */
export function etatRecharge(
  r: Combattant,
  cw: any = armeCourante(r),
): { etat: any; spec: { tours: number; capacite: number } } | null {
  if (!cw || !cw.rech || !cw.rech.tours || cw.kind) return null;
  if (r.src === "pj") {
    const p = persoParId(r.ref);
    const a = p && cw.slot != null ? p.armes![cw.slot] : null;
    return a ? { etat: a, spec: cw.rech } : null;
  }
  r.rech = r.rech || {};
  const k = String(cw.idx ?? 0);
  r.rech[k] = r.rech[k] || {};
  return { etat: r.rech[k], spec: cw.rech };
}
export const aRecharger = (r: Combattant) => {
  const e = etatRecharge(r);
  return !!e && !peutTirer(e.etat, e.spec);
};
export const aAgi = (r: Combattant | null | undefined): boolean =>
  !!r && (r.attRound === COMBAT.round || choixDe(r).att === `${COMBAT.round}`);
/** Une seule action par tour, pour le personnage et ses compagnons ensemble (le golem agit à sa place). */
export const aAttaque = (r: Combattant | null | undefined) =>
  aAgi(r) || aAgi(maitreDe(r!)) || compagnonsDe(r!).some(aAgi);
/** Armes utilisables : les deux emplacements d'un PJ (sans le bouclier), l'arme et l'arme secondaire d'une créature. */
export function armesDe(r: Combattant): any[] {
  if (r.src === "pj") {
    const p = persoParId(r.ref);
    if (!p) return [];
    assurerEquipementDe(p);
    const l: any[] = [];
    p.armes!.forEach((a: any, i) => {
      const w = infoEmplacement(a);
      if (!w || w.bouclier || a.auSol) return; // une arme lancée reste au sol jusqu'à ce qu'on la ramasse
      l.push({
        n: w.n,
        d: w.d,
        att: competenceAttaque(w, p).score,
        slot: i,
        label: EMPLACEMENTS[i],
        dist: w.type === "distance",
        // atelier : nom du catalogue (portée), portée d'une arme forgée, armure ignorée
        base: w.base,
        porteeTxt: w.portee || "",
        perce: w.perce || 0,
        rech: w.rech,
      });
      // arme de corps à corps qui se lance (harpon, lance, hachette, poignard…) : portée du catalogue
      const m = String(w.portee || "").match(/(\d+)\s*m/);
      if (w.type !== "distance" && m && !/fouet/i.test(w.n))
        l.push({
          n: `${w.n} (lancer, ${m[1]} m)`,
          d: w.d,
          att: competenceAttaque({ type: "distance", attBonus: w.attBonus }, p).score,
          perce: w.perce || 0,
          slot: i,
          kind: "jet",
          portee: +m[1],
          dist: true,
          label: EMPLACEMENTS[i],
        });
    });
    // toujours possible : se battre à mains nues (bagarre de taverne)
    l.push({
      n: "Mains nues",
      d: "1d3",
      att: competenceAttaque({ type: "mêlée" }, p).score,
      label: "Mains nues",
      kind: "mains",
    });
    // sorts de combat (Varna) encore disponibles aujourd'hui
    const m: any = (p as any).magie || {};
    (p.specs || [])
      .filter((c: any) => c.sort && c.combat && c.combat.on && !(m.epuises || []).includes(c.id))
      .forEach((c: any) =>
        l.push({
          n: `Sort : ${c.nom}`,
          d: c.combat.d || "1d6",
          att: borner(scoreOf(c, p) + modificateurVarna(m), 0, 100),
          kind: "sort",
          sid: c.id,
          effet: c.combat.type || "offensif",
          portee: Math.max(0, +c.combat.portee || 0),
          dist: (+c.combat.portee || 0) > CASE_M,
        }),
      );
    // pouvoirs libres (création libre) encore disponibles aujourd'hui
    pouvoirsDe(p)
      .filter(pouvoirUtilisable)
      .forEach((pw) => {
        const reste = usagesRestants(pw);
        l.push({
          n: `Pouvoir : ${pw.nom}${isFinite(reste) ? ` (${reste}/${+pw.usages!})` : ""}`,
          d: pw.effet === "effet" ? "0" : pw.d || "1d6",
          att: scorePouvoir(p, pw),
          kind: "pouvoir",
          pid: pw.id,
          effet: pw.effet === "protection" ? "protection" : pw.effet,
          portee: Math.max(0, +pw.portee! || 0) || CASE_M,
          dist: (+pw.portee! || 0) > CASE_M,
        });
      });
    // compétence Soigner : 1d6 PV au contact (échec : le blessé peut perdre 1d3 PV)
    const soi = p.comps.find((c) => c.nom === "Soigner");
    if (soi)
      l.push({
        n: "Soigner un blessé",
        d: "1d6",
        att: borner(scoreOf(soi, p), 0, 100),
        kind: "soigner",
        effet: "soin",
        portee: CASE_M,
      });
    // magie d'Aria (cartes)
    if (estMageACartes(p) && magieRestante(p) > 0)
      l.push({ n: "Magie (cartes)", d: "", att: 100, kind: "carte", label: `${magieRestante(p)} cartes` });
    // objets à lancer (Combat à distance, portée Force × 2 m)
    const lan = competenceAttaque({ type: "distance" }, p).score;
    (p.inv || []).forEach((it: any, i) => {
      if (it.lancer && +it.q > 0)
        l.push({
          n: `Lancer : ${it.n}`,
          d: it.lancer,
          att: lan,
          kind: "lancer",
          item: i,
          effet: it.lancer === "0" ? "effet" : "offensif",
          portee: (+(p as any).carac?.FOR || 10) * 2,
          dist: true,
        });
    });
    return l;
  }
  if (r.src === "comp") {
    const k = competenceDe(r);
    if (!k) return [];
    const e = compagnonEffectif(k.c);
    return [{ n: k.c.arme || "Attaque", d: e.deg, att: e.att, label: "Arme", idx: 0 }];
  }
  if (r.src === "best") {
    const b: any = bestiaire().find((x) => x.id === r.ref);
    if (!b) return [];
    const rechDe = (nom: string) => specRecharge(+((armeParNom(nom) || {}) as any).recharge || 0);
    const l: any[] = [
      {
        n: b.arme || "Attaque",
        d: b.deg || "1d6",
        att: b.att != null ? +b.att : null,
        label: "Arme",
        idx: 0,
        rech: rechDe(b.arme),
      },
    ];
    if (b.arme2)
      l.push({
        n: b.arme2,
        d: b.deg2 || "1d6",
        att: b.att2 != null && b.att2 !== "" ? +b.att2 : b.att != null ? +b.att : null,
        label: "Arme secondaire",
        idx: 1,
        rech: rechDe(b.arme2),
      });
    return l;
  }
  return [];
}
/** Arme actuellement en main (la première par défaut). */
export function armeCourante(r: Combattant) {
  const l = armesDe(r);
  return l[choixDe(r).w] || l[0] || null;
}
/** Protection d'un sort (Bouclier…) : valable jusqu'au prochain tour du lanceur. */
export const protectionTemporaire = (r: Combattant) => {
  const t = r.protTmp;
  return t && COMBAT && (COMBAT.round < t.round || (COMBAT.round === t.round && COMBAT.turn < t.turn))
    ? +t.v || 0
    : 0;
};
export function infoCombattant(r: Combattant) {
  if (r.src === "pj") {
    const p = persoParId(r.ref);
    if (!p) return null;
    assurerEquipementDe(p);
    const w = armeCourante(r);
    const sk = w ? { score: w.att } : null;
    return {
      nom: p.nom || "PJ",
      img: p.portrait,
      tag: "PJ",
      pv: +p.pv || 0,
      pvMax: +p.pvMax || 0,
      prot: protectionTotaleDe(p) + protectionTemporaire(r),
      att: sk ? sk.score : null,
      arme: w ? w.n : "",
      deg: w ? w.d : "",
      ally: true,
      neutre: false,
    };
  }
  if (r.src === "comp") {
    const k = competenceDe(r);
    if (!k) return null;
    const e = compagnonEffectif(k.c);
    const w = armeCourante(r);
    return {
      nom: k.c.nom || (k.c.type === "golem" ? "Golem" : "Familier"),
      img: k.c.img,
      tag: `${k.c.type === "golem" ? "Golem" : "Familier"} de ${k.p.nom || "?"}`,
      pv: e.pv,
      pvMax: e.pvMax,
      prot: e.prot + protectionTemporaire(r),
      att: w ? w.att : e.att,
      arme: w ? w.n : k.c.arme,
      deg: w ? w.d : e.deg,
      ally: true,
      neutre: false,
    };
  }
  if (r.src === "best") {
    const b = bestiaire().find((x) => x.id === r.ref);
    const base = b || { nom: "?", kind: "", pv: 0, prot: 0, att: 0 }; // créature non révélée (joueur)
    return {
      nom: r.nom || base.nom,
      img: (base as any).img,
      tag: base.kind || "Adversaire",
      pv: r.pv,
      pvMax: r.pvMax,
      prot: (+base.prot || 0) + protectionTemporaire(r),
      ...(() => {
        const w = armeCourante(r);
        return w
          ? { att: w.att, arme: w.n, deg: w.d }
          : { att: base.att != null ? +base.att : null, arme: base.arme, deg: base.deg };
      })(),
      ally: false,
      neutre: false,
      etatSrv: r.etatSrv,
    };
  }
  if (r.src === "pnj") {
    // PNJ : allié, figurant neutre d'une scène, ou adversaire sans fiche
    return {
      nom: r.nom || r.role || "PNJ",
      img: r.img,
      tag: `PNJ${r.role && r.role !== r.nom ? " · " + r.role : ""}${r.camp === "neutre" ? " · neutre" : ""}`,
      pv: r.pv,
      pvMax: r.pvMax,
      prot: (+r.prot! || 0) + protectionTemporaire(r),
      att: +r.att! || 0,
      arme: r.arme || "Attaque",
      deg: r.deg || "1d6",
      ally: r.camp === "allie",
      neutre: r.camp === "neutre",
      etatSrv: r.etatSrv,
    };
  }
  return {
    nom: r.nom,
    tag: "Libre",
    pv: r.pv,
    pvMax: r.pvMax,
    prot: (+r.prot! || 0) + protectionTemporaire(r),
    att: +r.att! || 0,
    arme: r.arme || "Attaque",
    deg: r.deg || "1d6",
    ally: !!r.ally,
    neutre: false,
  };
}
export function assurerEquipementDe(p: Perso) {
  if (!Array.isArray(p.armes)) p.armes = [{ w: "" }, { w: "" }];
  if (p.armure == null) p.armure = "";
}
/** contexte de progression pour l'attaque d'un PJ */
export function contextePJ(r: Combattant) {
  const p = persoParId(r.ref);
  if (!p) return undefined;
  const cw = armeCourante(r);
  const w = cw ? infoEmplacement(p.armes![cw.slot]) : null;
  const sk = w ? competenceAttaque(w, p) : null;
  return sk ? { perso: p, comp: p.comps.find((c) => c.nom === sk.nom) } : undefined;
}
/** État de santé affiché (« blessé », « mourant »…) : celui du serveur pour un joueur, sinon calculé. */
export const etatDe = (i: { etatSrv?: string; pv?: number; pvMax?: number }) =>
  i.etatSrv || etatPV(+(i.pv ?? 0) || 0, +(i.pvMax ?? 0) || 0);
/** Type de créature connu des joueurs (bestiaire) : ses vrais PV leur sont montrés. */
export const connue = (r: Combattant) =>
  r.src === "best" && !!((bestiaire().find((x) => x.id === r.ref) || {}) as any).connue;
/** Armes lancées restées au sol : rappel et bouton « Ramasser » (au contact sur le plateau, sans coûter l'action). */
export function peutRamasser(r: Combattant, sol: { pres?: string; x?: number | null; y?: number | null }) {
  if (!plateauActif() || sol.x == null) return true;
  return ecartEnCases(r, { id: "__sol", src: "libre" }, sol as { x: number; y: number })! <= 1;
}
export function armesAuSol(r: Combattant) {
  if (r.src !== "pj") return "";
  const p = persoParId(r.ref);
  if (!p) return "";
  return p
    .armes!.map((a: any, i) =>
      a.auSol
        ? `<div class="ausol">🗡 ${echapper(infoEmplacement(a).n)} au sol${a.auSol.pres ? ` près de ${echapper(a.auSol.pres)}` : ""}${peutAgir(r) ? ` <button data-framasse="${i}"${peutRamasser(r, a.auSol) ? "" : ` disabled title="Va au contact de ton arme"`}>Ramasser</button>` : ""}</div>`
        : "",
    )
    .join("");
}
/** Toutes les armes lancées reviennent à leur propriétaire (fin du combat). */
export function rendreArmes() {
  let n = 0;
  PARTIE.persos.forEach((p: any) =>
    (p.armes || []).forEach((a: any) => {
      if (a.auSol) {
        delete a.auSol;
        n++;
      }
    }),
  );
  if (n) noterCombat(`Les armes lancées sont ramassées (${n})`);
}
/** Fin du combat : les bonus temporaires (affûtage…) des combattants perdent un combat. */
export function rendreArmesFinCombat() {
  const ids = new Set(COMBAT.list.filter((r) => r.src === "pj").map((r) => r.ref));
  const fini: string[] = [];
  PARTIE.persos.forEach((p: any) => {
    if (!ids.has(p.id)) return;
    (p.armes || []).forEach((a: any) => {
      if (a) rechargerTout(a); // après le combat, on a le temps de recharger
      if (a && (+a.tires || 0) > 0) {
        // on ramasse la moitié des flèches et carreaux tirés (arrondi à l'inférieur)
        const { n, tires } = recupererMunitions(p, a);
        noterCombat(
          `${p.nom || "?"} ramasse ${n} ${nomMunition(munitionDe(infoEmplacement(a)))} sur ${tires} tiré${tires > 1 ? "s" : ""}`,
        );
      }
      if (!a || !(a.mods || []).length) return;
      const avant = a.mods;
      a.mods = modificateursActifs(avant);
      avant
        .filter((m: ModArme) => !a.mods.some((x: Compagnon | ModArme) => x.id === m.id))
        .forEach((m: ModArme) => fini.push(`${m.nom} (${infoEmplacement(a).n} de ${p.nom || "?"})`));
    });
  });
  if (fini.length) noterCombat(`Fin des effets temporaires : ${fini.join(", ")}`);
}
/** Le type de créature devient connu : annoncé dans le combat et le journal. */
export function rendreConnue(ref: string, pourquoi: string) {
  const b: any = bestiaire().find((x) => x.id === ref);
  if (!b || b.connue) return;
  b.connue = true;
  // rencontrée et connue : elle entre aussi dans le bestiaire des joueurs
  b.revele = true;
  noterCombat(`${pourquoi} : les joueurs connaissent désormais « ${b.nom} »`);
}
export const peutAgir = (r: Combattant) =>
  estMJ() ||
  ((r.src === "pj" || r.src === "comp") && (!RESEAU.on || (persoParId(r.ref) || {}).owner === RESEAU.cid));
/** Score de Réflexes : compétence du personnage, champ de la fiche du bestiaire, sinon 50. */
/** Score d'Esquiver : compétence du personnage (0 en armure de plaques), champ du bestiaire, sinon 30. */
export function esquiveDe(r: Combattant) {
  const k = competenceDe(r);
  if (k) return borner(+k.c.esquive || 0, 0, 100);
  if (r.src === "pj") {
    const p = persoParId(r.ref);
    const c = p && p.comps.find((x) => x.nom === "Esquiver");
    return c ? borner(scoreOf(c, p), 0, 100) : 0;
  }
  const b = r.src === "best" ? bestiaire().find((x) => x.id === r.ref) : null;
  const v = b ? b.esquive : r.esquive;
  return v != null && v !== "" ? +v : 30;
}
export function reflexesDe(r: Combattant) {
  if (r.src === "pj") {
    const p = persoParId(r.ref);
    const c = p && p.comps.find((x) => x.nom === "Réflexes");
    return c ? scoreOf(c, p) : 50;
  }
  if (r.src === "best") {
    const b = bestiaire().find((x) => x.id === r.ref);
    return b && b.reflexes != null && b.reflexes !== "" ? +b.reflexes : 50;
  }
  return r.reflexes != null && r.reflexes !== "" ? +r.reflexes : 50;
}
export const nomDe = (r: Combattant) => (infoCombattant(r) || { nom: "" }).nom || "";
/** États décidés par le MJ (effet d'une carte, d'une fiole…). */
export const ETATS: [string, string, string][] = [
  ["charme", "💗", "Charmé"],
  ["endormi", "💤", "Endormi"],
  ["effraye", "😱", "Effrayé"],
  ["paralyse", "🧊", "Paralysé"],
  ["aveugle", "🙈", "Aveuglé"],
  ["aterre", "⬇️", "À terre"],
  ["sonne", "💫", "Sonné"],
  ["enfeu", "🔥", "En feu"],
  ["empoisonne", "🤢", "Empoisonné"],
  ["invisible", "👻", "Invisible"],
];
export const iconeEtat = (k: string) => (ETATS.find((x) => x[0] === k) || ["", "•"])[1];
export const libelleEtat = (k: string) => (ETATS.find((x) => x[0] === k) || ["", "", k])[2];
export function noterCombat(t: string) {
  COMBAT.log.unshift(`R${COMBAT.round} · ${t}`);
  COMBAT.log = COMBAT.log.slice(0, 60);
}
/** Groupes de joueurs connus (champ « Groupe » de la fiche, réglé par le MJ). */
export const groupesCombat = () =>
  [
    ...new Set([
      ...PARTIE.persos.map((p: any) => (p.groupe || "").trim()).filter(Boolean),
      ...Object.keys(PARTIE.regles.groupes || {}),
    ]),
  ].sort();
/* ---------- Combat partagé : propositions des joueurs, validées par le MJ ---------- */
export const joueurEnLigne = () => RESEAU.on && !estMJ();
/** Cibles possibles : le camp opposé, encore debout. */
export function ciblesDe(r: Combattant) {
  const me = infoCombattant(r),
    w: any = armeCourante(r),
    aide = w && (w.effet === "soin" || w.effet === "protection");
  const moi = { id: r.id, ally: me!.ally, neutre: me!.neutre, pv: me!.pv, pvMax: me!.pvMax };
  return COMBAT.list.filter((x) => {
    const f = infoCombattant(x);
    return (
      !!f &&
      estCiblePossible(
        moi,
        { id: x.id, ally: f.ally, neutre: f.neutre, pv: f.pv, pvMax: f.pvMax, cache: x.cache, fui: x.fui },
        !!aide,
      )
    );
  });
}
/** Cibles à portée de l'arme en main (toutes, sans plateau). */
export const atteignables = (r: Combattant) => ciblesDe(r).filter((x) => aPortee(r, x).ok);
/** Applique des dégâts à un participant, protection déduite si demandé. Renvoie les dégâts réels. */
export function paradeDe(r: Combattant) {
  if (r.src === "pj") {
    const p = persoParId(r.ref);
    return p ? competenceAttaque({ type: "mêlée" }, p).score : 0;
  }
  const m = armesDe(r).find(
    (w) => !w.dist && !(armeParNom(w.base || w.n) || ({} as any)).type?.startsWith("dist"),
  );
  return borner(+((m && m.att) ?? infoCombattant(r)!.att ?? 0), 0, 100);
}
/** Bouclier en main : arme secondaire d'un PJ (arme principale à une main), case « bouclier » d'une créature. */
export const aUnBouclier = (r: Combattant) => {
  if (r.src === "pj") {
    const p = persoParId(r.ref);
    return !!(p && bouclierEnMain(p));
  }
  if (r.src === "best") return !!((bestiaire().find((x) => x.id === r.ref) || {}) as any).bouclier;
  return false;
};
/** Défenses possibles de t contre une attaque de a (avec la raison quand c'est impossible). */
export function optionsDefenseDe(a: Combattant, t: Combattant) {
  return optionsDefense({
    distance: estADistance(a),
    bouclier: aUnBouclier(t),
    dejaPare: t.parRound === COMBAT.round,
    dejaAttaque: t.attRound === COMBAT.round,
    tailleAttaquant: tailleDe(a),
    tailleCible: tailleDe(t),
    parade: paradeDe(t),
    esquive: esquiveDe(t),
  });
}
/** Peut-on répondre à la défense depuis ce poste ? Le MJ peut toujours (joueur absent). */
export const peutSeDefendre = (t: Combattant) => estMJ() || (peutAgir(t) && t.src === "pj");
/** Défense déjà envoyée au MJ par ce poste (évite un double envoi). */
export let defenseEnvoyee = "";
export function noterDefenseEnvoyee(id: string) {
  defenseEnvoyee = id;
}
