// Bats le vrai temps : des chronos qui ont vraiment été faits, sur les vrais tracés, chacun avec sa voiture.
// Ici la voiture tient comme la vraie : on retire (ou on ajoute) de l'adhérence jusqu'à ce qu'un pilote parfait passe juste devant le chrono d'époque.
// Aucun rendu ici. Temps relevés sur les feuilles officielles : records du tour en course, pole positions, records de montée.
import { clamp, wrapAngle } from './util.js';
import { lapTime, makeProfile } from './ai.js';
import { tempsLigne } from './ligne.js';
import { tempsCol } from './col.js';
import { encode, DT } from './ghost.js';

const V = (id, lieu, car, t, qui, an, quand, txt) => ({ id, lieu, car, t, qui, an, quand, txt });
export const VRAIS = [
  V('ring-idr', 'nordschleife~vrai', 'idr', 365.336, 'Romain Dumas', 2019, 'Record électrique, 3 juin 2019', 'Vingt kilomètres et huit cent trente-deux mètres, sans un bruit. Deux cent cinq de moyenne.'),
  V('ring-956', 'nordschleife~vrai', 'p956', 371.13, 'Stefan Bellof', 1983, 'Pole des 1000 kilomètres, 28 mai 1983', 'Le tour dont on parle encore. Il a tenu trente-cinq ans.'),
  V('mans-r18', 'lemans~vrai', 'r18', 197.475, 'André Lotterer', 2015, 'Meilleur tour en course', 'Treize kilomètres six, à deux cent quarante-huit de moyenne.'),
  V('mans-499', 'lemans~vrai', 'f499', 202.982, 'Antonio Fuoco', 2023, 'Pole des 24 Heures', 'Cinquante ans d\'absence, et la pole à huit minutes de la fin des essais.'),
  V('monza-04', 'monza', 'f2004', 81.046, 'Rubens Barrichello', 2004, 'Meilleur tour en course', 'Le tour le plus rapide d\'une des courses les plus rapides de l\'histoire.'),
  V('magny-04', 'magny', 'f2004', 75.377, 'Michael Schumacher', 2004, 'Meilleur tour en course', 'La course aux quatre arrêts. Il fallait aller vite entre chaque.'),
  V('sakhir-04', 'sakhir', 'f2004', 90.252, 'Michael Schumacher', 2004, 'Meilleur tour en course', 'Le premier Grand Prix jamais couru au Moyen-Orient.'),
  V('montreal-04', 'montreal', 'f2004', 73.622, 'Rubens Barrichello', 2004, 'Meilleur tour en course', 'Freiner tard, frôler le mur, recommencer. Ce record a tenu quinze ans.'),
  V('budapest-04', 'budapest', 'f2004', 79.071, 'Michael Schumacher', 2004, 'Meilleur tour en course', 'Un tourniquet, et pas une seconde pour souffler.'),
  V('shanghai-04', 'shanghai', 'f2004', 92.238, 'Michael Schumacher', 2004, 'Meilleur tour en course', 'Parti des stands, un tête-à-queue, une crevaison : douzième. Et le tour le plus rapide, à un tour de la fin.'),
  V('suzuka-23', 'suzuka', 'rb19', 88.877, 'Max Verstappen', 2023, 'Pole position', 'Six dixièmes de mieux que tous les autres.'),
  V('silver-23', 'silverstone', 'rb19', 86.72, 'Max Verstappen', 2023, 'Pole position', 'Maggots, Becketts, Chapel : à fond, ou presque.'),
  V('monaco-23', 'monaco', 'rb19', 71.365, 'Max Verstappen', 2023, 'Pole position', 'Un dernier secteur à frôler les rails, et la pole pour huit centièmes.'),
  V('zandvoort-23', 'zandvoort', 'rb19', 70.567, 'Max Verstappen', 2023, 'Pole position', 'Une piste qui séchait, et des tribunes tout en orange.'),
  V('spielberg-23', 'spielberg', 'rb19', 64.391, 'Max Verstappen', 2023, 'Pole position', 'Une minute et quatre secondes, et quarante-huit millièmes d\'avance sur le deuxième.'),
  V('miami-23', 'miami', 'rb19', 89.708, 'Max Verstappen', 2023, 'Meilleur tour en course', 'Parti neuvième, arrivé premier, avec ce tour-là en chemin.'),
  V('imola-24', 'imola', 'f499', 91.794, 'Antonio Fuoco', 2024, 'Meilleur tour en course', 'Six heures de course, à la maison, devant les tifosi.'),
  V('lusail-25', 'lusail', 'f499', 101.259, 'Alessandro Pier Guidi', 2025, 'Meilleur tour en course', 'Dix-huit cent douze kilomètres de course : comme le 18 décembre, la fête nationale du Qatar.'),
  V('interlagos-14', 'interlagos', 'r18', 78.367, 'André Lotterer', 2014, 'Meilleur tour en course', 'Six heures de course dans le mauvais sens de la montre, entre deux lacs.'),
  V('austin-16', 'austin', 'r18', 107.052, 'Loïc Duval', 2016, 'Meilleur tour en course', 'La dernière saison d\'Audi en endurance.'),
  V('spa-71', 'spa14', 'p917', 194.6, 'Porsche 917 K', 1971, 'Meilleur tour en course, 1000 kilomètres', 'Deux cent soixante de moyenne sur des routes de campagne. Siffert ou Rodríguez ? Les sources se disputent encore le nom.'),
  V('montjuic-73', 'montjuic', 'l72', 83.8, 'Ronnie Peterson', 1973, 'Record du tour', 'Entre les rails du parc. On n\'y est plus jamais allé aussi vite.'),
  V('man-60', 'k-man', 'manx', 1344, 'Derek Minter', 1960, 'Senior TT, 17 juin 1960', 'Le premier tour à cent miles à l\'heure sur un seul cylindre. Le temps est calculé d\'après sa moyenne : 101,05 miles à l\'heure.'),
  V('ouni-25', 'k-ouni', 'yaris', 604.9, 'Kalle Rovanperä', 2025, 'Dernière spéciale du Rallye de Finlande', 'Vingt-quatre kilomètres de bosses, et la première victoire à la maison.'),
  V('mtdore-23', 'k-mtdore', 'norma', 128.103, 'Geoffrey Schatz', 2023, 'Record de la montée', 'Cinq kilomètres jusqu\'au col, en deux minutes et huit secondes.'),
  V('pikes-208', 'k-pikes', 'p208', 493.878, 'Sébastien Loeb', 2013, 'Record de la montée, 30 juin 2013', 'Une minute trente-deux de mieux que l\'ancien record.'),
  V('pikes-idr', 'k-pikes', 'idr', 477.148, 'Romain Dumas', 2018, 'Record de la montée, 24 juin 2018', 'Le premier à passer sous les huit minutes, et sans moteur thermique.'),
  V('pikes-norma', 'k-pikes', 'norma', 531.445, 'Romain Dumas', 2016, 'Victoire, 26 juin 2016', 'Sa deuxième victoire là-haut. Il y en aura quatre.'),
  V('tianmen-idr', 'k-tianmen', 'idr', 458.585, 'Romain Dumas', 2019, 'Record de la montée, 2 septembre 2019', 'La route aux quatre-vingt-dix-neuf virages, jusqu\'à la porte du ciel.'),
];
export const vraiById = (id) => VRAIS.find((v) => v.id === id);
// les paliers : on approche, on approche encore, on le bat ; [part du vrai temps, prime]
export const PALIERS_V = [[1.1, 1000], [1.05, 2000], [1.02, 4000], [1, 15000]], DIT_V = ['À 10 %', 'À 5 %', 'À 2 %', 'Battu'];
// ce qu'un pilote parfait ferait ici, en part du vrai temps. Réglé circuit par circuit pour que le meilleur pilote automatique finisse 2 % sous le chrono d'époque : c'est dur partout pareil
const SOUS = { 'man-60': 0.987, 'spa-71': 0.946, 'montjuic-73': 0.975, 'ouni-25': 0.976, 'mtdore-23': 1.0027, 'ring-idr': 0.9632, 'ring-956': 0.9583, 'mans-r18': 0.9564, 'mans-499': 0.9526, 'monza-04': 0.9593, 'magny-04': 0.98, 'sakhir-04': 0.9881, 'montreal-04': 0.977, 'budapest-04': 0.98, 'shanghai-04': 1.0016, 'suzuka-23': 0.971, 'silver-23': 0.977, 'monaco-23': 0.983, 'zandvoort-23': 0.981, 'spielberg-23': 0.971, 'miami-23': 0.984, 'imola-24': 0.9651, 'lusail-25': 0.97, 'interlagos-14': 0.981, 'austin-16': 1.0006, 'pikes-208': 1.0059, 'pikes-idr': 1.0069, 'pikes-norma': 0.9902, 'tianmen-idr': 0.976 };

