// Disciplines sans armes : véhicules, réglages et engagés.
// Ici 1 unité/s = 6 km/h affichés (les grands circuits sont réduits d'autant).
import { rng, clamp } from '../util.js';
import { CARS, carStats } from './cars.js';

// calage sur les vrais temps au tour : [accélération, adhérence, freins]
const CAL = { f1: [0.45, 0.45, 0.65], endu: [0.42, 0.42, 0.6], gt: [0.42, 0.42, 0.6], route: [0.42, 0.4, 0.54], camion: [0.42, 0.42, 0.54], rallye: [0.46, 0.4, 0.58], raid: [0.46, 0.42, 0.58] };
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
];
// Les voitures de la Ferraille, désarmées, roulent aussi en course pure.
export const FERRAILLE = CARS.map((c) => ({ ...c, cls: 'ferraille', kmh: 4.6, off: 0.3, brk: 46, df: 0, race: true, plain: c }));
export const ALL = [...RACERS, ...FERRAILLE];
export const racerById = (id) => ALL.find((c) => c.id === id);
export const CLASSES = {
  f1: { name: 'Monoplaces', cat: ['f1', 'legende'] }, endu: { name: 'Endurance', cat: ['legende', 'f1'] }, gt: { name: 'Grand tourisme', cat: ['legende', 'f1'] }, route: { name: 'Voitures de tous les jours', cat: ['f1', 'legende', 'rallye'] },
  camion: { name: 'Camions', cat: ['f1', 'legende'] }, rallye: { name: 'Rallye', cat: ['rallye'] }, raid: { name: 'Rallye-raid', cat: ['raid', 'rallye'] }, ferraille: { name: 'Ferraille désarmée', cat: ['ferraille', 'f1', 'legende'] },
};

export const TUNE = {
  engine: { name: 'Moteur', max: 5, desc: 'Vitesse de pointe et reprises', labels: ['D\'origine', 'Cartographie', 'Échappement libre', 'Admission course', 'Suralimentation', 'Bloc usine'] },
  tires: { name: 'Adhérence', max: 5, desc: 'Vitesse en virage', labels: ['Série', 'Géométrie réglée', 'Amortisseurs', 'Barres de course', 'Trains larges', 'Châssis usine'] },
  brakes: { name: 'Freins', max: 5, desc: 'Distance de freinage', labels: ['Série', 'Plaquettes', 'Durites aviation', 'Gros disques', 'Étriers six pistons', 'Carbone'] },
  boost: { name: 'Boost', max: 5, desc: 'Réserve d\'énergie et aérodynamique', labels: ['Série', 'Batterie légère', 'Récupération', 'Lame avant', 'Fond plat', 'Pack usine'] },
};
export const TUNE0 = { engine: 0, tires: 0, brakes: 0, boost: 0 };
export function raceStats(car, up = {}, big = false) {
  if (car.plain) { const m = big ? 0.5 : 1, s = carStats(car.plain, { engine: 2, tires: 2, armor: 0, gun: 0 }), e = up.engine || 0, t = up.tires || 0; return { ...s, vmax: s.vmax * (1 + 0.012 * e), acc: s.acc * (1 + 0.035 * e) * m, grip: s.grip * (1 + 0.022 * t) * m, brk: 46 * (1 + 0.05 * (up.brakes || 0)) * (big ? 0.62 : 1), df: 0.03 * (up.boost || 0), hp: 100, off: car.off }; }
  const e = up.engine || 0, t = up.tires || 0, b = up.brakes || 0, a = up.boost || 0;
  return { vmax: car.vmax * (1 + 0.014 * e), acc: car.acc * (1 + 0.04 * e), grip: car.grip * (1 + 0.024 * t), brk: car.brk * (1 + 0.05 * b), df: car.df + (car.df ? 0.035 : 0.015) * a, mass: car.mass, hp: 100, gun: 0, gunDmg: 0, gunRate: 1, off: car.off };
}

// Plateau : les seize de la Ferraille, puis des renforts venus d'ailleurs.
export const EXTRA = [['iris', 'Iris Tangente', '#0ea5a0', '#fef3c7', 'fleche', 0.96], ['milan', 'Milan Corde', '#1e3a8a', '#fbbf24', 'bandes', 0.94], ['ayla', 'Ayla Zéphyr', '#dc2626', '#f8fafc', 'eclair', 0.98], ['oskar', 'Oskar Vrille', '#f97316', '#111827', 'cible', 0.91], ['lou', 'Lou Bitume', '#7c3aed', '#e0f2fe', 'croix', 0.89], ['tomas', 'Tomás Apex', '#15803d', '#fde047', 'damier', 0.93], ['keiko', 'Keiko Dérive', '#e11d48', '#fdf2f8', 'fleche', 0.95], ['abel', 'Abel Turbine', '#0f172a', '#38bdf8', 'bandes', 0.9]].map(([id, name, color, c2, pattern, skill]) => ({ id, name, color, helmet: [color, c2, '#111', pattern], skill, aggr: 0.3 }));
export const PTS_GP = [25, 18, 15, 12, 10, 8, 6, 4, 2, 1];
export function field(drivers, n, R) { return R.shuffle([...drivers, ...EXTRA]).slice(0, n); }
// Prépare les adversaires d'une course pure. `lv` : niveau de préparation 0..5, `pace` : allure générale.
export function rivals(L, car, { lv = 2, pace = 1, seed = 1, mixed = null, big = true } = {}) {
  const R = rng(seed); return L.map((d, i) => {
    const k = mixed ? R.pick(mixed) : car, u = {}; for (const q in TUNE) u[q] = clamp(Math.round(lv + R.range(-1, 0.8)), 0, 5); const s = raceStats(k, u, big), f = pace * (0.955 + 0.045 * clamp((d.skill - 0.7) / 0.28, 0, 1));
    return { did: d.id, name: d.name, color: d.color, color2: d.helmet[1], pattern: d.helmet[3], num: 2 + i * 4 + (i % 3), car: k, up: { ...u, gun: 0, armor: 0 }, stats: { ...s, vmax: s.vmax * (0.5 + 0.5 * f), acc: s.acc * f, grip: s.grip * f }, skill: clamp(d.skill, 0.74, 1.02), aggr: 0.2, slot: i };
  });
}
