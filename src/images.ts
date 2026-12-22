// Images (portraits, créatures) : choisies sur l'ordinateur, réduites et compressées avant d'être
// enregistrées dans la partie (sinon la sauvegarde du navigateur, limitée à ~5 Mo, sature vite).
import { echapper } from "./state";

const MAX = 320; // côté le plus long, en pixels
const QUALITE = 0.82;

/** Ouvre le sélecteur de fichier et renvoie l'image réduite (data URL JPEG), ou null. */
export function choisirImage(max = MAX): Promise<string | null> {
  return new Promise((resolve) => {
    const inp = document.createElement("input");
    inp.type = "file";
    inp.accept = "image/*";
    inp.onchange = async () => {
      const f = inp.files && inp.files[0];
      if (!f) return resolve(null);
      try {
        resolve(await reduireImage(f, max));
      } catch {
        resolve(null);
      }
    };
    inp.click();
  });
}

export function reduireImage(file: Blob, max = MAX): Promise<string> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const r = Math.min(1, max / Math.max(img.width, img.height));
      const w = Math.max(1, Math.round(img.width * r)),
        h = Math.max(1, Math.round(img.height * r));
      const cv = document.createElement("canvas");
      cv.width = w;
      cv.height = h;
      const ctx = cv.getContext("2d");
      ctx!.fillStyle = "#fff"; // fond blanc pour les PNG transparents
      ctx!.fillRect(0, 0, w, h);
      ctx!.drawImage(img, 0, 0, w, h);
      URL.revokeObjectURL(url);
      resolve(cv.toDataURL("image/jpeg", QUALITE));
    };
    img.onerror = () => (URL.revokeObjectURL(url), reject(new Error("image illisible")));
    img.src = url;
  });
}

/** Seules les images enregistrées par l'application (data URL) sont affichées. */
export const imageSure = (src: any) =>
  typeof src === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(src) ? src : "";

const COULEURS = ["#7a2236", "#2f5d50", "#3b4f7a", "#7a5a22", "#5a3b7a", "#22607a"];
/** Vignette : l'image, sinon les initiales sur une couleur stable. */
export function avatarDe(src: any, nom: string, cls = "av") {
  const s = imageSure(src);
  if (s) return `<img class="${cls}" src="${s}" alt="">`;
  const ini =
    String(nom || "?")
      .replace(/\(.*?\)/g, "")
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((w) => w[0] || "")
      .join("")
      .toUpperCase() || "?";
  const c = COULEURS[[...String(nom || "")].reduce((t, ch) => t + ch.charCodeAt(0), 0) % COULEURS.length];
  return `<span class="${cls} avi" style="background:${c}" aria-hidden="true">${echapper(ini)}</span>`;
}
