// Pièces détachées : moteurs de tous les engins du jeu, roues, freins, ailerons, blindages, nitro.
// Moteur : [chevaux, kilos, couple relatif, nom]. Chaque engin donne le sien, plus trois curiosités.
import { REELLES } from './reelles.js';

export const MOTEURS = {
  mono: [1000, 150, 1, 'V6 hybride de Grand Prix'], turbo86: [1150, 160, 0.92, 'Turbo de 1986'], junior: [620, 120, 1, 'V6 de promotion'],
  hyper: [680, 170, 1.05, 'V6 hybride d\'endurance'], groupec: [820, 210, 0.95, 'Six à plat double turbo'],
  gtv8: [640, 230, 1.05, 'V8 de GT'], gtita: [670, 180, 1, 'V6 central italien'], gt9: [590, 185, 1.02, 'Six à plat atmosphérique'],
  clea: [115, 95, 1, 'Quatre cylindres de citadine'], sept: [180, 150, 1.05, 'Diesel de familiale'], route8: [225, 145, 1, 'Quatre cylindres de berline'], rs: [320, 140, 1.05, 'Quatre cylindres de sportive'], deuche: [29, 45, 1, 'Bicylindre à air'], fourgon: [150, 160, 1.1, 'Diesel de fourgon'],
  tracteur: [1100, 850, 1.15, 'Diesel de course, treize litres'], pompier: [300, 620, 1.15, 'Diesel de fourgon-pompe'],
  wrc: [500, 130, 1.12, 'Bloc hybride de rallye'], groupeb: [540, 135, 1.05, 'Cinq cylindres turbo'], berlinette: [170, 110, 1, 'Quatre cylindres à carburateurs'],
  buggy: [400, 190, 1.05, 'V8 de buggy'], raid4: [400, 220, 1.1, 'V6 de raid'], craid: [1000, 900, 1.15, 'Diesel de camion de raid'],
  bus: [240, 580, 1.15, 'Diesel d\'autobus'], moisson: [410, 650, 1.2, 'Diesel agricole'], glaces: [140, 150, 1, 'Quatre cylindres de camionnette'], moto: [215, 62, 1, 'Quatre cylindres de moto'], sidecar: [210, 65, 1, 'Quatre cylindres de side-car'], remorque: [145, 140, 1, 'Quatre cylindres de break'], patrouille: [380, 200, 1.05, 'V8 d\'interception'],
  gp12: [140, 420, 1.2, 'Quatre cylindres de quatorze litres'], torpedo: [25, 120, 1.1, 'Quatre cylindres à manivelle'], bolide36: [520, 270, 1, 'Seize cylindres à compresseur'], traction: [56, 110, 1, 'Quatre cylindres d\'avant-guerre'], ailerons: [325, 310, 1.1, 'V8 de paquebot'],
  puce: [105, 90, 1, 'Quatre cylindres bricolé'], mistral: [230, 120, 1.02, 'Quatre cylindres de rallye'], taureau: [290, 240, 1.12, 'Six en ligne de pick-up'], baronne: [460, 260, 1.1, 'V8 à compresseur'], orage: [560, 200, 1.02, 'V10 de berlinette'], leviathan: [800, 300, 1.05, 'V12 sans plaque'],
  electrique: [430, 240, 1.2, 'Moteur électrique de berline'], aeroglisseur: [190, 170, 1, 'Turbine de coussin d\'air'], motoneige: [165, 60, 1, 'Deux temps de motoneige'], dameuse: [420, 640, 1.2, 'Diesel de dameuse'], quad: [75, 48, 1, 'Monocylindre de quad'], agricole: [180, 520, 1.2, 'Diesel de tracteur'], tuktuk: [12, 30, 1, 'Monocylindre de tuk-tuk'], golfette: [6, 40, 1.2, 'Moteur électrique de golfette'], fenwick: [60, 260, 1.2, 'Moteur de chariot élévateur'],
  tondeuse: [14, 22, 1, 'Moteur de tondeuse'], elec: [480, 260, 1.45, 'Moteur électrique'], reacteur: [2400, 380, 0.26, 'Réacteur d\'avion'],
};
// les vraies voitures de course : leur moteur et leur prix se déduisent de leur fiche
const GAMME = { rallye: [30000, 70], raid: [30000, 70], montagne: [60000, 80], endu: [60000, 75], gt: [45000, 60], f1: [80000, 75], tourisme: [40000, 65], petites: [9000, 90], popu: [3000, 110], motos: [25000, 320], route: [12000, 190], glace: [35000, 70] };
export const DE_LEGENDE = new Set(REELLES.map((c) => c.id));
for (const c of REELLES) MOTEURS[c.id] = [c.x.ch, c.id === 'kamaz' ? 900 : Math.round(70 + c.x.ch * 0.13 + (c.x.elec ? 90 : 0)), c.x.elec ? 1.2 : 1.02, `Moteur de ${c.name}`];
export const CURIEUX = ['tondeuse', 'elec', 'reacteur'];
// Prix d'un engin complet, neuf, en primes.
export const PRIX = {
  mono: 150000, turbo86: 135000, junior: 62000, hyper: 125000, groupec: 112000, gtv8: 72000, gtita: 78000, gt9: 74000, clea: 5200, sept: 9500, route8: 14500, rs: 24000, deuche: 3600, fourgon: 7000, tracteur: 58000, pompier: 26000, wrc: 66000, groupeb: 70000, berlinette: 27000, buggy: 36000, raid4: 46000, craid: 60000,
  bus: 15000, moisson: 19000, glaces: 8500, moto: 18000, sidecar: 20000, remorque: 7600, patrouille: 25000, torpedo: 9000, gp12: 42000, bolide36: 76000, electrique: 38000, aeroglisseur: 22000, motoneige: 16000, dameuse: 27000, quad: 8000, agricole: 13000, tuktuk: 4400, golfette: 3900, fenwick: 8200, tondeuse: 2400, traction: 10500, ailerons: 21000, puce: 4200, mistral: 14000, taureau: 17000, baronne: 32000, orage: 56000, leviathan: 98000,
};
for (const c of REELLES) { const [a, b] = GAMME[c.cls]; PRIX[c.id] = Math.round((a + b * c.x.ch) / 1000) * 1000; }
// v pointe, a reprises, g tenue sur route, b freins, off aptitude hors bitume, df appui, hp solidité, nit débit de nitro.
export const ROUES = {
  serie: { name: 'Pneus de série', prix: 300, desc: 'Ni bons ni mauvais, et déjà payés.' },
  fines: { name: 'Pneus fins', prix: 900, v: 1.035, g: 0.9, kg: -12, desc: 'Moins de résistance : plus de pointe, moins de tenue.' },
  mixte: { name: 'Pneus mixtes', prix: 1200, g: 0.975, off: 0.3, desc: 'Un pied sur la route, l\'autre dans le chemin.' },
  sport: { name: 'Pneus sport', prix: 1400, g: 1.05, off: -0.08, desc: 'Mieux partout sur le bitume.' },
  crampons: { name: 'Crampons', prix: 1800, g: 0.91, off: 0.62, desc: 'Faits pour la terre, la neige et le sable. Flous sur route.' },
  large: { name: 'Trains larges', prix: 2600, v: 0.985, g: 1.09, off: -0.12, kg: 18, desc: 'Deux fois plus de gomme par terre.' },
  ballon: { name: 'Roues géantes', prix: 3600, v: 0.96, a: 0.95, g: 0.94, off: 0.5, kg: 90, desc: 'Elles roulent sur presque tout.' },
  slick: { name: 'Slicks', prix: 4200, g: 1.14, off: -0.35, desc: 'Collés au bitume, perdus ailleurs.' },
};
export const FREINS = {
  serie: { name: 'Freins de série', prix: 200, desc: 'Ils ralentissent. C\'est déjà ça.' },
  sport: { name: 'Disques ventilés', prix: 1600, b: 1.12, desc: 'Freinent plus tard, plus longtemps.' },
  course: { name: 'Étriers de course', prix: 5200, b: 1.25, desc: 'La pédale devient un mur.' },
  carbone: { name: 'Freins en carbone', prix: 12000, b: 1.4, kg: -14, desc: 'Ceux des Grands Prix.' },
};
export const AILES = {
  rien: { name: 'Pas d\'aileron', prix: 0, desc: 'Ligne d\'origine.' },
  becquet: { name: 'Becquet', prix: 700, df: 0.05, desc: 'Un peu d\'appui, beaucoup de style.' },
  aileron: { name: 'Aileron réglable', prix: 3200, df: 0.13, v: 0.98, desc: 'Colle dans les courbes rapides.' },
  carene: { name: 'Carénage', prix: 5200, v: 1.04, desc: 'Fond plat et joues : tout pour la pointe.' },
  enorme: { name: 'Planche à repasser', prix: 7800, df: 0.24, v: 0.945, desc: 'Un appui de course, et la prise au vent d\'une armoire.' },
};
export const BLINDES = {
  rien: { name: 'Pas de blindage', prix: 0, desc: 'De la tôle, sans plus.' },
  arceau: { name: 'Arceau', prix: 900, hp: 1.15, kg: 40, desc: 'La cage qui sauve les tonneaux.' },
  plaques: { name: 'Plaques rivetées', prix: 2600, hp: 1.35, kg: 140, desc: 'Du solide sur les flancs.' },
  acier: { name: 'Acier double', prix: 6400, hp: 1.62, kg: 320, desc: 'Encaisse beaucoup, pèse autant.' },
  char: { name: 'Caisson de char', prix: 14000, hp: 2.05, kg: 720, desc: 'Presque indestructible. Presque immobile.' },
};
export const NITROS = {
  rien: { name: 'Réserve de série', prix: 0, desc: 'La nitro de tout le monde.' },
  bouteille: { name: 'Grande bouteille', prix: 1500, nit: 0.75, kg: 15, desc: 'Un tiers de nitro en plus.' },
  double: { name: 'Double bouteille', prix: 4800, nit: 0.55, kg: 32, desc: 'Presque deux fois plus longue.' },
};
export const POSTES = { moteur: 'Moteur', roues: 'Roues', freins: 'Freins', aile: 'Aileron', blinde: 'Blindage', nitro: 'Nitro' };
export const RAYON = { roues: ROUES, freins: FREINS, aile: AILES, blinde: BLINDES, nitro: NITROS };

