// Endurance : pneus, carburant, météo changeante et arrêts aux stands.
import { clamp, clamp01, lerp, rng, smooth, wrapAngle } from './util.js';
import { abime } from './finesse.js';

export const TYRES = {
  tendre: { name: 'Tendres', short: 'T', color: '#ff3b2f', g: 1.05, life: 0.24 },
  medium: { name: 'Médiums', short: 'M', color: '#ffc814', g: 1, life: 0.42 },
  dur: { name: 'Durs', short: 'D', color: '#f3efe6', g: 0.965, life: 0.64 },
  inter: { name: 'Inter', short: 'I', color: '#43c04a', g: 0.99, life: 0.4 },
  pluie: { name: 'Pluie', short: 'P', color: '#3b8cff', g: 0.98, life: 0.5 },
};
// adhérence d'un pneu selon l'eau sur la piste (0 sec, 1 détrempé) et l'usure
export function tyreGrip(k, wet, w) {
  const t = TYRES[k], slick = k !== 'inter' && k !== 'pluie', m = slick ? 1 - 0.52 * clamp01(wet * 1.45) : k === 'inter' ? 0.96 - 0.24 * Math.abs(wet - 0.45) : 0.88 + 0.05 * wet;
  const u = w < 0.7 ? 1 - 0.055 * (w / 0.7) : Math.max(0.62, 0.945 - (w - 0.7) * 0.5); return t.g * m * u;
}
export const PIT_SPEED = 14;

