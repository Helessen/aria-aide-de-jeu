// Tests de l'atelier : armes nommées, modificateurs (affûtage, améliorations), chance de l'inventeur.
import { describe, expect, test } from "vitest";
import {
  CHANCE_DEPART,
  MALUS_NUIT_BLANCHE,
  ajouterDegats,
  chanceSuivante,
  effetsArme,
  lireDes,
  protectionPercee,
  texteMod,
  modificateursActifs,
} from "../src/regles";
import { AFFUTAGE, AMELIORATIONS } from "../src/data/atelier";

describe("Dégâts avec un bonus", () => {
  test("1d4 + 2 → 1d4+2", () => expect(ajouterDegats("1d4", 2)).toBe("1d4+2"));
  test("le bonus s'ajoute à celui de l'arme", () => expect(ajouterDegats("1d6+1", 1)).toBe("1d6+2"));
  test("un bonus qui s'annule disparaît", () => expect(ajouterDegats("1d6+1", -1)).toBe("1d6"));
  test("malus", () => expect(ajouterDegats("2d6", -1)).toBe("2d6-1"));
  test("sans bonus : inchangé", () => expect(ajouterDegats("1d8", 0)).toBe("1d8"));
  test("le résultat se lance toujours", () => expect(lireDes(ajouterDegats("1d4", 3))).not.toBeNull());
});

describe("Effets des modificateurs", () => {
  test("cumul des améliorations", () => {
    const e = effetsArme([
      { id: "a", nom: "Pression renforcée", deg: 2 },
      { id: "b", nom: "Munitions pénétrantes", perce: 1 },
      { id: "c", nom: "Canon rayé", att: 10, txt: "portée +15 m" },
      { id: "d", nom: "Affûtée", deg: 1, combats: 1 },
    ]);
    expect(e).toEqual({ deg: 3, att: 10, perce: 1, rech: 0, cap: 0, prot: 0, pv: 0, txt: ["portée +15 m"] });
  });
  test("sans modificateur", () =>
    expect(effetsArme(undefined)).toEqual({
      deg: 0,
      att: 0,
      perce: 0,
      rech: 0,
      cap: 0,
      prot: 0,
      pv: 0,
      txt: [],
    }));
  test("résumé lisible", () => {
    expect(texteMod({ id: "x", nom: "Affûtée", deg: 1, combats: 1 })).toBe("+1 dégâts, prochain combat");
    expect(texteMod({ id: "x", nom: "P", perce: 1 })).toBe("ignore 1 pt d'armure");
  });
});

describe("Fin de combat", () => {
  test("l'affûtage disparaît, les améliorations restent", () => {
    const l = modificateursActifs([
      { id: "a", nom: "Pression renforcée", deg: 2 },
      { id: "b", nom: "Affûtée", deg: 1, combats: 1 },
      { id: "c", nom: "Huile", deg: 1, combats: 3 },
    ]);
    expect(l.map((m) => m.nom)).toEqual(["Pression renforcée", "Huile"]);
    expect(l[1].combats).toBe(2);
  });
  test("le preset d'affûtage dure un combat", () => expect(AFFUTAGE.combats).toBe(1));
});

describe("Règle de l'inventeur", () => {
  test("20 % au départ", () => expect(CHANCE_DEPART).toBe(20));
  test("+10 % à chaque échec", () => {
    expect(chanceSuivante(20, false)).toBe(30);
    expect(chanceSuivante(90, false)).toBe(100);
    expect(chanceSuivante(100, false)).toBe(100);
  });
  test("retour à 20 % après une réussite", () => expect(chanceSuivante(60, true)).toBe(20));
  test("nuit blanche : −10 %", () => expect(MALUS_NUIT_BLANCHE).toBe(-10));
  test("pression renforcée : +2 dégâts", () =>
    expect(AMELIORATIONS.find((a) => a.nom === "Pression renforcée")!.deg).toBe(2));
});

describe("Arme perçante", () => {
  test("ignore 1 pt d'armure", () => expect(protectionPercee(4, 1)).toBe(3));
  test("jamais sous 0", () => expect(protectionPercee(1, 3)).toBe(0));
  test("sans perce : protection entière", () => expect(protectionPercee(6)).toBe(6));
});
