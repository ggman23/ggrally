// Contre soi-même : chaque tour bouclé reste sur la piste, sous la forme d'une voiture bien solide
// qui refait le même chemin en boucle, dans ton sens ou à contresens. Ne dépend pas du navigateur.
import { clamp, wrapAngle, fmtTime } from './util.js';
import { ailleurs } from './ouvrages.js';

const PAS = 2.5, MAX = 16; export const VIES = 3;
export const SENS = { deux: ['Les deux', 'Un tour sur deux, il roule à contresens.'], meme: ['Dans ton sens', 'Tes anciens tours traînent devant toi.'], face: ['À contresens', 'Tu te croises toi-même, de face.'] };
// part de ta vitesse à laquelle roulent les doubles : ils doivent gêner, pas surprendre
const ALLURE = { meme: 0.34, face: 0.29 }, DELAI = [1.95, 1.6, 1.42, 1.28], VIF = [0.78, 1, 1.12, 1.25];
export const TEINTES = ['#35b6ff', '#ff8a1f', '#9be15d', '#ff5fa2', '#b48bff', '#ffd23d', '#38d6b8', '#ff6b4a'];
const rvb = (h) => [1, 3, 5].map((i) => parseInt(String(h).slice(i, i + 2), 16) || 0), loin = (a, b) => { const p = rvb(a), q = rvb(b); return Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); };

