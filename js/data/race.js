// Disciplines sans armes : véhicules, réglages et engagés.
// Ici 1 unité/s = 6 km/h affichés (les grands circuits sont réduits d'autant).
import { enginSel } from './sel.js';
import { rng, clamp } from '../util.js';
import { CARS, carStats } from './cars.js';
import { REELLES } from './reelles.js';

// calage sur les vrais temps au tour : [accélération, adhérence, freins]
const CAL = { f1: [0.45, 0.45, 0.65], endu: [0.42, 0.42, 0.6], gt: [0.42, 0.42, 0.6], route: [0.42, 0.4, 0.54], camion: [0.42, 0.42, 0.54], rallye: [0.46, 0.4, 0.58], montagne: [0.46, 0.42, 0.6], raid: [0.46, 0.42, 0.58], tourisme: [0.43, 0.42, 0.6], petites: [0.42, 0.4, 0.54], popu: [0.42, 0.4, 0.54], motos: [0.42, 0.42, 0.56], glace: [0.46, 0.42, 0.58], insolite: [0.42, 0.42, 0.54], epoque: [0.42, 0.42, 0.54], kart: [0.42, 0.42, 0.54], drole: [0.42, 0.42, 0.54], caisse: [1, 0.42, 0.54] };
const V = (id, cls, body, name, maker, kmh, acc, grip, brk, df, mass, len, wid, off, blurb, x = {}) => ({ id, cls, body, name, maker, vmax: kmh / 6, acc: acc * CAL[cls][0], grip: grip * CAL[cls][1], brk: brk * CAL[cls][2], df, mass, len, wid, off, blurb, kmh: 6, hp: 100, price: 9000, race: true, ...x });
export const RACERS = [
  V('mono', 'f1', 'formula', 'Monoplace 26', 'Hybride, ailerons actifs', 342, 35, 44, 66, 0.8, 0.9, 5.4, 2.05, 0, 'Plus elle va vite, plus elle colle. Le contraire de la raison.'),
  V('turbo86', 'f1', 'formula80', 'Turbo 86', 'Mille chevaux et un levier', 338, 34, 40, 52, 0.5, 0.85, 4.9, 2.15, 0, 'Pneus énormes, moteur qui explose, aucune aide.'),
  V('junior', 'f1', 'formula', 'Monoplace Junior', 'Formule de promotion', 282, 27, 41, 54, 0.45, 0.8, 5.0, 1.95, 0, 'L\'école. On y apprend à freiner tard, puis à regretter.', { small: 1 }),
  V('hyper', 'endu', 'lmp', 'Hypercar', 'Prototype hybride', 334, 31, 42, 58, 0.6, 1.1, 5.0, 2.1, 0, 'Faite pour rouler vingt-quatre heures et gagner la vingt-quatrième.'),
  V('groupec', 'endu', 'groupc', 'Groupe C 88', 'Queue longue', 362, 30, 38, 50, 0.52, 1.05, 4.9, 2.1, 0, 'Une ligne droite de six kilomètres a été raccourcie à cause d\'elle.'),
  V('gtv8', 'gt', 'gt', 'GT Tonnerre', 'V8 à l\'avant', 288, 25, 38, 46, 0.3, 1.3, 4.7, 2.1, 0, 'Du bruit, du couple, et un arrière qui a ses idées.'),
  V('gtita', 'gt', 'super', 'GT Rossa', 'V6 central', 292, 26, 39, 47, 0.32, 1.2, 4.6, 2.1, 0, 'Elle tourne comme on signe : d\'un geste.'),
  V('gt9', 'gt', 'gt9', 'GT Neuf', 'Moteur derrière l\'essieu', 285, 27, 39, 50, 0.28, 1.15, 4.5, 2.05, 0, 'Le moteur est au mauvais endroit depuis soixante ans. Elle gagne quand même.'),
  V('clea', 'route', 'city', 'Cléa', 'Citadine cinq portes', 186, 14, 30, 33, 0, 0.9, 4.0, 1.9, 0.1, 'La petite française que tout le monde a conduite un jour.'),
  V('sept', 'route', 'suv', 'Sept-Mille', 'Familiale sept places', 204, 14.5, 28, 32, 0, 1.4, 4.7, 2.05, 0.25, 'Trois rangées de sièges, un coffre plein, et le chrono.'),
  V('route8', 'route', 'sedan', 'Grande Routière', 'Berline', 228, 17, 31, 36, 0, 1.2, 4.7, 2.0, 0.05, 'Confort, autoroute, et une surprise sous le pied droit.'),
  V('electrique', 'route', 'elec', 'Silence', 'Berline électrique', 262, 27, 32, 39, 0, 1.9, 4.9, 2.05, 0.05, 'Zéro à cent le temps de lire cette phrase. Aucun bruit pour te prévenir.', { elec: 1, air: 0, recent: true }),
  V('rs', 'route', 'rally', 'Compacte RS', 'Sportive de poche', 262, 22, 35, 42, 0.08, 1, 4.3, 2.0, 0.2, 'Une voiture normale le lundi, plus du tout le dimanche.'),
  V('deuche', 'route', 'deuche', 'Deux-Pattes', 'Populaire des champs', 118, 8.5, 24, 26, 0, 0.6, 3.8, 1.75, 0.6, 'Vingt-neuf chevaux. Penche beaucoup, tombe rarement.'),
  V('fourgon', 'route', 'van', 'Fourgon', 'Livraison express', 168, 11, 25, 29, 0, 1.7, 5.0, 2.1, 0.1, 'Le colis arrivera. Dans quel état, c\'est une autre question.'),
  V('tracteur', 'camion', 'truck', 'Tracteur 1100', 'Camion de course', 168, 16, 29, 33, 0, 4, 5.9, 2.5, 0.05, 'Cinq tonnes, onze cents chevaux, des freins refroidis à l\'eau.'),
  V('pompier', 'camion', 'fire', 'Premier Secours', 'Fourgon-pompe', 150, 13, 26, 30, 0, 4, 6.4, 2.5, 0.15, 'Priorité à droite, à gauche, et tout droit.'),
  V('wrc', 'rallye', 'wrc', 'Rallye 1', 'Hybride quatre roues motrices', 214, 27, 39, 46, 0.12, 1, 4.2, 2.05, 0.95, 'Elle passe mieux de travers que droite.'),
  V('groupeb', 'rallye', 'groupb', 'Groupe B', 'Interdite depuis 1986', 224, 29, 36, 42, 0.14, 0.95, 4.2, 2.1, 0.8, 'Cinq cents chevaux, une feuille de plastique, la foule au milieu.'),
  V('berlinette', 'rallye', 'berlinette', 'Berlinette bleue', 'Reine des cols', 208, 21, 36, 38, 0, 0.75, 3.9, 1.85, 0.7, 'Quarante centimètres de haut dans les souvenirs, un mètre treize en vrai.'),
  V('buggy', 'raid', 'buggy', 'Buggy des dunes', 'Deux roues motrices', 198, 21, 35, 38, 0, 1.1, 4.5, 2.3, 1, 'Des suspensions plus longues que le règlement.'),
  V('raid4', 'raid', 'raid', '4×4 de raid', 'Vainqueur du désert', 190, 22, 34, 38, 0, 1.4, 4.6, 2.2, 1, 'Trois roues de secours. Ce n\'est pas de la décoration.'),
  V('craid', 'raid', 'rtruck', 'Camion de raid', 'Assistance rapide', 156, 15, 29, 32, 0, 4, 6.4, 2.6, 1, 'Dix tonnes qui sautent les dunes. Laisse passer.'),
  V('bus', 'insolite', 'bus', 'Bus scolaire', 'Quarante-huit places', 134, 10, 25, 28, 0, 4.2, 8.2, 2.6, 0.15, 'Les enfants sont descendus à l\'arrêt précédent. En courant.'),
  V('moisson', 'insolite', 'moisson', 'Moissonneuse', 'Quatre mètres de coupe', 88, 12, 26, 30, 0, 4.8, 6.2, 3.5, 0.9, 'Pas rapide. Mais personne ne double.'),
  V('glaces', 'insolite', 'glaces', 'Camion de glaces', 'Deux boules, un cornet', 142, 11.5, 25, 29, 0, 1.9, 5.2, 2.2, 0.1, 'La musique ne s\'arrête jamais. On a tout essayé.'),
  V('moto', 'insolite', 'moto', 'Moto 1000', 'Quatre cylindres', 304, 37, 37, 40, 0.05, 0.34, 2.4, 0.95, 0, 'Rapide, fine, et rien autour. Évite les camions.'),
  V('sidecar', 'insolite', 'sidecar', 'Side-car', 'Pilote et singe', 236, 27, 39, 42, 0.12, 0.55, 3.1, 1.75, 0.1, 'Le passager n\'est pas là pour regarder le paysage.'),
  V('remorque', 'insolite', 'remorque', 'Break et caravane', 'Départ en vacances', 146, 10.5, 24, 26, 0, 2, 4.7, 2.05, 0.15, 'Trois enfants, un chien, et une caravane qui a ses propres projets.'),
  V('patrouille', 'insolite', 'police', 'Patrouille', 'Berline d\'interception', 248, 21, 35, 42, 0.05, 1.35, 4.8, 2.05, 0.15, 'Le gyrophare n\'ajoute pas de chevaux. Il ajoute de la place.'),
  V('torpedo', 'epoque', 'torpedo', 'Torpédo 1912', 'Démarrage à la manivelle', 96, 8, 22, 16, 0, 0.9, 3.9, 1.75, 0.6, 'Quatre-vingt-seize à l\'heure, assis à un mètre cinquante du sol, sans ceinture.'),
  V('bolide36', 'epoque', 'gp36', 'Bolide 1936', 'Grand Prix, seize cylindres', 296, 25, 27, 24, 0, 0.95, 4.6, 1.95, 0.1, 'Trois cents à l\'heure sur des pneus de vélo. Casque en toile.'),
  V('gp12', 'epoque', 'gp12', 'Grand Prix 1912', 'Quatorze litres de cylindrée', 168, 15, 26, 21, 0, 1.1, 4.4, 1.75, 0.62, 'Quatorze litres, quatre cylindres, zéro pitié. Le mécanicien assis à côté pompe l\'huile à la main.', { recent: true }),
  V('traction', 'epoque', 'traction', 'Traction 34', 'Berline noire', 132, 10, 28, 24, 0, 1.1, 4.5, 1.85, 0.3, 'Les gendarmes la voulaient. Les gangsters l\'avaient.'),
  V('kart', 'kart', 'kart', 'Kart 125', 'Boîte six vitesses', 178, 27, 44, 46, 0, 0.5, 2.7, 1.7, 0.1, 'Trois centimètres sous les fesses, et rien d\'autre entre toi et la route.'),
  V('superkart', 'kart', 'superkart', 'Superkart 250', 'Carénage et aileron', 206, 26, 41, 46, 0.12, 0.55, 3.0, 1.8, 0, 'Un kart qui a lu les livres de la Formule 1.'),
  V('kartloc', 'kart', 'kartloc', 'Kart de location', 'Numéro 14', 160, 23, 42, 44, 0, 0.75, 2.8, 1.85, 0.2, 'Des pare-chocs tout autour, un volant qui tire à gauche, et un moteur qui en a vu.'),
  V('baignoire', 'kart', 'baignoire', 'La Baignoire', 'Fonte émaillée', 170, 21, 43, 42, 0, 0.95, 2.9, 1.7, 0.25, 'Pieds griffus d\'origine. L\'eau chaude est en option.'),
  V('aeroglisseur', 'drole', 'aeroglisseur', 'Aéroglisseur', 'Zéro roue, une jupe', 158, 15, 20, 17, 0, 1.6, 5.2, 2.7, 1, 'Route, sable, neige ou boue : il ne voit pas la différence. Les virages non plus.', { sols: 'coussin', recent: true }),
  V('motoneige', 'drole', 'motoneige', 'Motoneige', 'Deux skis, une chenille', 172, 25, 31, 32, 0, 0.5, 3.1, 1.3, 1, 'Chez elle dans la poudreuse. Sur le goudron, elle fait des étincelles et des regrets.', { sols: 'ski', recent: true }),
  V('dameuse', 'drole', 'dameuse', 'Dameuse', 'Six mètres de chenilles', 86, 14, 31, 34, 0, 4.6, 6.4, 3.5, 1, 'Elle monte, elle descend, elle écrase. La nuit, d\'habitude.', { sols: 'chenille', recent: true }),
  V('quad', 'drole', 'quad', 'Quad 700', 'Quatre pneus ballon', 142, 21, 32, 34, 0, 0.55, 2.3, 1.4, 0.9, 'Interdit sur la plage, dans la forêt, sur la route et au bord du lac. Il y va quand même.', { recent: true }),
  V('agricole', 'drole', 'agricole', 'Tracteur des champs', 'Relevage et gyrophare', 94, 13, 27, 28, 0, 3.8, 4.5, 2.4, 0.95, 'Trois kilomètres de bouchon derrière lui, et la conscience tranquille.', { recent: true }),
  V('tuktuk', 'drole', 'tuktuk', 'Tuk-tuk', 'Trois roues et des franges', 106, 11, 24, 26, 0, 0.8, 3.2, 1.6, 0.35, 'Le prix se négocie avant de monter. La trajectoire aussi.', { recent: true }),
  V('golfette', 'drole', 'golfette', 'Voiturette de golf', 'Dix-huit trous', 88, 11.5, 28, 28, 0, 0.6, 2.8, 1.45, 0.45, 'Handicap : quarante-deux. Et encore, dans les descentes.', { recent: true }),
  V('fenwick', 'drole', 'fenwick', 'Chariot élévateur', 'Cariste de compétition', 76, 13, 33, 34, 0, 3.4, 3.7, 1.6, 0.05, 'Il tourne par l\'arrière, freine sec, et la caisse devant toi est fragile.', { recent: true }),
  V('tondeuse', 'drole', 'tondeuse', 'Tondeuse de course', 'Lames retirées', 80, 11, 28, 27, 0, 0.5, 2.5, 1.4, 0.6, 'Les voisins ne se plaignent plus du bruit. Ils parient.', { recent: true }),
  V('ailerons', 'epoque', 'fins', 'Grand Tourisme 59', 'Cabriolet deux tons', 188, 15, 24, 24, 0, 1.8, 5.6, 2.15, 0, 'Deux tonnes de chrome et des ailerons qui ne servent à rien.'),
  ...REELLES.map((r) => V(r.id, r.cls, r.body, r.name, r.maker, r.kmh, r.acc, r.grip, r.brk, r.df, r.mass, r.len, r.wid, r.off, r.blurb, r.x)),
];
// Caisses à savon : aucun moteur. caisse : [frottement, traînée assis, traînée couché, poussée au pied]. Elles ne servent qu'à la descente.
const K = (id, name, maker, acc, grip, brk, mass, len, wid, caisse, blurb) => V(id, 'caisse', id, name, maker, 132, acc, grip, brk, 0, mass, len, wid, 0.35, blurb, { caisse, kmh: 4, price: 0 });
export const CAISSES = [
  K('cagette', 'La Cagette', 'Planches et landau', 9, 47, 34, 0.45, 2.5, 1.5, [0.26, 0.0055, 0.0035, 1.1], 'Six planches, une ficelle, quatre roues de landau. Le prototype est aussi le modèle de série.'),
  K('cigare', 'Le Cigare', 'Profil en goutte d\'eau', 7.5, 40, 30, 0.4, 3.0, 1.3, [0.24, 0.0040, 0.0027, 0.9], 'Dessiné en soufflerie, dans la salle de bains. Rien ne va plus vite tout droit. Reste à tourner.'),
  K('canape', 'Le Canapé', 'Trois places, une lampe', 6.5, 44, 31, 0.95, 2.4, 1.7, [0.2, 0.0053, 0.0036, 0.8], 'Lourd, donc rapide en bas. La télécommande est coincée dans les coussins.'),
  K('tonneau', 'Le Tonneau', 'Chêne, vingt ans de cave', 8, 50, 33, 0.6, 2.4, 1.45, [0.27, 0.0052, 0.0036, 1], 'Le centre de gravité est bas. Celui du pilote aussi, depuis la dégustation.'),
  K('lit', 'Le Lit à roulettes', 'Bonnet fourni', 10.5, 48, 38, 0.55, 2.5, 1.55, [0.28, 0.0059, 0.0033, 1.35], 'Personne ne se couche aussi bien. Il s\'agit de se réveiller au bon moment.'),
];
// Les voitures de la Ferraille, désarmées, roulent aussi en course pure.
export const FERRAILLE = CARS.map((c) => ({ ...c, cls: 'ferraille', kmh: 4.6, off: 0.3, brk: 46, df: 0, race: true, plain: c }));
export const ALL = [...RACERS, ...FERRAILLE];
// Voitures du garage personnel et voiture de carrière, branchées par atelier.js.
const GARAGE = new Map();
export const setGarage = (L) => { GARAGE.clear(); for (const c of L) GARAGE.set(c.id, c); };
export const garageCars = () => [...GARAGE.values()].filter((c) => c.pieces || c.carriere);
export const racerById = (id) => GARAGE.get(id) || ALL.find((c) => c.id === id) || CAISSES.find((c) => c.id === id) || enginSel(id);
// Ce que valent les sols pour un engin sans roues : [vitesse, tenue] par revêtement, à la place du réglage commun.
const S = (route, terre, sable, neige, glace, boue, herbe) => { const q = ([v, g]) => ({ v, g }), R = q(route), T = q(terre), A = q(sable), N = q(neige), G = q(glace), B = q(boue), H = q(herbe); return [R, R, T, G, H, H, R, R, T, A, N, G, B, A, N]; };
export const SOLS = {
  coussin: S([1, 1], [1, 0.97], [0.98, 0.97], [1, 0.94], [1, 0.86], [0.97, 0.94], [0.94, 0.92]),
  ski: S([0.66, 0.62], [0.8, 0.7], [0.78, 0.68], [1.08, 1], [1.04, 0.72], [0.8, 0.66], [0.8, 0.72]),
  clous: S([0.9, 0.74], [0.94, 0.84], [0.92, 0.78], [1, 0.86], [1, 0.84], [0.94, 0.8], [0.9, 0.74]), // des clous par centaines : le contraire d'une voiture de route
  chenille: S([0.92, 0.86], [1, 0.96], [0.98, 0.94], [1.05, 1.02], [1, 0.8], [0.98, 0.92], [0.98, 0.92]),
};
// Effet des pièces montées sur les qualités d'origine.
const regler = (s, k) => (k ? { ...s, vmax: s.vmax * k.v, acc: s.acc * k.a, grip: s.grip * k.g, brk: (s.brk || 46) * k.b, df: (s.df || 0) + k.df, hp: s.hp * k.hp, mass: s.mass * k.mass, off: k.off, nit: k.nit } : s);
export const CLASSES = {
  f1: { name: 'Monoplaces', cat: ['f1', 'legende', 'perdu', 'rue'] }, endu: { name: 'Endurance', cat: ['legende', 'perdu', 'f1'] }, gt: { name: 'GT', cat: ['legende', 'perdu', 'f1', 'dur', 'rue', 'col', 'vraie', 'cote'] }, tourisme: { name: 'Tourisme', cat: ['legende', 'perdu', 'f1', 'dur', 'rue'] }, petites: { name: 'Petites sportives', cat: ['dur', 'rallye', 'rue', 'col', 'vraie', 'cote'] }, popu: { name: 'Populaires', cat: ['dur', 'rallye', 'rue', 'col'] }, route: { name: 'De la rue', cat: ['f1', 'legende', 'perdu', 'rallye', 'dur', 'rue', 'col', 'cote'] },
  motos: { name: 'Motos de course', cat: ['legende', 'perdu', 'f1', 'rue', 'vraie'] }, glace: { name: 'Glace', cat: ['glace'] },
  camion: { name: 'Camions', cat: ['f1', 'legende', 'perdu'] }, rallye: { name: 'Rallye', cat: ['rallye', 'rx', 'glace', 'dur', 'col', 'vraie', 'cote'] }, montagne: { name: 'Course de côte', cat: ['col', 'cote', 'vraie'] }, raid: { name: 'Rallye-raid', cat: ['raid', 'rallye'] }, ferraille: { name: 'Ferraille', cat: ['ferraille', 'dur', 'f1', 'legende', 'perdu'] },
  insolite: { name: 'Insolites', cat: [] }, drole: { name: 'Drôles d\'engins', cat: [] }, epoque: { name: 'D\'époque', cat: [] }, kart: { name: 'Karts', cat: ['kart'] },
};

