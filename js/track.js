// Géométrie pure d'un circuit : courbe, largeur, trajectoire idéale, champ de
// distance (murs + surface). Aucune dépendance au rendu : utilisable sous Node.
import { clamp, lerp, rng, vnoise, wrapAngle, smooth } from './util.js';
import { ouvrages, fondre, PARAPET } from './ouvrages.js';
import { poserFourches } from './fourches.js';
import { poserSols } from './rallycross.js';
import { caler, evaser } from './raccord.js';

const DS = 2;            // pas d'échantillonnage de la route
const CELL = 1;          // maille du champ de distance
const MARGIN = 74;       // décor autour du tracé
export const SURF = { ROAD: 0, SHOULDER: 1, DIRT: 2, ICE: 3, GRASS: 4, GRAVEL: 5, RUNOFF: 6, KERB: 7, TRACK: 8, SAND: 9, SNOW: 10, ICEROAD: 11, MUD: 12, DUNE: 13, DEEP: 14 };

// --- arènes : une enceinte fermée, des obstacles, aucune ligne à suivre
export function arenaSd(a, x, y) { if (a.shape === 'carre') { const c = a.c ?? 16, qx = Math.abs(x) - a.w + c, qy = Math.abs(y) - a.h + c; return Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0) - c; } const k = Math.hypot(x / a.w, y / a.h); return k < 1e-4 ? -Math.min(a.w, a.h) : (k * (k - 1)) / Math.hypot(x / (a.w * a.w), y / (a.h * a.h)); }
const obstSd = (q, x, y) => { if (q.r) return Math.hypot(x - q.x, y - q.y) - q.r; const dx = Math.abs(x - q.x) - q.w + 2, dy = Math.abs(y - q.y) - q.h + 2; return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - 2; };
export function edge(a, n = 72) { const o = []; for (let i = 0; i < n; i++) { const t = (i / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); let r = 5; while (arenaSd(a, c * r, s * r) < 0 && r < 300) r += 0.5; o.push([c * r, s * r]); } return o; }

function catmull(pts, seg, t) {
  const n = pts.length;
  const p0 = pts[(seg - 1 + n) % n], p1 = pts[seg], p2 = pts[(seg + 1) % n], p3 = pts[(seg + 2) % n];
  const t2 = t * t, t3 = t2 * t;
  const f = (a, b, c, d) => 0.5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t2 + (3 * b - a - 3 * c + d) * t3);
  return [f(p0[0], p1[0], p2[0], p3[0]), f(p0[1], p1[1], p2[1], p3[1])];
}

// axe de la piste : positions, tangentes, courbure et demi-largeur, à pas constant
export function axe(src, def) {
  const dense = [];
  for (let i = 0; i < src.length; i++) for (let j = 0; j < 40; j++) dense.push(catmull(src, i, j / 40));
  let len = 0; const cum = [0];
  for (let i = 0; i < dense.length; i++) {
    const a = dense[i], b = dense[(i + 1) % dense.length];
    len += Math.hypot(b[0] - a[0], b[1] - a[1]); cum.push(len);
  }
  const n = Math.round(len / DS), ds = len / n;
  const px = new Float32Array(n), py = new Float32Array(n), tx = new Float32Array(n), ty = new Float32Array(n);
  const k = new Float32Array(n), hw = new Float32Array(n);
  let di = 0;
  for (let i = 0; i < n; i++) {
    const s = i * ds;
    while (cum[di + 1] < s) di++;
    const f = (s - cum[di]) / (cum[di + 1] - cum[di]);
    const a = dense[di], b = dense[(di + 1) % dense.length];
    px[i] = lerp(a[0], b[0], f); py[i] = lerp(a[1], b[1], f);
  }
  for (let it = 0; it < 3; it++) { // léger lissage
    const qx = px.slice(), qy = py.slice();
    for (let i = 0; i < n; i++) {
      const a = (i + n - 1) % n, b = (i + 1) % n;
      px[i] = (qx[a] + 2 * qx[i] + qx[b]) / 4; py[i] = (qy[a] + 2 * qy[i] + qy[b]) / 4;
    }
  }
  for (let i = 0; i < n; i++) {
    const a = (i + n - 1) % n, b = (i + 1) % n;
    const dx = px[b] - px[a], dy = py[b] - py[a], l = Math.hypot(dx, dy);
    tx[i] = dx / l; ty[i] = dy / l;
  }
  for (let i = 0; i < n; i++) {
    const a = (i + n - 2) % n, b = (i + 2) % n;
    k[i] = wrapAngle(Math.atan2(ty[b], tx[b]) - Math.atan2(ty[a], tx[a])) / (4 * ds);
  }
  const baseHw = def.hw || 7.2;
  if (def.varie) { let q = 0; for (let i = 0; i < n; i++) { while (cum[q + 1] < i * ds) q++; const u = Math.floor(q / 40), f = (q % 40) / 40; hw[i] = lerp(src[u][2], src[(u + 1) % src.length][2], f); } return { n, ds, len, px, py, tx, ty, k, hw, baseHw }; } // largeur donnée point par point
  for (let i = 0; i < n; i++) hw[i] = baseHw + (vnoise(i * 0.035, 3.3, def.seed, 0) - 0.5) * 1.4;
  hw[0] = hw[0]; // la boucle est refermée ci-dessous
  for (let i = 0; i < 24; i++) hw[n - 1 - i] = lerp(hw[0], hw[n - 1 - i], i / 24);
  return { n, ds, len, px, py, tx, ty, k, hw, baseHw };
}

