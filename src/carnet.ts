// Carnet : notes (privées ou partagées avec le groupe) et campagne du MJ
// (quêtes, intrigues, chronologie), reliées aux lieux de la carte et aux PNJ du bestiaire.
import { evenements } from "./bus";
import { bestiaire } from "./bestiary";
import { tousLesLieux, initCarte, lieuParId, selectionnerLieu } from "./map";
import { envoyerReseau } from "./net";
import { $, RESEAU, PARTIE, echapper, estMJ, selectionTous, sauvegarder, afficherMessage } from "./state";
import type { CampagneItem, NoteMJ } from "./types";
import { ajouterEntreeLocale } from "./journal";
import { nouvelleSpecialite } from "./magic";
import { afficherTout } from "./sheet";

const identifiantUnique = (p: string) => p + Date.now().toString(36) + Math.random().toString(36).slice(2, 5);
const moiCombat = () => (RESEAU.on ? RESEAU.cid : "local");
const monNom = () =>
  (RESEAU.on ? RESEAU.name : "") ||
  (estMJ() ? "MJ" : (PARTIE.persos[PARTIE.cur] && PARTIE.persos[PARTIE.cur].nom) || "Joueur");
const dateFr = (t: number) =>
  new Date(t).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });

/* ================= Notes ================= */
let scope: "prive" | "groupe" = "prive";
let noteSel: string | null = null;
let noteTimer: any = null;
/** Nouvelle note en cours d'écriture : rien n'est enregistré avant « Créer la note ». */
let brouillon: NoteMJ | null = null;
const brouillonVide = () => !brouillon || (!brouillon.titre.trim() && !brouillon.texte.trim());
/** Quitter le brouillon (autre note, autre onglet) : on demande seulement s'il contient du texte. */
function quitterBrouillon(): boolean {
  if (brouillon && !brouillonVide() && !confirm("Abandonner la note en cours d'écriture ?")) return false;
  brouillon = null;
  return true;
}

const notes = (): NoteMJ[] => PARTIE.notes || [];
const peutEditer = (n: NoteMJ) => n.owner === moiCombat() || n.portee === "groupe";
const peutSupprimer = (n: NoteMJ) => n.owner === moiCombat() || (estMJ() && n.portee === "groupe");

