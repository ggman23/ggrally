// Jeux d'adresse : ballon, quilles, parcours de cônes. Chacun branché sur les règles de course.
import { clamp, wrapAngle, lerp } from './util.js';
import { thing } from './things.js';
import { steerTo } from './cops.js';
import { fitExo } from './data/adresse.js';

const sendTo = (c, x, y, a) => { c.x = c.px = x; c.y = c.py = y; c.a = c.pa = a; c.vx = c.vy = c.vf = c.vl = c.w = c.spin = 0; c.z = c.pz = c.vz = 0; c.air = false; };

// --- football : pousser le ballon dans le but d'en face -----------------------
export class Foot {
  constructor(R, o) { const r = (this.r = R.r); this.R = R; this.o = o; this.s = [0, 0]; const A = r.track.arena; this.gx = A.goal[0]; this.gw = A.goal[1]; this.ball = thing(A.sport === 'hockey' ? 'palet' : 'ballon', 0, 0, { live: true, free: 0 }); r.things.push(this.ball); r.cars.forEach((c) => { c.home = { x: c.x, y: c.y, a: c.a }; c.brain = (race, k, dt) => this.play(k, dt); }); this.len = o.duree || 180; this.need = o.buts || 5; this.hold = 0; }
  kickoff() { const b = this.ball; Object.assign(b, { x: 0, y: 0, px: 0, py: 0, vx: 0, vy: 0, z: b.kind === 'palet' ? 0 : 6, pz: b.kind === 'palet' ? 0 : 6, vz: 0, live: true }); for (const c of this.r.cars) { sendTo(c, c.home.x, c.home.y, c.home.a); c.nitro = Math.max(c.nitro, 60); } this.hold = 1.6; this.r.emit('remise'); }
  step(dt) {
    const r = this.r, b = this.ball; if (this.hold > 0) { this.hold -= dt; for (const c of r.cars) { c.vx = c.vy = 0; } if (this.hold <= 0) r.emit('sifflet'); return; }
    if (this.pause > 0) { this.pause -= dt; if (this.pause <= 0) { if (Math.max(...this.s) >= this.need || this.over) return this.end(); this.kickoff(); } return; }
    if (Math.abs(b.x) > this.gx + 0.6 && Math.abs(b.y) < this.gw && b.z < 5) { const k = b.x > 0 ? 0 : 1; this.s[k]++; const c = b.last; if (c) { c.score = (c.score || 0) + (c.team === (k ? 'rouge' : 'bleu') ? 1 : 0); } r.emit('but', { k, car: c, x: b.x, y: b.y, csc: c && c.team !== (k ? 'rouge' : 'bleu') }); this.pause = 2.6; if (this.gold) this.over = true; return; }
    if (r.time >= this.len && !this.gold) { if (this.s[0] === this.s[1]) { this.gold = true; r.emit('or'); } else this.end(); }
  }
  end() { const [a, b] = this.s; this.R.end(a > b, a > b ? 'Gagné !' : 'Perdu', `${a} à ${b}`); }
  play(c, dt) {
    const r = this.r, b = this.ball, side = c.team === 'bleu' ? 1 : -1, gx = side * this.gx, dx = gx - b.x, dy = -b.y * 0.9, l = Math.hypot(dx, dy) || 1, ux = dx / l, uy = dy / l, sk = c.skill ?? 0.9; c.ctl.fire = c.ctl.mine = false;
    const mates = r.cars.filter((q) => q.team === c.team), d = Math.hypot(b.x - c.x, b.y - c.y), near = mates.every((q) => q === c || Math.hypot(b.x - q.x, b.y - q.y) >= d - 1), t = clamp(d / 34, 0, 0.9), bx = b.x + b.vx * t, by = b.y + b.vy * t;
    if (!near && mates.length > 1) { const back = mates.filter((q) => q !== c).every((q) => q.isPlayer || q.id >= c.id) ; const tx = back ? -side * (this.gx - 7) : bx - ux * 20, ty = back ? clamp(b.y * 0.45, -this.gw * 0.7, this.gw * 0.7) : by * 0.4; const e = Math.hypot(tx - c.x, ty - c.y); steerTo(r, c, dt, tx, ty, e < 6 ? 4 : 24 * sk, { rec: 9 }); return; }
    const ax = b.x - c.x, ay = b.y - c.y, along = (ax * ux + ay * uy) / (d || 1); let tx, ty, vt = c.st.vmax * lerp(0.62, 0.95, clamp((sk - 0.7) / 0.3, 0, 1));
    if (along > 0.72) { tx = bx + ux * 2; ty = by + uy * 2; } else { const s = Math.sign(-ax * uy + ay * ux) || 1, w = along < 0 ? 9 : 4.5; tx = bx - ux * 11 + uy * s * w; ty = by - uy * 11 - ux * s * w; vt *= 0.85; } steerTo(r, c, dt, tx, ty, vt, { turbo: along > 0.9 && d > 9 && sk > 0.85, slow: 15, rec: 9 });
  }
  hud() { const t = Math.max(0, this.len - this.r.time); return { t: `${this.s[0]} – ${this.s[1]}`, sub: this.gold ? 'But en or' : `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, col: ['#4aa8ff', '#ff5a3c'] }; }
}

// --- quilles : lancer la boule, ne pas franchir la ligne ----------------------
export function pinScore(R, n = 5) { // marque au bowling, sur n carreaux
  let s = 0, i = 0; const F = []; for (let f = 0; f < n; f++) { const last = f === n - 1; if (R[i] === undefined) break; if (last) { const a = R.slice(i, i + 3); s += a.reduce((x, y) => x + y, 0); F.push(s); break; } if (R[i] === 10) { s += 10 + (R[i + 1] || 0) + (R[i + 2] || 0); i++; } else { const p = (R[i] || 0) + (R[i + 1] || 0); s += p + (p === 10 ? R[i + 2] || 0 : 0); i += 2; } F.push(s); } return { total: s, frames: F };
}
export class Quilles {
  constructor(R, o) { const r = (this.r = R.r); this.R = R; this.L = r.track.arena.lane; this.names = o.names?.length ? o.names : ['Moi']; this.rolls = this.names.map(() => []); this.who = 0; this.frame = 0; this.n = o.carreaux || 5; this.P = r.player; this.P.home = { x: this.P.x, y: this.P.y, a: this.P.a }; this.fresh(); this.st = 'elan'; this.t = 0; }
  fresh() { const r = this.r, L = this.L; r.things.length = 0; this.ball = thing('boule', L.ball, 0, { live: true, free: 1 }); r.things.push(this.ball); this.pins = []; for (let k = 0; k < 4; k++) for (let j = 0; j <= k; j++) { const q = thing('quille', L.pins + k * 2.9, (j - k / 2) * 3.35); this.pins.push(q); r.things.push(q); } this.first = true; }
  // remet la boule ; les quilles couchées sont retirées avant le second lancer
  again() { const b = this.ball; Object.assign(b, { x: this.L.ball, y: 0, px: this.L.ball, py: 0, vx: 0, vy: 0, z: 0, gone: false, live: true, rigole: 0 }); for (const q of this.pins) { if (q.down) q.gone = true; else { q.x = q.px = q.x0; q.y = q.py = q.y0; q.vx = q.vy = 0; } } }
  up() { return this.pins.filter((q) => !q.down).length; }
  step(dt) {
    const { r, P, L, ball: b } = this; this.t += dt; if (this.R.done) return; const nose = P.x + Math.cos(P.a) * P.len * 0.5;
    if (nose > L.foul) { P.ctl.gas = 0; P.ctl.brake = 1; P.ctl.turbo = false; P.vx *= Math.exp(-3.4 * dt); P.vy *= Math.exp(-3.4 * dt); if (P.x > L.foul + 9 && P.vx > 0) P.vx = 0; }
    if (this.st === 'elan') { if (b.x > L.foul) { this.st = 'roule'; this.t = 0; this.v = Math.hypot(b.vx, b.vy); r.emit('lancer', { v: this.v }); } else if (nose > L.foul + 1.5 || this.t > 40 || (b.x > L.ball + 2 && Math.hypot(b.vx, b.vy) < 0.6 && Math.hypot(P.x - b.x, P.y - b.y) > 12)) { this.fault = true; this.count(); } return; }
    if (this.st === 'roule') { if (!b.rigole && b.x < L.pins - 1 && Math.abs(b.y) > L.gut - 0.15) { b.rigole = Math.sign(b.y); this.r.emit('rigole', { x: b.x, y: b.y }); } if (b.rigole) { b.y += (b.rigole * (L.gut + 1.45) - b.y) * Math.min(1, 9 * dt); b.vy = 0; b.vx = Math.max(b.vx, 9); } const calm = this.t > 1.5 && this.pins.every((q) => Math.hypot(q.vx, q.vy) < 0.8), past = b.x > L.pins + 14 || Math.hypot(b.vx, b.vy) < 0.7; if ((calm && past) || this.t > 7) this.count(); return; }
    if (this.st === 'compte' && this.t > 2.1) this.nextThrow();
  }
  count() { const d = this.fault ? 0 : this.up0(); this.st = 'compte'; this.t = 0; const R = this.rolls[this.who], prev = this.first ? 0 : R[R.length - 1] || 0; R.push(d); this.last = { d, strike: this.first && d === 10, spare: !this.first && d + prev === 10 && d > 0, fault: this.fault }; this.r.emit('quilles', { ...this.last, name: this.names[this.who] }); this.fault = false; }
  up0() { return this.pins.filter((q) => q.down && !q.gone).length; }
  nextThrow() {
    const last = this.frame === this.n - 1, R = this.rolls[this.who], P = this.P; sendTo(P, P.home.x, P.home.y, P.home.a); this.st = 'elan'; this.t = 0; let over;
    if (last) { const s = this.start ?? 0, F = R.slice(s), all = this.up() === 0; if (F.length === 1 || (F.length === 2 && (F[0] === 10 || F[0] + F[1] === 10))) { over = false; if (all) this.fresh(); else { this.again(); this.first = false; } if (all) this.first = true; } else over = true; }
    else if (this.first && !this.last.strike) { this.first = false; this.again(); over = false; } else over = true;
    if (!over) { this.r.emit('atoi', { name: this.names[this.who] }); return; } this.starts ||= this.names.map(() => 0); this.who++; if (this.who >= this.names.length) { this.who = 0; this.frame++; } if (this.frame >= this.n) { const T = this.table(); this.R.end(true, this.names.length > 1 ? `${T[0].name} gagne !` : `${T[0].total} points`, this.names.length > 1 ? `${T[0].total} points` : `sur ${this.n * 30} possibles`); return; } if (this.frame === this.n - 1) this.start = this.rolls[this.who].length; this.fresh(); this.r.emit('atoi', { name: this.names[this.who] });
  }
  table() { return this.names.map((name, i) => ({ name, i, ...pinScore(this.rolls[i], this.n) })).sort((a, b) => b.total - a.total); }
  hud() { const m = this.names.length > 1; return { t: `${pinScore(this.rolls[this.who], this.n).total} pts`, sub: `${m ? this.names[this.who] + ', c' : 'C'}arreau ${Math.min(this.frame + 1, this.n)}/${this.n}, ${this.first ? '1er' : '2e'} lancer` }; }
}

// --- parcours d'adresse --------------------------------------------------------
export const PEN = 2;
export class Adresse {
  constructor(R, o) {
    const r = (this.r = R.r), P = (this.P = r.player); this.R = R; this.e = fitExo(o.exo, P.car); this.k = 0; this.pen = 0; this.hold = 0; const [x, y, a] = this.e.start; sendTo(P, x, y, a); P.home = { x, y, a }; this.gates = this.e.gates; for (const [cx, cy] of this.e.cones) r.things.push(thing('cone', cx, cy));
    for (const g of this.gates) if (!g.stop) for (const s of [-1, 1]) { const cx = g.x - Math.sin(g.a) * s * g.w * 0.5, cy = g.y + Math.cos(g.a) * s * g.w * 0.5; if (!r.things.some((q) => Math.hypot(q.x - cx, q.y - cy) < 1.2)) r.things.push(thing('cone', cx, cy)); }
    if (this.e.ball) { this.ball = thing('ballon', this.e.ball[0], this.e.ball[1], { live: true, lift: 0.04 }); r.things.push(this.ball); } this.marks(); this.tr = []; }
  marks() { const r = this.r; r.marks = r.marks.filter((m) => !m.exo); const g = this.gates[this.k], n = this.gates[this.k + 1]; if (g) r.marks.push({ ...g, kind: g.stop ? 'place' : 'porte', exo: true, on: true }); if (n) r.marks.push({ ...n, kind: n.stop ? 'place' : 'porte', exo: true, next: true }); if (this.e.goalBox) { const [x, y, w] = this.e.goalBox; r.marks.push({ kind: 'place', x, y, a: 0, w: w * 2, l: 12, exo: true, on: true }); } }
  fell(q) { if (q.kind !== 'cone' || this.R.done) return; this.pen++; this.r.emit('penalite', { x: q.x, y: q.y, n: this.pen }); }
  get total() { return this.time ?? this.r.time + this.pen * PEN; }
  step(dt) {
    const { r, P } = this; if (this.R.done) return; if (this.ball) { const [x, y, w] = this.e.goalBox, b = this.ball; if (Math.abs(b.x - x) < 6 * this.e.k && Math.abs(b.y - y) < w) this.win(); return; }
    const g = this.gates[this.k]; if (!g) return; const ca = Math.cos(g.a), sa = Math.sin(g.a), u = (x, y) => (x - g.x) * ca + (y - g.y) * sa, v = (x, y) => -(x - g.x) * sa + (y - g.y) * ca;
    if (g.stop) { const e = Math.abs(wrapAngle(P.a - g.a)), ok = Math.abs(u(P.x, P.y)) < (g.l - P.len) / 2 + 0.9 && Math.abs(v(P.x, P.y)) < (g.w - P.wid) / 2 + 0.75 && (g.any ? g.w > 8 || Math.abs(Math.sin(e)) < 0.3 : e < 0.34 || e > 2.8), still = Math.hypot(P.vx, P.vy) < 1.1; this.hold = ok && still ? this.hold + dt : 0; if (this.hold > 0.55) this.pass(); return; }
    const a = u(P.px, P.py), b = u(P.x, P.y); if (a * b <= 0 && a !== b) { const f = a / (a - b), w = lerp(v(P.px, P.py), v(P.x, P.y), f); if (Math.abs(w) < g.w * 0.5 + 0.4) this.pass(); }
  }
  pass() { this.k++; this.hold = 0; this.r.emit('porte', { k: this.k, n: this.gates.length }); if (this.k >= this.gates.length) this.win(); else this.marks(); }
  win() { this.time = this.total; this.R.end(true, '', ''); }
  hud() { return { t: this.ball ? 'Le ballon dans la zone' : `Porte ${Math.min(this.k + 1, this.gates.length)}/${this.gates.length}`, sub: this.pen ? `${this.pen} cône${this.pen > 1 ? 's' : ''}, +${this.pen * PEN} s` : 'Sans faute' }; }
  // pilote de contrôle : va d'une porte à l'autre, sert aux tests et à la démonstration
  static auto(R) {
    const g = R.game; let ph = -1, back = 0, st = 0, wt = 0; return (r, c, dt) => {
      const q = g.gates[g.k], n = g.gates[g.k + 1], G = c.ctl; if (g.ball) { const b = g.ball, [x, y] = g.e.goalBox, l = Math.hypot(x - b.x, y - b.y) || 1, ux = (x - b.x) / l, uy = (y - b.y) / l; steerTo(r, c, dt, b.x - ux * 1.5, b.y - uy * 1.5 + clamp((b.y - y) * 0.5, -1, 1), 11, { rec: 99 }); return; }
      if (!q) { G.gas = 0; G.brake = 1; return; } if (back > 0) { back -= dt; G.gas = 0; G.brake = 1; G.steer = 0; G.turbo = false; return; } const d = Math.hypot(q.x - c.x, q.y - c.y);
      if (q.stop) { // se présenter dans l'axe, entrer, s'arrêter ; sinon on recommence
        const k = g.e.k, ca = Math.cos(q.a), sa = Math.sin(q.a), u = (c.x - q.x) * ca + (c.y - q.y) * sa, v = -(c.x - q.x) * sa + (c.y - q.y) * ca, wide = q.any && q.w > 8, ok = Math.abs(v) < 1.3 * k && Math.abs(wrapAngle(q.a - c.a)) < 0.4; if (ph !== g.k) { ph = g.k; st = wide || (u < -8 && ok) ? 2 : 0; }
        if (st === 0) { const ax = q.x - ca * 17 * k, ay = q.y - sa * 17 * k; if (Math.hypot(ax - c.x, ay - c.y) < 3.5) st = 1; steerTo(r, c, dt, ax, ay, 10, { slow: 6, rec: 99 }); return; }
        if (st === 1) { if (ok) st = 2; else if (u > -5.5 * k) { st = 0; back = 1; } steerTo(r, c, dt, q.x + ca * (u + 6 * k), q.y + sa * (u + 6 * k), 7, { slow: 5, rec: 99 }); return; }
        const left = wide ? d : -u; if (left < 0.3 || g.hold > 0) { G.gas = 0; G.steer = 0; G.turbo = false; G.brake = c.vf > 0.4 ? 1 : 0; if (g.hold <= 0 && Math.abs(c.vf) < 0.5 && (wt += dt) > 0.8) { wt = 0; st = 0; back = 1.6; } return; } wt = 0; steerTo(r, c, dt, wide ? q.x : q.x + ca * 4, wide ? q.y : q.y + sa * 4, Math.min(15, Math.sqrt(26 * left) * 0.8 + 0.7), { slow: 6, rec: 99 }); return; }
      if (g.gates[g.k - 1]?.stop && ph === g.k - 1) { ph = -1; const p = g.gates[g.k - 1]; if (!p.any || p.w < 6) { back = 1.5 * Math.sqrt(g.e.k); return; } }
      const nx = n ? n.x : q.x + Math.cos(q.a) * 10, ny = n ? n.y : q.y + Math.sin(q.a) * 10, e = Math.abs(wrapAngle(Math.atan2(ny - q.y, nx - q.x) - Math.atan2(q.y - c.y, q.x - c.x))), vt = Math.sqrt((9 + 15 * Math.exp(-e * 1.6)) ** 2 + d * 14); steerTo(r, c, dt, q.x, q.y, vt, { slow: 8, rec: 99 }); }; }
}
// or, argent, bronze
export const exoMedals = (par) => [par * 1.2, par * 1.5, par * 2];
// temps de référence : longueur du chemin, reprises du véhicule, arrêts
export function exoPar(exo, st, car) { const e = fitExo(exo, car), P = [[e.start[0], e.start[1]], ...(e.ball ? [e.ball, e.goalBox] : e.gates.map((g) => [g.x, g.y]))]; let t = 1.2 + (exo.extra || 0), v = 0; const g = Math.min(st.grip, 60) * 0.55, a = st.acc * 0.8; for (let i = 1; i < P.length; i++) { const d = Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]), q = P[i + 1], turn = q ? Math.abs(wrapAngle(Math.atan2(q[1] - P[i][1], q[0] - P[i][0]) - Math.atan2(P[i][1] - P[i - 1][1], P[i][0] - P[i - 1][0]))) : 0, stop = !e.ball && e.gates[i - 1]?.stop, seg = q ? Math.min(d, Math.hypot(q[0] - P[i][0], q[1] - P[i][1])) : 40, out = stop ? 0 : Math.min(st.vmax * (e.ball ? 0.42 : 0.9), Math.sqrt((g * seg * 0.3) / Math.max(0.12, turn))); let s = 0; const top = st.vmax * (e.ball ? 0.42 : 0.95); while (s < d) { const lim = Math.min(top, Math.sqrt(out * out + 2 * 34 * (d - s))); v = Math.max(1.5, Math.min(lim, v + a * 0.02)); s += v * 0.02; t += 0.02; } if (stop) { v = 0; t += 0.8 + (e.gates[i - 1].any ? 0 : 1.6); } } return t * ({ freinage: 0.72, cargaison: 0.62 }[exo.id] || 1); }
