// Une vraie ville : rues, bâtiments, eau, rails et arbres relevés par OpenStreetMap, lus dans js/data/villes/.
// Aucun rendu ici. Même interface que le pays (voir monde.js) pour la simulation, le guidage et la circulation.
import { clamp, clamp01, lerp, rng, smooth, vnoise, hashStr } from './util.js';
import { SURF } from './track.js';
import { villeById } from './data/ville.js';
import { RELEVE as vaires } from './data/villes/vaires.js';
import { RELEVE as meudon } from './data/villes/meudon.js';
import { RELEVE as monts } from './data/villes/monts.js';
import { RELEVE as ndm } from './data/villes/ndm.js';
import { RELEVE as calonne } from './data/villes/calonne.js';
import { RELEVE as auchel } from './data/villes/auchel.js';
import { RELEVE as monce } from './data/villes/monce.js';
import { RELEVE as monchy } from './data/villes/monchy.js';

import { LOIN } from './data/villes/monde.js';
import { MONUMENTS, PROFILS } from './data/reperes.js';
import { lireAlti, etendre, aplanir, tailler, lire, etages, ETAGE, GARDE } from './relief.js';

const RELEVES = { vaires, meudon, monts, ndm, calonne, auchel, monce, monchy };
// les grandes villes du monde pèsent lourd : leur relevé n'est lu qu'au moment où l'on y va
// une commune voisine se lit en même temps : on peut y chercher une rue, et y passer, sans attendre
const LU = (id) => !LOIN[id] || !!RELEVES[id], autour = (id) => [id, ...(villeById(id)?.voisines || [])];
export const prete = (id) => autour(id).every(LU);
export const chargerVille = async (id) => { for (const v of autour(id)) if (!LU(v)) RELEVES[v] = (await LOIN[v]()).RELEVE; return id; };
// une ville lue pèse lourd : on garde les deux dernières
export const memoire = (fn, max = 2) => { const M = new Map(); return (id) => { let v = M.get(id); if (v) M.delete(id); else v = fn(id); M.set(id, v); if (M.size > max) M.delete(M.keys().next().value); return v; }; };
// les noms des rues de la commune, sans rien décoder
export const nomsLocaux = (id) => RELEVES[id] && RELEVES[id].locales.map(([n]) => RELEVES[id].noms[n - 1]);
const DS = 4, CASE = 32, GC = 4;
// classes de rues : [genre pour la circulation, revêtement]
const GENRES = [['n', 'bitume'], ['r', 'bitume'], ['r', 'bitume'], ['v', 'bitume'], ['v', 'bitume'], ['p', 'bitume'], ['t', 'terre']];
export const SOL = { jardin: 0, pre: 1, bois: 2, pelouse: 3, dur: 4, ballast: 5, stade: 6, parking: 7, cimetiere: 8, eau: 9, sable: 10, schiste: 11, bassin: 12 };
const ROULE = [SURF.GRASS, SURF.GRASS, SURF.GRASS, SURF.GRASS, SURF.RUNOFF, SURF.GRAVEL, SURF.GRASS, SURF.ROAD, SURF.GRAVEL, SURF.MUD, SURF.SAND, SURF.GRAVEL, SURF.MUD];

// --- lecture : entiers à longueur variable, écrits en base 64 par tools/villes.py
function lecteur(s) { const b = atob(s), o = { k: 0 }; o.u = () => { let v = 0, m = 1, c; do { c = b.charCodeAt(o.k++); v += (c & 127) * m; m *= 128; } while (c > 127); return v; }; o.i = () => { const v = o.u(); return v % 2 ? -(v + 1) / 2 : v / 2; }; return o; }
function suites(s, q = 0.2, tete = (f) => ({ k: f.u() })) { const f = lecteur(s), L = []; let x = 0, y = 0; for (let n = f.u(); n > 0; n--) { const o = tete(f); o.P = []; for (let m = f.u(); m > 0; m--) o.P.push([(x += f.i()) * q, (y += f.i()) * q]); L.push(o); } return L; }
const nuage = (s) => { const f = lecteur(s), L = []; let x = 0, y = 0; for (let n = f.u(); n > 0; n--) L.push([(x += f.i()) * 0.5, (y += f.i()) * 0.5]); return L; };
// tout ce que contient le fichier, en mètres autour du centre : x vers l'est, y vers le sud
export const relever = memoire((id) => {
  const V = RELEVES[id], f = lecteur(V.rues), N = []; let x = 0, y = 0; for (let n = f.u(); n > 0; n--) N.push([(x += f.i()), (y += f.i())]);
  const R = []; for (let n = f.u(); n > 0; n--) { const a = f.u(), b = f.u(), c = f.u(), s = f.u(), d = f.u(), m = f.u(), nom = f.u(), P = [N[a].map((v) => v * 0.2)]; [x, y] = N[a]; for (let q = f.u(); q > 0; q--) P.push([(x += f.i()) * 0.2, (y += f.i()) * 0.2]); P.push(N[b].map((v) => v * 0.2)); R.push({ a, b, c, s: s === 2 ? -1 : s, hw: d / 10, pont: !!(m & 1), dessous: !!(m & 2), rond: !!(m & 4), prive: !!(m & 8), nom, P }); }
  const sols = (() => { const g = lecteur(V.sols), L = []; let X = 0, Y = 0; for (let n = g.u(); n > 0; n--) { const o = { k: g.u(), R: [] }; for (let r = g.u(); r > 0; r--) { const P = []; for (let m = g.u(); m > 0; m--) P.push([(X += g.i()) * 0.5, (Y += g.i()) * 0.5]); o.R.push(P); } L.push(o); } return L; })();
  const terrils = []; if (V.monts) { const g = lecteur(V.monts); for (let n = g.u(); n > 0; n--) { const o = { x: g.i(), y: g.i(), n: g.u(), m: g.u() }; o.h = Float32Array.from({ length: o.n * o.m }, () => g.u() / 2); terrils.push(o); } }
  const camps = []; if (V.camps) { const g = lecteur(V.camps); let X = 0, Y = 0; for (let n = g.u(); n > 0; n--) { const q = g.u(), b = Uint8Array.from({ length: g.u() }, () => g.u()), o = { nom: q ? V.lieux[q - 1][1] : new TextDecoder().decode(b), x: (X += g.i()) * 0.5, y: (Y += g.i()) * 0.5, P: [] }; for (let m = g.u(); m > 0; m--) o.P.push([(X += g.i()) * 0.5, (Y += g.i()) * 0.5]); const A = o.P.map((p) => p[0]), B = o.P.map((p) => p[1]); Object.assign(o, { x0: Math.min(...A), x1: Math.max(...A), y0: Math.min(...B), y1: Math.max(...B) }); camps.push(o); } }
  return { nom: V.nom, alti: V.alti ? lireAlti(V.alti) : null, camps, terrils, cadre: V.cadre, noms: ['', ...V.noms], locales: V.locales, lieux: [...V.lieux.map(([k, nom, a, b]) => ({ k, nom, x: a, y: b })), ...Object.entries(MONUMENTS[id] || {}).filter(([nom, M]) => M.pos && !M.muet && !V.lieux.some((l) => l[1] === nom)).map(([nom, M]) => ({ k: M.k2 || 'monument', nom, x: (M.pos[1] - V.origine[1]) * KX(V), y: (V.origine[0] - M.pos[0]) * KY }))].map((l, n) => ({ ...l, n })), N: N.map(([a, b]) => [a * 0.2, b * 0.2]), R, pieds: suites(V.pieds), rails: suites(V.rails), clos: suites(V.clos), sols, toits: suites(V.toits, V.q || 0.2, (g) => ({ k: g.u(), h: g.u() / 5 })), arbres: nuage(V.arbres), passages: nuage(V.passages), contour: suites(V.contour)[0].P };
});
// la plus petite boîte qui contient un contour : centre, axe du grand côté, demi-mesures
export function boite(P) { let m = null; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const l = Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]); if (l < 0.5) continue; const ux = (P[i][0] - P[j][0]) / l, uy = (P[i][1] - P[j][1]) / l; let a = 1e9, b = -1e9, c = 1e9, d = -1e9; for (const [x, y] of P) { const u = x * ux + y * uy, v = -x * uy + y * ux; if (u < a) a = u; if (u > b) b = u; if (v < c) c = v; if (v > d) d = v; } const S = (b - a) * (d - c); if (!m || S < m.S) m = { S, ux, uy, a, b, c, d }; } if (!m) return null; const u = (m.a + m.b) / 2, v = (m.c + m.d) / 2, o = { S: m.S, x: u * m.ux - v * m.uy, y: u * m.uy + v * m.ux, ux: m.ux, uy: m.uy, l: (m.b - m.a) / 2, w: (m.d - m.c) / 2 }; if (o.w > o.l) { [o.l, o.w] = [o.w, o.l]; [o.ux, o.uy] = [-o.uy, o.ux]; } return o; }
export function dansPoly(P, x, y) { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i]; if (a[1] > y !== b[1] > y && x < ((b[0] - a[0]) * (y - a[1])) / (b[1] - a[1]) + a[0]) r = !r; } return r; }
const dSeg = (x, y, a, b) => { const ux = b[0] - a[0], uy = b[1] - a[1], t = clamp01(((x - a[0]) * ux + (y - a[1]) * uy) / (ux * ux + uy * uy || 1)); return Math.hypot(x - a[0] - ux * t, y - a[1] - uy * t); };
// remplit une grille avec des anneaux, à la règle pair-impair
function remplir(R, x0, y0, pas, w, h, f) { let a = 1e9, b = -1e9; for (const P of R) for (const p of P) { if (p[1] < a) a = p[1]; if (p[1] > b) b = p[1]; } for (let j = Math.max(0, Math.ceil((a - y0) / pas)); j <= Math.min(h - 1, (b - y0) / pas); j++) { const y = y0 + j * pas, X = []; for (const P of R) for (let i = 0, k = P.length - 1; i < P.length; k = i++) { const p = P[k], q = P[i]; if (p[1] > y !== q[1] > y) X.push(((q[0] - p[0]) * (y - p[1])) / (q[1] - p[1]) + p[0]); } X.sort((p, q) => p - q); for (let i = 0; i + 1 < X.length; i += 2) for (let u = Math.max(0, Math.ceil((X[i] - x0) / pas)); u <= Math.min(w - 1, (X[i + 1] - x0) / pas); u++) f(j * w + u); } }

