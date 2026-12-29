// Les circuits difficiles : courts, étroits, et presque jamais droits. Angles droits, épingles, chicanes, escaliers.
// On donne les sommets du tracé [x, y, rayon, demi-largeur] ; les virages sont de vrais arcs de cercle, les lignes sont vraiment droites.
const PAS = 3.6;
export function angles(V, { r = 8, hw = 4.8, depart = null } = {}) {
  const n = V.length, S = V.map((p, i) => {
    const a = V[(i + n - 1) % n], b = V[(i + 1) % n], u = [p[0] - a[0], p[1] - a[1]], v = [b[0] - p[0], b[1] - p[1]], lu = Math.hypot(...u), lv = Math.hypot(...v), t = Math.atan2(u[0] * v[1] - u[1] * v[0], u[0] * v[0] + u[1] * v[1]), R = p[2] || r, k = R * Math.tan(Math.abs(t) / 2);
    return { p, u: [u[0] / lu, u[1] / lu], t, R, k, lu, h: p[3] || hw };
  }), P = [], mets = (x, y, h) => P.push([x, y, h]);
  // arcs et lignes, en points serrés, puis un pas constant tout du long
  S.forEach((s, i) => { const q = S[(i + 1) % n], a0 = Math.atan2(s.u[1], s.u[0]), sg = Math.sign(s.t), ax = s.p[0] - s.u[0] * s.k, ay = s.p[1] - s.u[1] * s.k, cx = ax - Math.sin(a0) * s.R * sg, cy = ay + Math.cos(a0) * s.R * sg, m = Math.max(4, Math.ceil((Math.abs(s.t) * s.R) / 0.6)); for (let j = 0; j <= m; j++) { const a = a0 + (s.t * j) / m; mets(cx + Math.sin(a) * s.R * sg, cy - Math.cos(a) * s.R * sg, s.h); } const l = q.lu - s.k - q.k, d = Math.max(1, Math.ceil(l / 0.8)), [x, y] = P[P.length - 1]; for (let j = 1; j < d; j++) mets(x + (q.u[0] * l * j) / d, y + (q.u[1] * l * j) / d, s.h + ((q.h - s.h) * j) / d); });
  const cum = [0]; P.forEach((p, i) => { const q = P[(i + 1) % P.length]; cum.push(cum[i] + Math.hypot(q[0] - p[0], q[1] - p[1])); }); const L = cum[P.length], N = Math.round(L / PAS); let k0 = 0; if (depart) { let b = 1e9; P.forEach((p, i) => { const d = Math.hypot(p[0] - depart[0], p[1] - depart[1]); if (d < b) { b = d; k0 = i; } }); }
  const cx = (Math.min(...P.map((p) => p[0])) + Math.max(...P.map((p) => p[0]))) / 2, cy = (Math.min(...P.map((p) => p[1])) + Math.max(...P.map((p) => p[1]))) / 2, O = []; let j = 0; for (let i = 0; i < N; i++) { const s = (cum[k0] + (i * L) / N) % L; if (s < cum[j]) j = 0; while (cum[j + 1] < s) j++; const f = (s - cum[j]) / (cum[j + 1] - cum[j] || 1), a = P[j], b = P[(j + 1) % P.length]; O.push([+(a[0] + (b[0] - a[0]) * f - cx).toFixed(2), +(a[1] + (b[1] - a[1]) * f - cy).toFixed(2), +(a[2] + (b[2] - a[2]) * f).toFixed(2)]); }
  return O;
}
const grille = (u, L) => L.map(([x, y, ...q]) => [x * u, y * u, ...q]);

