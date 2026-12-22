import type { Magie } from "./types";
import type { Perso } from "./types";
import { bestiaire } from "./bestiary";
import { MAGIE_EX } from "./data/magie";
import { MAGES, POTIONS, REGIONS_VARNA, SORTS_EXCLUSIFS, SORTS_VARNA, mageDef } from "./data/magies";
import { lancerD100 } from "./dice";
import { partiesMagiques, puissance, retirerMagieDe } from "./regles";
import { ouvrirCartes } from "./cartes";
import { competenceAttaque, protectionTotaleDe, afficherInventaire, infoEmplacement } from "./equipment";
import { toutesCompetences, rafraichirScores, afficherTout, scoreOf } from "./sheet";
import { appliquerVerrou } from "./etat";
import { $, P, borner, echapper, estMJ, montrerCarte, sauvegarder, afficherMessage } from "./state";
import type { Competence } from "./types";

export const COULEURS_CARTES: Record<string, string[]> = {
  T: ["Trèfle", "♣", "Matérialisation des éléments", "var(--ink)"],
  K: ["Carreau", "♦", "Manipulation de la matière", "#b3261e"],
  C: ["Cœur", "♥", "Affectation des sentiments", "#b3261e"],
  P: ["Pique", "♠", "Affectation du monde spirituel", "var(--ink)"],
};
export const RANGS: Record<number, string> = { 11: "Valet", 12: "Dame", 13: "Roi", 14: "As" };
export let TOUTES_CARTES: any;
export function infoCarte(id: string | any[]) {
  if (id[0] === "J")
    return {
      nom: "Joker",
      sym: "★",
      dom: "Joker",
      ex: "Tout est possible !",
      col: id === "J1" ? "#b3261e" : "var(--ink)",
      val: 15,
      short: "J",
    };
  const k = id[0],
    v = +id.slice(1),
    [sn, sym, dom, col] = COULEURS_CARTES[k];
  return {
    nom: `${RANGS[v] || v} de ${sn}`,
    sym,
    dom,
    ex: MAGIE_EX[k][v] || "",
    col,
    val: v,
    short: RANGS[v] ? RANGS[v][0] : String(v),
  };
}
export const melanger = <T>(a: T[]): T[] => {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
export function assurerMagie(p: Perso) {
  if (!p.magie) p.magie = {} as Magie;
  const d = { actif: false, pioche: [], main: [], def: [], folie: false, cercle: 0, tiree: "" };
  for (const k in d) if ((p.magie as any)[k] == null) (p.magie as any)[k] = (d as any)[k];
}
/** Paquet de départ selon le type de magicien (52 cartes + le joker, ou un tirage au hasard). */
export function creerPaquet(type = "") {
  const def = mageDef(type);
  const n = def && def.cartes != null ? def.cartes : null;
  const cartes = melanger(TOUTES_CARTES.filter((c: string[]) => c[0] !== "J"));
  return melanger([...(n == null ? cartes : cartes.slice(0, n)), "J1"]);
}
export const TYPES_CARTES = ["etranger", "academie", "misericordieux"];
export const nouvelleSpecialite = (o: Partial<Competence>): Competence =>
  Object.assign(
    {
      id: "s" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
      nom: "",
      c1: "",
      c2: "",
      bonus: 0,
    },
    o,
  ) as Competence;
export function specialitePotion(x: {
  n: string;
  effet: string;
  composant: string;
  diff: number;
}): Competence {
  return nouvelleSpecialite({
    nom: `Potion : ${x.n || "à nommer"}`,
    fixe: x.diff,
    potion: { effet: x.effet, composant: x.composant },
    desc: `${x.effet.replace(/[.!]+$/, "")}${x.composant ? ` (composant : ${x.composant})` : ""}. Recréer : fiole vide, un peu de temps, jet sous ${x.diff} %.`,
  });
}
export function specialiteSort(n: string, score = 50): Competence {
  const s = SORTS_VARNA.find((x) => x.n === n);
  return nouvelleSpecialite({ nom: n, fixe: score, sort: true, desc: s ? s.desc : "" });
}
/** Effets des sorts en combat. */
export const TYPES_SORT_COMBAT: Record<string, string> = {
  offensif: "Offensif (dégâts)",
  soin: "Soin (PV rendus)",
  protection: "Protection (+ jusqu'à son prochain tour)",
};
/** Réglages proposés quand on coche « Utilisable en combat » (à adapter : le livre ne donne pas de chiffres). */
const SC_DEFAUT: Record<string, { type: string; d: string; portee: number }> = {
  Flamme: { type: "offensif", d: "1d6", portee: 20 },
  Bouclier: { type: "protection", d: "2", portee: 0 },
};
export const modificateurVarna = (m: Magie) => {
  const r = REGIONS_VARNA.find((x) => x[0] === m.region);
  return (r ? r[1] : 0) + (m.ceremonie ? 0 : -20);
};

function afficherVarna(p: Perso, m: Magie, box: HTMLElement) {
  const sorts = p.specs.filter((c) => c.sort);
  m.epuises = m.epuises || [];
  const mod = modificateurVarna(m);
  box.innerHTML = `<p class="mtype">Mage de l'académie des Cinquante · noble magie de Varna</p>
  <div class="row" style="align-items:end">
   ${REGIONS_VARNA.length ? `<label style="flex:1 1 220px">Région actuelle<select id="vgRegion">${REGIONS_VARNA.map(([n, v]) => `<option${n === m.region ? " selected" : ""} value="${echapper(n)}">${echapper(n)} (${v > 0 ? "+" : ""}${v} %)</option>`).join("")}</select></label>` : ""}
   <label class="chk" style="flex:1 1 220px"><input type="checkbox" id="vgCer"${m.ceremonie ? " checked" : ""}> Rituel du matin accompli</label>
  </div>
  <p class="note" style="margin-top:0">Modificateur actuel des sorts : <b>${mod > 0 ? "+" : ""}${mod} %</b>${m.ceremonie ? "" : " (dont −20 % sans le rituel)"}.</p>
  <ul class="splist">${
    sorts
      .map((c) => {
        const ep = m.epuises!.includes(c.id);
        const sc = borner(scoreOf(c, p) + mod, 0, 100);
        const cb: any = (c as any).combat || {};
        return `<li class="${ep ? "ep" : ""}"><div><b>${echapper(c.nom)}</b> ${+c.fixe! || 0} %<small>${echapper(c.desc || "")}</small>
          <details class="scombat"${cb.on ? " open" : ""}><summary>⚔ En combat${cb.on ? ` : ${echapper(TYPES_SORT_COMBAT[cb.type] || "")} ${echapper(cb.d || "")}${+cb.portee ? ` · ${+cb.portee} m` : " · sur soi"}` : " (non)"}</summary>
           <div class="row" style="margin:4px 0 0;align-items:end">
            <label class="chk"><input type="checkbox" data-sc="on" data-sid="${echapper(c.id)}"${cb.on ? " checked" : ""}> Utilisable en combat</label>
            <label>Effet<select data-sc="type" data-sid="${echapper(c.id)}">${Object.entries(
              TYPES_SORT_COMBAT,
            )
              .map(([k, n]) => `<option value="${k}"${cb.type === k ? " selected" : ""}>${n}</option>`)
              .join("")}</select></label>
            <label>${cb.type === "protection" ? "Bonus" : "Dés"}<input data-sc="d" data-sid="${echapper(c.id)}" value="${echapper(cb.d || "")}" placeholder="${cb.type === "protection" ? "2" : "1d6"}" style="width:80px"></label>
            <label>Portée (m)<input type="number" min="0" data-sc="portee" data-sid="${echapper(c.id)}" value="${echapper(cb.portee ?? "")}" placeholder="0 = sur soi" style="width:90px"></label>
           </div></details></div><button class="main" data-vsort="${echapper(c.id)}"${ep ? " disabled" : ""}>${ep ? "Épuisé jusqu'à l'aube" : `Lancer (${sc} %)`}</button></li>`;
      })
      .join("") || `<li class="sub">Aucun sortilège connu.</li>`
  }</ul>
  <div class="row"><button id="vgSun">Lever du soleil (sorts de nouveau disponibles)</button>
   ${
     SORTS_VARNA.length
       ? `<select id="vgListe" aria-label="Sortilèges connus du livre"><option value="">Choisir dans la liste…</option>${SORTS_VARNA.filter(
           (x) => !sorts.some((c) => c.nom === x.n),
         )
           .map((x) => `<option>${echapper(x.n)}</option>`)
           .join("")}</select>`
       : ""
   }<input id="vgLearnNom" placeholder="Nom du sortilège appris" style="flex:1 1 200px"><button id="vgLearn">Apprendre (50 %)</button></div>
  <p class="note">Un sort raté ne peut plus être lancé avant le prochain lever du soleil. ${exclusifsTxt()}Progression (tous les cinq ans d'étude ou à la fin d'une quête) : +1d10 à un sortilège.</p>`;
  const after = () => (sauvegarder(), afficherMagie());
  if ($("vgRegion")) $("vgRegion").onchange = (e: Event) => ((m.region = (e.target as any).value), after());
  $("vgCer").onchange = (e: Event) => ((m.ceremonie = (e.target as any).checked), after());
  $("vgSun").onclick = () => (
    (m.epuises = []),
    (m.ceremonie = false),
    after(),
    afficherMessage("Nouveau jour : pense au rituel du matin")
  );
  // la liste (si les données en fournissent une) ne fait que remplir le nom
  if ($("vgListe"))
    $("vgListe").onchange = (e: Event) =>
      (($("vgLearnNom") as HTMLInputElement).value = (e.target as any).value);
  $("vgLearn").onclick = () => {
    const n = ($("vgLearnNom") as HTMLInputElement).value.trim();
    if (!n) return afficherMessage("Indique le nom du sortilège");
    if (sorts.some((c) => c.nom === n)) return afficherMessage("Sortilège déjà connu");
    const excl = SORTS_EXCLUSIFS[n];
    if (excl && sorts.some((c) => c.nom === excl))
      return afficherMessage(`Un mage qui maîtrise ${excl} ne peut pas apprendre ${n}`);
    p.specs.push(specialiteSort(n));
    sauvegarder();
    afficherTout();
  };
  // réglage de combat d'un sort (le livre ne chiffre pas les dégâts : le MJ les fixe)
  box.querySelectorAll("[data-sc]").forEach((el: any) =>
    el.addEventListener("change", () => {
      const c: any = p.specs.find((x) => x.id === el.dataset.sid);
      if (!c) return;
      const def = SC_DEFAUT[c.nom] || { type: "offensif", d: "1d6", portee: 10 };
      c.combat = c.combat || { ...def };
      const k = el.dataset.sc;
      c.combat[k] = k === "on" ? el.checked : k === "portee" ? Math.max(0, +el.value || 0) : el.value;
      after();
    }),
  );
  box.querySelectorAll<HTMLInputElement>("[data-vsort]").forEach(
    (b) =>
      (b.onclick = () => {
        const c = p.specs.find((x) => x.id === b.dataset.vsort);
        lancerD100(
          c!.nom,
          borner(scoreOf(c!, p) + modificateurVarna(m), 0, 100),
          (r) => {
            if (r.cls === "ko") {
              m.epuises!.push(c!.id);
              afficherMessage(`${c!.nom} raté : plus utilisable avant le lever du soleil`);
              after();
            }
          },
          { perso: p, comp: c },
        );
      }),
  );
}

function afficherKniga(p: Perso, m: any, box: HTMLElement) {
  const pots = p.specs.filter((c) => c.potion);
  const known = new Set(pots.map((c) => c.potion!.effet));
  box.innerHTML = `<p class="mtype">Alchimiste · noble magie de Kniga</p>
  <ul class="splist">${
    pots
      .map(
        (c) =>
          `<li><div><b>${echapper(c.nom.replace(/^Potion : /, ""))}</b> ${+c.fixe! || 0} %<small>${echapper(c.potion!.effet)}${c.potion!.composant ? ` · composant : ${echapper(c.potion!.composant)}` : ""}</small></div><button class="main" data-kpot="${echapper(c.id)}">Recréer (${borner(scoreOf(c, p), 0, 100)} %)</button></li>`,
      )
      .join("") || `<li class="sub">Aucune potion connue.</li>`
  }</ul>
  <details class="mtable"><summary>Ajouter une potion découverte</summary>
   ${
     POTIONS.length
       ? `<label>Potion de la liste<select id="kgPot"><option value="">— saisie libre —</option>${POTIONS.map(
           (x, i) =>
             `<option value="${i}"${known.has(x.effet) ? " disabled" : ""}>${echapper(x.n || x.effet)}${x.composant ? ` — ${echapper(x.composant)}` : ""} (${x.diff} %)</option>`,
         ).join("")}</select></label>`
       : ""
   }
   <div class="row" style="align-items:end"><label style="flex:2 1 260px">Effet<input id="kgEffet" placeholder="effet annoncé par le MJ"></label>
   <label style="flex:1 1 160px">Composant<input id="kgComp" placeholder="facultatif"></label>
   <label style="flex:0 1 110px">Difficulté (%)<input type="number" id="kgDiff" min="1" max="100" value="50"></label>
   <label style="flex:1 1 180px">Nom donné par l'alchimiste<input id="kgNom" placeholder="à définir"></label>
   <button class="main" id="kgAdd">Ajouter</button></div>
   <p class="note">Processus : jet sous « Identifier une substance », puis « Créer une potion » avec une fiole vide (la substance est détruite). En cas de succès, le MJ annonce la potion créée ; l'alchimiste peut ensuite la recréer à tout moment (fiole vide, un peu de temps, jet sous la difficulté).</p>
  </details>`;
  box.querySelectorAll<HTMLInputElement>("[data-kpot]").forEach(
    (b) =>
      (b.onclick = () => {
        const c = p.specs.find((x) => x.id === b.dataset.kpot);
        // une potion se recrée dans une fiole vide de l'inventaire
        const inv = p.inv || (p.inv = []);
        const vide = inv.find((it) => /^fiole( vide)?s?$/i.test(String(it.n).trim()) && +it.q > 0);
        if (!vide) return afficherMessage("Il faut une fiole vide dans l'inventaire (catalogue : « Fiole »)");
        lancerD100(
          c!.nom,
          borner(scoreOf(c!, p), 0, 100),
          (r) => {
            if (r.cls !== "ok") {
              afficherMessage("Potion ratée : la fiole reste vide");
              return;
            }
            vide.q = (+vide.q || 1) - 1;
            if (vide.q <= 0) inv.splice(inv.indexOf(vide), 1);
            const nom = `Fiole : ${c!.nom.replace(/^Potion : /, "")}`;
            const f = inv.find((it) => it.n === nom);
            // prête à être lancée en combat (effet décrit par le MJ) ; à boire, c'est au joueur de la retirer
            if (f) f.q = (+f.q || 0) + 1;
            else inv.push({ n: nom, q: 1, c: "Potion", lancer: "0" });
            sauvegarder();
            afficherInventaire();
            afficherMessage(`${nom} ajoutée à l'inventaire`);
          },
          { perso: p, comp: c },
        );
      }),
  );
  // la liste (si les données en fournissent une) pré-remplit les champs
  if ($("kgPot"))
    $("kgPot").onchange = (e: Event) => {
      const x = POTIONS[+(e.target as any).value];
      if (!x || (e.target as any).value === "") return;
      ($("kgEffet") as HTMLInputElement).value = x.effet;
      ($("kgComp") as HTMLInputElement).value = x.composant || "";
      ($("kgDiff") as HTMLInputElement).value = String(x.diff);
      ($("kgNom") as HTMLInputElement).value = x.n || "";
    };
  $("kgAdd").onclick = () => {
    const x = {
      n: ($("kgNom") as HTMLInputElement).value.trim(),
      effet: ($("kgEffet") as HTMLInputElement).value.trim(),
      composant: ($("kgComp") as HTMLInputElement).value.trim(),
      diff: borner(+($("kgDiff") as HTMLInputElement).value || 50, 1, 100),
    };
    if (!x.effet) return afficherMessage("Indique l'effet de la potion");
    if (known.has(x.effet)) return afficherMessage("Potion déjà connue");
    p.specs.push(specialitePotion(x));
    sauvegarder();
    afficherTout();
    afficherMessage("Potion ajoutée aux compétences spéciales");
  };
}

export const magieRestante = (p: Perso) => {
  const m = p.magie;
  return m ? m.pioche.length + m.main.length + (m.tiree ? 1 : 0) : 0;
};
export function malusMagieDe(p: Perso) {
  const m = p && p.magie;
  return m && m.actif && !m.folie && magieRestante(p) === 1 ? -20 : 0;
}
export function etatMagie(p: Perso) {
  const m = p.magie;
  if (!m || !m.actif) return "";
  if (m.folie) return "folie";
  if (magieRestante(p) === 1) return "derniere";
  return "";
}
/** Phrase sur les sortilèges qui s'excluent, d'après les données (vide si aucun). */
function exclusifsTxt() {
  const vus = new Set<string>();
  const paires = Object.entries(SORTS_EXCLUSIFS).filter(([a, b]) => !vus.has(b) && vus.add(a));
  return paires.length
    ? paires.map(([a, b]) => `${echapper(a)} et ${echapper(b)}`).join(", ") +
        " s'excluent : qui apprend l'un ne peut pas apprendre l'autre. "
    : "";
}
export function afficherAlerteMagie() {
  const p = P();
  assurerMagie(p);
  const st = etatMagie(p),
    box = $("magicAlert");
  box.hidden = !st;
  box.className = "malert " + st;
  box.innerHTML =
    st === "folie"
      ? `<b>Folie.</b> ${echapper(p.nom || "Ce personnage")} a utilisé sa dernière carte magique : il devient un PNJ incontrôlable, à chasser.`
      : st === "derniere"
        ? `<b>Plus qu'une carte magique.</b> −20 à toutes les compétences. Folie de la fin : il tremble, perd la mémoire et ses mots. S'il a encore un sens moral, il doit se rendre aux miséricordieux (potion de sommeil éternel) ; sinon il fuit, traqué par eux.`
        : "";
}
/** Retire la magie et tout ce qu'elle avait donné : compétences magiques, sorts, potions, planchers de mage. */
function retirerMagie(p: Perso) {
  const m = p.magie,
    def = mageDef(m!.type || "");
  const parties = partiesMagiques(p, def);
  const msg = `Retirer la magie de ${p.nom || "ce personnage"} ?${parties.length ? `\nCompétences retirées : ${parties.map((c) => c.nom).join(", ")}.` : ""}`;
  if (!confirm(msg)) return;
  retirerMagieDe(p, def);
  sauvegarder();
  afficherTout();
  afficherMessage("Magie retirée");
}
export function afficherMagie() {
  queueMicrotask(appliquerVerrou);
  const p = P();
  assurerMagie(p);
  const m = p.magie,
    box = $("magicBody");
  afficherAlerteMagie();
  // un joueur ne voit la carte Magie que si son personnage pratique la magie : seul le MJ la donne
  const mage = !!(m!.actif || m!.type === "varna" || m!.type === "kniga");
  montrerCarte("magicCard", mage || estMJ());
  const offBtn = `<div class="row mj-only"><button id="mgOff">Retirer la magie</button></div>`;
  if (m!.type === "varna" || m!.type === "kniga") {
    (m!.type === "varna" ? afficherVarna : afficherKniga)(p, m!, box);
    box.insertAdjacentHTML("beforeend", offBtn);
    $("mgOff").onclick = () => retirerMagie(p);
    return;
  }
  if (!m!.actif) {
    box.innerHTML = `<p class="sub" style="margin:0 0 10px">Ce personnage ne pratique pas la magie. La création guidée gère les types de mages ; sinon :</p>
    <div class="row"><select id="mgType">${MAGES.map((x) => `<option value="${x.id}">${echapper(x.ecole)} — ${echapper(x.n)}</option>`).join("")}</select><button id="mgOn">Rendre magicien</button></div>`;
    $("mgOn").onclick = () => {
      const t = $("mgType").value;
      m!.type = t;
      if (TYPES_CARTES.includes(t))
        Object.assign(m!, { actif: true, pioche: creerPaquet(t), main: [], def: [], folie: false });
      if (t === "kniga")
        POTIONS.filter((x) => x.base && !p.specs.some((c) => c.potion && c.potion.effet === x.effet)).forEach(
          (x) => p.specs.push(specialitePotion(x)),
        );
      sauvegarder();
      afficherTout();
    };
    return;
  }
  const modl = toutesCompetences().find((c) => c.nom.toLowerCase() === "modélisation");
  const left = magieRestante(p);
  const def = mageDef(m!.type || "");
  const mj = estMJ();
  const carte = (id: string, btns: string) => {
    const c = infoCarte(id);
    return `<div class="mcard" style="--c:${c.col}"><div class="mrank">${c.short}<span>${c.sym}</span></div><b>${echapper(c.nom)}</b><small>${echapper(c.dom)}</small><p>${echapper(c.ex)}</p><div class="mact">${btns}</div></div>`;
  };
  const cercle = +m!.cercle! || 0;
  box.innerHTML = `${def ? `<p class="mtype">${echapper(def.n)} · ${echapper(def.ecole)}${m!.type === "etranger" ? " · magie brute (le MJ décrit l'effet)" : ""}</p>` : ""}<div class="mstats"><span>Cartes restantes <b>${left}</b></span><span>Paquet <b>${m!.pioche.length}</b></span><span>En main <b>${m!.main.length}</b></span><span>Perdues <b>${m!.def.length}</b></span></div>
  ${
    m!.folie
      ? `<p class="desc"><b>Le personnage est fou.</b> Il n'a plus de magie.</p>`
      : `
  <div class="row" style="align-items:end"><button class="main" id="mgDraw"${m!.pioche.length && !m!.tiree ? "" : " disabled"}>Utiliser la magie : prendre la première carte</button><button id="mgShuffle"${m!.pioche.length > 1 ? "" : " disabled"}>Mélanger le paquet</button></div>
  ${
    m!.tiree
      ? `<div class="mhand">${carte(m!.tiree, `<button class="main" id="mgUseT">Utiliser</button><button id="mgJeter">Jeter</button>`)}</div><p class="note">Dans les deux cas, la carte est retirée de la partie et perdue à jamais.</p>`
      : ""
  }
  <div class="row" style="align-items:end"><label style="flex:0 1 200px">Cercle<select id="mgCercle"${mj ? "" : " disabled"}>${[0, 1, 2, 3].map((n) => `<option value="${n}"${n === cercle ? " selected" : ""}>${n ? `${n}${n === 1 ? "er" : "e"} cercle` : "Disciple (aucun)"}</option>`).join("")}</select></label>
   <button id="mgScen"${cercle && m!.pioche.length ? "" : " disabled"}>Début de scénario : tirer ${cercle || "0"} carte${cercle > 1 ? "s" : ""}</button></div>
  ${
    m!.main.length
      ? `<h3 class="h3">Cartes en main</h3><div class="mhand">${m!.main.map((id, i) => carte(id, `<button class="main" data-mguse="${i}">Utiliser</button>`)).join("")}</div>`
      : ""
  }
  <p class="note">Le joueur prend la première carte de son paquet (face cachée), la regarde, puis l'utilise ou la jette : elle est perdue à jamais. Au début de chaque scénario, il peut tirer autant de cartes que son cercle et les garder en main ; il utilise alors l'une d'elles ou pioche la première du paquet. Il peut mélanger son paquet à tout moment.</p>
  ${modl ? `<div class="row"><button id="mgRoll">Jet de Modélisation (${borner(scoreOf(modl), 0, 100)} %)</button></div>` : ""}`
  }
  <details class="mtable"><summary>Familles et puissance des cartes</summary>
   <ul>${Object.values(COULEURS_CARTES)
     .map(([sn, sym, dom]) => `<li><b>${sym} ${sn}</b> : ${echapper(dom)}</li>`)
     .join("")}</ul>
   <p class="note">La famille donne le domaine du sort, la valeur de la carte sa puissance. Le MJ décide de l'effet exact.</p>
   <ul>${[2, 3, 7, 9, 11, 12, 14, 15]
     .map((v) => {
       const pw = puissance(v);
       const lab = {
         2: "2",
         3: "3 à 6",
         7: "7 et 8",
         9: "9 et 10",
         11: "Valet",
         12: "Dame et Roi",
         14: "As",
         15: "Joker",
       }[v];
       return `<li><b>${lab} · ${pw.n}</b> : ${echapper(pw.t)}</li>`;
     })
     .join("")}</ul>
   ${Object.entries(COULEURS_CARTES)
     .filter(([k]) => Object.keys(MAGIE_EX[k] || {}).length)
     .map(
       ([k, [sn, sym, dom]]) =>
         `<h3 class="h3">${sym} ${echapper(dom)} : exemples</h3><ul>${[...Array(13)]
           .map((_, i) => i + 2)
           .filter((v) => MAGIE_EX[k][v])
           .map((v) => `<li><b>${RANGS[v] || v}</b> ${echapper(MAGIE_EX[k][v])}</li>`)
           .join("")}</ul>`,
     )
     .join("")}</details>
  <div class="row mj-only">${m!.folie ? `<button id="mgPnj">Créer sa fiche de PNJ (bestiaire)</button><button id="mgCure">Annuler la folie</button>` : ""}<button id="mgReset">Réinitialiser le paquet</button><button id="mgOff">Retirer la magie</button></div>`;
  const after = () => {
    sauvegarder();
    afficherMagie();
    rafraichirScores();
  };
  // une carte utilisée ou jetée est perdue ; la toute dernière déclenche la folie
  const perdre = (id: string, utilisee: boolean) => {
    m!.def.push(id);
    const c = infoCarte(id);
    if (utilisee && magieRestante(p) === 0) {
      m!.folie = true;
      afficherMessage("Dernière carte utilisée : folie !");
    } else afficherMessage(`${c.nom} ${utilisee ? "utilisée" : "jetée"}`);
    after();
  };
  if (!m!.folie) {
    $("mgDraw").onclick = () => {
      m!.tiree = m!.pioche.shift() || "";
      after();
      ouvrirCartes(p, undefined, m!.tiree);
    };
    $("mgShuffle").onclick = () => {
      m!.pioche = melanger(m!.pioche);
      after();
      afficherMessage("Paquet mélangé");
    };
    $("mgCercle").onchange = (e: Event) => {
      m!.cercle = +(e.target as any).value || 0;
      after();
    };
    $("mgScen").onclick = () => {
      const n = Math.min(+m!.cercle! || 0, m!.pioche.length);
      m!.main.push(...m!.pioche.splice(0, n));
      after();
      afficherMessage(`${n} carte${n > 1 ? "s" : ""} en main pour ce scénario`);
    };
    if (m!.tiree) {
      // choix, rappel de l'effet et validation dans la fenêtre de magie
      $("mgUseT").onclick = () => ouvrirCartes(p, undefined, m!.tiree);
      $("mgJeter").onclick = () => ouvrirCartes(p, undefined, m!.tiree);
    }
    box
      .querySelectorAll("[data-mguse]")
      .forEach((b: any) => (b.onclick = () => ouvrirCartes(p, undefined, m!.main[+b.dataset.mguse])));
    if (modl)
      $("mgRoll").onclick = () =>
        lancerD100("Modélisation", borner(scoreOf(modl), 0, 100), undefined, { perso: p, comp: modl });
  }
  if (m!.folie) {
    $("mgPnj").onclick = () => {
      const w = (p.armes || []).map(infoEmplacement).find((x) => x && !x.bouclier),
        sk = w ? competenceAttaque(w, p) : null;
      const b = {
        id: "b" + Date.now(),
        nom: `${p.nom || "Mage"} (fou)`,
        kind: "PNJ",
        pv: +p.pvMax || 10,
        prot: protectionTotaleDe(p),
        att: sk ? sk.score : 40,
        arme: w ? w.n : "",
        deg: w ? w.d : "1d6",
        capa: "Ancien personnage joueur, rendu fou par la magie.",
        desc: "Un mage devenu fou, à chasser.",
        lieu: "",
        secret: false,
      };
      bestiaire().push(b);
      sauvegarder();
      afficherMessage("Fiche ajoutée au bestiaire");
    };
    $("mgCure").onclick = () => {
      m!.folie = false;
      after();
    };
  }
  $("mgReset").onclick = () => {
    Object.assign(m!, { pioche: creerPaquet(m!.type!), main: [], def: [], folie: false, tiree: "" });
    after();
    afficherMessage("Nouveau paquet de départ");
  };
  $("mgOff").onclick = () => retirerMagie(p);
}

export function init_magic() {
  // livre : un paquet standard de 52 cartes, auquel on ajoute un joker
  TOUTES_CARTES = [
    ...Object.keys(COULEURS_CARTES).flatMap((k) => [...Array(13)].map((_, i) => k + (i + 2))),
    "J1",
  ];
}
