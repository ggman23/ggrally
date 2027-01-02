// La revue : tous les passages d'un même parcours rejoués ensemble, à partir de leurs fantômes. Chaque voiture est une vraie
// voiture de la course, posée à chaque instant là où elle était. On sait ainsi qui a gagné du temps, où, et combien. Sans DOM.
import { clamp, clamp01, damp, lerp, rng, vnoise, wrapAngle } from './util.js';
import { DT, Ghost, encode } from './ghost.js';
import { PAS, decouper, points } from './telemetrie.js';
import { lapTime, makeProfile } from './ai.js';
import { arriveeDe, departDe } from './ligne.js';
import { effets } from './col.js';
import { portesDe } from './portes.js';

// d'où à où l'on court, en distance parcourue depuis la ligne de départ
export const etendue = (T, laps) => (T.mont ? [departDe(T), arriveeDe(T)] : [0, T.len * laps]);
const tour = (T, s) => ((s % T.len) + T.len) % T.len;

// --- le passage d'un pilote artificiel --------------------------------------------------------------
// Son temps est connu, pas sa course : on lui en invente une, plausible, qui dure exactement ce temps. Meilleur ici, moins bon là.
// `arrets` : [[distance, secondes]…], les pas de tir et les portes ratées.
export function fantomeCalcule(T, st, laps, temps, { seed = 1, arrets = [], skill = 0.9, portes = false } = {}) {
  const [dep, but] = etendue(T, laps), prof = makeProfile(T, st, skill), P = portes ? portesDe(T).line : T.line, ds = T.ds, i0 = Math.round((dep - 7.5) / ds), nb = Math.ceil(but / ds) - i0, w = (i) => ((i % T.n) + T.n) % T.n, R = rng(seed), ph = R() * 900, am = 0.045 + 0.1 * (1 - skill);
  // ce qui reste au moteur une fois payés la pente, l'altitude et l'air
  const pousse = (i, p, v, top) => { if (!T.pente) return st.acc * Math.max(0.03, 1.1 - (v / top) ** 2.2); const A = st.acc * (T.mont?.air ? 1 - (1 - T.mont.air(T.el[i])) * (st.air ?? 1) : 1), g = (T.grav || 8) * p; return A * Math.max(0, 1.12 - (v / top) ** 2.2) - Math.min(g, A * 0.7) - 0.045 * v; };
  const Q = new Float64Array(nb + 1); let v = 0.6, t = 0; for (let k = 0; k < nb; k++) { const i = w(i0 + k), p = T.pente ? T.pente[i] : 0, top = st.vmax * (p ? effets(p) : 1), f = 1 + am * (vnoise(ph + (k * ds) / 90, 2.5, seed & 1023) - 0.5) * 2; v = Math.max(4, Math.min(prof[i] * f, Math.sqrt(Math.max(4, v * v + 2 * ds * pousse(i, p, v, top))))); t += ds / v; Q[k + 1] = t; }
  const A = arrets.slice().sort((a, b) => a[0] - b[0]), pause = A.reduce((s, a) => s + a[1], 0), z = Math.max(0, but / ds - i0), jn = Math.min(nb - 1, Math.floor(z)), fin = lerp(Q[jn], Q[jn + 1], z - jn), K = Math.max(0.2, temps - pause) / fin;
  const X = [], Y = [], C = []; let k = 0, n = 0, plus = 0; for (let t = 0; t <= temps + 2 * DT; t += DT) {
    // à l'arrêt, le temps passe et la voiture ne bouge pas
    let u = t - plus; while (n < A.length) { const q = clamp(A[n][0] / ds - i0, 0, nb), a = lerp(Q[Math.floor(q)], Q[Math.min(nb, Math.floor(q) + 1)], q % 1) * K; if (u <= a) break; if (u < a + A[n][1]) { u = a; break; } plus += A[n][1]; u -= A[n][1]; n++; }
    while (k < nb - 1 && Q[k + 1] * K < u) k++; const f = clamp((u / K - Q[k]) / Math.max(1e-6, Q[k + 1] - Q[k]), 0, 1), s = (i0 + k + f) * ds + Math.max(0, u / K - Q[nb]) * v, i = w(i0 + k), m = T.hw[i] - 1.2, o = clamp(lerp(P[i], P[w(i + 1)], f) + 0.9 * (vnoise(ph + 300 + s / 70, 7.5, seed & 1023) - 0.5), -m, m), p = T.at(tour(T, s), o);
    X.push(p.x); Y.push(p.y); C.push(wrapAngle(p.a));
  }
  return encode(X, Y, C, 0);
}

