// Le biathlon : on roule jusqu'au pas de tir, on s'arrête, on tire sur cinq cibles, on repart jusqu'au suivant.
// Une cible manquée se paie selon la règle choisie : une minute, une balle de pioche, ou un tour d'anneau. Les pas de tir
// ne dépendent que du circuit, de son sens et de la distance : les mêmes pour tout le monde. Sans DOM.
import { clamp, clamp01, lerp, rng, smooth, wrapAngle } from './util.js';
import { lapTime } from './ai.js';
import { tempsLigne } from './ligne.js';

export const CIBLES = 5, PIOCHE = 3, MINUTE = 60, ANNEAU = 9; // cinq cibles, trois balles de pioche, soixante secondes, neuf secondes par tour d'anneau
export const REGLES = {
  minute: { nom: 'Une minute par faute', court: 'une minute par faute', dit: 'cinq balles ; chaque cible manquée ajoute une minute à ton temps' },
  pioche: { nom: 'La pioche', court: 'avec la pioche', dit: 'trois balles de pioche par tir, à charger une par une ; une cible encore debout, c\'est un tour d\'anneau' },
  anneau: { nom: 'L\'anneau', court: 'avec l\'anneau', dit: 'cinq balles ; chaque cible manquée se paie tout de suite, d\'un tour d\'anneau' },
};
export const regleDe = (r) => (REGLES[r] ? r : 'minute');
export const TIRS = [2, 4]; // nombre de tirs proposés
export const ECART_C = 5.2; // d'une cible à l'autre ; l'unité est le rayon utile d'une cible au tir couché
// couché : petites cibles, arme posée. Debout : cibles plus grosses, mais tout bouge.
export const POSE = { couche: { nom: 'couché', r: 1, A: 1.5, W: 1 }, debout: { nom: 'debout', r: 1.7, A: 2.6, W: 1.6 } };
const INSTALLE = 1.1, CULASSE = 0.8, CHARGE = 2.4, PERTE = 5, BOX = 6.4, MIN = 170; // s'installer, réarmer, charger une balle de pioche ; freiner et repartir ; mètres entre deux places ; distance minimale entre deux tirs
const pose = (k) => (k % 2 ? 'debout' : 'couche');

// --- où l'on tire ---------------------------------------------------------------------------------
// la distance à courir, et d'où l'on part
const trajet = (T, laps, L) => (L ? [L.dep, L.long] : [0, T.len * laps]);
export const nbTirs = (D, n) => clamp(Math.floor(D / MIN) - 1, 1, n);
// { s, i, cote } : sur une portion droite, à l'air libre, loin de la ligne et des croisements
export function pasDeTir(T, laps, n, L = null) {
  const [dep, D] = trajet(T, laps, L), N = nbTirs(D, n), W = Math.min((0.34 * D) / (N + 1), T.big ? 420 : 130), S = [], w = (i) => ((i % T.n) + T.n) % T.n, C = T.cumul, O = T.ouv;
  const gene = new Uint8Array(T.n), barre = (i, a, b) => { for (let q = -Math.ceil(a / T.ds); q <= Math.ceil(b / T.ds); q++) gene[w(i + q)] = 1; };
  if (O) { for (const t of O.tunnels) barre(t.a, 20, t.m * T.ds + 30); for (const q of O.noeuds) for (const i of [q.i, q.j]) barre(i, 26, 34); } for (const F of T.fourches || []) barre(F.i0, 24, F.span * T.ds + 24); if (C) for (const g of C.segs) barre(g.de, 90, 60);
  for (let k = 1; k <= N; k++) {
    const but = dep + (D * k) / (N + 1); let bs = but, bc = 1e9;
    for (let d = -W; d <= W; d += Math.max(4, T.ds * 2)) {
      const s = but + d, l = L ? 1e9 : Math.min(...[s, s - T.len * Math.round(s / T.len)].map(Math.abs)); let c = (Math.abs(d) / W) * 0.5 + (l < (T.big ? 90 : 42) ? 6 : 0);
      for (let q = -46; q <= 26; q += 6) { const i = w(Math.floor((s + q) / T.ds)); c += Math.abs(T.k[i]) * 9 + (gene[i] ? 2 : 0); } if (c < bc) { bc = c; bs = s; }
    }
    const i = w(Math.floor(bs / T.ds)); S.push({ k: k - 1, s: bs, i, pose: pose(k - 1), cote: 1 });
  }
  return S;
}

