// Les grands cols : de vraies routes de montagne, du bas au sommet. Les relevés sont dans js/data/cols/, fabriqués par tools/cols.py.
// som : altitude du sommet ; d : difficulté de 1 à 5 ; sol : revêtement, [nom, début, fin] en part de la montée quand il change.
import alpe from './cols/alpe.js';
import tourmalet from './cols/tourmalet.js';
import ventoux from './cols/ventoux.js';
import galibier from './cols/galibier.js';
import izoard from './cols/izoard.js';
import aubisque from './cols/aubisque.js';
import madeleine from './cols/madeleine.js';
import montvernier from './cols/montvernier.js';
import planche from './cols/planche.js';
import iseran from './cols/iseran.js';
import bonette from './cols/bonette.js';
import peyresourde from './cols/peyresourde.js';
import stelvio from './cols/stelvio.js';
import mortirolo from './cols/mortirolo.js';
import zoncolan from './cols/zoncolan.js';
import gavia from './cols/gavia.js';
import lavaredo from './cols/lavaredo.js';
import finestre from './cols/finestre.js';
import angliru from './cols/angliru.js';
import covadonga from './cols/covadonga.js';
import calobra from './cols/calobra.js';
import veleta from './cols/veleta.js';
import turini from './cols/turini.js';
import bavella from './cols/bavella.js';
import ballon from './cols/ballon.js';
import pikes from './cols/pikes.js';
import glockner from './cols/glockner.js';
import tremola from './cols/tremola.js';
import transfa from './cols/transfa.js';
import trollstigen from './cols/trollstigen.js';
import hafeet from './cols/hafeet.js';
import tianmen from './cols/tianmen.js';
import khardung from './cols/khardung.js';
import caracoles from './cols/caracoles.js';
import irohazaka from './cols/irohazaka.js';
import sani from './cols/sani.js';
import maunakea from './cols/maunakea.js';

