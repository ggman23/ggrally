// La montagne à l'envers : la descente en caisse à savon, et l'avalanche qui descend plus vite que toi.
import { clamp, clamp01, lerp, rng } from './util.js';
import { makeProfile, meuble, drive } from './ai.js';
import { kmhDe } from './data/race.js';
import { Jeu } from './arcade.js';

// ce que met un bon pilote pour redescendre : ordonnée atteinte toutes les demi-secondes, et temps à chaque point de la route
export function allure(T, st, skill = 0.92) {
  const v = makeProfile(T, st, skill), t = new Float32Array(T.n), Y = []; let s = 2, q = 0; for (let i = T.mont.dep; i < T.n; i++) { const z = st.sols?.[T.rs[i]], mb = !z && T.rs[i] > 7 ? meuble(T.rs[i], st.off || 0) : null, acc = st.acc * (mb ? mb[2] : 1), top = st.vmax * (z ? z.v : mb ? 0.86 : 1); s = Math.min(v[i], Math.sqrt(Math.max(4, s * s + 2 * T.ds * (acc * Math.max(0, 1.1 - (s / top) ** 2.2) - T.grav * T.pente[i])))); t[i] = q; q += T.ds / Math.max(3, s); while (Y.length <= q * 2) Y.push(T.py[i]); }
  const m = 11, L = Y.map((_, i) => { let a = 0, b = 1e9; for (let k = -m; k <= m + 6; k++) { const y = Y[clamp(i + k, 0, Y.length - 1)]; if (k <= m) a += y; if (k > -4) b = Math.min(b, y); } return Math.min(a / (2 * m + 1), b + 7); }); for (let i = 1; i < L.length; i++) L[i] = Math.max(L[i], L[i - 1] + 0.05); return { t, L, T: q };
}
// là où la route remonte un peu, la neige attend
// tout le monde part d'en haut : la distance parcourue compte depuis la ligne d'arrivée, un tour plus tôt
function enHautDeLaCote(r) { const T = r.track; for (const c of r.racers) { c.base = c.i * T.ds; c.prog = c.base; c.hk = Math.ceil(c.prog / 10); } r.rank(); }

export class Descente extends Jeu {
  constructor(R, o) {
    super(R, o); const r = this.r; r.pickups = []; r.aspire = true; this.dep = r.track.mont.dep * r.track.ds; enHautDeLaCote(r); this.sorties = 0; this.top = 0;
  }
  // un robot pousse au départ, se couche dès que ça tire droit et se redresse avant de tourner
  brain(c, dt) { drive(this.r, c, dt); const v = c.vf; if (c.finished) { c.ctl.gas = 0; c.ctl.brake = v > 1 ? 0.5 : 0; return; } c.ctl.turbo = !this.r.sansBoost && c.nitro > 25 && v < 15 && Math.abs(c.ctl.steer) < 0.5 && (v < 9 || this.r.time < 5); }
  step(dt) { this.t += dt; const P = this.P, h = this.r.track.surfaceAt(P.x, P.y, P.i); if (!P.finished) { const d = h === 4 || h === 5 || h === 13 || h === 14; if (d && !this.dehors) this.sorties++; this.dehors = d; this.top = Math.max(this.top, P.vf); } }
  get part() { const T = this.r.track; return clamp01((this.P.prog - this.dep) / (T.len - this.dep)); }
  hud() { const P = this.P, T = this.r.track; if (P.finished) return []; const k = Math.round(Math.max(0, P.vf) * kmhDe(P.car, true)), c = P.ctl.gas > 0 && P.vf > 6; return [{ t: P.boosting ? 'Coup de pied' : P.vf < 6 && P.ctl.gas > 0 ? 'Ça pousse' : P.ctl.brake > 0 && P.vf > 2 ? 'Les talons par terre' : c ? 'Couché' : 'Assis', sub: P.vf < 6 ? 'Prends de l\'élan' : c ? 'Tu files, mais ça tourne mal' : 'Ça tourne, mais ça traîne', big: true, or: P.boosting, p: this.part }, { t: `${(Math.round(T.mont.metres(P.el || 0) / 5) * 5).toLocaleString('fr-FR')} m`, sub: `${k} km/h, pente ${Math.max(0, Math.round(-T.pente[P.i] * 100))} %` }]; }
}

