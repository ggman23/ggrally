// La course sur papier quadrillé : une feuille, un circuit, et un élan que l'on change d'un carreau à la fois.
// Tout est calculé ici, rien ne touche à l'écran : la feuille, ce qui est permis, les robots, et le tracé parfait.
import { rng } from './util.js';
import { placeById } from './data/places.js';
import { decode } from './bigtrack.js';
import { ficheP, TOURS_P, ROBOTS_P } from './data/papier.js';

// trois formats de feuille : un circuit trop tortillé pour la petite passe sur la suivante
export const PAGES = [{ n: 'A4', W: 78, H: 46, bord: 2.4 }, { n: 'A3', W: 108, H: 64, bord: 2.4 }, { n: 'A2', W: 136, H: 80, bord: 2.4 }], VM = 9, COTE = 2 * VM + 1, K = COTE * COTE, FIN = 4; // FIN : points par carreau pour dire où passe le bord
const code = (vx, vy) => (vy + VM) * COTE + vx + VM, LOIN = 65535;
export const ACCEL = [-1, 0, 1].flatMap((ay) => [-1, 0, 1].map((ax) => [ax, ay]));
// la ligne du milieu d'un de nos circuits, à n'importe quelle échelle ; rien si ce n'est pas une boucle à plat
export function ligneDe(id) {
  const d = placeById(id); if (!d || d.arena || d.lacets || d.col || d.mont || d.fourches || d.cumul) return null; if (d.big || d.raw || d.enc) return d.raw || (d.enc ? decode(d.enc) : null); const P = d.pts; if (!P) return null; const n = P.length, o = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const t = j / 8, a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n], e = P[(i + 2) % n], f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - e[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + e[k]) * t ** 3); o.push([f(0), f(1)]); } return o;
}
const tourner = (P, a) => { const c = Math.cos(a), s = Math.sin(a); return P.map(([x, y]) => [x * c - y * s, x * s + y * c]); }, boite = (P) => { let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (const [x, y] of P) { a = Math.min(a, x); b = Math.min(b, y); c = Math.max(c, x); d = Math.max(d, y); } return [a, b, c, d]; };
function regulier(P, pas) { const n = P.length, D = [0]; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; D.push(D[i] + Math.hypot(b[0] - a[0], b[1] - a[1])); } const L = D[n], m = Math.round(L / pas), o = []; let k = 0; for (let i = 0; i < m; i++) { const s = (i / m) * L; while (D[k + 1] < s) k++; const t = (s - D[k]) / (D[k + 1] - D[k] || 1), a = P[k], b = P[(k + 1) % n]; o.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } return { C: o, L }; }
// la demi-largeur la plus généreuse qui laisse un trait entre deux bouts de route voisins
function largeurOk(C, L) { const n = C.length, d = L / n; let m = 99; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) { const s = Math.min(j - i, n - j + i) * d; if (s < 11) continue; const q = Math.hypot(C[i][0] - C[j][0], C[i][1] - C[j][1]); if (q < m && s > q * 1.9) m = q; } return (m - 0.9) / 2; }
export const LMIN = 1.75, LMAX = 3.1;
// la feuille : le circuit tourné et agrandi au mieux, son bord, sa ligne de départ. `null` s'il ne tient pas
export function feuille(id, o = {}) { const P0 = ligneDe(id); if (!P0) return null; for (const p of PAGES) { const F = surPage(id, P0, p, o); if (F) return F; } return null; }
function surPage(id, P0, page, o) {
  const { W, H, bord } = page; let best = null; for (let k = 0; k < 12; k++) { const a = (k * Math.PI) / 12, B = boite(tourner(P0, a)), e = Math.min((W - 2 * (bord + LMAX)) / (B[2] - B[0]), (H - 2 * (bord + LMAX)) / (B[3] - B[1])); if (!best || e > best.e * 1.02) best = { a, e, B }; }
  const { a, e, B } = best, mx = W / 2 - ((B[0] + B[2]) / 2) * e, my = H / 2 - ((B[1] + B[3]) / 2) * e, P = tourner(P0, a).map(([x, y]) => [x * e + mx, y * e + my]); let { C, L } = regulier(P, 0.5); const hw = Math.min(LMAX, largeurOk(C, L)); if (hw < LMIN || L < 70) return null;
  // la ligne : l'endroit le plus droit, pas trop loin de la vraie
  const n = C.length, dir = (i, r) => { const p = C[(i - r + n) % n], q = C[(i + r) % n]; return Math.atan2(q[1] - p[1], q[0] - p[0]); }; let i0 = 0, bc = 1e9; for (let k = -Math.round(n * 0.14); k <= n * 0.14; k++) { const i = (k + n) % n; let c = Math.abs(k) * 0.0016; const z = dir(i, 2); for (let r = 2; r <= 16; r += 2) c += Math.abs(Math.atan2(Math.sin(dir(i + r + n, 2) - z), Math.cos(dir(i + r + n, 2) - z))) + 0.6 * Math.abs(Math.atan2(Math.sin(dir(i - r + n, 2) - z), Math.cos(dir(i - r + n, 2) - z))); if (c < bc) { bc = c; i0 = i; } }
  C = C.map((_, i) => C[(i + i0) % n]); const t = Math.atan2(C[2][1] - C[n - 2][1], C[2][0] - C[n - 2][0]), F = { id, nom: placeById(id).name, page: page.n, W, H, C, L, hw, ligne: { x: C[0][0], y: C[0][1], tx: Math.cos(t), ty: Math.sin(t) } };
  // le champ : à quelle distance du milieu, et à quel endroit du tour, tous les quarts de carreau
  const w = (F.fw = W * FIN + 1), h = H * FIN + 1, D = (F.D = new Float32Array(w * h).fill(99)), I = (F.I = new Uint16Array(w * h)), R = Math.ceil((hw + 1) * FIN); C.forEach(([x, y], i) => { const X = Math.round(x * FIN), Y = Math.round(y * FIN); for (let v = Math.max(0, Y - R); v <= Math.min(h - 1, Y + R); v++) for (let u = Math.max(0, X - R); u <= Math.min(w - 1, X + R); u++) { const q = Math.hypot(u / FIN - x, v / FIN - y), k = v * w + u; if (q < D[k]) { D[k] = q; I[k] = i; } } });
  F.num = new Int32Array((W + 1) * (H + 1)).fill(-1); F.N = []; for (let y = 1; y < H; y++) for (let x = 1; x < W; x++) if (dedans(F, x, y)) { F.num[y * (W + 1) + x] = F.N.length; F.N.push([x, y]); }
  F.encre = new Uint8Array(F.N.length); F.taches = []; if (o.encre) encrer(F, rng(o.seed || 1)); F.M = coups(F); F.S = []; return F;
}
export const dedans = (F, x, y) => F.D[Math.round(y * FIN) * F.fw + Math.round(x * FIN)] <= F.hw;
export const noeud = (F, x, y) => (x < 0 || y < 0 || x > F.W || y > F.H ? -1 : F.num[y * (F.W + 1) + x]);
// devant la ligne (positif) ou derrière, et de combien on s'en écarte
const cote = (F, x, y) => { const l = F.ligne; return [(x - l.x) * l.tx + (y - l.y) * l.ty, Math.abs(-(x - l.x) * l.ty + (y - l.y) * l.tx)]; };
// où un trait coupe la ligne : 0 à 1, négatif si c'est à l'envers, rien s'il ne la coupe pas
export function coupe(F, x, y, vx, vy) { const a = cote(F, x, y)[0], b = cote(F, x + vx, y + vy)[0]; if (a < 0 === b < 0) return null; const t = a / (a - b); return cote(F, x + vx * t, y + vy * t)[1] > F.hw + 0.4 ? null : b >= 0 ? Math.max(1e-3, t) : -1 - t; }
// jusqu'où va le trait avant de sortir : 1 s'il reste sur la piste
export function portee(F, x, y, vx, vy) { const n = Math.max(1, Math.ceil(Math.hypot(vx, vy) * FIN)); for (let i = 1; i <= n; i++) { const X = x + (vx * i) / n, Y = y + (vy * i) / n; if (X < 0 || Y < 0 || X > F.W || Y > F.H || !dedans(F, X, Y)) return (i - 1) / n; } return 1; }
// 0 : mur, 1 : permis, 2 : passe la ligne, 3 : passe la ligne puis sort
export function genreCoup(F, x, y, vx, vy) { const p = portee(F, x, y, vx, vy), c = coupe(F, x, y, vx, vy); if (c !== null && c < 0) return 0; if (c === null) return p === 1 && noeud(F, x + vx, y + vy) >= 0 ? 1 : 0; return p >= 1 ? 2 : p >= c ? 3 : 0; }
function coups(F) { const M = new Uint8Array(F.N.length * K); F.N.forEach(([x, y], i) => { for (let vy = -VM; vy <= VM; vy++) for (let vx = -VM; vx <= VM; vx++) M[i * K + code(vx, vy)] = genreCoup(F, x, y, vx, vy); }); return M; }
// des taches d'encre : qui s'arrête dessus garde le même élan au coup suivant
function encrer(F, R) { const n = F.C.length, k = Math.round(F.L / 24); for (let q = 0; q < k; q++) { const i = Math.round(((q + 0.5 + R.range(-0.28, 0.28)) / k) * n) % n; if (i < 26 || i > n - 20) continue; const [x, y] = F.C[i], a = R.range(0, 6.28), e = R.range(0, F.hw - 0.9), r = R.range(0.85, 1.35), t = { x: x + Math.cos(a) * e, y: y + Math.sin(a) * e, r, s: R.int(1, 999) }; F.taches.push(t); F.N.forEach(([u, v], j) => { if (Math.hypot(u - t.x, v - t.y) <= r) F.encre[j] = 1; }); } }
// combien de coups il faut encore, au mieux, depuis chaque endroit et pour chaque élan : on remonte depuis l'arrivée
export function resoudre(F, tours = 1) {
  while (F.S.length < tours) {
    const av = F.S.at(-1), S = new Uint16Array(F.N.length * K).fill(LOIN), B = [], mettre = (d, m) => (B[d] ||= []).push(m), { M, N } = F;
    for (let i = 0; i < N.length; i++) for (let c = 0; c < K; c++) { const g = M[i * K + c]; if (g < 2) continue; if (!av) { mettre(1, i * K + c); continue; } if (g === 3) continue; const j = noeud(F, N[i][0] + (c % COTE) - VM, N[i][1] + Math.floor(c / COTE) - VM), d = j < 0 ? LOIN : av[j * K + c]; if (d < LOIN) mettre(1 + d, i * K + c); }
    for (let d = 1; d < B.length; d++) for (const m of B[d] || []) {
      const i = Math.floor(m / K), c = m % K, wx = (c % COTE) - VM, wy = Math.floor(c / COTE) - VM, [x, y] = N[i], e = F.encre[i];
      for (let ay = e ? 0 : -1; ay <= (e ? 0 : 1); ay++) for (let ax = e ? 0 : -1; ax <= (e ? 0 : 1); ax++) { const vx = wx - ax, vy = wy - ay; if (vx < -VM || vx > VM || vy < -VM || vy > VM) continue; const s = i * K + code(vx, vy); if (S[s] <= d) continue; S[s] = d; const j = noeud(F, x - vx, y - vy); if (j >= 0 && M[j * K + code(vx, vy)] === 1 && (vx || vy)) mettre(d + 1, j * K + code(vx, vy)); }
    } F.S.push(S);
  } return F.S[tours - 1];
}
export const reste = (F, x, y, vx, vy, tours) => { const i = noeud(F, x, y); return i < 0 || Math.abs(vx) > VM || Math.abs(vy) > VM ? Infinity : ((d) => (d === LOIN ? Infinity : d))(resoudre(F, tours)[i * K + code(vx, vy)]); };
// les places de départ : juste derrière le trait, de la meilleure à la moins bonne
export function depart(F, n, tours) { const L = F.N.map(([x, y]) => [x, y, ...cote(F, x, y)]).filter(([x, y, s, l]) => s >= 0 && s < 7 && l < F.hw + 0.5 && portee(F, x, y, F.ligne.x - x, F.ligne.y - y) > 0.4).sort((a, b) => Math.floor(a[2]) - Math.floor(b[2]) || a[3] - b[3]).slice(0, Math.max(n, 3)); return L.map(([x, y]) => [x, y, reste(F, x, y, 0, 0, tours)]).sort((a, b) => a[2] - b[2]).slice(0, n); }
export const parfait = (F, tours) => depart(F, 1, tours)[0][2];
export const medPapier = (p) => [Math.ceil(p * 1.04), Math.ceil(p * 1.12), Math.ceil(p * 1.26)];

