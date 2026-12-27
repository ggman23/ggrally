// Poursuite : voitures de police, trafic, fuyards. Fonctionne sur les circuits, dans
// les deux sens, et dans les quartiers, où un champ de distances guide les patrouilles.
import { clamp, wrapAngle } from './util.js';
import { thing } from './things.js';
import { ailleurs } from './ouvrages.js';

export const LEVELS = ['', 'Patrouille', 'Renforts', 'Barrages', 'Herses et blindés', 'Hélicoptère'];
const wrapS = (d, L) => (d > L / 2 ? d - L : d < -L / 2 ? d + L : d);

// --- quartiers : distances de rue en rue, depuis un point --------------------
const CS = 4;
export class Streets {
  constructor(T) { this.T = T; const A = T.arena; this.x0 = -A.w; this.y0 = -A.h; this.w = Math.ceil((2 * A.w) / CS) + 1; this.h = Math.ceil((2 * A.h) / CS) + 1; const n = this.w * this.h; this.open = new Uint8Array(n); this.cells = []; for (let j = 0; j < this.h; j++) for (let i = 0; i < this.w; i++) if (T.wallAt(this.x0 + i * CS, this.y0 + j * CS) < -2.3) { this.open[j * this.w + i] = 1; this.cells.push(j * this.w + i); } this.q = new Int32Array(n); }
  cell(x, y) { const i = clamp(Math.round((x - this.x0) / CS), 0, this.w - 1), j = clamp(Math.round((y - this.y0) / CS), 0, this.h - 1), c = j * this.w + i; if (this.open[c]) return c; let b = c, bd = 1e9; for (let v = -4; v <= 4; v++) for (let u = -4; u <= 4; u++) { const a = i + u, d = j + v; if (a < 0 || d < 0 || a >= this.w || d >= this.h || !this.open[d * this.w + a]) continue; const q = u * u + v * v; if (q < bd) { bd = q; b = d * this.w + a; } } return b; }
  xy(c) { return [this.x0 + (c % this.w) * CS, this.y0 + ((c / this.w) | 0) * CS]; }
  field(x, y, out = new Float32Array(this.open.length)) { // propagation à huit voisins, par file simple
    const { w, h, open, q } = this; out.fill(1e9); const s = this.cell(x, y); let a = 0, b = 0; out[s] = 0; q[b++] = s; const N = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, 1.42], [1, -1, 1.42], [-1, 1, 1.42], [-1, -1, 1.42]]; const inq = (this.inq ||= new Uint8Array(open.length)); inq.fill(0);
    while (a !== b) { const c = q[a++]; if (a === q.length) a = 0; inq[c] = 0; const i = c % w, j = (c / w) | 0, d = out[c]; for (const [u, v, k] of N) { const x2 = i + u, y2 = j + v; if (x2 < 0 || y2 < 0 || x2 >= w || y2 >= h) continue; const e = y2 * w + x2; if (!open[e] || out[e] <= d + k * CS + 1e-3) continue; if (u && v && !(open[j * w + x2] && open[y2 * w + i])) continue; out[e] = d + k * CS; if (!inq[e]) { inq[e] = 1; q[b++] = e; if (b === q.length) b = 0; } } } return out;
  }
  // prochain point à viser en descendant le champ
  next(f, x, y, steps = 4) { let c = this.cell(x, y); const { w, h } = this; for (let s = 0; s < steps; s++) { let b = c, bv = f[c]; const i = c % w, j = (c / w) | 0; for (let v = -1; v <= 1; v++) for (let u = -1; u <= 1; u++) { const a = i + u, d = j + v; if (a < 0 || d < 0 || a >= w || d >= h) continue; const e = d * w + a; if (f[e] < bv) { bv = f[e]; b = e; } } if (b === c) break; c = b; } return this.xy(c); }
}
export function clear(T, ax, ay, bx, by, m = -0.8) { const d = Math.hypot(bx - ax, by - ay), n = Math.ceil(d / 2.6); for (let i = 1; i < n; i++) { const f = i / n; if (T.wallAt(ax + (bx - ax) * f, ay + (by - ay) * f) > m) return false; } return true; }
// vitesses tenables dans le sens inverse de la piste
export function backProfile(T, p) { const n = T.n, v = p.slice(), br = 26; for (let i = 0; i < n; i++) { let m = 1e9; for (let q = -3; q <= 3; q++) m = Math.min(m, p[(i + q + n) % n]); v[i] = Math.min(60, m * 1.15); } for (let k = 0; k < 2; k++) for (let i = 0; i < n; i++) { const j = (i + n - 1) % n; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * br * T.ds)); } return v; }

