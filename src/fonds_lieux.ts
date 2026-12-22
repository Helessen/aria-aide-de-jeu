// Plans de lieux dessinés sur mesure (24 × 18 cases, graine fixe) : maison, taverne et sa cave,
// village, et un donjon en six salles qui se raccordent (les sorties sont au même endroit d'un plan
// à l'autre et portent une étiquette « vers … »). Tout est dessiné au canvas : aucune image externe.
import {
  TAILLE_CASE,
  arbre,
  buisson,
  caisse,
  choisir,
  entre,
  herbe,
  mouchetures,
  nuance,
  ombre,
  rocher,
  tachesFond,
  tonneau,
  vignette,
} from "./fonds";
import { dalles, hexagone, lueur } from "./fonds_sirene";

type Rnd = () => number;
type C = CanvasRenderingContext2D;
type Gen = (c: C, W: number, H: number, R: Rnd) => void;

/** Coordonnées en cases → pixels. */
const X = (n: number) => n * TAILLE_CASE;

/* ====================================================================== matériaux */
function remplir(c: C, x: number, y: number, w: number, h: number, f: () => void) {
  c.save();
  c.beginPath();
  c.rect(X(x), X(y), X(w), X(h));
  c.clip();
  f();
  c.restore();
}
/** Plancher de bois : lames, veinage, clous. */
function planches(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  R: Rnd,
  base = "#7a5634",
  vertical = false,
) {
  remplir(c, x, y, w, h, () => {
    c.fillStyle = nuance(base, -40);
    c.fillRect(X(x), X(y), X(w), X(h));
    const lame = 16;
    const long = vertical ? X(h) : X(w),
      court = vertical ? X(w) : X(h);
    for (let a = 0; a < court; a += lame) {
      let b = -entre(R, 0, 120);
      while (b < long) {
        const l = entre(R, 90, 220);
        c.fillStyle = nuance(base, entre(R, -16, 14));
        if (vertical) c.fillRect(X(x) + a + 1, X(y) + b + 1, lame - 2, l - 2);
        else c.fillRect(X(x) + b + 1, X(y) + a + 1, l - 2, lame - 2);
        // veinage
        c.strokeStyle = "rgba(40,22,8,.18)";
        c.lineWidth = 1;
        for (let k = 0; k < 2; k++) {
          const o = entre(R, 4, lame - 4);
          c.beginPath();
          if (vertical) {
            c.moveTo(X(x) + a + o, X(y) + b + 4);
            c.lineTo(X(x) + a + o + entre(R, -2, 2), X(y) + b + l - 4);
          } else {
            c.moveTo(X(x) + b + 4, X(y) + a + o);
            c.lineTo(X(x) + b + l - 4, X(y) + a + o + entre(R, -2, 2));
          }
          c.stroke();
        }
        // clous
        c.fillStyle = "rgba(30,20,10,.55)";
        for (const e of [5, l - 5]) {
          if (vertical) c.fillRect(X(x) + a + lame / 2 - 1, X(y) + b + e, 2, 2);
          else c.fillRect(X(x) + b + e, X(y) + a + lame / 2 - 1, 2, 2);
        }
        b += l;
      }
    }
  });
}
/** Dallage de pierre (même rendu que les plans du temple). */
function pierres(c: C, x: number, y: number, w: number, h: number, R: Rnd, base = "#8a8274", t = 24) {
  remplir(c, x, y, w, h, () =>
    dalles(
      c,
      X(x),
      X(y),
      X(w),
      X(h),
      R,
      [base, hexagone(base, 10), hexagone(base, -10), hexagone(base, 16)],
      hexagone(base, -45),
      t,
    ),
  );
}
/** Terre battue (cave, chemins). */
function terre(c: C, x: number, y: number, w: number, h: number, R: Rnd, base = "#6b5a43") {
  remplir(c, x, y, w, h, () => {
    c.fillStyle = base;
    c.fillRect(X(x), X(y), X(w), X(h));
    c.save();
    c.translate(X(x), X(y));
    tachesFond(
      c,
      X(w),
      X(h),
      R,
      (w * h) / 3,
      [nuance(base, 18), nuance(base, -22), nuance(base, -10)],
      20,
      70,
      0.5,
    );
    mouchetures(c, X(w), X(h), R, w * h * 10, [nuance(base, -35), nuance(base, 25)], 1, 2.5, 0.6);
    c.restore();
  });
}
/** Mur épais en blocs de pierre, avec un liseré clair sur le dessus. */
function mur(c: C, x: number, y: number, w: number, h: number, R: Rnd, base = "#4d453c") {
  c.save();
  c.shadowColor = "rgba(0,0,0,.7)";
  c.shadowBlur = 14;
  c.fillStyle = nuance(base, -25);
  c.fillRect(X(x), X(y), X(w), X(h));
  c.restore();
  remplir(c, x, y, w, h, () => {
    const t = 14;
    for (let yy = X(y); yy < X(y + h); yy += t) {
      let xx = X(x) - entre(R, 0, 20);
      while (xx < X(x + w)) {
        const l = entre(R, 16, 30);
        c.fillStyle = nuance(base, entre(R, -14, 16));
        c.fillRect(xx + 1, yy + 1, l - 2, t - 2);
        xx += l;
      }
    }
  });
  c.strokeStyle = "rgba(255,240,210,.12)";
  c.lineWidth = 2;
  c.strokeRect(X(x) + 1, X(y) + 1, X(w) - 2, X(h) - 2);
}
/** Mur de planches (cloisons d'une maison). */
function cloison(c: C, x: number, y: number, w: number, h: number) {
  c.fillStyle = "#3a2716";
  c.fillRect(X(x), X(y), X(w), X(h));
  c.fillStyle = "#5a3c22";
  c.fillRect(X(x) + 3, X(y) + 3, X(w) - 6, X(h) - 6);
}
/** Porte dans un mur (une case, ou deux si double). Sens : « h » dans un mur horizontal, « v » vertical. */
function porte(c: C, x: number, y: number, sens: "h" | "v", ouverte = false, double = false, fer = false) {
  const lw = double ? 2 : 1;
  const px = X(x),
    py = X(y);
  const w = sens === "h" ? X(lw) : TAILLE_CASE,
    h = sens === "h" ? TAILLE_CASE : X(lw);
  // seuil
  c.fillStyle = "#6e665a";
  c.fillRect(px, py, w, h);
  const bois = fer ? "#4a4a4e" : "#7b5530";
  c.save();
  c.shadowColor = "rgba(0,0,0,.6)";
  c.shadowBlur = 6;
  if (!ouverte) {
    const e = 12;
    c.fillStyle = bois;
    if (sens === "h") c.fillRect(px + 2, py + TAILLE_CASE / 2 - e / 2, w - 4, e);
    else c.fillRect(px + TAILLE_CASE / 2 - e / 2, py + 2, e, h - 4);
    c.restore();
    c.strokeStyle = fer ? "#26262a" : "#3e2812";
    c.lineWidth = 2;
    if (sens === "h") {
      c.strokeRect(px + 2, py + TAILLE_CASE / 2 - e / 2, w - 4, e);
      for (let k = 1; k < lw * 4; k++) {
        c.beginPath();
        c.moveTo(px + 2 + (k * (w - 4)) / (lw * 4), py + TAILLE_CASE / 2 - e / 2);
        c.lineTo(px + 2 + (k * (w - 4)) / (lw * 4), py + TAILLE_CASE / 2 + e / 2);
        c.stroke();
      }
    } else {
      c.strokeRect(px + TAILLE_CASE / 2 - e / 2, py + 2, e, h - 4);
      for (let k = 1; k < lw * 4; k++) {
        c.beginPath();
        c.moveTo(px + TAILLE_CASE / 2 - e / 2, py + 2 + (k * (h - 4)) / (lw * 4));
        c.lineTo(px + TAILLE_CASE / 2 + e / 2, py + 2 + (k * (h - 4)) / (lw * 4));
        c.stroke();
      }
    }
    // poignée
    c.fillStyle = "#c9a85a";
    c.beginPath();
    if (sens === "h") c.arc(px + w - 10, py + TAILLE_CASE / 2, 2.5, 0, 7);
    else c.arc(px + TAILLE_CASE / 2, py + h - 10, 2.5, 0, 7);
    c.fill();
  } else {
    // battant ouvert, à 90°
    c.fillStyle = bois;
    if (sens === "h") c.fillRect(px + 2, py + TAILLE_CASE / 2, 8, TAILLE_CASE * 0.9);
    else c.fillRect(px + TAILLE_CASE / 2, py + 2, TAILLE_CASE * 0.9, 8);
    c.restore();
  }
}
/** Étiquettes en attente : posées à la toute fin, au-dessus de l'obscurité. */
let enAttente: [number, number, string][] = [];
/** Petite étiquette de parchemin : sortie vers un autre plan. */
function etiquette(_c: C, cx: number, cy: number, txt: string) {
  enAttente.push([cx, cy, txt]);
}
function dessinerEtiquette(c: C, cx: number, cy: number, txt: string) {
  c.save();
  c.font = "600 14px Georgia, serif";
  const w = c.measureText(txt).width + 16,
    h = 22;
  const x = Math.max(4, Math.min(c.canvas.width - w - 4, cx - w / 2)),
    y = Math.max(4, Math.min(c.canvas.height - h - 4, cy - h / 2));
  c.shadowColor = "rgba(0,0,0,.6)";
  c.shadowBlur = 6;
  c.fillStyle = "rgba(240,226,190,.93)";
  c.beginPath();
  c.roundRect(x, y, w, h, 5);
  c.fill();
  c.shadowBlur = 0;
  c.strokeStyle = "#7a5a2a";
  c.lineWidth = 1;
  c.stroke();
  c.fillStyle = "#3b2a14";
  c.textBaseline = "middle";
  c.fillText(txt, x + 8, y + h / 2 + 1);
  c.restore();
}
/** Assombrit tout (lieu fermé), avant d'ajouter les lueurs. */
function obscurite(c: C, W: number, H: number, a = 0.45) {
  c.fillStyle = `rgba(8,6,10,${a})`;
  c.fillRect(0, 0, W, H);
}

