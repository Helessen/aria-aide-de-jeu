// Plans sur mesure du scénario « Temple de la sirène » (24 × 18 cases, graine fixe).
import {
  aleatoire,
  choisir,
  entre,
  tachesFond,
  mouchetures,
  herbe,
  ombre,
  buisson,
  rocher,
  vignette,
  nuance,
  TAILLE_CASE,
} from "./fonds";
type Rnd = () => number;
type C = CanvasRenderingContext2D;

/* ---------- outils communs ---------- */
export function hexagone(hex: string, d: number) {
  const n = parseInt(hex.slice(1), 16);
  const f = (v: number) => Math.max(0, Math.min(255, Math.round(v + d)));
  return (
    "#" + [f(n >> 16), f((n >> 8) & 255), f(n & 255)].map((v) => v.toString(16).padStart(2, "0")).join("")
  );
}
export function dalles(
  c: C,
  x0: number,
  y0: number,
  w: number,
  h: number,
  R: Rnd,
  cols: string[],
  joint = "#8f8a7d",
  t = 22,
) {
  c.fillStyle = joint;
  c.fillRect(x0, y0, w, h);
  for (let y = y0; y < y0 + h; y += t) {
    let x = x0 - entre(R, 0, t);
    const rowH = Math.min(t, y0 + h - y);
    while (x < x0 + w) {
      const lw = entre(R, t * 0.9, t * 1.9);
      const xa = Math.max(x0, x),
        xb = Math.min(x0 + w, x + lw);
      if (xb - xa > 3) {
        c.fillStyle = nuance(choisir(R, cols), entre(R, -10, 8));
        c.fillRect(xa + 1, y + 1, xb - xa - 2, rowH - 2);
        // fissures
        if (R() < 0.18) {
          c.strokeStyle = "rgba(60,55,45,.35)";
          c.lineWidth = 1;
          c.beginPath();
          let px = entre(R, xa, xb),
            py = y + 2;
          c.moveTo(px, py);
          for (let k = 0; k < 3; k++) {
            px += entre(R, -5, 5);
            py += rowH / 3;
            c.lineTo(px, Math.min(py, y + rowH - 2));
          }
          c.stroke();
        }
      }
      x += lw;
    }
  }
}
function herbesJoints(c: C, x0: number, y0: number, w: number, h: number, R: Rnd, n: number) {
  for (let i = 0; i < n; i++) {
    const x = entre(R, x0, x0 + w),
      y = entre(R, y0, y0 + h);
    c.fillStyle = choisir(R, ["rgba(96,128,52,.75)", "rgba(120,150,60,.7)", "rgba(80,110,45,.7)"]);
    for (let k = 0; k < 6; k++) {
      c.beginPath();
      c.arc(x + entre(R, -6, 6), y + entre(R, -4, 4), entre(R, 1.5, 3.5), 0, 7);
      c.fill();
    }
  }
}
export function colonne(c: C, x: number, y: number, r: number, R: Rnd, brisee = false) {
  ombre(c, x + r * 0.5, y + r * 0.6, r * 1.6, r * 1.3, 0.45);
  // socle carré
  c.fillStyle = "#d9d4c6";
  c.fillRect(x - r * 1.15, y - r * 1.15, r * 2.3, r * 2.3);
  c.strokeStyle = "rgba(90,85,75,.6)";
  c.lineWidth = 1.5;
  c.strokeRect(x - r * 1.15, y - r * 1.15, r * 2.3, r * 2.3);
  // fût cannelé vu de dessus
  const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, 1, x, y, r);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.7, "#ece8dc");
  g.addColorStop(1, "#bdb6a4");
  c.fillStyle = g;
  c.beginPath();
  c.arc(x, y, r, 0, 7);
  c.fill();
  c.strokeStyle = "rgba(120,112,95,.45)";
  c.lineWidth = 1;
  for (let a = 0; a < Math.PI * 2; a += Math.PI / 8) {
    c.beginPath();
    c.moveTo(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55);
    c.lineTo(x + Math.cos(a) * r * 0.95, y + Math.sin(a) * r * 0.95);
    c.stroke();
  }
  if (brisee) {
    // sommet brisé : cassure irrégulière
    c.fillStyle = "#cfc8b6";
    c.beginPath();
    for (let a = 0; a < 7; a += 0.6)
      c.lineTo(x + Math.cos(a) * r * entre(R, 0.35, 0.7), y + Math.sin(a) * r * entre(R, 0.35, 0.7));
    c.closePath();
    c.fill();
  }
}
function futCouche(c: C, x: number, y: number, l: number, r: number, ang: number, R: Rnd) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  ombre(c, 6, 8, l / 2 + 8, r * 1.3, 0.4);
  for (let i = 0; i < 3; i++) {
    const sx = -l / 2 + (i * l) / 3 + entre(R, -2, 2);
    const g = c.createLinearGradient(0, -r, 0, r);
    g.addColorStop(0, "#fbfaf5");
    g.addColorStop(0.5, "#e2ddcf");
    g.addColorStop(1, "#a9a290");
    c.fillStyle = g;
    c.fillRect(sx, -r, l / 3 - 3, r * 2);
    c.strokeStyle = "rgba(110,100,85,.35)";
    for (let k = -r + 4; k < r; k += 5) {
      c.beginPath();
      c.moveTo(sx + 2, k);
      c.lineTo(sx + l / 3 - 5, k);
      c.stroke();
    }
  }
  c.restore();
}
function bloc(c: C, x: number, y: number, s: number, R: Rnd, col = "#e4dfd2") {
  c.save();
  c.translate(x, y);
  c.rotate(entre(R, -0.5, 0.5));
  ombre(c, 4, 6, s * 0.8, s * 0.7, 0.4);
  const g = c.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  g.addColorStop(0, nuance(col, 20));
  g.addColorStop(1, nuance(col, -40));
  c.fillStyle = g;
  c.fillRect(-s / 2, -s * 0.4, s, s * 0.8);
  c.strokeStyle = "rgba(80,75,65,.5)";
  c.strokeRect(-s / 2, -s * 0.4, s, s * 0.8);
  c.restore();
}
function lierre(c: C, x: number, y: number, l: number, R: Rnd) {
  for (let i = 0; i < l; i++) {
    c.fillStyle = choisir(R, ["#3d6a2a", "#4f7d33", "#2f5622", "#5d8a3a"]);
    c.beginPath();
    c.ellipse(x + entre(R, -l, l) * 1.6, y + entre(R, -l, l), entre(R, 3, 7), entre(R, 2, 5), R() * 3, 0, 7);
    c.fill();
  }
}

