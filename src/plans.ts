import type { Lieu } from "./types";
import { brancherCarte } from "./ping";
import L from "leaflet";
import { LEGENDS, PLANS } from "./data/lieux";
import { C } from "./map";
import { $, echapper, estMJ, sauvegarder } from "./state";

export let contextePlan: any;
export let cartePlan: any;
export function ouvrirPlan(p: Lieu) {
  const ov = $("planOv");
  $("planTitle").textContent = "Plan – " + (p.id === "lagriffe" ? "Pays Môn" : p.n);
  $("planMsg").hidden = true;
  ov.hidden = false;
  const key = PLANS[p.id];
  contextePlan = {
    pid: p.id,
    key,
    legend: LEGENDS[p.id] || null,
    tool: null,
    pending: null,
    sel: null,
    w: 0,
    h: 0,
    layer: null,
    gMk: null,
  };
  C.planMarks[key] = C.planMarks[key] || [];
  afficherVoletPlan();
  choisirOutilPlan(null);
  const img = new Image();
  img.onload = () => {
    if (cartePlan) {
      cartePlan.remove();
      cartePlan = null;
    }
    const w = img.naturalWidth,
      h = img.naturalHeight,
      b: L.LatLngBoundsExpression = [
        [0, 0],
        [h, w],
      ];
    contextePlan.w = w;
    contextePlan.h = h;
    cartePlan = L.map("planMap", {
      crs: L.CRS.Simple,
      minZoom: -4,
      maxZoom: 1.5,
      zoomSnap: 0.25,
      attributionControl: false,
      doubleClickZoom: false,
    });
    L.imageOverlay(img.src, b).addTo(cartePlan);
    cartePlan.setMaxBounds([
      [-h * 0.2, -w * 0.2],
      [h * 1.2, w * 1.2],
    ]);
    contextePlan.layer = L.layerGroup().addTo(cartePlan);
    brancherCarte(cartePlan, () => (contextePlan ? `plan:${contextePlan.key}` : null));
    cartePlan.on("click", (e: L.LeafletMouseEvent) => {
      const x = Math.round(e.latlng.lng),
        y = Math.round(h - e.latlng.lat);
      if (x < 0 || y < 0 || x > w || y > h) return;
      if (contextePlan.tool === "add") {
        const pd = contextePlan.pending,
          m = {
            id: "m" + Date.now(),
            x,
            y,
            num: pd ? pd.num : null,
            label: pd ? pd.label : "Repère",
            note: "",
            secret: false,
          };
        C.planMarks[contextePlan.key].push(m);
        contextePlan.sel = m.id;
        sauvegarder();
        choisirOutilPlan(null);
        afficherReperesPlan();
        afficherVoletPlan();
      } else if (contextePlan.tool === "group") {
        C.planGroup[contextePlan.key] = { x, y };
        sauvegarder();
        choisirOutilPlan(null);
        afficherReperesPlan();
      }
    });
    afficherReperesPlan();
    setTimeout(() => {
      cartePlan.invalidateSize();
      cartePlan.fitBounds(b);
    }, 0);
  };
  img.onerror = () => {
    if (cartePlan) {
      cartePlan.remove();
      cartePlan = null;
    }
    $("planMsg").hidden = false;
    $("planMsg").textContent =
      `Le plan de ${p.n} n'est pas encore ajouté (fichier attendu : ${PLANS[p.id]}).`;
  };
  img.src = PLANS[p.id];
  $("planClose").focus();
}
export function choisirOutilPlan(t: string | null, pending?: { num: number; label: string }) {
  if (!contextePlan) return;
  contextePlan.tool = t;
  contextePlan.pending = pending || null;
  $("plAdd").setAttribute("aria-pressed", t === "add");
  $("plGroup").setAttribute("aria-pressed", t === "group");
  $("planMap").style.cursor = t ? "crosshair" : "";
  $("plHint").textContent =
    t === "add"
      ? pending
        ? `Clique sur le plan pour placer le n° ${pending.num} – ${pending.label}.`
        : "Clique sur le plan pour placer un repère."
      : t === "group"
        ? "Clique sur le plan pour placer le groupe."
        : "";
}
export function afficherReperesPlan() {
  if (!contextePlan || !contextePlan.layer) return;
  const { h, key } = contextePlan;
  contextePlan.layer.clearLayers();
  const mj = estMJ();
  (C.planMarks[key] || [])
    .filter((m) => mj || !m.secret)
    .forEach((m) => {
      const mk = L.marker([h - m.y, m.x], {
        draggable: mj,
        icon: L.divIcon({
          className: "",
          html: `<div class="pmark${m.secret ? " secret" : ""}${contextePlan.sel === m.id ? " sel" : ""}">${m.num != null ? m.num : "★"}</div>`,
          iconSize: [28, 28],
          iconAnchor: [14, 14],
        }),
      });
      mk.bindTooltip(echapper(m.label || "Repère"), { direction: "top", offset: [0, -12], className: "lbl" });
      mk.on("click", () => {
        contextePlan.sel = m.id;
        afficherReperesPlan();
        afficherVoletPlan();
      });
      mk.on("dragend", () => {
        const ll = mk.getLatLng();
        m.x = Math.round(ll.lng);
        m.y = Math.round(h - ll.lat);
        sauvegarder();
      });
      contextePlan.layer.addLayer(mk);
    });
  const g = C.planGroup[key];
  if (g) {
    const gm = L.marker([h - g.y, g.x], {
      draggable: true,
      zIndexOffset: 1000,
      icon: L.divIcon({
        className: "",
        html: `<div class="groupe">Groupe</div>`,
        iconSize: undefined,
        iconAnchor: [0, 26],
      }),
    });
    gm.on("dragend", () => {
      const ll = gm.getLatLng();
      C.planGroup[key] = { x: Math.round(ll.lng), y: Math.round(h - ll.lat) };
      sauvegarder();
    });
    contextePlan.layer.addLayer(gm);
  }
}
export function afficherVoletPlan() {
  if (!contextePlan) return;
  const mj = estMJ(),
    marks = C.planMarks[contextePlan.key] || [],
    m = marks.find((x) => x.id === contextePlan.sel && (mj || !x.secret));
  let ed = "";
  if (m)
    ed = mj
      ? `<div class="pedit"><h3 class="h3" style="margin-top:0">Repère ${m.num != null ? "n° " + m.num : ""}</h3>
   <label>Nom<input id="pmLabel" value="${echapper(m.label || "")}"></label>
   <label>Notes<textarea id="pmNote" placeholder="PNJ, ambiance, indices…">${echapper(m.note || "")}</textarea></label>
   <label class="chk"><input type="checkbox" id="pmSecret"${m.secret ? " checked" : ""}> Caché aux joueurs</label>
   <div class="row" style="margin-top:4px"><button id="pmDel">Supprimer le repère</button><button id="pmClose">Fermer</button></div></div>`
      : `<div class="pedit"><h3 class="h3" style="margin-top:0">${echapper(m.label || "Repère")}</h3>${m.note ? `<p class="desc">${echapper(m.note)}</p>` : ""}<button id="pmClose">Fermer</button></div>`;
  const lg = contextePlan.legend;
  $("planLeg").hidden = false;
  $("planLeg").innerHTML =
    ed +
    (lg
      ? `<h3 class="h3">Légende</h3>${mj ? `<p class="note" style="margin-top:0">Clique un nom pour placer son numéro sur le plan.</p>` : ""}<ol>${lg
          .map((t: any, i: number) => {
            const placed = marks.some((x) => x.num === i + 1);
            return `<li>${mj ? `<button class="linkish" data-leg="${i}">${echapper(t)}</button>${placed ? ' <span class="sub">✓</span>' : ""}` : echapper(t)}</li>`;
          })
          .join("")}</ol>`
      : "") +
    (marks.filter((x) => x.num == null && (mj || !x.secret)).length
      ? `<h3 class="h3">Repères ajoutés</h3><ul class="rels">${marks
          .filter((x) => x.num == null && (mj || !x.secret))
          .map(
            (x) =>
              `<li><button class="linkish" data-pm="${echapper(x.id)}">★ ${echapper(x.label || "Repère")}</button>${x.secret ? ' <span class="sub">secret</span>' : ""}</li>`,
          )
          .join("")}</ul>`
      : "");
  const L2 = $("planLeg");
  L2.querySelectorAll("[data-leg]").forEach(
    (b: HTMLInputElement) =>
      (b.onclick = () => {
        const i = +b.dataset.leg!;
        const ex = marks.find((x) => x.num === i + 1);
        if (ex) {
          contextePlan.sel = ex.id;
          afficherReperesPlan();
          afficherVoletPlan();
          return;
        }
        choisirOutilPlan("add", { num: i + 1, label: lg[i] });
      }),
  );
  L2.querySelectorAll("[data-pm]").forEach(
    (b: HTMLInputElement) =>
      (b.onclick = () => {
        contextePlan.sel = b.dataset.pm;
        afficherReperesPlan();
        afficherVoletPlan();
      }),
  );
  if (m) {
    $("pmClose").onclick = () => {
      contextePlan.sel = null;
      afficherReperesPlan();
      afficherVoletPlan();
    };
    if (mj) {
      $("pmLabel").oninput = (e: Event) => {
        m.label = (e.target as any).value;
        sauvegarder();
      };
      $("pmNote").oninput = (e: Event) => {
        m.note = (e.target as any).value;
        sauvegarder();
      };
      $("pmSecret").onchange = (e: Event) => {
        m.secret = (e.target as any).checked;
        sauvegarder();
        afficherReperesPlan();
      };
      $("pmDel").onclick = () => {
        C.planMarks[contextePlan.key] = marks.filter((x) => x.id !== m.id);
        contextePlan.sel = null;
        sauvegarder();
        afficherReperesPlan();
        afficherVoletPlan();
      };
    }
  }
}
export function fermerPlan() {
  $("planOv").hidden = true;
  contextePlan = null;
}

export function init_plans() {
  contextePlan = null;
  cartePlan = null;
  $("plAdd").onclick = () => choisirOutilPlan(contextePlan && contextePlan.tool === "add" ? null : "add");
  $("plGroup").onclick = () =>
    choisirOutilPlan(contextePlan && contextePlan.tool === "group" ? null : "group");
  $("planClose").onclick = fermerPlan;
}
