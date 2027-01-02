// La vraie Ferraille Royale : on saute en parachute sur la Côte de Fer, sans rien, et la rouille referme le pays.
// Les caisses, le cercle, les robots et le classement ; aucun rendu ici.
import { Balade, pose, newMonde } from './balade.js';
import { clamp, wrapAngle, rng } from './util.js';
import { steerTo } from './cops.js';
import { filer } from './cavale.js';
import { wantsSpecial } from './arms.js';
import { adversaires } from './pilotage.js';
import { NB_NAINS } from './data/monde.js';
import { racerById, fightStats } from './data/race.js';
import { NB_R, RYTHMES, SAUTS_R, CERCLES, PLUS_R, ARMES_R, COLIS_R, PLAQUE, VIE_R, defRoyale, cleRoyale } from './data/royale.js';

const HAUT = 62, CHUTE = 8.2, pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, UP = { engine: 2, tires: 2, armor: 1, gun: 0 };
const TIR = [[0.5, 0.8], [0.72, 1], [0.95, 1.15]]; // selon le niveau : envie d'en découdre, et ce que tu encaisses

// --- réglages, records --------------------------------------------------------------------
const n0 = (v) => (Number.isFinite(v) ? v : 0);
export function cleanRoyale(j, auto = racerById) { const d = defRoyale(), o = j && typeof j === 'object' ? j : {}; return { car: typeof o.car === 'string' && auto(o.car) ? o.car : d.car, n: NB_R.includes(o.n) ? o.n : d.n, rythme: RYTHMES[o.rythme] ? o.rythme : d.rythme, saut: SAUTS_R[o.saut] ? o.saut : d.saut, lvl: [0, 1, 2].includes(o.lvl) ? o.lvl : d.lvl }; }
export const cleanRoyales = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' && !Array.isArray(o) ? o : {}).filter(([k, r]) => { const [a, n, t, l] = k.split('/'); return a === 'r' && NB_R.includes(+n) && RYTHMES[t] && ['0', '1', '2'].includes(l) && r && n0(r.n) > 0; }).map(([k, r]) => [k, { n: r.n | 0, v: clamp(n0(r.v) | 0, 0, r.n | 0), pos: clamp(n0(r.pos) | 0, 1, 30), k: Math.max(0, n0(r.k) | 0) }]));
export const joindreR = (a = {}, b = {}) => { const o = { ...a }; for (const [k, r] of Object.entries(b)) { const q = o[k]; o[k] = q ? { n: Math.max(q.n, r.n), v: Math.max(q.v, r.v), pos: Math.min(q.pos, r.pos), k: Math.max(q.k, r.k) } : r; } return o; };
export function noterR(recs, run) {
  const k = cleRoyale(run.j), r = recs[k], f = (run.j.n / 30) * [0.7, 1, 1.4][run.j.lvl], out = { ...run, old: r ? { ...r } : null }; out.prime = Math.round((((run.win ? 9000 : 3200 * Math.max(0, 1 - (run.pos - 1) / (run.j.n * 0.6)) ** 1.6) + run.k * 350) * f) / 50) * 50; out.record = !!r && (run.pos < r.pos || run.k > r.k); out.premiere = run.win && !r?.v;
  recs[k] = { n: (r?.n || 0) + 1, v: (r?.v || 0) + (run.win ? 1 : 0), pos: Math.min(r?.pos ?? 99, run.pos), k: Math.max(r?.k || 0, run.k) }; return out;
}
// tout le monde a la même force de caisse, à peu de chose près ; personne n'a d'arme
export function plateauR(j, me, seed) {
  const car = racerById(j.car), nu = (st) => ({ ...st, gun: 1, gunDmg: 4.2, gunRate: 7 }), st = nu(fightStats(car, UP, true)), x = { arme: null, mines: 0, life: VIE_R, at: { x: 0, y: 0, a: 0 } };
  const L = [], vus = new Set(); for (let t = 0; L.length < j.n - 1 && t < 9; t++) for (const q of adversaires(car, 20, j.lvl, seed + t * 977, true)) { let e = q; if (L.length >= j.n - 1) continue; if (vus.has(e.name)) { const p = t ? PLUS_R.find((z) => !vus.has(z[0])) : null; if (!p) continue; e = { ...e, name: p[0], color: p[1], color2: p[2], look: undefined, did: p[0] }; } vus.add(e.name); L.push({ ...e, did: `${e.did}-${t}`, stats: nu(e.stats), up: {}, aggr: 0.3 + 0.6 * rng(seed + L.length * 31)(), slot: L.length + 1, ...x }); }
  return [{ isPlayer: true, did: 'me', ...me, car, up: {}, stats: st, skill: 0.94, aggr: 0.5, slot: 0, ...x }, ...L];
}

