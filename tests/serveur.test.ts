// Le serveur (server.cjs) n'est pas compilé par TypeScript : on vérifie au moins qu'il se lit sans erreur.
import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { describe, expect, test } from "vitest";

describe("Serveur", () => {
  test("server.cjs et vue-joueur.cjs sans erreur de syntaxe", () => {
    for (const f of ["../server.cjs", "../vue-joueur.cjs"]) {
      const chemin = fileURLToPath(new URL(f, import.meta.url));
      expect(() => execFileSync(process.execPath, ["--check", chemin])).not.toThrow();
    }
  });
});
