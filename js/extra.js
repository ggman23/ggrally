// Dix règles de plus pour la fabrique. Chacune agit sur tout le monde de la même façon, et toutes se cumulent.
import { clamp } from './util.js';

// [nom, explication, buts où elle n'a pas de sens, nouvelle : hors des tirages datés d'avant la 5.1]
export const EXTRA = {
  aimant: ['Aimants', 'Les voitures s\'attirent, puis se repoussent, à tour de rôle.', ['temps', 'police', 'tenir', 'semer', 'butin', 'colis', 'soi'], 1],
  laisse: ['Attachées', 'Un câble relie les voitures deux par deux. Il tire, il ne casse pas.', ['temps', 'police', 'tenir', 'semer', 'butin', 'colis', 'soi', 'duel'], 1],
  freins: ['Sans freins', 'La pédale ne répond plus, pour personne. Lève le pied et vise juste.', ['police', 'colis'], 1],
  noir: ['Nuit noire', 'Pas un lampadaire, pas de lune : seulement les phares.', [], 1],
  savon: ['Savonnette', 'Toutes les dix secondes, le sol se met à glisser pour quatre secondes.', [], 1],
  tailles: ['Toutes les tailles', 'Toutes les quinze secondes, chacun rétrécit ou grossit. Petit, on file ; gros, on pousse.', [], 1],
  rebond: ['Auto-tamponneuses', 'Le moindre contact renvoie loin, murs compris.', [], 1],
  echange: ['Chaises tournantes', 'Toutes les dix-huit secondes, deux voitures échangent leur place.', ['temps', 'police', 'tenir', 'semer', 'butin', 'colis', 'soi', 'duel'], 1],
  crescendo: ['Crescendo', 'On part doucement, et tout le monde va de plus en plus vite.', [], 1],
  murs: ['Bords électriques', 'Toucher un mur ou quitter la route envoie une décharge.', [], 1],
};
export const EXTRA_K = Object.keys(EXTRA);
// celles qui demandent au moins une autre voiture
export const A_DEUX = ['bombe', 'aimant', 'laisse', 'echange'];
export const TAILLES = [0.55, 0.75, 1, 1.35, 1.7];
const PORTEE = 15, CABLE = 8.5;

