import { afficherBestiaire } from "./bestiary";
import { afficherCombat } from "./combat";
import { initDes3d } from "./dice3d";
import { initCarte, carteMonde } from "./map";
import { appliquerMode } from "./mode";
import { afficherTout } from "./sheet";
import { $, ecranCompact, estMJ, selectionTous } from "./state";
import { afficherCarnet } from "./carnet";
import { afficherOutils } from "./outils";

export const VUES = ["fiche", "carte", "combat", "bestiaire", "carnet", "outils"];
export function itineraire() {
  let v = location.hash.slice(1);
  if (!VUES.includes(v) || (v === "outils" && !estMJ())) v = "fiche";
  VUES.forEach((k) => {
    $("view-" + k).hidden = k !== v;
  });
  selectionTous(".tabs a").forEach((a) =>
    a.dataset.view === v ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"),
  );
  if (v === "carte") {
    initCarte();
    setTimeout(() => carteMonde && carteMonde.invalidateSize(), 0);
  }
  if (v === "bestiaire") afficherBestiaire();
  if (v === "combat") afficherCombat();
  if (v === "carnet") afficherCarnet();
  if (v === "outils") afficherOutils();
  if (v === "fiche" && !ecranCompact()) $("floatRoll").hidden = true;
  scrollTo(0, 0);
}

export function demarrerApp() {
  afficherTout();
  appliquerMode();
  addEventListener("hashchange", itineraire);
  itineraire();
  // téléphone : raccourcis vers les parties de la fiche (sans toucher à l'adresse, qui sert aux onglets)
  selectionTous("[data-fnav]").forEach(
    (a) =>
      (a.onclick = (e: Event) => {
        e.preventDefault();
        const id = a.getAttribute("href")!.slice(1);
        $(id).scrollIntoView({ behavior: "smooth", block: "start" });
      }),
  );
  (document.fonts ? document.fonts.ready : Promise.resolve()).then(initDes3d, initDes3d);
}
