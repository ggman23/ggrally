// Embranchements : la petite route compte comme un bout de la grande. On y avance au prorata, les adversaires la prennent
// ou non selon leur tempérament, et l'on compare ce que chacun y a gagné. Aucun rendu ici.
import { clamp, clamp01, lerp, smooth, wrapAngle } from './util.js';
import { makeProfile } from './ai.js';
import { thing } from './things.js';
import { veutJoker } from './rallycross.js';

const SOL = 2; // terre
// appelé par buildTrack : complète le circuit
export function poserFourches(T) {
  const { n, ds, def, reverse } = T, mod = (i) => ((i % n) + n) % n; T.fourches = T.cuts.map((c, k) => {
    const f = def.fourches[k], P = reverse ? c.pts.slice().reverse() : c.pts, L = [0]; for (let i = 1; i < P.length; i++) L.push(L[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1])); const len = L[L.length - 1], i0 = T.nearestIdx(...P[0]), i1 = T.nearestIdx(...P[P.length - 1]), span = mod(i1 - i0), cx = P.reduce((s, p) => s + p[0], 0) / P.length, cy = P.reduce((s, p) => s + p[1], 0) / P.length, R = Math.max(...P.map((p) => Math.hypot(p[0] - cx, p[1] - cy))) + c.w + 4;
    const F = { k, nom: f.nom, dit: f.dit, w: c.w, P, L, len, i0, i1, span, long: span * ds };
    // où l'on en est sur la petite route : part parcourue, écart au milieu ; null si l'on n'y est pas
    F.sur = (x, y) => { if (Math.abs(x - cx) > R || Math.abs(y - cy) > R || (T.routeAt || T.roadAt)(x, y) < 0.3) return null; let b = 1e9, r = null; for (let i = 0; i < P.length - 1; i++) { const [ax, ay] = P[i], dx = P[i + 1][0] - ax, dy = P[i + 1][1] - ay, l2 = dx * dx + dy * dy, t = clamp01(((x - ax) * dx + (y - ay) * dy) / l2), d = Math.hypot(x - ax - dx * t, y - ay - dy * t); if (d < b) { b = d; const l = Math.sqrt(l2); r = { f: (L[i] + t * l) / len, tx: dx / l, ty: dy / l, d }; } } return b < c.w + 2 ? r : null; };
    F.at = (f, o = 0) => { const s = clamp01(f) * len; let i = 0; while (i < L.length - 2 && L[i + 1] < s) i++; const t = (s - L[i]) / (L[i + 1] - L[i]), [ax, ay] = P[i], [bx, by] = P[i + 1], l = Math.hypot(bx - ax, by - ay), ux = (bx - ax) / l, uy = (by - ay) / l; return { x: lerp(ax, bx, t) - uy * o, y: lerp(ay, by, t) + ux * o, a: Math.atan2(uy, ux) }; };
    { const a = F.at(0.3), i = i0, z = wrapAngle(Math.atan2(a.y - T.py[i], a.x - T.px[i]) - Math.atan2(T.ty[i], T.tx[i])), b = mod(i0 + Math.round(span * 0.3)), y = wrapAngle(Math.atan2(T.py[b] - T.py[i], T.px[b] - T.px[i]) - Math.atan2(T.ty[i], T.tx[i])); F.cote = wrapAngle(z - y) > 0 ? 1 : -1; } // la petite route part à droite (1) ou à gauche (−1) de la grande
    F.pieges = (f.pieges || []).map(([g, u, o]) => ({ g, f: reverse ? 1 - u : u, o: reverse ? -o : o })); return F;
  });
  T.iceSpots ||= []; const sec = T.iceSpots.filter((q) => !T.fourches.some((F) => Math.hypot(q.x - T.px[F.i0], q.y - T.py[F.i0]) < 14)); T.iceSpots = sec;
  for (const F of T.fourches) for (const p of F.pieges) { const q = F.at(p.f, p.o); if (p.g === 'flaque') T.iceSpots.push({ x: q.x, y: q.y, r: 3.1, a: q.a, branche: true }); if (p.g === 'bosse') T.ramps.push({ s: F.i0 * ds, x: q.x, y: q.y, a: q.a, w: F.w * 2 - 2.4, l: 5.5, branche: true }); }
  T.iceAt = (x, y) => T.iceSpots.some((q) => (x - q.x) ** 2 + (y - q.y) ** 2 < q.r * q.r * 0.8);
  const seul = T.track; T.sur = null; T.track = (idx, x, y) => { T.sur = null; for (const F of T.fourches) { const u = mod(idx - F.i0); if (u > F.span + 16 && u < n - 16) continue; const q = F.sur(x, y); if (q) { T.sur = { F, ...q }; return mod(F.i0 + Math.round(q.f * F.span)); } } return seul(idx, x, y); };
  for (const F of T.fourches) F.voie = tracer(T, F); return T;
}
// les obstacles posés au bord ou au milieu des petites routes
export const obstacles = (T) => T.fourches.flatMap((F) => F.pieges.filter((p) => ['roc', 'fut'].includes(p.g)).map((p) => { const q = F.at(p.f, p.o); return thing(p.g === 'roc' ? 'rocher' : 'fut', q.x, q.y, p.g === 'roc' ? { fixe: true, r: 1.15 } : {}); }));

