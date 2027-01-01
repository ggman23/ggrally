// Les grands cols au volant : la pente, l'altitude, le moteur et les freins qui chauffent, et le vide au bord. Rien ici ne touche à l'écran.
import { clamp, clamp01, lerp, rng, hashStr, fmtTime } from './util.js';
import { drive, makeProfile } from './ai.js';
import { GARDE, effets, tempsCol } from './col.js';

export const PARTIES = { final: ['Le final', 'Les derniers kilomètres, les plus durs'], moitie: ['La moitié', 'De mi-pente au sommet'], tout: ['Tout le col', 'Du bas au sommet'] };
export const VIDES = { oui: ['On peut tomber', 'Trois secondes de tonneaux, de la tôle froissée, et tu repars'], filet: ['Sans filet', 'Une chute, et c\'est fini'], non: ['Murets partout', 'Personne ne tombe'] };
export const CARBUS = ['Vallée', 'Mi-pente', 'Sommet'], PNEUS = { route: ['Route', 'Parfaits sur le sec'], pluie: ['Pluie', 'Sûrs sur le mouillé, mous sur le sec'], clous: ['Clous', 'Pour la neige, et rien d\'autre'] };
export const METEOS = { beau: 'Grand beau', pluie: 'Pluie', neige: 'Neige en haut', nuit: 'De nuit' };
export const CASSE_RAIL = 12.5, CASSE_MURET = 21; // vitesse du choc, de face, à partir de laquelle on passe au travers

// ce que gagne ou perd un moteur réglé pour une altitude quand il en est loin
export const melange = (T, k, h) => 1.05 - 0.15 * Math.min(1.3, Math.abs(h - lerp(T.mont.bas, T.mont.haut, [0.1, 0.5, 0.92][k])) / 1100);
// tenue des pneus : sol sec, mouillé ou blanc
export const gomme = (p, eau, blanc) => (blanc ? { route: 0.84, pluie: 0.98, clous: 1.5 }[p] : p === 'clous' ? 0.86 : p === 'pluie' ? lerp(0.955, 1.16, clamp01(eau * 1.4)) : lerp(1, 0.94, clamp01(eau * 1.4)));
// la pente ajoute à la vitesse de pointe ou en retire ; le frein moteur retient moins en descente
export const roueLibre = (p) => (p > 0 ? 1 + 2 * p : Math.max(0.16, 1 + 7.5 * p));

// là-haut, à Pikes Peak : l'air est si rare que le moteur perd le tiers de ce qui lui restait, et le bitume ne chauffe jamais
export const rudesse = (T) => T.def.rude || [1, 1];
// feuille des temps : les mêmes moteurs, la même montagne, des pilotes plus ou moins adroits.
// Pour chaque niveau, ce que mettent le premier et le dernier, en parts du temps calculé pour un bon pilote ; un très bon joueur est vers 0,93
export const ALLURE = [[1, 1.13], [0.945, 1.06], [0.9, 0.99]];
export const COL_CALE = { monte: 1, descend: 0.985 };
// `st` : la voiture du joueur. Les autres s'en rapprochent, sans quoi le tirage des voitures pèserait plus que le niveau choisi
export function feuille(T, E, seed, meteo = 'beau', lvl = 1, st = null) {
  const R = rng(seed * 53 + 19), [ra, rg] = rudesse(T), k0 = COL_CALE[T.reverse ? 'descend' : 'monte'] * { beau: 1, nuit: 1.01, pluie: 1.07, neige: 1.02 }[meteo], [a, b] = ALLURE[lvl] || ALLURE[1], O = E.map((e, i) => [e.skill + R.range(-0.03, 0.03), i]).sort((x, y) => y[0] - x[0]).map((q) => q[1]), n = Math.max(1, E.length - 1);
  const ideal = (s) => { const q = { ...s, acc: s.acc * ra, grip: s.grip * rg }; return tempsCol(T, q, makeProfile(T, q, 1)); }, I = E.map((e) => ideal(e.stats)), ref = st ? ideal(st)[0] : I.reduce((s, q) => s + q[0], 0) / (E.length || 1);
  return E.map((e, i) => { const [t, L] = I[i], k = k0 * (a + (b - a) * (O.indexOf(i) / n) ** 0.9) * R.range(0.996, 1.006) * (0.35 + (0.65 * ref) / t); return { name: e.name, color: e.color, car: e.car, did: e.did, t: t * k, L: L.map((q) => q * k * R.range(0.995, 1.005)) }; }).sort((x, y) => x.t - y.t);
}
export const graineCol = (j, n = 0) => hashStr(`col/${j.place}/${j.sens}/${j.part}/${j.lvl}/${n}`) >>> 1;

