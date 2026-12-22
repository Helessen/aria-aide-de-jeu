// Bulles d'aide « ? » : un clic ouvre l'explication, un second clic, Échap ou un clic ailleurs la referme.
// Le clic (plutôt que le survol) marche aussi sur téléphone et laisse le temps de lire un texte long.
export function init_aide() {
  const boutons = [...document.querySelectorAll<HTMLButtonElement>(".aide-btn")];
  const bulle = (b: HTMLButtonElement) => document.getElementById(b.getAttribute("aria-controls") || "");

  const fermer = (b: HTMLButtonElement) => {
    const p = bulle(b);
    if (p) p.hidden = true;
    b.setAttribute("aria-expanded", "false");
  };

  boutons.forEach((b) => {
    b.onclick = () => {
      const p = bulle(b);
      if (!p) return;
      const ouvrir = p.hidden;
      boutons.forEach(fermer);
      if (ouvrir) {
        p.hidden = false;
        b.setAttribute("aria-expanded", "true");
      }
    };
  });

  document.addEventListener("click", (e) => {
    const cible = e.target as Node;
    boutons.forEach((b) => {
      const p = bulle(b);
      if (p && !p.hidden && !p.contains(cible) && !b.contains(cible)) fermer(b);
    });
  });
  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    const ouvert = boutons.find((b) => b.getAttribute("aria-expanded") === "true");
    if (ouvert) {
      fermer(ouvert);
      ouvert.focus();
    }
  });
}