export class Royale extends Balade {
  // o.royale : { ...réglages, seed }
  debut() {
    const { r, T, o } = this, j = (this.royale = o.royale), R = (this.R = rng(j.seed || 1)); this.etape = true; this.nains = []; this.vu = []; this.lus = new Set(); this.f = RYTHMES[j.rythme][1]; this.vivants = r.racers.length; this.fouilles = new Set(); this.colis = null; this.nColis = 0; this.saut = true; this.fin = null; this.meilleur = this.vivants; r.playerDmg = TIR[j.lvl][1]; r.murs = true;
    for (const c of r.racers) { c.bl = 0; c.arme = null; c.mines = 0; c.ammo = 0; c.kills = 0; c.blinde = (d, how) => this.encaisser(c, d, how); if (!c.isPlayer) { c.brain = (q, k, dt) => this.robot(k, dt); c.rb = { t: R() * 0.6, k: '', p: null, dev: 0, td: 0 }; } }
    this.caisses(); this.larguer(); const z = this.z = { k: -1, x: 2000, y: 1200, r: 2800, st: 'attente', t: 0 }; this.suivant(z);
  }
  // un point de route au hasard, dans un disque ou dans une région
  point(ok = () => true) { const { T, R } = this; for (let t = 0; t < 400; t++) { const i = Math.floor(R() * T.n); if (T.terre(T.px[i], T.py[i]) > 12 && T.lac(T.px[i], T.py[i]) < -0.1 && ok(T.px[i], T.py[i], i)) return i; } return T.nearestIdx(this.z?.x ?? 2000, this.z?.y ?? 1200); }

