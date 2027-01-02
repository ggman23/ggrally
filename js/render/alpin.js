// Poursuite en montagne : basse, juste derrière la voiture, inclinée comme la route. En montée on voit le ciel, en descente la vallée.
// Quand la voiture part dans le vide, la caméra reste au bord et la regarde tomber.
import { clamp, clamp01, lerp, damp, angleLerp } from '../util.js';
import { ciel } from './capot.js';

const VOIR = { beau: [240, 9200], pluie: [26, 950], neige: [14, 520], nuit: [90, 2600] };
// sur un circuit ou une spéciale du rendu réaliste, c'est le temps qu'il fait qui dit jusqu'où l'on voit
const CIEUX = { rain: [90, 2600], snow: [70, 2000], dust: [150, 3600] }, VUE = [240, 7000];
export function brumer(V) { const f = V.world.scene.fog, m = V.race.rules?.game?.o?.meteo || 'beau', p = V.race.wet || 0, [a, b] = V.T.col ? (VOIR[m] || VOIR.beau) : p > 0.3 ? CIEUX.rain : CIEUX[V.world.th.weather] || VUE, q = Math.sqrt(V.vi?.flou || 0); if (V.world.vrai) { const p = q ** 0.7; f.near = a * (8 / a) ** p; f.far = b * (120 / b) ** p; return; } f.near = lerp(a, 8, q); f.far = lerp(b, 120, q); }
export function alpin(V, dt, v) {
  const { cam, T } = V, sol = T.mont ? T.mont.alt : () => v.c.el || 0, pte = (i) => (T.pente ? T.pente[i] : 0), c = v.c, sp = clamp01(Math.abs(c.vf) / 55), haut = cam.aspect < 1, R = V.world.vrai ? 1 : 0, fov = (haut ? 74 : 54 + 4 * R) + (9 + 4 * R) * sp + (c.boosting ? 5 : 0), net = !V.alp || !V.mode3; if (net) { V.alp = true; V.mode3 = true; V.large = V.haut = false; V.yw = v.a; V.pc = c.penteV || 0; V.afov = fov; V.ey = undefined; V.tomb = null; } V.zf = 1; ciel(V).visible = true;
  V.afov = damp(V.afov, fov, 2.4, dt); if (Math.abs(cam.fov - V.afov) > 0.03 || cam.near !== 0.6) { cam.near = 0.6; cam.fov = V.afov; cam.updateProjectionMatrix(); } if (V.intro > 0) V.intro = Math.max(0, V.intro - dt / 3.2); const e = V.intro ** 2 * (3 - 2 * V.intro), s = V.shake ** 2 * 0.5 + (sp > 0.8 ? (sp - 0.8) * 0.05 : 0), t = V.time, sx = Math.sin(t * 61) * s, sy = Math.sin(t * 53 + 2) * s;
  // la chute : du bord de la route, on suit des yeux
  if (c.ch) {
    const q = (V.tomb ||= { x: v.x, z: v.z, t: 0, px: cam.position.x, py: cam.position.y, pz: cam.position.z, lx: v.x, ly: v.y, lz: v.z }); q.t += dt; let ux = q.x - v.x, uz = q.z - v.z; const d = Math.hypot(ux, uz); if (d > 1.5) { ux /= d; uz /= d; } else { ux = -Math.cos(v.a); uz = -Math.sin(v.a); } const r = Math.min(13, 9 + d * 0.3), px = v.x + ux * r, pz = v.z + uz * r, so = (k) => T.mont.alt(v.x + ux * r * k, v.z + uz * r * k); const py = Math.max(v.y + 5.5, so(1) + 2.2, v.y + (so(0.66) + 1 - v.y) / 0.66, v.y + (so(0.33) + 0.9 - v.y) / 0.33 * 0.8), k = 1 - Math.exp(-(1.2 + 5 * clamp01(q.t / 0.9)) * dt);
    q.px = lerp(q.px, px, k); q.pz = lerp(q.pz, pz, k); q.py = Math.max(lerp(q.py, py, k), T.mont.alt(q.px, q.pz) + 1.4); q.lx = damp(q.lx, v.x, 11, dt); q.ly = damp(q.ly, v.y + 0.7, 11, dt); q.lz = damp(q.lz, v.z, 11, dt); cam.up.set(0, 1, 0); cam.position.set(q.px + sx, q.py + sy, q.pz); cam.lookAt(q.lx, q.ly, q.lz); V.cx = v.x; V.cz = v.z; V.yaw = -(Math.atan2(v.z - q.pz, v.x - q.px) + Math.PI / 2); brumer(V); return;
  }
  if (V.tomb) { V.tomb = null; V.yw = v.a; V.pc = pte(c.i) * (Math.cos(c.a) * T.tx[c.i] + Math.sin(c.a) * T.ty[c.i]); V.ey = undefined; }
  V.yw = angleLerp(V.yw, v.a + clamp(c.w * 0.1, -0.16, 0.16), 1 - Math.exp(-5.2 * dt)); const p = pte(c.i) * (Math.cos(v.a) * T.tx[c.i] + Math.sin(v.a) * T.ty[c.i]); V.pc = damp(V.pc, clamp(p, -0.34, 0.34), 3.4, dt);
  const yw = V.yw + e * 0.26, dx = Math.cos(yw), dz = Math.sin(yw), L0 = (haut ? 11.5 : 8.6 - 2.5 * R) + 2.6 * sp + e * 13 + c.len * 0.35, L = L0 * recul(V, v, dx, dz, L0, dt), h = (haut ? 4.6 : 3.3 - 0.95 * R) + 0.5 * sp + e * 9, pc = V.pc * (1 - e); const el = c.el || 0, X = v.x - dx * L, Z = v.z - dz * L; let y = el + h - pc * L * 0.86;
  // jamais dans la pente : ni l'œil, ni le regard jusqu'à la voiture
  for (const [k, m] of [[1, 1.5], [0.66, 1.1], [0.33, 0.5]]) { const g = sol(v.x - dx * L * k, v.z - dz * L * k) + m, b = (g - (el + 1) * (1 - k)) / k; if (b > y) y = b; } V.ey = V.ey === undefined || net ? y : damp(V.ey, y, y > V.ey ? 9 : 5, dt); y = Math.max(V.ey, sol(X, Z) + 0.9);
  const av = 16 + 8 * sp; cam.up.set(0, 1, 0); cam.position.set(X + sx, y + sy, Z); cam.lookAt(v.x + dx * av, el + (c.z || 0) * 0.5 + 0.9 + pc * av * 0.92, v.z + dz * av); V.yaw = -(V.yw + Math.PI / 2); V.cx = v.x + dx * 52; V.cz = v.z + dz * 52; brumer(V);
}
// en ville, l'œil ne recule pas dans les murs : il se rapproche de la voiture
function recul(V, v, dx, dz, L, dt) {
  const W = V.world, C = W.vrai && W.lieu, piste = W.ville ? W.T : null; if (!C?.dansBati) return 1; let f = 1; for (let k = 0.3; k < 1.11; k += 0.1) if (C.dansBati(v.x - dx * L * k, v.z - dz * L * k) && !(piste?.wallAt(v.x - dx * L * k, v.z - dz * L * k) < 1.2)) { f = Math.max(0.34, k - 0.16); break; }
  return (V.rec = damp(V.rec ?? 1, f, f < (V.rec ?? 1) ? 14 : 2, dt));
}
// Sous un parachute, quelle que soit la caméra choisie : de derrière, et le sol où l'on va se poser
export function planeur(V, dt, v) {
  const { cam, T } = V, R = V.world.vrai, net = !V.plane, h = v.c.z || 0, haut = cam.aspect < 1, fov = haut ? 78 : 60; if (net) { V.plane = V.mode3 = true; V.alp = V.perche = V.large = V.haut = false; V.yw = v.a; cam.near = 1; cam.fov = fov; cam.updateProjectionMatrix(); } V.zf = 1; V.intro = 0; if (R) ciel(V).visible = true;
  V.yw = angleLerp(V.yw, v.a, 1 - Math.exp(-3.2 * dt)); const k = clamp01(h / 16), dx = Math.cos(V.yw), dz = Math.sin(V.yw), L = lerp(9, R ? 17 : 12.5, k) * (haut ? 1.3 : 1), y = Math.max(v.y + lerp(2.6, R ? 6.2 : 14, k), T.alt(v.x - dx * L, v.z - dz * L) + 1.2); cam.up.set(0, 1, 0); cam.position.set(v.x - dx * L, y, v.z - dz * L); const w = R ? 12 : lerp(12, 4, k); cam.lookAt(v.x + dx * w, v.y + lerp(1, R ? -4 : -2, k), v.z + dz * w); V.yaw = -(V.yw + Math.PI / 2); V.cx = v.x + dx * 40; V.cz = v.z + dz * 40; if (R) brumer(V); else { const q = V.world.scene.fog; q.near = 80; q.far = 190; }
}
export function quitterPlaneur(V) { V.plane = V.mode3 = false; V.cam.near = 2; V.cam.fov = 34; V.cam.updateProjectionMatrix(); V.hh = V.lx = V.lz = V.lx0 = V.ely = undefined; if (V.ciel) V.ciel.visible = false; }
export function quitterAlpin(V) { V.alp = false; V.mode3 = false; V.tomb = null; V.cam.near = 2; V.cam.fov = 34; V.cam.updateProjectionMatrix(); V.hh = V.lx = V.lz = undefined; if (V.ciel) V.ciel.visible = false; }
// Derrière et en hauteur, comme dans l'ancien rendu. Jamais dans la pente ni dans un immeuble : l'œil monte, ou se rapproche.
export function percher(V, dt, v) {
  const { cam, T } = V, P = cam.position, net = !V.perche, el = v.c.el || 0, sol = T.mont ? T.mont.alt : null, C = V.world.vrai && V.world.lieu, piste = V.world.ville ? V.world.T : null; V.perche = true; if (cam.near !== 2) { cam.near = 2; cam.updateProjectionMatrix(); } ciel(V).visible = true;
  let m = 0; if (sol) for (const [k, h] of [[1, 3], [0.66, 2], [0.33, 1]]) { const g = sol(v.x + (P.x - v.x) * k, v.z + (P.z - v.z) * k) + h, y = el + (P.y - el) * k; m = Math.max(m, (g - y) / k); } V.mnt = net ? m : damp(V.mnt || 0, m, m > (V.mnt || 0) ? 8 : 2, dt); P.y += V.mnt;
  // la piste d'un circuit de rue compte aussi comme bâtie
  let f = 1; if (C?.dansBati) for (let k = 0.25; k < 1.06; k += 0.08) if (C.dansBati(v.x + (P.x - v.x) * k, v.z + (P.z - v.z) * k) && !(piste?.wallAt(v.x + (P.x - v.x) * k, v.z + (P.z - v.z) * k) < 1.2)) { f = Math.max(0.2, k - 0.12); break; } V.avance = net ? f : damp(V.avance ?? 1, f, f < (V.avance ?? 1) ? 10 : 1.6, dt); P.x = lerp(v.x, P.x, V.avance); P.z = lerp(v.z, P.z, V.avance);
  const a = (5 + 5.2 * clamp01(Math.abs(v.c.vf) / 55)) * V.avance + V.intro ** 2 * (3 - 2 * V.intro) * 6; cam.lookAt(v.x + Math.cos(V.yw) * a, el, v.z + Math.sin(V.yw) * a); brumer(V);
}
