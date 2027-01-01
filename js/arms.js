// Arsenal : une arme spéciale par voiture, sur la touche « Mine ». `c.mines` en compte les charges.
import { clamp, wrapAngle } from './util.js';
import { ailleurs } from './ouvrages.js';

export const ARMS = {
  mine: { name: 'Mines', court: 'Mine', n: 4, cd: 0.7, desc: 'Larguées derrière toi, elles attendent le premier curieux.' },
  missile: { name: 'Missiles', court: 'Missile', n: 3, cd: 1.1, desc: 'Suit la voiture la plus proche devant toi.' },
  huile: { name: 'Huile', court: 'Huile', n: 4, cd: 0.9, desc: 'Une flaque derrière toi : ceux qui suivent partent en glissade.' },
  fumee: { name: 'Fumigènes', court: 'Fumée', n: 3, cd: 1.6, desc: 'Un nuage opaque : plus personne ne te vise ni ne te suit.' },
  onde: { name: 'Onde de choc', court: 'Onde', n: 3, cd: 1.4, desc: 'Repousse d\'un coup tout ce qui te colle.' },
  belier: { name: 'Bélier', court: 'Bélier', n: 3, cd: 2.6, desc: 'Deux secondes de charge : tu passes, eux non.' },
  tourelle: { name: 'Tourelle arrière', court: 'Tourelle', n: 3, cd: 5, desc: 'Cinq secondes de tir automatique sur ce qui te suit.' },
  harpon: { name: 'Harpon', court: 'Harpon', n: 4, cd: 1.6, desc: 'Accroche la voiture de devant : elle ralentit, tu bondis.' },
};
export const ARM_IDS = Object.keys(ARMS);
// pouvoir propre à chaque silhouette, quand la règle « pouvoir » est choisie : il se recharge tout seul
const POWER = { pickup: 'belier', tow: 'belier', truck: 'belier', fire: 'onde', rtruck: 'belier', bus: 'belier', moisson: 'onde', van: 'fumee', glaces: 'huile', suv: 'belier', muscle: 'tourelle', proto: 'missile', super: 'harpon', rally: 'huile', wrc: 'harpon', groupb: 'onde', formula: 'missile', formula80: 'fumee', lmp: 'missile', groupc: 'tourelle', city: 'fumee', deuche: 'fumee', moto: 'missile', sidecar: 'tourelle', remorque: 'huile', buggy: 'huile', raid: 'onde' };
const FAMILLE = { montagne: 'missile', rallye: 'onde', raid: 'belier', endu: 'tourelle', gt: 'harpon', f1: 'missile' }; // pour les silhouettes des voitures d'époque
export const powerOf = (car) => POWER[car.body] || (car.liv && FAMILLE[car.cls]) || 'mine';

const ahead = (r, c, range, tol) => { let best = null, bs = 1e9; for (const o of r.cars) { if (o === c || o.dead || o.out || o.finished || o.pit || r.friends(o, c) || r.separe(o, c)) continue; const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy); if (d > range || r.smoked(o.x, o.y, o.el)) continue; const e = Math.abs(wrapAngle(Math.atan2(dy, dx) - c.a)); if (e > tol) continue; const s = d * (1 + e * 2); if (s < bs) { bs = s; best = o; } } return best; };

