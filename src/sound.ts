// Ambiance sonore : le MJ dépose ses fichiers audio dans le dossier « sons » à côté du serveur
// (mp3, ogg, wav, m4a…). Il lance une ambiance en boucle ou un effet ponctuel ; en réseau, chaque
// joueur joue le même fichier depuis le serveur. Hors serveur, on peut charger des fichiers locaux.
import { evenements } from "./bus";
import { jouer } from "./bruitages";
import { envoyerReseau } from "./net";
import { $, RESEAU, echapper, estMJ, afficherMessage } from "./state";

let amb: HTMLAudioElement | null = null;
let ambName = "";
let locaux: { n: string; url: string }[] = []; // fichiers choisis sur l'ordinateur (hors serveur)
let serveur: string[] = [];
// préférences du son propres à cet ordinateur (pas partagées avec la table)
const PREF = "aria-son";
const preference: { vol: number; mute: boolean; cast: boolean; bruitages?: boolean } = (() => {
  try {
    return Object.assign(
      { vol: 0.6, mute: false, cast: true },
      JSON.parse(localStorage.getItem(PREF) || "{}"),
    );
  } catch {
    return { vol: 0.6, mute: false, cast: true };
  }
})();
const enregistrerPreference = () => {
  try {
    localStorage.setItem(PREF, JSON.stringify(preference));
  } catch {}
};
const vol = () => preference.vol;
const coupe = () => preference.mute;
const urlDe = (n: string) => {
  const l = locaux.find((x) => x.n === n);
  return l ? l.url : "sons/" + encodeURIComponent(n);
};

function fondu(a: HTMLAudioElement, to: number, ms: number, done?: () => void) {
  const from = a.volume,
    t0 = performance.now();
  const step = (t: number) => {
    const k = Math.min(1, (t - t0) / ms);
    a.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k < 1) requestAnimationFrame(step);
    else done && done();
  };
  requestAnimationFrame(step);
}
function jouerAmbiance(n: string, v: number) {
  arreterAmbiance();
  const a = new Audio(urlDe(n));
  a.loop = true;
  a.volume = 0;
  a.play()
    .then(() => fondu(a, coupe() ? 0 : v, 1500))
    .catch(() => afficherMessage("Clique une fois sur la page pour autoriser le son"));
  amb = a;
  ambName = n;
}
function arreterAmbiance() {
  if (!amb) return;
  const a = amb;
  amb = null;
  ambName = "";
  fondu(a, 0, 1200, () => a.pause());
}
function jouerEffet(n: string, v: number) {
  if (coupe()) return;
  const a = new Audio(urlDe(n));
  a.volume = v;
  a.play().catch(() => {});
}

