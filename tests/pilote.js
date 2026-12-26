// Pilotes de contrôle pour les tests : un cerveau par type de partie.
import { Lecon } from '../js/lecon.js';
import { Adresse } from '../js/games.js';
import { steerTo, Streets } from '../js/cops.js';
import { drive } from '../js/ai.js';

// va à un point par les rues ou le long de la piste, et s'y arrête
function rejoindre(r, c, dt, q, arret) {
  const T = r.track, d = Math.hypot(q.x - c.x, q.y - c.y); if (T.arena) { const st = (r.streets ||= new Streets(T)); if (r.pc !== q.x + q.y * 7) { r.pc = q.x + q.y * 7; r.pf = st.field(q.x, q.y); } const [x, y] = d < 9 ? [q.x, q.y] : st.next(r.pf, c.x, c.y, 5); steerTo(r, c, dt, x, y, arret && d < 26 ? Math.max(3.5, Math.sqrt(d) * 2.6 - 2) : 15, { slow: 8 }); return; }
  const j = T.nearestIdx(q.x, q.y), n = T.n; let di = j - c.i; if (di > n / 2) di -= n; if (di < -n / 2) di += n; const s = Math.sign(di) || 1, av = Math.max(4, Math.round((6 + Math.abs(c.vf) * 0.5) / T.ds)), k = Math.abs(di) < av ? j : (c.i + s * av + n) % n; const [x, y] = Math.abs(di) < av ? [q.x, q.y] : [T.px[k], T.py[k]]; steerTo(r, c, dt, x, y, arret && d < 40 ? Math.max(3.5, Math.sqrt(d) * 2.8 - 2) : Math.min(c.ai.prof[c.i] * 0.8, 24), { slow: 8 });
}
export function cerveau(r) {
  const R = r.rules, g = R?.game; if (g instanceof Lecon) return Lecon.auto(R); if (g instanceof Adresse) return Adresse.auto(R);
  if (R?.goal === 'colis') return (q, c, dt) => rejoindre(q, c, dt, R.dest, true); if (R?.goal === 'butin') return (q, c, dt) => rejoindre(q, c, dt, R.cargo ? R.stash : R.bag, false);
  if (R?.goal === 'jetons') return (q, c, dt) => { let b = null, bd = 1e9; for (const p of q.pickups) if (p.on && p.kind === 'jeton') { const d = Math.hypot(p.x - c.x, p.y - c.y); if (d < bd) { bd = d; b = p; } } if (b) rejoindre(q, c, dt, b, false); };
  if (R?.goal === 'police') return (q, c, dt) => { const f = R.runner.cur; if (!f || f.out) return drive(q, c, dt); const d = Math.hypot(f.x - c.x, f.y - c.y); if (q.track.arena && d > 24) return rejoindre(q, c, dt, f, false); if (d < 13) steerTo(q, c, dt, f.x + f.vx * 0.12, f.y + f.vy * 0.12, 60, { slow: 14, turbo: true }); else { drive(q, c, dt); c.ctl.turbo = c.nitro > 10 && c.vf < c.ai.prof[c.i] * 0.9; if (c.vf < c.ai.prof[c.i] * 1.06) { c.ctl.gas = 1; c.ctl.brake = 0; } } };
  return null;
}
export const auto = (r) => { r.player.auto = true; const b = cerveau(r); if (b) r.player.brain = b; return r; };