/* ====================================================================== mobilier */
function table(c: C, cx: number, cy: number, w: number, h: number, R: Rnd, ronde = false) {
  const x = X(cx),
    y = X(cy);
  ombre(c, x + 6, y + 8, X(w) * 0.6, X(h) * 0.6, 0.45);
  const g = c.createLinearGradient(x - X(w) / 2, y - X(h) / 2, x + X(w) / 2, y + X(h) / 2);
  g.addColorStop(0, "#9a6c3e");
  g.addColorStop(1, "#5f3d1e");
  c.fillStyle = g;
  c.beginPath();
  if (ronde) c.ellipse(x, y, X(w) / 2, X(h) / 2, 0, 0, 7);
  else c.roundRect(x - X(w) / 2, y - X(h) / 2, X(w), X(h), 4);
  c.fill();
  c.strokeStyle = "#3e2812";
  c.lineWidth = 2;
  c.stroke();
  // objets posés : chope, assiette, bougie
  for (let i = 0; i < Math.max(2, w * h); i++) {
    const ox = x + entre(R, -X(w) * 0.32, X(w) * 0.32),
      oy = y + entre(R, -X(h) * 0.28, X(h) * 0.28);
    const k = R();
    if (k < 0.4) {
      c.fillStyle = "#c9c2b2";
      c.beginPath();
      c.arc(ox, oy, 6, 0, 7);
      c.fill();
      c.strokeStyle = "rgba(0,0,0,.25)";
      c.stroke();
    } else if (k < 0.75) {
      c.fillStyle = "#8a7350";
      c.beginPath();
      c.arc(ox, oy, 4.5, 0, 7);
      c.fill();
      c.fillStyle = "#e8d9a8";
      c.beginPath();
      c.arc(ox, oy, 3, 0, 7);
      c.fill();
    } else {
      c.fillStyle = "#efe6cf";
      c.beginPath();
      c.arc(ox, oy, 3, 0, 7);
      c.fill();
      lueur(c, ox, oy, 26, "255,200,120", 0.35);
    }
  }
}
function tabouret(c: C, x: number, y: number) {
  ombre(c, x + 3, y + 4, 11, 10, 0.4);
  c.fillStyle = "#7a5230";
  c.beginPath();
  c.arc(x, y, 9, 0, 7);
  c.fill();
  c.strokeStyle = "#3e2812";
  c.lineWidth = 1.5;
  c.stroke();
}
/** Tabourets autour d'une table (en cases). */
function autour(c: C, cx: number, cy: number, w: number, h: number, n: number, R: Rnd) {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + entre(R, -0.15, 0.15);
    tabouret(c, X(cx) + Math.cos(a) * (X(w) / 2 + 14), X(cy) + Math.sin(a) * (X(h) / 2 + 14));
  }
}
function banc(c: C, x: number, y: number, w: number, h: number) {
  ombre(c, X(x) + X(w) / 2 + 4, X(y) + X(h) / 2 + 5, X(w) / 2, X(h) / 2, 0.35);
  c.fillStyle = "#6e4a2a";
  c.fillRect(X(x) + 3, X(y) + 3, X(w) - 6, X(h) - 6);
  c.strokeStyle = "#3e2812";
  c.lineWidth = 1.5;
  c.strokeRect(X(x) + 3, X(y) + 3, X(w) - 6, X(h) - 6);
}
function lit(c: C, x: number, y: number, w: number, h: number, couverture = "#7d2d2d", paille = false) {
  const px = X(x) + 4,
    py = X(y) + 4,
    pw = X(w) - 8,
    ph = X(h) - 8;
  ombre(c, px + pw / 2 + 5, py + ph / 2 + 6, pw * 0.6, ph * 0.6, 0.45);
  c.fillStyle = "#5c3d20";
  c.fillRect(px, py, pw, ph);
  if (paille) {
    c.fillStyle = "#c9ad62";
    c.fillRect(px + 3, py + 3, pw - 6, ph - 6);
    return;
  }
  c.fillStyle = "#e9e1cc"; // oreiller
  const vertical = ph > pw;
  if (vertical) c.fillRect(px + 5, py + 5, pw - 10, 14);
  else c.fillRect(px + 5, py + 5, 14, ph - 10);
  c.fillStyle = couverture;
  if (vertical) c.fillRect(px + 3, py + 24, pw - 6, ph - 27);
  else c.fillRect(px + 24, py + 3, pw - 27, ph - 6);
  c.strokeStyle = "rgba(0,0,0,.25)";
  c.lineWidth = 1;
  for (let k = 1; k < 4; k++) {
    c.beginPath();
    if (vertical) {
      c.moveTo(px + 3, py + 24 + ((ph - 27) * k) / 4);
      c.lineTo(px + pw - 3, py + 24 + ((ph - 27) * k) / 4);
    } else {
      c.moveTo(px + 24 + ((pw - 27) * k) / 4, py + 3);
      c.lineTo(px + 24 + ((pw - 27) * k) / 4, py + ph - 3);
    }
    c.stroke();
  }
}
/** Cheminée adossée à un mur (feu allumé). */
function cheminee(c: C, x: number, y: number, w: number, sens: "n" | "o" = "n") {
  const px = X(x),
    py = X(y);
  const pw = sens === "n" ? X(w) : TAILLE_CASE,
    ph = sens === "n" ? TAILLE_CASE : X(w);
  c.fillStyle = "#6b625a";
  c.fillRect(px, py, pw, ph);
  c.fillStyle = "#1c1410";
  if (sens === "n") c.fillRect(px + 10, py + 6, pw - 20, ph - 14);
  else c.fillRect(px + 6, py + 10, pw - 14, ph - 20);
  // flammes
  const fx = px + pw / 2,
    fy = py + ph / 2;
  for (let i = 0; i < 6; i++) {
    c.fillStyle = ["#ffd36a", "#ff9a3a", "#e2541c"][i % 3];
    c.beginPath();
    c.arc(fx + (i - 2.5) * 5, fy + Math.sin(i) * 3, 6 - (i % 3), 0, 7);
    c.fill();
  }
  lueur(c, fx, fy, X(3), "255,150,60", 0.5);
}
function comptoir(c: C, x: number, y: number, w: number, h: number) {
  ombre(c, X(x) + X(w) / 2 + 5, X(y) + X(h) / 2 + 6, X(w) * 0.55, X(h) * 0.55, 0.45);
  const g = c.createLinearGradient(X(x), X(y), X(x + w), X(y + h));
  g.addColorStop(0, "#8f5f33");
  g.addColorStop(1, "#4f3016");
  c.fillStyle = g;
  c.fillRect(X(x) + 4, X(y) + 4, X(w) - 8, X(h) - 8);
  c.strokeStyle = "#2d1a0a";
  c.lineWidth = 3;
  c.strokeRect(X(x) + 4, X(y) + 4, X(w) - 8, X(h) - 8);
  c.strokeStyle = "rgba(255,220,160,.2)";
  c.lineWidth = 1;
  c.strokeRect(X(x) + 8, X(y) + 8, X(w) - 16, X(h) - 16);
}
/** Étagère contre un mur, chargée de bouteilles, pots ou livres. */
function etagere(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  R: Rnd,
  contenu: "bouteilles" | "pots" | "livres" = "bouteilles",
) {
  c.fillStyle = "#4a2f17";
  c.fillRect(X(x) + 2, X(y) + 2, X(w) - 4, X(h) - 4);
  const horiz = w >= h;
  const n = Math.round((horiz ? X(w) : X(h)) / 11);
  for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n;
    const ox = horiz ? X(x) + 6 + t * (X(w) - 12) : X(x) + X(w) / 2 + entre(R, -6, 6);
    const oy = horiz ? X(y) + X(h) / 2 + entre(R, -6, 6) : X(y) + 6 + t * (X(h) - 12);
    if (contenu === "livres") {
      c.fillStyle = choisir(R, ["#6d2323", "#2f4a6b", "#3d5a2c", "#7a5a22", "#4b2f5a"]);
      c.fillRect(ox - 4, oy - 7, 8, 14);
    } else {
      c.fillStyle =
        contenu === "pots"
          ? choisir(R, ["#a8794a", "#8c6a48", "#c2a37a"])
          : choisir(R, ["#2e5a3a", "#5a2a2a", "#3a4a6a", "#6a5a2a"]);
      c.beginPath();
      c.arc(ox, oy, contenu === "pots" ? 5 : 3.5, 0, 7);
      c.fill();
    }
  }
}
function sac(c: C, x: number, y: number, R: Rnd) {
  ombre(c, x + 4, y + 5, 14, 12, 0.4);
  c.fillStyle = nuance("#b39a6b", entre(R, -15, 10));
  c.beginPath();
  c.ellipse(x, y, 13, 11, entre(R, 0, 3), 0, 7);
  c.fill();
  c.fillStyle = "#7d6a46";
  c.beginPath();
  c.arc(x + 6, y - 6, 3, 0, 7);
  c.fill();
}
function coffre(c: C, x: number, y: number, R: Rnd, or = false) {
  c.save();
  c.translate(x, y);
  c.rotate(entre(R, -0.15, 0.15));
  ombre(c, 4, 6, 24, 16, 0.45);
  c.fillStyle = "#6e4320";
  c.fillRect(-20, -13, 40, 26);
  c.strokeStyle = "#2a2a2a";
  c.lineWidth = 3;
  c.strokeRect(-20, -13, 40, 26);
  c.beginPath();
  c.moveTo(-8, -13);
  c.lineTo(-8, 13);
  c.moveTo(8, -13);
  c.lineTo(8, 13);
  c.stroke();
  c.fillStyle = "#c9a24a";
  c.fillRect(-3, -4, 6, 7);
  if (or) {
    for (let i = 0; i < 14; i++) {
      c.fillStyle = choisir(R, ["#f2cf5a", "#d9b03c", "#ffe58a"]);
      c.beginPath();
      c.arc(entre(R, -17, 17), entre(R, -10, 10), 3, 0, 7);
      c.fill();
    }
  }
  c.restore();
}
function tas_or(c: C, x: number, y: number, r: number, R: Rnd) {
  ombre(c, x + 3, y + 4, r * 1.2, r, 0.4);
  for (let i = 0; i < r * 3; i++) {
    const a = R() * 7,
      d = Math.sqrt(R()) * r;
    c.fillStyle = choisir(R, ["#f2cf5a", "#d9b03c", "#ffe58a", "#b88f2a"]);
    c.beginPath();
    c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, entre(R, 2, 3.5), 0, 7);
    c.fill();
  }
  lueur(c, x, y, r * 2.2, "255,210,110", 0.25);
}
function tapis(c: C, x: number, y: number, w: number, h: number, col = "#7a1f22", bord = "#c9a24a") {
  c.fillStyle = col;
  c.fillRect(X(x) + 4, X(y) + 4, X(w) - 8, X(h) - 8);
  c.strokeStyle = bord;
  c.lineWidth = 3;
  c.strokeRect(X(x) + 10, X(y) + 10, X(w) - 20, X(h) - 20);
  c.globalAlpha = 0.15;
  c.fillStyle = "#000";
  for (let i = 0; i < 6; i++) c.fillRect(X(x) + 4, X(y) + 4 + i * 2, X(w) - 8, 1);
  c.globalAlpha = 1;
}
/** Torche murale et sa lueur. */
function torche(c: C, x: number, y: number) {
  c.fillStyle = "#3a2814";
  c.fillRect(x - 3, y - 3, 6, 6);
  c.fillStyle = "#ffcf5a";
  c.beginPath();
  c.arc(x, y, 4, 0, 7);
  c.fill();
  lueur(c, x, y, 150, "255,160,70", 0.42);
}
function brasero(c: C, x: number, y: number) {
  ombre(c, x + 4, y + 5, 22, 20, 0.5);
  c.fillStyle = "#2c2a28";
  c.beginPath();
  c.arc(x, y, 16, 0, 7);
  c.fill();
  c.strokeStyle = "#6a625a";
  c.lineWidth = 2;
  c.stroke();
  for (let i = 0; i < 8; i++) {
    c.fillStyle = ["#ffd36a", "#ff9a3a", "#e2541c"][i % 3];
    c.beginPath();
    c.arc(x + Math.cos(i) * 6, y + Math.sin(i * 1.7) * 6, 5, 0, 7);
    c.fill();
  }
  lueur(c, x, y, 190, "255,140,60", 0.55);
}
/** Trappe dans le plancher (fermée), avec anneau. */
function trappe(c: C, x: number, y: number) {
  const px = X(x),
    py = X(y);
  c.fillStyle = "#2a1a0c";
  c.fillRect(px + 4, py + 4, TAILLE_CASE - 8, TAILLE_CASE - 8);
  c.fillStyle = "#6a4523";
  c.fillRect(px + 7, py + 7, TAILLE_CASE - 14, TAILLE_CASE - 14);
  c.strokeStyle = "#2a1a0c";
  c.lineWidth = 2;
  for (let k = 1; k < 4; k++) {
    c.beginPath();
    c.moveTo(px + 7 + (k * (TAILLE_CASE - 14)) / 4, py + 7);
    c.lineTo(px + 7 + (k * (TAILLE_CASE - 14)) / 4, py + TAILLE_CASE - 7);
    c.stroke();
  }
  c.strokeStyle = "#3b3b40";
  c.lineWidth = 3;
  c.strokeRect(px + 7, py + 7, TAILLE_CASE - 14, TAILLE_CASE - 14);
  c.strokeStyle = "#a0a0a8";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(px + TAILLE_CASE / 2, py + TAILLE_CASE / 2 + 6, 5, 0, 7);
  c.stroke();
}
/** Échelle vue de dessus (sous une trappe ouverte). */
function echelle(c: C, x: number, y: number) {
  const px = X(x),
    py = X(y);
  c.fillStyle = "rgba(255,235,190,.25)"; // jour qui tombe de la trappe
  c.fillRect(px, py, TAILLE_CASE, TAILLE_CASE);
  lueur(c, px + TAILLE_CASE / 2, py + TAILLE_CASE / 2, 90, "255,230,170", 0.35);
  c.strokeStyle = "#7b5530";
  c.lineWidth = 5;
  c.beginPath();
  c.moveTo(px + 12, py + 2);
  c.lineTo(px + 12, py + TAILLE_CASE - 2);
  c.moveTo(px + TAILLE_CASE - 12, py + 2);
  c.lineTo(px + TAILLE_CASE - 12, py + TAILLE_CASE - 2);
  c.stroke();
  c.lineWidth = 4;
  for (let k = 0; k < 4; k++) {
    c.beginPath();
    c.moveTo(px + 12, py + 7 + k * 11);
    c.lineTo(px + TAILLE_CASE - 12, py + 7 + k * 11);
    c.stroke();
  }
}
/** Escalier : marches qui descendent dans le sens indiqué (plus sombres au fond). */
function escalier(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  sens: "n" | "s",
  R: Rnd,
  base = "#8a8274",
) {
  const n = Math.round((X(h) / 12) | 0);
  for (let i = 0; i < n; i++) {
    const t = i / n;
    const prof = sens === "n" ? 1 - t : t; // 1 = haut, 0 = bas
    c.fillStyle = nuance(base, -70 + prof * 70 + entre(R, -4, 4));
    c.fillRect(X(x), X(y) + i * 12, X(w), 12);
    c.fillStyle = "rgba(0,0,0,.35)";
    c.fillRect(X(x), X(y) + i * 12 + (sens === "n" ? 0 : 10), X(w), 2);
  }
  c.strokeStyle = "rgba(0,0,0,.5)";
  c.lineWidth = 3;
  c.strokeRect(X(x), X(y), X(w), X(h));
}
/** Barreaux d'une cellule, du point (x1,y1) au point (x2,y2), en pixels. */
function barreaux(c: C, x1: number, y1: number, x2: number, y2: number) {
  const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 9));
  c.strokeStyle = "#2a2a2e";
  c.lineWidth = 6;
  c.beginPath();
  c.moveTo(x1, y1);
  c.lineTo(x2, y2);
  c.stroke();
  c.fillStyle = "#8e8e96";
  for (let i = 0; i <= n; i++) {
    c.beginPath();
    c.arc(x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n, 3, 0, 7);
    c.fill();
  }
}
function chaine(c: C, x: number, y: number, l: number, ang: number) {
  c.strokeStyle = "#7c7c84";
  c.lineWidth = 2;
  for (let i = 0; i < l / 7; i++) {
    c.beginPath();
    c.ellipse(x + Math.cos(ang) * i * 7, y + Math.sin(ang) * i * 7, 4, 2.5, ang + (i % 2) * 1.57, 0, 7);
    c.stroke();
  }
}
function os(c: C, x: number, y: number, R: Rnd) {
  c.fillStyle = "#ddd6c2";
  c.beginPath();
  c.arc(x, y, 7, 0, 7); // crâne
  c.fill();
  c.fillStyle = "#3a332a";
  c.fillRect(x - 3, y - 1, 2, 2);
  c.fillRect(x + 1, y - 1, 2, 2);
  c.strokeStyle = "#d6cfba";
  c.lineWidth = 3;
  c.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    const a = R() * 7,
      d = entre(R, 10, 22);
    c.beginPath();
    c.moveTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
    c.lineTo(x + Math.cos(a) * d + Math.cos(a + 1.5) * 10, y + Math.sin(a) * d + Math.sin(a + 1.5) * 10);
    c.stroke();
  }
  c.lineCap = "butt";
}
function toiles(c: C, x: number, y: number, r: number, coin: number) {
  c.strokeStyle = "rgba(230,230,230,.28)";
  c.lineWidth = 1;
  for (let k = 0; k < 5; k++) {
    const a = coin + (k / 4) * (Math.PI / 2);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    c.stroke();
  }
  for (let d = r / 4; d < r; d += r / 4) {
    c.beginPath();
    c.arc(x, y, d, coin, coin + Math.PI / 2);
    c.stroke();
  }
}
function statue(c: C, x: number, y: number, R: Rnd) {
  ombre(c, x + 6, y + 8, 26, 22, 0.5);
  c.fillStyle = "#8e877a";
  c.fillRect(x - 20, y - 20, 40, 40);
  c.fillStyle = "#b3ab9b";
  c.beginPath();
  c.arc(x, y, 14, 0, 7);
  c.fill();
  c.fillStyle = "#9a9284";
  c.beginPath();
  c.arc(x, y - 4, 7, 0, 7);
  c.fill();
  c.strokeStyle = "#6e675b";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(x + 10, y - 16);
  c.lineTo(x + 10, y + 14); // lance
  c.stroke();
  if (R() < 0.5) rocher(c, x + 22, y + 18, 5, R, "#8e877a");
}
/** Pilier de pierre brute (cave, donjon). */
function pilier(c: C, x: number, y: number, r: number, R: Rnd, brise = false) {
  ombre(c, x + r * 0.5, y + r * 0.6, r * 1.7, r * 1.4, 0.55);
  c.fillStyle = "#4f483f";
  c.fillRect(x - r * 1.15, y - r * 1.15, r * 2.3, r * 2.3);
  const g = c.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, "#9a9284");
  g.addColorStop(1, "#5d564b");
  c.fillStyle = g;
  c.fillRect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
  c.strokeStyle = "rgba(30,26,22,.6)";
  c.lineWidth = 1.5;
  c.strokeRect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
  c.beginPath();
  c.moveTo(x - r * 0.9, y);
  c.lineTo(x + r * 0.9, y);
  c.stroke();
  if (brise) rocher(c, x + r * 1.6, y + r * 0.8, r * 0.5, R, "#7a7266");
}
function plaque_piege(c: C, x: number, y: number) {
  const px = X(x) + 8,
    py = X(y) + 8;
  c.fillStyle = "rgba(60,55,48,.55)";
  c.fillRect(px, py, TAILLE_CASE - 16, TAILLE_CASE - 16);
  c.strokeStyle = "rgba(20,18,15,.7)";
  c.lineWidth = 2;
  c.strokeRect(px, py, TAILLE_CASE - 16, TAILLE_CASE - 16);
}
function rocheFond(c: C, W: number, H: number, R: Rnd, base = "#25211d") {
  c.fillStyle = base;
  c.fillRect(0, 0, W, H);
  tachesFond(c, W, H, R, 70, [nuance(base, 14), nuance(base, -10), nuance(base, 8)], 30, 120, 0.6);
  mouchetures(c, W, H, R, (W * H) / 160, [nuance(base, 22), nuance(base, -14)], 1, 3, 0.5);
}

