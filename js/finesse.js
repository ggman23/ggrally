// Pilotage poussé, en option : départ à doser, rivaux qui craquent sous la pression, pannes pièce par pièce,
// et trois réglages avant la course. Sans DOM. Tout s'applique à tout le monde, robots compris.
import { clamp, clamp01, rng } from './util.js';
import { lapTime, makeProfile } from './ai.js';

export const FINESSE = {
  depart: ['Départ à doser', 'Accélère pile au vert et la voiture bondit. Trop tôt, les roues patinent.'],
  pression: ['Mettre la pression', 'Colle un rival : il finit par freiner trop tard et par s\'écarter.'],
  degats: ['Dégâts précis', 'Un pneu crève, une aile casse, un moteur souffre. Chez toi comme chez les autres.'],
  reglages: ['Trois réglages', 'Pneus, appui et boîte, juste avant de partir.'],
};
export const FIN_K = Object.keys(FINESSE), FIN0 = Object.fromEntries(FIN_K.map((k) => [k, false]));
export const cleanFin = (f) => Object.fromEntries(FIN_K.map((k) => [k, f?.[k] === true]));

// --- le départ : écart entre le vert et l'accélérateur, en secondes ---------------------------------
export const VERT = { tot: -0.3, juste: -0.07, parfait: 0.2, bien: 0.38 };
export const jugerDepart = (d) => (d < VERT.tot ? 'patine' : d < VERT.juste ? 'tot' : d <= VERT.parfait ? 'parfait' : d <= VERT.bien ? 'bien' : 'normal');
const ELAN = { parfait: [1.5, 2, 4.5], bien: [0.9, 1.45, 1.8], tot: [0, 1, 0], normal: [0, 1, 0], patine: [1.35, 0.3, 0] }; // [durée, reprises, élan tout de suite]
export const PIECES = { pg: 'Pneu gauche', pd: 'Pneu droit', mo: 'Moteur', ai: 'Aileron' }, CASSE = { pg: 'Pneu gauche crevé', pd: 'Pneu droit crevé', mo: 'Moteur touché', ai: 'Aileron cassé' };

