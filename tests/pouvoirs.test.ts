// Tests de la création libre : pouvoirs (utilisations par jour, protection passive, pouvoirs utilisables).
import { describe, expect, test } from "vitest";
import { pouvoirUtilisable, protectionPassive, usagesRestants } from "../src/regles";

describe("Utilisations des pouvoirs", () => {
  test("illimité sans nombre", () => {
    expect(usagesRestants({ effet: "offensif" })).toBe(Infinity);
    expect(usagesRestants({ effet: "offensif", usages: null })).toBe(Infinity);
  });
  test("restantes = par jour − utilisées", () =>
    expect(usagesRestants({ effet: "soin", usages: 2, utilises: 1 })).toBe(1));
  test("jamais négatif", () => expect(usagesRestants({ effet: "soin", usages: 1, utilises: 3 })).toBe(0));
});

describe("Protection passive", () => {
  test("seuls les passifs comptent", () =>
    expect(
      protectionPassive([
        { effet: "passif", d: "2" },
        { effet: "protection", d: "3" },
        { effet: "passif", d: "1" },
      ]),
    ).toBe(3));
  test("sans pouvoir : 0", () => expect(protectionPassive(undefined)).toBe(0));
  test("bonus illisible : 0", () => expect(protectionPassive([{ effet: "passif", d: "beaucoup" }])).toBe(0));
});

describe("Pouvoirs utilisables en combat", () => {
  test("pistolet laser", () => expect(pouvoirUtilisable({ effet: "offensif", d: "1d8" })).toBe(true));
  test("passif : pas une action", () => expect(pouvoirUtilisable({ effet: "passif", d: "2" })).toBe(false));
  test("épuisé aujourd'hui", () =>
    expect(pouvoirUtilisable({ effet: "offensif", d: "1d8", usages: 1, utilises: 1 })).toBe(false));
  test("dégâts illisibles", () => expect(pouvoirUtilisable({ effet: "offensif", d: "fort" })).toBe(false));
  test("effet décrit, sans dés", () => expect(pouvoirUtilisable({ effet: "effet" })).toBe(true));
  test("protection fixe", () => expect(pouvoirUtilisable({ effet: "protection", d: "2" })).toBe(true));
});
