import { CAMPS, MODELES_PNJ, SCENES_PNJ, creerPnj, type Camp } from "../pnj";
import type { Compagnon } from "../types";
import type { Perso } from "../types";
import type { Combattant } from "../types";
// Combat : CONTRÔLEUR. Réagit aux actions (clics, messages réseau) : modifie le modèle,
// lance les dés, prévient le serveur, puis demande à la vue de se redessiner.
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
import { store } from "../store";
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
  COMBAT,
  choixDe,
  competenceDe,
  armeCourante,
  optionsDefenseDe,
  esquiveDe,
  libelleEtat,
  etatRecharge,
  infoCombattant,
  noterCombat,
  aAttaque,
  lierCombat,
  nomDe,
  noterDefenseEnvoyee,
  persoParId,
  peutRamasser,
  contextePJ,
  joueurEnLigne,
  rangerCompagnons,
  reflexesDe,
  rendreConnue,
  ciblesDe,
} from "./modele";
import {
  remplirOpposition,
  derniereAnnonceInitiative,
  choixOpposition,
  afficherDefense,
  afficherCombat,
  annoncerInitiative,
} from "./vue";
import { degatsSubis } from "./calculs";

export function reglerPV(r: Combattant, v: number) {
  if (r.src === "pj") {
    const p = persoParId(r.ref);
    if (p) {
      if (v <= 0 && +p.pv > 0) {
        noterCombat(`${p.nom || "Un personnage"} n'a plus de points de vie : à terre.`);
        afficherMessage(`${p.nom || "Le personnage"} est à terre : au MJ de décider de son sort (fiche)`);
      }
      p.pv = v;
      if (p === P()) (afficherChamps(), afficherPV());
    }
  } else if (r.src === "comp") {
    const k = competenceDe(r);
    if (!k) return;
    if (v <= 0 && +(k.c.pv ?? 1) > 0)
      noterCombat(
        k.c.type === "golem"
          ? `⚙ ${k.c.nom} est hors service : il faudra le réparer à l'atelier`
          : `🐾 ${k.c.nom} est blessé et s'enfuit`,
      );
    k.c.pv = Math.max(0, v);
    if (k.p === P()) afficherTout();
  } else r.pv = v;
}
export function ajouterCombattant(o: Partial<Combattant> & { src: string }) {
  const r = { id: "f" + Date.now() + Math.random().toString(36).slice(2, 5), init: "", etat: "", ...o };
  if (r.src === "best") {
    const b = bestiaire().find((x) => x.id === r.ref);
    if (!b) return;
    // plusieurs adversaires du même type : numérotés (Bandit 1, Bandit 2…)
    const same = COMBAT.list.filter((x) => x.src === "best" && x.ref === b.id);
    const num = (x: Combattant) => {
      const m = String(x.nom || "").match(/ (\d+)$/);
      return m ? +m[1] : 0;
    };
    same.forEach((x) => {
      if (!num(x)) x.nom = `${b.nom} 1`;
    });
    r.nom = same.length ? `${b.nom} ${Math.max(...same.map(num)) + 1}` : b.nom;
    r.pv = r.pvMax = +b.pv || 0;
  }
  if (r.src === "pj" && COMBAT.list.some((x) => x.src === "pj" && x.ref === r.ref)) return;
  if (r.src === "comp" && COMBAT.list.some((x) => x.src === "comp" && x.cid === r.cid)) return;
  COMBAT.list.push(r);
  store.valider("addFighter", "combat");
}
/** Jet d'opposition : chacun lance ; si un seul réussit il l'emporte ; si les deux réussissent,
 *  le plus petit résultat gagne (livre) ; si les deux échouent, rien ne change. */
