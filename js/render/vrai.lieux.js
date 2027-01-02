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

// --- grands circuits et spéciales -------------------------------------------------------------
// bois : part de forêt ; seul : arbres isolés dans les prés ; champs : cultures au loin ; relief : hauteur des collines autour,
// en mètres ; pic : de vraies montagnes ; pre : densité de l'herbe ; bati : la ville continue au-delà des premières rangées
const PINS = ['sap-b', 'fir-b', 'fe-b', 'fe-a'], FUTAIE = ['sap-a', 'fir-a', 'fir-b', 'fe-a'];
const PLATS = {
  plaine: { esp: BOCAGE, feu: 0.96, bois: 0.3, seul: 0.03, champs: 1, relief: 16, haut: [9, 15] }, vert: { esp: MELE, feu: 0.86, bois: 0.6, seul: 0.06, champs: 0.5, relief: 48, haut: [9, 15] },
  parc: { esp: BOCAGE, feu: 1, bois: 0.58, seul: 0.08, champs: 0.3, relief: 8, haut: [11, 18] }, ardennes: { esp: FUTAIE, feu: 0.16, bois: 0.74, seul: 0.05, relief: 105, jeunes: 0.2, haut: [9, 14] },
  alpage: { esp: MOYEN, feu: 0.08, bois: 0.42, seul: 0.04, relief: 520, pic: 1, jeunes: 0.25 }, automne: { esp: MELE, feu: 0.93, feuille: ROUX, bois: 0.66, seul: 0.08, relief: 70, haut: [9, 15] },
  sec: { esp: PINS, feu: 0.62, feuille: OLIVE, bois: 0.26, seul: 0.03, relief: 120, haut: [5, 9], arbre: [1.02, 1.04, 0.86], jeunes: 0.5, taille: 0.82, sec: 0.5 }, tropical: { esp: BOCAGE, feu: 1, feuille: LUISANT, bois: 0.55, seul: 0.05, relief: 80, haut: [8, 14] },
  savane: { esp: BOCAGE, feu: 1, feuille: OLIVE, bois: 0.06, seul: 0.035, relief: 70, haut: [4, 7], sec: 0.75, pre: 0.8 }, dunes: { esp: PINS, feu: 0.4, feuille: OLIVE, bois: 0.1, seul: 0.012, relief: 24, haut: [3, 6], jeunes: 0.7, taille: 0.7, sec: 0.55, pre: 0.9 },
  desertnuit: { bois: 0, seul: 0, relief: 34, pre: 0.02 }, corniche: { esp: BOCAGE, feu: 1, feuille: OLIVE, bois: 0, seul: 0.02, relief: 40, haut: [4, 7], pre: 0, bati: 0.5 }, riviera: { esp: PINS, feu: 0.6, feuille: OLIVE, bois: 0.34, seul: 0.1, relief: 330, pic: 0.5, haut: [5, 9], pre: 0.5, bati: 0.9 },
  ville: { esp: BOCAGE, feu: 1, bois: 0.05, seul: 0.05, relief: 0, haut: [7, 11], pre: 0, bati: 1 }, villenuit: { esp: BOCAGE, feu: 1, feuille: LUISANT, bois: 0.05, seul: 0.05, relief: 0, haut: [7, 11], pre: 0, bati: 1 }, neon: { bois: 0, seul: 0, relief: 0, pre: 0, bati: 1 },
  rforet: { esp: ['sap-a', 'fir-a', 'fir-b', 'fe-b'], feu: 0.1, bois: 0.84, seul: 0.1, relief: 60, jeunes: 0.25, usure: 1 }, rneige: { esp: SAPINS, feu: 0, bois: 0.74, seul: 0.08, relief: 70, arbre: [0.92, 1, 1.02] }, rglace: { esp: SAPINS, feu: 0, bois: 0.5, seul: 0.03, relief: 40, arbre: [0.92, 1, 1.02] },
  ghaut: { esp: SAPINS, feu: 0, bois: 0, seul: 0.004, relief: 620, pic: 1, arbre: [0.92, 1, 1.02] }, gbois: { esp: SAPINS, feu: 0, bois: 0.55, seul: 0.05, relief: 520, pic: 1, arbre: [0.92, 1, 1.02] }, rcol: { esp: MOYEN, feu: 0.06, bois: 0.5, seul: 0.05, relief: 520, pic: 1 },
  rboue: { esp: MELE, feu: 0.8, bois: 0.64, seul: 0.08, relief: 50, haut: [8, 14] }, rsafari: { esp: BOCAGE, feu: 1, feuille: OLIVE, bois: 0.06, seul: 0.03, relief: 120, haut: [4, 7], sec: 0.8, pre: 0.85 }, rsable: { bois: 0, seul: 0, relief: 60, pre: 0.02 }, rpierre: { bois: 0, seul: 0, relief: 170, pic: 0.6, pre: 0.05 }, rnuit: { bois: 0, seul: 0, relief: 50, pre: 0.02 },
  cvignes: { esp: BOCAGE, feu: 1, feuille: ROUX, bois: 0.3, seul: 0.06, relief: 90, haut: [7, 12] }, cforet: { esp: FUTAIE, feu: 0.1, bois: 0.84, seul: 0.1, relief: 120, jeunes: 0.2 }, ccol: { esp: MOYEN, feu: 0.08, bois: 0.5, seul: 0.05, relief: 420, pic: 1 }, cblanc: { esp: SAPINS, feu: 0, bois: 0.7, seul: 0.06, relief: 420, pic: 1, arbre: [0.92, 1, 1.02] },
  cvolcan: { bois: 0, seul: 0, relief: 160, pic: 0.6, pre: 0.04 }, cnuages: { esp: PINS, feu: 0.2, feuille: OLIVE, bois: 0.55, seul: 0.05, relief: 260, pic: 0.7, sec: 0.5 },
  // petits circuits
  port: { esp: BOCAGE, feu: 1, bois: 0, seul: 0.012, relief: 30, haut: [5, 8], pre: 0.15, bati: 0.8 }, quarry: { esp: PINS, feu: 0.6, feuille: OLIVE, bois: 0.12, seul: 0.03, relief: 90, pic: 0.4, haut: [4, 7], sec: 0.6, pre: 0.5, taille: 0.6 }, forest: { esp: MELE, feu: 0.9, feuille: ROUX, bois: 0.7, seul: 0.1, relief: 70, haut: [6, 10], taille: 0.7 },
  neon: { esp: BOCAGE, feu: 1, feuille: LUISANT, bois: 0, seul: 0.015, relief: 20, haut: [5, 8], pre: 0, bati: 1 }, desert: { bois: 0, seul: 0, relief: 120, pic: 0.5, pre: 0.02 }, snow: { esp: SAPINS, feu: 0, bois: 0.6, seul: 0.06, relief: 620, pic: 1, arbre: [0.92, 1, 1.02], taille: 0.7 },
  refinery: { esp: BOCAGE, feu: 1, feuille: OLIVE, bois: 0, seul: 0.01, relief: 24, haut: [4, 7], pre: 0.1, bati: 0.7 }, arena: { esp: PINS, feu: 0.6, feuille: OLIVE, bois: 0.2, seul: 0.05, relief: 110, pic: 0.4, haut: [5, 8], taille: 0.65, pre: 0.6 },
};
const NU = [[1.35, 0.98, 0.72], [1.7, 1.3, 1]];
export function plaineDe(T, th) {
  const x = { axe: 0, jeunes: 0.35, taille: 1, arbre: [1, 1, 1], esp: BOCAGE, feu: 1, feuille: VERT, haut: [8, 13], bois: 0.3, seul: 0.03, champs: 0, relief: 20, pic: 0, pre: 1, bati: 0, ...PLATS[T.def.theme] }, [A, B] = th.ground, roche = fois(gris(lin(th.rock), 0.35), 0.92), sable = fois(lin(th.dustCol || '#cbb48a'), 0.72), froid = A === 'snow', ville = T.def.style === 'ville', rallye = !!T.rally, sec = x.sec ?? 0.12;
  const herbe = [0.088, 0.128, 0.042], seche = mel([0.205, 0.188, 0.078], [0.3, 0.25, 0.135], sec), terre = mel(roche, [0.3, 0.2, 0.125], 0.6), gravier = fois(mel(roche, [0.2, 0.178, 0.145], 0.45), 0.9), neige = [0.68, 0.7, 0.74], M = { grass: ['herbe', herbe], drygrass: ['seche', seche], leaves: ['foret', [0.2, 0.105, 0.045]], dirt: ['terre', terre], sand: ['sable', sable], concrete: ['dalles', [0.25, 0.24, 0.222]], gravel: ['rocaille', fois(roche, 0.8)], snow: ['neige', neige], chalk: ['gravier', [0.47, 0.44, 0.37]], salt: ['sable', [0.58, 0.54, 0.46]], cobble: ['paves', [0.2, 0.182, 0.16]] }, D = { concrete: ['beton', [0.235, 0.228, 0.212]], sand: ['dune', fois(sable, 1.05)] }, a = M[A] || M.grass, b = A === B && D[B] ? D[B] : M[B] || M.drygrass;
  // la route : terre, sable, neige, glace, boue ou pavés ; deux matières meubles partagent la même image, d'une autre couleur
  const r1 = th.road?.[0] || 'asphalt', r2 = th.road2?.[0] || (rallye ? 'dirt' : r1), deux = !!T.rs?.some((v) => v !== T.rs[0]), coul = { dirt: terre, sand: sable, snow: neige, ice: neige, mud: fois(terre, 0.38), cobble: [0.2, 0.185, 0.165], gravel: gravier }, m1 = SECOND[r1], m2 = deux ? SECOND[r2] : null, k = m1 ? r1 : m2 ? r2 : null, c0 = k ? coul[k] : [0.072, 0.072, 0.073], boue = m1 && m2 ? [...coul[r2].map((v, i) => Math.min(2.5, v / c0[i])), r2 === 'mud' ? 0.55 : 1] : [1, 1, 1, 1];
  const dur = [fois([0.083, 0.082, 0.081], rallye ? 1 : 0.84)], six = froid ? ['neige', neige] : A === 'concrete' ? D.concrete : A === 'sand' ? M.sand : rallye || sec > 0.4 || x.pic ? ['rocaille', mel(mel(herbe, seche, 0.3 + sec * 0.5), roche, 0.2 + 0.3 * sec)] : ['herbe', mel(herbe, seche, 0.22)], vif = th.saison === 'printemps' ? [1.02, 1.12, 0.9] : [1, 1, 1];
  return { ...x, sec, brin: A === 'leaves' ? [0.13, 0.125, 0.045] : null, bords: rallye ? 0 : 1, rouille: rallye || T.def.epoque < 1980 ? 0.7 : 0.12, usure: x.usure ?? (rallye ? 0.9 : T.def.epoque < 1980 ? 0.8 : 0.3), feuille: th.nu ? NU : th.saison === 'automne' ? ROUX : x.feuille, pre: th.nu || froid ? x.pre * 0.3 : x.pre, sols: [k ? SECOND[k][0] : 'fissure', a[0], b[0], 'foret', 'gravier', 'roche', six[0], 'grain'], boue, talus: froid ? [1, 1] : A === 'sand' ? [1, 1] : [k === 'dirt' ? 0 : 3, A === 'grass' || A === 'drygrass' ? 1 : 2],
    teintes: [c0, fois(a[1], vif), b[1], [0.112, 0.081, 0.048], rallye ? gravier : mel(gravier, [0.4, 0.335, 0.235], 0.75), roche, six[1], dur[0]], foret: fois(x.feu > 0.5 ? lin(th.leaf?.[0]?.[0] || '#3f5a2c') : [0.03, 0.05, 0.026], x.feu > 0.5 ? 0.6 : 1), nevé: froid || th.neige ? -1e4 : T.mont ? T.mont.neige : x.pic ? x.relief * 0.62 : 1e5, blanc: froid ? 1 : th.neige ? 0.75 : 0, epais: froid ? 0.75 : 0, route: [m1 ? 1 : 0, m2 ? 1 : 0, k ? 1 : 0, k === 'cobble' ? 1 : k === 'snow' ? 2 : k === 'ice' ? 3 : 0],
    circuit: { c: 'c', run: T.def.run === 'raies' ? 3 : T.def.run === 'bitume' ? 2 : T.def.run === 'gravier' ? 1 : 0, ville: ville ? 1 : 0, tonte: th.mow && A === 'grass' && !rallye ? 1 : 0, rallye: rallye ? 1 : 0 } };
}

