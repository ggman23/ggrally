// Les modes d'arcade : karts à objets, peinture au sol, zones, drapeaux, radars, relais d'engins, monstre à conduire.
// Chaque classe tient une partie ; rules.js l'appelle à chaque pas. Rien ici ne touche à l'écran.
import { clamp, wrapAngle } from './util.js';
import { racerById, fightStats, kmhDe } from './data/race.js';
import { OBJETS, CAMPS, EQUIPES } from './data/arcade.js';
import { Streets, steerTo, clear } from './cops.js';
import { makeProfile } from './ai.js';
import { special } from './arms.js';
import { thing } from './things.js';
import { neveu } from './monstres.js';
import { MONSTRES } from './data/boss.js';

const NEUTRE = [1, 1, 1, 1], pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`;
export const mmss = (t) => { t = Math.max(0, Math.ceil(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
export const UP_A = { engine: 2, tires: 2, armor: 2, gun: 0 };
// une voiture posée quelque part, à l'arrêt
export const poser = (c, x, y, a) => Object.assign(c, { x, y, a, px: x, py: y, pa: a, vx: 0, vy: 0, vf: 0, vl: 0, w: 0, spin: 0, z: 0, pz: 0, vz: 0, air: false });
// un robot rejoint un point : tout droit si la vue est dégagée, par les rues sinon
export function aller(r, c, dt, x, y, vt, o) {
  const T = r.track, A = c.ai; if (!T.arena || clear(T, c.x, c.y, x, y, -1.7)) return steerTo(r, c, dt, x, y, vt, o);
  const st = (r.streets ||= new Streets(T)), k = st.cell(x, y); A.chT = (A.chT || 0) - dt; if (A.chK !== k && A.chT <= 0 || !A.champ) { A.champ = st.field(x, y, A.champ || undefined); A.chK = k; A.chT = 0.5; }
  const [gx, gy] = st.next(A.champ, c.x, c.y, 3); return steerTo(r, c, dt, gx, gy, Math.min(vt, 20), o);
}
export class Jeu {
  constructor(R, o) { this.R = R; this.o = o; this.r = R.r; this.P = this.r.player; this.t = 0; this.arcade = true; R.game = this; }
  hud() { return []; }
  carte() { return []; } // ce que le mode ajoute au plan : [x, y, rayon, couleur, bord, épaisseur]
  gagnant() { const L = this.r.order; return L[0]; }
}

// --- karts : une caisse, un objet, et des tête-à-queue plutôt que des bosses ------------------------
export class Karts extends Jeu {
  constructor(R, o) {
    super(R, o); const r = this.r, T = r.track; this.pneus = []; for (const c of r.racers) Object.assign(c, { objet: null, mines: 0, toupie: 0, prot: 0, bulle: 0, elan: 0, petit: 0, fusee: 0, tirage: 0, gab: 1, kx: NEUTRE.slice() });
    r.pickups = []; if (!o.objets) return; const n = clamp(Math.round(T.len / (T.big ? 420 : 120)), 3, 9), u0 = T.len * 0.11;
    for (let k = 0; k < n; k++) { const j = Math.floor((u0 + (T.len - u0) * (k + 0.35) / n) / T.ds) % T.n, m = T.hw[j] - 1.5, N = m > 4.6 ? 5 : 4; for (let q = 0; q < N; q++) { const p = T.at(j * T.ds, -m + (2 * m * q) / (N - 1)); r.pickups.push({ kind: 'boite', on: true, t: 0, x: p.x, y: p.y, i: p.i, s: j * T.ds }); } }
  }
  take(p, c) { p.t = 2.6 + this.r.R() * 0.8; if (!c.objet && !(c.tirage > 0)) { c.tirage = c.isPlayer ? 1.15 : 0.6 + this.r.R(); this.r.emit('tirage', { car: c }); } return 0; }
  // la caisse regarde où tu en es : généreuse avec les derniers, avare avec les premiers
  donner(c) {
    const r = this.r, L = r.racers.length, q = L > 1 ? (c.pos - 1) / (L - 1) : 0.5, W = Object.entries(OBJETS).map(([k, o]) => [k, q < 0.5 ? o.w[0] + (o.w[1] - o.w[0]) * q * 2 : o.w[1] + (o.w[2] - o.w[1]) * (q * 2 - 1)]); if (r.time < 14) for (const w of W) if (w[0] === 'orage' || w[0] === 'fusee') w[1] = 0;
    let t = r.R() * W.reduce((s, w) => s + Math.max(0, w[1]), 0), k = 'turbo'; for (const [n, w] of W) { t -= Math.max(0, w); if (t <= 0) { k = n; break; } } c.objet = k; c.mines = OBJETS[k].n; c.attente = 0.7 + r.R() * 3.4; r.emit('objet', { car: c, k, nom: OBJETS[k].nom });
  }
  utiliser(c, robot = false) {
    if (!c.isPlayer && !robot || !c.objet || c.mines < 1 || c.mineCd > 0 || c.toupie > 0 || c.air && c.objet !== 'turbo') return; const r = this.r, k = c.objet;
    if (k === 'huile' || k === 'mine' || k === 'missile' || k === 'onde') { const a = c.arme; c.arme = k; special(r, c); c.arme = a; } else {
      c.mines--; c.mineCd = 0.45; if (k === 'turbo' || k === 'turbo3') { c.elan = 1.5; r.emit('elan', { car: c, x: c.x, y: c.y }); } else if (k === 'bulle') { c.bulle = 11; r.emit('bulle', { car: c, x: c.x, y: c.y }); }
      else if (k === 'pneu') { const a = c.a, d = c.len / 2 + 1.1, v = Math.max(38, c.vf + 20); this.pneus.push({ x: c.x + Math.cos(a) * d, y: c.y + Math.sin(a) * d, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 6, by: c, own: 0.35, i: c.i, el: c.el, n: 0 }); r.emit('pneu', { car: c, x: c.x, y: c.y }); }
      else if (k === 'orage') { r.emit('orage', { car: c, x: c.x, y: c.y }); for (const o of r.racers) if (o !== c && !o.finished) { if (o.bulle > 0) o.bulle = 0; else if (!(o.fusee > 0)) { o.petit = 3.2 + 1.6 * (1 - (o.pos - 1) / r.racers.length); o.vx *= 0.55; o.vy *= 0.55; } } }
      else if (k === 'fusee') { c.fusee = 4.6; c.toupie = 0; if (c.isPlayer) c.auto = true; r.emit('fusee', { car: c, x: c.x, y: c.y }); }
    }
    if (c.mines < 1) { c.objet = null; r.emit('objet', { car: c, k: null }); }
  }
  // un coup reçu : la bulle éclate, sinon c'est la toupie
  frappe(c, how, by) {
    if (!['missile', 'mine', 'onde', 'pneu'].includes(how) || c.fusee > 0 || c.prot > 0 || c.finished) return; const r = this.r; if (c.bulle > 0) { c.bulle = 0; c.prot = 0.6; r.emit('eclate', { car: c, x: c.x, y: c.y }); return; }
    c.toupie = how === 'onde' ? 0.7 : 1.15; c.prot = c.toupie + 1.5; c.vx *= 0.4; c.vy *= 0.4; c.spin = 0; if (by && by !== c) by.touches = (by.touches || 0) + 1; r.emit('toupie', { car: c, by, x: c.x, y: c.y });
  }
  robot(c, dt) { // les robots attendent une bonne occasion, sans trop réfléchir
    const r = this.r; c.attente -= dt; if (c.attente > 0) return; const k = c.objet, T = r.track, droit = Math.abs(c.ctl.steer) < 0.25, ca = Math.cos(c.a), sa = Math.sin(c.a); let dev = 0, der = 0, pres = 0; for (const o of r.racers) { if (o === c || o.finished) continue; const dx = o.x - c.x, dy = o.y - c.y, u = dx * ca + dy * sa, v = Math.abs(-dx * sa + dy * ca); if (u > 4 && u < 45 && v < 5) dev++; if (u < -4 && u > -22 && v < 4) der++; if (Math.hypot(dx, dy) < 9) pres++; }
    const ok = k === 'huile' || k === 'mine' ? der > 0 : k === 'pneu' || k === 'missile' ? dev > 0 : k === 'onde' ? pres > 0 : k === 'turbo' || k === 'turbo3' ? droit && c.ai.prof[(c.i + 12) % T.n] > c.st.vmax * 0.9 : true; if (ok || c.attente < -7) { this.utiliser(c, true); c.attente = 0.6 + r.R() * 1.6; }
  }
  step(dt) {
    const r = this.r, T = r.track; this.t += dt;
    for (const c of r.racers) {
      for (const k of ['toupie', 'prot', 'bulle', 'elan', 'petit']) if (c[k] > 0) c[k] -= dt; const x = c.kx; x[0] = x[1] = x[2] = x[3] = 1; if (c.tirage > 0) { c.tirage -= dt; if (c.tirage <= 0) this.donner(c); }
      if (c.fusee > 0) { c.fusee -= dt; x[0] = 1.5; x[1] = 3.2; x[2] = 2.1; if (c.fusee <= 0 || c.pos <= Math.ceil(r.racers.length * 0.35) && c.fusee < 3) { c.fusee = 0; c.prot = 0.8; if (c.isPlayer) c.auto = false; r.emit('fusee', { car: c, fin: true, x: c.x, y: c.y }); } }
      if (c.elan > 0) { x[0] *= 1.34; x[1] *= 2.6; } if (c.petit > 0) { x[0] *= 0.66; x[1] *= 0.8; } if (c.toupie > 0) { x[0] *= 0.25; x[1] *= 0.15; c.ctl.steer *= 0.2; } c.gab += clamp((c.petit > 0 ? 0.55 : 1) - c.gab, -3 * dt, 2.5 * dt); if (c.finished && c.isPlayer) c.auto = false;
      if (!c.isPlayer && c.objet && !c.finished) this.robot(c, dt);
    }
    for (let k = this.pneus.length - 1; k >= 0; k--) { const q = this.pneus[k]; q.px = q.x; q.py = q.y; q.t -= dt; q.own -= dt; q.x += q.vx * dt; q.y += q.vy * dt; if (T.el) r.suivre(q); let fin = q.t <= 0; const pen = r.mur(q) + 0.6; if (pen > 0) { const n = r.tmp; if (T.murAt) T.murNormal(q.i, q.x, q.y, n); else if (T.big) T.hit(q.i ?? 0, q.x, q.y, 0.6, n); else T.wallNormal(q.x, q.y, n); const v = q.vx * n.x + q.vy * n.y; q.x -= n.x * pen; q.y -= n.y * pen; if (v > 0) { q.vx -= 2 * v * n.x; q.vy -= 2 * v * n.y; r.emit('rebond', { x: q.x, y: q.y, el: q.el }); if (++q.n > 5) fin = true; } }
      if (!fin) for (const c of r.racers) if (!c.dead && !(c === q.by && q.own > 0) && Math.abs((c.el || 0) - (q.el || 0)) < 2.5 && (c.x - q.x) ** 2 + (c.y - q.y) ** 2 < (c.r + 1.3) ** 2) { this.frappe(c, 'pneu', q.by); fin = true; break; } if (fin) { this.pneus.splice(k, 1); r.emit('crevepneu', { x: q.x, y: q.y, el: q.el }); } }
  }
  hud() { const P = this.P, L = []; if (P.finished) return L; if (P.tirage > 0) { const K = Object.values(OBJETS); L.push({ t: K[Math.floor(this.t * 11) % K.length].nom, sub: 'La caisse s\'ouvre…', big: true }); } else if (P.objet) L.push({ t: OBJETS[P.objet].nom + (P.mines > 1 ? ` ×${P.mines}` : ''), sub: OBJETS[P.objet].dit, big: true, or: true }); if (P.bulle > 0) L.push({ t: 'Bulle', p: P.bulle / 11 }); if (P.fusee > 0) L.push({ t: 'Remorqueur', p: P.fusee / 4.6 }); if (P.petit > 0) L.push({ t: 'Rétréci', p: P.petit / 4.8, warn: true }); return L; }
}

// --- peinture au sol ---------------------------------------------------------------------------------
export class Peinture extends Jeu {
  constructor(R, o) {
    super(R, o); const r = this.r, A = r.track.arena, C = (this.C = Math.max(A.w, A.h) > 90 ? 1.5 : 1.1); this.x0 = -A.w; this.y0 = -A.h; this.W = Math.ceil((2 * A.w) / C); this.H = Math.ceil((2 * A.h) / C); const n = this.W * this.H; this.sol = new Uint8Array(n); this.libre = new Uint8Array(n); this.total = 0; this.v = 0;
    for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) if (r.track.wallAt(this.x0 + (i + 0.5) * C, this.y0 + (j + 0.5) * C) < 0.2) { this.libre[j * this.W + i] = 1; this.total++; }
    const L = r.racers; this.duree = o.duree || 90; this.deux = o.camp === 'deux'; this.camps = this.deux ? EQUIPES.map(([c, nom]) => ({ c, nom, n: 0 })) : L.map((c, k) => ({ c: CAMPS[k % 8], nom: c.name, n: 0 })); L.forEach((c, k) => { c.camp = this.deux ? (c.team === 'rouge' ? 1 : 0) : k; c.score = 0; c.large = 0; });
    r.scored = true; r.pickups = []; for (let k = 0; k < Math.round(clamp(this.total * C * C / 1100, 4, 10)); k++) { const p = { kind: k % 3 === 0 ? 'pot' : k % 3 === 1 ? 'rouleau' : 'nitro', on: true, t: 0, s: 0 }; this.semer(p); r.pickups.push(p); }
    this.B = Math.max(4, Math.round(9 / C)); this.bw = Math.ceil(this.W / this.B); this.bh = Math.ceil(this.H / this.B);
  }
  semer(p) { const r = this.r, A = r.track.arena; for (let k = 0; k < 60; k++) { const x = r.R.range(-A.w, A.w) * 0.94, y = r.R.range(-A.h, A.h) * 0.94; if (r.track.wallAt(x, y) < -2.6 && !r.pickups.some((q) => q !== p && Math.hypot(q.x - x, q.y - y) < 14)) { p.x = x; p.y = y; return; } } p.x = p.y = 0; }
  take(p, c) { if (p.kind === 'rouleau') c.large = 7; else if (p.kind === 'pot') { this.tache(c.x, c.y, 9, c.camp); this.r.emit('pot', { car: c, x: c.x, y: c.y, col: this.camps[c.camp].c }); } this.repart = this.repart || []; this.repart.push(p); p.t = 6; return 0; }
  tache(x, y, R, k) { const { W, H, C, sol, libre, camps } = this, i0 = Math.max(0, Math.floor((x - R - this.x0) / C)), i1 = Math.min(W - 1, Math.floor((x + R - this.x0) / C)), j0 = Math.max(0, Math.floor((y - R - this.y0) / C)), j1 = Math.min(H - 1, Math.floor((y + R - this.y0) / C)); for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const e = j * W + i; if (!libre[e] || sol[e] === k + 1) continue; const dx = this.x0 + (i + 0.5) * C - x, dy = this.y0 + (j + 0.5) * C - y; if (dx * dx + dy * dy > R * R) continue; if (sol[e]) camps[sol[e] - 1].n--; sol[e] = k + 1; camps[k].n++; } this.v++; }
  part(k) { return (this.camps[k].n / this.total) * 100; }
  // les robots visent le coin où il reste le plus à prendre, sans traverser toute l'arène pour trois taches
  viser(c) { const { B, W, H, sol, libre, bw, bh, C } = this, r = this.r; let b = -1, bx = c.x, by = c.y; for (let v = 0; v < bh; v++) for (let u = 0; u < bw; u++) { let g = 0; for (let j = v * B + 1; j < Math.min(H, (v + 1) * B); j += 2) for (let i = u * B + 1; i < Math.min(W, (u + 1) * B); i += 2) { const e = j * W + i; if (libre[e] && sol[e] !== c.camp + 1) g += sol[e] ? 1.25 : 1; } if (!g) continue; const x = this.x0 + (u + 0.5) * B * C, y = this.y0 + (v + 0.5) * B * C; if (r.track.wallAt(x, y) > -2) continue; const d = Math.hypot(x - c.x, y - c.y), e = Math.abs(wrapAngle(Math.atan2(y - c.y, x - c.x) - c.a)), s = (g * (0.75 + 0.5 * r.R())) / (d + 14 + e * 7 + (d < 5 ? 30 : 0)); if (s > b) { b = s; bx = x; by = y; } } for (const p of r.pickups) if (p.on) { const d = Math.hypot(p.x - c.x, p.y - c.y); if (d < 26 && d > 3 && 1.1 / (d + 6) * B > b) { b = 9; bx = p.x; by = p.y; } } c.ai.but = [bx, by]; c.ai.butT = 1.5 + r.R() * 2; }
  brain(c, dt) { const A = c.ai; A.butT = (A.butT ?? 0) - dt; if (!A.but || A.butT <= 0 || Math.hypot(A.but[0] - c.x, A.but[1] - c.y) < 4) this.viser(c); aller(this.r, c, dt, A.but[0], A.but[1], c.st.vmax * (0.62 + 0.12 * (this.o.lvl ?? 1)), { slow: 13, turbo: this.o.lvl > 1 }); c.ctl.fire = c.ctl.mine = false; }
  step(dt) {
    const r = this.r; this.t += dt; if (this.repart) { for (const p of this.repart) this.semer(p); this.repart = null; }
    if ((this.n = (this.n || 0) + 1) % 4 === 0) for (const c of r.racers) { if (c.large > 0) c.large -= dt * 4; if (!c.air) this.tache(c.x, c.y, c.large > 0 ? 3.7 : 1.9, c.camp); }
    if (this.n % 30 === 0) for (const c of r.racers) c.score = Math.round(this.part(c.camp) * 10) / 10; const reste = this.duree - this.t; if (reste < 10 && Math.ceil(reste) !== this.tic) { this.tic = Math.ceil(reste); if (this.tic > 0) r.emit('tic', { n: this.tic, car: this.P }); }
    if (reste <= 0) { for (const c of r.racers) c.score = Math.round(this.part(c.camp) * 10) / 10; const k = this.P.camp, m = Math.max(...this.camps.map((q) => q.n)), g = this.camps[k].n >= m; this.R.end(g, g ? 'La plus grande surface' : 'Recouvert', `${this.part(k).toFixed(1).replace('.', ',')}\u00a0% du sol`); }
  }
  hud() { const O = this.camps.map((q, k) => [k, this.part(k)]).sort((a, b) => b[1] - a[1]), me = this.P.camp, L = [{ t: mmss(this.duree - this.t), sub: 'Peinture', big: true, warn: this.duree - this.t < 10 }], v = (k) => ({ t: this.deux ? this.camps[k].nom : k === me ? 'Toi' : this.camps[k].nom, sub: `${this.part(k).toFixed(0)}\u00a0%`, p: Math.min(1, this.part(k) / Math.max(12, O[0][1])), teinte: this.camps[k].c }); for (const [k] of O.slice(0, this.deux ? 2 : 3)) L.push(v(k)); if (!this.deux && O.findIndex((q) => q[0] === me) > 2) L.push(v(me)); return L; }
}

// --- tenir la zone -------------------------------------------------------------------------------------
export class Zones extends Jeu {
  constructor(R, o) { super(R, o); const r = this.r; this.but = o.but || 60; this.deux = o.camp === 'deux'; r.scored = true; r.pickups = []; this.S = [0, 0]; r.racers.forEach((c, k) => { c.camp = this.deux ? (c.team === 'rouge' ? 1 : 0) : k; c.score = 0; c.pts = 0; c.off0 = [r.R.range(-3, 3), r.R.range(-3, 3)]; }); this.z = { kind: 'zone', on: true, x: 0, y: 0, r: 9, col: null }; r.marks.push(this.z); this.deplacer(true); }
  deplacer(un) { const r = this.r, A = r.track.arena, z = this.z; let b = null, bs = -1; for (let k = 0; k < 60; k++) { const x = r.R.range(-A.w, A.w) * 0.8, y = r.R.range(-A.h, A.h) * 0.8; if (r.track.wallAt(x, y) > -5) continue; const d = un ? 40 - Math.hypot(x, y) : Math.min(60, Math.hypot(x - z.x, y - z.y)); if (d > bs) { bs = d; b = [x, y]; } if (d > 45) break; } z.x = b ? b[0] : 0; z.y = b ? b[1] : 0; z.i = undefined; z.v = (z.v || 0) + 1; this.reste = 24; if (!un) r.emit('zone', { x: z.x, y: z.y }); }
  dedans(c) { return !c.dead && Math.hypot(c.x - this.z.x, c.y - this.z.y) < this.z.r; }
  brain(c, dt) { const z = this.z, r = this.r, d = Math.hypot(c.x - z.x, c.y - z.y), D = this.dedans(c); c.ctl.fire = false; c.ctl.mine = false; let gx = z.x + c.off0[0], gy = z.y + c.off0[1], v = c.st.vmax * 0.8; if (D) { let p = null, bd = 16; for (const o of r.racers) if (o !== c && !r.friends(o, c) && this.dedans(o)) { const q = Math.hypot(o.x - c.x, o.y - c.y); if (q < bd) { bd = q; p = o; } } if (p) { gx = p.x; gy = p.y; v = 17; if (bd < 9 && c.mines > 0 && c.mineCd <= 0 && r.R() < 0.012 * (1 + (this.o.lvl ?? 1))) c.ctl.mine = true; } else { const a = r.time * 0.7 + c.id * 2; gx = z.x + Math.cos(a) * 5; gy = z.y + Math.sin(a) * 5; v = 9; } } else if (d < 26) v = 17; aller(r, c, dt, gx, gy, v, { slow: 11 }); }
  step(dt) {
    const r = this.r, z = this.z; this.t += dt; this.reste -= dt; const L = r.racers.filter((c) => this.dedans(c)), K = new Set(L.map((c) => c.camp)); this.L = L; z.col = K.size === 1 ? (this.deux ? EQUIPES[L[0].camp][0] : CAMPS[L[0].camp % 8]) : K.size ? '#ffffff' : null; const part = 2 / Math.max(1, this.deux ? 1 : L.length);
    for (const c of L) c.pts += dt * part; if (this.deux) { const n = [0, 1].map((k) => L.filter((c) => c.camp === k).length); for (const k of [0, 1]) if (n[k] > n[1 - k]) this.S[k] += dt * (n[1 - k] ? 0.8 : 1.6); } if (this.deux) for (const c of r.racers) c.score = Math.floor(this.S[c.camp]); else for (const c of r.racers) c.score = Math.floor(c.pts);
    if (this.reste <= 0) this.deplacer(); const g = r.racers.find((c) => c.score >= this.but); if (g) { const moi = g.camp === this.P.camp; if (this.deux) this.R.end(moi, moi ? 'La zone est à vous' : 'Ils ont tenu', `${Math.floor(this.S[this.P.camp])} à ${Math.floor(this.S[1 - this.P.camp])}`); else this.R.end(moi, moi ? 'Tu as tenu !' : `${g.name} a tenu`, `${this.P.score} points`); }
  }
  get target() { return this.dedans(this.P) ? null : this.z; }
  carte() { const z = this.z; return [[z.x, z.y, 13, 'rgba(255,194,26,.35)', z.col || '#ffc21a', 4]]; }
  hud() { const O = this.r.racers.slice().sort((a, b) => b.score - a.score), me = this.P, D = this.dedans(me), n = this.L ? new Set(this.L.map((c) => c.camp)).size : 0, L = [{ t: D ? (n > 1 ? 'Disputée' : 'À toi !') : 'Va au cercle', sub: `La zone bouge dans ${Math.ceil(this.reste)} s`, big: true, warn: !D && this.reste < 5, or: D && n < 2 }], v = (c, t) => ({ t, sub: `${c.score}/${this.but}`, p: c.score / this.but, teinte: this.deux ? EQUIPES[c.camp][0] : CAMPS[c.camp % 8] }); if (this.deux) for (const k of [0, 1]) L.push(v(this.r.racers.find((c) => c.camp === k), EQUIPES[k][1])); else { for (const c of O.slice(0, 3)) L.push(v(c, c === me ? 'Toi' : c.name)); if (O.indexOf(me) > 2) L.push(v(me, 'Toi')); } return L; }
}

// --- le drapeau ------------------------------------------------------------------------------------------
export class Drapeau extends Jeu {
  constructor(R, o) {
    super(R, o); const r = this.r, st = (r.streets = new Streets(r.track)), A = r.track.arena; this.but = o.but || 3; this.S = [0, 0]; r.scored = true; r.pickups = r.pickups.filter((p) => p.kind === 'nitro'); this.B = [-1, 1].map((s) => { let b = st.cells[0], bd = 1e9; for (const c of st.cells) { const [x, y] = st.xy(c); if (r.track.wallAt(x, y) > -5) continue; const d = Math.hypot(x - s * Math.min(A.w - 14, 78), y); if (d < bd) { bd = d; b = c; } } const [x, y] = st.xy(b); return { x, y }; });
    this.D = this.B.map((b, k) => ({ kind: 'drapeau', on: true, k, x: b.x, y: b.y, by: null, chez: true, col: EQUIPES[k][0] })); this.B.forEach((b, k) => r.marks.push({ kind: 'base', on: true, k, x: b.x, y: b.y, r: 6.5, col: EQUIPES[k][0] })); r.marks.push(...this.D);
    const n = [0, 0]; for (const c of r.racers) { c.camp = c.team === 'rouge' ? 1 : 0; c.score = 0; const q = n[c.camp]++, b = this.B[c.camp], a = Math.atan2(this.B[1 - c.camp].y - b.y, this.B[1 - c.camp].x - b.x); let x = b.x + Math.cos(a) * 9 - Math.sin(a) * (q - 1) * 6, y = b.y + Math.sin(a) * 9 + Math.cos(a) * (q - 1) * 6; if (r.track.wallAt(x, y) > -2) { x = b.x + (q - 1) * 4.5; y = b.y + (q % 2) * 5; } poser(c, x, y, a); c.i = r.track.nearestIdx(x, y); c.kx = NEUTRE.slice(); c.garde = q % 3 === 2 || !c.isPlayer && q === 1 && n.length === 2 && o.n === 2; c.decal = r.R.range(-5, 5); }
  }
  lacher(c, by) { const f = this.D[1 - c.camp]; if (f.by !== c) return; f.by = null; f.libre = 0.9; f.x = c.x; f.y = c.y; if (this.r.track.wallAt(f.x, f.y) > -2) { const p = this.r.streets.xy(this.r.streets.cell(f.x, f.y)); f.x = p[0]; f.y = p[1]; } this.r.emit('drapeau', { k: 'lache', car: c, by, camp: f.k }); }
  touch(A, B) { const r = this.r; if (A.camp === B.camp) return; const v = Math.hypot(A.vx - B.vx, A.vy - B.vy); if (v < 12) return; for (const [c, o] of [[A, B], [B, A]]) if (this.D[1 - c.camp].by === c && Math.hypot(o.vx, o.vy) > 8 && r.time - this.D[1 - c.camp].t > 2.6) this.lacher(c, o); }
  frappe(c, how, by) { if (how === 'onde' && by && this.r.time - (this.D[1 - c.camp].t ?? 0) > 1.6) this.lacher(c, by); }
  brain(c, dt) {
    const r = this.r, moi = this.D[c.camp], lui = this.D[1 - c.camp], B = this.B[c.camp]; let gx, gy, v = c.st.vmax * (0.72 + 0.06 * (this.o.lvl ?? 1)); c.ctl.fire = c.ctl.mine = false;
    if (lui.by === c) { gx = B.x; gy = B.y; } else if (moi.by && (c.garde || !r.racers.some((o) => o !== c && o.camp === c.camp && Math.hypot(o.x - moi.by.x, o.y - moi.by.y) < Math.hypot(c.x - moi.by.x, c.y - moi.by.y)))) { const o = moi.by; gx = o.x + o.vx * 0.5; gy = o.y + o.vy * 0.5; v = c.st.vmax; if (Math.hypot(o.x - c.x, o.y - c.y) < 9 && c.mines > 0 && c.mineCd <= 0) c.ctl.mine = r.R() < 0.05; } else if (!moi.chez && !moi.by) { gx = moi.x; gy = moi.y; } else if (c.garde) { let p = null, bd = 34; for (const o of r.racers) if (o.camp !== c.camp) { const d = Math.hypot(o.x - B.x, o.y - B.y); if (d < bd) { bd = d; p = o; } } if (p) { gx = p.x; gy = p.y; } else { const a = r.time * 0.5 + c.id; gx = B.x + Math.cos(a) * 11; gy = B.y + Math.sin(a) * 11; v = 11; } } else if (lui.by) { const o = lui.by, d = Math.hypot(o.x - c.x, o.y - c.y); gx = o.x + o.vx * 0.6 + (d < 12 ? c.decal : 0); gy = o.y + o.vy * 0.6; } else { gx = lui.x; gy = lui.y; const d = Math.hypot(gx - c.x, gy - c.y); if (d > 30) gy += c.decal; }
    aller(r, c, dt, gx, gy, v, { slow: 13, turbo: true });
  }
  step(dt) {
    const r = this.r; this.t += dt; for (const c of r.racers) c.kx[0] = c.kx[1] = 1;
    for (const f of this.D) { if (f.libre > 0) f.libre -= dt; if (f.by) { const c = f.by; f.x = c.x; f.y = c.y; c.kx[0] = 0.93; c.kx[1] = 0.95; if (c.dead || c.out) { this.lacher(c); continue; } const b = this.B[c.camp]; if (Math.hypot(c.x - b.x, c.y - b.y) < 6.5) { this.S[c.camp]++; c.score++; f.by = null; f.chez = true; f.x = this.B[f.k].x; f.y = this.B[f.k].y; r.emit('drapeau', { k: 'marque', car: c, camp: c.camp, x: b.x, y: b.y, s: this.S.slice() }); if (this.S[c.camp] >= this.but) { const g = c.camp === this.P.camp; this.R.end(g, g ? 'Drapeaux rentrés !' : 'Ils ont tout raflé', `${this.S[this.P.camp]} à ${this.S[1 - this.P.camp]}`); return; } } continue; }
      if (f.libre > 0) continue; for (const c of r.racers) { if (c.dead || c.out || Math.hypot(c.x - f.x, c.y - f.y) > c.r + 2.4) continue; if (c.camp === f.k) { if (!f.chez) { f.chez = true; f.x = this.B[f.k].x; f.y = this.B[f.k].y; r.emit('drapeau', { k: 'rentre', car: c, camp: f.k }); break; } } else { f.by = c; f.t = r.time; f.chez = false; r.emit('drapeau', { k: 'pris', car: c, camp: f.k }); break; } } }
    if (this.t > 300) { const d = this.S[this.P.camp] - this.S[1 - this.P.camp]; this.R.end(d > 0, d > 0 ? 'Devant au temps' : d ? 'Derrière au temps' : 'Match nul', `${this.S[this.P.camp]} à ${this.S[1 - this.P.camp]}`); }
  }
  get target() { const c = this.P, lui = this.D[1 - c.camp], moi = this.D[c.camp]; return lui.by === c ? this.B[c.camp] : moi.by || !moi.chez ? moi : lui; }
  carte() { return [...this.B.map((b, k) => [b.x, b.y, 12, 'rgba(23,24,26,.25)', EQUIPES[k][0], 4]), ...this.D.map((f, k) => [f.x, f.y, 6, EQUIPES[k][0], '#ffc21a', 3])]; }
  hud() { const c = this.P, lui = this.D[1 - c.camp], moi = this.D[c.camp], t = lui.by === c ? ['Rentre vite !', 'Tu portes leur drapeau', 1] : moi.by ? ['On te vole !', `${moi.by.name} a ton drapeau`, 2] : !moi.chez ? ['Ramasse ton drapeau', 'Il est par terre', 2] : lui.by ? ['Protège-le', `${lui.by.name} porte leur drapeau`, 0] : ['Va le chercher', 'Leur drapeau t\'attend', 0]; return [{ t: `${this.S[0]} – ${this.S[1]}`, sub: `Premier à ${this.but}`, big: true, col: EQUIPES.map((e) => e[0]) }, { t: t[0], sub: t[1], warn: t[2] === 2, or: t[2] === 1 }]; }
}

// --- radars ------------------------------------------------------------------------------------------------
export function placerRadars(T, prof, n) {
  // un radar au plus rapide, un au plus lent, les autres entre les deux, jamais deux voisins
  const O = Array.from({ length: T.n }, (_, i) => i).filter((i) => i * T.ds > 60 && (T.n - i) * T.ds > 25 && !T.abri?.[i]).sort((a, b) => prof[b] - prof[a]), L = [], loin = (i, d) => L.every((q) => { const e = Math.abs(q - i); return Math.min(e, T.n - e) * T.ds > d; }); let ec = (T.len / n) * 0.62;
  while (L.length < n && ec > 12) { const u = L.length % 3 === 0 ? 0 : L.length % 3 === 1 ? 0.82 : 0.45; let k = Math.floor(u * O.length), b = -1; for (let e = 0; e < O.length; e++) { const a = O[k + e], z = O[k - e]; if (a !== undefined && loin(a, ec)) { b = a; break; } if (z !== undefined && loin(z, ec)) { b = z; break; } } if (b < 0) ec *= 0.8; else L.push(b); } return L.sort((a, b) => a - b);
}
export class Radars extends Jeu {
  constructor(R, o) { super(R, o); const r = this.r, T = r.track; r.scored = 2; r.pickups = r.pickups.filter((p) => p.kind === 'nitro'); this.L = placerRadars(T, this.P.ai.prof, T.big ? clamp(Math.round(T.len / 900), 4, 8) : 4).map((i, k) => ({ kind: 'radar', on: true, i, k, x: T.px[i], y: T.py[i], a: Math.atan2(T.ty[i], T.tx[i]), w: T.hw[i] * 2, best: 0, moi: 0, flash: 0 })); r.marks.push(...this.L); for (const c of r.racers) { c.score = 0; c.np = c.prog; c.nr = 0; } this.kmh = (c) => kmhDe(c.car, T.big); }
  step(dt) {
    const r = this.r, T = r.track; this.t += dt; for (const q of this.L) if (q.flash > 0) q.flash -= dt;
    for (const c of r.racers) { if (c.finished || c.dead) { c.np = c.prog; continue; } const a = c.np, b = c.prog; c.np = b; if (b <= a || b <= 0) continue; for (const q of this.L) { const s = q.i * T.ds, k = Math.floor((b - s) / T.len); if (k < (c.vus?.[q.k] ?? 0) || (a - s) / T.len >= k || b < s) continue; (c.vus ||= {})[q.k] = k + 1; const v = Math.round(Math.hypot(c.vx, c.vy) * this.kmh(c)); c.score += v; c.nr++; q.flash = 0.5; const rec = v > q.best; if (rec) { q.best = v; q.qui = c; } if (c === this.P) q.moi = Math.max(q.moi, v); r.emit('radar', { car: c, v, x: q.x, y: q.y, k: q.k, rec }); } }
  }
  apres(dt) { this.step(dt); } // les radars comptent jusqu'au dernier arrivé
  prochain() { const T = this.r.track, i = this.P.i; let b = null, bd = 1e9; for (const q of this.L) { const d = ((q.i - i + T.n) % T.n) * T.ds; if (d < bd) { bd = d; b = q; } } return [b, bd]; }
  carte() { return this.L.map((q) => [q.x, q.y, 7, q.flash > 0 ? '#ffffff' : '#ff7a1a', '#17181a', 2.5]); }
  hud() { const P = this.P, O = this.r.order, i = O.indexOf(P), a = O[i - 1], z = O[i + 1], [q, d] = this.prochain(), n = this.L.length * this.r.laps; return [{ t: `${P.score}`, sub: `Radar ${Math.min(n, P.nr)}/${n}`, big: true }, P.finished ? null : { t: `${Math.round(d / 10) * 10} m`, sub: q.best ? `Le meilleur ici : ${q.best}` : 'Prochain radar', warn: d < 90 }, a ? { t: a.name, sub: `+${a.score - P.score}` } : z ? { t: z.name, sub: `−${P.score - z.score}` } : null].filter(Boolean); }
}

// --- un engin par tour -----------------------------------------------------------------------------------------
// les listes mélangent les genres : jamais deux engins de la même famille à la suite
const GENRES = [['mono', 'turbo86', 'hyper', 'groupec'], ['tracteur', 'pompier', 'craid', 'bus'], ['moto', 'sidecar'], ['mistral', 'gtv8', 'gtita', 'rs'], ['wrc', 'groupeb', 'buggy', 'berlinette'], ['deuche', 'glaces', 'remorque', 'moisson', 'torpedo', 'traction'], ['gt9', 'ailerons', 'patrouille', 'fourgon']];
export function listeRelais(n, R) { const G = R.shuffle(GENRES.slice()), L = []; for (let k = 0; k < n; k++) L.push(R.pick(G[k % G.length].filter((q) => !L.includes(q)))); return L; }
export function changerEngin(r, c, car, o = {}) {
  const T = r.track, big = !!T.big, st = { ...(o.st || fightStats(car, UP_A, big)), gun: 0 }, f = o.st ? 1 : c.fac ?? 1; for (const q of ['vmax', 'acc', 'grip']) st[q] *= f; const cl = (r.profils ||= {}), k = `${car.id}/${f.toFixed(3)}/${(c.skill ?? 0.9).toFixed(2)}`;
  c.car = car; c.st = st; c.len = car.len * (c.ech || 1); c.wid = car.wid * (c.ech || 1); c.r = c.wid * 0.5; c.off = (c.len - c.wid) * 0.5; c.aff = Math.max(car.off || 0, st.off || 0); c.ai.prof = cl[k] ||= makeProfile(T, st, c.skill ?? 0.9); r.emit('engin', { car: c, x: c.x, y: c.y, muet: o.muet });
}
export class Relais extends Jeu {
  constructor(R, o) { super(R, o); this.L = o.liste.map(racerById); this.r.pickups = this.r.pickups.filter((p) => p.kind === 'nitro'); for (const c of this.r.racers) { c.fac = c.fac ?? 1; c.eng = 0; } }
  step(dt) { const r = this.r; this.t += dt; for (const c of r.racers) if (!c.finished && !c.dead && c.lap > c.eng && c.lap < this.L.length) { c.eng = c.lap; changerEngin(r, c, this.L[c.eng]); } }
  hud() { const c = this.P, a = this.L[c.eng], b = this.L[c.eng + 1]; return c.finished ? [] : [{ t: a.name, sub: b ? `Ensuite : ${b.name}` : 'Le dernier', big: true, or: this.r.time < 4 || this.r.time - c.lapStart < 3 }]; }
}

// --- à toi le monstre ---------------------------------------------------------------------------------------------
const POUVOIR = { broyeur: ['Fûts', 4.6], mille: ['Rochers', 5], goliath: ['Missiles', 6.4] };
export class Geant extends Jeu {
  constructor(R, o) {
    super(R, o); const r = this.r, P = this.P; this.id = P.boss; this.M = MONSTRES[this.id]; this.pouvoir = POUVOIR[this.id][0]; this.B = P; r.monstre = this; this.tours = o.tours || 4; this.ouvre = this.leve = 0; this.ph = 'dur'; this.touche = 0; this.jets = []; this.file = []; P.lourd = true; P.mines = 1; P.recharge = 0; P.arme = 'mine'; P.pouvoir = POUVOIR[this.id]; this.cible = r.racers.find((c) => c !== P); this.jauges();
    P.blinde = (d, how, x, y, by) => { if (by === P) return 0; const u = x === undefined ? 0 : (x - P.x) * Math.cos(P.a) + (y - P.y) * Math.sin(P.a), der = u < -P.len * 0.2; if (der) this.touche = 0.12; return d * (how === 'mur' || how === 'souffle' ? 0.1 : der ? 1 : 0.38); };
    const m = P.wid * 0.5 + 0.9; for (const c of r.racers) if (c !== P) { c.brain = (q, v, dt) => { neveu(q, v, dt); if (v.mines > 0 && v.prog > P.prog + 7 && v.prog < P.prog + 26 && r.R() < 0.004) v.ctl.mine = true; }; c.band = 1; } void m;
  }
  jauges() { const e = this.P.hp * 0.5; this.reservoirs = { [-1]: e, 1: e }; }
  get tour() { return clamp(Math.floor(this.P.prog / this.r.track.len) + 1, 1, this.tours); }
  get tues() { return this.r.racers.filter((c) => c !== this.P && c.dead).length; }
  monde(u, v) { const B = this.P, ca = Math.cos(B.a), sa = Math.sin(B.a); return [B.x + u * ca - v * sa, B.y + u * sa + v * ca]; }
  utiliser(c) {
    const r = this.r; if (c !== this.P) { const a = c.arme || 'mine'; if (r.special) { c.arme = a; special(r, c); } return; } if (c.mines < 1 || c.mineCd > 0) return; c.mines = 0; c.recharge = 0; c.mineCd = 0.5; const t = r.time;
    if (this.id === 'broyeur') { for (let k = 0; k < 4; k++) this.file.push([t + k * 0.16, 'fut', ((k * 0.618) % 1) * 2 - 1]); this.ph = 'ouvert'; this.fin = t + 1.6; } else if (this.id === 'mille') { for (let k = 0; k < 4; k++) this.file.push([t + 0.35 + k * 0.14, 'rocher', ((k * 0.618) % 1) * 2 - 1]); this.ph = 'benne'; this.fin = t + 1.5; } else { for (let k = 0; k < 5; k++) this.file.push([t + 0.25 + k * 0.17, 'missile', k]); this.ph = 'salve'; this.fin = t + 1.6; } r.emit('corne', { car: c });
  }
  lancer(k, w) {
    const r = this.r, B = this.P; if (k === 'missile') { const L = r.racers.filter((c) => c !== B && !c.dead && !c.finished).map((c) => [c, Math.hypot(c.x - B.x, c.y - B.y)]).filter((q) => q[1] < 90).sort((a, b) => a[1] - b[1]), o = L.length ? L[w % L.length][0] : null, s = w % 2 ? 1 : -1, [x, y] = this.monde(-B.len * 0.12, s * 1.1); r.missiles.push({ x, y, px: x, py: y, a: o ? Math.atan2(o.y - y, o.x - x) : B.a + s * 0.1, v: 26, vm: 78, tr: 3.4, d: 34, t: 3, by: B, o, i: B.i, el: B.el }); r.emit('missile', { car: B, x, y }); return; }
    const av = k === 'rocher', [x, y] = this.monde(-B.len * 0.5 - (av ? 1.5 : 0.9), w * 1.5), q = thing(k, x, y, { vx: B.vx * 0.35 - Math.sin(B.a) * w * 3, vy: B.vy * 0.35 + Math.cos(B.a) * w * 3, vz: 3, z: 1.4, i: B.i, el: B.el, ...(av ? { deg: 0.9 } : {}) }); q.mort = r.time + 16; q.live = true; q.pete = !av; this.jets.push(q); r.things.push(q); r.emit('jet', { x, y, car: B, gros: av });
  }
  // la masse fait le reste : une petite voiture prise en travers ne repart pas toujours
  touch(A, B) { const P = this.P, r = this.r, o = A === P ? B : B === P ? A : null; if (!o || o.dead) return; const ca = Math.cos(P.a), sa = Math.sin(P.a), u = (o.x - P.x) * ca + (o.y - P.y) * sa, v = (P.vx - o.vx) * ca + (P.vy - o.vy) * sa; if (u > P.len * 0.25 && v > 4 && !(o.ecr > r.time)) { o.ecr = r.time + 0.4; r.damage(o, 9 + v * 2.1, P, 'choc'); } else { const w = -(o.x - P.x) * sa + (o.y - P.y) * ca, vl = -(P.vx - o.vx) * sa + (P.vy - o.vy) * ca; if (Math.sign(w) === Math.sign(vl) && Math.abs(vl) > 3 && !(o.ecr > r.time)) { o.ecr = r.time + 0.4; r.damage(o, 6 + Math.abs(vl) * 2, P, 'choc'); } } }
  step(dt) {
    const r = this.r, P = this.P; this.t += dt; this.touche = Math.max(0, this.touche - dt); P.ammo = Math.min(100, P.ammo + 7 * dt); if ((this.vue = (this.vue || 0) - dt) <= 0) { this.vue = 0.4; this.jauges(); let bd = 1e9; for (const c of r.racers) if (c !== P && !c.dead) { const d = Math.hypot(c.x - P.x, c.y - P.y); if (d < bd) { bd = d; this.cible = c; } } } if (P.mines < 1 && (P.recharge += dt) > POUVOIR[this.id][1]) { P.mines = 1; r.emit('pret', { car: P }); }
    for (let k = this.file.length - 1; k >= 0; k--) if (this.file[k][0] <= r.time) { const [, q, w] = this.file.splice(k, 1)[0]; this.lancer(q, w); } if (this.ph !== 'dur' && r.time > this.fin) this.ph = 'dur'; this.ouvre += clamp((this.ph === 'ouvert' ? 1 : 0) - this.ouvre, -2.6 * dt, 5 * dt); this.leve += clamp((this.ph === 'benne' ? 1 : 0) - this.leve, -1.2 * dt, 2.6 * dt);
    for (let i = this.jets.length - 1; i >= 0; i--) { const q = this.jets[i]; let fini = q.mort < r.time; if (!fini && q.mort - r.time < 15.6) for (const c of r.racers) if (c !== P && !c.dead && Math.hypot(q.x - c.x, q.y - c.y) < c.r + 1.5 && c.z < 1) { if (q.pete) { fini = true; r.emit('boom', { x: q.x, y: q.y, el: q.el, big: false }); r.blast(c, q.x, q.y, 6, 12, P, q.el); r.damage(c, 36, P, 'fut'); } else if (!(c.ecr > r.time)) { c.ecr = r.time + 0.5; r.damage(c, 26, P, 'rocher'); } break; } if (fini) { this.jets.splice(i, 1); const k = r.things.indexOf(q); if (k >= 0) r.things.splice(k, 1); } }
    if (this.tues >= r.racers.length - 1 && !P.finished) this.R.end(true, 'Plus personne debout', `${pl(this.tues, 'épave')} derrière toi`);
  }
  hud() { const P = this.P, n = this.r.racers.length - 1; return [{ t: `${this.tues}/${n}`, sub: 'Épaves', big: true }, { t: POUVOIR[this.id][0], p: P.mines ? 1 : P.recharge / POUVOIR[this.id][1], or: P.mines > 0 }]; }
}
// --- ta voiture en jouet : un ressort à remonter, un aspirateur-robot qui tourne à l'envers -----------------------
const DUREE_R = 35;
export class Jouet extends Jeu {
  constructor(R, o) {
    super(R, o); const r = this.r, T = r.track; this.jouet = true; r.pickups = r.pickups.filter((p) => p.kind === 'nitro'); for (const c of r.racers) { c.kx = NEUTRE.slice(); c.ressort = 1; c.cles = 0; }
    // les clés par deux, une de chaque côté : jamais tout à fait sur la bonne trajectoire
    if (o.ressort) { const n = clamp(Math.round(T.len / 135), 4, 8); for (let k = 0; k < n; k++) { const i = Math.floor(((k + 0.55) / n) * T.n) % T.n, m = T.hw[i] - 2, s = i * T.ds; for (const e of [-1, 1]) { const p = T.at(s + e * 2, e * m * (0.62 + 0.3 * r.R())); r.pickups.push({ kind: 'cle', on: true, t: 0, x: p.x, y: p.y, i: p.i, s }); } } r.pickups = r.pickups.filter((p) => p.kind === 'cle' || !r.pickups.some((q) => q.kind === 'cle' && Math.hypot(p.x - q.x, p.y - q.y) < 6)); }
    if (o.aspi) { this.as = T.len * 0.5; this.av = [4.4, 5.6, 6.8][o.lvl ?? 1]; const p = T.at(this.as, 0); this.aspi = thing('aspi', p.x, p.y, { fixe: true, a: p.a + Math.PI, i: p.i }); r.things.push(this.aspi); this.chocA = 0; }
  }
  take(p, c) { if (p.kind !== 'cle') return 0; p.t = 1.8 + this.r.R(); c.cles++; c.ressort = Math.min(1, c.ressort + 0.55); this.r.emit('cle', { car: c, x: c.x, y: c.y }); return 0; }
  step(dt) {
    const r = this.r, T = r.track; this.t += dt; const roule = r.countdown <= 0;
    if (this.o.ressort) for (const c of r.racers) { if (roule && !c.finished) { const vide = c.ressort <= 0; c.ressort = Math.max(0, c.ressort - (dt / DUREE_R) * (0.35 + 0.65 * clamp(Math.hypot(c.vx, c.vy) / c.st.vmax, 0, 1.2)) * (c.isPlayer ? 1 : [0.8, 0.88, 0.95][this.o.lvl ?? 1])); if (!vide && c.ressort <= 0 && c.isPlayer) r.emit('detendu', { car: c }); } const e = c.ressort, x = c.kx; x[0] = 0.75 + 0.29 * Math.min(1, e * 1.7) ** 0.8; x[1] = 0.62 + 0.55 * Math.min(1, e * 1.6); }
    const q = this.aspi; if (q && roule) { this.as = (this.as - this.av * dt + T.len) % T.len; const j = Math.floor(this.as / T.ds) % T.n, p = T.at(this.as, Math.sin(this.t * 0.42) * Math.max(0, T.hw[j] - q.r - 1.2)); q.vx = q.vy = 0; q.live = false; q.x = p.x; q.y = p.y; q.i = p.i; q.a = Math.atan2(q.y - q.py, q.x - q.px); this.chocA = Math.max(0, this.chocA - dt); }
  }
  carte() { const q = this.aspi; return q ? [[q.x, q.y, 6, '#36c6ff', '#17181a', 2.5]] : []; }
  hud() { const P = this.P; if (P.finished || !this.o.ressort) return []; const e = P.ressort; return [{ t: e <= 0 ? 'À plat !' : e < 0.28 ? 'Presque à plat' : 'Ressort', p: e, warn: e < 0.28, sub: e < 0.28 ? 'Cherche une clé' : '' }]; }
}

export const JEUX_A = { jouet: Jouet, karts: Karts, peinture: Peinture, zones: Zones, drapeau: Drapeau, radars: Radars, relais: Relais, monstre: Geant };