export const TUNE = {
  engine: { name: 'Moteur', max: 5, desc: 'Vitesse de pointe et reprises', labels: ['D\'origine', 'Cartographie', 'Échappement libre', 'Admission course', 'Suralimentation', 'Bloc usine'] },
  tires: { name: 'Adhérence', max: 5, desc: 'Vitesse en virage', labels: ['Série', 'Géométrie réglée', 'Amortisseurs', 'Barres de course', 'Trains larges', 'Châssis usine'] },
  brakes: { name: 'Freins', max: 5, desc: 'Distance de freinage', labels: ['Série', 'Plaquettes', 'Durites aviation', 'Gros disques', 'Étriers six pistons', 'Carbone'] },
  boost: { name: 'Boost', max: 5, desc: 'Réserve d\'énergie et aérodynamique', labels: ['Série', 'Batterie légère', 'Récupération', 'Lame avant', 'Fond plat', 'Pack usine'] },
};
export const TUNE0 = { engine: 0, tires: 0, brakes: 0, boost: 0 };
// La ferraille est taillée pour ses petits circuits (4,6 km/h par unité). Sur les grands, à 6 km/h par unité,
// elle reprend sa vraie place dans la hiérarchie : [pointe, reprises, tenue, freins].
const GRAND = [4.6 / 6, 0.38, 0.29, 0.5];
export const kmhDe = (car, big) => (big && (car.plain || !car.kmh) ? 6 : car.kmh || 4.6);
export const raceStats = (car, up = {}, big = false) => regler(origine(car, up, big), car.k);
function origine(car, up, big) {
  if (car.plain) { const [mv, ma, mg, mb] = big ? GRAND : [1, 1, 1, 1], s = carStats(car.plain, { engine: 2, tires: 2, armor: 0, gun: 0 }), e = up.engine || 0, t = up.tires || 0; return { ...s, vmax: s.vmax * (1 + 0.012 * e) * mv, acc: s.acc * (1 + 0.035 * e) * ma, grip: s.grip * (1 + 0.022 * t) * mg, brk: 46 * (1 + 0.05 * (up.brakes || 0)) * mb, df: 0.03 * (up.boost || 0), hp: 100, off: car.off }; }
  const e = up.engine || 0, t = up.tires || 0, b = up.brakes || 0, a = up.boost || 0;
  // les petits circuits sont à l'échelle du jeu d'origine : tout y est deux fois plus vif
  const m = big ? 1 : 2, q = big ? 1 : 1.55;
  return { vmax: car.vmax * (1 + 0.014 * e), acc: car.acc * (1 + 0.04 * e) * m, grip: car.grip * (1 + 0.024 * t) * m, brk: car.brk * (1 + 0.05 * b) * q, df: car.df + (car.df ? 0.035 : 0.015) * a, air: car.air, mass: car.mass, hp: 100, gun: 0, gunDmg: 0, gunRate: 1, off: car.off, sols: SOLS[car.sols], caisse: car.caisse };
}

