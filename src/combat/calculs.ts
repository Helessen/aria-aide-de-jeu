// Combat : CALCULS PURS. Aucune dépendance à l'état de la partie ni à l'écran :
// on leur passe des valeurs, ils rendent un résultat. Testés dans tests/combat-calculs.test.ts.
import { protectionPercee } from "../regles";

/** Ce qu'il faut savoir d'un participant pour choisir une cible. */
export interface InfoCible {
  id: string;
  ally: boolean;
  /** PNJ neutre (figurant d'une scène) : n'est d'aucun camp */
  neutre?: boolean;
  pv?: number;
  pvMax?: number;
  cache?: boolean;
  fui?: boolean;
}

/** Peut-on viser `cible` ? Attaque : un adversaire ; soin ou protection (aide) : un allié.
 *  Hors jeu : mort, en fuite. Une unité dissimulée n'existe pas pour le camp des joueurs. */
export function estCiblePossible(acteur: InfoCible, cible: InfoCible, aide: boolean): boolean {
  if ((cible.pvMax && cible.pv !== undefined && cible.pv <= 0) || cible.fui) return false;
  if (cible.cache && acteur.ally) return false;
  // un neutre n'est d'aucun camp : tout le monde peut le viser (ou l'aider), et lui viser n'importe qui
  if (cible.neutre || acteur.neutre) return aide || cible.id !== acteur.id;
  return aide ? cible.ally === acteur.ally : cible.id !== acteur.id && cible.ally !== acteur.ally;
}

/** Est-ce le tour de `r` ? Un compagnon joue pendant le tour de son maître. */
export function estSonTour(
  courant: { id: string; src: string; ref?: string } | undefined,
  r: { id: string; src: string; ref?: string } | undefined,
): boolean {
  if (!courant || !r) return false;
  return courant.id === r.id || (r.src === "comp" && courant.src === "pj" && courant.ref === r.ref);
}

/** Dégâts réellement subis : la protection (moins la part percée) est retirée, jamais en dessous de 0. */
export function degatsSubis(n: number, prot: number, useProt: boolean, perce = 0) {
  const reduction = useProt ? protectionPercee(prot, perce) : 0;
  return { reduction, degats: Math.max(0, n - reduction) };
}