/* ---------- 1. Ruines blanches : place de la sirène ---------- */
export function ruines(c: C, W: number, H: number, R: Rnd, escalier = false) {
  // herbe sèche autour
  c.fillStyle = "#8a9a5a";
  c.fillRect(0, 0, W, H);
  tachesFond(c, W, H, R, 60, ["#9aa865", "#77894a", "#a6a46c"], 40, 140, 0.5);
  herbe(c, W, H, R, (W * H) / 90, ["#a3b46a", "#6d8341", "#b5b77a"]);
  // grande esplanade dallée blanche
  const cx = W / 2,
    cy = H * 0.6,
    rPlace = TAILLE_CASE * 5.2;
  c.save();
  c.beginPath();
  c.rect(TAILLE_CASE * 2, TAILLE_CASE * 3.6, W - TAILLE_CASE * 4, H - TAILLE_CASE * 4.4);
  c.clip();
  dalles(c, 0, 0, W, H, R, ["#ece7da", "#e2dccd", "#f3efe4", "#d8d1c0"], "#a39c8b", 26);
  c.restore();
  // bords de l'esplanade grignotés par l'herbe
  for (let i = 0; i < 70; i++) {
    const side = R();
    const x =
      side < 0.5
        ? entre(R, TAILLE_CASE * 2, W - TAILLE_CASE * 2)
        : R() < 0.5
          ? TAILLE_CASE * 2
          : W - TAILLE_CASE * 2;
    const y =
      side < 0.25
        ? TAILLE_CASE * 3.6
        : side < 0.5
          ? H - TAILLE_CASE * 0.8
          : entre(R, TAILLE_CASE * 3.6, H - TAILLE_CASE * 0.8);
    c.fillStyle = choisir(R, ["#8a9a5a", "#7f9150", "#94a262"]);
    c.beginPath();
    c.ellipse(x, y, entre(R, 10, 34), entre(R, 8, 22), R() * 3, 0, 7);
    c.fill();
  }
  // place circulaire : anneaux de dalles rayonnantes
  for (let ring = 0; ring < 6; ring++) {
    const r1 = rPlace * (ring / 6),
      r2 = rPlace * ((ring + 1) / 6);
    const n = 8 + ring * 7;
    for (let k = 0; k < n; k++) {
      const a1 = (k / n) * Math.PI * 2 + ring * 0.3,
        a2 = ((k + 1) / n) * Math.PI * 2 + ring * 0.3;
      c.fillStyle = nuance(choisir(R, ["#f4f0e6", "#e9e3d6", "#ddd6c6"]), entre(R, -8, 6));
      c.beginPath();
      c.arc(cx, cy, r2 - 1, a1 + 0.01, a2 - 0.01);
      c.arc(cx, cy, r1 + 1, a2 - 0.01, a1 + 0.01, true);
      c.closePath();
      c.fill();
    }
  }
  c.strokeStyle = "rgba(150,140,120,.6)";
  c.lineWidth = 3;
  c.beginPath();
  c.arc(cx, cy, rPlace, 0, 7);
  c.stroke();
  herbesJoints(c, cx - rPlace, cy - rPlace, rPlace * 2, rPlace * 2, R, 40);
  // fontaine asséchée
  const rF = TAILLE_CASE * 2.6;
  ombre(c, cx + 8, cy + 10, rF * 1.15, rF * 1.1, 0.45);
  c.fillStyle = "#e9e4d6";
  c.beginPath();
  c.arc(cx, cy, rF, 0, 7);
  c.fill();
  c.strokeStyle = "#9d9584";
  c.lineWidth = 2;
  c.stroke();
  // bassin vide : fond craquelé, poussière et feuilles mortes
  const rB = rF * 0.8;
  const gb = c.createRadialGradient(cx, cy, rB * 0.2, cx, cy, rB);
  gb.addColorStop(0, "#cfc6ad");
  gb.addColorStop(1, "#a99f86");
  c.fillStyle = gb;
  c.beginPath();
  c.arc(cx, cy, rB, 0, 7);
  c.fill();
  c.save();
  c.beginPath();
  c.arc(cx, cy, rB, 0, 7);
  c.clip();
  c.strokeStyle = "rgba(90,80,60,.45)";
  c.lineWidth = 1.2;
  for (let i = 0; i < 26; i++) {
    let x = entre(R, cx - rB, cx + rB),
      y = entre(R, cy - rB, cy + rB);
    c.beginPath();
    c.moveTo(x, y);
    for (let k = 0; k < 4; k++) c.lineTo((x += entre(R, -16, 16)), (y += entre(R, -16, 16)));
    c.stroke();
  }
  mouchetures(c, W, H, R, 260, ["#8a6a3a", "#9c7b40", "#6f5a35"], 1.5, 3.5, 0.0);
  for (let i = 0; i < 40; i++) {
    c.fillStyle = choisir(R, ["#9b7438", "#b08a45", "#7d5f2e"]);
    c.beginPath();
    c.ellipse(
      entre(R, cx - rB, cx + rB),
      entre(R, cy - rB, cy + rB),
      entre(R, 2, 4),
      entre(R, 1, 2),
      R() * 3,
      0,
      7,
    );
    c.fill();
  }
  // ancien filet d'eau : traces de calcaire
  c.strokeStyle = "rgba(255,255,255,.35)";
  c.lineWidth = 4;
  c.beginPath();
  c.arc(cx, cy, rB * 0.86, 0, 7);
  c.stroke();
  c.restore();
  // socle de la statue
  c.fillStyle = "#dcd6c6";
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    c.lineTo(cx + Math.cos(a) * TAILLE_CASE * 1.15, cy + Math.sin(a) * TAILLE_CASE * 1.15);
  }
  c.closePath();
  c.fill();
  c.strokeStyle = "#9d9584";
  c.stroke();
  // sirène vue de dessus : buste, bras levés, chevelure, queue enroulée
  if (escalier) colimacon(c, cx, cy, rB, aleatoire(4242));
  sirene(c, cx, cy, R);
  // anneau de piliers blancs autour de la place
  const nCol = 14;
  for (let i = 0; i < nCol; i++) {
    const a = (i / nCol) * Math.PI * 2 - Math.PI / 2 + Math.PI / nCol;
    const px = cx + Math.cos(a) * (rPlace + TAILLE_CASE * 0.9),
      py = cy + Math.sin(a) * (rPlace + TAILLE_CASE * 0.9);
    if (py < TAILLE_CASE * 4.6) continue; // le côté nord s'ouvre sur l'allée du temple
    const tombee = R() < 0.18;
    if (tombee) {
      colonne(c, px, py, TAILLE_CASE * 0.36, R, true);
      futCouche(
        c,
        px + Math.cos(a) * TAILLE_CASE * 1.6,
        py + Math.sin(a) * TAILLE_CASE * 1.6,
        TAILLE_CASE * 2.4,
        TAILLE_CASE * 0.32,
        a + entre(R, -0.4, 0.4),
        R,
      );
    } else colonne(c, px, py, TAILLE_CASE * 0.4, R, R() < 0.2);
  }
  // allée vers le nord, bordée de piliers
  const ax0 = cx - TAILLE_CASE * 1.6,
    aw = TAILLE_CASE * 3.2;
  c.save();
  c.beginPath();
  c.rect(ax0, TAILLE_CASE * 3.2, aw, cy - rPlace - TAILLE_CASE * 3.2 + 6);
  c.clip();
  dalles(
    c,
    ax0,
    TAILLE_CASE * 3.2,
    aw,
    cy - rPlace - TAILLE_CASE * 3.2 + 6,
    R,
    ["#efeadf", "#e4ddcf"],
    "#a39c8b",
    20,
  );
  c.restore();
  for (let y = TAILLE_CASE * 4.2; y < cy - rPlace; y += TAILLE_CASE * 1.5) {
    colonne(c, ax0 - TAILLE_CASE * 0.6, y, TAILLE_CASE * 0.34, R);
    colonne(c, ax0 + aw + TAILLE_CASE * 0.6, y, TAILLE_CASE * 0.34, R);
  }
  // façade du temple au nord
  temple(c, cx, R, W);
  // éboulis, blocs, buissons et lierre
  for (let i = 0; i < 16; i++) {
    const x = entre(R, TAILLE_CASE * 1.5, W - TAILLE_CASE * 1.5),
      y = entre(R, TAILLE_CASE * 4, H - TAILLE_CASE);
    if (Math.hypot(x - cx, y - cy) < rPlace + TAILLE_CASE * 1.4 || Math.abs(x - cx) < TAILLE_CASE * 2.6)
      continue;
    bloc(c, x, y, entre(R, 14, 30), R);
  }
  for (let i = 0; i < 10; i++) {
    const x = entre(R, 0, W),
      y = entre(R, TAILLE_CASE * 3, H);
    if (x > TAILLE_CASE * 2.5 && x < W - TAILLE_CASE * 2.5 && y > TAILLE_CASE * 3.8) continue;
    buisson(c, x, y, entre(R, 14, 24), R);
  }
  for (let i = 0; i < 5; i++)
    rocher(c, entre(R, 0, TAILLE_CASE * 2), entre(R, TAILLE_CASE * 4, H), entre(R, 10, 20), R, "#cfc9bb");
  for (let i = 0; i < 5; i++)
    rocher(c, entre(R, W - TAILLE_CASE * 2, W), entre(R, TAILLE_CASE * 4, H), entre(R, 10, 20), R, "#cfc9bb");
  lierre(c, cx - rPlace * 0.9, cy + rPlace * 0.5, 8, R);
  lierre(c, cx + rPlace * 0.8, cy - rPlace * 0.4, 7, R);
  nuit(c, W, H, W * 0.15, -H * 0.1, 0.45);
}
function sirene(c: C, x: number, y: number, R: Rnd) {
  const s = TAILLE_CASE * 0.95;
  c.save();
  c.translate(x, y);
  c.rotate(-0.25);
  ombre(c, 8, 10, s * 1.7, s * 1.5, 0.35);
  const marbre = (x0: number, y0: number, r: number) => {
    const g = c.createRadialGradient(x0 - r * 0.4, y0 - r * 0.4, 1, x0, y0, r * 1.2);
    g.addColorStop(0, "#ffffff");
    g.addColorStop(1, "#c9c2b0");
    return g;
  };
  // queue enroulée (spirale d'écailles)
  for (let i = 0; i < 22; i++) {
    const t = i / 22,
      a = 1.2 + t * 4.2,
      rr = s * (1.15 - t * 0.8);
    const px = Math.cos(a) * rr * 0.9,
      py = s * 0.2 + Math.sin(a) * rr * 0.7;
    c.fillStyle = marbre(px, py, s * (0.42 - t * 0.25));
    c.beginPath();
    c.arc(px, py, s * (0.42 - t * 0.25), 0, 7);
    c.fill();
    c.strokeStyle = "rgba(130,120,100,.35)";
    c.stroke();
  }
  // nageoire
  c.fillStyle = "#e6e1d4";
  c.beginPath();
  c.moveTo(s * 0.15, s * 0.35);
  c.quadraticCurveTo(s * 0.55, s * 0.05, s * 0.75, s * 0.42);
  c.quadraticCurveTo(s * 0.45, s * 0.35, s * 0.15, s * 0.35);
  c.fill();
  // buste et épaules
  c.fillStyle = marbre(-s * 0.1, -s * 0.35, s * 0.55);
  c.beginPath();
  c.ellipse(-s * 0.05, -s * 0.25, s * 0.42, s * 0.3, -0.2, 0, 7);
  c.fill();
  // bras levés
  c.strokeStyle = "#ddd7c8";
  c.lineCap = "round";
  c.lineWidth = s * 0.16;
  c.beginPath();
  c.moveTo(-s * 0.38, -s * 0.32);
  c.quadraticCurveTo(-s * 0.75, -s * 0.7, -s * 0.48, -s * 1.02);
  c.moveTo(s * 0.3, -s * 0.38);
  c.quadraticCurveTo(s * 0.62, -s * 0.78, s * 0.3, -s * 1.05);
  c.stroke();
  // tête et longue chevelure
  c.fillStyle = "#cfc8b6";
  c.beginPath();
  c.ellipse(-s * 0.1, -s * 0.6, s * 0.24, s * 0.3, 0, 0, 7);
  c.fill();
  c.strokeStyle = "rgba(160,150,130,.8)";
  c.lineWidth = 2;
  for (let i = 0; i < 7; i++) {
    c.beginPath();
    c.moveTo(-s * 0.2 + i * s * 0.05, -s * 0.75);
    c.bezierCurveTo(
      -s * 0.4 + i * s * 0.08,
      -s * 0.4,
      -s * 0.15 + i * s * 0.05,
      -s * 0.2,
      -s * 0.3 + i * s * 0.1,
      s * 0.05,
    );
    c.stroke();
  }
  c.fillStyle = marbre(-s * 0.1, -s * 0.66, s * 0.2);
  c.beginPath();
  c.arc(-s * 0.1, -s * 0.66, s * 0.16, 0, 7);
  c.fill();
  c.restore();
}
function temple(c: C, cx: number, R: Rnd, W: number) {
  // mur de façade (haut du plan) avec marches et portes ouvertes
  const y0 = 0,
    h = TAILLE_CASE * 2.6;
  const g = c.createLinearGradient(0, y0, 0, h);
  g.addColorStop(0, "#bdb6a3");
  g.addColorStop(1, "#e6e0d1");
  c.fillStyle = g;
  c.fillRect(TAILLE_CASE * 1.2, y0, W - TAILLE_CASE * 2.4, h);
  // blocs du mur
  c.strokeStyle = "rgba(110,100,85,.45)";
  c.lineWidth = 1.2;
  for (let y = 8; y < h; y += 14)
    for (let x = TAILLE_CASE * 1.2 + ((y / 14) % 2) * 18; x < W - TAILLE_CASE * 1.2; x += 36)
      c.strokeRect(x, y, 36, 14);
  // fronton : ombre portée
  c.fillStyle = "rgba(0,0,0,.25)";
  c.fillRect(TAILLE_CASE * 1.2, h, W - TAILLE_CASE * 2.4, 10);
  // marches
  for (let i = 0; i < 4; i++) {
    c.fillStyle = nuance("#ece7da", -i * 10);
    c.fillRect(cx - TAILLE_CASE * (2.6 - i * 0.1), h + i * 12, TAILLE_CASE * (5.2 - i * 0.2), 12);
    c.strokeStyle = "rgba(100,90,75,.5)";
    c.strokeRect(cx - TAILLE_CASE * (2.6 - i * 0.1), h + i * 12, TAILLE_CASE * (5.2 - i * 0.2), 12);
  }
  // ouverture et portes ouvertes vers l'intérieur
  const dw = TAILLE_CASE * 2.2;
  const dark = c.createLinearGradient(0, h - TAILLE_CASE * 1.4, 0, h);
  dark.addColorStop(0, "#0d0b09");
  dark.addColorStop(1, "#2a241d");
  c.fillStyle = dark;
  c.fillRect(cx - dw / 2, h - TAILLE_CASE * 1.6, dw, TAILLE_CASE * 1.6);
  const porte = (sx: number, dir: number) => {
    c.save();
    c.translate(sx, h);
    c.rotate(dir * -1.25);
    c.fillStyle = "#6b4a2b";
    c.fillRect(dir < 0 ? -dw / 2 : 0, -13, dw / 2, 13);
    c.fillStyle = "#94693c";
    c.fillRect(dir < 0 ? -dw / 2 : 0, -13, dw / 2, 4);
    c.fillStyle = "#3a2a18";
    for (let k = 1; k < 4; k++) c.fillRect((dir < 0 ? -dw / 2 : 0) + (k * dw) / 8, -13, 2, 13);
    c.restore();
  };
  porte(cx - dw / 2, -1);
  porte(cx + dw / 2, 1);
  // colonnes de la façade
  for (const dx of [-3.6, -1.9, 1.9, 3.6]) colonne(c, cx + dx * TAILLE_CASE, h + 4, TAILLE_CASE * 0.42, R);
  // lierre sur la façade
  lierre(c, TAILLE_CASE * 3, h * 0.6, 9, R);
  lierre(c, W - TAILLE_CASE * 3.5, h * 0.4, 8, R);
}

