// Course de côte : le tracé en lacets, le relief de la montagne et la montée elle-même.
// Un passage, du bas en haut. Les autres sont montés avant ; leurs temps sont affichés au bord de la route.
import { clamp, clamp01, lerp, rng, smooth, vnoise, fbm, fmtTime } from './util.js';
import { makeProfile, meuble } from './ai.js';

const BAS = 95, RETOUR = 105; // ligne droite de départ, écart de la route de retour
// tracé : des traversées reliées par des épingles, puis une route de retour au large qui ferme la boucle
export function lacets(g) {
  const R = rng(g.seed), P = [], n = g.n, X = Array.from({ length: n + 1 }, () => g.l * R.range(0.66, 1)); X[0] = X[n] = g.l; let y = 0; const pt = (x, q) => P.push([x, q]);
  for (let k = 0; k < n; k++) {
    const s = k % 2 ? -1 : 1, x0 = -s * X[k], x1 = s * X[k + 1], L = Math.abs(x1 - x0), m = Math.round(L / 9), w = R.range(0.75, 1.35) * g.onde * (k === 0 ? 0.5 : 1), ph = R() * 6.28, nb = Math.max(1, Math.round(L / R.range(78, 120))), pente = k === 0 ? 0 : g.pas * R.range(0.1, 0.34);
    for (let i = 0; i <= m; i++) { const f = i / m, b = k === 0 ? smooth(BAS / L, BAS / L + 0.25, f) : smooth(0, 0.2, f); pt(lerp(x0, x1, f), y - pente * f - b * smooth(0, 0.2, 1 - f) * w * Math.sin(ph + f * nb * 6.283)); }
    y -= pente; const r = (g.pas * R.range(0.92, 1.12) - pente * 0.5) / 2; if (k < n - 1) { for (let i = 1; i < 7; i++) { const a = (i / 7) * Math.PI; pt(x1 + s * Math.sin(a) * r * 1.15, y - r + Math.cos(a) * r); } y -= 2 * r; } }
  // sommet, puis redescente au large du côté du départ
  const xr = -g.l * 1.05 - RETOUR, xs = P[P.length - 1][0], haut = y; for (let x = xs - 12; x > xr + 34; x -= 12) pt(x, haut); for (let i = 1; i < 6; i++) { const a = (i / 6) * 1.5708; pt(xr + 34 - Math.sin(a) * 34, haut + 34 - Math.cos(a) * 34); } for (let q = haut + 40; q < -40; q += 12) pt(xr + 9 * Math.sin(q * 0.021), q); for (let i = 1; i < 6; i++) { const a = (i / 6) * 1.5708; pt(xr + 34 - Math.cos(a) * 34, -34 + Math.sin(a) * 34); } for (let x = xr + 42; x < -X[0] - 6; x += 12) pt(x, 0);
  return P;
}
// la montée seule, du départ au sommet : pour les cartes
export const montee = (g) => { const P = lacets(g), h = Math.min(...P.map((p) => p[1])), i = P.findIndex((p) => p[1] <= h + 0.01); return P.slice(3, i); };
// le raw commence à la ligne de départ : un peu après le début de la première traversée
export const tracer = (def) => { const P = lacets(def.lacets), k = 3; return [...P.slice(k), ...P.slice(0, k)]; };

