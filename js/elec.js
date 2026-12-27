// Le circuit électrique : chaque voiture sur son rail, un seul bouton, et la force centrifuge pour arbitre.
import { clamp } from './util.js';
import { Jeu } from './arcade.js';

export const EL = { vmax: 42, acc: 17, frein: 21, G: 25, voies: [-4.95, -1.65, 1.65, 4.95], ech: 1.62 };
// allure tenable partout, freinage compris : sert aux robots et au témoin de sortie
export function allure(T, G = EL.G, frein = EL.frein) { const n = T.n, K = courbe(T), v = new Float32Array(n); for (let i = 0; i < n; i++) v[i] = Math.min(EL.vmax, Math.sqrt(G / Math.max(0.004, K[i]))); for (let p = 0; p < 2; p++) for (let i = n - 1; i >= 0; i--) { const j = (i + 1) % n; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * frein * T.ds)); } return v; }
export function courbe(T) { const n = T.n, o = new Float32Array(n), m = Math.max(2, Math.round(2.4 / T.ds)); for (let i = 0; i < n; i++) { let s = 0; for (let q = -m; q <= m; q++) s += T.k[(i + q + n) % n]; o[i] = Math.abs(s / (2 * m + 1)); } return o; }

export class Elec extends Jeu {
  constructor(R, o) {
    super(R, o); const r = this.r, T = r.track; r.elec = true; r.pickups = []; this.K = courbe(T); this.V = allure(T, EL.G, EL.frein * 0.82); this.x = { x0: 1e9, x1: -1e9, y0: 1e9, y1: -1e9 }; for (let i = 0; i < T.n; i++) { this.x.x0 = Math.min(this.x.x0, T.px[i]); this.x.x1 = Math.max(this.x.x1, T.px[i]); this.x.y0 = Math.min(this.x.y0, T.py[i]); this.x.y1 = Math.max(this.x.y1, T.py[i]); }
    this.cadre = { x0: this.x.x0 - 10, x1: this.x.x1 + 10, y0: this.x.y0 - 10, y1: this.x.y1 + 10, tilt: 0.42 };
    r.racers.forEach((c, k) => { const i0 = T.n - Math.round(6 / T.ds); Object.assign(c, { voie: EL.voies[c.file ?? k], v: 0, charge: 0, sorti: 0, sorties: 0, i: i0, base: (i0 - T.n) * T.ds, prog: (i0 - T.n) * T.ds, s: i0 * T.ds, err: 0, errT: 2 + r.R() * 6, hp: c.hpMax }); this.caler(c); c.px = c.x; c.py = c.y; c.pa = c.a; c.guide = (q, v, dt) => this.guider(v, dt); });
  }
  caler(c) { const q = this.r.track.at(c.s, c.voie); c.x = q.x; c.y = q.y; c.a = q.a; return q; }
  gaz(c, dt) {
    if (c.finished) return c.v > 14 ? 0 : 0.6; if (c.isPlayer && !c.auto) return c.ctl.gas || c.ctl.fire || c.ctl.turbo ? 1 : 0; const r = this.r, T = r.track, n = T.n, P = r.meneur || this.P; c.errT -= dt; if (c.errT <= 0) { const f = [0.09, 0.055, 0.03][this.o.lvl ?? 1]; c.err = r.R() < f ? r.R.range(1.05, 1.14) : r.R.range(-0.07, 0.0); c.errT = 1.2 + r.R() * 2.6; }
    const base = [0.86, 0.93, 0.975][this.o.lvl ?? 1] + (c.skill - 0.9) * 0.2, g = P && P !== c ? clamp((P.prog - c.prog) / 220, -0.05, 0.035) : 0, i = (c.i + Math.max(1, Math.round((c.v * 0.05) / T.ds))) % n; return c.v < this.V[i] * (c.err > 1 ? c.err : Math.min(0.952, base + g + c.err)) ? 1 : 0;
  }
  guider(c, dt) {
    const r = this.r, T = r.track; if (c.sorti > 0) { this.voler(c, dt); return; } const g = this.gaz(c, dt); c.g = g; c.v += (g ? EL.acc * g * (1 - (c.v / EL.vmax) ** 1.8) : -EL.frein * (0.35 + 0.65 * Math.min(1, c.v / 10))) * dt; c.v = clamp(c.v, 0, EL.vmax);
    const i = c.i, a = (c.v * c.v * this.K[i]) / EL.G; c.charge += clamp(a - c.charge, -4 * dt, 5 * dt); c.s = (c.s + c.v * dt) % T.len; const q = this.caler(c), sg = Math.sign(T.k[i]) || 1; let di = q.i - i; if (di > T.n / 2) di -= T.n; if (di < -T.n / 2) di += T.n; c.i = q.i;
    const de = Math.max(0, c.charge - 0.62); c.derive = (c.derive || 0) + (sg * de * 1.25 - (c.derive || 0)) * Math.min(1, 9 * dt); c.a += c.derive; c.vf = c.v; c.vl = 0; c.vx = Math.cos(q.a) * c.v; c.vy = Math.sin(q.a) * c.v; c.slip = clamp(de * 2.6, 0, 1); c.ctl.steer = -c.derive; c.topSpeed = Math.max(c.topSpeed, c.v); r.advance(c, di, dt);
    if (c.charge > 1.06 && !c.finished) this.sortir2(c);
  }
  // hors du rail : la voiture file tout droit, roule-boule, et une main la repose
  sortir2(c) { const r = this.r; c.sorti = 1.9; c.sorties++; c.err = 0; c.vz = 3.2 + c.v * 0.05; c.z = 0.05; c.tour = (r.R() < 0.5 ? -1 : 1) * (5 + r.R() * 5); r.emit('derail', { car: c, x: c.x, y: c.y }); }
  voler(c, dt) {
    const r = this.r, T = r.track; c.sorti -= dt; const hors = T.vide && T.vide(c.x, c.y) > 0.3, f = Math.exp(-(c.z > 0.1 ? 0.5 : 2.6) * dt); c.vx *= f; c.vy *= f; c.x += c.vx * dt; c.y += c.vy * dt; c.a += c.tour * dt; c.tour *= Math.exp(-1.1 * dt); c.vz -= 24 * dt; c.z += c.vz * dt; if (c.z < 0 && !hors) { c.z = 0; c.vz = Math.abs(c.vz) * 0.35; if (c.vz < 0.6) c.vz = 0; } c.vf = 0; c.slip = 0; c.v = 0; c.charge = 0;
    if (c.sorti <= 0) { c.sorti = 0; c.z = c.vz = 0; c.derive = 0; c.v = 0; this.caler(c); c.px = c.x; c.py = c.y; c.pa = c.a; r.emit('reset', { car: c, x: c.x, y: c.y }); }
  }
  step(dt) { this.t += dt; }
  hud() { const P = this.P; if (this.r.humains.length > 1) return []; return [{ t: 'Rail', p: clamp(P.charge, 0, 1), warn: P.charge > 0.82, sub: P.sorti > 0 ? 'Dans le décor' : P.charge > 0.82 ? 'Lâche !' : P.sorties ? `${P.sorties} sortie${P.sorties > 1 ? 's' : ''}` : 'Tient bon', big: true }]; }
}
