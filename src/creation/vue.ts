import type { CategorieMetier } from "../data/metiers";
// Création de personnage : VUE. Fabrique le HTML de chaque étape de l'assistant à partir du brouillon.
// Création de personnage guidée : identité, caractéristiques (répartition ou tirage),
// origine, profession (et professions d'exception), langues, équipement de départ, puis création de la fiche.
import { LANGUES, ORIGINES, PROFESSIONS } from "../data/creation";
import { METIERS } from "../data/metiers";
import { categoriesPourProfession } from "../regles";
import { ARMES, PROTECTIONS } from "../data/catalogue";
import { DEPART, KITS, type KitItem } from "../data/kits";
import { MAGES, ORIENTATIONS, POTIONS, mageDef } from "../data/magies";
import { TYPES_CARTES, creerPaquet, specialitePotion, specialiteSort } from "../magic";
import { brancherRecherche, searchHTML } from "../search";
import { nomMunition, munitionDe } from "../fluid";
import { CATEGORIES_OBJETS, armureParNom, lancerDesDegats, armeParNom } from "../equipment";
import { nomPourRejoindre } from "../net";
import {
  $,
  CARACS,
  RESEAU,
  P,
  PARTIE,
  persoVide,
  echapper,
  estMJ,
  sauvegarder,
  afficherMessage,
} from "../state";
import { afficherTout } from "../sheet";
import type { CaracKey, Competence } from "../types";
import {
  AFFIN,
  CMAX,
  CMIN,
  EQ,
  IDEES,
  CLES_CARAC,
  LANG,
  LANGUE_COMMUNE,
  LIMITES,
  MAGIE,
  OFFICIELLES,
  PV_MAX,
  RESUME,
  ETAPES,
  brouillonPerso,
  caracFinale,
  listeEquipement,
  intelligenceSuffisante,
  kitChoisi,
  languesMax,
  estMage,
  objetsMax,
  origineChoisie,
  prisEnfance,
  professionChoisie,
  etape,
  sommeCarac,
  type Enfance,
} from "./modele";

export function magieHTML() {
  const m = brouillonPerso.magie;
  const def = estMage();
  const int = caracFinale("INT");
  return `<p style="margin:0">Profession de mage choisie (Intelligence actuelle : <b>${int}</b>). Pour changer de type de mage ou ne plus être mage, reviens à l'étape Profession.</p>
   ${
     def
       ? `<div class="cdetail" style="white-space:normal"><b>${echapper(def.n)}</b> — ${echapper(def.ecole)}<p style="margin:6px 0">${echapper(def.desc)}</p>
      ${def.comps.length ? `<p style="margin:6px 0"><b>Compétences :</b> ${def.comps.map((c) => `${echapper(c.n)} ${c.score} %${c.officielle ? " (remplace le score calculé s'il est supérieur)" : ""}`).join(" · ")}</p>` : ""}
      <ul class="kitlist">${def.notes.map((n) => `<li>${echapper(n)}</li>`).join("")}</ul>
      ${
        def.id === "varna"
          ? `<p style="margin:8px 0 0"><b>Premier sortilège (50 %) :</b> <label class="chk" style="display:inline-flex"><input type="radio" name="mgSort" value="Flamme"${m.sort === "Flamme" ? " checked" : ""}> Flamme</label> <label class="chk" style="display:inline-flex"><input type="radio" name="mgSort" value="Bouclier"${m.sort === "Bouclier" ? " checked" : ""}> Bouclier</label></p>`
          : ""
      }
      ${!intelligenceSuffisante(def) ? `<label class="chk" style="margin-top:8px"><input type="checkbox" id="mgForce"${m.force ? " checked" : ""}> Intelligence insuffisante (${def.intMin} requis) : le MJ accorde une exception</label>` : ""}
      <p class="note" style="margin-bottom:0">Les magiciens ne reçoivent pas les bonus de profession : ils ont leurs compétences magiques. Le MJ peut personnaliser (au plus deux compétences bonus, 20 % au maximum).</p></div>`
       : ""
   }`;
}
export const optionsCompetences = (sel: string, ph = "— compétence —", pris: string[] = []) =>
  `<option value="">${ph}</option>` +
  OFFICIELLES()
    .map(
      (n: string) =>
        `<option${n === sel ? " selected" : pris.includes(n) ? " disabled" : ""}>${echapper(n)}${n !== sel && pris.includes(n) ? " (déjà choisie)" : ""}</option>`,
    )
    .join("");
