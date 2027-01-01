// Pilotes artificiels : suivi de trajectoire, dépassements, tir, bonus, dégagement.
import { clamp, clamp01, wrapAngle } from './util.js';
import { wantsSpecial } from './arms.js';
import { ailleurs } from './ouvrages.js';
import { conduire } from './fourches.js';
// adhérence de chaque revêtement, dans l'ordre de SURF
const SG = [1, 0.8, 0.82, 0.3, 0.56, 0.5, 0.97, 0.96, 0.68, 0.6, 0.52, 0.36, 0.52, 0.55, 0.45], SV = [1, 0.74, 0.9, 1, 0.62, 0.36, 0.98, 1, 0.93, 0.84, 0.9, 0.96, 0.74, 0.5, 0.46];
const DUR = [0.72, 0.55, 0.5], MOU = [0.5, 0.5, 0.36]; // terre, neige, glace ; puis sable et boue, où l'on s'enfonce
// Pneus lisses et caisse basse sur sol meuble : ce qui reste de [vitesse, adhérence, motricité].
// `off` va de 0 (monoplace) à 1 (raid) ; à partir de 0,6 le véhicule est chez lui.
export function meuble(s, off = 0) { const p = s > 7 ? clamp01(off / 0.6) : 1; if (p >= 1) return null; const k = s === 9 || s > 11 ? MOU : DUR; return [k[0] + (1 - k[0]) * p, k[1] + (1 - k[1]) * p, k[2] + (1 - k[2]) * p]; }

// Vitesse maximale tenable en chaque point, avec anticipation du freinage.
export function makeProfile(T, st, skill) {
  const n = T.n, v = new Float32Array(n), g = st.grip * (0.62 + 0.36 * skill);
  const df = st.df || 0, top = st.vmax * 1.3;
  for (let i = 0; i < n; i++) { const z = st.sols && st.sols[T.rs ? T.rs[i] : 0], sg = z ? z.g : T.rs ? SG[T.rs[i]] + (1 - SG[T.rs[i]]) * 0.47 * (st.off || 0) * (T.rs[i] > 3 ? 1 : 0) : 1, mb = !z && T.rs && meuble(T.rs[i], st.off), G = g * sg * (mb ? mb[1] : 1), d = Math.max(0.0008, T.lk[i]) - (G * df) / st.vmax ** 2; v[i] = d <= 0 ? top : Math.min(top, Math.sqrt(G / Math.max(0.0008, d))); }
  const sb = st.sols ? st.sols[T.rs ? T.rs[0] : 0].g : T.rs ? (0.4 + 0.6 * SG[T.rs[0]]) * (meuble(T.rs[0], st.off)?.[1] ?? 1) : 1, br = (st.brk ? st.brk * 0.6 : 30) * (0.75 + 0.25 * skill) * sb;
  if (T.col) { const gr = T.grav * (st.caisse ? T.gravC : 1); for (let i = n - 2; i >= 0; i--) v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * Math.max(3.5, br + gr * T.pente[i]) * T.ds)); return v; } // dans la pente, on freine plus tôt
  for (let p = 0; p < 2; p++) for (let i = n - 1; i >= 0; i--) {
    const j = (i + 1) % n; v[i] = Math.min(v[i], Math.sqrt(v[j] * v[j] + 2 * br * T.ds));
  }
  return v;
}

// Temps d'un tour lancé, d'après ce profil et ce que le sol laisse passer.
export function lapTime(T, st, skill = 0.95, jal = null) {
  if (T.tempsRoute && !jal) return T.tempsRoute(st, skill); // une route ouverte : du départ arrêté à l'arrivée
  const v = makeProfile(T, st, skill), off = st.off || 0; let t = 0, s = v[0]; for (let p = 0; p < 2; p++) { t = 0; for (let i = 0; i < T.n; i++) { if (jal) jal[i] = t; const q = T.rs ? T.rs[i] : 0, z = st.sols && st.sols[q], mb = q > 7 && !z ? meuble(q, off) : null, top = st.vmax * (z ? z.v : q > 7 ? (SV[q] + (1 - SV[q]) * 0.78 * off) * (mb ? mb[0] : 1) : 1); s = Math.min(v[i], Math.sqrt(s * s + 2 * T.ds * st.acc * (mb ? mb[2] : 1) * Math.max(0.02, 1.1 - (s / top) ** 2.2)), Math.max(top * 1.01, s - 0.4)); t += (T.ds / Math.max(4, s)) * (mb && q === 11 ? 1.1 : 1); } } return t;
}