  // --- les caisses : deux ou trois à chaque carrefour, d'autres en chemin, et chez les commerçants -----------
  caisses() {
    const { r, T, R } = this, L = [], K = ['boite', 'boite', 'boite', 'ammo', 'ammo', 'ammo', 'blindage', 'blindage', 'fix', 'nitro'], met = (kind, i, o) => { const x = T.px[i] - T.ty[i] * o, y = T.py[i] + T.tx[i] * o; if (T.terre(x, y) < 6 || L.some((p) => Math.hypot(p.x - x, p.y - y) < 11)) return; L.push(this.caisse(kind, x, y, i)); };
    for (let n = 0; n < T.nx.length; n++) for (const [e, z] of T.par[n]) { if (R() < 0.28) continue; const q = Math.min(e.n - 3, 5 + Math.floor(R() * 8)); met(R.pick(K), z ? e.o + e.n - 1 - q : e.o + q, R.range(-1, 1) * (e.ty.hw - 1.5)); }
    for (const e of T.A) for (let q = 24; q < e.n - 20; q += 26 + Math.floor(R() * 22)) met(R.pick(K), e.o + q, R.range(-1, 1) * (e.ty.hw - 1.5)); r.pickups = L;
  }
  caisse(kind, x, y, i, o = {}) { const { T } = this; i ??= T.nearestIdx(x, y); return { kind, x, y, i, s: 0, el: T.elAt(i, x, y), fixe: true, on: true, t: 0, ...o }; }
  take() { return 0; }
  prise(p, c) {
    p.t = 1e9; const moi = c.isPlayer; if (p.kind === 'blindage') c.bl = Math.min(100, c.bl + PLAQUE);
    if (p.kind === 'boite') { if (p.big) { const k = this.R.pick(Object.keys(COLIS_R)); c.arme = k; c.mines = COLIS_R[k]; c.ammo = 100; c.bl = 100; c.nitro = 100; c.hp = Math.min(c.hpMax, c.hp + c.hpMax * 0.4); } else if (c.mines > 0) c.mines = Math.min(8, c.mines + 2); else { const k = p.a || this.tirer(); c.arme = k; c.mines = ARMES_R[k][1]; } if (moi) this.emit('armeR', { k: c.arme, n: c.mines, colis: !!p.big }); if (p.big) { this.colis = null; if (!moi) this.emit('colisR', { k: 'pris', car: c }); } }
    if (moi && !(p.kind === 'boite')) this.emit('caisseR', { k: p.kind });
  }
  tirer() { const E = Object.entries(ARMES_R); let t = this.R() * E.reduce((s, [, [w]]) => s + w, 0); for (const [k, [w]] of E) if ((t -= w) <= 0) return k; return 'mine'; }
  // le blindage prend les deux tiers du coup ; un arbre froisse, il ne tue pas
  encaisser(c, d, how) { if (this.saut && c.para) return 0; if (how === 'rouille') return d; if (how === 'mur') return d * (c.isPlayer ? 0.3 : 0.06); if (how === 'choc' || how === 'bump') d *= 0.8; const a = Math.min(c.bl, d * 0.66); c.bl -= a; return d - a; }

  // --- le saut ---------------------------------------------------------------------------------------
  larguer() {
    const { r, T, R, P, royale: j } = this, Z = ['port', 'plaine', 'foret', 'cimes', 'usines', 'desert'], but = j.saut === 'hasard' ? R.pick(Z) : j.saut, pris = [];
    r.racers.forEach((c, k) => { const reg = c === P ? but : k < 4 ? but : Z[k % Z.length], i = this.point((x, y) => T.region(x, y) === reg && pris.every((q) => Math.hypot(q[0] - x, q[1] - y) > 60)), a = R() * 6.28, d = R.range(25, 90); pris.push([T.px[i], T.py[i]]); pose(c, T, T.px[i] - Math.cos(a) * d, T.py[i] - Math.sin(a) * d, a, 14); c.z = c.pz = HAUT + R() * 6; c.air = true; c.para = true; c.vz = -CHUTE; c.vise = i; c.guide = (q, x, dt) => this.planer(x, dt); });
  }
  planer(c, dt) {
    const { T } = this, g = c.ctl; if (!c.isPlayer) { const e = wrapAngle(Math.atan2(T.py[c.vise] - c.y, T.px[c.vise] - c.x) - c.a), d = Math.hypot(T.px[c.vise] - c.x, T.py[c.vise] - c.y); g.steer = clamp(e * 2, -1, 1); g.gas = d > 50 ? 1 : 0; g.brake = d < 22 ? 1 : 0; }
    c.w += (g.steer * 1.5 - c.w) * Math.min(1, dt * 4); c.a = wrapAngle(c.a + c.w * dt); const v = 14 + 13 * (g.gas || 0) - 8 * (g.brake || 0); c.vf += (v - c.vf) * Math.min(1, dt * 1.6); c.vx = Math.cos(c.a) * c.vf; c.vy = Math.sin(c.a) * c.vf; const x = c.x + c.vx * dt, y = c.y + c.vy * dt; if (x > T.x0 + 150 && x < T.x1 - 150) c.x = x; if (y > T.y0 + 170 && y < T.y1 - 170) c.y = y;
    c.i = T.nearestIdx(c.x, c.y); const el = Math.max(0, T.elAt(c.i, c.x, c.y)); c.z += (c.el || 0) - el; c.el = el; c.z -= CHUTE * dt; c.vz = -CHUTE; if (c.z > 0) return; this.atterrir(c);
  }
  atterrir(c) {
    const { T } = this, o = { x: 1, y: 0 }; c.guide = null; c.para = false; c.z = c.pz = c.vz = 0; c.air = false; c.w = 0; let ok = T.terre(c.x, c.y) > 5; for (let k = 0; ok && k < 6; k++) { const h = T.hit(c.i, c.x, c.y, 1.6, o); if (h < 0) break; c.x -= o.x * (h + 0.4); c.y -= o.y * (h + 0.4); if (k === 5) ok = false; } if (!ok) { const i = T.nearestIdx(c.x, c.y); pose(c, T, T.px[i], T.py[i], Math.atan2(T.ty[i], T.tx[i]), 8, i); c.nitro = 60; } c.i = T.nearestIdx(c.x, c.y); c.el = T.elAt(c.i, c.x, c.y); c.ai.stuck = c.ai.rev = 0; if (c.isPlayer) this.emit('posee', { car: c, x: c.x, y: c.y }); else if (Math.hypot(c.x - this.P.x, c.y - this.P.y) < 120) this.emit('poseeR', { car: c, x: c.x, y: c.y });
  }