/* ---------- 2. Entrée du temple ---------- */
export function entreeTemple(c: C, W: number, H: number, R: Rnd) {
  const cols = Math.round(W / TAILLE_CASE),
    rows = Math.round(H / TAILLE_CASE);
  const X = (cx: number) => cx * TAILLE_CASE,
    Y = (cy: number) => cy * TAILLE_CASE;
  // roche
  c.fillStyle = "#24201c";
  c.fillRect(0, 0, W, H);
  tachesFond(c, W, H, R, 80, ["#332d27", "#18150f", "#2c2722"], 30, 120, 0.6);
  mouchetures(c, W, H, R, (W * H) / 140, ["#3e3830", "#14110d"], 1, 3, 0.5);
  // zones : vestibule (sud), escalier, grande salle basse, gouffre + passerelle, estrade de l'autel, couloir ouest
  const sol = (x: number, y: number, w: number, h: number, base = "#8c8272") => {
    c.save();
    c.shadowColor = "rgba(0,0,0,.85)";
    c.shadowBlur = 16;
    c.fillStyle = base;
    c.fillRect(X(x), Y(y), X(w), Y(h));
    c.restore();
    c.save();
    c.beginPath();
    c.rect(X(x), Y(y), X(w), Y(h));
    c.clip();
    dalles(
      c,
      X(x),
      Y(y),
      X(w),
      Y(h),
      R,
      [base, hexagone(base, 10), hexagone(base, -10), hexagone(base, 18)],
      hexagone(base, -45),
      24,
    );
    c.restore();
  };
  // vestibule d'entrée (niveau haut)
  sol(8, rows - 4, 8, 3, "#a2988a");
  // grande salle basse
  sol(3, 7, cols - 6, 5, "#7d7364");
  // couloir ouest
  sol(0, 8, 3, 2, "#766c5d");
  // estrade de l'autel
  sol(7, 1, 10, 3, "#8e8576");
  // gouffre entre la salle et l'estrade
  const gy = Y(4),
    gh = Y(3);
  const gg = c.createLinearGradient(0, gy, 0, gy + gh);
  gg.addColorStop(0, "#050404");
  gg.addColorStop(0.5, "#000");
  gg.addColorStop(1, "#0a0806");
  c.fillStyle = gg;
  c.fillRect(X(3), gy, X(cols - 6), gh);
  // bords du gouffre éboulés
  for (let i = 0; i < 40; i++) {
    const x = entre(R, X(3), X(cols - 3));
    rocher(c, x, gy + entre(R, -4, 6), entre(R, 4, 9), R, "#5f574c");
    rocher(c, x + entre(R, -10, 10), gy + gh + entre(R, -6, 4), entre(R, 4, 9), R, "#5f574c");
  }
  // passerelle de pierre au-dessus du gouffre
  const px = X(11),
    pw = X(2);
  c.save();
  c.shadowColor = "rgba(0,0,0,.9)";
  c.shadowBlur = 20;
  c.fillStyle = "#9a907f";
  c.fillRect(px, gy - 4, pw, gh + 8);
  c.restore();
  for (let y = gy - 4; y < gy + gh + 4; y += 16) {
    c.fillStyle = nuance("#a39886", entre(R, -14, 10));
    c.fillRect(px + 2, y + 1, pw - 4, 14);
  }
  c.fillStyle = "#6d6455";
  c.fillRect(px - 4, gy - 4, 4, gh + 8);
  c.fillRect(px + pw, gy - 4, 4, gh + 8);
  // escalier qui descend du vestibule vers la salle (de plus en plus sombre)
  const sx = X(10),
    sw = X(4),
    sy0 = Y(rows - 4),
    sy1 = Y(12);
  const nb = Math.round((sy0 - sy1) / 12);
  for (let i = 0; i < nb; i++) {
    const y = sy0 - (i + 1) * 12;
    c.fillStyle = nuance("#a2988a", -i * 3.5);
    c.fillRect(sx, y, sw, 12);
    c.fillStyle = "rgba(0,0,0,.35)";
    c.fillRect(sx, y + 10, sw, 2);
  }
  c.fillStyle = "#3a332b";
  c.fillRect(sx - 6, sy1, 6, sy0 - sy1);
  c.fillRect(sx + sw, sy1, 6, sy0 - sy1);
  // flèche gravée « descente »
  c.fillStyle = "rgba(255,255,255,.15)";
  c.beginPath();
  c.moveTo(sx + sw / 2, sy1 + 16);
  c.lineTo(sx + sw / 2 - 10, sy1 + 32);
  c.lineTo(sx + sw / 2 + 10, sy1 + 32);
  c.fill();
  // entrée au sud
  c.fillStyle = "#a2988a";
  c.fillRect(X(11), Y(rows - 1), X(2), Y(1));
  c.fillStyle = "rgba(255,240,200,.18)";
  const lum = c.createRadialGradient(X(12), H, 4, X(12), H, TAILLE_CASE * 4);
  lum.addColorStop(0, "rgba(255,236,190,.45)");
  lum.addColorStop(1, "rgba(255,236,190,0)");
  c.fillStyle = lum;
  c.fillRect(X(8), Y(rows - 5), X(8), Y(5));
  // autel
  const ax = X(12),
    ay = Y(2.3);
  ombre(c, ax + 8, ay + 10, TAILLE_CASE * 1.8, TAILLE_CASE * 0.9, 0.5);
  const ga = c.createLinearGradient(
    ax - TAILLE_CASE * 1.5,
    ay - TAILLE_CASE * 0.6,
    ax + TAILLE_CASE * 1.5,
    ay + TAILLE_CASE * 0.6,
  );
  ga.addColorStop(0, "#d8d1c0");
  ga.addColorStop(1, "#8d8574");
  c.fillStyle = ga;
  c.fillRect(ax - TAILLE_CASE * 1.5, ay - TAILLE_CASE * 0.55, TAILLE_CASE * 3, TAILLE_CASE * 1.1);
  c.strokeStyle = "#4e463a";
  c.lineWidth = 2;
  c.strokeRect(ax - TAILLE_CASE * 1.5, ay - TAILLE_CASE * 0.55, TAILLE_CASE * 3, TAILLE_CASE * 1.1);
  c.strokeStyle = "rgba(80,70,55,.6)";
  c.strokeRect(ax - TAILLE_CASE * 1.3, ay - TAILLE_CASE * 0.38, TAILLE_CASE * 2.6, TAILLE_CASE * 0.76);
  // offrandes anciennes : cire, coupelle
  c.fillStyle = "#efe6c8";
  [-0.9, 0.9].forEach((d) => {
    c.beginPath();
    c.arc(ax + d * TAILLE_CASE, ay, 5, 0, 7);
    c.fill();
  });
  c.fillStyle = "#6a5a3a";
  c.beginPath();
  c.arc(ax, ay, 8, 0, 7);
  c.fill();
  // mur nord : plaque gravée à moitié cachée par le feuillage
  const ply = Y(0.25);
  c.fillStyle = "#b9b09c";
  c.fillRect(X(10.4), ply, X(3.2), TAILLE_CASE * 0.7);
  c.strokeStyle = "#5a5144";
  c.lineWidth = 2;
  c.strokeRect(X(10.4), ply, X(3.2), TAILLE_CASE * 0.7);
  c.strokeStyle = "rgba(60,50,40,.7)";
  c.lineWidth = 1.2;
  for (let l = 0; l < 3; l++) {
    let x = X(10.6);
    const y = ply + 9 + l * 9;
    while (x < X(13.4)) {
      const w = entre(R, 4, 12);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + w, y + entre(R, -2, 2));
      c.stroke();
      x += w + 4;
    }
  }
  // feuillage qui la dissimule
  for (let i = 0; i < 90; i++) {
    const x = entre(R, X(9.8), X(14.2)),
      y = entre(R, 0, Y(1.15));
    if (R() < 0.35 && x > X(11.2) && x < X(12.6)) continue; // un coin de plaque visible
    c.fillStyle = choisir(R, ["#2f5a24", "#3e6e2c", "#264a1d", "#4d7f35"]);
    c.beginPath();
    c.ellipse(x, y, entre(R, 4, 9), entre(R, 3, 6), R() * 3, 0, 7);
    c.fill();
  }
  // racines qui pendent dans le gouffre
  c.strokeStyle = "rgba(70,90,40,.7)";
  c.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    const x = entre(R, X(4), X(cols - 4));
    c.beginPath();
    c.moveTo(x, gy);
    c.bezierCurveTo(x + 8, gy + 20, x - 6, gy + 40, x + 4, gy + entre(R, 40, 80));
    c.stroke();
  }
  // vieux feu de camp éteint dans la salle
  const fx = X(16.5),
    fy = Y(9.3);
  c.fillStyle = "rgba(40,35,30,.6)";
  c.beginPath();
  c.arc(fx, fy, TAILLE_CASE * 0.75, 0, 7);
  c.fill();
  c.fillStyle = "#5b544c";
  c.beginPath();
  c.arc(fx, fy, TAILLE_CASE * 0.48, 0, 7);
  c.fill();
  c.fillStyle = "#3a3632";
  c.beginPath();
  c.arc(fx, fy, TAILLE_CASE * 0.35, 0, 7);
  c.fill();
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2;
    rocher(c, fx + Math.cos(a) * TAILLE_CASE * 0.55, fy + Math.sin(a) * TAILLE_CASE * 0.55, 6, R, "#77706a");
  }
  c.strokeStyle = "#1a1612";
  c.lineWidth = 6;
  c.lineCap = "round";
  for (let i = 0; i < 4; i++) {
    const a = R() * 3;
    c.beginPath();
    c.moveTo(fx - Math.cos(a) * 16, fy - Math.sin(a) * 16);
    c.lineTo(fx + Math.cos(a) * 16, fy + Math.sin(a) * 16);
    c.stroke();
  }
  mouchetures(c, W, H, R, 0, [], 1, 1);
  // traces de passage (pas dans la poussière)
  const trace = (pts: number[][]) => {
    for (let s = 0; s < pts.length - 1; s++) {
      const [x1, y1] = pts[s],
        [x2, y2] = pts[s + 1];
      const d = Math.hypot(x2 - x1, y2 - y1),
        a = Math.atan2(y2 - y1, x2 - x1);
      for (let t = 0; t < d; t += 13) {
        const side = Math.floor(t / 13) % 2 ? 1 : -1;
        const x = x1 + Math.cos(a) * t + Math.cos(a + Math.PI / 2) * side * 5 + entre(R, -2, 2),
          y = y1 + Math.sin(a) * t + Math.sin(a + Math.PI / 2) * side * 5 + entre(R, -2, 2);
        c.save();
        c.translate(x, y);
        c.rotate(a);
        c.fillStyle = "rgba(45,38,30,.45)";
        c.beginPath();
        c.ellipse(0, 0, 4, 2.3, 0, 0, 7);
        c.fill();
        c.restore();
      }
    }
  };
  trace([
    [X(12), H],
    [X(12), Y(rows - 4)],
    [X(12), Y(12)],
    [X(12.3), Y(10)],
    [X(16), Y(9.6)],
  ]);
  trace([
    [X(11.6), Y(12)],
    [X(11.8), Y(8)],
    [X(12), Y(4)],
    [X(12), Y(3)],
  ]);
  trace([
    [X(12.4), Y(11)],
    [X(8), Y(9.4)],
    [X(0), Y(9)],
  ]);
  trace([
    [X(16), Y(9)],
    [X(13), Y(8.2)],
    [X(12.2), Y(7)],
  ]);
  trace([
    [X(3), Y(8.6)],
    [X(9), Y(10.2)],
    [X(15.5), Y(10)],
  ]);
  // couloir vers l'ouest : traces qui s'enfoncent dans le noir
  const go = c.createLinearGradient(0, 0, X(3), 0);
  go.addColorStop(0, "rgba(0,0,0,.75)");
  go.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = go;
  c.fillRect(0, Y(8), X(3), Y(2));
  // éboulis et colonnes brisées dans la salle
  for (const [x, y] of [
    [4.2, 7.6],
    [19.6, 7.6],
    [4.2, 11.3],
    [19.6, 11.3],
  ])
    colonne(c, X(x), Y(y), TAILLE_CASE * 0.36, R, R() < 0.5);
  for (let i = 0; i < 10; i++)
    bloc(c, entre(R, X(4), X(20)), entre(R, Y(7.4), Y(11.6)), entre(R, 10, 18), R, "#8f8676");
  // lueur de l'extérieur qui faiblit
  vignette(c, W, H);
}

