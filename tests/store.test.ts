// Tests du store central (src/store.ts).
import { describe, expect, test, vi } from "vitest";
import { Store } from "../src/store";

const nouveau = () => {
  const s = new Store<{ pv: number; tour: number }>();
  const sauver = vi.fn();
  s.init({ pv: 10, tour: 0 }, sauver);
  return { s, sauver };
};

describe("Store", () => {
  test("une action modifie l'état, sauvegarde et se note", () => {
    const { s, sauver } = nouveau();
    s.agir("infligerDegats", ["combat"], (e) => (e.pv -= 3));
    expect(s.etat.pv).toBe(7);
    expect(sauver).toHaveBeenCalledTimes(1);
    expect(s.journal.map((a) => a.nom)).toEqual(["infligerDegats"]);
  });
  test("seuls les abonnés du sujet touché sont prévenus", () => {
    const { s } = nouveau();
    const combat = vi.fn(),
      fiche = vi.fn();
    s.abonner("combat", combat);
    s.abonner("fiche", fiche);
    s.agir("tourSuivant", ["combat"], (e) => e.tour++);
    expect(combat).toHaveBeenCalledTimes(1);
    expect(fiche).not.toHaveBeenCalled();
  });
  test("un abonné à plusieurs sujets n'est appelé qu'une fois par action", () => {
    const { s } = nouveau();
    const f = vi.fn();
    s.abonner("combat", f);
    s.abonner("fiche", f);
    s.abonner("*", f);
    s.valider("soin", "combat", "fiche");
    expect(f).toHaveBeenCalledTimes(1);
  });
  test("« * » reçoit tous les changements", () => {
    const { s } = nouveau();
    const tout = vi.fn();
    s.abonner("*", tout);
    s.valider("noteAjoutee", "journal");
    expect(tout).toHaveBeenCalledTimes(1);
  });
  test("se désabonner coupe les notifications", () => {
    const { s } = nouveau();
    const f = vi.fn();
    const stop = s.abonner("combat", f);
    stop();
    s.valider("tourSuivant", "combat");
    expect(f).not.toHaveBeenCalled();
  });
  test("notifier ne sauvegarde pas", () => {
    const { s, sauver } = nouveau();
    s.notifier("combat");
    expect(sauver).not.toHaveBeenCalled();
  });
  test("le journal garde les 50 dernières actions", () => {
    const { s } = nouveau();
    for (let i = 0; i < 60; i++) s.valider("a" + i, "partie");
    expect(s.journal.length).toBe(50);
    expect(s.journal[0].nom).toBe("a10");
  });
});