export class Finesse {
  constructor(r, o) {
    this.r = r; this.o = o; this.R = rng((r.seed0 || 1) * 13 + 7); this.X = r.track.arena || r.track.libre;
    for (const c of r.racers) { Object.assign(c, { fk: [1, 1, 1, 1], tire: 0, nerf: 0, faute: 0, calme: 3, dep: { on: false, t: 0, juge: !o.depart, frein: false }, elan: [0, 1] }); if (o.degats) c.dg = { pg: 0, pd: 0, mo: 0, ai: 0 }; }
    for (const c of r.racers) if (o.depart && !c.isPlayer) { const s = c.skill ?? 0.9, k = this.R(); c.dep.q = k < clamp((s - 0.7) * 1.5, 0.06, 0.42) ? 'parfait' : k > 0.93 ? 'patine' : k > 0.6 ? 'bien' : 'normal'; }
  }
  // pendant les feux : quand le pied s'est-il posé ? Avec l'accélération automatique, c'est le frein relâché qui compte
  appui(c, t) { const D = c.dep, g = c.ctl.gas > 0 && !(c.ctl.brake > 0); if (c.ctl.brake > 0) D.frein = true; if (g && !D.on) D.t = t; D.on = g; }
  attente() { if (this.o.depart) for (const c of this.r.humains) this.appui(c, -this.r.countdown); }
  partir(c, q) { const [t, a, v] = ELAN[q]; c.dep.juge = true; c.dep.res = q; c.elan = [t, a]; if (v) { c.vx += Math.cos(c.a) * v; c.vy += Math.sin(c.a) * v; } this.r.emit('depart', { car: c, q, x: c.x, y: c.y }); }
  step(dt) {
    const r = this.r, o = this.o; if (o.depart && r.time < 1.2) for (const c of r.racers) { const D = c.dep; if (D.juge) continue; if (!c.isPlayer || c.auto) { this.partir(c, D.q || 'normal'); continue; } const t = r.time - dt; this.appui(c, t); if (D.on) this.partir(c, c.gazAuto && !D.frein ? 'normal' : jugerDepart(D.t)); else if (r.time > 1.1) D.juge = true; }
    if (o.pression && !this.X) { this.proies(); for (const c of r.racers) if (!c.isPlayer || c.auto) this.nerfs(c, dt); }
    for (const c of r.racers) this.etat(c, dt);
  }
  // chacun ne met la pression qu'à la voiture juste devant lui
  proies() { const r = this.r, L = r.track.len; this.vise = new Set(); for (const P of r.humains) { if (P.dead || P.finished || P.pit || P.vf < 9) continue; const m = clamp(P.vf * 0.55, 11, 26); let b = null, bd = m; for (const c of r.racers) { if (c === P || c.dead || c.pit || c.vf < 6) continue; let d = (c.prog - P.prog) % L; if (d < 0) d += L; if (d > 2 && d < bd) { bd = d; b = c; } } if (b) this.vise.add(b); } }
  // un rival suivi de près s'énerve ; à bout, il rate son prochain freinage
  nerfs(c, dt) {
    const r = this.r; if (c.dead || c.finished || c.pit) { c.nerf = 0; return; } if (c.calme > 0) c.calme -= dt; const colle = this.vise.has(c);
    if (colle && c.calme <= 0) c.nerf = Math.min(1, c.nerf + dt / (4 + 6 * clamp01(((c.skill ?? 0.9) - 0.7) / 0.28))); else if (!colle) c.nerf = Math.max(0, c.nerf - dt * 0.22);
    if (c.nerf >= 0.6 && !c.nerveux) { c.nerveux = true; r.emit('nerveux', { car: c }); } else if (c.nerf < 0.3) c.nerveux = false;
    if (c.nerf >= 1 && c.ctl.brake > 0.2 && c.vf > 13 && c.surf !== 4) { c.faute = 1.25; c.nerf = 0; c.calme = 7; c.nerveux = false; r.emit('craque', { car: c, x: c.x, y: c.y }); }
    if (c.faute > 0) { c.faute -= dt; if (c.faute <= 0) c.elan = [1, 0.62]; }
  }
  // ce que tout cela fait à la voiture : [vitesse, reprises, tenue, freins]
  etat(c, dt) {
    const k = c.fk, D = c.dg; k[0] = k[1] = k[2] = k[3] = 1; c.tire = 0; if (c.elan[0] > 0) { c.elan[0] -= dt; k[1] *= c.elan[1]; } if (c.faute > 0) { k[3] *= 0.34; k[2] *= 0.86; }
    if (!D) return; const g = D.pg >= 1, d = D.pd >= 1; if (g || d) { k[0] *= g && d ? 0.76 : 0.86; k[2] *= g && d ? 0.76 : 0.86; k[3] *= 0.85; if (g !== d) c.tire = g ? -0.13 : 0.13; }
    if (D.mo > 0.5) { const q = D.mo >= 1 ? 1 : 0.4; k[0] *= 1 - 0.075 * q; k[1] *= 1 - 0.3 * q; } if (D.ai > 0.5) k[2] *= D.ai >= 1 ? 0.89 : 0.96;
  }
  // un choc abîme ce qu'il touche : (x, y) est le point d'impact, f sa force
  touche(c, x, y, f) {
    const D = c.dg; if (!D || c.dead || c.finished || f <= 0) return; const ca = Math.cos(c.a), sa = Math.sin(c.a), dx = x - c.x, dy = y - c.y, u = (dx * ca + dy * sa) / (c.len * 0.5), w = (-dx * sa + dy * ca) / (c.wid * 0.5), p = w > 0.3 ? 'pd' : w < -0.3 ? 'pg' : null, q = {};
    if (u > 0.45) { q.ai = 0.55; q.mo = 0.32; if (p) q[p] = 0.42; } else if (u < -0.45) { q.ai = 0.5; if (p) q[p] = 0.25; } else if (p) { q[p] = 0.55; q.mo = 0.1; }
    for (const [n, v] of Object.entries(q)) this.user(c, n, v * f);
  }
  user(c, n, v) { const D = c.dg, a = D[n]; D[n] = Math.min(1, a + v); if (a < 1 && D[n] >= 1) this.r.emit('panne', { car: c, k: n, x: c.x, y: c.y }); }
  choc(type, o) { if (!this.o.degats) return; if (type === 'crash') this.touche(o.car, o.x, o.y, (o.v - 8) / 20); else if (type === 'bump' && o.v > 7.5) { const f = (o.v - 7.5) / 22; this.touche(o.a, o.x, o.y, f); this.touche(o.b, o.x, o.y, f); } else if (type === 'bullethit') this.touche(o.car, o.x, o.y, 0.09); else if (type === 'boom') for (const c of this.r.racers) { const d = Math.hypot(c.x - o.x, c.y - o.y); if (d < 5) this.touche(c, o.x, o.y, 0.9 * (1 - d / 6)); } }
  // réparation : tout aux stands, la pièce la plus abîmée sur une clé
  reparer(c, tout) { const D = c.dg; if (!D) return; if (tout) { for (const k in D) D[k] = 0; return; } let b = null; for (const k in D) if (!b || D[k] > D[b]) b = k; if (D[b] > 0) D[b] = 0; }
}
export const abime = (c) => !!c?.dg && Object.values(c.dg).some((v) => v > 0.5);
// pièces abîmées gardées d'une épreuve à l'autre
export const cleanDg = (o) => Object.fromEntries(['pg', 'pd', 'mo', 'ai'].map((k) => [k, Number.isFinite(o?.[k]) ? clamp(o[k], 0, 1) : 0]));