/* ====================================================================== maison */
function maison(c: C, W: number, H: number, R: Rnd) {
  // jardin autour
  c.fillStyle = "#4f6b2e";
  c.fillRect(0, 0, W, H);
  tachesFond(c, W, H, R, 60, ["#5d7a35", "#425a26", "#6a843e"], 30, 120, 0.5);
  herbe(c, W, H, R, 2600, ["#6e9440", "#3f5c22", "#86a852"]);
  terre(c, 6, 16, 2, 2, R, "#7a6448"); // allée vers la porte
  // murs extérieurs
  planches(c, 2, 2, 20, 14, R, "#8a6440");
  mur(c, 1, 1, 22, 1, R, "#6b5f50");
  mur(c, 1, 16, 22, 1, R, "#6b5f50");
  mur(c, 1, 1, 1, 16, R, "#6b5f50");
  mur(c, 22, 1, 1, 16, R, "#6b5f50");
  // cloisons : chambre (nord-est) et cellier (sud-est)
  cloison(c, 14, 2, 0.35, 14);
  cloison(c, 14, 9.8, 8, 0.35);
  porte(c, 14, 4, "v");
  porte(c, 14, 12, "v");
  porte(c, 6, 16, "h", true); // porte d'entrée, ouverte
  // fenêtres (jour)
  for (const [x, y, s] of [
    [4, 1, "h"],
    [10, 1, "h"],
    [18, 1, "h"],
    [1, 8, "v"],
    [22, 5, "v"],
    [11, 16, "h"],
  ] as [number, number, string][]) {
    c.fillStyle = "#b9d4e6";
    if (s === "h") c.fillRect(X(x) + 6, X(y) + 18, TAILLE_CASE - 12, 12);
    else c.fillRect(X(x) + 18, X(y) + 6, 12, TAILLE_CASE - 12);
    lueur(
      c,
      X(x) + TAILLE_CASE / 2,
      X(y) + TAILLE_CASE / 2 + (s === "h" ? (y < 9 ? 30 : -30) : 0),
      90,
      "255,245,215",
      0.25,
    );
  }
  // salle commune : cheminée, table, buffet, tonneau d'eau
  cheminee(c, 5, 2, 3);
  tapis(c, 4, 4, 5, 3, "#6a4a2a", "#b38a4a");
  table(c, 7.5, 9.5, 3, 1.6, R);
  banc(c, 5.5, 8, 4, 0.6);
  banc(c, 5.5, 10.4, 4, 0.6);
  etagere(c, 2, 12, 0.7, 3, R, "pots");
  etagere(c, 9, 2, 3, 0.6, R, "pots");
  tonneau(c, X(12.5), X(14.5), 17);
  sac(c, X(3), X(15.2), R);
  // chambre
  lit(c, 15, 2.3, 2, 3, "#3d5a7a");
  lit(c, 19.5, 2.3, 2, 3, "#7a3d3d");
  coffre(c, X(18.2), X(3.2), R);
  tapis(c, 16, 6, 4, 3, "#5a3a5a", "#c9a24a");
  // cellier
  for (let i = 0; i < 4; i++) tonneau(c, X(15.6 + i * 1.6), X(15.2), 18);
  caisse(c, X(20.5), X(11.5), 34, R);
  caisse(c, X(19.4), X(12.2), 28, R);
  etagere(c, 15, 10.2, 3, 0.7, R, "pots");
  sac(c, X(17.8), X(13), R);
  sac(c, X(18.4), X(13.5), R);
  // arbres et buissons du jardin
  arbre(c, X(0.5), X(17.5), 36, R);
  arbre(c, X(23.5), X(0.5), 40, R);
  buisson(c, X(11), X(17.4), 18, R);
  buisson(c, X(16), X(17.5), 16, R);
  vignette(c, W, H);
}