/* ---------- nuit : lumière de lune bleutée ---------- */
export function nuit(c: C, W: number, H: number, mx: number, my: number, force = 0.62) {
  c.save();
  c.globalCompositeOperation = "multiply";
  c.fillStyle = `rgba(40,58,110,${force})`;
  c.fillRect(0, 0, W, H);
  c.fillStyle = "rgb(120,135,175)";
  c.fillRect(0, 0, W, H);
  c.globalCompositeOperation = "screen";
  const g = c.createRadialGradient(mx, my, 10, mx, my, Math.max(W, H) * 1.1);
  g.addColorStop(0, "rgba(150,175,230,.35)");
  g.addColorStop(0.5, "rgba(80,100,160,.12)");
  g.addColorStop(1, "rgba(0,0,0,0)");
  c.fillStyle = g;
  c.fillRect(0, 0, W, H);
  c.restore();
  vignette(c, W, H);
  vignette(c, W, H);
}
export function lueur(c: C, x: number, y: number, r: number, col = "255,180,90", a = 0.55) {
  c.save();
  c.globalCompositeOperation = "screen";
  const g = c.createRadialGradient(x, y, 2, x, y, r);
  g.addColorStop(0, `rgba(${col},${a})`);
  g.addColorStop(1, `rgba(${col},0)`);
  c.fillStyle = g;
  c.fillRect(x - r, y - r, r * 2, r * 2);
  c.restore();
}
/** Escalier en colimaçon apparu autour de la statue (passage secret). */
function colimacon(c: C, cx: number, cy: number, rB: number, R: Rnd) {
  const r0 = TAILLE_CASE * 1.2,
    r1 = rB * 0.98,
    n = 18;
  // le bassin s'est ouvert : puits sombre
  c.fillStyle = "#0b0a0c";
  c.beginPath();
  c.arc(cx, cy, r1, 0, 7);
  c.fill();
  for (let i = 0; i < n; i++) {
    const a1 = -Math.PI / 2 + (i / n) * Math.PI * 2,
      a2 = -Math.PI / 2 + ((i + 1) / n) * Math.PI * 2;
    const l = 215 - i * 10;
    c.fillStyle = `rgb(${l},${l - 6},${l - 18})`;
    c.beginPath();
    c.arc(cx, cy, r1, a1 + 0.02, a2 - 0.02);
    c.arc(cx, cy, r0, a2 - 0.02, a1 + 0.02, true);
    c.closePath();
    c.fill();
    c.strokeStyle = "rgba(0,0,0,.45)";
    c.lineWidth = 1.5;
    c.stroke();
  }
  // le colimaçon s'enfonce : dernières marches dans le noir
  const g = c.createConicGradient ? c.createConicGradient(-Math.PI / 2, cx, cy) : null;
  if (g) {
    g.addColorStop(0, "rgba(0,0,0,0)");
    g.addColorStop(0.55, "rgba(0,0,0,0)");
    g.addColorStop(1, "rgba(0,0,0,.85)");
    c.fillStyle = g;
    c.beginPath();
    c.arc(cx, cy, r1, 0, 7);
    c.arc(cx, cy, r0, 0, 7, true);
    c.fill();
  }
  // colonne centrale qui porte la statue
  c.fillStyle = "#d6cfbd";
  c.beginPath();
  c.arc(cx, cy, r0, 0, 7);
  c.fill();
  c.strokeStyle = "rgba(60,55,45,.7)";
  c.lineWidth = 2;
  c.stroke();
  // traînée de sang dans la bouche de la statue (vue de dessus : quelques gouttes)
  for (let i = 0; i < 7; i++) {
    c.fillStyle = "rgba(120,10,15,.85)";
    c.beginPath();
    c.arc(
      cx - TAILLE_CASE * 0.15 + entre(R, -10, 10),
      cy - TAILLE_CASE * 0.7 + entre(R, -8, 14),
      entre(R, 1.5, 3.5),
      0,
      7,
    );
    c.fill();
  }
}

