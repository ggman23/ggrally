// Les grands cols : lecture du relevé, route ouverte (un départ, une arrivée, pas de boucle), relief et ravins.
// Rien ici ne touche à l'écran.
import { SURF } from './track.js';
import { clamp, clamp01, lerp, smooth, vnoise, fbm, wrapAngle } from './util.js';

export const VRAI = 0.62; // ce que vaut un mètre de vraie route, en long comme en hauteur
const CAR = (() => { let s = ''; for (let c = 35; c < 126; c++) { const q = String.fromCharCode(c); if (!'$\'"\\`'.includes(q)) s += q; } return s; })(), N = CAR.length, DEMI = N >> 1, RANG = new Map([...CAR].map((c, i) => [c, i])), rg = (c) => RANG.get(c);
// des écarts : un signe s'ils sont petits, sinon « ~ » et trois signes
export function ecarts(s) { const L = []; for (let i = 0; i < s.length; i++) { if (s[i] === '~') { L.push(rg(s[i + 1]) * N * N + rg(s[i + 2]) * N + rg(s[i + 3]) - 200000); i += 3; } else L.push(rg(s[i]) - DEMI); } return L; }
const cumule = (s, k) => { let t = 0; return Float32Array.from(ecarts(s), (v) => (t += v) * k); };
function grille(s, w, h, k) { const E = ecarts(s), A = new Float32Array(w * h); for (let j = 0, q = 0; j < h; j++) for (let i = 0; i < w; i++, q++) A[q] = E[q] + (i && j ? A[q - 1] + A[q - w] - A[q - w - 1] : i ? A[q - 1] : j ? A[q - w] : 0); if (k !== 1) for (let q = 0; q < A.length; q++) A[q] *= k; return A; }

const LUS = new Map();
export function lireCol(def) {
  const D = def.D; if (def.coupe) { const k = D.P.length + def.cle; if (!LUS.has(k)) garder(k, couper(lireCol({ ...def, coupe: null }), def.coupe)); return LUS.get(k); } if (LUS.has(D)) return LUS.get(D); const e = ecarts(D.P), P = []; let x = 0, y = 0; for (let i = 0; i < e.length; i += 2) { x += e[i]; y += e[i + 1]; P.push([x / 4, y / 4]); }
  const [x0, y0, g, w, h] = D.g, [fx, fy, fg, fw, fh] = D.f, C = new Uint8Array(w * h); { let q = 0; for (let i = 0; i < D.C.length; i += 2) { const n = rg(D.C[i + 1]), v = +D.C[i]; for (let k = 0; k < n; k++) C[q++] = v; } }
  const E = cumule(D.E, 0.1), dz = def.alt[1] * VRAI - D.z - E[E.length - 1], e0 = E[0], de = E[E.length - 1] - e0; if (!def.route) for (let i = 0; i < E.length; i++) E[i] += dz * clamp01((E[i] - e0) / de); // l'altitude officielle du sommet fait foi
  const B = []; for (let i = 0; i < D.B.length; i += 6) B.push({ x: D.B[i] / 2, y: D.B[i + 1] / 2, a: D.B[i + 2] / 100, l: D.B[i + 3] / 2, v: D.B[i + 4] / 2, h: D.B[i + 5] });
  const r = { P, E, z: D.z, B, L: D.L, H: { x: x0, y: y0, g, w, h, A: grille(D.H, w, h, 1) }, F: { x: fx, y: fy, g: fg, w: fw, h: fh, A: grille(D.F, fw, fh, 3) }, C, o: D.o };
  { const { A } = r.H, S = (r.H.S = new Float32Array(w * h)); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) { const a = A[j * w + Math.min(w - 1, i + 1)] - A[j * w + Math.max(0, i - 1)], b = A[Math.min(h - 1, j + 1) * w + i] - A[Math.max(0, j - 1) * w + i]; S[j * w + i] = Math.hypot(a, b) / (2 * g); } }
  garder(D, r); return r;
}
const garder = (k, r) => { LUS.set(k, r); if (LUS.size > 4) LUS.delete(LUS.keys().next().value); };
// un morceau d'une longue route : le tracé, le profil et les lieux-dits entre deux points ; le relief, lui, ne change pas
function couper(R, [a, b]) {
  const P = R.P, L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const t = L[L.length - 1], at = (s) => { let i = 1; while (i < L.length - 1 && L[i] < s) i++; const f = (s - L[i - 1]) / (L[i] - L[i - 1] || 1); return [lerp(P[i - 1][0], P[i][0], f), lerp(P[i - 1][1], P[i][1], f)]; }, m = R.E.length - 1, n = Math.max(2, Math.round((b - a) * m)), E = Float32Array.from({ length: n + 1 }, (_, i) => { const f = (a + ((b - a) * i) / n) * m, k = Math.min(m - 1, f | 0); return lerp(R.E[k], R.E[k + 1], f - k); });
  return { ...R, P: [at(a * t), ...P.filter((_, i) => L[i] > a * t + 1 && L[i] < b * t - 1), at(b * t)], E, L: R.L.filter((q) => q[2] >= a * m && q[2] <= b * m).map((q) => [q[0], q[1], Math.round(q[2] - a * m)]) };
}
// courbe lisse qui passe par les points du relevé (Catmull-Rom), et lecture simple entre quatre points
const cr = (a, b, c, d, t) => b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
export function cubique(G, x, y) { const { w, h, A } = G, u = clamp((x - G.x) / G.g, 0, w - 1.001), v = clamp((y - G.y) / G.g, 0, h - 1.001), i = u | 0, j = v | 0, f = u - i, k = v - j, X = (q) => (q < 0 ? 0 : q >= w ? w - 1 : q), Y = (q) => (q < 0 ? 0 : q >= h ? h - 1 : q), i0 = X(i - 1), i2 = X(i + 1), i3 = X(i + 2), L = (q) => { const o = Y(q) * w; return cr(A[o + i0], A[o + i], A[o + i2], A[o + i3], f); }; return cr(L(j - 1), L(j), L(j + 1), L(j + 2), k); }
export function simple(G, A, x, y) { const { w, h } = G, u = clamp((x - G.x) / G.g, 0, w - 1.001), v = clamp((y - G.y) / G.g, 0, h - 1.001), i = u | 0, j = v | 0, f = u - i, k = v - j, o = j * w + i; return lerp(lerp(A[o], A[o + 1], f), lerp(A[o + w], A[o + w + 1], f), k); }