// --- le parcours en tronçons -------------------------------------------------------------------------
// Un tronçon par virage ; sur une longue route, une douzaine de groupes de virages ; dans un cumul, un par circuit.
// [{ nom, de, a, tour, k }] : `k` est le même d'un tour à l'autre
export const MAXI = 16;
function base(T, st) {
  if (T.cumul) { const C = T.cumul, L = []; for (const g of C.segs) { const d = L[L.length - 1]; if (d && (d.s === g.s || (!g.s && L.length > 1 && g === C.segs[C.segs.length - 1]))) d.a = (g.de + g.nb) * T.ds; else L.push({ s: g.s, nom: C.subs[g.s].def.name, de: g.de * T.ds, a: (g.de + g.nb) * T.ds }); } return L; }
  let L = []; try { const J = new Float32Array(T.n), n = points(T), v = new Float32Array(n); lapTime(T, st, 0.95, J); for (let k = 0; k < n; k++) { const i = Math.min(T.n - 2, Math.floor((k * PAS) / T.ds)); v[k] = T.ds / Math.max(1e-4, J[i + 1] - J[i]); } L = decouper(T, { t: new Float32Array(n), v }).map((q) => ({ nom: q.nom, num: q.num, de: q.de * PAS, a: q.a * PAS })); } catch { L = []; }
  if (L.length > MAXI) { const M = Math.ceil(L.length / 12), G = []; for (let i = 0; i < L.length; i += M) { const q = L.slice(i, i + M), a = q[0].num[0], b = q[q.length - 1].num.at(-1); G.push({ nom: a === b ? `Virage ${a}` : `Virages ${a} ${b === a + 1 ? 'et' : 'à'} ${b}`, de: q[0].de, a: q[q.length - 1].a }); } L = G; }
  if (L.length < 2) { const n = clamp(Math.round(T.len / 260), 3, 10); L = Array.from({ length: n }, (_, i) => ({ nom: `Partie ${i + 1} sur ${n}`, de: (T.len * i) / n, a: (T.len * (i + 1)) / n })); }
  L[0].de = 0; L[L.length - 1].a = T.len; return L;
}
export function troncons(T, laps, st) {
  const [dep, but] = etendue(T, laps), B = base(T, st), L = []; if (T.mont) { const z = dep > but ? dep - T.len : dep; for (const q of B) { const de = Math.max(q.de, z), a = Math.min(q.a, but); if (a - de > 30) L.push({ nom: q.nom, de, a, tour: 0 }); else if (L.length && a > de) L[L.length - 1].a = a; } L[0].de = z; L[L.length - 1].a = but; } else for (let l = 0; l < laps; l++) for (const q of B) L.push({ nom: q.nom, de: l * T.len + q.de, a: l === laps - 1 && q.a >= T.len - 0.01 ? but : l * T.len + q.a, tour: l });
  const n = T.mont ? L.length : B.length; return L.map((q, i) => ({ ...q, k: i % n }));
}