// Un petit circuit : les mêmes règles que les grands, plus la couleur du goudron et ce qui le salit (poudre : poussière, neige, glace)
export function petitDe(T, th) { const po = lin(th.dustCol || '#a89c88');
  const J = plaineDe(T, { mow: 0, sec: 0, rock: '#8d8578', ...th }), a = lin(th.asph), l = (a[0] + a[1] + a[2]) / 3, C = th.ground[2] || th.ground[1], f = 0.3 + 0.45 * Math.max(0, Math.min(1, (l - 0.45) / 0.3)), N = { dirt: ['terre', fois(J.teintes[4], 0.95)], gravel: ['rocaille', fois(gris(po, 0.3), 0.55)], chalk: ['gravier', [0.5, 0.465, 0.39]], sand: ['sable', fois(po, 0.7)], snow: ['neige', [0.66, 0.69, 0.74]], concrete: ['beton', [0.23, 0.222, 0.205]], grass: ['herbe', [0.088, 0.128, 0.042]] }[C] || ['rocaille', J.teintes[6]], nuit = th.night > 0.5;
  J.teintes[7] = fois(mel(a, [l, l, l], 0.35), f); J.teintes[0] = fois(J.teintes[7], 0.86); J.sols[0] = 'fissure'; J.sols[6] = N[0]; J.teintes[6] = N[1]; J.usure = l > 0.45 ? 0 : 0.8; J.poudre = [th.ground[0] === 'snow' ? 0 : 1, th.neige || (th.ground[0] === 'snow' && l < 0.45) ? 1 : 0, l > 0.45 ? 1 : 0]; J.petit = true; J.nuit = nuit; return J;
}

