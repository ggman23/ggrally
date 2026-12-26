// Ponts, croisements à niveau et tunnels. Tout se décrit le long de la piste : altitude, étage, abri.
// Un circuit sans ouvrage n'en sait rien : ouvrages() rend null et rien ne change pour lui.
import { clamp01, lerp, smooth } from './util.js';

export const TABLIER = 5.2, PARAPET = 0.8, RAMPE = 42, ETAGE = 2.2;
// deux choses se rencontrent-elles ? Pas si l'une est sur le pont et l'autre dessous
export const ailleurs = (a, b) => Math.abs((a.el || 0) - (b.el || 0)) > ETAGE;

// endroits où la piste se coupe : paires d'indices [i, j], i < j
export function croisements(px, py, n, ecart = 20) {
  // chaque point bouge d'un cheveu : deux points exactement superposés comptent alors pour un vrai croisement
  const X = Array.from({ length: n }, (_, i) => px[i] + 0.001 * Math.sin(i * 1.7 + 1)), Y = Array.from({ length: n }, (_, i) => py[i] + 0.001 * Math.sin(i * 2.3)), o = (p, q, r) => (X[q] - X[p]) * (Y[r] - Y[p]) - (Y[q] - Y[p]) * (X[r] - X[p]), L = [];
  for (let i = 0; i < n; i++) for (let j = i + ecart; j < n; j++) {
    if (n - j + i < ecart || Math.abs(px[i] - px[j]) > 5 || Math.abs(py[i] - py[j]) > 5) continue; const a = (i + 1) % n, b = (j + 1) % n;
    if (o(i, a, j) * o(i, a, b) < 0 && o(j, b, i) * o(j, b, a) < 0) L.push([i, j]);
  }
  return L;
}

