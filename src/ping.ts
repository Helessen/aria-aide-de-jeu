// Ping : montrer un endroit à toute la table, sur le plateau de combat, la carte du monde ou un plan.
// Clic droit, appui long (téléphone) ou Alt + clic. Un cercle de la couleur du personnage s'élargit
// quelques secondes chez tout le monde (doré pour le MJ). Rien n'est enregistré dans la partie.
import L from "leaflet";
import { evenements } from "./bus";
import { envoyerReseau } from "./net";
import { carteMonde } from "./map";
import { contextePlan, cartePlan } from "./plans";
import { $, RESEAU, P, PARTIE, echapper, estMJ, afficherMessage } from "./state";

export type OuPing = "plateau" | "carte" | `plan:${string}`;
export interface Ping {
  ou: OuPing;
  x: number;
  y: number;
  nom?: string;
  coul?: string;
}
const DUREE = 3200;
const OR = "#d9a92f";
let dernier = 0;
/** Pings du plateau encore visibles : le plateau se redessine souvent, on les remet. */
let surPlateau: { el: HTMLElement; fin: number }[] = [];
export function remettrePings(board: HTMLElement) {
  const t = Date.now();
  surPlateau = surPlateau.filter((p) => p.fin > t);
  surPlateau.forEach((p) => board.appendChild(p.el));
}

/** Couleur et nom de qui pingue : le MJ en doré, sinon le personnage du joueur (sa fiche ouverte hors ligne). */
function moi(): { nom: string; coul: string } {
  // « Mode : MJ » (avec ou sans serveur) : on pingue en tant que MJ, jamais avec la fiche ouverte
  if (estMJ()) return { nom: "MJ", coul: OR };
  const p: any = RESEAU.on ? (PARTIE.persos || []).find((x: any) => x.owner === RESEAU.cid) || P() : P();
  return { nom: (p && p.nom) || RESEAU.name || "Moi", coul: (p && p.couleur) || "#3b6fb6" };
}
const couleurSure = (c: any) => (/^#[0-9a-f]{3,8}$/i.test(String(c || "")) ? String(c) : OR);

/** Envoie un ping (au plus un par seconde) et l'affiche tout de suite chez soi. */
export function pinguer(ou: OuPing, x: number, y: number) {
  const t = Date.now();
  if (t - dernier < 1000) return;
  dernier = t;
  const ping: Ping = { ou, x, y, ...moi() };
  afficher(ping);
  if (RESEAU.on) envoyerReseau({ t: "ping", ping });
}

function onde(coul: string, nom: string) {
  const el = document.createElement("div");
  el.className = "ping";
  el.style.setProperty("--pc", couleurSure(coul));
  el.innerHTML = `<i></i><i></i><b>${echapper(nom || "")}</b>`;
  setTimeout(() => el.remove(), DUREE);
  return el;
}
/** Leaflet : un repère temporaire (carte du monde, plans). */
function surCarte(m: any, latlng: [number, number], p: Ping) {
  if (!m) return false;
  const html = onde(p.coul || OR, p.nom || "").outerHTML;
  const mk = L.marker(latlng, {
    icon: L.divIcon({ className: "pingicon", html, iconSize: [0, 0] }),
    interactive: false,
    keyboard: false,
  }).addTo(m);
  setTimeout(() => mk.remove(), DUREE);
  return true;
}
const estVisible = (id: string) => {
  const el = $(id);
  return !!el && el.offsetParent !== null;
};

export function afficher(p: Ping) {
  let vu = false;
  if (p.ou === "plateau") {
    const board = $("plBoard");
    if (board && board.querySelector(".pfond")) {
      const el = onde(p.coul || OR, p.nom || "");
      el.style.left = `${Math.min(100, Math.max(0, p.x * 100))}%`;
      el.style.top = `${Math.min(100, Math.max(0, p.y * 100))}%`;
      board.appendChild(el);
      surPlateau.push({ el, fin: Date.now() + DUREE });
      vu = estVisible("plBoard");
    }
  } else if (p.ou === "carte") {
    vu = surCarte(carteMonde, [p.y, p.x], p) && estVisible("map");
  } else if (p.ou.startsWith("plan:")) {
    if (contextePlan && cartePlan && `plan:${contextePlan.key}` === p.ou)
      vu = surCarte(cartePlan, [p.y, p.x], p);
    vu = vu && !$("planOv").hidden;
  }
  // ailleurs dans l'appli : un mot suffit
  if (!vu && p.nom) {
    const ou = p.ou === "plateau" ? "le plateau de combat" : p.ou === "carte" ? "la carte" : "un plan";
    afficherMessage(`📍 ${p.nom} montre quelque chose sur ${ou}`);
  }
}

/** Branche le ping sur un élément (plateau) : clic droit, appui long, Alt + clic. */
function brancherPlateau() {
  const board = $("plBoard");
  if (!board) return;
  const pos = (e: MouseEvent) => {
    const b = board.getBoundingClientRect();
    return { x: (e.clientX - b.left) / b.width, y: (e.clientY - b.top) / b.height };
  };
  board.addEventListener("contextmenu", (e: MouseEvent) => {
    if (!board.querySelector(".pfond")) return;
    e.preventDefault();
    const q = pos(e);
    pinguer("plateau", q.x, q.y);
  });
  board.addEventListener(
    "pointerdown",
    (e: MouseEvent) => {
      if (!e.altKey || !board.querySelector(".pfond")) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      const q = pos(e);
      pinguer("plateau", q.x, q.y);
    },
    true,
  );
}
/** Leaflet : clic droit et appui long (« contextmenu ») ou Alt + clic. */
export function brancherCarte(m: any, ou: () => OuPing | null) {
  if (!m || m._ariaPing) return;
  m._ariaPing = true;
  const go = (e: any) => {
    const o = ou();
    if (!o) return;
    if (e.originalEvent) e.originalEvent.preventDefault?.();
    pinguer(o, e.latlng.lng, e.latlng.lat);
  };
  m.on("contextmenu", go);
  m.on("mousedown", (e: any) => e.originalEvent && e.originalEvent.altKey && go(e));
}

export function init_ping() {
  brancherPlateau();
  evenements.message.ping = (m: any) => m.ping && afficher(m.ping);
}
