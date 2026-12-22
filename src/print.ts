// Impression des fiches (et enregistrement en PDF depuis la fenêtre d'impression du navigateur).
import { magieRestante } from "./magic";
import { mageDef } from "./data/magies";
import {
  armureParNom,
  competenceAttaque,
  formaterPrix,
  protectionTotaleDe,
  bouclierEnMain,
  infoEmplacement,
  bourseEnRois,
} from "./equipment";
import { munitionDe, stockMunition } from "./fluid";
import { PERIODES, estSpeciale, scoreOf } from "./sheet";
import { $, CARACS, PARTIE, echapper, afficherMessage } from "./state";
import type { Perso } from "./types";
import { imageSure } from "./images";

/** Niveau d'un score imprimé : cadre double (70 et plus), cadre simple (55 à 69), sans cadre en dessous. */
const niveau = (v: number) => (v >= 70 ? "lv-fort" : v >= 55 ? "lv-moyen" : "");
const titre = (t: string) => `<h2 class="pt"><i></i>${t}<span></span></h2>`;
const lignesVides = (n: number) => `<div class="pl"></div>`.repeat(Math.max(0, n));

/** Armes portées (deux emplacements) : une carte par arme, avec les munitions à tenir à jour au crayon. */
function armesHTML(p: Perso) {
  const slots = Array.isArray(p.armes) ? p.armes.slice(0, 2) : [];
  const cartes = slots
    .map((a: any) => {
      const w = infoEmplacement(a);
      if (!w) return "";
      if (w.bouclier)
        return `<div class="parme"><div class="pah"><b>Bouclier</b><b>${bouclierEnMain({ armes: slots }) ? "+1 prot." : "—"}</b></div></div>`;
      const att = competenceAttaque(w, p);
      const mun = munitionDe(w);
      const infos = [
        `Dégâts ${echapper(w.d || "—")}`,
        +w.m === 2 ? "deux mains" : "une main",
        w.portee ? `portée ${echapper(w.portee)}` : "",
        echapper(att.nom),
      ].filter(Boolean);
      return `<div class="parme"><div class="pah"><b>${echapper(w.n)}</b><b>${att.score} %</b></div>
     <div class="pai">${infos.join(" · ")}${w.note ? ` · ${echapper(w.note)}` : ""}</div>
     ${mun ? `<div class="pai pmun">${echapper(mun)} : ${stockMunition(p, mun)} · restantes <span class="pcrayon"></span></div>` : ""}</div>`;
    })
    .join("");
  return `<section>${titre("Armes")}${cartes || `<p class="meta">Aucune arme en main.</p>`}</section>`;
}

/** Armure, objets et bourse, avec une ligne libre pour ce qu'on ramasse en jeu. */
function equipementHTML(p: Perso) {
  const arm = armureParNom(p.armure);
  const ligne = (g: string, d: string) => `<div class="pe"><span>${g}</span><b>${d}</b></div>`;
  return `<section>${titre("Équipement")}
   ${ligne(`Armure : ${echapper(p.armure || "aucune")}`, arm || p.armure ? `prot. ${protectionTotaleDe(p)}` : "")}
   ${(p.inv || []).map((i) => ligne(echapper(i.n), +i.q > 1 ? `× ${+i.q}` : "× 1")).join("")}
   ${lignesVides(1)}
   <div class="pe pbourse"><span>Bourse</span><span>${formaterPrix(bourseEnRois(p))} · <span class="pcrayon"></span></span></div>
  </section>`;
}

function pouvoirsHTML(p: Perso) {
  const l = p.pouvoirs || [];
  if (!l.length) return "";
  const eff = {
    offensif: "dégâts",
    soin: "soin",
    protection: "protection",
    effet: "effet",
    passif: "passif",
  };
  return `<section>${titre(`Pouvoirs${p.libre ? " (création libre)" : ""}`)}<ul class="pinv">${l
    .map(
      (x) =>
        `<li><b>${echapper(x.nom)}</b> — ${eff[x.effet] || ""}${x.d ? ` ${echapper(x.d)}` : ""}${x.effet !== "passif" && x.comp ? ` · ${echapper(x.comp)}` : ""}${+x.portee! ? ` · ${+x.portee!} m` : ""}${x.usages != null && (x.usages as any) !== "" ? ` · ${+x.usages}/jour` : ""}${x.desc ? `<br><span class="meta">${echapper(x.desc)}</span>` : ""}</li>`,
    )
    .join("")}</ul></section>`;
}

function magieHTML(p: Perso) {
  const m: any = p.magie || {};
  const def = mageDef(m.type || "");
  if (!def && !m.actif) return "";
  const l = [];
  if (def) l.push(`<b>${echapper(def.n)}</b> <span class="meta">(${echapper(def.ecole)})</span>`);
  if (m.actif)
    l.push(
      `Cartes restantes : <b>${magieRestante(p)}</b> (dont ${(m.main || []).length} en main) · ${+m.cercle ? `${m.cercle}${+m.cercle === 1 ? "er" : "e"} cercle` : "disciple"}${m.folie ? " — <b>folie</b>" : magieRestante(p) <= 1 ? " — folie de la fin (−20)" : ""}`,
    );
  if (m.type === "varna")
    l.push(`Région : ${echapper(m.region || "—")} · rituel chaque matin (sinon −20 %)`);
  return `<section>${titre("Magie")}<p class="pm">${l.join("<br>")}</p></section>`;
}