export function affinitesTexte() {
  const a = brouillonPerso.affin,
    out = [];
  const o = ORIENTATIONS[a.orient];
  if (!estMage() && o && a.c1 && a.c2) out.push(`${a.c1} et ${a.c2} +${o[1]} (groupe ${o[0].toLowerCase()})`);
  a.enfance
    .filter((e: Enfance) => e.plus && e.moins)
    .forEach((e: Enfance) => out.push(`${e.plus} +${e.val} / ${e.moins} −${e.val}`));
  if (a.sp.nom.trim()) out.push(`compétence spéciale : ${a.sp.nom.trim()}`);
  return out.join(" · ");
}
export function affinitesHTML() {
  const a = brouillonPerso.affin;
  const som = PARTIE.regles.calc === "som";
  const o = ORIENTATIONS[a.orient];
  const prof = professionChoisie();
  return `<div class="cdetail" style="white-space:normal">Méthode de la table : <b>${som ? "personnalisation (somme × 2)" : "calculs prêts à jouer (moyenne × 5)"}</b>. ${
    som
      ? `Tu répartiras ensuite ${+PARTIE.regles.pool || 50} points sur la fiche, 1 pour 1 ; aucune compétence ne peut dépasser 90 % à la création.`
      : "Les scores sont prêts à jouer : pas de points à répartir."
  } <span class="sub">(Le MJ choisit la méthode dans la fiche, carte « Compétences ».)</span></div>
   <h3 class="eqh">L'impact de la profession</h3>
   ${
     estMage()
       ? `<p class="note" style="margin:0">Les utilisateurs de magie ne disposent pas de ces bonus : ils ont leurs compétences magiques.</p>`
       : `<div class="row" style="margin:0;align-items:end"><label style="flex:1 1 200px">Orientation du groupe (choix du MJ)<select id="afOrient">${Object.entries(
           ORIENTATIONS,
         )
           .map(
             ([k, [n, v]]) =>
               `<option value="${k}"${k === a.orient ? " selected" : ""}>${n} : +${v} à deux compétences</option>`,
           )
           .join(
             "",
           )}<option value="aucun"${a.orient === "aucun" ? " selected" : ""}>Aucun bonus</option></select></label>
          ${o ? `<label style="flex:1 1 180px">Compétence 1<select data-af="c1">${optionsCompetences(a.c1, undefined, [a.c2])}</select></label><label style="flex:1 1 180px">Compétence 2<select data-af="c2">${optionsCompetences(a.c2, undefined, [a.c1])}</select></label>` : ""}</div>
         <p class="note" style="margin:0">Deux compétences représentatives de la profession${prof ? ` (${echapper(prof.n)})` : ""}, par exemple Combat rapproché et Combat à distance pour un combattant.</p>`
   }
   <h3 class="eqh">Quand j'étais petit, je faisais… <small>${a.enfance.length} / 3</small></h3>
   <p class="note" style="margin:0">Avec une explication raisonnable, le MJ peut augmenter une compétence de 10 (voire 20) points ; il applique alors un malus équivalent à une autre compétence, en le justifiant. Trois changements au maximum.</p>
   ${a.enfance
     .map(
       (
         e: Enfance,
         i: number,
       ) => `<div class="enf"><select data-en="${i}" data-k="plus">${optionsCompetences(e.plus, "+ compétence", prisEnfance(i, "plus"))}</select>
        <select data-en="${i}" data-k="val"><option value="10"${e.val === 10 ? " selected" : ""}>10</option><option value="20"${e.val === 20 ? " selected" : ""}>20</option></select>
        <select data-en="${i}" data-k="moins">${optionsCompetences(e.moins, "− compétence", prisEnfance(i, "moins"))}</select>
        <input data-en="${i}" data-k="why" value="${echapper(e.why)}" placeholder="« Dans mon enfance, je devais… »">
        <button class="die" data-endel="${i}" aria-label="Retirer">✕</button></div>`,
     )
     .join("")}
   ${a.enfance.length < 3 ? `<div class="row" style="margin:0"><button id="afEnf">+ Ajouter un bonus / malus</button></div>` : ""}
   <h3 class="eqh">Compétence spéciale</h3>
   ${prof && prof.comps.length ? `<p class="note" style="margin:0">De la profession : ${echapper(prof.comps.map((c) => c.n).join(", "))}.</p>` : ""}
   <div class="row" style="margin:0;align-items:end"><label style="flex:1 1 200px">Nom${prof && prof.comps.length ? " (facultatif)" : ""}<input id="afSpNom" value="${echapper(a.sp.nom)}" placeholder="ex. Voir dans l'avenir"></label>
    <label style="flex:2 1 260px">Effet<input id="afSpDesc" value="${echapper(a.sp.desc)}" placeholder="ex. créer de l'eau en joignant les mains"></label></div>
   <div class="row" style="margin:0;align-items:end"><label style="flex:2 1 260px">Limitation (définie par le MJ)<select id="afSpLim">${Object.entries(
     LIMITES,
   )
     .map(([k, v]) => `<option value="${k}"${k === a.sp.lim ? " selected" : ""}>${echapper(v)}</option>`)
     .join("")}</select></label>
    <label style="flex:1 1 180px">Précision<input id="afSpLimTxt" value="${echapper(a.sp.limTxt)}" placeholder="ex. une fois par jour, 3 utilisations"></label></div>`;
}
export const choixArme = (key: string, mains: number) => {
  const opt = (type: string) =>
    ARMES.filter((w) => w.m === mains && (type === "distance") === (w.type === "distance"))
      .map(
        (w) =>
          `<option value="${echapper(w.n)}"${brouillonPerso.eq[key] === w.n ? " selected" : ""}>${echapper(w.n)} — ${echapper(w.d)}${w.portee ? " · " + echapper(w.portee) : ""}${munitionDe(w) ? " · avec 20 " + echapper(nomMunition(munitionDe(w))) : ""}</option>`,
      )
      .join("");
  return `<select data-eqw="${key}" aria-label="Arme à ${mains === 2 ? "deux mains" : "une main"}"><option value="">— Arme à ${mains === 2 ? "deux mains" : "une main"} —</option><optgroup label="Corps à corps">${opt("mêlée")}</optgroup><optgroup label="À distance">${opt("distance")}</optgroup></select>`;
};
export const libelleObjet = (it: any) =>
  `${it.q > 1 ? it.q + " × " : ""}${it.n}${it.note ? ` (${it.note})` : ""}`;

