// Modèle de données de la table de jeu Aria : forme des données sauvegardées (partie.json,
// navigateur) et échangées avec le serveur. Les noms des champs ne changent pas : ils sont stockés.

export type CaracKey = "FOR" | "DEX" | "END" | "INT" | "CHA";

/** Compétence : officielle (c1/c2 fixes) ou spéciale (liens libres, score fixe possible). */
export interface Competence {
  id: string;
  nom: string;
  c1: CaracKey | "";
  c2: CaracKey | "";
  bonus: number;
  /** Score imposé (compétence de profession), au lieu du calcul par caractéristiques. */
  fixe?: number | null;
  /** Capacité sans jet (pouvoir narratif). */
  capa?: boolean;
  desc?: string;
  /** Score plancher (compétences de mage) : remplace le score calculé s'il est supérieur. */
  min?: number;
  /** Ajustement accordé par le MJ (échange, handicap, apprentissage), hors points bonus ; peut être négatif. */
  mj?: number;
  /** Modificateur de création (orientation du groupe, « Quand j'étais petit… »), hors points bonus. */
  mod?: number;
  /** Progression par les critiques (+5 % sur un succès critique, +1 % sur un échec critique). */
  prog?: number;
  /** Sortilège de Varna (soumis à la région, à la cérémonie et à l'épuisement). */
  sort?: boolean;
  /** Recette de potion de Kniga : score = difficulté de la potion. */
  potion?: { effet: string; composant: string };
  /**
   * Compétence spéciale (feu de camp, langue rare, technique apprise…) : un score fixé par le MJ,
   * sans caractéristiques ni points bonus ; null = sans jet. Présent = compétence spéciale « moderne ».
   */
  pct?: number | null;
  /** Usages limités : nombre par période (0 ou absent = illimité), et usages restants. */
  usages?: number;
  periode?: Periode;
  restants?: number;
}
export type Periode = "jour" | "semaine" | "mois" | "campagne";

export interface Magie {
  actif: boolean;
  pioche: string[];
  main: string[];
  def: string[];
  folie: boolean;
  /** cercle de pouvoir (0 = disciple, 1 à 3) : cartes tirées en main au début de chaque scénario */
  cercle?: number;
  /** carte prise sur le paquet, regardée, à utiliser ou à jeter */
  tiree?: string;
  /** type de magicien (voir data/magies.ts) */
  type?: string;
  /** Varna : région actuelle, rituel du matin fait, sorts épuisés jusqu'au lever du soleil */
  region?: string;
  ceremonie?: boolean;
  epuises?: string[];
}

/** Pouvoir libre (création libre) : technologie, don, magie inventée… validé par le MJ. */
export interface Pouvoir {
  id: string;
  nom: string;
  desc?: string;
  /** compétence utilisée pour le jet (nom d'une compétence ou d'une compétence spéciale) */
  comp: string;
  /** offensif : dégâts ; soin : PV rendus ; protection : bonus jusqu'au prochain tour ; effet : décrit par le MJ ;
   *  passif : toujours actif (protection en plus), sans jet */
  effet: "offensif" | "soin" | "protection" | "effet" | "passif";
  /** dés (offensif, soin) ou bonus (protection, passif) */
  d?: string;
  /** portée en mètres (0 = au contact ou sur soi) */
  portee?: number;
  /** utilisations par jour (vide = illimité) et utilisations du jour */
  usages?: number | null;
  utilises?: number;
}

/** Compagnon : golem (combat, réparé et amélioré à l'atelier) ou familier (une compétence utile, hors combat). */
export interface Compagnon {
  id: string;
  type: "golem" | "familier";
  nom: string;
  pv: number;
  pvMax: number;
  prot: number;
  att: number;
  arme: string;
  deg: string;
  esquive: number;
  /** compétence utile (familier : Pister, Chasser, Percevoir…) et son score */
  comp: string;
  score: number;
  /** participe aux combats (ajouté avec son maître) */
  combat: boolean;
  desc?: string;
  img?: string;
  mods?: import("./regles").ModArme[];
  chance?: number;
}

