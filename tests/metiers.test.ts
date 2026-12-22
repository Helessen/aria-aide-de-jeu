// Catégories de métier génériques (src/data/metiers.ts) : une seule table pour toutes les professions.
import { describe, expect, test } from "vitest";
import { METIERS } from "../src/data/metiers";
import { aCompetenceDe, categoriesDe, categoriesPourProfession, estCompetenceDe } from "../src/regles";

const ids = (l: { id: string }[]) => l.map((m) => m.id);

describe("Données des métiers", () => {
  test("identifiants uniques, au moins une compétence, caractéristiques valides", () => {
    expect(new Set(ids(METIERS)).size).toBe(METIERS.length);
    for (const m of METIERS) {
      expect(m.competences.length).toBeGreaterThan(0);
      for (const c of m.competences) {
        expect(["FOR", "DEX", "END", "INT", "CHA"]).toContain(c.c1);
        expect(["FOR", "DEX", "END", "INT", "CHA"]).toContain(c.c2);
        expect(estCompetenceDe(c.n, m.id)).toBe(true); // une compétence proposée est bien reconnue
      }
    }
  });
});

describe("Reconnaître une compétence", () => {
  test("par catégorie", () => {
    expect(estCompetenceDe("Chirurgie de campagne", "medecine")).toBe(true);
    expect(estCompetenceDe("Navigation", "navigation")).toBe(true);
    expect(estCompetenceDe("Forge naine", "artisan")).toBe(true);
    expect(estCompetenceDe("Forge naine", "medecine")).toBe(false);
  });
  test("catégories d'une compétence", () =>
    expect(ids(categoriesDe("Mécanique runique"))).toEqual(["artisan"]));
  test("le personnage a-t-il le métier ?", () => {
    const p = {
      specs: [
        { nom: "Forge", c1: "FOR", c2: "DEX" },
        { nom: "Chanceuse", capa: true },
      ],
    };
    expect(aCompetenceDe(p, "artisan")).toBe(true);
    expect(aCompetenceDe(p, "medecine")).toBe(false);
    // une capacité sans jet ne compte pas
    expect(aCompetenceDe({ specs: [{ nom: "Forge", capa: true }] }, "artisan")).toBe(false);
  });
});

describe("Suggestions selon la profession", () => {
  test("prétirés et idées du livre", () => {
    expect(ids(categoriesPourProfession("Forgeron"))).toEqual(["artisan"]);
    expect(ids(categoriesPourProfession("Créatrice d'automates"))).toEqual(["artisan"]);
    expect(ids(categoriesPourProfession("Flibustière"))).toEqual(["navigation"]);
    expect(ids(categoriesPourProfession("Médecin"))).toEqual(["medecine"]);
    expect(ids(categoriesPourProfession("Voleuse botaniste"))).toEqual(["medecine"]);
    expect(ids(categoriesPourProfession("Soldat"))).toEqual([]);
  });
});
