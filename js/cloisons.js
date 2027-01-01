// Une vraie ville, vue depuis un circuit tracé dans ses rues : rien ne dépasse entre les barrières.
// Une façade qui mord sur la piste est reculée, un bâtiment posé en travers est ouvert en deux. Aucun rendu ici.
import { lerp, smooth } from './util.js';
import { boite } from './ville.js';

const AU_LARGE = 1.5; // place gardée derrière le mur, pour le grillage
// coupe un contour par une droite : ce qui reste du côté où `f` est positif
function couper(P, f) { const Q = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = f(P[j]), b = f(P[i]); if (a >= 0 !== b >= 0) { const t = a / (a - b); Q.push([lerp(P[j][0], P[i][0], t), lerp(P[j][1], P[i][1], t)]); } if (b >= 0) Q.push(P[i]); } return Q; }
const propre = (P) => P.filter((p, i) => { const q = P[(i + P.length - 1) % P.length]; return Math.hypot(p[0] - q[0], p[1] - q[1]) > 0.25; });

// rend la ville `V` telle que le circuit `C` la traverse, sans toucher à l'originale
export function ouvrir(V, C) {
  const touches = new Map(), axe = new Map(); let n = 0;
  for (let i = 0; i < C.n; i++) for (const s of [0, 1]) { const g = s ? 1 : -1, W = C.wall[s][i] + AU_LARGE; for (let o = s ? 0 : 1; o <= W; o += 1) { const b = V.dansBati(C.px[i] - C.ty[i] * o * g, C.py[i] + C.tx[i] * o * g); if (!b) continue; touches.set(b, true); if (o < 1) { const m = axe.get(b) || []; m.push(i); axe.set(b, m); } } }
  // pousse un point derrière la barrière la plus proche
  const reculer = ([x, y]) => { const i = C.close(x, y, 1); if (i < 0) return [x, y]; const o = C.offsetAt(i, x, y), s = o > 0 ? 1 : 0, g = s ? 1 : -1, W = C.wall[s][i] + AU_LARGE, u = (x - C.px[i]) * C.tx[i] + (y - C.py[i]) * C.ty[i]; if (Math.abs(o) >= W || Math.abs(u) > 3) return [x, y]; n++; return [x + -C.ty[i] * (W * g - o), y + C.tx[i] * (W * g - o)]; };
  const raboter = (P) => { const Q = []; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(l / 3)); let bouge = false; const L = []; for (let q = 1; q <= m; q++) { const p = [lerp(a[0], b[0], q / m), lerp(a[1], b[1], q / m)], r = reculer(p); if (r[0] !== p[0] || r[1] !== p[1]) bouge = true; L.push(r); } if (bouge) Q.push(...L); else Q.push(b); } return propre(Q); };
  const batis = []; for (const b of V.batis) {
    if (!touches.has(b)) { batis.push(b); continue; } const I = axe.get(b); if (I && I.length > 40) continue; // une dalle, un toit de gare : la piste passe dessus
    let M = [b.P]; if (I) { const i = I[I.length >> 1], W = Math.max(C.wall[0][i], C.wall[1][i]) + AU_LARGE, f = (g) => (p) => g * C.offsetAt(i, p[0], p[1]) - W; M = [couper(b.P, f(-1)), couper(b.P, f(1))]; }
    for (const P0 of M) { if (P0.length < 3) continue; const P = raboter(P0), q = P.length > 2 && boite(P); if (!q || q.w < 0.6) continue; const X = P.map((p) => p[0]), Y = P.map((p) => p[1]), o = { ...b, P, x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) }; o.x = (o.x0 + o.x1) / 2; o.y = (o.y0 + o.y1) / 2; batis.push(o); }
  }
  const loin = (x, y, d = 0.9) => C.wallAt(x, y) > d, barre = (a, b) => [0, 0.5, 1].every((t) => loin(lerp(a[0], b[0], t), lerp(a[1], b[1], t))), cases = new Map();
  const place = (o) => loin(o.x, o.y, o.t === 'tree' ? 1.5 : 0.9);
  return Object.assign(Object.create(V), { batis, recules: n, clos: V.clos.filter((c) => barre(c.a, c.b)), parapets: V.parapets.filter((p) => barre([p[0], p[1]], [p[2], p[3]])), lampes: V.lampes, monuments: V.monuments.filter((m) => m.w > 12 || loin(m.x, m.y, 0)), passages: [], portiques: V.portiques.filter((p) => loin(V.px[p.i], V.py[p.i], 3)),
    dansBati: (x, y) => C.wallAt(x, y) < 1.2 || V.dansBati(x, y), // pas de poteau sur la piste
    cell: (x, y) => { const k = x * 65536 + y; let c = cases.get(k); if (!c) { cases.set(k, (c = V.cell(x, y).filter(place))); if (cases.size > 900) cases.delete(cases.keys().next().value); } return c; } });
}
// le sol de la ville, mis à la hauteur de la piste : de niveau d'une barrière à l'autre, raccordé aux trottoirs sur quelques mètres
export function creuser(V, C) {
  const G = V.grille; if (!G?.z || !C.denivele) return null; const Z = G.z.slice(), S = new Float32Array(Z.length), W = new Float32Array(Z.length); for (let i = 0; i < C.n; i++) { const x = C.px[i], y = C.py[i], h = C.el[i]; if (V.tablier(x, y, h + 1) !== null && Math.abs(V.haut(x, y) - h) > 1) continue; const w = Math.max(C.wall[0][i], C.wall[1][i]) + 1.5, R = w + 7; // sur un pont, le sol est loin dessous : on n'y touche pas
    for (let v = Math.max(0, Math.ceil((y - R - G.y0) / G.pas)); v <= Math.min(G.h - 1, (y + R - G.y0) / G.pas); v++) for (let u = Math.max(0, Math.ceil((x - R - G.x0) / G.pas)); u <= Math.min(G.w - 1, (x + R - G.x0) / G.pas); u++) { const d = Math.hypot(G.x0 + u * G.pas - x, G.y0 + v * G.pas - y); if (d > R) continue; const p = Math.exp(-d * d * 0.12) + 1e-6, q = v * G.w + u; S[q] += p * h; W[q] += p; if (d < w) W[q] = Math.max(W[q], 1e-6); } }
  const B = new Float32Array(Z.length).fill(99); for (let i = 0; i < C.n; i++) { const x = C.px[i], y = C.py[i], w = Math.max(C.wall[0][i], C.wall[1][i]) + 1.5, R = w + 7; for (let v = Math.max(0, Math.ceil((y - R - G.y0) / G.pas)); v <= Math.min(G.h - 1, (y + R - G.y0) / G.pas); v++) for (let u = Math.max(0, Math.ceil((x - R - G.x0) / G.pas)); u <= Math.min(G.w - 1, (x + R - G.x0) / G.pas); u++) { const q = v * G.w + u, d = Math.hypot(G.x0 + u * G.pas - x, G.y0 + v * G.pas - y) - w; if (d < B[q]) B[q] = d; } }
  for (let q = 0; q < Z.length; q++) if (W[q]) Z[q] = lerp(S[q] / W[q], Z[q], smooth(0, 7, B[q])); return Z;
}
// de la place pour un objet de `l` mètres de long et `p` de profondeur, posé face à la piste ?
export function degage(V, C, i, s, recul, l, p) { const g = s ? 1 : -1; for (let u = -l; u <= l; u += Math.max(1.5, l / 3)) for (let v = 0; v <= p; v += Math.max(1, p / 3)) { const j = (((i + Math.round(u / C.ds)) % C.n) + C.n) % C.n, o = (C.wall[s][j] + recul + v) * g, x = C.px[j] - C.ty[j] * o, y = C.py[j] + C.tx[j] * o; if (V.dansBati(x, y) || V.cote(x, y) < 1 || C.wallAt(x, y) < Math.min(0.5, recul)) return false; } return true; }