export function opposer() {
  const ra = COMBAT.list.find((x) => x.id === $("opA").value),
    rb = COMBAT.list.find((x) => x.id === $("opB").value);
  if (!ra || !rb || ra === rb) return afficherMessage("Choisis deux participants différents");
  const ca = choixOpposition(ra).find((c) => c.n === $("opAc").value),
    cb = choixOpposition(rb).find((c) => c.n === $("opBc").value);
  if (!ca || !cb) return;
  const na = infoCombattant(ra)!.nom,
    nb = infoCombattant(rb)!.nom;
  lancerD100(
    `${na} · ${ca.n} (opposition)`,
    ca.v,
    (a) => {
      setTimeout(
        () =>
          lancerD100(
            `${nb} · ${cb.n} (opposition)`,
            cb.v,
            (b) => {
              const okA = a.cls === "ok",
                okB = b.cls === "ok";
              let txt: string;
              if (okA && !okB) txt = `${na} l'emporte`;
              else if (okB && !okA) txt = `${nb} l'emporte`;
              else if (!okA && !okB) txt = "Les deux échouent : rien ne change";
              // livre : les deux réussissent → le plus petit résultat l'emporte
              else
                txt =
                  a.total === b.total
                    ? `Égalité (${a.total} partout)`
                    : `${a.total < b.total ? na : nb} l'emporte (${Math.min(a.total, b.total)} contre ${Math.max(a.total, b.total)})`;
              const res = `Opposition ${na} (${ca.n} ${a.total}/${ca.v}) contre ${nb} (${cb.n} ${b.total}/${cb.v}) : ${txt}.`;
              afficherDegats(res);
              noterCombat(res);
              store.valider("opposer", "combat");
              afficherMessage(txt);
            },
            (cb as any).c ? { perso: (cb as any).p, comp: (cb as any).c } : undefined,
          ),
        400,
      );
    },
    (ca as any).c ? { perso: (ca as any).p, comp: (ca as any).c } : undefined,
  );
}
/** Tout le monde lance 1d100 (jet de Réflexes) ; tri croissant, égalité : meilleurs Réflexes d'abord. */
export function jetInitiative() {
  const vivants = COMBAT.list.filter((r) => {
    if (r.src === "comp" || r.camp === "neutre") return false;
    const f = infoCombattant(r);
    return f && !(f.pvMax && f.pv! <= 0);
  });
  if (!vivants.length) return afficherMessage("Ajoute d'abord des participants");
  const jets = vivants.map((r) => {
    const v = 1 + Math.floor(Math.random() * 100);
    r.init = v;
    return { r, v, refl: reflexesDe(r) };
  });
  // égalité : meilleur pourcentage de Réflexes d'abord, puis ordre alphabétique du nom
  jets.sort((a, b) => compareInitiative({ ...a, nom: nomDe(a.r) }, { ...b, nom: nomDe(b.r) }));
  const hors = COMBAT.list.filter((r) => !vivants.includes(r));
  COMBAT.list = [...jets.map((j) => j.r), ...hors];
  COMBAT.turn = 0;
  rangerCompagnons();
  COMBAT.turn = 0;
  COMBAT.initShow = {
    t: Date.now(),
    order: jets.map((j) => {
      const f = infoCombattant(j.r);
      return { id: j.r.id, nom: f!.nom, ally: !!f!.ally, neutre: !!f!.neutre, v: j.v, refl: j.refl };
    }),
  };
  noterCombat(`Initiative : ${COMBAT.initShow.order.map((o) => `${o.nom} ${o.v}`).join(", ")}`);
  const c = infoCombattant(COMBAT.list[0]);
  if (c) noterCombat(`Au tour de ${c.nom}`);
  store.valider("rollInitiative", "combat");
  annoncerInitiative();
}
/** Compétence qui progresse sur un critique, selon l'action. */
export function contexteJet(r: Combattant, cw: any, p: Perso) {
  if (cw.kind === "sort") {
    const c = p.specs.find((x) => x.id === cw.sid);
    return c ? { perso: p, comp: c } : undefined;
  }
  if (cw.kind === "pouvoir") {
    const pw = pouvoirsDe(p).find((x) => x.id === cw.pid);
    const c = pw && compDuPouvoir(p, pw);
    return c ? { perso: p, comp: c } : undefined;
  }
  if (cw.kind === "mains" || cw.kind === "lancer" || cw.kind === "soigner") {
    const nom =
      cw.kind === "mains" ? "Combat rapproché" : cw.kind === "soigner" ? "Soigner" : "Combat à distance";
    const c = p.comps.find((x) => x.nom === nom);
    return c ? { perso: p, comp: c } : undefined;
  }
  return contextePJ(r);
}
/** Soin ou protection d'un allié (sort défensif). */
export function aider(r: Combattant, t: Combattant, effet: string, v: number) {
  const ft = infoCombattant(t);
  if (effet === "soin") {
    reglerPV(t, Math.min(ft!.pvMax || Infinity, ft!.pv! + v));
    noterCombat(
      v < 0
        ? `${infoCombattant(r)!.nom} rate ses soins : ${ft!.nom} perd ${-v} PV`
        : `${infoCombattant(r)!.nom} soigne ${ft!.nom} : +${v} PV`,
    );
  } else {
    t.protTmp = { v, round: COMBAT.round + 1, turn: COMBAT.turn };
    noterCombat(`${infoCombattant(r)!.nom} protège ${ft!.nom} : +${v} protection jusqu'à son prochain tour`);
  }
}
/* ---------- Défense (livre : « Je pare ou je pars ? ») ----------
   Parade : jet de Combat rapproché, une fois par round, contre un adversaire de taille égale ou inférieure ;
   n'empêche pas d'attaquer. Esquive : jet d'Esquiver (−20 % contre une attaque à distance), autant de fois
   que nécessaire, mais on renonce à attaquer pendant le round. */
export function blesser(t: Combattant, d: number, d2: number, perce = 0) {
  appliquerDegats(t, d, $("cProt").checked, perce);
  if (d2) appliquerDegats(t, d2, false); // succès critique : ignore l'armure
  const x = infoCombattant(t);
  if (x && x.pvMax && x.pv! <= 0 && x.tag !== "PJ") noterCombat(`${x.nom} est hors de combat`);
}
/* ---------- MJ : « toucher quand même » ----------
 * Quand une créature rate un jet secret, le MJ peut décider que le coup porte. Le raté n'est écrit au
 * journal du combat qu'une fois la décision prise (ou au bout de quelques secondes, ou dès l'action
 * suivante) : les joueurs ne voient qu'un coup qui touche, jamais un raté changé en réussite.
 */