export interface AjustementMJ {
  id: string;
  t: number;
  type: "echange" | "handicap" | "apprentissage" | "autre";
  raison: string;
  lignes: { comp: string; nom: string; delta: number }[];
}
export interface Perso {
  /** ajustements de compétences décidés par le MJ (historique, annulables) */
  ajust?: AjustementMJ[];
  /** portrait (data URL réduite) */
  portrait?: string;
  /** cycle de vie : en création, soumise au MJ, validée (fiche de jeu) */
  etat?: "creation" | "soumis" | "valide";
  id: string;
  /** Identifiant du client propriétaire (partie en réseau). */
  owner?: string;
  nom: string;
  peuple?: string;
  metier?: string;
  age?: string;
  origine?: string;
  langues?: string[];
  genial?: string;
  probleme?: string;
  carac: Record<CaracKey, number>;
  pv: number;
  pvMax: number;
  comps: Competence[];
  specs: Competence[];
  /**
   * w : nom de l'arme du catalogue (ou « __perso », « __bouclier ») ; n, d, type, m, portee : arme personnalisée ;
   * nom : nom donné à une arme du catalogue ; mods : modificateurs de l'atelier ; chance : chance d'amélioration ;
   * mun : munitions restantes (armes à distance, suivi si renseigné)
   */
  armes?: {
    w: string;
    n?: string;
    d?: string;
    type?: string;
    m?: number;
    portee?: string;
    nom?: string;
    mods?: import("./regles").ModArme[];
    chance?: number;
    /** rechargement (arbalète) : tours de recharge d'une arme forgée, tirs prêts, tours de recharge faits */
    recharge?: number;
    charge?: number;
    armement?: number;
    mun?: number;
    auSol?: { pres?: string; x?: number | null; y?: number | null };
  }[];
  armure?: string;
  protBonus?: number;
  blessures?: number;
  bourse?: Record<string, number>;
  inv?: { n: string; q: number; c?: string; lancer?: string }[];
  magie?: Magie;
  /** création libre : hors des règles du livre, arbitrée par le MJ */
  libre?: boolean;
  pouvoirs?: Pouvoir[];
  compagnons?: Compagnon[];
  /** nuit blanche à l'atelier : −10 % à tous les jets jusqu'au repos */
  nuitBlanche?: boolean;
  notes?: string;
  /** états et blessures durables (texte libre du carnet) */
  etats?: string;
  /** fin de partie : cause et date de la mort du personnage */
  /** groupe du personnage (plusieurs groupes à la même table) */
  groupe?: string;
  mortCause?: string;
  mortDate?: string;
  /** mort décidée par le MJ : à 0 PV, le personnage est seulement « à terre » tant que le MJ n'a pas tranché */
  mort?: boolean;
}

export interface NoteMJ {
  id: string;
  owner: string;
  auteur: string;
  portee: "prive" | "groupe";
  titre: string;
  texte: string;
  maj: number;
}

export interface CampagneItem {
  id: string;
  type: "quete" | "intrigue" | "evenement";
  titre: string;
  statut?: "en cours" | "terminée" | "échouée" | "abandonnée";
  date?: string;
  texte: string;
  lieux: string[];
  pnj: string[];
  visible: boolean;
  /** quête : objectifs cochés par le MJ */
  objectifs?: { t: string; fait: boolean }[];
  /** quête terminée : compétences spéciales données */
  recompenses?: { nom: string; score: number; persos: string[] }[];
}

export interface EntreeJournal {
  id: string;
  t: number;
  kind: "msg" | "desc" | "roll" | "sys";
  who: string;
  text: string;
  total?: number;
  cls?: string;
  /** Réservé au MJ (jet secret). */
  mj?: boolean;
  /** jet montré aux joueurs */
  show?: boolean;
}

export interface Action {
  id: string;
  cid: string;
  who: string;
  from: string;
  target: string;
  kind: "attaque" | "fin";
  dmg?: number;
  text: string;
}

export interface EtatReseau {
  on: boolean;
  ready: boolean;
  role: "mj" | "joueur" | null;
  cid: string;
  name: string;
  ws: WebSocket | null;
  last: { p: Record<string, string>; [k: string]: any };
  pending: any;
  peers: { name: string; role: string }[];
  t?: ReturnType<typeof setTimeout> | null;
  /** fiches déjà reçues du serveur (une fiche absente qui y était a été supprimée ailleurs) */
  seen?: Set<string>;
  /** fiches supprimées ici, en attente de confirmation par le serveur */
  gone?: Set<string>;
  /** premier état reçu depuis le chargement de la page */
  synced?: boolean;
  /** mot de passe de la table, gardé en mémoire le temps de la session (reconnexion) */
  pass?: string;
  /** MJ : la table a un mot de passe */
  passOn?: boolean;
}

