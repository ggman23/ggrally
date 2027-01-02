// Un joueur de bois pour les sports : il joue simplement, sans adresse particulière, avec les mêmes commandes que nous.
import { clamp, wrapAngle } from '../js/util.js';
import { FLIP } from '../js/data/sports.js';
const vers = (c, x, y, v = 99) => { const d = wrapAngle(Math.atan2(y - c.y, x - c.x) - c.a); c.ctl.steer = clamp(d * 3, -1, 1); c.ctl.gas = c.vf < v ? 1 : 0; c.ctl.brake = c.vf > v + 2 ? 1 : 0; c.ctl.turbo = false; };
export function pilote(r, g) {
  const c = r.player, k = c.ctl; k.gas = k.brake = k.steer = 0; k.fire = k.turbo = false; if (r.countdown > 0) return;
  switch (g.constructor.name) {
    case 'Tirs': if (g.tireur === c) { if (g.st === 'elan') { const b = g.b, u = Math.atan2(g.gw * 0.55 * (g.k % 4 < 2 ? 1 : -1) - b.y, g.gx - b.x), d = Math.hypot(b.x - c.x, b.y - c.y); vers(c, b.x - Math.cos(u) * (c.len / 2 + b.r + d * 0.45), b.y - Math.sin(u) * (c.len / 2 + b.r + d * 0.45)); if (d < 7) vers(c, b.x, b.y); } } else if (g.st === 'vol' && g.t > 0.25) { const y = g.b.y + g.b.vy * Math.max(0, (c.x - g.b.x) / Math.max(5, g.b.vx)); k.gas = y < c.y - 1 ? 1 : 0; k.brake = y > c.y + 1 ? 1 : 0; } break;
    case 'Boules': if (!c.auto && g.st === 'elan') { const D = g.but.x - g.q.ligne + c.len / 2, v = Math.sqrt(2 * g.q.mu * D) * (1 + Math.sin(r.time * 7) * 0.04); vers(c, g.but.x, g.but.y, v); } break;
    case 'Golf': case 'Billard': if (g.st === 'vise' && !c.auto) { // il vise en deux temps, puis lâche la jauge au bon moment
      const C = g.coup?.(), q = !C && g.but(), a = C ? C.a : Math.atan2(q[1] - g.b.y, q[0] - g.b.x), e = wrapAngle(a - g.ang), v = C ? C.v * 1.05 : 7 + Math.hypot(q[0] - g.b.x, q[1] - g.b.y) * 0.55, p0 = clamp(v / g.VB, 0.06, 0.97);
      if (Math.abs(e) > 0.006 && !g.arme) k.steer = Math.sign(e) * (Math.abs(e) > 0.12 ? 1 : 0.4); else k.gas = g.lacher ? 0 : g.arme && g.p >= p0 ? 0 : 1; } break;
    case 'Flipper': { if (c.x < -33 && c.x > -53 && c.vx < 3 && Math.abs(c.y) < 14 && Math.abs(c.y) > 1.5) { const s = Math.sign(c.y), pres = c.x + c.vx * 0.09 < FLIP.pivot[0] - (FLIP.pivot[1] - Math.abs(c.y)) * 0.55 + 2.6; if (pres) c.tenu = (c.tenu || 0) + 1 / 120; k.steer = pres && c.tenu < 0.4 ? s : 0; if (c.tenu > 0.7) c.tenu = 0; } break; }
    // il suit la balle la plus basse avec un peu de retard, et vise mal
    case 'Briques': { const b = g.balles.filter((q) => q.vx < 0 || q.colle).sort((p, q) => p.x - q.x)[0]; c.but ??= 0; c.ecart = (c.ecart ?? 0) + (Math.sin(r.time * 1.7) * 1.5 - (c.ecart ?? 0)) * 0.02; if (b && b.x < 3) c.but = b.y; const d = c.but + c.ecart - c.y; k.steer = Math.abs(d) < 0.5 ? 0 : clamp(d * 0.35, -1, 1); k.fire = true; break; }
    case 'Stand': { const q = g.cibles.find((e) => e.on && e.g !== 'civil' && e.x > c.x + 6), civ = g.cibles.some((e) => e.on && e.g === 'civil' && e.x > c.x && e.x < c.x + 50 && Math.abs(e.y - c.y) < 2.4); vers(c, c.x + 22, q ? q.y : 0, 22); k.fire = !!q && !civ && q.x - c.x < 42 && Math.abs(q.y - c.y - Math.tan(c.a) * (q.x - c.x)) < 1.1; break; }
    case 'Froussard': if (g.st === 'course') { const reste = 150 - g.nez(c), d = c.vf ** 2 / (2 * (c.st.brk || 46) * g.sol[1]); if (!c.fr && d * 1.12 + 3 > reste) c.fr = 1; k.gas = c.fr ? 0 : 1; k.brake = c.fr && c.vf > 0.4 ? 1 : 0; k.steer = clamp(-wrapAngle(c.a) * 2, -1, 1); } else c.fr = 0; break;
  }
}