// --- les adversaires ----------------------------------------------------------------
const AV = 13, AP = 11; // échantillons de grande route avant et après, compris dans leur trajectoire
// le chemin d'un pilote qui coupe : de la grande route à la grande route, en contournant les pierres
function tracer(T, F) {
  const { n, ds } = T, mod = (i) => ((i % n) + n) % n, Q = []; for (let i = -AV; i <= -5; i += 2) { const j = mod(F.i0 + i), o = lerp(T.line[j], F.cote * (T.hw[j] - 3.4), smooth(-AV, -5, i)); Q.push([T.px[j] - T.ty[j] * o, T.py[j] + T.tx[j] * o]); }
  const m = Math.round(F.len / 4); for (let k = 0; k <= m; k++) { const f = k / m; if (f < 0.05 || f > 0.95) continue; let o = 0; for (const p of F.pieges) if (p.g === 'roc' || p.g === 'fut' || p.g === 'flaque') { const d = (f - p.f) * F.len, w = Math.exp(-((d / 7) ** 2)); o += w * (p.o > 0 ? -1 : 1) * Math.min(F.w - 2, p.g === 'flaque' ? 1.6 : 1.7); } const q = F.at(f, clamp(o, 1.8 - F.w, F.w - 1.8)); Q.push([q.x, q.y]); }
  for (let i = 4; i <= AP; i += 2) { const j = mod(F.i1 + i), o = T.line[j] * smooth(2, AP, i); Q.push([T.px[j] - T.ty[j] * o, T.py[j] + T.tx[j] * o]); }
  // pas constant, puis lissage léger
  const C = [0]; for (let i = 1; i < Q.length; i++) C.push(C[i - 1] + Math.hypot(Q[i][0] - Q[i - 1][0], Q[i][1] - Q[i - 1][1])); const M = Math.round(C[C.length - 1] / ds), px = new Float32Array(M), py = new Float32Array(M); for (let i = 0, k = 0; i < M; i++) { const s = (i / (M - 1)) * C[C.length - 1]; while (k < C.length - 2 && C[k + 1] < s) k++; const t = (s - C[k]) / (C[k + 1] - C[k]); px[i] = lerp(Q[k][0], Q[k + 1][0], t); py[i] = lerp(Q[k][1], Q[k + 1][1], t); }
  for (let it = 0; it < 4; it++) { const a = px.slice(), b = py.slice(); for (let i = 1; i < M - 1; i++) { px[i] = (a[i - 1] + 2 * a[i] + a[i + 1]) / 4; py[i] = (b[i - 1] + 2 * b[i] + b[i + 1]) / 4; } }
  const lk = new Float32Array(M), rs = new Uint8Array(M); for (let i = 0; i < M; i++) { const a = Math.max(0, i - 3), b = Math.min(M - 1, i + 3), u = Math.atan2(py[i] - py[a], px[i] - px[a]), v = Math.atan2(py[b] - py[i], px[b] - px[i]); lk[i] = i > 1 && i < M - 2 ? Math.abs(wrapAngle(v - u)) / (((b - a) * ds) / 2) : 0; rs[i] = T.roadAt(px[i], py[i]) > 0.3 ? SOL : 0; } return { n: M, ds, px, py, lk, rs };
}
// ce que valent les deux routes pour cette voiture, en secondes
export function comparer(T, F, st, skill = 0.9, prof = makeProfile(T, st, skill)) {
  let tl = 0; for (let k = -AV; k < F.span + AP; k++) tl += T.ds / Math.max(4, Math.min(st.vmax, prof[(((F.i0 + k) % T.n) + T.n) % T.n])); const v = profil(F, st, skill, prof, T); let tc = 0; for (let i = 0; i < F.voie.n; i++) tc += F.voie.ds / Math.max(4, Math.min(st.vmax * (F.voie.rs[i] ? 0.9 : 1), v[i])); return { court: tc, long: tl };
}
function profil(F, st, skill, prof, T) { const V = F.voie, v = makeProfile({ n: V.n, ds: V.ds, lk: V.lk, rs: V.rs }, st, skill * 0.96), fin = prof[(F.i1 + AP) % T.n], br = 18; let s = fin; for (let i = V.n - 1; i >= 0; i--) { s = Math.sqrt(s * s + 2 * br * V.ds); v[i] = Math.min(v[i], s); } return v; }
// Conduite sur une petite route. Rend vrai si elle a pris la main.
export function conduire(r, c, dt) {
  const T = r.track, A = c.ai, n = T.n, ctl = c.ctl; if (c.finished) return false; let q = A.fo;
  if (!q) { for (const F of T.fourches) { const u = (F.i0 - c.i + n) % n; if (u > AV + 14 || u < AV - 3 || A.foVu === F.k) continue; A.foVu = F.k; const p = (A.foP ||= [])[F.k] ||= { v: profil(F, c.st, c.skill ?? 0.9, A.prof, T), e: comparer(T, F, c.st, c.skill ?? 0.9, A.prof) }; const g = p.e.long - p.e.court; if (T.def.joker ? veutJoker(r, c) : r.R() < clamp(0.42 + g * 0.16 + ((c.aggr ?? 0.5) - 0.5) * 0.4 + (A.seed - 0.5) * 0.3, 0.12, 0.88)) A.fo = q = { F, v: p.v, k: 0 }; break; }
    if (!q) { if (A.foVu !== undefined && T.fourches.every((F) => F.k !== A.foVu || ((c.i - F.i0 + n) % n > 8 && (c.i - F.i0 + n) % n < n - AV - 20))) A.foVu = undefined; return false; } }
  if (!q.on) { const u = (q.F.i0 - c.i + n) % n; if (u > AV - 1 && u < n / 2) return false; q.on = true; }
  const V = q.F.voie; let b = 1e9, k = q.k; for (let i = Math.max(0, q.k - 4); i < Math.min(V.n, q.k + 16); i++) { const d = (V.px[i] - c.x) ** 2 + (V.py[i] - c.y) ** 2; if (d < b) { b = d; k = i; } } q.k = k; if (k > V.n - 5 || b > 18 * 18 || (b > 30 && !c.voie && T.roadAt(c.x, c.y) < 0)) { A.fo = null; A.laneT = 0; return false; }
  const vf = c.vf; if (A.rev > 0) { A.rev -= dt; ctl.gas = 0; ctl.brake = 1; ctl.turbo = false; ctl.steer = 0; return true; }
  const j = Math.min(V.n - 1, k + Math.max(2, Math.round((4.5 + Math.max(0, vf) * 0.3) / V.ds))), err = wrapAngle(Math.atan2(V.py[j] - c.y, V.px[j] - c.x) - c.a); let vt = 1e9; const h = Math.max(1, Math.round((vf * 0.1) / V.ds)); for (let i = 0; i <= h + 1; i++) vt = Math.min(vt, q.v[Math.min(V.n - 1, k + i)]); vt *= Math.min(1, c.band || 1) * Math.sqrt(Math.min(1, c.gm * (c.adh ?? 1)));
  // on ne double pas là-dedans : on suit
  for (const o of r.cars) { if (o === c || o.out || o.dead) continue; const dx = o.x - c.x, dy = o.y - c.y, av = dx * Math.cos(c.a) + dy * Math.sin(c.a); if (av > 1 && av < 9 + Math.max(0, vf - o.vf) * 0.6 && Math.abs(-dx * Math.sin(c.a) + dy * Math.cos(c.a)) < 2) vt = Math.min(vt, Math.max(3, o.vf + (av - 6) * 1.2)); }
  if (Math.abs(err) > 0.5) vt = Math.min(vt, 12); ctl.steer = clamp(err * 3.4, -1, 1); ctl.brake = vf > vt + 1.5 ? clamp((vf - vt) / 5, 0.25, 1) : 0; ctl.gas = vf < vt ? 1 : 0; ctl.turbo = ctl.fire = ctl.mine = false;
  if (Math.abs(vf) < 2.2 && r.time > 1.5) A.stuck += dt; else A.stuck = Math.max(0, A.stuck - dt * 2); if (A.stuck > 0.9 && !A.tried) { A.rev = 0.8; A.stuck = 1.1; A.tried = true; if (!c.voie) A.fo = null; } else if (A.stuck < 0.1) A.tried = false; if (A.stuck > 3.5) { A.stuck = 0; A.fo = null; r.reset(c); } return true;
}