let rateEnAttente: { texte: string; minuteur: ReturnType<typeof setTimeout> } | null = null;
function confirmerRate() {
  if (!rateEnAttente) return;
  clearTimeout(rateEnAttente.minuteur);
  noterCombat(rateEnAttente.texte);
  rateEnAttente = null;
  $("cForce").hidden = true;
  store.valider("attaquer", "combat");
}
function proposerForcer(r: Combattant, t: Combattant, w: any, perce: number, texte: string) {
  confirmerRate();
  rateEnAttente = { texte, minuteur: setTimeout(confirmerRate, 12000) };
  const el = $("cForce");
  el.innerHTML = `<span>${echapper(infoCombattant(r)!.nom)} a raté (jet secret).</span><button type="button" class="main">Toucher quand même</button><button type="button">Laisser raté</button>`;
  el.hidden = false;
  const [oui, non] = el.querySelectorAll("button");
  non.onclick = confirmerRate;
  oui.onclick = () => {
    if (!rateEnAttente) return;
    clearTimeout(rateEnAttente.minuteur);
    rateEnAttente = null;
    el.hidden = true;
    forcerSecret(true);
    const d = montrerDegats(w);
    forcerSecret(false);
    noterCombat(`${infoCombattant(r)!.nom} touche ${infoCombattant(t)!.nom} : ${d ?? "?"} dégâts`);
    if (d != null) lancerDefense(r, t, d, 0, perce);
    store.valider("attaquer", "combat");
  };
}
export function lancerDefense(a: Combattant, t: Combattant, dmg: number, dmg2: number, perce = 0) {
  // seuls les personnages (et leurs alliés) se défendent ; les adversaires encaissent (le duel viendra plus tard)
  if (!infoCombattant(t)!.ally) return blesser(t, dmg, dmg2, perce);
  const o = optionsDefenseDe(a, t);
  if (!o.par.ok && !o.esq.ok) return blesser(t, dmg, dmg2, perce);
  COMBAT.def = { id: "d" + Date.now().toString(36), from: a.id, target: t.id, dmg, dmg2, perce };
  if (joueurEnLigne()) return;
  const p = t.src === "pj" && persoParId(t.ref);
  if (RESEAU.on && p && p.owner && p.owner !== RESEAU.cid)
    afficherMessage(`${infoCombattant(t)!.nom} choisit sa défense…`);
}
/** Applique le choix de défense (côté MJ, ou hors ligne). */
export function resoudreDefense(how: string, ok: boolean) {
  const d = COMBAT.def;
  if (!d) return;
  const a = COMBAT.list.find((x) => x.id === d.from),
    t = COMBAT.list.find((x) => x.id === d.target);
  COMBAT.def = null;
  if (!t) return;
  const nt = infoCombattant(t)!.nom,
    na = a ? infoCombattant(a)!.nom : "l'attaquant";
  if (how === "parade") t.parRound = COMBAT.round;
  if (how === "esquive") t.esqRound = COMBAT.round;
  if (how !== "encaisser" && ok)
    noterCombat(`${nt} ${how === "parade" ? "pare" : "esquive"} l'attaque de ${na} : aucun dégât`);
  else {
    if (how !== "encaisser") noterCombat(`${nt} rate sa ${how}`);
    blesser(t, d.dmg, d.dmg2, +d.perce || 0);
  }
  store.valider("resolveDefense", "combat");
}
/** Le joueur (ou le MJ, ou hors ligne) lance le jet de défense. */
export function jetDefense(how: string) {
  const d = COMBAT.def;
  if (!d) return;
  const a = COMBAT.list.find((x) => x.id === d.from),
    t = COMBAT.list.find((x) => x.id === d.target);
  if (!a || !t) return resoudreDefense("encaisser", false);
  const send = (ok: boolean) => {
    if (joueurEnLigne()) {
      envoyerReseau({
        t: "action",
        action: {
          kind: "defense",
          def: d.id,
          how,
          ok,
          from: t.id,
          text: `${infoCombattant(t)!.nom} : ${how}`,
        },
      });
      noterDefenseEnvoyee(d.id);
      afficherDefense();
    } else resoudreDefense(how, ok);
  };
  if (how === "encaisser") return send(false);
  const o = optionsDefenseDe(a, t);
  const sc = how === "parade" ? o.par.score : o.esq.score;
  const p = t.src === "pj" && persoParId(t.ref);
  const c = p && p.comps.find((x) => x.nom === (how === "parade" ? "Combat rapproché" : "Esquiver"));
  lancerD100(
    `${infoCombattant(t)!.nom} ${how === "parade" ? "pare" : "esquive"}${how === "esquive" && o.esq.dist ? " (−20 % à distance)" : ""}`,
    sc,
    (res) => {
      if (res.crit === "echec") afficherDegats(texteEchecCritique());
      send(res.cls === "ok");
    },
    c ? { perso: p, comp: c } : undefined,
  );
}
export function resoudreAction(id: string, ok: boolean) {
  const a = (PARTIE.actions || []).find((x) => x.id === id);
  if (!a) return;
  if (a.kind === "attaque") {
    const from = COMBAT.list.find((x) => x.id === a.from);
    if (from) from.attRound = COMBAT.round;
  }
  if (["soin", "prot"].includes(a.kind)) {
    const from = COMBAT.list.find((x) => x.id === a.from);
    if (from) from.attRound = COMBAT.round;
    const t = COMBAT.list.find((x) => x.id === a.target);
    if (ok && t && from) aider(from, t, a.kind === "soin" ? "soin" : "protection", +a.dmg || 0);
  }
  if (ok && a.kind === "attaque") {
    const t = COMBAT.list.find((x) => x.id === a.target),
      from = COMBAT.list.find((x) => x.id === a.from);
    if (t) {
      noterCombat(a.text);
      if (!(+a.dmg || 0) && !(+a.dmg2 || 0)) {
        /* effet sans dégâts : décrit par le MJ */
      } else if (from) lancerDefense(from, t, +a.dmg || 0, +a.dmg2 || 0, +a.perce || 0);
      else blesser(t, +a.dmg || 0, +a.dmg2 || 0, +a.perce || 0);
    } else noterCombat(a.text);
  }
  if (ok && a.kind === "fin") $("cNext").click();
  PARTIE.actions = PARTIE.actions.filter((x) => x.id !== id);
  store.valider("resolveAction", "combat");
  envoyerReseau({ t: "resolve", id, ok });
}

