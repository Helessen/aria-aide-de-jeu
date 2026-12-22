// Police très lisible : Verdana si l'appareil l'a, sinon Atkinson Hyperlegible (libre, intégrée).
import "@fontsource/atkinson-hyperlegible/latin-400.css";
import "@fontsource/atkinson-hyperlegible/latin-700.css";

const CLE = "aria-lisible";

function actif(): boolean {
  try {
    return localStorage.getItem(CLE) === "1";
  } catch (e) {
    return false;
  }
}

function appliquer(on: boolean) {
  if (on) document.documentElement.dataset.lisible = "1";
  else delete document.documentElement.dataset.lisible;
  const c = document.getElementById("lisibleChk") as HTMLInputElement | null;
  if (c) c.checked = on;
}

export function init_accessibilite() {
  appliquer(actif());
  const c = document.getElementById("lisibleChk") as HTMLInputElement | null;
  if (!c) return;
  c.onchange = () => {
    try {
      localStorage.setItem(CLE, c.checked ? "1" : "0");
    } catch (e) {
      /* stockage indisponible : le choix ne vaut que pour cette page */
    }
    appliquer(c.checked);
  };
}
