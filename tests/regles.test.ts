// Tests des règles de combat, de déplacement et de magie (src/regles.ts).
import { describe, expect, test } from "vitest";
import {
  budgetCases,
  compareInitiative,
  coutDeplacement,
  ecartCases,
  etatPV,
  mageFromProfession,
  metresEnCases,
  optionsDefense,
  partiesMagiques,
  porteeEnMetres,
  puissance,
  retirerMagieDe,
} from "../src/regles";
import { mageDef } from "../src/data/magies";

describe("État de santé des adversaires (4 paliers)", () => {
  test("PV pleins : Indemne", () => expect(etatPV(10, 10)).toBe("Indemne"));
  test("une égratignure : Blessé", () => expect(etatPV(9, 10)).toBe("Blessé"));
  test("au-dessus du tiers : Blessé", () => expect(etatPV(4, 10)).toBe("Blessé"));
  test("au tiers ou moins : Grièvement blessé", () => {
    expect(etatPV(3, 10)).toBe("Grièvement blessé");
    expect(etatPV(1, 3)).toBe("Grièvement blessé");
  });
  test("0 PV ou moins : Hors de combat", () => {
    expect(etatPV(0, 10)).toBe("Hors de combat");
    expect(etatPV(-3, 10)).toBe("Hors de combat");
  });
  test("sans PV max : tiret", () => expect(etatPV(5, 0)).toBe("—"));
});

describe("Initiative", () => {
  const trier = (l: { v: number; refl: number; nom: string }[]) =>
    [...l].sort(compareInitiative).map((x) => x.nom);
  test("le plus petit jet agit en premier", () => {
    expect(
      trier([
        { v: 60, refl: 50, nom: "Ana" },
        { v: 12, refl: 50, nom: "Bo" },
        { v: 35, refl: 50, nom: "Cé" },
      ]),
    ).toEqual(["Bo", "Cé", "Ana"]);
  });
  test("égalité : meilleur % de Réflexes d'abord", () => {
    expect(
      trier([
        { v: 20, refl: 40, nom: "Ana" },
        { v: 20, refl: 65, nom: "Bo" },
      ]),
    ).toEqual(["Bo", "Ana"]);
  });
  test("égalité parfaite : ordre alphabétique, sans tenir compte des accents ni des majuscules", () => {
    expect(
      trier([
        { v: 20, refl: 50, nom: "élise" },
        { v: 20, refl: 50, nom: "Damien" },
        { v: 20, refl: 50, nom: "Fanny" },
      ]),
    ).toEqual(["Damien", "élise", "Fanny"]);
  });
});

describe("Distances sur le plateau", () => {
  test("cases voisines, diagonale comprise : au contact (1)", () => {
    expect(ecartCases({ x: 5, y: 5 }, 1, { x: 6, y: 5 }, 1)).toBe(1);
    expect(ecartCases({ x: 5, y: 5 }, 1, { x: 6, y: 6 }, 1)).toBe(1);
  });
  test("deux cases plus loin : 3", () => expect(ecartCases({ x: 0, y: 0 }, 1, { x: 3, y: 1 }, 1)).toBe(3));
  test("une grande créature (2 × 2) est au contact de toutes ses cases voisines", () => {
    // créature en (4,4)-(5,5) ; pion en (6,5) et en (3,3)
    expect(ecartCases({ x: 6, y: 5 }, 1, { x: 4, y: 4 }, 2)).toBe(1);
    expect(ecartCases({ x: 3, y: 3 }, 1, { x: 4, y: 4 }, 2)).toBe(1);
    expect(ecartCases({ x: 8, y: 4 }, 1, { x: 4, y: 4 }, 2)).toBe(3);
  });
  test("deux pions sur la même case : 0", () =>
    expect(ecartCases({ x: 2, y: 2 }, 1, { x: 2, y: 2 }, 1)).toBe(0));
  test("déplacement : une diagonale coûte deux cases", () => {
    expect(coutDeplacement({ x: 0, y: 0 }, { x: 1, y: 1 })).toBe(2);
    expect(coutDeplacement({ x: 0, y: 0 }, { x: 3, y: 0 })).toBe(3);
    expect(coutDeplacement({ x: 2, y: 5 }, { x: 0, y: 2 })).toBe(5);
  });
});

describe("Déplacements par round", () => {
  test("9 m = 6 cases ; sprint 12 cases si l'on n'a pas encore agi", () => {
    expect(budgetCases(9, 0, false)).toEqual({ norm: 6, max: 12, used: 0, reste: 12 });
  });
  test("après avoir agi : plus de sprint", () => expect(budgetCases(9, 0, true).reste).toBe(6));
  test("les cases déjà parcourues sont décomptées", () => expect(budgetCases(9, 4, true).reste).toBe(2));
  test("jamais de reste négatif", () => expect(budgetCases(9, 10, true).reste).toBe(0));
  test("vitesse du bestiaire : 6 m = 4 cases", () => expect(budgetCases(6, 0, true).norm).toBe(4));
  test("créature immobile : 0 case", () => expect(budgetCases(0, 0, false).max).toBe(0));
});

