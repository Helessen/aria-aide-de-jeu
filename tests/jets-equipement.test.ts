// Tests des jets (critiques, progression), des dés de dégâts, de la protection et des scores de compétence.
import { describe, expect, test } from "vitest";
import {
  DEGATS_LANCER,
  bouclierActif,
  cartesRestantes,
  degatsSubis,
  gainProgression,
  jugerJet,
  lancerDes,
  lireDes,
  malusMagie,
  modificateurArmure,
  porteeLancerArme,
  porteeObjetLance,
  protectionTotale,
  scoreDeBase,
} from "../src/regles";
import { COMPETENCES_DEFAUT } from "../src/data/competences";
import { ARMES, PROTECTIONS } from "../src/data/catalogue";

describe("Jets de d100 et critiques", () => {
  test.each([
    [1, 50, "Réussite critique"],
    [5, 50, "Réussite critique"],
    [6, 50, "Réussite"],
    [50, 50, "Réussite"],
    [51, 50, "Échec"],
    [95, 99, "Réussite"],
    [96, 99, "Échec critique"],
    [100, 99, "Échec critique"],
  ])("dé %i sous %i : %s", (total, seuil, label) => expect(jugerJet(total, seuil).label).toBe(label));
  test("un succès critique réussit même sous un score très bas", () => {
    expect(jugerJet(3, 1).cls).toBe("ok");
  });
  test("un échec critique échoue même avec 100 %", () => expect(jugerJet(98, 100).cls).toBe("ko"));
  test("sans seuil : jet libre", () => expect(jugerJet(42, null).label).toBe("Jet libre"));
  test("seuils de critique réglables (Outils MJ)", () => {
    expect(jugerJet(8, 50, 10, 91).crit).toBe("succes");
    expect(jugerJet(92, 50, 10, 91).crit).toBe("echec");
  });
});

describe("Progression sur un critique", () => {
  test("succès critique : +5 %", () => expect(gainProgression("succes", { nom: "Voler" } as any)).toBe(5));
  test("échec critique : +1 %", () => expect(gainProgression("echec", {})).toBe(1));
  test("jet normal : rien", () => expect(gainProgression("", {})).toBe(0));
  test("ni pour une capacité sans jet, ni pour une recette de potion", () => {
    expect(gainProgression("succes", { capa: true })).toBe(0);
    expect(gainProgression("succes", { potion: { effet: "x" } })).toBe(0);
  });
});

describe("Dés de dégâts", () => {
  test("lecture : 2d6+1, d4, 1d10-2, espaces tolérés", () => {
    expect(lireDes("2d6+1")).toEqual({ n: 2, faces: 6, bonus: 1 });
    expect(lireDes("d4")).toEqual({ n: 1, faces: 4, bonus: 0 });
    expect(lireDes(" 1d10 - 2 ")).toEqual({ n: 1, faces: 10, bonus: -2 });
    expect(lireDes("2D8")).toEqual({ n: 2, faces: 8, bonus: 0 });
  });
  test("illisible : null", () => {
    expect(lireDes("beaucoup")).toBeNull();
    expect(lireDes("")).toBeNull();
    expect(lancerDes("3x")).toBeNull();
  });
  test("au plus 50 dés", () => expect(lireDes("999d6")!.n).toBe(50));
  test("minimum et maximum d'un jet", () => {
    expect(lancerDes("2d6+1", () => 0)!.total).toBe(3);
    expect(lancerDes("2d6+1", () => 0.9999)!.total).toBe(13);
  });
  test("chaque dé reste entre 1 et le nombre de faces", () => {
    for (let i = 0; i < 200; i++) {
      const r = lancerDes("3d6")!;
      expect(r.dice.every((d) => d >= 1 && d <= 6)).toBe(true);
    }
  });
  test("toutes les armes du catalogue ont des dégâts lisibles", () => {
    for (const a of ARMES as any[]) if (a.d) expect(lireDes(a.d), a.n).not.toBeNull();
  });
});

describe("Protection", () => {
  test("le bouclier protège avec une arme à une main (ou sans arme)", () => {
    expect(bouclierActif(true, 1)).toBe(true);
    expect(bouclierActif(true, null)).toBe(true);
  });
  test("pas de bouclier avec une arme à deux mains", () => expect(bouclierActif(true, 2)).toBe(false));
  test("pas de bouclier s'il n'est pas en arme secondaire", () =>
    expect(bouclierActif(false, 1)).toBe(false));
  test("armure + bouclier (+1) + bonus", () => {
    expect(protectionTotale(3, true, 2)).toBe(6);
    expect(protectionTotale(0, false)).toBe(0);
  });
  test("protections du catalogue : de 1 à 8", () => {
    for (const p of PROTECTIONS as any[]) {
      expect(p.p, p.n).toBeGreaterThanOrEqual(1);
      expect(p.p, p.n).toBeLessThanOrEqual(8);
    }
  });
});

describe("Dégâts subis", () => {
  test("la protection est retirée", () => expect(degatsSubis(7, 3)).toBe(4));
  test("jamais de dégâts négatifs", () => expect(degatsSubis(2, 5)).toBe(0));
  test("sans protection (case décochée)", () => expect(degatsSubis(7, 3, false)).toBe(7));
  test("succès critique : le second jet ignore l'armure", () => expect(degatsSubis(5, 4, true, 6)).toBe(7));
});

