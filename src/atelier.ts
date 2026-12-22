import type { Competence } from "./types";
// Atelier : affûter, améliorer ou forger une arme.
// - Affûter / entretenir : jet de compétence ; réussite = +1 aux dégâts pour le prochain combat.
// - Améliorer (règle de l'inventeur) : 20 % de chance, +10 % à chaque échec ; réussite = amélioration
//   permanente, et la chance revient à 20 %. Il faut un atelier.
// - Forger / inventer : jet de compétence ; réussite = nouvelle arme nommée (le MJ valide ses dégâts).
// Travailler la nuit donne une nuit blanche : −10 % à tous les jets jusqu'au repos. Le coût en matériaux
// est retiré de la bourse. Chaque résultat est écrit dans le journal, pour que le MJ le voie.
import { AFFUTAGE, AMELIORATIONS, AMELIORATIONS_GOLEM } from "./data/atelier";
import { METIERS } from "./data/metiers";
import { golemsDe } from "./compagnons";
import { lancerD100 } from "./dice";
import { formaterPrix, bourseEnRois, reglerBourse, infoEmplacement, EMPLACEMENTS } from "./equipment";
import { ajouterEntreeLocale } from "./journal";
import { envoyerReseau } from "./net";
import {
  CHANCE_DEPART,
  chanceSuivante,
  compagnonEffectif,
  MALUS_NUIT_BLANCHE,
  type ModArme,
  texteMod,
  aCompetenceDe,
  competencesDe,
} from "./regles";
import { afficherTout, scoreOf } from "./sheet";
import { $, RESEAU, P, borner, echapper, estMJ, sauvegarder, afficherMessage } from "./state";

const MALUS = `${MALUS_NUIT_BLANCHE}`.replace("-", "−");

type Projet = "affuter" | "ameliorer" | "forger" | "golem" | "reparer";
/** Choix du formulaire : gardés entre deux affichages. */
const F: any = {
  projet: "affuter" as Projet,
  slot: 0,
  comp: "Artisanat / Construire",
  amelio: AMELIORATIONS[0].nom,
  golem: "",
  amelioG: AMELIORATIONS_GOLEM[0].nom,
  libre: { nom: "", deg: 0, att: 0, perce: 0, txt: "" },
  forge: { n: "", d: "1d6", type: "mêlée", portee: "", m: 1 },
  atelier: false,
  nuit: true,
  cout: 0,
};
const PROJETS: [Projet, string][] = [
  ["affuter", "Affûter / entretenir (+1 dégâts au prochain combat)"],
  ["ameliorer", "Améliorer une arme (règle de l'inventeur)"],
  ["forger", "Forger / inventer une nouvelle arme"],
  ["golem", "Améliorer un golem (règle de l'inventeur)"],
  ["reparer", "Réparer un golem (tous ses PV)"],
];
const estGolem = (k: Projet) => k === "golem" || k === "reparer";
const identifiantUnique = () => "m" + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
/** Armes qu'on peut travailler : les deux emplacements, sans le bouclier. */
const armesTravaillables = () =>
  (P().armes || [])
    .slice(0, 2)
    .map((a, i) => ({ a, i, w: infoEmplacement(a) }))
    .filter((x) => x.w && !x.w.bouclier);
const toutes = () => [...P().comps, ...P().specs].filter((c: any) => !c.capa);
/**
 * Affûter : n'importe quelle compétence (Artisanat / Construire par défaut), tout aventurier entretient son arme.
 * Améliorer, forger, améliorer ou réparer un golem : seulement une compétence spéciale de métier.
 */
const competencesUtilisables = () => (F.projet === "affuter" ? toutes() : competencesDe(P(), "artisan"));
const sansMetier = () => F.projet !== "affuter" && !competencesUtilisables().length;
function noter(text: string) {
  if (RESEAU.on) envoyerReseau({ t: "chat", text, kind: "msg" });
  else ajouterEntreeLocale({ kind: "sys", text } as any);
}

