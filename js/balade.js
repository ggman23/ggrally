// La balade : tout ce qui se passe quand on roule librement dans le pays.
// Même place que les règles d'une partie (voir rules.js) ; aucun rendu ici.
import { clamp, clamp01, lerp, wrapAngle, money } from './util.js';
import { steerTo } from './cops.js';
import { ARETES, NOEUDS, LIEUX, RADARS, SAUTS, GLISSES, GRANGES, DEFIS, SERVICES, NB_NAINS, PRIME_NAIN, PALIERS_NAINS } from './data/monde.js';
import { MISSIONS, REGIONS, missionById } from './data/missions.js';
import { placeById } from './data/places.js';

export const NB_SEG = 8;                    // tronçons par route, pour « routes parcourues »
export const NOMS = Object.fromEntries(REGIONS.map((r) => [r.id, r.nom]));
export const defiById = (id) => DEFIS.find((d) => d.id === id);
export const nomLieu = (l) => (l.k === 'mission' ? missionById(l.id).nom : l.k === 'circuit' ? placeById(l.id).name : l.k === 'service' ? SERVICES[l.id][0] : defiById(l.id).nom);
export const GENRE_LIEU = { mission: 'Mission', circuit: 'Circuit', service: 'Bonne adresse', defi: 'Course' };
export const cleLieu = (l) => (l.k === 'service' ? l.u : `${l.k[0]}:${l.id}`);

// --- ce qu'on garde d'une visite à l'autre --------------------------------------
const n0 = (v, d = 0) => (Number.isFinite(v) ? v : d), ob = (v) => (v && typeof v === 'object' && !Array.isArray(v) ? v : {});
export const newMonde = () => ({ car: 'mistral', x: null, y: null, a: 0, h: 9, km: 0, nains: [], radars: {}, sauts: {}, glisses: {}, defis: {}, lieux: [], granges: [], vu: '', semes: 0, pris: 0 });
const ens = (L, f = (q) => q.id) => new Set(L.map(f)); let CLES = null;
const cles = () => (CLES ||= { lieux: new Set([...MISSIONS.map((m) => 'm:' + m.id), ...LIEUX.map((l, i) => (l.k === 'service' ? 's' + i : 'c:' + l.id)), ...DEFIS.map((d) => 'd:' + d.id)]), radars: ens(RADARS), sauts: ens(SAUTS), glisses: ens(GLISSES), granges: ens(GRANGES), nv: ARETES.length * 2 });
export function cleanMonde(m, auto) {
  const n = newMonde(), o = ob(m); if (!Object.keys(o).length) return n; const K = cles(), liste = (L, S) => [...new Set((Array.isArray(L) ? L : []).filter((v) => S.has(v)))], notes = (L, S) => Object.fromEntries(Object.entries(ob(L)).filter(([k, v]) => S.has(k) && n0(v) > 0));
  n.car = typeof o.car === 'string' && (!auto || auto(o.car)) ? o.car : n.car; if (Number.isFinite(o.x) && Number.isFinite(o.y)) { n.x = o.x; n.y = o.y; n.a = n0(o.a); } n.h = ((n0(o.h, 9) % 24) + 24) % 24; n.km = Math.max(0, n0(o.km)); n.nains = [...new Set((Array.isArray(o.nains) ? o.nains : []).filter((v) => Number.isInteger(v) && v >= 0 && v < NB_NAINS))];
  n.radars = notes(o.radars, K.radars); n.sauts = notes(o.sauts, K.sauts); n.glisses = notes(o.glisses, K.glisses); n.lieux = liste(o.lieux, K.lieux); n.granges = liste(o.granges, K.granges); n.semes = Math.max(0, n0(o.semes) | 0); n.pris = Math.max(0, n0(o.pris) | 0);
  for (const [k, v] of Object.entries(ob(o.defis))) if (defiById(k)) n.defis[k] = { n: n0(v?.n) | 0, w: n0(v?.w) | 0, t: n0(v?.t) > 0 ? v.t : null }; n.vu = typeof o.vu === 'string' && /^[0-9a-f]*$/.test(o.vu) && o.vu.length === K.nv ? o.vu : ''; return n;
}
// deux appareils : tout ce qui a été trouvé s'additionne, la position vient du plus récent
export function joindreMonde(a, b) {
  const plus = (p, q) => { const r = { ...p }; for (const [k, v] of Object.entries(q || {})) if (!(r[k] >= v)) r[k] = v; return r; }, o = { ...a, km: Math.max(a.km, b.km), nains: [...new Set([...a.nains, ...b.nains])], lieux: [...new Set([...a.lieux, ...b.lieux])], granges: [...new Set([...a.granges, ...b.granges])], radars: plus(a.radars, b.radars), sauts: plus(a.sauts, b.sauts), glisses: plus(a.glisses, b.glisses), semes: Math.max(a.semes, b.semes), pris: Math.max(a.pris, b.pris), defis: { ...a.defis } };
  for (const [k, v] of Object.entries(b.defis)) { const q = o.defis[k]; o.defis[k] = q ? { n: Math.max(q.n, v.n), w: Math.max(q.w, v.w), t: q.t && v.t ? Math.min(q.t, v.t) : q.t || v.t } : v; } if (a.vu && b.vu) { let s = ''; for (let i = 0; i < a.vu.length; i++) s += (parseInt(a.vu[i], 16) | parseInt(b.vu[i], 16)).toString(16); o.vu = s; } else o.vu = a.vu || b.vu; return o;
}
const BITS = (n) => { let c = 0; while (n) { c += n & 1; n >>= 1; } return c; };
export const partRoutes = (m) => { if (!m.vu) return 0; let s = 0, t = 0; ARETES.forEach(([a, b], i) => { const l = Math.hypot(NOEUDS[a][0] - NOEUDS[b][0], NOEUDS[a][1] - NOEUDS[b][1]); t += l; s += (l * BITS(parseInt(m.vu.substr(i * 2, 2), 16))) / NB_SEG; }); return s / t; };
export const niveauDe = (e, v) => (v >= e[2] ? 3 : v >= e[1] ? 2 : v >= e[0] ? 1 : 0);
// tout ce qu'il y a à trouver, et ce qui l'est déjà
export function etatMonde(m) {
  const et = (L, O) => L.reduce((s, l) => s + niveauDe(l.e, O[l.id] || 0), 0), defis = Object.values(m.defis).filter((d) => d.w).length;
  const L = [['routes', 'Routes parcourues', partRoutes(m), 1, '%'], ['lieux', 'Lieux découverts', m.lieux.length, cles().lieux.size], ['nains', 'Nains retrouvés', m.nains.length, NB_NAINS], ['radars', 'Étoiles de radars', et(RADARS, m.radars), RADARS.length * 3], ['sauts', 'Étoiles de tremplins', et(SAUTS, m.sauts), SAUTS.length * 3], ['glisses', 'Étoiles de glisse', et(GLISSES, m.glisses), GLISSES.length * 3], ['defis', 'Courses gagnées', defis, DEFIS.length], ['granges', 'Voitures de grange', m.granges.length, GRANGES.length]];
  return { L, tout: L.reduce((s, q) => s + Math.min(1, q[2] / q[3]), 0) / L.length };
}