// --- la route : ouverte, au pas constant ---------------------------------------------
function pas(P, step) { const L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const t = L[L.length - 1], n = Math.max(2, Math.round(t / step) + 1), X = new Float64Array(n), Y = new Float64Array(n); let k = 0; for (let i = 0; i < n; i++) { const s = (i * t) / (n - 1); while (k < P.length - 2 && L[k + 1] < s) k++; const f = clamp01((s - L[k]) / (L[k + 1] - L[k] || 1)); X[i] = lerp(P[k][0], P[k + 1][0], f); Y[i] = lerp(P[k][1], P[k + 1][1], f); } return [X, Y, n, t / (n - 1)]; }
const cases = (X, Y, n, c) => { const M = new Map(); for (let i = 0; i < n; i++) { const k = Math.floor(X[i] / c) * 65536 + Math.floor(Y[i] / c), a = M.get(k); if (a) a.push(i); else M.set(k, [i]); } return (x, y, fn) => { const a = Math.floor(x / c), b = Math.floor(y / c); for (let u = a - 1; u <= a + 1; u++) for (let v = b - 1; v <= b + 1; v++) { const L = M.get(u * 65536 + v); if (L) for (const i of L) fn(i); } }; };
export function formeCol(def, rev = false) {
  const R = lireCol(def), DS = 2, hw = def.hw, need = 2 * hw + 2.6, rmin = hw + 2.1, lie = (X, Y, n, it, f = null) => { for (; it > 0; it--) { let ax = X[0], ay = Y[0]; for (let i = 1; i < n - 1; i++) { const cx = X[i], cy = Y[i]; if (!f || f(i)) { X[i] = (ax + 2 * cx + X[i + 1]) / 4; Y[i] = (ay + 2 * cy + Y[i + 1]) / 4; } ax = cx; ay = cy; } } };
  let [X, Y, n, ds] = pas(rev ? R.P.slice().reverse() : R.P, DS); lie(X, Y, n, 3); const croix = [];
  // la route passe par-dessus elle-même : on ne l'écarte pas à cet endroit
  { const near = cases(X, Y, n, 4); for (let i = 0; i < n - 1; i++) near(X[i], Y[i], (j) => { if (j < i + 30 || j >= n - 1) return; const o = (p, q, r) => (X[q] - X[p]) * (Y[r] - Y[p]) - (Y[q] - Y[p]) * (X[r] - X[p]); if (o(i, i + 1, j) * o(i, i + 1, j + 1) < 0 && o(j, j + 1, i) * o(j, j + 1, i + 1) < 0 && !croix.some((c) => Math.abs(c[0] - i) < 20 && Math.abs(c[1] - j) < 20)) croix.push([i, j]); }); }
  for (let it = 0; it < 60; it++) {
    const dx = new Float64Array(n), dy = new Float64Array(n), near = cases(X, Y, n, need), pont = (i) => croix.some((c) => Math.abs(i - c[0]) < 30 || Math.abs(i - c[1]) < 30); let bad = 0;
    for (let i = 0; i < n; i++) { if (croix.length && pont(i)) continue; near(X[i], Y[i], (j) => { if (j <= i || (j - i) * ds < need * 1.7) return; const ux = X[i] - X[j], uy = Y[i] - Y[j], d = Math.hypot(ux, uy) || 0.01; if (d >= need) return; const p = ((need - d) / d) * 0.3; if (Math.abs(ux * p) > Math.abs(dx[i])) dx[i] = ux * p; if (Math.abs(uy * p) > Math.abs(dy[i])) dy[i] = uy * p; if (Math.abs(ux * p) > Math.abs(dx[j])) dx[j] = -ux * p; if (Math.abs(uy * p) > Math.abs(dy[j])) dy[j] = -uy * p; bad++; }); }
    if (bad) { lie(dx, dy, n, 6); for (let i = 0; i < n; i++) { X[i] += dx[i]; Y[i] += dy[i]; } }
    let serre = 0; for (let i = 2; i < n - 2; i++) { const k = Math.abs(wrapAngle(Math.atan2(Y[i + 2] - Y[i], X[i + 2] - X[i]) - Math.atan2(Y[i] - Y[i - 2], X[i] - X[i - 2]))) / (2 * ds); if (k > 1 / rmin) { serre++; for (let q = Math.max(1, i - 5); q <= Math.min(n - 2, i + 5); q++) { X[q] = (X[q - 1] + 2 * X[q] + X[q + 1]) / 4; Y[q] = (Y[q - 1] + 2 * Y[q] + Y[q + 1]) / 4; } } }
    if (!bad && !serre) break; if (it % 10 === 9) { const m = n; [X, Y, n, ds] = pas(Array.from(X, (x, i) => [x, Y[i]]), DS); for (const c of croix) { c[0] = Math.round((c[0] * n) / m); c[1] = Math.round((c[1] * n) / m); } }
  }
  const m = n; [X, Y, n, ds] = pas(Array.from(X, (x, i) => [x, Y[i]]), DS); return { X, Y, n, ds, cross: null, croix: croix.map((c) => c.map((i) => clamp(Math.round((i * n) / m), 0, n - 1))) };
}

