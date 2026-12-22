// Rechargement (arbalète, armes forgées) et compagnons (golem, familier).
import { describe, expect, test } from "vitest";
import {
  FAMILIER_DEFAUT,
  GOLEM_DEFAUT,
  chargeDe,
  compagnonEffectif,
  peutTirer,
  rechargerTout,
  rechargerUnTour,
  specRecharge,
  tirer,
} from "../src/regles";
import { ARMES } from "../src/data/catalogue";

describe("Rechargement", () => {
  test("l'arbalète se recharge en 1 tour", () => {
    expect(ARMES.find((a) => a.n === "Arbalète")!.recharge).toBe(1);
    expect(specRecharge(1)).toEqual({ tours: 1, capacite: 1 });
  });
  test("une arme sans recharge tire toujours", () => {
    const s = specRecharge(0);
    const e: any = {};
    tirer(e, s);
    expect(peutTirer(e, s)).toBe(true);
  });
  test("tirer, puis recharger un tour", () => {
    const s = specRecharge(1),
      e: any = {};
    expect(peutTirer(e, s)).toBe(true); // chargée au départ
    tirer(e, s);
    expect(peutTirer(e, s)).toBe(false);
    expect(rechargerUnTour(e, s)).toBe(true);
    expect(peutTirer(e, s)).toBe(true);
  });
  test("arme lourde : 2 tours", () => {
    const s = specRecharge(2),
      e: any = {};
    tirer(e, s);
    expect(rechargerUnTour(e, s)).toBe(false);
    expect(e.armement).toBe(1);
    expect(rechargerUnTour(e, s)).toBe(true);
    expect(chargeDe(e, s.capacite)).toBe(1);
  });
  test("double chambre : 2 tirs ; recharge rapide : un tour de moins", () => {
    const s = specRecharge(2, [
      { id: "a", nom: "Double chambre", cap: 1 },
      { id: "b", nom: "Recharge rapide", rech: -1 },
    ]);
    expect(s).toEqual({ tours: 1, capacite: 2 });
    const e: any = {};
    tirer(e, s);
    expect(peutTirer(e, s)).toBe(true);
    tirer(e, s);
    expect(peutTirer(e, s)).toBe(false);
  });
  test("après le combat, l'arme est rechargée", () => {
    const e: any = { charge: 0, armement: 1 };
    rechargerTout(e);
    expect(chargeDe(e, 1)).toBe(1);
  });
});

describe("Compagnons", () => {
  test("golem de départ faible, familier utile hors combat", () => {
    expect(GOLEM_DEFAUT).toMatchObject({ pv: 6, prot: 1, att: 40, deg: "1d3", combat: true });
    expect(FAMILIER_DEFAUT).toMatchObject({ comp: "Pister", score: 50, combat: false });
  });
  test("améliorations du golem", () => {
    const g = compagnonEffectif({
      ...GOLEM_DEFAUT,
      mods: [
        { id: "a", nom: "Blindage", prot: 1 },
        { id: "b", nom: "Renfort", pv: 3 },
        { id: "c", nom: "Poings d'acier", deg: 1 },
      ],
    });
    expect(g).toMatchObject({ prot: 2, pvMax: 9, deg: "1d3+1", att: 40 });
  });
  test("PV jamais au-dessus du maximum", () => {
    expect(compagnonEffectif({ ...GOLEM_DEFAUT, pv: 50 }).pv).toBe(6);
  });
});

import { estCompetenceArtisan } from "../src/regles";
describe("Atelier : compétence de métier", () => {
  test("métiers reconnus", () => {
    for (const n of [
      "Forge",
      "Mécanique runique",
      "Ingénierie",
      "Invention",
      "Armurier",
      "Horlogerie (montres)",
    ])
      expect(estCompetenceArtisan(n)).toBe(true);
  });
  test("compétences ordinaires refusées", () => {
    for (const n of ["Artisanat / Construire", "Combat à distance", "Pister", "Réforme agraire"])
      expect(estCompetenceArtisan(n)).toBe(false);
  });
});
