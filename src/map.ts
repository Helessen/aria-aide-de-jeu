import type { EtatCarte, Lieu, RelationLieux } from "./types";
import { brancherCarte } from "./ping";
import { liensCampagneHTML, brancherLiensCampagne } from "./carnet";
import { montrerAuxJoueurs } from "./show";
import L from "leaflet";
import { avatarDe, imageSure } from "./images";
import { evenements } from "./bus";
import { bestiaire, choisirSelectionBestiaire } from "./bestiary";
import {
  INFO,
  KM_PAR_PIXEL,
  CARTE_HAUTEUR,
  CARTE_LARGEUR,
  TAILLE_EPINGLE,
  LIEUX,
  PLANS,
  RELATIONS_OFFICIELLES,
  STATUTS,
  LIBELLES_TYPES,
} from "./data/lieux";
import { reduire } from "./dice";
import { fermerPlan, ouvrirPlan } from "./plans";
import { $, RESEAU, PARTIE, echapper, estMJ, selectionTous, sauvegarder, afficherMessage } from "./state";

export let C: EtatCarte;
export let carteMonde: any;
export let reperes: Record<string, any>;
export let idSelectionne: any;
export let outil: any;
export let pointsMesure: any;
export let ligneMesure: any;
export let infoMesure: any;
export let marqueurGroupe: any;
export let coucheRelations: any;
export const CARTE_LEAFLET = (x: any, y: number) => L.latLng(CARTE_HAUTEUR - y, x);
export const Coord = (ll: L.LatLng) => ({ x: Math.round(ll.lng), y: Math.round(CARTE_HAUTEUR - ll.lat) });
export const tousLesLieux = () => [...LIEUX, ...C.custom];
export const lieuParId = (id: string) => tousLesLieux().find((p) => p.id === id);
export const relationsDe = (id: any) =>
  [...RELATIONS_OFFICIELLES, ...C.rels].filter((r) => r.a === id || r.b === id);
export function iconeEpingle(p: Lieu) {
  const z = TAILLE_EPINGLE[p.t] || 14;
  return L.divIcon({
    className: "",
    html: `<div class="pin ${p.t}${p.id === idSelectionne ? " sel" : ""}" style="width:${z}px;height:${z}px"></div>`,
    iconSize: [z, z],
    iconAnchor: [z / 2, z / 2],
  });
}
export function ajouterRepere(p: Lieu) {
  const m = L.marker(CARTE_LEAFLET(p.x, p.y), {
    icon: iconeEpingle(p),
    keyboard: true,
    title: p.n,
    draggable: p.t === "perso",
  });
  m.bindTooltip(() => echapper(p.n), { direction: "top", offset: [0, -10], className: "lbl" });
  m.on("click", () => {
    if (outil === "measure" || outil === "group") return;
    selectionnerLieu(p.id);
  });
  m.on("dragend", () => {
    Object.assign(p, Coord(m.getLatLng()));
    sauvegarder();
    dessinerRelations();
  });
  reperes[p.id] = m;
  if (lieuVisible(p)) m.addTo(carteMonde);
}
export const brouillardEfface = (x: number, y: number) =>
  !C.fog.on || C.fog.holes.some((h) => Math.hypot(x - h.x, y - h.y) <= h.r);
