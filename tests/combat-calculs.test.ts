// Tests des calculs purs du combat (src/combat/calculs.ts).
import { describe, expect, test } from "vitest";
import { degatsSubis, estCiblePossible, estSonTour } from "../src/combat/calculs";

const pj = { id: "a", ally: true, pv: 20, pvMax: 20 };
const loup = { id: "b", ally: false, pv: 10, pvMax: 10 };

describe("estCiblePossible", () => {
  test("on attaque un adversaire, pas un allié ni soi-même", () => {
    expect(estCiblePossible(pj, loup, false)).toBe(true);
    expect(estCiblePossible(pj, { ...pj, id: "c" }, false)).toBe(false);
    expect(estCiblePossible(pj, pj, false)).toBe(false);
  });
  test("on soigne un allié (soi compris), pas un adversaire", () => {
    expect(estCiblePossible(pj, pj, true)).toBe(true);
    expect(estCiblePossible(pj, loup, true)).toBe(false);
  });
  test("mort ou en fuite : hors jeu", () => {
    expect(estCiblePossible(pj, { ...loup, pv: 0 }, false)).toBe(false);
    expect(estCiblePossible(pj, { ...loup, fui: true }, false)).toBe(false);
  });
  test("unité dissimulée : invisible pour les joueurs, pas pour les créatures", () => {
    expect(estCiblePossible(pj, { ...loup, cache: true }, false)).toBe(false);
    expect(estCiblePossible(loup, { ...pj, cache: true }, false)).toBe(true);
  });
});

describe("estSonTour", () => {
  test("le participant courant joue", () => {
    expect(estSonTour({ id: "a", src: "pj", ref: "p1" }, { id: "a", src: "pj", ref: "p1" })).toBe(true);
    expect(estSonTour({ id: "a", src: "pj", ref: "p1" }, { id: "b", src: "best" })).toBe(false);
  });
  test("un compagnon joue pendant le tour de son maître", () => {
    expect(estSonTour({ id: "a", src: "pj", ref: "p1" }, { id: "c", src: "comp", ref: "p1" })).toBe(true);
    expect(estSonTour({ id: "a", src: "pj", ref: "p1" }, { id: "c", src: "comp", ref: "p2" })).toBe(false);
  });
  test("pas de tour sans participant", () => {
    expect(estSonTour(undefined, { id: "a", src: "pj" })).toBe(false);
  });
});

describe("degatsSubis", () => {
  test("la protection est retirée si on la déduit", () => {
    expect(degatsSubis(8, 3, true)).toEqual({ reduction: 3, degats: 5 });
    expect(degatsSubis(8, 3, false)).toEqual({ reduction: 0, degats: 8 });
  });
  test("jamais de dégâts négatifs", () => {
    expect(degatsSubis(2, 5, true).degats).toBe(0);
  });
  test("une arme perçante ignore une partie de l'armure", () => {
    expect(degatsSubis(8, 3, true, 1)).toEqual({ reduction: 2, degats: 6 });
  });
});

describe("PNJ neutres", () => {
  const ivrogne = { id: "n", ally: false, neutre: true, pv: 9, pvMax: 9 };
  test("un figurant neutre peut être visé par les deux camps", () => {
    expect(estCiblePossible(pj, ivrogne, false)).toBe(true);
    expect(estCiblePossible(loup, ivrogne, false)).toBe(true);
  });
  test("un neutre peut viser n'importe qui, mais pas lui-même", () => {
    expect(estCiblePossible(ivrogne, pj, false)).toBe(true);
    expect(estCiblePossible(ivrogne, ivrogne, false)).toBe(false);
  });
});
