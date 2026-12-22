// Menu « Affichage » de l'en-tête : ouvre / ferme le panneau des réglages (thème, police lisible).
export function init_affichage() {
  const bouton = document.getElementById("affBtn");
  const panneau = document.getElementById("affPanel");
  if (!bouton || !panneau) return;

  const ouvrir = (on: boolean) => {
    panneau.hidden = !on;
    bouton.setAttribute("aria-expanded", String(on));
    if (on) recadrer();
  };

  /** Garde le panneau dans l'écran, quelle que soit la place du bouton dans l'en-tête. */
  const recadrer = () => {
    panneau.style.left = "0px";
    const r = panneau.getBoundingClientRect();
    const depasse = r.right - (document.documentElement.clientWidth - 8);
    if (depasse > 0) panneau.style.left = `${-Math.min(depasse, r.left - 8)}px`;
  };
  window.addEventListener("resize", () => {
    if (!panneau.hidden) recadrer();
  });

  bouton.onclick = () => {
    const on = panneau.hidden;
    ouvrir(on);
    if (on) panneau.querySelector<HTMLElement>('[aria-checked="true"], input')?.focus();
  };
  document.addEventListener("click", (e) => {
    if (panneau.hidden) return;
    const cible = e.target as Node;
    if (!panneau.contains(cible) && !bouton.contains(cible)) ouvrir(false);
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !panneau.hidden) {
      ouvrir(false);
      bouton.focus();
    }
  });
}