// --- relief ----------------------------------------------------------------------
// Pose une altitude à chaque point de la route, puis un champ lisse pour la montagne autour.
// À l'envers (descente), la route est numérotée depuis le bas elle aussi : `W(k)` rend l'indice du k-ième point en montant.
export function relief(T) {
  const { def, n, ds } = T, rev = !!T.reverse, W0 = (k) => (rev ? (n - k) % n : k), px = rev ? T.px.map((_, k) => T.px[W0(k)]) : T.px, py = rev ? T.py.map((_, k) => T.py[W0(k)]) : T.py, g = def.lacets, M = def.mont, R = rng(def.seed + 77); let y0 = 1e9, y1 = -1e9; for (let i = 0; i < n; i++) { y0 = Math.min(y0, py[i]); y1 = Math.max(y1, py[i]); }
  // l'arrivée : la fin de la dernière traversée, avant le virage du sommet
  let fin = 0; for (let i = Math.round(n * 0.4); i < n; i++) if (py[i] < y0 + 24 && px[i] < -g.l * 0.62) { fin = i; break; } fin -= Math.round(26 / ds); const tour = Math.min(n - 1, fin + Math.round(70 / ds)), el = new Float32Array(n), pente = new Float32Array(n);
  { const p = new Float32Array(tour + 1); let s = 0; for (let i = 0; i <= tour; i++) { const q = i * ds; s += p[i] = smooth(10, 80, q) * (0.45 + 1.1 * vnoise(q / 170, 4.4, def.seed)) * (1 - smooth(-60, 40, q - fin * ds)); } let e = 0; for (let i = 0; i <= tour; i++) { e += p[i] / s; el[i] = e * M.haut; } }
  // le retour redescend avec la montagne : il suit son ordonnée
  const plan = (y) => M.haut * clamp01((y1 - 18 - y) / (y1 - 18 - (y0 + 16))); for (let i = tour + 1; i < n; i++) { const f = smooth(0, 60, (i - tour) * ds); el[i] = lerp(M.haut, plan(py[i]), f); }
  const lisse = (A, it) => { for (; it > 0; it--) { let p = A[n - 1]; const z = A[0]; for (let i = 0; i < n; i++) { const c = A[i], q = i === n - 1 ? z : A[i + 1]; A[i] = (p + 2 * c + q) / 4; p = c; } } }; lisse(el, 30); const e0 = el[0]; for (let i = 0; i < n; i++) el[i] = Math.max(0, el[i] - e0); 
  // montagne : le plan général, corrigé par l'écart de chaque morceau de route voisin
  const G = 7, D = 60, X0 = T.x0 - 60, Y0 = T.y0 - 100, W = Math.ceil((T.x1 - T.x0 + 120) / G) + 1, H = Math.ceil((T.y1 - T.y0 + 200) / G) + 1, A = new Float32Array(W * H), base = (x, y) => plan(y) + Math.max(0, y0 - 4 - y) * 0.75 - Math.max(0, y - y1 - 6) * 0.34 + (fbm(x / 90 + 7, y / 90 + 3, 3, def.seed) - 0.5) * 16 * smooth(20, 90, Math.min(Math.abs(y - y0) + 40, y0 - y > 0 ? y0 - y : 0));
  const S = 4, N = [], CC = 30, K = new Map(); for (let i = 0; i < n; i += S) { const k = Math.floor(px[i] / CC) * 65536 + Math.floor(py[i] / CC); (K.get(k) || K.set(k, []).get(k)).push(i); N.push(i); }
  for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { const x = X0 + i * G, y = Y0 + j * G, a = Math.floor(x / CC), b = Math.floor(y / CC), B = base(x, y); let s = 0, t = 0; for (let u = a - 2; u <= a + 2; u++) for (let v = b - 2; v <= b + 2; v++) { const L = K.get(u * 65536 + v); if (L) for (const q of L) { const d2 = (px[q] - x) ** 2 + (py[q] - y) ** 2; if (d2 > D * D) continue; const w = (1 - Math.sqrt(d2) / D) ** 2 / (d2 * d2 + 40); s += w; t += w * (el[q] - base(px[q], py[q])); } } A[j * W + i] = B + (s ? (t / s) * Math.min(1, s * 4e5) : 0); }
  const champ = (x, y) => { const u = clamp((x - X0) / G, 0, W - 1.001), v = clamp((y - Y0) / G, 0, H - 1.001), i = u | 0, j = v | 0, f = u - i, h = v - j, k = j * W + i; return lerp(lerp(A[k], A[k + 1], f), lerp(A[k + W], A[k + W + 1], f), h); };
  if (rev) el.set(Float32Array.from(el, (_, i) => el[W0(i)])); for (let i = 0; i < n; i++) pente[i] = (el[(i + 1) % n] - el[(i + n - 1) % n]) / (2 * ds);
  const auPlus = (i, x, y) => { const u = clamp(((x - T.px[i]) * T.tx[i] + (y - T.py[i]) * T.ty[i]) / ds, -1, 1), j = (i + (u < 0 ? -1 : 1) + n) % n; return lerp(el[i], el[j], Math.abs(u)); };
  T.el = el; T.pente = pente; T.grav = 26; T.elAt = auPlus; T.butS = fin * ds;
  T.mont = { fin, idx: W0, rev, dep: rev ? n - fin : 0, yh: y0, yb: y1, bas: M.alt[0], haut: M.alt[1], den: M.haut, neige: M.neige * M.haut, arbres: (M.arbres ?? 9) * M.haut, alt: (x, y, w = T.wallAt(x, y)) => { if (w > 14) return champ(x, y); const i = T.close(x, y); return i < 0 ? champ(x, y) : lerp(auPlus(i, x, y), champ(x, y), smooth(1.5, 13, w)); }, metres: (e) => lerp(M.alt[0], M.alt[1], e / M.haut), air: (e) => 1 - clamp01((lerp(M.alt[0], M.alt[1], e / M.haut) - 600) / 12000) };
  return T;
}
// revêtement qui change avec l'altitude ; appelé par buildBig, avant les calculs de vitesse
export function enHaut(T, sol) { const { def, n, el, mont } = T; if (!def.mixHaut || !(def.mixHaut[0] in sol)) return; for (let k = 0; k < Math.min(n, mont.fin + 60); k++) { const i = mont.idx(k); if (el[i] / mont.den + (vnoise(k * T.ds / 90, 1.5, def.seed + 3) - 0.5) * 0.2 > def.mixHaut[1]) T.rs[i] = sol[def.mixHaut[0]]; } }