// --- la revue -----------------------------------------------------------------------------------------
// L : pour chaque voiture de la course, { str | ghost, nom, teinte, time : temps officiel ou null, pen : [[distance, secondes]…] comptées à l'arrivée, eng : ses voitures circuit par circuit }
export const PASR = 4, TRAINE = 3.2;
export class Revue {
  constructor(r, L, { laps = 1, suivi = -1, course = false } = {}) {
    const T = (this.T = r.track); this.r = r; this.laps = laps; this.course = course; [this.dep, this.but] = etendue(T, laps); if (this.dep > this.but) this.dep -= T.len; this.S = troncons(T, laps, r.cars[0].st); this.S.forEach((q, i) => (q.i = i)); this.n = Math.ceil((this.but - this.dep) / PASR);
    this.P = L.map((q, i) => this.lire(q, r.cars[i], i)); this.fin = Math.max(...this.P.map((p) => Math.min(p.raw, p.g.end))) + TRAINE; this.t = 0; this.vit = 1; this.joue = true; this.recale = false; this.j = 0; this.fini = false; this.M = [];
    this.ref = this.meilleur(); this.choisi = suivi >= 0; this.f = suivi >= 0 ? suivi : this.ref; r.revue = this; r.countdown = -1; r.time = 0; this.poser(0, true);
  }
  // en course, chacun passe la ligne de départ à son tour ; et comme on ne relève que toutes les deux dixièmes, on recale sur le vrai temps
  lire(q, c, i) {
    const g = q.ghost || new Ghost(q.str, this.T), t = new Float32Array(this.n + 1); if (!g.ok) throw new Error('fantôme illisible'); for (let k = 0; k <= this.n; k++) t[k] = k ? g.timeAt(Math.min(this.but, this.dep + k * PASR)) ?? Infinity : this.course ? Math.max(0, g.timeAt(this.dep) ?? 0) : 0; const m = g.n - 1; let raw = t[this.n]; const du = (q.time ?? 0) - (q.pen || []).reduce((s, a) => s + a[1], 0); if (raw < Infinity && du > 0 && Math.abs(du - raw) < 0.4) { const z = du / raw; for (let k = 0; k <= this.n; k++) t[k] *= z; raw = t[this.n]; }
    const u = g.at(g.end - 0.05), vfin = u.v, o = this.T.offsetAt(g.I[m], g.X[m], g.Y[m]); return { ...q, i, c, g, t, raw, time: q.time ?? null, pen: q.pen || [], bout: g.P[m], vfin, off: clamp(o, -this.T.hw[g.I[m]], this.T.hw[g.I[m]]), ec: 0, s: 0, u: 0 };
  }
  // celui qui a le meilleur temps officiel, sinon celui qui va le plus loin
  meilleur() { const P = this.P; return P.reduce((a, p) => { const b = P[a], x = p.time ?? 1e9, y = b.time ?? 1e9; return x < y || (x === y && p.bout > b.bout && p.time === null) ? p.i : a; }, 0); }
  // l'instant où l'on passe à la distance s ; Infinity si l'on n'y est jamais arrivé
  passe(i, s) { const p = this.P[i], x = clamp((s - this.dep) / PASR, 0, this.n), k = Math.min(this.n - 1, Math.floor(x)), a = p.t[k], b = p.t[k + 1]; if (s >= this.but - 1e-3) return p.raw; return b === Infinity ? (x - k < 1e-6 ? a : Infinity) : a + (b - a) * (x - k); }
  // les secondes de pénalité prises jusque-là, quand elles ne sont comptées qu'à l'arrivée
  penal(i, s) { let t = 0; for (const [d, n] of this.P[i].pen) if (d <= s) t += n; return t; }
  distance(i, t) { const g = this.P[i].g, f = clamp((t - g.t0) / DT, 0, g.n - 1), k = Math.min(g.n - 2, Math.floor(f)); return g.P[k] + (g.P[k + 1] - g.P[k]) * (f - k); }
  tronconA(s) { const S = this.S; for (let i = 0; i < S.length; i++) if (s < S[i].a) return i; return S.length - 1; }
  // temps mis par chacun dans un tronçon
  duree(i, q) { const a = this.passe(i, q.de), b = this.passe(i, q.a); return b === Infinity ? null : b - a + this.penal(i, q.a) - this.penal(i, q.de); }