/** Participant d'un combat. `src` : personnage (pj), créature du bestiaire (best), compagnon (comp)
 *  ou participant libre ; `ref` : identifiant de la fiche ou de la créature. */
export interface Combattant {
  id: string;
  src: "pj" | "best" | "comp" | "libre" | string;
  ref?: string;
  /** compagnon : identifiant dans la fiche de son maître */
  cid?: string;
  nom?: string;
  init?: number | string | null;
  pv?: number;
  pvMax?: number;
  prot?: number;
  att?: number;
  deg?: string;
  esquive?: number;
  arme?: string;
  img?: string;
  /** round de la dernière attaque, esquive, parade, sprint */
  attRound?: number;
  esqRound?: number;
  parRound?: number;
  sprintRound?: number;
  /** protection temporaire (sort, pouvoir) jusqu'à ce tour-là */
  protTmp?: { round: number; turn: number; v: number };
  etats?: string[];
  /** dissimulé aux joueurs, en fuite */
  cache?: boolean;
  fui?: boolean;
  /** déplacement annulable sur le plateau */
  mv?: any;
  [champ: string]: any;
}

/** État du combat en cours (PARTIE.combat). */
export interface EtatCombat {
  round: number;
  turn: number;
  list: Combattant[];
  log: string[];
  /** défense en attente (cible touchée qui peut parer ou esquiver) */
  def?: any;
  /** annonce de l'initiative (montrée une fois à chaque poste) */
  initShow?: {
    t: number;
    order: { id: string; nom: string; ally: boolean; neutre?: boolean; v: number; refl: number }[];
  };
}

/** Règles de la table, réglées par le MJ. */
export interface ReglesTable {
  crit: number;
  fumble: number;
  mult: number;
  calc: string;
  pool: number;
  caracPool: string;
  [reglage: string]: any;
}

/** État complet de la table (sauvegardé et partagé). Les parties peu structurées
 *  (plateau, carte, documents…) restent ouvertes. */
export interface Partie {
  persos: Perso[];
  cur: number;
  regles: ReglesTable;
  hist: any[];
  mode: "mj" | "joueur";
  best: any[] | null;
  combat: EtatCombat;
  journal: EntreeJournal[];
  notes: NoteMJ[];
  campagne: CampagneItem[];
  actions: any[];
  /** achats des joueurs en attente de validation par le MJ (en ligne, file d'attente du serveur) */
  achats?: any[];
  docs: any[];
  plateau?: any;
  carte?: any;
  /** ancien format (une seule fiche) */
  perso?: Perso;
  [champ: string]: any;
}

/** Objet du catalogue (armes, armures, objets, services) proposé à l'achat. */
export interface ObjetCatalogue {
  n: string;
  c: string;
  prix?: number;
  note?: string;
  [champ: string]: any;
}

/** Lieu de la carte du monde (officiel ou ajouté par le MJ). */
export interface Lieu {
  id: string;
  n: string;
  /** type : capitale, ville, ruines… */
  t: string;
  /** région */
  r: string;
  x: number;
  y: number;
  [champ: string]: any;
}

/** Relation entre deux lieux (diplomatie, commerce…) ; `off` : relation officielle (données). */
export interface RelationLieux {
  a: string;
  b: string;
  s: string;
  n?: string;
  off?: boolean;
}

/** Repère posé sur un plan de lieu. */
export interface ReperePlan {
  id: string;
  x: number;
  y: number;
  num?: number | null;
  label?: string;
  note?: string;
  secret?: boolean;
}

/** État de la carte du monde (PARTIE.carte). */
export interface EtatCarte {
  fog: { on: boolean; holes: { x: number; y: number; r: number }[] };
  planMarks: Record<string, ReperePlan[]>;
  planGroup: Record<string, any>;
  custom: Lieu[];
  rels: RelationLieux[];
  vit: Record<string, number>;
  groupe?: { x: number; y: number } | null;
  [champ: string]: any;
}

/** Style de dés (couleurs du fond, de l'encre, du motif). */
export interface StyleDes {
  bg: string;
  ink: string;
  p?: string;
  [champ: string]: any;
}

/** Message échangé avec le serveur (`t` : type du message). */
export interface MessageReseau {
  t?: string;
  [champ: string]: any;
}

/** Emplacement d'arme d'un personnage. */
export type EmplacementArme = NonNullable<Perso["armes"]>[number];