export function lieuVisible(p: Lieu) {
  if (C.filtres[p.t] === false) return false;
  if (estMJ()) return true;
  if ((C.notes[p.id] || {}).secret) return false;
  return brouillardEfface(p.x, p.y);
}
export function rafraichirReperes() {
  if (!carteMonde) return;
  tousLesLieux().forEach((p) => {
    const m = reperes[p.id];
    if (!m) return;
    m.setIcon(iconeEpingle(p));
    lieuVisible(p) ? m.addTo(carteMonde) : m.remove();
  });
  if (idSelectionne && !estMJ() && !lieuVisible(lieuParId(idSelectionne) || ({} as Lieu)))
    idSelectionne = null;
  dessinerRelations();
  afficherLieu();
  rafraichirListe();
}
export let brouillardSvg: any;
export function dessinerBrouillard() {
  if (!brouillardSvg) return;
  brouillardSvg.style.display = C.fog.on ? "" : "none";
  if (!C.fog.on) return;
  brouillardSvg.style.opacity = estMJ() ? 0.5 : 1;
  brouillardSvg.innerHTML = `<defs><filter id="fogBlur" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="16"/></filter>
  <mask id="fogMask" maskUnits="userSpaceOnUse" x="0" y="0" width="${CARTE_LARGEUR}" height="${CARTE_HAUTEUR}"><rect width="${CARTE_LARGEUR}" height="${CARTE_HAUTEUR}" fill="#fff"/>
  <g filter="url(#fogBlur)">${C.fog.holes.map((h) => `<circle cx="${h.x}" cy="${h.y}" r="${h.r}" fill="#000"/>`).join("")}</g></mask>
  <radialGradient id="fogG" cx="50%" cy="50%" r="70%"><stop offset="0" stop-color="#3a2a2e"/><stop offset="1" stop-color="#140d0f"/></radialGradient></defs>
  <rect width="${CARTE_LARGEUR}" height="${CARTE_HAUTEUR}" fill="url(#fogG)" mask="url(#fogMask)"/>`;
}
export function brouillardModifie() {
  sauvegarder();
  dessinerBrouillard();
  rafraichirReperes();
}
export function rafraichirListe() {
  $("placeList").innerHTML = tousLesLieux()
    .filter((p) => estMJ() || lieuVisible(p))
    .map((p) => `<option value="${echapper(p.n)}">`)
    .join("");
}
export function selectionnerLieu(id: string, fly?: boolean) {
  const prev = idSelectionne;
  idSelectionne = id;
  [prev, id].forEach((k) => {
    const p = lieuParId(k);
    if (p && reperes[k]) reperes[k].setIcon(iconeEpingle(p));
  });
  const p = lieuParId(id);
  if (!p) {
    dessinerRelations();
    return afficherLieu();
  }
  if (fly)
    carteMonde.flyTo(CARTE_LEAFLET(p.x, p.y), Math.max(carteMonde.getZoom(), 0), {
      duration: reduire ? 0 : 0.8,
    });
  dessinerRelations();
  afficherLieu();
}
export function dessinerRelations() {
  if (coucheRelations) coucheRelations.remove();
  coucheRelations = L.layerGroup().addTo(carteMonde);
  if (!idSelectionne) return;
  const a = lieuParId(idSelectionne);
  if (!a) return;
  relationsDe(idSelectionne).forEach((r) => {
    const b = lieuParId(r.a === idSelectionne ? r.b : r.a);
    if (!b) return;
    L.polyline([CARTE_LEAFLET(a.x, a.y), CARTE_LEAFLET(b.x, b.y)], {
      color: STATUTS[r.s][1],
      weight: 4,
      opacity: 0.85,
      dashArray: r.off ? undefined : "6 6",
      interactive: false,
    }).addTo(coucheRelations);
  });
}
export const jours = (km: number, v: number) => {
  const d = km / v;
  return d < 1
    ? `${Math.max(1, Math.round(d * 24))} h`
    : `${(Math.round(d * 10) / 10).toLocaleString("fr-FR")} j`;
};
export function trajet(km: number) {
  return `à pied ${jours(km, C.vit.pied)} · à cheval ${jours(km, C.vit.cheval)} · en bateau ${jours(km, C.vit.bateau)}`;
}
export function distanceVers(p: Lieu) {
  if (!C.groupe) return "";
  const d = Math.hypot(p.x - C.groupe.x, p.y - C.groupe.y) * KM_PAR_PIXEL;
  return `<dt>Depuis le groupe</dt><dd>≈ ${Math.round(d)} km<br><span class="sub">${trajet(d)}<br>Estimation approximative : la carte n'est pas à l'échelle exacte.</span></dd>`;
}
export function afficherLieu() {
  const p = lieuParId(idSelectionne),
    box: HTMLElement = $("placeCard");
  if (!p || (!estMJ() && !lieuVisible(p))) {
    box.innerHTML = `<p class="sub" style="margin:0">Aucun lieu sélectionné.</p>`;
    return;
  }
  const o = C.notes[p.id] || {},
    custom = p.t === "perso",
    inf = INFO[p.id],
    reg = inf && inf.region ? INFO[inf.region] : null,
    mj = estMJ();
  const rels = relationsDe(p.id);
  const others = tousLesLieux()
    .filter((q) => q.id !== p.id)
    .sort((a, b) => a.n.localeCompare(b.n));
  const enc = bestiaire().filter((b) => b.lieu === p.id && (mj || !b.secret));
  box.innerHTML = `${custom && mj ? `<label>Nom<input id="pName" value="${echapper(p.n)}"></label>` : `<h2 class="big2">${echapper(p.n)}</h2>`}
  ${mj ? `<label class="chk"><input type="checkbox" id="pSecret"${o.secret ? " checked" : ""}> Caché aux joueurs</label>` : ""}
  ${inf ? `<p class="lede">${echapper(inf.titre)}</p>` : ""}
  ${inf && !reg ? `<p class="desc">${echapper(inf.resume)}</p>` : ""}
  ${reg ? `<p class="desc"><b>Pays Môn.</b> ${echapper(reg.resume)}</p>` : ""}
  <dl class="kv" style="margin:10px 0">
   <dt>Type</dt><dd>${LIBELLES_TYPES[p.t]}</dd>
   ${inf && inf.dirigeant ? `<dt>Dirigeant</dt><dd>${echapper(inf.dirigeant)}</dd>` : ""}
   ${(inf && inf.specialite) || (reg && reg.specialite) ? `<dt>Spécialité</dt><dd>${echapper(inf.specialite || reg!.specialite)}</dd>` : ""}
   ${inf && inf.techno ? `<dt>Technologie</dt><dd>${echapper(inf.techno)}</dd>` : ""}
   <dt>Population</dt><dd>${mj ? `<input id="pPop" class="mini" value="${echapper(o.pop || "")}" placeholder="non publiée — à compléter">` : echapper(o.pop || "inconnue")}</dd>
   ${!mj && (o.region ?? p.r) ? `<dt>Région</dt><dd>${echapper(o.region ?? p.r)}</dd>` : ""}
   ${distanceVers(p)}
  </dl>
  ${!inf && !custom && mj ? `<p class="note">Pas de description officielle pour ce lieu : complète les notes.</p>` : ""}
  ${PLANS[p.id] || (mj && RESEAU.on) ? `<div class="row" style="margin:0 0 10px">${PLANS[p.id] ? `<button class="main" id="pPlan" style="flex:1">Voir le plan</button>` : ""}${mj && RESEAU.on ? `<button id="pShow" style="flex:1">Montrer aux joueurs</button>` : ""}</div>` : ""}
  ${liensCampagneHTML(p.id)}
  <h3 class="h3">Relations diplomatiques</h3>
  <ul class="rels">${
    rels.length
      ? rels
          .map((r) => {
            const q = lieuParId(r.a === p.id ? r.b : r.a);
            const k = C.rels.indexOf(r);
            return `<li><span class="st" style="--c:${STATUTS[r.s][1]}">${STATUTS[r.s][0]}</span> <b>${echapper(q ? q.n : "?")}</b>${r.n ? ` — ${echapper(r.n)}` : ""}${r.off ? ` <span class="sub">(officiel)</span>` : mj ? ` <button class="die" data-delrel="${k}" aria-label="Supprimer la relation">✕</button>` : ""}</li>`;
          })
          .join("")
      : `<li class="sub">Aucune relation connue.</li>`
  }</ul>
  ${
    mj
      ? `<details class="addrel"><summary>Ajouter une relation</summary>
   <div class="grid" style="gap:8px;margin-top:6px">
    <select id="rWith" aria-label="Avec">${others.map((q) => `<option value="${echapper(q.id)}">${echapper(q.n)}</option>`).join("")}</select>
    <select id="rSt" aria-label="Statut">${Object.entries(STATUTS)
      .map(([k, [l]]) => `<option value="${k}">${l}</option>`)
      .join("")}</select>
    <input id="rNote" placeholder="Détail (facultatif)">
    <button id="rAdd">Ajouter</button></div></details>`
      : ""
  }
  ${enc.length ? `<h3 class="h3">Rencontres et PNJ</h3><ul class="rels">${enc.map((b) => `<li><button class="linkish" data-best="${echapper(b.id)}">${echapper(b.nom)}</button> <span class="sub">${echapper(b.kind)}${b.secret ? " · secret" : ""}</span></li>`).join("")}</ul>` : ""}
  ${
    mj
      ? `<label style="margin-top:10px">Région<input id="pRegion" value="${echapper(o.region ?? p.r ?? "")}" placeholder="à renseigner"></label>
  <label style="margin-top:8px">Notes du MJ<textarea id="pNotes" placeholder="Auberges, PNJ, rumeurs, quêtes…">${echapper(o.notes || "")}</textarea></label>`
      : ""
  }
  ${custom && mj ? `<div class="row"><button id="pDel">Supprimer ce lieu</button></div>` : ""}`;
  if (mj) {
    const upd = () => {
      C.notes[p.id] = Object.assign({}, C.notes[p.id], {
        region: $("pRegion").value,
        notes: $("pNotes").value,
        pop: $("pPop").value,
      });
      sauvegarder();
    };
    $("pRegion").oninput = upd;
    $("pNotes").oninput = upd;
    $("pPop").oninput = upd;
    $("pSecret").onchange = (e: Event) => {
      C.notes[p.id] = Object.assign({}, C.notes[p.id], { secret: (e.target as any).checked });
      sauvegarder();
      reperes[p.id] && reperes[p.id].setIcon(iconeEpingle(p));
    };
    $("rAdd").onclick = () => {
      C.rels.push({ a: p.id, b: $("rWith").value, s: $("rSt").value, n: $("rNote").value.trim() });
      sauvegarder();
      dessinerRelations();
      afficherLieu();
    };
    box.querySelectorAll<HTMLInputElement>("[data-delrel]").forEach(
      (b) =>
        (b.onclick = () => {
          C.rels.splice(+b.dataset.delrel!, 1);
          sauvegarder();
          dessinerRelations();
          afficherLieu();
        }),
    );
  }
  if ($("pPlan")) $("pPlan").onclick = () => ouvrirPlan(p);
  if ($("pShow")) $("pShow").onclick = () => montrerAuxJoueurs("place", p.id, p.n);
  brancherLiensCampagne(box);
  box.querySelectorAll<HTMLInputElement>("[data-best]").forEach(
    (b) =>
      (b.onclick = () => {
        choisirSelectionBestiaire(b.dataset.best);
        location.hash = "#bestiaire";
      }),
  );
  if (custom && mj) {
    $("pName").oninput = (e: Event) => {
      p.n = (e.target as any).value;
      sauvegarder();
      rafraichirListe();
    };
    $("pDel").onclick = () => {
      C.custom = C.custom.filter((c) => c.id !== p.id);
      C.rels = C.rels.filter((r) => r.a !== p.id && r.b !== p.id);
      delete C.notes[p.id];
      reperes[p.id].remove();
      delete reperes[p.id];
      idSelectionne = null;
      sauvegarder();
      rafraichirListe();
      dessinerRelations();
      afficherLieu();
    };
  }
}
export function choisirOutil(t: string) {
  outil = outil === t ? null : t;
  selectionTous("[data-tool]").forEach((b) => b.setAttribute("aria-pressed", b.dataset.tool === outil));
  $("map").style.cursor = outil ? "crosshair" : "";
  $("toolHelp").textContent =
    (
      {
        measure: "Clique sur la carte pour poser des points. Double-clic ou Échap pour terminer.",
        add: "Clique sur la carte à l'endroit du nouveau lieu.",
        reveal: "Clique sur la carte pour révéler une zone aux joueurs.",
        hide: "Clique sur une zone révélée pour la recouvrir.",
        group: "Clique sur la carte pour placer le groupe. Tu pourras ensuite le déplacer à la souris.",
      } as Record<string, string>
    )[outil!] || "Clique sur un repère pour voir le lieu. Molette ou pincement pour zoomer.";
  if (outil === "measure") effacerMesure();
}
export function effacerMesure() {
  pointsMesure = [];
  if (ligneMesure) {
    ligneMesure.remove();
    ligneMesure = null;
  }
  if (infoMesure) {
    infoMesure.remove();
    infoMesure = null;
  }
  $("measureOut").hidden = true;
}
export function mesureKm() {
  let px = 0;
  for (let i = 1; i < pointsMesure.length; i++)
    px += Math.hypot(pointsMesure[i].x - pointsMesure[i - 1].x, pointsMesure[i].y - pointsMesure[i - 1].y);
  return px * KM_PAR_PIXEL;
}
export function afficherMesure() {
  const km = mesureKm(),
    row = (k: string, l: string) =>
      `<tr><td>${l}</td><td class="num"><input type="number" min="1" class="mini" data-vit="${k}" value="${C.vit[k]}" aria-label="Vitesse ${l} en km par jour"> km/j</td><td class="sc" data-dur="${k}">${jours(km, C.vit[k])}</td></tr>`;
  $("measureOut").hidden = false;
  $("measureOut").innerHTML =
    `<p style="margin:6px 0"><b class="big2" style="font-size:22px">≈ ${Math.round(km)} km</b> <span class="sub">à vol d'oiseau · estimation approximative, la carte n'est pas à l'échelle exacte</span></p>
  <table class="vt"><tbody>${row("pied", "À pied")}${row("cheval", "À cheval")}${row("bateau", "En bateau")}</tbody></table>
  <p class="note">Vitesses modifiables. Bateau : voilier marchand naviguant jour et nuit. Pour une traversée, pose tes points sur la mer en suivant les côtes.</p>
  <div class="row"><button id="mClear">Effacer la mesure</button></div>`;
  $("mClear").onclick = effacerMesure;
  $("measureOut")
    .querySelectorAll("[data-vit]")
    .forEach(
      (inp: HTMLInputElement) =>
        (inp.oninput = () => {
          C.vit[inp.dataset.vit!] = Math.max(1, +inp.value || 1);
          sauvegarder();
          $("measureOut")
            .querySelectorAll("[data-dur]")
            .forEach((c: Lieu) => (c.textContent = jours(mesureKm(), C.vit[c.dataset.dur])));
        }),
    );
}
export function majMesure() {
  const km = mesureKm(),
    lls = pointsMesure.map((p: Lieu) => CARTE_LEAFLET(p.x, p.y));
  if (!ligneMesure)
    ligneMesure = L.polyline(lls, { color: "#5a1426", weight: 3, dashArray: "8 6" }).addTo(carteMonde);
  else ligneMesure.setLatLngs(lls);
  if (pointsMesure.length > 1) {
    if (!infoMesure)
      infoMesure = L.tooltip({
        permanent: true,
        direction: "right",
        className: "measure-tip",
        offset: [8, 0],
      });
    infoMesure.setLatLng(lls[lls.length - 1]).setContent(`${Math.round(km)} km`);
    if (!carteMonde.hasLayer(infoMesure)) infoMesure.addTo(carteMonde);
    afficherMesure();
  }
}
/** Jeton du groupe : les portraits des personnages (4 au plus), sinon le mot « Groupe ». */
function iconeGroupe() {
  const ps = PARTIE.persos.filter((p) => p.etat !== "creation").slice(0, 4);
  const imgs = ps.filter((p) => imageSure(p.portrait));
  return L.divIcon({
    className: "",
    html: imgs.length
      ? `<div class="groupe gimgs" title="${echapper(ps.map((p) => p.nom).join(", "))}">${ps.map((p) => avatarDe(p.portrait, p.nom, "av gm")).join("")}</div>`
      : `<div class="groupe">Groupe</div>`,
    iconSize: undefined,
    iconAnchor: imgs.length ? [0, 34] : [0, 26],
  });
}
export function rafraichirIconeGroupe() {
  if (marqueurGroupe) marqueurGroupe.setIcon(iconeGroupe());
}
export function placerGroupe(xy: { x: number; y: number }) {
  C.groupe = xy;
  sauvegarder();
  if (!marqueurGroupe) {
    marqueurGroupe = L.marker(CARTE_LEAFLET(xy.x, xy.y), {
      draggable: estMJ(),
      zIndexOffset: 1000,
      icon: iconeGroupe(),
    }).addTo(carteMonde);
    marqueurGroupe.on("dragend", () => {
      C.groupe = Coord(marqueurGroupe.getLatLng());
      sauvegarder();
      afficherLieu();
    });
  } else marqueurGroupe.setLatLng(CARTE_LEAFLET(xy.x, xy.y));
  // les joueurs suivent le groupe quand le MJ le déplace
  const key = xy.x + "," + xy.y;
  if (!estMJ() && key !== lastFollow && $("followGrp") && $("followGrp").checked && carteMonde)
    carteMonde.panTo(CARTE_LEAFLET(xy.x, xy.y));
  lastFollow = key;
  afficherLieu();
}
let lastFollow = "";
export function reconstruireCarte() {
  if (!carteMonde) return;
  Object.values(reperes).forEach((m) => m.remove());
  reperes = {};
  tousLesLieux().forEach(ajouterRepere);
  if (C.groupe) placerGroupe(C.groupe);
  else if (marqueurGroupe) {
    marqueurGroupe.remove();
    marqueurGroupe = null;
  }
  dessinerBrouillard();
  rafraichirReperes();
}
export function initCarte() {
  if (carteMonde) return;
  const b: L.LatLngBoundsExpression = [
    [0, 0],
    [CARTE_HAUTEUR, CARTE_LARGEUR],
  ];
  carteMonde = L.map("map", {
    crs: L.CRS.Simple,
    minZoom: -2,
    maxZoom: 2,
    zoomSnap: 0.25,
    maxBounds: [
      [-200, -200],
      [CARTE_HAUTEUR + 200, CARTE_LARGEUR + 200],
    ],
    attributionControl: false,
    doubleClickZoom: false,
  });
  L.imageOverlay("carte-aria.jpg", b).addTo(carteMonde);
  brancherCarte(carteMonde, () => "carte");
  brouillardSvg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  brouillardSvg.setAttribute("viewBox", `0 0 ${CARTE_LARGEUR} ${CARTE_HAUTEUR}`);
  brouillardSvg.setAttribute("preserveAspectRatio", "none");
  L.svgOverlay(brouillardSvg, b, { interactive: false }).addTo(carteMonde);
  dessinerBrouillard();
  carteMonde.fitBounds(b);
  tousLesLieux().forEach(ajouterRepere);
  rafraichirListe();
  if (C.groupe) placerGroupe(C.groupe);
  carteMonde.on("click", (e: L.LeafletMouseEvent) => {
    const xy = Coord(e.latlng);
    if (xy.x < 0 || xy.y < 0 || xy.x > CARTE_LARGEUR || xy.y > CARTE_HAUTEUR) return;
    if ((outil === "reveal" || outil === "hide") && !C.fog.on) {
      C.fog.on = true;
      $("fogOn").checked = true;
    }
    if (outil === "measure") {
      pointsMesure.push(xy);
      majMesure();
    } else if (outil === "add") {
      const p = { id: "u" + Date.now(), n: "Nouveau lieu", t: "perso", r: "", ...xy };
      C.custom.push(p);
      sauvegarder();
      ajouterRepere(p);
      rafraichirListe();
      choisirOutil("add");
      selectionnerLieu(p.id);
      setTimeout(() => $("pName") && $("pName").select(), 0);
    } else if (outil === "group") {
      placerGroupe(xy);
      choisirOutil("group");
    } else if (outil === "reveal") {
      C.fog.holes.push({ ...xy, r: +$("fogR").value });
      brouillardModifie();
    } else if (outil === "hide") {
      const r = +$("fogR").value;
      const n = C.fog.holes.length;
      C.fog.holes = C.fog.holes.filter((h) => Math.hypot(h.x - xy.x, h.y - xy.y) > Math.max(r, h.r * 0.6));
      if (n === C.fog.holes.length) afficherMessage("Aucune zone révélée ici");
      brouillardModifie();
    }
  });
  carteMonde.on("dblclick", () => {
    if (outil === "measure") choisirOutil("measure");
  });
}