// conduite vers un point, avec allure visée et dégagement ; commune à la police, au trafic et aux fuyards
export function steerTo(race, c, dt, gx, gy, vt, { turbo = false, tol = 0.5, slow = 13, rec = 3 } = {}) {
  const A = c.ai, ctl = c.ctl, T = race.track, vf = c.vf; let want = Math.atan2(gy - c.y, gx - c.x); const dist = Math.hypot(gx - c.x, gy - c.y);
  if (T.arena) { const r = Math.min(dist, 5 + Math.abs(vf) * 0.34), hit = (a) => T.wallAt(c.x + Math.cos(a) * r, c.y + Math.sin(a) * r) > -1.3; if (hit(want)) for (const q of [0.4, -0.4, 0.85, -0.85, 1.4, -1.4]) if (!hit(want + q)) { want += q; break; } }
  const err = wrapAngle(want - c.a); if (Math.abs(err) > tol) vt = Math.min(vt, slow);
  if (A.rev > 0) { A.rev -= dt; ctl.gas = 0; ctl.brake = 1; ctl.turbo = false; ctl.steer = clamp(-err * 2, -1, 1); return err; }
  ctl.steer = clamp(err * 3.2, -1, 1); ctl.brake = vf > vt + 1.5 ? clamp((vf - vt) / 5, 0.3, 1) : 0; ctl.gas = vf < vt ? 1 : 0; ctl.turbo = turbo && Math.abs(err) < 0.2 && c.nitro > 20 && vf < vt;
  if (Math.abs(vf) < 2 && vt > 4 && race.time > 1) A.stuck += dt; else A.stuck = Math.max(0, A.stuck - dt * 2); if (A.stuck > 0.7) { A.rev = 0.7 + race.R() * 0.5; A.stuck = -0.3; A.jam = (A.jam || 0) + 1; } if (Math.abs(vf) > 8) A.jam = 0; if (A.jam > rec) { A.jam = 0; race.reset(c); } return err;
}

const place = (c, x, y, a, v = 0) => { c.x = c.px = x; c.y = c.py = y; c.a = c.pa = a; c.vx = Math.cos(a) * v; c.vy = Math.sin(a) * v; c.vf = v; c.vl = c.w = c.spin = 0; c.z = c.pz = c.vz = 0; c.air = false; };
export const wake = (r, c, x, y, a, v, i) => { const T = r.track; place(c, x, y, a, v); c.i = i ?? T.nearestIdx(x, y); if (T.el) c.el = T.elAt(c.i, x, y); c.base = c.i * T.ds; c.prog = c.base; c.out = false; c.dead = false; c.hp = c.hpMax; c.elim = null; c.lost = 0; c.flat = c.oil = 0; c.nitro = 70; Object.assign(c.ai, { stuck: 0, rev: 0, jam: 0, wp: -1e9, wt: 0 }); c.ctl.brake = c.ctl.gas = c.ctl.steer = 0; c.ctl.fire = c.ctl.turbo = c.ctl.mine = false; r.emit('arrive', { car: c }); };
const gone = (r, c) => { c.out = true; c.vx = c.vy = 0; };
// écart à l'axe ramené dans ce qui reste de libre sur la piste
const voie = (r, j, o, m) => { const h = r.track.hw[j] - m; return clamp(o, r.lo ? Math.max(-h, Math.min(h, r.lo[j])) : -h, r.hi ? Math.min(h, Math.max(-h, r.hi[j])) : h); };
export const bas = (r, s, off, dir) => { const p = r.track.at(s, off); if (dir < 0) p.a = wrapAngle(p.a + Math.PI); return p; };
// aucune voiture à moins de d mètres
const vacant = (r, x, y, d = 7) => !r.cars.some((o) => !o.out && Math.hypot(o.x - x, o.y - y) < d);