// --- le relief, calé sur la route ------------------------------------------------------
export const GARDE = { mur: 0, vide: 1, rail: 2, muret: 3, pre: 4 }; // ce qui borde la route : la roche, rien du tout, une glissière, un parapet, un pré
export const FINAL = 3100; // longueur du « final », en mètres de jeu
export const DEPART = 66, ARRET = 84; // mètres de route avant la ligne de départ et après l'arrivée
export function poserCol(T, croix = []) {
  const { def, n, ds } = T, R = lireCol(def), rev = !!T.reverse, el = new Float32Array(n), pente = new Float32Array(n), m = R.E.length - 1;
  for (let i = 0; i < n; i++) { const f = ((rev ? n - 1 - i : i) / (n - 1)) * m, k = Math.min(m - 1, f | 0); el[i] = lerp(R.E[k], R.E[k + 1], f - k); } for (let it = 0; it < 14; it++) { let a = el[0]; for (let i = 1; i < n - 1; i++) { const c = el[i]; el[i] = (a + 2 * c + el[i + 1]) / 4; a = c; } }
  for (let i = 0; i < n; i++) { const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1); pente[i] = (el[b] - el[a]) / ((b - a) * ds); }
  const { H, F } = R, dem = (x, y) => { const s = simple(H, H.S, x, y), r = clamp01((s - 0.42) * 2.2); return cubique(H, x, y) + (r ? r * ((fbm(x / 34, y / 34, 3, def.seed) - 0.5) * 17 + Math.abs(vnoise(x / 13, y / 13, def.seed + 2) - 0.5) * 5) : (vnoise(x / 21, y / 21, def.seed + 5) - 0.5) * 1.4); };
  const dp = new Float32Array(n); for (let i = 0; i < n; i++) dp[i] = el[i] - dem(T.px[i], T.py[i]); T.near ||= null; const RA = 47, near = T.near;
  const corr = (x, y) => { let s = 0, t = 0; near(x, y, (i) => { if (i % 3) return; const d2 = (T.px[i] - x) ** 2 + (T.py[i] - y) ** 2; if (d2 > RA * RA) return; const w = (1 - Math.sqrt(d2) / RA) ** 2 / (d2 * d2 + 90); s += w; t += w * dp[i]; }, 2); return s ? (t / s) * Math.min(1, s * 1.2e6) : 0; };
  const auPlus = (i, x, y) => { const u = clamp(((x - T.px[i]) * T.tx[i] + (y - T.py[i]) * T.ty[i]) / ds, -1, 1), j = clamp(i + (u < 0 ? -1 : 1), 0, n - 1); return lerp(el[i], el[j], Math.abs(u)); };
  // au croisement, le sol suit la route du dessous
  const bas = (i, x, y) => { if (!croix.length) return i; for (const c of croix) for (const q of [0, 1]) if (Math.abs(i - c[q]) < 14 && el[c[q]] > el[c[1 - q]] + 2) { let b = i, d = 400; for (let j = c[1 - q] - 14; j <= c[1 - q] + 14; j++) { const e = (T.px[j] - x) ** 2 + (T.py[j] - y) ** 2; if (e < d) { d = e; b = j; } } return b; } return i; };
  const alt = (x, y, w) => { const i = T.close(x, y); if (i < 0) return dem(x, y); w ??= T.wallAt(x, y); const j = bas(i, x, y); if (w <= 0.9 && j === i) return auPlus(i, x, y); const B = dem(x, y) + corr(x, y); if (j !== i) { const o = Math.abs(T.offsetAt(j, x, y)) - T.hw[j] - 2; return lerp(auPlus(j, x, y) - 0.15, Math.min(B, el[i] - 1.2), smooth(0, 9, o)); } const mur = T.garde && T.garde[T.offsetAt(i, x, y) > 0 ? 1 : 0][i] === GARDE.mur; return w > 10 ? B : lerp(auPlus(i, x, y), B, mur ? smooth(0.1, 5.5, w) : smooth(0.9, 10, w)); };
  T.el = el; T.pente = pente; T.grav = 54; T.gravC = 1.45; T.elAt = auPlus; T.croix = croix; T.releve = R; T.dem = dem; T.butS = (n - 1) * ds - ARRET;
  T.col = true; T.grid = (slot, serre) => T.at(T.mont.dep * ds - 7 - slot * (serre ? Math.min(6.6, (T.mont.dep * ds - 11) / 15) : 6.6), (slot % 2 ? 1 : -1) * Math.min(2.2, T.hw[0] * 0.45));
  const fin0 = Math.round(T.butS / ds), dep0 = Math.round(DEPART / ds), fin = fin0, dep = dep0, metres = (e) => (e + R.z) / VRAI, a0 = def.alt[0], a1 = def.alt[1];
  T.mont = { fin, dep, idx: (k) => clamp(k, 0, n - 1), rev, bas: a0, haut: a1, den: (a1 - a0) * VRAI, neige: 1e5, arbres: 1e5, alt, metres, jeu: (m) => m * VRAI - R.z, air: (e) => 1 - clamp01((metres(e) - 300) / 13500), loin: (x, y) => cubique(F, x, y) };
  // le revêtement : ce que dit le relevé ; et, les jours de neige, du blanc au-dessus d'une altitude
  if (def.sol && !def.blanc) for (const s of def.sols || [def.sol]) { const v = s[0] === 'terre' ? SURF.TRACK : SURF.RUNOFF; for (let i = 0; i < n; i++) { const f = (rev ? n - 1 - i : i) / (n - 1); if (f >= s[1] && f <= s[2]) T.rs[i] = v; } }
  if (def.blanc) { const h = def.route && !def.cote ? lerp(el.reduce((a, b) => Math.min(a, b)), el.reduce((a, b) => Math.max(a, b)), def.blanc) : lerp(el[rev ? n - 1 : 0], el[rev ? 0 : n - 1], def.blanc); T.mont.blanc = h; for (let i = 0; i < n; i++) if (el[i] + (vnoise((i * ds) / 46, 4.1, def.seed + 9) - 0.5) * 26 > h) T.rs[i] = SURF.SNOW; for (let p = 0; p < 2; p++) for (let i = 0; i < n;) { let j = i; while (j < n && T.rs[j] === T.rs[i]) j++; if (j - i < 8 && i > 0) T.rs.fill(T.rs[i - 1], i, j); i = j; } }
  // on peut ne courir que le haut du col : en montant on part plus loin, en descendant on s'arrête plus tôt
  T.borner = (part = 'tout') => { const m = fin0 - dep0, l = part === 'tout' ? m : Math.min(m, Math.round((part === 'moitie' ? Math.max(FINAL, (m * ds) / 2) : FINAL) / ds)), M = T.mont; M.dep = rev ? dep0 : fin0 - l; M.fin = rev ? dep0 + l : fin0; T.butS = M.fin * ds; return l * ds; };
  // ce qui borde la route, de chaque côté : la pente du terrain décide, le reste change tous les cinquante mètres environ
  T.garde = [new Uint8Array(n), new Uint8Array(n)]; T.trouV = [new Float32Array(n), new Float32Array(n)]; const sauvage = def.sauvage || ['khardung', 'sani', 'caracoles', 'maunakea'].includes(def.cle), vil = (x, y) => { const q = cellule(R, x, y); return q === 5; };
  for (const s of [0, 1]) { const g = s ? 1 : -1, G = T.garde[s], V = T.trouV[s]; for (let i = 0; i < n; i++) { const P = (o) => { const q = (T.wall[s][i] + o) * g, x = T.px[i] - T.ty[i] * q, y = T.py[i] + T.tx[i] * q; return alt(x, y); }, h = el[i], a = h - P(9), b = h - P(20); V[i] = Math.max(a, b * 0.7); }
    const M = Float32Array.from(V); for (let i = 0; i < n; i++) { let v = 0, c = 0; for (let q = -5; q <= 5; q++) { const j = clamp(i + q, 0, n - 1); v += M[j]; c++; } V[i] = v / c; }
    for (let i = 0; i < n; i++) { const v = V[i]; if (v > 2.6) { const z = vnoise((i * ds) / 58, s * 7.3 + 2, def.seed + 11), dehors = T.cn[s][i]; G[i] = sauvage ? (z > 0.72 ? GARDE.muret : GARDE.vide) : vil(T.px[i], T.py[i]) ? GARDE.muret : z + dehors * 0.14 > 0.52 ? GARDE.rail : z > 0.4 ? GARDE.muret : GARDE.vide; } else G[i] = v < -2.2 ? GARDE.mur : GARDE.pre; }
    // jamais un trou de moins de douze mètres, ni de bordure qui clignote
    for (let p = 0; p < 2; p++) for (let i = 0; i < n;) { let j = i; while (j < n && G[j] === G[i]) j++; if (j - i < 6 && i > 0) G.fill(G[i - 1], i, j); i = j; }
    for (const c of croix) for (const k of c) for (let q = -16; q <= 16; q++) if (k + q >= 0 && k + q < n && el[k] > el[c[0] === k ? c[1] : c[0]] + 2) G[k + q] = GARDE.muret; }
  return T;
}
// ce qui pousse là : 0 alpage, 1 forêt, 2 rocher, 3 glacier, 4 eau, 5 village, 6 lande, 7 cultures
export function cellule(R, x, y) { const { H, C } = R, i = Math.round((x - H.x) / H.g), j = Math.round((y - H.y) / H.g); return i < 0 || j < 0 || i >= H.w || j >= H.h ? 0 : C[j * H.w + i]; }