/* ====================================================================== taverne et cave */
function taverne2(c: C, W: number, H: number, R: Rnd) {
  rocheFond(c, W, H, R, "#2a241e");
  // grande salle (ouest) et réserve (est)
  planches(c, 1, 1, 15, 16, R, "#7e5732");
  planches(c, 17, 1, 6, 16, R, "#6a4a2c", true);
  mur(c, 0, 0, 24, 1, R);
  mur(c, 0, 17, 24, 1, R);
  mur(c, 0, 0, 1, 18, R);
  mur(c, 23, 0, 1, 18, R);
  mur(c, 16, 0, 1, 18, R);
  // portes : entrée (sud, double), réserve (derrière le comptoir), trappe vers la cave
  porte(c, 6, 17, "h", true, true);
  porte(c, 16, 4, "v");
  etiquette(c, X(7), X(17.5), "entrée");
  // comptoir en L et étagères derrière
  comptoir(c, 11, 2.5, 1, 7);
  comptoir(c, 11, 8.5, 4, 1);
  etagere(c, 15.2, 1.2, 0.7, 2.6, R);
  etagere(c, 15.2, 5.2, 0.7, 3, R);
  etagere(c, 12, 1.1, 3, 0.7, R);
  tonneau(c, X(13.5), X(4), 18);
  tonneau(c, X(13.5), X(6.5), 18);
  for (let i = 0; i < 5; i++) tabouret(c, X(10.4), X(3.3 + i * 1.3));
  // cheminée et tables
  cheminee(c, 1, 6, 4, "o");
  tapis(c, 2, 6, 3, 4, "#6a2a22", "#b38a4a");
  const tables: [number, number, number, number, boolean, number][] = [
    [4, 3, 2, 1.4, false, 6],
    [7.5, 5.5, 1.6, 1.6, true, 5],
    [4.5, 12, 1.8, 1.8, true, 6],
    [8.5, 10.5, 2.4, 1.3, false, 6],
    [8, 14.5, 1.6, 1.6, true, 4],
    [12.8, 12.5, 2, 1.4, false, 6],
  ];
  for (const [x, y, w, h, ronde, n] of tables) {
    table(c, x, y, w, h, R, ronde);
    autour(c, x, y, w, h, n, R);
  }
  // petite estrade de barde
  planches(c, 1, 14, 2.4, 2.6, R, "#9a6c3e");
  c.strokeStyle = "#3e2812";
  c.lineWidth = 3;
  c.strokeRect(X(1), X(14), X(2.4), X(2.6));
  // réserve : tonneaux, caisses, sacs, étagères ; la trappe de la cave
  for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) tonneau(c, X(18.1 + j * 1.3), X(1.9 + i * 1.3), 19);
  etagere(c, 22.2, 1.2, 0.7, 6, R, "pots");
  for (const [x, y, s] of [
    [21, 9.2, 34],
    [21.6, 10.3, 30],
    [18.2, 15.8, 34],
    [19.4, 16, 28],
  ])
    caisse(c, X(x), X(y), s, R);
  for (let i = 0; i < 5; i++) sac(c, X(18 + entre(R, 0, 1.5)), X(8.5 + entre(R, 0, 2)), R);
  trappe(c, 20, 13);
  etiquette(c, X(20.5), X(12.3), "trappe → cave");
  // lumières : lanternes au plafond
  for (const [x, y] of [
    [6, 4],
    [6, 12],
    [10, 8],
    [13, 13],
    [19.5, 6],
  ])
    lueur(c, X(x), X(y), 170, "255,190,110", 0.3);
  vignette(c, W, H);
}
function cave(c: C, W: number, H: number, R: Rnd) {
  rocheFond(c, W, H, R, "#1e1b18");
  // cellier voûté, creusé sous la taverne ; la trappe tombe en (20, 13), comme dans la réserve
  terre(c, 1, 1, 22, 16, R, "#5a4b38");
  pierres(c, 8, 1, 15, 16, R, "#6e665a", 30);
  // murs bruts
  for (let i = 0; i < 90; i++) {
    const bord = choisir(R, ["n", "s", "o", "e"]);
    const x = bord === "o" ? X(1) : bord === "e" ? X(23) : entre(R, X(1), X(23));
    const y = bord === "n" ? X(1) : bord === "s" ? X(17) : entre(R, X(1), X(17));
    rocher(c, x, y, entre(R, 8, 20), R, "#4d463e");
  }
  // piliers de la voûte
  for (const [x, y] of [
    [10, 6],
    [16, 6],
    [10, 12],
    [16, 12],
  ])
    pilier(c, X(x), X(y), 15, R);
  // échelle sous la trappe
  echelle(c, 20, 13);
  etiquette(c, X(20.5), X(12.2), "échelle → réserve");
  // rangées de tonneaux et casiers à bouteilles
  for (let i = 0; i < 6; i++) tonneau(c, X(9.3 + i * 1.3), X(2), 20);
  for (let i = 0; i < 6; i++) tonneau(c, X(9.3 + i * 1.3), X(16), 20);
  etagere(c, 22.2, 1.5, 0.7, 9, R);
  etagere(c, 18, 1.2, 4, 0.7, R);
  for (let i = 0; i < 4; i++) caisse(c, X(13 + i * 0.9), X(9), 30, R);
  // coin ancien (ouest) : terre battue, vieux tonneaux éventrés, toiles d'araignées
  tonneau(c, X(4), X(4), 18);
  rocher(c, X(5.5), X(5), 12, R, "#6a5a42");
  caisse(c, X(3), X(13), 30, R);
  os(c, X(6), X(14), R);
  toiles(c, X(1), X(1), 70, 0);
  toiles(c, X(23), X(17), 60, Math.PI);
  // un passage étroit, à demi caché derrière des caisses (contrebandiers ?)
  c.fillStyle = "#0b0907";
  c.beginPath();
  c.ellipse(X(1.1), X(9), 18, 40, 0, 0, 7);
  c.fill();
  caisse(c, X(2.2), X(8.4), 30, R);
  etiquette(c, X(3), X(10.6), "passage étroit ?");
  // flaques
  for (let i = 0; i < 4; i++) {
    c.fillStyle = "rgba(60,80,90,.35)";
    c.beginPath();
    c.ellipse(X(entre(R, 3, 20)), X(entre(R, 4, 15)), entre(R, 12, 30), entre(R, 6, 14), R(), 0, 7);
    c.fill();
  }
  obscurite(c, W, H, 0.4);
  torche(c, X(16), X(1.2));
  torche(c, X(9), X(16.8));
  lueur(c, X(20.5), X(13.5), 120, "255,230,170", 0.3);
  vignette(c, W, H);
  vignette(c, W, H);
}

