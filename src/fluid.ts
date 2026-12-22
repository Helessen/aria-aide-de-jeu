import type { CaracKey } from "./types";
// Outils pour fluidifier les parties :
// - « Demander un jet » : le MJ demande un jet de compétence à un joueur, qui lance d'un clic ;
// - consommables : munitions des armes à distance, cataplasmes (soin 1d4) ;
// - documents à montrer aux joueurs (lettre, indice, illustration), revus depuis le journal.
import { evenements } from "./bus";
import { lancerD100 } from "./dice";
import { CATEGORIES_OBJETS, lancerDesDegats, infoEmplacement } from "./equipment";
import { avatarDe, choisirImage, imageSure } from "./images";
import { ajouterEntreeLocale } from "./journal";
import { envoyerReseau } from "./net";
import { peutModifierPerso } from "./persos";
import { afficherTout, scoreOf } from "./sheet";
import { $, CARACS, RESEAU, P, PARTIE, borner, echapper, estMJ, sauvegarder, afficherMessage } from "./state";
import type { Perso } from "./types";

// ---------------------------------------------------------------- demander un jet
/** Compétences proposées pour un personnage : caractéristiques, compétences, compétences spéciales. */
function choixJets(p: Perso) {
  return [
    ...CARACS.map(([k, n]) => ({ id: "car:" + k, n: `${n} (caractéristique)` })),
    ...p.comps.map((c) => ({ id: c.id, n: c.nom })),
    ...p.specs.filter((c) => !c.capa).map((c) => ({ id: c.id, n: c.nom })),
  ];
}
function scoreJet(p: Perso, id: string) {
  if (id.startsWith("car:"))
    return borner((+p.carac[id.slice(4) as CaracKey] || 0) * PARTIE.regles.mult, 0, 100);
  const c = [...p.comps, ...p.specs].find((x) => x.id === id);
  return c ? borner(scoreOf(c, p), 0, 100) : null;
}
function nomJet(p: Perso, id: string) {
  if (id.startsWith("car:")) return CARACS.find((c) => c[0] === id.slice(4))![1];
  const c = [...p.comps, ...p.specs].find((x) => x.id === id);
  return c ? c.nom : "Jet";
}
/** Lance le jet demandé, avec le modificateur du MJ (le modificateur du joueur est remis ensuite). */
function lancerJet(p: Perso, id: string, mod: number, label: string) {
  const base = scoreJet(p, id);
  if (base == null) return afficherMessage("Compétence introuvable sur la fiche");
  const i = PARTIE.persos.indexOf(p);
  if (i >= 0 && i !== PARTIE.cur) {
    PARTIE.cur = i;
    afficherTout();
  }
  const comp = id.startsWith("car:") ? undefined : [...p.comps, ...p.specs].find((x) => x.id === id);
  lancerD100(
    `${label}${mod ? ` (${mod > 0 ? "+" : ""}${mod})` : ""}`,
    borner(base + mod, 0, 100),
    undefined,
    comp ? { perso: p, comp } : undefined,
  );
}