export const pose = (c, T, x, y, a, v = 0, i = T.nearestIdx(x, y)) => { c.x = c.px = x; c.y = c.py = y; c.a = c.pa = a; c.vx = Math.cos(a) * v; c.vy = Math.sin(a) * v; c.vf = v; c.vl = c.w = c.spin = 0; c.z = c.pz = c.vz = 0; c.air = false; c.i = i; c.el = T.elAt(i, x, y); c.out = c.dead = false; c.trou = 0; c.hp = c.hpMax; c.nitro = 70; c.flat = c.oil = 0; Object.assign(c.ai, { stuck: 0, rev: 0, jam: 0 }); c.ctl.gas = c.ctl.brake = c.ctl.steer = 0; c.ctl.turbo = c.ctl.fire = c.ctl.mine = false; };
export const range = (c) => { c.out = true; c.vx = c.vy = c.vf = 0; };
const DENSITE = { port: 8, plaine: 7, usines: 6, foret: 3, cimes: 4, desert: 3, ile: 2, ville: 11 };

export class Balade {
  // o : { monde (l'objet sauvegardé, tenu à jour), but }
  constructor(r, o) {
    this.r = r; this.o = o; this.m = o.monde; this.P = r.player; this.T = r.track; this.goal = 'balade'; this.done = null; this.game = null; r.rules = this; this.t = 0; this.police = null; this.stars = 0; this.porte = null; this.reg = null; this.course = null; this.route = null; this.tr = 0; this.gps = null; this.arret = 0; this.vuT = 0; this.sale = false; this.regT = 0; this.vuPorte = null; this.gx = [0, 0]; this.serie = 0;
    this.trafic = r.cars.filter((c) => c.npc === 'trafic'); this.flics = r.cars.filter((c) => c.npc === 'police'); this.rivaux = r.cars.filter((c) => c.npc === 'rival'); for (const c of [...this.trafic, ...this.flics, ...this.rivaux]) range(c); for (const c of this.trafic) { c.v0 = 13 + r.R() * 6; c.brain = (q, k, dt) => this.rouler(k, dt); } for (const c of this.flics) c.brain = (q, k, dt) => this.chasser(k, dt); for (const c of this.rivaux) { c.st0 = c.st; c.brain = (q, k, dt) => this.courir(k, dt); }
    this.cadence = 0; this.debut();
  }
  debut() {
    const { o } = this; this.nains = this.T.nains.filter((n) => !this.m.nains.includes(n.n)); this.lus = new Set(this.m.lieux); if (!this.m.vu || this.m.vu.length !== this.T.A.length * 2) this.m.vu = '00'.repeat(this.T.A.length); this.vu = this.m.vu.match(/../g).map((q) => parseInt(q, 16)); if (o.but) this.viser(o.but);
    if (this.m.x === null) { const i = this.T.noeud.pizza; this.deposer(this.T.nx[i], this.T.ny[i]); } else for (let k = 0; k < 6; k++) this.semer(true);
  }
  emit(t, o) { this.r.emit(t, o); }
  gagner(v) { this.gain = (this.gain || 0) + v; this.sale = true; return v; }

