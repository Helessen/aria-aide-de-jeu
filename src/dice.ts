import { noterJet } from "./journal";
import { D3 } from "./dice3d";
import { afficherDegats } from "./equipment";
import { jetReseau } from "./net";
import { afficherHistorique } from "./sheet";
import { $, PARTIE, borner, ecranCompact, estMJ, sauvegarder, afficherMessage } from "./state";
import { peutModifierPerso } from "./persos";
import type { Competence, Perso } from "./types";
import { gainProgression, jugerJet } from "./regles";

export let reduire: any;
export let enCoursDeJet: any;
export let tT: any;
export let tU: any;
export const arrondi10 = () => Math.floor(Math.random() * 10);
export function juger(total: number, t: number | null) {
  const j = jugerJet(total, t, PARTIE.regles.crit, PARTIE.regles.fumble);
  return [j.label, j.cls];
}
/** Échec critique : idées de conséquences (livre), à choisir et décrire par le MJ. */
export const ECHECS_CRITIQUES = [
  "l'arme se brise ou reste bloquée",
  "faux mouvement : une partie du corps coincée, −10 % aux prochaines actions physiques",
  "glisse sur le sol et s'étale de tout son long",
  "son arme lui échappe des mains et roule à terre",
  "tombe à la renverse",
  "est sonné pour quelques tours",
];
export type ResultatJet = { total: number; cls: string; v: string; crit: "" | "succes" | "echec" };
/**
 * Jet de d100. ctx : la compétence lancée et son personnage, pour la progression sur un critique
 * (livre : succès critique +5 %, échec critique +1 % à la compétence).
 */
export function lancerD100(
  label: string,
  base: number | null,
  onDone?: (r: ResultatJet) => void,
  ctx?: { perso?: Perso; comp?: Competence },
) {
  if (enCoursDeJet) return;
  enCoursDeJet = true;
  const mod = +$("mod").value || 0;
  const t = base == null ? null : borner(base + mod, 0, 100);
  const tens = arrondi10(),
    units = arrondi10();
  const total = tens === 0 && units === 0 ? 100 : tens * 10 + units;
  // téléphone : la piste de dés est loin de la compétence lancée → résultat dans le bandeau flottant
  const trayVis = !$("view-fiche").hidden && !ecranCompact();
  if (trayVis && innerWidth <= 900)
    $("trayCard").scrollIntoView({ behavior: reduire ? "auto" : "smooth", block: "start" });
  afficherDegats("");
  $("verdict").textContent = "Les dés roulent…";
  $("verdict").className = "verdict";
  $("total").textContent = "…";
  const anim = PARTIE.regles.anim !== false;
  const dur = !trayVis ? (anim ? 700 : 0) : anim ? (D3 ? 1900 : 1150) : 0;
  let spin = 0,
    fspin = 0;
  const fr = $("floatRoll");
  if (!trayVis) {
    fr.hidden = false;
    $("frVerdict").textContent = label;
    $("frVerdict").className = "";
    $("frDetail").textContent = "Les dés roulent…";
    fspin = setInterval(() => {
      $("frTotal").textContent = 1 + Math.floor(Math.random() * 100);
    }, 60);
  }
  if (D3) D3.roll(tens, units, trayVis ? dur : 0);
  else
    spin = setInterval(() => {
      tT.textContent = arrondi10() + "0";
      tU.textContent = arrondi10();
    }, 70);
  if (!D3 && anim) {
    const W = $("tray").clientWidth;
    (
      [
        ["dT", -1, 0],
        ["dU", 1, 90],
      ] as [string, number, number][]
    ).forEach(([id, dir, delay]) => {
      const sx = dir * (W / 2 + 60);
      $(id).animate(
        [
          { transform: `translate(${sx}px,-70px) rotate(${dir * -720}deg)` },
          { transform: `translate(${sx * 0.35}px,30px) rotate(${dir * -260}deg)`, offset: 0.45 },
          { transform: `translate(${sx * 0.1}px,-14px) rotate(${dir * -60}deg)`, offset: 0.7 },
          { transform: "translate(0,6px) rotate(8deg)", offset: 0.88 },
          { transform: "translate(0,0) rotate(0)" },
        ],
        { duration: dur - delay, delay, easing: "cubic-bezier(.25,.7,.3,1)", fill: "backwards" },
      );
    });
  }
  setTimeout(() => {
    if (spin) clearInterval(spin);
    if (fspin) clearInterval(fspin);
    tT.textContent = tens + "0";
    tU.textContent = units;
    const [v, cls] = juger(total, t);
    $("total").textContent = total;
    $("verdict").textContent = v;
    $("verdict").className = "verdict " + cls;
    $("detail").textContent =
      t == null
        ? `${label} · dizaines ${tens}0 + unités ${units}${total === 100 ? " = 100" : ""}`
        : `${label} · seuil ${t}${mod ? ` (${base} ${mod > 0 ? "+" : "−"} ${Math.abs(mod)})` : ""} · marge ${t - total >= 0 ? "+" : ""}${t - total}`;
    PARTIE.hist.unshift({ label, t, total, v, cls });
    PARTIE.hist = PARTIE.hist.slice(0, 30);
    clearTimeout(fr._t);
    if (!trayVis)
      fr._t = setTimeout(() => {
        fr.hidden = true;
      }, 12000);
    $("frTotal").textContent = total;
    $("frVerdict").textContent = v;
    $("frVerdict").className = "verdict " + cls;
    $("frDetail").textContent = $("detail").textContent;
    sauvegarder();
    afficherHistorique();
    enCoursDeJet = false;
    const secret = estSecret();
    const txt = label + (t != null ? ` (seuil ${t})` : "");
    jetReseau({ label: txt, total, v, cls, secret });
    noterJet(txt, total, cls, secret, v);
    const crit: ResultatJet["crit"] = jugerJet(total, null, PARTIE.regles.crit, PARTIE.regles.fumble).crit;
    if (crit) {
      $("detail").textContent +=
        crit === "succes"
          ? " · réussite au-delà du raisonnable : le joueur peut décrire son exploit"
          : " · échec au-delà du raisonnable : le MJ décrit les conséquences";
      progressionCritique(ctx, crit);
    }
    if (onDone) onDone({ total, cls, v, crit });
  }, dur);
}

/** Progression d'une compétence sur un critique (c'est la seule progression du jeu). */
function progressionCritique(ctx: any, crit: string) {
  if (!ctx || !ctx.comp || !ctx.perso || !peutModifierPerso(ctx.perso)) return;
  const n = gainProgression(crit, ctx.comp); // ni capacité ni recette de potion
  if (!n) return;
  ctx.comp.prog = (+ctx.comp.prog || 0) + n;
  sauvegarder();
  afficherMessage(
    `Progression : ${ctx.comp.nom} +${n} % (${crit === "succes" ? "succès" : "échec"} critique)`,
  );
  import("./sheet").then((m) => m.rafraichirScores && m.rafraichirScores());
}

/** Jet secret : coché par le MJ dans la piste de dés, le résultat reste chez lui. */
export const estSecret = () => estMJ() && (forceSecret || !!($("secretRoll") && $("secretRoll").checked));
/** Jet secret imposé (attaques des créatures quand leurs jets sont cachés aux joueurs). */
let forceSecret = false;
export const forcerSecret = (v: boolean) => (forceSecret = v);

export function init_dice() {
  reduire = matchMedia("(prefers-reduced-motion: reduce)").matches;
  enCoursDeJet = false;
  tT = $("dT").querySelector("text");
  tU = $("dU").querySelector("text");
}
