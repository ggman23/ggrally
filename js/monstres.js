// Les monstres de fin de série et les neveux de Tata Crochet : leur façon de conduire et de se battre.
import { clamp, wrapAngle } from './util.js';
import { drive } from './ai.js';
import { thing } from './things.js';
import { MONSTRES } from './data/boss.js';

// Homme de main : il se moque du classement, il est venu pour toi.
export function neveu(race, c, dt) {
  const P = race.player; drive(race, c, dt); c.ammo = Math.min(100, c.ammo + 3 * dt); if (!P || P.dead || P.finished) { c.ctl.fire = c.ctl.turbo = false; c.band = 0.7; return; }
  const gap = c.prog - P.prog, dx = P.x - c.x, dy = P.y - c.y, d = Math.hypot(dx, dy); c.band = gap < 0 ? 1 + Math.min(0.2, -gap / 150) : gap > 7 ? Math.max(0.7, 1 - (gap - 7) / 55) : 1; if (gap < -26) c.ctl.turbo = c.nitro > 25 && Math.abs(c.ctl.steer) < 0.3;
  const e = wrapAngle(Math.atan2(dy + P.vy * 0.15, dx + P.vx * 0.15) - c.a); const vague = Math.sin(race.time * 0.7 + c.id * 2.1); // il attaque par vagues, le temps de souffler et de répondre
  if (d < 11 && Math.abs(e) < 1.9 && race.time > 9 && vague > 0.1 && c.ai.rev <= 0 && race.mur(P) < -1.5) c.ctl.steer = clamp(c.ctl.steer * 0.45 + clamp(e * 2.2, -1, 1) * 0.6, -1, 1);
  c.ctl.fire = race.time > 9 && d < 34 && Math.abs(e) < 0.07 + 1.1 / Math.max(d, 4) && vague > 0.25;
}

