// La conduite « simulation » du contre-la-montre : la même voiture, mais plus rien ne la tient à la place du pilote.
// Deux essieux, des pneus qui ont une limite, et du poids qui passe devant quand on freine, derrière quand on accélère. Sans DOM.
// La règle à retenir : freiner droit, tourner sans trop braquer, remettre les gaz quand les roues se redressent.
import { clamp, clamp01, smooth, wrapAngle } from './util.js';
import { makeProfile } from './ai.js';

// « simuD » : la même, où les chocs et les sorties de piste abîment la voiture (voir usure.js)
export const CONDUITES = { arcade: 'Arcade', simu: 'Simulation', simuD: 'Simulation et dégâts' };
export const cleanConduite = (v) => (CONDUITES[v] ? v : 'arcade');

// angle où le pneu tient le mieux ; au-delà, il glisse et tient moins
export const REG = { pic: 0.17, butee: 0.62, braque: 2, tr: 0.1, av: 0.97, ar: 1.16, arV: 0.07, k2: 1.8, moteur: 0.88, patin: 1.2, fAv: 0.86, fAr: 0.74, chAv: 0.35, chAr: 0.18, lever: 0.24, levier: 0.25, bord: 0.8, herbe: 0.35, mur: 0.8, degage: 2 };
// ce que tient un pneu selon son angle, en parts du mieux qu'il sait faire : monte vite, culmine à 1, retombe
export const pneu = (x, chute = 0.3) => { const a = Math.abs(x), y = a < 1 ? a * (1.5 - 0.5 * a * a) : Math.max(1 - chute, 1 - chute * (1 - Math.exp(-(a - 1) * 0.75))); return x < 0 ? -y : y; };
// freiner ou accélérer prend sur ce que le pneu a pour tourner
const reste = (u) => Math.sqrt(Math.max(0.04, 1 - u * u));

// Un pas de conduite. p : { vf, vl, grip, acc, vmax, brk, gas, hors }. Rend [vf, vl] ; tourne la voiture par c.w.
export function rouler(c, p, dt) {
  let { vf, vl } = p; const { grip, vmax, gas, ctl } = p, S = (c.sm ||= { ax: 0, ar: 0, av: 0, pat: 0 }), V = Math.hypot(vf, vl), { pic: PIC, butee: BUTEE, braque: BRAQUE } = REG, L = c.len * 0.58, a = L * 0.5, b = L * 0.5, k2 = a * b * REG.k2, w = c.w, frein = ctl.brake > 0 && vf > 0.6 ? ctl.brake : 0;
  // le poids suit l'accélération, avec un petit temps de retard
  const tr = clamp(S.ax / grip, -1, 1) * REG.tr, Pf = 0.5 - tr, Pr = 0.5 + tr, mf = grip * Pf * REG.av, mr = grip * Pr * (REG.ar + REG.arV * smooth(22, 48, V)); // à grande vitesse, l'arrière tient un peu mieux
  // en long : le moteur pousse l'arrière, les freins mordent surtout l'avant
  let ax = 0, uf = 0, ur = 0; S.pat = 0;
  if (gas > 0 && vf < vmax && !frein) { const v = p.acc * gas * clamp01(1.12 - (Math.max(0, vf) / vmax) ** 2.2), m = mr * REG.patin; ur = v / m; if (ur > 1) { S.pat = clamp01(ur - 1); ax = m * (1 - 0.25 * S.pat); ur = 1; } else ax = v; ur *= REG.moteur; }
  if (vf > vmax) ax -= (vf - vmax) * 2.4;
  if (frein) { const B = Math.min(p.brk, grip) * 0.86 * frein; ax -= B; uf = REG.fAv * frein; ur = REG.fAr * frein; } else if (!gas) { ax -= vf * REG.lever; ur = REG.levier * clamp01(Math.abs(vf) / 14); }
  // l'avant : le volant demande un angle au pneu. Trop braquer, c'est le faire glisser, et la voiture tire tout droit
  const vaf = vl + a * w, var_ = vl - b * w, av = Math.atan2(vaf, Math.max(0.5, Math.abs(vf))), del = vf > 0 ? clamp(av + ctl.steer * BRAQUE * PIC, -BUTEE, BUTEE) : ctl.steer * 0.4, cd = Math.cos(del), sd = Math.sin(del);
  const lat = vaf * cd - vf * sd, lon = Math.abs(vaf * sd + vf * cd), af = -Math.atan2(lat, Math.max(0.5, lon)) / PIC, ar = -Math.atan2(var_, Math.max(0.5, Math.abs(vf))) / PIC;
  let Ff = pneu(af, REG.chAv) * mf * reste(uf), Fr = pneu(ar, REG.chAr) * mr * reste(ur); const borne = (F, v) => { const m = (Math.abs(v) / (dt * (1 + (a * a) / k2))) * 0.9; return clamp(F, -m, m); }; Fr = borne(Fr, var_); if (Math.abs(ctl.steer) < 0.05) Ff = borne(Ff, lat);
  const nw = w + ((a * Ff * cd - b * Fr) / k2) * dt, nl = vl + (Ff * cd + Fr) * dt; const q = smooth(2.5, 7, V); let nf = vf + (ax - Ff * sd * q) * dt; if (frein && nf < 0) nf = 0;
  // au pas, les pneus ne glissent plus : on tourne comme on braque, et des roues braquées n'empêchent pas de repartir
  const wl = ctl.steer * Math.min(2.6, (grip * 1.1) / Math.max(7, V)) * smooth(0.3, 6, Math.abs(vf)) * (vf < -0.3 ? -1 : 1), ll = vl + clamp(-vl * 9.5 * dt, -grip * dt, grip * dt); c.w = (w + (wl - w) * Math.min(1, 11 * dt)) * (1 - q) + nw * q; vl = ll * (1 - q) + nl * q; c.w = clamp(c.w, -6, 6);
  S.ax += (ax - S.ax) * Math.min(1, 9 * dt); S.av = af; S.ar = ar; return [nf, vl];
}