  // --- avancer, s'arrêter, aller ailleurs
  step(dt) { if (!this.joue || this.fini) { this.poser(0); return; } this.t = Math.min(this.fin, this.t + dt * this.vit); if (this.t >= this.fin) { this.fini = true; this.joue = false; } this.poser(dt * this.vit); }
  aller(t) { this.t = clamp(t, 0, this.fin); this.fini = this.t >= this.fin; this.der = undefined; this.poser(0, true); }
  // à la distance s de la voiture suivie
  allerA(s) { const t = this.passe(this.f, clamp(s, this.dep, this.but)); this.aller(t === Infinity ? this.fin : t); }
  suivre(i) { const s = this.P[this.f].s, loc = this.recale; this.f = i; this.choisi = true; if (loc) { const t = this.passe(i, Math.max(this.dep, s)); if (t < Infinity) this.t = t; } this.der = undefined; this.poser(0, true); }
  // « ensemble à chaque virage » : tout le monde repart en même temps au début de chaque tronçon
  recaler(on) { this.recale = on; this.poser(0, true); }
  // l'instant propre à chaque voiture, quand celle qu'on suit en est à `t`
  local(i) { if (!this.recale) return this.t; const q = this.S[this.j], a = this.passe(i, q.de); return a === Infinity ? null : a + this.t - this.passe(this.f, q.de); }