// Une vraie ville : les arbres de son climat, le sol de ses jardins. 6 : pavés, ou sable quand la commune a une plage
export function villeDe(V, th) {
  const d = V.def, c = d.climat || (d.mer ? 'mer' : 'france'), C = { chaud: { esp: BOCAGE, feuille: LUISANT, sec: 0.3, haut: [5, 9] }, doux: { esp: BOCAGE, feuille: VERT, sec: 0.1, haut: [5, 9] }, sud: { esp: BOCAGE, feuille: OLIVE, sec: 0.3, haut: [5, 9] }, froid: { esp: ['sap-a', 'fe-a', 'fe-b', 'fe-c'], feuille: VERT, sec: 0, haut: [5, 9] }, mer: { esp: PINS, feuille: OLIVE, sec: 0.35, haut: [4.5, 8] }, france: { esp: BOCAGE, feuille: VERT, sec: 0.12, haut: [5, 9] } }[c] || {}, sable = !d.monde && !!d.mer, k = th.saison === 'printemps' ? [1.02, 1.12, 0.9] : [1, 1, 1];
  return { jeunes: 0.35, taille: 0.6, arbre: [1, 1, 1], feu: 1, pre: th.nu || th.neige ? 0.3 : 0.9, bois: 0, ...C, feuille: th.nu ? NU : th.saison === 'automne' ? ROUX : C.feuille, monde: !!d.monde, sable, ville: true, circuit: null,
    sols: ['beton', 'herbe', 'seche', 'foret', 'gravier', 'dalles', sable ? 'sable' : 'paves', 'grain'], teintes: [[0.5, 0.5, 0.5], fois([0.088, 0.128, 0.042], k), [0.24, 0.212, 0.1], [0.105, 0.079, 0.05], [0.24, 0.222, 0.19], [0.235, 0.224, 0.204], sable ? [0.5, 0.42, 0.29] : [0.17, 0.155, 0.135], [0.074, 0.074, 0.075]] };
}

// le grand pays libre : tous les sols à la fois, 5 le sable et 6 la neige
export function paysDe(th) {
  return { jeunes: 0.35, taille: 0.7, arbre: [1, 1, 1], feu: 0.9, pre: 0.8, bois: 0, esp: MELE, feuille: th.nu ? NU : th.saison === 'automne' ? ROUX : VERT, haut: [5, 9], sec: 0.15, ville: true, circuit: null, bati: 1,
    sols: ['beton', 'herbe', 'seche', 'foret', 'gravier', 'sable', 'neige', 'grain'], teintes: [[0.5, 0.5, 0.5], [0.088, 0.128, 0.042], [0.24, 0.212, 0.1], [0.105, 0.079, 0.05], [0.24, 0.222, 0.19], [0.5, 0.4, 0.26], [0.7, 0.73, 0.79], [0.074, 0.074, 0.075]] };
}
