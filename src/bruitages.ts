// Bruitages de combat synthétisés (Web Audio, aucun fichier) : chaque écran les joue tout seul
// en lisant les nouvelles lignes du journal de combat. Préférence locale : son coupé / bruitages.
let ctx: AudioContext | null = null;
const PREF = "aria-son";
const preference = () => {
  try {
    return Object.assign(
      { vol: 0.6, mute: false, bruitages: true },
      JSON.parse(localStorage.getItem(PREF) || "{}"),
    );
  } catch {
    return { vol: 0.6, mute: false, bruitages: true };
  }
};
export const bruitagesOn = () => {
  const p = preference();
  return !p.mute && p.bruitages !== false;
};
export function reglerBruitages(on: boolean) {
  const p = preference();
  p.bruitages = on;
  try {
    localStorage.setItem(PREF, JSON.stringify(p));
  } catch {}
}
function contexteAudio() {
  if (!ctx) {
    const C = (window as any).AudioContext || (window as any).webkitAudioContext;
    if (!C) return null;
    ctx = new C();
  }
  if (ctx!.state === "suspended") ctx!.resume().catch(() => {});
  return ctx;
}
// le navigateur n'autorise le son qu'après un premier clic sur la page
if (typeof window !== "undefined") addEventListener("pointerdown", () => contexteAudio(), { once: true });

function sortieTexte(c: AudioContext, t: number, gain: number) {
  const g = c.createGain();
  g.gain.setValueAtTime(gain * preference().vol, t);
  g.connect(c.destination);
  return g;
}
function bruit(c: AudioContext, dur: number) {
  const b = c.createBuffer(1, Math.ceil(c.sampleRate * dur), c.sampleRate);
  const d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const s = c.createBufferSource();
  s.buffer = b;
  return s;
}
function ton(
  c: AudioContext,
  t: number,
  f: number,
  dur: number,
  g: number,
  type: OscillatorType = "sine",
  f2?: number,
) {
  const o = c.createOscillator(),
    e = sortieTexte(c, t, 0);
  o.type = type;
  o.frequency.setValueAtTime(f, t);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  e.gain.setValueAtTime(0.0001, t);
  e.gain.exponentialRampToValueAtTime(g * preference().vol, t + 0.01);
  e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(e);
  o.start(t);
  o.stop(t + dur + 0.05);
}
function souffle(c: AudioContext, t: number, dur: number, f1: number, f2: number, g: number) {
  const n = bruit(c, dur),
    bp = c.createBiquadFilter(),
    e = sortieTexte(c, t, 0);
  bp.type = "bandpass";
  bp.Q.value = 1.2;
  bp.frequency.setValueAtTime(f1, t);
  bp.frequency.exponentialRampToValueAtTime(f2, t + dur);
  e.gain.setValueAtTime(0.0001, t);
  e.gain.exponentialRampToValueAtTime(g * preference().vol, t + dur * 0.3);
  e.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  n.connect(bp).connect(e);
  n.start(t);
  n.stop(t + dur);
}
const SONS: Record<string, (c: AudioContext, t: number) => void> = {
  coup(c, t) {
    ton(c, t, 140, 0.25, 0.9, "sine", 50);
    souffle(c, t, 0.12, 900, 300, 0.6);
  },
  parade(c, t) {
    [880, 1320, 2093, 2637].forEach((f, i) => ton(c, t, f, 0.6 - i * 0.1, 0.25, "triangle"));
    souffle(c, t, 0.05, 4000, 3000, 0.4);
  },
  esquive(c, t) {
    souffle(c, t, 0.35, 400, 2400, 0.5);
  },
  rate(c, t) {
    souffle(c, t, 0.3, 1800, 500, 0.35);
  },
  sort(c, t) {
    [660, 880, 1320, 1760].forEach((f, i) => ton(c, t + i * 0.07, f, 0.5, 0.18, "sine"));
    souffle(c, t, 0.6, 3000, 6000, 0.12);
  },
  soin(c, t) {
    [523, 659, 784].forEach((f, i) => ton(c, t + i * 0.12, f, 0.6, 0.2, "sine"));
  },
  chute(c, t) {
    ton(c, t, 220, 0.9, 0.5, "sawtooth", 55);
    ton(c, t + 0.05, 110, 0.9, 0.4, "sine", 40);
  },
  victoire(c, t) {
    [523, 659, 784, 1047].forEach((f, i) => ton(c, t + i * 0.16, f, i === 3 ? 1.2 : 0.3, 0.3, "triangle"));
  },
  defaite(c, t) {
    [392, 349, 311, 262].forEach((f, i) => ton(c, t + i * 0.3, f, 0.6, 0.25, "sine"));
  },
};
export function jouer(k: string, delai = 0) {
  if (!bruitagesOn() || !SONS[k]) return;
  const c = contexteAudio();
  if (!c) return;
  SONS[k](c, c.currentTime + 0.02 + delai);
}
/** Choisit le bruitage d'une ligne du journal de combat. */
function sonDe(l: string) {
  if (/VICTOIRE/.test(l)) return "victoire";
  if (/DÉFAITE/.test(l)) return "defaite";
  if (/hors de combat|meurt|est mort|tombe/i.test(l)) return "chute";
  if (/\bpare\b/.test(l) && !/rate sa parade/.test(l)) return "parade";
  if (/esquive l'attaque/.test(l)) return "esquive";
  if (/soigne|récupère/.test(l)) return "soin";
  if (/✨|protège|lance .*sort|sort|magie/i.test(l)) return "sort";
  if (/ touche /.test(l)) return "coup";
  if (/rate |manque|prend la fuite|passe son tour/.test(l)) return /passe son tour/.test(l) ? "" : "rate";
  return "";
}
let vu = "";
let premier = true;
/** Appelé à chaque affichage du combat : joue les lignes nouvelles depuis le dernier passage. */
export function bruitagesCombat(log: string[]) {
  const sig = log[0] || "";
  if (premier) {
    premier = false; // pas de cacophonie à l'ouverture de la page
    vu = sig;
    return;
  }
  if (sig === vu) return;
  const i = log.indexOf(vu);
  const neuves = (i < 0 ? log.slice(0, 2) : log.slice(0, i)).slice(0, 3).reverse();
  vu = sig;
  let d = 0;
  neuves.forEach((l) => {
    const k = sonDe(l);
    if (k) {
      jouer(k, d);
      d += 0.35;
    }
  });
}
