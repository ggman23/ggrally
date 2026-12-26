// Véhicules, améliorations et matériel de course.
// vmax en unités/s (×3,6 ≈ km/h affichés), acc et grip en u/s².
export const CARS = [
  { id: 'puce', name: 'Puce', maker: 'Citadine bricolée', price: 0, vmax: 33, acc: 17, grip: 38, hp: 75, mass: 0.85, len: 3.7, wid: 1.9, body: 'hatch',
    blurb: 'Trois portes, deux d\'origine. Elle tourne court et pardonne beaucoup.', upg: 260 },
  { id: 'mistral', name: 'Mistral', maker: 'Coupé de rallye', price: 4200, vmax: 38, acc: 20.5, grip: 44, hp: 90, mass: 1, len: 4.2, wid: 2.0, body: 'rally',
    blurb: 'Née pour la terre battue. Vive, nerveuse, un peu mince de tôle.', upg: 700 },
  { id: 'taureau', name: 'Taureau 57', maker: 'Pick-up de chantier', price: 11500, vmax: 40.5, acc: 21, grip: 42, hp: 145, mass: 1.7, len: 4.8, wid: 2.25, body: 'pickup',
    blurb: 'Il ne contourne pas les problèmes. Il les pousse dans le mur.', upg: 1500 },
  { id: 'baronne', name: 'Baronne V8', maker: 'Grosse cylindrée', price: 24000, vmax: 45.5, acc: 24.5, grip: 45, hp: 120, mass: 1.3, len: 4.9, wid: 2.15, body: 'muscle',
    blurb: 'Un compresseur qui dépasse du capot et aucune envie de freiner.', upg: 2800 },
  { id: 'orage', name: 'Orage GT', maker: 'Berlinette', price: 48000, vmax: 50, acc: 28, grip: 53, hp: 125, mass: 1.15, len: 4.5, wid: 2.15, body: 'super',
    blurb: 'Basse, large, collée au sol. Les autres ne voient que ses feux.', upg: 5200 },
  { id: 'leviathan', name: 'Léviathan', maker: 'Prototype blindé', price: 92000, vmax: 53.5, acc: 31, grip: 56, hp: 185, mass: 1.6, len: 5.0, wid: 2.35, body: 'proto',
    blurb: 'Personne ne sait qui l\'a construit. Personne n\'ose demander.', upg: 9000 },
];
// Véhicule du champion, non vendu.
export const BOSS_CAR = { id: 'fourriere', name: 'La Fourrière', maker: 'Dépanneuse de siège', price: 0, vmax: 52.5, acc: 29, grip: 54, hp: 300, mass: 2.4, len: 5.8, wid: 2.5, body: 'tow', blurb: '', upg: 9000 };
export const carById = (id) => (id === BOSS_CAR.id ? BOSS_CAR : CARS.find((c) => c.id === id));

export const UPGRADES = {
  engine: { name: 'Moteur', max: 4, desc: 'Vitesse de pointe et reprises', labels: ['D\'origine', 'Admission directe', 'Arbre à cames', 'Double turbo', 'Bloc de compétition'] },
  tires: { name: 'Pneus', max: 4, desc: 'Adhérence et passage en courbe', labels: ['Rechapés', 'Route', 'Sport', 'Semi-slicks', 'Gomme tendre'] },
  armor: { name: 'Blindage', max: 4, desc: 'Résistance aux balles et aux chocs', labels: ['Tôle nue', 'Renforts', 'Plaques rivetées', 'Acier double', 'Caisson'] },
  gun: { name: 'Mitrailleuse', max: 3, desc: 'Dégâts par balle et cadence', labels: ['Simple', 'Jumelée', 'Gros calibre', 'Rotative'] },
};
const MULT = [1, 2.1, 3.6, 5.6];
export const upgradePrice = (car, kind, lvl) => Math.round((car.upg * MULT[lvl] * (kind === 'gun' ? 1.25 : 1)) / 10) * 10;

export const ITEMS = {
  spikes: { name: 'Éperon', desc: 'Pointes avant : les percussions font très mal.', price: 0.5 },
  fuel: { name: 'Kérosène', desc: 'Nitro deux fois plus longue, mais le moteur souffre.', price: 0.4 },
  kit: { name: 'Kit de secours', desc: 'Répare 40 % en pleine course, une seule fois.', price: 0.6 },
};
// Une recharge de l'arme spéciale : prix relatif et nombre de charges.
export const ARMOIRE = { mine: [0.35, 4], huile: [0.35, 4], fumee: [0.4, 3], harpon: [0.45, 4], belier: [0.5, 3], onde: [0.55, 3], tourelle: [0.65, 3], missile: [0.7, 3] };
// Le prix du matériel suit la catégorie de la voiture.
export const itemPrice = (item, car) => Math.round((200 + car.price * 0.045) * (ARMOIRE[item]?.[0] ?? ITEMS[item].price) * 2 / 10) * 10;

export function carStats(car, up = {}) {
  const e = up.engine || 0, t = up.tires || 0, a = up.armor || 0, g = up.gun || 0;
  return {
    vmax: car.vmax * (1 + 0.035 * e), acc: car.acc * (1 + 0.075 * e), grip: car.grip * (1 + 0.065 * t),
    hp: car.hp * (1 + 0.24 * a), mass: car.mass * (1 + 0.05 * a),
    gunDmg: [1.5, 1.9, 2.9, 2.7][g], gunRate: [8, 10, 9, 15][g], gun: g,
  };
}
export const carValue = (car, up) => {
  let v = car.price * 0.6 + (car.id === 'puce' ? 150 : 0);
  for (const k in UPGRADES) for (let l = 0; l < (up[k] || 0); l++) v += upgradePrice(car, k, l) * 0.45;
  return Math.round(v / 10) * 10;
};