function afficherDemande() {
  const box: HTMLElement = $("askBox");
  if (!box) return;
  const sel = $("askPj"),
    cur = sel.value;
  const ps = PARTIE.persos.filter((p) => p.etat !== "creation" || estMJ());
  sel.innerHTML = ps
    .map((p) => `<option value="${echapper(p.id)}">${echapper(p.nom || "Sans nom")}</option>`)
    .join("");
  if (ps.some((p) => p.id === cur)) sel.value = cur;
  remplirCompetences();
}
function remplirCompetences() {
  const p = PARTIE.persos.find((x) => x.id === $("askPj").value);
  const sel = $("askComp"),
    cur = sel.value;
  sel.innerHTML = p
    ? choixJets(p)
        .map((c) => `<option value="${echapper(c.id)}">${echapper(c.n)}</option>`)
        .join("")
    : "";
  if (cur && [...sel.options].some((o: any) => o.value === cur)) sel.value = cur;
}
function demander() {
  const p = PARTIE.persos.find((x) => x.id === $("askPj").value);
  if (!p) return afficherMessage("Choisis un personnage");
  const id = $("askComp").value,
    mod = +$("askMod").value || 0,
    label = nomJet(p, id);
  if (!RESEAU.on || !p.owner) {
    // hors ligne (ou personnage sans joueur connecté) : le MJ lance directement pour lui
    lancerJet(p, id, mod, `${p.nom} · ${label}`);
    return;
  }
  envoyerReseau({ t: "ask", pid: p.id, comp: id, mod, label, nom: p.nom });
  afficherMessage(`Jet de ${label} demandé à ${p.nom}`);
}
let askEnCours: any = null;
function recevoirDemande(m: any) {
  const p = PARTIE.persos.find((x) => x.id === m.pid);
  if (!p || !peutModifierPerso(p)) return;
  askEnCours = m;
  $("askTxt").innerHTML =
    `Le MJ demande à <b>${echapper(p.nom)}</b> un jet de <b>${echapper(m.label)}</b>${+m.mod ? ` <span class="sub">(modificateur ${m.mod > 0 ? "+" : ""}${m.mod})</span>` : ""}.`;
  const base = scoreJet(p, m.comp);
  $("askScore").textContent = base == null ? "" : `Score : ${borner(base + (+m.mod || 0), 0, 100)} %`;
  $("askOv").hidden = false;
  $("askGo").focus();
}

import { cleMunition, tailleLot } from "./munitions";
export { cleMunition, tailleLot };
// ---------------------------------------------------------------- consommables
// Munitions : un seul stock par type, la ligne de l'inventaire (« Flèches × 32 »), dont la quantité est
// le nombre réel de projectiles. Chaque tir en retire un ; après le combat on en ramasse la moitié.
// Les flèches ne vont qu'aux arcs, les carreaux qu'aux arbalètes.
/** Munition des armes du catalogue (nom de l'arme de base, même si l'arme est renommée). */
const MUNITIONS: Record<string, string> = { Arc: "Flèches", Arbalète: "Carreaux" };
/** Munition d'une arme (nom de la ligne d'inventaire), ou "" si elle n'en consomme pas. */
export const munitionDe = (w: any) => {
  if (!w) return "";
  if (w.munition != null) return String(w.munition || "").trim(); // arme personnalisée
  return MUNITIONS[w.base || w.n] || "";
};
/** Nom en minuscules pour les messages : « flèches », « carreaux ». */
export const nomMunition = (item: string) => String(item || "").toLowerCase();
/** Ligne d'inventaire qui porte une munition (créée au besoin). */
function ligneMunition(p: Perso, item: string, creer: boolean) {
  const cle = cleMunition(item);
  p.inv = p.inv || [];
  let it = p.inv.find((x) => cleMunition(x.n) === cle && !tailleLot(x.n));
  if (!it && creer) {
    it = { n: item, q: 0, c: "Munitions" };
    p.inv.push(it);
  }
  return it;
}
/** Nombre de projectiles d'une munition dans l'inventaire. */
export const stockMunition = (p: Perso, item: string) => {
  const cle = cleMunition(item);
  return (p.inv || []).filter((x) => cleMunition(x.n) === cle).reduce((t, x) => t + (+x.q || 0), 0);
};
/** Ajoute (ou retire) des projectiles au stock. */
export function ajouterMunitions(p: Perso, item: string, n: number) {
  const it = ligneMunition(p, item, true)!;
  it.q = Math.max(0, (+it.q || 0) + n);
}
/** Les munitions connues de ce personnage : flèches, carreaux et celles de ses armes personnalisées. */
const clesConnues = (p: Perso) =>
  new Set(
    ["fleche", "carreau", ...(p.armes || []).map((a) => cleMunition(munitionDe(infoEmplacement(a))))].filter(
      Boolean,
    ),
  );
