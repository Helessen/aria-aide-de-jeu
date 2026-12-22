import { afficherGroupes } from "./groupes";
// Outils du MJ : sauvegardes de la partie, générateurs (noms, PNJ, rumeurs, butin), impression des fiches.
import { evenements } from "./bus";
import { bestiaire, afficherBestiaire } from "./bestiary";
import { ARMES, OBJETS, PROTECTIONS } from "./data/catalogue";
import {
  CARACTERES,
  CREATURES_GEN,
  METIERS,
  MOTIVATIONS,
  REGIONS,
  RUMEURS,
  SECRETS,
  TRAITS,
} from "./data/generateurs";
import { formaterPrix } from "./equipment";
import { ajouterEntreeLocale } from "./journal";
import { lieuParId } from "./map";
import { envoyerReseau } from "./net";
import { imprimerFiches } from "./print";
import { $, CLE_STOCKAGE, RESEAU, P, PARTIE, echapper, sauvegarder, afficherMessage } from "./state";

const pick = <T>(a: T[]): T => a[Math.floor(Math.random() * a.length)];
const region = () => REGIONS[+$("genRegion").value] || REGIONS[0];
const nomComplet = (r = region()) => `${pick(r.prenoms)} ${pick(r.noms)}`;

/* ================= Sauvegardes ================= */
/** Télécharge un fichier .json nommé comme les sauvegardes datées (il peut aller dans « sauvegardes/ »). */
export function telechargerPartie(contenu: unknown) {
  const d = new Date(),
    z = (n: number) => String(n).padStart(2, "0");
  const nom = `partie_${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}_${z(d.getHours())}-${z(d.getMinutes())}_telechargement.json`;
  const url = URL.createObjectURL(new Blob([JSON.stringify(contenu, null, 1)], { type: "application/json" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
  afficherMessage(`Partie téléchargée : ${nom}`);
}
let backups: { file: string; size: number }[] = [];
const libelleFichier = (f: string) => {
  const m = f.match(/^partie_(\d{4})-(\d{2})-(\d{2})_(\d{2})-(\d{2})(?:-\d{2})?(?:_(.*))?\.json$/);
  if (!m) return f;
  return `${m[3]}/${m[2]}/${m[1]} à ${m[4]}h${m[5]}${m[6] ? " · " + m[6].replace(/-/g, " ") : ""}`;
};
export function afficherSauvegardes() {
  const box: HTMLElement = $("bkBody");
  if (!RESEAU.on) {
    box.innerHTML = `<p class="note" style="margin-top:0">Hors ligne, la partie est gardée dans ce navigateur. Exporte-la pour la sauvegarder ou la déplacer. Quand la partie tourne sur ton serveur (lancer-partie.bat), les sauvegardes datées sont automatiques.</p>
     <div class="row"><button class="main" id="bkDl">Télécharger la partie (.json)</button><button id="bkExport">Copier toute la partie (JSON)</button><label class="filebtn">Importer une partie (.json)<input type="file" id="bkImport" accept=".json,application/json"></label></div>`;
    $("bkDl").onclick = () => telechargerPartie(PARTIE);
    $("bkExport").onclick = async () => {
      try {
        await navigator.clipboard.writeText(JSON.stringify(PARTIE));
        afficherMessage("Partie copiée : colle-la dans un fichier .json");
      } catch (e) {
        afficherMessage("Copie refusée par le navigateur");
      }
    };
    $("bkImport").onchange = async (e: Event) => {
      const f = (e.target as any).files[0];
      (e.target as any).value = "";
      if (!f) return;
      try {
        const d = JSON.parse(await f.text());
        if (!d || !Array.isArray(d.persos)) throw 0;
        localStorage.setItem(CLE_STOCKAGE, JSON.stringify(d));
        afficherMessage("Partie importée : rechargement…");
        setTimeout(() => location.reload(), 600);
      } catch (err) {
        afficherMessage("Fichier de partie invalide");
      }
    };
    return;
  }
  box.innerHTML = `<p class="note" style="margin-top:0">Une sauvegarde datée est faite au lancement du serveur, toutes les 20 minutes si la partie a changé, et avant chaque restauration. Elles sont dans le dossier « sauvegardes ».</p>
   <div class="row" style="margin:0"><input id="bkLabel" placeholder="Nom (ex. fin séance 3)" style="flex:1 1 180px" aria-label="Nom de la sauvegarde"><button class="main" id="bkNow">Sauvegarder maintenant</button><button id="bkDl">Télécharger la partie (.json)</button></div>
   <ul class="bklist">${
     backups.length
       ? backups
           .map(
             (b) =>
               `<li><span>${echapper(libelleFichier(b.file))} <small class="sub">${Math.max(1, Math.round(b.size / 1024))} Ko</small></span><button data-restore="${echapper(b.file)}">Restaurer</button></li>`,
           )
           .join("")
       : `<li class="sub">Aucune sauvegarde pour l'instant.</li>`
   }</ul>`;
  $("bkNow").onclick = () => envoyerReseau({ t: "backup", label: $("bkLabel").value.trim() || "manuelle" });
  // la partie complète vient du serveur (notes privées des joueurs comprises), sans mot de passe ni code MJ
  $("bkDl").onclick = () => envoyerReseau({ t: "exportPartie" });
  box.querySelectorAll<HTMLInputElement>("[data-restore]").forEach(
    (b) =>
      (b.onclick = () => {
        if (!b.dataset.arm) {
          b.dataset.arm = "1";
          b.textContent = "Confirmer : remplacer la partie";
          setTimeout(() => {
            delete b.dataset.arm;
            b.textContent = "Restaurer";
          }, 5000);
          return;
        }
        envoyerReseau({ t: "restore", file: b.dataset.restore });
      }),
  );
}

/* ================= Générateurs ================= */
type Gen = { titre: string; texte: string; pnj?: any };
let results: Gen[] = [];

function genererNoms(): Gen {
  const r = region();
  return { titre: `Noms · ${r.n}`, texte: Array.from({ length: 6 }, () => nomComplet(r)).join(" · ") };
}
function genererPnj(): Gen {
  const r = region(),
    nom = nomComplet(r),
    metier = pick(METIERS),
    trait = pick(TRAITS),
    car = pick(CARACTERES),
    mot = pick(MOTIVATIONS),
    sec = pick(SECRETS);
  const texte = `${nom}, ${metier}, ${car}, avec ${trait}. Motivation : ${mot}. Secret : ${sec}.`;
  return {
    titre: `PNJ · ${r.n}`,
    texte,
    pnj: {
      nom,
      kind: "PNJ",
      desc: `${metier}, ${car}, avec ${trait}.`,
      capa: `Motivation : ${mot}. Secret : ${sec}.`,
      lieu: r.lieux[0] || "",
    },
  };
}
function genererRumeur(): Gen {
  const r = region();
  const lieu = lieuParId(pick(r.lieux));
  const t = pick(RUMEURS)
    .replace("{lieu}", lieu ? lieu.n : r.n)
    .replace("{creature}", pick(CREATURES_GEN))
    .replace("{pnj}", nomComplet(r));
  return { titre: `Rumeur · ${r.n}`, texte: t };
}
function genererButin(): Gen {
  const taille = pick([1, 1, 2, 3]);
  const rois = Math.round((Math.random() * 400 + 20) * taille);
  const objets = Array.from(
    { length: taille },
    () => pick(OBJETS.filter((o) => o.c !== "Montures et véhicules")).n,
  );
  if (Math.random() < 0.3) objets.push(pick(ARMES).n);
  if (Math.random() < 0.1) objets.push(pick(PROTECTIONS).n);
  return { titre: "Butin", texte: `${formaterPrix(rois)} · ${[...new Set(objets)].join(", ")}` };
}
const GENS: Record<string, () => Gen> = {
  noms: genererNoms,
  pnj: genererPnj,
  rumeur: genererRumeur,
  butin: genererButin,
};

function afficherGenerateur() {
  $("genList").innerHTML = results.length
    ? results
        .map(
          (g, i) => `<li><b>${echapper(g.titre)}</b><span>${echapper(g.texte)}</span><div class="gact">
       <button data-gcopy="${i}">Copier</button>
       <button data-gjr="${i}">Lire à la table (journal)</button>
       ${g.pnj ? `<button data-gbest="${i}">Ajouter au bestiaire</button>` : ""}</div></li>`,
        )
        .join("")
    : `<li class="sub">Choisis une région puis un générateur.</li>`;
}

/* ================= Impression ================= */
export function afficherListeImpression() {
  $("prList").innerHTML = PARTIE.persos
    .map(
      (p, i) =>
        `<label class="chk"><input type="checkbox" data-pr="${i}"${i === PARTIE.cur ? " checked" : ""}> ${echapper(p.nom || "Sans nom")}${p.metier ? ` <span class="sub">${echapper(p.metier)}</span>` : ""}</label>`,
    )
    .join("");
}

export function afficherOutils() {
  afficherGroupes();
  afficherSauvegardes();
  afficherGenerateur();
  afficherListeImpression();
  if (RESEAU.on) envoyerReseau({ t: "backups" });
}

export function init_outils() {
  $("genRegion").innerHTML = REGIONS.map((r, i) => `<option value="${i}">${echapper(r.n)}</option>`).join("");
  document.querySelectorAll("[data-gen]").forEach(
    (b: any) =>
      (b.onclick = () => {
        results.unshift(GENS[b.dataset.gen]());
        results = results.slice(0, 20);
        afficherGenerateur();
      }),
  );
  $("genList").addEventListener("click", async (e: Event) => {
    const b = (e.target as any).closest("button");
    if (!b) return;
    const g = results[+(b.dataset.gcopy ?? b.dataset.gjr ?? b.dataset.gbest)];
    if (!g) return;
    if (b.dataset.gcopy != null) {
      try {
        await navigator.clipboard.writeText(g.texte);
        afficherMessage("Copié");
      } catch (err) {
        afficherMessage("Copie refusée par le navigateur");
      }
    }
    if (b.dataset.gjr != null) {
      if (RESEAU.on) envoyerReseau({ t: "chat", kind: "desc", text: g.texte });
      else ajouterEntreeLocale({ kind: "desc", who: "MJ", text: g.texte });
      afficherMessage("Ajouté au journal de table");
    }
    if (b.dataset.gbest != null && g.pnj) {
      bestiaire().push(
        Object.assign(
          { id: "b" + Date.now(), pv: 10, prot: 0, att: 40, arme: "", deg: "1d6", revele: false },
          g.pnj,
        ),
      );
      sauvegarder();
      afficherBestiaire();
      afficherMessage(`${g.pnj.nom} ajouté au bestiaire`);
    }
  });
  $("prGo").onclick = () =>
    imprimerFiches(
      [...document.querySelectorAll("[data-pr]:checked")]
        .map((c: any) => PARTIE.persos[+c.dataset.pr])
        .filter(Boolean),
    );
  $("pPrint").onclick = () => imprimerFiches([P()]);
  evenements.message.exportPartie = (m) => telechargerPartie({ state: m.state });
  evenements.message.backups = (m) => {
    backups = m.list || [];
    if (m.done) afficherMessage("Sauvegarde faite");
    if (m.restored) afficherMessage("Partie restaurée");
    if (m.error) afficherMessage(m.error);
    if (!$("view-outils").hidden) afficherSauvegardes();
  };
}
