// Les portes du contre-la-montre : des passages obligés, posés sur la piste et souvent à l'écart de la trajectoire idéale.
// Une porte ratée ajoute du temps, tout de suite. Les portes ne dépendent que du circuit et de son sens : les mêmes pour tout le monde. Sans DOM.
import { clamp, lerp, rng, wrapAngle } from './util.js';
import { lapTime } from './ai.js';

export const RATEE = 3; // secondes ajoutées par porte ratée
// une voiture témoin, toujours la même : c'est elle qui donne l'écart entre deux portes, en secondes
const TEMOIN = { vmax: 34, acc: 13, grip: 18, brk: 36 }, GRAND = { vmax: 62, acc: 14, grip: 21, brk: 44, df: 0.5 };
const ECART = 4.4, AVANT = 62, APRES = 48; // on laisse la ligne de départ tranquille
const gardees = new WeakMap();

// { G : [{ i, s, o, w, x, y, a }], line, lk, T } : les portes, et la trajectoire qui passe dans toutes
export function portesDe(T) { let P = gardees.get(T); if (!P) gardees.set(T, (P = T.cumul ? assembler(T) : poser(T))); return P; }

function poser(T) {
  const { n, ds, len, hw, line } = T, R = rng((T.seed || 1) * 263 + (T.reverse ? 97 : 11)), J = new Float32Array(n), G = [], m = T.big ? 1.7 : 2.4, C = T.ouv?.niveaux || [], pres = (i) => C.some((q) => [q.i, q.j].some((k) => { const d = Math.abs(k - i); return Math.min(d, n - d) * ds < 22; }));
  lapTime(T, T.big ? GRAND : TEMOIN, 0.95, J); let t = 2.2 + R() * 1.2, cote = R() < 0.5 ? 1 : -1, libre = 0;
  for (let i = Math.ceil(APRES / ds), av = -1e9; i * ds < len - AVANT; i++) {
    if (J[i] < t || i * ds - av < 40 || hw[i] < 3.6 || pres(i)) continue;
    const w = clamp(hw[i] * 0.74, 3.6, 5.6), lim = hw[i] - w / 2 - 0.45, l = clamp(line[i], -lim, lim), sur = R() < 0.24 && ++libre < 2; if (!sur) libre = 0;
    // une sur cinq est à peu près sur la trajectoire ; les autres obligent à s'en écarter, là où il reste de la place, en changeant souvent de côté
    if (R() < 0.7) cote = -cote; let place = lim - cote * l; if (place < lim * 0.55) { cote = -cote; place = lim - cote * l; }
    const o = clamp(sur ? l + (R() - 0.5) * lim * 0.5 : l + cote * Math.max(place * R.range(0.6, 1), Math.min(place, 1.6)), -lim, lim);
    G.push({ i, s: i * ds, o, w, x: T.px[i] - T.ty[i] * o, y: T.py[i] + T.tx[i] * o, a: Math.atan2(T.ty[i], T.tx[i]) }); av = i * ds; t = J[i] + ECART * R.range(0.8, 1.25);
  }
  const L = passer(T, G, m); return { G, ...L, T: voir(T, L) };
}
// la même piste, vue avec une autre trajectoire : pour calculer des vitesses et des temps
const voir = (T, L) => Object.create(T, { line: { value: L.line }, lk: { value: L.lk } });

// l'élastique de la trajectoire idéale, tendu cette fois à travers les portes
function passer(T, G, m) {
  const { n, px, py, tx, ty, hw } = T, off = Float64Array.from(T.line), X = new Float64Array(n), Y = new Float64Array(n), lo = new Float64Array(n), hi = new Float64Array(n), W = (i) => (i + n) % n;
  for (let i = 0; i < n; i++) { hi[i] = Math.max(0.2, hw[i] - m); lo[i] = -hi[i]; } for (const g of G) for (let q = -2; q <= 2; q++) { const j = W(g.i + q), e = clamp(g.w / 2 - 1.2, 0.3, 0.9); lo[j] = g.o - e; hi[j] = g.o + e; }
  const up = (i) => { off[i] = clamp(off[i], lo[i], hi[i]); X[i] = px[i] - ty[i] * off[i]; Y[i] = py[i] + tx[i] * off[i]; }; for (let i = 0; i < n; i++) up(i);
  for (let st = 16; st >= 1; st >>= 1) for (let it = 0; it < 60; it++) for (let i = 0; i < n; i++) { const a = W(i - st), b = W(i + st), o = ((X[a] + X[b]) / 2 - px[i]) * -ty[i] + ((Y[a] + Y[b]) / 2 - py[i]) * tx[i]; off[i] = lerp(off[i], o, 0.6); up(i); }
  // un peu de souplesse aux bords des portes, puis la courbure
  const line = Float32Array.from(off), lk = new Float32Array(n); for (let q = 0; q < 2; q++) { const c = Float32Array.from(line); for (let i = 0; i < n; i++) line[i] = (c[W(i - 1)] + 2 * c[i] + c[W(i + 1)]) / 4; }
  const lx = (i) => px[i] - ty[i] * line[i], ly = (i) => py[i] + tx[i] * line[i]; for (let i = 0; i < n; i++) { const a = W(i - 4), b = W(i + 4), ax = lx(i) - lx(a), ay = ly(i) - ly(a), bx = lx(b) - lx(i), by = ly(b) - ly(i); lk[i] = Math.abs(wrapAngle(Math.atan2(by, bx) - Math.atan2(ay, ax))) / ((Math.hypot(ax, ay) + Math.hypot(bx, by)) / 2); }
  return { line, lk };
}