  // --- le cercle ---------------------------------------------------------------------------------------
  // où ira le prochain : dans l'actuel, sur une route, et le plus possible au sec
  suivant(z) {
    const { T, R } = this, k = z.k + 1, C = CERCLES[k]; if (!C) return; const r1 = C[2], marge = Math.max(0, z.r - r1); let b = null; for (let t = 0; t < 26; t++) { const i = this.point((x, y) => (k === 0 ? x > 700 && x < 3400 && y > 420 && y < 1950 : Math.hypot(x - z.x, y - z.y) <= marge)), x = T.px[i], y = T.py[i]; let s = R() * 0.25; for (let q = 0; q < 12; q++) { const a = (q / 12) * 6.283; if (T.terre(x + Math.cos(a) * r1 * 0.8, y + Math.sin(a) * r1 * 0.8) > 0) s += 1 / 12; } if (!b || s > b.s) b = { s, x, y }; }
    Object.assign(z, { k, x0: z.x, y0: z.y, r0: z.r, x1: b.x, y1: b.y, r1, st: 'attente', t: C[0] * this.f, d: C[1] * this.f, mal: k ? CERCLES[k - 1][3] : 0.008 }); if (k) this.emit('cercle', { k, r: r1 });
  }
  stepCercle(dt) {
    const { r, z } = this; if (z.st === 'clos') return; z.t -= dt; if (z.st === 'ferme') { const f = 1 - clamp(z.t / z.d, 0, 1); z.x = z.x0 + (z.x1 - z.x0) * f; z.y = z.y0 + (z.y1 - z.y0) * f; z.r = z.r0 + (z.r1 - z.r0) * f; }
    if (z.t <= 0) { if (z.st === 'attente') { z.st = 'ferme'; z.t = z.d; z.mal = CERCLES[z.k][3]; this.emit('ferme', { k: z.k }); if (z.k < 4) this.parachuter(); } else { z.x = z.x1; z.y = z.y1; z.r = z.r1; if (CERCLES[z.k + 1]) this.suivant(z); else { z.st = 'clos'; z.t = 0; } } }
    if ((this.tm = (this.tm || 0) - dt) > 0) return; this.tm = 0.5; for (const c of r.racers) { if (c.dead || c.out || c.para) continue; const h = Math.hypot(c.x - z.x, c.y - z.y) > z.r; if (c.isPlayer && h !== c.rouille) this.emit('rouille', { on: h }); c.rouille = h; if (!h) continue; const q = c.hpMax * z.mal * (z.st === 'clos' ? 1.5 : 1) * 0.5; if (c.hp <= q && !(c.lastHitBy && r.time - c.lastHitT < 6)) c.elim = 'rouille'; r.damage(c, q, null, 'rouille'); }
  }
  // un avion passe : un gros colis descend dans le prochain cercle, et tout le monde le voit
  parachuter() { const { T, z } = this; if (this.colis) return; const i = this.point((x, y) => Math.hypot(x - z.x1, y - z.y1) < Math.max(60, z.r1 * 0.8)); this.colis = { x: T.px[i], y: T.py[i], i, el: T.elAt(i, T.px[i], T.py[i]), z: 80, t: 0 }; this.nColis++; this.emit('colisR', { k: 'vole', x: this.colis.x, y: this.colis.y }); }