export function init_combat() {
  $("opA").onchange = () => remplirOpposition("A");
  $("opB").onchange = () => remplirOpposition("B");
  $("opGo").onclick = opposer;
  // la vue du combat suit le store : toute action sur le combat la redessine
  store.abonner("combat", afficherCombat);
  evenements.portrait.push(() => store.notifier("combat"));
  lierCombat(PARTIE.combat);
  $("cRows").addEventListener("change", (e: Event) => {
    const el = e.target as any;
    if (!el.hasAttribute) return;
    const r = COMBAT.list.find((x) => x.id === el.closest("tr").dataset.fid);
    if (!r) return;
    if (el.hasAttribute("data-ftarget")) choixDe(r).cible = el.value;
    if (el.hasAttribute("data-fetat") && el.value) {
      r.etats = [...new Set([...(r.etats || []), el.value])];
      noterCombat(`${infoCombattant(r)!.nom} : ${libelleEtat(el.value)}`);
      store.valider("ajouterEtat", "combat");
    }
    if (el.hasAttribute("data-fweap")) {
      choixDe(r).w = +el.value;
      const w = armeCourante(r);
      noterCombat(`${infoCombattant(r)!.nom} prend en main : ${w.n}`);
      store.valider("choisirArme", "combat");
    }
  });
  $("cRows").addEventListener("input", (e: Event) => {
    const el = e.target as any,
      tr = el.closest("tr");
    if (!tr || !el.dataset.ff) return;
    const r = COMBAT.list.find((x) => x.id === tr.dataset.fid);
    const f = el.dataset.ff;
    if (f === "pv") {
      reglerPV(r!, +el.value || 0);
    } else
      r![f] = ["init", "pvMax", "att", "prot"].includes(f) ? (el.value === "" ? "" : +el.value) : el.value;
    sauvegarder();
  });
  $("cRows").addEventListener("change", (e: Event) => {
    if (["pv", "pvMax", "camp"].includes((e.target as any).dataset.ff)) store.notifier("combat");
  });
  $("cRows").addEventListener("click", (e: Event) => {
    if ((e.target as any).closest("button")) confirmerRate();
    const b = (e.target as any).closest("button");
    if (!b) return;
    const tr = b.closest("tr"),
      i = COMBAT.list.findIndex((x) => x.id === tr.dataset.fid),
      r = COMBAT.list[i];
    if (!r) return;
    const f = infoCombattant(r);
    if (b.hasAttribute("data-framasse")) {
      const p = persoParId(r.ref),
        a = p && p.armes![+b.dataset.framasse];
      if (!a || !a.auSol) return;
      if (!peutRamasser(r, a.auSol)) return afficherMessage("Va au contact de ton arme pour la ramasser");
      delete a.auSol;
      noterCombat(`${f!.nom} ramasse son ${infoEmplacement(a).n}`);
      store.valider("ramasserArme", "combat");
      return;
    }
    if (b.hasAttribute("data-fident")) {
      const cur = COMBAT.list[COMBAT.turn],
        p = cur && persoParId(cur.ref),
        c = p && p.comps.find((x) => x.nom === "Connaissance de la nature");
      if (!c) return;
      choixDe(cur)[`id_${r.ref}`] = COMBAT.round;
      const nomC = infoCombattant(cur)!.nom;
      lancerD100(
        `${nomC} identifie ${f!.nom} (Connaissance de la nature)`,
        borner(scoreOf(c, p), 0, 100),
        (res) => {
          const ok = res.cls === "ok";
          const txt = ok ? `${nomC} identifie ${f!.nom}` : `${nomC} n'arrive pas à identifier ${f!.nom}`;
          if (joueurEnLigne()) {
            envoyerReseau({
              t: "action",
              action: { kind: "identifier", from: cur.id, target: r.id, ok, text: txt },
            });
            return afficherMessage(ok ? "Créature identifiée" : "Identification ratée");
          }
          if (ok) rendreConnue(r.ref!, txt);
          else noterCombat(txt);
          store.valider("identifierCreature", "combat");
        },
        { perso: p, comp: c },
      );
      return;
    }
    if (b.hasAttribute("data-fcache")) {
      if (!estMJ()) return;
      r.cache = !r.cache;
      noterCombat(r.cache ? `${f!.nom} est dissimulé aux joueurs` : `${f!.nom} surgit !`);
      store.valider("dissimulerUnite", "combat");
      return;
    }
    if (b.hasAttribute("data-ffuite")) {
      if (!estMJ()) return;
      r.fui = !r.fui;
      noterCombat(r.fui ? `${f!.nom} prend la fuite !` : `${f!.nom} revient au combat`);
      if (r.fui && i === COMBAT.turn) $("cNext").click();
      store.valider("tourSuivant", "combat");
      return;
    }
    if (b.hasAttribute("data-fetatdel")) {
      if (!estMJ()) return;
      const k = b.dataset.fetatdel;
      r.etats = (r.etats || []).filter((x) => x !== k);
      noterCombat(`${f!.nom} n'est plus ${libelleEtat(k).toLowerCase()}`);
      store.valider("retirerEtat", "combat");
      return;
    }
    if (b.hasAttribute("data-fdel")) {
      COMBAT.list.splice(i, 1);
      if (COMBAT.turn > i) COMBAT.turn--;
      store.valider("retirerParticipant", "combat");
      return;
    }
    if (b.dataset.fmv) {
      const j = i + +b.dataset.fmv;
      if (j < 0 || j >= COMBAT.list.length) return;
      [COMBAT.list[i], COMBAT.list[j]] = [COMBAT.list[j], COMBAT.list[i]];
      store.valider("retirerParticipant", "combat");
      return;
    }
    if (b.hasAttribute("data-fundo")) return annulerDeplacement(r);
    if (b.hasAttribute("data-frech")) {
      // recharger prend l'action du tour (l'arbalète lourde ou une arme forgée peut demander plusieurs tours)
      const er = etatRecharge(r);
      if (!er || aAttaque(r)) return;
      const fini = rechargerUnTour(er.etat, er.spec);
      choixDe(r).att = `${COMBAT.round}`;
      if (!joueurEnLigne()) r.attRound = COMBAT.round;
      const txt = `${f!.nom} recharge ${f!.arme || "son arme"}${fini ? " : prête à tirer" : ` (${+er.etat.armement}/${er.spec.tours} tours)`}`;
      if (joueurEnLigne()) envoyerReseau({ t: "chat", text: `⟳ ${txt}`, kind: "msg" });
      else noterCombat(txt);
      store.valider("recharger", "combat");
      return;
    }
    if (b.hasAttribute("data-fpass")) {
      if (joueurEnLigne()) {
        envoyerReseau({
          t: "action",
          action: {
            kind: "fin",
            from: r.id,
            text: `${f!.nom} ${aAttaque(r) ? "termine" : "passe"} son tour`,
          },
        });
        return afficherMessage("Passage du tour envoyé au MJ");
      }
      noterCombat(`${f!.nom} ${aAttaque(r) ? "termine" : "passe"} son tour`);
      $("cNext").click();
      return;
    }
    if (b.hasAttribute("data-fesq")) {
      const p = r.src === "pj" ? persoParId(r.ref) : null;
      const c = p && p.comps.find((x) => x.nom === "Esquiver");
      lancerD100(
        `${f!.nom} esquive`,
        esquiveDe(r),
        (res) => {
          noterCombat(
            `${f!.nom} ${res.cls === "ok" ? "esquive" : "rate son esquive"} (${res.total}${res.crit ? ", " + (res.crit === "succes" ? "succès" : "échec") + " critique" : ""})`,
          );
          if (res.crit === "echec") afficherDegats(texteEchecCritique());
          store.valider("tourSuivant", "combat");
        },
        c ? { perso: p, comp: c } : undefined,
      );
      return;
    }
    if (b.hasAttribute("data-fatt")) {
      const sel = tr.querySelector("[data-ftarget]");
      const target = sel && sel.value ? COMBAT.list.find((x) => x.id === sel.value) : null;
      if (target && !aPortee(r, target).ok)
        return afficherMessage(`${infoCombattant(target)!.nom} est hors de portée`);
      if (plateauActif() && !target && ciblesDe(r).length) return afficherMessage("Aucun ennemi à portée");
      const w = { n: f!.arme || "Attaque", d: f!.deg || "1d6" };
      const cw: any = armeCourante(r) || {};
      const p = r.src === "pj" ? persoParId(r.ref) : null;
      const ctx = p ? contexteJet(r, cw, p) : undefined;
      if (aAttaque(r)) return afficherMessage("Une seule action par round");
      const er = etatRecharge(r, cw);
      if (er && !peutTirer(er.etat, er.spec))
        return afficherMessage(`${f!.arme || "L'arme"} doit d'abord être rechargée`);
      // une flèche ou un carreau de moins, seulement quand le tir part vraiment
      if (p && cw.slot != null && !utiliserMunition(p, cw.slot)) return;
      if (r.cache && estMJ()) {
        r.cache = false; // l'embuscade se révèle en attaquant
        noterCombat(`${f!.nom} surgit de sa cachette !`);
      }
      // magie d'Aria : choix de la carte, rappel de son effet, puis validation (journal)
      if (cw.kind === "carte" && p) return ouvrirCartes(p, r);
      choixDe(r).att = `${COMBAT.round}`;
      // arbalète : un carreau de moins dans l'arme, touché ou non
      if (er) tirer(er.etat, er.spec);
      // une arme lancée tombe près de la cible, touchée ou non
      if (p && cw.kind === "jet" && p.armes![cw.slot]) {
        const pos = target ? caseLibrePres(target) : null;
        p.armes![cw.slot].auSol = {
          pres: target ? infoCombattant(target)!.nom : "",
          x: pos ? pos.x : null,
          y: pos ? pos.y : null,
        };
        choixDe(r).w = 0;
        noterCombat(
          `${f!.nom} lance son ${cw.n.replace(/ \(lancer.*$/, "")}${target ? ` sur ${infoCombattant(target)!.nom}` : ""}`,
        );
      }
      // un pouvoir limité est dépensé, réussi ou non
      if (p && cw.kind === "pouvoir") {
        const pw = pouvoirsDe(p).find((x) => x.id === cw.pid);
        if (pw) depenser(pw);
        choixDe(r).w = 0;
      }
      // un objet lancé quitte l'inventaire, touché ou non
      if (p && cw.kind === "lancer" && p.inv![cw.item]) {
        p.inv![cw.item].q = Math.max(0, (+p.inv![cw.item].q || 0) - 1);
        if (p === P()) afficherInventaire();
      }
      const aide = cw.effet === "soin" || cw.effet === "protection";
      // jets des créatures cachés aux joueurs (le MJ voit tout)
      const cachee = estMJ() && r.src !== "pj" && !PARTIE.regles.jetsCreatures;
      forcerSecret(cachee);
      lancerD100(
        `${f!.nom} ${aide ? (cw.effet === "soin" ? "soigne" : "protège") : cw.kind === "sort" ? "lance" : cw.kind === "lancer" ? "lance" : "attaque"} (${f!.arme || "arme"})`,
        borner(f!.att, 0, 100),
        (res) => {
          forcerSecret(false);
          const ok = res.cls === "ok";
          // sort raté : épuisé jusqu'au lever du soleil
          if (!ok && cw.kind === "sort" && p) {
            const m: any = (p as any).magie || ((p as any).magie = {});
            m.epuises = m.epuises || [];
            if (!m.epuises.includes(cw.sid)) m.epuises.push(cw.sid);
            afficherMessage(`${cw.n.replace("Sort : ", "")} raté : plus utilisable avant le lever du soleil`);
          }
          // soin ou protection sur un allié
          if (aide) {
            if (!ok && cw.kind === "soigner" && target) {
              // soins ratés : le blessé peut perdre 1d3 PV supplémentaires
              const perte = montrerDegats({ n: "Soins ratés", d: "1d3" }) || 1;
              const txt = `${f!.nom} rate ses soins : ${infoCombattant(target)!.nom} perd ${perte} PV`;
              if (joueurEnLigne()) {
                envoyerReseau({
                  t: "action",
                  action: { kind: "soin", from: r.id, target: target.id, dmg: -perte, text: txt },
                });
                afficherMessage("Envoyé au MJ pour validation");
                return;
              }
              aider(r, target, "soin", -perte);
            } else if (!ok) {
              afficherDegats(res.crit === "echec" ? texteEchecCritique() : "Sort raté.");
              noterCombat(`${f!.nom} rate ${cw.n} (${res.total})`);
            } else if (target) {
              const v = /^\d+$/.test(String(cw.d)) ? +cw.d : montrerDegats({ n: cw.n, d: cw.d }) || 0;
              if (joueurEnLigne()) {
                envoyerReseau({
                  t: "action",
                  action: {
                    kind: cw.effet === "soin" ? "soin" : "prot",
                    from: r.id,
                    target: target.id,
                    dmg: v,
                    text: `${f!.nom} ${cw.effet === "soin" ? "soigne" : "protège"} ${infoCombattant(target)!.nom} : ${cw.effet === "soin" ? `+${v} PV` : `+${v} protection`}`,
                  },
                });
                afficherMessage("Envoyé au MJ pour validation");
                return;
              }
              r.attRound = COMBAT.round;
              aider(r, target, cw.effet, v);
            }
            if (!joueurEnLigne()) r.attRound = COMBAT.round;
            store.valider("aiderAllie", "combat");
            return;
          }
          // objet sans dégâts (fiole de sommeil, fumée…) : l'effet est décrit par le MJ
          if (cw.effet === "effet") {
            const t = target ? infoCombattant(target)!.nom : "sa cible";
            const txt = ok
              ? `${f!.nom} lance ${cw.n.replace("Lancer : ", "")} sur ${t} : touché, effet à décrire par le MJ`
              : `${f!.nom} lance ${cw.n.replace("Lancer : ", "")} et manque ${t}`;
            if (joueurEnLigne()) {
              if (ok)
                envoyerReseau({
                  t: "action",
                  action: { kind: "attaque", from: r.id, target: target && target.id, dmg: 0, text: txt },
                });
              else afficherDegats("Raté.");
              return;
            }
            r.attRound = COMBAT.round;
            noterCombat(txt);
            store.valider("attaquer", "combat");
            return;
          }
          // succès critique : second jet de dégâts qui ignore l'armure
          const hit = ok
            ? res.crit === "succes"
              ? degatsCritiques(w)
              : { d: montrerDegats(w), d2: 0 }
            : null;
          const txtD = hit
            ? cachee
              ? `${(hit.d ?? 0) + (hit.d2 || 0)} dégâts`
              : `${hit.d ?? "?"} dégâts${hit.d2 ? ` + ${hit.d2} sans armure (succès critique)` : ""}`
            : "";
          if (joueurEnLigne()) {
            // le joueur propose, le MJ valide
            if (hit) {
              if (target && hit.d != null)
                envoyerReseau({
                  t: "action",
                  action: {
                    kind: "attaque",
                    from: r.id,
                    target: target.id,
                    dmg: hit.d,
                    dmg2: hit.d2,
                    perce: +cw.perce || 0,
                    text: `${f!.nom} touche ${infoCombattant(target)!.nom} : ${txtD}`,
                  },
                });
              afficherMessage(target ? "Attaque réussie : le MJ va valider les dégâts" : "Attaque réussie");
            } else
              afficherDegats(
                res.crit === "echec" ? texteEchecCritique() : "Attaque manquée : pas de dégâts.",
              );
            return;
          }
          r.attRound = COMBAT.round;
          if (hit) {
            noterCombat(
              `${f!.nom} touche${target ? " " + infoCombattant(target)!.nom : ""}${cachee ? "" : ` (${res.total})`} : ${txtD}`,
            );
            // la cible peut parer ou esquiver avant de subir les dégâts
            if (target && hit.d != null) lancerDefense(r, target, hit.d, hit.d2, +cw.perce || 0);
          } else {
            afficherDegats(res.crit === "echec" ? texteEchecCritique() : "Attaque manquée : pas de dégâts.");
            const rate = cachee
              ? `${f!.nom} rate son attaque`
              : `${f!.nom} ${res.crit === "echec" ? "fait un échec critique" : "rate son attaque"} (${res.total})`;
            // jet secret d'une créature : le MJ peut décider que le coup porte quand même
            if (cachee && target) proposerForcer(r, target, w, +cw.perce || 0, rate);
            else noterCombat(rate);
          }
          store.valider("attaquer", "combat");
        },
        ctx,
      );
      return;
    }
    const n = +tr.querySelector("[data-fdmg]").value || 0;
    if (!n) return afficherMessage("Indique un nombre de points");
    if (b.hasAttribute("data-fhit")) appliquerDegats(r, n, $("cProt").checked);
    if (b.hasAttribute("data-fheal")) {
      reglerPV(r, Math.min(f!.pvMax || Infinity, f!.pv! + n));
      noterCombat(`${f!.nom} récupère ${n} PV`);
    }
    store.valider("soigner", "combat");
  });
  $("cDef").addEventListener("click", (e: Event) => {
    const b = (e.target as any).closest("[data-fdef]");
    if (b && !b.disabled) jetDefense(b.dataset.fdef);
  });
  // MJ : les défenses envoyées par les joueurs s'appliquent sans validation
  evenements.afterApply.push(() => {
    if (!estMJ() || !RESEAU.on) return;
    (PARTIE.actions || [])
      .filter((a) => a.kind === "defense" || a.kind === "magie" || a.kind === "identifier")
      .forEach((a) => {
        if (a.kind === "identifier") {
          const t = COMBAT.list.find((x) => x.id === a.target);
          if (a.ok && t) rendreConnue(t.ref!, a.text);
          else noterCombat(a.text);
          store.valider("identifierCreature", "combat");
        } else if (a.kind === "magie") {
          const from = COMBAT.list.find((x) => x.id === a.from);
          if (from) from.attRound = COMBAT.round;
          noterCombat(a.text);
          store.valider("lancerMagie", "combat");
        } else if (COMBAT.def && COMBAT.def.id === a.def) resoudreDefense(a.how, !!a.ok);
        PARTIE.actions = PARTIE.actions.filter((x) => x !== a);
        envoyerReseau({ t: "resolve", id: a.id, ok: true });
      });
  });
  $("cPending").addEventListener("click", (e: Event) => {
    const b = (e.target as any).closest("[data-aok],[data-ano]");
    if (b) resoudreAction(b.dataset.aok || b.dataset.ano, !!b.dataset.aok);
  });
  $("cEndTurn").onclick = () => {
    const cur = COMBAT.list[COMBAT.turn];
    if (!cur) return;
    envoyerReseau({
      t: "action",
      action: { kind: "fin", from: cur.id, text: `${infoCombattant(cur)!.nom} termine son tour` },
    });
    afficherMessage("Fin de tour envoyée au MJ");
  };
  $("cNext").onclick = () => {
    confirmerRate();
    if (!COMBAT.list.length) return;
    // on saute les participants hors de combat
    for (let k = 0; k < COMBAT.list.length; k++) {
      COMBAT.turn++;
      if (COMBAT.turn >= COMBAT.list.length) {
        COMBAT.turn = 0;
        COMBAT.round++;
        noterCombat("Nouveau round");
      }
      const n = infoCombattant(COMBAT.list[COMBAT.turn]);
      // les compagnons n'ont pas de tour : ils agissent pendant celui de leur maître
      if (COMBAT.list[COMBAT.turn].src === "comp") continue;
      // les PNJ neutres (figurants) ne jouent pas, sauf si le MJ les fait changer de camp
      if (COMBAT.list[COMBAT.turn].camp === "neutre") continue;
      if (!n || !((n.pvMax && n.pv! <= 0) || COMBAT.list[COMBAT.turn].fui)) break;
    }
    const c = infoCombattant(COMBAT.list[COMBAT.turn]);
    if (c) noterCombat(`Au tour de ${c.nom}`);
    store.valider("tourSuivant", "combat");
  };
  $("cInit").onclick = jetInitiative;
  $("initClose").onclick = () => ($("initOv").hidden = true);
  $("initOv").onclick = (e: Event) => e.target === $("initOv") && ($("initOv").hidden = true);
  evenements.afterApply.push(() => {
    if (COMBAT.initShow && COMBAT.initShow.t !== derniereAnnonceInitiative) annoncerInitiative();
  });
  $("cSort").onclick = () => {
    // livre : le plus petit jet de Réflexes agit en premier
    const cle = (r: Combattant) => ({
      v: r.init === "" || r.init == null ? 999 : +r.init,
      refl: reflexesDe(r),
      nom: nomDe(r),
    });
    COMBAT.list.sort((a, b) => compareInitiative(cle(a), cle(b)));
    COMBAT.turn = 0;
    rangerCompagnons();
    COMBAT.turn = 0;
    store.valider("trierInitiative", "combat");
  };
  $("cAddPJ").onclick = () => {
    const g = PARTIE.regles.groupe || "";
    const l = PARTIE.persos.filter((p: any) => !g || (p.groupe || "") === g);
    if (!l.length) return afficherMessage("Aucun personnage dans ce groupe");
    l.forEach((p: any) => {
      ajouterCombattant({ src: "pj", ref: p.id });
      // compagnons qui se battent (golem…), encore debout
      (p.compagnons || [])
        .filter((c: Compagnon) => c.combat && compagnonEffectif(c).pv > 0)
        .forEach((c: Compagnon) => ajouterCombattant({ src: "comp", ref: p.id, cid: c.id }));
    });
    rangerCompagnons();
    store.valider("ajouterGroupe", "combat");
  };
  $("cJetsVis").onchange = (e: Event) => {
    PARTIE.regles.jetsCreatures = (e.target as HTMLInputElement).checked;
    sauvegarder();
  };
  $("cGroupe").onchange = (e: Event) => {
    PARTIE.regles.groupe = (e.target as HTMLInputElement).value;
    store.valider("reglerGroupe", "combat");
  };
  // « Ajouter dissimulé » : l'adversaire arrive caché aux joueurs (embuscade), sans apparaître un instant à la table
  const cc = $("cAddCache") as HTMLInputElement;
  cc.checked = !!PARTIE.regles.ajoutDissimule;
  cc.onchange = () => {
    PARTIE.regles.ajoutDissimule = cc.checked;
    sauvegarder();
  };
  const dissimule = () => (cc.checked ? { cache: true } : {});
  $("cAddBest").onclick = () => {
    const v = $("cBestSel").value;
    if (v) ajouterCombattant({ src: "best", ref: v, ...dissimule() });
  };
  $("cAddFree").onclick = () =>
    ajouterCombattant({
      src: "libre",
      nom: "Participant",
      pv: 10,
      pvMax: 10,
      prot: 0,
      att: 40,
      deg: "1d6",
      arme: "Attaque",
      ...dissimule(),
    });
  // PNJ : un ou plusieurs, ou toute une scène (figurants neutres)
  $("cPnjModele").innerHTML = MODELES_PNJ.map(([n]) => `<option>${echapper(n)}</option>`).join("");
  $("cPnjCamp").innerHTML = CAMPS.map(([k, n]) => `<option value="${k}">${n}</option>`).join("");
  ($("cPnjCamp") as HTMLSelectElement).value = "neutre";
  $("cPnjScene").innerHTML = SCENES_PNJ.map(([n]) => `<option>${echapper(n)}</option>`).join("");
  $("cAddPnj").onclick = () => ($("cPnjForm").hidden = !$("cPnjForm").hidden);
  const ajouterPnj = (role: string, camp: Camp, n: number, nom = "") => {
    const base = nom.trim() || role;
    const deja = COMBAT.list.filter((x) => x.src === "pnj" && String(x.nom || "").startsWith(base)).length;
    for (let k = 0; k < n; k++)
      ajouterCombattant({
        ...creerPnj(role, camp, n > 1 || deja ? `${base} ${deja + k + 1}` : base),
        ...dissimule(),
      });
  };
  $("cPnjGo").onclick = () => {
    const n = borner(+($("cPnjNb") as HTMLInputElement).value || 1, 1, 12);
    ajouterPnj(
      $("cPnjModele").value,
      $("cPnjCamp").value as Camp,
      n,
      ($("cPnjNom") as HTMLInputElement).value,
    );
    ($("cPnjNom") as HTMLInputElement).value = "";
  };
  $("cPnjSceneGo").onclick = () => {
    const sc = SCENES_PNJ.find(([n]) => n === $("cPnjScene").value);
    if (!sc) return;
    sc[1].forEach(([role, n]) => ajouterPnj(role, "neutre", n));
    afficherMessage(`Scène « ${sc[0]} » : PNJ ajoutés en neutres`);
  };
  $("cReset").onclick = (e: Event) => {
    const b = e.currentTarget as any;
    if (!b.dataset.arm) {
      b.dataset.arm = 1;
      b.textContent = "Confirmer : vider le combat";
      setTimeout(() => {
        delete b.dataset.arm;
        b.textContent = "Terminer le combat";
      }, 4000);
      return;
    }
    COMBAT.list = [];
    COMBAT.turn = 0;
    COMBAT.round = 1;
    COMBAT.log = [];
    delete b.dataset.arm;
    b.textContent = "Terminer le combat";
    store.valider("finDuCombat", "combat");
  };
  $("frClose").onclick = () => {
    $("floatRoll").hidden = true;
  };
}
export function appliquerDegats(r: Combattant, n: number, useProt: boolean, perce = 0) {
  const f = infoCombattant(r);
  if (!f) return 0;
  // arme perçante (atelier) : elle ignore une partie de l'armure
  const { reduction: red, degats: d } = degatsSubis(n, f.prot, useProt, perce);
  reglerPV(r, f.pv! - d);
  noterCombat(
    `${f.nom} subit ${d} dégâts${red ? ` (${n} − protection ${red})` : ""}${useProt && perce && f.prot ? ` · arme perçante : ${Math.min(perce, f.prot)} pt d'armure ignoré${Math.min(perce, f.prot) > 1 ? "s" : ""}` : ""}`,
  );
  return d;
}