// cumul : chaque circuit garde ses portes
function assembler(T) {
  const { subs, segs } = T.cumul, P = subs.map(portesDe), G = [], line = new Float32Array(T.n), lk = new Float32Array(T.n);
  for (const g of segs) { const q = P[g.s], n = subs[g.s].n; for (let k = 0; k < g.nb; k++) { const j = (g.a + k) % n; line[g.de + k] = q.line[j]; lk[g.de + k] = q.lk[j]; } for (const p of q.G) { const k = (p.i - g.a + n) % n; if (k < g.nb) G.push({ ...p, i: g.de + k, s: (g.de + k) * T.ds }); } }
  G.sort((a, b) => a.s - b.s); const L = { line, lk }; return { G, ...L, T: voir(T, L) };
}

// --- pendant l'essai ------------------------------------------------------------------------------
export class Portes {
  constructor(r) { this.r = r; this.P = portesDe(r.track); this.G = this.P.G; this.k = 0; this.L = []; this.D = []; this.c = r.player || r.cars[0]; this.marquer(); }
  get total() { return this.G.length * this.r.laps; }
  get ratees() { return this.L.reduce((n, ok) => n + !ok, 0); }
  // celles d'un tour : rendues pour le bilan
  duTour(l) { const n = this.G.length; return this.L.slice(l * n, l * n + n); }
  suivante(d = 0) { const k = this.k + d, n = this.G.length; return n && k < this.total ? { ...this.G[k % n], s: this.G[k % n].s + Math.floor(k / n) * this.r.track.len } : null; }
  // la prochaine en couleur, les deux d'après déjà plantées, et celle qu'on vient de passer
  marquer() {
    const r = this.r, C = r.track.cumul, ou = (g) => (C ? C.segs[C.segOf[g.i]].s : 0); r.marks = r.marks.filter((m) => !m.tt); const ici = this.c.prog < 3 ? 0 : ou({ i: this.c.i }); this.ici = ici;
    for (let d = 0; d < 3; d++) { const g = this.suivante(d); if (g && ou(g) === ici && g.s - this.c.prog < r.track.len * 0.9) r.marks.push({ ...g, kind: 'porte', tt: true, on: !d, next: !!d }); }
    const v = this.derniere; if (v && ou(v) === ici) r.marks.push({ ...v, kind: 'porte', tt: true, on: false, next: true, etat: v.ok ? 'ok' : 'ko' });
  }
  step() {
    const c = this.c, r = this.r, C = r.track.cumul; let g, neuf = !!C && c.prog >= 3 && C.segs[C.segOf[c.i]].s !== this.ici; // dans un cumul, on vient de changer de circuit : ses portes apparaissent
    while ((g = this.suivante()) && c.prog >= g.s) {
      const ca = Math.cos(g.a), sa = Math.sin(g.a), u = (x, y) => (x - g.x) * ca + (y - g.y) * sa, v = (x, y) => -(x - g.x) * sa + (y - g.y) * ca, a = u(c.px, c.py), b = u(c.x, c.y), f = a < 0 && b > a ? clamp(a / (a - b), 0, 1) : 1, d = lerp(v(c.px, c.py), v(c.x, c.y), f);
      const ok = Math.abs(b) < 12 && Math.abs(d) <= g.w / 2 + 0.3; this.k++; this.L.push(ok); this.D.push(d); this.derniere = { ...g, ok }; neuf = true; if (!ok) r.time += RATEE; r.emit('pte', { ok, k: this.k, n: this.total, x: g.x, y: g.y, car: c });
    }
    if (neuf) this.marquer();
  }
}

// le moniteur apprend d'un essai à l'autre : là où il a frôlé ou raté une porte, il vise un peu plus de l'autre côté
export function corriger(r, line) {
  const T = r.track, { G, D } = r.portes, L = Float32Array.from(line), m = Math.round(13 / T.ds); G.forEach((g, k) => { const E = D.filter((_, i) => i % G.length === k), e = E.reduce((a, d) => (Math.abs(d) > Math.abs(a) ? d : a), 0); if (Math.abs(e) < g.w / 2 - 0.5) return; const c = clamp(e, -3, 3) * 0.8; for (let q = -m; q <= m; q++) { const j = (g.i + q + T.n) % T.n, b = T.hw[j] - 1.2; L[j] = clamp(L[j] - c * (0.5 + 0.5 * Math.cos((Math.PI * q) / (m + 1))), -b, b); } }); return L;
}