const ech = (st, f) => ({ ...st, grip: st.grip * f, acc: st.acc * Math.sqrt(f), brk: st.brk * f }), F0 = new Map();
export const idealV = (T, st) => (T.mont ? tempsLigne(T, st, 1) : lapTime(T, st, 1));
// la voiture telle qu'elle tenait ce jour-là
export function facteurV(v, T, st) { const k = `${v.id}|${T.len.toFixed(1)}|${st.grip}|${st.acc}`; if (F0.has(k)) return F0.get(k); let a = 0.28, b = 1.5; for (let i = 0; i < 18; i++) { const m = (a + b) / 2; if (idealV(T, ech(st, m)) > v.t * (SOUS[v.id] || 0.972)) a = m; else b = m; } const f = (a + b) / 2; F0.set(k, f); return f; }
export const caler = (v, T, st) => ech(st, facteurV(v, T, st));
// le fantôme d'une montée : la trajectoire idéale, étirée jusqu'au vrai temps
export function fantomeV(v, T, st) {
  const M = T.mont, P = []; tempsCol(T, st, makeProfile(T, st, 1), M.dep, M.fin, P); const k = v.t / P[P.length - 1], X = [], Y = [], A = [], n = P.length; let j = 0;
  for (let t = 0; t <= v.t + 4 * DT; t += DT) { while (j < n - 1 && P[j] * k < t) j++; const a = j ? P[j - 1] * k : 0, f = clamp((t - a) / Math.max(1e-6, P[j] * k - a), 0, 1), i = Math.min(M.dep + j, T.n - 2), s = (i + f) * T.ds + Math.max(0, t - v.t) * 12, q = T.at(s, T.line[i] + ((T.line[i + 1] ?? T.line[i]) - T.line[i]) * f); X.push(q.x); Y.push(q.y); A.push(wrapAngle(q.a)); }
  return encode(X, Y, A, 0);
}
// un relevé de tour, étiré de la même façon
export const etirer = (x, k) => x && ({ ...x, t: Float32Array.from(x.t, (q) => q * k), v: Float32Array.from(x.v, (q) => q / k), time: x.time * k });