export const SERRES = [
  {
    id: 'equerre', name: 'L\'Équerre', theme: 'port', look: 'nuit', laps: 4, tier: 2, seed: 1203, shoulder: 1.4, traits: 'Dix-huit angles droits',
    blurb: 'Entre les piles de conteneurs, tout tourne à angle droit. Dix-huit fois par tour.',
    pts: angles(grille(25, [[0, 0], [5, 0], [5, 1], [7, 1], [7, 4], [5, 4], [5, 3], [6, 3], [6, 2], [4, 2], [4, 4], [2, 4], [2, 3], [3, 3], [3, 1], [1, 1], [1, 4], [0, 4]]), { r: 8, hw: 4.4, depart: [80, 0] }),
  },
  {
    id: 'escalier', name: 'L\'Escalier', theme: 'arena', look: 'soir', laps: 5, tier: 2, seed: 1217, shoulder: 1.2, traits: 'Gauche, droite, seize marches',
    blurb: 'Une marche à gauche, une marche à droite. En haut, on redescend pareil.',
    pts: angles(grille(23, [[0, 0], [1, 0], [1, 1], [2, 1], [2, 2], [3, 2], [3, 3], [4, 3], [4, 4], [7, 4], [7, 3], [6, 3], [6, 2], [5, 2], [5, 1], [4, 1], [4, 0], [3, 0], [3, -1], [0, -1]]), { r: 7.6, hw: 4.3, depart: [28, -23] }),
  },
  {
    id: 'chicanes', name: 'Les Quatre Chicanes', theme: 'desert', look: 'soir', laps: 5, tier: 2, seed: 1229, shoulder: 1.4, traits: 'Une chicane par ligne droite',
    blurb: 'Quatre lignes droites, et une chicane au milieu de chacune pour ne pas en profiter.',
    pts: angles([[0, 0, 9], [66, 0], [79, 14], [106, 14], [119, 0], [176, 0, 9], [176, 38], [162, 51], [162, 76], [176, 89], [176, 128, 9], [119, 128], [106, 114], [79, 114], [66, 128], [0, 128, 9], [0, 89], [14, 76], [14, 51], [0, 38]], { r: 7.5, hw: 4.2, depart: [40, 0] }),
  },
  {
    id: 'tirebouchon', name: 'Le Tire-Bouchon', theme: 'quarry', laps: 4, tier: 2, seed: 1249, shoulder: 1.2, traits: 'Sept épingles à la suite',
    blurb: 'La rampe des camions : une épingle, dix mètres de répit, une autre épingle.',
    pts: angles([[0, 0], [92, 0, 10], [92, 21, 10], [24, 21, 10], [24, 42, 10], [92, 42, 10], [92, 63, 10], [24, 63, 10], [24, 84, 10], [92, 84, 10], [92, 105, 10], [0, 105]], { r: 9, hw: 4.4, depart: [0, 40] }),
  },
  {
    id: 'faucille', name: 'La Faucille', theme: 'forest', look: 'ete', laps: 4, tier: 2, seed: 1259, shoulder: 1.4, traits: 'Des virages qui se referment',
    blurb: 'Ça a l\'air large à l\'entrée. Ça ne l\'est plus à la sortie.',
    pts: angles([[0, 0, 12], [118, 0, 26, 5.2], [146, 34, 8, 3.9], [104, 44, 9], [88, 24, 7.5], [62, 40, 8], [84, 72, 18, 5], [124, 74, 7.5, 3.9], [128, 104, 8], [70, 108, 9], [54, 78, 8], [30, 92, 7.5], [26, 122, 8], [-14, 118, 20, 5], [-34, 88, 7.5, 3.9], [4, 70, 8], [26, 48, 8], [-6, 30, 8], [-38, 42, 8], [-48, 10, 12]], { r: 8, hw: 4.3, depart: [56, 0] }),
  },
  {
    id: 'escargot', name: 'L\'Escargot', theme: 'neon', look: 'nuit', laps: 3, tier: 3, seed: 1277, shoulder: 1.1, traits: 'Une spirale, aller et retour',
    blurb: 'On s\'enroule jusqu\'au milieu, on fait demi-tour, on se déroule. Le tournis est compris.',
    pts: angles(grille(18.5, [[0, 0], [8, 0], [8, 6], [2, 6], [2, 2], [6, 2], [6, 4], [4, 4], [4, 3], [3, 3], [3, 5], [7, 5], [7, 1], [1, 1], [1, 7], [0, 7]]), { r: 7.6, hw: 4.1, depart: [70, 0] }),
  },
  {
    id: 'teleski', name: 'Le Téléski', theme: 'snow', laps: 4, tier: 3, seed: 1289, shoulder: 1.6, traits: 'Serré, et verglacé',
    blurb: 'Le parking du téléski, en janvier. Les plaques de glace sont exactement là où il faut freiner.',
    pts: angles([[0, 0, 9], [96, 0, 9], [96, 30], [70, 30], [70, 56], [118, 56, 9], [118, 100, 9], [92, 100], [80, 80], [50, 80, 9], [44, 52], [46, 26, 8], [20, 26, 8], [20, 100, 9], [-8, 100, 9], [-8, 62], [0, 40]], { r: 8, hw: 4.7, depart: [52, 0] }),
  },
  {
    id: 'cassetete', name: 'Le Casse-Tête', theme: 'refinery', laps: 3, tier: 3, seed: 1291, shoulder: 1.1, traits: 'Tout à la fois',
    blurb: 'Chicane, épingles, angles droits, tuyaux partout. Personne n\'a jamais fait deux tours pareils.',
    pts: angles([[0, 0, 9], [58, 0], [71, 13], [94, 13], [107, 0], [152, 0, 9], [152, 25, 9], [126, 25, 9], [126, 48], [152, 48], [152, 96, 9], [130, 96, 9], [130, 72], [106, 72], [106, 96, 9], [84, 96, 9], [84, 40, 9, 3.9], [63, 40, 9, 3.9], [63, 96, 9], [42, 96, 9], [42, 27, 9, 3.9], [21, 27, 9, 3.9], [21, 96, 9], [0, 96, 9]], { r: 7.8, hw: 4.2, depart: [32, 0] }),
  },
].map((t) => ({ ...t, cat: 'dur', varie: true, hw: 5, shoulder: t.shoulder + 0.5, pts: t.pts.map(([x, y, h]) => [x, y, +(h + 0.4).toFixed(2)]) }));
