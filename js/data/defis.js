// Les épreuves courtes du décathlon et de « Cap ou pas cap » : même engin pour tout le monde, une seule mesure à la fin.
// `or` : ce qui vaut mille points ; `zero` : ce qui n'en vaut aucun. Pour un temps, `or` est donc le plus petit des deux.
export const EPREUVES = [
  { id: 'accel', nom: 'Accélération', quoi: 'Trois cents mètres, un feu, et les vitesses à passer à la main. Un faux départ ne rapporte rien.', car: 'gt9', u: 's', or: 7.5, zero: 12, d: 3, j: { jeu: 'accel', dist: 300, but: 'essai', auto: false } },
  { id: 'quilles', nom: 'Bowling', quoi: 'Trois carreaux pour coucher tout ce qui dépasse. La ligne mordue compte zéro.', car: 'taureau', u: 'point', or: 45, zero: 5, ent: true, j: { jeu: 'quilles', carreaux: 3 } },
  { id: 'slalom', nom: 'Slalom', quoi: 'Neuf cônes, un coup à gauche, un coup à droite. Un cône couché coûte deux secondes.', car: 'berlinette', u: 's', or: 13, zero: 32, d: 2, j: { jeu: 'adresse', exo: 'slalom' } },
  { id: 'tir', nom: 'Stand de tir', quoi: 'Trois passages, quatorze balles à chaque fois. Les bleues sont des passants.', car: 'mistral', u: 'point', or: 3300, zero: 200, ent: true, j: { jeu: 'tir' } },
  { id: 'derive', nom: 'Dérapage', quoi: 'Un tour du port, en travers le plus longtemps possible. Cogner efface la glisse en cours.', car: 'route8', u: 'point', or: 3000, zero: 100, ent: true, j: { jeu: 'derive', place: 'port', tours: 1 } },
  { id: 'tirs', nom: 'Tirs au but', quoi: 'Cinq frappes contre le gardien.', car: 'puce', u: 'but', or: 4, zero: 0, ent: true, j: { jeu: 'tirs', tirs: 5, lvl: 1 } },
  { id: 'creneau', nom: 'Créneau en bus', quoi: 'Onze mètres de bus, une place, et pas de marche arrière qui bipe. Un cône couché coûte deux secondes.', car: 'bus', u: 's', or: 13, zero: 60, d: 2, j: { jeu: 'adresse', exo: 'creneau' } },
  { id: 'golf', nom: 'Mini-golf', quoi: 'Trois trous, le moins de coups possible.', car: 'golfette', u: 'coup', or: 7, zero: 21, ent: true, j: { jeu: 'golf', trous: 3 } },
  { id: 'cavale', nom: 'Cavale', quoi: 'Tenir le plus longtemps possible avant d\'être arrêté. À deux minutes, on te laisse partir.', car: 'orage', u: 's', or: 75, zero: 6, d: 1, max: 120, mix: { goal: 'tenir', place: 'vieilleville', police: 5, dur: 120, boost: true, arms: false, arme: false, trafic: 1 } },
  { id: 'cote', nom: 'Côte des Vignes', quoi: 'Une montagne, du bas en haut. La dernière épreuve, celle où on n\'a plus de jambes.', car: 'groupeb', u: 's', or: 62, zero: 120, d: 2, j: { jeu: 'cote', place: 'c-vignes', essai: true, boost: true } },
  { id: 'kart', nom: 'Un tour de kart', quoi: 'Un seul tour, départ arrêté, personne devant.', car: 'superkart', u: 's', or: 30, zero: 60, d: 2, mix: { goal: 'course', place: 'kart-port', laps: 1, n: 0, boost: false, arms: false } },
  { id: 'elec', nom: 'Circuit électrique', quoi: 'Trois tours sur le rail du salon. Trop vite, et la voiture part sous le canapé.', car: null, u: 's', or: 66, zero: 130, d: 2, j: { jeu: 'elec', place: 'elec-salon', tours: 3, n: 1, lvl: 0 } },
];
export const epreuveById = (id) => EPREUVES.find((e) => e.id === id);
export const FORMATS_D = { dix: ['Décathlon', 10, ['accel', 'quilles', 'slalom', 'tir', 'derive', 'tirs', 'creneau', 'golf', 'cavale', 'cote']], cinq: ['Pentathlon', 5, ['accel', 'quilles', 'slalom', 'tirs', 'cote']], hasard: ['Au hasard', 7, null] };
// la façon de corser un défi, dans « Cap ou pas cap » : seulement là où elle change vraiment quelque chose
const ROULE = ['slalom', 'derive', 'creneau', 'cavale', 'cote', 'kart'];
export const CORSER = {
  rien: ['Normal', 'comme au décathlon', null],
  nuit: ['De nuit', 'les phares, et rien d\'autre', ['derive', 'cavale', 'cote', 'kart']],
  savon: ['Pneus savonnés', 'la moitié de l\'adhérence en moins', ROULE],
  freins: ['Sans freins', 'enfin, presque', ['slalom', 'derive', 'cavale', 'cote', 'kart', 'quilles']],
  envers: ['Volant à l\'envers', 'gauche à droite, droite à gauche', [...ROULE, 'tir', 'quilles']],
  engin: ['Mauvais engin', 'rien n\'est prévu pour ça', ['accel', 'quilles', 'slalom', 'tir', 'derive', 'tirs', 'cavale', 'cote', 'kart']],
};
// l'engin qu'il ne fallait pas prendre
export const MAUVAIS = { accel: 'golfette', quilles: 'tondeuse', slalom: 'bus', tir: 'moisson', derive: 'tracteur', tirs: 'fenwick', cavale: 'glaces', cote: 'fourgon', kart: 'agricole' };
export const MOTS = { TOLE: 'Tôle', CASSE: 'Casse', FERRAILLE: 'Ferraille' };