// --- temps de référence : ce que met un bon pilote, du départ arrêté à l'arrivée ----------
// `a`, `b` : premier et dernier point de route ; rend [temps, temps aux trois postes]
export const effets = (p) => (p > 0 ? 1 - 0.75 * p : 1 - 1.5 * p); // ce que la pente fait à la vitesse de pointe
export function tempsCol(T, st, prof, a = T.mont.dep, b = T.mont.fin, note = null) {
  const P = [1, 2, 3].map((q) => Math.round(a + ((b - a) * q) / 4)), L = []; let s = 0.5, t = 0.25; for (let i = a; i < b; i++) { const p = T.pente[i], v = st.vmax * effets(p), A = st.acc * (1 - (1 - T.mont.air(T.el[i])) * (st.air ?? 1)), g = T.grav * p * (st.caisse ? T.gravC : 1), ac = st.caisse ? -g - st.caisse[1] * s * s * 0.8 : A * Math.max(0, 1.12 - (s / v) ** 2.2) - Math.min(g, A * 0.7) - 0.045 * s; s = Math.max(4.5, Math.min(prof[i], Math.sqrt(Math.max(4, s * s + 2 * T.ds * ac)))); t += T.ds / s; note?.push(t); if (P.includes(i)) L.push(t); } return [t, L];
}