/**
 * Range les munitions de l'inventaire : les lots achetés (« Flèches (20) ») deviennent 20 flèches, et
 * plusieurs lignes du même type (« Flèches 12 » + « flèches 15 ») n'en font qu'une (27).
 * Convertit aussi l'ancien carquois des armes. Renvoie true si quelque chose a changé.
 */
export function rangerMunitions(p: Perso) {
  if (!Array.isArray(p.inv)) return false;
  let change = false;
  const connues = clesConnues(p);
  // ancien carquois (a.mun) : rendu à l'inventaire
  (p.armes || []).forEach((a: any) => {
    if (!a || a.mun == null) return;
    const item = munitionDe(infoEmplacement(a));
    if (item && +a.mun > 0) ajouterMunitions(p, item, +a.mun);
    delete a.mun;
    change = true;
  });
  const garde: typeof p.inv = [];
  const parCle: Record<string, any> = {};
  for (const x of p.inv) {
    const cle = cleMunition(x.n);
    if (!connues.has(cle)) {
      garde.push(x);
      continue;
    }
    // quantité écrite dans le nom (« flèches 15 ») ou lot du catalogue (« Flèches (20) » = 20 par lot)
    const lot = tailleLot(x.n),
      dansNom = /\s(\d+)\s*$/.exec(
        String(x.n)
          .replace(/\(.*?\)/g, "")
          .trim(),
      );
    const q = lot ? lot * (+x.q || 0) : dansNom ? +dansNom[1] * Math.max(1, +x.q || 1) : +x.q || 0;
    if (lot || dansNom) change = true;
    if (parCle[cle]) {
      parCle[cle].q = (+parCle[cle].q || 0) + q;
      change = true;
      continue;
    }
    const nom =
      cle === "fleche"
        ? "Flèches"
        : cle === "carreau"
          ? "Carreaux"
          : String(x.n)
              .replace(/\s+\d+\s*$/, "")
              .trim();
    if (nom !== x.n || q !== +x.q) change = true;
    parCle[cle] = { ...x, n: nom, q, c: "Munitions" };
    garde.push(parCle[cle]);
  }
  if (change) p.inv = garde;
  return change;
}
/** Une munition par tir, retirée de l'inventaire ; false s'il n'y en a plus. */
export function utiliserMunition(p: Perso, slot: number) {
  const a: any = p.armes && p.armes[slot];
  const w = infoEmplacement(a),
    item = munitionDe(w);
  if (!item) return true;
  rangerMunitions(p);
  const it = ligneMunition(p, item, false);
  if (!it || +it.q <= 0) {
    afficherMessage(`Plus de ${nomMunition(item)} pour ${w.n} : achètes-en ou ajoute-les à l'inventaire`);
    sauvegarder();
    return false;
  }
  it.q = +it.q - 1;
  a.tires = (+a.tires || 0) + 1; // projectiles tirés depuis le dernier ramassage
  sauvegarder();
  return true;
}
/** Après un combat, on retrouve la moitié des projectiles tirés (arrondi à l'inférieur). */
export function recupererMunitions(p: Perso, a: any) {
  const tires = +a.tires || 0;
  const n = Math.floor(tires / 2);
  if (tires) {
    const item = munitionDe(infoEmplacement(a));
    if (item && n) ajouterMunitions(p, item, n);
    a.tires = 0;
  }
  return { tires, n };
}
export function munitionsHTML(p: Perso, slot: number) {
  const a: any = p.armes && p.armes[slot];
  const w = infoEmplacement(a),
    item = munitionDe(w);
  if (!item) return "";
  const stock = stockMunition(p, item);
  const tires = +a.tires || 0;
  return `<div class="wammo"><span>${echapper(item)} : <b>${stock}</b> <small>(inventaire)</small></span>${
    tires
      ? `<button data-recup="${slot}" title="Après un combat, on retrouve la moitié des projectiles tirés (arrondi à l'inférieur)">Ramasser (+${Math.floor(tires / 2)} sur ${tires} tiré${tires > 1 ? "s" : ""})</button>`
      : ""
  }</div>`;
}
/** Objets utilisables depuis l'inventaire. */
export const utilisable = (n: string) => /^cataplasme/i.test(n);
export function utiliserObjet(p: Perso, i: number) {
  const it = p.inv![i];
  if (!it || !utilisable(it.n)) return;
  const r = lancerDesDegats("1d4");
  const avant = +p.pv || 0,
    soin = r ? r.total : 1;
  p.pv = Math.min(+p.pvMax || avant + soin, avant + soin);
  it.q = (+it.q || 1) - 1;
  if (it.q <= 0) p.inv!.splice(i, 1);
  sauvegarder();
  const txt = `${p.nom} utilise un cataplasme : 1d4 = ${soin}, PV ${avant} → ${p.pv}`;
  afficherMessage(txt);
  if (RESEAU.on) envoyerReseau({ t: "chat", text: txt, kind: "msg" });
  else ajouterEntreeLocale({ kind: "sys", text: txt } as any);
  afficherTout();
}

