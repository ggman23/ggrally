// Le grand parcours piégé : une course entre des choses qui cognent, un plancher qui s'en va, une barre qui balaie.
import { clamp, wrapAngle } from './util.js';
import { Jeu, poser, mmss } from './arcade.js';
import { steerTo } from './cops.js';

const NOMS = ['ruee', 'dalles', 'balai'], QUOTA = [8, 4, 1];
export { QUOTA };
// une surface dure touche la voiture : on la sort de là, et on lui donne une part de sa vitesse
export function heurte(c, nx, ny, pen, vx, vy, e = 0.5) { c.x += nx * pen; c.y += ny * pen; const v = (c.vx - vx) * nx + (c.vy - vy) * ny; if (v < 0) { c.vx -= nx * v * (1 + e); c.vy -= ny * v * (1 + e); c.spin += clamp((c.vx * ny - c.vy * nx) * 0.03, -2, 2); } return -v; }
// la voiture vue comme trois disques
const PTS = [0, 1, -1], disques = (c, f) => { const ca = Math.cos(c.a), sa = Math.sin(c.a); for (const o of PTS) if (f(c.x + ca * c.off * o, c.y + sa * c.off * o)) return true; return false; };

export class Piege extends Jeu {
  constructor(R, o) {
    super(R, o); const r = this.r, A = r.track.arena; this.k = NOMS.indexOf(A.piege); this.quota = QUOTA[this.k]; this.A = A; r.pickups = []; this.q = []; this.places = []; this.out = []; this.pieces = []; this.boules = []; this.bt = 1; for (const c of r.racers) { c.vide = 0; if (!c.isPlayer) { c.brain = (q, v, dt) => this.brain(v, dt); c.flair = clamp((c.skill - 0.86) * 5 + r.R.range(-0.3, 0.3) + 0.2 * (o.lvl ?? 1), 0, 1); } }
    this[`pose_${NOMS[this.k]}`](); if (this.k) this.cadre = { x0: -A.w - 2, x1: A.w + 2, y0: -A.h - 2, y1: A.h + 2, tilt: 0.5 }; this.cam = this.k ? 'camArene' : null;
  }
  get vivants() { return this.r.racers.filter((c) => !c.dead); }
  // --- première manche : les pièges, dans l'ordre où on les rencontre
  pose_ruee() {
    const r = this.r, R = r.R, H = this.A.h; this.fin = 137; this.trous = []; r.racers.forEach((c, k) => { poser(c, -143 + Math.floor(3 - (k >> 2)) * 6.4, -11.4 + (k % 4) * 7.6, 0); c.i = r.track.nearestIdx(c.x, c.y); c.cp = -128; });
    const portes = (x, n, bonnes) => { const w = (2 * H) / n, B = R.shuffle(Array.from({ length: n }, (_, i) => i)).slice(0, bonnes); for (let i = 0; i < n; i++) this.pieces.push({ k: 'porte', x, y: -H + w * (i + 0.5), w: 0.7, h: w / 2 - 0.35, carton: B.includes(i), on: true }); for (let i = 0; i <= n; i++) this.pieces.push({ k: 'pilier', x, y: clamp(-H + w * i, -H + 0.5, H - 0.5), r: 0.75, on: true }); };
    portes(-102, 4, 2); [[-76, 1.5, 0], [-66, 1.9, 2.1], [-56, 2.3, 4]].forEach(([x, w, p]) => this.pieces.push({ k: 'masse', x, y: 0, r: 2.7, w, p, amp: H - 3.4, on: true }));
    this.trous.push({ x: -28, w: 9, ponts: [[-10.5, 3.1], [1, 2.4], [11.5, 3.1]] }); for (const s of [-1, 1]) this.pieces.push({ k: 'barre', x: 3, y: s * 8.6, l: 7.6, r: 0.8, a: s * 0.6, w: s * 1.45, on: true });
    portes(92, 5, 2); for (const [k, s] of [[0, 1], [1, -1], [2, 1]]) this.pieces.push({ k: 'poussoir', x: 106 + k * 10, y: 0, w: 2.6, h: 7.5, s, p: k * 1.7, on: true });
  }
  portX(x) { return this.trous?.find((t) => Math.abs(x - t.x) < t.w); }
  dessus(x, y) { // y a-t-il du sol ici ?
    if (this.k === 0) { const t = this.portX(x); return !t || t.ponts.some(([py, d]) => Math.abs(y - py) < d); }
    if (this.k === 1) { const e = this.dalle(x, y); return e < 0 || this.D[e] !== 2; } return Math.hypot(x, y) < this.R0;
  }
  // --- deuxième manche : des dalles qui tombent peu après qu'on a roulé dessus
  pose_dalles() { const A = this.A, r = this.r, C = (this.C = 5.6); this.der = new Map(); this.nx = Math.ceil((2 * A.w) / C); this.ny = Math.ceil((2 * A.h) / C); this.D = new Uint8Array(this.nx * this.ny); this.T = new Float32Array(this.nx * this.ny).fill(-1); this.reste = this.D.length; const L = r.racers, n = L.length; L.forEach((c, k) => { const a = (k / n) * 6.283; poser(c, Math.cos(a) * 34, Math.sin(a) * 28, wrapAngle(a + 1.57)); }); this.dc = (e) => [-A.w + ((e % this.nx) + 0.5) * C, -A.h + (Math.floor(e / this.nx) + 0.5) * C]; }
  dalle(x, y) { const A = this.A, i = Math.floor((x + A.w) / this.C), j = Math.floor((y + A.h) / this.C); return i < 0 || j < 0 || i >= this.nx || j >= this.ny ? -1 : j * this.nx + i; }
  // --- troisième manche : la barre, son passage, et une plate-forme qui rétrécit
  pose_balai() { const L = this.r.racers, n = L.length; this.R0 = 41; this.bras = [{ a: 0, w: 0.5, g: 24, t: 0 }]; L.forEach((c, k) => { const a = 1.2 + (k / n) * 5; poser(c, Math.cos(a) * 24, Math.sin(a) * 24, wrapAngle(a + 1.57)); }); }