/* ====================================================================== village */
function toit(c: C, x: number, y: number, w: number, h: number, R: Rnd, col: string, chaume = false) {
  const px = X(x),
    py = X(y),
    pw = X(w),
    ph = X(h);
  ombre(c, px + pw / 2 + 12, py + ph / 2 + 14, pw * 0.62, ph * 0.62, 0.5);
  const horiz = pw >= ph;
  // deux pans, l'un plus clair (lumière du nord-ouest)
  c.fillStyle = nuance(col, 18);
  if (horiz) c.fillRect(px, py, pw, ph / 2);
  else c.fillRect(px, py, pw / 2, ph);
  c.fillStyle = nuance(col, -22);
  if (horiz) c.fillRect(px, py + ph / 2, pw, ph / 2);
  else c.fillRect(px + pw / 2, py, pw / 2, ph);
  // tuiles ou chaume
  c.strokeStyle = chaume ? "rgba(90,70,30,.45)" : "rgba(60,20,10,.4)";
  c.lineWidth = 1;
  if (chaume) {
    for (let i = 0; i < (pw * ph) / 60; i++) {
      const ax = px + R() * pw,
        ay = py + R() * ph;
      c.beginPath();
      c.moveTo(ax, ay);
      if (horiz) c.lineTo(ax + entre(R, -2, 2), ay + (ay < py + ph / 2 ? -7 : 7));
      else c.lineTo(ax + (ax < px + pw / 2 ? -7 : 7), ay + entre(R, -2, 2));
      c.stroke();
    }
  } else
    for (let k = 8; k < (horiz ? ph : pw); k += 9) {
      c.beginPath();
      if (horiz) {
        c.moveTo(px, py + k);
        c.lineTo(px + pw, py + k);
      } else {
        c.moveTo(px + k, py);
        c.lineTo(px + k, py + ph);
      }
      c.stroke();
    }
  // faîtage
  c.strokeStyle = nuance(col, -50);
  c.lineWidth = 4;
  c.beginPath();
  if (horiz) {
    c.moveTo(px, py + ph / 2);
    c.lineTo(px + pw, py + ph / 2);
  } else {
    c.moveTo(px + pw / 2, py);
    c.lineTo(px + pw / 2, py + ph);
  }
  c.stroke();
  c.strokeStyle = "rgba(0,0,0,.45)";
  c.lineWidth = 2;
  c.strokeRect(px, py, pw, ph);
  // cheminée
  if (R() < 0.7) {
    const cx = px + pw * entre(R, 0.2, 0.8),
      cy = py + ph * (horiz ? 0.25 : 0.5);
    c.fillStyle = "#6b625a";
    c.fillRect(cx - 7, cy - 7, 14, 14);
    c.fillStyle = "#222";
    c.fillRect(cx - 3, cy - 3, 6, 6);
  }
}
function puits(c: C, x: number, y: number) {
  ombre(c, x + 8, y + 10, 50, 44, 0.5);
  c.fillStyle = "#7d766b";
  c.beginPath();
  c.arc(x, y, 38, 0, 7);
  c.fill();
  for (let a = 0; a < 7; a += 0.42) {
    c.fillStyle = nuance("#8e877b", (a * 13) % 24);
    c.beginPath();
    c.arc(x + Math.cos(a) * 31, y + Math.sin(a) * 31, 8, 0, 7);
    c.fill();
  }
  const g = c.createRadialGradient(x, y, 2, x, y, 25);
  g.addColorStop(0, "#081016");
  g.addColorStop(0.7, "#14232c");
  g.addColorStop(1, "#2c3a40");
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, 24, 0, 7);
  c.fill();
  // potence, treuil et seau
  c.fillStyle = "#5a3c20";
  c.fillRect(x - 46, y - 5, 92, 10);
  c.fillRect(x - 50, y - 9, 10, 18);
  c.fillRect(x + 40, y - 9, 10, 18);
  c.fillStyle = "#8a6438";
  c.fillRect(x - 14, y - 8, 28, 16);
  c.fillStyle = "#7a5a3a";
  c.beginPath();
  c.arc(x + 20, y + 20, 8, 0, 7);
  c.fill();
  c.strokeStyle = "#333";
  c.lineWidth = 2;
  c.stroke();
}
function charrette(c: C, x: number, y: number, ang: number) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  ombre(c, 6, 8, 46, 30, 0.45);
  c.fillStyle = "#6e4a26";
  c.fillRect(-36, -22, 72, 44);
  c.strokeStyle = "#3a2410";
  c.lineWidth = 3;
  c.strokeRect(-36, -22, 72, 44);
  for (let k = -24; k < 36; k += 12) {
    c.beginPath();
    c.moveTo(k, -22);
    c.lineTo(k, 22);
    c.stroke();
  }
  c.fillStyle = "#2c2218";
  c.fillRect(-14, -28, 20, 6);
  c.fillRect(-14, 22, 20, 6);
  c.strokeStyle = "#5a3c20";
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(36, -10);
  c.lineTo(80, -10);
  c.moveTo(36, 10);
  c.lineTo(80, 10);
  c.stroke();
  c.fillStyle = "#c9ad62"; // foin
  c.beginPath();
  c.ellipse(-6, 0, 24, 15, 0, 0, 7);
  c.fill();
  c.restore();
}
function etal(c: C, x: number, y: number, R: Rnd, toile = "#a33a2a") {
  ombre(c, X(x) + 50, X(y) + 30, 60, 30, 0.45);
  c.fillStyle = "#6e4a26";
  c.fillRect(X(x) + 4, X(y) + 22, X(2) - 8, 26);
  for (let i = 0; i < 9; i++) {
    c.fillStyle = choisir(R, ["#d95a3a", "#e6b13a", "#6a9a3a", "#9a3a6a", "#e8e0c8"]);
    c.beginPath();
    c.arc(X(x) + 14 + i * 8.5, X(y) + 35 + entre(R, -5, 5), 4.5, 0, 7);
    c.fill();
  }
  // auvent rayé
  for (let i = 0; i < 6; i++) {
    c.fillStyle = i % 2 ? "#efe6d0" : toile;
    c.fillRect(X(x) + (i * X(2)) / 6, X(y), X(2) / 6, 20);
  }
  c.strokeStyle = "rgba(0,0,0,.4)";
  c.strokeRect(X(x), X(y), X(2), 20);
}
function cloture(c: C, x1: number, y1: number, x2: number, y2: number) {
  c.strokeStyle = "#6a4a2a";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(X(x1), X(y1));
  c.lineTo(X(x2), X(y2));
  c.stroke();
  const n = Math.round(Math.hypot(x2 - x1, y2 - y1) * 2);
  c.fillStyle = "#4e3519";
  for (let i = 0; i <= n; i++)
    c.fillRect(X(x1 + ((x2 - x1) * i) / n) - 3, X(y1 + ((y2 - y1) * i) / n) - 3, 6, 6);
}
function village(c: C, W: number, H: number, R: Rnd) {
  c.fillStyle = "#56722f";
  c.fillRect(0, 0, W, H);
  tachesFond(c, W, H, R, 80, ["#62803a", "#475f26", "#6e8a42"], 30, 140, 0.5);
  herbe(c, W, H, R, 3200, ["#6e9440", "#3f5c22", "#86a852"]);
  // chemins de terre en croix et place ronde
  const chemin = "#8a7556";
  terre(c, 10.5, 0, 3, 18, R, chemin);
  terre(c, 0, 7.5, 24, 3, R, chemin);
  c.save();
  c.beginPath();
  c.ellipse(X(12), X(9), X(5), X(4.2), 0, 0, 7);
  c.clip();
  pierres(c, 6, 4, 12, 10, R, "#9a8f7c", 20);
  c.restore();
  c.strokeStyle = "rgba(60,50,35,.5)";
  c.lineWidth = 3;
  c.beginPath();
  c.ellipse(X(12), X(9), X(5), X(4.2), 0, 0, 7);
  c.stroke();
  // ornières
  c.strokeStyle = "rgba(70,55,38,.45)";
  c.lineWidth = 2;
  for (const o of [-14, 14]) {
    c.beginPath();
    c.moveTo(X(12) + o, 0);
    c.lineTo(X(12) + o, X(4.8));
    c.moveTo(X(12) + o, X(13.2));
    c.lineTo(X(12) + o, H);
    c.moveTo(0, X(9) + o);
    c.lineTo(X(7), X(9) + o);
    c.moveTo(X(17), X(9) + o);
    c.lineTo(W, X(9) + o);
    c.stroke();
  }
  puits(c, X(12), X(9));
  // maisons (toits), chacune avec sa porte tournée vers le chemin
  const maisons: [number, number, number, number, string, boolean][] = [
    [1, 1, 5, 4, "#8a3a2a", false],
    [6.5, 0.6, 3.4, 3, "#b89a52", true],
    [14.5, 1, 4, 3.4, "#7a4a3a", false],
    [19.2, 1.8, 4, 4, "#b89a52", true],
    [1, 12, 4.2, 4.6, "#b89a52", true],
    [6, 13.6, 4, 3.6, "#8a3a2a", false],
    [15, 13.4, 3.6, 4, "#7a4a3a", false],
    [19.5, 12.2, 3.8, 4.8, "#8a3a2a", false],
  ];
  for (const [x, y, w, h, col, chaume] of maisons) toit(c, x, y, w, h, R, col, chaume);
  // portes au pied des façades
  for (const [x, y] of [
    [3.2, 5],
    [8, 3.6],
    [16.4, 4.4],
    [20.8, 5.8],
  ]) {
    c.fillStyle = "#5a3a1e";
    c.fillRect(X(x), X(y), 22, 8);
  }
  for (const [x, y] of [
    [2.8, 11.6],
    [7.6, 13.2],
    [16.5, 13],
    [21, 11.8],
  ]) {
    c.fillStyle = "#5a3a1e";
    c.fillRect(X(x), X(y), 22, 8);
  }
  // vie du village
  etal(c, 13.8, 5.3, R);
  etal(c, 7.6, 11.2, R, "#2f5a8a");
  charrette(c, X(17.8), X(11), 0.1);
  for (const [x, y] of [
    [5.2, 10.8],
    [18.4, 6.6],
  ]) {
    ombre(c, X(x) + 6, X(y) + 8, 28, 24, 0.45);
    c.fillStyle = "#c9ad62"; // meules de foin
    c.beginPath();
    c.arc(X(x), X(y), 22, 0, 7);
    c.fill();
    c.strokeStyle = "rgba(120,90,40,.5)";
    c.beginPath();
    c.arc(X(x), X(y), 14, 0, 7);
    c.stroke();
  }
  tonneau(c, X(9.2), X(6.4), 15);
  tonneau(c, X(9.7), X(7.0), 13);
  caisse(c, X(14.8), X(11.6), 26, R);
  // enclos et potager
  cloture(c, 19.4, 7.2, 23.6, 7.2);
  cloture(c, 19.4, 7.2, 19.4, 7.4);
  terre(c, 1.2, 5.8, 3.6, 1.4, R, "#5c4a32");
  for (let i = 0; i < 12; i++) buisson(c, X(1.5 + (i % 6) * 0.6), X(6.1 + Math.floor(i / 6) * 0.7), 7, R);
  cloture(c, 1, 5.6, 5, 5.6);
  // arbres en bordure
  for (const [x, y, r] of [
    [0.4, 6.6, 34],
    [23.6, 10.8, 36],
    [10, 16.8, 30],
    [14, 16.9, 32],
    [5.6, 0.2, 28],
    [18.6, 0.4, 30],
    [23.2, 17.4, 34],
    [0.5, 17.5, 30],
  ] as [number, number, number][])
    arbre(c, X(x), X(y), r, R);
  for (let i = 0; i < 8; i++)
    buisson(c, X(entre(R, 0.5, 23.5)), X(choisir(R, [6.9, 11.2])), entre(R, 9, 14), R);
  vignette(c, W, H);
}

