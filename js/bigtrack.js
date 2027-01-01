// Grands circuits, spéciales de rallye et étapes de désert. Tout est décrit le long
// de la piste (abscisse, décalage) : pas de carte à calculer, 20 km tiennent sans peine.
import { clamp, clamp01, lerp, rng, vnoise, wrapAngle, smooth } from './util.js';
import { SURF } from './track.js';
import { tracer, relief, enHaut } from './cote.js';
import { caler, evaser } from './raccord.js';
import { formeCol, poserCol } from './col.js';
import { tempsLigne } from './ligne.js';

const DS = 2, STEP = 1;
export function decode(enc) { const v = enc.match(/-?\d+/g).map(Number), P = [[v[0], v[1]]]; for (let i = 2; i < v.length; i += 2) { const q = P[P.length - 1]; P.push([q[0] + v[i], q[1] + v[i + 1]]); } return P; }

// Boucle inventée : un cercle déformé, tordu par du bruit le long de son parcours.
export function wander(g) {
  const R = rng(g.seed), n = Math.round(g.len / 12), rad = g.len / 6.283 / (g.fold || 1.6), H = [2, 3, 4, 5].map((k) => [k, R.range(0.06, 0.2) / (k * 0.5), R() * 6.28]), P = [];
  for (let i = 0; i < n; i++) { const a = (i / n) * 6.2832; let r = rad; for (const [k, m, p] of H) r += rad * m * Math.cos(k * a + p); P.push([Math.cos(a) * r * (g.flat || 1.25), Math.sin(a) * r]); }
  const W = (i, wl, sd) => { const m = Math.max(3, Math.round(g.len / wl)); return vnoise((i / n) * m, 0.5, sd, m) - 0.5; };
  return P.map((p, i) => { const a = P[(i + n - 1) % n], b = P[(i + 1) % n], l = Math.hypot(b[0] - a[0], b[1] - a[1]), f = smooth(0, 14, i) * smooth(0, 10, n - i), o = f * (W(i, g.wl || 150, g.seed) * 2 * (g.amp || 40) + W(i, (g.wl || 150) * 0.42, g.seed + 9) * 2 * (g.amp || 40) * 0.36); return [p[0] - ((b[1] - a[1]) / l) * o, p[1] + ((b[0] - a[0]) / l) * o]; });
}
const total = (P) => P.reduce((s, p, i) => { const q = P[(i + 1) % P.length]; return s + Math.hypot(q[0] - p[0], q[1] - p[1]); }, 0);
function resample(P, step) { // pas constant, départ inchangé
  const L = total(P), n = Math.round(L / step), X = new Float64Array(n), Y = new Float64Array(n); let k = 0, c = 0, d = Math.hypot(P[1][0] - P[0][0], P[1][1] - P[0][1]);
  for (let i = 0; i < n; i++) { const s = (i / n) * L; while (c + d < s && k < P.length - 1) { c += d; k++; const a = P[k], b = P[(k + 1) % P.length]; d = Math.hypot(b[0] - a[0], b[1] - a[1]); } const a = P[k], b = P[(k + 1) % P.length], f = d ? (s - c) / d : 0; X[i] = lerp(a[0], b[0], f); Y[i] = lerp(a[1], b[1], f); }
  return [X, Y, n, L / n];
}
// Case de hachage pour trouver les portions de piste voisines.
function hash(X, Y, n, cell) { const M = new Map(); for (let i = 0; i < n; i++) { const k = Math.floor(X[i] / cell) * 65536 + Math.floor(Y[i] / cell); const a = M.get(k); if (a) a.push(i); else M.set(k, [i]); } return (x, y, fn, r = 1) => { const a = Math.floor(x / cell), b = Math.floor(y / cell); for (let u = a - r; u <= a + r; u++) for (let v = b - r; v <= b + r; v++) { const L = M.get(u * 65536 + v); if (L) for (const i of L) fn(i); } }; }