// --- d'une ville à sa voisine : chaque relevé a son origine, on passe par la latitude et la longitude
const KY = 111132, KX = (V) => 111320 * Math.cos((V.origine[0] * Math.PI) / 180);
export const passer = (de, vers, x, y) => { const a = RELEVES[de], b = RELEVES[vers]; return [(a.origine[1] + x / KX(a) - b.origine[1]) * KX(b), (b.origine[0] - a.origine[0] + y / KY) * KY]; };
const contourDe = memoire((id) => suites(RELEVES[id].contour)[0].P, 9);
// à plus de SEUIL mètres à l'intérieur d'une commune voisine : laquelle, et où, sur sa carte à elle
export const SEUIL = 110;
export function chezVoisin(id, x, y, seuil = SEUIL) { for (const v of villeById(id).voisines || []) { if (!LU(v)) continue; const [X, Y] = passer(id, v, x, y), [a, b, c, d] = RELEVES[v].cadre, C = contourDe(v); if (X > a + 40 && X < c - 40 && Y > b + 40 && Y < d - 40 && dansPoly(C, X, Y) && C.every((p, i) => dSeg(X, Y, C[i ? i - 1 : C.length - 1], p) > seuil)) return { id: v, x: X, y: Y }; } return null; }

// --- le réseau seul : de quoi dessiner le plan, chercher une rue et trouver son chemin ----------
export const rues = memoire((id) => {
  const B = relever(id), nb = B.N.length, nx = B.N.map((p) => p[0]), ny = B.N.map((p) => p[1]), par = B.N.map(() => []), PX = [], PY = [], TX = [], TY = [], HW = [], RS = [], ED = [], K = [];
  const PR = PROFILS[id] || {}, profilDe = (r) => { const P = PR[B.noms[r.nom]], a = B.N[r.a][1], b = B.N[r.b][1], M = P?.[0][0] + 3, m = P?.[P.length - 1][0] - 3; return P && a < M && b < M && a > m && b > m ? P : undefined; };
  const A = B.R.map((r, i) => { const [t, sol] = GENRES[r.c], profil = profilDe(r), e = { i, id: i, a: r.a, b: r.b, t, c: r.c, s: r.s, nom: r.nom, profil, pont: r.pont || !!profil, dessous: r.dessous, rond: r.rond, prive: r.prive, ty: { hw: r.hw, sol, t } }; par[r.a].push([e, 0]); par[r.b].push([e, 1]); return e; });
  for (const e of A) {
    let P = B.R[e.i].P; const c0 = [0]; for (let k = 1; k < P.length; k++) c0.push(c0[k - 1] + Math.hypot(P[k][0] - P[k - 1][0], P[k][1] - P[k - 1][1])); let L = c0[P.length - 1]; const m = Math.max(1, Math.round(L / 2)); let Q = [], c = 0; for (let k = 0; k <= m; k++) { const q = (k / m) * L; while (c < P.length - 2 && c0[c + 1] < q) c++; const f = (q - c0[c]) / (c0[c + 1] - c0[c] || 1); Q.push([lerp(P[c][0], P[c + 1][0], f), lerp(P[c][1], P[c + 1][1], f)]); }
    for (let it = 0; it < 3; it++) { const Z = Q.slice(); for (let k = 1; k < m; k++) Z[k] = [(Q[k - 1][0] + 2 * Q[k][0] + Q[k + 1][0]) / 4, (Q[k - 1][1] + 2 * Q[k][1] + Q[k + 1][1]) / 4]; Q = Z; } // les angles s'arrondissent à peine
    const cum = [0]; for (let k = 1; k <= m; k++) cum.push(cum[k - 1] + Math.hypot(Q[k][0] - Q[k - 1][0], Q[k][1] - Q[k - 1][1])); L = cum[m]; const n = Math.max(1, Math.round(L / DS)); Object.assign(e, { o: PX.length, n: n + 1, len: L, ds: L / n }); c = 0; const rs = e.ty.sol === 'terre' ? SURF.TRACK : SURF.ROAD;
    for (let k = 0; k <= n; k++) { const q = (k / n) * L; while (c < m - 1 && cum[c + 1] < q) c++; const f = (q - cum[c]) / (cum[c + 1] - cum[c] || 1); PX.push(lerp(Q[c][0], Q[c + 1][0], f)); PY.push(lerp(Q[c][1], Q[c + 1][1], f)); HW.push(e.ty.hw); RS.push(rs); ED.push(e.i); }
    for (let k = 0; k <= n; k++) { const i = e.o + Math.max(0, k - 1), j = e.o + Math.min(n, k + 1), dx = PX[j] - PX[i], dy = PY[j] - PY[i], l = Math.hypot(dx, dy) || 1; TX.push(dx / l); TY.push(dy / l); }
    for (let k = 0; k <= n; k++) { const i = e.o + Math.max(0, k - 1), j = e.o + Math.min(n, k + 1); let d = Math.atan2(TY[j], TX[j]) - Math.atan2(TY[i], TX[i]); d = Math.atan2(Math.sin(d), Math.cos(d)); K.push(d / ((j - i) * e.ds)); }
  }
  // chaque nom : ses tronçons, sa longueur et un point au milieu du plus long
  const parNom = B.noms.map((nom, n) => ({ n, nom, E: [], len: 0 })); for (const e of A) if (e.nom) { const q = parNom[e.nom]; q.E.push(e); q.len += e.len; } for (const q of parNom) if (q.E.length) { const e = q.E.reduce((a, b) => (b.len > a.len ? b : a)), i = e.o + (e.n >> 1); q.x = PX[i]; q.y = PY[i]; q.i = i; }
  const ici = new Set(B.locales.map((l) => l[0])); return { B, nb, nx, ny, A, par, PX, PY, TX, TY, HW, RS, ED, K, parNom, locales: parNom.filter((q) => ici.has(q.n)) };
});