export class Doubles {
  constructor(regles, o) {
    this.g = regles; this.r = regles.r; this.o = o; this.T = this.r.track; this.but = o.tours || 0; this.vies = VIES; this.L = this.r.doubles = []; this.n = 0; this.inv = 0; this.J = []; this.P = regles.P; this.C = TEINTES.filter((c) => loin(c, this.P.color || '#000000') > 95); if (!this.C.length) this.C = TEINTES; const p = this.P.ai.prof, T = this.T; let t = 0; for (let i = 0; i < T.n; i++) t += T.ds / Math.max(6, p[i]);
    this.ref = t; this.max = t * DELAI[o.lvl ?? 1] + 2; this.reste = this.max + 5; this.t0 = 0; this.neuf();
  }
  neuf() { this.S = []; this.sp = this.P.prog; }
  // un relevé tous les deux mètres et demi, le long du chemin vraiment suivi
  noter() { const P = this.P; if (P.prog < this.sp && this.S.length) return; if (P.air && P.z > 1) return; this.S.push([P.x, P.y, P.a, Math.max(0, P.vf), P.prog]); this.sp = P.prog + PAS; }
  // transforme un tour en circuit fermé, parcouru en un temps connu
  creer(S, k) {
    // la grille est avant la ligne : le premier tour se recouvre un peu, on coupe ce qui dépasse
    if (S.length) { const fin = S[0][4] + this.T.len - PAS * 0.4; S = S.filter((q) => q[4] < fin); }
    const n = S.length; if (n < 12) return null; const X = new Float32Array(n), Y = new Float32Array(n), A = new Float32Array(n), t = new Float32Array(n + 1), vm = S.reduce((s, q) => s + q[3], 0) / n; const f = Math.min(14, n >> 2), dx = S[0][0] - S[n - 1][0], dy = S[0][1] - S[n - 1][1], recolle = Math.hypot(dx, dy) < 40; for (let i = 0; i < n; i++) { X[i] = S[i][0]; Y[i] = S[i][1]; }
    if (recolle) { const ca = Math.cos(S[0][2]), sa = Math.sin(S[0][2]), lat = -dx * sa + dy * ca; for (let i = 0; i < f; i++) { const w = (i + 1) / f, j = n - f + i, s = w * w * (3 - 2 * w); X[j] -= sa * lat * s; Y[j] += ca * lat * s; } }
    for (let i = 0; i < n; i++) { const a = (i + n - 1) % n, b = (i + 1) % n; A[i] = Math.atan2(Y[b] - Y[a], X[b] - X[a]); } let s = 0; for (let i = 0; i < n; i++) { const b = (i + 1) % n; t[i] = s; s += Math.hypot(X[b] - X[i], Y[b] - Y[i]) / clamp(S[i][3], vm * 0.55, vm * 1.6); } t[n] = s;
    const sens = this.o.sens === 'meme' ? 1 : this.o.sens === 'face' ? -1 : k % 2 ? 1 : -1, T0 = this.ref / ((sens > 0 ? ALLURE.meme : ALLURE.face) * VIF[this.o.lvl ?? 1]);
    return { k, n, X, Y, A, t, dur: T0, e: s / T0, sens, teinte: this.C[(k - 1) % this.C.length], on: true, neuf: 1.5, off: 0, u: 0, j: 0, x: 0, y: 0, a: 0, v: 0, i: 0, h: 1 };
  }
  // place le double à la fraction f de sa boucle
  poser(d, f) { d.u = (((f % 1) + 1) % 1) * d.t[d.n]; d.j = 0; this.avancer(d, 0); d.i = this.T.nearestIdx(d.x, d.y); d.px = d.x; d.py = d.y; d.pa = d.a; }
  // il entre en piste loin du joueur, et le plus loin possible des doubles qui roulent dans le même sens :
  // tous mettent le même temps à boucler, l'écart de départ se garde
  place(d) {
    const L = this.L.filter((q) => q !== d && q.sens === d.sens), n = this.T.n, e = (a, b) => { const x = Math.abs(a - b) % n; return Math.min(x, n - x) / n; }; let bf = 0.5, bk = -1; for (let k = 0; k <= 28; k++) { const f = 0.22 + k * 0.02; this.poser(d, f); const m = Math.min(e(d.i, this.P.i) * 0.6, ...L.map((q) => e(d.i, q.i))); if (m > bk + 1e-6) { bk = m; bf = f; } } this.poser(d, bf);
  }
  avancer(d, dt) {
    const tot = d.t[d.n]; d.u += dt * d.e * d.sens; if (d.u >= tot) d.u -= tot; if (d.u < 0) d.u += tot; while (d.j < d.n - 1 && d.t[d.j + 1] <= d.u) d.j++; while (d.j > 0 && d.t[d.j] > d.u) d.j--; const a = d.j, b = (a + 1) % d.n, w = clamp((d.u - d.t[a]) / Math.max(1e-6, d.t[a + 1] - d.t[a]), 0, 1), x = d.X[a] + (d.X[b] - d.X[a]) * w, y = d.Y[a] + (d.Y[b] - d.Y[a]) * w; if (dt) d.v = Math.hypot(x - d.x, y - d.y) / dt; d.x = x; d.y = y; d.a = wrapAngle(d.A[a] + wrapAngle(d.A[b] - d.A[a]) * w + (d.sens < 0 ? Math.PI : 0));
  }
  // où sera ce double dans t secondes
  futur(d, t) { const tot = d.t[d.n]; let u = (d.u + t * d.e * d.sens) % tot; if (u < 0) u += tot; let a = 0, b = d.n; while (b - a > 1) { const m = (a + b) >> 1; if (d.t[m] <= u) a = m; else b = m; } return { x: d.X[a], y: d.Y[a] }; }
  // deux carrosseries se touchent : distance entre leurs axes
  touche(d) { const P = this.P; if (ailleurs(P, d)) return false; const l = P.off * 0.96, r = P.r * 0.9, ca = Math.cos(P.a), sa = Math.sin(P.a), cb = Math.cos(d.a), sb = Math.sin(d.a); if (Math.hypot(P.x - d.x, P.y - d.y) > 2 * (l + r) + 1) return false; for (const i of [-1, 0, 1]) for (const j of [-1, 0, 1]) if (Math.hypot(P.x + ca * l * i - d.x - cb * l * j, P.y + sa * l * i - d.y - sb * l * j) < 2 * r) return true; return false; }
  bravo(lap) { return ['Tu t\'es semé !', `${lap} tours en ${fmtTime(this.r.time)}`]; }
  perdre(why, d) { const r = this.r, P = this.P; this.vies--; this.inv = 2; if (d) { const q = this.J[d.k - 1]; if (q) q.choc++; } else this.lent = (this.lent || 0) + 1; r.emit('double', { k: why, n: this.vies, x: d ? (P.x + d.x) / 2 : P.x, y: d ? (P.y + d.y) / 2 : P.y, car: P, tour: d?.k, teinte: d?.teinte }); if (this.vies <= 0) { this.vies = 0; this.g.end(false, why === 'temps' ? 'Trop lent' : 'Rattrapé par toi-même', `${this.n} tour${this.n > 1 ? 's' : ''} bouclé${this.n > 1 ? 's' : ''}${d ? `, arrêté par ton tour ${d.k}` : ''}`); return true; } return false; }
  step(dt) {
    const r = this.r, P = this.P, T = this.T; this.inv = Math.max(0, this.inv - dt); this.reste -= dt; if (P.prog >= this.sp) this.noter();
    for (const d of this.L) { d.px = d.x; d.py = d.y; d.pa = d.a; this.avancer(d, dt); d.i = T.track ? T.track(d.i, d.x, d.y) : d.i; if (T.el) d.el = T.elAt(d.i, d.x, d.y); if (d.off > 0) { if ((d.off -= dt) <= 0) { if (Math.hypot(d.x - P.x, d.y - P.y) < 70) d.off = 0.4; else { d.on = true; d.neuf = 1.2; } } continue; } d.neuf = Math.max(0, d.neuf - dt); if (d.sens < 0) { const ux = d.x - P.x, uy = d.y - P.y, l = Math.hypot(ux, uy), v = Math.max(0, P.vf) + d.v; if (l < v * 1.7 && l > 6 && (ux * Math.cos(P.a) + uy * Math.sin(P.a)) / l > 0.75) { if (!d.gare) { d.gare = true; r.emit('gare', { x: d.x, y: d.y, d }); } } else if (l > 90) d.gare = false; } if (!d.neuf && !this.inv && !P.finished && P.z < 1.2 && this.touche(d)) { d.on = false; d.off = 7; const v = Math.hypot(P.vx - Math.cos(d.a) * d.v, P.vy - Math.sin(d.a) * d.v); P.vx *= 0.42; P.vy *= 0.42; P.spin += (r.R() - 0.5) * 4; r.emit('crash', { x: (P.x + d.x) / 2, y: (P.y + d.y) / 2, v, car: P }); if (this.perdre('choc', d)) return; } }
    if (this.reste <= 0) { if (this.perdre('temps')) return; this.reste = 10; }
    const lap = Math.floor((P.prog + 1e-6) / T.len); if (lap > this.n) {
      const t = r.time - this.t0; this.t0 = r.time; this.der = t; this.top = Math.min(this.top ?? 1e9, t); this.n = lap; this.J.push({ n: lap, t, sens: 0, choc: 0, teinte: null }); if (this.but && lap >= this.but) { this.g.end(true, ...this.bravo(lap, t)); return; }
      if (lap % 5 === 0 && this.vies < VIES) { this.vies++; r.emit('vie', { n: this.vies, tour: lap }); }
      const d = this.creer(this.S, lap); this.neuf(); this.reste = this.max; if (d) { if (this.L.length >= MAX) this.L.shift(); this.L.push(d); Object.assign(this.J[lap - 1], { sens: d.sens, teinte: d.teinte }); this.place(d); } r.emit('tourdouble', { n: lap, t, d });
    }
  }
  hud() { const r = this.r; return [{ vies: this.vies, sur: VIES, t: '', sub: this.vies > 1 ? `${this.vies} vies` : 'Dernière vie', warn: this.vies < 2 }, { t: this.but ? `${Math.min(this.but, this.n + 1)}/${this.but}` : `${this.n + 1}`, sub: this.L.length ? `${this.L.length} double${this.L.length > 1 ? 's' : ''}` : 'La voie est libre', big: true }, { t: Math.max(0, this.reste).toFixed(this.reste < 10 ? 1 : 0).replace('.', ','), sub: 's pour boucler', warn: this.reste < 6 && r.time > 1 }]; }
}