const C = (cle, D, g, name, pays, theme, d, blurb, x = {}) => ({ id: 'k-' + cle, cle, D, g, name, pays, theme: 'k' + theme, d, blurb, km: D.km, alt: D.alt, cat: 'col', col: true, big: true, laps: 1, surf: 'bitume', run: 'herbe', style: 'col', epoque: 2026, hw: 4.3, sc: 0.62, seed: [...cle].reduce((a, c) => a * 31 + c.charCodeAt(0), 7) % 9973, ...x });
export const COLS = [
  C('alpe', alpe, 'tdf', 'L\'Alpe d\'Huez', 'Oisans', 'alpes', 3, 'Vingt et un virages numérotés, un nom de vainqueur sur chacun, et la foule jusque sur la route.', { virages: 21, boise: 0.3 }),
  C('tourmalet', tourmalet, 'tdf', 'Le Tourmalet', 'Pyrénées', 'pyrenees', 3, 'Le col le plus souvent franchi par le Tour. Première fois en 1910, sur un chemin de bergers.', { boise: 0.12 }),
  C('ventoux', ventoux, 'tdf', 'Le mont Ventoux', 'Provence', 'provence', 4, 'La forêt d\'abord, puis six kilomètres de cailloux blancs où il n\'y a plus que le vent.', { nom2: 'mont Ventoux', boise: 0.3 }),
  C('galibier', galibier, 'tdf', 'Le Galibier', 'Alpes', 'alpes', 4, 'Un des géants du Tour depuis 1911. Le dernier kilomètre se mérite.', { boise: 0.06 }),
  C('izoard', izoard, 'tdf', 'L\'Izoard', 'Queyras', 'alpes', 3, 'La Casse Déserte : des aiguilles de roche plantées dans un éboulis couleur sable.', { boise: 0.3, lieu: { rock: '#c0a47c', roc: 2150 } }),
  C('aubisque', aubisque, 'tdf', 'L\'Aubisque', 'Pyrénées', 'pyrenees', 3, 'Des bois, des prairies, des vaches sur la route, et le vide juste à côté.', { boise: 0.3 }),
  C('madeleine', madeleine, 'tdf', 'La Madeleine', 'Savoie', 'alpes', 4, 'Presque vingt kilomètres sans une pause, et le mont Blanc en haut.', { boise: 0.35 }),
  C('montvernier', montvernier, 'tdf', 'Les lacets de Montvernier', 'Maurienne', 'alpes', 2, 'Une falaise, et une route pliée en accordéon pour passer dessus.', { court: 'Montvernier', boise: 0.6 }),
  C('planche', planche, 'tdf', 'La Planche des Belles Filles', 'Vosges', 'vosges', 2, 'Courte, raide, toute en forêt. Le Tour s\'y est souvent joué.', { court: 'La Planche', boise: 0.7 }),
  C('iseran', iseran, 'tdf', 'L\'Iseran', 'Savoie', 'alpes', 3, 'Le plus haut col routier des Alpes : 2 764 mètres.', { boise: 0 }),
  C('bonette', bonette, 'tdf', 'La Bonette', 'Mercantour', 'alpes', 5, 'La route goudronnée la plus haute de France, autour d\'une cime de schiste noir.', { boise: 0.2, lieu: { rock: '#77726c', roc: 2300 } }),
  C('peyresourde', peyresourde, 'tdf', 'Peyresourde et Peyragudes', 'Pyrénées', 'pyrenees', 3, 'Le col, puis une piste d\'avion en pente pour finir.', { court: 'Peyresourde', boise: 0.35 }),
  C('stelvio', stelvio, 'giro', 'Le Stelvio', 'Alpes orientales', 'alpes', 5, 'Quarante-huit lacets dessinés en 1825, et un mur de glace en face.', { nom2: 'Passo dello Stelvio', boise: 0.25 }),
  C('mortirolo', mortirolo, 'giro', 'Le Mortirolo', 'Lombardie', 'alpes', 4, 'Une petite route dans les bois qui ne descend jamais sous les dix pour cent.', { hw: 3.9, boise: 0.78 }),
  C('zoncolan', zoncolan, 'giro', 'Le Zoncolan', 'Frioul', 'dolomites', 5, 'Le monstre du Giro : plus de quinze pour cent pendant des kilomètres.', { hw: 3.9, boise: 0.5 }),
  C('gavia', gavia, 'giro', 'Le Gavia', 'Lombardie', 'alpes', 4, 'Étroit, sauvage, avec un passage taillé dans la roche. En 1988, le Giro l\'a passé sous la neige.', { hw: 3.9, boise: 0.5 }),
  C('lavaredo', lavaredo, 'giro', 'Les Trois Cimes de Lavaredo', 'Dolomites', 'dolomites', 4, 'Un lac, un replat, puis le mur, au pied des trois tours de pierre.', { court: 'Trois Cimes', boise: 0.2 }),
  C('finestre', finestre, 'giro', 'Le col des Finestre', 'Piémont', 'alpes', 5, 'Quarante-cinq lacets dans les châtaigniers, puis huit kilomètres de terre.', { court: 'Finestre', hw: 4, sol: ['terre', 0.58, 1], boise: 0.5 }),
  C('angliru', angliru, 'vuelta', 'L\'Angliru', 'Asturies', 'asturies', 5, 'La Cueña les Cabres : plus de vingt pour cent. Certains moteurs y calent.', { hw: 3.9, boise: 0.3 }),
  C('covadonga', covadonga, 'vuelta', 'Les lacs de Covadonga', 'Asturies', 'asturies', 3, 'Des bosses, la mer derrière, et deux lacs tout en haut.', { court: 'Covadonga', boise: 0.15 }),
  C('calobra', calobra, 'vuelta', 'Sa Calobra', 'Majorque', 'corse', 3, 'De la mer au col par une cravate : la route passe sous elle-même.', { nom2: 'Coll dels Reis', boise: 0.35, lieu: { rock: '#cfc8ba', roc: 600 } }),
  C('veleta', veleta, 'vuelta', 'Le Pico Veleta', 'Sierra Nevada', 'provence', 4, 'La route la plus haute d\'Europe. On s\'arrête là où la barrière ferme, à 2 500 mètres.', { boise: 0.25, lieu: { lim: 1950, roc: 2350, rock: '#9a8a7c' } }),
  C('turini', turini, 'rallye', 'Le Turini', 'Monte-Carlo', 'corse', 3, 'La nuit du Turini : le juge de paix du rallye Monte-Carlo.', { boise: 0.6, lieu: { rock: '#9c968a' } }),
  C('bavella', bavella, 'rallye', 'Bavella', 'Corse du Sud', 'corse', 3, 'Le rallye aux dix mille virages, sous des aiguilles de granit rouge.', { boise: 0.45, lieu: { rock: '#c07a58', roc: 1100 } }),
  C('ballon', ballon, 'rallye', 'Le Grand Ballon', 'Alsace', 'vosges', 2, 'La route des Crêtes, chez Sébastien Loeb. Ça roule vite, entre les sapins et les chaumes.', { boise: 0.4 }),
  C('pikes', pikes, 'rallye', 'Pikes Peak', 'Colorado', 'pikes', 5, 'Cent cinquante-six virages jusque dans les nuages. Loeb, en 2013 : 8 min 13 s 878.', { hw: 4.8, boise: 0.82, rude: [0.88, 0.97] }),
  C('glockner', glockner, 'monde', 'Le Grossglockner', 'Autriche', 'alpes', 4, 'La grande route alpine, jusqu\'à l\'Edelweissspitze, face à trente sommets.', { hw: 4.6, boise: 0.35 }),
  C('tremola', tremola, 'monde', 'La Tremola', 'Saint-Gothard, Suisse', 'alpes', 3, 'Vingt-quatre lacets en pavés de granit, posés à la main vers 1830.', { sol: ['pave', 0.5, 0.97], boise: 0.15 }),
  C('transfa', transfa, 'monde', 'La Transfăgărășan', 'Roumanie', 'alpes', 4, 'Une route militaire jetée en travers des Carpates, au milieu des ours.', { boise: 0.5 }),
  C('trollstigen', trollstigen, 'monde', 'L\'échelle des trolls', 'Norvège', 'nord', 2, 'Onze lacets, un mur de mille mètres, et une cascade qui traverse la route.', { boise: 0.4 }),
  C('hafeet', hafeet, 'monde', 'Le djebel Hafeet', 'Émirats arabes unis', 'desert', 3, 'Un ruban noir et lisse, seul au milieu du désert.', { run: 'sable', hw: 5.4 }),
  C('tianmen', tianmen, 'monde', 'La montagne de Tianmen', 'Chine', 'tropique', 4, 'La route du Grand Dragon : quatre-vingt-dix-neuf virages jusqu\'à la porte du ciel.', { boise: 0.95 }),
  C('khardung', khardung, 'monde', 'Khardung La', 'Ladakh, Inde', 'toit', 4, 'Cinq mille trois cent cinquante-neuf mètres. Le moteur y perd plus d\'un tiers de sa force.', { sol: ['terre', 0.72, 0.97], hw: 3.9, sec: true }),
  C('caracoles', caracoles, 'monde', 'Los Caracoles', 'Andes, Chili', 'andes', 3, 'Vingt-neuf épingles empilées dans un éboulis, et pas une glissière.', { court: 'Los Caracoles', hw: 4.6, sec: true }),
  C('irohazaka', irohazaka, 'monde', 'L\'Irohazaka', 'Nikko, Japon', 'japon', 2, 'Quarante-huit virages, un par lettre de l\'alphabet japonais. Le rendez-vous des dérapeurs.', { boise: 0.92 }),
  C('sani', sani, 'monde', 'Le Sani Pass', 'Afrique du Sud, Lesotho', 'andes', 5, 'De la terre, des cailloux, des pentes à vingt pour cent. Et un café tout en haut.', { surf: 'terre', terre: 1, run: 'terre', hw: 3.9, sec: true, boise: 0.05 }),
  C('maunakea', maunakea, 'monde', 'Le Mauna Kea', 'Hawaï', 'volcan', 5, 'Un volcan rouge au-dessus des nuages, avec des télescopes au sommet.', { sol: ['terre', 0.02, 0.62], run: 'terre', sec: true, boise: 0.25 }),
];
const SOM = { ventoux: 1909, zoncolan: 1735, finestre: 2176, gavia: 2621, lavaredo: 2320, mortirolo: 1852, stelvio: 2757, glockner: 2571, transfa: 2042, tremola: 2106, pikes: 4302, khardung: 5359, covadonga: 1108, angliru: 1573, planche: 1035, peyresourde: 1605, veleta: 2500 };
for (const c of COLS) { if (SOM[c.cle]) c.alt = [c.alt[0], SOM[c.cle]]; c.moy = ((c.alt[1] - c.alt[0]) / c.km) / 10; c.court ||= c.name.replace(/^(L[ea]s? |L')/, ''); }
export const GROUPES = { tdf: ['Tour de France', 'Les juges de paix de juillet'], giro: ['Tour d\'Italie', 'Les murs du Giro'], vuelta: ['Tour d\'Espagne', 'Là où la Vuelta se décide'], rallye: ['Rallye et courses de côte', 'Sur les traces de Sébastien Loeb'], monde: ['Le toit du monde', 'Les routes les plus folles de la planète'] };
const by = new Map(COLS.map((c) => [c.id, c]));
// « k-alpe~neige » : la même route, blanche au-dessus d'une certaine altitude. « k-alpe~final », « k-alpe~moitie » : une partie seulement, pour courir et se chronométrer
export const TRONCONS = { final: ['le final', 'Le final'], moitie: ['la moitié', 'La moitié'] }, LONG_FINAL = 5;
export const kmPart = (c, part) => (part === 'final' ? Math.min(c.km, LONG_FINAL) : part === 'moitie' ? Math.min(c.km, Math.max(LONG_FINAL, c.km / 2)) : c.km);
export const troncons = (c) => [...(c.km > 6 ? ['final'] : []), ...(c.km > 12 ? ['moitie'] : []), 'tout'];
export const avecPart = (id, part) => { const b = String(id).split('~')[0], c = by.get(b); return c && part !== 'tout' && troncons(c).includes(part) ? `${b}~${part}` : b; };
export function colById(id) {
  if (typeof id !== 'string' || !id.startsWith('k-')) return undefined; if (by.has(id)) return by.get(id); { const [b, q] = id.split('~'), c = by.get(b); if (c && TRONCONS[q] && id === `${b}~${q}`) { if (!troncons(c).includes(q)) return undefined; const d = { ...c, id, base: b, part: q, name: `${c.name}, ${TRONCONS[q][0]}`, court: `${c.court}, ${TRONCONS[q][0]}`, km: Math.round(kmPart(c, q) * 10) / 10 }; by.set(id, d); return d; } } if (!id.endsWith('~neige')) return undefined; const b = by.get(id.slice(0, -6)); if (!b) return undefined;
  const d = { ...b, id, blanc: 0.55 }; by.set(id, d); return d;
}