export class Police {
  // o : { lvl, max, monte (secondes par niveau), prey, armed, cops }
  constructor(r, o) {
    this.r = r; this.lvl = clamp(o.lvl || 1, 1, 5); this.max = o.max ?? 5; this.monte = o.monte ?? 40; this.t = 0; this.cops = r.cars.filter((c) => c.npc === 'police'); this.prey = o.prey || r.player; this.armed = !!o.armed; this.next = 1.2; this.block = 14; this.arrest = 0; this.seen = true; this.unseen = 0; this.busted = 0; this.spikes = []; this.keep = o.keep !== false; this.nbMax = o.nb || 9;
    for (const c of this.cops) { c.out = true; c.brain = (race, k, dt) => this.drive(k, dt); c.role = 'chasse'; } if (r.track.arena) { this.st = r.streets ||= new Streets(r.track); this.f = this.st.field(this.prey.x, this.prey.y); } else this.back = null; this.ft = 0;
  }
  get n() { return Math.min(this.cops.length, this.nbMax, [0, 1, 2, 3, 5, 6][this.lvl]); }
  // un tunnel ou un pont cache : dehors, on ne voit pas dedans ; dessous, on ne voit pas dessus
  voit(c, d) { const T = this.r.track, P = this.prey; return d < 16 && !this.r.separe(c, P) || (!!T.abri?.[c.i] === !!T.abri?.[P.i] && Math.abs((c.el || 0) - (P.el || 0)) < 3); }
  active() { return this.cops.filter((c) => !c.out && !c.dead); }
  step(dt) {
    const r = this.r, T = r.track, P = this.prey; this.t += dt; if (P.dead || P.finished) return; if (this.monte && this.lvl < this.max && this.t > this.monte) { this.t = 0; this.up(); }
    if (this.st && (this.ft -= dt) <= 0) { this.ft = 0.3; if (this.seen || !this.kn || (this.keep && this.unseen > 5)) this.kn = [P.x, P.y]; else if (this.cops.some((c) => !c.out && !c.dead && Math.hypot(c.x - this.kn[0], c.y - this.kn[1]) < 11)) { // plus personne ici : on fouille les rues voisines
      for (let k = 0; k < 20; k++) { const e = this.st.cells[Math.floor(r.R() * this.st.cells.length)]; if (this.f[e] > 30 && this.f[e] < 95) { this.kn = this.st.xy(e); break; } } } this.st.field(this.kn[0], this.kn[1], this.f); }
    // sens dans lequel roule la proie : c'est par là qu'on l'attend
    const fw = P.vx * T.tx[P.i] + P.vy * T.ty[P.i]; if (Math.abs(fw) > 3) this.dir = Math.sign(fw); this.dir ||= 1;
    this.next -= dt; let act = 0, see = this.lvl >= 5 && !T.abri?.[P.i]; for (const c of this.cops) { if (c.out) continue; if (c.dead) { if (r.time - c.deadT > 5) gone(r, c); continue; } act++; const d = Math.hypot(c.x - P.x, c.y - P.y); if (!see && d < 62 && (!T.ouv || this.voit(c, d)) && !r.smoked(P.x, P.y, P.el) && (T.arena ? clear(T, c.x, c.y, P.x, P.y) : true)) see = true; c.lost = d > (this.st ? 130 : 105) && c.role !== 'barrage' ? (c.lost || 0) + dt : 0; if (c.lost > (this.keep ? 2.5 : 9)) gone(r, c); if (c.role === 'barrage') { const s = this.ahead(c); if (s < -14 || (d < 26 && c.hitT)) c.role = 'chasse'; } }
    this.seen = see; if (see) this.saw = (this.saw || 0) + dt; this.unseen = see ? 0 : this.unseen + dt; if (act < this.n && this.next <= 0) { if (this.spawn()) this.next = this.keep ? 2.6 - this.lvl * 0.3 : 6; else this.next = 0.6; }
    if (this.lvl >= 3 && (this.block -= dt) <= 0) this.block = this.roadblock() ? 24 - this.lvl * 2.4 : 2;
    for (let i = this.spikes.length - 1; i >= 0; i--) { const q = this.spikes[i]; q.t -= dt; if (q.t <= 0) { this.spikes.splice(i, 1); r.marks.splice(r.marks.indexOf(q), 1); continue; } for (const c of r.cars) { if (c.out || c.air || c.flat > 0 || c.role === 'barrage' || ailleurs(c, q)) continue; const dx = c.x - q.x, dy = c.y - q.y, u = dx * Math.cos(q.a) + dy * Math.sin(q.a), v = -dx * Math.sin(q.a) + dy * Math.cos(q.a); if (Math.abs(u) < 1.6 && Math.abs(v) < q.w) { c.flat = 7; r.emit('crevaison', { car: c, x: c.x, y: c.y }); } } }
    if (this.lvl >= 5) { const h = (this.heli ||= { x: P.x - 60, y: P.y - 60, a: 0, vx: 0, vy: 0 }); r.heli = h; const tx = P.x + P.vx * 0.55, ty = P.y + P.vy * 0.55; h.vx += ((tx - h.x) * 1.5 - h.vx * 1.9) * dt; h.vy += ((ty - h.y) * 1.5 - h.vy * 1.9) * dt; h.px = h.x; h.py = h.y; h.x += h.vx * dt; h.y += h.vy * dt; if (Math.hypot(h.vx, h.vy) > 4) h.a += wrapAngle(Math.atan2(h.vy, h.vx) - h.a) * Math.min(1, 2.5 * dt); }
    // arrestation : presque à l'arrêt avec une patrouille collée
    let close = 0; for (const c of this.cops) if (!c.out && !c.dead && !ailleurs(c, P) && Math.hypot(c.x - P.x, c.y - P.y) < 3.6 + (c.len + P.len) * 0.4) close++; const v = Math.hypot(P.vx, P.vy); this.arrest = clamp(this.arrest + (close && v < 4.6 ? (0.24 + 0.13 * close) * [0.6, 0.75, 0.9, 1, 1.1][this.lvl - 1] * dt : -0.55 * dt), 0, 1);
    if (this.arrest >= 1) { this.busted = r.time; r.expel(P, 'arrete'); }
  }
  up() { this.lvl++; this.r.emit('niveau', { n: this.lvl }); this.block = Math.min(this.block, 8); }
  // abscisse relative à la proie, positive devant elle
  ahead(c) { const T = this.r.track, P = this.prey; if (this.st) { const dx = c.x - P.x, dy = c.y - P.y, v = Math.hypot(P.vx, P.vy) || 1; return (dx * P.vx + dy * P.vy) / v; } return wrapS((c.i - P.i) * T.ds, T.len) * this.dir; }
  spawn() {
    const r = this.r, T = r.track, P = this.prey, R = r.R, c = this.cops.find((q) => q.out && this.fit(q)) || this.cops.find((q) => q.out); if (!c) return false; c.role = 'chasse'; c.style = ['pousse', 'flanc', 'bloque'][Math.floor(R() * 3)];
    if (this.st) { for (let k = 0; k < 24; k++) { const cell = this.st.cells[Math.floor(R() * this.st.cells.length)], f = this.f[cell]; if (f < 62 || f > 125) continue; const [x, y] = this.st.xy(cell); if (Math.hypot(x - P.x, y - P.y) < 52 || clear(T, x, y, P.x, P.y) || !vacant(r, x, y)) continue; const [nx, ny] = this.st.next(this.f, x, y, 3); wake(r, c, x, y, Math.atan2(ny - y, nx - x), 14); return true; } return false; }
    if (T.len < 150) return false; const side = R() < 0.24 + this.lvl * 0.05 ? 1 : -1, d = side * (side > 0 ? 125 + R() * 30 : 62 + R() * 22), s = P.i * T.ds + d * this.dir, j = Math.floor((((s / T.ds) % T.n) + T.n) % T.n), dir = side > 0 ? -this.dir : this.dir, p = bas(r, s, (R() - 0.5) * T.hw[j], dir); if (Math.abs(d) > T.len * 0.45 || !vacant(r, p.x, p.y)) return false; wake(r, c, p.x, p.y, p.a, side > 0 ? 16 : Math.min(c.st.vmax * 0.9, Math.max(16, Math.hypot(P.vx, P.vy) + 5)), p.i); return true;
  }
  fit(c) { return this.lvl >= 4 || !c.heavy; }
  // barrage : deux voitures en travers, un passage, et des herses au niveau quatre
  roadblock() {
    const r = this.r, T = r.track, P = this.prey, R = r.R, free = this.cops.filter((c) => c.out); if (free.length < 1 || Math.hypot(P.vx, P.vy) < 9) return false; let x, y, a, hw, ix;
    if (this.st) { const v = Math.hypot(P.vx, P.vy), ux = P.vx / v, uy = P.vy / v; let ok = false; for (let d = 88; d > 54; d -= 6) { x = P.x + ux * d; y = P.y + uy * d; if (T.wallAt(x, y) < -3 && clear(T, P.x, P.y, x, y, -1.5)) { ok = true; break; } } if (!ok) return false; a = Math.atan2(uy, ux); let g = 0, l = 0; while (g < 12 && T.wallAt(x - uy * g, y + ux * g) < -1) g += 0.5; while (l < 12 && T.wallAt(x + uy * l, y - ux * l) < -1) l += 0.5; if (g >= 12 && l >= 12) return false; hw = Math.min(9, (g + l) / 2); const m = (g - l) / 2; x -= uy * m; y += ux * m; }
    else { const d = T.big ? 165 : 105, s = P.i * T.ds + d * this.dir; if (d > T.len * 0.4) return false; const p = bas(r, s, 0, this.dir); if (T.occupe?.(p.i)) return false; ix = p.i; x = p.x; y = p.y; a = p.a; hw = T.hw[p.i] + (T.big ? 0.5 : 1); }
    const nx = -Math.sin(a), ny = Math.cos(a), gap = R() < 0.34 ? 0 : R() < 0.5 ? 1 : -1, n = Math.min(free.length, hw > 7 ? 2 : 1), spots = n === 2 ? (gap === 0 ? [-hw * 0.72, hw * 0.72] : gap > 0 ? [-hw * 0.72, -hw * 0.08] : [hw * 0.08, hw * 0.72]) : [gap >= 0 ? -hw * 0.45 : hw * 0.45]; if (!vacant(r, x, y, 12)) return false;
    spots.forEach((o, i) => { const c = free[i]; c.role = 'barrage'; c.hitT = 0; wake(r, c, x + nx * o, y + ny * o, wrapAngle(a + Math.PI / 2 + (i % 2 ? Math.PI : 0) + (R() - 0.5) * 0.4), 0, ix); });
    if (r.things.length < 60) for (let i = 0; i < 4; i++) { const o = (i - 1.5) * hw * 0.5; r.things.push(thing('cone', x - Math.cos(a) * 9 + nx * o, y - Math.sin(a) * 9 + ny * o, { tmp: 24, i: ix })); }
    if (this.lvl >= 4) { const free0 = gap === 0 ? 0 : gap * hw * 0.55, q = { kind: 'herse', x: x + Math.cos(a) * 7 + nx * free0, y: y + Math.sin(a) * 7 + ny * free0, a, w: Math.min(3.2, hw * 0.42), t: 26, i: ix, el: 0 }; this.spikes.push(q); r.marks.push(q); }
    r.emit('barrage', { x, y }); return true;
  }
  drive(c, dt) {
    const r = this.r, T = r.track, P = this.prey, ctl = c.ctl; ctl.fire = false; ctl.mine = false; if (c.role === 'barrage' || P.dead || P.finished) { ctl.gas = 0; ctl.brake = c.vf > 0.5 ? 1 : 0; ctl.steer = 0; ctl.turbo = false; return; }
    const dx = P.x - c.x, dy = P.y - c.y, d = Math.hypot(dx, dy), pv = Math.hypot(P.vx, P.vy), blind = r.smoked(P.x, P.y, P.el) && d > 9; let gx, gy, vt = c.st.vmax * 1.2, direct = d < 14 && !(T.ouv && Math.abs(wrapS((P.i - c.i) * T.ds, T.len)) > 40);
    if (this.st) { if (direct || (d < 70 && this.seen && clear(T, c.x, c.y, P.x, P.y))) direct = true; else { [gx, gy] = this.st.next(this.f, c.x, c.y, Math.abs(c.vf) > 18 ? 5 : 3); vt = 27; } }
    else { const di = wrapS((P.i - c.i) * T.ds, T.len) / T.ds; if (!direct && Math.abs(di) * T.ds > 15) { const s = Math.sign(di), k = Math.round((6 + Math.abs(c.vf) * 0.34) / T.ds), j = (c.i + s * k + T.n) % T.n, o = voie(r, j, r.line[j], 2); gx = T.px[j] - T.ty[j] * o; gy = T.py[j] + T.tx[j] * o; const prof = s > 0 ? c.ai.prof : (c.back ||= backProfile(T, c.ai.prof)); for (let q = 0; q <= 3; q++) vt = Math.min(vt, prof[(c.i + s * q + T.n) % T.n] * 1.04); } else direct = true; }
    if (blind) { const w = Math.sin(r.time * 2 + c.id) * 9; if (gx === undefined) { gx = c.x + Math.cos(c.a) * 12 - Math.sin(c.a) * w; gy = c.y + Math.sin(c.a) * 12 + Math.cos(c.a) * w; } vt = 14; }
    else if (direct) { // au contact : pousser, serrer de flanc ou se placer devant
      const lead = clamp(d / (Math.abs(c.vf) + 18), 0, 0.7), ux = pv > 3 ? P.vx / pv : Math.cos(P.a), uy = pv > 3 ? P.vy / pv : Math.sin(P.a), sd = c.id % 2 ? 1 : -1; let ox = 0, oy = 0; if (c.style === 'bloque' && this.lvl > 1 && pv > 8) { ox = ux * 9; oy = uy * 9; } else if (c.style === 'flanc' && d > 7) { ox = -uy * 3.2 * sd - ux * 1.2; oy = ux * 3.2 * sd - uy * 1.2; }
      gx = P.x + P.vx * lead + ox; gy = P.y + P.vy * lead + oy; vt = Math.min(vt, pv < 5 ? (d < 9 ? 5 : 17) : pv + 7 + Math.max(0, d - 12) * 0.5); if (!T.arena) { const dir = Math.sign(c.vx * T.tx[c.i] + c.vy * T.ty[c.i]) || 1, prof = dir > 0 ? c.ai.prof : (c.back ||= backProfile(T, c.ai.prof)); vt = Math.min(vt, prof[(c.i + dir * 2 + T.n) % T.n] * 1.16 + 2); }
    }
    steerTo(r, c, dt, gx, gy, vt, { turbo: d > 24 && !blind && this.lvl > 1 }); if (this.armed && this.lvl >= 4 && !c.heavy && r.targetFor(c, 34) === P && r.time % 2.4 < 0.7) ctl.fire = true;
  }
}

