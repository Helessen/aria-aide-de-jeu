// Améliorations proposées à l'atelier (choix du MJ : la liste se complète avec « Autre »).
// deg : dégâts en plus · att : attaque en plus (%) · perce : points d'armure ignorés · txt : effet arbitré par le MJ.
export const AMELIORATIONS: {
  nom: string;
  deg?: number;
  att?: number;
  perce?: number;
  txt?: string;
  rech?: number;
  cap?: number;
}[] = [
  { nom: "Pression renforcée", deg: 2 },
  { nom: "Canon rayé", att: 10, txt: "portée +15 m" },
  { nom: "Munitions pénétrantes", perce: 1 },
  { nom: "Double chambre", cap: 1 },
  { nom: "Recharge rapide", rech: -1 },
  { nom: "Trempe de la lame", deg: 1 },
  { nom: "Équilibrage", att: 5 },
];

/** Affûtage, entretien : bonus pour le prochain combat seulement. */
export const AFFUTAGE = { nom: "Affûtée", deg: 1, combats: 1 };

/** Améliorations d'un golem (atelier) : protection, PV max, dégâts, attaque. */
export const AMELIORATIONS_GOLEM: { nom: string; deg?: number; att?: number; prot?: number; pv?: number }[] =
  [
    { nom: "Blindage", prot: 1 },
    { nom: "Renfort de la carcasse", pv: 3 },
    { nom: "Poings d'acier", deg: 1 },
    { nom: "Engrenages réglés", att: 5 },
  ];
