// Vue très éloignée : presque à la verticale, sans jamais tourner, le plus de piste possible à l'écran.
// Sur un circuit court elle s'arrête au bord du décor ; s'il tient en entier, elle ne bouge plus du tout.
import { clamp, clamp01, damp } from '../util.js';

const TILT = 0.13, RECUL = [2, 2.75, 4.3];
// l'emprise de la piste, murs compris
function emprise(T) { if (T.emprise) return T.emprise; let a = 1e9, b = 1e9, c = -1e9, d = -1e9; if (T.bb) [a, c, b, d] = T.bb; else for (let i = 0; i < T.n; i++) { const w = T.hw[i] + 4; a = Math.min(a, T.px[i] - w); c = Math.max(c, T.px[i] + w); b = Math.min(b, T.py[i] - w); d = Math.max(d, T.py[i] + w); } return (T.emprise = [a, b, c, d]); }
// ce que mangent les commandes et les panneaux, en part de la hauteur
const marges = (V) => (V.partage ? [0, 0] : [V.cam.aspect < 1 ? 0.2 : innerHeight < 520 ? 0.15 : 0.08, V.touch ? (V.cam.aspect < 1 ? 0.22 : 0.2) : 0.04]);
const cale = (x, a, b) => (a >= b ? (a + b) / 2 : clamp(x, a, b));

export function loin(V, dt, v) {
  const cam = V.cam, T = V.T, c = v.c, asp = cam.aspect, n = V.opts.recul ?? 1, sp = clamp01(Math.abs(c.vf) / 60), net = !V.haut; V.haut = true; V.large = false;
  if (V.mode3) { V.mode3 = false; cam.fov = 34; cam.updateProjectionMatrix(); V.hh = undefined; } if (net) V.lx = V.lz = undefined; V.yaw = 0;
  const E = T.big || T.libre ? null : emprise(T), [mh, mb] = marges(V); let H = V.V * RECUL[n] * (E ? 1 : 1 + 0.22 * sp); if (E) { const plein = Math.max((E[3] - E[1] + 4) / (1 - mh - mb), (E[2] - E[0] + 6) / asp); H = Math.min(n === 2 ? Math.max(H, V.V * 5.7) : H, plein); }
  V.zf = damp(net ? H / V.V : V.zf, H / V.V, 1.6, dt); H = V.V * V.zf; const L = H * asp, k = 1.15, mx = L * 0.24, mz = H * 0.24, lx = clamp(c.vx * k, -mx, mx), lz = clamp(c.vy * k, -mz, mz); V.lx = damp(V.lx ?? lx, lx, 1.5, dt); V.lz = damp(V.lz ?? lz, lz, 1.5, dt);
  let x = v.x + V.lx, z = v.z + V.lz + ((mb - mh) / 2) * H; if (E) { x = cale(x, E[0] - 3 + L / 2, E[2] + 3 - L / 2); z = cale(z, E[1] - 2 - mh * H + H / 2, E[3] + 2 + mb * H - H / 2); } V.cx = x; V.cz = z;
  if (V.intro > 0) V.intro = Math.max(0, V.intro - dt / 2.4); const e = V.intro ** 2 * (3 - 2 * V.intro), h = (H / (2 * Math.tan((cam.fov * Math.PI) / 360))) * (1 + e * 0.3); V.hh = net || V.hh === undefined ? h : damp(V.hh, h, 5, dt);
  const s = V.shake ** 2 * 1.2, t = V.time, sx = Math.sin(t * 61) * s, sz = Math.sin(t * 53 + 2) * s, el = T.libre || T.mont || T.denivele ? (V.ely = damp(V.ely ?? c.el ?? 0, c.el || 0, 3, dt)) : 0; cam.up.set(0, 0, -1); cam.position.set(x + sx, Math.cos(TILT) * V.hh + el, z + Math.sin(TILT) * V.hh + sz); cam.lookAt(x + sx, el, z + sz); const f = V.world.scene.fog; f.near = V.hh * 1.5 + 20; f.far = V.hh * 3 + 120;
}