  // --- à chaque pas ---------------------------------------------------------------
  step(dt) {
    const { r, T, P, m } = this, v = Math.hypot(P.vx, P.vy); this.t += dt; if (P.trou > 0) return; m.km += (v * dt) / 1000; if (T.terre(P.x, P.y, P.el) < -4 && P.z < 0.4) { P.trou = 1.5; P.plouf = true; this.emit('plouf', { car: P, x: P.x, y: P.y }); return; }
    if ((this.cadence = (this.cadence + 1) % 6) === 0) this.reperer(dt * 6, v); this.radar(); this.sauter(dt); this.glisser(dt); this.nain(); if (this.gps) this.guider(dt); if (this.course) this.stepCourse(dt); this.stepTrafic(dt); if (this.police) this.stepPolice(dt);
  }
  reperer(dt, v) {
    const { T, P, m } = this, e = T.A[T.ed[P.i]]; if (T.bord(P.x, P.y) < 1) { const b = 1 << Math.min(NB_SEG - 1, Math.floor(((P.i - e.o) / e.n) * NB_SEG)); if (!(this.vu[e.i] & b)) { this.vu[e.i] |= b; m.vu = this.vu.map((q) => q.toString(16).padStart(2, '0')).join(''); } }
    const z = T.region(P.x, P.y); if (z !== this.reg) { this.regT += dt; if (!this.reg || this.regT > 0.9) { const neuf = !this.reg; this.reg = z; this.regT = 0; this.emit('region', { id: z, nom: NOMS[z], debut: neuf }); } } else this.regT = 0;
    let b = null, bd = 1e9; for (const l of T.lieux) { const d = Math.hypot(l.x - P.x, l.y - P.y); if (d < bd) { bd = d; b = l; } if (d < 48) { const k = cleLieu(l); if (!this.lus.has(k)) { this.lus.add(k); m.lieux.push(k); this.sale = true; this.emit('decouvert', { l, nom: nomLieu(l) }); } } }
    const g = T.granges.find((q) => !m.granges.includes(q.id) && Math.hypot(q.x - P.x, q.y - P.y) < q.r + 2); if (g && v < 9 && !this.etape) { m.granges.push(g.id); this.sale = true; this.emit('grange', { g }); }
    const p = !this.course && !this.police && b && bd < b.r + 1.5 && v < 15 ? b : null; if (p !== this.porte) { this.porte = p; this.emit('porte', { l: p }); }
  }
  radar() {
    const { T, P, m } = this; for (const q of T.radars) { const dx = P.x - q.x, dy = P.y - q.y; if (Math.abs(dx) > 14 || Math.abs(dy) > 14) { q.s = 0; continue; } const u = dx * Math.cos(q.a) + dy * Math.sin(q.a), w = -dx * Math.sin(q.a) + dy * Math.cos(q.a), s = Math.sign(u); if (q.s && s !== q.s && Math.abs(w) < q.w + 2.5 && !(this.t - q.t0 < 4)) {
        q.t0 = this.t; const k = Math.round(Math.abs(P.vf) * 6), old = m.radars[q.id] || 0, n = niveauDe(q.e, k), n1 = niveauDe(q.e, old); let prix = 0; if (k > old) { m.radars[q.id] = k; if (n > n1) prix = this.gagner((n - n1) * 400); this.sale = true; } if (k > 60) this.emit('flash', { x: q.x, y: q.y, q, k, n, old, prix, rec: k > old }); if (q.flic && n > 0 && !this.police && (!this.course || this.etape)) this.alerter(1, q); }
      if (s) q.s = s; }
  }
  sauter(dt) {
    const { T, P, m } = this; if (P.air && !this.vol) { const q = T.sauts.find((s) => Math.hypot(s.x - P.x, s.y - P.y) < 9 && Math.abs(wrapAngle(P.a - s.a)) < 1); this.vol = { q, x: P.x, y: P.y, t: 0 }; } else if (P.air) this.vol.t += dt; else if (this.vol) { const o = this.vol; this.vol = null; if (!o.q || o.t < 0.2) return; const d = Math.hypot(P.x - o.x, P.y - o.y), old = m.sauts[o.q.id] || 0, n = niveauDe(o.q.e, d), n1 = niveauDe(o.q.e, old); let prix = 0; if (d > old) { m.sauts[o.q.id] = Math.round(d * 10) / 10; if (n > n1) prix = this.gagner((n - n1) * 500); this.sale = true; } this.emit('envol', { q: o.q, d, n, old, prix, rec: d > old }); }
  }
  glisser(dt) {
    const { T, P, m } = this, i = P.i, z = T.glisses.find((g) => i >= g.i0 && i <= g.i1), g = this.glisse; if (z && T.bord(P.x, P.y) < 3) { if (!g || g.z !== z) { this.glisse = { z, p: 0, k: 0 }; this.emit('glisse', { z }); return; } const q = Math.abs(P.vl) > 2.2 && P.vf > 7 && !P.air ? (Math.abs(P.vl) - 1.6) * P.vf * dt : 0; g.k = clamp01(g.k + (q ? dt * 2 : -dt)); g.p += q * 1.6; return; }
    if (g) { this.glisse = null; const p = Math.round(g.p / 10) * 10, old = m.glisses[g.z.id] || 0, n = niveauDe(g.z.e, p), n1 = niveauDe(g.z.e, old); let prix = 0; if (p > old) { m.glisses[g.z.id] = p; if (n > n1) prix = this.gagner((n - n1) * 500); this.sale = true; } if (p > 60) this.emit('glissade', { z: g.z, p, n, old, prix, rec: p > old }); }
  }
  nain() { const { P, m } = this; if (P.z > 1.2) return; for (let k = this.nains.length - 1; k >= 0; k--) { const n = this.nains[k], dx = n.x - P.x, dy = n.y - P.y; if (dx * dx + dy * dy > 6.8) continue; this.nains.splice(k, 1); m.nains.push(n.n); const nb = m.nains.length, bonus = PALIERS_NAINS[nb] || 0; this.gagner(PRIME_NAIN + bonus); this.emit('nain', { n, x: n.x, y: n.y, nb, bonus, prix: PRIME_NAIN }); } }