export const buildVille = memoire((id) => {
  const { B, nb, nx, ny, A, par, PX, PY, TX, TY, HW, RS, ED, K, parNom, locales } = rues(id), def = villeById(id), seed = def.seed;
  const n = PX.length, F = (L) => Float32Array.from(L), px = F(PX), py = F(PY), tx = F(TX), ty = F(TY), hw = F(HW), k = F(K), lk = F(K.map(Math.abs)), rs = Uint8Array.from(RS), ed = Uint16Array.from(ED), zero = new Float32Array(n), [cx0, cy0, cx1, cy1] = B.cadre, x0 = cx0 - 60, y0 = cy0 - 60, x1 = cx1 + 60, y1 = cy1 + 60;
  const cle = (a, b) => (a + 512) * 4096 + b + 512, kc = (x, y) => cle(Math.floor(x / CASE), Math.floor(y / CASE)), mettre = (M, q, v) => { const L = M.get(q); if (L) L.push(v); else M.set(q, [v]); };
  const H = new Map(); for (let i = 0; i < n; i++) mettre(H, kc(px[i], py[i]), i);
  const near = (x, y, fn, r = 1) => { const a = Math.floor(x / CASE), b = Math.floor(y / CASE); for (let u = a - r; u <= a + r; u++) for (let v = b - r; v <= b + r; v++) { const L = H.get(cle(u, v)); if (L) for (const i of L) fn(i); } };
  const proche = (x, y, r = 1, el) => { let b = 1e18, bi = -1; near(x, y, (i) => { if (el !== undefined && Math.abs(zs[i] - el) > 3.2) return; const d = Math.max(0, Math.hypot(x - px[i], y - py[i]) - hw[i] * 0.5); if (d < b) { b = d; bi = i; } }, r); return bi; };
  // distance au bord de la rue la plus proche ; `ok` : ne regarder que certaines rues
  const bord = (x, y, r = 1, ok = null) => { let b = 60; near(x, y, (i) => { const dx = x - px[i], dy = y - py[i]; if (dx * dx + dy * dy > 4900 || (ok && !ok(A[ed[i]], i))) return; const u = dx * tx[i] + dy * ty[i], o = Math.abs(u) < 2.4 ? Math.abs(dy * tx[i] - dx * ty[i]) : Math.hypot(Math.abs(u) - 2.4, dy * tx[i] - dx * ty[i]); if (o - hw[i] < b) b = o - hw[i]; }, r); return b; };

  // --- le sol : une classe tous les quatre mètres, et la distance exacte à la rive
  const gw = Math.ceil((x1 - x0) / GC) + 2, gh = Math.ceil((y1 - y0) / GC) + 2, classe = new Uint8Array(gw * gh).fill(def.monde ? SOL.dur : 0), rive = new Float32Array(gw * gh).fill(40), eau = B.sols.filter((s) => s.k === SOL.eau);
  for (const s of B.sols) remplir(s.R, x0, y0, GC, gw, gh, (q) => { classe[q] = s.k; });
  const qui = new Uint16Array(gw * gh), niv = B.alti ? B.alti.niv : []; if (B.alti) eau.forEach((s, z) => remplir(s.R, x0, y0, GC, gw, gh, (q) => { qui[q] = z; }));
  eau.forEach((s, z) => { for (const P of s.R) for (let i = 0, j = P.length - 1; i < P.length; j = i++) { const a = P[j], b = P[i]; for (let v = Math.max(0, Math.floor((Math.min(a[1], b[1]) - 40 - y0) / GC)); v <= Math.min(gh - 1, (Math.max(a[1], b[1]) + 40 - y0) / GC); v++) for (let u = Math.max(0, Math.floor((Math.min(a[0], b[0]) - 40 - x0) / GC)); u <= Math.min(gw - 1, (Math.max(a[0], b[0]) + 40 - x0) / GC); u++) { const d = dSeg(x0 + u * GC, y0 + v * GC, a, b); if (d < rive[v * gw + u]) { rive[v * gw + u] = d; qui[v * gw + u] = z; } } } });
  for (let q = 0; q < rive.length; q++) if (classe[q] === SOL.eau) rive[q] = -rive[q];
  const cote = (x, y) => { let u = clamp((x - x0) / GC, 0, gw - 1.001), v = clamp((y - y0) / GC, 0, gh - 1.001); const i = Math.floor(u), j = Math.floor(v), q = j * gw + i; u -= i; v -= j; return lerp(lerp(rive[q], rive[q + 1], u), lerp(rive[q + gw], rive[q + gw + 1], u), v); };
  const solEn = (x, y) => classe[clamp(Math.round((y - y0) / GC), 0, gh - 1) * gw + clamp(Math.round((x - x0) / GC), 0, gw - 1)];
  // sur le pont ou dessous ? le tablier s'il est à portée de roues, sauf si le sol est nettement plus près : on longe alors le pied d'une rampe
  const etage = (x, y, el, g) => { const z = tablier(x, y, el, g); return z === null || Math.abs(el - z) > Math.abs(el - haut(x, y)) + 0.55 ? null : z; };
  const terre = (x, y, el) => { const c = cote(x, y); return c > 9 ? c : relief && el !== undefined && etage(x, y, el) !== null ? 9 : Math.max(c, 7.5 - bord(x, y, 1, relief && el !== undefined ? horsPont : null)); }; // un pont porte
  const large = def.mer ? (x, y) => def.mer.some((m) => x * m[0] + y * m[1] > m[2]) : () => false; // côté mer, la plage descend en pente douce
  const fond = (c, x, y) => (large(x, y) ? (c > 15 ? 0 : -Math.min(2.6, (15 - c) ** 2 * 0.0038)) : c > 1.6 ? 0 : -Math.min(2.6, (1.6 - c) * 0.42)), creux = (x, y) => fond(cote(x, y), x, y), nappe = (x, y) => niv[qui[clamp(Math.round((y - y0) / GC), 0, gh - 1) * gw + clamp(Math.round((x - x0) / GC), 0, gw - 1)]] || 0, horsPont = (e, i) => !sur[i];
  // `lit` : ce qu'on voit, même sous un pont ; la berge descend du sol jusqu'à l'eau, qui a son propre niveau
  const lit = (x, y) => { const c = cote(x, y); if (c > 15) return haut(x, y); const f = fond(c, x, y); return f ? f + (relief ? lerp(haut(x, y), nappe(x, y), large(x, y) ? smooth(12, 0, c) : smooth(1.6, -1.2, c)) : haut(x, y)) : haut(x, y); }, alt = (x, y) => (cote(x, y) > 15 || bord(x, y, 1, relief ? horsPont : null) < 2.4 ? haut(x, y) : lit(x, y));
  // le sol : une hauteur tous les quatre mètres, taillée plus bas une fois les maisons posées ; `el` est l'altitude de qui demande, pour savoir s'il est sur le pont ou dessous
  const G = { x0, y0, pas: GC, w: gw, h: gh, z: B.alti ? etendre(B.alti, x0, y0, GC, gw, gh) : B.terrils.length ? new Float32Array(gw * gh) : null }, relief = !!B.alti; let tablier = () => null, sur = null;
  const PENTES = [0, 0], haut = (x, y) => (G.z ? lire(G, x, y) : 0), sol = (x, y, g = PENTES, el) => { if (!G.z) { g[0] = g[1] = 0; return 0; } if (el !== undefined) { const z = etage(x, y, el, g); if (z !== null) return z; } return lire(G, x, y, g); };
  // jusqu'où on peut aller : la commune et une petite marge
  const dansCache = new Map(), dedans = (x, y) => { const u = Math.floor(x / 20), v = Math.floor(y / 20), q = cle(u, v); let d = dansCache.get(q); if (d === undefined) { const X = u * 20 + 10, Y = v * 20 + 10, C = B.contour; d = X > cx0 && X < cx1 && Y > cy0 && Y < cy1 && (dansPoly(C, X, Y) || C.some((p, i) => dSeg(X, Y, C[i ? i - 1 : C.length - 1], p) < (def.marge || 185))); dansCache.set(q, d); } return d; };

  // --- bâtiments : contours, et les pans de mur qui arrêtent une voiture
  const murs = new Map(), batis = [], parCase = new Map(), monuments = [], pris = new Map(); let perces = 0;
  for (const [nom, M] of Object.entries(MONUMENTS[id] || {})) { // un monument remplace, habille ou complète la maison relevée à sa place
    const Z = RELEVES[id], l = M.pos ? { x: (M.pos[1] - Z.origine[1]) * KX(Z), y: (Z.origine[0] - M.pos[0]) * KY } : B.lieux.find((q) => q.nom === nom); if (!l || l.x < cx0 || l.x > cx1 || l.y < cy0 || l.y > cy1) continue;
    let t = M.rue || M.axe ? null : B.toits.find((b) => dansPoly(b.P, l.x, l.y)); if (!t && M.pres) t = B.toits.map((b) => [Math.hypot(b.P[0][0] - l.x, b.P[0][1] - l.y), b]).sort((a, b) => a[0] - b[0])[0][1]; let q = t && boite(t.P); if (q && (q.ux < -0.01 || (Math.abs(q.ux) <= 0.01 && q.uy < 0))) { q.ux = -q.ux; q.uy = -q.uy; }
    if (!q) { const i = M.rue ? proche(l.x, l.y, 3) : -1; q = i < 0 ? { x: l.x, y: l.y, ux: M.axe?.[0] ?? 1, uy: M.axe?.[1] ?? 0, l: 0, w: 0 } : { x: px[i], y: py[i], ux: tx[i], uy: ty[i], l: 0, w: 0, hw: hw[i] }; } const m = { nom, ...q, h: M.h ?? t?.h ?? 0, A: M.A || [], P: t?.P }; if (M.hw) { m.hw = M.hw; m.suit = M.suit; } monuments.push(m); if (M.rase) for (const b of B.toits) { const z = boite(b.P); if (z && Math.abs((z.x - m.x) * m.ux + (z.y - m.y) * m.uy) < M.rase[0] && Math.abs((z.y - m.y) * m.ux - (z.x - m.x) * m.uy) < M.rase[1]) pris.set(b, null); } if (t && !M.garde) { pris.set(t, M); for (const b of B.toits) if (b !== t && Math.abs(b.P[0][0] - m.x) < 260 && Math.abs(b.P[0][1] - m.y) < 260) { const q = boite(b.P); if (q && dansPoly(t.P, q.x, q.y)) pris.set(b, null); } }
    for (const [u, v, a, b] of M.pieds || []) pris.set({}, { ...M, sol: [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const U = u + i * a, V = v + j * b; return [m.x + m.ux * U - m.uy * V, m.y + m.uy * U + m.ux * V]; }) });
  }
  const toits = []; for (const b of B.toits) { const M = pris.get(b); if (M === null) continue; if (!M) toits.push(b); else if (!M.pieds) toits.push({ k: M.k ?? b.k, h: M.h ?? b.h, P: b.P, mo: M, cache: !!M.cache }); } for (const M of pris.values()) if (M?.sol) toits.push({ k: 4, h: 3, P: M.sol, mo: M, cache: true });
  for (const b of toits) {
    const P = b.P, X = P.map((p) => p[0]), Y = P.map((p) => p[1]), o = { n: batis.length, k: b.k, h: b.h, P, mo: b.mo, cache: b.cache, x0: Math.min(...X), x1: Math.max(...X), y0: Math.min(...Y), y1: Math.max(...Y) }; o.x = (o.x0 + o.x1) / 2; o.y = (o.y0 + o.y1) / 2;
    // une rue qui le traverse : un petit disparaît, un grand garde un porche
    let traverse = false; near(o.x, o.y, (i) => { if (!traverse && px[i] > o.x0 && px[i] < o.x1 && py[i] > o.y0 && py[i] < o.y1 && dansPoly(P, px[i], py[i])) traverse = true; }, Math.ceil(Math.max(o.x1 - o.x0, o.y1 - o.y0) / 2 / CASE) + 1); const aire = (o.x1 - o.x0) * (o.y1 - o.y0); if (traverse) { perces++; if (aire < 260) continue; o.porche = true; }
    batis.push(o); for (let u = Math.floor(o.x0 / CASE); u <= Math.floor(o.x1 / CASE); u++) for (let v = Math.floor(o.y0 / CASE); v <= Math.floor(o.y1 / CASE); v++) mettre(parCase, cle(u, v), o);
  }
  // campings : les mobil-homes relevés, et des emplacements le long des allées, là où il y a la place ; 6 mobil-home, 7 tente, 8 caravane
  const camps = B.camps, campEn = (x, y) => camps.find((c) => x > c.x0 && x < c.x1 && y > c.y0 && y < c.y1 && dansPoly(c.P, x, y)) || null, allees = (c) => A.filter((e) => { const m = e.o + (e.n >> 1); return e.c === 5 && e.n > 3 && px[m] > c.x0 && px[m] < c.x1 && py[m] > c.y0 && py[m] < c.y1 && dansPoly(c.P, px[m], py[m]); });
  if (camps.length) {
    for (const o of batis) if ((o.k === 0 || o.k === 3) && (o.x1 - o.x0) * (o.y1 - o.y0) < 110 && campEn(o.x, o.y)) { o.k = 6; o.h = 3; }
    const pris = (x0, y0, x1, y1) => { for (let u = Math.floor(x0 / CASE); u <= Math.floor(x1 / CASE); u++) for (let v = Math.floor(y0 / CASE); v <= Math.floor(y1 / CASE); v++) for (const o of parCase.get(cle(u, v)) || []) if (o.x0 < x1 + 0.6 && o.x1 > x0 - 0.6 && o.y0 < y1 + 0.6 && o.y1 > y0 - 0.6) return true; return false; }, NON = new Set([SOL.eau, SOL.parking, SOL.stade, SOL.bassin, SOL.ballast]);
    for (const c of camps) { const G = rng(hashStr(c.nom || 'camping')), toile = G.range(0.12, 0.5); for (const e of allees(c)) for (const s of [-1, 1]) for (let d = 5 + G() * 4; d < e.len - 5;) {
      const u = G(), k = u < 0.14 ? 0 : u < 0.14 + toile ? 7 : u < 0.24 + toile ? 8 : 6, la = [0, 0, 0, 0, 0, 0, 4.2, 3.1, 5.4][k] || 6, pr = [0, 0, 0, 0, 0, 0, 7.8, 4.1, 2.3][k] || 0, i = e.o + Math.min(e.n - 1, Math.round(d / e.ds)); d += la + G.range(3, 6.5); if (!k) continue;
      const o = (hw[i] + 1.9 + G() * 0.9 + pr / 2) * s, X = px[i] - ty[i] * o, Y = py[i] + tx[i] * o, t = (k === 7 ? G.range(-0.35, 0.35) : G.range(-0.07, 0.07)), ax = tx[i] * Math.cos(t) - ty[i] * Math.sin(t), ay = ty[i] * Math.cos(t) + tx[i] * Math.sin(t), P = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([m, n]) => [X + (ax * m * la - ay * n * pr) / 2, Y + (ay * m * la + ax * n * pr) / 2]), xs = P.map((p) => p[0]), ys = P.map((p) => p[1]), q = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
      if ([...P, [X, Y]].some((p) => !dansPoly(c.P, ...p) || NON.has(solEn(...p)) || bord(...p) < 0.9 || cote(...p) < 2.5) || pris(...q)) continue; const b = { n: batis.length, k, h: [3, 1.9, 2.5][k - 6], P, x0: q[0], y0: q[1], x1: q[2], y1: q[3], x: X, y: Y, pose: s, c: G() }; batis.push(b); for (let U = Math.floor(q[0] / CASE); U <= Math.floor(q[2] / CASE); U++) for (let V = Math.floor(q[1] / CASE); V <= Math.floor(q[3] / CASE); V++) mettre(parCase, cle(U, V), b); } }
  }
  const mur = (ax, ay, bx, by, genre = 0, z) => { const l = Math.hypot(bx - ax, by - ay); if (l < 0.3) return; const s = { ax, ay, ux: (bx - ax) / l, uy: (by - ay) / l, l, genre, z }; for (let u = Math.floor((Math.min(ax, bx) - 4) / CASE); u <= Math.floor((Math.max(ax, bx) + 4) / CASE); u++) for (let v = Math.floor((Math.min(ay, by) - 4) / CASE); v <= Math.floor((Math.max(ay, by) + 4) / CASE); v++) mettre(murs, cle(u, v), s); };
  // le contour tourne toujours dans le même sens : la normale (uy, -ux) regarde dehors ; un pan qui mord sur la chaussée ne compte pas
  const mord = (x, y) => bord(x, y) < 0.1; for (const o of batis) for (let i = 0, j = o.P.length - 1; i < o.P.length; j = i++) { const a = o.P[j], b = o.P[i], l = Math.hypot(b[0] - a[0], b[1] - a[1]), m = Math.max(1, Math.ceil(l / 3)); let d = -1; for (let q = 0; q <= m; q++) { const t = (q + 0.5) / m, libre = q < m && !mord(lerp(a[0], b[0], t), lerp(a[1], b[1], t)); if (libre && d < 0) d = q; if (!libre && d >= 0) { mur(lerp(a[0], b[0], d / m), lerp(a[1], b[1], d / m), lerp(a[0], b[0], q / m), lerp(a[1], b[1], q / m)); d = -1; } } }
  // les terrils : la forme relevée, aplanie près des rues, des maisons et de l'eau ; les chemins de terre, eux, grimpent
  if (B.terrils.length) {
    const tas = relief ? new Float32Array(gw * gh) : G.z; for (const t of B.terrils) for (let v = Math.max(1, Math.ceil((t.y - y0) / GC)); v < Math.min(gh - 1, (t.y + (t.m - 1) * 12 - y0) / GC); v++) for (let u = Math.max(1, Math.ceil((t.x - x0) / GC)); u < Math.min(gw - 1, (t.x + (t.n - 1) * 12 - x0) / GC); u++) { const X = x0 + u * GC, Y = y0 + v * GC, a = (X - t.x) / 12, b = (Y - t.y) / 12, i = Math.min(t.n - 2, Math.floor(a)), j = Math.min(t.m - 2, Math.floor(b)), q = j * t.n + i, h = lerp(lerp(t.h[q], t.h[q + 1], a - i), lerp(t.h[q + t.n], t.h[q + t.n + 1], a - i), b - j); if (h > 0) tas[v * gw + u] = Math.max(tas[v * gw + u], h * smooth(2, 26, bord(X, Y, 2, (e) => e.c < 6)) * smooth(2, 14, cote(X, Y))); }
    for (const o of batis) { const m = 20; for (let v = Math.max(0, Math.floor((o.y0 - m - y0) / GC)); v <= Math.min(gh - 1, (o.y1 + m - y0) / GC); v++) for (let u = Math.max(0, Math.floor((o.x0 - m - x0) / GC)); u <= Math.min(gw - 1, (o.x1 + m - x0) / GC); u++) { const q = v * gw + u; if (tas[q]) { const X = x0 + u * GC, Y = y0 + v * GC, d = Math.hypot(Math.max(0, o.x0 - X, X - o.x1), Math.max(0, o.y0 - Y, Y - o.y1)); tas[q] = Math.min(tas[q], Math.max(0, d - 5) * 0.9); } } }
    for (let it = 0; it < 2; it++) { const s = tas.slice(); for (let q = gw; q < gw * (gh - 1); q++) if (s[q] || s[q - 1] || s[q + 1] || s[q - gw] || s[q + gw]) tas[q] = (s[q] * 4 + s[q - 1] + s[q + 1] + s[q - gw] + s[q + gw]) / 8; for (let q = 0; q < tas.length; q++) if (tas[q] < 0.02) tas[q] = 0; }
    for (let q = 0; q < tas.length; q++) if (tas[q] > 2.5 && [SOL.jardin, SOL.pre, SOL.pelouse, SOL.dur].includes(classe[q])) classe[q] = SOL.schiste; // du schiste, sauf là où un bois a poussé
    if (relief) for (let q = 0; q < tas.length; q++) G.z[q] += tas[q];
  }
  // un monument ou un stade se pose à plat ; puis les rues taillent la pente, et les ponts hauts passent au-dessus
  let zs = zero, nz = null; if (relief) {
    for (const m of monuments) m.z = m.l && m.w && Math.hypot(m.l, m.w) < 170 ? aplanir(G, m, 3, 16) : haut(m.x, m.y); for (const s of B.sols) if (s.k === SOL.stade || s.k === SOL.bassin) { const q = boite(s.R[0]); if (q && q.S > 60 && q.l < 200) aplanir(G, q, 1, 9); }
    const N = { A, par, px, py, tx, ty, hw, ed, nx, ny }; zs = tailler(G, N, (x, y) => (cote(x, y) < 0.4 ? nappe(x, y) : -1e9), near); nz = N.nz; sur = N.sur; tablier = etages(N, zs, CASE, cle); for (const m of monuments) if (m.hw) { const i = proche(m.x, m.y); if (i < 0) continue; m.z = zs[i]; if (!m.suit) continue; const [a, b] = m.suit, Z = Float32Array.from({ length: (b - a) / 20 + 1 }, (_, k) => { const i = proche(m.x + m.ux * (a + k * 20), m.y + m.uy * (a + k * 20), 1); return i < 0 ? m.z : zs[i]; }); m.long = (x, y) => { const t = clamp(((x - m.x) * m.ux + (y - m.y) * m.uy - a) / 20, 0, Z.length - 1.001), k = Math.floor(t); return lerp(Z[k], Z[k + 1], t - k); }; }
  }
  // clôtures, et parapets des ponts au-dessus de l'eau
  const clos = []; for (const c of B.clos) for (let i = 1; i < c.P.length; i++) { const a = c.P[i - 1], b = c.P[i]; if (Math.hypot(b[0] - a[0], b[1] - a[1]) < 0.5 || [0, 0.25, 0.5, 0.75, 1].some((t) => bord(lerp(a[0], b[0], t), lerp(a[1], b[1], t)) < 0.5)) continue; clos.push({ k: c.k, a, b }); mur(...a, ...b, 1); }
  const libreA = (x, y, e, i) => { let b = 60; near(x, y, (j) => { if (ed[j] === e.i || (relief && Math.abs(zs[j] - zs[i]) > 2)) return; const dx = x - px[j], dy = y - py[j]; if (dx * dx + dy * dy > 4900) return; const u = dx * tx[j] + dy * ty[j], o = Math.abs(u) < 2.4 ? Math.abs(dy * tx[j] - dx * ty[j]) : Math.hypot(Math.abs(u) - 2.4, dy * tx[j] - dx * ty[j]); if (o - hw[j] < b) b = o - hw[j]; }); return b > 0.4; }; // rien d'autre ne passe là, à cette hauteur
  const parapets = []; for (const e of A) { if (!e.pont) continue; for (const c of [-1, 1]) { let p = null; for (let q = 0; q < e.n; q++) { const i = e.o + q, o = (hw[i] + (e.c < 5 ? 1.7 : 0.6)) * c, x = px[i] - ty[i] * o, y = py[i] + tx[i] * o, ok = libreA(x, y, e, i); if (ok && p) { parapets.push([p[0], p[1], x, y, zs[i - 1], zs[i]]); mur(p[0], p[1], x, y, 1, e.haut ? (zs[i - 1] + zs[i]) / 2 : undefined); } p = ok ? [x, y] : null; } } }
  // l'entrée d'un camping : là où l'allée passe la clôture, avec un portique et ses deux pieds
  const portiques = []; for (const c of camps) { if (!c.nom || portiques.some((p) => p.nom === c.nom)) continue; let i = -1, b = 3600; near(c.x, c.y, (q) => { const d = (px[q] - c.x) ** 2 + (py[q] - c.y) ** 2; if (A[ed[q]].c === 5 && d < b) { b = d; i = q; } }, 2); if (i < 0) continue; const e = A[ed[i]], dans = (q) => dansPoly(c.P, px[q], py[q]); if (!dans(i)) continue; let m = -1; for (let d = 0; d < 12 && m < 0; d++) for (const s of [-1, 1]) { const q = i + s * d, z = q + s; if (m < 0 && q >= e.o && q < e.o + e.n && (z < e.o || z >= e.o + e.n || !dans(z))) m = q; } if (m < 0) m = i; if (m === e.o) m++; if (m === e.o + e.n - 1) m--; const l = hw[m] + 0.7; portiques.push({ nom: c.nom, i: m, l }); for (const s of [-1, 1]) { const x = px[m] - ty[m] * l * s, y = py[m] + tx[m] * l * s; mur(x - 0.18 * ty[m], y + 0.18 * tx[m], x + 0.18 * ty[m], y - 0.18 * tx[m], 1); } }
  const dansBati = (x, y) => (parCase.get(kc(x, y)) || []).find((o) => x > o.x0 && x < o.x1 && y > o.y0 && y < o.y1 && dansPoly(o.P, x, y)) || null;
  const mursPres = (x, y, d) => { let b = d; for (const s of murs.get(kc(x, y)) || []) { const t = clamp((x - s.ax) * s.ux + (y - s.ay) * s.uy, 0, s.l), q = Math.hypot(x - s.ax - s.ux * t, y - s.ay - s.uy * t); if (q < b) b = q; } return b; };

  // --- objets : arbres relevés, lampadaires, puis bois et jardins engendrés case par case
  const fixes = new Map(), lampes = [], poser = (o) => { mettre(fixes, kc(o.x, o.y), o); return o; }, R = rng(seed);
  for (const [x, y] of B.arbres) { const b = bord(x, y); if (b < 0.35 || dansBati(x, y)) continue; poser({ t: 'tree', v: R.int(0, 2), x, y, a: R() * 6.28, s: Math.min(R.range(0.85, 1.35), 0.56 + b * 0.16), r: 0.34 }); } // près de la chaussée, on les taille
  for (const e of A) { if (e.t === 'p' || e.t === 't' || e.len < 14) continue; let c = e.i % 2 ? 1 : -1; for (let q = 3; q < e.n - 1; q += e.t === 'v' ? 8 : 7) { const i = e.o + q, o = (hw[i] + 1.35) * c, x = px[i] - ty[i] * o, y = py[i] + tx[i] * o; c = -c; if (bord(x, y) < 1 || (cote(x, y) < 0 && !e.haut) || (mursPres(x, y, 1) < 0.5 && !e.haut)) continue; poser({ t: 'lamp', v: 0, x, y, ...(e.haut ? { z: zs[i] } : null), a: Math.atan2(tx[i] * c, -ty[i] * c), s: 1, r: 0.2 }); lampes.push([x - ty[i] * 2.4 * c, y + tx[i] * 2.4 * c]); } }
  const cases = new Map();
  // [genre, variantes, nombre pour 1000 m², échelles, rayon occupé, rayon solide, distance à la rue, regroupement]
  const FLORE = { [SOL.bois]: [['tree', [0, 1, 2], 11, 0.95, 1.7, 1.8, 0.45, 2.2, 0.2], ['bush', [0, 1, 2], 7, 0.6, 1.3, 0.8, 0, 1, 0.25]], [SOL.jardin]: [['tree', [0, 1, 2], 1.5, 0.55, 1, 1.5, 0.3, 2.6, 0.35], ['bush', [0, 1, 2], 5, 0.5, 1, 0.7, 0, 2.1, 0.3]], [SOL.pelouse]: [['tree', [0, 1, 2], 1.3, 0.8, 1.45, 1.8, 0.4, 3, 0.42], ['bush', [0, 1], 1, 0.6, 1, 0.8, 0, 2, 0.45]], [SOL.pre]: [['bush', [0, 1, 2], 2.4, 0.5, 1.1, 0.8, 0, 1.5, 0.45], ['tree', [0, 2], 0.5, 0.8, 1.3, 1.8, 0.4, 3, 0.5]], [SOL.cimetiere]: [['tree', [1], 1, 0.7, 1, 1.5, 0.35, 2, 0.3]], [SOL.dur]: def.monde ? [] : [['bush', [0, 2], 0.7, 0.5, 0.8, 0.8, 0, 1.6, 0.55]], [SOL.schiste]: [['bush', [0, 1, 2], 2.2, 0.4, 1, 0.7, 0, 1.4, 0.5], ['tree', [1, 2], 1.1, 0.5, 0.95, 1.4, 0.3, 2.2, 0.58]] };
  const GENRES_OBJ = ['tree|0', 'tree|1', 'tree|2', 'bush|0', 'bush|1', 'bush|2', 'lamp|0'];
  function cell(cx, cy) {
    const q = cle(cx, cy); let c = cases.get(q); if (c) return c; c = (fixes.get(q) || []).slice(); const G = rng((cx * 73856093) ^ (cy * 19349663) ^ (seed * 83492791)), P = [], own = c.map((o) => [o.x, o.y, o.t === 'tree' ? 1.6 : 0.5]); near((cx + 0.5) * CASE, (cy + 0.5) * CASE, (i) => P.push(i)); const rue = (x, y) => { let b = 60; for (const i of P) { const d = Math.hypot(x - px[i], y - py[i]) - hw[i]; if (d < b) b = d; } return b; };
    for (const [z, L] of Object.entries(FLORE)) for (const [type, vs, dens, s0, s1, rl, rs2, dr, gr] of L) for (let i = 0, e = Math.floor(dens * 1.74 + G()); i < e; i++) {
      const x = (cx + G()) * CASE, y = (cy + G()) * CASE, v = G.pick(vs), s = G.range(s0, s1), a = G() * 6.28; if (solEn(x, y) !== +z || vnoise(x * 0.045 + 3, y * 0.045 + 3, seed + 3) + G() * 0.2 < gr) continue; const r = rl * s; if (rue(x, y) < dr + r * 0.55 || cote(x, y) < 1.5 + r * 0.5 || dansBati(x, y) || mursPres(x, y, r + 0.6) < r * 0.75 + 0.3) continue; if (own.some((o) => (o[0] - x) ** 2 + (o[1] - y) ** 2 < ((o[2] + r) * 0.72) ** 2)) continue; own.push([x, y, r]); c.push({ t: type, v, x, y, a, s, r: rs2 * s }); }
    cases.set(q, c); if (cases.size > 900) cases.delete(cases.keys().next().value); return c;
  }

  // --- interface de la simulation ------------------------------------------------
  const depart = B.lieux.find((l) => l.nom === def.depart) || B.lieux[0];
  const T = { def, depart, big: true, libre: true, ville: true, rally: false, n, ds: DS, len: n * DS, px, py, tx, ty, k, hw, line: zero, lk, cuts: [], reverse: false, x0, y0, x1, y1, seed, wall: [zero, zero], run: [zero, zero], kerb: [zero, zero], cn: [zero, zero], pit: null, cross: null, rs, ed, ramps: [], pickups: [], near, notes: [], el: true, A, par, nx, ny, lieux: [], repere: B.lieux, radars: [], sauts: [], glisses: [], granges: [], nains: [], lampes, monuments, camps, campEn, portiques, parNom, locales, noms: B.noms, batis, clos, parapets, pieds: B.pieds, rails: B.rails, sols: B.sols, passages: B.passages, contour: B.contour, bord, terre, cote, large, lit, creux, nappe, sol, haut, relief: !!G.z, denivele: relief, auSol: horsPont, grav: relief ? 15 : 8, envol: 24, grille: G, zs, nz, sur, eaux: eau.map((s, i) => ({ R: s.R, z: niv[i] || 0 })), tablier: (x, y, el, g) => etage(x, y, el, g), alt, cell, fixes, CASE, solEn, dedans, dansBati, perces, genres: GENRES_OBJ, region: () => 'ville', lac: () => -1 };
  T.close = proche; T.nearestIdx = (x, y) => { for (const r of [1, 2, 4, 8]) { const i = proche(x, y, r); if (i >= 0) return i; } let b = 1e18, bi = 0; for (let i = 0; i < n; i++) { const d = (x - px[i]) ** 2 + (y - py[i]) ** 2; if (d < b) { b = d; bi = i; } } return bi; };
  // la vraie rue la plus proche d'une adresse : ni allée privée, ni chemin
  const abord = (x, y, ok, gene = 0) => { let b = 1e9, bi = -1; near(x, y, (i) => { if (!ok(A[ed[i]])) return; const d0 = Math.hypot(x - px[i], y - py[i]), d = sur?.[i] === 1 && d0 > hw[i] + 3 && zs[i] - sol(x, y) > GARDE ? d0 + 90 : d0; if (d < b) { b = d; bi = i; } }, 5); return [bi, b + gene]; };
  // un lieu au sommet d'une butte : l'allée qui y monte, plutôt que la rue d'en bas
  T.rueProche = (x, y) => { if (def.pistes) { const q = T.parNom.find((q) => q.E.length && q.E[0].c === 5 && Math.abs(q.x - x) < 0.5 && Math.abs(q.y - y) < 0.5); if (q) return T.nearestIdx(q.x, q.y); } let [i, b] = abord(x, y, (e) => !e.prive && e.c < 5); if (relief && b > 30 && i >= 0 && Math.abs(zs[i] - sol(x, y)) > 8) { const [j, d] = abord(x, y, (e) => !e.prive && e.c === 5 && e.nom, 15); if (j >= 0 && d < b && Math.abs(zs[j] - sol(x, y)) < 8) i = j; } return i < 0 ? T.nearestIdx(x, y) : i; };
  // une adresse : on s'arrête dans la rue ; un camping, on y entre
  T.acces = (l) => (l.k === 'camping' ? T.nearestIdx(l.x, l.y) : T.rueProche(l.x, l.y));
  // on reste sur sa rue tant qu'on roule dessus : aux croisements, l'indice ne saute pas d'une rue à l'autre
  T.track = (i, x, y, el) => { const e = A[ed[i]]; if (e) { let b = 1e9, bi = i; for (let j = Math.max(e.o, i - 4); j <= Math.min(e.o + e.n - 1, i + 4); j++) { const d = (x - px[j]) ** 2 + (y - py[j]) ** 2; if (d < b) { b = d; bi = j; } } if (b < (hw[bi] + 0.4) ** 2 && bi > e.o && bi < e.o + e.n - 1) return bi; } const j = proche(x, y, 1, relief ? el : undefined); return j < 0 ? T.nearestIdx(x, y) : j; };
  T.offsetAt = (i, x, y) => (x - px[i]) * -ty[i] + (y - py[i]) * tx[i];
  T.at = (s, off = 0) => { const f = clamp(s / DS, 0, n - 1), i = Math.floor(f); return { x: px[i] - ty[i] * off, y: py[i] + tx[i] * off, a: Math.atan2(ty[i], tx[i]), i }; }; T.grid = () => T.at(T.nearestIdx(depart.x, depart.y) * DS);
  T.elAt = (i, x, y, el) => { if (relief) { const e = A[ed[i]], z = el !== undefined ? etage(x, y, el) : sur[i] ? tablier(x, y, zs[i] + 0.5) : null; if (z !== null) return z; } return alt(x, y); }; T.roadAt = (x, y) => bord(x, y); T.wallAt = () => -60; T.dirtAt = () => 1e3; T.wallNormal = (x, y, o) => { o.x = 1; o.y = 0; return o; };
  T.surfaceAt = (x, y, i = T.nearestIdx(x, y)) => { if (Math.abs((x - px[i]) * -ty[i] + (y - py[i]) * tx[i]) - hw[i] < 0.2 && Math.abs((x - px[i]) * tx[i] + (y - py[i]) * ty[i]) < 4) return rs[i]; const b = bord(x, y); if (b < 0.2) return rs[i]; if (b < 1.9 && bord(x, y, 1, (e) => e.c < 5) < 1.9) return SURF.RUNOFF; const c = cote(x, y); if (c < 1) return large(x, y) ? SURF.SAND : SURF.MUD; return ROULE[solEn(x, y)]; };
  T.hit = (i, x, y, r, out, el) => {
    const z = relief && el !== undefined ? etage(x, y, el) : null, perche = z !== null && z - haut(x, y) > ETAGE, autre = (o) => relief && el !== undefined && (o.z === undefined ? perche : Math.abs(o.z - el) > 2.6); let best = -99; const u0 = Math.floor(x / CASE), v0 = Math.floor(y / CASE);
    for (const s of murs.get(cle(u0, v0)) || []) { if (autre(s)) continue; const dx = x - s.ax, dy = y - s.ay, t = dx * s.ux + dy * s.uy; if (t < -r || t > s.l + r) continue; const q = clamp(t, 0, s.l), ex = dx - s.ux * q, ey = dy - s.uy * q, d = Math.hypot(ex, ey), ins = !s.genre && ex * s.uy - ey * s.ux < 0; // dedans : on ressort par où on est entré
      if (ins ? d > 1.6 || t < 0 || t > s.l : d >= r) continue; const pen = ins ? r + d : r - d; if (pen > best) { best = pen; if (ins || d < 1e-3) { out.x = s.uy; out.y = -s.ux; } else { out.x = ex / d; out.y = ey / d; } } }
    const a0 = Math.floor((x - r - 1) / CASE), a1 = Math.floor((x + r + 1) / CASE), b0 = Math.floor((y - r - 1) / CASE), b1 = Math.floor((y + r + 1) / CASE); for (let u = a0; u <= a1; u++) for (let v = b0; v <= b1; v++) for (const o of cell(u, v)) { if (!o.r || autre(o)) continue; const dx = x - o.x, dy = y - o.y, m = o.r + r, d2 = dx * dx + dy * dy; if (d2 >= m * m) continue; const d = Math.sqrt(d2) || 0.01; if (m - d > best) { best = m - d; out.x = dx / d; out.y = dy / d; } }
    if (best > -99) { out.x = -out.x; out.y = -out.y; } return best;
  };

  // --- guidage : le plus court par la route, en respectant les sens uniques tant qu'on peut --------
  const contre = (e, sens) => (e.s && e.s !== sens ? e.len * 3 + 80 : 0), prix = (e, sens) => e.len * (e.t === 't' ? 1.9 : e.prive ? 2.4 : e.t === 'p' ? 1.35 : 1) + contre(e, sens);
  T.champ = (x, y, i = T.nearestIdx(x, y)) => { // depuis chaque carrefour : ce qui reste, et par où partir
    const e = A[ed[i]], s = (i - e.o) * e.ds, D = new Float64Array(nb).fill(1e9), S = new Int32Array(nb).fill(-1), T2 = [], push = (d, v) => { let c = T2.length; T2.push([d, v]); while (c) { const p = (c - 1) >> 1; if (T2[p][0] <= T2[c][0]) break; [T2[p], T2[c]] = [T2[c], T2[p]]; c = p; } }, pop = () => { const t = T2[0], z = T2.pop(); if (T2.length) { T2[0] = z; let c = 0; for (;;) { let m = c; for (const q of [2 * c + 1, 2 * c + 2]) if (q < T2.length && T2[q][0] < T2[m][0]) m = q; if (m === c) break; [T2[m], T2[c]] = [T2[c], T2[m]]; c = m; } } return t; };
    const poserD = (v, d, a) => { if (d < D[v]) { D[v] = d; S[v] = a; push(d, v); } }; poserD(e.a, s + (e.s === -1 ? 80 : 0), e.i * 2); poserD(e.b, e.len - s + (e.s === 1 ? 80 : 0), e.i * 2 + 1); while (T2.length) { const [d, v] = pop(); if (d > D[v]) continue; for (const [g, z] of par[v]) poserD(z ? g.a : g.b, d + prix(g, z ? 1 : -1), g.i * 2 + (z ? 0 : 1)); } return { D, S, i, e: e.i, s, x, y };
  };
  const choix = (C, i) => { const e = A[ed[i]], s = (i - e.o) * e.ds, k = prix(e, e.s) / e.len, L = [[C.D[e.a] + s * k + contre(e, -1) * (s / e.len), -1], [C.D[e.b] + (e.len - s) * k + contre(e, 1) * (1 - s / e.len), 1]]; if (e.i === C.e) { const g = Math.sign(C.s - s) || 1; L.push([Math.abs(C.s - s) + contre(e, g), g, 1]); } return L.reduce((a, b) => (b[0] < a[0] ? b : a)); };
  T.reste = (C, i) => choix(C, i)[0];
  // suite d'indices à suivre, sur `m` mètres au plus
  T.itineraire = (C, i, m = 1e9) => { const out = []; let d = 0, [, sens, but] = choix(C, i), e = A[ed[i]], j = i; for (let g = 0; g < 900; g++) { const fin = but ? C.i : sens < 0 ? e.o : e.o + e.n - 1; if (but) sens = Math.sign(fin - j) || 1; for (; ; j += sens) { out.push(j); d += e.ds; if (j === fin || d > m) break; } if (d > m || but) break; const v = sens < 0 ? e.a : e.b, q = C.S[v]; if (q < 0) break; e = A[q >> 1]; const depart = e.i === C.e && C.D[v] <= (q & 1 ? e.len - C.s : C.s) + 80.5; but = depart ? 1 : 0; sens = q & 1 ? -1 : 1; j = sens > 0 ? e.o : e.o + e.n - 1; } return out; };
  T.longueur = (L) => { let d = 0; for (let q = 1; q < L.length; q++) d += Math.hypot(px[L[q]] - px[L[q - 1]], py[L[q]] - py[L[q - 1]]); return d; };
  T.nomEn = (i) => parNom[A[ed[i]].nom].nom;
  return T;
});