export function special(r, c) {
  const k = c.arme || 'mine', A = ARMS[k]; if (c.mineCd > 0 || c.mines <= 0 || c.air) return; const ca = Math.cos(c.a), sa = Math.sin(c.a), bx = c.x - ca * (c.len * 0.5 + 0.9), by = c.y - sa * (c.len * 0.5 + 0.9), i = c.i, el = c.el; let ok = true;
  if (k === 'mine') { r.mines.push({ x: bx, y: by, t: 0, by: c, i, el }); r.emit('minedrop', { x: bx, y: by, car: c }); }
  else if (k === 'missile') { const t = ahead(r, c, 95, 0.6), v = 34 + Math.max(0, c.vf); r.missiles.push({ x: c.x + ca * (c.len * 0.5 + 0.7), y: c.y + sa * (c.len * 0.5 + 0.7), a: c.a, v, t: 3.2, by: c, o: t, i, el }); r.emit('missile', { car: c, x: c.x, y: c.y }); }
  else if (k === 'huile') { r.slicks.push({ x: bx - ca * 1.6, y: by - sa * 1.6, r: 3, t: 22, by: c, own: 1.2, i, el }); r.emit('huile', { car: c, x: bx, y: by }); }
  else if (k === 'fumee') { r.smokes.push({ x: bx, y: by, r: 7.5, t: 6.5, by: c, i, el }); r.emit('fumee', { car: c, x: bx, y: by }); }
  else if (k === 'onde') { r.emit('onde', { car: c, x: c.x, y: c.y, r: 14 }); for (const o of r.cars) { if (o === c || o.out) continue; const f = r.blast(o, c.x, c.y, 14, 25, c, el); if (f && !r.friends(o, c)) r.damage(o, 11 * f, c, 'onde'); } for (const q of r.things) { if (ailleurs(c, q)) continue; const dx = q.x - c.x, dy = q.y - c.y, d = Math.hypot(dx, dy) || 1; if (d < 14 && !q.fixed) { const f = (1 - d / 14) * 22 / Math.max(0.3, Math.sqrt(q.m)); q.vx += (dx / d) * f; q.vy += (dy / d) * f; q.down ||= q.falls; q.live = true; } } }
  else if (k === 'belier') { c.ram = 2.2; r.emit('belier', { car: c, x: c.x, y: c.y }); }
  else if (k === 'tourelle') { c.tur = 5; r.emit('tourelle', { car: c, x: c.x, y: c.y }); }
  else if (k === 'harpon') { const o = ahead(r, c, 42, 0.42); if (!o) { ok = false; c.mineCd = 0.35; if (c.isPlayer) r.emit('vide', { car: c }); } else { c.hook = { o, t: 1.5 }; r.damage(o, 5, c, 'harpon'); r.emit('harpon', { car: c, o, x: o.x, y: o.y }); } }
  if (ok) { c.mineCd = A.cd; c.mines--; c.recharge = 0; }
}

// tir d'une voiture artificielle : dépend de qui est devant, derrière ou collé
export function wantsSpecial(r, c) {
  const k = c.arme || 'mine', R = r.R; if (c.mines <= 0 || c.mineCd > 0 || r.time < 6) return false; let back = 0, close = 0; const ca = Math.cos(c.a), sa = Math.sin(c.a);
  for (const o of r.cars) { if (o === c || o.dead || o.out || r.friends(o, c) || ailleurs(o, c)) continue; const dx = o.x - c.x, dy = o.y - c.y, u = dx * ca + dy * sa, v = Math.abs(-dx * sa + dy * ca); if (u < -5 && u > -20 && v < 3) back++; if (Math.hypot(dx, dy) < 8) close++; }
  if (k === 'mine' || k === 'huile' || k === 'fumee' || k === 'tourelle') return back > 0 && R() < 0.12 * (c.aggr ?? 0.5) + 0.02; if (k === 'onde') return close > 0 && R() < 0.1 * close; const t = ahead(r, c, k === 'harpon' ? 34 : k === 'belier' ? 16 : 60, k === 'belier' ? 0.2 : 0.3); return !!t && R() < 0.05 + 0.08 * (c.aggr ?? 0.5) * (t.isPlayer ? r.heat : 1);
}