function shape(P, hw, gap, rmin, passes) {
  let [X, Y, n, ds] = resample(P, DS); const sm = (it) => { for (; it > 0; it--) { let ax = X[n - 1], ay = Y[n - 1]; const x0 = X[0], y0 = Y[0]; for (let i = 0; i < n; i++) { const bx = i === n - 1 ? x0 : X[i + 1], by = i === n - 1 ? y0 : Y[i + 1], cx = X[i], cy = Y[i]; X[i] = (ax + 2 * cx + bx) / 4; Y[i] = (ay + 2 * cy + by) / 4; ax = cx; ay = cy; } } }; sm(passes);
  // croisement réel (circuit en huit) : la seconde branche passera sur un pont
  let cross = null; { const near = hash(X, Y, n, 4); for (let i = 0; i < n && !cross; i++) near(X[i], Y[i], (j) => { if (cross || Math.abs(i - j) < 40 || Math.abs(i - j) > n - 40) return; const a = (i + 1) % n, b = (j + 1) % n, o = (p, q, r) => (X[q] - X[p]) * (Y[r] - Y[p]) - (Y[q] - Y[p]) * (X[r] - X[p]); if (o(i, a, j) * o(i, a, b) < 0 && o(j, b, i) * o(j, b, a) < 0) cross = [Math.min(i, j), Math.max(i, j)]; }); }
  const cd = (i, j) => { const d = Math.abs(i - j); return Math.min(d, n - d); }, need = 2 * hw + gap, dx = new Float64Array(Math.ceil(n * 1.3) + 64), dy = new Float64Array(Math.ceil(n * 1.3) + 64);
  for (let it = 0; it < 70; it++) {
    let bad = 0; dx.fill(0); dy.fill(0); const near = hash(X, Y, n, need);
    for (let i = 0; i < n; i++) { if (cross && Math.min(cd(i, cross[0]), cd(i, cross[1])) < 34) continue; near(X[i], Y[i], (j) => { if (j <= i || cd(i, j) * ds < need * 1.7) return; const ux = X[i] - X[j], uy = Y[i] - Y[j], d = Math.hypot(ux, uy) || 0.01; if (d >= need) return; const p = ((need - d) / d) * 0.3; if (Math.abs(ux * p) > Math.abs(dx[i])) dx[i] = ux * p; if (Math.abs(uy * p) > Math.abs(dy[i])) dy[i] = uy * p; if (Math.abs(ux * p) > Math.abs(dx[j])) dx[j] = -ux * p; if (Math.abs(uy * p) > Math.abs(dy[j])) dy[j] = -uy * p; bad++; }); }
    // étale les déplacements pour ne pas casser la courbe
    if (bad) { for (let q = 0; q < 6; q++) { let ax = dx[n - 1], ay = dy[n - 1]; for (let i = 0; i < n; i++) { const b = (i + 1) % n, cx = dx[i], cy = dy[i]; dx[i] = (ax + cx * 2 + dx[b]) / 4; dy[i] = (ay + cy * 2 + dy[b]) / 4; ax = cx; ay = cy; } } for (let i = 0; i < n; i++) { X[i] += dx[i]; Y[i] += dy[i]; } }
    // rayon minimal : adoucit seulement les épingles trop serrées
    let tight = 0; for (let i = 0; i < n; i++) { const a = (i + n - 2) % n, b = (i + 2) % n, k = Math.abs(wrapAngle(Math.atan2(Y[b] - Y[i], X[b] - X[i]) - Math.atan2(Y[i] - Y[a], X[i] - X[a]))) / (2 * ds); if (k > 1 / rmin) { tight++; for (let q = -5; q <= 5; q++) { const j = (i + q + n) % n, u = (j + n - 1) % n, v = (j + 1) % n; X[j] = (X[u] + 2 * X[j] + X[v]) / 4; Y[j] = (Y[u] + 2 * Y[j] + Y[v]) / 4; } } }
    if (!bad && !tight) break; if (it % 10 === 9) { const L = Array.from(X, (x, i) => [x, Y[i]]); const m = n; [X, Y, n, ds] = resample(L, DS); if (cross) cross = cross.map((c) => Math.round((c / m) * n)); if (n !== m) { it++; dxy(); } }
  }
  function dxy() { /* les tampons gardent une taille suffisante */ }
  const L = Array.from({ length: n }, (_, i) => [X[i], Y[i]]); const m = n; [X, Y, n, ds] = resample(L, DS); if (cross) cross = cross.map((c) => Math.round((c / m) * n)); return { X, Y, n, ds, cross };
}

