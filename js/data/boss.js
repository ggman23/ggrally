// Les trois monstres : un par série. Chacun a ses pièces blindées et son défaut.
// `faible` : ce que valent les coups au bon endroit, `dur` : partout ailleurs.
export const MONSTRES = {
  broyeur: {
    id: 'broyeur', tier: 1, nom: 'Le Broyeur', de: 'du Broyeur', pilote: 'Gueule-de-Benne', piste: 'port', tours: 5, hp: 700, faible: 3, dur: 0.16, color: '#4f7d2c', color2: '#ffc814', num: 0,
    car: { id: 'boss-broyeur', name: 'Le Broyeur', maker: 'Benne à ordures', price: 0, vmax: 29, acc: 15, grip: 34, hp: 100, mass: 6.5, len: 8.4, wid: 3.1, body: 'broyeur', blurb: '', upg: 260 },
    mot: 'Une benne à ordures de neuf tonnes. Elle avale les voitures et recrache les boulons.', line: 'Ta caisse ? Je te la rends en cube.', conseil: 'Sa trémie s\'ouvre à l\'arrière quand il jette ses fûts : tire dedans à ce moment-là, et garde tes distances le reste du temps.', ou: 'La trémie arrière, quand elle est ouverte',
  },
  mille: {
    id: 'mille', tier: 2, nom: 'Mille-Tonnes', de: 'de Mille-Tonnes', pilote: 'Bertha Déblai', piste: 'epaves', tours: 5, hp: 1150, faible: 2.6, dur: 0.14, color: '#d98a12', color2: '#26282c', num: 0,
    car: { id: 'boss-mille', name: 'Mille-Tonnes', maker: 'Tombereau de carrière', price: 0, vmax: 34, acc: 17, grip: 38, hp: 100, mass: 9, len: 9, wid: 3.6, body: 'mille', blurb: '', upg: 700 },
    mot: 'Des roues plus hautes que toi et dix mètres cubes de cailloux dans la benne.', line: 'Pousse-toi, petit. Ou ne te pousse pas.', conseil: 'Un réservoir de chaque côté. Vide l\'un, puis passe de l\'autre côté : il se défend à coups d\'épaule. Derrière, gare aux rochers quand la benne se lève.', ou: 'Les deux réservoirs, un sur chaque flanc',
  },
  goliath: {
    id: 'goliath', tier: 3, nom: 'Goliath', de: 'de Goliath', pilote: 'Le Colonel', piste: 'raffinerie', tours: 6, hp: 1750, faible: 2.6, dur: 0.12, color: '#4a5248', color2: '#c9331c', num: 0,
    car: { id: 'boss-goliath', name: 'Goliath', maker: 'Porte-missiles à la retraite', price: 0, vmax: 41, acc: 21, grip: 43, hp: 100, mass: 8, len: 9.6, wid: 3.3, body: 'goliath', blurb: '', upg: 2800 },
    mot: 'Huit roues, un lanceur, une tourelle. Officiellement, il a été vendu pour pièces.', line: 'Cible acquise. Tu peux encore ralentir.', conseil: 'Après chaque salve, ses moteurs surchauffent et les grilles s\'ouvrent sur les côtés et à l\'arrière. Esquive les missiles, puis vide ton chargeur.', ou: 'Les grilles rougies, après chaque salve',
  },
};
export const BOSS_IDS = Object.keys(MONSTRES);
export const monstreDe = (tier) => MONSTRES[BOSS_IDS[tier - 1]];
