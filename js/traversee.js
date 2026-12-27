// La grande traversée : le pays d'un bout à l'autre contre un compte à rebours. Chaque relais redonne du temps, le chemin
// est libre, la circulation arrive dans les deux sens et les gendarmes barrent la route. Aucun rendu ici.
import { Balade, pose, range, distTxt } from './balade.js';
import { clamp, wrapAngle, rng } from './util.js';
import { lapTime } from './ai.js';
import { ROUTES } from './data/monde.js';
import { RELAIS } from './etapes.js';
import { TRAVERSEES, NOMS_T, SEC } from './data/traversees.js';

export const traverseeById = (id) => TRAVERSEES.find((t) => t.id === id);
export const nomRelais = (n) => NOMS_T[n] || RELAIS[n]?.[0] || n;
// temps donné pour chaque étape, par rapport à celui d'un bon pilote seul sur la route
export const LARGE = [1.62, 1.3, 1.1];
// ce qu'on garde au plus d'un relais à l'autre : sans cela, la fin du voyage serait une promenade
export const GARDE_T = [40, 22, 12];
const memo = new Map();
// les étapes d'une traversée : le plus court chemin d'un relais au suivant
export function etapesT(T, id) {
  if (memo.has(id)) return memo.get(id); const t = traverseeById(id), P = t.R.map((n) => ({ n, x: T.nx[T.noeud[n]], y: T.ny[T.noeud[n]] })), L = [];
  for (let k = 1; k < P.length; k++) { const a = P[k - 1], b = P[k], C = T.champ(b.x, b.y), I = T.par[T.noeud[a.n]].map(([e, z]) => { const s = z ? -1 : 1, o = z ? e.o + e.n - 1 : e.o; return { i: o + s, d: T.reste(C, o + s * 3) }; }).sort((p, q) => p.d - q.d)[0].i, c = T.itineraire(C, I), cum = [0]; for (let q = 1; q < c.length; q++) cum.push(cum[q - 1] + Math.hypot(T.px[c[q]] - T.px[c[q - 1]], T.py[c[q]] - T.py[c[q - 1]])); L.push({ de: a, a: b, C, L: c, len: cum[cum.length - 1] }); }
  memo.set(id, L); return L;
}
export const longueurT = (T, id) => etapesT(T, id).reduce((s, e) => s + e.len, 0);
export const refT = (T, id, st) => etapesT(T, id).map((e) => lapTime({ n: e.L.length, ds: e.len / e.L.length, lk: Float32Array.from(e.L, (i) => T.lk[i]), rs: Uint8Array.from(e.L, (i) => T.rs[i]) }, st, 0.93));

// --- records : la meilleure avance par traversée et par niveau ------------------------------
const n0 = (v, d = 0) => (Number.isFinite(v) ? v : d);
export const cleanTraversees = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).filter(([k, r]) => { const [id, l] = k.split('/'); return traverseeById(id) && ['0', '1', '2'].includes(l) && r && n0(r.n) > 0; }).map(([k, r]) => [k, { n: r.n | 0, ok: Math.max(0, n0(r.ok) | 0), av: Number.isFinite(r.av) ? r.av : null, t: n0(r.t) > 0 ? r.t : null, m: clamp(n0(r.m), 0, 1), f: Math.max(0, n0(r.f) | 0) }]));
export const joindreT = (a = {}, b = {}) => { const o = { ...a }; for (const [k, r] of Object.entries(b)) { const q = o[k]; o[k] = q ? { n: Math.max(q.n, r.n), ok: Math.max(q.ok, r.ok), av: q.av === null ? r.av : r.av === null ? q.av : Math.max(q.av, r.av), t: q.t && r.t ? Math.min(q.t, r.t) : q.t || r.t, m: Math.max(q.m, r.m), f: Math.max(q.f, r.f) } : r; } return o; };
// range une traversée finie ; rend le bilan à montrer
export function noterT(recs, run) {
  const k = `${run.id}/${run.lvl}`, r = recs[k], t = traverseeById(run.id), out = { ...run, old: r ? { ...r } : null, record: false }; out.prime = Math.round(((run.ok ? t.prix * [0.6, 1, 1.5][run.lvl] : t.prix * 0.3 * run.m * [0.6, 1, 1.5][run.lvl]) + run.froles * 25 + (run.ok ? Math.max(0, run.av) * 40 : 0)) / 50) * 50; out.record = run.ok ? !r?.t || run.t < r.t : !r?.ok && !(r?.m >= run.m);
  recs[k] = { n: (r?.n || 0) + 1, ok: (r?.ok || 0) + (run.ok ? 1 : 0), av: run.ok ? Math.max(r?.av ?? -1e9, run.av) : r?.av ?? null, t: run.ok ? Math.min(r?.t ?? 1e9, run.t) : r?.t ?? null, m: Math.max(r?.m || 0, run.ok ? 1 : run.m), f: Math.max(r?.f || 0, run.froles) }; return out;
}