const CIRC = [-1, 0, 1];
export function stepArms(r, dt) {
  const T = r.track;
  for (const c of r.cars) {
    if (c.out) continue; if (c.oil > 0) c.oil -= dt; if (c.ram > 0) c.ram -= dt; if (c.flat > 0) c.flat -= dt;
    if (r.power && !c.npc && !c.dead && c.mines < 1 && (c.recharge = (c.recharge || 0) + dt) > 11) { c.mines = 1; c.recharge = 0; if (c.isPlayer) r.emit('pret', { car: c }); }
    if (c.hook) { const h = c.hook, o = h.o, dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy) || 1; h.t -= dt; if (h.t <= 0 || o.dead || o.out || c.dead || d > 60 || d < 4) c.hook = null; else { const f = 34 * dt; c.vx += (dx / d) * f / Math.sqrt(c.st.mass); c.vy += (dy / d) * f / Math.sqrt(c.st.mass); o.vx -= (dx / d) * f / o.st.mass; o.vy -= (dy / d) * f / o.st.mass; } }
    if (c.tur > 0) { c.tur -= dt; c.turCd = (c.turCd || 0) - dt; if (c.turCd <= 0 && !c.dead) { let b = null, bd = 42; for (const o of r.cars) { if (o === c || o.dead || o.out || r.friends(o, c) || r.separe(o, c) || r.smoked(o.x, o.y, o.el)) continue; const dx = o.x - c.x, dy = o.y - c.y, d = Math.hypot(dx, dy); if (d < bd && dx * Math.cos(c.a) + dy * Math.sin(c.a) < 1) { b = o; bd = d; } } if (b) { c.turCd = 0.09; const a = Math.atan2(b.y + b.vy * bd / 140 - c.y, b.x + b.vx * bd / 140 - c.x) + (r.R() - 0.5) * 0.06, x = c.x + Math.cos(a) * 1.2, y = c.y + Math.sin(a) * 1.2; r.bullets.push({ x, y, px: x, py: y, vx: Math.cos(a) * 140, vy: Math.sin(a) * 140, t: 0.36, by: c, d: 2.1, z: 1.5 + c.z, i: c.i, el: c.el }); r.emit('shot', { car: c, x, y, a, back: true }); } } }
  }
  for (let i = r.missiles.length - 1; i >= 0; i--) {
    const m = r.missiles[i]; m.t -= dt; m.v = Math.min(m.v + 60 * dt, m.vm || 92); if (m.o && (m.o.dead || m.o.out || r.separe(m.o, m) || r.smoked(m.o.x, m.o.y, m.o.el))) m.o = null; m.px = m.x; m.py = m.y;
    if (m.o) { const e = wrapAngle(Math.atan2(m.o.y + m.o.vy * 0.12 - m.y, m.o.x + m.o.vx * 0.12 - m.x) - m.a); m.a += clamp(e, -(m.tr || 3.1) * dt, (m.tr || 3.1) * dt); }
    m.x += Math.cos(m.a) * m.v * dt; m.y += Math.sin(m.a) * m.v * dt; if (T.el) r.suivre(m); let hit = m.t <= 0 || r.mur(m) > 0.6; if (!hit) for (const c of r.cars) if (c !== m.by && !c.out && !c.dead && !ailleurs(c, m) && (c.lourd ? CIRC.some((o) => (m.x - c.x - Math.cos(c.a) * c.off * o) ** 2 + (m.y - c.y - Math.sin(c.a) * c.off * o) ** 2 < (c.r + 0.7) ** 2) : (c.x - m.x) ** 2 + (c.y - m.y) ** 2 < (c.r + 0.9) ** 2 + 1)) { hit = c; break; }
    if (hit) { r.missiles.splice(i, 1); r.emit('boom', { x: m.x, y: m.y, el: m.el, big: false }); for (const c of r.cars) { if (c.out) continue; const f = r.blast(c, m.x, m.y, 6, 13, m.by, m.el); if (f || hit === c) r.damage(c, (c === m.by ? 8 : m.d || 32) * (c.lourd && hit === c ? 1 : f), m.by, 'missile', m.x, m.y); } }
  }
  for (let i = r.slicks.length - 1; i >= 0; i--) { const q = r.slicks[i]; q.t -= dt; if (q.own > 0) q.own -= dt; if (q.t <= 0) { r.slicks.splice(i, 1); continue; } for (const c of r.cars) if (!c.out && !c.air && !(c === q.by && q.own > 0) && !ailleurs(c, q) && (c.x - q.x) ** 2 + (c.y - q.y) ** 2 < q.r * q.r) { if (!(c.oil > 0) && Math.abs(c.vf) > 9) c.spin += (r.R() - 0.5) * 3.4; c.oil = 0.55; } }
  for (let i = r.smokes.length - 1; i >= 0; i--) { const q = r.smokes[i]; q.t -= dt; if (q.t <= 0) r.smokes.splice(i, 1); }
}