// ---------------------------------------------------------------- documents
type Doc = { id: string; titre: string; texte: string; img?: string };
const documents = (): Doc[] => (Array.isArray(PARTIE.docs) ? PARTIE.docs : (PARTIE.docs = []));
let docSel = "";
function afficherDocuments() {
  const box: HTMLElement = $("docBody");
  if (!box) return;
  const list = documents();
  const d = list.find((x) => x.id === docSel);
  box.innerHTML = `<div class="row" style="margin:0 0 8px"><button class="main" id="docNew">+ Nouveau document</button></div>
   <ul class="doclist">${
     list
       .map(
         (x) =>
           `<li><button class="bitem${x.id === docSel ? " sel" : ""}" data-doc="${echapper(x.id)}">${avatarDe(x.img, x.titre, "av sm")}<span class="bt"><b>${echapper(x.titre || "Sans titre")}</b><small>${echapper((x.texte || "").slice(0, 60))}</small></span></button></li>`,
       )
       .join("") ||
     `<li class="sub">Aucun document. Prépare ici les lettres, indices, affiches ou illustrations à montrer.</li>`
   }</ul>
   ${
     d
       ? `<div class="docedit"><label>Titre<input id="docTitre" value="${echapper(d.titre)}"></label>
      <label>Texte (facultatif)<textarea id="docTexte" rows="5">${echapper(d.texte)}</textarea></label>
      <div class="row" style="margin:0;align-items:center">${imageSure(d.img) ? `<img class="docimg" src="${imageSure(d.img)}" alt="">` : ""}<button id="docImg">${imageSure(d.img) ? "Changer l'image" : "Ajouter une image"}</button>${imageSure(d.img) ? `<button id="docImgDel">Retirer l'image</button>` : ""}</div>
      <div class="row"><button class="main" id="docShow">Montrer aux joueurs</button><button id="docDel">Supprimer</button></div></div>`
       : ""
   }`;
  $("docNew").onclick = () => {
    const x = { id: "d" + Date.now().toString(36), titre: "Nouveau document", texte: "" };
    list.unshift(x);
    docSel = x.id;
    sauvegarder();
    afficherDocuments();
    $("docTitre") && $("docTitre").select();
  };
  box
    .querySelectorAll("[data-doc]")
    .forEach((b: any) => (b.onclick = () => ((docSel = b.dataset.doc), afficherDocuments())));
  if (!d) return;
  $("docTitre").oninput = (e: any) => ((d.titre = e.target.value), sauvegarder());
  $("docTexte").oninput = (e: any) => ((d.texte = e.target.value), sauvegarder());
  $("docImg").onclick = async () => {
    const src = await choisirImage(900);
    if (!src) return;
    d.img = src;
    sauvegarder();
    afficherDocuments();
  };
  if ($("docImgDel")) $("docImgDel").onclick = () => (delete d.img, sauvegarder(), afficherDocuments());
  $("docDel").onclick = () => {
    PARTIE.docs = list.filter((x) => x !== d);
    docSel = "";
    sauvegarder();
    afficherDocuments();
  };
  $("docShow").onclick = () => {
    if (!RESEAU.on) return afficherMessage("« Montrer » fonctionne en partie réseau");
    envoyerReseau({
      t: "show",
      kind: "doc",
      id: d.id,
      label: d.titre,
      img: imageSure(d.img),
      desc: d.texte,
      type: "Document",
    });
    afficherMessage(`« ${d.titre} » montré aux joueurs`);
  };
}

