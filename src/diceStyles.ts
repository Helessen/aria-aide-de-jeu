import type { StyleDes } from "./types";
import { D3 } from "./dice3d";
import { $, P, PARTIE, borner, selectionTous, sauvegarder } from "./state";

export const PREREGLAGES: Record<string, { name: string; bg: string; ink: string; p: string }> = {
  ivoire: { name: "Ivoire", bg: "#f4ede4", ink: "#5a1426", p: "plain" },
  or: { name: "Or", bg: "#c9a24a", ink: "#2b1a1c", p: "metal" },
  rubis: { name: "Rubis", bg: "#9b1b30", ink: "#fff1e8", p: "plain" },
  jade: { name: "Jade", bg: "#2f7d64", ink: "#f3efe2", p: "marble" },
  nuit: { name: "Nuit étoilée", bg: "#0d1a4a", ink: "#ffd75e", p: "stars" },
  galaxie: { name: "Galaxie", bg: "#1a0f3a", ink: "#f5e9ff", p: "nebula" },
  marbre: { name: "Marbre", bg: "#f2f1ee", ink: "#1f2a36", p: "marble" },
  bois: { name: "Bois", bg: "#8a5a33", ink: "#fbe9c8", p: "wood" },
  obsidienne: { name: "Obsidienne", bg: "#141216", ink: "#e0475a", p: "plain" },
  givre: { name: "Givre", bg: "#cfe6f2", ink: "#18425e", p: "frost" },
};
export let DES_DEFAUT: any;
export function styleDes(w: string) {
  const d = (PARTIE.regles.dice || {})[w];
  return d && d.bg ? d : DES_DEFAUT[w];
}
export const hexVersRgb = (h: any) => {
  const n = parseInt(String(h).slice(1), 16) || 0;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const luminosite = (h: any) => {
  const [r, g, b] = hexVersRgb(h);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
};
export const nuance = (h: any, k: number) => {
  const [r, g, b] = hexVersRgb(h).map((v) =>
    borner(Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)), 0, 255),
  );
  return `rgb(${r},${g},${b})`;
};
export function aleatoire(seed: number) {
  let s = seed * 9301 + 49297;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
export const MOTIFS: Record<
  string,
  {
    rough: number;
    metal?: number;
    glow?: boolean;
    draw?: (g: CanvasRenderingContext2D, st: StyleDes, R: () => number, z: number) => void;
  }
> = {
  plain: { rough: 0.42 },
  metal: {
    rough: 0.3,
    metal: 0.35,
    draw(g: CanvasRenderingContext2D, st: StyleDes, R: () => number, z: number) {
      const gr = g.createLinearGradient(0, 0, z, z);
      gr.addColorStop(0, nuance(st.bg, 0.35));
      gr.addColorStop(0.5, st.bg);
      gr.addColorStop(1, nuance(st.bg, -0.25));
      g.fillStyle = gr;
      g.fillRect(0, 0, z, z);
    },
  },
  stars: {
    rough: 0.55,
    glow: true,
    draw(g: CanvasRenderingContext2D, st: StyleDes, R: () => number, z: number) {
      const gr = g.createRadialGradient(z * 0.3, z * 0.25, z * 0.05, z * 0.5, z * 0.5, z * 0.8);
      gr.addColorStop(0, nuance(st.bg, 0.18));
      gr.addColorStop(1, nuance(st.bg, -0.35));
      g.fillStyle = gr;
      g.fillRect(0, 0, z, z);
      for (let i = 0; i < 70; i++) {
        const x = R() * z,
          y = R() * z,
          r = R() ** 3 * 3.4 + 0.8;
        g.globalAlpha = 0.45 + R() * 0.55;
        g.fillStyle = R() < 0.7 ? "#ffe27a" : "#ffffff";
        g.beginPath();
        g.arc(x, y, (r * z) / 256, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
      g.strokeStyle = "#fff3b0";
      g.lineWidth = (1.4 * z) / 256;
      g.shadowColor = "#ffd75e";
      g.shadowBlur = (8 * z) / 256;
      for (let i = 0; i < 4; i++) {
        const x = R() * z,
          y = R() * z,
          l = ((5 + R() * 7) * z) / 256;
        g.beginPath();
        g.moveTo(x - l, y);
        g.lineTo(x + l, y);
        g.moveTo(x, y - l);
        g.lineTo(x, y + l);
        g.stroke();
      }
      g.shadowBlur = 0;
    },
  },
  nebula: {
    rough: 0.5,
    glow: true,
    draw(g: CanvasRenderingContext2D, st: StyleDes, R: () => number, z: number) {
      for (let i = 0; i < 5; i++) {
        const x = R() * z,
          y = R() * z,
          r = z * (0.25 + R() * 0.35),
          c = ["255,80,200", "90,120,255", "140,60,255", "40,200,255"][i % 4];
        const gr = g.createRadialGradient(x, y, 0, x, y, r);
        gr.addColorStop(0, `rgba(${c},.45)`);
        gr.addColorStop(1, `rgba(${c},0)`);
        g.fillStyle = gr;
        g.fillRect(0, 0, z, z);
      }
      for (let i = 0; i < 80; i++) {
        g.globalAlpha = 0.3 + R() * 0.7;
        g.fillStyle = "#fff";
        g.beginPath();
        g.arc(R() * z, R() * z, ((R() ** 4 * 2 + 0.4) * z) / 256, 0, 7);
        g.fill();
      }
      g.globalAlpha = 1;
    },
  },
  marble: {
    rough: 0.2,
    draw(g: CanvasRenderingContext2D, st: StyleDes, R: () => number, z: number) {
      const dark = luminosite(st.bg) < 0.5;
      g.strokeStyle = dark ? "rgba(255,255,255,.22)" : "rgba(40,50,60,.22)";
      for (let i = 0; i < 7; i++) {
        g.lineWidth = ((0.6 + R() * 2.4) * z) / 256;
        g.beginPath();
        g.moveTo(-10, R() * z);
        g.bezierCurveTo(z * 0.3, R() * z, z * 0.7, R() * z, z + 10, R() * z);
        g.stroke();
      }
    },
  },
  wood: {
    rough: 0.6,
    draw(g: CanvasRenderingContext2D, st: StyleDes, R: () => number, z: number) {
      g.strokeStyle = "rgba(50,25,8,.28)";
      const ph = R() * 10;
      for (let y = -10; y < z + 10; y += (6 * z) / 256) {
        g.lineWidth = ((0.8 + R() * 2) * z) / 256;
        g.beginPath();
        for (let x = 0; x <= z; x += 8)
          g.lineTo(x, y + (Math.sin((x / z) * 5 + ph + y * 0.03) * 6 * z) / 256);
        g.stroke();
      }
    },
  },
  frost: {
    rough: 0.18,
    draw(g: CanvasRenderingContext2D, st: StyleDes, R: () => number, z: number) {
      g.strokeStyle = "rgba(255,255,255,.7)";
      for (let i = 0; i < 9; i++) {
        const x = R() * z,
          y = R() * z,
          l = ((8 + R() * 14) * z) / 256;
        g.lineWidth = z / 256;
        for (let k = 0; k < 3; k++) {
          const a = (k * Math.PI) / 3;
          g.beginPath();
          g.moveTo(x - Math.cos(a) * l, y - Math.sin(a) * l);
          g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
          g.stroke();
        }
      }
    },
  },
};
export function dessinerFace(txt: string, st: StyleDes, seed: number, z: number) {
  const c = document.createElement("canvas");
  c.width = c.height = z;
  const g = c.getContext("2d");
  g!.fillStyle = st.bg;
  g!.fillRect(0, 0, z, z);
  const P = MOTIFS[st.p!] || MOTIFS.plain;
  if (P.draw) P.draw(g!, st, aleatoire(seed || 1), z);
  if (txt) {
    g!.fillStyle = st.ink;
    g!.textAlign = "center";
    g!.textBaseline = "middle";
    g!.font = `700 ${((txt.length > 1 ? 78 : 96) * z) / 256}px Cinzel, Georgia, serif`;
    if (P.glow) {
      g!.shadowColor = st.ink;
      g!.shadowBlur = (14 * z) / 256;
    } else {
      g!.shadowColor = "rgba(0,0,0,.25)";
      g!.shadowBlur = (2 * z) / 256;
      g!.shadowOffsetY = z / 256;
    }
    g!.fillText(txt, z / 2, z * 0.47);
    g!.shadowBlur = 0;
    g!.shadowOffsetY = 0;
    if (txt === "6" || txt === "9") g!.fillRect(z * 0.39, z * 0.67, z * 0.22, z * 0.035);
  }
  return c;
}
export function appliquerStyleSvg(w: string, st: StyleDes) {
  const s = $(w === "tens" ? "dT" : "dU");
  s.querySelectorAll("polygon").forEach((p: SVGPolygonElement, i: any) =>
    p.setAttribute("fill", i ? nuance(st.bg, 0.12) : st.bg),
  );
  s.querySelector("text").setAttribute("fill", st.ink);
}
export let choisirCible: any;
export let couleurRaffinee: any;
export function majPastilles() {
  [
    ["tens", "chipT"],
    ["units", "chipU"],
  ].forEach(([w, id]) => {
    const st = styleDes(w);
    $(id).style.background = st.bg;
    $(id).style.borderColor = st.ink;
  });
}
export function reglerDes(w: string, st: any) {
  PARTIE.regles.dice = Object.assign({}, PARTIE.regles.dice, { [w]: st });
  sauvegarder();
  if (D3) D3.setStyle(w, st);
  appliquerStyleSvg(w, st);
  majPastilles();
}
export function afficherNuancier() {
  const cur = styleDes(choisirCible),
    sample = choisirCible === "tens" ? "70" : "7";
  $("swatches").innerHTML = Object.entries(PREREGLAGES)
    .map(
      ([k, p]) =>
        `<button class="swb" data-preset="${k}" aria-pressed="${cur.key === k}"><img alt="" src="${dessinerFace(sample, p, 3, 96).toDataURL()}"><span>${p.name}</span></button>`,
    )
    .join("");
  $("cBg").value = cur.bg;
  $("cInk").value = cur.ink;
}
export function ouvrirPalette(w: string) {
  if (choisirCible === w && !$("pal").hidden) {
    $("pal").hidden = true;
    choisirCible = null;
    return;
  }
  choisirCible = w;
  $("palTitle").textContent = w === "tens" ? "Couleur du dé des dizaines" : "Couleur du dé des unités";
  afficherNuancier();
  $("pal").hidden = false;
}

export function init_diceStyles() {
  DES_DEFAUT = { tens: { key: "ivoire", ...PREREGLAGES.ivoire }, units: { key: "or", ...PREREGLAGES.or } };
  choisirCible = null;
  couleurRaffinee = 0;
  selectionTous("[data-pick]").forEach((b) => (b.onclick = () => ouvrirPalette(b.dataset.pick)));
  $("palClose").onclick = () => {
    $("pal").hidden = true;
    choisirCible = null;
  };
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !$("pal").hidden) {
      $("pal").hidden = true;
      choisirCible = null;
    }
  });
  $("swatches").onclick = (e: Event) => {
    const b = (e.target as any).closest("[data-preset]");
    if (!b) return;
    const k = b.dataset.preset;
    reglerDes(choisirCible, { key: k, ...PREREGLAGES[k] });
    afficherNuancier();
  };
  [
    ["cBg", "bg"],
    ["cInk", "ink"],
  ].forEach(([id, f]) =>
    $(id).addEventListener("input", (e: Event) => {
      const v = (e.target as any).value;
      cancelAnimationFrame(couleurRaffinee);
      couleurRaffinee = requestAnimationFrame(() => {
        const cur = styleDes(choisirCible);
        reglerDes(choisirCible, { ...cur, key: "perso", name: "Personnalisé", [f]: v });
        selectionTous("#swatches [aria-pressed=true]").forEach((x) =>
          x.setAttribute("aria-pressed", "false"),
        );
      });
    }),
  );
  majPastilles();
  appliquerStyleSvg("tens", styleDes("tens"));
  appliquerStyleSvg("units", styleDes("units"));
}
