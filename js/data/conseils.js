// Les bonnes voitures pour chaque course : celles qui y ont vraiment gagné, ou qu'on y engagerait les yeux fermés. La première est celle qu'on propose.
import { placeById } from './places.js';

const COTE = ['norma', 'osella', 'f212', 'p909', 'c4', 's4', 'r5', 'stratos', 'a110', 'l037'], NEIGE = ['mini', 'integrale', 'quattro', 'a110', 'xsara', 'polo'];
const CAT = {
  f1: ['rb19', 'f2004', 'fw14', 'mp44', 'l72', 'mono'], legende: ['p962', 'p956', 'p917', 'm787', 'p905', 'r18', 'f499', 'gt40', 'f1gtr', 'gto', 'gt3r'],
  rallye: ['impreza', 'integrale', 'p205', 'quattro', 'xsara', 'c4', 'polo', 'yaris', 'evo6', 'stratos', 'escort'], raid: ['pajero', 'zx', 'dkr', 'p205gr', 'p959', 'schlesser', 'kamaz'],
  cote: COTE, col: COTE, rue: ['gt3r', 'f1gtr', 'gto', 'r5', 'mini', 'f2004'], dur: ['mini', 'r5', 'a110', 'escort', 'gti205', 'cliow'], glace: ['clio3g', 'a1glace', 'lodgy', 'serie1', 'auris', 'rio'],
};
// là où une voiture précise a écrit l'histoire
const LIEU = {
  pikes: ['p208', 'idr', 'p405', 's1pp', 'escudo', 'norma'], turini: ['a110', 'mini', 'stratos', 'integrale', 'xsara', 'polo'],
  suede: ['quattro', 'integrale', 'evo6', 'impreza', 'yaris', 'c4'], finlande: ['escort', 'p205', 'evo6', 'xsara', 'polo', 'yaris'], safari: ['integrale', 'evo6', 'escort', 'quattro', 'yaris'], galles: ['impreza', 'escort', 'quattro', 'p205', 'c4', 'xsara'],
  tenere: ['p205gr', 'p959', 'zx', 'kamaz', 'pajero', 'r4l'], macao: ['m3', 'm190', 'rs500', 'gt3r', 'a155'], bathurst: ['rs500', 'gt3r', 'm3', 'p406', 'a155'], brands: ['m3', 'v850', 'rs500', 'p406', 'gt40'], hockenheim: ['m190', 'a155', 'p406', 'm3', 'mp44'], laguna: ['m1', 'gp7', 'rc213v', 'nsr500', 'p962'], lemans: ['p917', 'p956', 'p962', 'm787', 'p905', 'r18', 'f499', 'gt40', 'f1gtr', 'gto'], nordschleife: ['p956', 'p962', 'idr', 'gt3r', 'p909', 'p917', 'a155'],
  monaco: ['mp44', 'l72', 'f2004', 'fw14', 'rb19'], monza: ['f2004', 'rb19', 'mp44', 'l72', 'fw14'], spa: ['mp44', 'f2004', 'fw14', 'rb19', 'p962'], suzuka: ['f2004', 'fw14', 'mp44', 'rb19', 'l72'], interlagos: ['mp44', 'fw14', 'f2004', 'rb19', 'l72'], silverstone: ['fw14', 'f2004', 'mp44', 'l72', 'rb19'],
};
const cle = (id) => String(id).replace(/^k-/, '').replace(/~.*$/, '');
export function conseillees(id) { const p = id && placeById(id); if (!p) return []; const neige = /~neige/.test(id) || p.neige; return LIEU[cle(id)] || (neige && (p.cat === 'col' || p.cat === 'cote') ? NEIGE : CAT[p.cat]) || []; }
export const TOUTES_CONSEILLEES = [...new Set([...Object.values(CAT), ...Object.values(LIEU), NEIGE].flat())];