/* ====================================================================== donjon (6 salles) */
const PIERRE_DONJON = "#7a7266";
/** Fond commun du donjon : roche massive, puis les zones taillées. */
function salle(c: C, x: number, y: number, w: number, h: number, R: Rnd, base = PIERRE_DONJON) {
  c.save();
  c.shadowColor = "rgba(0,0,0,.9)";
  c.shadowBlur = 18;
  c.fillStyle = base;
  c.fillRect(X(x), X(y), X(w), X(h));
  c.restore();
  pierres(c, x, y, w, h, R, base);
}
function eboulis(c: C, x: number, y: number, n: number, R: Rnd) {
  for (let i = 0; i < n; i++)
    rocher(c, X(x) + entre(R, -30, 30), X(y) + entre(R, -30, 30), entre(R, 4, 11), R, "#6a6358");
}

/** 1. Entrée : façade taillée dans la colline, herse levée, vestibule et escalier qui descend. */
function donjonEntree(c: C, W: number, H: number, R: Rnd) {
  // colline (nord) et lande (sud)
  c.fillStyle = "#4e5f33";
  c.fillRect(0, 0, W, H);
  tachesFond(c, W, H, R, 70, ["#5a6b3a", "#3f4d28", "#66753f"], 30, 130, 0.5);
  herbe(c, W, H, R, 2200, ["#6e8040", "#3f4c22", "#808f52"]);
  rocheFond(c, W, X(8), R, "#3d372f");
  for (let i = 0; i < 70; i++)
    rocher(c, entre(R, 0, W), X(8) + entre(R, -14, 12), entre(R, 8, 22), R, "#5e574c");
  // sentier vers la porte
  terre(c, 10.5, 9, 3, 9, R, "#7a6a50");
  for (let i = 0; i < 12; i++)
    rocher(c, X(entre(R, 10.2, 13.8)), X(entre(R, 9, 17.5)), entre(R, 3, 6), R, "#8a8478");
  // façade et vestibule
  salle(c, 7, 1, 10, 6, R);
  mur(c, 6, 0, 12, 1, R, "#4f4840");
  mur(c, 6, 0, 1, 8, R, "#4f4840");
  mur(c, 17, 0, 1, 8, R, "#4f4840");
  mur(c, 6, 7, 5, 1, R, "#4f4840");
  mur(c, 13, 7, 5, 1, R, "#4f4840");
  // herse levée (rainures) et marches de seuil
  c.fillStyle = "#2a2a2e";
  c.fillRect(X(11), X(7) + 4, X(2), 6);
  for (let k = 0; k < 6; k++) c.fillRect(X(11) + 6 + k * 15, X(7), 4, 14);
  escalier(c, 11, 7.3, 2, 0.7, "n", R);
  // statues de gardiens et colonnes
  statue(c, X(8.5), X(5.5), R);
  statue(c, X(15.5), X(5.5), R);
  pilier(c, X(8.5), X(2.5), 14, R);
  pilier(c, X(15.5), X(2.5), 14, R, true);
  // escalier qui descend vers le couloir (nord)
  escalier(c, 11, 0, 2, 2.4, "n", R);
  etiquette(c, X(12), X(2.9), "escalier → couloir");
  eboulis(c, 9.5, 3.5, 4, R);
  os(c, X(14), X(4), R);
  toiles(c, X(7), X(1), 50, 0);
  // braseros éteints dehors, buissons
  for (const [x, y] of [
    [9, 9.2],
    [15, 9.2],
  ]) {
    c.fillStyle = "#2c2a28";
    c.beginPath();
    c.arc(X(x), X(y), 14, 0, 7);
    c.fill();
  }
  for (let i = 0; i < 10; i++)
    buisson(
      c,
      X(choisir(R, [entre(R, 0.5, 9), entre(R, 15, 23.5)])),
      X(entre(R, 10, 17.5)),
      entre(R, 10, 18),
      R,
    );
  arbre(c, X(2), X(14), 40, R, ["#3a4a24", "#2f3f1d"]);
  arbre(c, X(21.5), X(15), 44, R, ["#3a4a24", "#2f3f1d"]);
  // sous la voûte, il fait sombre
  c.fillStyle = "rgba(5,5,8,.35)";
  c.fillRect(X(7), X(1), X(10), X(6));
  torche(c, X(7.2), X(4));
  torche(c, X(16.8), X(4));
  vignette(c, W, H);
}
/** 2. Couloir : arrive de l'entrée au sud ; portes vers la salle des gardes (ouest), les cachots (est)
 *  et la grande salle (nord). Pièges à plaque de pression. */
