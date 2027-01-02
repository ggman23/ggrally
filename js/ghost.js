// Fantômes : enregistrement compact d'un parcours et relecture calée sur la piste.
// Cinq relevés par seconde, trois octets chacun (déplacement x, y et cap).
import { clamp, wrapAngle } from './util.js';

export const DT = 0.2;
const Q = 0.15, QA = Math.PI / 128;
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

// Suit une voiture pendant la course ; à appeler après chaque pas de simulation.
export class Recorder {
  constructor(car) { this.c = car; this.X = []; this.Y = []; this.A = []; this.n = 0; this.tail = 0; }
  step(time, dt) {
    const c = this.c; if (this.done) return;
    while (time >= this.n * DT - 1e-9) { const f = clamp(1 - (time - this.n * DT) / dt, 0, 1); this.X.push(c.px + (c.x - c.px) * f); this.Y.push(c.py + (c.y - c.py) * f); this.A.push(c.pa + wrapAngle(c.a - c.pa) * f); this.n++; }
    if (c.finished && ++this.tail > 40) this.done = true; // un relevé de plus après la ligne
  }
  // toute la course
  race() { return encode(this.X, this.Y, this.A, 0); }
  // un seul tour, entre les instants t0 et t1
  lap(t0, t1) { const i = Math.max(0, Math.floor(t0 / DT)), j = Math.min(this.n, Math.ceil(t1 / DT) + 2); return encode(this.X.slice(i, j), this.Y.slice(i, j), this.A.slice(i, j), i * DT - t0); }
}

export function encode(X, Y, A, t0) {
  const n = X.length, u = new Uint8Array(Math.max(0, n - 1) * 3); if (!n) return null; let x = X[0] = Math.round(X[0] * 100) / 100, y = Y[0] = Math.round(Y[0] * 100) / 100;
  for (let i = 1; i < n; i++) { // l'erreur d'arrondi est reportée sur le relevé suivant
    const dx = clamp(Math.round((X[i] - x) / Q), -127, 127), dy = clamp(Math.round((Y[i] - y) / Q), -127, 127); x += dx * Q; y += dy * Q; const k = (i - 1) * 3; u[k] = dx & 255; u[k + 1] = dy & 255; u[k + 2] = Math.round(wrapAngle(A[i]) / QA) & 255;
  }
  return `1;${t0.toFixed(3)};${X[0].toFixed(2)};${Y[0].toFixed(2)};${wrapAngle(A[0]).toFixed(3)};${b64(u)}`;
}
export function decode(s) {
  try {
    const [v, t0, x0, y0, a0, d] = String(s).split(';'); if (v !== '1') return null; const u = un64(d), n = u.length / 3 + 1; if (n % 1 || ![t0, x0, y0, a0].every((q) => Number.isFinite(+q))) return null; const X = new Float32Array(n), Y = new Float32Array(n), A = new Float32Array(n), sb = (b) => (b > 127 ? b - 256 : b); let x = +x0, y = +y0; X[0] = x; Y[0] = y; A[0] = +a0;
    for (let i = 1; i < n; i++) { const k = (i - 1) * 3; x += sb(u[k]) * Q; y += sb(u[k + 1]) * Q; X[i] = x; Y[i] = y; A[i] = sb(u[k + 2]) * QA; } return { t0: +t0, n, X, Y, A };
  } catch { return null; }
}

// Relecture : position à l'instant t, et instant de passage à une distance donnée.
export class Ghost {
  constructor(str, T) {
    const d = decode(str); this.ok = !!d && d.n > 2; if (!this.ok) return; Object.assign(this, d); this.str = str; this.T = T; const P = (this.P = new Float32Array(d.n)), I = (this.I = new Uint16Array(d.n)); let i = T.cumul ? T.track(0, d.X[0], d.Y[0]) : T.nearestIdx(d.X[0], d.Y[0]), base = i * T.ds; if (base > T.len / 2 && !(T.col || T.mont?.rev)) base -= T.len; let max = -1e9;
    for (let k = 0; k < d.n; k++) { const j = T.track(i, d.X[k], d.Y[k]); let di = j - i; if (di > T.n / 2) di -= T.n; if (di < -T.n / 2) di += T.n; if (k) base += di * T.ds; i = I[k] = j; P[k] = max = Math.max(max + 1e-4, base + clamp((d.X[k] - T.px[i]) * T.tx[i] + (d.Y[k] - T.py[i]) * T.ty[i], -T.ds, T.ds)); }
    this.end = d.t0 + (d.n - 1) * DT; this.o = { x: d.X[0], y: d.Y[0], a: d.A[0], i: I[0], v: 0, on: false };
  }
  at(t) {
    const { X, Y, A, n, o } = this, f = clamp((t - this.t0) / DT, 0, n - 1.0001), i = Math.floor(f), u = f - i, a = Math.max(0, i - 1), b = i + 1, c = Math.min(n - 1, i + 2);
    const h = (P) => { const p0 = P[a], p1 = P[i], p2 = P[b], p3 = P[c]; return 0.5 * (2 * p1 + (p2 - p0) * u + (2 * p0 - 5 * p1 + 4 * p2 - p3) * u * u + (3 * p1 - p0 - 3 * p2 + p3) * u * u * u); };
    o.x = h(X); o.y = h(Y); o.a = A[i] + wrapAngle(A[b] - A[i]) * u; o.i = this.I[i]; o.v = Math.hypot(X[b] - X[i], Y[b] - Y[i]) / DT; o.on = t >= this.t0 - 0.01 && t <= this.end; return o;
  }
  timeAt(p) { const { P, n } = this; if (p <= P[0]) return this.t0; if (p >= P[n - 1]) return null; let a = 0, b = n - 1; while (b - a > 1) { const m = (a + b) >> 1; if (P[m] <= p) a = m; else b = m; } return this.t0 + (a + (p - P[a]) / (P[b] - P[a])) * DT; }
}