function enregistrerNote(n: NoteMJ) {
  n.maj = Date.now();
  if (RESEAU.on) envoyerReseau({ t: "note", note: n });
  sauvegarder();
}
export function afficherNotes() {
  afficherListeNotes();
  afficherEditeurNote();
}
function afficherListeNotes() {
  selectionTous("[data-nscope]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.nscope === scope)),
  );
  const q = $("nQ").value.trim().toLowerCase();
  const list = notes()
    .filter((n) =>
      scope === "groupe" ? n.portee === "groupe" : n.owner === moiCombat() && n.portee !== "groupe",
    )
    .filter((n) => !q || (n.titre + " " + n.texte).toLowerCase().includes(q))
    .sort((a, b) => b.maj - a.maj);
  $("nList").innerHTML = list.length
    ? list
        .map(
          (n) =>
            `<li><button class="${n.id === noteSel ? "sel" : ""}" data-nsel="${echapper(n.id)}"><b>${echapper(n.titre || "Sans titre")}</b><small>${echapper(n.auteur || "")} · ${dateFr(n.maj)}</small></button></li>`,
        )
        .join("")
    : `<li class="sub">${scope === "groupe" ? "Aucune note partagée pour l'instant." : "Aucune note personnelle."}</li>`;
}
function afficherBrouillon(box: HTMLElement, n: NoteMJ) {
  box.innerHTML = `<h3 class="h3" style="margin:0">Nouvelle note</h3>
   <label>Titre<input id="nTitre" value="${echapper(n.titre)}" placeholder="Ex. Le marchand de Port-Céleste"></label>
   <label>Texte<textarea id="nTexte" placeholder="Indices, noms, dettes, promesses…">${echapper(n.texte)}</textarea></label>
   <div class="row" style="margin:0">
    <label style="flex:1 1 200px">Visibilité<select id="nPortee"><option value="prive"${n.portee !== "groupe" ? " selected" : ""}>Privée (moi seul)</option><option value="groupe"${n.portee === "groupe" ? " selected" : ""}>Partagée avec le groupe</option></select></label>
   </div>
   <div class="row" style="margin:0">
    <button class="main" id="nCreer"${brouillonVide() ? " disabled" : ""}>Créer la note</button>
    <button id="nAnnuler">Annuler</button>
   </div>`;
  const maj = () => (($("nCreer") as HTMLButtonElement).disabled = brouillonVide());
  $("nTitre").oninput = (e: Event) => {
    n.titre = (e.target as any).value;
    maj();
  };
  $("nTexte").oninput = (e: Event) => {
    n.texte = (e.target as any).value;
    maj();
  };
  $("nPortee").onchange = (e: Event) => (n.portee = (e.target as any).value);
  $("nCreer").onclick = () => {
    if (brouillonVide()) return;
    n.titre = n.titre.trim() || "Sans titre";
    PARTIE.notes = [...notes(), n];
    brouillon = null;
    noteSel = n.id;
    scope = n.portee;
    enregistrerNote(n);
    afficherNotes();
    afficherMessage("Note créée");
  };
  $("nAnnuler").onclick = () => {
    if (!quitterBrouillon()) return;
    noteSel = null;
    afficherNotes();
  };
}
function afficherEditeurNote() {
  const box: HTMLElement = $("nEdit");
  if (brouillon) return afficherBrouillon(box, brouillon);
  const n = notes().find((x) => x.id === noteSel);
  if (!n) {
    box.innerHTML = `<p class="sub" style="margin:0">Choisis une note ou crée-en une. ${scope === "groupe" ? "Les notes du groupe sont visibles et modifiables par toute la table." : "Tes notes personnelles ne sont visibles que par toi."}</p>`;
    return;
  }
  if (!peutEditer(n)) {
    box.innerHTML = `<h3 class="h3" style="margin:0">${echapper(n.titre)}</h3><div class="ro">${echapper(n.texte)}</div>`;
    return;
  }
  box.innerHTML = `<label>Titre<input id="nTitre" value="${echapper(n.titre)}"></label>
   <label>Texte<textarea id="nTexte" placeholder="Indices, noms, dettes, promesses…">${echapper(n.texte)}</textarea></label>
   <div class="row" style="margin:0">
    ${n.owner === moiCombat() ? `<label style="flex:1 1 200px">Visibilité<select id="nPortee"><option value="prive"${n.portee !== "groupe" ? " selected" : ""}>Privée (moi seul)</option><option value="groupe"${n.portee === "groupe" ? " selected" : ""}>Partagée avec le groupe</option></select></label>` : `<span class="sub">Note de ${echapper(n.auteur || "?")}, partagée avec le groupe</span>`}
    ${peutSupprimer(n) ? `<button id="nDel">Supprimer</button>` : ""}
   </div>`;
  const later = () => {
    clearTimeout(noteTimer);
    noteTimer = setTimeout(() => enregistrerNote(n), 500);
  };
  $("nTitre").oninput = (e: Event) => {
    n.titre = (e.target as any).value;
    later();
    afficherListeNotes();
  };
  $("nTexte").oninput = (e: Event) => {
    n.texte = (e.target as any).value;
    later();
  };
  if ($("nPortee"))
    $("nPortee").onchange = (e: Event) => {
      n.portee = (e.target as any).value;
      enregistrerNote(n);
      scope = n.portee;
      afficherNotes();
    };
  if ($("nDel"))
    $("nDel").onclick = (e: Event) => {
      const b = e.currentTarget as any;
      if (!b.dataset.arm) {
        b.dataset.arm = "1";
        b.textContent = "Confirmer la suppression";
        return;
      }
      PARTIE.notes = notes().filter((x) => x.id !== n.id);
      if (RESEAU.on) envoyerReseau({ t: "noteDel", id: n.id });
      noteSel = null;
      sauvegarder();
      afficherNotes();
    };
}