// --- les pilotes artificiels ------------------------------------------------------------------------
const sk = (skill) => clamp01(((skill ?? 0.85) - 0.74) / 0.23);
// un tir entier, décidé d'avance : [{ dt, cible, ok, pioche }], ce qui reste debout, et le temps passé
export function planTir(skill, p, regle, R) {
  const q = sk(skill), P = p === 'couche' ? 0.8 + 0.14 * q : 0.72 + 0.18 * q, L = [], reste = []; let t = INSTALLE;
  const tirer = (cible, plus, pioche = false) => { const dt = plus + 1.5 + (0.75 - 0.45 * q) * R() * 2, ok = R() < P; L.push({ dt, cible, ok, pioche }); t += dt; return ok; };
  for (let i = 0; i < CIBLES; i++) if (!tirer(i, i ? 0 : 0.6)) reste.push(i);
  let u = 0; if (regle === 'pioche') while (reste.length && u < PIOCHE) { u++; if (tirer(reste[0], CHARGE, true)) reste.shift(); }
  const f = reste.length; if (regle !== 'minute') t += f * ANNEAU; return { L, reste, f, u, t };
}
// ce que coûtent à un pilote artificiel tous ses tirs : secondes et fautes. Sert aux temps calculés d'avance
export function tirsBot(skill, n, regle, R) { let t = 0, f = 0, u = 0; for (let k = 0; k < n; k++) { const q = planTir(skill, pose(k), regle, R); t += PERTE + q.t + (regle === 'minute' ? q.f * MINUTE : 0); f += q.f; u += q.u; } return { t, f, u }; }
// le temps qu'un bon tireur y laisse : une cible manquée tous les deux tirs
export const parTirs = (n, regle) => n * (PERTE + INSTALLE + 9.5 + 0.5 * { minute: MINUTE, pioche: CHARGE + 2, anneau: ANNEAU }[regleDe(regle)]);

