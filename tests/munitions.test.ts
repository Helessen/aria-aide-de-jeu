// Munitions : reconnaissance des lignes d'inventaire (flèches, carreaux, lots du catalogue).
import { describe, expect, test } from "vitest";
import { cleMunition, tailleLot } from "../src/munitions";

describe("cleMunition", () => {
  test("toutes les écritures des flèches donnent la même clé", () => {
    for (const n of ["Flèches", "flèche", "fleches 15", "Flèches (20)", "Flèches (lot de 20)", "FLECHES"])
      expect(cleMunition(n)).toBe("fleche");
  });
  test("carreaux, avec ou sans « d'arbalète »", () => {
    for (const n of ["Carreaux", "carreau", "Carreaux d'arbalète (20)", "carreaux 8"])
      expect(cleMunition(n)).toBe("carreau");
  });
  test("une flèche n'est pas un carreau, et une munition libre garde son nom", () => {
    expect(cleMunition("Flèches")).not.toBe(cleMunition("Carreaux"));
    expect(cleMunition("Billes de fronde 10")).toBe("billes de fronde");
  });
});

describe("tailleLot", () => {
  test("lots du catalogue", () => {
    expect(tailleLot("Flèches (20)")).toBe(20);
    expect(tailleLot("Carreaux d'arbalète (lot de 20)")).toBe(20);
    expect(tailleLot("Flèches")).toBe(0);
  });
});