// Contre nous-mêmes : un seul tour, au milieu de tous ceux que les autres ont déjà bouclés. Un contact coûte du temps, jamais la partie.
export class Nous extends Doubles {
  constructor(regles, o) {
    super(regles, o); this.max = this.reste = 1e9; this.C2 = []; o.nous.T.forEach((q, k) => { const d = this.creer(q.S, k + 1); if (!d) return; const j = o.nous.J[q.j]; Object.assign(d, { teinte: j.col, nom: j.nom, moi: q.j === o.nous.q, src: k }); this.L.push(d); this.place(d); d.neuf = 0; });
  }
  perdre(why, d) { this.inv = 1.4; if (!d) return false; const e = this.C2.find((q) => q.k === d.src); if (e) e.n++; else this.C2.push({ k: d.src, n: 1 }); this.r.emit('double', { k: why, n: 9, x: (this.P.x + d.x) / 2, y: (this.P.y + d.y) / 2, car: this.P, teinte: d.teinte, nom: d.nom, moi: d.moi }); return false; }
  bravo(lap, t) { const c = this.contacts; return [c ? 'Tour bouclé' : 'Tour propre !', `${fmtTime(t)}${c ? `, et ${c * 2} s pour ${c} contact${c > 1 ? 's' : ''}` : ''}`]; }
  get contacts() { return this.C2.reduce((a, b) => a + b.n, 0); }
  hud() { const c = this.contacts; return [{ t: fmtTime(this.r.time), sub: 'Ton tour', big: true }, { t: c ? `+${c * 2} s` : 'Propre', sub: c ? `${c} contact${c > 1 ? 's' : ''}` : 'Aucun contact', warn: c > 0 }, { t: `${this.L.length}`, sub: this.L.length > 1 ? 'doubles en piste' : 'double en piste' }]; }
}
