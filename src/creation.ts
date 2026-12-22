// Création de personnage : point d'entrée unique pour le reste de l'application.
// Le code est rangé en trois couches (MVC) dans src/creation/ :
//   modele.ts     brouillon, étapes et règles de création (sans écran)
//   vue.ts        fabrication du HTML de chaque étape
//   controleur.ts ouverture, saisies, clics, création de la fiche
export * from "./creation/modele";
export * from "./creation/vue";
export * from "./creation/controleur";