export class Endurance {
  constructor(race, o) {
    this.r = race; this.o = o; const T = race.track; this.total = race.laps * T.len; this.tankLen = this.total * (o.tank || 0.56); this.R = rng((o.seed || 1) * 31 + 5);
    const v = race.cars.reduce((s, c) => s + c.st.vmax, 0) / race.cars.length; this.span = Math.max(60, this.total / (v * 0.72)); this.makeWeather(o.weather || 'variable'); this.rain = this.rainAt(0); this.water = this.rain > 0 ? clamp01(this.rain) : 0;
    for (const c of race.cars) { c.tyre = c.isPlayer && o.tyre ? o.tyre : this.pick(c, this.water, 1); c.wear = 0; c.tank = c.isPlayer && o.fuel ? o.fuel : 1; c.pits = 0; c.pitReq = false; c.plan = { tyre: c.tyre, fuel: 1, fix: true }; c.margin = this.R() * 0.12; }
    this.grips();
  }
  // Calendrier météo : averses réparties sur la durée prévue de la course.
  makeWeather(k) {
    const R = this.R, S = this.span, E = (this.sky = []); if (k === 'sec') return; if (k === 'pluie') { E.push([-1, S * 9, 0.75 + 0.25 * R()]); return; }
    let t = S * R.range(0.1, 0.38); while (t < S * 1.3) { const d = S * R.range(0.14, 0.32); E.push([t, t + d, R.range(0.35, 1)]); t += d + S * R.range(0.18, 0.42); }
  }
  rainAt(t) { for (const [a, b, k] of this.sky) if (t >= a && t < b) return k * smooth(a - 1, a + 6, t) * (1 - smooth(b - 6, b + 1, t)); return 0; }
  // prochain changement : [secondes, 'pluie' | 'sec', intensité]
  forecast() { const t = this.r.time; for (const [a, b, k] of this.sky) { if (t < a) return [a - t, 'pluie', k]; if (t < b) return [b - t, 'sec', k]; } return null; }
  grips() { for (const c of this.r.cars) { const w = c.eau ?? this.water; c.gm = tyreGrip(c.tyre, w, c.wear) / (1 - 0.16 * w); } }
  step(dt) {
    const r = this.r, dry = this.span / 9; this.rain = this.rainAt(r.time); this.water = clamp01(this.water + (this.rain > 0.02 ? Math.max(0, this.rain - this.water) * dt / 14 + (this.rain < this.water ? -dt / dry / 2 : 0) : -dt / dry)); r.wet = this.water;
    for (const c of r.cars) {
      if (c.dead || c.pit) continue; const d = Math.abs(c.vf) * dt;
      if (!c.finished) { const slick = c.tyre !== 'inter' && c.tyre !== 'pluie', hot = !slick && this.water < 0.18 ? 2.4 : 1; c.wear = Math.min(1.5, c.wear + (d / (TYRES[c.tyre].life * this.total)) * hot * (1 + c.slip * 0.9 + (c.ctl.brake > 0 ? 0.25 : 0)) * (c.isPlayer ? 0.92 : 1)); c.tank = Math.max(0, c.tank - (d / this.tankLen) * (c.boosting ? 1.5 : 1)); if (c.isPlayer && c.tank <= 0 && !c.dry) { c.dry = true; r.emit('dry', { car: c }); } }
      if (!c.isPlayer && !c.finished) this.think(c, dt); this.tryEnter(c);
    }
    this.grips();
  }
  pick(c, wet, left) { if (wet > 0.68) return 'pluie'; if (wet > 0.17) return 'inter'; const f = this.o.weather === 'variable' ? 0.9 : 1; return left * f > 0.56 ? (this.R() < 0.6 ? 'dur' : 'medium') : left > 0.3 ? 'medium' : 'tendre'; }
  // carburant et pneus nécessaires pour finir, en fraction
  left(c) { return clamp01(1 - c.prog / this.total); }
  need(c) { return (this.left(c) * this.total) / this.tankLen; }
  think(c, dt) {
    c.thk = (c.thk ?? this.R()) - dt; if (c.thk > 0) return; c.thk = 0.7; const L = this.left(c), lap = 1 / this.r.laps; if (c.pitReq || L < lap * 0.6) return;
    const next = this.pick(c, this.water, L), now = tyreGrip(c.tyre, this.water, c.wear), then = tyreGrip(next, this.water, 0), lapTank = this.r.track.len / this.tankLen;
    if (c.tank < Math.min(lapTank * 1.25, this.need(c)) || (c.wear > 0.86 - c.margin && L > 0.08) || (then - now > 0.085 + c.margin * 0.3 && L > 0.05) || (c.dg && L > 0.12 && (c.dg.pg >= 1 || c.dg.pd >= 1 || c.dg.mo >= 1))) { c.pitReq = true; c.plan = { tyre: next, fuel: clamp01(Math.min(1, this.need(c) * 1.06)), fix: c.hp < c.hpMax * 0.6 || abime(c) }; }
  }
  // conseils au joueur : quel arrêt, et pourquoi
  bestTyre(c) { const w = this.water, L = this.left(c); return w > 0.68 ? 'pluie' : w > 0.17 ? 'inter' : L > 0.5 ? 'dur' : L > 0.26 ? 'medium' : 'tendre'; }
  suggest(c) { return { tyre: this.bestTyre(c), fuel: clamp01(Math.min(1, this.need(c) * 1.05)), fix: c.hp < c.hpMax * 0.7 || abime(c) }; }
  lapsOfFuel(c) { return (c.tank * this.tankLen) / this.r.track.len; }
  advice(c) {
    const L = this.left(c), lap = 1 / this.r.laps; if (c.pitReq || c.pit || c.finished || L < lap * 1.02) return null; const b = this.bestTyre(c), gain = tyreGrip(b, this.water, 0) - tyreGrip(c.tyre, this.water, c.wear);
    if (this.lapsOfFuel(c) < 1.6 && this.need(c) > c.tank) return 'Essence : rentre à ce tour'; if (this.water > 0.17 && gain > 0.08) return `Piste mouillée : passe en ${TYRES[b].name.toLowerCase()}`; if (this.water <= 0.17 && gain > 0.08 && (c.tyre === 'inter' || c.tyre === 'pluie')) return 'La piste sèche : repasse en pneus lisses'; if (c.wear > 0.82 && L > 0.08) return 'Pneus à bout : rentre changer'; return null;
  }
  tryEnter(c) {
    if (!c.pitReq || c.finished) return; const T = this.r.track, P = T.pit; if (!P) return; const s = ((c.prog % T.len) + T.len) % T.len; if (s < T.len - P.a - 4 || s > T.len - P.a + 14) return; if (Math.floor(c.prog / T.len) + 1 >= this.r.laps) { c.pitReq = false; return; }
    c.pit = { ph: 0, s: s - T.len, o: T.offsetAt(c.i, c.x, c.y), v: Math.max(PIT_SPEED, c.vf), t: 0, need: 0, box: -72 + (c.id / Math.max(1, this.r.cars.length - 1)) * 96, lap: Math.floor(c.prog / T.len) }; c.pitReq = false; this.r.emit('pitin', { car: c });
  }
  serviceTime(c) { const p = c.plan, add = Math.max(0, p.fuel - c.tank); return 1.6 + (p.tyre ? 2.6 : 0) + add * 6.5 + (p.fix ? (1 - c.hp / c.hpMax) * 9 + (abime(c) ? 2.5 : 0) : 0); }
  // Pilote automatique dans la voie des stands.
  stepPit(c, dt) {
    const T = this.r.track, P = T.pit, q = c.pit, lane = P.g * (T.hw[0] + P.lane), stop = q.box, brake = Math.max(0, stop - q.s);
    if (q.ph === 0) { const v = Math.min(PIT_SPEED, Math.sqrt(2 * 16 * brake) + 0.4); q.v += clamp(v - q.v, -60 * dt, 20 * dt); q.s += q.v * dt; if (q.s >= stop - 0.15) { q.ph = 1; q.t = 0; q.v = 0; q.need = this.serviceTime(c); q.from = c.tank; q.hp = c.hp; this.r.emit('pitstop', { car: c, t: q.need }); } }
    else if (q.ph === 1) { q.t += dt; const n = this.serviceTime2(c, q); if (q.t >= n) { const p = c.plan; if (p.tyre) { c.tyre = p.tyre; c.wear = 0; } c.tank = Math.max(c.tank, p.fuel); if (p.fix) { c.hp = c.hpMax; this.r.fin?.reparer(c, true); } c.dry = false; c.pits++; q.ph = 2; this.r.emit('pitgo', { car: c, t: q.t }); } }
    else { q.v += clamp(PIT_SPEED - q.v, -30 * dt, 14 * dt); q.s += q.v * dt; }
    const f = smooth(-P.a, -P.a + 30, q.s) * (1 - smooth(P.b - 28, P.b, q.s)), near = q.ph === 1 ? 1 : clamp01(1 - Math.abs(q.s - stop) / 9), out = lerp(q.s < 0 ? q.o : P.g * T.hw[0] * 0.55, lane + P.g * 1.3 * near, f), p = T.at(q.s, out), a = Math.hypot(p.x - c.x, p.y - c.y) > 0.02 ? Math.atan2(p.y - c.y, p.x - c.x) : c.a;
    c.vf = q.v; c.vl = 0; c.w = 0; c.slip = 0; c.vx = Math.cos(p.a) * q.v; c.vy = Math.sin(p.a) * q.v; c.a = q.v > 1 ? c.a + wrapAngle(a - c.a) * Math.min(1, 9 * dt) : c.a; c.x = p.x; c.y = p.y; c.surf = 6; c.draft = 0; c.boosting = false; c.nitro = Math.min(100, c.nitro + 6 * dt);
    let di = p.i - c.i; if (di > T.n / 2) di -= T.n; if (di < -T.n / 2) di += T.n; c.i = p.i; this.r.advance(c, di, dt);
    if (q.s >= P.b - 1) { c.pit = null; c.a = p.a; this.r.emit('pitout', { car: c }); }
  }
  serviceTime2(c, q) { const p = c.plan; return 1.6 + (p.tyre ? 2.6 : 0) + Math.max(0, p.fuel - q.from) * 6.5 + (p.fix ? (1 - q.hp / c.hpMax) * 9 + (abime(c) ? 2.5 : 0) : 0); }
}
