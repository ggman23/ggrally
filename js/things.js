// Petits objets que l'on pousse : cônes, quilles, ballon, rochers, fûts.
import { clamp } from './util.js';
import { ailleurs } from './ouvrages.js';

export const KINDS = {
  cone: { r: 0.34, m: 0.03, falls: true, drag: 3.2, e: 0.2 },
  quille: { r: 0.62, m: 0.16, falls: true, drag: 1.5, e: 0.5, h: 2.9 },
  ballon: { r: 1.75, m: 0.24, ball: true, lift: 0.24, drag: 0.28, e: 0.78 },
  boule: { r: 1.5, m: 1.15, ball: true, lift: 0, drag: 0.1, e: 0.35 },
  palet: { r: 1.3, m: 0.2, ball: true, lift: 0, drag: 0.13, e: 0.74, h: 0.8 },
  balle: { r: 0.95, m: 0.17, ball: true, lift: 0.015, drag: 0.55, e: 0.62 },
  bille: { r: 1.35, m: 0.35, ball: true, lift: 0, drag: 0.32, e: 0.8, ec: 0.93 },
  cochonnet: { r: 0.55, m: 0.05, drag: 1.3, e: 0.3 },
  rocher: { r: 1.35, m: 2.6, drag: 3.5, e: 0.15 },
  aspi: { r: 3, m: 9, drag: 9, e: 0.35, h: 1.4 },
  fut: { r: 0.62, m: 0.35, drag: 0.5, e: 0.4, rolls: true },
};
export function thing(kind, x, y, o = {}) { const K = KINDS[kind]; return { kind, x, y, z: 0, px: x, py: y, pz: 0, vx: 0, vy: 0, vz: 0, ...K, down: false, live: false, spin: 0, a: 0, x0: x, y0: y, ...o }; }