// --- trafic ------------------------------------------------------------------
export class Traffic {
  constructor(r, o = {}) { this.r = r; this.L = r.cars.filter((c) => c.npc === 'trafic'); this.city = !!r.track.arena?.loop; const T = r.track, n = this.L.length; this.L.forEach((c, k) => { c.dir = o.contre === 'oui' ? -1 : k % 5 < (o.contre === 'non' ? 5 : 3) ? 1 : -1; c.v0 = (T.big ? 17 : 11.5) + r.R() * 6; c.brain = (race, q, dt) => this.drive(q, dt); c.out = true; if (this.city) this.put(c, ((k + 0.5) / n) * T.len); else this.put(c, 70 + (k / n) * Math.min(T.len - 150, 420)); }); }
  put(c, s) { const r = this.r, T = r.track, j = Math.floor((((s / T.ds) % T.n) + T.n) % T.n); c.lane = (this.city ? 3.2 : T.hw[j] * 0.48); const p = bas(r, s, c.lane * c.dir, c.dir); if (!vacant(r, p.x, p.y, 9)) return false; wake(r, c, p.x, p.y, p.a, c.v0, p.i); return true; }
  step(dt) {
    const r = this.r, T = r.track, P = r.player || r.racers[0]; for (const c of this.L) { if (c.stun > 0) c.stun -= dt; if (this.city) { if (c.dead && r.time - c.deadT > 6 && Math.hypot(c.x - P.x, c.y - P.y) > 55) this.put(c, r.R() * T.len); continue; }
      const d = wrapS((c.i - P.i) * T.ds, T.len), far = Math.min(T.len * 0.45, 230); if (c.out || d < -75 || d > far + 40 || (c.dead && r.time - c.deadT > 7 && Math.abs(d) > 60)) { const back = P.vf < -3 || P.wrong > 2, s = P.i * T.ds + (back ? -1 : 1) * (Math.min(far - 20, 115) + r.R() * Math.max(10, far - 130)); this.put(c, s); } }
  }
  drive(c, dt) {
    const r = this.r, T = r.track, vf = Math.max(0, c.vf), k = Math.max(2, Math.round((4.5 + vf * 0.36) / T.ds)), j = (c.i + c.dir * k + T.n) % T.n, l = voie(r, j, Math.min(c.lane, T.hw[j] - 1.6) * c.dir, 1.6), gx = T.px[j] - T.ty[j] * l, gy = T.py[j] + T.tx[j] * l; let vt = Math.min(c.v0, c.ai.prof[j] * 0.8); if (c.stun > 0) vt = 0;
    for (const o of r.cars) { if (o === c || o.out || ailleurs(o, c)) continue; const dx = o.x - c.x, dy = o.y - c.y, u = dx * Math.cos(c.a) + dy * Math.sin(c.a); if (u < 2 || u > 6 + vf * 0.9 || Math.abs(-dx * Math.sin(c.a) + dy * Math.cos(c.a)) > 2.4) continue; const ov = o.vx * Math.cos(c.a) + o.vy * Math.sin(c.a); if (ov < vf) { vt = Math.min(vt, Math.max(0, ov + (u - 6.5) * 0.8)); if (o.isPlayer && ov < 4 && !(c.horn > r.time)) { c.horn = r.time + 3; r.emit('klaxon', { car: c, x: c.x, y: c.y }); } } }
    steerTo(r, c, dt, gx, gy, vt, { slow: 7, rec: 2 }); if (vt < 0.5) c.ai.stuck = 0;
  }
}