  // --- guidage -------------------------------------------------------------------
  viser(b) { if (!b) { this.gps = null; this.route = null; return; } this.gps = { ...b, C: this.T.champ(b.x, b.y) }; this.tr = 0; }
  guider(dt) { const { T, P } = this, g = this.gps; if ((this.tr -= dt) > 0) return; this.tr = 0.35; const j = T.nearestIdx(P.x, P.y), d = Math.hypot(g.x - P.x, g.y - P.y); this.route = T.itineraire(g.C, j); this.reste = Math.max(d, T.reste(g.C, j)); if (d < (g.r || 16) + 5 && !this.course) { this.emit('arrive', { b: g, gps: true }); this.viser(null); } }

  // --- conduite le long des routes ------------------------------------------------------
  // place une voiture sur la route : arête, sens, et la suivante déjà choisie
  surRoute(c, i, dir) { const T = this.T, e = T.A[T.ed[i]]; c.vo = { e, dir, k: i - e.o, nx: null }; c.vo.nx = this.suite(c.vo); return e; }
  // un sens unique dont on ne ressort pas dans le bon sens : la circulation n'y va pas
  cul(e) { if (!e.s) return false; if (e.cul === undefined) e.cul = !this.T.par[e.s > 0 ? e.b : e.a].some(([f, z]) => f !== e && !(f.s && f.s !== (z ? -1 : 1))); return e.cul; }
  suite(v, but) { const T = this.T, n = v.dir > 0 ? v.e.b : v.e.a, L = T.par[n].filter(([f, z]) => f !== v.e && !(f.s && f.s !== (z ? -1 : 1)) && !this.cul(f)), G = L.filter(([f]) => f.t === 'n' || f.t === 'v' || f.t === 'r' || f.t === v.e.t), Q = G.length ? G : L; if (!Q.length) return { e: v.e, dir: -v.dir }; const [f, z] = Q[Math.floor(this.r.R() * Q.length)]; return { e: f, dir: z ? -1 : 1 }; }
  // point situé `m` mètres plus loin sur le trajet, à `off` mètres à droite de l'axe
  devant(v, m, off) { const T = this.T; let { e, dir, k } = v, n = m / e.ds; for (let g = 0; g < 3; g++) { const max = dir > 0 ? e.n - 1 - k : k; if (n <= max || !v.nx) { k += dir * Math.min(n, max); break; } n = ((n - max) * e.ds) / v.nx.e.ds; e = v.nx.e; dir = v.nx.dir; k = dir > 0 ? 0 : e.n - 1; if (n > 0 && g) break; } const j = e.o + clamp(Math.floor(k), 0, e.n - 2), f = clamp(k - (j - e.o), 0, 1), o = Math.min(off, e.ty.hw - 1.4) * dir; return { x: lerp(T.px[j], T.px[j + 1], f) - T.ty[j] * o, y: lerp(T.py[j], T.py[j + 1], f) + T.tx[j] * o, k: T.lk[f < 0.5 ? j : j + 1], i: f < 0.5 ? j : j + 1 }; }
  // avance le long de l'arête, puis passe à la suivante
  avancer(c) { const T = this.T, v = c.vo, e = v.e, i = e.o + Math.round(v.k); let b = 1e9, bk = v.k; for (let q = -4; q <= 6; q++) { const k = Math.round(v.k) + q * v.dir; if (k < 0 || k >= e.n) continue; const d = (T.px[e.o + k] - c.x) ** 2 + (T.py[e.o + k] - c.y) ** 2; if (d < b) { b = d; bk = k; } } v.k = bk; v.d = b; const fin = v.dir > 0 ? e.n - 1 - bk : bk; if (fin <= 1 && v.nx) { v.e = v.nx.e; v.dir = v.nx.dir; v.k = v.dir > 0 ? 0 : v.e.n - 1; v.nx = this.suite(v); } return i; }