export class Traversee extends Balade {
  // o.trav : { id, lvl, seed }
  constructor(r, o) {
    super(r, o); const e = (this.etape = this.trav = o.trav), { T, P } = this, t = traverseeById(e.id); this.S = etapesT(T, e.id); this.don = refT(T, e.id, P.st).map((v) => v * LARGE[e.lvl]); this.total = this.S.reduce((s, q) => s + q.len, 0); this.k = 0; this.sous = 0; this.froles = this.serieF = 0; this.touches = this.pannes = this.nb = this.prises = this.peine = 0; this.vus = new Map(); this.gele = 1.2; this.plus = 3 + e.lvl; this.guet = 26; this.bar = null; this.nbB = 0; this.R2 = rng(e.seed * 7 + 5);
    this.course = { f: { id: null, nom: t.nom, lvl: e.lvl }, B: this.S[0].a, t: 0, X: [], fini: 0, pos: 1, len: this.total, reste: this.total, clos: false }; this.temps = this.don[0] + 6; this.dose = this.don[0];
    const L = this.S[0].L, a = Math.atan2(T.py[L[4]] - T.py[L[1]], T.px[L[4]] - T.px[L[1]]); pose(P, T, T.px[L[2]], T.py[L[2]], a, 0, L[2]); P.hp = P.hpMax; for (const q of this.trafic) if (Math.hypot(q.x - P.x, q.y - P.y) < 80) range(q); this.vers(0);
  }
  vers(k) { this.k = k; const e = this.S[k]; this.course.B = e.a; this.gps = { x: e.a.x, y: e.a.y, nom: nomRelais(e.a.n), r: 22, C: e.C }; this.tr = 0; this.guider(1); }
  apres(k) { let s = 0; for (let q = k; q < this.S.length; q++) s += this.S[q].len; return s; }
  bonus(v, k) { this.temps += v; this.emit('bonusT', { v, k }); }