  // pose toutes les voitures ; `net` : on vient de sauter ailleurs, rien ne glisse
  poser(dt, net = false) {
    const r = this.r, T = this.T; r.time = this.t; this.sf = this.distance(this.f, this.t); this.j = this.tronconA(this.sf);
    for (const p of this.P) { const t = this.local(p.i); if (t === null) { p.c.out = true; p.s = -1e9; continue; } p.u = t; this.bouger(p, t); }
    // dans un cumul, seuls ceux du même circuit se voient
    if (T.cumul) { const C = T.cumul, k = (c) => (c.prog < 3 ? 0 : C.segs[C.segOf[c.i]].s), f = this.P[this.f].c, kf = k(f); for (const p of this.P) if (!p.c.out) p.c.out = p.c !== f && k(p.c) !== kf; T.vers(f.i); for (const p of this.P) if (!p.c.out) this.engin(p, k(p.c)); }
    this.ecarter(dt, net); this.classer(); for (const p of this.P) { const c = p.c; if (net) { c.px = c.x; c.py = c.y; c.pa = c.a; c.pz = c.z; } } if (!this.choisi && this.P[this.f].fini && !this.recale) this.suiteAuto();
  }
  bouger(p, t) {
    const { g, c } = p, T = this.T; c.px = c.x; c.py = c.y; c.pa = c.a; c.pz = c.z = 0; c.out = false; p.fini = t >= p.raw; const e = 0.09, dehors = t > g.end - 0.02;
    if (dehors) { // après la ligne, on roule encore un peu sur son élan
      const k = 0.75, x = t - g.end, bout = T.mont ? Math.min(T.len - 4, T.col ? (T.mont.fin ?? T.n) * T.ds + 60 : 1e9) : 1e9, d = p.time === null && p.raw === Infinity ? 0 : (p.vfin / k) * (1 - Math.exp(-k * x)), s = Math.min(bout, p.bout + d), q = T.at(tour(T, s), p.off); c.x = q.x; c.y = q.y; c.a = q.a; c.i = q.i; p.s = s; c.vf = p.raw === Infinity || s >= bout ? 0 : p.vfin * Math.exp(-k * x); c.w = 0; c.vx = Math.cos(c.a) * c.vf; c.vy = Math.sin(c.a) * c.vf; c.ctl.gas = 0; c.ctl.brake = c.vf > 2 ? 1 : 0; c.ctl.steer = 0; c.slip = 0;
    } else {
      const A = { ...g.at(t - e) }, B = { ...g.at(t + e) }, o = g.at(t), h = (Math.min(g.end, t + e) - Math.max(g.t0, t - e)) || 1, vx = (B.x - A.x) / h, vy = (B.y - A.y) / h, v = Math.hypot(vx, vy) * (Math.cos(o.a) * vx + Math.sin(o.a) * vy < -0.5 ? -1 : 1);
      c.x = o.x; c.y = o.y; c.a = o.a; c.i = o.i; c.vx = vx; c.vy = vy; c.vf = v; c.w = clamp(wrapAngle(B.a - A.a) / h, -3, 3); p.s = this.distance(p.i, t); const ac = (g.at(t + 0.3).v - g.at(t - 0.3).v) / 0.6; c.ctl.gas = v > 1 && ac > -6 ? 1 : 0; c.ctl.brake = ac < -9 && v > 3 ? 1 : 0; c.ctl.steer = clamp(c.w * 0.5, -1, 1); const gl = v > 9 ? Math.abs(wrapAngle(Math.atan2(vy, vx) - o.a)) : 0; c.slip = clamp01((gl - 0.12) * 3.2);
    }
    c.prog = p.s; c.lap = clamp(Math.floor(p.s / T.len), 0, this.laps); c.finished = p.fini; c.finishTime = p.time ?? 0; c.el = T.elAt ? T.elAt(c.i, c.x, c.y, c.el) : 0; c.surf = T.surfaceAt(c.x, c.y, c.i);
  }
  // parties du même point, les voitures se confondraient : quand plusieurs sont au même endroit, elles s'écartent sur la largeur de la route
  ecarter(dt, net) {
    const L = this.P.filter((p) => !p.c.out).sort((a, b) => b.s - a.s || a.i - b.i), T = this.T; for (let a = 0; a < L.length;) {
      let b = a + 1; while (b < L.length && L[b - 1].s - L[b].s < 3.4) b++; const G = L.slice(a, b).sort((x, y) => x.i - y.i), c = L[a].c, hw = T.hw[c.i], n = G.length, pas = n > 1 ? Math.min(2.3, (2 * hw - 2) / (n - 1)) : 0; G.forEach((p, k) => { const o = T.offsetAt(p.c.i, p.c.x, p.c.y), v = n > 1 ? clamp(o + (k - (n - 1) / 2) * pas, -hw + 1, hw - 1) - o : 0; p.ec = net ? v : damp(p.ec, v, n > 1 ? 3 : 1.4, dt); }); a = b;
    }
    for (const p of L) if (Math.abs(p.ec) > 0.01) { const c = p.c; c.x -= T.ty[c.i] * p.ec; c.y += T.tx[c.i] * p.ec; }
  }
  engin(p, k) { if (!p.eng) return; const car = p.eng[k % p.eng.length]; if (car && car !== p.c.car) { Object.assign(p.c, { car, len: car.len, wid: car.wid }); this.r.events.push({ type: 'engin', car: p.c, muet: true }); } }