const CIRC = [-1, 0, 1], N = { x: 0, y: 0 };
export function stepThings(r, dt) {
  const L = r.things, T = r.track, cars = r.cars; if (!L.length) return;
  for (const q of L) {
    q.px = q.x; q.py = q.y; q.pz = q.z; if (q.gone) continue; if (T.el && (q.live || q.el === undefined)) r.suivre(q); if (q.fall > 0) { q.fall -= dt; q.z = Math.max(0, q.fall) ** 2 * 40; if (q.fall <= 0) { q.z = 0; r.emit('impact', { x: q.x, y: q.y }); } continue; }
    for (const c of cars) {
      if (c.out || c === q.sans || ailleurs(c, q)) continue; const dx = q.x - c.x, dy = q.y - c.y, R = c.len * 0.5 + q.r + 1; if (dx * dx + dy * dy > R * R || q.z > 2.2 + c.z || c.z > q.z + (q.h || q.r * 2)) continue; const ca = Math.cos(c.a), sa = Math.sin(c.a); let best = 0, nx = 0, ny = 0;
      for (const o of CIRC) { const ex = q.x - c.x - ca * c.off * o, ey = q.y - c.y - sa * c.off * o, d = Math.hypot(ex, ey), p = c.r + q.r - d; if (p > best) { best = p; nx = d ? ex / d : 1; ny = d ? ey / d : 0; } }
      if (!best) continue; const mc = c.st.mass * (c.ram > 0 ? 3 : 1), mq = q.fixe ? 1e4 : q.down ? q.m * 0.6 : q.m, im = 1 / mc + 1 / mq; q.x += nx * best * (1 / mq) / im; q.y += ny * best * (1 / mq) / im; c.x -= nx * best * (1 / mc) / im; c.y -= ny * best * (1 / mc) / im;
      const vn = (q.vx - c.vx) * nx + (q.vy - c.vy) * ny; if (vn >= 0) continue; const J = (-(1 + q.e) * vn) / im; q.vx += (J / mq) * nx; q.vy += (J / mq) * ny; c.vx -= (J / mc) * nx; c.vy -= (J / mc) * ny; const v = -vn;
      if (q.ball) { q.vz += Math.min(9, v * q.lift); const s = Math.hypot(q.vx, q.vy), m = 62; if (s > m) { q.vx *= m / s; q.vy *= m / s; } q.last = c; }
      if (v > 0.6) { if (q.falls && !q.down && v > (q.kind === 'cone' ? 0.6 : 2)) { q.down = true; q.dir = Math.atan2(q.vy, q.vx); q.vz = Math.min(6, v * 0.25); r.emit('chute', { q, car: c, x: q.x, y: q.y }); } r.emit('pousse', { q, car: c, x: q.x, y: q.y, v }); if (q.kind === 'rocher' && v > 6) r.damage(c, (v - 6) * (q.deg ?? 1.1), null, 'rocher'); }
      q.live = true;
    }
  }
  // chocs entre objets
  for (let i = 0; i < L.length; i++) { const A = L[i]; if (!A.live || A.gone || A.fall > 0) continue; for (let j = 0; j < L.length; j++) { if (i === j) continue; const B = L[j]; if (B.gone || B.fall > 0 || (B.live && j < i) || Math.abs(A.z - B.z) > A.r + B.r || ailleurs(A, B)) continue; const dx = B.x - A.x, dy = B.y - A.y, ra = A.r * (A.kind === 'quille' && A.down ? 1.7 : 1), rb = B.r * (B.kind === 'quille' && B.down ? 1.7 : 1), d = Math.hypot(dx, dy); if (d >= ra + rb || !d) continue; const nx = dx / d, ny = dy / d, p = ra + rb - d, im = 1 / A.m + 1 / B.m, ec = Math.min(A.ec ?? 0.6, B.ec ?? 0.6); A.x -= nx * p * (1 / A.m) / im; A.y -= ny * p * (1 / A.m) / im; B.x += nx * p * (1 / B.m) / im; B.y += ny * p * (1 / B.m) / im; const vn = (B.vx - A.vx) * nx + (B.vy - A.vy) * ny; if (vn >= 0) continue; const J = (-(1 + ec) * vn) / im; A.vx -= (J / A.m) * nx; A.vy -= (J / A.m) * ny; B.vx += (J / B.m) * nx; B.vy += (J / B.m) * ny; B.live = true; if (B.falls && !B.down && -vn > 1.1) { B.down = true; B.dir = Math.atan2(B.vy, B.vx); B.vz = 1; r.emit('chute', { q: B, car: null, x: B.x, y: B.y }); } if (A.falls && !A.down && -vn > 1.1) { A.down = true; A.dir = Math.atan2(A.vy, A.vx); r.emit('chute', { q: A, car: null, x: A.x, y: A.y }); } } }
  for (const q of L) {
    if (!q.live || q.gone || q.fall > 0) continue; const f = Math.exp(-(q.z > 0.05 ? 0.08 : q.rolls ? 0.12 : q.drag) * dt); q.vx *= f; q.vy *= f; q.x += q.vx * dt; q.y += q.vy * dt; const s = Math.hypot(q.vx, q.vy); q.spin += (s / q.r) * dt; if (s > 0.3) q.a = Math.atan2(q.vy, q.vx);
    if (q.z > 0 || q.vz > 0) { q.vz -= 26 * dt; q.z += q.vz * dt; if (q.z <= 0) { q.z = 0; if (q.ball && q.vz < -2) { q.vz *= -0.62; r.emit('rebond', { x: q.x, y: q.y, v: q.vz }); } else q.vz = 0; } }
    const pen = r.mur(q) + q.r; if (pen > 0 && !(q.free > 0)) { if (T.murAt) T.murNormal(q.i, q.x, q.y, N); else T.wallNormal(q.x, q.y, N); q.x -= N.x * pen; q.y -= N.y * pen; const vn = q.vx * N.x + q.vy * N.y; if (vn > 0) { q.vx -= N.x * vn * (1 + q.e); q.vy -= N.y * vn * (1 + q.e); if (q.ball && vn > 5) r.emit('rebond', { x: q.x, y: q.y, v: vn }); } }
    if (s < 0.12 && q.z <= 0 && !q.ball) { q.vx = q.vy = 0; q.live = false; } q.vx = clamp(q.vx, -90, 90); q.vy = clamp(q.vy, -90, 90);
  }
}