  stepCourse(dt) {
    const { P, r } = this, c = this.course; if (c.clos) return; c.t += dt; this.temps -= dt; const e = this.S[this.k], d = Math.hypot(P.x - e.a.x, P.y - e.a.y); c.reste = Math.min(this.total, (this.reste || e.len) + this.apres(this.k + 1));
    if (d < 24) { const der = this.k === this.S.length - 1; if (der) { this.finir(true); return; } const v = this.don[this.k + 1], perdu = Math.max(0, this.temps - GARDE_T[this.trav.lvl]); this.temps += v - perdu; this.dose = this.temps; this.emit('relaisT', { n: this.k + 1, nom: nomRelais(e.a.n), v, reste: this.temps }); this.vers(this.k + 1); }
    if (this.temps <= 0) { this.temps = 0; this.finir(false); return; } const s = Math.ceil(this.temps); if (s < 10 && s !== this.dernierS) { this.dernierS = s; this.emit('tictac', { s }); }
    this.froler(dt); this.surveiller(dt);
  }
  // passer tout près d'une voiture, vite et sans la toucher : le croisement de face vaut plus que le dépassement
  froler(dt) {
    const { P } = this, t = this.t; for (const c of this.trafic) { if (c.out || c.dead) { this.vus.delete(c); continue; } const dx = c.x - P.x, dy = c.y - P.y, d = Math.hypot(dx, dy); let v = this.vus.get(c); if (d > 13) { if (v) { this.vus.delete(c); if (!v.tape && v.b < 3.7 && v.dv > 13 && Math.abs(P.vf) > 15 && t - (this.touchT || -9) > 0.8) { const face = Math.abs(wrapAngle(c.a - P.a)) > 2; this.froles++; this.serieF = t - (this.froleT || -9) < 5 ? this.serieF + 1 : 1; this.froleT = t; this.bonus((face ? SEC.face : SEC.frole) * Math.min(2, 1 + 0.25 * (this.serieF - 1)), face ? 'face' : 'frole'); } } continue; } if (!v) this.vus.set(c, (v = { b: 99, dv: 0, tape: false })); if (d < v.b) { v.b = d; v.dv = Math.hypot(c.vx - P.vx, c.vy - P.vy); } }
  }
  touch(A, B) { const { P } = this, o = A === P ? B : B === P ? A : null; for (const c of [A, B]) if (c.npc === 'trafic' && Math.abs(A.vf - B.vf) > 7) c.stun = 1.6; if (!o) return; const v = this.vus.get(o); if (v) v.tape = true; if (Math.hypot(A.vx - B.vx, A.vy - B.vy) > 6) { if (!(this.t - this.touchT < 1.2) && o.npc === 'trafic') { this.touches++; this.emit('touche', { n: this.touches }); } this.touchT = this.t; } }
  // trop vite trop longtemps : une voiture de gendarmes sort de l'ombre, ou un barrage attend plus loin
  surveiller(dt) {
    const { T, P } = this, l = this.trav.lvl, lim = (ROUTES[T.A[T.ed[P.i]].t].lim * (l ? 1.12 : 1.3)) / 6; if (!this.police && !this.bar) { if (P.vf > lim) this.guet -= dt; if (this.guet <= 0) { this.guet = [70, 40, 26][l] * (0.8 + 0.5 * this.R2()); if (l && this.nbB <= this.nb && this.barrer()) return; this.alerter(1); this.nb++; } }
    if (this.bar) { const b = this.bar, d = Math.hypot(b.x - P.x, b.y - P.y); b.t += dt; if (b.d - d > 0) b.d = d; if (d < 13 && !b.vu) b.vu = true; if (b.vu && d > 15 || d > b.d + 45 || b.t > 40) { const passe = b.vu; for (const c of b.C) c.barre = false; this.bar = null; if (passe) { this.bonus(3, 'barrage'); this.alerter(l > 1 ? 2 : 1); this.police.n = b.C.length; } else for (const c of b.C) range(c); } }
  }
  // deux voitures en travers, et juste la place d'une troisième
  barrer() {
    const { T, P } = this, L = this.route || []; let d = 0, q = 0; const F = this.flics.filter((c) => c.out); if (F.length < 2) return false; for (let k = 1; k < L.length; k++) { d += Math.hypot(T.px[L[k]] - T.px[L[k - 1]], T.py[L[k]] - T.py[L[k - 1]]); if (d > 190 && T.lk[L[k]] < 0.012 && T.hw[L[k]] > 5) { q = k; break; } if (d > 300) return false; } if (!q || d > this.reste - 60) return false; const i = L[q], a = Math.atan2(T.ty[i], T.tx[i]), w = T.hw[i], c0 = this.R2() < 0.5 ? 1 : -1; if (Math.hypot(T.px[i] - P.x, T.py[i] - P.y) < 120) return false;
    const C = F.slice(0, 2); C.forEach((c, k) => { const o = c0 * (w - 1.6 - k * 4.7), u = k ? 2.6 : 0; pose(c, T, T.px[i] - T.ty[i] * o + T.tx[i] * u, T.py[i] + T.tx[i] * o + T.ty[i] * u, a + Math.PI / 2 + (k ? 0.18 : -0.12), 0, i); c.barre = true; }); for (const c of this.trafic) if (!c.out && Math.hypot(c.x - T.px[i], c.y - T.py[i]) < 60) range(c); this.bar = { x: T.px[i], y: T.py[i], C, t: 0, d: 1e9, c: -c0 }; this.nbB++; this.nb++; this.emit('barrage', { x: T.px[i], y: T.py[i], cote: -c0 }); return true;
  }
  chasser(c, dt) { if (c.barre) { c.ctl.gas = 0; c.ctl.steer = 0; c.ctl.brake = 1; c.ctl.turbo = false; return; } super.chasser(c, dt); }
  emit(t, o) { if (t === 'seme') { this.gain -= o.prix; this.temps += SEC.seme; this.semes = (this.semes || 0) + 1; o = { ...o, prix: 0, v: SEC.seme }; } else if (t === 'amende') { this.prises++; this.penal(SEC.pris); o = { ...o, prix: 0, v: SEC.pris }; } super.emit(t, o); }
  remorquer(k) { const { P, r } = this, s = SEC[k] || 8, hp = P.hp; r.reset(P); P.hp = k === 'plouf' ? Math.max(hp, P.hpMax * 0.3) : P.hpMax * 0.55; P.nitro = Math.max(P.nitro, 30); if (k === 'panne') this.pannes++; this.fuir(); this.penal(s); this.emit('peineT', { s, k }); }
  finir(ok) { const c = this.course; if (c.clos) return; c.clos = true; this.fini = { t: 5 }; this.fuir(); this.emit('traversee', { run: { id: this.trav.id, lvl: this.trav.lvl, ok, t: c.t + this.peine, peine: this.peine, av: ok ? this.temps : null, m: ok ? 1 : clamp(1 - c.reste / this.total, 0, 0.999), k: ok ? this.S.length : this.k, froles: this.froles, touches: this.touches, semes: this.semes || 0, pris: this.prises, pannes: this.pannes, vers: nomRelais(this.S[this.k].a.n), manque: ok ? 0 : this.reste } }); }
  // au bout du temps, le moteur est coupé : on finit sur sa lancée
  coupe() { return this.course.clos; }
  penal(s) { this.peine += s; this.temps = Math.max(0.5, this.temps - s); }
  hud() {
    const L = [], c = this.course, p = this.police, s = this.temps; L.push({ t: s < 10 ? s.toFixed(1).replace('.', ',') : String(Math.ceil(s)), sub: 'secondes', big: true, p: clamp(s / Math.max(this.dose, 1), 0, 1), warn: s < 12 }); L.push({ t: nomRelais(this.S[this.k].a.n), sub: `${distTxt(this.reste || 0)}, relais ${this.k + 1} sur ${this.S.length}`, p: clamp(1 - c.reste / this.total, 0, 1) });
    if (this.bar && Math.hypot(this.bar.x - this.P.x, this.bar.y - this.P.y) < 210) L.push({ t: 'Barrage', sub: this.cotePassage(), warn: true }); else if (p && !p.fin) { if (p.arret > 0.05) L.push({ t: 'Contrôle', sub: 'accélère !', p: p.arret, warn: true }); else if (p.perdu > 0.8) L.push({ t: 'Semés ?', sub: `+${SEC.seme} s`, p: p.perdu / 7 }); else L.push({ t: 'Gendarmes', sub: 'sème-les', warn: true }); } return L;
  }
  // de quel côté passer, vu du volant
  cotePassage() { const { T, P, bar } = this, i = T.nearestIdx(bar.x, bar.y), dx = bar.x - P.x, dy = bar.y - P.y, sens = Math.sign(dx * T.tx[i] + dy * T.ty[i]) || 1; return bar.c * sens > 0 ? 'passe à droite' : 'passe à gauche'; }
}
