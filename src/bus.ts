// Petit bus d'événements : évite les imports circulaires entre le réseau et les autres modules.
type Fn = (...a: any[]) => void;
export const evenements = {
  /** Appelés après chaque mise à jour reçue du serveur. */
  afterApply: [] as Fn[],
  /** Appelés quand on passe du mode MJ au mode joueur (et inversement). */
  modeChange: [] as Fn[],
  /** Messages réseau particuliers (t → gestionnaire). */
  message: {} as Record<string, Fn>,
  /** Un portrait de personnage a changé (combat, carte). */
  portrait: [] as Fn[],
  /** Le mot de passe de la table a changé (MJ). */
  passInfo: [] as Fn[],
};
export const emettre = (list: Fn[], ...a: any[]) => list.forEach((f) => f(...a));