// ---------------------------------------------------------------- mot de passe (MJ)
function afficherMotDePasse() {
  if (!$("passState")) return;
  $("passState").textContent = RESEAU.passOn
    ? "Un mot de passe protège la table."
    : "Aucun mot de passe : toute personne sur le réseau peut rejoindre en joueur.";
  $("passDel").disabled = !RESEAU.passOn;
}

// ---------------------------------------------------------------- initialisation
export function init_fluid() {
  // demander un jet (MJ)
  if ($("askPj")) {
    $("askPj").onchange = remplirCompetences;
    $("askSend").onclick = () => {
      demander();
      $("askBox").open = false;
    };
    $("askBox").addEventListener("toggle", afficherDemande);
    // fermer la demande : bouton « Annuler », croix du titre, ou après l'envoi
    $("askCancel").onclick = () => ($("askBox").open = false);
    // paliers de difficulté : remplissent le modificateur d'un clic
    const marquer = () =>
      document
        .querySelectorAll("[data-askmod]")
        .forEach((b: any) =>
          b.setAttribute("aria-pressed", String(+b.dataset.askmod === +$("askMod").value)),
        );
    document.querySelectorAll("[data-askmod]").forEach(
      (b: any) =>
        (b.onclick = () => {
          $("askMod").value = b.dataset.askmod;
          marquer();
        }),
    );
    $("askMod").addEventListener("input", marquer);
    evenements.afterApply.push(() => $("askBox").open && afficherDemande());
  }
  evenements.message.ask = recevoirDemande;
  evenements.message.toast = (m) => afficherMessage(m.text);
  evenements.afterApply.push(() => estMJ() && afficherDocuments());
  $("askGo").onclick = () => {
    const m = askEnCours;
    $("askOv").hidden = true;
    const p = m && PARTIE.persos.find((x) => x.id === m.pid);
    if (p) lancerJet(p, m.comp, +m.mod || 0, m.label);
  };
  $("askLater").onclick = () => ($("askOv").hidden = true);
  // documents (MJ)
  afficherDocuments();
  // mot de passe de la table (MJ, en réseau)
  afficherMotDePasse();
  evenements.passInfo.push(afficherMotDePasse);
  evenements.afterApply.push(afficherMotDePasse);
  $("passSet").onclick = () => {
    const v = $("passNew").value;
    if (v.length < 4) return afficherMessage("Au moins 4 caractères");
    envoyerReseau({ t: "setpass", pass: v });
    $("passNew").value = "";
    afficherMessage("Mot de passe défini");
  };
  $("passDel").onclick = () => {
    envoyerReseau({ t: "setpass", pass: "" });
    afficherMessage("Mot de passe retiré");
  };
  // revoir un document ou une créature montrés, depuis le journal
  $("jrList").addEventListener("click", (e: Event) => {
    const b = (e.target as any).closest("[data-revoir]");
    if (!b) return;
    const en = (PARTIE.journal || []).find((x: any) => x.id === b.dataset.revoir);
    if (en && en.show) evenements.message.show && evenements.message.show(en.show);
  });
  void CATEGORIES_OBJETS;
  void P;
}