  // --- circulation -------------------------------------------------------------------
  // un point de la route, hors de vue mais pas loin, plutôt devant
  coin(d0, d1, ok = () => true) { const { T, P, r } = this, v = Math.hypot(P.vx, P.vy), L = []; T.near(P.x, P.y, (i) => { const dx = T.px[i] - P.x, dy = T.py[i] - P.y, d = Math.hypot(dx, dy); if (d < d0 || d > d1 || !ok(i)) return; L.push(i); if (v > 8 && (dx * P.vx + dy * P.vy) / (d * v) > 0.55) L.push(i, i, i, i); }, Math.ceil(d1 / T.CASE)); return L.length ? L[Math.floor(r.R() * L.length)] : -1; }
  vide(x, y, d = 11) { return !this.r.cars.some((o) => !o.out && Math.hypot(o.x - x, o.y - y) < d); }
  semer(debut = false) {
    const { T, r, P } = this, c = this.trafic.find((q) => q.out); if (!c) return false; const i = this.coin(debut ? 45 : 112, 170, (j) => { const e = T.A[T.ed[j]], t = e.t; if (this.cul(e)) return false; return t === 'n' || t === 'v' || t === 'r' || (t !== 's' && r.R() < 0.2); }); if (i < 0) return false; const e = T.A[T.ed[i]], dir = r.R() < 0.5 ? 1 : -1; if (e.s && e.s !== dir) return false; this.surRoute(c, i, dir); const o = e.ty.hw * 0.48 * dir, x = T.px[i] - T.ty[i] * o, y = T.py[i] + T.tx[i] * o; if (!this.vide(x, y)) return false; c.lane = e.ty.hw * 0.48; c.stun = 0; pose(c, T, x, y, Math.atan2(T.ty[i] * dir, T.tx[i] * dir), 11, i); return true;
  }
  stepTrafic(dt) {
    const { r, P } = this; let n = 0; for (const c of this.trafic) { if (c.out) continue; if (c.stun > 0) c.stun -= dt; const d = Math.hypot(c.x - P.x, c.y - P.y); if (d > 205 || (d > 105 && (c.dead || (c.vo.d || 0) > 400))) { range(c); continue; } n++; } if ((this.ts = (this.ts || 0) - dt) > 0) return; this.ts = 0.5; const max = Math.min(this.trafic.length, (DENSITE[this.reg] || 4) + (this.plus || 0) - (this.course ? 2 : 0) - (this.nuitee ? 2 : 0)); if (n < max) this.semer();
  }
  rouler(c, dt) {
    const { r, T } = this, v = Math.max(0, c.vf); this.avancer(c); const q = c.vo, fin = (q.dir > 0 ? q.e.n - 1 - q.k : q.k) * q.e.ds, g = this.devant(q, 5 + v * 0.42, c.lane), h = this.devant(q, 9 + v * 0.9, c.lane); let vt = Math.min(c.v0 * (q.e.t === 'n' ? 1.15 : q.e.t === 'v' ? 0.82 : 0.95), Math.sqrt(9 / Math.max(0.002, g.k)), Math.sqrt(9 / Math.max(0.002, h.k)) + 3); if (fin < 24) vt = Math.min(vt, 9.5 + fin * 0.12); if (c.stun > 0) vt = 0;
    const ca = Math.cos(c.a), sa = Math.sin(c.a); for (const o of r.cars) { if (o === c || o.out) continue; const dx = o.x - c.x, dy = o.y - c.y, u = dx * ca + dy * sa; if (u < 2 || u > 7 + v * 0.9 || Math.abs(-dx * sa + dy * ca) > 2.3) continue; const ov = o.vx * ca + o.vy * sa; if (ov < v) { vt = Math.min(vt, Math.max(0, ov + (u - 6.8) * 0.8)); if (o.isPlayer && ov < 4 && !(c.horn > r.time)) { c.horn = r.time + 4; this.emit('klaxon', { car: c, x: c.x, y: c.y }); } } }
    steerTo(r, c, dt, g.x, g.y, vt, { slow: 7, rec: 2 }); if (vt < 0.5) { c.ai.stuck = 0; c.bloque = (c.bloque || 0) + dt; if (c.bloque > 7) { c.bloque = 0; c.ai.rev = 0.9; } } else c.bloque = 0;
  }