// dans les rues, la largeur est celle que laissent les façades, relevée en même temps que l'axe
function largeurs(def, rev, px, py, hw, ds) {
  const P = rev ? [def.raw[0], ...def.raw.slice(1).reverse()] : def.raw, W = rev ? [def.lw[0], ...def.lw.slice(1).reverse()] : def.lw, m = P.length, n = px.length, c = [0]; for (let q = 0; q < m; q++) { const a = P[q], b = P[(q + 1) % m]; c.push(c[q] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const L = c[m]; let k = 0;
  for (let i = 0; i < n; i++) { const s = (i / n) * L; while (k < m - 1 && c[k + 1] < s) k++; let b = 1e18, w = def.hw; for (let d = -14; d <= 14; d++) { const q = (k + d + m) % m, e = (q + 1) % m, ux = P[e][0] - P[q][0], uy = P[e][1] - P[q][1], t = clamp01(((px[i] - P[q][0]) * ux + (py[i] - P[q][1]) * uy) / (ux * ux + uy * uy || 1)), g = (px[i] - P[q][0] - ux * t) ** 2 + (py[i] - P[q][1] - uy * t) ** 2; if (g < b) { b = g; w = lerp(W[q], W[e], t); } } hw[i] = w; }
}
// et l'altitude, relevée à intervalles réguliers : une courbe lisse passe par tous les points. Rend la pente.
function hauteurs(Z, rev, el, n, ds) { const m = Z.length; for (let i = 0; i < n; i++) { const f = (rev ? (n - i) % n : i) / n * m, a = Math.floor(f), t = f - a, [p, q, r, s] = [-1, 0, 1, 2].map((k) => Z[(a + k + m) % m]); el[i] = q + 0.5 * t * (r - p + t * (2 * p - 5 * q + 4 * r - s + t * (3 * (q - r) + s - p))); } return Float32Array.from(el, (_, i) => (el[(i + 1) % n] - el[(i + n - 1) % n]) / (2 * ds)); }
// l'axe de la piste, avant tout le reste
export function forme(def, rev = false) {
  if (def.col) return formeCol(def, rev); if (def.rue) return shape(rev ? [def.raw[0], ...def.raw.slice(1).reverse()] : def.raw, def.hw, 0.5, def.hw + 2.4, 3); // dans une vraie ville, l'axe est déjà le bon
  const rally = def.cat === 'rallye' || def.cat === 'raid' || !!def.terre; let P = def.lacets ? tracer(def) : def.raw ? def.raw.map((p) => p.slice()) : def.enc ? decode(def.enc).map((p) => [p[0] * def.sc, p[1] * def.sc]) : wander(def.gen);
  if (rev) P = [P[0], ...P.slice(1).reverse()]; return shape(P, def.hw, def.gap || (def.style === 'ville' ? 3 : rally ? 7 : 5), def.hw + (def.style === 'ville' ? 1.6 : 2.6), def.enc ? 5 : 9);
}
export function buildBig(def, opts = {}) {
  const rev = !!opts.reverse, rally = def.cat === 'rallye' || def.cat === 'raid' || !!def.terre, R = rng(def.seed * 7919), J = opts.raccord || null;
  const baseHw = def.hw, S = opts.S || forme(def, rev), { n, ds } = S, len = n * ds;
  const F = () => new Float32Array(n), px = Float32Array.from(S.X), py = Float32Array.from(S.Y), tx = F(), ty = F(), k = F(), hw = F(), line = F(), lk = F(), col = !!def.col; const w = col ? (i) => (i < 0 ? 0 : i >= n ? n - 1 : i) : (i) => ((i % n) + n) % n; // un col n'est pas une boucle
  for (let i = 0; i < n; i++) { const a = w(i - 1), b = w(i + 1), dx = px[b] - px[a], dy = py[b] - py[a], l = Math.hypot(dx, dy); tx[i] = dx / l; ty[i] = dy / l; }
  for (let i = 0; i < n; i++) { const a = w(i - 2), b = w(i + 2); k[i] = wrapAngle(Math.atan2(ty[b], tx[b]) - Math.atan2(ty[a], tx[a])) / (4 * ds); }
  const soft = (A, it) => { for (; it > 0; it--) { let p = A[n - 1]; const z = A[0]; for (let i = 0; i < n; i++) { const c = A[i], q = i === n - 1 ? z : A[i + 1]; A[i] = (p + 2 * c + q) / 4; p = c; } } return A; };
  const per = Math.max(4, Math.round(len / 60)); for (let i = 0; i < n; i++) { const st = Math.min(i, n - i) * ds; hw[i] = baseHw + (vnoise((i / n) * per, 3.3, def.seed, per) - 0.5) * (rally ? 1.8 : 0.7) + (def.enc ? 0.5 : 0.3) * (1 - smooth(60, 130, st)); }
  if (def.rue) largeurs(def, rev, px, py, hw, ds);
  if (def.style === 'desert') for (let i = 0; i < n; i++) hw[i] += 3 * vnoise((i / n) * per * 0.5, 9.1, def.seed + 3, Math.max(2, per >> 1));
  if (J) evaser(hw, n, ds, J); if (opts.pose) caler({ px, py, tx, ty, n }, opts.pose);

  // trajectoire idéale : élastique tendu dans la largeur de la route
  { const m = 1.7, X = new Float64Array(n), Y = new Float64Array(n), off = new Float64Array(n), up = (i) => { X[i] = px[i] - ty[i] * off[i]; Y[i] = py[i] + tx[i] * off[i]; }; for (let i = 0; i < n; i++) up(i); for (let st = 16; st >= 1; st >>= 1) for (let it = 0; it < 90; it++) for (let i = 0; i < n; i++) { const a = w(i - st), b = w(i + st), o = ((X[a] + X[b]) / 2 - px[i]) * -ty[i] + ((Y[a] + Y[b]) / 2 - py[i]) * tx[i], lim = hw[i] - m; off[i] = clamp(lerp(off[i], o, 0.6), -lim, lim); up(i); } for (let i = 0; i < n; i++) line[i] = off[i]; }
  { const X = (i) => px[i] - ty[i] * line[i], Y = (i) => py[i] + tx[i] * line[i]; for (let i = 0; i < n; i++) { const a = w(i - 4), b = w(i + 4), ax = X(i) - X(a), ay = Y(i) - Y(a), bx = X(b) - X(i), by = Y(b) - Y(i); lk[i] = Math.abs(wrapAngle(Math.atan2(by, bx) - Math.atan2(ay, ax))) / ((Math.hypot(ax, ay) + Math.hypot(bx, by)) / 2); } }

  // --- abords : indice 0 = gauche (décalage négatif), 1 = droite
  const wall = [F(), F()], run = [F(), F()], kerb = [F(), F()], cn = [F(), F()], near = hash(px, py, n, 24);
  const reach = 40; for (const s of [0, 1]) { // ampleur du virage vue de l'extérieur, étalée vers la sortie
    const g = s ? -1 : 1; for (let i = 0; i < n; i++) { const c = clamp01((k[i] * g - 0.006) / 0.03); if (!c) continue; for (let q = -6; q <= reach / ds; q++) { const j = w(i + q), v = c * (q < 0 ? 1 + q / 7 : 1 - (q * ds) / reach); if (v > cn[s][j]) cn[s][j] = v; } }
    for (let i = 0; i < n; i++) { let v = 0; for (let q = -5; q <= 5; q++) v = Math.max(v, k[w(i + q)] * (s ? 1 : -1)); kerb[s][i] = rally || col || def.style === 'oval' ? 0 : clamp01((v - 0.012) * 90) || clamp01((cn[s][i] - 0.35) * 5) * (def.style === 'ville' ? 0 : 1); }
  }
  const W = def.bords || (def.rue ? [0.95, 0.15] : { ville: [1.5, 1.4], mixte: [3.4, 6], perm: [6, 12], oval: [2, 0], route: [2.6, 2.4], rally: [3, 3], desert: [26, 6], col: [1.5, 1.5] }[def.style] || [5, 8]), cross = S.cross;
  const cdi = (i, j) => { const d = Math.abs(i - j); return col ? d : Math.min(d, n - d); };
  for (const s of [0, 1]) { const g = s ? 1 : -1;
    for (let i = 0; i < n; i++) {
      let want = W[0] + W[1] * cn[s][i] + (vnoise((i / n) * per * 2, 7.7 + s * 5, def.seed + 1, per * 2) - 0.3) * W[0] * 0.5; if (def.style === 'oval' && s === (k[Math.round(n * 0.2)] > 0 ? 1 : 0)) want = 14;
      const inner = k[i] * g; if (inner > 0.004) want = Math.min(want, (1 / inner) * 0.86 - hw[i]);
      let o = 0.9; for (; o < want; o += 0.7) { const q = hw[i] + o, x = px[i] - ty[i] * g * q, y = py[i] + tx[i] * g * q; let ok = true; near(x, y, (j) => { if (!ok || cdi(i, j) * ds < 26) return; if (Math.hypot(px[j] - x, py[j] - y) - hw[j] < o + 0.5) ok = false; }); if (!ok) break; }
      wall[s][i] = Math.max(0.7, Math.min(o, Math.max(want, 0.7)));
    }
    const m = wall[s].slice(); for (let i = 0; i < n; i++) { let v = m[i]; for (let q = -2; q <= 2; q++) v = Math.min(v, m[w(i + q)]); wall[s][i] = v; } soft(wall[s], 5); for (let i = 0; i < n; i++) wall[s][i] += hw[i];
  }

  // --- voie des stands, du côté le plus dégagé de la ligne droite
  let pit = null; if (!rally && !J && !col && !def.rue) { // pas de stands au milieu d'une ville
    const room = [0, 1].map((s) => { let m = 1e9; for (let i = -Math.round(90 / ds); i <= Math.round(70 / ds); i++) { const j = w(i), g = s ? 1 : -1; let o = 1; for (; o < 13; o += 0.7) { const q = hw[j] + o, x = px[j] - ty[j] * g * q, y = py[j] + tx[j] * g * q; let ok = true; near(x, y, (z) => { if (!ok || cdi(j, z) * ds < 26) return; if (Math.hypot(px[z] - x, py[z] - y) - hw[z] < 1.6) ok = false; }); if (!ok) break; } const inn = k[j] * g; if (inn > 0.004) o = Math.min(o, (1 / inn) * 0.9 - hw[j]); m = Math.min(m, o); } return m; });
    const right = room[1] >= Math.min(9, room[0]), s = right ? 1 : 0, m = Math.max(5.6, Math.min(11.5, room[s])), a = 100, b = 80, lane = Math.min(5.4, m - 2.2);
    pit = { side: s, g: s ? 1 : -1, a, b, lane, room: m, box: -22 }; for (let i = -Math.ceil(a / ds); i <= Math.ceil(b / ds); i++) { const j = w(i), q = i * ds, f = smooth(-a, -a + 26, q) * (1 - smooth(b - 26, b, q)); wall[s][j] = Math.max(wall[s][j], hw[j] + lerp(1.4, m, f)); }
  }
  if (J) for (const s of [0, 1]) for (let i = 0; i < n; i++) wall[s][i] = lerp(wall[s][i], hw[i] + 2, J.serre[i]); // au raccord, les barrières des deux circuits se touchent
  for (const s of [0, 1]) for (let i = 0; i < n; i++) run[s][i] = def.run === 'bitume' || def.run === 'raies' ? clamp01((cn[s][i] - 0.12) * 5) : def.run === 'gravier' ? clamp01((cn[s][i] - 0.22) * 4) : 0;

  // relief : pont au-dessus du croisement
  const el = F(); if (cross) { const c = cross[1]; for (let q = -46; q <= 46; q++) { const j = w(c + q); el[j] = 3.6 * (1 - smooth(9, 46, Math.abs(q))); } } const pente = def.alt ? hauteurs(def.alt, rev, el, n, ds) : null;

  // tunnels : fractions du tour, dans le sens d'origine
  const trous = (def.tunnels || []).map((t) => (rev ? [1 - t[1], 1 - t[0]] : t)).map(([a, b]) => { const i = Math.round(a * n), j = Math.round(b * n); return { a: i, b: j, m: j - i, len: (j - i) * ds }; }).filter((t) => t.m > 4 && t.a > 0 && t.b < n); let abri = null;
  if (trous.length) { abri = new Float32Array(n); for (const t of trous) for (let q = t.a; q <= t.b; q++) abri[q] = 1; }

  // revêtement de chaque portion
  const base = { terre: SURF.TRACK, sable: SURF.SAND, neige: SURF.SNOW, glace: SURF.ICEROAD, boue: SURF.MUD, bitume: SURF.ROAD }[def.surf || 'bitume'], rs = new Uint8Array(n).fill(base);
  if (def.mix) for (const [name, share, sc] of def.mix) { const v = { terre: SURF.TRACK, sable: SURF.SAND, neige: SURF.SNOW, glace: SURF.ICEROAD, boue: SURF.MUD, bitume: SURF.ROAD }[name], m = Math.max(3, Math.round(len / sc)), sd = def.seed + name.length * 13; for (let i = 0; i < n; i++) if (vnoise((i / n) * m, 2.2, sd, m) > 1 - share && Math.min(i, n - i) * ds > 40) rs[i] = v; }
  const side = { herbe: SURF.GRASS, gravier: SURF.GRASS, bitume: SURF.GRASS, raies: SURF.GRASS, sable: SURF.DUNE, neige: SURF.DEEP, terre: SURF.GRASS, boue: SURF.GRASS }[def.run] ?? SURF.GRASS, trap = def.run === 'gravier' ? SURF.GRAVEL : SURF.RUNOFF;

  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < n; i++) { x0 = Math.min(x0, px[i]); x1 = Math.max(x1, px[i]); y0 = Math.min(y0, py[i]); y1 = Math.max(y1, py[i]); } x0 -= 80; y0 -= 80; x1 += 80; y1 += 80;
  const T = { def, big: true, rally, n, ds, len, px, py, tx, ty, k, hw, line, lk, cuts: [], reverse: rev, x0, y0, x1, y1, seed: def.seed, wall, run, kerb, cn, pit, el, cross, rs, ramps: [], pickups: [], near };
  if (def.lacets) { relief(T); enHaut(T, { terre: SURF.TRACK, sable: SURF.SAND, neige: SURF.SNOW, glace: SURF.ICEROAD, boue: SURF.MUD, bitume: SURF.ROAD }); }
  if (abri) { T.abri = abri; T.ouv = { tunnels: trous, noeuds: [], ponts: [], niveaux: [], haut: new Uint8Array(n), abri }; T.occupe = (i) => trous.some((t) => i > t.a - 14 / ds && i < t.b + 14 / ds); }
  T.nearestIdx = (x, y) => { let best = 1e18, bi = 0; for (let i = 0; i < n; i += 4) { const d = (x - px[i]) ** 2 + (y - py[i]) ** 2; if (d < best) { best = d; bi = i; } } const c = bi; for (let q = -4; q <= 4; q++) { const i = w(c + q), d = (x - px[i]) ** 2 + (y - py[i]) ** 2; if (d < best) { best = d; bi = i; } } return bi; };
  T.track = (idx, x, y) => { let best = 1e18, bi = idx; for (let o = -12; o <= 12; o++) { const i = w(idx + o), d = (x - px[i]) ** 2 + (y - py[i]) ** 2; if (d < best) { best = d; bi = i; } } return best > 70 * 70 ? T.nearestIdx(x, y) : bi; };
  T.offsetAt = (i, x, y) => (x - px[i]) * -ty[i] + (y - py[i]) * tx[i];
  T.at = (s, off = 0) => { let f = col ? clamp(s / ds, 0, n - 1.001) : (((s / ds) % n) + n) % n; const i = Math.floor(f) % n, j = w(i + 1); f -= Math.floor(f); const X = lerp(px[i], px[j], f), Y = lerp(py[i], py[j], f); let ux = lerp(tx[i], tx[j], f), uy = lerp(ty[i], ty[j], f); const l = Math.hypot(ux, uy); ux /= l; uy /= l; return { x: X - uy * off, y: Y + ux * off, a: Math.atan2(uy, ux), i }; };
  if (pente) { T.denivele = true; T.pente = pente; T.grav = 15; T.envol = 24; } if (!T.mont) T.elAt = (i, x, y) => { if (!cross && !pente) return 0; const u = ((x - px[i]) * tx[i] + (y - py[i]) * ty[i]) / ds, j = w(i + (u < 0 ? -1 : 1)); return lerp(el[i], el[j], clamp01(Math.abs(u))); };
  // pénétration dans la barrière la plus proche ; `out` reçoit la normale vers l'extérieur
  T.hit = (i, x, y, r, out) => { i = T.track(i, x, y); const o = T.offsetAt(i, x, y), s = o > 0 ? 1 : 0, g = s ? 1 : -1, u = clamp(((x - px[i]) * tx[i] + (y - py[i]) * ty[i]) / ds, -1, 1), j = w(i + (u < 0 ? -1 : 1)), wl = lerp(wall[s][i], wall[s][j], Math.abs(u)); out.x = -ty[i] * g; out.y = tx[i] * g; out.s = s; out.i = i; return Math.abs(o) + r - wl; };
  T.surfaceAt = (x, y, i = T.nearestIdx(x, y)) => { const o = T.offsetAt(i, x, y), a = Math.abs(o), s = o > 0 ? 1 : 0, e = a - hw[i]; if (e < 0.15) return T.iceAt && T.iceAt(x, y) ? SURF.ICE : rs[i]; if (pit && s === pit.side) { const q = i * ds > len / 2 ? i * ds - len : i * ds; if (q > -pit.a && q < pit.b) return SURF.RUNOFF; } if (e < 1.1 && kerb[s][i] > 0.4) return SURF.KERB; if (def.style === 'ville') return SURF.RUNOFF; return run[s][i] > 0.5 ? trap : side; };
  // recherche locale par cases : -1 si la piste est à plus d'une cinquantaine de mètres
  T.close = (x, y, r = 2) => { let best = 1e18, bi = -1; near(x, y, (i) => { const d = (x - px[i]) ** 2 + (y - py[i]) ** 2; if (d < best) { best = d; bi = i; } }, 1); if (bi < 0 && r > 1) near(x, y, (i) => { const d = (x - px[i]) ** 2 + (y - py[i]) ** 2; if (d < best) { best = d; bi = i; } }, r); return bi; };
  T.wallAt = (x, y) => { const i = T.close(x, y); if (i < 0) return 60; const o = T.offsetAt(i, x, y); return Math.max(Math.abs(o), Math.hypot(x - px[i], y - py[i]) * 0.98) - wall[o > 0 ? 1 : 0][i]; };
  T.roadAt = (x, y) => { const i = T.close(x, y); return i < 0 ? 60 : Math.abs(T.offsetAt(i, x, y)) - hw[i]; };
  T.dirtAt = () => 1e3; T.wallNormal = (x, y, out) => { T.hit(T.nearestIdx(x, y), x, y, 0, out); return out; };
  T.grid = (slot) => T.at(-8 - slot * 6.6, (slot % 2 ? 1 : -1) * Math.min(3, hw[0] * 0.5));
  if (col) poserCol(T, S.croix); if (T.mont) T.tempsRoute = (st, skill) => tempsLigne(T, st, skill); if (def.part) T.borner(def.part);
  if (def.sauts) { const [a, b] = def.coupe || [0, 1]; for (const q of def.sauts) { const f = (q - a) / (b - a); if (f <= 0.01 || f >= 0.99) continue; const s = (rev ? 1 - f : f) * len, p = T.at(s, 0); T.ramps.push({ s, x: p.x, y: p.y, a: p.a, w: hw[p.i] * 2 - 0.4, l: 7, h: 1.05, bump: true }); } }
  if (def.jumps) for (let i = 0; i < def.jumps; i++) { let s = ((i + 0.35 + R() * 0.4) / def.jumps) * len; for (let t = 0; t < 60 && Math.abs(k[w(Math.round(s / ds))]) + Math.abs(k[w(Math.round(s / ds) + 14)]) > 0.012; t++) s += 5; const p = T.at(s, 0); if (s > 60 && s < len - 60) T.ramps.push({ s, x: p.x, y: p.y, a: p.a, w: hw[p.i] * 2 - 0.4, l: 7, h: 1.05, bump: true }); }
  if (def.gen?.puddles) { T.iceSpots = []; for (let i = 0; i < def.gen.puddles; i++) { const p = T.at(((i + R()) / def.gen.puddles) * len, R.range(-0.7, 0.7) * baseHw); T.iceSpots.push({ x: p.x, y: p.y, r: R.range(1.8, 3.2), a: p.a, i: p.i }); } T.iceAt = (x, y) => T.iceSpots.some((q) => (x - q.x) ** 2 + (y - q.y) ** 2 < q.r * q.r * 0.8); }
  // annonces de virage : [abscisse, sens, sévérité 1 (serré) à 5 (rapide)]
  T.notes = []; { let i = 0; while (i < n) { const c = lk[i]; if (c > 0.011) { let j = i, m = 0, a = 0; while (j < n && lk[j] > 0.007) { m = Math.max(m, lk[j]); a += k[j] * ds; j++; } if (Math.abs(a) > 0.22) T.notes.push({ s: i * ds, e: j * ds, d: Math.sign(a), k: m, sev: m > 0.075 ? 1 : m > 0.045 ? 2 : m > 0.028 ? 3 : m > 0.018 ? 4 : 5 }); i = j + 1; } else i++; } }
  return T;
}
