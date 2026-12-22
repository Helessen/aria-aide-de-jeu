import { ajouterCombattant } from "./combat";
import { ARMES } from "./data/catalogue";
import { EXEMPLES_BESTIAIRE } from "./data/bestiaire";
import { lancerD100 } from "./dice";
import { degatsCritiques, texteEchecCritique, afficherDegats, montrerDegats, armeParNom } from "./equipment";
import { tousLesLieux, lieuParId } from "./map";
import { $, RESEAU, PARTIE, borner, echapper, estMJ, selection, sauvegarder, afficherMessage } from "./state";
import { evenements } from "./bus";
import { avatarDe, choisirImage, imageSure } from "./images";
import { montrerCreature } from "./show";

export let selectionBestiaire: any;
export function choisirSelectionBestiaire(v: any) {
  selectionBestiaire = v;
}
export function bestiaire() {
  if (!PARTIE.best)
    PARTIE.best = [
      {
        id: "b1",
        nom: "Loup affamé (exemple)",
        kind: "Créature",
        pv: 8,
        prot: 0,
        att: 50,
        arme: "Morsure",
        deg: "1d6",
        capa: "Chasse en meute.",
        desc: "Exemple générique à adapter.",
        lieu: "",
        revele: false,
      },
      {
        id: "b2",
        nom: "Bandit de grand chemin (exemple)",
        kind: "PNJ",
        pv: 10,
        prot: 1,
        att: 45,
        arme: "Gourdin",
        deg: "1d6",
        capa: "Discrétion 50 %",
        desc: "Exemple générique à adapter.",
        lieu: "",
        revele: false,
      },
      {
        id: "b3",
        nom: "Garde de la cité (exemple)",
        kind: "PNJ",
        pv: 12,
        prot: 4,
        att: 55,
        arme: "Épée",
        deg: "1d6+1",
        capa: "Perception 50 %",
        desc: "Exemple générique à adapter.",
        lieu: "aria",
        revele: false,
      },
      ...exemples(),
    ];
  return PARTIE.best;
}
const exemples = () =>
  EXEMPLES_BESTIAIRE.map((x, i) => ({
    id: "bx" + i + Math.random().toString(36).slice(2, 6),
    lieu: "",
    ...x,
  }));