// --- les comptes ----------------------------------------------------------------------
// Chaque passage est chronométré, de l'embranchement au point où les routes se rejoignent.
export class Compte {
  constructor(r) { this.r = r; this.T = r.track; this.E = new Map(r.racers.map((c) => [c, this.T.fourches.map(() => ({ t0: null, court: 0, vu: null }))])); this.S = this.T.fourches.map(() => ({ moi: [vide(), vide()], eux: [vide(), vide()] })); this.der = null; }
  // rend le passage que le joueur vient de finir, une seule fois
  step(dt) {
    const { T, r } = this, n = T.n; let out = null; for (const c of r.racers) { if (c.dead || c.finished) continue; const L = this.E.get(c); T.fourches.forEach((F, k) => { const e = L[k], u = (c.i - F.i0 + 10 + n) % n; if (e.t0 === null) { if (u < 24 && c.prog > 0) { e.t0 = r.time; e.court = 0; } return; } if (c.voie?.F === F) e.court += dt; if (u >= F.span + 16 && u < n - 20) { const t = r.time - e.t0, q = e.court > 0.8 ? 0 : 1, s = this.S[k][c.isPlayer ? 'moi' : 'eux'][q]; e.t0 = null; if (t > 60) return; if (!q) c.jokers = (c.jokers || 0) + 1; s.n++; s.t += t; s.m = Math.min(s.m, t); if (c.isPlayer) { const a = this.S[k].moi[1 - q], b = this.S[k].eux[1 - q], z = a.n ? a : b; out = this.der = { F, court: !q, t, d: z.n ? t - z.t / z.n : null, eux: !a.n }; } } else if (u > F.span + 40 && u < n - 20) e.t0 = null; }); } return out;
  }
  // le prochain embranchement devant le joueur, et à quelle distance
  devant(c, max = 95) { const T = this.T; for (const F of T.fourches) { const d = (((F.i0 - c.i + T.n) % T.n) * T.ds); if (d < max && d > 0) return { F, d }; } return null; }
  bilan() { return this.T.fourches.map((F, k) => ({ nom: F.nom, dit: F.dit, len: F.len, long: F.long, ...this.S[k] })); }
}
const vide = () => ({ n: 0, t: 0, m: 1e9 });