function donjonCouloir(c: C, W: number, H: number, R: Rnd) {
  rocheFond(c, W, H, R);
  salle(c, 10, 2, 4, 16, R); // couloir nord-sud
  salle(c, 1, 8, 22, 3, R); // couloir est-ouest
  salle(c, 9, 4, 1, 2, R); // alcôves
  salle(c, 14, 4, 1, 2, R);
  salle(c, 9, 13, 1, 2, R);
  salle(c, 14, 13, 1, 2, R);
  // arrivée de l'escalier (sud)
  escalier(c, 11, 15.6, 2, 2.4, "s", R);
  etiquette(c, X(12), X(15.2), "escalier → entrée");
  // portes
  porte(c, 11, 2, "h", false, true, true);
  etiquette(c, X(12), X(1.4), "grande salle ↑");
  porte(c, 1, 9, "v");
  etiquette(c, X(2.6), X(7.4), "← salle des gardes");
  porte(c, 22, 9, "v");
  etiquette(c, X(21), X(7.4), "cachots →");
  // statues dans les alcôves
  statue(c, X(9.5), X(5), R);
  statue(c, X(14.5), X(5), R);
  os(c, X(9.5), X(14), R);
  eboulis(c, 14.5, 14, 5, R);
  // pièges : plaques de pression (discrètes) et une fosse recouverte
  for (const [x, y] of [
    [12, 11],
    [5, 9],
    [17, 8],
  ])
    plaque_piege(c, x, y);
  c.fillStyle = "rgba(30,26,22,.5)";
  c.fillRect(X(11) + 4, X(5) + 4, X(2) - 8, X(1) - 8);
  c.strokeStyle = "rgba(15,12,10,.6)";
  c.setLineDash([4, 4]);
  c.strokeRect(X(11) + 4, X(5) + 4, X(2) - 8, X(1) - 8);
  c.setLineDash([]);
  toiles(c, X(1), X(8), 40, 0);
  toiles(c, X(23), X(11), 40, Math.PI);
  obscurite(c, W, H, 0.5);
  for (const [x, y] of [
    [10, 3.5],
    [14, 3.5],
    [10, 12.5],
    [14, 12.5],
    [5, 8],
    [19, 11],
  ])
    torche(c, X(x), X(y));
  vignette(c, W, H);
  vignette(c, W, H);
}
/** 3. Salle des gardes : porte à l'est (vers le couloir). Châlits, table de jeu, râtelier d'armes. */
function donjonGardes(c: C, W: number, H: number, R: Rnd) {
  rocheFond(c, W, H, R);
  salle(c, 2, 2, 21, 14, R);
  porte(c, 22, 9, "v");
  etiquette(c, X(21), X(10.6), "couloir →");
  // châlits au nord
  for (let i = 0; i < 5; i++)
    lit(c, 3 + i * 3.2, 2.2, 2, 3, choisir(R, ["#4a4a3a", "#5a3a2a", "#3a4a4a"]), R() < 0.3);
  // table de jeu
  table(c, 11, 9.5, 3.4, 1.8, R);
  autour(c, 11, 9.5, 3.4, 1.8, 6, R);
  for (let i = 0; i < 6; i++) {
    c.fillStyle = "#efe6d0"; // cartes
    c.save();
    c.translate(X(11) + entre(R, -40, 40), X(9.5) + entre(R, -18, 18));
    c.rotate(R() * 3);
    c.fillRect(-5, -7, 10, 14);
    c.restore();
  }
  // râtelier, mannequin d'entraînement, cheminée
  c.fillStyle = "#4a2f17";
  c.fillRect(X(2.2), X(7), 18, X(5));
  for (let i = 0; i < 6; i++) {
    c.strokeStyle = "#a0a0a8";
    c.lineWidth = 3;
    c.beginPath();
    c.moveTo(X(2.2) + 9, X(7) + 12 + i * 38);
    c.lineTo(X(2.2) + 60, X(7) + 4 + i * 38);
    c.stroke();
  }
  cheminee(c, 8, 15, 3, "n");
  tonneau(c, X(18), X(14.5), 18);
  tonneau(c, X(19.4), X(14.8), 18);
  caisse(c, X(16.5), X(14.6), 30, R);
  coffre(c, X(20.5), X(3.5), R);
  // cible d'entraînement
  c.fillStyle = "#8a6438";
  c.beginPath();
  c.arc(X(19), X(8), 20, 0, 7);
  c.fill();
  c.strokeStyle = "#a33a2a";
  c.lineWidth = 4;
  c.beginPath();
  c.arc(X(19), X(8), 12, 0, 7);
  c.stroke();
  os(c, X(4), X(14.5), R);
  obscurite(c, W, H, 0.35);
  torche(c, X(2.2), X(4));
  torche(c, X(22.8), X(5));
  vignette(c, W, H);
}
/** 4. Cachots : porte à l'ouest (vers le couloir). Allée centrale, cellules au nord et au sud. */
function donjonCachots(c: C, W: number, H: number, R: Rnd) {
  rocheFond(c, W, H, R);
  salle(c, 0, 8, 22, 3, R, "#6e675b"); // allée
  porte(c, 0, 9, "v");
  etiquette(c, X(1.4), X(10.6), "← couloir");
  // cellules : 4 au nord, 4 au sud
  for (let i = 0; i < 4; i++) {
    const x = 2 + i * 5;
    for (const [y, h, nord] of [
      [2, 5.6, true],
      [11.4, 5.6, false],
    ] as [number, number, boolean][]) {
      salle(c, x, y, 4, h, R, "#625b50");
      // paille, seau, chaînes
      c.fillStyle = "rgba(201,173,98,.7)";
      c.beginPath();
      c.ellipse(X(x + 1.2), X(nord ? y + 1.2 : y + h - 1.2), 26, 16, R(), 0, 7);
      c.fill();
      c.fillStyle = "#5a4a3a";
      c.beginPath();
      c.arc(X(x + 3.2), X(nord ? y + 1 : y + h - 1), 7, 0, 7);
      c.fill();
      chaine(c, X(x + 2), X(nord ? y + 0.15 : y + h - 0.15), 40, nord ? 1.57 : -1.57);
      // barreaux côté allée, avec la porte de la cellule
      const by = X(nord ? y + h : y);
      barreaux(c, X(x), by, X(x + 4), by);
      c.fillStyle = "#3a3a40";
      c.fillRect(X(x + 1.5), by - 4, X(1), 8);
    }
  }
  // un prisonnier oublié, une cellule ouverte, un mur percé (évasion)
  os(c, X(8), X(4), R);
  c.fillStyle = "#0b0907";
  c.beginPath();
  c.ellipse(X(14), X(17.2), 22, 14, 0, 0, 7);
  c.fill();
  eboulis(c, 14, 16.4, 6, R);
  etiquette(c, X(14), X(15.6), "mur percé");
  // bureau du geôlier et trousseau
  salle(c, 22, 7, 2, 5, R, "#6e675b");
  table(c, 22.6, 9.5, 1, 2, R);
  tabouret(c, X(21.8), X(9.5));
  c.strokeStyle = "#c9a24a";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(X(23.4), X(7.6), 6, 0, 7);
  c.stroke();
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.moveTo(X(23.4) + (i - 1) * 4, X(7.6) + 6);
    c.lineTo(X(23.4) + (i - 1) * 5, X(7.6) + 16);
    c.stroke();
  }
  obscurite(c, W, H, 0.55);
  for (const [x, y] of [
    [4.5, 8],
    [14.5, 8],
    [9.5, 11],
    [19.5, 11],
    [22.5, 7.2],
  ])
    torche(c, X(x), X(y));
  vignette(c, W, H);
  vignette(c, W, H);
}
/** 5. Grande salle (boss) : grande porte au sud ; trône sur une estrade, piliers, braseros, grille. */
function donjonBoss(c: C, W: number, H: number, R: Rnd) {
  rocheFond(c, W, H, R, "#1d1a17");
  salle(c, 2, 1, 20, 16, R, "#716a5e");
  porte(c, 11, 17, "h", false, true, true);
  etiquette(c, X(12), X(16.4), "couloir ↓");
  // tapis rouge jusqu'au trône
  tapis(c, 10.5, 4, 3, 13, "#6e1a1d", "#c9a24a");
  // estrade et trône
  salle(c, 8, 1, 8, 3, R, "#8a8274");
  escalier(c, 8, 3.5, 8, 0.7, "s", R, "#8a8274");
  c.fillStyle = "#3a2a1a";
  c.fillRect(X(11), X(1.3), X(2), X(1.6));
  c.fillStyle = "#7a1a1e";
  c.fillRect(X(11) + 8, X(1.3) + 8, X(2) - 16, X(1.6) - 14);
  c.strokeStyle = "#c9a24a";
  c.lineWidth = 3;
  c.strokeRect(X(11), X(1.3), X(2), X(1.6));
  // passage secret derrière le trône (fissure discrète)
  c.strokeStyle = "rgba(20,16,12,.8)";
  c.lineWidth = 2;
  c.setLineDash([5, 3]);
  c.strokeRect(X(11.5), X(0.2), X(1), X(0.8));
  c.setLineDash([]);
  // piliers et braseros
  for (const y of [5, 9, 13]) {
    pilier(c, X(6), X(y), 17, R, y === 9);
    pilier(c, X(18), X(y), 17, R);
  }
  brasero(c, X(9), X(2.5));
  brasero(c, X(15), X(2.5));
  brasero(c, X(4), X(15));
  brasero(c, X(20), X(15));
  // grille au sol au centre (fosse)
  c.fillStyle = "#050404";
  c.fillRect(X(11), X(9), X(2), X(2));
  c.strokeStyle = "#4a4a50";
  c.lineWidth = 4;
  for (let k = 0; k <= 4; k++) {
    c.beginPath();
    c.moveTo(X(11) + (k * X(2)) / 4, X(9));
    c.lineTo(X(11) + (k * X(2)) / 4, X(11));
    c.moveTo(X(11), X(9) + (k * X(2)) / 4);
    c.lineTo(X(13), X(9) + (k * X(2)) / 4);
    c.stroke();
  }
  // trophées et ossements
  os(c, X(3.5), X(3), R);
  os(c, X(20.5), X(6), R);
  eboulis(c, 3, 10, 5, R);
  toiles(c, X(2), X(1), 60, 0);
  toiles(c, X(22), X(1), 60, Math.PI / 2);
  obscurite(c, W, H, 0.5);
  brasero(c, X(9), X(2.5));
  brasero(c, X(15), X(2.5));
  lueur(c, X(4), X(15), 160, "255,140,60", 0.4);
  lueur(c, X(20), X(15), 160, "255,140,60", 0.4);
  vignette(c, W, H);
  vignette(c, W, H);
}
/** 6. Salle au trésor (secrète) : on y entre par le passage derrière le trône, au sud. */
function donjonTresor(c: C, W: number, H: number, R: Rnd) {
  rocheFond(c, W, H, R, "#1b1815");
  salle(c, 11, 13, 2, 5, R, "#6a6357"); // passage secret étroit
  etiquette(c, X(12), X(17.3), "passage → trône");
  salle(c, 5, 2, 14, 11, R, "#7d7568");
  mur(c, 4, 1, 16, 1, R, "#4a433b");
  mur(c, 4, 1, 1, 13, R, "#4a433b");
  mur(c, 19, 1, 1, 13, R, "#4a433b");
  mur(c, 4, 13, 7, 1, R, "#4a433b");
  mur(c, 13, 13, 7, 1, R, "#4a433b");
  // socle et artefact
  c.fillStyle = "#9a9284";
  c.fillRect(X(11), X(3), X(2), X(2));
  c.strokeStyle = "#5a5448";
  c.lineWidth = 3;
  c.strokeRect(X(11), X(3), X(2), X(2));
  c.fillStyle = "#7ad0ff";
  c.beginPath();
  c.moveTo(X(12), X(3.4));
  c.lineTo(X(12.35), X(4));
  c.lineTo(X(12), X(4.6));
  c.lineTo(X(11.65), X(4));
  c.closePath();
  c.fill();
  lueur(c, X(12), X(4), 120, "120,200,255", 0.5);
  // coffres et or
  for (const [x, y, or] of [
    [6.5, 4, true],
    [6.5, 7, false],
    [17.5, 4, true],
    [17.5, 7.5, false],
    [8, 11, true],
    [16, 11, false],
  ] as [number, number, boolean][])
    coffre(c, X(x), X(y), R, or);
  for (const [x, y, r] of [
    [9.5, 6, 26],
    [14.5, 6.5, 30],
    [12, 9, 22],
    [6.5, 10, 18],
  ] as [number, number, number][])
    tas_or(c, X(x), X(y), r, R);
  // armes de parade et armure sur mannequin
  for (let i = 0; i < 3; i++) {
    c.strokeStyle = "#c0c0c8";
    c.lineWidth = 4;
    c.beginPath();
    c.moveTo(X(5.3), X(2.6 + i * 0.9));
    c.lineTo(X(7.6), X(2.4 + i * 0.9));
    c.stroke();
  }
  statue(c, X(18), X(10.5), R);
  // dalles piégées devant le socle
  for (const [x, y] of [
    [11, 6],
    [12, 6],
    [12, 7],
  ])
    plaque_piege(c, x, y);
  os(c, X(13.5), X(7.5), R);
  obscurite(c, W, H, 0.45);
  torche(c, X(5), X(9));
  torche(c, X(19), X(9));
  lueur(c, X(12), X(4), 120, "120,200,255", 0.4);
  vignette(c, W, H);
}

