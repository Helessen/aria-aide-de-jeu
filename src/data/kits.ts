// Équipement de départ (livre de base) :
// - soit un kit d'équipement (bundle) + deux objets au choix,
// - soit jusqu'à dix possessions choisies selon le profil du personnage.
// Dans les deux cas, le personnage dispose de 1d10 couronnes d'or.

/** Élément d'un kit : objet du catalogue, ou choix à faire par le joueur. */
export type KitItem =
  | { n: string; q?: number; note?: string; libre?: string }
  | { choix: "arme1" } // une arme à une main au choix
  | { choix: "armes" } // deux armes à une main OU une arme à deux mains
  | { choix: "alt"; options: { n: string; q: number }[] };

export interface Kit {
  n: string;
  prix: number; // en rois de fer
  sac: string; // contenant fourni avec le kit (le joueur peut en changer)
  items: KitItem[];
}

export const KITS: Kit[] = [
  {
    n: "Atours du diplomate",
    prix: 3400,
    sac: "Sac",
    items: [
      { n: "Carte" },
      { n: "Laissez-passer", note: "valable pour un seul royaume" },
      { n: "Miroir" },
      { n: "Ustensiles de toilette" },
      { n: "Verroterie" },
    ],
  },
  {
    n: "Besace du croyant",
    prix: 2700,
    sac: "Besace",
    items: [
      { n: "Anneau de prière" },
      { n: "Coffret" },
      { n: "Statuette pieuse", libre: "divinité ou saint représenté" },
      { n: "Icône divine", libre: "divinité représentée" },
      { n: "Pendentif de la sagesse" },
    ],
  },
  {
    n: "Escarcelle de l'aventurier",
    prix: 1300,
    sac: "Escarcelle",
    items: [
      { choix: "arme1" },
      { n: "Briquet" },
      { n: "Collet", q: 3 },
      { n: "Lanterne" },
      { n: "Sac de couchage" },
    ],
  },
  {
    n: "Fourbis du voleur",
    prix: 500,
    sac: "Sac",
    items: [
      { n: "Déguisement", note: "avec postiches" },
      { n: "Foulard étouffe-son" },
      { n: "Jeu de cartes truqué" },
      { n: "Outils de crochetage" },
      { n: "Passe-partout" },
    ],
  },
  {
    n: "Gibecière du gourmet",
    prix: 100,
    sac: "Gibecière",
    items: [
      { n: "Bouteille de vin" },
      { n: "Couverts", note: "métal" },
      { n: "Écuelle", note: "bois" },
      { n: "Épices et aromates" },
      { n: "Marmite" },
      { n: "Timbale (métal)" },
    ],
  },
  {
    n: "Malle du combattant",
    prix: 3800,
    sac: "Malle",
    items: [
      { n: "Cuir et métal" },
      { choix: "armes" },
      { n: "Cataplasme", q: 5 },
      { n: "Eau-de-vie (25 cl)" },
      { n: "Pierre à aiguiser" },
    ],
  },
  {
    n: "Sacoche du voyageur",
    prix: 300,
    sac: "Sacoche",
    items: [
      { n: "Boussole" },
      { n: "Couverture" },
      { n: "Gourde (50 cl)" },
      { n: "Rations de piste (1 semaine)" },
      { n: "Tente" },
    ],
  },
  {
    n: "Somme de l'érudit",
    prix: 300,
    sac: "Sac",
    items: [
      { n: "Cire à cacheter" },
      {
        choix: "alt",
        options: [
          { n: "Fiole", q: 5 },
          { n: "Sablier", q: 1 },
        ],
      },
      { n: "Papier", q: 10, note: "feuilles" },
      { n: "Plume d'oie" },
      { n: "Encre", note: "pot" },
    ],
  },
];

/** Règles de départ (modifiables ici). */
export const DEPART = {
  objetsAvecKit: 2,
  objetsLibres: 10,
  argent: "1d10", // en couronnes d'or
};
