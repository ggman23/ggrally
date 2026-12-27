// Couleurs : celles qui portent une information (gain, perte, vie, joueurs), et leur version pour les daltoniens.
export const VISIONS = [['normale', 'Normales'], ['rv', 'Rouge et vert se confondent'], ['bj', 'Bleu et jaune se confondent']];
// ce que voit un œil daltonien (Machado, Oliveira et Fernandes, 2009, sévérité maximale), en lumière linéaire
export const OEIL = { protan: [0.152286, 1.052583, -0.204868, 0.114503, 0.786281, 0.099216, -0.003882, -0.048116, 1.051998], deutan: [0.367322, 0.860646, -0.227968, 0.280085, 0.672501, 0.047413, -0.01182, 0.04294, 0.968881], tritan: [1.255528, -0.076749, -0.178779, -0.078411, 0.930809, 0.147602, 0.004733, 0.691367, 0.3039] };
const I = [1, 0, 0, 0, 1, 0, 0, 0, 1], mul = (A, B) => I.map((_, i) => { const l = (i / 3) | 0, c = i % 3; return A[l * 3] * B[c] + A[l * 3 + 1] * B[3 + c] + A[l * 3 + 2] * B[6 + c]; });
// l'image de la course : ce que l'œil perd est reporté sur les canaux qu'il voit
const REPORT = { rv: ['deutan', [0, 0, 0, 0.7, 1, 0, 0.7, 0, 1]], bj: ['tritan', [1, 0, 0.7, 0, 1, 0.7, 0, 0, 0]] };
export function matrice(k) { const R = REPORT[k]; if (!R) return null; const S = OEIL[R[0]], E = mul(R[1], I.map((v, i) => v - S[i])); return I.map((v, i) => v + E[i]); }
// couleurs d'information, modifiées sur place : les dessins les relisent à chaque fois
const N = { GAIN: '#7fe05e', PERTE: '#ff5a3c', NEUTRE: '#f1e8d6', BON: '#6ecb4f', MOYEN: '#ffc02e', BAS: '#ff3b1f', VERT: '#6ecb4f', ROUGE: '#e8402a', FONCE: [0.05, 0.55, 0.12], LEVE: [0.75, 0.05, 0.02], P4: null };
const JEUX = { normale: N, rv: { ...N, GAIN: '#7cc4ff', PERTE: '#ff9d3c', BON: '#4aa8ff', MOYEN: '#ffd23d', BAS: '#ff6a00', VERT: '#4aa8ff', ROUGE: '#ff7a1a', FONCE: [0.03, 0.3, 0.95], LEVE: [0.95, 0.3, 0.01], P4: '#f4f1ea' }, bj: { ...N, P4: '#f4f1ea' } };
export const TON = { ...N };
export function choisirVision(k) { return Object.assign(TON, JEUX[k] || N); }
export const jeuDe = (k) => JEUX[k] || N;
// distance perçue entre deux couleurs (OKLab × 100), pour un œil donné et après un filtre
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), app = (M, c) => (M ? [0, 1, 2].map((i) => Math.max(0, Math.min(1, M[i * 3] * c[0] + M[i * 3 + 1] * c[1] + M[i * 3 + 2] * c[2]))) : c);
const lab = ([r, g, b]) => { const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b), m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b), s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b); return [0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s, 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, 0.0259040371 * l + 0.7825717662 * m - 0.808675766 * s]; };
export function ecart(a, b, oeil = null, filtre = null) { const [A, B] = [a, b].map((h) => lab(app(oeil && OEIL[oeil], app(filtre, [1, 3, 5].map((i) => lin(parseInt(h.slice(i, i + 2), 16) / 255)))))); return 100 * Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]); }