describe("Scores de compétence", () => {
  const carac = { FOR: 12, DEX: 14, END: 10, INT: 9, CHA: 13 };
  test("moyenne × 5 (arrondi inférieur)", () => {
    // Combat rapproché FOR/DEX : (12 + 14) / 2 × 5 = 65
    expect(scoreDeBase({ c1: "FOR", c2: "DEX" }, carac)).toBe(65);
    // DEX/INT : 11,5 × 5 = 57,5 → 57
    expect(scoreDeBase({ c1: "DEX", c2: "INT" }, carac)).toBe(57);
  });
  test("variante somme × 2", () =>
    expect(scoreDeBase({ c1: "FOR", c2: "DEX" }, carac, { calc: "som" })).toBe(52));
  test("une seule caractéristique : × multiplicateur", () => {
    expect(scoreDeBase({ c1: "CHA" }, carac)).toBe(65);
    expect(scoreDeBase({ c2: "INT" }, carac, { mult: 4 })).toBe(36);
  });
  test("score fixe de profession", () =>
    expect(scoreDeBase({ fixe: 40, c1: "FOR", c2: "DEX" }, carac)).toBe(40));
  test("plancher de mage : remplace le calcul s'il est supérieur", () => {
    expect(scoreDeBase({ c1: "INT", c2: "CHA", min: 80 }, carac)).toBe(80);
    expect(scoreDeBase({ c1: "FOR", c2: "DEX", min: 30 }, carac)).toBe(65);
  });
  test("sans caractéristique : 0", () => expect(scoreDeBase({}, carac)).toBe(0));
});

describe("Armure de plaques", () => {
  test("−10 % aux deux compétences de combat", () => {
    expect(modificateurArmure("Combat rapproché", "Armure de plaques")).toBe(-10);
    expect(modificateurArmure("Combat à distance", "armure de plaques")).toBe(-10);
  });
  test("Esquiver impossible", () =>
    expect(modificateurArmure("Esquiver", "Armure de plaques")).toBe("impossible"));
  test("aucun effet sur les autres compétences ni avec une autre armure", () => {
    expect(modificateurArmure("Discrétion", "Armure de plaques")).toBe(0);
    expect(modificateurArmure("Esquiver", "Cuir")).toBe(0);
  });
  test("l'armure de plaques existe bien dans le catalogue", () => {
    expect((PROTECTIONS as any[]).some((p) => p.n === "Armure de plaques")).toBe(true);
  });
});

describe("Folie de la fin (magie d'Aria)", () => {
  const m = (pioche: number, main = 0, extra = {}) => ({
    actif: true,
    pioche: Array(pioche).fill("C2"),
    main: Array(main).fill("P3"),
    ...extra,
  });
  test("cartes restantes = paquet + main + carte tirée", () => {
    expect(cartesRestantes(m(10, 2, { tiree: "K5" }))).toBe(13);
    expect(cartesRestantes(null)).toBe(0);
  });
  test("plus qu'une carte : −20", () => {
    expect(malusMagie(m(1))).toBe(-20);
    expect(malusMagie(m(0, 1))).toBe(-20);
  });
  test("pas de malus avec plusieurs cartes, sans magie, ou une fois fou", () => {
    expect(malusMagie(m(2))).toBe(0);
    expect(malusMagie({ ...m(1), actif: false })).toBe(0);
    expect(malusMagie({ ...m(1), folie: true })).toBe(0);
  });
});

describe("Les 20 compétences officielles", () => {
  test("il y en a exactement 20, sans doublon", () => {
    expect(COMPETENCES_DEFAUT).toHaveLength(20);
    expect(new Set(COMPETENCES_DEFAUT.map((c) => c[0])).size).toBe(20);
  });
  test("chacune est liée à deux caractéristiques valides et différentes", () => {
    for (const [nom, c1, c2] of COMPETENCES_DEFAUT) {
      expect(["FOR", "DEX", "END", "INT", "CHA"], nom).toContain(c1);
      expect(["FOR", "DEX", "END", "INT", "CHA"], nom).toContain(c2);
      expect(c1, nom).not.toBe(c2);
    }
  });
  test("les compétences utilisées par le code existent", () => {
    const noms = COMPETENCES_DEFAUT.map((c) => c[0]);
    for (const n of [
      "Combat rapproché",
      "Combat à distance",
      "Esquiver",
      "Réflexes",
      "Soigner",
      "Lire / Écrire",
    ])
      expect(noms).toContain(n);
  });
});

describe("Armes et objets lancés", () => {
  const arme = (n: string) => (ARMES as any[]).find((a) => a.n === n);
  test("harpon, lance, hachette, poignard : se lancent à la portée du catalogue", () => {
    expect(porteeLancerArme(arme("Harpon"))).toBe(20);
    expect(porteeLancerArme(arme("Lance"))).toBe(20);
    expect(porteeLancerArme(arme("Hachette"))).toBe(5);
    expect(porteeLancerArme(arme("Poignard"))).toBe(5);
  });
  test("le fouet ne se lance pas (sa portée est son allonge)", () =>
    expect(porteeLancerArme(arme("Fouet"))).toBeNull());
  test("une arme à distance ne se « lance » pas", () => {
    const arc = (ARMES as any[]).find((a) => a.type === "distance");
    expect(porteeLancerArme(arc)).toBeNull();
  });
  test("une arme sans portée ne se lance pas", () =>
    expect(porteeLancerArme({ n: "Épée", type: "mêlée" })).toBeNull());
  test("objet lancé : portée Force × 2 m (10 par défaut)", () => {
    expect(porteeObjetLance(13)).toBe(26);
    expect(porteeObjetLance(0)).toBe(20);
  });
  test("dégâts selon la taille, lisibles par le lanceur de dés", () => {
    for (const k of ["petit", "moyen", "gros"] as const) expect(lireDes(DEGATS_LANCER[k])).not.toBeNull();
    expect(DEGATS_LANCER).toMatchObject({ petit: "1d3", moyen: "1d4", gros: "1d6", effet: "0" });
  });
});