  // --- gendarmes ---------------------------------------------------------------------
  alerter(n, q) { this.police = { lvl: n, t: 0, perdu: 0, arret: 0, next: 0.4, n: 0 }; this.stars = n; this.emit('sirene', { n }); if (q) { const c = this.flics.find((k) => k.out); if (c) { const { P, T } = this, d = q.w + 5, o = { x: q.x + Math.sin(q.a) * d, y: q.y - Math.cos(q.a) * d }, v = Math.max(12, Math.hypot(P.vx, P.vy) * 0.7); pose(c, T, o.x, o.y, P.a, v); this.police.n = 1; } } }
  stepPolice(dt) {
    const { r, T, P, m } = this, p = this.police; p.t += dt; let pres = 1e9, n = 0, colle = 0; for (const c of this.flics) { if (c.out) continue; const d = Math.hypot(c.x - P.x, c.y - P.y); if (c.dead || d > 185) { if (d > 90 || c.dead && r.time - c.deadT > 5) range(c); continue; } n++; pres = Math.min(pres, d); if (d < 4.4 + (c.len + P.len) * 0.4) colle++; }
    if (p.fin) { p.fin -= dt; if (p.fin <= 0) { for (const c of this.flics) range(c); this.police = null; this.stars = 0; } return; }
    if (p.t > [32, 70, 1e9][p.lvl - 1]) { p.lvl++; this.stars = p.lvl; this.emit('niveau', { n: p.lvl }); } if ((p.next -= dt) <= 0 && n < p.lvl + (p.lvl > 1 ? 1 : 0) && p.perdu < 3) { p.next = 3.4; const c = this.flics.find((k) => k.out), i = c ? this.coin(74, 128) : -1; if (i >= 0 && this.vide(T.px[i], T.py[i])) { const a = Math.atan2(T.ty[i], T.tx[i]), w = Math.atan2(P.y - T.py[i], P.x - T.px[i]); pose(c, T, T.px[i], T.py[i], Math.abs(wrapAngle(w - a)) < 1.57 ? a : wrapAngle(a + Math.PI), 16, i); } }
    p.perdu = pres < 72 ? 0 : p.perdu + dt; if (p.perdu > 7) { const prix = this.gagner(500 * p.lvl); m.semes++; this.emit('seme', { prix }); for (const c of this.flics) range(c); this.police = null; this.stars = 0; return; }
    if ((p.ct = (p.ct || 0) - dt) <= 0) { p.ct = 0.5; p.C = T.champ(P.x, P.y); } const v = Math.hypot(P.vx, P.vy); p.arret = clamp(p.arret + (colle && v < 4.4 ? (0.2 + 0.12 * colle) * dt : -0.5 * dt), 0, 1);
    if (p.arret >= 1) { m.pris++; this.sale = true; this.emit('amende', { prix: 400 + 400 * p.lvl }); p.fin = 4; this.stars = 0; }
  }
  chasser(c, dt) {
    const { r, T, P } = this, p = this.police; if (!p || p.fin) { c.ctl.gas = 0; c.ctl.steer = 0; c.ctl.brake = c.vf > 0.5 ? 1 : 0; c.ctl.turbo = false; return; } const dx = P.x - c.x, dy = P.y - c.y, d = Math.hypot(dx, dy), pv = Math.hypot(P.vx, P.vy); let gx, gy, vt = c.st.vmax * 1.1;
    if (d > 34 && p.C && T.bord(c.x, c.y) < 8) { const L = T.itineraire(p.C, T.nearestIdx(c.x, c.y), 14 + Math.abs(c.vf) * 1.1), k = Math.min(L.length - 1, Math.round((7 + Math.abs(c.vf) * 0.36) / 4)), i = L[k]; gx = T.px[i]; gy = T.py[i]; for (let q = 0; q < L.length; q++) vt = Math.min(vt, Math.sqrt(26 / Math.max(0.002, T.lk[L[q]])) + q * 1.4); }
    else { const l = clamp(d / (Math.abs(c.vf) + 18), 0, 0.7), sd = c.id % 2 ? 1 : -1, ux = pv > 3 ? P.vx / pv : Math.cos(P.a), uy = pv > 3 ? P.vy / pv : Math.sin(P.a), fl = c.id % 3 && d > 7 ? 3 : 0; gx = P.x + P.vx * l - uy * fl * sd; gy = P.y + P.vy * l + ux * fl * sd; vt = Math.min(vt, pv < 5 ? (d < 9 ? 5 : 17) : pv + 6 + Math.max(0, d - 12) * 0.5); }
    steerTo(r, c, dt, gx, gy, vt, { turbo: d > 26 && p.lvl > 1 });
  }

