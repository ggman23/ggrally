// Le pays : réseau de routes, côte, relief, forêts et bâtiments, calculés à partir de la carte.
// Aucun rendu ici. Même interface que les grands circuits pour la simulation, plus le guidage.
import { clamp, clamp01, lerp, rng, smooth, vnoise, fbm, wrapAngle } from './util.js';
import { SURF } from './track.js';
import { MISSIONS } from './data/missions.js';
import * as D from './data/monde.js';

const S = D.ECH, DS = 4, CASE = 32, GR = 8, GC = 20, REG = ['foret', 'cimes', 'plaine', 'desert', 'usines', 'port', 'ile'];
const SOLS = { bitume: SURF.ROAD, terre: SURF.TRACK, sable: SURF.SAND, neige: SURF.SNOW };
const LAM = { n: 130, r: 95, v: 70, t: 60, g: 62, s: 84 };
// ce qui pousse ou traîne : [genre, variantes, nombre pour 1000 m², échelle mini, maxi, rayon occupé, rayon solide, distance à la route, regroupement]
const FLORE = {
  foret: [['pine', [0], 9, 0.9, 1.85, 1.4, 0.42, 3, 0.36], ['tree', [0, 1, 2], 4, 0.9, 1.5, 1.8, 0.5, 3.4, 0.4], ['bush', [0, 1, 2], 6, 0.6, 1.4, 0.8, 0, 1, 0.3], ['rock', [0, 1], 0.5, 0.6, 1.5, 1.2, 0.85, 4, 0.5], ['logs', [0], 0.1, 0.9, 1.1, 2.6, 1.6, 5, 0.6]],
  cimes: [['pine', [1], 5.5, 0.9, 1.8, 1.4, 0.42, 3, 0.45], ['rocks', [0, 1], 1.4, 0.6, 1.5, 0.9, 0.5, 2.4, 0.4], ['rock', [0, 1, 2], 0.8, 0.9, 2.4, 1.2, 0.85, 4, 0.5], ['pic', [0, 1, 2], 0.42, 0.75, 1.35, 13, 9.4, 9, 0.46], ['chalet', [0, 1], 0.1, 0.9, 1.1, 6.5, 4.4, 7, 0.4]],
  plaine: [['tree', [0, 1, 2], 1.7, 0.95, 1.65, 2, 0.5, 4, 0.52], ['bush', [0, 1, 2], 2.4, 0.6, 1.2, 0.8, 0, 1.4, 0.5], ['hay', [0], 0.5, 0.9, 1.1, 1.5, 0.9, 5, 0.55]],
  desert: [['rocks', [0, 1, 2], 1.4, 0.5, 1.5, 0.9, 0.5, 1.6, 0.42], ['cactus', [0], 1.2, 0.9, 1.6, 0.8, 0.42, 2.4, 0.5], ['bush', [0, 1], 1.2, 0.4, 0.8, 0.7, 0, 1, 0.5], ['mesa', [0, 1], 0.2, 0.7, 1.3, 13, 9.6, 12, 0.5], ['rock', [0, 1, 2], 0.5, 0.8, 2.4, 1.2, 0.85, 4, 0.5]],
  usines: [['pile', [0], 0.5, 0.9, 1.4, 3, 1.9, 4, 0.4], ['container', [0, 1, 2, 3, 4], 1, 1, 1, 3.6, 0, 3, 0.45], ['tank', [0, 1, 2], 0.3, 0.9, 1.3, 5.6, 4.6, 5, 0.45], ['barrel', [0], 0.8, 1, 1.1, 0.8, 0.5, 2, 0.5], ['bush', [0, 2], 0.8, 0.5, 1, 0.8, 0, 1, 0.5], ['cheminee', [0], 0.12, 0.9, 1.2, 4, 2, 7, 0.4]],
  port: [['palm', [0], 1.2, 0.9, 1.35, 1.2, 0.36, 2, 0.5], ['bush', [0, 1], 1.4, 0.6, 1, 0.8, 0, 1.2, 0.5], ['container', [0, 1, 2, 3, 4], 0.7, 1, 1, 3.6, 0, 3, 0.55], ['crate', [0], 0.6, 1, 1.2, 1, 0.75, 2, 0.6], ['tree', [0, 1], 0.7, 0.8, 1.2, 1.8, 0.45, 3, 0.5]],
  ile: [['bush', [0, 1, 2], 4, 0.6, 1.2, 0.8, 0, 1, 0.4], ['rock', [0, 1, 2], 1.4, 0.8, 2, 1.2, 0.85, 3, 0.4], ['palm', [0], 0.9, 0.9, 1.3, 1.2, 0.36, 2, 0.5]],
};
// repères visibles de loin : [genre, x, y, cap, échelle, rayon solide, variante]
const REPERES = [
  ['phare', 662, 22, 0, 1, 4.6], ['roue', 226, 458, 0.5, 1, 5], ['gantry', 92, 486, 1.57, 1, 0], ['gantry', 128, 534, 0.4, 1, 0], ['chateaudeau', 498, 346, 0, 1, 3.4], ['chateaudeau', 398, 512, 0, 1, 3.4], ['observatoire', 566, 190, 0.6, 1, 8.4],
  ['eolienne', 372, 82, 0.2, 1, 1.6], ['eolienne', 398, 86, 0.2, 1, 1.6], ['eolienne', 470, 84, 0.2, 1, 1.6], ['eolienne', 748, 96, 0.2, 1, 1.6], ['eolienne', 902, 214, 0.2, 1, 1.6], ['eolienne', 938, 290, 0.2, 1, 1.6], ['eolienne', 906, 484, 0.2, 1, 1.6],
  ['plane', 884, 408, 0.7, 1, 0, 0], ['cheminee', 540, 566, 0, 1.6, 3.2], ['cheminee', 702, 506, 0, 1.5, 3], ['chateaudeau', 604, 384, 0, 0.9, 3.1], ['observatoire', 816, 268, 2, 0.8, 6.8],
];

