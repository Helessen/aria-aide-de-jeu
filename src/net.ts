import type { MessageReseau } from "./types";
import { assurerPlateau } from "./plateau";
import { emettre, evenements } from "./bus";
import { bestiaire, afficherBestiaire } from "./bestiary";
import { COMBAT, afficherCombat } from "./combat";
import { C, reconstruireCarte } from "./map";
import { appliquerMode } from "./mode";
import { peutModifierPerso } from "./persos";
import { afficherReperesPlan, afficherVoletPlan } from "./plans";
import { afficherTout, afficherHistorique } from "./sheet";
import {
  $,
  CLE_STOCKAGE,
  RESEAU,
  P,
  PARTIE,
  persoExemple,
  persoVide,
  echapper,
  reparerPerso,
  sauvegarder,
  definirCle,
  afficherMessage,
} from "./state";

export function synchroniserBientot() {
  if (!RESEAU.on || !RESEAU.ready) return;
  clearTimeout(RESEAU.t ?? undefined);
  RESEAU.t = setTimeout(() => {
    RESEAU.t = null;
    synchroniserReseau();
  }, 250);
}
export function envoyerReseau(m: MessageReseau) {
  if (RESEAU.ws && RESEAU.ws.readyState === 1) RESEAU.ws.send(JSON.stringify(m));
}
export const PARTAGE = ["best", "combat", "carte", "regles", "campagne", "docs", "plateau"];
export const reglesPartagees = () => {
  const r = Object.assign({}, PARTIE.regles);
  delete r.dice;
  delete r.anim;
  return r;
};
export const valeurPartagee = (k: string) => (k === "regles" ? reglesPartagees() : PARTIE[k]);
export function synchroniserReseau() {
  const mj = RESEAU.role === "mj";
  const ids = new Set();
  PARTIE.persos.forEach((p) => {
    ids.add(p.id);
    if (!mj && p.owner && p.owner !== RESEAU.cid) return;
    if (!mj && !p.owner) p.owner = RESEAU.cid;
    const j = JSON.stringify(p);
    if (RESEAU.last.p[p.id] !== j) {
      RESEAU.last.p[p.id] = j;
      envoyerReseau({ t: "perso", perso: p });
    }
  });
  Object.keys(RESEAU.last.p).forEach((id) => {
    if (!ids.has(id)) {
      delete RESEAU.last.p[id];
      envoyerReseau({ t: "persoDel", id });
    }
  });
  if (!mj) return;
  PARTAGE.forEach((k) => {
    const j = JSON.stringify(valeurPartagee(k));
    if (RESEAU.last[k] !== j) {
      RESEAU.last[k] = j;
      envoyerReseau({ t: "set", key: k, value: JSON.parse(j) });
    }
  });
}
export const saisieEnCours = () => {
  const a: any = document.activeElement;
  return (
    a &&
    !a.closest("#journal") &&
    /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName) &&
    a.type !== "checkbox" &&
    a.type !== "range" &&
    a.type !== "file"
  );
};
export function appliquerReseau(state: any) {
  if (saisieEnCours()) {
    RESEAU.pending = state;
    return;
  }
  RESEAU.pending = null;
  // envoie d'abord nos modifications pas encore parties, pour ne pas les écraser
  if (RESEAU.t) {
    clearTimeout(RESEAU.t ?? undefined);
    RESEAU.t = null;
    synchroniserReseau();
  }
  const seen = (RESEAU.seen = RESEAU.seen || new Set()),
    gone = (RESEAU.gone = RESEAU.gone || new Set());
  const remote = (state.persos || []) as any[];
  // une suppression faite ici reste effective tant que le serveur ne l'a pas encore appliquée
  gone.forEach((id) => remote.some((q) => q.id === id) || gone.delete(id));
  const fromServer = remote.filter((q) => !gone.has(q.id));
  // fiches créées ici et pas encore reçues par le serveur. Au premier état reçu, les fiches
  // locales absentes du serveur sont d'anciennes copies hors ligne : on ne les renvoie pas.
  const unsent = !RESEAU.synced
    ? []
    : PARTIE.persos.filter(
        (p) => peutModifierPerso(p) && !seen.has(p.id) && !fromServer.some((q) => q.id === p.id),
      );
  RESEAU.synced = true;
  fromServer.forEach((q) => seen.add(q.id));
  const curId = P() && P().id;
  PARTIE.persos = [...fromServer.map(reparerPerso), ...unsent];
  RESEAU.last.p = {};
  PARTIE.persos.forEach((p) => {
    if (!unsent.includes(p)) RESEAU.last.p[p.id] = JSON.stringify(p);
  });
  if (unsent.length) synchroniserBientot();
  if (state.best) PARTIE.best = state.best;
  else if (RESEAU.role === "mj") PARTIE.best = null;
  else PARTIE.best = [];
  if (state.combat) {
    Object.keys(COMBAT).forEach((k) => delete (COMBAT as any)[k]);
    Object.assign(COMBAT, { round: 1, turn: 0, list: [], log: [] }, state.combat);
  }
  if (state.carte) {
    const keep = { vit: C.vit };
    Object.keys(C).forEach((k) => delete C[k]);
    Object.assign(
      C,
      {
        fog: { on: false, holes: [] },
        planMarks: {},
        planGroup: {},
        notes: {},
        custom: [],
        rels: [],
        groupe: null,
        vit: keep.vit,
        filtres: { capitale: true, ville: true, village: true, region: true, perso: true },
      },
      state.carte,
    );
  }
  for (const k of ["journal", "notes", "actions", "achats", "campagne", "docs"])
    PARTIE[k] = Array.isArray(state[k]) ? state[k] : [];
  if (state.plateau) PARTIE.plateau = state.plateau;
  else if (RESEAU.role !== "mj") PARTIE.plateau = null;
  assurerPlateau();
  if (state.regles) {
    const loc = { dice: PARTIE.regles.dice, anim: PARTIE.regles.anim };
    Object.assign(PARTIE.regles, state.regles, loc);
  }
  PARTAGE.forEach((k) => {
    RESEAU.last[k] = JSON.stringify(valeurPartagee(k));
  });
  // personnage affiché
  const mine = (i: number) => RESEAU.role === "mj" || PARTIE.persos[i].owner === RESEAU.cid;
  let idx = PARTIE.persos.findIndex((p) => p.id === curId);
  if (idx < 0 || !mine(idx)) idx = PARTIE.persos.findIndex((p, i) => mine(i));
  PARTIE.cur = Math.max(0, idx);
  try {
    localStorage.setItem(CLE_STOCKAGE, JSON.stringify(PARTIE));
  } catch (e) {}
  if (P() && (RESEAU.role === "mj" || P().owner === RESEAU.cid)) {
    $("view-fiche").classList.remove("nofiche");
    afficherTout();
  } else {
    $("view-fiche").classList.add("nofiche");
    afficherHistorique();
  }
  reconstruireCarte();
  afficherBestiaire();
  afficherCombat();
  afficherReperesPlan();
  afficherVoletPlan();
  emettre(evenements.afterApply);
}
export function etatConnexion(txt: string, cls: string) {
  const b: HTMLElement = $("netBadge");
  b.hidden = false;
  b.textContent = txt;
  b.className = "netbadge " + (cls || "");
}
export function afficherConnectes(p?: any[]) {
  RESEAU.peers = p || RESEAU.peers || [];
  const n = RESEAU.peers.length;
  etatConnexion(
    `En ligne · ${RESEAU.role === "mj" ? "MJ" : echapper(RESEAU.name || "joueur")} · ${n} connecté${n > 1 ? "s" : ""}`,
    "ok",
  );
  $("netBadge").title = RESEAU.peers.map((x) => `${x.name}${x.role === "mj" ? " (MJ)" : ""}`).join("\n");
}
export function connecterReseau() {
  const q = new URLSearchParams(location.search);
  if (q.get("mj")) localStorage.setItem("aria-mj-code", q.get("mj")!);
  const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/ws?cid=${encodeURIComponent(RESEAU.cid)}&name=${encodeURIComponent(RESEAU.name)}&mj=${encodeURIComponent(localStorage.getItem("aria-mj-code") || "")}`;
  const ws = new WebSocket(url);
  RESEAU.ws = ws;
  etatConnexion("Connexion…", "");
  ws.onmessage = (ev) => {
    let m;
    try {
      m = JSON.parse((ev as any).data);
    } catch (e) {
      return;
    }
    if (m.t === "auth") {
      // la table est protégée : on redonne le mot de passe mémorisé (reconnexion) ou on le demande
      if (!m.err && RESEAU.pass) return envoyerReseau({ t: "login", pass: RESEAU.pass });
      RESEAU.pass = "";
      etatConnexion("Mot de passe requis", "");
      $("authErr").textContent = m.err || "";
      $("authOv").hidden = false;
      setTimeout(() => $("authPass").focus(), 50);
      return;
    }
    if (m.t === "passInfo") {
      RESEAU.passOn = !!m.on;
      emettre(evenements.passInfo);
      return;
    }
    if (m.t === "hello") {
      $("authOv").hidden = true;
      if (m.role === "mj") RESEAU.passOn = !!m.pass;
      RESEAU.role = m.role;
      RESEAU.ready = true;
      PARTIE.mode = m.role === "mj" ? PARTIE.mode || "mj" : "joueur";
      document.body.classList.toggle("online-joueur", m.role !== "mj");
      if (m.role === "mj" && m.empty) {
        envoyerReseau({
          t: "init",
          state: {
            persos: PARTIE.persos,
            best: bestiaire(),
            combat: PARTIE.combat,
            carte: PARTIE.carte,
            regles: reglesPartagees(),
            campagne: PARTIE.campagne,
            notes: PARTIE.notes,
            journal: PARTIE.journal,
            plateau: PARTIE.plateau,
          },
        });
        afficherMessage("Ta partie locale est envoyée au serveur");
      } else appliquerReseau(m.state);
      appliquerMode();
      afficherConnectes(m.peers);
      if (m.role !== "mj" && !PARTIE.persos.some((p) => p.owner === RESEAU.cid)) ouvrirConnexion();
      if (m.role !== "mj" && !RESEAU.name) ouvrirConnexion();
    } else if (m.t === "state") {
      appliquerReseau(m.state);
      afficherConnectes(m.peers);
      if (RESEAU.role !== "mj" && !PARTIE.persos.some((p) => p.owner === RESEAU.cid) && $("joinOv").hidden)
        ouvrirConnexion();
    } else if (m.t === "roll") jetDistant(m);
    else if (evenements.message[m.t]) evenements.message[m.t](m);
  };
  ws.onclose = () => {
    RESEAU.ready = false;
    etatConnexion("Déconnecté · reconnexion…", "ko");
    setTimeout(connecterReseau, 3000);
  };
}
export function jetDistant(m: MessageReseau) {
  const txt = m.dmg ? `${m.who} · ${m.dmg}` : `${m.who} · ${m.label}`;
  PARTIE.hist.unshift({
    label: `${m.who} : ${m.dmg ? m.dmg : m.label}`,
    t: null,
    total: m.total,
    v: m.v,
    cls: m.cls,
  });
  PARTIE.hist = PARTIE.hist.slice(0, 30);
  afficherHistorique();
  const fr = $("floatRoll");
  fr.hidden = false;
  $("frTotal").textContent = m.total;
  $("frVerdict").textContent = m.dmg ? "Dégâts" : m.v;
  $("frVerdict").className = "verdict " + (m.cls || "");
  $("frDetail").textContent = txt;
  $("frDmg").textContent = "";
  clearTimeout(fr._t);
  fr._t = setTimeout(() => {
    fr.hidden = true;
  }, 9000);
}
export function jetReseau(o: MessageReseau) {
  if (RESEAU.on && RESEAU.ready) envoyerReseau(Object.assign({ t: "roll" }, o));
}
export function ouvrirConnexion() {
  const ov = $("joinOv");
  ov.hidden = false;
  $("joinName").value = RESEAU.name || "";
  const free = PARTIE.persos.filter((p) => !p.owner),
    mine = PARTIE.persos.filter((p) => p.owner === RESEAU.cid);
  $("joinList").innerHTML =
    (mine.length
      ? `<li class="sub">Tes personnages : ${mine.map((p) => echapper(p.nom || "Sans nom")).join(", ")}</li>`
      : "") +
    (free.length
      ? free
          .map(
            (p) =>
              `<li><span><b>${echapper(p.nom || "Sans nom")}</b> <small class="sub">${echapper(p.metier || "")}</small></span><button data-claim="${echapper(p.id)}">Jouer ce personnage</button></li>`,
          )
          .join("")
      : `<li class="sub">Aucun personnage libre préparé par le MJ.</li>`);
  $("joinClose").hidden = !mine.length;
}
export function nomPourRejoindre() {
  const n = $("joinName").value.trim();
  if (!n) {
    afficherMessage("Indique ton prénom");
    $("joinName").focus();
    return false;
  }
  RESEAU.name = n;
  localStorage.setItem("aria-name", n);
  envoyerReseau({ t: "name", name: n });
  afficherConnectes();
  return true;
}

export function init_net() {
  $("authForm").onsubmit = (e: Event) => {
    e.preventDefault();
    const v = $("authPass").value;
    if (!v) return;
    RESEAU.pass = v;
    $("authPass").value = "";
    $("authErr").textContent = "Vérification…";
    envoyerReseau({ t: "login", pass: v });
  };
  document.addEventListener("focusout", () =>
    setTimeout(() => {
      if (RESEAU.pending && !saisieEnCours()) appliquerReseau(RESEAU.pending);
    }, 50),
  );
  $("joinList").onclick = (e: Event) => {
    const b = (e.target as any).closest("[data-claim]");
    if (!b || !nomPourRejoindre()) return;
    envoyerReseau({ t: "claim", id: b.dataset.claim });
    const p = PARTIE.persos.find((x) => x.id === b.dataset.claim);
    if (p) {
      p.owner = RESEAU.cid;
      RESEAU.last.p[p.id] = JSON.stringify(p);
      PARTIE.cur = PARTIE.persos.indexOf(p);
    }
    $("joinOv").hidden = true;
    $("view-fiche").classList.remove("nofiche");
    afficherTout();
    afficherMessage("Bonne partie !");
  };
  $("joinNew").onclick = () => {
    if (!nomPourRejoindre()) return;
    const p = Object.assign(persoVide(), { nom: RESEAU.name, owner: RESEAU.cid });
    PARTIE.persos.push(p);
    PARTIE.cur = PARTIE.persos.length - 1;
    $("joinOv").hidden = true;
    $("view-fiche").classList.remove("nofiche");
    sauvegarder();
    afficherTout();
  };
  $("joinFile").onchange = async (e: Event) => {
    const f = (e.target as any).files[0];
    (e.target as any).value = "";
    if (!f || !nomPourRejoindre()) return;
    try {
      const d = JSON.parse(await f.text());
      if (!d || !d.carac) throw 0;
      const p = reparerPerso(Object.assign(persoExemple(), d, { id: "", owner: RESEAU.cid, etat: "soumis" }));
      PARTIE.persos.push(p);
      PARTIE.cur = PARTIE.persos.length - 1;
      $("joinOv").hidden = true;
      $("view-fiche").classList.remove("nofiche");
      sauvegarder();
      afficherTout();
      afficherMessage("Fiche importée");
    } catch (err) {
      afficherMessage("Fichier JSON invalide");
    }
  };
  $("joinClose").onclick = () => {
    if (nomPourRejoindre()) $("joinOv").hidden = true;
  };
  $("joinBtn").onclick = ouvrirConnexion;
  (async () => {
    if (!/^https?:$/.test(location.protocol) || /claude/.test(location.hostname)) return;
    try {
      const r = await fetch("/api/aria", { cache: "no-store" });
      if (!r.ok) return;
      const j = await r.json();
      if (!j.ok) return;
    } catch (e) {
      return;
    }
    RESEAU.on = true;
    document.body.classList.add("online");
    definirCle("aria-partie-en-ligne");
    RESEAU.cid =
      localStorage.getItem("aria-client-id") ||
      (crypto.randomUUID ? crypto.randomUUID() : "c" + Date.now() + Math.random().toString(36).slice(2));
    localStorage.setItem("aria-client-id", RESEAU.cid);
    RESEAU.name = localStorage.getItem("aria-name") || "";
    connecterReseau();
  })();
}