  // --- à chaque pas ------------------------------------------------------------------------------------
  step(dt) {
    const { r, T, P } = this; this.t += dt; this.reper = (this.reper || 0) - dt; if (this.reper <= 0) { this.reper = 0.3; for (const c of r.racers) c.loin = c !== P && Math.hypot(c.x - P.x, c.y - P.y) > 250; const q = T.region(P.x, P.y); if (q !== this.reg) { this.reg = q; if (!this.saut) this.emit('regionR', { id: q }); } if (this.gps) { this.tr = 0; this.guider(0); } this.guiderZone(); }
    if (this.saut) { if (!r.racers.some((c) => c.para)) this.saut = false; } else this.stepCercle(dt); const q = this.colis; if (q && !q.pose) { q.z -= 7.5 * dt; if (q.z <= 0) { q.z = 0; q.pose = this.caisse('boite', q.x, q.y, q.i, { big: true }); r.pickups.push(q.pose); this.emit('colisR', { k: 'pose', x: q.x, y: q.y }); } }
    this.nage(dt); for (const c of r.racers) { if (c.ammo > 0 && c.cd > 0.1 && c.ctl.fire) c.bruit = r.time; if (c.dead && !this.fouilles.has(c)) this.casse(c); }
    if (this.fin && !this.fin.dit && (this.fin.t -= dt) <= 0) { this.fin.dit = true; this.emit('royale', { run: this.bilan() }); }
  }
  // dehors, la route à suivre mène au prochain cercle
  guiderZone() { const { P, z, T } = this, d = Math.hypot(P.x - z.x1, P.y - z.y1), dehors = d > z.r1 * 0.92 && !this.saut && !P.dead; this.dehors = dehors ? Math.max(0, d - z.r1) : 0; if (!dehors) { if (this.gps) this.viser(null); return; } const cle = `${z.k}`; if (this.gps?.cle === cle) return; let b = null; const a = Math.atan2(P.y - z.y1, P.x - z.x1); for (let q = 0; q < 24; q++) { const e = a + (q % 2 ? 1 : -1) * Math.ceil(q / 2) * 0.16, f = z.r1 * 0.7, i = T.nearestIdx(z.x1 + Math.cos(e) * f, z.y1 + Math.sin(e) * f); if (Math.hypot(T.px[i] - z.x1, T.py[i] - z.y1) < z.r1 * 0.85 || z.r1 < 60) { b = i; break; } } const i = b ?? T.nearestIdx(z.x1, z.y1); this.viser({ x: T.px[i], y: T.py[i], nom: 'À l\'abri', r: -99, cle }); }
  nage(dt) { const { r, T } = this; if ((this.tn = (this.tn || 0) - dt) > 0) return; this.tn = 0.1; for (const c of r.racers) if (!c.dead && !c.para && !(c.trou > 0) && T.terre(c.x, c.y, c.el) < -4 && c.z < 0.4) { c.trou = 1.3; c.plouf = true; if (c.isPlayer || Math.hypot(c.x - this.P.x, c.y - this.P.y) < 80) this.emit('plouf', { car: c, x: c.x, y: c.y }); } }
  sortir(c, dt) { c.trou -= dt; const f = Math.exp(-3 * dt); c.vx *= f; c.vy *= f; c.vf *= f; c.x += c.vx * dt; c.y += c.vy * dt; c.z = Math.max(-1.6, c.z - dt * 1.1); c.boosting = false; c.slip = 0; if (c.trou <= 0) { c.trou = 0; this.r.reset(c); this.r.damage(c, c.hpMax * 0.2, null, 'rouille'); } }
  // une épave : son arme et ses plaques restent par terre
  casse(c) {
    const { r, P } = this; this.fouilles.add(c); this.vivants--; c.rang = this.vivants + 1; c.tR = r.time; const by = c.elim === 'rouille' ? null : c.lastHitBy && c.deadT - c.lastHitT < 6 ? c.lastHitBy : null; c.par = by; const L = []; if (c.mines > 0 && c.arme) L.push(['boite', { a: c.arme }]); L.push([c.bl > 25 ? 'blindage' : this.R() < 0.5 ? 'fix' : 'ammo', {}]); if (c.ammo > 25) L.push(['ammo', {}]); L.forEach(([k, o], q) => { const a = c.a + 1.6 + q * 2.1, x = c.x + Math.cos(a) * 4.2, y = c.y + Math.sin(a) * 4.2; if (this.T.terre(x, y) > 1) r.pickups.push(this.caisse(k, x, y, c.i, o)); });
    this.emit('elimR', { car: c, by, n: this.vivants, rouille: c.elim === 'rouille' }); if (c === P) this.fin = { t: 2.6, win: false }; else if (this.vivants <= 1) { this.z.mal = 0; for (const q of r.racers) if (!q.dead) q.invincible = true; } if (this.vivants <= 1 && !P.dead && !this.fin) { this.fin = { t: 2.4, win: true }; this.emit('victoireR', { car: P }); }
  }
  bilan() { const { r, P, royale: j } = this, win = !P.dead, L = r.racers.slice().sort((a, b) => (a.dead ? 1 : 0) - (b.dead ? 1 : 0) || (a.dead ? b.tR - a.tR : b.kills - a.kills)); return { j, win, pos: win ? 1 : P.rang, k: P.kills, t: Math.round(r.time), rouille: P.elim === 'rouille', par: P.par?.name || null, colis: this.nColis, L: L.map((c) => ({ did: c.did, nom: c.name, auto: c.car.name, col: c.color, moi: c === P, vif: !c.dead, k: c.kills, t: c.tR || null, par: c.elim === 'rouille' ? 'la rouille' : c.par?.name || null })) }; }
  sauver(c) { if (c.invincible) { c.hp = Math.max(1, c.hp); return true; } return false; }
  abandonner() {} alerter() {} deposer() {} touch() {} remorquer() {}

