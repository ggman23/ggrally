// Le relief des villes : les hauteurs relevées par tools/relief.py, étendues à toute la carte, puis taillées pour les rues.
// Une seule nappe porte tout le monde, sauf sous les ponts : là, il y a un dessus et un dessous. Aucun rendu ici.
import { clamp, lerp, smooth } from './util.js';

export const GARDE = 3, ETAGE = 1.8; // à partir de quel vide un pont devient un étage ; à quelle distance du tablier on roule dessus
// la grille relevée : un nombre tous les `pas` mètres, en cinquièmes de mètre, et le niveau de chaque plan d'eau
export function lireAlti(s) {
  const b = atob(s); let k = 0; const u = () => { let v = 0, m = 1, c; do { c = b.charCodeAt(k++); v += (c & 127) * m; m *= 128; } while (c > 127); return v; }, i = () => { const v = u(); return v % 2 ? -(v + 1) / 2 : v / 2; };
  const o = { x0: i(), y0: i(), pas: u(), n: u(), m: u() }, H = new Int32Array(o.n * o.m); for (let j = 0, q = 0; j < o.m; j++) for (let c = 0; c < o.n; c++, q++) H[q] = i() + (c ? H[q - 1] : j ? H[q - o.n] : 0); o.h = Float32Array.from(H, (v) => v / 5); o.niv = Float32Array.from({ length: u() }, () => u() / 5); return o;
}
// une surface lisse à travers ces points (spline cubique), lue tous les `pas` mètres
export function etendre(A, x0, y0, pas, w, h) {
  const axe = (n, o, a, max) => { const I = new Int32Array(n * 4), W = new Float32Array(n * 4); for (let q = 0; q < n; q++) { const t = clamp((o + q * pas - a) / A.pas, 0, max - 1.0001), i = Math.floor(t), f = t - i, g = 1 - f; for (let c = 0; c < 4; c++) I[q * 4 + c] = clamp(i - 1 + c, 0, max - 1); W.set([(g * g * g) / 6, (3 * f * f * f - 6 * f * f + 4) / 6, (-3 * f * f * f + 3 * f * f + 3 * f + 1) / 6, (f * f * f) / 6], q * 4); } return [I, W]; };
  const [IX, WX] = axe(w, x0, A.x0, A.n), [IY, WY] = axe(h, y0, A.y0, A.m), L = new Float32Array(A.m * w), Z = new Float32Array(w * h);
  for (let j = 0; j < A.m; j++) for (let i = 0, k = 0; i < w; i++, k += 4) { const r = j * A.n; L[j * w + i] = A.h[r + IX[k]] * WX[k] + A.h[r + IX[k + 1]] * WX[k + 1] + A.h[r + IX[k + 2]] * WX[k + 2] + A.h[r + IX[k + 3]] * WX[k + 3]; }
  for (let j = 0; j < h; j++) { const k = j * 4, a = IY[k] * w, b = IY[k + 1] * w, c = IY[k + 2] * w, d = IY[k + 3] * w; for (let i = 0; i < w; i++) Z[j * w + i] = L[a + i] * WY[k] + L[b + i] * WY[k + 1] + L[c + i] * WY[k + 2] + L[d + i] * WY[k + 3]; } return Z;
}
// met à niveau un rectangle orienté (un monument, un terrain de sport), en raccordant les bords sur `r` mètres
export function aplanir(G, { x, y, ux, uy, l, w }, m, r, z) {
  const R = Math.hypot(l, w) + m + r, c = []; for (let j = Math.max(0, Math.ceil((y - R - G.y0) / G.pas)); j <= Math.min(G.h - 1, (y + R - G.y0) / G.pas); j++) for (let i = Math.max(0, Math.ceil((x - R - G.x0) / G.pas)); i <= Math.min(G.w - 1, (x + R - G.x0) / G.pas); i++) { const X = G.x0 + i * G.pas - x, Y = G.y0 + j * G.pas - y, d = Math.hypot(Math.max(0, Math.abs(X * ux + Y * uy) - l - m), Math.max(0, Math.abs(Y * ux - X * uy) - w - m)); if (d < r) c.push([j * G.w + i, d]); }
  if (!c.length) return 0; if (z === undefined) { let s = 0, n = 0; for (const [q, d] of c) if (d === 0) { s += G.z[q]; n++; } if (!n) return 0; z = s / n; } for (const [q, d] of c) G.z[q] = lerp(z, G.z[q], smooth(0, r, d)); return z;
}
// Les rues : chaque chaussée est à plat en travers ; un pont est tendu d'un bout à l'autre, et s'il passe assez haut il devient un étage ;
// un tunnel file tout droit dans une tranchée, et les rues qu'il croise l'enjambent.
// `N` : ce que le réseau sait (A, par, px, py, tx, ty, hw, ed, nx, ny) ; `eau(x, y)` : le niveau de l'eau à cet endroit, ou -1e9 ; `voisins(x, y, fn)` : les points de rue d'à côté.
// Rend la hauteur de chaque point de rue, et remplit N.nz (carrefours) et N.sur (1 : ce point est sur un étage).
const RAIDE = 0.34;
export function tailler(G, N, eau, voisins) {
  const { A, par, px, py, tx, ty, hw, ed, nx, ny } = N, n = px.length, sol = (x, y) => lire(G, x, y), zs = new Float32Array(n), sur = (N.sur = new Uint8Array(n)), Z = new Float64Array(nx.length); for (let i = 0; i < n; i++) zs[i] = sol(px[i], py[i]); for (let v = 0; v < nx.length; v++) Z[v] = sol(nx[v], ny[v]);
  // des rues qui se suivent et partagent un genre (pont, tunnel) : les nœuds d'entre-deux prennent la hauteur de leurs voisins
  const suite = (ok) => {
    const P = A.filter(ok), dans = new Set(P), libres = [...new Set(P.flatMap((e) => [e.a, e.b]))].filter((v) => par[v].length > 1 && par[v].every(([e]) => dans.has(e))), chef = new Map(P.map((e) => [e, e])), tete = (e) => { while (chef.get(e) !== e) { chef.set(e, chef.get(chef.get(e))); e = chef.get(e); } return e; };
    for (const v of libres) for (const [e] of par[v]) chef.set(tete(e), tete(par[v][0][0])); return { P, libres, tete, culees: [...new Set(P.flatMap((e) => [e.a, e.b]))].filter((v) => par[v].some(([e]) => !dans.has(e))), tendre: (q = 160) => { for (let it = 0; it < q; it++) for (const v of libres) { if (fixes.has(v)) continue; let s = 0, w = 0; for (const [e, b] of par[v]) { const k = 1 / Math.max(2, e.len); s += Z[b ? e.a : e.b] * k; w += k; } Z[v] = s / w; } } };
  }, tendu = (e, q) => (e.profil ? cote(e.profil, py[e.o + q]) : lerp(Z[e.a], Z[e.b], q / (e.n - 1)));
  // un tablier connu : une courbe douce par les altitudes données ; à ses deux bouts, celle du sol
  const cotes = new Map(), fixes = new Set(), cote = (P, y) => { let C = cotes.get(P); if (!C) { const V = [...new Set(A.filter((e) => e.profil === P).flatMap((e) => [e.a, e.b]))]; cotes.set(P, (C = P.map(([y, z]) => [y, z ?? Z[V.reduce((m, v) => (Math.abs(ny[v] - y) < Math.abs(ny[m] - y) ? v : m))]]))); } let k = 0; while (k < C.length - 2 && y < C[k + 1][0]) k++; const t = clamp((C[k][0] - y) / (C[k][0] - C[k + 1][0]), 0, 1), d = (i) => { const a = C[Math.max(0, i - 1)], b = C[Math.min(C.length - 1, i + 1)]; return ((b[1] - a[1]) / (a[0] - b[0])) * (C[k][0] - C[k + 1][0]); }, t2 = t * t, t3 = t2 * t; return C[k][1] * (2 * t3 - 3 * t2 + 1) + d(k) * (t3 - 2 * t2 + t) + C[k + 1][1] * (3 * t2 - 2 * t3) + d(k + 1) * (t3 - t2); };
  for (const e of A) if (e.profil) for (const v of [e.a, e.b]) if (!fixes.has(v) && par[v].every(([f]) => f.profil)) { const z = cote(e.profil, ny[v]); fixes.add(v); Z[v] = z; }
  // au bord d'un ravin, le relevé arrondit la falaise : l'entrée du pont remonte à la hauteur de la rue qui y mène
  const ponts = suite((e) => e.pont && e.t !== 't'), pont = new Set(ponts.P); for (const v of ponts.culees) {
    const B = par[v].find(([e]) => pont.has(e)), bx = B[1] ? -1 : 1, ib = B[1] ? B[0].o + B[0].n - 1 : B[0].o; let best = null; for (const [e, b] of par[v]) { if (pont.has(e) || e.n < 3) continue; const i = b ? e.o + e.n - 1 : e.o, c = (tx[i] * tx[ib] + ty[i] * ty[ib]) * bx * (b ? 1 : -1); if (c > 0.8 && (!best || c > best[2])) best = [e, b, c]; } if (!best) continue;
    const [e, b] = best, m = Math.min(e.n - 1, Math.round(56 / e.ds)), at = (k) => (b ? e.o + e.n - 1 - k : e.o + k), z = zs[at(m)]; if (z - Z[v] < 0.05 * m * e.ds || m < 4) continue; let creux = false; for (let q = 1; q < B[0].n && q < 14; q++) { const i = B[1] ? B[0].o + B[0].n - 1 - q : B[0].o + q, w = eau(px[i], py[i]); if (Z[v] - (w > -1e8 ? w : zs[i]) > 5) creux = true; } if (!creux) continue;
    const z0 = z - 0.02 * m * e.ds; Z[v] = z0; for (let k = 0; k < m; k++) zs[at(k)] = lerp(z0, z, k / m);
  }
  const trous = suite((e) => e.dessous && e.len > 12); trous.tendre(); for (const e of trous.P) for (let q = 0; q < e.n; q++) zs[e.o + q] = Math.min(tendu(e, q), zs[e.o + q]);
  // plus raide que la plus raide des vraies rues, c'est une falaise mal lue
  const raides = A.filter((e) => !e.pont && e.t !== 't'); for (let it = 0, bouge = true; bouge && it < 60; it++) { bouge = false; for (const e of raides) { const L = RAIDE * e.ds; zs[e.o] = Z[e.a]; zs[e.o + e.n - 1] = Z[e.b]; let t = false; for (const s of [1, -1]) for (let q = s > 0 ? 1 : e.n - 2; q >= 0 && q < e.n; q += s) { const i = e.o + q, d = zs[i] - zs[i - s]; if (Math.abs(d) > L * 1.001) { const x = (Math.abs(d) - L) * Math.sign(d) * 0.5; zs[i] -= x; zs[i - s] += x; t = true; } } if (t) { Z[e.a] = zs[e.o]; Z[e.b] = zs[e.o + e.n - 1]; bouge = true; } } }
  // un pont qui laisse passer quelque chose dessous : tout le morceau, d'une culée à l'autre, forme un étage
  cotes.clear(); ponts.tendre(); const hauts = new Set(); for (const e of ponts.P) for (let q = 1; q < e.n - 1; q++) { const i = e.o + q, w = eau(px[i], py[i]); if (tendu(e, q) - (w > -1e8 ? w : zs[i]) > GARDE) { hauts.add(ponts.tete(e)); break; } }
  for (const e of ponts.P) { e.haut = hauts.has(ponts.tete(e)); for (let q = 0; q < e.n; q++) { zs[e.o + q] = tendu(e, q); if (e.haut) sur[e.o + q] = 1; } }
  for (const e of trous.P) for (let q = 1; q < e.n - 1; q++) { const i = e.o + q; if (!e.pont) voisins(px[i], py[i], (j) => { const f = A[ed[j]]; if (f === e || f.dessous || sur[j] || zs[j] - zs[i] < GARDE - 0.4 || Math.hypot(px[j] - px[i], py[j] - py[i]) > hw[i] + 7) return; sur[j] = 2; }); }
  const S = new Float32Array(G.z.length), W = new Float32Array(G.z.length).fill(0.05), K = Float32Array.from({ length: 129 }, (_, q) => Math.exp(-(q / 128) * 6.25));
  for (const e of A) { if (e.haut || e.t === 't') continue; for (let q = 0; q < e.n; q++) { const i = e.o + q; if (sur[i]) continue; const z = zs[i], X = px[i], Y = py[i], R = (hw[i] * 0.9 + 0.9) * 2.5, k = 128 / (R * R), u0 = Math.max(0, Math.ceil((X - R - G.x0) / G.pas)), u1 = Math.min(G.w - 1, Math.floor((X + R - G.x0) / G.pas)); for (let j = Math.max(0, Math.ceil((Y - R - G.y0) / G.pas)); j <= Math.min(G.h - 1, (Y + R - G.y0) / G.pas); j++) { const dy = G.y0 + j * G.pas - Y, d0 = dy * dy; for (let u = u0, c = j * G.w + u0; u <= u1; u++, c++) { const dx = G.x0 + u * G.pas - X, d = (d0 + dx * dx) * k; if (d > 128) continue; const w = K[d | 0]; S[c] += z * w; W[c] += w; } } } }
  for (let c = 0; c < S.length; c++) if (W[c] > 0.0502) G.z[c] = (S[c] + 0.05 * G.z[c]) / W[c];
  for (const e of A) for (let q = 0; q < e.n; q++) { const i = e.o + q; if (!sur[i]) zs[i] = sol(px[i], py[i]); } 
  // là où il touche terre, le tablier rejoint la rue telle qu'elle est une fois adoucie
  for (const v of ponts.culees) for (const [e, b] of par[v]) { if (!pont.has(e) || !e.haut) continue; const d = sol(nx[v], ny[v]) - zs[b ? e.o + e.n - 1 : e.o]; if (Math.abs(d) < 0.03) continue; const l = Math.min(60, e.len * 0.5); for (let q = 0; q < e.n && q * e.ds < l; q++) zs[b ? e.o + e.n - 1 - q : e.o + q] += d * (1 - smooth(0, l, q * e.ds)); }
  N.nz = new Float32Array(nx.length); for (let v = 0; v < nx.length; v++) N.nz[v] = par[v].some(([e, b]) => !sur[b ? e.o + e.n - 1 : e.o]) ? sol(nx[v], ny[v]) : Z[v]; return zs;
}
// hauteur de la nappe, et sa pente dans `g`
export function lire(G, x, y, g) {
  let u = (x - G.x0) / G.pas, v = (y - G.y0) / G.pas; if (g) g[0] = g[1] = 0; if (u < 0 || v < 0 || u >= G.w - 1 || v >= G.h - 1) { u = clamp(u, 0, G.w - 1.001); v = clamp(v, 0, G.h - 1.001); g = null; } const i = Math.floor(u), j = Math.floor(v), q = j * G.w + i, z = G.z, a = z[q], b = z[q + 1], c = z[q + G.w], d = z[q + G.w + 1]; u -= i; v -= j; if (g) { g[0] = lerp(b - a, d - c, v) / G.pas; g[1] = lerp(c - a, d - b, u) / G.pas; } return lerp(lerp(a, b, u), lerp(c, d, u), v);
}
// les tabliers : quel pont passe au-dessus de ce point, et à quelle hauteur ; de deux tabliers voisins, le plus proche des roues ; `el` : l'altitude de qui demande
export function etages(N, zs, CASE, cle) {
  const { A, px, py, tx, ty, hw } = N, H = new Map(); let n = 0; for (let i = 0; i < px.length; i++) if (N.sur[i]) { const r = hw[i] + 4; n++; for (let u = Math.floor((px[i] - r) / CASE); u <= Math.floor((px[i] + r) / CASE); u++) for (let v = Math.floor((py[i] - r) / CASE); v <= Math.floor((py[i] + r) / CASE); v++) { const k = cle(u, v), L = H.get(k); if (L) L.push(i); else H.set(k, [i]); } }
  if (!n) return () => null; const pente = (i) => { const e = A[N.ed[i]], a = Math.max(e.o, i - 1), b = Math.min(e.o + e.n - 1, i + 1); return (zs[b] - zs[a]) / ((b - a) * e.ds); };
  return (x, y, el, g) => { const L = H.get(cle(Math.floor(x / CASE), Math.floor(y / CASE))); if (!L) return null; let z = null, bi = -1, bo = 1e9; const vise = el < 1e8; for (const i of L) { const dx = x - px[i], dy = y - py[i], u = dx * tx[i] + dy * ty[i]; if (Math.abs(u) > 2.7) continue; const o = Math.abs(dy * tx[i] - dx * ty[i]) - hw[i]; if (o > 2) continue; const p = pente(i), h = zs[i] + p * u; if (el < h - ETAGE) continue; const n = vise ? Math.abs(h - el) + Math.max(0, o + 0.3) : o; if (z === null || (vise ? n < bo : h > z + 0.6 || (h > z - 0.6 && o < bo))) { z = h; bi = i; bo = n; } } if (z !== null && g) { const p = pente(bi); g[0] = p * tx[bi]; g[1] = p * ty[bi]; } return z; };
}