export class Grimpe {
  // o : { part, adv (chrono | peloton), chute, meteo, carbu, pneus, table }
  constructor(R, o) {
    this.R = R; const r = (this.r = R.r), T = (this.T = r.track); this.o = o; this.ru = o.doux ? [1, 1] : rudesse(T); this.P = r.player; this.rev = !!T.reverse; this.dep = T.mont.dep * T.ds; this.but = T.butS; this.L = []; this.k = 0; this.postes = [0.25, 0.5, 0.75].map((f) => lerp(this.dep, this.but, f)); this.table = o.table || []; this.chutes = 0; this.profond = 0; this.top = 0; this.fini = null; this.chaud = this.brule = 0; this.chute = o.chute || 'oui'; this.eauB = r.wet; this.tole = true;
    for (const c of r.racers) { c.base = c.i * T.ds; c.prog = c.base; c.hk = Math.ceil(c.prog / 10); c.mo = 0.3; c.fr = 0; c.kx = [1, 1, 1, 1, 1, 1]; c.watt = !!c.car.elec; c.poumon = c.car.air ?? 1; c.carbu = c === this.P ? o.carbu ?? 1 : 1; c.gom = c === this.P ? o.pneus || 'route' : o.meteo === 'neige' ? 'clous' : o.meteo === 'pluie' ? 'pluie' : 'route'; this.etat(c, 0); } r.rank();
  }
  // ce que la montagne fait à cette voiture, à cet instant
  etat(c, dt) {
    const { T, r } = this, i = c.i, st = c.st, cs = !!st.caisse, sens = Math.cos(c.a) * T.tx[i] + Math.sin(c.a) * T.ty[i] < 0 ? -1 : 1, p = T.pente[i] * sens, h = T.mont.metres(c.el || 0), air = T.mont.air(c.el || 0), v = Math.max(0, c.vf), s = T.rs[i], blanc = s === 5 || s === 10 || s === 3 || s === 11, kx = c.kx, robot = !c.isPlayer, ru = this.ru;
    c.penteV = p; if (this.eauB && T.def.blanc) c.eau = blanc ? 0 : this.eauB;
    if (!cs) {
      const gaz = c.boosting ? 1 : c.ctl.gas, chauffe = gaz * (0.03 + 0.155 * Math.max(0, p)) * (c.boosting ? 2.1 : 1) * (c.watt ? 0.55 : 1), refroidi = (0.03 + 0.0023 * v) * lerp(0.72, 1, air); c.mo = clamp(c.mo + (chauffe - refroidi * c.mo) * dt, 0, 1.25);
      const f = c.ctl.brake > 0 && v > 1 ? c.ctl.brake * v * 0.0082 * (1 + 2 * Math.max(0, -p)) : 0; c.fr = clamp(c.fr + (f - (0.034 + 0.0017 * v) * c.fr) * dt, 0, 1.25);
    }
    const eb = robot ? 0 : clamp01((c.mo - 0.88) / 0.24), fade = (robot ? 0.35 : 1) * clamp01((c.fr - 0.74) / 0.4); kx[0] = effets(p); kx[1] = (c.watt ? 1 / air : (robot ? 1 : melange(T, c.carbu, h)) * (1 - (1 - air) * c.poumon) / air) * (1 - 0.34 * eb) * ru[0]; kx[2] = gomme(c.gom, c.eau ?? r.wet, blanc) * (1 - 0.35 * Math.max(0, -p)) * ru[1]; kx[3] = 1 - 0.62 * fade; kx[4] = Math.sqrt(kx[2] * lerp(1, kx[3], 0.5)); kx[5] = cs ? 1 : roueLibre(p); c.ebul = eb; c.fume = fade;
  }
  step(dt) {
    const { r, P, T } = this; for (const c of r.racers) if (!c.dead && !c.out) { if (!(c.trou > 0)) this.etat(c, dt); if (!c.finished && c.prog >= this.but) this.arrivee(c, dt); }
    if (!P.finished && !P.dead && !(P.trou > 0)) {
      this.top = Math.max(this.top, P.vf); this.chaud = Math.max(this.chaud, P.mo); this.brule = Math.max(this.brule, P.fr); this.dit(P);
      if (this.k < 3 && P.prog >= this.postes[this.k]) { const t = r.time, b = this.table[0], d = b ? t - b.L[this.k] : null, pl = 1 + this.table.filter((q) => q.L[this.k] < t).length; this.L.push(t); this.k++; if (b) r.emit('poste', { k: this.k, t, d, pl, alt: T.mont.metres(P.el || 0) }); }
    }
  }
  // on prévient avant que ça lâche, pas après
  dit(P) { const r = this.r; if (P.mo > 0.86 && !(this.dm > r.time)) { this.dm = r.time + 14; r.emit('chauffe', { car: P, k: 'moteur' }); } if (P.fr > 0.74 && !(this.df > r.time)) { this.df = r.time + 14; r.emit('chauffe', { car: P, k: 'freins' }); } }
  apres(dt) { const { r } = this; for (const c of r.racers) if (!c.dead && !c.out) { if (!(c.trou > 0)) this.etat(c, dt); if (!c.finished && c.prog >= this.but) this.arrivee(c, dt); } }
  arrivee(c, dt) { const { r } = this, t = r.time - dt * clamp01((c.prog - this.but) / Math.max(1e-3, c.vf * dt)); r.finish(c, t); c.brain = this.arret; if (c === this.P) { this.fini = t; r.emit('sommet', { t, name: c.name }); } }
  // passé la ligne, on se range
  arret(r, c, dt) { drive(r, c, dt); c.ai.stuck = c.ai.wt = c.ai.rev = 0; c.ctl.gas = 0; c.ctl.turbo = false; c.ctl.brake = c.vf > 1 ? 0.75 : 0; }