export function objetKitHTML(it: KitItem) {
  const e = brouillonPerso.eq;
  if ("choix" in it) {
    if (it.choix === "arme1") return `<li>Arme à une main au choix : ${choixArme("arme1", 1)}</li>`;
    if (it.choix === "armes")
      return `<li>Arme à une main (× 2) ou arme à deux mains :
        <div class="segs" style="margin:6px 0"><button data-eqv-m="une" aria-pressed="${e.armesMode === "une"}">Deux armes à une main</button><button data-eqv-m="deux" aria-pressed="${e.armesMode === "deux"}">Une arme à deux mains</button></div>
        ${
          e.armesMode === "une" ? `${choixArme("armeA", 1)} ${choixArme("armeB", 1)}` : choixArme("arme2m", 2)
        }</li>`;
    return `<li>${it.options
      .map(
        (o, i) =>
          `<label class="chk" style="display:inline-flex;margin-right:12px"><input type="radio" name="eqAlt" data-eqv="alt" value="${i}"${+e.alt === i ? " checked" : ""}> ${echapper(libelleObjet(o))}</label>`,
      )
      .join(" ou ")}</li>`;
  }
  return `<li>${echapper(libelleObjet(it))}${
    it.libre
      ? ` <input data-eqlib="${echapper(it.n)}" value="${echapper(e.libres[it.n] || "")}" placeholder="${echapper(it.libre)}" style="width:220px">`
      : ""
  }</li>`;
}