  // --- courses d'un point à un autre ------------------------------------------------------
  lancerDefi(id) {
    const { T } = this, f = defiById(id), n = T.noeud; this.lancer(f, { x: T.nx[n[f.a]], y: T.ny[n[f.a]] }, T.par[n[f.de]]);
  }
  // de l'un des bouts de rue donnés jusqu'au point B
  lancer(f, B, bouts) {
    const { r, T, P } = this; this.fuir(); const C = T.champ(B.x, B.y); let i0 = bouts.map(([e, z]) => { const s = z ? -1 : 1, o = z ? e.o + e.n - 1 : e.o; return { i: o + s, d: T.reste(C, o + s * Math.min(3, e.n - 1)) }; }).sort((a, b) => a.d - b.d)[0].i; const L = T.itineraire(C, i0), cum = [0]; for (let q = 1; q < L.length; q++) cum.push(cum[q - 1] + Math.hypot(T.px[L[q]] - T.px[L[q - 1]], T.py[L[q]] - T.py[L[q - 1]]));
    const X = this.rivaux.slice(0, f.n ?? 3), dir = (q) => { const a = L[Math.min(L.length - 1, q + 1)], b = L[Math.max(0, q)]; return Math.atan2(T.py[a] - T.py[b], T.px[a] - T.px[b]); }; this.course = { f, B, C, L, cum, len: cum[cum.length - 1], t: 0, X, fini: 0, pos: X.length + 1, reste: cum[cum.length - 1] };
    const place = (c, k) => { const q = Math.min(L.length - 2, 1 + (X.length - k) * 2), a = dir(q), o = (k % 2 ? 1 : -1) * Math.min(2.2, T.hw[L[q]] * 0.45), x = T.px[L[q]] - Math.sin(a) * o, y = T.py[L[q]] + Math.cos(a) * o; pose(c, T, x, y, a, 0, L[q]); c.q = q; c.arrive = 0; }; for (const c of this.trafic) if (Math.hypot(c.x - T.px[L[0]], c.y - T.py[L[0]]) < 90) range(c);
    X.forEach((c, k) => { const s = P.st, w = [0.9, 0.955, 1.0][f.lvl] - k * 0.022; c.st = { ...c.st0, vmax: s.vmax * w, acc: s.acc * w, grip: s.grip * (0.96 + 0.02 * f.lvl), brk: s.brk, off: s.off, mass: clamp(c.st0.mass, 0.8, 1.7) }; c.aff = P.aff; c.soin = [0.86, 0.93, 0.99][f.lvl] - k * 0.02; place(c, k); }); place(P, X.length); P.hp = Math.max(P.hp, P.hpMax * 0.6); this.gps = null; this.viser({ ...B, nom: `Arrivée : ${f.nom}`, r: 14 }); this.guider(1); r.countdown = 3.6; r.lastBeep = 99; this.emit('depart', { f }); this.emit('reset', { car: P, x: P.x, y: P.y });
  }
  abandonner() { const c = this.course; if (!c) return; this.course = null; for (const q of this.rivaux) range(q); this.viser(null); }
  resteDe(c) { const C = c.itin || this.course, { T } = this; let q = c.q || 0, b = 1e18; for (let k = Math.max(0, q - 3); k < Math.min(C.L.length, q + 9); k++) { const i = C.L[k], d = (T.px[i] - c.x) ** 2 + (T.py[i] - c.y) ** 2; if (d < b) { b = d; q = k; } } c.q = q; const i = C.L[q], j = C.L[Math.min(C.L.length - 1, q + 1)], l = Math.hypot(T.px[j] - T.px[i], T.py[j] - T.py[i]) || 1, u = ((c.x - T.px[i]) * (T.px[j] - T.px[i]) + (c.y - T.py[i]) * (T.py[j] - T.py[i])) / l; return { d: C.len - C.cum[q] - clamp(u, -4, 4), loin: Math.sqrt(b) }; }
  stepCourse(dt) {
    const { r, T, P, m } = this, c = this.course; c.t += dt; for (const x of c.X) if (!x.arrive) { const q = this.resteDe(x); x.reste = q.d; if (Math.hypot(x.x - c.B.x, x.y - c.B.y) < 12 || q.d < 6) { x.arrive = ++c.fini; x.tf = c.t; } }
    // hors du chemin prévu, on compte la distance par la route : couper reste permis
    const q = this.resteDe(P), i = T.nearestIdx(P.x, P.y); if (q.loin > 16) { const d = T.reste(c.C, i) + Math.max(0, T.bord(P.x, P.y)); c.reste = d; let k = c.L.indexOf(i); if (k >= 0) P.q = k; } else c.reste = q.d; c.pos = 1 + c.X.filter((x) => x.arrive || x.reste < c.reste).length;
    if (Math.hypot(P.x - c.B.x, P.y - c.B.y) < 14) this.conclure(c);
  }
  conclure(c) {
    const { m } = this; { const pos = c.fini + 1, win = pos === 1, old = m.defis[c.f.id] || { n: 0, w: 0, t: null }, prime = Math.round((c.len * [0.55, 0.75, 1][c.f.lvl] * (win ? 1 : pos === 2 ? 0.45 : 0.2) * (old.w && win ? 0.5 : 1)) / 50) * 50; m.defis[c.f.id] = { n: old.n + 1, w: old.w + (win ? 1 : 0), t: win || old.t ? Math.min(old.t ?? 1e9, win ? c.t : 1e9) : null }; this.gagner(prime); this.emit('verdict', { f: c.f, pos, n: c.X.length + 1, win, t: c.t, prime, premiere: win && !old.w }); this.course = null; this.fini = { t: 5 }; this.viser(null); }
  }
  courir(c, dt) {
    const { r, T, P } = this, C = this.course; if (!C || c.arrive) { c.ctl.steer *= 0.9; c.ctl.gas = 0; c.ctl.brake = c.vf > 9 ? 0.6 : 0; c.ctl.turbo = false; if (!C && Math.hypot(c.x - P.x, c.y - P.y) > 80 || c.arrive && C && C.t - c.tf > 3) range(c); return; }
    const v = Math.max(0, c.vf), L = (c.itin || C).L, q = c.q || 0, st = c.st, ds = 4, k = Math.min(L.length - 1, q + Math.max(2, Math.round((6 + v * 0.36) / ds))), i = L[k], sx = T.px[L[Math.min(L.length - 1, k + 1)]] - T.px[L[k - 1]], sy = T.py[L[Math.min(L.length - 1, k + 1)]] - T.py[L[k - 1]], l = Math.hypot(sx, sy) || 1; let o = Math.sin(c.id * 2.1 + r.time * 0.13) * Math.min(1.8, T.hw[i] * 0.35), vt = st.vmax * 1.3;
    for (let n = 0; n < 34 && q + n < L.length; n++) { const j = L[q + n], g = st.grip * [1, 0, 0, 0, 0, 0, 0, 0, 0.82, 0.76, 0.72][T.rs[j]] * 0.92 * c.soin, w = Math.sqrt(g / Math.max(0.0015, T.lk[j])); vt = Math.min(vt, Math.sqrt(w * w + 2 * 20 * Math.max(0, n * ds - 4))); }
    const ec = c.itin && c.itin !== C.itin ? 0 : (c.reste ?? C.reste) - C.reste; vt *= clamp(1 + ec * 0.0016, 0.86, 1.09) * (r.rubber > 1.2 ? 0.96 : r.rubber < 0.8 ? 1.03 : 1); const ca = Math.cos(c.a), sa = Math.sin(c.a); for (const x of r.cars) { if (x === c || x.out) continue; const dx = x.x - c.x, dy = x.y - c.y, u = dx * ca + dy * sa, w = -dx * sa + dy * ca; if (u > 1.5 && u < 5 + v * 0.7 && Math.abs(w) < 2.6 && x.vx * ca + x.vy * sa < v - 0.5) o = clamp(w > 0 ? o - 3.4 : o + 3.4, -T.hw[i] + 1.4, T.hw[i] - 1.4); }
    steerTo(r, c, dt, T.px[i] - (sy / l) * o, T.py[i] + (sx / l) * o, vt, { turbo: v > 12 && ec > 25 && c.nitro > 45, slow: 12 });
  }