  tomber(c) { if (c.trou > 0 || c.dead || c.out) return; c.trou = 1.5; c.vz = 0; c.ctl.gas = c.ctl.steer = 0; this.r.emit('verse', { car: c, by: null, x: c.x, y: c.y, trou: true }); }
  sortir(c, dt) {
    const r = this.r; c.trou -= dt; const f = Math.exp(-2.2 * dt); c.vx *= f; c.vy *= f; c.vf *= f; c.x += c.vx * dt; c.y += c.vy * dt; c.vz -= 26 * dt; c.z += c.vz * dt; c.a += c.w * dt; c.boosting = false; c.slip = 0; if (c.trou > 0) return; c.trou = 0;
    if (this.k === 0) { const y = clamp(c.y, -12, 12); poser(c, c.cp, y, 0); c.vide = 0; c.pont = null; c.vise = 0; r.emit('reset', { car: c, x: c.x, y: c.y }); return; } this.eliminer(c);
  }
  eliminer(c) { const r = this.r; if (c.dead) return; r.expel(c, 'chute'); c.out = true; c.vx = c.vy = 0; this.out.unshift(c); }
  brain(c, dt) { c.ctl.fire = c.ctl.mine = false; this[`robot_${NOMS[this.k]}`](c, dt); }
  robot_ruee(c, dt) {
    const r = this.r, t = r.time, H = this.A.h; let gy = clamp(c.y, -H + 3, H - 3), gx = c.x + 13, v = c.st.vmax * (0.35 + 0.14 * c.flair + 0.045 * (this.o.lvl ?? 1)), av = 1e9; const near = this.pieces.filter((q) => q.on && q.x > c.x - 2 && q.x < c.x + 32);
    if (c.finished) { gx = c.x + 10; v = 6; }
    const P = near.filter((q) => q.k === 'porte'); if (P.length) { const x = P[0].x, L = P.filter((q) => q.x === x); if (c.choix?.x !== x) { const bon = L.filter((q) => q.carton || !q.on), ouv = this.pieces.filter((q) => q.k === 'porte' && q.x === x && !q.on); c.choix = { x, q: ouv.length && r.R() < 0.75 ? r.R.pick(ouv) : r.R() < 0.4 + 0.5 * c.flair ? r.R.pick(bon.length ? bon : L) : r.R.pick(L) }; } gy = c.choix.q.y; if (Math.abs(c.vf) < 3 && x - c.x < 5 && !c.choix.q.carton) c.choix = null; if (x - c.x < 20) v = Math.min(v, 19); gx = Math.max(gx, x + 2); av = x; }
    const tr = this.trous.find((q) => c.x < q.x + q.w + 2 && q.x - q.w - c.x < 26); if (tr && tr.x - tr.w < av) { let b = tr.ponts[0], bs = 1e9; for (const p of tr.ponts) { const s = Math.abs(p[0] - c.y) + (c.id * 7 + p[0] * 3) % 5 + r.racers.filter((o) => o !== c && Math.abs(o.x - tr.x) < tr.w && Math.abs(o.y - p[0]) < 3).length * 3; if (s < bs) { bs = s; b = p; } } const bord = tr.x - tr.w; if (c.x < bord - 4 && !(c.pont && c.x > bord - 16)) { if (c.pont !== b) c.vise = r.R.range(-1, 1) * (1 - c.flair) * 4.2; c.pont = b; } const p = c.pont || b, but = p[0] + (c.vise || 0), e = Math.abs(c.y - but), loin = bord - c.x; gy = but; v = Math.min(v, 15 + 6 * c.flair); if (loin > 1 && e > 1.4) { gx = Math.max(c.x + 1.5, Math.min(bord - 5, c.x + Math.max(3, e * 1.3))); v = Math.min(v, loin < 9 ? 8 : 13); } else gx = c.x + 9; }
    const M = !tr && near.find((q) => q.k === 'masse' && q.x - c.x > 0); if (M) { const d = (M.x - c.x) / Math.max(8, c.vf), my = M.amp * Math.sin((t + d) * M.w + M.p); gy = c.flair > 0.25 || r.R() < 0.3 ? (my > 0 ? -H * 0.55 : H * 0.55) : gy; }
    const B = tr ? [] : near.filter((q) => q.k === 'barre'); if (B.length) { gy = clamp(c.y > 0 ? 0.4 : -0.4, -2, 2); if (c.flair > 0.4 && B[0].x - c.x > 9 && Math.abs(Math.sin(B[0].a)) > 0.8) v = 9; }
    for (const b of this.boules) if (b.x > c.x && b.x - c.x < 30 && Math.abs(b.y - gy) < 4.2 && c.flair > 0.15) { gy = b.y > c.y ? b.y - 6 : b.y + 6; if (Math.abs(gy) > H - 3) gy = b.y > c.y ? b.y + 6 : b.y - 6; }
    const S = near.find((q) => q.k === 'poussoir' && q.x - c.x > -3); if (S) { gy = clamp(S.y + (S.y > 0 ? -1 : 1) * (S.h + 4.4), -H + 3, H - 3); }
    steerTo(r, c, dt, gx, gy, v, { slow: 9, tol: 0.7, turbo: c.flair > 0.6 && !near.length }); if (c.finished) c.ctl.gas = 0;
  }
  robot_dalles(c, dt) { // il cherche, dans l'éventail devant lui, la direction où il reste le plus de sol
    const r = this.r, A = c.ai; A.dt = (A.dt || 0) - dt; if (A.dt <= 0) { A.dt = 0.1 + 0.16 * (1 - c.flair); let b = -1e9, ba = c.a; for (let k = -6; k <= 6; k++) { const a = c.a + k * 0.26; let s = -Math.abs(k) * 0.2 + r.R() * (1.3 - c.flair), x = c.x, y = c.y, h = c.a; for (let d = 2.5; d < 34; d += 2.5) { h += clamp(a - h, -0.3, 0.3); x += Math.cos(h) * 2.5; y += Math.sin(h) * 2.5; const e = this.dalle(x, y), bord = Math.abs(x) > this.A.w - 3 || Math.abs(y) > this.A.h - 3; if (e < 0 || bord) { s -= d < 14 ? 5 : 1.4; break; } if (this.D[e] === 2) s -= d < 12 ? 6 : 2.4; else if (this.D[e] === 1) s -= 0.9; else s += this.D[e] ? 0.2 : 0.55; } if (s > b) { b = s; ba = a; } } A.cap = ba; } steerTo(r, c, dt, c.x + Math.cos(A.cap) * 14, c.y + Math.sin(A.cap) * 14, 17 + 4 * c.flair, { slow: 12, tol: 0.9 });
  }
  robot_balai(c, dt) { // tourner avec la barre, à la hauteur du passage, et ne pas se faire rattraper
    const r = this.r, th = Math.atan2(c.y, c.x), R = Math.hypot(c.x, c.y); let b = this.bras[0], bd = 9; for (const q of this.bras) { const d = ((q.w > 0 ? th - q.a : q.a - th) % 6.283 + 6.283) % 6.283 / Math.abs(q.w); if (d < bd) { bd = d; b = q; } } const s = Math.sign(b.w), cible = clamp(b.g + (c.flair < 0.35 ? Math.sin(r.time + c.id) * 5 : 0), 7, this.R0 - 5), a = th + s * (bd < 2.4 ? 0.34 : 0.28), rr = R + clamp(cible - R, -6, 6); let v = Math.abs(b.w) * cible * (bd < 1 ? 0.7 : 0.95) + 3; if (R > this.R0 - 4) v = Math.min(v, 14); steerTo(r, c, dt, Math.cos(a) * rr, Math.sin(a) * rr, clamp(v, 7, 24), { slow: 9, tol: 1 });
  }