export function equipementHTML() {
  const e = brouillonPerso.eq,
    k = kitChoisi();
  const max = objetsMax();
  return `<p style="margin:0">Choisis comment le personnage s'équipe (au choix de chaque joueur) :</p>
   <div class="segs"><button data-eqm="kit" aria-pressed="${e.mode === "kit"}">Un kit + ${DEPART.objetsAvecKit} objets</button><button data-eqm="libre" aria-pressed="${e.mode === "libre"}">Jusqu'à ${DEPART.objetsLibres} possessions</button></div>
   ${
     e.mode === "kit"
       ? `<div class="pickgrid">${KITS.map(
           (x) =>
             `<button class="pick" data-kit="${echapper(x.n)}" aria-pressed="${x.n === e.kit}">${echapper(x.n)}<small>${echapper(
               x.items
                 .map((i: any) =>
                   "choix" in i
                     ? i.choix === "alt"
                       ? i.options.map((o: any) => o.n).join(" ou ")
                       : "arme au choix"
                     : i.n,
                 )
                 .join(", "),
             )}</small></button>`,
         ).join("")}</div>
        ${
          k
            ? `<div class="cdetail" style="white-space:normal"><b>${echapper(k.n)}</b> — fourni avec : ${echapper(k.sac)} (tu pourras le renommer)<ul class="kitlist">${k.items.map(objetKitHTML).join("")}</ul></div>`
            : `<p class="sub">Choisis un kit.</p>`
        }`
       : e.mode === "libre"
         ? `<p class="note" style="margin:0">Réfléchis aux possessions que ton personnage pourrait légitimement avoir selon son profil (pas de monture de guerre pour un mercenaire débutant…). Pas obligé d'en prendre ${DEPART.objetsLibres}.</p>`
         : ""
   }
   ${
     e.mode
       ? `<h3 class="eqh">${e.mode === "kit" ? `Objets au choix` : `Possessions`} <small>${e.objets.length} / ${max}</small></h3>
     <div class="row" style="margin:0"><span class="sgrow" style="flex:1 1 260px">${searchHTML("eqNew", "", "Tape un nom : arme, armure, objet… ou objet libre", 'style="width:100%"')}</span><input id="eqNewQ" type="number" min="1" value="1" style="width:70px" aria-label="Quantité"><button id="eqAdd"${e.objets.length >= max ? " disabled" : ""}>Ajouter</button></div>

     <ul class="eqlist">${
       e.objets
         .map((o: any, i: any) => {
           const c = CATEGORIES_OBJETS.find((x) => x.n === o.n);
           return `<li><span>${echapper(o.n)} <small class="sub">${echapper(c ? c.c : "objet libre")}</small></span><input type="number" min="1" data-eqq="${i}" value="${o.q}" aria-label="Quantité"><button class="die" data-eqdel="${i}" aria-label="Retirer ${echapper(o.n)}">✕</button></li>`;
         })
         .join("") || `<li class="sub">Aucun objet pour l'instant.</li>`
     }</ul>`
       : ""
   }
   <h3 class="eqh">Bourse</h3>
   <div class="row" style="margin:0;align-items:end"><button class="main" id="eqRoll">Lancer ${echapper(DEPART.argent)}</button><label style="flex:0 1 200px">Couronnes d'or<input type="number" min="0" id="eqCo" value="${e.couronnes ?? ""}"></label></div>
   ${brouillonPerso.magie.type === "varna" ? `<p class="note" style="margin:0"><b>Mage de Varna :</b> il a renoncé aux armes et ne combat que pour se défendre.</p>` : ""}
   <p class="note">Arc et arbalète sont fournis avec 20 flèches ou carreaux. Après un combat, on ramasse la moitié des projectiles tirés. La première arme devient l'arme principale, la deuxième (ou le bouclier) l'arme secondaire, l'armure est portée ; le reste va dans l'inventaire. Les objets de départ sont gratuits ; le MJ valide ce que le personnage a le droit d'avoir. Pas d'achat avant le début de la partie.</p>`;
}