export class Extra {
  constructor(R, o) {
    this.R = R; this.o = o; const r = (this.r = R.r); this.t = 0; this.pole = 1; this.pt = 7; this.nt = 1.5; this.et = 18; this.sav = false; r.extra = this;
    for (const c of r.cars) { c.kx = [1, 1, 1, 1]; c.gab = 1; c.gv = 1; c.dim = { len: c.len, wid: c.wid, r: c.r, off: c.off, mass: c.st.mass }; c.st = { ...c.st }; }
    if (o.laisse) { const L = r.racers, P = r.player, i = L.indexOf(P), S = L.slice(); if (i % 2 && i === L.length - 1 && L.length % 2) S.reverse(); this.C = []; for (let k = 0; k + 1 < S.length; k += 2) this.C.push([S[k], S[k + 1]]); if (S.length % 2 && S.length > 1) this.C.push([S[S.length - 2], S[S.length - 1]]); }
  }
  // ce que la voiture peut faire maintenant : [vitesse, reprises, tenue, freins, allure des autres en virage]
  get cres() { return clamp(0.72 + this.t * 0.0068, 0.72, 1.42); }
  step(dt) {
    const r = this.r, o = this.o, L = r.racers; this.t += dt;
    if (o.savon) { const p = this.t % 14, s = p > 10; if (s !== this.sav) { this.sav = s; r.emit('savon', { on: s }); } this.sp = s ? (14 - p) / 4 : p / 10; }
    if (o.aimant) this.aimants(dt); if (o.laisse) this.cables(dt); if (o.tailles) this.tailler(dt); if (o.echange) this.tourner(dt);
    const v = o.crescendo ? this.cres : 1; for (const c of r.cars) {
      const x = c.kx; x[0] = v; x[1] = v; x[2] = o.crescendo ? 1 + (v - 1) * 0.5 : 1; x[3] = 1; x[4] = undefined;
      if (this.sav) x[2] *= 0.42; if (o.tailles) { const g = c.gab; x[0] *= g < 1 ? 1.05 : 1 - (g - 1) * 0.1; x[1] *= g < 1 ? 1.12 : 1 - (g - 1) * 0.16; x[2] *= g < 1 ? 1.06 : 0.97; }
      if (o.freins) { x[3] = 0.05; x[4] = Math.sqrt(x[2]) * 0.72; }
      if (o.murs && !c.npc && !c.dead && !c.finished) { if (c.dech > 0) c.dech -= dt; if (!r.track.arena && !r.track.libre && c.z < 0.5) { const T = r.track, i = c.i, u = Math.abs((c.y - T.py[i]) * T.tx[i] - (c.x - T.px[i]) * T.ty[i]); if (u > T.hw[i] + 0.9 && r.countdown <= 0) this.decharge(c); } }
    }
  }
  aimants(dt) {
    const L = this.r.racers.filter((c) => !c.dead && !c.out && !c.air && !c.finished); if ((this.pt -= dt) <= 0) { this.pt = 7; this.pole = -this.pole; this.r.emit('pole', { k: this.pole }); } if (this.r.countdown > 0) return;
    for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) { const A = L[i], B = L[j], dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy); if (d > PORTEE || d < 0.1 || (this.pole > 0 && d < (A.len + B.len) * 0.46)) continue; const f = ((this.pole * 4.6 * (1 - d / PORTEE)) / d) * dt, mA = A.st.mass, mB = B.st.mass, s = mA + mB; A.x += (dx * f * 2 * mB) / s; A.y += (dy * f * 2 * mB) / s; B.x -= (dx * f * 2 * mA) / s; B.y -= (dy * f * 2 * mA) / s; }
  }
  cables(dt) {
    for (const p of this.C) { const [A, B] = p; p.on = !A.dead && !B.dead && !A.out && !B.out && !A.finished && !B.finished; if (!p.on) continue; const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy); if (d > 45) { p.on = false; continue; } const e = d - CABLE; p.k = clamp(e / 4 + 0.5, 0, 1); if (e <= 0) continue;
      const nx = dx / d, ny = dy / d, mA = A.st.mass, mB = B.st.mass, s = mA + mB, w = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny, j = Math.min(26, e * 7 + Math.max(0, w) * 5) * dt, z = Math.min(e, e * 2.2 * dt); A.vx += (nx * j * mB * 2) / s; A.vy += (ny * j * mB * 2) / s; B.vx -= (nx * j * mA * 2) / s; B.vy -= (ny * j * mA * 2) / s; A.x += (nx * z * mB) / s; A.y += (ny * z * mB) / s; B.x -= (nx * z * mA) / s; B.y -= (ny * z * mA) / s; }
  }
  tailler(dt) {
    const r = this.r; if (r.countdown <= 0 && (this.nt -= dt) <= 0) { this.nt = 15; for (const c of r.racers) if (!c.dead && !c.out) { const L = TAILLES.filter((g) => g !== c.gv); c.gv = L[Math.floor(r.R() * L.length)]; r.emit('taille', { car: c, k: c.gv }); } }
    for (const c of r.racers) if (c.gab !== c.gv) { c.gab += clamp(c.gv - c.gab, -1.6 * dt, 1.6 * dt); const g = c.gab, D = c.dim; c.len = D.len * g; c.wid = D.wid * g; c.r = D.r * g; c.off = D.off * g; c.st.mass = D.mass * g ** 1.7; }
  }
  tourner(dt) {
    const r = this.r; if (r.countdown > 0) return; this.et -= dt; if (this.et > 0) return; this.et = 18; const L = r.racers.filter((c) => !c.dead && !c.out && !c.finished && !c.air && !(c.trou > 0)), P = r.player, ok = (a, b) => a !== b && (r.derby || r.jeu || Math.floor(a.prog / r.track.len) === Math.floor(b.prog / r.track.len)), K = []; for (let i = 0; i < L.length; i++) for (let j = i + 1; j < L.length; j++) if (ok(L[i], L[j])) K.push([L[i], L[j]]); if (!K.length) { this.et = 3; return; } const M = K.filter((q) => q.includes(P)), S = M.length && r.R() < 0.55 ? M : K, [a, b] = S[Math.floor(r.R() * S.length)];
    for (const k of ['x', 'y', 'z', 'a', 'vx', 'vy', 'vf', 'vl', 'w', 'spin', 'i', 'el', 'base', 'prog', 'surf']) { const q = a[k]; a[k] = b[k]; b[k] = q; } for (const c of [a, b]) Object.assign(c, { px: c.x, py: c.y, pa: c.a, pz: c.z, wrong: 0, hook: null }); r.emit('echange', { a, b });
  }
  touch(A, B) {
    if (!this.o.rebond || A.npc === 'trafic' && B.npc === 'trafic') return; const t = this.r.time; if (A.rbt > t && B.rbt > t) return; const dx = B.x - A.x, dy = B.y - A.y, d = Math.hypot(dx, dy) || 1, v = 7.5 + Math.min(6, Math.hypot(A.vx - B.vx, A.vy - B.vy) * 0.5), mA = A.st.mass, mB = B.st.mass, s = mA + mB; A.rbt = B.rbt = t + 0.3;
    A.vx -= ((dx / d) * v * 2 * mB) / s; A.vy -= ((dy / d) * v * 2 * mB) / s; B.vx += ((dx / d) * v * 2 * mA) / s; B.vy += ((dy / d) * v * 2 * mA) / s; for (const c of [A, B]) c.spin += (this.r.R() - 0.5) * 5; this.r.emit('boing', { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2, a: A, b: B });
  }
  choc(k, e) {
    const c = e.car, t = this.r.time; if (!c || c.dead || (k !== 'scrape' && k !== 'crash') || t < 0.3) return; if (this.o.rebond && k === 'scrape' && e.v > 2.5 && !(c.rbm > t)) { c.rbm = t + 0.25; const dx = c.x - e.x, dy = c.y - e.y, d = Math.hypot(dx, dy) || 1, v = 5 + Math.min(7, e.v * 0.5); c.vx += (dx / d) * v; c.vy += (dy / d) * v; c.spin += (this.r.R() - 0.5) * 3; this.r.emit('boing', { x: e.x, y: e.y, a: c }); }
    if (this.o.murs && !c.npc) this.decharge(c);
  }
  decharge(c) { if (c.dech > 0 || c.finished || this.R.done) return; c.dech = 0.9; c.spin += (this.r.R() - 0.5) * 4; c.vx *= 0.8; c.vy *= 0.8; this.r.emit('decharge', { car: c, x: c.x, y: c.y }); if (!this.r.soft) this.r.damage(c, c.hpMax * 0.06, null, 'courant'); }
  hud() {
    const o = this.o, L = []; if (o.aimant) L.push({ t: this.pole > 0 ? 'Aimants : attirent' : 'Aimants : repoussent', p: this.pt / 7 }); if (o.savon) L.push({ t: this.sav ? 'Ça glisse !' : 'Savonnette', p: clamp(this.sp ?? 0, 0, 1), warn: this.sav }); if (o.echange) L.push({ t: 'Échange', sub: `dans ${Math.max(1, Math.ceil(this.et))} s`, warn: this.et < 3 }); if (o.crescendo) L.push({ t: 'Crescendo', sub: `vitesse ${Math.round(this.cres * 100)} %` });
    if (o.laisse) { const P = this.r.player, p = this.C.find((q) => q.on && q.includes(P)); if (p) L.push({ t: 'Câble', sub: (p[0] === P ? p[1] : p[0]).name }); } return L;
  }
}