// Même véhicule, mais avec de la tôle à perdre et parfois une mitrailleuse : combat, poursuite, règles.
export const fightStats = (car, up = {}, big = false) => regler(combat(car, up, big), car.k);
function combat(car, up, big) {
  if (car.plain) { const s = carStats(car.plain, up); return big ? { ...s, vmax: s.vmax * GRAND[0], acc: s.acc * GRAND[1], grip: s.grip * GRAND[2], brk: 46 * GRAND[3], off: car.off } : { ...s, off: car.off }; }
  const s = origine(car, { engine: up.engine || 0, tires: up.tires || 0, brakes: 2, boost: 1 }, big), g = carStats(CARS[0], { gun: up.gun || 0 }); return { ...s, hp: clamp(55 + 55 * car.mass, 70, 280) * (1 + 0.24 * (up.armor || 0)), gun: g.gun, gunDmg: g.gunDmg, gunRate: g.gunRate };
}

// Plateau : les seize de la Ferraille, puis des renforts venus d'ailleurs.
export const EXTRA = [['iris', 'Iris Tangente', '#0ea5a0', '#fef3c7', 'fleche', 0.96], ['milan', 'Milan Corde', '#1e3a8a', '#fbbf24', 'bandes', 0.94], ['ayla', 'Ayla Zéphyr', '#dc2626', '#f8fafc', 'eclair', 0.98], ['oskar', 'Oskar Vrille', '#f97316', '#111827', 'cible', 0.91], ['lou', 'Lou Bitume', '#7c3aed', '#e0f2fe', 'croix', 0.89], ['tomas', 'Tomás Apex', '#15803d', '#fde047', 'damier', 0.93], ['keiko', 'Keiko Dérive', '#e11d48', '#fdf2f8', 'fleche', 0.95], ['abel', 'Abel Turbine', '#0f172a', '#38bdf8', 'bandes', 0.9]].map(([id, name, color, c2, pattern, skill]) => ({ id, name, color, helmet: [color, c2, '#111', pattern], skill, aggr: 0.3 }));
// Ce que vaut un engin, en gros, pour ne mettre face à face que des voitures qui peuvent se battre.
const NIV = new Map(), force = (s) => (s.vmax / 40) ** 0.3 * (s.acc / 11) ** 0.3 * (s.grip / 16) ** 0.4;
export const niveau = (c) => { if (c.k) return force(raceStats(c, {}, true)); if (!NIV.has(c.id)) NIV.set(c.id, force(raceStats(c, {}, true))); return NIV.get(c.id); };
// Les mieux assorties d'une liste : au moins `n`, et tout ce qui reste à moins de `e` d'écart.
export function assorties(car, L, n = 4, e = 0.09) { const v = niveau(car), D = L.map((c) => [Math.abs(niveau(c) / v - 1), c]).sort((a, b) => a[0] - b[0]); return D.filter(([d], i) => i < n || d < e).map(([, c]) => c); }
export const rivauxDe = (car) => assorties(car, ALL.filter((c) => c.cls === car.cls && (!c.gendarme || c === car))); // personne ne veut de gendarmes sur la grille
// Une vraie voiture garde ses couleurs de course, sauf si une autre au départ les porte déjà.
export const habit = (c, d, pris) => { if (!c.liv || pris.has(c.id)) return d; pris.add(c.id); return { ...d, color: c.liv[0], color2: c.liv[1], pattern: c.liv[2], num: c.liv[3] }; };
export const PTS_GP = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export function field(drivers, n, R) { return R.shuffle([...drivers, ...EXTRA]).slice(0, n); }
// Prépare les adversaires d'une course pure. `lv` : niveau de préparation 0..5, `pace` : allure générale.
export function rivals(L, car, { lv = 2, pace = 1, seed = 1, mixed = null, big = true } = {}) {
  const R = rng(seed), pris = new Set([car.id]); return L.map((d, i) => {
    const k = mixed ? R.pick(mixed) : car, u = {}; for (const q in TUNE) u[q] = clamp(Math.round(lv + R.range(-1, 0.8)), 0, 5); const s = raceStats(k, u, big), f = pace * (0.955 + 0.045 * clamp((d.skill - 0.7) / 0.28, 0, 1));
    return { did: d.id, name: d.name, ...habit(k, { color: d.color, color2: d.helmet[1], pattern: d.helmet[3], num: 2 + i * 4 + (i % 3) }, pris), car: k, up: { ...u, gun: 0, armor: 0 }, stats: { ...s, vmax: s.vmax * (0.5 + 0.5 * f), acc: s.acc * f, grip: s.grip * f }, skill: clamp(d.skill, 0.74, 1.02), aggr: 0.2, slot: i };
  });
}