// --- fuyard, quand on tient le volant de la patrouille -------------------------
export class Runner {
  constructor(r, L, lvl = 1) { this.r = r; this.L = L; this.lvl = lvl; const T = r.track; if (T.arena) this.st = r.streets ||= new Streets(T); for (const c of L) { c.brain = (race, k, dt) => this.drive(k, dt); c.out = true; c.arrest = 0; } this.k = -1; this.next(); }
  get cur() { return this.L[this.k]; }
  next() { const r = this.r, T = r.track, P = r.player; if (++this.k >= this.L.length) return false; const c = this.cur; if (this.st) { const f = this.st.field(P.x, P.y); let b = null; for (let q = 0; q < 60 && !b; q++) { const e = this.st.cells[Math.floor(r.R() * this.st.cells.length)]; if (f[e] > 34 && f[e] < 70) { const [x, y] = this.st.xy(e); if (vacant(r, x, y)) b = [x, y]; } } b ||= this.st.xy(this.st.cells[0]); wake(r, c, b[0], b[1], Math.atan2(b[1] - P.y, b[0] - P.x), 12); this.goal(c); } else { const fw = P.vx * T.tx[P.i] + P.vy * T.ty[P.i], dir = fw < -3 ? -1 : 1, p = bas(r, P.i * T.ds + dir * 42, 0, dir); c.dir = dir; wake(r, c, p.x, p.y, p.a, Math.max(12, Math.hypot(P.vx, P.vy)), p.i); } c.i0 = r.time; r.emit('fuyard', { car: c, n: this.k + 1 }); return true; }
  goal(c) { const st = this.st, P = this.r.player, R = this.r.R, me = st.field(P.x, P.y), you = st.field(c.x, c.y); let b = null, bs = -1e9; for (let q = 0; q < 26; q++) { const e = st.cells[Math.floor(R() * st.cells.length)], s = me[e] * 1.1 - you[e] * 0.75 + R() * 14; if (you[e] > 32 && you[e] < 1e8 && s > bs) { bs = s; b = e; } } const [x, y] = st.xy(b ?? st.cells[0]); c.gx = x; c.gy = y; c.f = st.field(x, y); c.gt = this.r.time + 9; }
  drive(c, dt) {
    const r = this.r, T = r.track, P = r.player, d = Math.hypot(P.x - c.x, P.y - c.y), k = clamp(0.945 - d * 0.0014, 0.78, 0.92) + (this.lvl || 0) * 0.018, go = d < 13 && Math.sin(r.time * 0.8 + c.id) > 0.35; c.ctl.fire = c.ctl.mine = false;
    if (this.st) { if (Math.hypot(c.gx - c.x, c.gy - c.y) < 16 || r.time > c.gt) this.goal(c); const [x, y] = this.st.next(c.f, c.x, c.y, Math.abs(c.vf) > 16 ? 5 : 3); steerTo(r, c, dt, x, y, 29 * k, { turbo: go }); return; }
    const s = c.dir || 1, q0 = Math.max(3, Math.round((5.5 + Math.abs(c.vf) * 0.36) / T.ds)), j = (c.i + s * q0 + T.n) % T.n, w = Math.sin(r.time * 0.9 + c.id) * 2, o = voie(r, j, r.line[j] + w, 1.8), prof = s > 0 ? c.ai.prof : (c.back ||= backProfile(T, c.ai.prof)); let vt = 1e9; for (let q = 0; q <= 3; q++) vt = Math.min(vt, prof[(c.i + s * q + T.n) % T.n]); steerTo(r, c, dt, T.px[j] - T.ty[j] * o, T.py[j] + T.tx[j] * o, vt * k, { turbo: go });
  }
}
