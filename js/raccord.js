// Ce qui permet de mettre des circuits bout à bout : les poser tous sur la même ligne de départ,
// et leur donner la même largeur là où l'on passe de l'un à l'autre.
import { lerp, smooth } from './util.js';

// tourne et déplace la piste : son point 0 arrive en (x, y), cap `a`. Rend de quoi déplacer le reste (raccourcis, ouvrages)
export function caler(A, { x, y, a }) {
  const { px, py, tx, ty, n } = A, d = a - Math.atan2(ty[0], tx[0]), c = Math.cos(d), s = Math.sin(d), X = px[0], Y = py[0], f = (u, v) => [x + (u - X) * c - (v - Y) * s, y + (u - X) * s + (v - Y) * c];
  for (let i = 0; i < n; i++) { const [u, v] = f(px[i], py[i]), p = tx[i], q = ty[i]; px[i] = u; py[i] = v; tx[i] = p * c - q * s; ty[i] = p * s + q * c; } return f;
}
// longueur de piste droite avant la ligne : au plus `e` mètres d'écart avec la tangente du départ
export function droit(px, py, n, ds, e = 0.6) { let ax = px[1] - px[n - 1], ay = py[1] - py[n - 1]; const l = Math.hypot(ax, ay); ax /= l; ay /= l; let k = 0; while (k < 60 && Math.abs((px[n - 1 - k] - px[0]) * -ay + (py[n - 1 - k] - py[0]) * ax) < e) k++; return k * ds; }
// J : { hw : largeur commune, q : [distances avant la ligne où l'on change de circuit] }. Pose J.serre : 1 au raccord, 0 ailleurs
export function evaser(hw, n, ds, J) { const S = (J.serre = new Float32Array(n)); for (const q of J.q) for (let d = -46; d <= 46; d += ds) { const i = ((Math.round((d - q) / ds) % n) + n) % n, a = Math.abs(d); S[i] = Math.max(S[i], 1 - smooth(10, 26, a)); } for (const q of J.q) for (let i = 0; i < n; i++) { const p = i * ds > (n * ds) / 2 ? (i - n) * ds : i * ds, a = Math.abs(p + q); if (a < 46) hw[i] = lerp(hw[i], J.hw, 1 - smooth(14, 44, a)); } }