  // --- les robots ----------------------------------------------------------------------------------------
  // qui est tout près ? Le plus proche qu'on puisse voir
  proie(c, d) { const { r } = this; let b = null, bs = d; for (const o of r.racers) { if (o === c || o.dead || o.out || o.para || o.trou > 0) continue; const e = Math.hypot(o.x - c.x, o.y - c.y); if (e > d || r.smoked(o.x, o.y, o.el)) continue; const s = e * (o === c.lastHitBy && r.time - c.lastHitT < 5 ? 0.5 : 1) * (0.7 + 0.3 * (o.hp / o.hpMax)); if (s < bs) { bs = s; b = o; } } return b; }
  penser(c) {
    const { r, T, z, R, royale: j } = this, b = c.rb, vie = c.hp / c.hpMax, arme = c.ammo > 8 || c.mines > 0, d1 = Math.hypot(c.x - z.x1, c.y - z.y1), dz = Math.hypot(c.x - z.x, c.y - z.y), v = c.st.vmax * 0.5, presse = d1 > z.r1 && (z.st === 'ferme' || z.t * v < d1 - z.r1 + 150) || dz > z.r - 25;
    b.t = 0.35 + R() * 0.4; const p = this.proie(c, arme ? 74 : 40); b.o = p; c.ctl.mine = c.mines > 0 && r.time > 8 && wantsSpecial(r, c) && R() < TIR[j.lvl][0]; b.feu = 0; if (c.ammo > 0 && p && r.targetFor(c, 44, 0.1) && R() < 0.25 + TIR[j.lvl][0] * 0.7) b.feu = 0.25 + R() * 0.5;
    if (presse) { this.aller(c, 'zone', z.x1, z.y1, Math.max(12, z.r1 * 0.55)); return; }
    if (p && arme && vie > 0.3 && (c.aggr > 0.35 || p === c.lastHitBy || z.k > 2)) { b.k = 'chasse'; return; } if (p && (vie < 0.3 || !arme) && Math.hypot(p.x - c.x, p.y - c.y) < 34) { b.k = 'fuite'; return; }
    if (b.k === 'butin' && b.p?.on && Math.hypot(b.p.x - z.x, b.p.y - z.y) < z.r) return; let m = null, ms = 1e9; const veut = (q) => (q.big ? 3.5 : q.kind === 'boite' ? (c.mines > 2 ? 0.5 : 2.2) : q.kind === 'ammo' ? (c.ammo > 60 ? 0.3 : 2) : q.kind === 'blindage' ? (c.bl > 60 ? 0.3 : 1.6) : q.kind === 'fix' ? (vie > 0.85 ? 0.1 : 2.6 - vie * 2) : c.nitro > 60 ? 0.2 : 0.7);
    for (const q of r.pickups) { if (!q.on) continue; const d = Math.hypot(q.x - c.x, q.y - c.y); if (d > (q.big ? 700 : 260) || Math.hypot(q.x - z.x1, q.y - z.y1) > z.r1 + 120 && Math.hypot(q.x - z.x, q.y - z.y) > z.r - 30) continue; const s = (d + 25) / veut(q); if (s < ms) { ms = s; m = q; } } if (m && ms < 320) { b.k = 'butin'; b.p = m; b.C = null; return; }
    if (b.k !== 'rode' || Math.hypot(b.x - c.x, b.y - c.y) < 30) { const i = this.point((x, y) => Math.hypot(x - z.x1, y - z.y1) < Math.max(20, z.r1 * 0.8)); this.aller(c, 'rode', T.px[i], T.py[i], 15); }
  }
  aller(c, k, x, y, r) { const b = c.rb; if (b.k === k && Math.hypot(b.x - x, b.y - y) < 20) return; if (k === 'zone') { const a = Math.atan2(c.y - y, c.x - x), i = this.T.nearestIdx(x + Math.cos(a) * r, y + Math.sin(a) * r); x = this.T.px[i]; y = this.T.py[i]; if (b.k === k && Math.hypot(b.x - x, b.y - y) < 20) return; } b.k = k; b.x = x; b.y = y; b.C = null; }
  robot(c, dt) {
    const { r, T } = this, b = c.rb, g = c.ctl; if (this.fin?.win) { g.gas = 0; g.brake = c.vf > 1 ? 1 : 0; g.fire = g.mine = g.turbo = false; return; } if ((b.t -= dt) <= 0) this.penser(c); else g.mine = false; b.feu -= dt; g.fire = b.feu > 0;
    let x, y, vt = c.st.vmax, tb = false; const o = b.o; if (b.k === 'chasse' && o && !o.dead) { const d = Math.hypot(o.x - c.x, o.y - c.y), l = clamp(d / 40, 0, 0.6); x = o.x + o.vx * l; y = o.y + o.vy * l; vt = Math.max(13, Math.hypot(o.vx, o.vy) + (d > 14 ? 8 : 2)); tb = d > 24 && c.nitro > 40; }
    else if (b.k === 'fuite' && o && !o.dead) { x = c.x * 2 - o.x; y = c.y * 2 - o.y; const z = this.z, f = 0.5; x = x + (z.x1 - x) * f * 0.2; y = y + (z.y1 - y) * f * 0.2; tb = c.nitro > 20; }
    else if (b.k === 'butin' && b.p) { x = b.p.x; y = b.p.y; vt = Math.min(vt, 9 + Math.hypot(x - c.x, y - c.y) * 0.55); } else { x = b.x ?? this.z.x1; y = b.y ?? this.z.y1; tb = b.k === 'zone' && c.nitro > 50; }
    const d = Math.hypot(x - c.x, y - c.y); if (d > 70 && (b.k === 'butin' || b.k === 'zone' || b.k === 'rode')) { b.C ||= T.champ(x, y); if (T.reste(b.C, T.nearestIdx(c.x, c.y)) < d * 3.2 + 60) { filer(r, c, b.C, dt, { allure: 0.92 + 0.06 * this.royale.lvl, turbo: tb }); return; } }
    if ((b.td -= dt) <= 0) { b.td = 0.09; b.dev = this.detour(c, Math.atan2(y - c.y, x - c.x), d); } if (b.dev) { const a = Math.atan2(y - c.y, x - c.x) + b.dev; x = c.x + Math.cos(a) * 16; y = c.y + Math.sin(a) * 16; vt = Math.min(vt, 19); } steerTo(r, c, dt, x, y, vt, { turbo: tb, slow: 12 });
  }
  // un arbre, une maison ou la mer devant : on passe à côté
  detour(c, a, d) { const { T } = this, o = {}, v = 5 + Math.abs(c.vf) * 0.5, L = [Math.min(d, 5), Math.min(d, v)], ko = (e) => L.some((l) => { const x = c.x + Math.cos(e) * l, y = c.y + Math.sin(e) * l; return T.hit(c.i, x, y, 1.9, o) > 0 || T.terre(x, y) < 1; }); if (!ko(a)) return 0; for (const q of [0.35, -0.35, 0.7, -0.7, 1.2, -1.2, 1.9, -1.9]) if (!ko(a + q)) return q; return 0; }