  step(dt) {
    const r = this.r; this.t += dt; this[`pas_${NOMS[this.k]}`](dt); if (this.R.done) return;
    for (const c of r.racers) { if (c.out || c.dead || c.trou > 0 || c.air || c.finished) continue; if (this.dessus(c.x, c.y)) c.vide = 0; else if ((c.vide += dt) > 0.13) this.tomber(c); }
    const V = this.vivants; if (this.k === 0) { if (this.places.length >= this.quota || this.t > 100) { for (const c of V.filter((q) => !q.arrive).sort((a, b) => b.x - a.x)) if (this.places.length < this.quota) { this.places.push(c); c.arrive = this.t; } this.clore(this.places.slice(), V.filter((c) => !c.arrive).sort((a, b) => b.x - a.x)); } }
    else if (V.length <= this.quota || this.P.dead) { while (V.length > this.quota) V.pop(); this.clore(V.length ? V : this.out.splice(0, 1), this.out); }
  }
  clore(pris, reste) { const moi = pris.includes(this.P); this.pris = pris.map((c) => c.did); if (this.P.dead) { /* sorti plus tôt : les autres continuent sans lui */ this.rang = Math.max(QUOTA[this.k] + 1, this.r.racers.length - this.out.indexOf(this.P)); if (this.k) this.rang = this.r.racers.filter((c) => !c.dead).length + 1; } else this.rang = moi ? pris.indexOf(this.P) + 1 : pris.length + 1 + reste.indexOf(this.P); const f = this.k === 2; this.R.end(moi, moi ? (f ? 'Le dernier debout !' : 'Qualifié !') : 'Éliminé', moi && !f ? `${this.quota} voitures passent en manche ${this.k + 2}` : `${this.rang}e sur ${this.r.racers.length}`); }

