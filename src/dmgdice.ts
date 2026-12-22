// Dés de dégâts animés : après une attaque réussie, les dés de l'arme (1d4, 1d6+1, 2d6…) roulent
// dans la piste de dés (et dans le petit panneau flottant quand on est sur un autre onglet).
import { $, echapper } from "./state";

/** Forme du dé selon son nombre de faces (viewBox 0 0 40 40). */
function forme(sides: number) {
  switch (sides) {
    case 4:
      return `<polygon points="20,3 37,35 3,35"/>`;
    case 8:
      return `<polygon points="20,2 38,20 20,38 2,20"/>`;
    case 10:
      return `<polygon points="20,2 37,16 30,37 10,37 3,16"/>`;
    case 12:
      return `<polygon points="20,2 37,14 31,36 9,36 3,14"/>`;
    case 20:
      return `<polygon points="20,2 36,11 36,29 20,38 4,29 4,11"/>`;
    case 6:
    case 3:
      return `<rect x="4" y="4" width="32" height="32" rx="7"/>`;
    default:
      return `<circle cx="20" cy="20" r="17"/>`;
  }
}
const deHTML = (sides: number, i: number, cls: string) =>
  `<span class="dd ${cls}" style="--i:${i}" title="d${sides}"><svg viewBox="0 0 40 40" aria-hidden="true">${forme(sides)}<text x="20" y="${sides === 4 ? 28 : 25}">?</text></svg><small>d${sides}</small></span>`;

export type GroupeDes = {
  sides: number;
  dice: number[];
  b: number;
  total: number;
  label?: string;
  crit?: boolean;
};

let seq = 0;
/**
 * Affiche et anime un groupe de dés. append : ajoute à la suite (second jet d'un succès critique).
 */
export function animerDes(g: GroupeDes, append = false) {
  const id = ++seq;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const html = `<div class="ddgroup${g.crit ? " crit" : ""}" data-g="${id}">${g.label ? `<span class="ddlbl">${echapper(g.label)}</span>` : ""}${g.dice
    .map((_, i) => deHTML(g.sides, i, g.crit ? "crit" : ""))
    .join(
      "",
    )}${g.b ? `<span class="ddb">${g.b > 0 ? "+" : "−"} ${Math.abs(g.b)}</span>` : ""}<span class="ddt">= <b>…</b></span></div>`;
  for (const box of [$("dmgDice"), $("frDice")]) {
    if (!box) continue;
    if (append) box.insertAdjacentHTML("beforeend", html);
    else box.innerHTML = html;
  }
  const dur = reduce ? 0 : 900;
  const t0 = performance.now();
  const tick = (t: number) => {
    const done = t - t0 >= dur;
    document.querySelectorAll(`[data-g="${id}"]`).forEach((grp) => {
      grp.querySelectorAll(".dd").forEach((el, i) => {
        const tx = el.querySelector("text");
        // chaque dé s'arrête un peu après le précédent
        const fin = done || t - t0 >= dur - (g.dice.length - 1 - i) * 90;
        tx!.textContent = String(fin ? g.dice[i] : 1 + Math.floor(Math.random() * g.sides));
        el.classList.toggle("done", fin);
      });
      if (done) {
        grp.querySelector(".ddt b")!.textContent = String(g.total);
        grp.classList.add("done");
      }
    });
    if (!done) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
export function effacerDes() {
  for (const box of [$("dmgDice"), $("frDice")]) if (box) box.innerHTML = "";
}
