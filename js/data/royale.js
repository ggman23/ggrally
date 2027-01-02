// La vraie Ferraille Royale : combien de voitures, à quel rythme le cercle se ferme, ce qu'il y a dans les caisses.
export const NB_R = [30, 20, 12];
export const RYTHMES = { court: ['Courte', 0.6], normal: ['Normale', 1], long: ['Longue', 1.5] };
export const SAUTS_R = { hasard: 'Au hasard', port: 'Le port', plaine: 'La plaine', foret: 'La forêt', cimes: 'Les cimes', usines: 'Les usines', desert: 'Le désert' };
export const FORCES_R = ['Tranquilles', 'Appliqués', 'Féroces'];
// chaque cercle : attente (s), fermeture (s), rayon d'arrivée (m), ce que la rouille mange par seconde (part de la vie)
export const CERCLES = [[32, 62, 900, 0.012], [26, 46, 470, 0.018], [22, 38, 240, 0.028], [18, 30, 115, 0.045], [14, 24, 45, 0.065], [10, 26, 0, 0.09]];
// les armes des caisses : [chances, charges]
export const ARMES_R = { mine: [3, 4], huile: [2, 4], missile: [3, 3], onde: [3, 3], tourelle: [2, 2], belier: [3, 3], harpon: [2, 3], fumee: [2, 3] };
export const COLIS_R = { missile: 6, tourelle: 5, onde: 6 };
// une caisse ouverte : [nom, ce qu'elle donne]
export const CAISSES_R = { boite: ['Arme', 'une arme au hasard, ou des charges si tu en as déjà une'], ammo: ['Balles', 'de quoi tirer droit devant'], blindage: ['Blindage', 'encaisse les coups à la place de la tôle'], fix: ['Clé', 'rend un peu de vie'], nitro: ['Nitro', 'pour filer, ou rattraper'] };
// des pilotes qu'on ne voit qu'ici : trente, cela fait du monde
export const PLUS_R = [['Gégé Soudure', '#8c5bd6', '#ffe08a'], ['Mona Ventoux', '#2f9e6b', '#ffffff'], ['Baron Clapet', '#3a3f4a', '#d9a92e'], ['Zélie Tôle', '#e86aa6', '#2b2d31'], ['Pépé Goudron', '#5a4632', '#f3ecd8'], ['Rita Carbu', '#c7382b', '#8fd6ff'], ['Léon Boulon', '#4f7bd9', '#ffb02e'], ['Fifi Vilebrequin', '#d9c22e', '#7a2fb0'], ['Sœur Klaxon', '#e9edf2', '#17181a'], ['Jojo Cambouis', '#26282c', '#ff7a2e'], ['Maud Ferraille', '#a8623a', '#e9ecff'], ['Le Notaire', '#1f4d3a', '#c9a24a'], ['Tata Piston', '#ff8f5a', '#1f6fe0']];
export const PLAQUE = 50, VIE_R = 1.7;
export const defRoyale = () => ({ car: 'mistral', n: 30, rythme: 'normal', saut: 'hasard', lvl: 1 });
export const cleRoyale = (j) => `r/${j.n}/${j.rythme}/${j.lvl}`;
