// Pilotes artificiels : suivi de trajectoire, dépassements, tir, bonus, dégagement.
import { clamp, wrapAngle } from './util.js';

// Vitesse maximale tenable en chaque point, avec anticipation du freinage.
export function makeProfile(T, st, skill) {
  const n = T.n, v = new Float32Array(n), g = st.grip * (0.62 + 0.36 * skill);
  for (let i = 0; i < n; i++) v[i] = Math.min(st.vmax * 1.3, Math.sqrt(g / Math.max(0.002, T.lk[i])));
  const br = 30 * (0.75 + 0.25 * skill);
  for (let p = 0; p < 2; p++) for (let i = n - 1; i >= 0; i--) {
    const j = (i + 1) % n; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * br * T.ds));
  }
  return v;
}

export function drive(race, c, dt) {
  const T = race.track, A = c.ai, ctl = c.ctl, n = T.n, i = c.i;
  const vf = c.vf, skill = c.skill ?? 0.9;
  A.think -= dt; A.fireT -= dt;
  const P = race.player;

  if (A.think <= 0) {
    A.think = 0.14 + race.R() * 0.12;
    // élastique léger autour du joueur : les courses restent disputées
    if (P && P !== c && !P.dead && race.rubber) {
      const gap = c.prog - P.prog;
      c.band = 1 + clamp(-gap / 140, -0.11, 0.07) * race.rubber;
    }
    const lim = T.hw[i] - 1.7, base = T.line[(i + 8) % n];
    let lane = 0;
    // bonus à portée
    if (!c.finished) {
      let bs = 0;
      for (const p of race.pickups) {
        if (!p.on || p.big) continue;
        const dx = p.x - c.x, dy = p.y - c.y, ahead = dx * Math.cos(c.a) + dy * Math.sin(c.a);
        if (ahead < 5 || ahead > 34) continue;
        const want = p.kind === 'fix' ? 1.6 - (c.hp / c.hpMax) * 1.4 : p.kind === 'ammo' ? 1 - c.ammo / 100 : p.kind === 'nitro' ? 0.7 - c.nitro / 160 : 0.45;
        const pi = Math.round(p.s / T.ds) % n, o = T.offsetAt(pi, p.x, p.y), cost = Math.abs(o - T.line[pi]) / 9;
        const sc = want - cost;
        if (sc > bs) { bs = sc; lane = o - T.line[pi]; }
      }
    }
    // obstacles : voitures plus lentes, épaves, mines
    const my = T.offsetAt(i, c.x, c.y);
    const avoid = (x, y, w, slow) => {
      const dx = x - c.x, dy = y - c.y, ahead = dx * Math.cos(c.a) + dy * Math.sin(c.a);
      if (ahead < 1.5 || ahead > 8 + slow * 0.8) return;
      const oi = T.track(i, x, y), oo = T.offsetAt(oi, x, y);
      if (Math.abs(oo - (base + lane)) > w + 1.6) return;
      const left = oo - w - 1.5, right = oo + w + 1.5;
      const pick = right > lim ? left : left < -lim ? right : Math.abs(left - my) < Math.abs(right - my) ? left : right;
      lane = pick - base;
    };
    for (const o of race.cars) {
      if (o === c) continue;
      if (o.dead) avoid(o.x, o.y, 1.6, Math.max(6, vf));
      else if (vf > o.vf + 0.5 && !(c.aggr > 0.7 && c.hp > c.hpMax * 0.5 && A.seed < 0.5)) avoid(o.x, o.y, 1.3, (vf - o.vf) * 1.5 + 4);
    }
    if (skill > 0.76) for (const m of race.mines) avoid(m.x, m.y, 1.2, vf);
    if (T.iceSpots && skill > 0.8) for (const q of T.iceSpots) avoid(q.x, q.y, q.r * 0.6, vf);
    A.laneT = clamp(base + lane, -lim, lim) - base;

    // armes
    if (!c.finished) {
      const tg = race.targetFor(c, 34 + 14 * skill);
      if (tg && c.ammo > 0 && race.R() < (0.25 + 0.7 * c.aggr) * (tg === P ? race.heat : 1)) A.fireT = 0.15 + race.R() * 0.5 * c.aggr;
      ctl.mine = false;
      if (c.mines > 0 && race.time > 8 && race.R() < 0.1 * c.aggr) {
        for (const o of race.cars) if (o !== c && !o.dead) {
          const dx = o.x - c.x, dy = o.y - c.y, b = -(dx * Math.cos(c.a) + dy * Math.sin(c.a));
          if (b > 5 && b < 18 && Math.abs(-dx * Math.sin(c.a) + dy * Math.cos(c.a)) < 3) ctl.mine = true;
        }
      }
    }
  }
  A.lane += clamp(A.laneT - A.lane, -6.5 * dt, 6.5 * dt);
  ctl.fire = A.fireT > 0 && !c.finished;

  const look = 5.5 + Math.max(0, vf) * 0.36;
  const f = i + look / T.ds, j = Math.floor(f) % n;
  const lim = T.hw[j] - 1.5, o = clamp(T.line[j] + A.lane, -lim, lim);
  const gx = T.px[j] - T.ty[j] * o, gy = T.py[j] + T.tx[j] * o;
  const want = Math.atan2(gy - c.y, gx - c.x), err = wrapAngle(want - c.a);
  // vitesse visée, un peu plus loin devant
  let vt = 1e9;
  const h = Math.max(1, Math.round(vf * 0.1 / T.ds));
  for (let q = 0; q <= h + 1; q++) vt = Math.min(vt, A.prof[(i + q) % n]);
  if (c.band < 1) vt *= c.band; // un meneur isolé lève un peu le pied
  if (c.finished) vt = Math.min(vt, c.st.vmax * 0.6);
  if (Math.abs(err) > 0.5) vt = Math.min(vt, 13);

  if (A.rev > 0) {
    A.rev -= dt; ctl.gas = 0; ctl.brake = 1; ctl.turbo = false; ctl.steer = clamp(-err * 2, -1, 1);
    return;
  }
  ctl.steer = clamp(err * 3.4, -1, 1);
  ctl.brake = vf > vt + 1.5 ? clamp((vf - vt) / 5, 0.25, 1) : 0;
  ctl.gas = vf < vt ? 1 : 0;
  // nitro en ligne droite
  let straight = true;
  for (let q = 2; q < 26 && straight; q += 3) if (A.prof[(i + q) % n] < c.st.vmax * 1.08) straight = false;
  if (straight && c.nitro > 45 && Math.abs(err) < 0.12 && !c.finished) A.boost = true;
  if (!straight || c.nitro < 6) A.boost = false;
  ctl.turbo = !!A.boost;

  // bloqué : marche arrière, puis remise en piste
  if (Math.abs(vf) < 2.2 && race.time > 1.5) A.stuck += dt; else A.stuck = Math.max(0, A.stuck - dt * 2);
  if (A.stuck > 0.9 && A.stuck < 1) { A.rev = 0.85; A.stuck = 1.1; }
  if (A.stuck > 4) { A.stuck = 0; race.reset(c); }
}