// quelqu'un d'autre atteindra-t-il le carrefour en même temps ? Rend la part de vitesse à garder.
function croise(race, c, vf) {
  const T = race.track, n = T.n, d = (a, b) => ((b - a + n) % n) * T.ds; for (const q of T.ouv.niveaux) for (const [a, b] of [[q.i, q.j], [q.j, q.i]]) { const s = d(c.i, a); if (s < 7 || s > 46 || vf < 8) continue; const t = s / vf; for (const o of race.cars) { if (o === c || o.out || o.dead || o.vf < 6) continue; const u = d(o.i, b); if (u < 75 && Math.abs(u / o.vf - t) < 0.42 && u / o.vf < t + 0.1) return 0.74; } } return 1;
}

export function drive(race, c, dt) {
  const T = race.track, V = race.vie, LN = race.line, A = c.ai, ctl = c.ctl, n = T.n, i = c.i;
  const vf = c.vf, skill = c.skill ?? 0.9;
  A.think -= dt; A.fireT -= dt; if (T.fourches && conduire(race, c, dt)) return;
  const P = race.meneur || race.player;

  if (A.think <= 0) {
    A.think = 0.14 + race.R() * 0.12;
    // élastique léger autour du joueur : les courses restent disputées
    if (P && P !== c && !P.dead && race.rubber) {
      const gap = c.prog - P.prog;
      c.band = 1 + clamp(-gap / race.bandLen, -0.11, race.pure ? 0.045 : 0.07) * race.rubber;
    }
    const lim = T.hw[i] - 1.7, i8 = (i + 8) % n, base = LN[i8], lo = race.lo ? Math.max(-lim, race.lo[i8]) : -lim, hi = race.hi ? Math.min(lim, race.hi[i8]) : lim;
    let lane = 0;
    // bonus à portée
    if (!c.finished) {
      let bs = 0;
      for (const p of race.pickups) {
        if (!p.on || p.big) continue;
        const dx = p.x - c.x, dy = p.y - c.y, ahead = dx * Math.cos(c.a) + dy * Math.sin(c.a);
        if (ahead < 5 || ahead > (p.kind === 'cle' ? 58 : 34)) continue;
        const want = p.kind === 'cle' ? 1.7 - (c.ressort ?? 1) * 1.6 : p.kind === 'fix' ? 1.6 - (c.hp / c.hpMax) * 1.4 : p.kind === 'ammo' ? 1 - c.ammo / 100 : p.kind === 'nitro' ? 0.7 - c.nitro / 160 : 0.45;
        const pi = Math.round(p.s / T.ds) % n; if (T.ouv && ((pi - i + n) % n) * T.ds > 60) continue; const o = T.offsetAt(pi, p.x, p.y), cost = Math.abs(o - LN[pi]) / 9;
        const sc = want - cost;
        if (sc > bs) { bs = sc; lane = o - LN[pi]; }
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
      const pick = right > hi ? left : left < lo ? right : Math.abs(left - my) < Math.abs(right - my) ? left : right;
      lane = pick - base;
    };
    for (const o of race.cars) {
      if (o === c || o.out || ailleurs(o, c)) continue; if (o.npc === 'trafic' && !o.dead) { const ov = o.vx * Math.cos(c.a) + o.vy * Math.sin(c.a); if (vf > ov + 0.5) avoid(o.x, o.y, 1.5, (vf - ov) * 1.7 + 6); continue; }
      if (o.dead) avoid(o.x, o.y, 1.6, Math.max(6, vf));
      else if (vf > o.vf + 0.5 && !(c.aggr > 0.7 && c.hp > c.hpMax * 0.5 && A.seed < 0.5)) avoid(o.x, o.y, 1.3, (vf - o.vf) * 1.5 + 4);
    }
    // ses propres doubles : on regarde où ils seront au moment de les croiser, et on prend la place libre
    if (race.doubles?.length) {
      const L = []; for (const q of race.doubles) { if (!q.on) continue; const di = ((q.i - i + n) % n) * T.ds, cl = vf - q.v * Math.cos(q.a - T.at(q.i * T.ds).a); if (di > 0.5 && di < 16 + Math.max(0, cl) * 2.2 && cl > 0) { const p = race.rules.soi.futur(q, di / cl), j = T.track(q.i, p.x, p.y); L.push([T.offsetAt(j, p.x, p.y), LN[j], T.hw[j] - 1.7, di]); } }
      A.gene = 1; if (L.length) { let bc = 1e9, bo = 0; for (let o = -9; o <= 9; o += 0.5) { let k = Math.abs(o) * 0.08 + Math.abs(o - A.lane) * 0.12; for (const [oo, ln, m, di] of L) { const e = Math.abs(clamp(ln + o, -m, m) - oo); if (e < 3.8) k += (3.8 - e) * (di < 32 ? 4 : 1.6); } if (k < bc) { bc = k; bo = o; } } lane = bo; for (const [oo, ln, m, di] of L) if (di < 40 && Math.abs(clamp(ln + A.lane, -m, m) - oo) < 3.2) A.gene = 0.6; }
    }
    if (skill > 0.76) for (const m of race.mines) if (!ailleurs(m, c)) avoid(m.x, m.y, 1.2, vf);
    for (const q of race.things) if (!q.gone && q.kind !== 'cone' && !ailleurs(q, c)) avoid(q.x, q.y, q.r, vf); for (const q of race.slicks) if (!ailleurs(q, c)) avoid(q.x, q.y, q.r * 0.6, vf);
    if (T.iceSpots && skill > 0.8) for (const q of T.iceSpots) avoid(q.x, q.y, q.r * 0.6, vf);
    if (V) { const q = V.parOu(c); if (q !== null) lane = q - base; }
    // croisement à niveau : on regarde qui arrive par l'autre branche ; les plus prudents lèvent le pied
    A.cede = 1; if (T.ouv?.niveaux.length && !c.finished && A.seed > 0.35 + 0.5 * (c.aggr || 0)) A.cede = croise(race, c, vf);
    A.laneT = race.doubles?.length ? lane : clamp(base + lane, lo, hi) - base;

    // armes
    if (!c.finished) {
      const tg = race.unarmed ? null : race.targetFor(c, 34 + 14 * skill);
      if (tg && c.ammo > 0 && race.R() < (0.25 + 0.7 * c.aggr) * (tg === P ? (c.vendetta ? 1.6 : race.heat) : 1)) A.fireT = 0.15 + race.R() * 0.5 * c.aggr;
      ctl.mine = false;
      if (c.arme && c.arme !== 'mine') ctl.mine = race.special && wantsSpecial(race, c);
      else if (race.special && c.mines > 0 && race.time > 8 && race.R() < 0.1 * c.aggr) {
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
  const lim = T.hw[j] - 1.5, o = clamp(LN[j] + A.lane, race.lo ? race.lo[j] : -lim, race.hi ? race.hi[j] : lim);
  const gx = T.px[j] - T.ty[j] * o, gy = T.py[j] + T.tx[j] * o;
  const want = Math.atan2(gy - c.y, gx - c.x), err = wrapAngle(want - c.a);
  // vitesse visée, un peu plus loin devant
  let vt = 1e9;
  const h = Math.max(1, Math.round(vf * 0.1 / T.ds));
  for (let q = 0; q <= h + 1; q++) vt = Math.min(vt, A.prof[(i + q) % n]);
  if (race.frein) vt *= race.frein[(i + 3) % n];
  const gm = T.abri?.[i] ? c.gm : c.gm * (1 - 0.16 * (c.eau ?? race.wet)) * (c.adh ?? 1); if (gm < 0.995 || gm > 1.005) vt *= Math.sqrt(gm);
  if (c.kx) vt *= c.kx[4] ?? Math.sqrt(c.kx[2] * Math.min(1, c.kx[3])); if (c.fk && !(c.faute > 0) && c.fk[2] < 1) vt *= Math.sqrt(c.fk[2] * Math.min(1, c.fk[3])); if (A.cede < 1) vt *= A.cede; if (A.gene < 1) vt *= A.gene; if (c.band < 1) vt *= c.band; // un meneur isolé lève un peu le pied
  if (c.finished) vt = Math.min(vt, c.st.vmax * 0.6);
  if (Math.abs(err) > 0.5) vt = Math.min(vt, 13);
  // passage à niveau : on attend que le train soit passé
  const hl = V ? V.halte(c) : null; if (hl !== null) { vt = Math.min(vt, hl < 0.6 ? 0 : Math.sqrt(2 * 20 * hl)); if (hl < 9) { A.stuck = 0; A.wt = 0; } }

  if (A.rev > 0) {
    A.rev -= dt; ctl.gas = 0; ctl.brake = 1; ctl.turbo = false; ctl.steer = clamp(-err * 2, -1, 1);
    return;
  }
  ctl.steer = clamp(err * 3.4, -1, 1);
  ctl.brake = vf > vt + 1.5 ? clamp((vf - vt) / 5, 0.25, 1) : 0;
  ctl.gas = vf < vt && (hl === null || vt > 1) ? 1 : 0;
  // nitro en ligne droite
  let straight = true;
  for (let q = 2; q < 26 && straight; q += 3) if (A.prof[(i + q) % n] < c.st.vmax * 1.08) straight = false;
  if (straight && c.nitro > 45 && Math.abs(err) < 0.12 && !c.finished) A.boost = true;
  if (!straight || c.nitro < 6) A.boost = false;
  ctl.turbo = !!A.boost && hl === null;

  // bloqué : marche arrière, puis remise en piste
  const monte = race.track.col && vf > 0 && vf > (A.vf0 ?? 9) + 0.3 * dt; A.vf0 = vf; // en côte, repartir doucement n'est pas être coincé
  if (Math.abs(vf) < 2.2 && race.time > 1.5 && !monte) A.stuck += dt; else A.stuck = Math.max(0, A.stuck - dt * 2);
  if (A.stuck > 0.9 && !A.tried) { A.rev = 0.85; A.stuck = 1.1; A.tried = true; } else if (A.stuck < 0.1) A.tried = false;
  if (A.stuck > 4) { A.stuck = 0; race.reset(c); }
  // garde-fou : dix mètres sans avancer pendant cinq secondes, on remet la voiture en piste
  if (c.prog > (A.wp ?? -1e9) + 10 || race.time < 2) { A.wp = c.prog; A.wt = 0; } else if ((A.wt += dt) > 5) { A.wt = 0; A.wp = c.prog; race.reset(c); }
}

// Démolition : chacun choisit une proie, fonce dessus, recule, recommence ; les plus abîmés fuient.
export function hunt(race, c, dt) {
  const T = race.track, A = c.ai, ctl = c.ctl, me = race.humains.length > 1 ? race.humains.reduce((a, b) => (b.dead ? a : !a || a.dead || Math.hypot(b.x - c.x, b.y - c.y) < Math.hypot(a.x - c.x, a.y - c.y) ? b : a)) : race.player; A.think -= dt; A.fireT -= dt;
  if (A.think <= 0) {
    A.think = 0.35 + race.R() * 0.5; const weak = c.hp / c.hpMax, prudent = weak < 0.3 && c.aggr < 0.85 && race.time < 150 && race.cars.filter((o) => !o.dead).length > 2; let best = null, bs = 1e9;
    for (const o of race.cars) { if (o === c || o.dead || o.out || o.npc === 'trafic' || race.friends(o, c)) continue; const d = Math.hypot(o.x - c.x, o.y - c.y), s = d * (0.8 + 0.5 * race.R()) - (1 - o.hp / o.hpMax) * 22 + (o === A.prey ? -9 : 0) + (o === me ? (1 - race.heat) * 16 : 0); if (s < bs) { bs = s; best = o; } }
    A.prey = best; const H = race.bomb; if (H && H !== c && !H.dead && Math.hypot(H.x - c.x, H.y - c.y) < 30) { A.prey = H; A.flee = true; } else A.flee = H === c ? false : prudent && best && Math.hypot(best.x - c.x, best.y - c.y) < 26;
    if (!race.unarmed && !c.finished) { const tg = race.targetFor(c, 36); if (tg && c.ammo > 0 && race.R() < 0.3 + 0.6 * c.aggr) A.fireT = 0.2 + race.R() * 0.5; ctl.mine = c.arme && c.arme !== 'mine' ? wantsSpecial(race, c) : c.mines > 0 && race.R() < 0.05 * c.aggr; }
  }
  const o = A.prey; if (!o || c.finished) { ctl.gas = 0; ctl.brake = c.vf > 1 ? 1 : 0; ctl.steer = 0; ctl.fire = ctl.turbo = false; return; }
  const dist = Math.hypot(o.x - c.x, o.y - c.y); let gx, gy;
  if (!T.arena && !T.free) { // sur un circuit : on suit la piste vers la proie, dans un sens ou dans l'autre
    let di = o.i - c.i; if (di > T.n / 2) di -= T.n; if (di < -T.n / 2) di += T.n; if (Math.abs(di) > 9) { const j = (c.i + Math.sign(di) * Math.round(Math.max(5, 4 + Math.abs(c.vf) * 0.2)) + T.n) % T.n; gx = T.px[j]; gy = T.py[j]; }
  }
  if (gx === undefined) { const lead = clamp(dist / 34, 0, 0.7); gx = o.x + o.vx * lead; gy = o.y + o.vy * lead; if (A.flee) { gx = c.x * 2 - gx; gy = c.y * 2 - gy; } }
  let want = Math.atan2(gy - c.y, gx - c.x);
  // évite les murs et les piliers en sondant devant
  const probe = (a, r) => { const x = c.x + Math.cos(a) * r, y = c.y + Math.sin(a) * r; return T.murAt ? T.murAt(c.i, x, y) : T.wallAt(x, y); }, r = 5 + Math.abs(c.vf) * 0.32; if (probe(want, Math.min(r, dist)) > -1.2) { for (const q of [0.5, -0.5, 1, -1, 1.6, -1.6]) if (probe(want + q, r) < -1.4) { want += q; break; } }
  const err = wrapAngle(want - c.a);
  // deux voitures qui se tournent autour ne se touchent jamais : au bout d'un moment, marche arrière et on repart de face
  if (dist < 24 && Math.abs(err) > 0.6 && !A.flee) A.miss = (A.miss || 0) + dt; else A.miss = Math.max(0, (A.miss || 0) - dt * 2); if (A.miss > 1.3 && !(A.rev > 0)) { A.rev = 0.6 + race.R() * 0.7; A.miss = -0.6; }
  if (A.rev > 0) { A.rev -= dt; ctl.gas = 0; ctl.brake = 1; ctl.steer = clamp(-err * 2, -1, 1); ctl.turbo = ctl.fire = false; return; }
  ctl.steer = clamp(err * 3, -1, 1); const back = Math.abs(err) > 1.5; ctl.gas = back && c.vf > 12 ? 0 : 1; ctl.brake = back && c.vf > 12 ? 0.8 : 0; ctl.fire = A.fireT > 0; ctl.turbo = Math.abs(err) < 0.16 && dist > 8 && dist < 40 && c.nitro > 25 && !A.flee;
  // reprend de l'élan après un choc ou contre un mur
  if (Math.abs(c.vf) < 2.4) A.stuck += dt; else A.stuck = Math.max(0, A.stuck - dt * 2); if (A.stuck > 0.5) { A.rev = 0.7 + race.R() * 0.8; A.stuck = -0.4; A.jam = (A.jam || 0) + 1; } if (Math.abs(c.vf) > 9) A.jam = 0; if (A.jam > 6) { A.jam = 0; race.reset(c); }
}
