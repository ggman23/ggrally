// Rendu réaliste : les couleurs, les matières et les arbres de chaque pays, déduits de son ambiance (themes2.js) puis
// retouchés là où l'œil connaît l'endroit. Toutes les couleurs sont en lumière, pas en valeurs d'écran.
// teintes et sols, dans l'ordre des rôles : 0 goudron fissuré (ou seconde matière de la route), 1 herbe, 2 herbe sèche,
// 3 sol de forêt, 4 gravier, 5 roche, 6 pelouse rocailleuse, 7 goudron à gros grain.
// axe : 0 rien, 1 double jaune, 2 blanc discontinu ; bords : 0 rien, 1 blanc continu, 2 blanc discontinu.
// esp : quatre essences ; feu : part de feuillus en bas ; feuille : leurs deux nuances ; haut : leur taille en mètres ;
// jeunes : part de petits sapins ; arbre : nuance des sapins ; foret : la forêt vue de très loin.
const lin = (h, k = 1) => [1, 3, 5].map((i) => { const v = parseInt(h.slice(i, i + 2), 16) / 255; return (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4) * k; }), mel = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), gris = (c, t) => mel(c, c.map(() => (c[0] + c[1] + c[2]) / 3), t), fois = (a, b) => a.map((v, i) => v * (b.length ? b[i] : b));
export const VERT = [[0.8, 1.06, 0.42], [1.15, 1.32, 0.58]], OLIVE = [[0.95, 1.1, 0.5], [1.5, 1.5, 0.75]], ROUX = [[2.5, 0.85, 0.24], [2.5, 1.7, 0.34]], LUISANT = [[0.62, 1.05, 0.36], [0.95, 1.35, 0.46]];
const SAPINS = ['sap-a', 'sap-b', 'fir-a', 'fir-b'], MOYEN = ['sap-a', 'fir-a', 'fir-b', 'fe-c'], MELE = ['sap-a', 'fir-a', 'fe-a', 'fe-b'], BOCAGE = ['sap-b', 'fe-a', 'fe-b', 'fe-c'];
const PAYS = {
  kalpes: { esp: MOYEN, feu: 0.25 }, kpyrenees: { esp: MELE, feu: 0.5 }, kdolomites: { esp: MOYEN, feu: 0.15 }, kvosges: { esp: ['sap-a', 'fir-a', 'fir-b', 'fe-a'], feu: 0.3, jeunes: 0.2 },
  kprovence: { esp: ['sap-b', 'fir-b', 'fe-b', 'fe-a'], feu: 0.45, feuille: OLIVE, haut: [5, 9], arbre: [1.02, 1.04, 0.86], jeunes: 0.5, taille: 0.82 },
  kcorse: { esp: ['sap-b', 'fir-b', 'fe-b', 'fe-c'], feu: 0.55, feuille: OLIVE, haut: [5, 10], arbre: [1, 1.04, 0.84], jeunes: 0.4, taille: 0.9 },
  kasturies: { esp: BOCAGE, feu: 0.95, haut: [7, 13], axe: 2, bords: 0 }, kpikes: { esp: SAPINS, feu: 0, axe: 1, bords: 1 },
  knord: { esp: ['sap-a', 'fir-a', 'fe-b', 'fe-c'], feu: 0.45, haut: [5, 9], axe: 0, taille: 0.9 }, kdesert: { bords: 1, aride: ['sable', 'dune'] },
  ktropique: { esp: BOCAGE, feu: 1, feuille: LUISANT, haut: [8, 15], axe: 1, bords: 1 }, ktoit: { aride: ['rocaille', 'terre'], bords: 0, axe: 0 }, kandes: { aride: ['rocaille', 'terre'], axe: 0, bords: 1 },
  kjapon: { esp: MELE, feu: 0.9, feuille: ROUX, haut: [8, 14], axe: 0, bords: 1 }, kvolcan: { aride: ['rocaille', 'gravier'], axe: 1, bords: 1 },
};
// là où le pays ne suffit pas
const LIEUX = {
  pikes: { foret: [0.03, 0.045, 0.022], teintes: [[0.072, 0.072, 0.073], [0.115, 0.135, 0.04], [0.27, 0.205, 0.11], [0.125, 0.085, 0.052], [0.27, 0.2, 0.15], [0.4, 0.27, 0.2], [0.14, 0.125, 0.055], [0.08, 0.079, 0.078]] },
  ventoux: { feu: 0.35, roche: [0.5, 0.465, 0.4] }, galibier: { roche: [0.18, 0.17, 0.158], bords: 0 }, bonette: { roche: [0.15, 0.146, 0.14], bords: 0 }, stelvio: { roche: [0.25, 0.22, 0.185], axe: 0, bords: 1 },
  turini: { feu: 0.1, arbre: [0.9, 1, 0.88], jeunes: 0.28, taille: 1.08, axe: 0, bords: 0 },
};
for (const k of ['mortirolo', 'gavia', 'finestre', 'zoncolan', 'lavaredo']) LIEUX[k] = { axe: 0, bords: 1 };
for (const k of ['tremola', 'montvernier', 'bavella', 'calobra', 'condor', 'khardung']) LIEUX[k] = { axe: 0, bords: 0 };
const SECOND = { dirt: ['terre', 1], sand: ['dune', 1], snow: ['neige', 1], ice: ['neige', 1], mud: ['terre', 0.45], cobble: ['paves', 1], gravel: ['gravier', 1] };
// `th` : l'ambiance du décor, déjà mêlée aux particularités du lieu
export function lieuDe(T, th) {
  const cle = T.def.cle || T.def.col?.cle, P = PAYS[T.def.theme || T.def.col?.theme] || PAYS.kalpes, x = { axe: 2, bords: 2, jeunes: 0.35, taille: 1, arbre: [1, 1, 1], esp: MOYEN, feu: 0.25, feuille: VERT, haut: [7, 12], ...P, ...LIEUX[cle] }, sec = th.sec || 0, he = th.he || [0.95, 1.06, 0.74], roche = x.roche || fois(gris(lin(th.rock), 0.35), 0.92), A = x.aride;
  // la seconde matière de la route : terre, pavés, neige ; sinon du goudron fissuré, par plaques
  const r1 = th.road?.[0], r2 = th.road2?.[0], autre = [r1, T.rs.some((v) => v !== T.rs[0]) ? r2 : null].find((k) => SECOND[k]), [m0, k0] = SECOND[autre] || ['fissure', 0], douce = m0 === 'neige' ? [0.68, 0.7, 0.74] : m0 === 'paves' ? [0.2, 0.185, 0.165] : fois(mel(roche, [0.3, 0.2, 0.125], 0.6), k0);
  const herbe = fois([0.095 * (1 + 0.25 * sec), 0.13, 0.05 * (1 + 0.3 * sec)], he.map((v, i) => 1 + (v - 1) * (i ? 0.75 : 1))), seche = mel([0.205, 0.188, 0.078], [0.3, 0.25, 0.135], sec), pelouse = mel(mel(herbe, seche, 0.3), roche, 0.14 + 0.35 * sec);
  const teintes = x.teintes || [k0 ? douce : [0.072, 0.072, 0.073], A ? mel(roche, [0.34, 0.26, 0.17], A[0] === 'sable' ? 0.6 : 0.15) : herbe, A ? mel(roche, [0.36, 0.27, 0.17], A[1] === 'dune' ? 0.7 : 0.35) : seche, [0.112, 0.081, 0.048], fois(mel(roche, [0.2, 0.178, 0.145], 0.45), 0.9), roche, A ? fois(roche, 0.9) : pelouse, [0.083, 0.082, 0.081]];
  return { ...x, teintes, foret: x.foret || fois(lin(th.foret || '#31472f'), 0.68), sols: [m0, A ? A[0] : 'herbe', A ? A[1] : 'seche', 'foret', 'gravier', 'roche', 'rocaille', 'grain'], route: [SECOND[r1] ? 1 : 0, SECOND[r2] && autre ? 1 : 0, k0 ? 1 : 0, m0 === 'paves' ? 1 : m0 === 'neige' ? 2 : 0] };
}