// ponts, tunnels et carrefours d'un circuit court, sans construire la piste : pour les vignettes
export function apercu(def) { if (!def.pts || def.arena || !(def.noeuds?.length || def.tunnels?.length)) return null; const A = axe(def.pts, def), O = ouvrages(A, def); if (!O) return null; const n = A.n, suite = (a, m) => Array.from({ length: m + 1 }, (_, q) => { const i = (((a + q) % n) + n) % n; return [A.px[i], A.py[i]]; }); return { ponts: O.ponts.map((q) => { const m = Math.round((q.a + 14) / A.ds); return suite(q.h - m, 2 * m); }), tunnels: O.tunnels.map((t) => suite(t.a, t.m)) }; }

export function buildTrack(def, opts = {}) {
  const R = rng(def.seed * 7919);
  const rev = !!opts.reverse;
  const ar = def.arena, base = ar?.loop ? ar.loop : ar ? Array.from({ length: 16 }, (_, i) => { const t = (i / 16) * Math.PI * 2; return [Math.cos(t) * ar.w * (ar.ring ?? 0.66), Math.sin(t) * ar.h * (ar.ring ?? 0.66)]; }) : def.pts, src = rev ? base.slice().reverse() : base;
  // 1. échantillonnage dense puis rééchantillonnage à pas constant
  const { n, ds, len, px, py, tx, ty, k, hw, baseHw } = axe(src, def), line = new Float32Array(n), J = opts.raccord || null; if (J) evaser(hw, n, ds, J);

  // ponts, carrefours et tunnels : décident des abords et des étages
  const O = ar ? null : ouvrages({ px, py, tx, ty, k, hw, n, ds }, def);
  // maillon d'un cumul : le circuit est tourné et déplacé pour que sa ligne de départ tombe sur celle des autres
  const tour = opts.pose ? caler({ px, py, tx, ty, n }, opts.pose) : null; if (tour && O) for (const q of O.noeuds) [q.x, q.y] = tour(q.x, q.y);

  // 2. trajectoire idéale : on tend un élastique dans la largeur de la route
  {
    const m = 2.4, X = new Float64Array(n), Y = new Float64Array(n);
    const off = new Float64Array(n);
    const upd = (i) => { X[i] = px[i] - ty[i] * off[i]; Y[i] = py[i] + tx[i] * off[i]; };
    for (let i = 0; i < n; i++) upd(i);
    for (let step = 8; step >= 1; step = step >> 1) {
      for (let it = 0; it < 160; it++) for (let i = 0; i < n; i++) {
        const a = (i + n - step) % n, b = (i + step) % n;
        const mx = (X[a] + X[b]) / 2, my = (Y[a] + Y[b]) / 2;
        const o = (mx - px[i]) * -ty[i] + (my - py[i]) * tx[i];
        const lim = hw[i] - m;
        off[i] = clamp(lerp(off[i], o, 0.6), -lim, lim); upd(i);
      }
    }
    for (let i = 0; i < n; i++) line[i] = off[i];
  }
  // courbure de la trajectoire (pour la vitesse des pilotes)
  const lk = new Float32Array(n);
  {
    const lx = (i) => px[i] - ty[i] * line[i], ly = (i) => py[i] + tx[i] * line[i];
    for (let i = 0; i < n; i++) {
      const a = (i + n - 4) % n, b = (i + 4) % n;
      const ax = lx(i) - lx(a), ay = ly(i) - ly(a), bx = lx(b) - lx(i), by = ly(b) - ly(i);
      const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
      lk[i] = Math.abs(wrapAngle(Math.atan2(by, bx) - Math.atan2(ay, ax))) / ((la + lb) / 2);
    }
  }

  // 3. raccourcis
  const cuts = (def.cuts || []).map((c) => {
    const P = []; const q = tour ? c.pts.map((p) => tour(p[0], p[1])) : c.pts;
    const ext = (a, b) => [2 * a[0] - b[0], 2 * a[1] - b[1]];
    const full = [ext(q[0], q[1]), ...q, ext(q[q.length - 1], q[q.length - 2])];
    for (let i = 1; i < full.length - 2; i++) for (let j = 0; j < 12; j++) {
      const t = j / 12, t2 = t * t, t3 = t2 * t;
      const f = (d) => 0.5 * (2 * full[i][d] + (full[i + 1][d] - full[i - 1][d]) * t + (2 * full[i - 1][d] - 5 * full[i][d] + 4 * full[i + 1][d] - full[i + 2][d]) * t2 + (3 * full[i][d] - full[i - 1][d] - 3 * full[i + 1][d] + full[i + 2][d]) * t3);
      P.push([f(0), f(1)]);
    }
    P.push(q[q.length - 1].slice(0, 2));
    const B = def.fourches ? [Math.min(...P.map((p) => p[0])) - 32, Math.min(...P.map((p) => p[1])) - 32, Math.max(...P.map((p) => p[0])) + 32, Math.max(...P.map((p) => p[1])) + 32] : null; return { pts: P, w: c.w, B };
  });

  // 4. bornes + champs
  let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
  for (let i = 0; i < n; i++) { x0 = Math.min(x0, px[i]); x1 = Math.max(x1, px[i]); y0 = Math.min(y0, py[i]); y1 = Math.max(y1, py[i]); }
  if (ar) { x0 = -ar.w + 14; x1 = ar.w - 14; y0 = -ar.h + 14; y1 = ar.h - 14; }
  x0 = Math.floor(x0 - MARGIN); y0 = Math.floor(y0 - MARGIN); x1 = Math.ceil(x1 + MARGIN); y1 = Math.ceil(y1 + MARGIN);
  const gw = Math.round((x1 - x0) / CELL) + 1, gh = Math.round((y1 - y0) / CELL) + 1;
  const wall = new Float32Array(gw * gh);   // <0 : dans le couloir, >0 : hors limites
  const road = new Float32Array(gw * gh);   // <0 : sur l'asphalte
  const dirt = new Float32Array(gw * gh);   // <0 : sur un raccourci
  const near = new Uint16Array(gw * gh);    // échantillon de route le plus proche
  const mur = O?.ponts.length ? new Float32Array(gw * gh) : wall; // comme `wall`, au rez-de-chaussée seulement
  const shoulder = def.shoulder || 4.2;
  // recherche accélérée par paquets d'échantillons
  const B = 8, nb = Math.ceil(n / B), bx = [], by = [], br = [];
  for (let b = 0; b < nb; b++) {
    const c = Math.min(n - 1, b * B + (B >> 1)); let r = 0;
    for (let i = b * B; i < Math.min(n, b * B + B); i++) r = Math.max(r, Math.hypot(px[i] - px[c], py[i] - py[c]));
    bx.push(px[c]); by.push(py[c]); br.push(r);
  }
  const nearest = (x, y, bas = false) => {
    let best = 1e18, bi = 0;
    for (let b = 0; b < nb; b++) {
      const dc = Math.hypot(x - bx[b], y - by[b]) - br[b];
      if (dc > 0 && dc * dc > best) continue;
      for (let i = b * B, e = Math.min(n, i + B); i < e; i++) {
        if (bas && O.haut[i]) continue;
        const d = (x - px[i]) ** 2 + (y - py[i]) ** 2;
        if (d < best) { best = d; bi = i; }
      }
    }
    return bi;
  };
  const segDist = (i, x, y) => { // distance fine au segment le plus proche autour de i
    let best = 1e9;
    for (const [a, b] of [[(i + n - 1) % n, i], [i, (i + 1) % n]]) {
      const dx = px[b] - px[a], dy = py[b] - py[a], l2 = dx * dx + dy * dy;
      const t = clamp(((x - px[a]) * dx + (y - py[a]) * dy) / l2, 0, 1);
      best = Math.min(best, Math.hypot(x - px[a] - dx * t, y - py[a] - dy * t));
    }
    return best;
  };
  for (let j = 0; j < gh; j++) for (let i = 0; i < gw; i++) {
    const x = x0 + i * CELL, y = y0 + j * CELL, id = j * gw + i;
    const ni = nearest(x, y, mur !== wall), d = segDist(ni, x, y), s0 = J ? Math.max(O ? O.serre[ni] : 0, J.serre[ni]) : O ? O.serre[ni] : 0;
    near[id] = ni;
    road[id] = d - hw[ni];
    let w = road[id] - lerp(shoulder, 1.1, s0) - (vnoise(x * 0.06, y * 0.06, def.seed + 5) - 0.4) * 3 * (1 - s0), bord = 1e3;
    if (O) {
      // carrefour : les quatre coins sont arrondis, on n'y finit pas sur une arête
      for (const q of O.niveaux) { if (Math.abs(x - q.x) > 44 || Math.abs(y - q.y) > 44) continue; const D = (c) => { let b = 1e9; for (let u = -26; u <= 26; u++) { const j = (c + u + n) % n; b = Math.min(b, Math.hypot(x - px[j], y - py[j]) - hw[j] - lerp(shoulder, 1.1, O.serre[j])); } return b; }; w = Math.min(w, fondre(D(q.i), D(q.j), 10)); }
      // emprise des ponts : le décor l'évite, la route du dessous passe
      for (const q of O.ponts) { if (Math.hypot(x - q.x, y - q.y) > q.r + 30) continue; const m = Math.ceil(q.r / ds); for (let u = -m; u <= m; u++) { const j = (q.h + u + n) % n; bord = Math.min(bord, Math.hypot(x - px[j], y - py[j]) - hw[j] - PARAPET - 0.7); } }
    }
    let dd = 1e3;
    for (const c of cuts) if (!c.B || (x > c.B[0] && y > c.B[1] && x < c.B[2] && y < c.B[3])) for (let s = 0; s < c.pts.length - 1; s++) {
      const [ax, ay] = c.pts[s], [ex, ey] = c.pts[s + 1], dx = ex - ax, dy = ey - ay;
      const t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1);
      dd = Math.min(dd, Math.hypot(x - ax - dx * t, y - ay - dy * t) - c.w);
    }
    dirt[id] = dd;
    // union adoucie couloir + raccourcis
    const e = 3, a = w, b2 = dd - 0.6, h = clamp(0.5 + 0.5 * (b2 - a) / e, 0, 1);
    wall[id] = lerp(b2, a, h) - e * h * (1 - h);
    if (mur !== wall) { mur[id] = wall[id]; wall[id] = Math.min(wall[id], bord); }
    if (ar) { // enceinte moins obstacles ; le reste du sol est en terre
      let s = arenaSd(ar, x, y) + (ar.sport || ar.piege ? 0 : (vnoise(x * 0.05, y * 0.05, def.seed + 5) - 0.5) * 2.4), o = 1e3; for (const q of ar.obst) o = Math.min(o, obstSd(q, x, y)); wall[id] = Math.max(s, -o);
      for (const [ax, ay, bx, by, w] of ar.roads || []) { const dx = bx - ax, dy = by - ay, t = clamp(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy), 0, 1); road[id] = Math.min(road[id], Math.hypot(x - ax - dx * t, y - ay - dy * t) - w); }
      if (ar.pad) road[id] = Math.min(road[id], Math.hypot(x, y) - ar.pad); if (ar.bare) road[id] = 40; dirt[id] = Math.min(s, 4) - 1;
    }
  }

  const T = {
    def, n, ds, len, px, py, tx, ty, k, hw, line, lk, cuts, reverse: rev,
    x0, y0, x1, y1, gw, gh, cell: CELL, wall, mur, road, dirt, near, seed: def.seed,
  };
  // plateau d'un meuble : au-delà du bord, plus rien sous les roues
  if (def.table) { const m = def.table; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; for (let i = 0; i < n; i++) { a = Math.min(a, px[i] - hw[i]); b = Math.min(b, py[i] - hw[i]); c = Math.max(c, px[i] + hw[i]); d = Math.max(d, py[i] + hw[i]); } T.table = [a - m[0], b - m[1], c + m[2], d + m[3]]; T.vide = (x, y) => Math.max(T.table[0] - x, T.table[1] - y, x - T.table[2], y - T.table[3]); } // positif au-dessus du vide
  if (O) { T.ouv = O; T.abri = O.abri; T.occupe = (i) => !!O.occupe[((i % n) + n) % n]; if (O.ponts.length) { T.el = O.el; T.haut = O.haut; T.pente = O.pente; } }
  if (ar) { T.arena = ar; T.cx0 = T.cy0 = 0; T.R = Math.max(ar.w, ar.h) + 2; T.bb = [-ar.w, ar.w, -ar.h, ar.h]; }
  const sample = (g, x, y) => {
    const fx = clamp((x - x0) / CELL, 0, gw - 1.001), fy = clamp((y - y0) / CELL, 0, gh - 1.001);
    const i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, id = j * gw + i;
    return (g[id] * (1 - u) + g[id + 1] * u) * (1 - v) + (g[id + gw] * (1 - u) + g[id + gw + 1] * u) * v;
  };
  T.wallAt = (x, y) => sample(wall, x, y);
  T.roadAt = (x, y) => sample(road, x, y);
  T.dirtAt = (x, y) => sample(dirt, x, y);
  T.wallNormal = (x, y, out) => {
    const e = 0.7;
    const gx = sample(wall, x + e, y) - sample(wall, x - e, y), gy = sample(wall, x, y + e) - sample(wall, x, y - e);
    const l = Math.hypot(gx, gy) || 1; out.x = gx / l; out.y = gy / l; return out;
  };
  T.nearestIdx = (x, y) => nearest(x, y);
  // recherche locale autour d'un indice connu
  T.track = (idx, x, y) => {
    let best = 1e18, bi = idx;
    for (let o = -26; o <= 26; o++) {
      const i = (idx + o + n) % n, d = (x - px[i]) ** 2 + (y - py[i]) ** 2;
      if (d < best) { best = d; bi = i; }
    }
    // passé un carrefour par la mauvaise branche, on garde sa place : pas de raccourci par l'autre boucle
    if (best > 26 * 26 && !O?.niveaux.length) bi = nearest(x, y);
    return bi;
  };
  T.offsetAt = (i, x, y) => (x - px[i]) * -ty[i] + (y - py[i]) * tx[i];
  T.at = (s, off = 0) => { // position à l'abscisse s, décalée latéralement
    let f = (((s / ds) % n) + n) % n; const i = Math.floor(f) % n, j = (i + 1) % n; f -= Math.floor(f);
    const X = lerp(px[i], px[j], f), Y = lerp(py[i], py[j], f);
    let ux = lerp(tx[i], tx[j], f), uy = lerp(ty[i], ty[j], f); const l = Math.hypot(ux, uy); ux /= l; uy /= l;
    return { x: X - uy * off, y: Y + ux * off, a: Math.atan2(uy, ux), i };
  };
  if (T.el) {
    T.elAt = (i, x, y) => { const u = ((x - px[i]) * tx[i] + (y - py[i]) * ty[i]) / ds, j = (i + (u < 0 ? -1 : 1) + n) % n; return lerp(O.el[i], O.el[j], clamp(Math.abs(u), 0, 1)); };
    // distance au mur vue de l'étage où l'on roule : parapets en haut, barrières en bas
    T.murAt = (i, x, y) => { if (O.haut[i]) { const j = T.track(i, x, y); if (O.haut[j]) return Math.abs(T.offsetAt(j, x, y)) - hw[j] - PARAPET; } return sample(mur, x, y); };
    T.murNormal = (i, x, y, out) => { if (O.haut[i]) { const j = T.track(i, x, y); if (O.haut[j]) { const g = T.offsetAt(j, x, y) > 0 ? 1 : -1; out.x = -ty[j] * g; out.y = tx[j] * g; return out; } } const e = 0.7, gx = sample(mur, x + e, y) - sample(mur, x - e, y), gy = sample(mur, x, y + e) - sample(mur, x, y - e), l = Math.hypot(gx, gy) || 1; out.x = gx / l; out.y = gy / l; return out; };
  }
  T.surfaceAt = (x, y, i) => {
    if (T.haut && T.haut[i]) return SURF.ROAD;
    if (sample(road, x, y) < 0.2) return T.iceAt && T.iceAt(x, y) ? SURF.ICE : SURF.ROAD;
    if (sample(dirt, x, y) < 0) return T.fourches && T.iceAt(x, y) ? SURF.ICE : SURF.DIRT;
    return SURF.SHOULDER;
  };
  if (ar?.ice) { T.iceSpots = []; T.iceAt = () => true; } else if (def.theme === 'snow') {
    T.iceSpots = [];
    for (let i = 0; i < 7; i++) { const s = (0.1 + i * 0.125 + R() * 0.05) * len, p = T.at(s, R.range(-3, 3)); T.iceSpots.push({ x: p.x, y: p.y, r: R.range(3.4, 5.2), a: p.a }); }
    T.iceAt = (x, y) => T.iceSpots.some((q) => (x - q.x) ** 2 + (y - q.y) ** 2 < q.r * q.r * 0.8);
  }
  if (!ar && def.cat !== 'elec' && def.cat !== 'kart' && (def.theme === 'refinery' || def.theme === 'port' || def.table)) {
    T.iceSpots = []; const c = def.theme === 'port' ? 3 : def.flaques || (def.table ? 4 : 6);
    for (let i = 0; i < c; i++) { const s = (0.12 + i * 0.86 / c + R() * 0.05) * len, p = T.at(s, R.range(-3.5, 3.5)); T.iceSpots.push({ x: p.x, y: p.y, r: R.range(2, 3), a: p.a }); }
    T.iceAt = (x, y) => T.iceSpots.some((q) => (x - q.x) ** 2 + (y - q.y) ** 2 < q.r * q.r * 0.8);
  }
  if (O && T.iceSpots) T.iceSpots = T.iceSpots.filter((q) => { for (let i = 0; i < n; i++) if (O.occupe[i] && Math.hypot(q.x - px[i], q.y - py[i]) < q.r + 4) return false; return true; });
  // tremplins
  T.ramps = (def.ramps || []).map((f) => {
    const ff = rev ? 1 - f : f, s = ff * len, p = T.at(s, 0);
    return { s, x: p.x, y: p.y, a: p.a, w: 4.2, l: 5.5 };
  }).filter((r) => { const i = Math.round(r.s / ds); return !O || ![-10, -5, 0, 5, 10].some((q) => T.occupe(i + q)); });
  // emplacements des bonus : répartis, hors de la grille et des tremplins
  T.pickups = [];
  const kinds = ['cash', 'cash', 'fix', 'cash', 'ammo', 'cash', 'nitro', 'cash'];
  const np = Math.max(14, Math.round(len / 34));
  for (let i = 0; i < np; i++) {
    const s = (0.05 + 0.92 * (i + 0.25 * R()) / np) * len;
    if (T.ramps.some((r) => Math.abs(r.s - s) < 16)) continue;
    const j = Math.floor(s / ds) % n, m = hw[j] - 1.8;
    const p = T.at(s, R.range(-m, m));
    T.pickups.push({ kind: kinds[i % kinds.length], x: p.x, y: p.y, s, i: p.i });
  }
  for (const c of cuts) { const p = c.pts[c.pts.length >> 1]; T.pickups.push({ kind: 'cash', x: p[0], y: p[1], big: true, s: nearest(p[0], p[1]) * ds }); }
  if (ar) { // bonus éparpillés, départ en cercle face au centre, plan plein
    T.pickups = []; const K = ['ammo', 'fix', 'nitro', 'ammo', 'fix']; for (let i = 0, g = 0; i < 14 && g < 900; g++) { const x = R.range(-ar.w, ar.w), y = R.range(-ar.h, ar.h); if (T.wallAt(x, y) > -5 || T.pickups.some((p) => Math.hypot(p.x - x, p.y - y) < 17)) continue; T.pickups.push({ kind: K[i % 5], x, y, s: 0 }); i++; }
    T.drawMap = (g, s, ox, oy) => { const p = new Path2D(), E = edge(ar); E.forEach(([x, y], i) => p[i ? 'lineTo' : 'moveTo'](x * s + ox, y * s + oy)); p.closePath(); g.lineWidth = 8; g.strokeStyle = 'rgba(23,24,26,.9)'; g.fillStyle = 'rgba(241,232,214,.88)'; g.stroke(p); g.fill(p); g.fillStyle = '#17181a'; for (const q of ar.obst) { g.beginPath(); if (q.r) g.arc(q.x * s + ox, q.y * s + oy, q.r * s, 0, 7); else g.rect((q.x - q.w) * s + ox, (q.y - q.h) * s + oy, 2 * q.w * s, 2 * q.h * s); g.fill(); } };
  }
  // grille de départ : derrière la ligne (s = 0), en quinconce
  T.grid = (slot) => { const r = T.at(-7 - slot * 5.2, slot % 2 ? 3 : -3); return r; };
  T.smooth = smooth; if (def.terre) { poserSols(T); T.routeAt = (x, y) => sample(T.brut, x, y); } if (def.fourches) poserFourches(T);
  return T;
}
