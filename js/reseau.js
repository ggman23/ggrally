// Une course sur plusieurs appareils : chacun fait rouler sa voiture, et montre celles des autres là où elles sont maintenant.
// Celui qui a ouvert la partie fait aussi rouler les robots. Sans DOM ni réseau : les messages entrent et sortent par des objets simples.
import { clamp, rng, wrapAngle } from './util.js';
import { racerById, raceStats } from './data/race.js';
import { placeById } from './data/places.js';
import { adversaires, PREPA } from './pilotage.js';
import { HK } from './sim.js';
import { NJ } from './data/joueurs.js';

export const TEINTES_R = ['#e23a22', '#2f7de0', '#f2b21a', '#2fa35a', '#9a5cf0', '#1fb3a6', '#ff7fb8', '#f1e8d6', '#ff8a1f', '#c6f04a', '#8fd0ff', '#9b1f3f', '#8a5a33', '#9aa4ae', '#1f3f9e', '#3a3d42'], MAX_R = NJ, TOURS_R = [1, 2, 3, 5, 8], ATTENTE = 45;
const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : null), num = (v) => (Number.isFinite(v) ? v : null), un = (v, L, d) => (L.includes(v) ? v : d), r2 = (v) => Math.round(v * 100) / 100, r3 = (v) => Math.round(v * 1000) / 1000;
export const cleanNom = (s, i = 0, n = 14) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, '').trim().slice(0, n) || `Joueur ${i + 1}`;
export const bonLieu = (id) => { const p = placeById(id); return !!p && !p.arena && !p.montagne && !['cote', 'elec', 'arene', 'perso', 'jeu'].includes(p.cat) && !String(id).startsWith('u'); };
export const defReg = () => ({ place: 'port', tours: 3, bots: 0, lvl: 1, boost: true, egal: true, sens: false });
export function cleanReg(o) { const d = defReg(), v = { ...d, ...(obj(o) || {}) }; return { place: bonLieu(v.place) ? v.place : 'port', tours: un(+v.tours, TOURS_R, 3), bots: clamp(Math.round(+v.bots) || 0, 0, MAX_R - 1), lvl: un(+v.lvl, [0, 1, 2], 1), boost: v.boost !== false, egal: v.egal !== false, sens: !!v.sens && !placeById(v.place)?.big }; }
export const cleanJ = (o, i) => { o = obj(o) || {}; return { id: Math.max(1, o.id | 0), nom: cleanNom(o.nom, i), col: /^#[0-9a-f]{6}$/i.test(o.col) ? o.col : TEINTES_R[i % NJ], car: racerById(o.car) && !/^[cg]-/.test(o.car) ? o.car : 'mistral' }; };
// une couleur par personne : si elle est prise, la suivante de libre
export function teindre(J) { const pris = new Set(); for (const j of J) { if (pris.has(j.col)) j.col = TEINTES_R.find((c) => !pris.has(c)) || j.col; pris.add(j.col); } return J; }
// l'ordre de départ : au hasard la première fois, puis les derniers devant
export function depart({ n, reg, J, der = null, seed }) { reg = cleanReg(reg); J = J.slice(0, MAX_R).map(cleanJ); const bots = Math.min(reg.bots, MAX_R - J.length), N = J.length + bots, R = rng(seed), G = der && der.length === N ? der.slice().reverse() : R.shuffle(Array.from({ length: N }, (_, i) => i)), grille = Array(N); G.forEach((i, slot) => { grille[i] = slot; }); return { n, seed, reg: { ...reg, bots }, J, grille }; }
export function cleanDepart(o) { o = obj(o); if (!o || !Array.isArray(o.J) || !o.J.length || o.J.length > MAX_R || !Array.isArray(o.grille)) return null; const reg = cleanReg(o.reg), J = o.J.map(cleanJ), N = J.length + reg.bots; if (N > MAX_R || o.grille.length !== N || [...o.grille].sort((a, b) => a - b).some((v, i) => v !== i)) return null; return { n: o.n | 0, seed: Math.abs(o.seed | 0) || 1, reg, J, grille: o.grille.slice() }; }
// les mêmes voitures partout, dans le même ordre ; seule la mienne attend mes mains
export function plateau(D, moi) {
  const p = placeById(D.reg.place), big = !!p.big, up = { ...PREPA, gun: 0, armor: 0 }, S = D.J.map((j) => raceStats(racerById(j.car), up, big)); if (D.reg.egal) { const q = Object.fromEntries(['vmax', 'acc', 'grip'].map((k) => [k, S.reduce((a, s) => a + s[k], 0) / S.length])); for (const s of S) for (const k in q) s[k] = s[k] * 0.15 + q[k] * 0.85; }
  const J = D.J.map((j, i) => ({ isPlayer: j.id === moi, joueur: i, did: `j${i + 1}`, name: j.nom, color: j.col, color2: ['#f1e8d6', '#c6f04a', '#8fd0ff'].includes(j.col) ? '#17181a' : '#f3efe6', pattern: 'bandes', num: i + 1, car: racerById(j.car), up: { ...up }, stats: { ...S[i] }, skill: 0.92, aggr: 0.4, mines: 0 })), B = D.reg.bots ? adversaires(J[0].car, D.reg.bots, D.reg.lvl, D.seed, big).map((e) => { const s = raceStats(e.car, up, big); for (const k of ['vmax', 'acc', 'grip']) s[k] = s[k] * 0.25 + S[0][k] * 0.75; return { ...e, up: { ...up }, stats: s, mines: 0 }; }) : [];
  return { E: [...J, ...B].map((e, i) => ({ ...e, slot: D.grille[i] })), opts: { mode: 'course', seed: D.seed, countdown: 600, rubber: 0, sansBoost: !D.reg.boost } };
}

// --- la voiture de quelqu'un d'autre ---------------------------------------------------------------------
// On reçoit sa position trente fois par seconde (quinze à seize joueurs), un peu vieille : on la prolonge jusqu'à maintenant, et l'écart avec ce qu'on montrait fond en douceur.
export const PASSE = 0.45;
export class Pantin {
  constructor(c) { this.c = c; this.e = null; this.dx = this.dy = this.da = 0; }
  // l'écart se mesure au même instant : ce qu'on aurait montré sans ce message, et ce qu'il dit
  recevoir(e, h) { if (this.e && e.t <= this.e.t) return; const q = this.viser(e, h), o = this.e && this.viser(this.e, h); if (!o || Math.hypot(o.x + this.dx - q.x, o.y + this.dy - q.y) > 22) this.dx = this.dy = this.da = 0; else { this.dx += o.x - q.x; this.dy += o.y - q.y; this.da = wrapAngle(this.da + o.a - q.a); } this.e = e; }
  viser(e, h) { const t = clamp((h - e.t) / 1000, 0, PASSE), w = clamp(e.w, -3, 3), m = w * t * 0.5, ca = Math.cos(m), sa = Math.sin(m); return { x: e.x + (e.vx * ca - e.vy * sa) * t, y: e.y + (e.vx * sa + e.vy * ca) * t, a: e.a + w * t, t }; }
  mener(r, dt, h) {
    const c = this.c, e = this.e; if (!e) return; const q = this.viser(e, h), f = Math.exp(-9 * dt), vieux = h - e.t > PASSE * 1000; this.dx *= f; this.dy *= f; this.da *= f; const x = c.x, y = c.y; c.x = q.x + this.dx; c.y = q.y + this.dy; c.a = wrapAngle(q.a + this.da);
    const w = clamp(e.w, -3, 3) * q.t, cw = Math.cos(w), sw = Math.sin(w); if (vieux) { c.vx = c.vy = 0; } else { c.vx = e.vx * cw - e.vy * sw; c.vy = e.vx * sw + e.vy * cw; } const ca = Math.cos(c.a), sa = Math.sin(c.a); c.vf = c.vx * ca + c.vy * sa; c.vl = -c.vx * sa + c.vy * ca; c.slip = clamp((Math.abs(c.vl) - 2.6) / 7, 0, 1); c.w = vieux ? 0 : e.w; c.spin = 0; c.z += (e.z - c.z) * Math.min(1, dt * 14); c.air = c.z > 0.3; c.boosting = !!(e.f & 1); c.ctl.brake = e.f & 2 ? 1 : 0; c.ctl.gas = e.f & 4 ? 1 : 0; c.ctl.steer = clamp(e.w * 0.6, -1, 1); c.topSpeed = Math.max(c.topSpeed, c.vf);
    const T = r.track; c.i = Math.hypot(c.x - x, c.y - y) > 20 ? T.nearestIdx(c.x, c.y) : T.track(c.i, c.x, c.y); if (T.el) c.el = T.elAt(c.i, c.x, c.y); c.surf = T.surfaceAt(c.x, c.y, c.i);
    // sa progression vient de chez elle ; ici on ne fait que la suivre, l'arrivée sera annoncée
    if (c.finished) { c.prog = Math.max(c.prog, e.p); return; } c.prog = e.p + (vieux ? 0 : Math.hypot(e.vx, e.vy) * q.t); while (c.prog >= c.hk * HK && c.hk <= (r.laps * T.len) / HK) { if (c.hk >= c.hist.length) { const n = new Float32Array(c.hist.length * 2); n.set(c.hist); c.hist = n; } c.hist[c.hk++] = r.time; } c.lap = clamp(Math.floor(c.prog / T.len), 0, r.laps - 1);
  }
}
// ce que chacun envoie de ses voitures
export const relever = (c, t) => [c.id, Math.round(t), r2(c.x), r2(c.y), r3(c.a), r2(c.vx), r2(c.vy), r2(c.w + c.spin), r2(c.z), r2(c.prog), (c.boosting ? 1 : 0) | (c.ctl.brake > 0 ? 2 : 0) | (c.ctl.gas > 0 ? 4 : 0)];
export const deplier = (L) => (Array.isArray(L) && L.length === 11 && L.every((v) => Number.isFinite(v)) ? { i: L[0], t: L[1], x: L[2], y: L[3], a: L[4], vx: clamp(L[5], -200, 200), vy: clamp(L[6], -200, 200), w: clamp(L[7], -6, 6), z: clamp(L[8], 0, 30), p: L[9], f: L[10] } : null);

// La course vue d'un appareil : qui mène quoi, qui a fini, et l'heure commune du départ.
export class Convoi {
  constructor(r, D, moi, horloge) { this.r = r; this.D = D; this.moi = moi; this.hote = moi === 1; this.h = horloge; this.go = null; this.P = new Map(); this.fins = new Map(); this.partis = new Set(); this.env = 0; this.pas = 0.033 * Math.max(1, D.J.length / 8); this.dit = new Set(); this.miens = r.cars.filter((c, i) => (i < D.J.length ? D.J[i].id === moi : this.hote)); for (const c of r.cars) if (!this.miens.includes(c)) { const p = new Pantin(c); this.P.set(c.id, p); c.guide = (race, car, dt) => p.mener(race, dt, this.h()); } }
  // le départ est donné à une heure, pas à la réception d'un message : tout le monde part ensemble
  partir(t) { this.go = t; }
  caler() { if (this.go === null) return; const r = this.r; if (r.countdown > 0) r.countdown = Math.max(1e-4, (this.go - this.h()) / 1000); }
  get temps() { return this.go === null ? 0 : (this.h() - this.go) / 1000; }
  // à chaque image : ce qu'il y a à envoyer
  sortir(dt) {
    const O = [], r = this.r; this.env -= dt; if (this.go !== null && this.env <= 0) { this.env = this.pas; const L = this.miens.filter((c) => !c.out && !(c.finished && this.tousFini)).map((c) => relever(c, this.h())); if (L.length) O.push({ k: 'e', c: L }); }
    for (const c of this.miens) if (c.finished && !this.dit.has(c.id)) { this.dit.add(c.id); const t = r3(Math.max(0.1, this.temps - (r.time - c.finishTime))); c.finishTime = t; this.fins.set(c.id, t); O.push({ k: 'fin', i: c.id, t, l: c.lap, b: Number.isFinite(c.bestLap) ? r3(c.bestLap) : null }); } return O;
  }
  recevoir(o, de) {
    if (o.k === 'e' && Array.isArray(o.c)) { for (const L of o.c.slice(0, MAX_R)) { const e = deplier(L), p = e && this.P.get(e.i); if (p && this.a(e.i, de)) p.recevoir(e, this.h()); } }
    else if (o.k === 'fin') { const c = this.r.cars[o.i]; if (!c || !this.P.has(o.i) || !this.a(o.i, de) || c.finished || !(o.t > 0)) return null; c.bestLap = num(o.b) ?? Infinity; this.r.finish(c, o.t); c.lap = clamp(o.l | 0, 0, this.r.laps); this.fins.set(c.id, o.t); return { fin: c }; }
    return null;
  }
  // personne ne parle pour la voiture d'un autre
  a(i, de) { return i < this.D.J.length ? this.D.J[i].id === de : de === 1; }
  quitter(id) { const i = this.D.J.findIndex((j) => j.id === id), c = this.r.cars[i]; if (!c || this.partis.has(i)) return null; this.partis.add(i); if (!c.finished) { c.dead = true; c.out = true; c.deadT = this.r.time; } return c; }
  get tousFini() { return this.r.cars.slice(0, this.D.J.length).every((c) => c.finished || c.out); }
  // le classement : le temps pour ceux qui ont fini, la distance pour les autres
  table() { const n = this.D.J.length; return this.r.cars.map((c, i) => ({ i, nom: c.name, col: c.color, bot: i >= n, t: this.fins.get(i) ?? null, l: c.lap, p: c.prog, b: Number.isFinite(c.bestLap) ? c.bestLap : null, parti: this.partis.has(i) && !c.finished })).sort((a, b) => a.parti - b.parti || (a.t === null) - (b.t === null) || (a.t !== null ? b.l - a.l || a.t - b.t : b.p - a.p)).map((e, k) => ({ ...e, pos: k + 1 })); }
}
export const cleanTable = (L) => (Array.isArray(L) ? L : []).slice(0, MAX_R).map((e, k) => ({ i: e?.i | 0, nom: cleanNom(e?.nom, k, 30), col: /^#[0-9a-f]{6}$/i.test(e?.col) ? e.col : '#888888', bot: !!e?.bot, t: num(e?.t), l: e?.l | 0, b: num(e?.b), parti: !!e?.parti, pos: k + 1 }));
