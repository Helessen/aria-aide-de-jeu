import type { CaracKey } from "./types";
import type { Pouvoir } from "./types";
// Cycle de vie d'une fiche : « en création » (tout se modifie, avec une liste de contrôle),
// « soumise » (en réseau, attend la validation du MJ), puis « validée » (fiche de jeu :
// caractéristiques, compétences, origine, profession et magie verrouillées).
// Restent toujours modifiables par le joueur : PV, blessures, équipement porté, inventaire,
// bourse, notes, cartes et sorts. Le MJ peut déverrouiller une fiche validée.
import { toutesCompetences, afficherTout, scoreOf, estSpeciale } from "./sheet";
import { RESEAU, P, PARTIE, echapper, estMJ, selectionTous, sauvegarder, afficherMessage } from "./state";
import type { Perso } from "./types";

export type Etat = "creation" | "soumis" | "valide";
export const etatDe = (p: Perso): Etat => (p && (p as any).etat) || "valide";

/** fiches déverrouillées temporairement par le MJ (non enregistré) */
const unlocked = new Set<string>();
export const estVerrouille = (p = P()) => !!p && etatDe(p) !== "creation" && !unlocked.has(p.id);

const KEYS = ["FOR", "DEX", "END", "INT", "CHA"];
type Check = { ok: "ok" | "warn" | "ko"; txt: string };

export function listeControle(p: Perso): Check[] {
  const out: Check[] = [];
  const add = (ok: Check["ok"], txt: string) => out.push({ ok, txt });
  add(p.nom && p.nom.trim() ? "ok" : "ko", "Nom du personnage");
  add(p.metier && p.metier.trim() ? "ok" : "ko", "Profession");
  const vals = KEYS.map((k) => +p.carac[k as CaracKey] || 0);
  add(vals.every((v) => v > 0) ? "ok" : "ko", `Caractéristiques (total ${vals.reduce((a, b) => a + b, 0)})`);
  const pvAttendus = Math.min(+p.carac.END || 0, 14);
  add(
    +p.pvMax === pvAttendus ? "ok" : "warn",
    +p.pvMax === pvAttendus
      ? `Points de vie = Endurance, 14 max. (${pvAttendus})`
      : `Points de vie : ${p.pvMax} (livre : Endurance, 14 max. = ${pvAttendus})`,
  );
  const pool = +PARTIE.regles.pool || 0;
  if (pool > 0) {
    const used = [...p.comps, ...p.specs].reduce((t, c) => t + (+c.bonus || 0), 0);
    const left = pool - used;
    add(
      left === 0 ? "ok" : left < 0 ? "ko" : "warn",
      left === 0
        ? `${pool} points de compétence dépensés`
        : left < 0
          ? `${-left} points de compétence en trop`
          : `Reste ${left} points de compétence à dépenser`,
    );
  }
  const trop = [...p.comps, ...p.specs]
    .filter((c) => !c.capa && !estSpeciale(c) && scoreOf(c, p) > 90)
    .map((c) => c.nom);
  add(
    !trop.length ? "ok" : PARTIE.regles.calc === "som" ? "ko" : "warn",
    !trop.length ? "Aucune compétence au-dessus de 90 %" : `Au-dessus de 90 % : ${trop.join(", ")}`,
  );
  const gear = (p.inv || []).length || (p.armes || []).some((a) => a && a.w) || p.armure;
  const sous = p.bourse ? Object.values(p.bourse).some((v) => +v > 0) : false;
  add(gear && sous ? "ok" : "warn", gear || sous ? "Équipement et bourse" : "Équipement et bourse (vides)");
  // création libre : les règles du livre deviennent des avertissements, le MJ tranche
  if ((p as any).libre) {
    out.forEach((c) => {
      if (c.ok === "ko" && !/^(Nom|Profession|Caractéristiques)/.test(c.txt)) c.ok = "warn";
    });
    const pw = (p as any).pouvoirs || [];
    const sansComp = pw.filter(
      (x: Pouvoir) => x.effet !== "passif" && ![...p.comps, ...p.specs].some((c) => c.nom === x.comp),
    );
    add(
      sansComp.length ? "warn" : "ok",
      sansComp.length
        ? `Pouvoirs sans compétence de jet : ${sansComp.map((x: Pouvoir) => x.nom).join(", ")}`
        : `Création libre : ${pw.length} pouvoir${pw.length > 1 ? "s" : ""}, à faire valider par le MJ`,
    );
  }
  return out;
}