export const FORCES_Q = ['Distrait', 'Appliqué', 'Premier de la classe'];
export class Papier {
  // J : [{ name, tint, bot }] ; l'ordre de la grille est tiré au sort, et c'est aussi l'ordre des tours
  constructor(F, { J, tours = 1, lvl = 1, seed = 1 }) {
    this.F = F; this.tours = tours; this.lvl = lvl; this.R = rng(seed * 7 + 3); this.manche = 1; this.qui = 0; this.fin = false; const G = depart(F, J.length, tours), O = J.length > 1 ? this.R.shuffle(J.map((_, i) => i)) : [0];
    this.J = O.map((k, i) => ({ i: k, name: J[k].name, tint: J[k].tint, bot: !!J[k].bot, x: G[i][0], y: G[i][1], vx: 0, vy: 0, tours: 0, passe: 0, fini: null, sorties: 0, vmax: 0, P: [[G[i][0], G[i][1], 0]] }));
  }
  get j() { return this.J[this.qui]; }
  pris(x, y, sauf) { return this.J.some((q) => q !== sauf && q.fini === null && q.x === x && q.y === y); }
  choix(j = this.j) {
    const { F } = this, e = F.encre[noeud(F, j.x, j.y)], reste1 = this.tours - j.tours; return ACCEL.map(([ax, ay]) => { const vx = j.vx + ax, vy = j.vy + ay, x = j.x + vx, y = j.y + vy, hors = e && (ax || ay) || Math.abs(vx) > VM || Math.abs(vy) > VM, g = hors ? 0 : genreCoup(F, j.x, j.y, vx, vy), der = reste1 === 1; let t = hors ? 'non' : g === 1 ? 'ok' : g === 2 || g === 3 && der ? 'fin' : 'mur'; if (t === 'fin' && !der) t = 'ok'; if (t === 'ok' && (vx || vy) && this.pris(x, y, j)) t = 'pris';
      const n = t === 'fin' ? 1 : t === 'ok' ? 1 + reste(F, x, y, vx, vy, g === 2 ? reste1 - 1 : reste1) : Infinity; return { ax, ay, vx, vy, x, y, t, n, perdu: t === 'ok' && n === Infinity }; });
  }
  // trace le coup. Renvoie ce qui s'est passé : 'ok', 'fin', 'sortie' ou 'tour'
  jouer(c) {
    const { F } = this, j = this.j; if (this.fin || c.t === 'non') return null; const f = coupe(F, j.x, j.y, c.vx, c.vy); let r = 'ok'; j.vmax = Math.max(j.vmax, Math.hypot(c.vx, c.vy));
    if (c.t === 'fin') { j.fini = this.manche - 1 + f; j.tours++; j.x = c.x; j.y = c.y; j.P.push([c.x, c.y, 2]); r = 'fin'; }
    else if (c.t === 'ok') { j.x = c.x; j.y = c.y; j.vx = c.vx; j.vy = c.vy; j.P.push([c.x, c.y, 0]); if (f !== null && f > 0) { j.tours++; r = 'tour'; } }
    else { const p = portee(F, j.x, j.y, c.vx, c.vy), franchi = f !== null && f > 0 && f <= p; if (franchi) j.tours++; const ex = j.x + c.vx * p, ey = j.y + c.vy * p, [s0] = cote(F, ex, ey), pres = Math.abs(s0) < 9, L = F.N.filter(([x, y]) => Math.hypot(x - ex, y - ey) < 5 && !this.pris(x, y, j) && (!pres || cote(F, x, y)[1] > F.hw + 1 || (cote(F, x, y)[0] >= 0) === (franchi || cote(F, j.x, j.y)[0] >= 0))).sort((a, b) => Math.hypot(a[0] - ex, a[1] - ey) - Math.hypot(b[0] - ex, b[1] - ey)), [x, y] = L[0] || [j.x, j.y]; j.passe = Math.hypot(c.vx, c.vy) >= 6 ? 2 : 1; j.sorties++; j.P.push([ex, ey, 1], [x, y, 0]); j.x = x; j.y = y; j.vx = j.vy = 0; r = 'sortie'; }
    this.suivant(); return r;
  }
  // au suivant ; ceux qui sont dans le décor passent leur tour
  suivant() {
    for (let g = 0; g < 9999; g++) { if (this.J.every((q) => q.fini !== null)) { this.fin = true; return; } this.qui++; if (this.qui >= this.J.length) { this.qui = 0; this.manche++; } const j = this.j; if (j.fini !== null) continue; if (j.passe > 0) { j.passe--; (this.sautes ||= []).push(j.name); continue; } if (this.manche > 400) { this.fin = true; return; } return; }
  }
  // le robot compte juste, mais ne choisit pas toujours ce qu'il y a de mieux
  robot() { const L = this.choix().filter((c) => c.t !== 'non'), V = L.filter((c) => c.n < Infinity); if (!V.length) return L.find((c) => c.t === 'ok') || L.find((c) => c.t === 'mur') || L[0]; const m = Math.min(...V.map((c) => c.n)), T = [1.05, 0.55, 0.16][this.lvl], W = V.map((c) => Math.exp((m - c.n) / T)), s = W.reduce((a, b) => a + b, 0); let r = this.R() * s; for (let i = 0; i < V.length; i++) if ((r -= W[i]) <= 0) return V[i]; return V[0]; }
  // où l'on en est du tour, en carreaux depuis le départ : pour dire qui mène
  avance(j) { const { F } = this, i = F.I[Math.round(j.y * FIN) * F.fw + Math.round(j.x * FIN)]; return j.tours * F.L + (i / F.C.length) * F.L; }
  classement() { const v = (j) => (j.fini !== null ? 1e6 - j.fini : this.avance(j)); return this.J.slice().sort((a, b) => v(b) - v(a)); }
  // de quoi reprendre plus tard
  garder() { return { qui: this.qui, manche: this.manche, J: this.J.map((j) => ({ ...j, P: j.P.map((p) => p.map((v) => Math.round(v * 100) / 100)) })) }; }
  reprendre(s) { this.qui = s.qui; this.manche = s.manche; this.J = s.J; return this; }
}
export const coupsDe = (j) => (j.fini === null ? null : Math.ceil(j.fini));