export function init_map() {
  evenements.portrait.push(rafraichirIconeGroupe);
  evenements.afterApply.push(rafraichirIconeGroupe);
  PARTIE.carte = Object.assign(
    {
      fog: { on: false, holes: [] },
      planMarks: {},
      planGroup: {},
      notes: {},
      custom: [],
      rels: [],
      groupe: null,
      vit: { pied: 25, cheval: 50, bateau: 120 },
      filtres: { capitale: true, ville: true, village: true, region: true, perso: true },
    },
    PARTIE.carte,
  );
  C = PARTIE.carte;
  C.fog = Object.assign({ on: false, holes: [] }, C.fog);
  C.planMarks = C.planMarks || {};
  C.planGroup = C.planGroup || {};
  C.rels = C.rels || [];
  C.vit = Object.assign({ pied: 25, cheval: 50, bateau: 120 }, C.vit);
  if (C.filtres.region == null) C.filtres.region = true;
  carteMonde = null;
  reperes = {};
  idSelectionne = null;
  outil = null;
  pointsMesure = [];
  ligneMesure = null;
  infoMesure = null;
  marqueurGroupe = null;
  coucheRelations = null;
  brouillardSvg = null;
  selectionTous("[data-tool]").forEach((b) => (b.onclick = () => choisirOutil(b.dataset.tool)));
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    if (!$("planOv").hidden) return fermerPlan();
    if (outil) choisirOutil(outil);
  });
  selectionTous("[data-f]").forEach((cb) => {
    cb.checked = C.filtres[cb.dataset.f] !== false;
    cb.onchange = () => {
      C.filtres[cb.dataset.f] = cb.checked;
      sauvegarder();
      rafraichirReperes();
    };
  });
  $("fogOn").checked = C.fog.on;
  $("fogOn").onchange = (e: Event) => {
    C.fog.on = (e.target as any).checked;
    brouillardModifie();
  };
  $("fogAll").onclick = () => {
    C.fog.holes = [{ x: CARTE_LARGEUR / 2, y: CARTE_HAUTEUR / 2, r: 2000 }];
    brouillardModifie();
  };
  $("fogReset").onclick = () => {
    C.fog.holes = [];
    C.fog.on = true;
    $("fogOn").checked = true;
    brouillardModifie();
  };
  $("search").addEventListener("change", (e: Event) => {
    const v = (e.target as any).value.trim().toLowerCase();
    const p =
      tousLesLieux().find((p) => p.n.toLowerCase() === v) ||
      tousLesLieux().find((p) => p.n.toLowerCase().includes(v));
    if (p && carteMonde && p.id !== idSelectionne) {
      if (!carteMonde.hasLayer(reperes[p.id])) reperes[p.id].addTo(carteMonde);
      selectionnerLieu(p.id, true);
    }
  });
}