// --- l'avalanche ---------------------------------------------------------------------
// Le front suit l'allure d'un bon pilote dans le même engin, un peu plus lentement : on le sème en conduisant bien, jamais en trichant.
const ALLURE = [0.76, 0.87, 0.955], RYTHME = [4.2, 3.1, 2.3];
export class Avalanche extends Jeu {
  constructor(R, o) {
    super(R, o); const r = this.r, T = r.track; r.pickups = r.pickups.filter((p) => p.kind === 'nitro'); this.dep = T.mont.dep * T.ds; enHautDeLaCote(r); const l = o.lvl ?? 1; this.vit = ALLURE[l] * clamp(0.72 + this.P.st.acc / 90, 0.8, 1); this.ry = RYTHME[l]; this.A = allure(T, this.P.st); this.tau = -7.5; this.nuee = !!T.def.nuee; this.boules = []; this.bt = 5; this.R0 = rng((o.graine || r.seed0) + 9); this.pris = 0; this.mini = 99; r.koDone = true; this.gros = 0; this.yf = this.ligne(); this.pyf = this.yf;
  }
  // ordonnée du front, sans ses vagues
  ligne() { const { L } = this.A, u = this.tau * 2; return u < 0 ? L[0] - 22 + u * 2.4 : lerp(L[Math.min(L.length - 1, Math.floor(u))], L[Math.min(L.length - 1, Math.floor(u) + 1)], u % 1) - 18 + Math.max(0, u - L.length) * 1.4; }
  bord(x, y = this.yf) { return y + 7 * Math.sin(x * 0.021 + 1.3 + this.t * 0.05) + 4 * Math.sin(x * 0.057 - this.t * 0.31) + 1.6 * Math.sin(x * 0.19 + this.t * 0.9); }
  // secondes d'avance sur la neige : dans combien de temps elle sera là où il se trouve
  avance(c) { const { L } = this.A, y = c.y + 18; let a = 0, b = L.length - 1; if (y >= L[b]) return b / 2 - this.tau + (y - L[b]) / 6; while (b - a > 1) { const m = (a + b) >> 1; if (L[m] < y) a = m; else b = m; } return (a + clamp01((y - L[a]) / Math.max(0.01, L[b] - L[a]))) / 2 - this.tau; }
  step(dt) {
    const { r, P } = this, T = r.track; this.t += dt; const a = P.finished ? 99 : this.avance(P), m = this.marge ?? 40, k = this.vit * (m > 62 ? 1.75 : m > 40 ? 1.28 : m < 12 ? (this.t < 14 ? 0.45 : 0.72) : m < 20 ? 0.88 : 1); this.tau += dt * k; this.pyf = this.yf; this.yf = this.ligne(); this.marge = P.y - this.bord(P.x); if (P.finished && this.fin === undefined) this.fin = this.avance(P); if (!P.finished && this.t > 6) this.mini = Math.min(this.mini, a); this.gros = clamp01(1 - (this.marge - 4) / 48);
    for (const c of r.racers) if (!c.dead && !c.finished && c.y < this.bord(c.x) - 1.2) { r.emit('enseveli', { car: c, x: c.x, y: c.y, nuee: this.nuee }); r.expel(c, this.nuee ? 'nuee' : 'neige'); if (c !== P) { c.out = true; this.pris++; } }
    if (this.marge < 11 && !P.dead && !P.finished && !this.alerte) { this.alerte = true; r.emit('talonne', { car: P }); } if (this.marge > 40) this.alerte = false; this.rouler(dt, T);
  }
  get final() { return Math.max(0, this.fin ?? this.avance(this.P)); }
  // une boule part du front et coupe la route devant celui qui fuit
  rouler(dt, T) {
    const { r, P, R0 } = this; if ((this.bt -= dt) < 0 && !P.finished && !P.dead) {
      this.bt = this.ry * R0.range(0.7, 1.4); const q = 1.9 + R0() * 0.7, s = P.prog + Math.max(9, P.vf) * q * R0.range(0.92, 1.22) + 4; if (s < T.len - 40) { const p = T.at(s, R0.range(-0.6, 0.6) * T.hw[Math.floor(s / T.ds) % T.n]), d = Math.max(22, Math.min(62, p.y - this.bord(p.x) + 6)), v = d / q, b = { x: p.x + R0.range(-6, 6), y: p.y - d, r: R0.range(1.25, 2.1), but: p.y, a: 0, t: 0 }; b.vx = (p.x - b.x) / q; b.vy = v; b.px = b.x; b.py = b.y; this.boules.push(b); r.emit('boule', { x: b.x, y: b.y, nuee: this.nuee }); } }
    for (const b of this.boules) {
      b.px = b.x; b.py = b.y; b.x += b.vx * dt; b.y += b.vy * dt; b.t += dt; b.a += (b.vy / b.r) * dt; if (b.y > b.but + 46) b.fin = true;
      for (const c of r.cars) { if (c.out || c.dead || b.vu === c) continue; const dx = c.x - b.x, dy = c.y - b.y, d = Math.hypot(dx, dy); if (d > b.r + c.r + 0.35) continue; const m = c.st.mass, f = 7.5 / Math.max(0.5, m), nx = dx / (d || 1), ny = dy / (d || 1); b.vu = c; c.vx = c.vx * 0.66 + nx * f + b.vx * 0.2; c.vy = c.vy * 0.66 + ny * f + b.vy * 0.24; c.spin += (r.R() < 0.5 ? -1 : 1) * 2.6 / Math.max(0.6, m); b.fin = true; r.emit('eclateboule', { x: b.x, y: b.y, r: b.r, car: c, nuee: this.nuee }); break; }
    }
    if (this.boules.some((b) => b.fin)) this.boules = this.boules.filter((b) => !b.fin);
  }
  apres(dt) { this.step(dt); }
  carte() { const T = this.r.track, L = [], a = T.x0 + 90, b = T.x1 - 90; for (let i = 0; i < 13; i++) { const x = lerp(a, b, i / 12); L.push([x, this.bord(x), 5, this.nuee ? '#6b5f5a' : '#f4f8ff', this.nuee ? '#ff7a2e' : '#9db4cc', 1.5]); } for (const q of this.boules) L.push([q.x, q.y, 3.5, this.nuee ? '#ff8a3c' : '#ffffff', '#17181a', 1]); return L; }
  hud() { const P = this.P, r = this.r, T = r.track; if (P.finished) return []; const a = this.avance(P), n = r.racers.length - 1, L = [{ t: a > 0 ? `${a.toFixed(a < 10 ? 1 : 0).replace('.', ',')} s` : 'Fonce !', sub: this.nuee ? 'd\'avance sur la nuée' : 'd\'avance sur la neige', big: true, warn: this.marge < 15, p: clamp01(1 - a / 12) }, { t: `${Math.round(clamp01((P.prog - this.dep) / (T.len - this.dep)) * 100)} %`, sub: 'de la descente', p: clamp01((P.prog - this.dep) / (T.len - this.dep)) }]; if (n) L.push({ t: `${n - this.pris}/${n}`, sub: 'encore devant' }); return L; }
}