describe("Portées", () => {
  test("portée fixe en mètres", () => expect(porteeEnMetres("30 m")).toBe(30));
  test("« Force x 3 m » = FOR × 3", () => expect(porteeEnMetres("Force x 3 m", 12)).toBe(36));
  test("Force inconnue : 10 par défaut", () => expect(porteeEnMetres("Force x 2 m", 0)).toBe(20));
  test("portée absente : illimitée", () => expect(porteeEnMetres("")).toBe(Infinity));
  test("mètres → cases (1 case = 1,5 m)", () => {
    expect(metresEnCases(30)).toBe(20);
    expect(metresEnCases(20)).toBe(13);
    expect(metresEnCases(1)).toBe(1); // au moins le contact
    expect(metresEnCases(Infinity)).toBe(Infinity);
  });
});

describe("Je pare ou je pars ?", () => {
  const base = {
    distance: false,
    bouclier: false,
    dejaPare: false,
    dejaAttaque: false,
    tailleAttaquant: 1,
    tailleCible: 1,
    parade: 55,
    esquive: 40,
  };
  test("au corps à corps : parade et esquive possibles", () => {
    const o = optionsDefense(base);
    expect(o.par.ok).toBe(true);
    expect(o.esq.ok).toBe(true);
    expect(o.esq.score).toBe(40);
  });
  test("une seule parade par round", () => {
    const o = optionsDefense({ ...base, dejaPare: true });
    expect(o.par.ok).toBe(false);
    expect(o.par.why).toMatch(/déjà/);
  });
  test("pas de parade contre un adversaire plus grand", () => {
    expect(optionsDefense({ ...base, tailleAttaquant: 2 }).par.ok).toBe(false);
    expect(optionsDefense({ ...base, tailleAttaquant: 1, tailleCible: 2 }).par.ok).toBe(true);
  });
  test("un projectile ne se pare qu'au bouclier", () => {
    expect(optionsDefense({ ...base, distance: true }).par.ok).toBe(false);
    expect(optionsDefense({ ...base, distance: true, bouclier: true }).par.ok).toBe(true);
  });
  test("esquive à −20 % contre une attaque à distance", () => {
    expect(optionsDefense({ ...base, distance: true }).esq.score).toBe(20);
    expect(optionsDefense({ ...base, distance: true, esquive: 15 }).esq.ok).toBe(false);
  });
  test("pas d'esquive si l'on a déjà attaqué ce round", () => {
    expect(optionsDefense({ ...base, dejaAttaque: true }).esq.ok).toBe(false);
  });
});

describe("Puissance des cartes de magie", () => {
  test.each([
    [2, "Infime"],
    [3, "Faible"],
    [6, "Faible"],
    [7, "Moyenne"],
    [8, "Moyenne"],
    [9, "Forte"],
    [10, "Forte"],
    [11, "Grande"],
    [12, "Majeure"],
    [13, "Majeure"],
    [14, "Cataclysmique"],
    [15, "Joker"],
  ])("valeur %i : %s", (v, n) => expect(puissance(v).n).toBe(n));
});

describe("Mage = profession", () => {
  test.each([
    ["Alchimiste", "kniga"],
    ["Mage de Varna (Flamme)", "varna"],
    ["Apprentie miséricordieuse", "misericordieux"],
    ["Mage figuratif", "academie"],
    ["Créatrice d'automates", ""],
    ["Marchand", ""],
  ])("%s → « %s »", (n, t) => expect(mageFromProfession(n)).toBe(t));
});

describe("Retirer la magie", () => {
  const alchimiste = () => ({
    nom: "Missy",
    specs: [
      { nom: "Débrouillardise" },
      { nom: "Identifier une substance" },
      { nom: "Créer une potion" },
      { nom: "Potion : Feu ardent", potion: { effet: "feu" } },
      { nom: "Runes de Kniga" },
    ],
    comps: [{ nom: "Lire / Écrire", min: 80 }, { nom: "Escalader" }],
    magie: { type: "kniga", actif: false, pioche: [], main: [], def: [] },
  });
  test("retire les compétences, potions et runes de Kniga, garde le reste", () => {
    const p = alchimiste();
    const retirees = retirerMagieDe(p, mageDef("kniga"));
    expect(retirees.map((c) => c.nom)).toEqual([
      "Identifier une substance",
      "Créer une potion",
      "Potion : Feu ardent",
      "Runes de Kniga",
    ]);
    expect(p.specs.map((c) => c.nom)).toEqual(["Débrouillardise"]);
    expect(p.magie.type).toBe("");
  });
  test("retire les sorts d'un mage de Varna", () => {
    const p = {
      specs: [{ nom: "Flamme", sort: true }, { nom: "Pêche" }],
      comps: [],
      magie: { type: "varna" },
    };
    retirerMagieDe(p, mageDef("varna"));
    expect(p.specs.map((c) => c.nom)).toEqual(["Pêche"]);
  });
  test("mage d'académie : le plancher de Lire / Écrire est levé, le paquet est vidé", () => {
    const p = {
      specs: [{ nom: "Modélisation" }],
      comps: [{ nom: "Lire / Écrire", min: 80 }],
      magie: { type: "academie", actif: true, pioche: ["C2", "P5"], main: ["T9"], def: [], tiree: "K3" },
    };
    retirerMagieDe(p, mageDef("academie"));
    expect(p.specs).toEqual([]);
    expect((p.comps[0] as any).min).toBeUndefined();
    expect(p.magie).toMatchObject({ actif: false, pioche: [], main: [] });
    expect((p.magie as any).tiree).toBeUndefined();
  });
  test("la liste montrée avant confirmation ne modifie pas la fiche", () => {
    const p = alchimiste();
    expect(partiesMagiques(p, mageDef("kniga"))).toHaveLength(4);
    expect(p.specs).toHaveLength(5);
  });
});
