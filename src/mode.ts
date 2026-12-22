import { emettre, evenements } from "./bus";
import { afficherBestiaire } from "./bestiary";
import { afficherCombat } from "./combat";
import { dessinerBrouillard, rafraichirReperes, choisirOutil, outil } from "./map";
import { afficherReperesPlan, afficherVoletPlan } from "./plans";
import { $, PARTIE, estMJ, sauvegarder, afficherMessage } from "./state";

export function appliquerMode() {
  const mj = estMJ();
  document.body.classList.toggle("joueur", !mj);
  $("modeBtn").textContent = mj ? "Mode : MJ" : "Mode : joueur";
  $("modeBtn").setAttribute("aria-pressed", !mj);
  if (!mj && ["reveal", "hide", "add"].includes(outil)) choisirOutil(outil);
  dessinerBrouillard();
  rafraichirReperes();
  afficherReperesPlan();
  afficherVoletPlan();
  afficherBestiaire();
  afficherCombat();
  emettre(evenements.modeChange);
  if (!mj && location.hash === "#outils") location.hash = "#fiche";
}

export function init_mode() {
  $("modeBtn").onclick = () => {
    PARTIE.mode = estMJ() ? "joueur" : "mj";
    sauvegarder();
    appliquerMode();
    afficherMessage(estMJ() ? "Mode MJ : tout est visible" : "Mode joueur : les secrets sont masqués");
  };
}