/* ================= Campagne ================= */
let ctype: CampagneItem["type"] = "quete";
let campSel: string | null = null;
const STATUTS = ["en cours", "terminée", "échouée", "abandonnée"];
const classeStatut = (s?: string) =>
  s === "en cours" ? "encours" : s === "terminée" ? "terminee" : s === "échouée" ? "echouee" : "";
const camp = (): CampagneItem[] => PARTIE.campagne || [];
const elementCampagneVisible = () => camp().filter((c) => estMJ() || c.visible);
const TYPE_LBL = { quete: "Quête", intrigue: "Intrigue", evenement: "Événement" };

export function afficherCampagne() {
  afficherListeCampagne();
  afficherEditeurCampagne();
}
function afficherListeCampagne() {
  if (!estMJ() && ctype === "intrigue") ctype = "quete";
  selectionTous("[data-ctype]").forEach((b) =>
    b.setAttribute("aria-pressed", String(b.dataset.ctype === ctype)),
  );
  let list = elementCampagneVisible().filter((c) => c.type === ctype);
  if (ctype === "quete")
    list = list.sort(
      (a, b) => STATUTS.indexOf(a.statut || "en cours") - STATUTS.indexOf(b.statut || "en cours"),
    );
  $("cpList").innerHTML = list.length
    ? list
        .map(
          (c) =>
            `<li><button class="${c.id === campSel ? "sel" : ""}" data-csel="${echapper(c.id)}"><b>${echapper(c.titre || "Sans titre")}</b><small>${c.type === "quete" ? `<span class="status ${classeStatut(c.statut)}">${echapper(c.statut || "en cours")}</span> ` : ""}${c.type === "evenement" && c.date ? echapper(c.date) + " · " : ""}${estMJ() ? (c.visible ? "visible des joueurs" : "secret") : ""}</small></button></li>`,
        )
        .join("")
    : `<li class="sub">${ctype === "evenement" ? "La chronologie est vide." : ctype === "quete" ? "Aucune quête." : "Aucune intrigue."}</li>`;
}
function pastillesLieux(ids: string[]) {
  return ids
    .map((id) => lieuParId(id))
    .filter(Boolean)
    .map((p) => `<button class="chip2 linkish" data-goplace="${echapper(p!.id)}">${echapper(p!.n)}</button>`)
    .join(" ");
}
function afficherEditeurCampagne() {
  const c = elementCampagneVisible().find((x) => x.id === campSel);
  const box: HTMLElement = $("cpEdit");
  if (!c) {
    box.innerHTML = `<p class="sub" style="margin:0">${estMJ() ? "Choisis un élément ou ajoute-en un. Coche « visible des joueurs » pour le partager." : "Les quêtes et événements partagés par le MJ apparaissent ici."}</p>`;
    return;
  }
  if (!estMJ()) {
    box.innerHTML = `<h3 class="h3" style="margin:0">${echapper(c.titre)}</h3>
     ${c.type === "quete" ? `<p style="margin:0"><span class="status ${classeStatut(c.statut)}">${echapper(c.statut || "en cours")}</span></p>` : ""}
     ${c.date ? `<p class="sub" style="margin:0">${echapper(c.date)}</p>` : ""}
     <div class="ro">${echapper(c.texte)}</div>
     ${c.type === "quete" ? objectifsQueteHTML(c, false) + recompensesHTML(c) : ""}
     ${c.lieux.length ? `<div class="chips">${pastillesLieux(c.lieux)}</div>` : ""}`;
    return;
  }
  const places = tousLesLieux()
    .slice()
    .sort((a, b) => a.n.localeCompare(b.n));
  const best = bestiaire();
  box.innerHTML = `<label>Titre<input id="cpTitre" value="${echapper(c.titre)}"></label>
   <div class="row" style="margin:0">
    ${c.type === "quete" ? `<label style="flex:1 1 160px">Statut<select id="cpStatut">${STATUTS.map((s) => `<option${s === (c.statut || "en cours") ? " selected" : ""}>${s}</option>`).join("")}</select></label>` : ""}
    ${c.type !== "quete" ? `<label style="flex:1 1 200px">Date dans le monde<input id="cpDate" value="${echapper(c.date || "")}" placeholder="ex. 3e jour du printemps"></label>` : ""}
    <label class="chk" style="flex:1 1 200px"><input type="checkbox" id="cpVis"${c.visible ? " checked" : ""}> Visible des joueurs</label>
   </div>
   <label>Description<textarea id="cpTexte" placeholder="Objectifs, indices, conséquences…">${echapper(c.texte)}</textarea></label>
   ${c.type === "quete" ? objectifsQueteHTML(c, true) + recompenseForm(c) + recompensesHTML(c) : ""}
   <div><b class="sub">Lieux liés</b><div class="checklist">${places.map((p) => `<label class="chk"><input type="checkbox" data-cplieu="${echapper(p.id)}"${c.lieux.includes(p.id) ? " checked" : ""}> ${echapper(p.n)}</label>`).join("")}</div></div>
   <div><b class="sub">PNJ liés</b><div class="checklist">${best.length ? best.map((b) => `<label class="chk"><input type="checkbox" data-cppnj="${echapper(b.id)}"${c.pnj.includes(b.id) ? " checked" : ""}> ${echapper(b.nom)}</label>`).join("") : `<span class="sub">Bestiaire vide</span>`}</div></div>
   <div class="row" style="margin:0"><button id="cpDel">Supprimer</button></div>`;
  const upd = () => {
    sauvegarder();
    afficherListeCampagne();
  };
  $("cpTitre").oninput = (e: Event) => ((c.titre = (e.target as any).value), upd());
  if (c.type === "quete") brancherQuete(c, box);
  $("cpTexte").oninput = (e: Event) => ((c.texte = (e.target as any).value), sauvegarder());
  if ($("cpStatut")) $("cpStatut").onchange = (e: Event) => ((c.statut = (e.target as any).value), upd());
  if ($("cpDate")) $("cpDate").oninput = (e: Event) => ((c.date = (e.target as any).value), upd());
  $("cpVis").onchange = (e: Event) => ((c.visible = (e.target as any).checked), upd());
  box.querySelectorAll<HTMLInputElement>("[data-cplieu]").forEach((cb) =>
    cb.addEventListener("change", () => {
      c.lieux = cb.checked
        ? [...new Set([...c.lieux, cb.dataset.cplieu!])]
        : c.lieux.filter((x) => x !== cb.dataset.cplieu);
      sauvegarder();
    }),
  );
  box.querySelectorAll<HTMLInputElement>("[data-cppnj]").forEach((cb) =>
    cb.addEventListener("change", () => {
      c.pnj = cb.checked
        ? [...new Set([...c.pnj, cb.dataset.cppnj!])]
        : c.pnj.filter((x) => x !== cb.dataset.cppnj);
      sauvegarder();
    }),
  );
  $("cpDel").onclick = (e: Event) => {
    const b = e.currentTarget as any;
    if (!b.dataset.arm) {
      b.dataset.arm = "1";
      b.textContent = "Confirmer la suppression";
      return;
    }
    PARTIE.campagne = camp().filter((x) => x.id !== c.id);
    campSel = null;
    sauvegarder();
    afficherCampagne();
  };
}
/* ---------- Quêtes : objectifs et récompenses (compétences spéciales de fin de quête) ---------- */
function objectifsQueteHTML(c: CampagneItem, mj: boolean) {
  const l = c.objectifs || [];
  if (!mj && !l.length) return "";
  const fait = l.filter((o) => o.fait).length;
  return `<div class="qobj"><b class="sub">Objectifs${l.length ? ` (${fait}/${l.length})` : ""}</b><ul>${l
    .map(
      (o, i) =>
        `<li class="${o.fait ? "ok" : ""}">${mj ? `<label class="chk"><input type="checkbox" data-qfait="${i}"${o.fait ? " checked" : ""}> ${echapper(o.t)}</label><button class="die" data-qdel="${i}" aria-label="Retirer l'objectif">✕</button>` : `${o.fait ? "✔" : "○"} ${echapper(o.t)}`}</li>`,
    )
    .join(
      "",
    )}</ul>${mj ? `<div class="row" style="margin:4px 0 0"><input id="qNew" placeholder="Nouvel objectif…" style="flex:1"><button id="qAdd">Ajouter</button></div>` : ""}</div>`;
}
function recompensesHTML(c: CampagneItem) {
  const l = c.recompenses || [];
  if (!l.length) return "";
  return `<div class="qrec"><b class="sub">Récompenses</b><ul>${l
    .map((r) => `<li>🏅 <b>${echapper(r.nom)}</b> (${r.score} %) — ${echapper(r.persos.join(", "))}</li>`)
    .join("")}</ul></div>`;
}
function recompenseForm(c: CampagneItem) {
  const g = PARTIE.regles.groupe || "";
  return `<details class="qform"${c.statut === "terminée" ? " open" : ""}><summary>🏅 Fin de quête : donner une compétence spéciale</summary>
   <div class="row" style="align-items:end;margin:6px 0 0">
    <label style="flex:2 1 200px">Compétence spéciale<input id="qSpec" placeholder="ex. Connaissance des Môns"></label>
    <label style="flex:0 1 110px">Score (%)<input type="number" id="qScore" min="1" max="90" value="30"></label>
   </div>
   <div class="checklist">${PARTIE.persos
     .map(
       (p: any) =>
         `<label class="chk"><input type="checkbox" data-qp="${echapper(p.id)}"${!g || (p.groupe || "") === g ? " checked" : ""}> ${echapper(p.nom || "Sans nom")}${p.groupe ? ` <small class="sub">(${echapper(p.groupe)})</small>` : ""}</label>`,
     )
     .join("")}</div>
   <div class="row"><button class="main" id="qGive">Donner et terminer la quête</button></div>
   <p class="note" style="margin:0">La compétence est ajoutée aux compétences spéciales de chaque personnage coché, et annoncée dans le journal.</p></details>`;
}
function brancherQuete(c: CampagneItem, box: HTMLElement) {
  const after = () => (sauvegarder(), afficherEditeurCampagne(), afficherListeCampagne());
  const add = () => {
    const t = ($("qNew") as HTMLInputElement).value.trim();
    if (!t) return;
    c.objectifs = [...(c.objectifs || []), { t, fait: false }];
    after();
    ($("qNew") as HTMLInputElement).focus();
  };
  $("qAdd").onclick = add;
  $("qNew").onkeydown = (e: KeyboardEvent) => e.key === "Enter" && add();
  box.querySelectorAll<HTMLInputElement>("[data-qfait]").forEach((cb) =>
    cb.addEventListener("change", () => {
      c.objectifs![+cb.dataset.qfait!].fait = cb.checked;
      after();
    }),
  );
  box
    .querySelectorAll<HTMLInputElement>("[data-qdel]")
    .forEach(
      (b) =>
        (b.onclick = () => ((c.objectifs = c.objectifs!.filter((_, i) => i !== +b.dataset.qdel!)), after())),
    );
  $("qGive").onclick = () => {
    const nom = ($("qSpec") as HTMLInputElement).value.trim(),
      score = Math.max(1, Math.min(90, +($("qScore") as HTMLInputElement).value || 30));
    if (!nom) return afficherMessage("Indique le nom de la compétence spéciale");
    const ids = [...box.querySelectorAll("[data-qp]:checked")].map((x: any) => x.dataset.qp);
    const persos = PARTIE.persos.filter((p) => ids.includes(p.id));
    if (!persos.length) return afficherMessage("Coche au moins un personnage");
    persos.forEach((p) => {
      if (!p.specs.some((s) => s.nom.toLowerCase() === nom.toLowerCase()))
        p.specs.push(
          nouvelleSpecialite({ nom, fixe: score, desc: `Gagnée à la fin de la quête « ${c.titre} »` }),
        );
    });
    c.recompenses = [
      ...(c.recompenses || []),
      { nom, score, persos: persos.map((p) => p.nom || "Sans nom") },
    ];
    c.statut = "terminée";
    const txt = `🏅 Quête terminée : « ${c.titre} » — ${persos.map((p) => p.nom).join(", ")} ${persos.length > 1 ? "gagnent" : "gagne"} la compétence spéciale « ${nom} » (${score} %)`;
    if (RESEAU.on) envoyerReseau({ t: "magie", text: txt });
    else ajouterEntreeLocale({ kind: "sys", text: txt } as any);
    sauvegarder();
    afficherTout();
    afficherCampagne();
    afficherMessage("Compétence donnée, quête terminée");
  };
}