// --- réglages, partie, bilan, carnet
const RIVAUX = [['Ana', '#c21f6e'], ['Milo', '#1f5fb8'], ['Zoé', '#1d8f55'], ['Basile', '#6a3fb0'], ['Inès', '#c9760f'], ['Gus', '#3a3d44'], ['Léa', '#0f8f93']], un = (v, L, d) => (L.includes(v) ? v : d);
export const MAX_Q = 16;
export function cleanPapier(s) { s = s && typeof s === 'object' ? s : {}; const lieu = ficheP(s.lieu) || perso(s.lieu) ? s.lieu : 'port'; return { lieu, joueurs: Math.min(MAX_Q, Math.max(1, Math.round(+s.joueurs) || 1)), robots: un(s.robots, ROBOTS_P, 2), lvl: un(s.lvl, [0, 1, 2], 1), tours: un(s.tours, TOURS_P, 1), encre: !!s.encre, conseils: s.conseils !== false }; }
const perso = (id) => typeof id === 'string' && placeById(id)?.cat === 'perso';
// la partie : les humains d'abord, à leur couleur, puis les robots avec une couleur que personne n'a
export function partie(s, noms, teintes, seed) { const J = noms.map((name, i) => ({ name, tint: teintes[i % 16] })), loin = (t) => Math.min(...J.map((j) => [1, 3, 5].reduce((s, k) => s + Math.abs(parseInt(t.slice(k, k + 2), 16) - parseInt(j.tint.slice(k, k + 2), 16)), 0))), L = RIVAUX.slice().sort((a, b) => loin(b[1]) - loin(a[1])); for (let i = 0; i < Math.min(s.robots, MAX_Q - J.length); i++) J.push({ name: J.some((j) => j.name === L[i][0]) ? `${L[i][0]} bis` : L[i][0], tint: L[i][1], bot: true }); return new Papier(feuille(s.lieu, { encre: s.encre, seed }), { J, tours: s.tours, lvl: s.lvl, seed }); }
export const cleP = (s) => `q/${s.lieu}/${s.tours}${s.encre ? 'e' : ''}`;
export const PRIMES_P = [1500, 900, 500];
// seul sur la feuille : une médaille et un record. Contre des robots : une place et une prime. Entre amis : rien à gagner, que l'honneur
export function bilanPapier(pro, s, g) {
  const T = g.classement(), H = g.J.filter((j) => !j.bot), o = { T, solo: g.J.length === 1, amis: H.length > 1, pf: parfait(g.F, s.tours) }, c = ((pro.papier ||= {}).c ||= { n: 0, v: 0 }); c.n++; if (o.amis) return o; const moi = H[0], v = coupsDe(moi); o.pos = T.indexOf(moi) + 1; if (v === null) return o;
  const k = cleP(s), old = pro.papier[k]; o.old = old; o.v = v; o.rec = old !== undefined && v < old; if (old === undefined || v < old) pro.papier[k] = v;
  if (o.solo) { o.med = medPapier(o.pf); o.m = o.med.findIndex((q) => v <= q); const m0 = old === undefined ? -1 : o.med.findIndex((q) => old <= q); if (o.m >= 0 && (m0 < 0 || o.m < m0)) o.prime = PRIMES_P[o.m] - (m0 >= 0 ? PRIMES_P[m0] : 0); } else { if (o.pos === 1) c.v++; o.prime = Math.round(((o.pos === 1 ? 1200 : o.pos === 2 ? 600 : 250) * (0.7 + 0.3 * s.lvl) * (0.7 + 0.1 * g.J.length)) / 50) * 50; }
  if (o.prime) pro.cash += o.prime; return o;
}
export function cleanCarnetP(o) { const r = {}; if (!o || typeof o !== 'object' || Array.isArray(o)) return r; for (const [k, v] of Object.entries(o).slice(0, 900)) { if (k === 'c') { const n = (x) => Math.min(1e6, Math.max(0, Math.round(+x || 0))); r.c = { n: n(v?.n), v: n(v?.v) }; } else if (/^q\/[\w~-]+\/[123]e?$/.test(k) && Number.isInteger(v) && v > 3 && v < 999) r[k] = v; } return r; }
export const joindreP = (a = {}, b = {}) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = k === 'c' ? { n: Math.max(v.n, a.c?.n || 0), v: Math.max(v.v, a.c?.v || 0) } : Math.min(v, o[k] ?? 1e9); return o; };
// une partie laissée en plan, relue avec méfiance
export function relireP(d, teintes) { try { const s = cleanPapier(d.s); if (s.lieu !== d.s.lieu || !Array.isArray(d.g.J) || !d.g.J.length || d.g.J.length > MAX_Q) return null; const F = feuille(s.lieu, { encre: s.encre, seed: d.seed }); if (!F) return null; const g = new Papier(F, { J: d.g.J.map((j) => ({ name: String(j.name).slice(0, 14), tint: /^#[0-9a-f]{6}$/i.test(j.tint) ? j.tint : teintes[0], bot: !!j.bot })), tours: s.tours, lvl: s.lvl, seed: d.seed }); for (const j of d.g.J) if (![j.x, j.y, j.vx, j.vy, j.tours, j.passe].every(Number.isInteger) || !(j.fini === null || Number.isFinite(j.fini)) || j.fini === null && (!(noeud(F, j.x, j.y) >= 0) || j.tours < 0 || j.tours >= s.tours) || Math.abs(j.vx) > VM || Math.abs(j.vy) > VM || !Array.isArray(j.P)) return null; const J = d.g.J.map((j) => ({ ...j, name: String(j.name).slice(0, 14), tint: /^#[0-9a-f]{6}$/i.test(j.tint) ? j.tint : teintes[0], P: j.P.filter((p) => Array.isArray(p) && p.every(Number.isFinite)) })); g.reprendre({ qui: Math.min(J.length - 1, Math.max(0, d.g.qui | 0)), manche: Math.max(1, d.g.manche | 0), J }); return J[g.qui].fini === null ? { s, g, seed: d.seed } : null; } catch { return null; } }