// --- ce qui est gardé : { id: { t: mon meilleur temps, p: paliers payés } } ---------------------------------------
export function noterV(pro, id, t) {
  const v = vraiById(id), L = (pro.vrais ||= {}), e = L[id], out = { old: e?.t ?? null, rec: !e || t < e.t - 1e-6, gain: 0, p: e?.p | 0, paliers: [] }; if (!v || !(t > 0) || !out.rec) return out;
  while (out.p < PALIERS_V.length && (out.p < 3 ? t <= v.t * PALIERS_V[out.p][0] : t < v.t)) { out.gain += PALIERS_V[out.p][1]; out.paliers.push(out.p); out.p++; } L[id] = { t: Math.round(t * 1000) / 1000, p: out.p }; pro.cash += out.gain; return out;
}
export const battus = (pro) => Object.values(pro.vrais || {}).filter((e) => e.p >= 4).length;
export const cleanVrais = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, e]) => vraiById(k) && e?.t > 0 && Number.isFinite(e.t)).map(([k, e]) => [k, { t: e.t, p: clamp(e.p | 0, 0, 4) }]));
export const joindreVrais = (a = {}, b = {}) => { const o = { ...b }; for (const [k, e] of Object.entries(a)) o[k] = o[k] ? { t: Math.min(e.t, o[k].t), p: Math.max(e.p, o[k].p) } : e; return o; };