/** Ajoute les exemples absents (par nom) ; renvoie le nombre ajouté. */
export function ajouterExemples() {
  const list = bestiaire();
  const has = new Set(list.map((b) => String(b.nom).toLowerCase()));
  const add = exemples().filter((x) => !has.has(x.nom.toLowerCase()));
  list.push(...add);
  return add.length;
}
/** Une fois par partie, le MJ reçoit les exemples dans un bestiaire déjà existant. */
function assurerExemples() {
  if (
    estMJ() &&
    PARTIE.regles &&
    PARTIE.regles.bestEx &&
    !PARTIE.regles.bestEx2 &&
    !(RESEAU.on && !RESEAU.synced)
  ) {
    // ajout de l'arme secondaire aux exemples déjà présents (ex. la dague du bandit archer)
    const ex = exemples();
    bestiaire().forEach((b: any) => {
      const x: any = ex.find((e) => e.nom.toLowerCase() === String(b.nom).toLowerCase());
      if (x && x.arme2 && !b.arme2) Object.assign(b, { arme2: x.arme2, deg2: x.deg2, att2: x.att2 });
    });
    PARTIE.regles.bestEx2 = 1;
    sauvegarder();
  }
  if (
    estMJ() &&
    PARTIE.regles &&
    PARTIE.regles.bestEx &&
    !PARTIE.regles.bestEx3 &&
    !(RESEAU.on && !RESEAU.synced)
  ) {
    // taille sur le plateau et boss des exemples déjà présents
    const ex = exemples();
    bestiaire().forEach((b: any) => {
      const x: any = ex.find((e) => e.nom.toLowerCase() === String(b.nom).toLowerCase());
      if (x && b.taille == null && x.taille) b.taille = x.taille;
      if (x && b.boss == null && x.boss) b.boss = true;
    });
    PARTIE.regles.bestEx3 = 1;
    sauvegarder();
  }
  if (
    estMJ() &&
    PARTIE.regles &&
    PARTIE.regles.bestEx &&
    !PARTIE.regles.bestEx4 &&
    !(RESEAU.on && !RESEAU.synced)
  ) {
    // vitesse des exemples déjà présents
    const ex = exemples();
    bestiaire().forEach((b: any) => {
      const x: any = ex.find((e) => e.nom.toLowerCase() === String(b.nom).toLowerCase());
      if (x && b.depl == null && x.depl) b.depl = x.depl;
    });
    PARTIE.regles.bestEx4 = 1;
    sauvegarder();
  }
  if (!estMJ() || (PARTIE.regles && PARTIE.regles.bestEx)) return;
  if (RESEAU.on && !RESEAU.synced) return; // attendre l'état du serveur
  const n = ajouterExemples();
  PARTIE.regles.bestEx = 1;
  PARTIE.regles.bestEx2 = 1;
  PARTIE.regles.bestEx3 = 1;
  PARTIE.regles.bestEx4 = 1;
  sauvegarder();
  if (n) {
    afficherBestiaire();
    afficherMessage(`${n} créatures d'exemple ajoutées au bestiaire`);
  }
}
export const nomDuLieu = (id: string) => {
  const p = id && lieuParId(id);
  return p ? p.n : "";
};
export function afficherBestiaire() {
  const mj = estMJ(),
    q = $("bQ").value.trim().toLowerCase(),
    k = $("bKind").value;
  const list = bestiaire().filter(
    (b) => (mj || b.revele) && (!k || b.kind === k) && (!q || b.nom.toLowerCase().includes(q)),
  );
  $("bList").innerHTML = list.length
    ? list
        .map(
          (b) =>
            `<li><button class="bitem${b.id === selectionBestiaire ? " sel" : ""}" data-bsel="${echapper(b.id)}">${avatarDe(b.img, b.nom, "av sm")}<span class="bt"><b>${echapper(b.nom)}</b><small>${echapper(b.kind)}${b.lieu ? " · " + echapper(nomDuLieu(b.lieu)) : ""}${mj ? (b.revele ? " · 👁 révélée" : " · cachée") : ""}${mj ? ` · PV ${b.pv} · att. ${b.att} %` : ""}</small></span></button></li>`,
        )
        .join("")
    : `<li class="sub">Aucune fiche.</li>`;
  const b = bestiaire().find((x) => x.id === selectionBestiaire && (mj || x.revele)),
    box: HTMLElement = $("bEdit");
  if (!b) {
    box.innerHTML = `<p class="sub" style="margin:0">Choisis une fiche dans la liste${mj ? " ou crée-en une nouvelle" : ""}.</p>`;
    return;
  }
  if (!mj) {
    box.innerHTML = `${imageSure(b.img) ? `<img class="bimg" src="${imageSure(b.img)}" alt="${echapper(b.nom)}">` : ""}<h2 class="big2">${echapper(b.nom)}</h2><p class="lede">${echapper(b.kind)}${b.lieu ? " · " + echapper(nomDuLieu(b.lieu)) : ""}</p>${b.desc ? `<p class="desc">${echapper(b.desc)}</p>` : ""}`;
    return;
  }
  const places = tousLesLieux()
    .slice()
    .sort((a, c) => a.n.localeCompare(c.n));
  box.innerHTML = `<div class="bimgbox">${avatarDe(b.img, b.nom, "bimg")}<div class="col">
   <button id="bImg">${imageSure(b.img) ? "Changer l'image" : "Ajouter une image"}</button>
   ${imageSure(b.img) ? `<button id="bImgDel">Retirer l'image</button>` : ""}
   <button class="netonly" id="bShow">Montrer aux joueurs</button>
   <span class="sub">L'image est réduite automatiquement. « Montrer » affiche l'image, le nom et la description, jamais les statistiques.</span></div></div>
  <div class="bform">
  <label class="full">Nom<input data-bf="nom" value="${echapper(b.nom)}"></label>
  <label>Type<select data-bf="kind"><option${b.kind === "Créature" ? " selected" : ""}>Créature</option><option${b.kind === "PNJ" ? " selected" : ""}>PNJ</option></select></label>
  <label>Lieu<select data-bf="lieu"><option value="">—</option>${places.map((p) => `<option value="${echapper(p.id)}"${p.id === b.lieu ? " selected" : ""}>${echapper(p.n)}</option>`).join("")}</select></label>
  <label>Points de vie<input type="number" data-bf="pv" value="${echapper(b.pv)}"></label>
  <label>Protection<input type="number" data-bf="prot" value="${echapper(b.prot)}"></label>
  <label>Attaque (%)<input type="number" min="0" max="100" data-bf="att" value="${echapper(b.att)}"></label>
  <label>Esquive (%)<input type="number" min="0" max="100" data-bf="esquive" value="${echapper(b.esquive ?? 30)}"></label>
  <label>Réflexes (%) <small class="sub">initiative</small><input type="number" min="0" max="100" data-bf="reflexes" value="${echapper(b.reflexes ?? 50)}"></label>
  <label>Déplacement (m / round)<input type="number" min="0" step="1.5" data-bf="depl" value="${echapper(b.depl ?? "")}" placeholder="9 (sprint ×2)"></label>
  <label>Taille sur le plateau<select data-bf="taille">${[1, 2, 3, 4].map((n) => `<option value="${n}"${(+b.taille || 1) === n ? " selected" : ""}>${n} × ${n} case${n > 1 ? "s" : ""}${["", " (humain, loup…)", " (ours, cheval…)", " (troll, ogre…)", " (dragon, géant…)"][n]}</option>`).join("")}</select></label>
  <label class="chk"><input type="checkbox" data-bf="boss"${b.boss ? " checked" : ""}> Boss (crâne sur le pion)</label>
  <label class="chk" title="Les joueurs voient ses vrais PV en combat (cochée aussi après une victoire ou une identification réussie)"><input type="checkbox" data-bf="connue"${b.connue ? " checked" : ""}> Connue des joueurs (PV visibles)</label>
  <label class="chk"><input type="checkbox" data-bf="bouclier"${b.bouclier ? " checked" : ""}> Porte un bouclier (pare les projectiles)</label>
  <label>Arme<input data-bf="arme" value="${echapper(b.arme || "")}" list="weaponList"></label>
  <label>Dégâts<input data-bf="deg" value="${echapper(b.deg || "")}" placeholder="1d6+1"></label>
  <label>Arme secondaire <small class="sub">facultatif</small><input data-bf="arme2" value="${echapper(b.arme2 || "")}" list="weaponList" placeholder="ex. Dague"></label>
  <label>Dégâts (secondaire)<input data-bf="deg2" value="${echapper(b.deg2 || "")}" placeholder="1d4"></label>
  <label>Attaque secondaire (%) <small class="sub">vide = même score</small><input type="number" min="0" max="100" data-bf="att2" value="${echapper(b.att2 ?? "")}"></label>
  <label class="full">Compétences et capacités<textarea data-bf="capa">${echapper(b.capa || "")}</textarea></label>
  <label class="full">Description (visible des joueurs)<textarea data-bf="desc">${echapper(b.desc || "")}</textarea></label>
  <label class="chk full" title="Cachée par défaut : les joueurs ne la voient dans leur bestiaire qu'une fois révélée (elle reste visible en combat quand ils l'affrontent)"><input type="checkbox" data-bf="revele"${b.revele ? " checked" : ""}> Révélée au groupe (visible dans le bestiaire des joueurs)</label></div>
  <div class="row"><button class="main" id="bAtt">Jet d'attaque</button><button id="bDmg">Dégâts</button><button id="bFight">Ajouter au combat</button></div>
  <div class="row"><button id="bDup">Dupliquer</button><button id="bDel">Supprimer</button></div>`;
  box.querySelectorAll<HTMLInputElement>("[data-bf]").forEach((el) =>
    el.addEventListener(el.type === "checkbox" || el.tagName === "SELECT" ? "change" : "input", () => {
      const f = el.dataset.bf;
      b[f!] =
        el.type === "checkbox"
          ? el.checked
          : ["pv", "prot", "att", "reflexes", "esquive", "taille", "depl"].includes(f!)
            ? +el.value || 0
            : el.value;
      if (f === "att2") b.att2 = el.value === "" ? "" : +el.value || 0;
      if (f === "arme" || f === "arme2") {
        const w = armeParNom(el.value),
          k = f === "arme" ? "deg" : "deg2";
        if (w) {
          b[k] = w.d;
          box.querySelector<HTMLInputElement>(`[data-bf="${k}"]`)!.value = w.d;
        }
      }
      sauvegarder();
      if (f !== "capa" && f !== "desc") afficherListeBestiaire();
    }),
  );
  $("bAtt").onclick = () =>
    lancerD100(`${b.nom} attaque`, borner(+b.att || 0, 0, 100), (r) => {
      const w = { n: b.arme || "Attaque", d: b.deg || "1d6" };
      if (r.crit === "succes") degatsCritiques(w);
      else if (r.cls === "ok") montrerDegats(w);
      else afficherDegats(r.crit === "echec" ? texteEchecCritique() : "Attaque manquée : pas de dégâts.");
    });
  $("bDmg").onclick = () => montrerDegats({ n: b.arme || "Attaque", d: b.deg || "1d6" });
  $("bImg").onclick = async () => {
    const src = await choisirImage();
    if (!src) return;
    b.img = src;
    sauvegarder();
    afficherBestiaire();
    afficherMessage("Image ajoutée");
  };
  if ($("bImgDel")) $("bImgDel").onclick = () => (delete b.img, sauvegarder(), afficherBestiaire());
  $("bShow").onclick = () => montrerCreature(b);
  $("bFight").onclick = () => {
    ajouterCombattant({ src: "best", ref: b.id });
    afficherMessage(`${b.nom} ajouté au combat`);
  };
  $("bDup").onclick = () => {
    const c = JSON.parse(JSON.stringify(b));
    c.id = "b" + Date.now();
    c.nom += " (copie)";
    PARTIE.best!.push(c);
    selectionBestiaire = c.id;
    sauvegarder();
    afficherBestiaire();
  };
  $("bDel").onclick = (e: Event) => {
    const btn = e.currentTarget as any;
    if (!btn.dataset.arm) {
      btn.dataset.arm = 1;
      btn.textContent = "Confirmer la suppression";
      return;
    }
    PARTIE.best = PARTIE.best!.filter((x) => x.id !== b.id);
    selectionBestiaire = null;
    sauvegarder();
    afficherBestiaire();
  };
}
export function afficherListeBestiaire() {
  const keep = selectionBestiaire;
  const ed = $("bEdit");
  const html = ed.innerHTML;
  afficherSeuleListeBestiaire();
}
export function afficherSeuleListeBestiaire() {
  const mj = estMJ(),
    q = $("bQ").value.trim().toLowerCase(),
    k = $("bKind").value;
  const list = bestiaire().filter(
    (b) => (mj || b.revele) && (!k || b.kind === k) && (!q || b.nom.toLowerCase().includes(q)),
  );
  $("bList").innerHTML = list.length
    ? list
        .map(
          (b) =>
            `<li><button class="bitem${b.id === selectionBestiaire ? " sel" : ""}" data-bsel="${echapper(b.id)}">${avatarDe(b.img, b.nom, "av sm")}<span class="bt"><b>${echapper(b.nom)}</b><small>${echapper(b.kind)}${b.lieu ? " · " + echapper(nomDuLieu(b.lieu)) : ""}${mj ? (b.revele ? " · 👁 révélée" : " · cachée") : ""}${mj ? ` · PV ${b.pv} · att. ${b.att} %` : ""}</small></span></button></li>`,
        )
        .join("")
    : `<li class="sub">Aucune fiche.</li>`;
}

export function init_bestiary() {
  selectionBestiaire = null;
  evenements.afterApply.push(assurerExemples);
  // hors ligne : tout de suite ; avec un serveur : après réception de son état (repli au bout de 4 s)
  setTimeout(() => !RESEAU.on && assurerExemples(), location.protocol === "file:" ? 0 : 4000);
  $("bQ").oninput = afficherSeuleListeBestiaire;
  $("bKind").onchange = afficherSeuleListeBestiaire;
  $("bList").onclick = (e: Event) => {
    const b = (e.target as any).closest("[data-bsel]");
    if (!b) return;
    selectionBestiaire = b.dataset.bsel;
    afficherBestiaire();
  };
  $("bEx").onclick = () => {
    const n = ajouterExemples();
    sauvegarder();
    afficherBestiaire();
    afficherMessage(
      n
        ? `${n} fiche${n > 1 ? "s" : ""} d'exemple ajoutée${n > 1 ? "s" : ""}`
        : "Tous les exemples sont déjà dans le bestiaire",
    );
  };
  $("bNew").onclick = () => {
    const b = {
      id: "b" + Date.now(),
      nom: "Nouvelle fiche",
      kind: "PNJ",
      pv: 10,
      prot: 0,
      att: 40,
      arme: "",
      deg: "1d6",
      capa: "",
      desc: "",
      lieu: "",
      revele: false,
    };
    bestiaire().push(b);
    selectionBestiaire = b.id;
    sauvegarder();
    afficherBestiaire();
    selection('[data-bf="nom"]').select();
  };
  $("weaponList").innerHTML = ARMES.map((w) => `<option value="${echapper(w.n)}">`).join("");
}