/* ---------- 3. Sortie du temple : l'embuscade ---------- */
export function sortie(c: C, W: number, H: number, R: Rnd) {
  const X = (v: number) => v * TAILLE_CASE,
    Y = (v: number) => v * TAILLE_CASE;
  // sol de ravin : terre, cailloux, herbes rases
  c.fillStyle = "#6d6448";
  c.fillRect(0, 0, W, H);
  tachesFond(c, W, H, R, 70, ["#7d7352", "#5d5640", "#857a55", "#6c7448"], 40, 140, 0.55);
  herbe(c, W, H, R, (W * H) / 160, ["#7f8a4a", "#5f6b38"]);
  mouchetures(c, W, H, R, (W * H) / 220, ["#8a826c", "#4e483a"], 1, 3, 0.6);
  // falaise au nord avec la sortie du temple
  for (let x = -TAILLE_CASE; x < W + TAILLE_CASE; x += 20) {
    const h = TAILLE_CASE * 2.2 + Math.sin(x / 70) * 14 + entre(R, -8, 8);
    rocher(c, x, h * 0.55, entre(R, 28, 46), R, "#6f6a60");
  }
  // paroi rocheuse : bande sombre avec arête éclairée
  const fg = c.createLinearGradient(0, 0, 0, TAILLE_CASE * 1.9);
  fg.addColorStop(0, "#3c3833");
  fg.addColorStop(1, "#6a655b");
  c.fillStyle = fg;
  c.fillRect(0, 0, W, TAILLE_CASE * 1.7);
  mouchetures(c, W, TAILLE_CASE * 1.6, R, 600, ["#4a463f", "#7b766b"], 1, 4, 0.7);
  c.strokeStyle = "#9b958a";
  c.lineWidth = 3;
  c.beginPath();
  for (let x = 0; x <= W; x += 16) c.lineTo(x, TAILLE_CASE * 1.7 + Math.sin(x / 40) * 5 + entre(R, -3, 3));
  c.stroke();
  // bouche de la sortie (ouverture taillée)
  const ex = X(5),
    ew = X(2.4);
  // encadrement de pierre blanche (sortie du temple)
  c.fillStyle = "#cfc8b6";
  c.fillRect(ex - 12, TAILLE_CASE * 0.6, ew + 24, TAILLE_CASE * 1.25);
  c.fillStyle = "#0a0908";
  c.fillRect(ex, TAILLE_CASE * 0.75, ew, TAILLE_CASE * 1.1);
  for (const dx of [ex - 6, ex + ew + 6]) colonne(c, dx, TAILLE_CASE * 1.75, TAILLE_CASE * 0.3, R, true);
  // chemin qui part de la sortie vers le sud-est
  const pts = [
    [ex + ew / 2, TAILLE_CASE * 2.2],
    [X(7), Y(6)],
    [X(11), Y(9)],
    [X(15), Y(12.5)],
    [X(19), Y(17)],
    [X(21), Y(19)],
  ];
  c.lineCap = c.lineJoin = "round";
  for (const [w, col] of [
    [TAILLE_CASE * 2.6, "rgba(60,50,35,.5)"],
    [TAILLE_CASE * 2.2, "#8b7a58"],
    [TAILLE_CASE * 1.5, "#9c8a64"],
  ] as any) {
    c.strokeStyle = col;
    c.lineWidth = w;
    c.beginPath();
    pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
    c.stroke();
  }
  // nombreuses traces de pas et de roues sur le chemin
  c.fillStyle = "rgba(50,40,28,.4)";
  for (let s = 0; s < pts.length - 1; s++) {
    const [x1, y1] = pts[s],
      [x2, y2] = pts[s + 1];
    for (let t = 0; t < 1; t += 0.03) {
      c.beginPath();
      c.ellipse(
        x1 + (x2 - x1) * t + entre(R, -18, 18),
        y1 + (y2 - y1) * t + entre(R, -18, 18),
        3.5,
        2,
        R() * 3,
        0,
        7,
      );
      c.fill();
    }
  }
  // rochers et buissons qui cachent les bandits de chaque côté du chemin
  const caches = [
    [2.5, 7],
    [3.2, 11.5],
    [8.5, 13],
    [14, 7.5],
    [16.5, 10],
    [19.5, 6],
    [12.5, 4.5],
    [6, 15.5],
  ];
  caches.forEach(([x, y], i) => {
    rocher(c, X(x), Y(y), entre(R, 26, 40), R, "#757064");
    rocher(c, X(x) + entre(R, 18, 30), Y(y) + entre(R, -10, 14), entre(R, 16, 26), R, "#6c675c");
    if (i % 2) buisson(c, X(x) - 24, Y(y) + 18, entre(R, 18, 26), R);
  });
  for (let i = 0; i < 14; i++) buisson(c, entre(R, 0, W), entre(R, TAILLE_CASE * 3, H), entre(R, 14, 24), R);
  // la vraie sortie des joueurs : faille étroite au nord-est, masquée par la végétation
  const fx = X(21.2),
    fy = TAILLE_CASE * 1.25;
  const faille = () => {
    c.beginPath();
    c.moveTo(fx - 34, TAILLE_CASE * 1.85);
    c.quadraticCurveTo(fx - 22, TAILLE_CASE * 0.6, fx, TAILLE_CASE * 0.2);
    c.quadraticCurveTo(fx + 26, TAILLE_CASE * 0.8, fx + 36, TAILLE_CASE * 1.85);
    c.closePath();
  };
  c.strokeStyle = "#a59f92";
  c.lineWidth = 6;
  faille();
  c.stroke();
  c.fillStyle = "#050505";
  faille();
  c.fill();
  // petit éboulis devant la faille
  for (let i = 0; i < 7; i++)
    rocher(c, fx + entre(R, -30, 34), TAILLE_CASE * 2 + entre(R, 0, 26), entre(R, 8, 14), R, "#6f6a60");
  for (const [dx, dy] of [
    [-34, 6],
    [36, 4],
    [-20, 30],
    [28, 34],
  ])
    buisson(c, fx + dx, fy + TAILLE_CASE * 0.6 + dy, entre(R, 16, 22), R);
  lierre(c, fx - 30, TAILLE_CASE * 0.4, TAILLE_CASE * 1.4, R);
  lierre(c, fx + 22, TAILLE_CASE * 0.3, TAILLE_CASE * 1.3, R);
  // deux arbalètes lourdes montées sur pied, pointées vers la porte du temple
  for (let i = 0; i < 6; i++) {
    const [x, y] = [
      [1.2, 4],
      [22.5, 4.2],
      [1.5, 15],
      [10.5, 16.6],
      [23, 11],
      [13.5, 2.8],
    ][i];
    rocher(c, X(x), Y(y), entre(R, 30, 44), R, "#7a756a");
  }
  const porte = [ex + ew / 2, TAILLE_CASE * 1.4];
  for (const [bx, by] of [
    [3, 9.6],
    [13.6, 7.2],
  ])
    baliste(c, X(bx), Y(by), Math.atan2(porte[1] - Y(by), porte[0] - X(bx)), R);
  // chariot-cage des esclavagistes, chaînes, caisses
  cage(c, X(20), Y(15.5), R);
  for (const [x, y] of [
    [17.2, 16.8],
    [22.6, 13.2],
  ]) {
    c.fillStyle = "#6b4a2b";
    c.fillRect(X(x) - 14, Y(y) - 14, 28, 28);
    c.strokeStyle = "#3a2716";
    c.lineWidth = 2;
    c.strokeRect(X(x) - 14, Y(y) - 14, 28, 28);
  }
  // lanternes sourdes posées près des tireurs
  nuit(c, W, H, W * 0.85, -H * 0.2, 0.38);
  lueur(c, X(3.9), Y(10.9), TAILLE_CASE * 1.4, "255,170,80", 0.5);
  lueur(c, X(14.6), Y(8.4), TAILLE_CASE * 1.3, "255,170,80", 0.45);
  lueur(c, ex + ew / 2, TAILLE_CASE * 1.6, TAILLE_CASE * 1.4, "120,140,200", 0.15);
}
function baliste(c: C, x: number, y: number, ang: number, R: Rnd) {
  c.save();
  c.translate(x, y);
  c.scale(1.45, 1.45);
  ombre(c, 8, 10, TAILLE_CASE * 1.1, TAILLE_CASE * 0.9, 0.5);
  // trépied
  c.strokeStyle = "#4a3320";
  c.lineWidth = 7;
  c.lineCap = "round";
  for (let i = 0; i < 3; i++) {
    const a = (i / 3) * Math.PI * 2 + 0.5;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a) * TAILLE_CASE * 0.75, Math.sin(a) * TAILLE_CASE * 0.75);
    c.stroke();
  }
  c.rotate(ang);
  // fût et arc d'acier
  c.fillStyle = "#6b4a2b";
  c.fillRect(-TAILLE_CASE * 0.6, -7, TAILLE_CASE * 1.5, 14);
  c.strokeStyle = "#2f2f33";
  c.lineWidth = 6;
  c.beginPath();
  c.arc(-TAILLE_CASE * 0.05, 0, TAILLE_CASE * 0.75, -Math.PI * 0.36, Math.PI * 0.36);
  c.stroke();
  c.strokeStyle = "#cfc6b0";
  c.lineWidth = 1.5;
  c.beginPath();
  c.moveTo(
    -TAILLE_CASE * 0.05 + Math.cos(Math.PI * 0.36) * TAILLE_CASE * 0.75,
    -Math.sin(Math.PI * 0.36) * TAILLE_CASE * 0.75,
  );
  c.lineTo(-TAILLE_CASE * 0.45, 0);
  c.lineTo(
    -TAILLE_CASE * 0.05 + Math.cos(Math.PI * 0.36) * TAILLE_CASE * 0.75,
    Math.sin(Math.PI * 0.36) * TAILLE_CASE * 0.75,
  );
  c.stroke();
  // manivelle à l'arrière
  c.fillStyle = "#2f2f33";
  c.fillRect(-TAILLE_CASE * 0.7, -9, 8, 18);
  // carreau engagé
  c.strokeStyle = "#b9b2a0";
  c.lineWidth = 3;
  c.beginPath();
  c.moveTo(-TAILLE_CASE * 0.45, 0);
  c.lineTo(TAILLE_CASE * 1.0, 0);
  c.stroke();
  c.fillStyle = "#8a8a90";
  c.beginPath();
  c.moveTo(TAILLE_CASE * 1.1, 0);
  c.lineTo(TAILLE_CASE * 0.95, -5);
  c.lineTo(TAILLE_CASE * 0.95, 5);
  c.fill();
  c.restore();
}
function cage(c: C, x: number, y: number, R: Rnd) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.35);
  const w = TAILLE_CASE * 2.6,
    h = TAILLE_CASE * 1.5;
  ombre(c, 10, 12, w * 0.6, h * 0.7, 0.5);
  for (const dx of [-w * 0.35, w * 0.35])
    for (const dy of [-h / 2 - 6, h / 2 + 6]) {
      c.fillStyle = "#3a2716";
      c.fillRect(dx - 12, dy - 5, 24, 10);
    }
  c.fillStyle = "#5c4026";
  c.fillRect(-w / 2, -h / 2, w, h);
  c.strokeStyle = "#2b2b2e";
  c.lineWidth = 3;
  for (let i = -w / 2 + 8; i < w / 2; i += 12) {
    c.beginPath();
    c.moveTo(i, -h / 2);
    c.lineTo(i, h / 2);
    c.stroke();
  }
  c.strokeRect(-w / 2, -h / 2, w, h);
  // timon
  c.fillStyle = "#4a3320";
  c.fillRect(w / 2, -4, TAILLE_CASE * 0.9, 8);
  c.restore();
}