/* ====================================================================== catalogue */
const avecEtiquettes =
  (g: Gen): Gen =>
  (c, W, H, R) => {
    enAttente = [];
    g(c, W, H, R);
    enAttente.forEach(([x, y, t]) => dessinerEtiquette(c, x, y, t));
    enAttente = [];
  };
export const PLANS_LIEUX: Record<string, Gen> = Object.fromEntries(
  Object.entries({
    lieu_maison: maison,
    lieu_taverne: taverne2,
    lieu_cave: cave,
    lieu_village: village,
    don_entree: donjonEntree,
    don_couloir: donjonCouloir,
    don_gardes: donjonGardes,
    don_cachots: donjonCachots,
    don_boss: donjonBoss,
    don_tresor: donjonTresor,
  }).map(([k, g]) => [k, avecEtiquettes(g)]),
);
/** Plans ajoutés au plateau : [générateur, nom, graine, catégorie]. */
export const PLANS_LIEUX_LISTE: [string, string, number, string][] = [
  ["lieu_village", "Village – place du puits", 3, "Village"],
  ["lieu_maison", "Maison – intérieur", 5, "Village"],
  ["lieu_taverne", "Taverne du gué (salle et réserve)", 7, "Village"],
  ["lieu_cave", "Cave de la taverne", 9, "Village"],
  ["don_entree", "Donjon 1 – entrée", 11, "Donjon"],
  ["don_couloir", "Donjon 2 – couloir", 13, "Donjon"],
  ["don_gardes", "Donjon 3 – salle des gardes", 15, "Donjon"],
  ["don_cachots", "Donjon 4 – cachots", 17, "Donjon"],
  ["don_boss", "Donjon 5 – grande salle (boss)", 19, "Donjon"],
  ["don_tresor", "Donjon 6 – salle au trésor (secrète)", 21, "Donjon"],
];