/** Appelé après chaque rendu : le contrôleur s'y inscrit pour brancher les clics (inversion de dépendance). */
let apresRendu: () => void = () => {};
export function surRendu(f: () => void) {
  apresRendu = f;
}
export function afficherEtape() {
  $("creaSteps").innerHTML = ETAPES.map(
    (s, i) =>
      `<li class="${i === etape ? "on" : i < etape ? "done" : ""}"${i === MAGIE && !estMage() ? ' style="opacity:.45" title="Seulement pour un mage"' : ""}>${i + 1}. ${s}</li>`,
  ).join("");
  $("creaPrev").disabled = etape === 0;
  $("creaNext").textContent = etape === ETAPES.length - 1 ? "Créer le personnage" : "Suivant";
  const b: HTMLElement = $("creaBody");
  if (etape === 0)
    b.innerHTML = `<div class="grid id">
      <label>Nom<input id="cwNom" value="${echapper(brouillonPerso.nom)}" placeholder="ex. Philinda Marteline"></label>
      <label>Âge<input id="cwAge" value="${echapper(brouillonPerso.age)}" inputmode="numeric"></label></div>
     <label>Je suis génial·e parce que…<textarea id="cwGenial">${echapper(brouillonPerso.genial)}</textarea></label>
     <label>Mais la société a des problèmes avec moi parce que…<textarea id="cwProb">${echapper(brouillonPerso.probleme)}</textarea></label>`;
  if (etape === 1) {
    const left = brouillonPerso.total - sommeCarac();
    const hors = CLES_CARAC.filter((k) => +brouillonPerso.carac[k] < CMIN || +brouillonPerso.carac[k] > CMAX);
    b.innerHTML = `<div class="segs"><button data-cwm="repartition" aria-pressed="${brouillonPerso.methode === "repartition"}">Répartir ${brouillonPerso.total} points</button><button data-cwm="tirage" aria-pressed="${brouillonPerso.methode === "tirage"}">3d6 par caractéristique</button><button data-cwm="trois" aria-pressed="${brouillonPerso.methode === "trois"}">Trois tirages, garder le meilleur lot</button></div>
     ${
       brouillonPerso.methode === "repartition"
         ? `<div class="row" style="margin:0"><label style="flex:0 1 220px">Points à répartir<input type="number" id="cwTotal" value="${brouillonPerso.total}"></label><span class="pool ${left < 0 || hors.length ? "ko" : left === 0 ? "ok" : ""}">${left >= 0 ? `Reste ${left}` : `${-left} en trop`}${hors.length ? ` · ${hors.join(", ")} hors de ${CMIN}–${CMAX}` : ""}</span></div>`
         : brouillonPerso.methode === "tirage"
           ? `<div class="row" style="margin:0"><label style="flex:0 1 220px">Dés par caractéristique<input id="cwDes" value="${echapper(brouillonPerso.des)}"></label><button class="main" id="cwRollAll">Tout lancer</button></div>`
           : `<div class="row" style="margin:0"><button class="main" id="cwTrois">Lancer les trois lots (3d6 × 5)</button></div>
              ${
                brouillonPerso.lots.length
                  ? `<table class="lots"><tr><th></th>${CLES_CARAC.map((k) => `<th>${k}</th>`).join("")}<th>Total</th><th></th></tr>${brouillonPerso.lots
                      .map(
                        (l: Record<CaracKey, number>, i: number) =>
                          `<tr class="${i === brouillonPerso.lot ? "on" : ""}"><td>Lot ${i + 1}</td>${CLES_CARAC.map((k) => `<td>${l[k]}</td>`).join("")}<td><b>${CLES_CARAC.reduce((t, k) => t + l[k], 0)}</b></td><td><button data-lot="${i}"${i === brouillonPerso.lot ? " disabled" : ""}>${i === brouillonPerso.lot ? "Choisi" : "Choisir"}</button></td></tr>`,
                      )
                      .join("")}</table>`
                  : ""
              }`
     }
     <div class="cgrid5">${CLES_CARAC.map(
       (k, i) => `<div class="c"><b>${k}</b><small>${CARACS[i][1]}</small>
        <input type="number" min="1" max="30" data-cwc="${k}" value="${brouillonPerso.carac[k]}" aria-label="${CARACS[i][1]}">
        ${brouillonPerso.methode === "tirage" ? `<button class="die" data-cwr="${k}" aria-label="Lancer ${CARACS[i][1]}">Jet</button>` : ""}</div>`,
     ).join("")}</div>
     <p class="note">Total ${sommeCarac()}. ${
       brouillonPerso.methode === "repartition"
         ? `Livre : ${brouillonPerso.total} points, ${CMIN} minimum et ${CMAX} maximum par caractéristique.`
         : brouillonPerso.methode === "trois"
           ? "Livre : on choisit le meilleur des trois lots en entier (et non le meilleur chiffre à chaque fois)."
           : "Livre : 3d6 additionnés pour chaque caractéristique."
     } Points de vie = Endurance (14 au maximum).</p>`;
  }
  if (etape === 2) {
    const o = origineChoisie();
    b.innerHTML = `<div class="pickgrid">${ORIGINES.map(
      (x) =>
        `<button class="pick" data-cwo="${echapper(x.n)}" aria-pressed="${x.n === brouillonPerso.origine}">${echapper(x.n)}<small>${echapper(x.langues.length ? "langue : " + x.langues.join(", ") : "pas de langue propre")}</small></button>`,
    ).join("")}</div>
     ${o ? `<div class="cdetail"><b>${echapper(o.n)}</b>${o.langues.length ? ` · langue : ${echapper(o.langues.join(", "))}` : ""}\n${o.desc ? echapper(o.desc) : ""}</div>` : `<p class="sub">Choisis l'origine du personnage.</p>`}`;
  }
  if (etape === 3) {
    const list = PROFESSIONS.filter((p) => !p.exception || brouillonPerso.exceptions);
    const p = professionChoisie();
    b.innerHTML = `<label>Profession du personnage (libre)<input id="cwMetier" value="${echapper(brouillonPerso.metier)}" placeholder="Soldat ? Érudit ? Marchand ? Diplomate ?…"></label>
     <p class="note" style="margin:0">Il n'y a pas de liste officielle : le joueur choisit ce qu'il veut. Exige des personnages spécialisés et clairement définis. Besoin d'une idée ?</p>
     <div class="ideas">${IDEES.map((x) => `<button class="idea" data-cwi="${echapper(x)}" aria-pressed="${x === brouillonPerso.metier}">${echapper(x)}</button>`).join("")}</div>
     <h3 class="eqh">Ou mage : la magie est une profession à part entière</h3>
     <p class="note" style="margin:0">Un mage n'exerce pas un autre métier en plus (pas de « commerçant mage »). Choisir un mage remplace la profession ; tu peux nommer librement la variante ci-dessus (ex. « Apprentie alchimiste de Kniga »).</p>
     <div class="pickgrid">${MAGES.map(
       (x) =>
         `<button class="pick${intelligenceSuffisante(x) ? "" : " weak"}" data-cwmg="${x.id}" aria-pressed="${x.id === brouillonPerso.magie.type}">${echapper(x.n)}<small>${echapper(x.ecole)}${x.intMin ? ` · INT ${x.intMin} minimum${intelligenceSuffisante(x) ? "" : " (insuffisante)"}` : ""}</small></button>`,
     ).join("")}</div>
     <p class="cdetail" style="white-space:normal;margin:0"><b>Profession retenue :</b> ${echapper(brouillonPerso.metier || "—")}${estMage() ? ` — mage (${echapper(estMage()!.n)}, ${echapper(estMage()!.ecole)})` : " — pas de magie"}</p>
     ${metiersHTML()}
     ${
       PROFESSIONS.length
         ? `<h3 class="eqh">Prétirés et exemples (avec leurs compétences spéciales)</h3>
     <label class="chk"><input type="checkbox" id="cwExc"${brouillonPerso.exceptions ? " checked" : ""}> Afficher aussi les professions d'exception (avec l'accord du MJ)</label>`
         : ""
     }
     <div class="pickgrid">${list
       .map(
         (x) =>
           `<button class="pick" data-cwp="${echapper(x.n)}" aria-pressed="${x.n === brouillonPerso.profession}">${echapper(x.n)}<small>${x.exception ? "Exception · " : ""}${echapper(x.comps.map((c) => c.n).join(", "))}</small></button>`,
       )
       .join("")}</div>
     ${
       p
         ? `<div class="cdetail"><b>${echapper(p.n)}</b>${p.exception ? " (profession d'exception)" : ""} — ses compétences spéciales seront ajoutées (clique à nouveau pour retirer ce modèle) :\n${p.comps
             .map(
               (c) =>
                 `• ${c.n}${c.score != null ? ` : ${c.score} %` : " (capacité)"}${c.desc ? ` — ${c.desc}` : ""}`,
             )
             .join("\n")}</div>`
         : PROFESSIONS.length
           ? `<p class="sub">Facultatif : un modèle ajoute ses compétences spéciales. Sinon, tu définiras la compétence spéciale à l'étape Compétences.</p>`
           : ""
     }`;
  }
  if (etape === MAGIE) b.innerHTML = magieHTML();
  if (etape === AFFIN) b.innerHTML = affinitesHTML();
  if (etape === LANG) {
    const fromOrigin = origineChoisie() ? origineChoisie()!.langues : [];
    const max = languesMax();
    const plein = brouillonPerso.langues.length >= max;
    b.innerHTML = `<label class="chk"><input type="checkbox" checked disabled> <b>${LANGUE_COMMUNE}</b> — la langue du commerce international, parlée dans tous les ports : tous les personnages la connaissent</label>
     <p style="margin:0">Plus ${max === 1 ? "une autre langue" : `${max} autres langues`} au choix${fromOrigin.length ? ` (${echapper(fromOrigin.join(", "))} vient de son origine)` : ""} : <b>${brouillonPerso.langues.length} / ${max}</b></p>
     <div class="checklist" style="max-height:none">${LANGUES.map((l) => {
       const on = brouillonPerso.langues.includes(l.n);
       return `<label class="chk${!on && plein ? " off" : ""}" title="${echapper(l.desc)}"><input type="checkbox" data-cwl="${echapper(l.n)}"${on ? " checked" : ""}${!on && plein ? " disabled" : ""}> ${echapper(l.n)}</label>`;
     }).join("")}</div>
     <label class="chk"><input type="checkbox" id="cwLangPlus"${brouillonPerso.langPlus ? " checked" : ""}> Le MJ autorise des langues supplémentaires (jusqu'à 3)</label>`;
  }
  if (etape === EQ) b.innerHTML = equipementHTML();
  if (etape === RESUME) {
    if (brouillonPerso.pv == null) brouillonPerso.pv = Math.min(caracFinale("END"), PV_MAX);
    const p = professionChoisie(),
      o = origineChoisie();
    b.innerHTML = `<div class="cdetail"><b>${echapper(brouillonPerso.nom || "Sans nom")}</b>${brouillonPerso.age ? `, ${echapper(brouillonPerso.age)} ans` : ""}
Origine : ${echapper(o ? o.n : "—")} · Profession : ${echapper(brouillonPerso.metier || "—")}${p && p.n !== brouillonPerso.metier ? ` (modèle : ${echapper(p.n)})` : ""}
Caractéristiques : ${CLES_CARAC.map((k) => `${k} ${caracFinale(k)}`).join(" · ")}
Compétences spéciales : ${echapper(p ? p.comps.map((c) => c.n + (c.score != null ? ` ${c.score} %` : "")).join(", ") : "—")}
Compétences de métier : ${echapper(estMage() ? "—" : brouillonPerso.metierComps.join(", ") || "—")}
Magie : ${echapper(estMage() ? `${estMage()!.n} (${estMage()!.ecole})${brouillonPerso.magie.type === "varna" ? ` · ${brouillonPerso.magie.sort} 50 %` : ""}` : "aucune")}
Compétences : ${echapper(affinitesTexte() || "aucun ajustement")}
Langues : ${echapper([LANGUE_COMMUNE, ...brouillonPerso.langues].join(", "))}
Équipement : ${echapper(
      listeEquipement()
        .map((x) => (x.q > 1 ? `${x.n} ×${x.q}` : x.n))
        .join(", ") || "—",
    )}
Bourse : ${brouillonPerso.eq.couronnes != null ? `${brouillonPerso.eq.couronnes} couronne${brouillonPerso.eq.couronnes > 1 ? "s" : ""} d'or` : "—"}</div>
     <label style="max-width:260px">Points de vie<input type="number" id="cwPv" value="${brouillonPerso.pv}"></label>
     <p class="note">Points de vie = Endurance, avec un maximum de ${PV_MAX}. Tu répartiras ensuite les points bonus des compétences sur la fiche. Armes, bouclier et armure sont équipés automatiquement.</p>`;
  }
  apresRendu(); // le contrôleur branche ici ses écouteurs (la vue ne le connaît pas)
}

// ---------- Compétences de métier (une seule liste pour tous les métiers : src/data/metiers.ts) ----------
export function metiersHTML() {
  if (estMage()) return "";
  const sugg = categoriesPourProfession(`${brouillonPerso.metier} ${brouillonPerso.profession}`);
  // proposées d'office tant que le joueur n'a rien changé : la première compétence de chaque catégorie suggérée
  if (!brouillonPerso.mcTouche) brouillonPerso.metierComps = sugg.map((m) => m.competences[0].n);
  const bloc = (m: CategorieMetier) =>
    `<div class="mcat"><b>${echapper(m.nom)}</b>${sugg.includes(m) ? ` <span class="ftag al">suggéré</span>` : ""} <small class="sub">${echapper(m.sert)}</small>
     <div class="mcomps">${m.competences
       .map(
         (c) =>
           `<label class="chk"><input type="checkbox" data-cwmc="${echapper(c.n)}"${brouillonPerso.metierComps.includes(c.n) ? " checked" : ""}> ${echapper(c.n)} <small>${c.c1}/${c.c2}</small></label>`,
       )
       .join("")}</div></div>`;
  const autres = METIERS.filter((m) => !sugg.includes(m));
  return `<h3 class="eqh">Compétences de métier <small>(facultatif)</small></h3>
   <p class="note" style="margin:0">Certaines actions demandent un métier : par exemple, l'atelier demande une compétence d'artisan pour améliorer ou forger. Coche celles de ton personnage ; elles deviennent des compétences spéciales, validées par le MJ avec la fiche.</p>
   ${sugg.map(bloc).join("")}
   <details class="mautres"${sugg.length && !brouillonPerso.mcOuvert ? "" : " open"}><summary>${sugg.length ? "Autres métiers" : "Tous les métiers"}</summary>${autres.map(bloc).join("")}</details>`;
}