function polygone(d) { const v = d.match(/-?\d+(\.\d+)?/g).map(Number), P = []; let x = v[0], y = v[1]; for (let i = 2; i < v.length; i += 6) { const [a, b, c, e, f, g] = v.slice(i, i + 6); for (let k = 0; k < 14; k++) { const t = k / 14, u = 1 - t; P.push([(u ** 3 * x + 3 * u * u * t * a + 3 * u * t * t * c + t ** 3 * f) * S, (u ** 3 * y + 3 * u * u * t * b + 3 * u * t * t * e + t ** 3 * g) * S]); } x = f; y = g; } return P; }
function distPoly(P, x, y) { let d = 1e18, dedans = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const [ax, ay] = P[j], [bx, by] = P[i], ux = bx - ax, uy = by - ay, t = clamp01(((x - ax) * ux + (y - ay) * uy) / (ux * ux + uy * uy || 1)), q = (x - ax - ux * t) ** 2 + (y - ay - uy * t) ** 2; if (q < d) d = q; if (by > y !== ay > y && x < ((ax - bx) * (y - by)) / (ay - by) + bx) dedans = !dedans; } return dedans ? Math.sqrt(d) : -Math.sqrt(d); }

const { MONDE_DEF } = D; export { MONDE_DEF };

let res = null, fait = null;
// les routes seules : de quoi dessiner la carte sans construire le pays
export function reseau() {
  if (res) return res; const seed = MONDE_DEF.seed, N = D.NOEUDS, ids = Object.keys(N), nb = ids.length, no = Object.fromEntries(ids.map((k, i) => [k, i])), nx = ids.map((k) => N[k][0] * S), ny = ids.map((k) => N[k][1] * S);
  // --- arêtes : une tangente commune pour les deux branches qui se font face à un carrefour
  const A = D.ARETES.map(([a, b, t], i) => ({ i, id: `${a}>${b}`, a: no[a], b: no[b], t, ty: D.ROUTES[t] })), par = ids.map(() => []), arete = {}; for (const e of A) { par[e.a].push([e, 0]); par[e.b].push([e, 1]); arete[e.id] = e; }
  const dirs = new Map(); ids.forEach((_, n) => {
    const L = par[n].map(([e, s]) => { const o = s ? e.a : e.b, dx = nx[o] - nx[n], dy = ny[o] - ny[n], l = Math.hypot(dx, dy); return { e, s, x: dx / l, y: dy / l, imp: e.t === 'n' ? 2 : e.t === 'r' ? 1 : 0 }; }), C = [];
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) C.push([L[i].x * L[j].x + L[i].y * L[j].y - 0.18 * Math.min(L[i].imp, L[j].imp) - (L[i].e.t === L[j].e.t ? 0.1 : 0), L[i], L[j]]); C.sort((a, b) => a[0] - b[0]);
    for (const [c, p, q] of C) if (c < -0.3 && !p.ok && !q.ok) { p.ok = q.ok = true; const x = p.x - q.x, y = p.y - q.y, l = Math.hypot(x, y); p.x = x / l; p.y = y / l; q.x = -p.x; q.y = -p.y; }
    for (const p of L) dirs.set(p.e.i * 2 + p.s, [p.x, p.y]);
  });
  const PX = [], PY = [], TX = [], TY = [], HW = [], RS = [], ED = [], K = [];
  for (const e of A) {
    const [ux, uy] = dirs.get(e.i * 2), [vx, vy] = dirs.get(e.i * 2 + 1), ax = nx[e.a], ay = ny[e.a], bx = nx[e.b], by = ny[e.b], d = Math.hypot(bx - ax, by - ay), m = d * 1.05, sd = seed + e.i * 31, M = Math.ceil(d / 3); let P = [];
    for (let k = 0; k <= M; k++) { const t = k / M, t2 = t * t, t3 = t2 * t, h0 = 2 * t3 - 3 * t2 + 1, h1 = t3 - 2 * t2 + t, h2 = -2 * t3 + 3 * t2, h3 = t3 - t2; P.push([h0 * ax + h1 * ux * m + h2 * bx - h3 * vx * m, h0 * ay + h1 * uy * m + h2 * by - h3 * vy * m]); }
    let s = 0; P = P.map((p, k) => { const a = P[Math.max(0, k - 1)], b = P[Math.min(M, k + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; if (k) s += Math.hypot(p[0] - P[k - 1][0], p[1] - P[k - 1][1]); const w = smooth(6, 70, Math.min(s, d - s)), o = (vnoise(s / (LAM[e.t] / 2), 0.5, sd) - 0.5) * 2 * e.ty.amp * w; return [p[0] - ((b[1] - a[1]) / l) * o, p[1] + ((b[0] - a[0]) / l) * o]; });
    for (let it = 0; it < 14; it++) for (let k = 1; k < M; k++) P[k] = [(P[k - 1][0] + 2 * P[k][0] + P[k + 1][0]) / 4, (P[k - 1][1] + 2 * P[k][1] + P[k + 1][1]) / 4];
    const cum = [0]; for (let k = 1; k <= M; k++) cum.push(cum[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1])); const L = cum[M], n = Math.max(6, Math.round(L / DS)); e.o = PX.length; e.n = n + 1; e.len = L; e.ds = L / n; let c = 0;
    for (let k = 0; k <= n; k++) { const q = (k / n) * L; while (c < M - 1 && cum[c + 1] < q) c++; const f = (q - cum[c]) / (cum[c + 1] - cum[c] || 1); PX.push(lerp(P[c][0], P[c + 1][0], f)); PY.push(lerp(P[c][1], P[c + 1][1], f)); HW.push(e.ty.hw); RS.push(SOLS[e.ty.sol]); ED.push(e.i); }
    for (let k = 0; k <= n; k++) { const i = e.o + Math.max(0, k - 1), j = e.o + Math.min(n, k + 1), dx = PX[j] - PX[i], dy = PY[j] - PY[i], l = Math.hypot(dx, dy); TX.push(dx / l); TY.push(dy / l); }
    for (let k = 0; k <= n; k++) { const i = e.o + Math.max(0, k - 2), j = e.o + Math.min(n, k + 2); K.push(wrapAngle(Math.atan2(TY[j], TX[j]) - Math.atan2(TY[i], TX[i])) / ((j - i) * e.ds)); }
  }
  return (res = { seed, nb, no, nx, ny, A, par, arete, PX, PY, TX, TY, HW, RS, ED, K });
}
export function buildMonde() {
  if (fait) return fait; const { seed, nb, no, nx, ny, A, par, arete, PX, PY, TX, TY, HW, RS, ED, K } = reseau();
  const n = PX.length, F = (L) => Float32Array.from(L), px = F(PX), py = F(PY), tx = F(TX), ty = F(TY), hw = F(HW), k = F(K), lk = F(K.map(Math.abs)), rs = Uint8Array.from(RS), ed = Uint8Array.from(ED), zero = new Float32Array(n), x0 = -30 * S, y0 = -40 * S, x1 = 1030 * S, y1 = 640 * S;
  const H = new Map(), cle = (a, b) => (a + 512) * 4096 + b + 512; for (let i = 0; i < n; i++) { const q = cle(Math.floor(px[i] / CASE), Math.floor(py[i] / CASE)); (H.get(q) || H.set(q, []).get(q)).push(i); }
  const near = (x, y, fn, r = 1) => { const a = Math.floor(x / CASE), b = Math.floor(y / CASE); for (let u = a - r; u <= a + r; u++) for (let v = b - r; v <= b + r; v++) { const L = H.get(cle(u, v)); if (L) for (const i of L) fn(i); } };

  // --- côte : distance au rivage, en mètres, positive sur terre ; les routes ont toujours de la terre sous elles
  const P1 = polygone(D.COTE), P2 = polygone(D.COTE_ILE), cw = Math.ceil((x1 - x0) / GC) + 2, ch = Math.ceil((y1 - y0) / GC) + 2, cote = new Float32Array(cw * ch); for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { const x = x0 + i * GC, y = y0 + j * GC; cote[j * cw + i] = Math.max(distPoly(P1, x, y), distPoly(P2, x, y)); }
  const lin = (G, w, h, pas, x, y) => { let u = clamp((x - x0) / pas, 0, w - 1.001), v = clamp((y - y0) / pas, 0, h - 1.001); const i = Math.floor(u), j = Math.floor(v), q = j * w + i; u -= i; v -= j; return lerp(lerp(G[q], G[q + 1], u), lerp(G[q + w], G[q + w + 1], u), v); };
  const proche = (x, y, r = 1) => { let b = 1e18, bi = -1; near(x, y, (i) => { const d = (x - px[i]) ** 2 + (y - py[i]) ** 2; if (d < b) { b = d; bi = i; } }, r); return bi; };
  const bord = (x, y, r = 1) => { let b = 60; near(x, y, (i) => { const u = (x - px[i]) * tx[i] + (y - py[i]) * ty[i], o = Math.abs(u) < 3 ? Math.abs((y - py[i]) * tx[i] - (x - px[i]) * ty[i]) : Math.hypot(x - px[i], y - py[i]); if (o - hw[i] < b) b = o - hw[i]; }, r); return b; }; // distance au bord de la route la plus proche
  const terre = (x, y) => { const c = lin(cote, cw, ch, GC, x, y) + (vnoise(x * 0.021, y * 0.021, seed + 2) - 0.5) * 26 + (vnoise(x * 0.09, y * 0.09, seed + 3) - 0.5) * 5; return c > 16 ? c : Math.max(c, 7.5 - bord(x, y)); };

  // --- régions : poids lissés, lus dans une petite grille
  const RG = 24, rw = Math.ceil((x1 - x0) / RG) + 2, rh = Math.ceil((y1 - y0) / RG) + 2, poids = REG.map(() => new Float32Array(rw * rh));
  for (let j = 0; j < rh; j++) for (let i = 0; i < rw; i++) { const x = (x0 + i * RG) / S, y = (y0 + j * RG) / S, b = (fbm(x * 0.02, y * 0.02, 3, seed + 8) - 0.5) * 0.7; let t = 0; REG.forEach((r, q) => { const [cx, cy, ax, ay] = D.COINS[r], d = Math.hypot((x - cx) / ax, (y - cy) / ay) + b * (r === 'ile' ? 0 : 1), w = Math.exp(-Math.max(0, d - 0.72) * 8.5) + 1e-9 * (q + 1); poids[q][j * rw + i] = w; t += w; }); for (const G of poids) G[j * rw + i] /= t; }
  const zones = (x, y, out = new Array(7)) => { for (let q = 0; q < 7; q++) out[q] = lin(poids[q], rw, rh, RG, x, y); return out; }, Z = new Array(7);
  const region = (x, y) => { zones(x, y, Z); let b = 0; for (let q = 1; q < 7; q++) if (Z[q] > Z[b]) b = q; return REG[b]; };
  const LAC = { x: 686 * S, y: 178 * S, a: 27 * S, b: 23 * S }, lac = (x, y) => 1 - Math.hypot((x - LAC.x) / LAC.a, (y - LAC.y) / LAC.b) + (vnoise(x * 0.03, y * 0.03, seed + 5) - 0.5) * 0.22; // positif sur la glace

  // --- au bord de la route : missions aux carrefours, circuits et services le long des arêtes
  const lieux = [], poser = (o) => { o.n = lieux.length; lieux.push(o); return o; };
  for (const m of MISSIONS) { const c = no[m.id], L = par[c].map(([e, s]) => { const i = s ? e.o + e.n - 1 : e.o, g = s ? -1 : 1; return { a: Math.atan2(ty[i] * g, tx[i] * g), h: e.ty.hw }; }).sort((p, q) => p.a - q.a); let best = null; L.forEach((p, i) => { const q = L[(i + 1) % L.length], g = i + 1 < L.length ? q.a - p.a : q.a + 6.28319 - p.a; if (!best || g > best.g) best = { g, a: p.a + g / 2, h: Math.max(p.h, q.h) }; }); const d = clamp((best.h + 9) / Math.sin(Math.min(best.g, 3.1) / 2), best.h + 9.5, 34); poser({ k: 'mission', id: m.id, x: nx[c] + Math.cos(best.a) * d, y: ny[c] + Math.sin(best.a) * d, a: best.a, r: 7 }); }
  const surArete = (id, t, c = 1, d = 0) => { const e = arete[id], q = clamp(t, 0, 1) * (e.n - 1), i = e.o + Math.min(e.n - 2, Math.floor(q)), f = q - Math.floor(q), j = i + 1, o = (e.ty.hw + d) * c * (d ? 1 : 0); const X = lerp(px[i], px[j], f), Y = lerp(py[i], py[j], f); return { x: X - ty[i] * o, y: Y + tx[i] * o, a: Math.atan2(tx[i] * c, -ty[i] * c), h: Math.atan2(ty[i], tx[i]), i: f < 0.5 ? i : j, e }; };
  D.LIEUX.forEach((l, i) => { const p = surArete(l.a, l.t, l.c, 9.5); poser({ k: l.k, id: l.id, u: `${l.k[0]}${i}`, x: p.x, y: p.y, a: p.a, r: 7 }); });
  D.DEFIS.forEach((f) => { const c = no[f.de], L = par[c].map(([e, s]) => { const i = s ? e.o + e.n - 1 : e.o, g = s ? -1 : 1; return Math.atan2(ty[i] * g, tx[i] * g); }), pris = lieux.filter((l) => Math.hypot(l.x - nx[c], l.y - ny[c]) < 50); let best = null; for (let q = 0; q < 48; q++) { const a = (q / 48) * 6.28319; for (const d of [18, 24, 30]) { const x = nx[c] + Math.cos(a) * d, y = ny[c] + Math.sin(a) * d, v = Math.min(bord(x, y) - 8, 6) + Math.min(6, ...pris.map((l) => Math.hypot(l.x - x, l.y - y) - 17)) - d * 0.05; if (!best || v > best.v) best = { v, x, y, a }; } } poser({ k: 'defi', id: f.id, x: best.x, y: best.y, a: best.a, r: 6.5 }); });
  const radars = D.RADARS.map((r) => { const p = surArete(r.a, r.t); return { ...r, x: p.x, y: p.y, a: p.h, i: p.i, w: p.e.ty.hw }; }), glisses = D.GLISSES.map((g) => { const e = arete[g.a]; return { ...g, i0: e.o + Math.round(g.t0 * (e.n - 1)), i1: e.o + Math.round(g.t1 * (e.n - 1)) }; });
  const sauts = D.SAUTS.map((s) => { const p = surArete(s.a, s.t), a = s.sens > 0 ? p.h : wrapAngle(p.h + Math.PI), sd = p.e.ty.hw * 0.52; return { ...s, i: p.i, a, x: p.x + Math.sin(a) * sd * -1, y: p.y + Math.cos(a) * sd, w: p.e.ty.hw * 0.9, l: 8, h: 1.7 }; }), ramps = sauts.map((s) => ({ x: s.x, y: s.y, a: s.a, w: s.w, l: s.l, h: s.h, s: 0, id: s.id }));
  const granges = D.GRANGES.map((g) => { const p = surArete(g.a, g.t, g.c, g.d); return { ...g, x: p.x, y: p.y, a: p.a, r: 6 }; });

  // --- relief : grille lissée ; plate autour des lieux et sur le lac
  const gw = Math.ceil((x1 - x0) / GR) + 3, gh = Math.ceil((y1 - y0) / GR) + 3, HG = new Float32Array(gw * gh), AMP = [8, 13, 3.4, 6.5, 0.5, 0.5, 5], plats = [...lieux.map((l) => [l.x, l.y, 13, 34]), ...granges.map((g) => [g.x, g.y, 12, 30]), ...REPERES.map((r) => [r[1] * S, r[2] * S, 10, 26])], ZZ = new Array(7);
  const brut = (x, y) => { zones(x, y, ZZ); let a = 0; for (let q = 0; q < 7; q++) a += ZZ[q] * AMP[q]; const f = fbm(x / 175 + 40, y / 175 + 40, 2, seed + 11), dune = ZZ[3] * 1.7 * Math.sin(x * 0.05 + y * 0.022 + 5 * fbm(x / 260, y / 260, 2, seed + 12)); let h = Math.max(0, f - 0.3) * 2 * a + dune + 1.7 * ZZ[3]; const l = lac(x, y); if (l > -0.5) h *= smooth(0.02, -0.45, l); return h; };
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) { const x = x0 + i * GR, y = y0 + j * GR, c = lin(cote, cw, ch, GC, x, y); HG[j * gw + i] = c < -10 ? 0 : brut(x, y) * smooth(2, 95, c); }
  for (const [x, y, r0, r1] of plats) { const h = lin(HG, gw, gh, GR, x, y), a = Math.floor((x - r1 - x0) / GR), b = Math.ceil((x + r1 - x0) / GR), c = Math.floor((y - r1 - y0) / GR), d = Math.ceil((y + r1 - y0) / GR); for (let j = Math.max(0, c); j <= Math.min(gh - 1, d); j++) for (let i = Math.max(0, a); i <= Math.min(gw - 1, b); i++) { const q = 1 - smooth(r0, r1, Math.hypot(x0 + i * GR - x, y0 + j * GR - y)); if (q > 0) HG[j * gw + i] = lerp(HG[j * gw + i], h, q); } }
  // interpolation quadratique : ni marche ni cassure sous les roues ; `g` reçoit la pente
  const sol = (x, y, g) => { const u = (x - x0) / GR, v = (y - y0) / GR, i = Math.round(u), j = Math.round(v); if (i < 1 || j < 1 || i > gw - 2 || j > gh - 2) { if (g) g[0] = g[1] = 0; return 0; } const a = u - i, b = v - j, ax = 0.5 * (0.5 - a) ** 2, cx = 0.5 * (0.5 + a) ** 2, bx = 1 - ax - cx, ay = 0.5 * (0.5 - b) ** 2, cy = 0.5 * (0.5 + b) ** 2, by = 1 - ay - cy, q = j * gw + i, r = (p) => HG[p - 1] * ax + HG[p] * bx + HG[p + 1] * cx, A0 = r(q - gw), A1 = r(q), A2 = r(q + gw); if (g) { const dr = (p) => HG[p - 1] * (a - 0.5) - HG[p] * 2 * a + HG[p + 1] * (a + 0.5); g[0] = (dr(q - gw) * ay + dr(q) * by + dr(q + gw) * cy) / GR; g[1] = (A0 * (b - 0.5) - A1 * 2 * b + A2 * (b + 0.5)) / GR; } return A0 * ay + A1 * by + A2 * cy; };
  // la grève descend doucement sous l'eau
  const fond = (t) => (t > 5 ? 0 : -Math.min(2.6, (5 - t) * 0.17)), alt = (x, y) => { const c = lin(cote, cw, ch, GC, x, y); return sol(x, y) + (c > 26 ? 0 : fond(terre(x, y))); };

  // --- objets : posés d'avance (bâtiments, repères) puis engendrés case par case
  const fixes = new Map(), pris = [], R = rng(seed * 7919), libre = (x, y, r, m = 0) => pris.every((o) => (o[0] - x) ** 2 + (o[1] - y) ** 2 > (o[2] + r + m) ** 2), kc = (x, y) => cle(Math.floor(x / CASE), Math.floor(y / CASE));
  const ajoute = (o) => { const q = kc(o.x, o.y); (fixes.get(q) || fixes.set(q, []).get(q)).push(o); return o; }; // { t, v, x, y, a, s|sx,sy,sz, r (cercle), bx, by (boîte) }
  for (const l of [...lieux, ...granges]) pris.push([l.x, l.y, l.r + 3.5]); for (const s of sauts) for (const q of [-14, 0, 14, 28]) pris.push([s.x + Math.cos(s.a) * q, s.y + Math.sin(s.a) * q, 5]);
  const bati = (t, x, y, a, bx, by, o = {}) => { ajoute({ t, v: 0, x, y, a, s: 1, bx, by, ...o }); pris.push([x, y, Math.hypot(bx, by) * 0.92]); };
  for (const [t, X, Y, a, s, r, v = 0] of REPERES) { const x = X * S, y = Y * S; if (t === 'gantry') { bati(t, x, y, a, 5, 6, { s, loin: 1 }); continue; } if (t === 'plane') { bati(t, x, y, a, 9, 2.4, { s }); continue; } ajoute({ t, v, x, y, a, s, r, loin: 1 }); pris.push([x, y, r + 2]); }
  for (const l of lieux) { if (l.k === 'defi') continue; const d = l.r + (l.k === 'mission' ? 5 : 9.5), x = l.x + Math.cos(l.a) * d, y = l.y + Math.sin(l.a) * d; if (l.k === 'mission') { const w = 3.4; if (bord(x, y) > w + 1.5) ajoute({ t: 'cabane', v: l.n % 3, x, y, a: l.a + Math.PI, s: 1, bx: 1.9, by: 2.5 }), pris.push([x, y, 3.4]); } else { const g = l.k === 'service' ? 'boutique' : 'portique'; if (bord(x, y) > 6.5) bati(g, x, y, l.a + Math.PI, 4, 7, { v: l.k === 'service' ? Object.keys(D.SERVICES).indexOf(l.id) : l.n % 4, s: 1 }); } }
  for (const g of granges) bati('grange', g.x + Math.cos(g.a) * 9, g.y + Math.sin(g.a) * 9, g.a + Math.PI, 5, 4.2);
  // rues : maisons de part et d'autre, et quelques hangars dans les usines
  for (const e of A) { const ville = e.t === 'v' ? 1 : 0; for (const c of [-1, 1]) for (let q = 5; q < e.n - 5;) { const i = e.o + q, z = region(px[i], py[i]), us = z === 'usines' && e.t === 'r'; if (!ville && !us) { q += 4; continue; } const W = us ? R.range(12, 20) : R.range(8.5, 15), B = us ? R.range(10, 15) : R.range(8, 12), o = (hw[i] + (us ? R.range(6, 11) : R.range(3, 4.6)) + B / 2) * c, m = e.o + Math.min(e.n - 1, q + Math.round(W / 2 / DS)), x = px[m] - ty[m] * o, y = py[m] + tx[m] * o; q += Math.ceil(W / DS) + (R.chance(us ? 0.8 : 0.28) ? R.int(1, us ? 6 : 3) : 0); if (R.chance(us ? 0.45 : 0.08)) continue; const r = Math.hypot(W, B) / 2; if (terre(x, y) < r + 7 || bord(x, y) < Math.max(B, 7) / 2 + 1.6 || !libre(x, y, r * 0.86)) continue; let ok = true; const a = Math.atan2(ty[m], tx[m]); for (const u of [-0.5, 0, 0.5]) for (const v of [-0.5, 0.5]) if (bord(x + Math.cos(a) * u * W - Math.sin(a) * v * B, y + Math.sin(a) * u * W + Math.cos(a) * v * B) < 1.7) ok = false; if (!ok) continue; const h = us ? R.range(6, 10) : R.range(5, 13) * (R.chance(0.14) ? 1.5 : 1); ajoute({ t: us ? 'hangar' : 'bldg', v: us ? R.int(0, 2) : 0, x, y, a, s: 1, sx: W, sy: h, sz: B, bx: W / 2, by: B / 2, col: us ? R.int(0, 3) : R.int(0, 6) }); pris.push([x, y, r * 0.86]); if (!us) ajoute({ t: 'roofkit', v: R.int(0, 2), x, y, a: a + 1.57, s: Math.min(W, B) / 9, h }); } }
  // lampadaires : rues, nationales près des villes, usines
  const lampes = []; for (const e of A) { if (e.t !== 'v' && e.t !== 'n' && e.t !== 'r') continue; let c = 1; for (let q = 5; q < e.n - 3; q += e.t === 'v' ? 6 : 9) { const i = e.o + q, z = region(px[i], py[i]); if (e.t !== 'v' && z !== 'usines' && z !== 'plaine' && z !== 'port') continue; c = -c; const o = (hw[i] + 1.5) * c, x = px[i] - ty[i] * o, y = py[i] + tx[i] * o; if (bord(x, y) < 1 || !libre(x, y, 0.4)) continue; ajoute({ t: 'lamp', v: 0, x, y, a: Math.atan2(-tx[i] * -c, ty[i] * -c), s: 1, r: 0.26 }); lampes.push([x - -ty[i] * 3 * c, y - tx[i] * 3 * c]); } }
  // nains de jardin : cachés à l'écart, toujours au même endroit
  const nains = []; { const Q = rng(seed + 77), ordre = Q.shuffle(A.map((e) => e.i)); for (let t = 0; nains.length < D.NB_NAINS && t < 4000; t++) { const e = A[ordre[t % ordre.length]], i = e.o + Q.int(4, e.n - 5), c = Q.chance(0.5) ? 1 : -1, d = hw[i] + Q.range(7, t % 3 ? 30 : 58), x = px[i] - ty[i] * d * c, y = py[i] + tx[i] * d * c; if (terre(x, y) < 14 || bord(x, y) < 6 || lac(x, y) > -0.05 || !libre(x, y, 1.4, 1) || nains.some((q) => Math.hypot(q.x - x, q.y - y) < 110)) continue; nains.push({ n: nains.length, x, y, a: Math.atan2(py[i] - y, px[i] - x) }); pris.push([x, y, 2.2]); } }

  const cases = new Map(), prisDe = new Map(); for (const o of pris) for (let u = Math.floor((o[0] - o[2] - 8) / CASE); u <= Math.floor((o[0] + o[2] + 8) / CASE); u++) for (let v = Math.floor((o[1] - o[2] - 8) / CASE); v <= Math.floor((o[1] + o[2] + 8) / CASE); v++) { const q = cle(u, v); (prisDe.get(q) || prisDe.set(q, []).get(q)).push(o); }
  function cell(cx, cy) {
    const q = cle(cx, cy); let c = cases.get(q); if (c) return c; c = (fixes.get(q) || []).slice(); const mx = (cx + 0.5) * CASE, my = (cy + 0.5) * CASE, G = rng((cx * 73856093) ^ (cy * 19349663) ^ (seed * 83492791)), mer = lin(cote, cw, ch, GC, mx, my); if (mer > -26) {
      const P = [], own = [], W = zones(mx, my), deja = prisDe.get(q) || []; near(mx, my, (i) => P.push(i)); const route = (x, y) => { let b = 60; for (const i of P) { const d = Math.hypot(x - px[i], y - py[i]) - hw[i]; if (d < b) b = d; } return b; };
      REG.forEach((z, zi) => { if (W[zi] < 0.05) return; for (const [type, vs, dens, s0, s1, rl, rs2, dr, gr] of FLORE[z]) for (let i = 0, e = Math.floor(dens * W[zi] * 1.74 + G()); i < e; i++) {
        const x = (cx + G()) * CASE, y = (cy + G()) * CASE, v = G.pick(vs), s = G.range(s0, s1), a = G() * 6.28; if (vnoise(x * 0.045 + 3, y * 0.045 + 3, seed + 3) + G() * 0.2 < gr) continue; const r = rl * s; if (route(x, y) < dr + r * 0.6) continue; if (terre(x, y) < 9 + r) continue; const lg = lac(x, y); if (lg > -0.06 - r * 0.012) continue;
        if (deja.some((o) => (o[0] - x) ** 2 + (o[1] - y) ** 2 < (o[2] + r) ** 2) || own.some((o) => (o[0] - x) ** 2 + (o[1] - y) ** 2 < ((o[2] + r) * 0.72) ** 2)) continue; own.push([x, y, r]); c.push({ t: type, v, x, y, a, s, ...(type === 'container' ? { bx: 3.05, by: 1.25 } : { r: rs2 * s }) }); } });
    }
    cases.set(q, c); if (cases.size > 900) cases.delete(cases.keys().next().value); return c;
  }

  // --- interface de la simulation ------------------------------------------------
  const T = { def: MONDE_DEF, big: true, libre: true, rally: false, n, ds: DS, len: n * DS, px, py, tx, ty, k, hw, line: zero, lk, cuts: [], reverse: false, x0, y0, x1, y1, seed, wall: [zero, zero], run: [zero, zero], kerb: [zero, zero], cn: [zero, zero], pit: null, cross: null, rs, ed, ramps, pickups: [], near, notes: [], el: true, A, arete, noeud: no, par, nx, ny, lieux, radars, sauts, glisses, granges, nains, lampes, region, zones, REG, terre, bord, lac, sol, alt, cell, fixes, CASE, surArete };
  { const G = new Set(); for (const L of Object.values(FLORE)) for (const [t, vs] of L) for (const v of vs) G.add(`${t}|${v}`); for (const L of fixes.values()) for (const o of L) G.add(`${o.t}|${o.v || 0}`); T.genres = [...G]; } // tout ce que le décor doit savoir dessiner
  T.close = proche; T.nearestIdx = (x, y) => { for (const r of [1, 2, 4, 8]) { const i = proche(x, y, r); if (i >= 0) return i; } let b = 1e18, bi = 0; for (let i = 0; i < n; i += 3) { const d = (x - px[i]) ** 2 + (y - py[i]) ** 2; if (d < b) { b = d; bi = i; } } return bi; };
  T.track = (i, x, y) => { const j = proche(x, y); return j < 0 ? T.nearestIdx(x, y) : j; };
  T.offsetAt = (i, x, y) => (x - px[i]) * -ty[i] + (y - py[i]) * tx[i];
  T.at = (s, off = 0) => { const f = clamp(s / DS, 0, n - 1), i = Math.floor(f); return { x: px[i] - ty[i] * off, y: py[i] + tx[i] * off, a: Math.atan2(ty[i], tx[i]), i }; }; T.grid = () => T.at(arete['pizza>quartier'].o * DS);
  T.elAt = (i, x, y) => alt(x, y);
  T.roadAt = (x, y) => bord(x, y); T.wallAt = () => -60; T.dirtAt = () => 1e3; T.wallNormal = (x, y, o) => { o.x = 1; o.y = 0; return o; };
  T.surfaceAt = (x, y, i = T.nearestIdx(x, y)) => {
    if (Math.abs((x - px[i]) * -ty[i] + (y - py[i]) * tx[i]) - hw[i] < 0.2 && Math.abs((x - px[i]) * tx[i] + (y - py[i]) * ty[i]) < 6) return rs[i]; const b = bord(x, y); if (b < 0.2) return rs[i]; if (lac(x, y) > 0) return SURF.ICEROAD; const m = lin(cote, cw, ch, GC, x, y); if (m < 24) { const t = terre(x, y); if (t < 1) return SURF.MUD; if (t < 9) return SURF.SAND; }
    zones(x, y, Z); let j = 0; for (let q = 1; q < 7; q++) if (Z[q] > Z[j]) j = q; return [SURF.GRASS, SURF.SNOW, SURF.GRASS, SURF.SAND, SURF.RUNOFF, SURF.RUNOFF, SURF.GRASS][j];
  };
  T.hit = (i, x, y, r, out) => {
    let best = -99; const a0 = Math.floor((x - 14) / CASE), a1 = Math.floor((x + 14) / CASE), b0 = Math.floor((y - 14) / CASE), b1 = Math.floor((y + 14) / CASE); for (let u = a0; u <= a1; u++) for (let v = b0; v <= b1; v++) for (const o of cell(u, v)) {
      const dx = x - o.x, dy = y - o.y; if (o.bx) { if (Math.abs(dx) > 16 || Math.abs(dy) > 16) continue; const ca = Math.cos(o.a), sa = Math.sin(o.a), p = dx * ca + dy * sa, q = -dx * sa + dy * ca, ex = Math.abs(p) - o.bx, ey = Math.abs(q) - o.by; if (ex > r || ey > r) continue; let nx0, ny0, pen; if (ex > 0 && ey > 0) { const l = Math.hypot(ex, ey); pen = r - l; nx0 = (-Math.sign(p) * ex) / l; ny0 = (-Math.sign(q) * ey) / l; } else if (ex > ey) { pen = r - ex; nx0 = -Math.sign(p) || 1; ny0 = 0; } else { pen = r - ey; nx0 = 0; ny0 = -Math.sign(q) || 1; } if (pen > best) { best = pen; out.x = nx0 * ca - ny0 * sa; out.y = nx0 * sa + ny0 * ca; } }
      else if (o.r) { const m = o.r + r, d2 = dx * dx + dy * dy; if (d2 >= m * m) continue; const d = Math.sqrt(d2) || 0.01; if (m - d > best) { best = m - d; out.x = -dx / d; out.y = -dy / d; } } } return best;
  };

  // --- guidage : distances de carrefour en carrefour, puis itinéraire
  T.champ = (x, y) => { // distance par la route de chaque carrefour jusqu'au point visé
    const i = T.nearestIdx(x, y), e = A[ed[i]], s = (i - e.o) * e.ds, D2 = new Float32Array(nb).fill(1e9); D2[e.a] = s; D2[e.b] = Math.min(D2[e.b], e.len - s); const vu = new Uint8Array(nb); for (;;) { let b = -1; for (let q = 0; q < nb; q++) if (!vu[q] && D2[q] < 1e9 && (b < 0 || D2[q] < D2[b])) b = q; if (b < 0) break; vu[b] = 1; for (const [g, z] of par[b]) { const o = z ? g.a : g.b, d = D2[b] + g.len; if (d < D2[o]) D2[o] = d; } } return { D: D2, i, e: e.i, s, x, y };
  };
  // reste à parcourir depuis l'indice i
  T.reste = (C, i) => { const e = A[ed[i]], s = (i - e.o) * e.ds; let d = Math.min(C.D[e.a] + s, C.D[e.b] + e.len - s); if (e.i === C.e) d = Math.min(d, Math.abs(s - C.s)); return d; };
  // par quel bout sortir : posé pile sur un carrefour, les deux se valent, et c'est la route qu'on a sous les roues qui est la bonne
  const versA = (C, e, s) => { const q = C.D[e.a] + s - (C.D[e.b] + e.len - s); return Math.abs(q) < 0.5 ? s > e.len / 2 : q < 0; };
  // suite d'indices à suivre, sur `m` mètres au plus
  T.itineraire = (C, i, m = 1e9) => { const out = []; let e = A[ed[i]], j = i, d = 0, z0 = 0, but = false; for (let g = 0; g < 90; g++) { let sens, fin; const s = (j - e.o) * e.ds; if (e.i === C.e && (z0 ? but : Math.abs(s - C.s) <= Math.min(C.D[e.a] + s, C.D[e.b] + e.len - s) + 0.01)) { fin = C.i; sens = Math.sign(fin - j) || 1; } else if (z0 ? z0 < 0 : versA(C, e, s)) { fin = e.o; sens = -1; } else { fin = e.o + e.n - 1; sens = 1; } for (; ; j += sens) { out.push(j); d += e.ds; if (j === fin || d > m) break; } if (d > m || fin === C.i) break; const n0 = sens < 0 ? e.a : e.b; let b = null; for (const [f, z] of par[n0]) { if (f === e) continue; const v = f.len + C.D[z ? f.a : f.b], w = f.i === C.e ? (z ? f.len - C.s : C.s) : 1e9, q = Math.min(v, w); if (!b || q < b.q) b = { q, f, z, but: w <= v }; } if (!b) break; e = b.f; but = b.but; z0 = b.z ? -1 : 1; j = b.z ? e.o + e.n - 1 : e.o; } return out; };
  return (fait = T);
}