// --- temps de référence ------------------------------------------------------------
// ce que met un pilote de ce niveau, du départ arrêté à l'arrivée. Rend [temps, temps aux postes].
export function tempsCote(T, st, skill = 0.95) {
  const v = makeProfile(T, st, skill), off = st.off || 0, fin = T.mont.fin, P = [0.25, 0.5, 0.75].map((f) => Math.round(fin * f)), L = []; let s = 0.5, t = 0.12 + (1 - skill) * 0.8; for (let i = 0; i < fin; i++) { const q = T.rs[i], mb = q > 7 ? meuble(q, off) : null, acc = st.acc * (mb ? mb[2] : 1) * T.mont.air(T.el[i]), top = st.vmax * (mb ? 0.86 : 1); s = Math.min(v[i], Math.sqrt(Math.max(1, s * s + 2 * T.ds * (acc * Math.max(0, 1.1 - (s / top) ** 2.2) - T.grav * T.pente[i])))); t += T.ds / Math.max(3, s); if (P.includes(i)) L.push(t); } return [t, L];
}
export const COTE_CALE = 0.985;
export const POSTES = 3;
// feuille des temps des autres, tirée d'une graine
export function engages(T, E, st, seed) { const R = rng(seed * 91 + 7); return E.map((e) => { const [t, L] = tempsCote(T, e.stats || st, clamp(e.skill * R.range(0.96, 1.03), 0.6, 1)), k = COTE_CALE * R.range(0.992, 1.02), f = L.map((q) => q * k * R.range(0.994, 1.006)); return { name: e.name, color: e.color, car: e.car, did: e.did, t: t * k, L: f }; }).sort((a, b) => a.t - b.t); }

