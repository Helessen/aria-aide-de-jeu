// Fonds de plateau générés à la volée (canvas), à partir d'une graine : rien à télécharger,
// et la partie n'enregistre que { gen, seed } au lieu d'une image.
import { PLANS_SIRENE } from "./fonds_sirene";
import { PLANS_LIEUX } from "./fonds_lieux";
/** Plans dessinés sur mesure (taille et dessin fixes) : temple de la sirène, village, donjon… */
export const planFixe = (gen: string) => PLANS_SIRENE[gen] || PLANS_LIEUX[gen];

export const TYPES_FOND: Record<string, string> = {
  foret: "Forêt",
  route: "Route forestière",
  plaine: "Plaine",
  ruelle: "Ville – ruelle",
  taverne: "Taverne",
  grotte: "Grotte",
};
export const TAILLE_CASE = 48;
type Rnd = () => number;

export function aleatoire(seed: number): Rnd {
  let a = seed >>> 0 || 1;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const choisir = <T>(R: Rnd, l: T[]) => l[Math.floor(R() * l.length)];
export const entre = (R: Rnd, a: number, b: number) => a + R() * (b - a);

const cache = new Map<string, string>();
/** Image (data URL) d'un fond généré. Même graine = même image. */
export function urlFond(gen: string, seed: number, cols: number, rows: number): string {
  const key = `${gen}|${seed}|${cols}|${rows}`;
  if (cache.has(key)) return cache.get(key)!;
  const cv = document.createElement("canvas");
  cv.width = cols * TAILLE_CASE;
  cv.height = rows * TAILLE_CASE;
  const ctx = cv.getContext("2d");
  if (planFixe(gen))
    planFixe(gen)(ctx!, cv.width, cv.height, aleatoire(seed)); // plans sur mesure
  else {
    const R = aleatoire(seed * 7919 + cols * 31 + rows);
    (GEN[gen] || GEN.plaine)(ctx!, cv.width, cv.height, R);
    vignette(ctx!, cv.width, cv.height);
  }
  const url = cv.toDataURL("image/jpeg", 0.86);
  cache.set(key, url);
  return url;
}

// ---------- outils de dessin ----------
export function tachesFond(
  c: CanvasRenderingContext2D,
  W: number,
  H: number,
  R: Rnd,
  n: number,
  colors: string[],
  rmin: number,
  rmax: number,
  alpha: number,
) {
  for (let i = 0; i < n; i++) {
    const x = R() * W,
      y = R() * H,
      r = entre(R, rmin, rmax);
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    const col = choisir(R, colors);
    g.addColorStop(0, col);
    g.addColorStop(1, "transparent");
    c.globalAlpha = alpha;
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.globalAlpha = 1;
}
export function mouchetures(
  c: CanvasRenderingContext2D,
  W: number,
  H: number,
  R: Rnd,
  n: number,
  colors: string[],
  rmin: number,
  rmax: number,
  alpha = 1,
) {
  c.globalAlpha = alpha;
  for (let i = 0; i < n; i++) {
    c.fillStyle = choisir(R, colors);
    c.beginPath();
    c.ellipse(R() * W, R() * H, entre(R, rmin, rmax), entre(R, rmin, rmax), R() * 3, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
}
export function herbe(
  c: CanvasRenderingContext2D,
  W: number,
  H: number,
  R: Rnd,
  n: number,
  colors: string[],
) {
  c.lineWidth = 1.2;
  c.lineCap = "round";
  for (let i = 0; i < n; i++) {
    const x = R() * W,
      y = R() * H,
      l = entre(R, 3, 8),
      a = -Math.PI / 2 + entre(R, -0.6, 0.6);
    c.strokeStyle = choisir(R, colors);
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
  }
}
export function ombre(c: CanvasRenderingContext2D, x: number, y: number, rx: number, ry: number, a = 0.35) {
  const g = c.createRadialGradient(x, y, 0, x, y, Math.max(rx, ry));
  g.addColorStop(0, `rgba(0,0,0,${a})`);
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.beginPath();
  c.ellipse(x, y, rx, ry, 0, 0, 7);
  c.fill();
}
export function arbre(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  R: Rnd,
  palette = ["#1f3a17", "#2b4a1d", "#355a22", "#24421a"],
) {
  ombre(c, x + r * 0.3, y + r * 0.35, r * 1.15, r * 1.05, 0.45);
  const base = choisir(R, palette);
  const n = 7 + Math.floor(R() * 5);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R(),
      d = r * entre(R, 0.25, 0.55),
      rr = r * entre(R, 0.45, 0.7);
    c.fillStyle = nuance(base, entre(R, -18, 8));
    c.beginPath();
    c.arc(x + Math.cos(a) * d, y + Math.sin(a) * d, rr, 0, 7);
    c.fill();
  }
  c.fillStyle = nuance(base, 6);
  c.beginPath();
  c.arc(x, y, r * 0.55, 0, 7);
  c.fill();
  // reflets en haut à gauche
  for (let i = 0; i < 6; i++) {
    c.fillStyle = `rgba(190,220,120,${entre(R, 0.08, 0.18)})`;
    c.beginPath();
    c.arc(x - r * entre(R, 0.1, 0.45), y - r * entre(R, 0.1, 0.45), r * entre(R, 0.12, 0.28), 0, 7);
    c.fill();
  }
}
export function buisson(c: CanvasRenderingContext2D, x: number, y: number, r: number, R: Rnd) {
  ombre(c, x + r * 0.25, y + r * 0.3, r * 1.1, r, 0.35);
  for (let i = 0; i < 5; i++) {
    c.fillStyle = nuance("#3d6324", entre(R, -15, 15));
    c.beginPath();
    c.arc(x + entre(R, -r, r) * 0.5, y + entre(R, -r, r) * 0.5, r * entre(R, 0.45, 0.7), 0, 7);
    c.fill();
  }
}
export function rocher(
  c: CanvasRenderingContext2D,
  x: number,
  y: number,
  r: number,
  R: Rnd,
  col = "#7d7a72",
) {
  ombre(c, x + r * 0.35, y + r * 0.4, r * 1.2, r, 0.45);
  const n = 7 + Math.floor(R() * 4),
    pts = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2,
      d = r * entre(R, 0.7, 1);
    pts.push([x + Math.cos(a) * d, y + Math.sin(a) * d]);
  }
  const g = c.createLinearGradient(x - r, y - r, x + r, y + r);
  g.addColorStop(0, nuance(col, 30));
  g.addColorStop(1, nuance(col, -35));
  c.fillStyle = g;
  c.beginPath();
  pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py)));
  c.closePath();
  c.fill();
  c.strokeStyle = "rgba(0,0,0,.35)";
  c.lineWidth = 1;
  c.stroke();
}
function noter(c: CanvasRenderingContext2D, x: number, y: number, l: number, R: Rnd) {
  c.save();
  c.translate(x, y);
  c.rotate(R() * Math.PI);
  ombre(c, 6, 8, l / 2 + 6, 14, 0.4);
  const g = c.createLinearGradient(0, -9, 0, 9);
  g.addColorStop(0, "#7a5532");
  g.addColorStop(0.5, "#5c3d22");
  g.addColorStop(1, "#3b2614");
  c.fillStyle = g;
  c.fillRect(-l / 2, -9, l, 18);
  c.fillStyle = "#a07c52";
  c.beginPath();
  c.ellipse(l / 2, 0, 4, 9, 0, 0, 7);
  c.fill();
  c.strokeStyle = "#6b4a2c";
  c.beginPath();
  c.ellipse(l / 2, 0, 2, 5, 0, 0, 7);
  c.stroke();
  c.restore();
}
export function tonneau(c: CanvasRenderingContext2D, x: number, y: number, r: number) {
  ombre(c, x + 4, y + 5, r * 1.2, r * 1.1, 0.45);
  const g = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
  g.addColorStop(0, "#9a6b3c");
  g.addColorStop(1, "#4f3219");
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
  c.strokeStyle = "#2c2a28";
  c.lineWidth = 2;
  c.beginPath();
  c.arc(x, y, r * 0.95, 0, 7);
  c.stroke();
  c.beginPath();
  c.arc(x, y, r * 0.6, 0, 7);
  c.stroke();
}
export function caisse(c: CanvasRenderingContext2D, x: number, y: number, s: number, R: Rnd) {
  c.save();
  c.translate(x, y);
  c.rotate(entre(R, -0.3, 0.3));
  ombre(c, 5, 6, s * 0.75, s * 0.7, 0.4);
  c.fillStyle = "#8a6438";
  c.fillRect(-s / 2, -s / 2, s, s);
  c.strokeStyle = "#4e3519";
  c.lineWidth = 2.5;
  c.strokeRect(-s / 2 + 1, -s / 2 + 1, s - 2, s - 2);
  c.beginPath();
  c.moveTo(-s / 2, -s / 2);
  c.lineTo(s / 2, s / 2);
  c.moveTo(s / 2, -s / 2);
  c.lineTo(-s / 2, s / 2);
  c.stroke();
  c.restore();
}
export function vignette(c: CanvasRenderingContext2D, W: number, H: number) {
  const g = c.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
  g.addColorStop(0, "rgba(0,0,0,0)");
  g.addColorStop(1, "rgba(0,0,0,.35)");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
}
export function nuance(hex: string, d: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + d)));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
/** Place des objets en respectant une distance minimale et une zone interdite. */
function disperser(
  R: Rnd,
  W: number,
  H: number,
  n: number,
  minD: number,
  avoid: (x: any, y: any, r: any) => boolean,
  rr: [number, number],
  margin = 0,
) {
  const out: [number, number, number][] = [];
  for (let k = 0; k < n * 25 && out.length < n; k++) {
    const r = entre(R, rr[0], rr[1]),
      x = entre(R, -margin, W + margin),
      y = entre(R, -margin, H + margin);
    if (avoid(x, y, r)) continue;
    if (out.some(([a, b, q]) => Math.hypot(a - x, b - y) < (q + r) * minD)) continue;
    out.push([x, y, r]);
  }
  return out;
}