/** Bloc « Campagne » affiché dans la fiche d'un lieu de la carte. */
export function liensCampagneHTML(placeId: string) {
  const items = elementCampagneVisible().filter((c) => c.lieux.includes(placeId));
  if (!items.length) return "";
  return `<h3 class="h3">Campagne</h3><ul class="rels">${items
    .map(
      (c) =>
        `<li><button class="linkish" data-camp="${echapper(c.id)}">${echapper(c.titre || "Sans titre")}</button> <span class="sub">${TYPE_LBL[c.type]}${c.type === "quete" ? " · " + echapper(c.statut || "en cours") : ""}</span></li>`,
    )
    .join("")}</ul>`;
}
export function brancherLiensCampagne(box: HTMLElement) {
  box
    .querySelectorAll<HTMLInputElement>("[data-camp]")
    .forEach((b) => (b.onclick = () => ouvrirElementCampagne(b.dataset.camp!)));
}
export function ouvrirElementCampagne(id: string) {
  const c = camp().find((x) => x.id === id);
  if (!c) return;
  ctype = c.type;
  campSel = id;
  location.hash = "#carnet";
  afficherCampagne();
}

export function afficherCarnet() {
  afficherNotes();
  afficherCampagne();
}

export function init_carnet() {
  selectionTous("[data-nscope]").forEach(
    (b) =>
      (b.onclick = () => {
        if (!quitterBrouillon()) return;
        scope = b.dataset.nscope;
        noteSel = null;
        afficherNotes();
      }),
  );
  $("nQ").oninput = afficherListeNotes;
  $("nList").onclick = (e: Event) => {
    const b = (e.target as any).closest("[data-nsel]");
    if (!b || !quitterBrouillon()) return;
    noteSel = b.dataset.nsel;
    afficherNotes();
  };
  $("nNew").onclick = () => {
    if (!quitterBrouillon()) return;
    // brouillon : enregistré seulement avec « Créer la note », oublié avec « Annuler »
    brouillon = {
      id: identifiantUnique("n"),
      owner: moiCombat(),
      auteur: monNom(),
      portee: scope,
      titre: "",
      texte: "",
      maj: Date.now(),
    };
    noteSel = null;
    afficherNotes();
    $("nTitre").focus();
  };
  selectionTous("[data-ctype]").forEach(
    (b) =>
      (b.onclick = () => {
        ctype = b.dataset.ctype;
        campSel = null;
        afficherCampagne();
      }),
  );
  $("cpList").onclick = (e: Event) => {
    const b = (e.target as any).closest("[data-csel]");
    if (!b) return;
    campSel = b.dataset.csel;
    afficherCampagne();
  };
  $("cpEdit").addEventListener("click", (e: Event) => {
    const b = (e.target as any).closest("[data-goplace]");
    if (!b) return;
    location.hash = "#carte";
    setTimeout(() => {
      initCarte();
      selectionnerLieu(b.dataset.goplace, true);
    }, 80);
  });
  $("cpNew").onclick = () => {
    const c: CampagneItem = {
      id: identifiantUnique("q"),
      type: ctype,
      titre: TYPE_LBL[ctype] + " sans titre",
      statut: ctype === "quete" ? "en cours" : undefined,
      date: "",
      texte: "",
      lieux: [],
      pnj: [],
      visible: false,
    };
    PARTIE.campagne = [...camp(), c];
    campSel = c.id;
    sauvegarder();
    afficherCampagne();
    $("cpTitre").select();
    afficherMessage("Élément ajouté (secret tant que « visible » n'est pas coché)");
  };
  evenements.afterApply.push(() => {
    if (!$("view-carnet").hidden) afficherCarnet();
  });
  evenements.modeChange.push(() => {
    if (!$("view-carnet").hidden) afficherCarnet();
  });
}