// --- trois réglages, de -2 à 2 --------------------------------------------------------------------------
export const REGL = [
  ['Pneus', ['Très souples', 'Souples', 'Normaux', 'Durs', 'Très durs'], 'accrochent', 'roulent plus vite'],
  ['Appui', ['Très peu', 'Peu', 'Normal', 'Beaucoup', 'Énorme'], 'file en ligne droite', 'colle en virage rapide'],
  ['Boîte', ['Très courte', 'Courte', 'Normale', 'Longue', 'Très longue'], 'repart fort', 'monte plus haut'],
];
export const cleanRegl = (r) => (Array.isArray(r) && r.length === 3 ? r.map((v) => clamp(Math.round(+v || 0), -2, 2)) : [0, 0, 0]);
export const neutre = (r) => !r || r.every((v) => !v);
export function regler(st, r) {
  const [p, a, b] = cleanRegl(r), s = { ...st }, x = 1 - 0.0009 * (p * p + a * a + b * b); // pousser une molette à fond se paie un peu partout
  s.vmax = st.vmax * (1 + 0.011 * p) * (1 - 0.012 * a) * (1 + 0.013 * b) * x; s.grip = st.grip * (1 - 0.0105 * p) * (1 + 0.006 * a) * x; s.acc = st.acc * (1 - 0.034 * b); s.df = Math.max(0, (st.df || 0) + 0.03 * a); return s;
}
export const estimer = (T, st, r) => lapTime(T, regler(st, r), 0.95);
// le conseil du mécano : essaie les combinaisons une molette à la fois, en partant du milieu
export function conseiller(T, st) { let r = [0, 0, 0], b = estimer(T, st, r); for (let t = 0; t < 3; t++) { const a = r.slice(); for (let k = 0; k < 3; k++) for (let v = -2; v <= 2; v++) { const q = r.slice(); q[k] = v; const e = estimer(T, st, q); if (e < b - 1e-4) { b = e; r = q; } } if (a.every((v, i) => v === r[i])) break; } return { r, t: b }; }
// en deux mots, ce que demande un circuit
export function caractere(T, st) { const v = makeProfile(T, st, 0.95); let d = 0, l = 0; for (let i = 0; i < T.n; i++) { if (v[i] > st.vmax * 1.02) d++; else if (v[i] < st.vmax * 0.55) l++; } const D = d / T.n, L = l / T.n; return L > 0.135 && D < 0.5 ? 'Beaucoup de virages lents : il faut de l\'accroche et des reprises.' : D > 0.6 ? 'De longues lignes droites : la vitesse de pointe paie.' : D < 0.4 ? 'Des virages partout : l\'appui sert presque tout le tour.' : 'Un peu de tout : rien d\'extrême.'; }