  pas_ruee(dt) {
    const r = this.r, H = this.A.h, t = r.time; for (const q of this.pieces) { if (q.k === 'masse') { const y = q.amp * Math.sin(t * q.w + q.p); q.vy = (y - q.y) / dt; q.y = y; } else if (q.k === 'barre') q.a += q.w * dt; else if (q.k === 'poussoir') { const y = q.s * (H - 7.5) * Math.sin(t * 1.15 + q.p); q.vy = (y - q.y) / dt; q.y = y; } }
    this.bt -= dt; if (this.bt <= 0) { this.bt = 0.95 + r.R() * 0.5; this.boules.push({ x: 84, y: r.R.range(-H + 3, H - 3), r: 2, v: -15 - r.R() * 5, a: 0 }); } for (let i = this.boules.length - 1; i >= 0; i--) { const b = this.boules[i]; b.px = b.x; b.x += b.v * dt; b.a -= (b.v * dt) / b.r; if (b.x < 17) this.boules.splice(i, 1); }
    for (const c of r.racers) {
      if (c.out || c.trou > 0) continue; if (!c.arrive && c.x > this.fin) { c.arrive = this.t; this.places.push(c); c.score = 100 - this.places.length; if (c === this.P) r.emit('sport', { t: `${this.places.length}${this.places.length > 1 ? 'e' : 're'} place`, k: 'gold', d: 1600 }); c.partir = 1.1; } if (c.arrive) { c.ctl.gas = 0.4; if ((c.partir -= dt) <= 0 && c !== this.P) c.out = true; }
      for (const x of [-48, 14, 88]) if (c.x > x && c.cp < x) c.cp = x; let v = 0, dur = false;
      for (const q of this.pieces) { if (!q.on || Math.abs(q.x - c.x) > 12) continue; disques(c, (x, y) => {
        if (q.k === 'masse' || q.k === 'pilier') { const dx = x - q.x, dy = y - q.y, d = Math.hypot(dx, dy) || 1, p = q.r + c.r - d; if (p > 0) { v = Math.max(v, heurte(c, dx / d, dy / d, p, 0, q.vy || 0, q.k === 'masse' ? 0.9 : 0.3)); dur ||= q.k === 'masse'; return true; } }
        else if (q.k === 'barre') { const ca = Math.cos(q.a), sa = Math.sin(q.a), u = clamp((x - q.x) * ca + (y - q.y) * sa, -q.l, q.l), dx = x - q.x - ca * u, dy = y - q.y - sa * u, d = Math.hypot(dx, dy) || 1, p = q.r + c.r - d; if (p > 0) { v = Math.max(v, heurte(c, dx / d, dy / d, p, -sa * u * q.w, ca * u * q.w, 0.7)); dur = true; return true; } }
        else { const px = clamp(x, q.x - q.w, q.x + q.w), py = clamp(y, q.y - q.h, q.y + q.h); let dx = x - px, dy = y - py, d = Math.hypot(dx, dy), p = c.r - d; if (p <= 0) return false; if (q.k === 'porte' && q.carton) { q.on = false; c.vx *= 0.9; r.emit('carton', { x: q.x, y: q.y, h: q.h, car: c }); return true; } if (d < 1e-4) { dx = q.k === 'poussoir' ? 0 : -1; dy = q.k === 'poussoir' ? (y > q.y ? 1 : -1) : 0; d = 1; p = q.k === 'poussoir' ? q.h - Math.abs(y - q.y) + c.r : c.r + q.w; } v = Math.max(v, heurte(c, dx / d, dy / d, p, 0, q.vy || 0, 0.35)); return true; } return false; }); }
      for (const b of this.boules) if (Math.abs(b.x - c.x) < 8) disques(c, (x, y) => { const dx = x - b.x, dy = y - b.y, d = Math.hypot(dx, dy) || 1, p = b.r + c.r - d; if (p <= 0) return false; v = Math.max(v, heurte(c, dx / d, dy / d, p, b.v, 0, 0.6)); dur = true; return true; });
      if (v > 3 && !(c.cogT > t)) { c.cogT = t + 0.3; r.emit('cogne', { car: c, v, x: c.x, y: c.y, dur }); }
    }
  }
  pas_dalles(dt) {
    const r = this.r, { D, T } = this; for (const c of r.racers) { if (c.out || c.trou > 0 || c.air) continue; const e = this.dalle(c.x, c.y); if (e < 0 || e === this.der.get(c) && !(Math.hypot(c.vx, c.vy) < 4)) continue; this.der.set(c, e); if (D[e] === 0) { D[e] = 3; T[e] = 0.5; r.emit('fend', { x: c.x, y: c.y }); } else if (D[e] === 3 && T[e] <= 0) { D[e] = 1; T[e] = 0.95; } } // un premier passage fend la dalle, le deuxième la fait tomber ; passé un moment, le plancher s'en va tout seul
    if (this.t > 22) { this.bt -= dt * (1 + (this.t - 22) / 14); if (this.bt <= 0) { this.bt = 0.5; for (let k = 0; k < 9; k++) { const e = Math.floor(r.R() * D.length); if (D[e] === 0 || D[e] === 3) { D[e] = 1; T[e] = 1.4; break; } } } } for (let e = 0; e < D.length; e++) if (D[e] === 3) { if (T[e] > 0) T[e] -= dt; } else if (D[e] === 1 && (T[e] -= dt) <= 0) { D[e] = 2; this.reste--; const [x, y] = this.dc(e); r.emit('dalle', { x, y }); }
  }
  pas_balai(dt) {
    const r = this.r, k = Math.min(1, this.t / 75); this.R0 = 41 - 23 * Math.min(1, Math.max(0, this.t - 8) / 62); if (this.t > 20 && this.bras.length < 2) { this.bras.push({ a: this.bras[0].a + 3.1, w: -0.42, g: 14, t: 1.5 }); r.emit('sport', { t: 'Deuxième barre', k: 'bad', d: 1400 }); }
    for (const [i, b] of this.bras.entries()) { b.w = Math.sign(b.w) * (i ? 0.42 + 0.34 * k : 0.5 + 0.5 * k); b.a = wrapAngle(b.a + b.w * dt); b.t += dt; const m = Math.max(8, this.R0 * 0.62), am = Math.max(1, this.R0 * 0.24); b.g = m + Math.sin(b.t * 0.5 + i * 2) * am; const ca = Math.cos(b.a), sa = Math.sin(b.a), pas = 4.7; for (const c of r.racers) { if (c.out || c.trou > 0) continue; let v = 0; disques(c, (x, y) => { const u = x * ca + y * sa; if (u < 3 || u > this.R0 + 3) return false; let uu = u; if (Math.abs(u - b.g) < pas) { const e = Math.min(pas - Math.abs(u - b.g), 9); if (e >= c.r * 0.6) return false; uu = b.g + Math.sign(u - b.g) * pas; } const dx = x - ca * uu, dy = y - sa * uu, d = Math.hypot(dx, dy) || 1, p = 0.9 + c.r - d; if (p <= 0) return false; v = Math.max(v, heurte(c, dx / d, dy / d, p, -sa * u * b.w, ca * u * b.w, 0.6)); return true; }); if (v > 3 && !(c.cogT > r.time)) { c.cogT = r.time + 0.3; r.emit('cogne', { car: c, v, x: c.x, y: c.y, dur: true }); } } }
    for (const c of r.racers) { if (c.out || c.trou > 0) continue; const d = Math.hypot(c.x, c.y), p = 4.2 + c.r - d; if (p > 0) heurte(c, c.x / (d || 1), c.y / (d || 1), p, 0, 0, 0.4); }
  }
  hud() {
    const P = this.P, n = this.vivants.length; if (this.k === 0) { const av = this.r.racers.filter((c) => !c.dead && (c.arrive ? 1e3 - c.arrive : c.x) > (P.arrive ? 1e3 - P.arrive : P.x)).length + 1; return [{ t: `${av}${av > 1 ? 'e' : 're'}`, sub: `${Math.max(0, this.quota - this.places.length)} place${this.quota - this.places.length > 1 ? 's' : ''} à prendre`, big: true, warn: av > this.quota }, { t: 'La Ruée', p: clamp((P.x + 143) / 280, 0, 1) }]; }
    return [{ t: `${n}`, sub: `encore debout, ${this.quota} ${this.k === 2 ? 'restera' : 'passeront'}`, big: true }, this.k === 1 ? { t: 'Le plancher', p: this.reste / this.D.length, warn: this.reste < this.D.length * 0.35 } : { t: 'Plate-forme', p: this.R0 / 41, warn: this.R0 < 26 }]; }
}
void mmss;