  // --- pépins ---------------------------------------------------------------------------
  // au fond de l'eau : on coule, puis la dépanneuse
  sortir(c, dt) { c.trou -= dt; const f = Math.exp(-3 * dt); c.vx *= f; c.vy *= f; c.vf *= f; c.x += c.vx * dt; c.y += c.vy * dt; c.z = Math.max(-1.6, c.z - dt * 1.1); c.boosting = false; c.slip = 0; if (c.trou <= 0) { c.trou = 0; if (!c.isPlayer) { range(c); return; } this.remorquer('plouf'); } }
  remorquer(k) { const { P } = this, prix = this.course ? 0 : k === 'plouf' ? 150 : 300; this.r.reset(P); P.hp = Math.max(P.hp, P.hpMax * 0.7); P.nitro = Math.max(P.nitro, 30); if (this.police && !this.police.fin) { for (const c of this.flics) range(c); this.police = null; this.stars = 0; } if (prix) this.emit('depanne', { k, prix }); }
  // la voiture du joueur ne finit jamais à la casse : on la remorque
  sauver(c) { if (!c.isPlayer) return false; if (!(c.trou > 0)) { c.hp = 1; this.emit('panne', { car: c, x: c.x, y: c.y }); this.remorquer('panne'); } return true; }
  fuir() { if (this.police) { for (const c of this.flics) range(c); this.police = null; this.stars = 0; } }
  // déplacement rapide : posé sur la route la plus proche du lieu
  deposer(x, y) { const { T, P } = this, i = T.nearestIdx(x, y); this.fuir(); pose(P, T, T.px[i], T.py[i], Math.atan2(T.ty[i], T.tx[i]), 0, i); for (const c of [...this.trafic, ...this.rivaux]) range(c); for (let k = 0; k < 6; k++) this.semer(true); this.emit('reset', { car: P, x: P.x, y: P.y }); }
  touch(A, B) { const { P, r } = this, o = A === P ? B : B === P ? A : null; for (const c of [A, B]) if (c.npc === 'trafic' && Math.abs(A.vf - B.vf) > 7) c.stun = 1.6; if (!o || Math.hypot(A.vx - B.vx, A.vy - B.vy) < 9 || this.police || this.course) return; if (o.npc === 'trafic' && !(r.time - this.dernier < 3)) { this.dernier = r.time; this.serie = this.t - (this.serieT || -99) < 40 ? this.serie + 1 : 1; this.serieT = this.t; if (this.serie >= 3) { this.serie = 0; this.alerter(1); } } }
  fell() {} impact() {} choc() {} take() { return 0; }
  end() {}

  // --- tableau de bord ---------------------------------------------------------------------
  hud() {
    const L = [], p = this.police, c = this.course, g = this.glisse; if (c) { L.push({ t: `${c.pos}${c.pos > 1 ? 'e' : 'er'} sur ${c.X.length + 1}`, sub: c.f.nom, big: true, p: 1 - c.reste / c.len }); L.push({ t: distTxt(c.reste), sub: 'arrivée' }); } else if (this.gps) L.push({ t: distTxt(this.reste ?? 0), sub: this.gps.nom }); if (p && !p.fin) { if (p.arret > 0.05) L.push({ t: 'Contrôle', sub: 'accélère !', p: p.arret, warn: true }); else if (p.perdu > 0.8) L.push({ t: 'Semés ?', p: p.perdu / 7 }); } if (g && g.p > 20) L.push({ t: `${Math.round(g.p / 10) * 10} pts`, sub: 'glisse', p: g.p / g.z.e[2] }); return L;
  }
}
export const distTxt = (d) => (d >= 995 ? `${(d / 1000).toFixed(1).replace('.', ',')} km` : `${Math.round(d / 10) * 10} m`);
export { money };