  // --- le vide ----------------------------------------------------------------------------
  // la voiture touche le bord : vrai si rien ne la retient
  passe(c, n, pen) {
    if (!c.isPlayer || this.chute === 'non' || c.dead || c.finished || c.air) return false; const { T } = this, g = T.garde[n.s][n.i], vn = c.vx * n.x + c.vy * n.y; if (g === GARDE.vide) { const o = Math.abs(T.offsetAt(c.i, c.x, c.y)) - T.wall[n.s][c.i]; if (o > 0.35 || (o > -0.4 && vn > 4)) this.tomber(c, n, null); return true; }
    if ((g === GARDE.rail && vn > CASSE_RAIL) || (g === GARDE.muret && vn > CASSE_MURET)) { this.tomber(c, n, g === GARDE.rail ? 'rail' : 'muret'); return true; } return false;
  }
  tomber(c, n, casse) {
    if (c.trou > 0) return; const r = this.r, v = Math.hypot(c.vx, c.vy), k = casse ? 0.72 : 1; c.vx = c.vx * k + n.x * 2.5; c.vy = c.vy * k + n.y * 2.5; const fw = c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a); c.trou = 3.4; c.ctl.gas = c.ctl.steer = c.ctl.brake = 0; c.ctl.turbo = false; c.boosting = false; this.chutes++;
    c.ch = { h: c.el, h0: c.el, vz: casse ? 2.5 : 0.6, rx: 0, rz: 0, ra: 0, wx: clamp(fw * 0.05, -1, 1.2), wz: (n.x * -Math.sin(c.a) + n.y * Math.cos(c.a)) * (1.1 + v * 0.05), t: 0, n: 0, casse }; r.emit('ravin', { car: c, x: c.x, y: c.y, casse, v, i: n.i, s: n.s });
  }
  sortir(c, dt) {
    const { T, r } = this, q = c.ch; if (!q) { c.trou -= dt; return; } q.t += dt; c.trou -= dt; q.vz -= 30 * dt; c.x += c.vx * dt; c.y += c.vy * dt; q.h += q.vz * dt; const m = T.mont.alt(c.x, c.y), e = 1.4, gx = (T.mont.alt(c.x + e, c.y) - m) / e, gy = (T.mont.alt(c.x, c.y + e) - m) / e;
    if (q.h <= m) { const v = -q.vz; q.h = m; if (v > 4) { q.n++; q.vz = Math.min(7, v * 0.36); c.vx *= 0.8; c.vy *= 0.8; q.wx += clamp(v * 0.09, 0.4, 2.6) * (q.wx < 0 ? -1 : 1); q.wz += clamp(v * 0.07, 0.3, 2.2) * (q.wz < 0 ? -1 : 1); r.emit('tonneau', { car: c, x: c.x, y: c.y, v, h: m }); } else { q.vz = 0; const f = Math.exp(-0.9 * dt); c.vx = (c.vx - clamp(gx, -2, 2) * 15 * dt) * f; c.vy = (c.vy - clamp(gy, -2, 2) * 15 * dt) * f; const V = Math.hypot(c.vx, c.vy), a = Math.exp(-1.6 * dt); q.wx *= a; q.wz = lerp(q.wz, Math.sign(q.wz || 1) * Math.min(5, V * 0.34), 1 - a); } const V = Math.hypot(c.vx, c.vy); if (V > 24) { c.vx *= 24 / V; c.vy *= 24 / V; } }
    q.rx += q.wx * dt; q.rz += q.wz * dt; c.a += q.ra * dt; c.el = q.h; c.z = 0; c.vf = Math.hypot(c.vx, c.vy); this.profond = Math.max(this.profond, q.h0 - q.h); q.bas = Math.max(q.bas || 0, q.h0 - q.h); c.slip = 0; if (c.dead) { c.trou = Math.max(0.3, c.trou); return; }
    if (c.trou > 0) return; const d = Math.round(q.bas / 0.62); if (this.chute === 'filet') { c.trou = 0.3; if (!this.R.done) { this.perdu = true; this.R.end(false, 'Au fond du ravin', `${d} m plus bas`); } return; }
    const i = c.i, p = T.at(i * T.ds, 0); Object.assign(c, { x: p.x, y: p.y, px: p.x, py: p.y, a: p.a, pa: p.a, vx: 0, vy: 0, vf: 0, vl: 0, w: 0, spin: 0, trou: 0, ch: null, el: T.elAt(i, p.x, p.y), mo: Math.min(c.mo, 0.6), fr: Math.min(c.fr, 0.4) }); r.damage(c, c.hpMax * clamp(0.2 + d * 0.008, 0.24, 0.66), null, 'chute'); r.emit('reset', { car: c, x: p.x, y: p.y, d });
  }
  get part() { return clamp01((this.P.prog - this.dep) / (this.but - this.dep)); }
  // le classement : les autres, et le joueur à sa place
  classement() { const r = this.r; if (!this.table.length) return r.order.map((c, i) => ({ name: c.name, color: c.color, car: c.car, did: c.did, t: c.finished && !c.perdu ? c.finishTime : null, moi: c === this.P, pos: i + 1 })); return [...this.table, { name: this.P.name, color: this.P.color, car: this.P.car, moi: true, t: this.fini, L: this.L }].sort((a, b) => (a.t ?? 1e9) - (b.t ?? 1e9)).map((q, i) => ({ ...q, pos: i + 1 })); }
  hud() {
    const P = this.P, T = this.T, r = this.r, a = Math.round(T.mont.metres(P.el || 0)), p = Math.round((P.penteV || 0) * 100), b = this.table[0], reste = Math.max(0, (this.but - P.prog) / 0.62), L = [{ t: P.finished ? fmtTime(P.finishTime) : reste < 1000 ? `${Math.round(reste / 10) * 10} m` : `${(reste / 1000).toFixed(1).replace('.', ',')} km`, sub: b ? `à battre ${fmtTime(b.t)}` : r.racers.length > 1 ? `${P.pos}e sur ${r.racers.length}` : this.rev ? 'jusqu\'en bas' : 'jusqu\'au sommet', big: true }, { t: `${a.toLocaleString('fr-FR')} m`, sub: `pente ${p > 0 ? '+' : p < 0 ? '−' : ''}${Math.abs(p)} %` }];
    if (!P.st.caisse) { if (P.mo > 0.62) L.push({ t: 'Moteur', p: clamp01(P.mo / 1.1), sub: P.mo > 0.9 ? 'il chauffe, lève le pied' : 'température', warn: P.mo > 0.86 }); if (P.fr > 0.5) L.push({ t: 'Freins', p: clamp01(P.fr / 1.1), sub: P.fr > 0.78 ? 'ils ne freinent plus' : 'température', warn: P.fr > 0.74 }); } return L;
  }
}