const COUPS = { missile: [1.7, 0.35], choc: [1, 0.1], mine: [0.5, 0.5], onde: [0.3, 0.3], harpon: [0.3, 0.3], souffle: [0, 0], mur: [0, 0], rocher: [0, 0] };
export class Monstre {
  constructor(R, o) {
    const r = (this.r = R.r); this.R = R; this.P = r.player; const B = (this.B = r.cars.find((c) => c.boss)), T = r.track; this.M = MONSTRES[B.boss]; this.id = B.boss; this.tours = o.tours || this.M.tours; r.laps = 1e6; r.monstre = this;
    this.ph = 'dur'; this.t = 5; this.ouvre = 0; this.leve = 0; this.epaule = 0; this.epT = 6; this.frein = 0; this.frT = 4; this.salve = 0; this.jets = []; this.tir = 3; this.touche = 0; this.degats = 0; this.reservoirs = { '-1': B.hpMax * 0.5, 1: B.hpMax * 0.5 };
    B.brain = (race, c, dt) => this.conduire(c, dt); B.blinde = (d, how, x, y, by) => this.encaisser(d, how, x, y, by); B.ammo = 0; B.lourd = true;
    // une bête de trois mètres de large ne rase pas les murs
    const m = B.wid * 0.5 + 0.9; r.lo = Float32Array.from(T.hw, (h) => -(h - m)); r.hi = Float32Array.from(T.hw, (h) => h - m);
  }
  get rage() { const f = this.B.hp / this.B.hpMax; return f < 0.34 ? 2 : f < 0.67 ? 1 : 0; }
  get tour() { return clamp(Math.floor(this.B.prog / this.r.track.len) + 1, 1, this.tours); }
  local(x, y) { const B = this.B, ca = Math.cos(B.a), sa = Math.sin(B.a), dx = x - B.x, dy = y - B.y; return [dx * ca + dy * sa, -dx * sa + dy * ca]; }
  monde(u, v) { const B = this.B, ca = Math.cos(B.a), sa = Math.sin(B.a); return [B.x + u * ca - v * sa, B.y + u * sa + v * ca]; }
  // le point touché est-il le bon ? Rend le côté du réservoir pour Mille-Tonnes, sinon vrai ou faux.
  faible(u, v) {
    const B = this.B; if (this.id === 'mille') { const s = Math.sign(v) || 1; return Math.abs(v) > B.wid * 0.27 && u < B.len * 0.2 && this.reservoirs[s] > 0 ? s : 0; }
    if (this.ph !== 'ouvert') return false; return this.id === 'broyeur' ? u < -B.len * 0.3 : u < B.len * 0.2;
  }
  encaisser(d, how, x, y, by) {
    if (by !== this.P) return 0; const [u, v] = x === undefined ? [0, 0] : this.local(x, y), s = x !== undefined && this.faible(u, v), k = how === 'balle' ? [this.M.faible, this.M.dur] : COUPS[how] || [0.3, 0.1], q = d * k[s ? 0 : 1]; if (how === 'balle' || how === 'missile') this.r.emit('touche', { x: x ?? this.B.x, y: y ?? this.B.y, el: this.B.el, bon: !!s, car: this.B }); if (s) { this.touche = 0.12; this.degats += q; }
    if (s && this.id === 'mille') { this.reservoirs[s] -= q; if (this.reservoirs[s] <= 0 && this.B.hp - q > 0) { const [bx, by2] = this.monde(-1.2, s * this.B.wid * 0.5); this.r.emit('boom', { x: bx, y: by2, el: this.B.el, big: true }); this.r.emit('defaut', { car: this.B, k: 'reservoir', s }); this.B.spin += s * 1.2; } } return q;
  }
  conduire(c, dt) {
    const r = this.r, P = this.P; drive(r, c, dt); c.ctl.fire = c.ctl.mine = false; if (P.dead || P.finished) { c.band = 0.7; return; }
    // il reste à portée : assez loin pour fuir, assez près pour se battre
    const g = c.prog - P.prog; c.band = g > 16 ? Math.max(0.62, 1 - (g - 16) / 75) : g < -4 ? 1.06 + Math.min(0.2, -g / 200) : 1; c.ctl.turbo = g < -14 && c.nitro > 30 && Math.abs(c.ctl.steer) < 0.25; if (g < -14) c.nitro = Math.min(100, c.nitro + 8 * dt);
    if (this.frein > 0) { c.ctl.gas = 0; c.ctl.brake = 1; c.ctl.turbo = false; } if (this.epaule > 0 && this.epaule < 0.36) { const n = this.cote, ca = Math.cos(c.a), sa = Math.sin(c.a), f = 34 * dt; c.vx += -sa * n * f; c.vy += ca * n * f; c.ctl.steer = clamp(c.ctl.steer + n * 0.35, -1, 1); }
  }
  step(dt) {
    const r = this.r, B = this.B, P = this.P, T = r.track; this.touche = Math.max(0, this.touche - dt); this.ranger();
    if (B.dead) { this.ouvre = Math.min(1, this.ouvre + dt); if (this.fin === undefined) { this.fin = 1.5; this.nb = 0; } this.fin -= dt; const k = Math.floor((1.5 - this.fin) / 0.28); if (k > this.nb && k < 6) { this.nb = k; const [x, y] = this.monde(((k * 0.37) % 1 - 0.5) * B.len * 0.8, ((k * 0.61) % 1 - 0.5) * B.wid); r.emit('boom', { x, y, el: B.el, big: k % 2 === 1 }); } if (this.fin <= 0) this.R.end(true, `${this.M.nom} est à terre`, `en ${Math.floor(r.time / 60)} min ${String(Math.floor(r.time % 60)).padStart(2, '0')}`); return; }
    if (B.prog >= this.tours * T.len) { this.R.end(false, `${this.M.nom} a filé`, `Il lui restait ${Math.max(1, Math.round((B.hp / B.hpMax) * 100))}\u00a0% de blindage`); return; }
    P.ammo = Math.min(100, P.ammo + 6.5 * dt); if (P.finished) return;
    const [u, v] = this.local(P.x, P.y), d = Math.hypot(u, v); this.t -= dt; this.epT -= dt; this.frT -= dt; if (this.frein > 0) this.frein -= dt; if (this.epaule > 0) this.epaule -= dt;
    // coup d'épaule : un coup de corne, puis il se rabat sur toi
    if (this.epT <= 0 && Math.abs(u) < B.len * 0.62 && Math.abs(v) < B.wid * 0.5 + 4.6 && Math.abs(v) > 1 && !B.air) { this.epT = (this.id === 'mille' ? 4.2 : 6.5) - this.rage * 0.8; this.epaule = 0.85; this.cote = Math.sign(v); r.emit('corne', { car: B }); }
    this[this.id](dt, u, v, d); const o = this.ph === 'ouvert' ? 1 : 0; this.ouvre += clamp(o - this.ouvre, -2.6 * dt, 3.4 * dt);
  }
  phase(p, t) { this.ph = p; this.t = t; this.n = 0; if (p === 'ouvert') this.r.emit('defaut', { car: this.B, k: 'ouvert' }); else if (p === 'dur') this.r.emit('defaut', { car: this.B, k: 'ferme' }); }
  jeter(q) { q.mort = this.r.time + 22; q.live = true; this.jets.push(q); this.r.things.push(q); }
  ranger() { // ce qu'il a semé : les fûts sautent au contact, le reste finit par disparaître
    const r = this.r, P = this.P; for (let i = this.jets.length - 1; i >= 0; i--) { const q = this.jets[i]; let fini = q.mort < r.time; if (q.pete && !P.dead && Math.hypot(q.x - P.x, q.y - P.y) < P.r + 1.35 && P.z < 1) { fini = true; r.emit('boom', { x: q.x, y: q.y, el: q.el, big: false }); r.blast(P, q.x, q.y, 6, 9, this.B, q.el); r.damage(P, 13 + 3 * this.M.tier, this.B, 'fut'); } if (fini) { this.jets.splice(i, 1); const k = r.things.indexOf(q); if (k >= 0) r.things.splice(k, 1); } }
  }
  // benne à ordures : trémie fermée, puis ouverte le temps de jeter ses fûts
  broyeur(dt, u, v, d) {
    const r = this.r, B = this.B; if (this.ph === 'dur') { if (this.t <= 0) this.phase('ouvert', 5.2); else if (this.frT <= 0 && u < -B.len * 0.5 && u > -B.len * 0.5 - 8 && Math.abs(v) < 2.2 && B.vf > 12) { this.frT = 6 - this.rage; this.frein = 0.55; r.emit('corne', { car: B, court: true }); } return; }
    const N = 3 + this.rage; if (this.n < N && this.t < 4.6 - this.n * 0.62) { this.n++; const w = (((this.n * 0.618) % 1) * 2 - 1) * 1.1, [x, y] = this.monde(-B.len * 0.5 - 0.9, w); this.jeter(thing('fut', x, y, { vx: B.vx * 0.42 - Math.sin(B.a) * w * 2.4, vy: B.vy * 0.42 + Math.cos(B.a) * w * 2.4, vz: 3, z: 1.2, i: B.i, el: B.el, pete: true })); r.emit('jet', { x, y, car: B }); } if (this.t <= 0) this.phase('dur', 5 - this.rage * 0.9); void d;
  }
  // tombereau : les réservoirs sont toujours là, mais il lève sa benne sur ceux qui suivent
  mille(dt, u) {
    const r = this.r, B = this.B; if (this.ph === 'dur') { this.leve = Math.max(0, this.leve - dt * 0.9); if (this.t <= 0 && u < 4) { this.ph = 'benne'; this.t = 2.4; this.n = 0; r.emit('defaut', { car: B, k: 'benne' }); } return; }
    this.leve = Math.min(1, this.leve + dt * 1.2); const N = 3 + this.rage; if (this.n < N && this.t < 1.6 - this.n * 0.3) { this.n++; const w = (((this.n * 0.618 + r.time) % 1) * 2 - 1) * 1.5, [x, y] = this.monde(-B.len * 0.5 - 1.5, w); this.jeter(thing('rocher', x, y, { vx: B.vx * 0.3 - Math.sin(B.a) * w * 2, vy: B.vy * 0.3 + Math.cos(B.a) * w * 2, vz: 2, z: 1.6, i: B.i, el: B.el, deg: 0.75 })); r.emit('jet', { x, y, car: B, gros: true }); } if (this.t <= 0) { this.ph = 'dur'; this.t = 6 - this.rage; }
  }
  // porte-missiles : verrouillage, salve, surchauffe
  goliath(dt, u, v, d) {
    const r = this.r, B = this.B, P = this.P; if (this.ph === 'dur') {
      this.tir -= dt; if (this.tir < 0 && this.tir > -1.5 && d < 46 && u < 0 && (this.tc = (this.tc || 0) - dt) <= 0) { this.tc = 0.15; const [x, y] = this.monde(-B.len * 0.36, 0), a = Math.atan2(P.y + P.vy * d / 130 - y, P.x + P.vx * d / 130 - x) + (r.R() - 0.5) * 0.09; r.bullets.push({ x: x + Math.cos(a) * 6, y: y + Math.sin(a) * 6, px: x, py: y, vx: Math.cos(a) * 130, vy: Math.sin(a) * 130, t: 0.4, by: B, d: 1.7, z: 2.6, i: B.i, el: B.el }); r.emit('shot', { car: B, x, y, a, back: true }); } if (this.tir < -1.5) this.tir = 2.4 - this.rage * 0.4;
      if (this.t <= 0) { this.ph = 'verrou'; this.t = 0.95; r.emit('defaut', { car: B, k: 'verrou' }); } return;
    }
    if (this.ph === 'verrou') { if (this.t <= 0) { this.ph = 'salve'; this.t = 0.32; this.n = 0; } return; }
    if (this.ph === 'salve') { if (this.t > 0) return; this.t = 0.32; this.n++; const s = this.n % 2 ? 1 : -1, [x, y] = this.monde(-B.len * 0.12, s * 1.1), a = Math.atan2(P.y - y, P.x - x) + s * (0.32 + 0.1 * this.n); r.missiles.push({ x, y, px: x, py: y, a, v: 14, vm: 52, tr: 1.75, d: 20, t: 3, by: B, o: P, i: B.i, el: B.el }); r.emit('missile', { car: B, x, y }); if (this.n >= 3 + this.rage) this.phase('ouvert', 5.6); return; }
    if (this.t <= 0) this.phase('dur', 4.4 - this.rage * 0.7);
  }
  hud() { const B = this.B, r = this.r, o = this.id === 'mille' ? (this.reservoirs[1] > 0 && this.reservoirs[-1] > 0 ? 'Vise un réservoir' : `Vise le côté ${this.reservoirs[1] > 0 ? 'droit' : 'gauche'}`) : this.ph === 'ouvert' ? 'Ouvert : tire !' : this.ph === 'verrou' || this.ph === 'salve' ? 'Missiles !' : 'Blindé'; return { t: this.M.nom, p: clamp(B.hp / B.hpMax, 0, 1), boss: true, sub: o, tour: `Tour ${this.tour}/${this.tours}`, warn: this.ph === 'verrou' || this.ph === 'salve', vif: this.id === 'mille' || this.ph === 'ouvert', fin: this.tour === this.tours && r.countdown <= 0 }; }
}
