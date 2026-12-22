// Store central : un seul propriétaire de l'état de la partie.
// Les modules ne se redessinent plus les uns les autres : ils déclarent une ACTION (nom + sujets
// touchés), le store sauvegarde, note l'action, puis prévient ceux qui se sont abonnés à ces sujets.
// Aucun accès à l'écran ni au navigateur ici : la sauvegarde est fournie de l'extérieur (state.ts),
// ce qui rend le store testable seul (tests/store.test.ts).

/** Parties de l'état qu'une vue peut suivre. « * » : tout changement. */
export type Sujet = "fiche" | "combat" | "carte" | "journal" | "partie" | "*";
type Abonne = () => void;
export interface Action {
  nom: string;
  sujets: Sujet[];
  t: number;
}

export class Store<E = any> {
  private _etat: E = undefined as any;
  private abonnes = new Map<Sujet, Set<Abonne>>();
  private persister: () => void = () => {};
  /** Les dernières actions (utile pour comprendre ce qui s'est passé). */
  readonly journal: Action[] = [];

  /** Branche l'état et la façon de le sauvegarder (inversion de dépendance). */
  init(etat: E, persister?: () => void) {
    this._etat = etat;
    if (persister) this.persister = persister;
  }
  get etat(): E {
    return this._etat;
  }

  /** Modifie l'état, puis sauvegarde et prévient les abonnés. */
  agir(nom: string, sujets: Sujet[], modif: (etat: E) => void) {
    modif(this._etat);
    this.valider(nom, ...sujets);
  }
  /** La modification vient d'être faite : on la note, on sauvegarde, on prévient. */
  valider(nom: string, ...sujets: Sujet[]) {
    this.journal.push({ nom, sujets, t: Date.now() });
    if (this.journal.length > 50) this.journal.shift();
    this.persister();
    this.notifier(...sujets);
  }
  /** Prévient les abonnés de ces sujets (chacun une seule fois), sans sauvegarder. */
  notifier(...sujets: Sujet[]) {
    const appeles = new Set<Abonne>();
    for (const s of [...sujets, "*" as Sujet]) this.abonnes.get(s)?.forEach((f) => appeles.add(f));
    appeles.forEach((f) => f());
  }
  /** S'abonner à un sujet ; renvoie de quoi se désabonner. */
  abonner(sujet: Sujet, f: Abonne): () => void {
    if (!this.abonnes.has(sujet)) this.abonnes.set(sujet, new Set());
    this.abonnes.get(sujet)!.add(f);
    return () => this.abonnes.get(sujet)?.delete(f);
  }
}

/** Le store de la partie (une seule instance dans l'application). */
export const store = new Store<any>();
