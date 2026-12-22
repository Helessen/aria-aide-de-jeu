// Cohérence des données du jeu (catalogue, bestiaire, professions, mages, kits).
import { describe, expect, test } from "vitest";
import { ARMES } from "../src/data/catalogue";
import { EXEMPLES_BESTIAIRE } from "../src/data/bestiaire";
import { PROFESSIONS } from "../src/data/creation";
import { KITS } from "../src/data/kits";
import { MAGES, mageDef } from "../src/data/magies";
import { mageFromProfession } from "../src/regles";

const DES = /^\d*d\d+([+-]\d+)?$/i;

describe("Bestiaire d'exemple", () => {
  test.each(EXEMPLES_BESTIAIRE.map((b) => [b.nom, b] as const))("%s : fiche jouable", (_, b: any) => {
    expect(b.pv).toBeGreaterThan(0);
    expect(b.att).toBeGreaterThanOrEqual(0);
    expect(b.att).toBeLessThanOrEqual(100);
    if (b.deg) expect(String(b.deg).replace(/\s/g, "")).toMatch(DES);
    if (b.taille != null) expect(b.taille).toBeGreaterThanOrEqual(1);
    if (b.taille != null) expect(b.taille).toBeLessThanOrEqual(4);
  });
  test("noms uniques", () => {
    const noms = EXEMPLES_BESTIAIRE.map((b) => b.nom);
    expect(new Set(noms).size).toBe(noms.length);
  });
  test("les humains ont 14 PV au maximum (PV = Endurance), sauf les boss (choix du MJ)", () => {
    for (const b of EXEMPLES_BESTIAIRE as any[])
      if (b.kind === "PNJ" && !b.boss) expect(b.pv, b.nom).toBeLessThanOrEqual(14);
  });
});

describe("Catalogue d'armes", () => {
  test("chaque arme a un nom unique", () => {
    const noms = ARMES.map((a) => a.n);
    expect(new Set(noms).size).toBe(noms.length);
  });
});

describe("Mages", () => {
  test("les identifiants utilisés par la création existent", () => {
    for (const id of ["etranger", "academie", "misericordieux", "varna", "kniga"])
      expect(mageDef(id), id).toBeTruthy();
  });
  test("chaque prétiré de mage renvoie un type de mage connu", () => {
    for (const p of PROFESSIONS) {
      const t = mageFromProfession(p.n);
      if (t)
        expect(
          MAGES.some((m) => m.id === t),
          p.n,
        ).toBe(true);
    }
  });
  test("Intelligence minimale du livre : Aria 14, Varna 16", () => {
    expect(mageDef("academie")!.intMin).toBe(14);
    expect(mageDef("varna")!.intMin).toBe(16);
  });
});

describe("Kits de départ", () => {
  test("chaque kit a un nom et au moins un objet", () => {
    for (const k of KITS as any[]) {
      expect(k.n || k.nom, JSON.stringify(k).slice(0, 40)).toBeTruthy();
      expect(k.items.length).toBeGreaterThan(0);
    }
  });
});

describe("Page (index.html)", () => {
  test("aucun identifiant en double (sinon un bouton ou un texte en écrase un autre)", async () => {
    const { readFileSync } = await import("node:fs");
    const html = readFileSync(new URL("../index.html", import.meta.url), "utf8");
    const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]);
    const doublons = ids.filter((id, i) => ids.indexOf(id) !== i);
    expect(doublons).toEqual([]);
  });
});