// ---------- extérieurs ----------
function sol(
  c: CanvasRenderingContext2D,
  W: number,
  H: number,
  R: Rnd,
  base: string,
  taches: string[],
  herbes: string[],
  nHerbe: number,
) {
  c.fillStyle = base;
  c.fillRect(0, 0, W, H);
  tachesFond(c, W, H, R, (W * H) / 9000, taches, 40, 160, 0.45);
  mouchetures(c, W, H, R, (W * H) / 260, taches, 1, 3, 0.5);
  herbe(c, W, H, R, nHerbe, herbes);
}
function foretBase(
  c: CanvasRenderingContext2D,
  W: number,
  H: number,
  R: Rnd,
  avoid: (x: any, y: any, r: any) => boolean,
  densite = 1,
) {
  sol(
    c,
    W,
    H,
    R,
    "#3e4a25",
    ["#2f3a1b", "#55502b", "#5d4526", "#4a5b2b"],
    ["#566b2c", "#3f5220"],
    (W * H) / 300,
  );
  // feuilles mortes
  mouchetures(c, W, H, R, (W * H) / 500, ["#7a5a2a", "#8a6a33", "#5b4420"], 1.5, 3.5, 0.55);
  const rocks = disperser(R, W, H, 5, 2.5, avoid, [12, 26]);
  rocks.forEach(([x, y, r]) => rocher(c, x, y, r, R));
  disperser(R, W, H, 3, 3, avoid, [50, 80]).forEach(([x, y, l]) => noter(c, x, y, l, R));
  disperser(R, W, H, 14, 1.8, avoid, [12, 22]).forEach(([x, y, r]) => buisson(c, x, y, r, R));
  const trees = disperser(
    R,
    W,
    H,
    Math.round(((W * H) / (TAILLE_CASE * TAILLE_CASE * 9)) * densite),
    1.05,
    avoid,
    [TAILLE_CASE * 0.9, TAILLE_CASE * 1.9],
    TAILLE_CASE,
  );
  trees.sort((a, b) => a[1] - b[1]).forEach(([x, y, r]) => arbre(c, x, y, r, R));
}
const GEN: Record<string, (c: CanvasRenderingContext2D, W: number, H: number, R: Rnd) => void> = {
  foret(c, W, H, R) {
    // deux ou trois clairières pour pouvoir se battre
    const cl = [0, 1, 2]
      .slice(0, 2 + Math.floor(R() * 2))
      .map(() => [
        entre(R, W * 0.2, W * 0.8),
        entre(R, H * 0.25, H * 0.75),
        entre(R, TAILLE_CASE * 2.5, TAILLE_CASE * 4.5),
      ]);
    foretBase(c, W, H, R, (x, y, r) => cl.some(([a, b, q]) => Math.hypot(a - x, b - y) < q + r * 0.6));
  },
  route(c, W, H, R) {
    const pts: [number, number][] = [];
    const amp = H * entre(R, 0.12, 0.25),
      ph = R() * 6,
      fr = entre(R, 1.2, 2.2);
    for (let x = -TAILLE_CASE; x <= W + TAILLE_CASE; x += 12)
      pts.push([x, H / 2 + Math.sin((x / W) * Math.PI * fr + ph) * amp + Math.sin(x / 90 + ph) * 10]);
    const dist = (x: number, y: number) => Math.min(...pts.map(([a, b]) => Math.hypot(a - x, b - y)));
    foretBase(c, W, H, R, (x, y, r) => dist(x, y) < TAILLE_CASE * 2 + r * 0.7, 1.15);
    const path = () => {
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    };
    c.lineCap = c.lineJoin = "round";
    c.strokeStyle = "rgba(40,30,15,.5)";
    c.lineWidth = TAILLE_CASE * 3.4;
    path();
    c.stroke();
    c.strokeStyle = "#86663f";
    c.lineWidth = TAILLE_CASE * 3;
    path();
    c.stroke();
    c.strokeStyle = "#9c7c52";
    c.lineWidth = TAILLE_CASE * 2.2;
    path();
    c.stroke();
    // ornières
    c.strokeStyle = "rgba(70,50,28,.55)";
    c.lineWidth = 5;
    for (const o of [-0.55, 0.55]) {
      c.beginPath();
      pts.forEach(([x, y], i) => (i ? c.lineTo(x, y + o * TAILLE_CASE) : c.moveTo(x, y + o * TAILLE_CASE)));
      c.stroke();
    }
    // cailloux et herbe au milieu
    for (let i = 0; i < pts.length; i += 2) {
      const [x, y] = pts[i];
      c.fillStyle = choisir(R, ["#b39a72", "#6f5a3b", "#c2ab84"]);
      c.beginPath();
      c.arc(
        x + entre(R, -TAILLE_CASE, TAILLE_CASE),
        y + entre(R, -TAILLE_CASE, TAILLE_CASE),
        entre(R, 1, 3),
        0,
        7,
      );
      c.fill();
    }
  },
  plaine(c, W, H, R) {
    sol(
      c,
      W,
      H,
      R,
      "#728d3c",
      ["#8daa4b", "#5f7a31", "#7f9a42", "#9aa956"],
      ["#8fb04c", "#5d7d2c", "#a3bd5c"],
      (W * H) / 70,
    );
    // fleurs en touffes
    for (let i = 0; i < 18; i++) {
      const x = R() * W,
        y = R() * H,
        col = choisir(R, ["#f4f1e0", "#f2d24b", "#b58ad8", "#e4685a"]);
      for (let k = 0; k < 14; k++) {
        c.fillStyle = col;
        c.beginPath();
        c.arc(x + entre(R, -26, 26), y + entre(R, -26, 26), entre(R, 1.2, 2.4), 0, 7);
        c.fill();
      }
    }
    // sentier discret
    c.strokeStyle = "rgba(160,130,80,.45)";
    c.lineWidth = TAILLE_CASE * 0.8;
    c.lineCap = "round";
    c.beginPath();
    const y0 = entre(R, H * 0.2, H * 0.8);
    c.moveTo(-10, y0);
    c.bezierCurveTo(
      W * 0.3,
      y0 + entre(R, -H / 3, H / 3),
      W * 0.7,
      y0 + entre(R, -H / 3, H / 3),
      W + 10,
      entre(R, H * 0.2, H * 0.8),
    );
    c.stroke();
    disperser(R, W, H, 6, 3, () => false, [10, 24]).forEach(([x, y, r]) => rocher(c, x, y, r, R, "#8a877d"));
    disperser(R, W, H, 7, 2, () => false, [12, 20]).forEach(([x, y, r]) => buisson(c, x, y, r, R));
    disperser(R, W, H, 3, 4, () => false, [TAILLE_CASE * 0.9, TAILLE_CASE * 1.4]).forEach(([x, y, r]) =>
      arbre(c, x, y, r, R),
    );
  },
  ruelle(c, W, H, R) {
    // pavés
    c.fillStyle = "#34312c";
    c.fillRect(0, 0, W, H);
    for (let y = 0; y < H; y += 15) {
      let x = -entre(R, 0, 20);
      while (x < W) {
        const w = entre(R, 14, 26);
        c.fillStyle = nuance(choisir(R, ["#77736a", "#6a665d", "#827d72", "#5f5b53"]), entre(R, -8, 8));
        c.beginPath();
        c.roundRect(x + 1.2, y + 1.2, w - 2.4, 12.6, 4);
        c.fill();
        x += w;
      }
    }
    tachesFond(c, W, H, R, 30, ["#2a2723", "#4b453c"], 40, 120, 0.35);
    // flaques
    for (let i = 0; i < 4; i++) {
      c.fillStyle = "rgba(70,90,110,.45)";
      c.beginPath();
      c.ellipse(R() * W, R() * H, entre(R, 15, 40), entre(R, 8, 20), R() * 3, 0, 7);
      c.fill();
    }
    // maisons des deux côtés, une ruelle transversale
    const roofs = ["#8e4b32", "#7a3f2b", "#4c5560", "#5a6470", "#9c8452"];
    const alleyY = Math.round(entre(R, 0.35, 0.65) * (H / TAILLE_CASE)) * TAILLE_CASE;
    const side = (x0: number, x1: number, flip: boolean) => {
      let y = -entre(R, 0, TAILLE_CASE);
      while (y < H) {
        const h = Math.round(entre(R, 3, 6)) * TAILLE_CASE;
        if (y < alleyY + TAILLE_CASE * 1.5 && y + h > alleyY - TAILLE_CASE * 0.5) {
          y = alleyY + TAILLE_CASE * 1.5;
          continue;
        }
        const col = choisir(R, roofs),
          w = x1 - x0 - Math.round(R() * 1) * TAILLE_CASE;
        const bx = flip ? x1 - w : x0;
        // ombre portée sur la rue
        c.fillStyle = "rgba(0,0,0,.35)";
        c.fillRect(flip ? bx - 14 : bx + w, y + 6, 14, h - 4);
        // toit à deux pans
        const g = c.createLinearGradient(bx, 0, bx + w, 0);
        g.addColorStop(0, nuance(col, 18));
        g.addColorStop(0.5, nuance(col, -6));
        g.addColorStop(0.5, nuance(col, -28));
        g.addColorStop(1, nuance(col, -40));
        c.fillStyle = g;
        c.fillRect(bx, y, w, h);
        c.strokeStyle = "rgba(0,0,0,.25)";
        c.lineWidth = 1;
        for (let ty = y + 8; ty < y + h; ty += 9) {
          c.beginPath();
          c.moveTo(bx, ty);
          c.lineTo(bx + w, ty);
          c.stroke();
        }
        c.strokeStyle = "rgba(0,0,0,.5)";
        c.lineWidth = 3;
        c.beginPath();
        c.moveTo(bx + w / 2, y);
        c.lineTo(bx + w / 2, y + h);
        c.stroke();
        c.strokeRect(bx + 1.5, y + 1.5, w - 3, h - 3);
        // cheminée
        if (R() < 0.5) {
          c.fillStyle = "#5b524a";
          c.fillRect(bx + w * entre(R, 0.15, 0.7), y + h * entre(R, 0.2, 0.7), 14, 14);
        }
        y += h;
      }
    };
    const bw = Math.round(entre(R, 4, 6)) * TAILLE_CASE,
      bw2 = Math.round(entre(R, 4, 6)) * TAILLE_CASE;
    side(0, bw, false);
    side(W - bw2, W, true);
    // objets de rue
    const street = (x: number, y: any, r: number) => x < bw + r + 6 || x > W - bw2 - r - 6;
    disperser(R, W, H, 6, 1.4, street, [11, 15]).forEach(([x, y, r]) => tonneau(c, x, y, r));
    disperser(R, W, H, 5, 1.6, street, [18, 26]).forEach(([x, y, s]) => caisse(c, x, y, s, R));
    // puits
    const wx = entre(R, bw + TAILLE_CASE * 2, W - bw2 - TAILLE_CASE * 2),
      wy = entre(R, TAILLE_CASE * 2, H - TAILLE_CASE * 2);
    ombre(c, wx + 6, wy + 8, TAILLE_CASE * 0.9, TAILLE_CASE * 0.85, 0.5);
    c.fillStyle = "#77736a";
    c.beginPath();
    c.arc(wx, wy, TAILLE_CASE * 0.75, 0, 7);
    c.fill();
    c.fillStyle = "#1c2a33";
    c.beginPath();
    c.arc(wx, wy, TAILLE_CASE * 0.48, 0, 7);
    c.fill();
    c.strokeStyle = "#4a463f";
    c.lineWidth = 2;
    for (let a = 0; a < 7; a += 0.5) {
      c.beginPath();
      c.moveTo(wx + Math.cos(a) * TAILLE_CASE * 0.48, wy + Math.sin(a) * TAILLE_CASE * 0.48);
      c.lineTo(wx + Math.cos(a) * TAILLE_CASE * 0.75, wy + Math.sin(a) * TAILLE_CASE * 0.75);
      c.stroke();
    }
  },
  taverne(c, W, H, R) {
    // plancher
    const ph = TAILLE_CASE / 2;
    for (let y = 0; y < H; y += ph) {
      let x = -entre(R, 0, TAILLE_CASE * 3);
      while (x < W) {
        const l = entre(R, TAILLE_CASE * 2, TAILLE_CASE * 5);
        const col = nuance(choisir(R, ["#7a5432", "#6e4a2b", "#83603b", "#694527"]), entre(R, -8, 8));
        c.fillStyle = col;
        c.fillRect(x, y, l, ph);
        c.strokeStyle = "rgba(40,24,10,.35)";
        c.lineWidth = 1;
        for (let k = 0; k < 3; k++) {
          const gy = y + entre(R, 4, ph - 4);
          c.beginPath();
          c.moveTo(x + 4, gy);
          c.bezierCurveTo(
            x + l * 0.3,
            gy + entre(R, -3, 3),
            x + l * 0.7,
            gy + entre(R, -3, 3),
            x + l - 4,
            gy,
          );
          c.stroke();
        }
        c.fillStyle = "#2b1a0c";
        c.fillRect(x + l - 1.5, y, 1.5, ph);
        c.beginPath();
        c.arc(x + 6, y + ph / 2, 1.3, 0, 7);
        c.arc(x + l - 7, y + ph / 2, 1.3, 0, 7);
        c.fill();
        x += l;
      }
      c.fillStyle = "#2b1a0c";
      c.fillRect(0, y + ph - 1.5, W, 1.5);
    }
    tachesFond(c, W, H, R, 20, ["#3b2410", "#9a7448"], 30, 110, 0.25);
    // murs de pierre
    const wall = TAILLE_CASE;
    const stone = (x: number, y: number, w: number, h: number) => {
      c.fillStyle = "#3a3632";
      c.fillRect(x, y, w, h);
      for (let yy = y; yy < y + h; yy += 12)
        for (let xx = x - entre(R, 0, 16); xx < x + w; xx += entre(R, 14, 24)) {
          c.fillStyle = nuance("#6c665d", entre(R, -18, 12));
          c.fillRect(Math.max(x, xx) + 1, yy + 1, Math.min(18, x + w - xx) - 2, 10);
        }
    };
    stone(0, 0, W, wall);
    stone(0, H - wall, W, wall);
    stone(0, 0, wall, H);
    stone(W - wall, 0, wall, H);
    // porte
    const door = Math.round(entre(R, 0.3, 0.7) * (W / TAILLE_CASE)) * TAILLE_CASE;
    c.fillStyle = "#5a3a1c";
    c.fillRect(door, H - wall, TAILLE_CASE * 2, wall);
    c.strokeStyle = "#2b1a0c";
    c.strokeRect(door + 2, H - wall + 2, TAILLE_CASE * 2 - 4, wall - 4);
    // cheminée et tapis
    const fy = Math.round(H / TAILLE_CASE / 2) * TAILLE_CASE - TAILLE_CASE;
    c.fillStyle = "rgba(255,150,40,.25)";
    const glow = c.createRadialGradient(wall, fy + TAILLE_CASE, 4, wall, fy + TAILLE_CASE, TAILLE_CASE * 4);
    glow.addColorStop(0, "rgba(255,170,60,.55)");
    glow.addColorStop(1, "rgba(255,120,20,0)");
    c.fillStyle = glow;
    c.fillRect(0, fy - TAILLE_CASE * 3, TAILLE_CASE * 5, TAILLE_CASE * 8);
    c.fillStyle = "#57514a";
    c.fillRect(wall - 6, fy - 10, TAILLE_CASE * 0.9, TAILLE_CASE * 2 + 20);
    c.fillStyle = "#1a1410";
    c.fillRect(wall - 6, fy + 6, TAILLE_CASE * 0.6, TAILLE_CASE * 2 - 12);
    const fire = c.createRadialGradient(wall + 6, fy + TAILLE_CASE, 2, wall + 6, fy + TAILLE_CASE, 22);
    fire.addColorStop(0, "#ffe27a");
    fire.addColorStop(0.5, "#ff8a1e");
    fire.addColorStop(1, "rgba(180,40,0,0)");
    c.fillStyle = fire;
    c.beginPath();
    c.arc(wall + 6, fy + TAILLE_CASE, 22, 0, 7);
    c.fill();
    c.fillStyle = "#7d2a24";
    c.fillRect(wall + TAILLE_CASE * 1.2, fy - TAILLE_CASE * 0.5, TAILLE_CASE * 2.5, TAILLE_CASE * 3);
    c.strokeStyle = "#d9a441";
    c.lineWidth = 3;
    c.strokeRect(
      wall + TAILLE_CASE * 1.2 + 5,
      fy - TAILLE_CASE * 0.5 + 5,
      TAILLE_CASE * 2.5 - 10,
      TAILLE_CASE * 3 - 10,
    );
    // comptoir
    const bx = W - wall - TAILLE_CASE * 9,
      by = wall + TAILLE_CASE * 1.6;
    c.fillStyle = "rgba(0,0,0,.35)";
    c.fillRect(bx + 6, by + 8, TAILLE_CASE * 9, TAILLE_CASE * 0.9);
    const g = c.createLinearGradient(0, by, 0, by + TAILLE_CASE * 0.9);
    g.addColorStop(0, "#9b6d3f");
    g.addColorStop(1, "#5a3a1c");
    c.fillStyle = g;
    c.fillRect(bx, by, TAILLE_CASE * 9, TAILLE_CASE * 0.9);
    c.fillRect(bx, by, TAILLE_CASE * 0.9, TAILLE_CASE * 2.5);
    for (let i = 0; i < 5; i++) tonneau(c, bx + TAILLE_CASE * (1.8 + i * 1.5), wall + TAILLE_CASE * 0.75, 15);
    // tables rondes et tabourets
    const busy = (x: number, y: number, r: number) =>
      x < wall + r + TAILLE_CASE * 4.2 ||
      x > W - wall - r - 10 ||
      y < wall + r + 10 ||
      y > H - wall - r - 10 ||
      (x > bx - r - TAILLE_CASE && y < by + TAILLE_CASE * 3.2 + r) ||
      (Math.abs(x - door - TAILLE_CASE) < TAILLE_CASE * 1.5 && y > H - wall - TAILLE_CASE * 2);
    const tables = disperser(R, W, H, Math.round((W * H) / (TAILLE_CASE * TAILLE_CASE * 22)), 2.4, busy, [
      TAILLE_CASE * 0.75,
      TAILLE_CASE * 1,
    ]);
    tables.forEach(([x, y, r]) => {
      const n = 3 + Math.floor(R() * 3),
        a0 = R() * 6;
      for (let i = 0; i < n; i++) {
        const a = a0 + (i / n) * Math.PI * 2;
        const sx = x + Math.cos(a) * (r + 14),
          sy = y + Math.sin(a) * (r + 14);
        ombre(c, sx + 3, sy + 4, 12, 11, 0.4);
        c.fillStyle = "#6b4626";
        c.beginPath();
        c.arc(sx, sy, 9, 0, 7);
        c.fill();
        c.strokeStyle = "#3a230f";
        c.lineWidth = 1.5;
        c.stroke();
      }
      ombre(c, x + 6, y + 8, r * 1.15, r * 1.1, 0.45);
      const tg = c.createRadialGradient(x - r * 0.3, y - r * 0.3, 2, x, y, r);
      tg.addColorStop(0, "#a37444");
      tg.addColorStop(1, "#6a4424");
      c.fillStyle = tg;
      c.beginPath();
      c.arc(x, y, r, 0, 7);
      c.fill();
      c.strokeStyle = "#3a230f";
      c.lineWidth = 2;
      c.stroke();
      // chopes
      for (let k = 0; k < 2; k++) {
        c.fillStyle = "#d8c9a8";
        c.beginPath();
        c.arc(x + entre(R, -r / 2, r / 2), y + entre(R, -r / 2, r / 2), 4, 0, 7);
        c.fill();
      }
    });
  },
  grotte(c, W, H, R) {
    const cols = Math.round(W / TAILLE_CASE),
      rows = Math.round(H / TAILLE_CASE);
    // automate cellulaire : 1 = sol praticable
    let m = Array.from({ length: rows }, (_, y) =>
      Array.from({ length: cols }, (_, x) =>
        x === 0 || y === 0 || x === cols - 1 || y === rows - 1 ? 0 : R() < 0.5 ? 1 : 0,
      ),
    );
    // un passage garanti d'un bout à l'autre
    let py = Math.floor(rows / 2);
    for (let x = 1; x < cols - 1; x++) {
      py = Math.max(2, Math.min(rows - 3, py + Math.round(entre(R, -1, 1))));
      for (let d = -1; d <= 1; d++) m[py + d][x] = 1;
    }
    for (let it = 0; it < 4; it++)
      m = m.map((row, y) =>
        row.map((v, x) => {
          if (x === 0 || y === 0 || x === cols - 1 || y === rows - 1) return 0;
          let n = 0;
          for (let dy = -1; dy <= 1; dy++)
            for (let dx = -1; dx <= 1; dx++) if (dx || dy) n += m[y + dy][x + dx];
          return n >= 5 ? 1 : n <= 3 ? 0 : v;
        }),
      );
    // roche
    c.fillStyle = "#211e1b";
    c.fillRect(0, 0, W, H);
    tachesFond(c, W, H, R, 60, ["#3a342e", "#151311", "#2d2924"], 30, 120, 0.6);
    mouchetures(c, W, H, R, (W * H) / 120, ["#4a443c", "#141210"], 1, 3, 0.5);
    const floor = new Path2D();
    m.forEach((row, y) =>
      row.forEach((v, x) => {
        if (!v) return;
        const cx = (x + 0.5) * TAILLE_CASE + entre(R, -4, 4),
          cy = (y + 0.5) * TAILLE_CASE + entre(R, -4, 4);
        floor.moveTo(cx + TAILLE_CASE * 0.78, cy);
        floor.arc(cx, cy, TAILLE_CASE * 0.78, 0, Math.PI * 2);
      }),
    );
    c.save();
    c.shadowColor = "rgba(0,0,0,.9)";
    c.shadowBlur = 18;
    c.fillStyle = "#4e463d";
    c.fill(floor);
    c.restore();
    c.save();
    c.clip(floor);
    tachesFond(c, W, H, R, 50, ["#5f564b", "#3e372f", "#6a6052"], 25, 90, 0.5);
    mouchetures(c, W, H, R, (W * H) / 150, ["#6e6558", "#2f2a24", "#7a705f"], 0.8, 2.5, 0.6);
    // flaques et champignons lumineux
    for (let i = 0; i < 5; i++) {
      c.fillStyle = "rgba(60,90,110,.55)";
      c.beginPath();
      c.ellipse(R() * W, R() * H, entre(R, 14, 36), entre(R, 8, 18), R() * 3, 0, 7);
      c.fill();
    }
    for (let i = 0; i < 8; i++) {
      const x = R() * W,
        y = R() * H;
      const gl = c.createRadialGradient(x, y, 1, x, y, 26);
      gl.addColorStop(0, "rgba(120,255,210,.55)");
      gl.addColorStop(1, "rgba(80,200,180,0)");
      c.fillStyle = gl;
      c.fillRect(x - 26, y - 26, 52, 52);
      for (let k = 0; k < 4; k++) {
        c.fillStyle = "#b8ffe9";
        c.beginPath();
        c.arc(x + entre(R, -8, 8), y + entre(R, -8, 8), 2, 0, 7);
        c.fill();
      }
    }
    c.restore();
    // stalagmites et éboulis sur le sol
    m.forEach((row, y) =>
      row.forEach((v, x) => {
        if (!v || R() > 0.07) return;
        const cx = (x + 0.5) * TAILLE_CASE,
          cy = (y + 0.5) * TAILLE_CASE;
        if (R() < 0.5) rocher(c, cx, cy, entre(R, 8, 16), R, "#6a6155");
        else {
          ombre(c, cx + 5, cy + 6, 14, 12, 0.5);
          const sg = c.createRadialGradient(cx - 3, cy - 3, 1, cx, cy, 12);
          sg.addColorStop(0, "#a39887");
          sg.addColorStop(1, "#4a4238");
          c.fillStyle = sg;
          c.beginPath();
          c.arc(cx, cy, 11, 0, 7);
          c.fill();
        }
      }),
    );
  },
};