export function afficherAtelier() {
  const box: HTMLElement = $("atelierBody");
  if (!box || !P() || !Array.isArray(P().armes)) return;
  const p: any = P();
  // l'atelier n'existe que pour les artisans (Forge, Mécanique, Invention…) ; sinon, la carte est cachée
  const artisan = aCompetenceDe(p, "artisan");
  $("atelierCard").hidden = !artisan && !p.nuitBlanche;
  document.querySelectorAll('[data-fnav][href="#atelierCard"]').forEach((a: any) => (a.hidden = !artisan));
  if (!artisan && !p.nuitBlanche) return;
  const golems = golemsDe(p);
  if (estGolem(F.projet) && !golems.length) F.projet = "affuter";
  if (!golems.some((g) => g.id === F.golem) && golems.length) F.golem = golems[0].id;
  const golem: any = golems.find((g) => g.id === F.golem);
  const armes = armesTravaillables();
  if (F.projet !== "forger" && !armes.some((x) => x.i === +F.slot) && armes.length) F.slot = armes[0].i;
  const cur = armes.find((x) => x.i === +F.slot);
  const comp =
    competencesUtilisables().find((c: Competence) => c.nom === F.comp) || competencesUtilisables()[0];
  const optComp = competencesUtilisables()
    .map(
      (c: Competence) => `<option${comp && c.id === comp.id ? " selected" : ""}>${echapper(c.nom)}</option>`,
    )
    .join("");
  const chance = cur ? +cur.a.chance! || CHANCE_DEPART : CHANCE_DEPART;
  const besoinAtelier = F.projet !== "affuter";
  let detail = "";
  if (F.projet === "affuter")
    detail = armes.length
      ? `${armeSel(armes)}${choixCompetence(optComp, comp)}`
      : `<p class="sub">Aucune arme à affûter : choisis d'abord une arme plus haut.</p>`;
  else if (F.projet === "ameliorer") {
    const libre = F.amelio === "__libre";
    detail = armes.length
      ? `${armeSel(armes)}
      <label>Amélioration<select data-at="amelio">${AMELIORATIONS.map((x) => `<option value="${echapper(x.nom)}"${x.nom === F.amelio ? " selected" : ""}>${echapper(x.nom)} (${echapper(texteMod(x as any))})</option>`).join("")}<option value="__libre"${libre ? " selected" : ""}>Autre (à décrire, validée par le MJ)…</option></select></label>
      ${
        libre
          ? `<div class="atlibre"><input data-atl="nom" value="${echapper(F.libre.nom)}" placeholder="Nom" aria-label="Nom de l'amélioration"><label>Dégâts +<input type="number" data-atl="deg" value="${+F.libre.deg || 0}"></label><label>Attaque +%<input type="number" data-atl="att" value="${+F.libre.att || 0}"></label><label>Ignore armure<input type="number" min="0" data-atl="perce" value="${+F.libre.perce || 0}"></label><input data-atl="txt" value="${echapper(F.libre.txt)}" placeholder="Autre effet (texte, arbitré par le MJ)" aria-label="Autre effet"></div>`
          : ""
      }
      <p class="atchance">Chance de réussite pour cette arme : <b>${chance} %</b> <span class="sub">(+${10} % à chaque échec, retour à ${CHANCE_DEPART} % après une réussite)</span></p>`
      : `<p class="sub">Aucune arme à améliorer : choisis d'abord une arme plus haut.</p>`;
  } else {
    const fo = F.forge;
    detail = `<div class="atforge"><input data-atf="n" value="${echapper(fo.n)}" placeholder="Nom de l'arme (ex. Crache-Vapeur)" aria-label="Nom de la nouvelle arme"><input data-atf="d" value="${echapper(fo.d)}" placeholder="1d6" aria-label="Dégâts"><select data-atf="type" aria-label="Type"><option${fo.type !== "distance" ? " selected" : ""}>mêlée</option><option${fo.type === "distance" ? " selected" : ""}>distance</option></select><input data-atf="portee" value="${echapper(fo.portee)}" placeholder="portée (30 m)" aria-label="Portée"><select data-atf="m" aria-label="Mains"><option value="1"${+fo.m !== 2 ? " selected" : ""}>une main</option><option value="2"${+fo.m === 2 ? " selected" : ""}>deux mains</option></select></div>
     <label>Ranger dans<select data-at="slot">${EMPLACEMENTS.map((l, i) => `<option value="${i}"${i === +F.slot ? " selected" : ""}>${l}${infoEmplacement(p.armes[i]) ? ` (remplace ${echapper(infoEmplacement(p.armes[i]).n)})` : ""}</option>`).join("")}</select></label>
     ${choixCompetence(optComp, comp)}
     <p class="sub" style="margin:0">Les dégâts proposés sont validés par le MJ (une arme forgée reste dans l'esprit du catalogue).</p>`;
  }
  if (estGolem(F.projet) && golem) {
    const gSel = `<label>Golem<select data-at="golem">${golems.map((g) => `<option value="${echapper(g.id)}"${g.id === F.golem ? " selected" : ""}>${echapper(g.nom)} (${compagnonEffectif(g).pv}/${compagnonEffectif(g).pvMax} PV)</option>`).join("")}</select></label>`;
    detail =
      F.projet === "golem"
        ? `${gSel}<label>Amélioration<select data-at="amelioG">${AMELIORATIONS_GOLEM.map((x) => `<option value="${echapper(x.nom)}"${x.nom === F.amelioG ? " selected" : ""}>${echapper(x.nom)} (${echapper(texteMod(x as any))})</option>`).join("")}</select></label>
           <p class="atchance">Chance de réussite pour ce golem : <b>${+golem.chance || CHANCE_DEPART} %</b> <span class="sub">(+10 % à chaque échec, retour à ${CHANCE_DEPART} % après une réussite)</span></p>`
        : `${gSel}${choixCompetence(optComp, comp)}<p class="sub" style="margin:0">Réussite : le golem retrouve tous ses PV.</p>`;
  }
  const score =
    F.projet === "ameliorer"
      ? chance
      : F.projet === "golem"
        ? +(golem && golem.chance) || CHANCE_DEPART
        : comp
          ? borner(scoreOf(comp, p), 0, 100)
          : 0;
  box.innerHTML = `${
    p.nuitBlanche
      ? `<div class="atfatigue">😴 <b>Nuit blanche</b> : ${MALUS} % à tous les jets jusqu'au repos. <button data-atrepos>Se reposer</button></div>`
      : ""
  }
   <label>Projet<select data-at="projet">${PROJETS.filter(([k]) => !estGolem(k) || golems.length)
     .map(([k, l]) => `<option value="${k}"${k === F.projet ? " selected" : ""}>${l}</option>`)
     .join("")}</select></label>
   ${
     sansMetier()
       ? `<p class="atmetier">🔒 Ce projet demande une <b>compétence spéciale d'artisan</b> (${echapper(
           (METIERS.find((m) => m.id === "artisan")?.competences || []).map((c) => c.n).join(", "),
         )}…). ${estMJ() ? "Ajoute-la dans les compétences spéciales de la fiche." : "Le MJ peut l'ajouter à ta fiche."}</p>`
       : detail
   }
   <div class="atopts">
    <label class="chk"><input type="checkbox" data-at="atelier"${F.atelier ? " checked" : ""}> Dans un atelier${besoinAtelier ? " <small>(obligatoire)</small>" : ""}</label>
    <label class="chk"><input type="checkbox" data-at="nuit"${F.nuit ? " checked" : ""}> Travailler la nuit <small>(nuit blanche : ${MALUS} % demain)</small></label>
    <label>Coût des matériaux (en rois de fer, la plus petite pièce)<input type="number" min="0" step="1" inputmode="numeric" autocomplete="off" data-at="cout" value="${+F.cout || 0}"> <small>${+F.cout ? formaterPrix(F.cout) : "gratuit"}</small></label>
   </div>
   <div class="row" style="margin:0"><button class="main" data-atgo${sansMetier() || (F.projet !== "forger" && !estGolem(F.projet) && !armes.length) || (besoinAtelier && !F.atelier) ? " disabled" : ""}>Se mettre au travail (${score} %)</button></div>
   ${besoinAtelier && !F.atelier ? `<p class="sub" style="margin:0">Il faut un atelier pour ce projet.</p>` : ""}`;
}
function armeSel(armes: any[]) {
  return `<label>Arme<select data-at="slot">${armes.map((x) => `<option value="${x.i}"${x.i === +F.slot ? " selected" : ""}>${echapper(x.w.n)} (${echapper(x.w.d)})</option>`).join("")}</select></label>`;
}
function choixCompetence(opt: string, comp: any) {
  return `<label>Compétence<select data-at="comp">${opt}</select>${comp ? ` <small>${borner(scoreOf(comp, P()), 0, 100)} %</small>` : ""}</label>`;
}

/** Applique la fatigue et paie les matériaux, une fois le travail commencé. */
function payerPrix(): boolean {
  const cout = Math.max(0, Math.round(+F.cout || 0));
  if (!cout) return true;
  const have = bourseEnRois();
  if (have < cout) {
    afficherMessage(`Pas assez d'argent pour les matériaux (${formaterPrix(cout)})`);
    return false;
  }
  reglerBourse(have - cout);
  return true;
}
function travailler() {
  const p: any = P();
  const qui = p.nom || "Le personnage";
  const nuit = F.nuit;
  if (F.projet !== "affuter" && !F.atelier) return afficherMessage("Il faut un atelier pour ce projet");
  if (sansMetier()) return afficherMessage("Il faut une compétence spéciale de métier pour ce projet");
  const finir = () => {
    if (nuit) p.nuitBlanche = true;
    sauvegarder();
    afficherTout();
  };
  if (estGolem(F.projet)) {
    const g: any = golemsDe(p).find((x) => x.id === F.golem);
    if (!g) return afficherMessage("Choisis un golem");
    if (F.projet === "reparer") {
      const comp =
        competencesUtilisables().find((c: Competence) => c.nom === F.comp) || competencesUtilisables()[0];
      if (!comp || !payerPrix()) return;
      lancerD100(`${qui} répare ${g.nom} (${comp.nom})`, borner(scoreOf(comp, p), 0, 100), (res) => {
        if (res.cls === "ok") {
          g.pv = compagnonEffectif(g).pvMax;
          noter(`⚙ ${qui} répare ${g.nom} : de nouveau en état (${g.pv} PV)`);
        } else
          noter(
            `⚙ ${qui} n'arrive pas à réparer ${g.nom}${res.crit === "echec" ? " : une pièce casse (le MJ décrit)" : ""}`,
          );
        finir();
      });
      return;
    }
    const am = { ...(AMELIORATIONS_GOLEM.find((x) => x.nom === F.amelioG) || AMELIORATIONS_GOLEM[0]) };
    if (!payerPrix()) return;
    const chance = +g.chance || CHANCE_DEPART;
    lancerD100(`${qui} améliore ${g.nom} : ${am.nom}`, chance, (res) => {
      const ok = res.cls === "ok";
      g.chance = chanceSuivante(chance, ok);
      if (ok) {
        g.mods = [...(g.mods || []), { id: identifiantUnique(), ...am }];
        // le renfort donne aussi les PV en plus tout de suite
        if (am.pv) g.pv = Math.min(compagnonEffectif(g).pvMax, (g.pv ?? +g.pvMax) + am.pv);
        noter(`⚙ ${qui} améliore ${g.nom} : ${am.nom} (${texteMod(am as ModArme)})`);
      } else
        noter(
          `⚙ ${qui} échoue à améliorer ${g.nom}${res.crit === "echec" ? " : surchauffe de la pierre runique (le MJ décrit)" : ""} — prochaine tentative à ${g.chance} %`,
        );
      finir();
    });
    return;
  }
  if (F.projet === "forger") {
    const fo = F.forge;
    const nom = String(fo.n || "").trim();
    if (!nom) return afficherMessage("Donne un nom à ta nouvelle arme");
    if (!/^\d*d\d+([+-]\d+)?$/i.test(String(fo.d).replace(/\s/g, "")))
      return afficherMessage("Dégâts illisibles (format attendu : 1d6+1)");
    const comp =
      competencesUtilisables().find((c: Competence) => c.nom === F.comp) || competencesUtilisables()[0];
    if (!comp || !payerPrix()) return;
    lancerD100(`${qui} forge « ${nom} » (${comp.nom})`, borner(scoreOf(comp, p), 0, 100), (res) => {
      if (res.cls === "ok") {
        p.armes[+F.slot] = {
          w: "__perso",
          n: nom,
          d: String(fo.d).replace(/\s/g, ""),
          type: fo.type,
          m: +fo.m === 2 ? 2 : 1,
          ...(String(fo.portee).trim() ? { portee: String(fo.portee).trim() } : {}),
          mods: [],
        };
        noter(`🔨 ${qui} forge une nouvelle arme : « ${nom} » (${fo.d}, ${fo.type}) — à valider par le MJ`);
        afficherMessage(`« ${nom} » est prête`);
        F.forge = { n: "", d: "1d6", type: "mêlée", portee: "", m: 1 };
      } else
        noter(
          `🔨 ${qui} rate la forge de « ${nom} »${res.crit === "echec" ? " : accident à l'atelier (le MJ décrit)" : " : matériaux perdus"}`,
        );
      finir();
    });
    return;
  }
  const a: any = p.armes[+F.slot];
  const w = infoEmplacement(a);
  if (!w || w.bouclier) return afficherMessage("Choisis une arme");
  if (F.projet === "affuter") {
    const comp =
      competencesUtilisables().find((c: Competence) => c.nom === F.comp) || competencesUtilisables()[0];
    if (!comp || !payerPrix()) return;
    lancerD100(`${qui} affûte ${w.n} (${comp.nom})`, borner(scoreOf(comp, p), 0, 100), (res) => {
      if (res.cls === "ok") {
        // un seul affûtage à la fois : on le remplace
        a.mods = (a.mods || []).filter((m: ModArme) => m.nom !== AFFUTAGE.nom);
        a.mods.push({ id: identifiantUnique(), ...AFFUTAGE });
        noter(`🗡 ${qui} affûte ${w.n} : +${AFFUTAGE.deg} aux dégâts pour le prochain combat`);
      } else
        noter(
          `🗡 ${qui} rate l'entretien de ${w.n}${res.crit === "echec" ? " : l'arme s'abîme (le MJ décrit)" : ""}`,
        );
      finir();
    });
    return;
  }
  // améliorer : chance propre à chaque arme, qui monte à chaque échec
  let am: Omit<ModArme, "id">;
  if (F.amelio === "__libre") {
    const l = F.libre;
    if (!String(l.nom).trim()) return afficherMessage("Donne un nom à l'amélioration");
    am = {
      nom: String(l.nom).trim(),
      ...(+l.deg ? { deg: +l.deg } : {}),
      ...(+l.att ? { att: +l.att } : {}),
      ...(+l.perce ? { perce: Math.max(0, +l.perce) } : {}),
      ...(String(l.txt).trim() ? { txt: String(l.txt).trim() } : {}),
    };
  } else am = { ...(AMELIORATIONS.find((x) => x.nom === F.amelio) || AMELIORATIONS[0]) };
  if (!payerPrix()) return;
  const chance = +a.chance || CHANCE_DEPART;
  lancerD100(`${qui} améliore ${w.n} : ${am.nom}`, chance, (res) => {
    const ok = res.cls === "ok";
    a.chance = chanceSuivante(chance, ok);
    if (ok) {
      a.mods = [...(a.mods || []), { id: identifiantUnique(), ...am }];
      noter(`⚙ ${qui} améliore ${w.n} : ${am.nom} (${texteMod(am as ModArme)})`);
      afficherMessage(`${am.nom} : réussi !`);
    } else
      noter(
        `⚙ ${qui} échoue à améliorer ${w.n}${res.crit === "echec" ? " : la pièce surchauffe, accident à l'atelier (le MJ décrit)" : ""} — prochaine tentative à ${a.chance} %`,
      );
    finir();
  });
}

