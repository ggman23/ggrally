// Les services du gendarme qui n'existaient pas : contrôle de vitesse, escorte, filature. Rien ici ne touche à l'écran.
import { clamp, wrapAngle } from './util.js';
import { clear, steerTo, wake, bas } from './cops.js';
import { aller } from './arcade.js';
import { Lecon } from './lecon.js';

export const KMH = 4.6, LIMITE = 80;
const mmss = (t) => { t = Math.max(0, Math.ceil(t)); return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`; };
class Service {
  constructor(R, o) { this.R = R; this.o = o; this.r = R.r; this.P = this.r.player; R.game = this; }
  hud() { return []; }
  carte() { return []; }
}
// --- contrôle de vitesse : garder un véhicule dans l'axe une seconde ---------------------------------
export class Radar extends Service {
  // o : { n, dur, portee, vif }
  constructor(R, o) { super(R, o); this.k = 0; this.faux = 0; this.mes = 0; this.cib = null; this.fin = o.dur; this.L = R.traffic?.L || []; for (const c of this.L) this.tirer(c); }
  // qui roule trop vite ? Toujours quelques-uns, jamais tout le monde
  tirer(c) { const R = this.r.R, V = this.L.filter((q) => q.vite && q !== c).length, max = Math.max(3, Math.round(this.L.length * 0.42)); c.vite = V < 3 || (V < max && R() < 0.4); c.v0 = c.vite ? 19.5 + R() * 5.5 : 10.5 + R() * 4.6; c.vu = 0; c.stun = 0; }
  viser() {
    const { r, P } = this, T = r.track, m = this.o.portee; let b = null, bd = 1e9; for (const c of this.L) { if (c.out || c.dead || c.vu > 0) continue; const dx = c.x - P.x, dy = c.y - P.y, d = Math.hypot(dx, dy); if (d > m || d < 3 || Math.abs(wrapAngle(Math.atan2(dy, dx) - P.a)) > 0.13 + 3.2 / d) continue; const s = d - (c === this.cib ? 6 : 0); if (s < bd && (!T.arena || clear(T, P.x, P.y, c.x, c.y, -0.6))) { bd = s; b = c; } } return b;
  }
  step(dt) {
    const { r, L } = this; if (r.countdown > 0) return; for (const c of L) if (c.vu > 0 && (c.vu -= dt) <= 0) { if (c.vite) this.R.traffic.put(c, r.R() * r.track.len); this.tirer(c); }
    const c = this.viser(); if (c !== this.cib) { this.cib = c; this.mes = 0; } else if (c) { this.mes += dt * this.o.vif; if (this.mes >= 1) this.relever(c); }
    if (this.R.done) return; if (r.time >= this.fin) this.R.end(false, 'Fin du service', `${this.k} contrôle${this.k > 1 ? 's' : ''} sur ${this.o.n}`);
  }
  relever(c) {
    const kmh = Math.round(c.v0 * KMH); this.mes = 0; this.cib = null; if (c.vite) { this.k++; c.vu = 4; c.stun = 9; } else { this.faux++; c.vu = 14; this.fin -= 4; } this.r.emit('controle', { car: c, kmh, vite: c.vite, n: this.k, of: this.o.n }); if (this.k >= this.o.n) this.R.end(true, 'Service terminé', `${this.k} excès relevés en ${mmss(this.r.time)}`);
  }
  touch(A, B) { const o = A === this.P ? B : B === this.P ? A : null; if (!o || o.npc !== 'trafic' || this.ct > this.r.time || Math.hypot(A.vx - B.vx, A.vy - B.vy) < 3) return; this.ct = this.r.time + 1.2; this.fin -= 3; this.r.emit('dit', { t: 'Accrochage : −3 s', k: 'bad', d: 1000 }); }
  get target() { return this.cib; }
  hud() { return [{ t: mmss(this.fin - this.r.time), sub: `Excès relevés ${this.k}/${this.o.n}`, big: true, warn: this.fin - this.r.time < 12 }, { t: this.cib ? `${Math.round(Math.hypot(this.cib.vx, this.cib.vy) * KMH)} km/h` : 'Radar', sub: this.cib ? `Limite ${LIMITE}` : 'Vise une voiture', p: this.mes, warn: !!this.cib && Math.hypot(this.cib.vx, this.cib.vy) * KMH > LIMITE }]; }
}
// --- escorte : le blindé avance, les autres veulent l'arrêter -----------------------------------------
export class Escorte extends Service {
  // o : { metres, vagues:[[part du trajet, combien]], dur (rudesse), force }
  constructor(R, o) {
    super(R, o); const r = this.r, T = r.track; this.C = r.cars.find((c) => c.npc === 'convoi'); this.L = r.cars.filter((c) => c.npc === 'bandit'); for (const c of [this.C, this.P]) { const s = c.s0 ?? c.i * T.ds; c.base = c.i * T.ds + T.len * Math.round((s - c.i * T.ds) / T.len); c.prog = c.base; }
    this.s0 = this.C.prog; this.long = T.len * clamp(Math.round(o.metres / T.len), 1, 5); this.C.brain = (_, k, dt) => this.rouler(k, dt); this.vie = 1; this.v = 0; this.sortis = 0; this.seul = 0; for (const c of this.L) { c.out = true; c.moral = 0; c.brain = (_, k, dt) => this.bandit(k, dt); }
  }
  get fait() { return clamp((this.C.prog - this.s0) / this.long, 0, 1); }
  // un bandit arrive par derrière, hors de vue du blindé
  entrer() { const r = this.r, T = r.track, c = this.L.find((q) => q.out && !(q.moral > 0)); if (!c) return false; for (const d of [-46, -58, -72]) { const s = this.C.i * T.ds + d, p = bas(r, ((s % T.len) + T.len) % T.len, (r.R() - 0.5) * 5, 1); if (r.cars.some((o) => !o.out && Math.hypot(o.x - p.x, o.y - p.y) < 8)) continue; wake(r, c, p.x, p.y, p.a, 24, p.i); c.moral = 1; c.stun = 0; return true; } return false; }
  rouler(c, dt) { const r = this.r, T = r.track, k = Math.max(3, Math.round((5 + Math.abs(c.vf) * 0.4) / T.ds)), j = (c.i + k) % T.n, l = T.line[j] * 0.6; c.ctl.fire = c.ctl.mine = false; steerTo(r, c, dt, T.px[j] - T.ty[j] * l, T.py[j] + T.tx[j] * l, Math.min(17.5, c.ai.prof[j] * 0.8), { slow: 8 }); }
  bandit(c, dt) {
    const r = this.r, T = r.track, C = this.C, d = Math.hypot(C.x - c.x, C.y - c.y); c.ctl.fire = c.ctl.mine = false; if (c.stun > 0) { c.stun -= dt; c.ctl.gas = 0; c.ctl.brake = 0.5; c.ctl.steer = 0; c.ctl.turbo = false; return; }
    if (d > 17) { const k = Math.max(3, Math.round((5 + Math.abs(c.vf) * 0.36) / T.ds)), j = (c.i + k) % T.n, l = T.line[j]; steerTo(r, c, dt, T.px[j] - T.ty[j] * l, T.py[j] + T.tx[j] * l, c.ai.prof[j] * 0.97, { turbo: d > 40 }); return; }
    // de front, il vise l'avant du blindé et pousse de côté
    const l = 0.28 + d * 0.012; steerTo(r, c, dt, C.x + C.vx * l, C.y + C.vy * l, Math.hypot(C.vx, C.vy) + 9, { slow: 10 });
  }
  step(dt) {
    const { r, C, P } = this; if (r.countdown > 0) return; const f = this.fait, V = this.o.vagues; while (this.v < V.length && f >= V[this.v][0]) { let n = V[this.v++][1]; this.att = (this.att || 0) + n; } if (this.att > 0 && !(this.et > r.time)) { this.et = r.time + 0.9; if (this.entrer()) { this.att--; r.emit('dit', { t: 'Ils arrivent', k: 'bad', d: 1200 }); } }
    for (const c of this.L) if (!c.out && (c.dead || Math.hypot(c.x - C.x, c.y - C.y) > 150)) { c.out = true; c.moral = 0; this.att = (this.att || 0) + 1; }
    const loin = Math.hypot(P.x - C.x, P.y - C.y); this.seul = loin > 95 ? this.seul + dt : 0; if (this.seul > 0.1 && !(this.dl > r.time)) { this.dl = r.time + 4; r.emit('dit', { t: 'Reste près du blindé', k: 'bad', d: 1500 }); }
    if (f >= 1) this.R.end(true, 'À bon port', `${this.sortis} importun${this.sortis > 1 ? 's' : ''} écarté${this.sortis > 1 ? 's' : ''}`); else if (this.vie <= 0) this.R.end(false, 'Le blindé s\'arrête', 'Et les portes sont déjà ouvertes'); else if (this.seul > 12) this.R.end(false, 'Tout seul', 'Le blindé a fini la route sans toi');
  }
  touch(A, B) {
    const { r, C, P } = this, v = Math.hypot(A.vx - B.vx, A.vy - B.vy), b = A.npc === 'bandit' ? A : B.npc === 'bandit' ? B : null; if (!b || b.out || this.R.done) return; const o = b === A ? B : A;
    if (o === C && !(this.ch > r.time)) { this.ch = r.time + 0.55; this.vie = Math.max(0, this.vie - (0.02 + v * 0.006) * this.o.dur); b.stun = Math.max(b.stun || 0, 0.9 + r.R() * 0.7); r.emit('dit', { t: this.vie < 0.35 ? 'Le blindé ne tiendra pas' : '', k: 'bad', d: 900 }); }
    if (o === P && v > 1.6 && !(b.hc > r.time)) { b.hc = r.time + 0.4; b.moral -= (0.2 + v * 0.022) * this.o.force; b.stun = Math.min(1.2, 0.35 + v * 0.05); if (b.moral <= 0) { b.moral = 0; this.sortis++; b.stun = 9; b.sort = true; r.emit('dit', { t: 'Un de moins', k: 'gold', d: 1100, car: b }); const p = { x: b.x, y: b.y }; r.emit('fumee', { car: b, ...p }); b.out = true; } }
  }
  get target() { const L = this.L.filter((c) => !c.out), C = this.C; return L.sort((a, b) => Math.hypot(a.x - C.x, a.y - C.y) - Math.hypot(b.x - C.x, b.y - C.y))[0] || (Math.hypot(this.P.x - C.x, this.P.y - C.y) > 45 ? C : null); }
  hud() { const n = this.L.filter((c) => !c.out).length; return [{ t: 'Blindé', p: this.vie, warn: this.vie < 0.4 }, { t: `${Math.max(0, Math.round((this.long * (1 - this.fait)) / 10) * 10)} m`, sub: n ? `${n} à écarter` : 'Voie libre', warn: n > 0 }]; }
}
// --- filature : rester entre deux distances, et ne pas se faire voir ------------------------------------
export class Filature extends Lecon {
  constructor(R, o) { super(R, o); this.vu = 0; this.max = o.max || 120; }
  rate(t, s) { super.rate(...({ 'Trop lent': ['Il est rentré chez lui', 'Et toi aussi, sans rien savoir'], 'Perdu de vue': ['Perdu de vue', 'Au premier carrefour, plus personne'] }[t] || [t, s])); }
  win() { this.time = this.r.time; this.R.end(true, 'Tu en sais assez', 'Rentre à la brigade'); }
  faute(k) { if (k === 'contact') this.vu += 1.4; }
  step(dt) { super.step(dt); if (this.R.done || this.d === undefined) return; const pres = this.d < this.o.suivre.de; this.vu = clamp(this.vu + (pres ? dt * this.o.vue : -dt * 0.12), 0, 3); if (pres && !(this.dt2 > this.r.time)) { this.dt2 = this.r.time + 2.5; this.r.emit('dit', { t: 'Trop près', k: 'bad', d: 900 }); } if (this.vu >= 3) this.rate('Repéré', 'Un signe de la main dans le rétroviseur'); }
  hud() { const o = this.o.suivre; return [{ t: this.zone ? 'Bonne distance' : this.d < o.de ? 'Trop près' : 'Rapproche-toi', p: this.colle / o.t, sub: `${Math.max(0, Math.round(this.d || 0))} m`, warn: !this.zone }, { t: 'Méfiance', p: this.vu / 3, warn: this.vu > 1.6 }]; }
  get target() { return this.d > 30 ? this.autres[0] : null; }
  carte() { return []; }
}
// --- un collègue en renfort : il suit le fuyard, et cogne à ta place ------------------------------------
export function collegue(r, c, dt) {
  const T = r.track, f = r.rules?.runner?.cur; c.ctl.fire = c.ctl.mine = false; if (!f || f.out) { c.ctl.gas = 0; c.ctl.brake = 1; c.ctl.steer = 0; return; } const d = Math.hypot(f.x - c.x, f.y - c.y), P = r.player;
  if (T.arena) { aller(r, c, dt, f.x, f.y, d < 9 ? Math.hypot(f.vx, f.vy) + 4 : 25, { turbo: false }); return; }
  if (d > 130 && Math.hypot(P.x - c.x, P.y - c.y) > 70 && !(c.renf > r.time)) { c.renf = r.time + 6; const p = bas(r, f.i * T.ds - (f.dir || 1) * 55, 2, f.dir || 1); wake(r, c, p.x, p.y, p.a, 18, p.i); return; }
  if (d < 13) { const l = 0.22; steerTo(r, c, dt, f.x + f.vx * l, f.y + f.vy * l, Math.hypot(f.vx, f.vy) + 4, { slow: 9 }); return; }
  let s = (f.i - c.i) * T.ds; s -= Math.round(s / T.len) * T.len; const dir = Math.abs(s) > T.len * 0.42 ? f.dir || 1 : Math.sign(s) || 1, k = Math.max(3, Math.round((5 + Math.abs(c.vf) * 0.36) / T.ds)), j = (c.i + dir * k + T.n * 2) % T.n, l = r.line[j] * 0.8; steerTo(r, c, dt, T.px[j] - T.ty[j] * l, T.py[j] + T.tx[j] * l, c.ai.prof[j] * 0.9, { turbo: d > 50 });
}
export const JEUX_G = { radar: Radar, escorte: Escorte, filature: Filature };