/** Causes de mort proposées (le MJ peut écrire la sienne). */
export const CAUSES_MORT = [
  "Mort au combat",
  "Sacrifié·e pour sauver les siens",
  "Tué·e par des loups",
  "Tombé·e d'une falaise",
  "Noyé·e (ne savait pas nager)",
  "Empoisonné·e",
  "Emporté·e par la folie",
  "Mort·e de ses blessures",
];
/** Mort : seulement quand le MJ l'a décidé (à 0 PV, le personnage est « à terre »). */
export const estMort = (p: Perso) => !!p.mort;
/** À terre : plus de PV, et le MJ n'a pas encore décidé de son sort. */
export const estATerre = (p: Perso) =>
  !p.mort && (p as any).etat !== "creation" && +p.pvMax > 0 && +p.pv <= 0;
/** Anciennes fiches : un personnage à 0 PV dont la mort a déjà été racontée (cause ou date) reste mort. */
export function reprendreMort(p: Perso) {
  if (p.mort === undefined && +p.pvMax > 0 && +p.pv <= 0 && (p.mortCause || p.mortDate)) p.mort = true;
}
function mortHTML(p: Perso) {
  const mj = estMJ();
  const cause = p.mortCause || "",
    date = p.mortDate || "";
  if (!mj)
    return cause || date
      ? `<p><b>${echapper(cause || "Mort")}</b>${date ? ` — ${echapper(date)}` : ""}</p>`
      : "";
  return `<div class="row" style="margin:6px 0 0;align-items:end">
    <label style="flex:1 1 200px">Cause (tampon du PDF)<select data-mort="preset"><option value="">Choisir…</option>${CAUSES_MORT.map((c) => `<option${c === cause ? " selected" : ""}>${echapper(c)}</option>`).join("")}</select></label>
    <label style="flex:2 1 260px">Ou en clair<input data-mort="mortCause" value="${echapper(cause)}" placeholder="ex. Tué par les loups de la forêt de Rideau"></label>
    <label style="flex:1 1 160px">Date dans le monde<input data-mort="mortDate" value="${echapper(date)}" placeholder="ex. 3e jour du printemps"></label>
  </div>`;
}
export function afficherEtatFiche() {
  const box = document.getElementById("etatBar");
  const p = P();
  if (!box || !p) return;
  const e = etatDe(p);
  const online = RESEAU.on;
  const mj = estMJ();
  const ownerPlayer = online && !mj;
  let html = "";
  if (e === "creation") {
    const cl = listeControle(p);
    const bloque = cl.some((c) => c.ok === "ko");
    html = `<div class="etat-h"><b>Personnage en création</b><span class="sub">Tout se modifie. Une fois validée, la fiche devient une fiche de jeu.</span></div>
     <ul class="checks">${cl.map((c) => `<li class="${c.ok}">${c.ok === "ok" ? "✓" : c.ok === "warn" ? "!" : "✕"} ${echapper(c.txt)}</li>`).join("")}</ul>
     <div class="row" style="margin:0">${
       ownerPlayer
         ? `<button class="main" data-etat="soumettre"${bloque ? " disabled" : ""}>Soumettre au MJ</button>`
         : `<button class="main" data-etat="valider"${bloque ? " disabled" : ""}>Valider le personnage</button>`
     }${bloque ? `<span class="sub">Corrige les points marqués ✕.</span>` : ""}</div>`;
  } else if (e === "soumis") {
    html = mj
      ? `<div class="etat-h"><b>Fiche soumise : à valider</b><span class="sub">Vérifie les caractéristiques, compétences et l'équipement, puis valide ou renvoie en création.</span></div>
       <ul class="checks">${listeControle(p)
         .map(
           (c) =>
             `<li class="${c.ok}">${c.ok === "ok" ? "✓" : c.ok === "warn" ? "!" : "✕"} ${echapper(c.txt)}</li>`,
         )
         .join("")}</ul>
       <div class="row" style="margin:0"><button class="main" data-etat="valider">Valider</button><button data-etat="creation">Renvoyer en création</button></div>`
      : `<div class="etat-h"><b>Fiche soumise au MJ</b><span class="sub">En attente de validation.</span></div>
       <div class="row" style="margin:0"><button data-etat="creation">Reprendre la création</button></div>`;
  } else {
    const un = unlocked.has(p.id);
    html = `<div class="etat-h"><b>${un ? "Fiche déverrouillée par le MJ" : "Fiche de jeu"}</b><span class="sub">${
      un
        ? "Les modifications sont possibles jusqu'au reverrouillage."
        : "Caractéristiques, compétences, origine, profession et magie sont verrouillées. PV, blessures, équipement, inventaire, bourse et notes restent modifiables."
    }</span></div>
     ${
       mj
         ? `<div class="row" style="margin:0">${
             un
               ? `<button class="main" data-etat="lock">Reverrouiller</button>`
               : `<button data-etat="unlock">Déverrouiller (MJ)</button>`
           }<button data-etat="creation">Repasser en création</button></div>`
         : ""
     }`;
  }
  // à 0 PV, le personnage est à terre : c'est le MJ qui décide s'il meurt ou s'il s'en sort
  reprendreMort(p);
  if (estATerre(p))
    html =
      `<div class="mort aterre"><b>${echapper(p.nom || "Ce personnage")} est à terre</b>
      <p>${mj ? "Plus aucun point de vie. À toi de décider : la mort, ou une survie de justesse (sauvé par un allié, laissé pour mort, capturé…)." : "Plus aucun point de vie : le MJ décide de son sort."}</p>
      ${
        mj
          ? `<div class="row" style="margin:8px 0 0"><button class="main" data-sort="mort">✝ Il meurt</button><button data-sort="survie">Il survit (1 PV)</button></div>`
          : ""
      }</div>` + html;
  else if (estMort(p))
    html =
      `<div class="mort"><b>✝ ${echapper(p.nom || "Ce personnage")} est mort·e</b>
      <p>Quand on est mort, c'est pour la vie. Prenez le temps de décrire l'agonie puis l'enterrement ; chaque personnage peut dire adieu au défunt (discours, petite œuvre). Le joueur crée ensuite un nouveau héros, idéalement lié au défunt (un amoureux qui suivait sa trace, un ancien ennemi qui a appris à le respecter…). Et dans un monde de fantasy, il peut même revenir sous forme de fantôme !</p>
      ${mortHTML(p)}
      ${mj ? `<div class="row" style="margin:8px 0 0"><button data-sort="annuler">Annuler la mort (erreur)</button></div>` : ""}</div>` +
      html;
  box.className = `card etatbar etat-${e}${estVerrouille(p) ? " locked" : ""}`;
  box.innerHTML = html;
  // cause de la mort (MJ) : reprise sur le tampon de l'export PDF
  box.querySelectorAll("[data-mort]").forEach((el: any) =>
    el.addEventListener("change", () => {
      const k = el.dataset.mort;
      if (k === "preset") {
        if (el.value) (p as any).mortCause = el.value;
      } else (p as any)[k] = el.value.trim();
      sauvegarder();
      afficherEtatFiche();
    }),
  );
  // décision du MJ pour un personnage à terre
  box.querySelectorAll("[data-sort]").forEach(
    (b: any) =>
      (b.onclick = () => {
        const a = b.dataset.sort;
        if (a === "mort") p.mort = true;
        else if (a === "survie") p.pv = Math.max(1, +p.pv || 0);
        else {
          p.mort = false;
          if (+p.pv <= 0) p.pv = 1;
        }
        sauvegarder();
        afficherMessage(
          a === "mort"
            ? `✝ ${p.nom || "Le personnage"} est mort·e`
            : a === "survie"
              ? `${p.nom || "Le personnage"} s'en sort de justesse (1 PV)`
              : "Mort annulée",
        );
        afficherTout();
      }),
  );
  box.querySelectorAll("[data-etat]").forEach(
    (b: any) =>
      (b.onclick = () => {
        const a = b.dataset.etat;
        if (a === "unlock") unlocked.add(p.id);
        else if (a === "lock") unlocked.delete(p.id);
        else {
          (p as any).etat = a === "valider" ? "valide" : a === "soumettre" ? "soumis" : "creation";
          unlocked.delete(p.id);
          sauvegarder();
          afficherMessage(
            a === "valider"
              ? `${p.nom || "Le personnage"} est validé·e : bonne aventure !`
              : a === "soumettre"
                ? "Fiche envoyée au MJ pour validation"
                : "Fiche repassée en création",
          );
        }
        afficherTout();
      }),
  );
}

/** Désactive les champs de création quand la fiche est verrouillée. */
const LOCKED = [
  "#carac input[data-car]",
  '[data-r="caracPool"]',
  "#calcSel",
  '[data-r="pool"]',
  "#comps select",
  "#comps [data-cf]",
  // compétences spéciales : réservées au MJ (fiche verrouillée ou non) ; sortilèges et potions suivent le verrou
  "#specs tr:not(.spe) input",
  "#specs tr:not(.spe) select",
  "#specs tr:not(.spe) [data-del]",
  '[data-k="pvMax"]',
  '[data-k="peuple"]',
  '[data-k="metier"]',
  '[data-k="age"]',
  "#mgOn",
  "#mgType",
  "#mgOff",
  "#vgLearn",
];
export function appliquerVerrou() {
  const lock = estVerrouille();
  document.body.classList.toggle("fiche-verrou", lock);
  selectionTous(LOCKED.join(",")).forEach((el: any) => (el.disabled = lock));
  void toutesCompetences;
}