export class Cote {
  // o : { names, table (temps des autres), essai }
  constructor(R, o) {
    this.R = R; const r = (this.r = R.r); this.o = o; this.P = r.player; this.T = r.track; this.noms = o.names?.length ? o.names : [this.P.name]; this.who = 0; this.table = o.table || []; this.runs = []; this.but = this.T.butS; this.postes = [0.25, 0.5, 0.75].map((f) => this.but * f); this.home = { x: this.P.x, y: this.P.y, a: this.P.a, i: this.P.i, prog: this.P.prog }; this.debut(); this.pause = 0;
  }
  debut() { this.k = 0; this.L = []; this.t0 = null; this.sorties = 0; this.vmax = 0; this.dehors = false; }
  get t() { return this.t0 === null ? 0 : this.r.time - this.t0; }
  // meilleur à battre : les autres, et ceux qui sont déjà passés au volant
  get tete() { return [...this.table, ...this.runs.filter((q) => q.t)].reduce((b, q) => (!b || q.t < b.t ? q : b), null); }
  step(dt) {
    const { r, P, T } = this; if (this.R.done) return; if (this.pause > 0) { this.pause -= dt; P.vx = P.vy = 0; P.ctl.gas = P.ctl.brake = 0; if (this.pause <= 0) r.emit('go', {}); return; }
    if (this.t0 === null) this.t0 = r.time - dt; this.vmax = Math.max(this.vmax, P.vf); const h = P.surf === 4 || P.surf === 5 || P.surf === 11; if (h && !this.dehors) this.sorties++; this.dehors = h;
    if (this.k < POSTES && P.prog >= this.postes[this.k]) { const t = this.t, b = this.tete, d = b ? t - b.L[this.k] : null, pl = 1 + this.table.filter((q) => q.L[this.k] < t).length; this.L.push(t); this.k++; r.emit('poste', { k: this.k, t, d, pl, alt: T.mont.metres(P.el || 0) }); }
    if (P.prog >= this.but) this.arrivee(); else if (P.dead) this.fini(null);
  }
  arrivee() { const P = this.P, t = this.t - (P.prog - this.but) / Math.max(5, P.vf); this.fini(t); }
  abandon() { while (!this.R.done) this.fini(null); }
  fini(t) {
    const { r, P } = this; this.runs.push({ name: this.noms[this.who], t, L: this.L.slice(), moi: true, sorties: this.sorties, vmax: this.vmax, i: this.who }); r.emit('sommet', { t, name: this.noms[this.who] });
    if (++this.who < this.noms.length) { const h = this.home; Object.assign(P, { x: h.x, y: h.y, a: h.a, px: h.x, py: h.y, pa: h.a, i: h.i, prog: h.prog, base: h.prog, el: 0, vx: 0, vy: 0, vf: 0, vl: 0, w: 0, spin: 0, z: 0, pz: 0, vz: 0, air: false, nitro: 70, hp: P.hpMax, dead: false }); this.debut(); this.pause = 3; r.emit('atoi', { name: this.noms[this.who] }); return; }
    this.who = this.noms.length - 1; const C = this.classement(), m = C.findIndex((q) => q.moi) + 1, e = C[m - 1], seul = this.noms.length < 2; if (!seul) { const V = C.filter((q) => q.moi); this.R.end(!!V[0].t, V[0].t ? `${V[0].name} au sommet` : 'Personne en haut', V[0].t ? fmtTime(V[0].t) : ''); return; }
    this.pos = m; this.R.end(!!e.t, !e.t ? 'Abandon' : this.o.essai ? fmtTime(e.t) : m === 1 ? 'Roi de la montagne' : `${m}e au sommet`, !e.t ? 'La montagne attendra' : this.o.essai ? 'montée d\'essai' : `${fmtTime(e.t)}${m > 1 ? `, à ${(e.t - C[0].t).toFixed(2).replace('.', ',')} s` : ''}`);
  }
  classement() { return [...this.table, ...this.runs].sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9)).map((q, i, L) => ({ ...q, pos: i + 1, d: q.t && i ? q.t - L[0].t : 0 })); }
  hud() { const P = this.P, T = this.T, a = Math.round(T.mont.metres(P.el || 0) / 5) * 5, p = Math.round(T.pente[P.i] * 100), air = Math.round((1 - T.mont.air(P.el || 0)) * 100), b = this.tete; return [{ t: fmtTime(this.t), sub: this.noms.length > 1 ? this.noms[this.who] : b ? `à battre ${fmtTime(b.t)}` : 'montée d\'essai', p: clamp01(P.prog / this.but), big: true }, { t: `${a.toLocaleString('fr-FR')} m`, sub: `pente ${p} %${air > 2 ? `, moteur −${air} %` : ''}` }]; }
}