function ficheHTML(p: Perso) {
  const m = +PARTIE.regles.mult || 5;
  const img = imageSure(p.portrait);
  const id = [p.peuple, p.metier, p.origine && `origine : ${p.origine}`, p.age && `${p.age} ans`]
    .filter(Boolean)
    .map((x) => echapper(String(x)))
    .join(" · ");
  const mort = !!p.mort; // la mort est décidée par le MJ (à 0 PV, le personnage n'est qu'à terre)
  // PV : une case par point, les points déjà perdus sont barrés
  const max = Math.max(0, +p.pvMax || 0),
    perdus = Math.max(0, max - Math.max(0, +p.pv || 0));
  const cases =
    max && max <= 24
      ? Array.from({ length: max }, (_, i) => `<i${i >= max - perdus ? ' class="x"' : ""}></i>`).join("")
      : `<span class="pcrayon"></span>`;
  const bl = Math.min(5, Math.max(0, +p.blessures! || 0));
  const ronds = Array.from({ length: 5 }, (_, i) => `<i${i < bl ? ' class="x"' : ""}></i>`).join("");
  const total = CARACS.reduce((t, [k]) => t + (+p.carac[k] || 0), 0);
  const comp = (c: any) => {
    const v = scoreOf(c, p);
    return `<div class="pc"><span>${echapper(c.nom)}</span><small>${c.fixe != null ? "" : echapper([c.c1, c.c2].filter(Boolean).join("/"))}</small><b class="${niveau(v)}">${v}</b></div>`;
  };
  const spec = (c: any) => {
    const sansJet = c.capa || (estSpeciale(c) && c.pct == null);
    // usages limités : une case à cocher par usage
    const u = estSpeciale(c) && +c.usages > 0 ? +c.usages : 0;
    const usages = u
      ? `${u} ${(PERIODES.find(([k]) => k === c.periode) || PERIODES[0])[1]} <span class="pcases">${"<i></i>".repeat(Math.min(u, 12))}</span>`
      : "";
    return `<div class="ps"><b>${echapper(c.nom)}</b><span>${c.potion ? "potion" : c.sort ? "sortilège" : sansJet ? "capacité" : "spéciale"}</span><span>${sansJet ? "—" : `${scoreOf(c, p)} %`}</span><span class="meta">${echapper(c.desc || (c.potion && c.potion.effet) || "")}${usages ? `${c.desc ? " · " : ""}${usages}` : ""}</span></div>`;
  };
  const notes = (p.notes || "")
    .split("\n")
    .filter((l, i, t) => l.trim() || i < t.length - 1)
    .map((l) => `<div class="pl">${echapper(l)}</div>`)
    .join("");
  return `<section class="psheet${mort ? " pmort" : ""}">
  ${mort ? `<div class="ptampon"><b>✝ MORT</b><span>${echapper((p as any).mortCause || "Mort au combat")}</span>${(p as any).mortDate ? `<small>${echapper((p as any).mortDate)}</small>` : ""}</div>` : ""}
  <div class="phead">
   <div class="pport">${img ? `<img src="${img}" alt="">` : "portrait"}</div>
   <div class="pid">
    <h1>${echapper(p.nom || "Sans nom")}</h1>
    <p class="pmeta">${id || "&nbsp;"}</p>
    ${p.langues && p.langues.length ? `<p class="pmeta">Langues : ${echapper(p.langues.join(", "))}</p>` : ""}
    <p class="pq"><b>Je suis génial·e parce que…</b> ${echapper(p.genial || "")}</p>
    <p class="pq"><b>Mais la société a des problèmes avec moi parce que…</b> ${echapper(p.probleme || "")}</p>
   </div>
   <div class="pstat">
    <div class="pbx"><div class="pbh"><b>POINTS DE VIE</b><span>max <b>${max}</b></span></div><div class="pcases">${cases}</div><small>Cocher une case par PV perdu</small></div>
    <div class="pduo">
     <div class="pbx"><small>Protection</small><b class="pgros">${protectionTotaleDe(p)}</b></div>
     <div class="pbx"><small>Blessures</small><div class="pronds">${ronds}</div></div>
    </div>
   </div>
  </div>
  <section>${titre(`Caractéristiques<em>Test : 1d100 sous la valeur × ${m} · total ${total}</em>`)}
   <div class="pmeds">${CARACS.map(([k, n]) => `<div class="pmed" title="${n}"><b>${k}</b><span>${p.carac[k]}</span><small>${Math.min(100, (+p.carac[k] || 0) * m)} %</small></div>`).join("")}</div>
  </section>
  <section>${titre(`Compétences<em><i class="lv-fort"></i>70 + <i class="lv-moyen"></i>55–69</em>`)}
   <div class="pcomps">${p.comps.map(comp).join("")}</div>
  </section>
  <div class="pduo2">${armesHTML(p)}${equipementHTML(p)}</div>
  <section>${titre("Sorts et compétences spéciales")}
   <div class="ps psh"><b>Nom</b><span>Type</span><span>Score</span><span>Effet / notes</span></div>
   ${p.specs.map(spec).join("")}
   ${lignesVides(Math.max(2, 4 - p.specs.length))}
  </section>
  ${magieHTML(p)}
  ${pouvoirsHTML(p)}
  <section class="pcarnet">${titre("Carnet du personnage")}
   <div class="pl"><b>États et blessures :</b> ${echapper(p.etats || "")}</div>
   ${notes}
   <div class="plignes"></div>
  </section>
  <div class="pfoot"><span>Aide de jeu non officielle · Aria est une création de FibreTigre, publiée par Elder Craft d'après l'actual play Game of Rôles produit par Gozulting</span><span>Joueur : <span class="pcrayon"></span></span></div>
 </section>`;
}

export function imprimerFiches(list: Perso[]) {
  if (!list.length) return afficherMessage("Choisis au moins une fiche");
  $("printArea").innerHTML = list.map(ficheHTML).join("");
  try {
    window.print();
  } catch (e) {
    afficherMessage("Impression impossible ici : ouvre la page depuis ton dossier ou ton serveur");
  }
}
