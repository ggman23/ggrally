// Reprendre une course en cours : on pose les voitures où elles en étaient, à la bonne vitesse, puis on juge l'arrivée.
import { rng, fmtTime } from './util.js';
import { field, racerById, raceStats } from './data/race.js';
import { DRIVERS } from './data/drivers.js';
import { placeById } from './data/places.js';
import { momentById, PRIME_M } from './data/moments.js';

// les engagés : le joueur à sa place, les autres dans la même voiture, un peu plus ou un peu moins vifs
export function engagesM(m, moi, seed = 7) {
  const R = rng(seed), big = !!placeById(m.lieu).big, car = racerById(m.car), st = raceStats(car, {}, big), D = field(DRIVERS, m.av.length + m.ar.length, R), une = (d, i, avant) => { const k = m.k * (avant ? 1 : 1), s = { ...st }; for (const q of ['vmax', 'acc', 'grip']) s[q] = st[q] * (q === 'vmax' ? 0.5 + 0.5 * k : k); return { did: d.id, name: d.name, color: d.color, color2: d.helmet[1], pattern: d.helmet[3], num: 11 + R.int(0, 80), car: (m.eux && racerById(m.eux[avant ? i : i - 1])) || car, up: {}, stats: s, skill: m.sk[0] + (m.sk[1] - m.sk[0]) * R(), aggr: 0.45, slot: i }; };
  const L = D.map((d, i) => une(d, i < m.av.length ? i : i + 1, i < m.av.length)); L.splice(m.av.length, 0, { ...moi, car, up: {}, stats: { ...st }, slot: m.av.length }); return L;
}
export const optionsM = (m, seed) => ({ mode: 'course', seed, countdown: 3.2, rubber: 0.35, sansBoost: !!m.sans, wet: m.pluieS || 0, endurance: m.pneus || m.essence || m.pluie ? { weather: 'sec', seed, tank: 1.6 } : null, fin: m.casse ? { degats: true } : null });
// une fois la course construite : chacun à son endroit, lancé
export function poser(r, m) {
  const T = r.track, n = T.n, P = r.player, i0 = r.ligne && T.mont ? Math.round(T.mont.dep + m.de * (T.mont.fin - T.mont.dep)) : Math.round(m.de * n), V = P.ai.prof, vit = (i) => Math.min(V[((i % n) + n) % n], P.st.vmax * 0.96) * 0.94, loin = (g) => { let i = i0, t = Math.abs(g); const s = g < 0 ? -1 : 1; while (t > 0) { t -= T.ds / Math.max(4, vit(i)); i += s; } return i; };
  const O = [...m.av.slice().reverse(), 0, ...m.ar.map((g) => -g)]; r.racers.slice().sort((a, b) => a.slot - b.slot).forEach((c, k) => { const i = loin(O[k]), s = i * T.ds, cote = c === P ? 0 : (k % 2 ? 1 : -1) * 0.6, q = T.at(s, T.line[((i % n) + n) % n] * 0.8 + cote), v = vit(i); Object.assign(c, { x: q.x, y: q.y, a: q.a, px: q.x, py: q.y, pa: q.a, i: q.i, base: s, prog: s, vx: Math.cos(q.a) * v, vy: Math.sin(q.a) * v, vf: v, lap: Math.max(0, Math.floor(s / T.len)), nitro: m.sans ? 0 : 70 }); if (T.el) c.el = T.elAt(q.i, q.x, q.y); c.ai.lane = 0; c.lapStart = 0; });
  if (r.endu) { const E = r.endu; E.sky = m.pluie ? [[-20, 9e3, m.pluie]] : []; E.rain = E.rainAt(0); E.water = E.rain; r.wet = E.water; const tours = (m.tours - m.de) * T.len; E.tankLen = tours / 1; for (const c of r.racers) { const moi = c === P; c.tyre = moi && m.pneus ? m.pneus[0] : m.leurs || (m.pluie > 0.3 ? 'inter' : 'medium'); c.wear = moi && m.pneus ? m.pneus[1] : 0.3; c.tank = moi && m.essence ? m.essence : 1.35; c.plan = { tyre: c.tyre, fuel: 1, fix: true }; } E.total = r.laps * T.len; E.think = () => {}; E.grips(); }
  if (m.casse && P.dg) Object.assign(P.dg, m.casse); r.rank(); r.moment = m; r.tour0 = Math.max(0, (m.sur || m.tours) - m.tours); return r;
}
const tenu = (q, r, w) => { const p = r.player; if (!p.finished || p.dead) return false; if (q.temps) return p.finishTime <= q.temps; if (q.place) return p.pos <= q.place; if (q.propre) return w.propre; if (q.ecart) { const o = r.order[1]; return p.pos === 1 && (!o || !o.finished || o.finishTime - p.finishTime >= q.ecart); } return false; };
export const dire = (q) => (q.temps ? `Finir en moins de ${fmtTime(q.temps).replace(/0+$/, '')}` : q.place ? (q.place === 1 ? 'Gagner' : `Finir ${q.place === 2 ? 'deuxième' : q.place === 3 ? 'troisième' : `${q.place}e`} ou mieux`) : q.propre ? 'Sans toucher personne ni le moindre mur' : `Avec ${String(q.ecart).replace('.', ',')} s d'avance`);
// le verdict : l'objectif, puis l'exploit, qui ne compte que si l'objectif est rempli
export function juger(m, r, w) { const a = tenu(m.but, r, w), b = a && tenu(m.plus, r, w); return [a, b]; }
export function noterM(p, id, ok) { p.moments ||= {}; const v = p.moments[id] | 0, n = v | (ok[0] ? 1 : 0) | (ok[1] ? 2 : 0); let g = 0; for (let i = 0; i < 2; i++) if (n & (1 << i) && !(v & (1 << i))) g += PRIME_M[i]; if (n) p.moments[id] = n; p.cash += g; return { avant: v, etat: n, gain: g }; }
export const cleanMoments = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, v]) => momentById(k) && Number.isInteger(v) && v > 0 && v < 4));
export const joindreMoments = (a = {}, b = {}) => { const o = { ...a }; for (const [k, v] of Object.entries(b)) o[k] = (o[k] || 0) | v; return o; };