// Peinture et décoration.
export const TEINTES = ['#d9280f', '#ff7a1a', '#ffc814', '#5fae2e', '#0f7a4a', '#19c3b2', '#1f5fd6', '#16306e', '#7a35c9', '#ff5fa2', '#8a2b1c', '#6b4a2f', '#f3efe6', '#9aa0a6', '#45494f', '#17181a'];
export const MOTIFS = { uni: 'Uni', bandes: 'Bandes', fleche: 'Flèches', eclair: 'Éclair', damier: 'Damier', cible: 'Cible', croix: 'Croix', rivets: 'Pare-chocs', flammes: 'Flammes', camo: 'Camouflage', degrade: 'Dégradé', tigre: 'Tigre', moitie: 'Deux tons' };
export const JANTES = { '': 'D\'origine', '#c9ccd1': 'Argent', '#d8b24a': 'Or', '#17181a': 'Noir', '#f3efe6': 'Blanc', '#d9280f': 'Rouge', '#1f5fd6': 'Bleu', '#5fae2e': 'Vert', '#ff5fa2': 'Rose', '#c9764a': 'Cuivre', '#6f7fb8': 'Titane bleui' };
export const NEONS = { '': 'Aucun', '#ff2a4a': 'Rouge', '#ff9a1a': 'Orange', '#a6ff3a': 'Vert', '#29e0ff': 'Cyan', '#4a6bff': 'Bleu', '#c64aff': 'Violet', '#ff4ac0': 'Rose', '#fff4d6': 'Blanc', '#7a1aff': 'Ultraviolet' };
export const AUTOCOLLANTS = { etoile: 'Étoile', eclair: 'Éclair', coeur: 'Cœur', crane: 'Crâne', flamme: 'Flamme', dents: 'Dents', oeil: 'Yeux', pique: 'As de pique', patte: 'Patte', couronne: 'Couronne', cible: 'Cible', laurier: 'Laurier', coupe: 'Coupe', cent: 'Cent', nom: 'Ton nom' };
export const ZONES = { capot: 'Capot', toit: 'Toit', coffre: 'Arrière', flancs: 'Flancs' };