/* ---------- 4. Sanctuaire de la sirène (sous la fontaine) ---------- */
export function sanctuaire(c: C, W: number, H: number, R: Rnd) {
  const X = (v: number) => v * TAILLE_CASE,
    Y = (v: number) => v * TAILLE_CASE;
  // roche brute
  c.fillStyle = "#1d1c20";
  c.fillRect(0, 0, W, H);
  tachesFond(c, W, H, R, 80, ["#2a2830", "#121116", "#24232a"], 30, 130, 0.6);
  mouchetures(c, W, H, R, (W * H) / 140, ["#38363f", "#0d0c10"], 1, 3, 0.5);
  // salle taillée : sol de dalles bleu-gris
  const sx = X(3),
    sy = Y(3),
    sw = X(18),
    sh = Y(13);
  c.save();
  c.shadowColor = "rgba(0,0,0,.9)";
  c.shadowBlur = 20;
  c.fillStyle = "#5d6470";
  c.fillRect(sx, sy, sw, sh);
  c.restore();
  c.save();
  c.beginPath();
  c.rect(sx, sy, sw, sh);
  c.clip();
  dalles(c, sx, sy, sw, sh, R, ["#646b78", "#5a616d", "#6e7582", "#545a66"], "#2f343d", 26);
  // humidité et algues
  tachesFond(c, W, H, R, 26, ["#2c5a55", "#3a4a3a"], 30, 90, 0.35);
  c.restore();
  // couloir taillé grossièrement au nord-est
  c.fillStyle = "#4a4a52";
  c.beginPath();
  c.moveTo(X(17), sy + 4);
  for (let y = sy; y > -10; y -= 14) c.lineTo(X(17) + entre(R, -10, 6) + (sy - y) * 0.15, y);
  for (let y = -10; y < sy; y += 14) c.lineTo(X(20) + entre(R, -6, 10) + (sy - y) * 0.15, y);
  c.closePath();
  c.fill();
  mouchetures(c, W, sy, R, 140, ["#55555e", "#26262c"], 1, 4, 0.7);
  // bassin d'eau de mer au fond (nord), avec un trou sans fond au milieu
  const bx = X(12),
    by = Y(5.6),
    brx = X(4.6),
    bry = Y(2.1);
  c.save();
  c.shadowColor = "rgba(0,0,0,.8)";
  c.shadowBlur = 14;
  c.fillStyle = "#8c939e";
  c.beginPath();
  c.ellipse(bx, by, brx + 14, bry + 14, 0, 0, 7);
  c.fill();
  c.restore();
  const eau = c.createRadialGradient(bx, by, 4, bx, by, brx);
  eau.addColorStop(0, "#000000");
  eau.addColorStop(0.42, "#000102");
  eau.addColorStop(0.55, "#020a10");
  eau.addColorStop(0.66, "#063247");
  eau.addColorStop(0.75, "#0e5a6e");
  eau.addColorStop(1, "#1f8090");
  c.fillStyle = eau;
  c.beginPath();
  c.ellipse(bx, by, brx, bry, 0, 0, 7);
  c.fill();
  // tourbillon autour du trou sans fond
  c.save();
  c.strokeStyle = "rgba(120,210,220,.25)";
  c.lineWidth = 2;
  for (let k = 0; k < 5; k++) {
    c.beginPath();
    for (let t = 0; t < 6; t += 0.1) {
      const rr = TAILLE_CASE * 0.6 + t * 9 + k * 4;
      c.lineTo(bx + Math.cos(t + k * 1.25) * rr * 1.9, by + Math.sin(t + k * 1.25) * rr * 0.85);
    }
    c.stroke();
  }
  c.restore();
  // reflets et écume légère
  c.save();
  c.beginPath();
  c.ellipse(bx, by, brx, bry, 0, 0, 7);
  c.clip();
  c.strokeStyle = "rgba(170,240,240,.22)";
  c.lineWidth = 1.5;
  for (let i = 0; i < 40; i++) {
    const a = R() * 7,
      d = entre(R, 0.4, 0.95);
    const x = bx + Math.cos(a) * brx * d,
      y = by + Math.sin(a) * bry * d;
    c.beginPath();
    c.arc(x, y, entre(R, 6, 16), a, a + 1.4);
    c.stroke();
  }
  c.restore();
  // offrandes sur le rebord : pièces, coquillages, bijoux, coffrets, bougies
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + entre(R, -0.08, 0.08);
    const x = bx + Math.cos(a) * (brx + 7),
      y = by + Math.sin(a) * (bry + 7);
    const k = i % 5;
    if (k === 0) {
      c.fillStyle = "#e4c25a";
      for (let j = 0; j < 4; j++) {
        c.beginPath();
        c.arc(x + entre(R, -5, 5), y + entre(R, -4, 4), 2.6, 0, 7);
        c.fill();
      }
    } else if (k === 1) {
      c.fillStyle = "#f1e4d4";
      c.beginPath();
      c.ellipse(x, y, 5, 4, a, 0, 7);
      c.fill();
      c.strokeStyle = "#b89d84";
      c.stroke();
    } else if (k === 2) {
      c.fillStyle = "#6b4a2b";
      c.fillRect(x - 6, y - 5, 12, 10);
      c.fillStyle = "#d9b44a";
      c.fillRect(x - 6, y - 1, 12, 2);
    } else if (k === 3) {
      c.fillStyle = "#efe6c8";
      c.beginPath();
      c.arc(x, y, 3, 0, 7);
      c.fill();
      lueur(c, x, y, 18, "255,200,120", 0.35);
    } else {
      c.fillStyle = "#9ad0e0";
      c.beginPath();
      c.arc(x, y, 3, 0, 7);
      c.fill();
    }
  }
  // quatre gros piliers
  for (const [x, y] of [
    [7, 9],
    [17, 9],
    [7, 13.6],
    [17, 13.6],
  ]) {
    ombre(c, X(x) + 10, Y(y) + 12, TAILLE_CASE * 1.1, TAILLE_CASE * 0.95, 0.55);
    c.fillStyle = "#4a505a";
    c.fillRect(X(x) - TAILLE_CASE * 0.85, Y(y) - TAILLE_CASE * 0.85, TAILLE_CASE * 1.7, TAILLE_CASE * 1.7);
    const g = c.createRadialGradient(X(x) - 10, Y(y) - 10, 2, X(x), Y(y), TAILLE_CASE * 0.75);
    g.addColorStop(0, "#a3aab5");
    g.addColorStop(1, "#5b616b");
    c.fillStyle = g;
    c.beginPath();
    c.arc(X(x), Y(y), TAILLE_CASE * 0.72, 0, 7);
    c.fill();
    c.strokeStyle = "rgba(20,20,25,.6)";
    c.lineWidth = 2;
    c.stroke();
    // coquillages sculptés
    c.strokeStyle = "rgba(220,225,235,.35)";
    c.lineWidth = 1;
    for (let k = 0; k < 6; k++) {
      c.beginPath();
      c.arc(X(x), Y(y), TAILLE_CASE * (0.2 + k * 0.08), 0, 7);
      c.stroke();
    }
  }
  // statue de sirène aux mains jointes (offrande)
  const tx = X(12),
    ty = Y(11.2);
  c.fillStyle = "#6d7380";
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    c.lineTo(tx + Math.cos(a) * TAILLE_CASE * 1.25, ty + Math.sin(a) * TAILLE_CASE * 1.25);
  }
  c.closePath();
  c.fill();
  c.strokeStyle = "#2f343d";
  c.lineWidth = 2;
  c.stroke();
  sireneMains(c, tx, ty, R);
  // arrivée de l'escalier en colimaçon (au sud)
  const ex = X(12),
    ey = Y(15.6);
  c.fillStyle = "#08080a";
  c.beginPath();
  c.arc(ex, ey, TAILLE_CASE * 1.25, 0, 7);
  c.fill();
  for (let i = 0; i < 12; i++) {
    const a1 = Math.PI * 0.1 + (i / 12) * Math.PI * 1.6,
      a2 = Math.PI * 0.1 + ((i + 1) / 12) * Math.PI * 1.6;
    const l = 70 + i * 9;
    c.fillStyle = `rgb(${l},${l + 4},${l + 12})`;
    c.beginPath();
    c.arc(ex, ey, TAILLE_CASE * 1.2, a1 + 0.02, a2 - 0.02);
    c.arc(ex, ey, TAILLE_CASE * 0.4, a2 - 0.02, a1 + 0.02, true);
    c.closePath();
    c.fill();
  }
  c.fillStyle = "#4a505a";
  c.beginPath();
  c.arc(ex, ey, TAILLE_CASE * 0.38, 0, 7);
  c.fill();
  // flaques et traces humides
  for (let i = 0; i < 6; i++) {
    c.fillStyle = "rgba(40,120,130,.3)";
    c.beginPath();
    c.ellipse(
      entre(R, sx + 30, sx + sw - 30),
      entre(R, Y(8), Y(15)),
      entre(R, 12, 30),
      entre(R, 6, 14),
      R() * 3,
      0,
      7,
    );
    c.fill();
  }
  // ambiance : pénombre bleutée, lueur de l'eau
  c.save();
  c.globalCompositeOperation = "multiply";
  c.fillStyle = "rgb(72,82,108)";
  c.fillRect(0, 0, W, H);
  c.restore();
  lueur(c, bx, by, TAILLE_CASE * 5.5, "50,170,190", 0.22);
  lueur(c, tx, ty, TAILLE_CASE * 2.5, "110,180,210", 0.06);
  // offrandes immergées près du bord : or, pierres runiques, gemmes
  c.save();
  c.beginPath();
  c.ellipse(bx, by, brx, bry, 0, 0, 7);
  c.clip();
  for (let i = 0; i < 34; i++) {
    const a = R() * Math.PI * 2,
      d = entre(R, 0.74, 0.94);
    const x = bx + Math.cos(a) * brx * d,
      y = by + Math.sin(a) * bry * d;
    const k = i % 4;
    if (k === 0 || k === 3) {
      // pièces d'or
      c.fillStyle = "rgba(230,190,80,.85)";
      c.beginPath();
      c.ellipse(x, y, 3, 2.2, a, 0, 7);
      c.fill();
      lueur(c, x, y, 7, "255,215,120", 0.45);
    } else if (k === 1) {
      // pierre runique : galet gris, rune qui luit
      c.fillStyle = "rgba(95,105,115,.9)";
      c.beginPath();
      c.ellipse(x, y, 6, 4.5, a, 0, 7);
      c.fill();
      c.strokeStyle = "rgba(140,230,255,.9)";
      c.lineWidth = 1.2;
      c.beginPath();
      c.moveTo(x - 2, y - 2.5);
      c.lineTo(x, y + 2.5);
      c.lineTo(x + 2, y - 2.5);
      c.moveTo(x - 1, y);
      c.lineTo(x + 1, y);
      c.stroke();
      lueur(c, x, y, 10, "120,220,255", 0.35);
    } else {
      // gemme
      const col = R() < 0.5 ? "220,70,90" : "90,220,140";
      c.fillStyle = `rgba(${col},.9)`;
      c.beginPath();
      c.moveTo(x, y - 3);
      c.lineTo(x + 2.5, y);
      c.lineTo(x, y + 3);
      c.lineTo(x - 2.5, y);
      c.fill();
      lueur(c, x, y, 8, col, 0.4);
    }
  }
  c.restore();
  vignette(c, W, H);
  vignette(c, W, H);
}
function sireneMains(c: C, x: number, y: number, R: Rnd) {
  const s = TAILLE_CASE * 0.9;
  c.save();
  c.translate(x, y);
  c.rotate(Math.PI); // face à l'escalier en colimaçon
  ombre(c, -8, -10, s * 1.5, s * 1.3, 0.4);
  const pierre = (x0: number, y0: number, r: number) => {
    const g = c.createRadialGradient(x0 - r * 0.4, y0 - r * 0.4, 1, x0, y0, r * 1.2);
    g.addColorStop(0, "#dfe4ea");
    g.addColorStop(1, "#8d949f");
    return g;
  };
  // queue repliée derrière (sud)
  for (let i = 0; i < 14; i++) {
    const t = i / 14;
    const px = Math.sin(t * 3.2) * s * 0.35,
      py = s * 0.15 + t * s * 0.95;
    c.fillStyle = pierre(px, py, s * (0.36 - t * 0.2));
    c.beginPath();
    c.arc(px, py, s * (0.36 - t * 0.2), 0, 7);
    c.fill();
  }
  c.fillStyle = "#c6ccd4";
  c.beginPath();
  c.moveTo(s * 0.15, s * 1.05);
  c.quadraticCurveTo(s * 0.6, s * 1.35, s * 0.55, s * 0.95);
  c.quadraticCurveTo(s * 0.1, s * 1.3, -s * 0.35, s * 1.25);
  c.quadraticCurveTo(-s * 0.05, s * 1.05, s * 0.15, s * 1.05);
  c.fill();
  // buste
  c.fillStyle = pierre(0, -s * 0.1, s * 0.5);
  c.beginPath();
  c.ellipse(0, -s * 0.05, s * 0.45, s * 0.3, 0, 0, 7);
  c.fill();
  // bras tendus vers le nord, mains jointes en coupe
  c.strokeStyle = "#b9c0c9";
  c.lineCap = "round";
  c.lineWidth = s * 0.15;
  c.beginPath();
  c.moveTo(-s * 0.36, -s * 0.12);
  c.quadraticCurveTo(-s * 0.32, -s * 0.55, -s * 0.08, -s * 0.72);
  c.moveTo(s * 0.36, -s * 0.12);
  c.quadraticCurveTo(s * 0.32, -s * 0.55, s * 0.08, -s * 0.72);
  c.stroke();
  // coupe formée par les mains (vide, en attente d'eau)
  c.fillStyle = "#cfd5dc";
  c.beginPath();
  c.ellipse(0, -s * 0.8, s * 0.2, s * 0.13, 0, 0, 7);
  c.fill();
  c.fillStyle = "#3a4048";
  c.beginPath();
  c.ellipse(0, -s * 0.8, s * 0.12, s * 0.07, 0, 0, 7);
  c.fill();
  // tête baissée et chevelure
  c.fillStyle = pierre(0, -s * 0.33, s * 0.2);
  c.beginPath();
  c.arc(0, -s * 0.33, s * 0.17, 0, 7);
  c.fill();
  c.strokeStyle = "rgba(120,130,145,.8)";
  c.lineWidth = 2;
  for (let i = 0; i < 6; i++) {
    c.beginPath();
    c.moveTo(-s * 0.15 + i * s * 0.06, -s * 0.42);
    c.quadraticCurveTo(-s * 0.3 + i * s * 0.12, -s * 0.05, -s * 0.25 + i * s * 0.1, s * 0.2);
    c.stroke();
  }
  c.restore();
}

type Gen = (c: C, W: number, H: number, R: Rnd) => void;
export const PLANS_SIRENE: Record<string, Gen> = {
  sir_place: (c, W, H, R) => ruines(c, W, H, R),
  sir_place_esc: (c, W, H, R) => ruines(c, W, H, R, true),
  sir_temple: entreeTemple,
  sir_sanctuaire: sanctuaire,
  sir_sortie: sortie,
};
/** Les cinq plans, avec la graine des aperçus validés. */
export const PLANS_SIRENE_LISTE: [string, string, number][] = [
  ["sir_place", "1. Place de la sirène (nuit)", 7],
  ["sir_place_esc", "2. Place – escalier ouvert", 7],
  ["sir_temple", "3. Entrée du temple", 11],
  ["sir_sanctuaire", "4. Sanctuaire de la sirène", 9],
  ["sir_sortie", "5. Sortie – embuscade", 5],
];
