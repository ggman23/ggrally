// Le biathlon poursuite : un premier biathlon fixe les écarts, puis chacun part avec son retard. Le premier à l'arrivée gagne.
// En haut, ce qui se passe sur la piste, sans DOM ; en bas, ce qui s'ajoute à l'application.
import { clamp, lerp, wrapAngle } from './util.js';

export const ENSEMBLE = 60, PRIME = 1.5; // au-delà d'une minute de retard, tout le monde part ensemble ; la poursuite paie moitié plus
// les retards au départ, d'après l'arrivée du premier biathlon : { did: secondes }
export function retards(order) { const w = order[0].finishTime, R = {}; for (const c of order) R[c.did] = c.finished ? clamp(Math.round((c.finishTime - w) * 10) / 10, 0, ENSEMBLE) : ENSEMBLE; return R; }

export class Poursuite {
  constructor(r, R) {
    this.r = r; this.L = r.racers.slice().sort((a, b) => (R[a.did] ?? ENSEMBLE) - (R[b.did] ?? ENSEMBLE)); this.mener = (q, c, dt) => this.guide(c, dt); this.L.forEach((c, k) => { c.retard = R[c.did] ?? ENSEMBLE; c.ua = k; if (c.retard > 0) { c.guide = this.mener; c.hors = true; } });
    const T = r.track; this.P = this.L.map((c) => ({ x: c.x, y: c.y, a: c.a, i: c.i, di: 0 })); this.P.forEach((p, k) => { if (k) { let d = this.P[k - 1].i - p.i; if (d > T.n / 2) d -= T.n; if (d < -T.n / 2) d += T.n; p.di = d; } });
  }
  attend(c) { return c.guide === this.mener; }
  // dans la file, on avance d'une place quand celui de devant s'en va
  guide(c, dt) {
    const r = this.r, T = r.track, P = this.P, reste = c.retard - r.time; for (const k of ['gas', 'steer', 'brake']) c.ctl[k] = 0; c.ctl.fire = c.ctl.turbo = c.ctl.mine = false; c.boosting = false; c.draft = 0; let but = 0; for (const o of this.L) { if (o === c) break; if (this.attend(o) || r.time - o.retard < 0.9) but++; }
    const u0 = c.ua, v = Math.min(1.1, (u0 - but) * 2.4 + 0.15); c.ua = Math.max(but, u0 - v * dt); const k = Math.floor(c.ua), f = c.ua - k, A = P[k], B = P[Math.min(P.length - 1, k + 1)], x = lerp(A.x, B.x, f), y = lerp(A.y, B.y, f), va = Math.hypot(x - c.x, y - c.y) / dt;
    c.x = x; c.y = y; c.a = A.a + wrapAngle(B.a - A.a) * f; c.vf = va; c.vx = Math.cos(c.a) * va; c.vy = Math.sin(c.a) * va; c.vl = c.w = c.slip = 0; const av = (u) => { const q = Math.floor(u); let s = 0; for (let j = 1; j <= q; j++) s += P[j].di; return s + (P[q + 1]?.di || 0) * (u - q); }, di = Math.round(av(u0) - av(c.ua) + (c.ur || 0)); c.ur = av(u0) - av(c.ua) + (c.ur || 0) - di;
    if (di) { c.i = (((c.i + di) % T.n) + T.n) % T.n; if (T.vers) T.vers(c.i); r.advance(c, di, dt); } if (T.el) c.el = T.elAt(c.i, c.x, c.y, c.el); if (c.isPlayer) { const b = Math.ceil(reste); if (b !== c.bip && b <= 3 && b > 0) r.emit('beep', { n: b }); c.bip = b; }
    if (reste > 0) return; c.guide = null; c.hors = false; r.emit(c.isPlayer ? 'go' : 'depart', { car: c });
  }
}

export const Suite = {
  // du premier biathlon à la poursuite : mêmes pilotes, mêmes voitures, l'ordre et les écarts de l'arrivée
  poursuivre() { const [o, r] = this.ui.finGP; return this.startPure({ ...o, suite: false, pours: retards(r.order), grille: r.order.map((c) => c.did), seed: o.graine }); },
  // en attendant son départ, on regarde les autres à la télé, et le temps passe plus vite. Rend ce vitesse du temps
  attendre(r) {
    const p = r.player, Q = r.pours, reste = p ? p.retard - r.time : 0; if (!Q || !p || !Q.attend(p) || r.countdown > 0 || reste < 4) { if (this.att) this.finAttente(); return 1; }
    if (!this.att) { if (reste < 8) return 1; this.att = true; this.attN = 0; this.hud(false); $('#touch').hidden = true; } const q = r.order.find((c) => !Q.attend(c) && !c.dead) || Q.L[0]; this.view.tv = true; if (this.view.watch !== q && !(this.view.watch && Q.L.includes(this.view.watch) && this.attN % 90)) this.view.watch = q; if (this.ui.screen !== 'attente' || this.attN % 6 === 0) this.ui.attente(r, reste); this.attN++; return 2.5;
  },
  finAttente() { this.att = false; this.view.tv = false; this.view.watch = null; this.hud(true); this.touchMode(this.input.isTouch); if (this.ui.screen === 'attente') this.ui.clear(); },
  passerAttente() { const r = this.race, p = r.player; for (let i = 0; i < 120 * ENSEMBLE && p.retard - r.time > 3.9; i++) { r.step(1 / 120); this.tourner(r, 1 / 120); r.events.length = 0; } this.last = performance.now(); },
};
const $ = (s) => document.querySelector(s);