// Un pont peut aussi s'écrire { d: [tx, ty] } : direction de la route qui passe dessus.
// A : { px, py, tx, ty, k, hw, n, ds }. def.noeuds : 'pont' ou 'niveau' pour chaque croisement, de gauche à droite ;
// def.tunnels : [[x, y], [x, y]] entrée et sortie, dans n'importe quel ordre. Le résultat ne dépend pas du sens de la piste.
export function ouvrages(A, def) {
  const { px, py, tx, ty, k, hw, n, ds } = A, X = croisements(px, py, n), tun = def.tunnels || []; if (!X.length && !tun.length) return null;
  const F = () => new Float32Array(n), el = F(), serre = F(), abri = F(), pente = F(), haut = new Uint8Array(n), occupe = new Uint8Array(n), w = (i) => ((i % n) + n) % n;
  // f(d, i) pour chaque point à moins de r mètres de c, le long de la piste
  const autour = (c, r, f) => { const m = Math.min(n >> 1, Math.ceil(r / ds)); for (let q = -m; q <= m; q++) f(Math.abs(q) * ds, w(c + q)); }, max = (T, i, v) => { if (v > T[i]) T[i] = v; };
  const noeuds = X.map(([i, j]) => ({ i, j, x: (px[i] + px[j]) / 2, y: (py[i] + py[j]) / 2 })).sort((a, b) => a.x - b.x || a.y - b.y);
  noeuds.forEach((q, z) => {
    const { i, j } = q, cos = Math.abs(tx[i] * tx[j] + ty[i] * ty[j]), sin = Math.sqrt(Math.max(0.04, 1 - cos * cos)); const N = def.noeuds?.[z]; q.type = N === 'niveau' ? N : 'pont'; q.sin = sin;
    if (q.type === 'niveau') { q.r = 30; for (const c of [i, j]) autour(c, 34, (d, m) => { occupe[m] = 1; }); return; }
    // la branche la plus droite passe dessus, sauf avis contraire
    const K = (c) => { let s = 0; autour(c, 50, (d, m) => { s += Math.abs(k[m]); }); return s; }, ki = K(i), kj = K(j); q.h = N?.d ? (Math.abs(tx[i] * N.d[0] + ty[i] * N.d[1]) > Math.abs(tx[j] * N.d[0] + ty[j] * N.d[1]) ? i : j) : Math.abs(ki - kj) < 0.1 * (ki + kj) ? (Math.abs(tx[i]) > Math.abs(tx[j]) ? i : j) : ki < kj ? i : j; q.b = q.h === i ? j : i;
    q.a = (hw[q.b] + 2.4) / sin + (hw[q.h] * cos) / sin + 1; q.r = q.a + RAMPE;
    autour(q.h, q.r + 24, (d, m) => { max(el, m, TABLIER * (1 - smooth(q.a, q.r, d))); if (d < q.r - 2.5) haut[m] = 1; max(serre, m, 1 - smooth(q.r + 1, q.r + 18, d)); if (d < q.r + 12) occupe[m] = 1; });
    const l = (hw[q.h] + PARAPET + 2) / sin + (hw[q.b] * cos) / sin; q.l = l; autour(q.b, l + 24, (d, m) => { max(serre, m, 1 - smooth(l + 2, l + 18, d)); if (d < l + 14) occupe[m] = 1; });
  });
  const pres = ([x, y]) => { let b = 0, bd = 1e9; for (let i = 0; i < n; i++) { const d = (px[i] - x) ** 2 + (py[i] - y) ** 2; if (d < bd) { bd = d; b = i; } } return b; };
  const tunnels = tun.map((t) => { let [a, b] = typeof t[0] === 'number' ? t.map((f) => w(Math.round(f * n))) : t.map(pres); if (w(b - a) > n / 2) [a, b] = [b, a]; const m = w(b - a); for (let q = -14; q <= m + 14; q++) { const i = w(a + q), d = q < 0 ? -q * ds : q > m ? (q - m) * ds : 0; if (!d) abri[i] = 1; max(serre, i, 1 - smooth(2, 18, d)); if (d < 14) occupe[i] = 1; } return { a, b, m, len: m * ds }; });
  for (let i = 0; i < n; i++) pente[i] = (el[w(i + 1)] - el[w(i - 1)]) / (2 * ds);
  return { noeuds, tunnels, el, haut, serre, abri, pente, occupe, ponts: noeuds.filter((q) => q.type === 'pont'), niveaux: noeuds.filter((q) => q.type === 'niveau') };
}
// mélange doux de deux distances : arrondit les coins d'un carrefour
export const fondre = (a, b, e) => { const h = clamp01(0.5 + (0.5 * (b - a)) / e); return lerp(b, a, h) - e * h * (1 - h); };
// Ce qui rendrait un ouvrage impraticable : croisement trop en biais, rampe sur un autre croisement, départ sur un pont.
export function soucis(T) {
  const O = T.ouv, L = []; if (!O) return L; const n = T.n, cd = (a, b) => { const d = Math.abs(a - b); return Math.min(d, n - d) * T.ds; };
  O.noeuds.forEach((q, z) => { if (q.sin < 0.62) L.push(['biais', z]); if (Math.min(q.i, n - q.j) * T.ds < q.r + 4 || q.i * T.ds < q.r + 4) L.push(['depart', z]); if (cd(q.i, q.j) < 120) L.push(['court', z]);
    O.noeuds.forEach((p, y) => { if (p === q) return; for (const c of q.type === 'pont' ? [q.h] : [q.i, q.j]) for (const e of q.type === 'pont' && p.type === 'pont' ? [p.b] : [p.i, p.j]) if (cd(c, e) < q.r + 12) L.push(['proche', z, y]); }); });
  for (const t of O.tunnels) { if (t.a * T.ds < 26 || t.a > t.b) L.push(['tunnel-depart']); for (let q = 0; q <= t.m; q++) { const i = (t.a + q) % n; if (O.el[i] > 0.05 || O.noeuds.some((p) => cd(p.i, i) < 20 || cd(p.j, i) < 20)) { L.push(['tunnel-noeud']); break; } } }
  return L;
}