export function init_atelier() {
  const box: HTMLElement = $("atelierBody");
  if (!box) return;
  const lire = (e: Event) => {
    const el = e.target as any;
    if (el.dataset.at) {
      const k = el.dataset.at;
      F[k] =
        el.type === "checkbox"
          ? el.checked
          : k === "cout"
            ? Math.max(0, Math.round(+el.value || 0)) // le roi de fer est la plus petite pièce
            : k === "slot"
              ? +el.value || 0
              : el.value;
      if (k === "projet") F.slot = 0;
      return true;
    }
    if (el.dataset.atl) F.libre[el.dataset.atl] = el.type === "number" ? +el.value || 0 : el.value;
    if (el.dataset.atf) F.forge[el.dataset.atf] = el.value;
    return false;
  };
  // texte : on garde la saisie sans réafficher ; listes et cases : on réaffiche
  box.addEventListener("input", (e: Event) => {
    const el = e.target as any;
    if (el.tagName === "INPUT" && el.type !== "checkbox") lire(e);
  });
  box.addEventListener("change", (e: Event) => {
    if (lire(e)) afficherAtelier();
  });
  box.addEventListener("click", (e: Event) => {
    const t = e.target as any;
    if (t.closest("[data-atrepos]")) {
      delete (P() as any).nuitBlanche;
      sauvegarder();
      afficherTout();
      afficherMessage("Bien reposé : plus de malus");
      return;
    }
    if (t.closest("[data-atgo]")) travailler();
  });
}