  // --- l'écran --------------------------------------------------------------------------------------------
  // sur la petite carte, on ne voit que ceux qui sont tout près, ou qui tirent
  visible(c) { const d = Math.hypot(c.x - this.P.x, c.y - this.P.y); return d < 130 || d < 420 && this.r.time - (c.bruit ?? -9) < 1.2; }
  hud() {
    const { z, P } = this, mm = (t) => `${Math.floor(Math.max(0, t) / 60)}:${String(Math.floor(Math.max(0, t) % 60)).padStart(2, '0')}`, L = [{ t: pl(this.vivants, 'voiture'), sub: P.kills ? pl(P.kills, 'épave') + ' pour toi' : 'encore en vie', big: true }]; if (P.para) { L.push({ t: 'Parachute', sub: 'choisis ta route', p: clamp(P.z / HAUT, 0, 1) }); return L; }
    if (z.st === 'clos') L.push({ t: 'Rouille partout', sub: 'le dernier qui roule', warn: true }); else if (P.rouille) L.push({ t: 'Tu rouilles !', sub: this.dehors ? `l'abri est à ${Math.round(this.dehors / 10) * 10} m` : 'rentre dans le cercle', warn: true }); else if (this.saut) L.push({ t: 'Fouille vite', sub: 'les autres se posent' }); else L.push({ t: z.st === 'ferme' ? 'La rouille avance' : `Rouille ${mm(z.t)}`, sub: this.dehors ? `l'abri est à ${Math.round(this.dehors / 10) * 10} m` : 'tu es du bon côté', warn: this.dehors > 0 && (z.st === 'ferme' || z.t < 12), p: z.st === 'ferme' ? z.t / z.d : undefined });
    if (P.bl > 0) L.push({ t: 'Blindage', p: P.bl / 100 }); return L;
  }
}
export const ficheR = () => ({ ...newMonde(), nains: Array.from({ length: NB_NAINS }, (_, i) => i) });
