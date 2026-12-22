// Combat : point d'entrée unique pour le reste de l'application.
// Le code est rangé en trois couches (MVC) dans src/combat/ :
//   calculs.ts    calculs purs, testés (cibles, tour, dégâts)
//   modele.ts     état du combat et règles (sans écran)
//   vue.ts        fabrication du HTML
//   controleur.ts réactions aux clics et au réseau
export * from "./combat/modele";
export * from "./combat/vue";
export * from "./combat/controleur";
export * from "./combat/calculs";