// les vieilles voitures de la Ferraille collent trop à la route pour cette conduite : leur tenue suit ce que pousse leur moteur
export const tenue = (st) => (st.acc > 15 ? Math.min(st.grip, st.acc * 1.75) : st.grip);
// ce que cette conduite laisse à la voiture, pour calculer des vitesses et des temps de référence
export const brider = (st) => ({ ...st, grip: tenue(st) * 0.86, brk: Math.min(st.brk || 46, tenue(st)) * 1.12, acc: st.acc * 0.93 });

// Le pilote artificiel de cette conduite : il suit la trajectoire, freine droit et dose les gaz.
export function piloter(r, c, dt) {
  const T = r.track, n = T.n, k = c.ctl, V = Math.max(4, c.vf), P = (c.profS ||= makeProfile(r.Tp || T, brider(c.st), c.skill ?? 0.95)), A = (c.pil ||= { cale: 0, rev: 0 }), LN = r.line; k.fire = k.mine = false;
  const but = (d) => { const f = c.i + d / T.ds, j = Math.floor(f) % n, u = f % 1, j2 = (j + 1) % n, X = (i) => T.px[i] - T.ty[i] * LN[i], Y = (i) => T.py[i] + T.tx[i] * LN[i]; return [X(j) + (X(j2) - X(j)) * u, Y(j) + (Y(j2) - Y(j)) * u]; };
  const [gx, gy] = but(4 + V * 0.36), dx = gx - c.x, dy = gy - c.y, d = Math.hypot(dx, dy) || 1, cap = Math.atan2(c.vy, c.vx), e = wrapAngle(Math.atan2(dy, dx) - (Math.hypot(c.vx, c.vy) > 6 ? cap : c.a)), eh = wrapAngle(Math.atan2(dy, dx) - c.a);
  if (c.finished) { k.gas = 0; k.brake = c.vf > 1 ? 1 : 0; k.steer = clamp(eh * 2, -0.5, 0.5); k.turbo = false; return; }
  if (A.rev > 0) { A.rev -= dt; k.gas = 0; k.brake = 1; k.steer = clamp(-eh * 2, -1, 1); k.turbo = false; return; } if (Math.hypot(c.vx, c.vy) < 1.5 && r.time > 1.5) { A.cale += dt; if (A.cale > 0.7) { A.cale = 0; A.rev = 0.8; } } else A.cale = 0;
  // l'accélération latérale qu'il faut pour rejoindre ce point, rapportée à ce que l'avant sait donner
  const g = tenue(c.st) * (c.gm || 1), dem = (2 * Math.sin(e) * V * V) / d / g, S = c.sm || { ar: 0 }, der = Math.max(0, Math.abs(S.ar) - 0.8), wd = (2 * Math.sin(e) * V) / d; k.steer = clamp(clamp(dem * 0.6 + (wd - c.w) * 0.12, -0.62, 0.62) - Math.sign(S.ar) * der * 0.9, -1, 1); if (Math.abs(eh) > 0.9) k.steer = clamp(eh * 1.4, -1, 1);
  const i1 = (c.i + Math.max(1, Math.round((V * 0.09) / T.ds))) % n, vt = Math.min(P[c.i], P[i1]) * Math.sqrt((c.gm || 1) * (c.fk ? c.fk[2] * c.fk[3] : 1)), trop = c.vf - vt; k.brake = trop > 0.6 && Math.abs(S.ar) < 1.5 ? clamp(trop * 0.7, 0.25, 1) * (1 - 0.6 * Math.min(1, Math.abs(k.steer))) : 0;
  k.gas = k.brake || trop > 0 ? 0 : clamp(1 - Math.max(0, Math.abs(S.ar) - 0.75) * 2.2, 0, 1) * (Math.abs(eh) > 0.9 ? 0.35 : 1); k.turbo = !k.brake && k.gas > 0.95 && c.nitro > 25 && Math.abs(k.steer) < 0.12 && P[(c.i + Math.round((V * 1.3) / T.ds)) % n] > V * 1.02;
}
