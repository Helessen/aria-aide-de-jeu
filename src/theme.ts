// Thème parchemin (clair) ou sombre. Le choix est gardé sur cet appareil.
const CLE = "aria-theme";
type Theme = "light" | "dark";

/** Thème enregistré ; parchemin par défaut (et pour l'ancien réglage « auto »). */
function lire(): Theme {
  try {
    return localStorage.getItem(CLE) === "dark" ? "dark" : "light";
  } catch (e) {
    return "light";
  }
}

function appliquer(t: Theme) {
  document.documentElement.dataset.theme = t;
  document.querySelectorAll<HTMLElement>("[data-theme-choix]").forEach((b) => {
    b.setAttribute("aria-checked", String(b.dataset.themeChoix === t));
  });
}

export function init_theme() {
  appliquer(lire());
  document.querySelectorAll<HTMLElement>("[data-theme-choix]").forEach((b) => {
    b.onclick = () => {
      const t: Theme = b.dataset.themeChoix === "dark" ? "dark" : "light";
      try {
        localStorage.setItem(CLE, t);
      } catch (e) {
        /* stockage indisponible : le choix ne vaut que pour cette page */
      }
      appliquer(t);
    };
  });
}