// --- pendant la course ---------------------------------------------------------------------------------
export class Tirs {
  constructor(r, { n, regle }) {
    const T = r.track, L = r.ligne; this.r = r; this.regle = regleDe(regle); this.S = pasDeTir(T, r.laps, n, L); this.but = L ? L.but : T.len * r.laps; const D = trajet(T, r.laps, L)[1], st = (r.player || r.cars[0]).st;
    this.vm = D / Math.max(5, L ? tempsLigne(T, st, 0.9) : lapTime(T, st, 0.9) * r.laps); this.main = { dx: 0, dy: 0, tient: false, feu: false }; this.mener = (q, c, dt) => this.guide(c, dt);
    for (const c of r.racers) { c.pena = 0; c.tir = { k: 0, f: 0, u: 0, L: [], fc: 96 }; c.Rt = rng((r.seed0 * 69 + c.id * 7717 + 41) >>> 0); } this.marquer();
  }
  get n() { return this.S.length; }
  // le prochain pas de tir de cette voiture, et ce qui l'en sépare
  prochain(c) { return this.S[c.tir.k] || null; }
  dans(c) { const g = this.prochain(c); return g ? Math.max(0, g.s - c.prog) : null; }
  // le classement se fait au temps prévu à l'arrivée, fautes comprises : c'est lui qui décide, pas la place sur la route
  prevu(c) { if (c.finished) return c.finishTime; const q = c.guide === this.mener ? c.tir.q : null, reste = (this.n - c.tir.k) * 15 - (q ? Math.min(13, q.t) : 0); return Math.max(this.r.time, c.retard || 0) + c.pena + Math.max(0, this.but - c.prog) / this.vm + reste; }
  // secondes que `b` a de retard sur `a`
  ecart(a, b) { return this.prevu(b) - this.prevu(a); }
  // les deux prochains pas de tir du joueur, plantés au bord de la route
  marquer() {
    const r = this.r, T = r.track, C = T.cumul, c = r.player || r.cars[0], ou = (i) => (C ? C.segs[C.segOf[i]].s : 0), ici = c.prog < 3 ? 0 : ou(c.i); this.ici = ici; r.marks = r.marks.filter((m) => m.kind !== 'tir'); const vus = new Set();
    for (const g of this.S) { const cle = g.i; if (g.k < c.tir.k - 1 || ou(g.i) !== ici || vus.has(cle) || g.s - c.prog > T.len * 0.9) continue; vus.add(cle); const p = T.at(g.i * T.ds, 0); r.marks.push({ kind: 'tir', x: p.x, y: p.y, a: p.a, i: g.i, w: T.hw[g.i] * 2, cote: g.cote, on: g.k === c.tir.k, pose: g.pose }); }
  }
  step(dt) {
    const r = this.r, T = r.track, me = r.player || r.cars[0];
    for (const c of r.racers) {
      if (c.dead || c.out || c.guide) continue; const t = c.tir, v = Math.max(0, c.vf); t.fc += (98 + 78 * clamp01((v / c.st.vmax) * 0.85 + (c.boosting ? 0.3 : 0)) - t.fc) * (1 - Math.exp(-dt / 8)); // le cœur suit l'effort : lever le pied avant le tir le calme
      if (c.hors) { c.horsT -= dt; if (c.horsT <= 0 && !r.cars.some((o) => o !== c && !o.out && Math.hypot(o.x - c.x, o.y - c.y) < 4.6)) c.hors = false; }
      if (c.finished || c.trou > 0) continue; const g = this.prochain(c); if (!g) continue; const x = g.s - c.prog; if (x > 170 || x > (v * v) / 34 + 3 || (c.air && x > v * 0.5)) continue; this.entrer(c, g);
    }
    if (T.cumul && me.prog >= 3) { const C = T.cumul; if (C.segs[C.segOf[me.i]].s !== this.ici) this.marquer(); }
  }
  entrer(c, g) {
    const r = this.r, T = r.track, pris = new Set(r.racers.filter((o) => o !== c && o.guide === this.mener && o.tir.q.g === g).map((o) => o.tir.q.b)); let b = 0; while (pris.has(b)) b++; const v = Math.max(0, c.vf), box = Math.max(g.s - b * BOX, c.prog + Math.max(1, (v * v) / 90));
    c.tir.q = { g, b, ph: 'frein', s: c.prog, s0: c.prog, o0: T.offsetAt(c.i, c.x, c.y), v, box, t: 0, tp: 0, pose: g.pose, R: Array(CIBLES).fill(null), cible: 0, balles: CIBLES, pioche: this.regle === 'pioche' ? PIOCHE : 0, x: 0, y: 0, I: [], tours: 0 };
    c.guide = this.mener; c.hors = true; c.z = c.vz = 0; c.air = false; c.spin = 0; r.emit('tir', { k: 'arrive', car: c, n: g.k + 1, pose: g.pose });
  }
  guide(c, dt) {
    const q = c.tir.q, r = this.r, T = r.track; q.t += dt; q.tp += dt; for (const k of ['gas', 'steer', 'brake']) c.ctl[k] = 0; c.ctl.fire = c.ctl.turbo = c.ctl.mine = false; c.boosting = false; c.draft = 0;
    if (q.ph === 'frein') {
      const x = q.box - q.s, d = (q.v * q.v) / (2 * Math.max(0.4, x)); if (x > 0.25 && q.v > 0.2) { const roule = d < 17 && q.v < 7; q.v = roule ? Math.min(7, q.v + 6 * dt) : Math.max(Math.min(2.2, x * 3), q.v - Math.max(15, d) * dt); q.s = Math.min(q.box, q.s + q.v * dt); } else if (x > 0.25) { q.v = 0.4; } else { q.s = q.box; q.v = 0; this.phase(c, 'place'); }
      this.poser(c, q, dt); return;
    }
    c.vf = c.vl = c.vx = c.vy = c.w = c.slip = 0; c.tir.fc += (92 - c.tir.fc) * (1 - Math.exp(-dt / 15));
    if (q.ph === 'place') { if (q.tp >= INSTALLE) { this.phase(c, 'tir'); if (c.isPlayer && !c.auto) this.viserCible(c, 0, true); else { q.plan = planTir(c.skill, q.pose, this.regle, c.Rt); q.p = 0; q.att = q.plan.L[0].dt; } } return; }
    if (q.ph === 'tir') { if (q.plan) this.robot(c, q, dt); else this.joueur(c, q, dt); return; }
    if (q.ph === 'fini') { if (q.tp >= (c.isPlayer && !c.auto ? 0.75 : 0.3)) { if (q.tours) { this.phase(c, 'anneau'); q.tour = 0; r.emit('tir', { k: 'anneau', car: c, n: q.tours }); } else this.partir(c); } return; }
    if (q.ph === 'anneau') { const k = Math.floor(q.tp / ANNEAU); if (k > q.tour) { q.tour = k; r.emit('tir', { k: 'tour', car: c, n: q.tours - k }); } if (q.tp >= q.tours * ANNEAU) this.partir(c); }
  }
  phase(c, ph) { c.tir.q.ph = ph; c.tir.q.tp = 0; }
  // on suit la route, et on se range au bord
  poser(c, q, dt) {
    const T = this.r.track, hw = T.hw[c.i], f = smooth(q.s0, Math.max(q.s0 + 1, q.box - 5), q.s), p = T.at(((q.s % T.len) + T.len) % T.len, lerp(q.o0, q.g.cote * Math.max(0, hw - 1.35), f)), a = Math.hypot(p.x - c.x, p.y - c.y) > 0.02 ? Math.atan2(p.y - c.y, p.x - c.x) : c.a;
    c.vf = q.v; c.vl = c.w = c.slip = 0; c.vx = Math.cos(p.a) * q.v; c.vy = Math.sin(p.a) * q.v; c.a += wrapAngle((q.v > 2.5 ? a : p.a) - c.a) * Math.min(1, 9 * dt); c.x = p.x; c.y = p.y; c.z = c.gb = c.vb = 0;
    let di = p.i - c.i; if (di > T.n / 2) di -= T.n; if (di < -T.n / 2) di += T.n; c.i = p.i; if (T.vers) T.vers(p.i); if (T.el) c.el = T.elAt(p.i, c.x, c.y, c.el); this.r.advance(c, di, dt);
  }
  // --- le joueur : la visée flotte autour de la cible, au rythme du cœur ; retenir son souffle la calme, un temps
  viserCible(c, k, neuf = false) {
    const q = c.tir.q, R = c.Rt, P = POSE[q.pose]; if (neuf) { q.souffle = 1; q.calme = 1; q.air = 1; q.bat = 0; q.kick = 0; q.bx = R.range(-2.5, 2.5); q.by = R.range(1.5, 3); q.F = [0, 1, 2, 3].map(() => R() * 6.28); q.h = 0; } else q.bx -= (k - q.cible) * ECART_C;
    q.cible = k; q.wx = R.range(-1, 1) * P.W; q.wy = R.range(-1, 1) * P.W * 0.7; q.pret = neuf ? 0.25 : q.pret;
  }
  joueur(c, q, dt) {
    const P = POSE[q.pose], m = this.main, R = c.Rt, t = c.tir, h = clamp01((t.fc - 95) / 80), f = (x) => 1 - Math.exp(-x * dt); q.h += dt;
    q.wx = clamp(q.wx + m.dx + (R() - 0.5) * 2.6 * P.W * Math.sqrt(dt), -4, 4); q.wy = clamp(q.wy + m.dy + (R() - 0.5) * 2 * P.W * Math.sqrt(dt), -4, 4); m.dx = m.dy = 0; q.wx *= 1 - 0.25 * dt; q.wy *= 1 - 0.25 * dt; q.bx += (q.wx - q.bx) * f(7); q.by += (q.wy - q.by) * f(7);
    q.tient = m.tient; q.air = clamp01(q.air + (m.tient ? -dt / 3 : dt / 1.5)); q.calme += ((m.tient ? (q.air > 0.02 ? 0.36 : 1.35) : 1) - q.calme) * f(m.tient ? 4.5 : 5);
    q.bat += (dt * t.fc) / 60; if (q.bat >= 1) { q.bat -= 1; q.kick = (0.22 + 0.5 * h) * (q.pose === 'couche' ? 1 : 1.3); this.r.emit('tir', { k: 'coeur', car: c, h }); } q.kick *= Math.exp(-dt / 0.11);
    const A = P.A * (0.72 + 0.75 * h) * q.calme, [a, b, e, g] = q.F; q.x = q.bx + A * (0.8 * Math.sin(1.9 * q.h + a) + 0.33 * Math.sin(3.3 * q.h + b)); q.y = q.by + A * (0.68 * Math.sin(1.45 * q.h + e) + 0.33 * Math.sin(2.8 * q.h + g)) - q.kick;
    if (q.pret > 0) { q.pret -= dt; m.feu = false; if (q.pret <= 0) { q.pret = 0; q.charge = false; this.r.emit('tir', { k: 'pret', car: c }); } return; }
    if (!m.feu) return; m.feu = false; const ok = Math.hypot(q.x, q.y) <= P.r + 0.12; q.I.push({ x: q.x + q.cible * ECART_C, y: q.y, ok, t: q.h }); q.kick = 1.1; this.coup(c, q, q.cible, ok);
  }
  robot(c, q, dt) { q.att -= dt; if (q.att > 0) return; const e = q.plan.L[q.p++]; this.coup(c, q, e.cible, e.ok); if (q.ph === 'tir') q.att = q.plan.L[q.p].dt; }
  // une balle part : la cible tombe, ou pas
  coup(c, q, k, ok) {
    const pioche = q.balles === 0; if (pioche) { q.pioche--; c.tir.u++; } else q.balles--; if (ok) q.R[k] = true; else if (!pioche) q.R[k] = false; this.r.emit('tir', { k: 'coup', car: c, ok, pioche, cible: k });
    const debout = q.R.map((v, i) => (v === true ? -1 : i)).filter((i) => i >= 0), suite = q.balles > 0 ? CIBLES - q.balles : debout.length && q.pioche > 0 ? debout[0] : -1;
    if (suite < 0) { this.solder(c, q, debout.length); return; } if (!q.plan) { q.pret = CULASSE; if (q.balles === 0) { q.pret = CHARGE; q.charge = true; this.r.emit('tir', { k: 'charge', car: c, n: q.pioche }); } this.viserCible(c, suite); }
  }
  // le compte des fautes : tout de suite au chrono, au temps de chacun en course
  solder(c, q, f) {
    const r = this.r; q.f = f; c.tir.f += f; c.tir.L.push(f); q.tours = this.regle === 'minute' ? 0 : f; if (this.regle === 'minute' && f) { if (r.mode === 'chrono') r.time += f * MINUTE; else c.pena += f * MINUTE; } this.phase(c, 'fini'); r.emit('tir', { k: 'bilan', car: c, f, n: c.tir.k + 1, u: q.pioche, regle: this.regle });
  }
  partir(c) { const r = this.r; c.tir.k++; c.guide = null; c.horsT = 2.2; c.tir.q.ph = 'parti'; c.ai.stuck = c.ai.rev = 0; if (c.ai.wt) c.ai.wt = 0; r.emit('tir', { k: 'part', car: c, reste: this.n - c.tir.k }); if (c === (r.player || r.cars[0])) this.marquer(); }
  // une course écourtée : ceux qui roulent encore reçoivent le temps qu'ils auraient fait
  finir() { for (const c of this.r.racers) if (!c.finished && !c.dead && !c.out) { let t = this.prevu(c); for (; c.tir.k < this.n; c.tir.k++) { if (c.tir.L.length > c.tir.k) continue; const q = planTir(c.skill, pose(c.tir.k), this.regle, c.Rt); c.tir.L.push(q.f); c.tir.f += q.f; t += q.f * (this.regle === 'minute' ? MINUTE : ANNEAU); } c.guide = null; c.finished = true; c.lap = this.r.laps; c.finishTime = t; } this.r.rank(); }
}
