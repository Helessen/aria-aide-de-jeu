// Tests du filtre du serveur (vue-joueur.cjs) : ce qu'un joueur reçoit ne doit jamais trahir les secrets du MJ.
import { createRequire } from "node:module";
import { describe, expect, test } from "vitest";

const require = createRequire(import.meta.url);
const { viewFor } = require("../vue-joueur.cjs");

const partie = () => ({
  journal: [
    { id: 1, txt: "public" },
    { id: 2, txt: "note MJ", mj: true },
    { id: 3, txt: "chuchotement à c1", to: "c1", from: "mj" },
    { id: 4, txt: "chuchotement à c2", to: "c2", from: "mj" },
  ],
  notes: [
    { id: "n1", portee: "groupe" },
    { id: "n2", portee: "perso", owner: "c1" },
    { id: "n3", portee: "perso", owner: "c2" },
  ],
  actions: [
    { id: "a1", cid: "c1" },
    { id: "a2", cid: "c2" },
  ],
  docs: [{ id: "d1", titre: "Plan secret" }],
  campagne: [
    { id: "q1", visible: true, pnj: ["Le traître"] },
    { id: "q2", visible: false },
  ],
  best: [
    { id: "b1", nom: "Bandit", connue: false, revele: true, pv: 10, capa: "Fuit sous 5 PV" },
    { id: "b2", nom: "Sanglier", connue: true, revele: true, pv: 12 },
    { id: "b3", nom: "Monstre secret", pv: 30 },
    { id: "b4", nom: "Ancien « secret: false »", secret: false, pv: 8 },
  ],
  combat: {
    turn: 2,
    list: [
      { id: "f1", src: "pj", ref: "p1", pv: 8, pvMax: 12 },
      { id: "f2", src: "best", ref: "b1", nom: "Bandit 1", cache: true, pv: 10, pvMax: 10 },
      { id: "f3", src: "best", ref: "b1", nom: "Bandit 2", pv: 3, pvMax: 10 },
      { id: "f4", src: "best", ref: "b2", nom: "Sanglier", pv: 12, pvMax: 12 },
      { id: "f5", src: "best", ref: "b3", nom: "Monstre", pv: 30, pvMax: 30 },
    ],
  },
  plateau: { pos: { f1: { x: 1, y: 1 }, f2: { x: 5, y: 5 }, f3: { x: 6, y: 6 }, f5: { x: 9, y: 9 } } },
});

describe("Vue du MJ", () => {
  test("le MJ voit tout le combat et tous les documents", () => {
    const v = viewFor(partie(), "mj", "mj");
    expect(v.combat.list).toHaveLength(5);
    expect(v.docs).toHaveLength(1);
    expect(v.journal).toHaveLength(4);
  });
});

describe("Vue d'un joueur", () => {
  const v = viewFor(partie(), "joueur", "c1");
  const ids = () => v.combat.list.map((r) => r.id);

  test("journal : ni notes du MJ, ni chuchotements destinés à un autre joueur", () => {
    expect(v.journal.map((e) => e.id)).toEqual([1, 3]);
  });
  test("notes : celles du groupe et les siennes seulement", () => {
    expect(v.notes.map((n) => n.id)).toEqual(["n1", "n2"]);
  });
  test("actions : seulement les siennes", () => expect(v.actions.map((a) => a.id)).toEqual(["a1"]));
  test("documents préparés et quêtes cachées : retirés", () => {
    expect(v.docs).toBeUndefined();
    expect(v.campagne.map((q) => q.id)).toEqual(["q1"]);
    expect(v.campagne[0].pnj).toEqual([]);
  });
  test("bestiaire : seulement les créatures révélées (cachées par défaut), sans capacités", () => {
    expect(v.best.map((b) => b.id)).toEqual(["b1", "b2"]);
    expect(v.best[0].capa).toBeUndefined();
    expect(v.best[0].pv).toBeUndefined();
    expect(v.best.every((b) => b.revele)).toBe(true); // sinon la page du joueur les masque
  });
  test("embuscade : un participant caché n'est pas envoyé", () => {
    expect(ids()).not.toContain("f2");
  });
  test("une créature non révélée reste visible au combat, sans ses PV", () => {
    const m = v.combat.list.find((r) => r.id === "f5");
    expect(m.nom).toBe("Monstre");
    expect(m.pv).toBeUndefined();
  });
  test("adversaire inconnu : un état, pas ses PV", () => {
    const b = v.combat.list.find((r) => r.id === "f3");
    expect(b.pv).toBeUndefined();
    expect(b.pvMax).toBeUndefined();
    expect(b.etatSrv).toBe("Grièvement blessé");
  });
  test("le serveur applique les mêmes paliers que la fiche (1/3 compris)", () => {
    const { etatOf } = require("../vue-joueur.cjs");
    expect([etatOf(12, 12), etatOf(11, 12), etatOf(4, 12), etatOf(5, 12), etatOf(0, 12)]).toEqual([
      "Indemne",
      "Blessé",
      "Grièvement blessé",
      "Blessé",
      "Hors de combat",
    ]);
  });
  test("créature connue : ses vrais PV sont visibles", () => {
    const s = v.combat.list.find((r) => r.id === "f4");
    expect(s.pv).toBe(12);
    expect(s.etatSrv).toBe("Indemne");
  });
  test("les personnages gardent leurs PV", () => {
    expect(v.combat.list.find((r) => r.id === "f1").pv).toBe(8);
  });
  test("l'index du tour suit la liste filtrée", () => {
    // tour 2 = f3 dans la liste complète ; f2 caché → f3 est à l'index 1
    expect(v.combat.list[v.combat.turn].id).toBe("f3");
  });
  test("au tour d'un participant caché, l'index vaut −1", () => {
    const p = partie();
    p.combat.turn = 1;
    expect(viewFor(p, "joueur", "c1").combat.turn).toBe(-1);
  });
  test("plateau : pas de pion pour les participants retirés", () => {
    expect(Object.keys(v.plateau.pos).sort()).toEqual(["f1", "f3", "f5"]);
  });
  test("l'état original n'est pas modifié", () => {
    const p = partie();
    viewFor(p, "joueur", "c1");
    expect(p.combat.list).toHaveLength(5);
    expect(p.docs).toHaveLength(1);
  });
});

describe("PNJ du combat (vue d'un joueur)", () => {
  const st = partie();
  st.combat.list.push(
    { id: "g1", src: "pnj", camp: "allie", role: "Mercenaire", nom: "Brann", pv: 14, pvMax: 14 },
    { id: "g2", src: "pnj", camp: "neutre", role: "Ivrogne", nom: "Ivrogne 1", pv: 9, pvMax: 9 },
  );
  const v = viewFor(st, "joueur", "c1");
  test("un PNJ allié est vu en entier", () => {
    expect(v.combat.list.find((r) => r.id === "g1").pv).toBe(14);
  });
  test("un figurant neutre garde son camp, sans ses PV", () => {
    const n = v.combat.list.find((r) => r.id === "g2");
    expect(n.camp).toBe("neutre");
    expect(n.pv).toBeUndefined();
  });
});