  // --- qui est devant, de combien. L'écart est celui du chronomètre : le temps écoulé depuis que le premier est passé là
  classer() {
    const P = this.P, base = this.recale ? (i) => this.passe(i, this.S[this.j].de) : () => 0, tete = P.slice().filter((p) => p.s > -1e8).sort((a, b) => b.s - a.s)[0]; for (const p of P) { if (p.s < -1e8) { p.d = Infinity; continue; } p.out = p.raw === Infinity && p.u >= p.g.end - 0.3; }
    const off = (p) => p.raw + this.penal(p.i, this.but), devant = (a, b) => { const fa = a.fini && !this.recale, fb = b.fini && !this.recale; if (fa && fb) return (a.time ?? off(a)) - (b.time ?? off(b)); if (fa !== fb && !P.some((p) => p.pen.length)) return fa ? -1 : 1; return 0; }, s0 = tete.s;
    for (const p of P) if (p.d !== Infinity || p.s > -1e8) { const t = this.passe(tete.i, p.s); p.d = p === tete ? 0 : Math.max(0, p.u - base(p.i) - (t - base(tete.i))); if (!Number.isFinite(p.d)) p.d = 0; if (!this.recale) p.d += this.penal(p.i, p.s) - this.penal(tete.i, p.s); if (p.s <= this.dep + 1) p.d = 0; }
    if (!this.recale && P.every((p) => p.fini || p.out)) { const m = Math.min(...P.filter((p) => p.fini).map((p) => p.time ?? off(p))); for (const p of P) p.d = p.fini ? (p.time ?? off(p)) - m : Infinity; }
    this.L = P.slice().sort((a, b) => (a.out ? 1 : 0) - (b.out ? 1 : 0) || devant(a, b) || a.d - b.d || b.s - a.s || a.i - b.i); const m = this.L[0].d; if (m && Number.isFinite(m)) for (const p of P) p.d -= m; this.tete = s0; this.r.order = this.L.map((p) => p.c); this.L.forEach((p, k) => (p.c.pos = k + 1));
  }
  // sans pilote choisi, on suit celui qui mène parmi ceux qui roulent encore
  suiteAuto() { const q = this.L.find((p) => !p.fini && !p.out); if (q && q.i !== this.f) { this.f = q.i; this.der = undefined; } }

  // --- le bilan
  // pour chaque tronçon : le temps de chacun et le plus rapide. `t` : un tour, ou null pour tous les tours ensemble
  table(t = null) {
    const K = new Map(); for (const q of this.S) { if (t !== null && q.tour !== t) continue; let e = K.get(q.k); if (!e) K.set(q.k, (e = { k: q.k, nom: q.nom, i: q.i, D: this.P.map(() => 0) })); this.P.forEach((_, i) => { const d = this.duree(i, q); e.D[i] = d === null || e.D[i] === null ? null : e.D[i] + d; }); }
    return [...K.values()].map((e) => { const m = Math.min(...e.D.map((d) => d ?? 1e9)); return { ...e, min: m < 1e9 ? m : null, b: e.D.indexOf(m) }; });
  }
  // là où `i` a perdu (ou gagné) le plus face à `j` : [{ nom, d, i }], du plus cher au moins cher
  pertes(i, j, t = null) { return this.table(t).filter((e) => e.D[i] !== null && e.D[j] !== null).map((e) => ({ nom: e.nom, k: e.k, i: e.i, d: e.D[i] - e.D[j] })).sort((a, b) => b.d - a.d); }
  // l'écart de `i` avec `j` tout au long du parcours, positif quand `i` est derrière
  courbe(i, j, n = 200) { const O = new Float32Array(n + 1).fill(NaN); for (let k = 0; k <= n; k++) { const s = this.dep + ((this.but - this.dep) * k) / n, a = this.passe(i, s), b = this.passe(j, s); if (a < Infinity && b < Infinity) O[k] = a - b + this.penal(i, s) - this.penal(j, s); } return O; }
  // ce qu'il faut dire quand la voiture suivie sort d'un tronçon : son écart de temps avec celui à qui on la compare
  rival() { const o = this.P.filter((p) => p.i !== this.f && p.time !== null).sort((a, b) => a.time - b.time); return this.f !== this.ref ? this.ref : o.length ? o[0].i : -1; }
  annonce() {
    const j = this.j, av = this.der; this.der = j; if (av === undefined || av === j) return null; const q = this.S[av], v = this.rival(); if (v < 0 || j !== av + 1) return null; const a = this.duree(this.f, q), b = this.duree(v, q); return a === null || b === null ? null : { q, i: this.f, v, d: a - b };
  }
}