async function refresh() {
  if (!RESEAU.on) return afficherSon();
  try {
    serveur = await (await fetch("api/sons", { cache: "no-store" })).json();
  } catch {
    serveur = [];
  }
  afficherSon();
}
function afficherSon() {
  const box: HTMLElement = $("sndBody");
  if (!box) return;
  const files = [
    ...serveur.map((n) => ({ n, local: false })),
    ...locaux.map((x) => ({ n: x.n, local: true })),
  ];
  box.innerHTML = `<div class="row" style="margin:0 0 8px;align-items:center">
    <button id="sndStop"${amb ? "" : " disabled"}>Arrêter l'ambiance</button>
    <label class="chk" style="flex:1 1 200px">Volume <input type="range" id="sndVol" min="0" max="1" step="0.05" value="${vol()}" style="flex:1"></label>
    ${RESEAU.on ? `<label class="chk"><input type="checkbox" id="sndCast"${preference.cast ? " checked" : ""}> Diffuser aux joueurs</label>` : ""}
    <label class="chk"><input type="checkbox" id="sndBrui"${(preference as any).bruitages !== false ? " checked" : ""}> Bruitages de combat</label>
    <button id="sndRefresh">Actualiser</button>
   </div>
   ${amb ? `<p class="sub" style="margin:0 0 6px">En cours : <b>${echapper(ambName)}</b></p>` : ""}
   <ul class="sndlist">${
     files
       .map(
         (f) =>
           `<li class="${f.n === ambName ? "on" : ""}"><span>${echapper(f.n.replace(/\.[a-z0-9]+$/i, ""))}${f.local ? ` <small class="sub">(local)</small>` : ""}</span><button data-snd-amb="${echapper(f.n)}">Ambiance</button><button data-snd-fx="${echapper(f.n)}">Effet</button></li>`,
       )
       .join("") ||
     `<li class="sub">${RESEAU.on ? "Aucun son : dépose des fichiers audio (mp3, ogg, wav, m4a) dans le dossier « sons » à côté de server.cjs, puis « Actualiser »." : "Hors serveur : choisis des fichiers sur ton ordinateur (ils ne sont joués que sur ce PC)."}</li>`
   }</ul>
   <label class="sndadd">Ajouter des sons depuis l'ordinateur (lecture sur ce PC uniquement)<input type="file" id="sndFiles" accept="audio/*" multiple></label>`;
  const cast = () => RESEAU.on && preference.cast;
  box.querySelectorAll("[data-snd-amb]").forEach(
    (b: any) =>
      (b.onclick = () => {
        const n = b.dataset.sndAmb;
        jouerAmbiance(n, vol());
        if (cast() && !locaux.some((x) => x.n === n))
          envoyerReseau({ t: "sound", action: "play", file: n, vol: vol() });
        afficherSon();
      }),
  );
  box.querySelectorAll("[data-snd-fx]").forEach(
    (b: any) =>
      (b.onclick = () => {
        const n = b.dataset.sndFx;
        jouerEffet(n, vol());
        if (cast() && !locaux.some((x) => x.n === n))
          envoyerReseau({ t: "sound", action: "fx", file: n, vol: vol() });
      }),
  );
  $("sndStop").onclick = () => {
    arreterAmbiance();
    if (cast()) envoyerReseau({ t: "sound", action: "stop" });
    afficherSon();
  };
  $("sndVol").oninput = (e: any) => {
    preference.vol = +e.target.value;
    if (amb && !coupe()) amb.volume = vol();
    enregistrerPreference();
  };
  $("sndVol").onchange = () => cast() && envoyerReseau({ t: "sound", action: "vol", vol: vol() });
  if ($("sndCast"))
    $("sndCast").onchange = (e: any) => ((preference.cast = e.target.checked), enregistrerPreference());
  $("sndRefresh").onclick = refresh;
  $("sndBrui").onchange = (e: Event) => {
    (preference as any).bruitages = (e.target as any).checked;
    enregistrerPreference();
    if ((preference as any).bruitages) jouer("parade");
  };
  $("sndFiles").onchange = (e: any) => {
    for (const f of e.target.files) locaux.push({ n: f.name, url: URL.createObjectURL(f) });
    afficherSon();
  };
}

/** Joueur : reçoit les ordres du MJ. */
function recevoir(m: any) {
  if (m.action === "play") jouerAmbiance(m.file, m.vol);
  else if (m.action === "fx") jouerEffet(m.file, m.vol);
  else if (m.action === "stop") arreterAmbiance();
  else if (m.action === "vol" && amb && !coupe()) amb.volume = m.vol;
  afficherSourdine();
}
function afficherSourdine() {
  const b: HTMLElement = $("sndMute");
  if (!b) return;
  b.textContent = coupe() ? "Son coupé" : "Son activé";
  b.setAttribute("aria-pressed", String(!coupe()));
}

export function init_sound() {
  evenements.message.sound = recevoir;
  afficherSon();
  evenements.afterApply.push(() => {
    if (estMJ() && RESEAU.on && !serveur.length) refresh();
  });
  $("sndMute").onclick = () => {
    preference.mute = !coupe();
    enregistrerPreference();
    if (amb) amb.volume = coupe() ? 0 : vol();
    afficherSourdine();
  };
  afficherSourdine();
}
