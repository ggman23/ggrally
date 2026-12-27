// La visite guidée : le premier quart d'heure. Une leçon d'une traite, deux petites courses, une pièce à choisir, le tour des modes.
// Logique pure : ce qu'on demande, comment on sait que c'est fait. Rien ici ne touche à l'écran.
import { clamp } from './util.js';
import { racerById, fightStats } from './data/race.js';
import { wake, bas, steerTo } from './cops.js';
import { buildMix, cleanMix, defMix } from './mix.js';

export const PLACE_V = 'huit', PRIME_V = 2000;
export const PARTIES_V = [['ecole', 'Prendre le volant', 'Accélérer, tourner, freiner : neuf gestes, sans chronomètre.'], ['course', 'Ta première course', 'Deux tours, trois adversaires polis.'], ['piece', 'Une pièce pour ta voiture', 'Tu en choisis une. Elle change vraiment quelque chose.'], ['revanche', 'La revanche', 'Les mêmes, plus deux moins polis, et ta pièce montée.'], ['tour', 'Le tour des modes', 'Six familles, et par où commencer.']];
// chaque geste : son nom, puis comment le dire au doigt, au pouce, au clavier et à la manette
export const GESTES = [
  { id: 'gaz', t: 'Accélère', touche: 'gas', d: { doigt: 'La flèche du haut, à droite. Garde-la enfoncée.', auto: 'Rien à faire : les gaz sont automatiques. Regarde la vitesse monter.', pouce: 'Pose un doigt et attends : les gaz sont automatiques.', clavier: 'Flèche du haut, ou Z. Garde-la enfoncée.', manette: 'La gâchette de droite.' } },
  { id: 'tourne', t: 'Passe dans les portes', touche: 'lr', d: { doigt: 'Les deux flèches de gauche. De petits appuis suffisent.', pouce: 'Glisse à gauche ou à droite : la voiture va vers la file choisie.', clavier: 'Flèches gauche et droite, ou Q et D. De petits appuis suffisent.', manette: 'Le stick de gauche, sans le tordre.' } },
  { id: 'frein', t: 'Arrête-toi dans le cadre', touche: 'brake', d: { doigt: 'La flèche du bas. Freine tôt : le cadre arrive vite.', pouce: 'Glisse vers le bas. Freine tôt : le cadre arrive vite.', clavier: 'Flèche du bas, ou S. Freine tôt : le cadre arrive vite.', manette: 'La gâchette de gauche. Freine tôt.' } },
  { id: 'recule', t: 'Recule un peu', touche: 'brake', d: { doigt: 'Le frein, encore : à l\'arrêt, il fait marche arrière.', pouce: 'Glisse encore vers le bas : à l\'arrêt, on recule.', clavier: 'Le frein, encore : à l\'arrêt, il fait marche arrière.', manette: 'La même gâchette : à l\'arrêt, elle fait marche arrière.' } },
  { id: 'nitro', t: 'Lance la nitro', touche: 'turbo', d: { doigt: 'Le bouton Nitro, sur une ligne droite. La jauge bleue se vide, puis se recharge.', pouce: 'Glisse vers le haut, sur une ligne droite. La jauge bleue se vide, puis se recharge.', clavier: 'Majuscule, ou N, sur une ligne droite. La jauge bleue se vide, puis se recharge.', manette: 'Le bouton X, sur une ligne droite. La jauge bleue se vide, puis se recharge.' } },
  { id: 'tir', t: 'Trois cibles, droit devant', touche: 'fire', d: { doigt: 'Aligne le capot, puis bouton Feu.', seul: 'Aligne le capot : le tir part tout seul.', pouce: 'Aligne le capot : le tir part tout seul.', clavier: 'Aligne le capot, puis Espace.', manette: 'Aligne le capot, puis bouton A.' } },
  { id: 'mine', t: 'Quelqu\'un te colle', touche: 'mine', d: { doigt: 'Bouton Mine : elle tombe derrière toi.', pouce: 'Une tape brève : la mine tombe derrière toi.', clavier: 'X, ou C : la mine tombe derrière toi.', manette: 'Bouton B : la mine tombe derrière toi.' } },
  { id: 'bonus', t: 'Ramasse une caisse', d: { doigt: 'Roule dessus. Rouge : réparation. Bleu : nitro. Orange : balles.' } },
  { id: 'camera', t: 'Change de vue', touche: 'cam', d: { doigt: 'Le bouton caméra, sous la pause. Essaie-les, et garde celle qui te plaît.', clavier: 'Touche V, ou le bouton caméra. Garde celle qui te plaît.' } },
];
// ce qu'on dit, selon ce que le joueur a dans les mains : 'doigt', 'pouce', 'clavier', 'manette', et ses réglages
export function consigne(g, main, o = {}) { const d = g.d; if (main === 'doigt' && o.autoGas && d.auto) return d.auto; if ((main === 'doigt' && o.autoFire !== 'never' || o.autoFire === 'always') && d.seul) return d.seul; return d[main] || (main === 'manette' && d.clavier) || d.doigt; }

export class Guide {
  constructor(R) {
    const r = (this.r = R.r); this.R = R; this.P = r.player; this.k = -1; this.pause = 0.2; this.cib = r.cars.filter((c) => c.npc === 'cible'); this.colle = r.cars.find((c) => c.npc === 'suiveur'); this.arcade = true; this.passees = 0;
    for (const c of this.cib) { c.out = true; c.brain = (_, q) => { q.ctl.gas = q.ctl.steer = 0; q.ctl.fire = q.ctl.mine = false; q.ctl.brake = q.vf > 0.3 ? 1 : 0; }; } this.colle.out = true; this.colle.brain = (_, q, dt) => this.coller(q, dt); r.pickups = [];
  }
  get geste() { return GESTES[this.k]; }
  get target() { return null; }
  carte() { return []; }
  hud() { return []; }
  at(s, off = 0) { const T = this.r.track, i = Math.floor((((s % T.len) + T.len) % T.len) / T.ds) % T.n; return { s, i, w: T.hw[i] * 2, ...T.at(i * T.ds, off * T.hw[i]) }; }
  // la meilleure ligne droite un peu plus loin
  droit(a, b) { const { P } = this, T = this.r.track; let m = P.prog + a, v = -1; for (let d = a; d < b; d += 6) { let q = 1e9; for (const e of [-24, -12, 0, 12]) q = Math.min(q, P.ai.prof[(Math.floor((P.prog + d + e) / T.ds) % T.n + T.n) % T.n]); if (q > v + 0.5) { v = q; m = P.prog + d; } } return m; }
  marques() {
    const r = this.r, g = this.geste?.id; r.marks = r.marks.filter((m) => !m.exo); if (g === 'tourne') { while (this.portes.length < 3) { const s = (this.portes[this.portes.length - 1]?.s ?? this.P.prog + 12) + 34; this.cote = -this.cote; this.portes.push({ ...this.at(s, this.cote * 0.42), w: 7.6 }); } this.portes.slice(0, 2).forEach((q, i) => r.marks.push({ ...q, kind: 'porte', exo: true, on: !i, next: !!i })); }
    if (g === 'frein') r.marks.push({ ...this.cadre, kind: 'place', exo: true, on: true });
  }
  suivant(ok = true) { // la consigne d'après, une petite respiration après la précédente
    const r = this.r, P = this.P; if (this.pause > 0 && this.k >= 0) return; if (this.k >= 0) r.emit('geste', { k: this.k, ok }); for (const c of this.cib) c.out = true; r.pickups = []; if (this.k + 1 >= GESTES.length) { this.R.end(true, 'Tu sais tout faire', ''); return; } this.pause = this.k < 0 ? 0.2 : 1.5; this.pret = false; P.ctl.mine = false;
  }
  lancer() {
    const r = this.r, P = this.P; this.k++; this.pret = true; this.t = 0; const g = this.geste.id; if (g === 'tourne') { this.portes = []; this.cote = 1; this.passees = 0; } if (g === 'frein') this.poserCadre(); if (g === 'tir') { P.ammo = 100; this.poserCibles(); } if (g === 'nitro') { P.nitro = 100; this.souffle = 0; }
    if (g === 'mine') { P.mines = 3; this.mines = 3; const p = bas(r, P.i * r.track.ds - 26, 0, 1); wake(r, this.colle, p.x, p.y, p.a, Math.max(8, P.vf), p.i); } else if (!this.colle.out && this.k > 6) this.colle.out = true;
    if (g === 'bonus') { P.hp = Math.min(P.hp, P.hpMax * 0.6); this.poserCaisses(); } if (g === 'camera') this.cam = false; this.marques(); r.emit('consigne', { k: this.k });
  }
  poserCadre() { const s = this.droit(95, 190); this.cadre = { ...this.at(s), l: 15 }; this.cadre.w -= 1; this.tenu = 0; }
  poserCibles() { const s = this.droit(70, 200); this.cib.forEach((c, i) => { if (c.dead && !c.out) return; const p = this.at(s + i * 24, [-0.4, 0.4, 0][i]); wake(this.r, c, p.x, p.y, p.a, 0, p.i); }); this.sC = s + 48; }
  poserCaisses() { const r = this.r, s = this.P.prog + 70; r.pickups = []; ['fix', 'nitro', 'ammo'].forEach((kind, i) => { const p = this.at(s, (i - 1) * 0.55); r.pickups.push({ kind, on: true, t: 0, x: p.x, y: p.y, i: p.i }); }); this.sB = s; }
  coller(c, dt) { const r = this.r, P = this.P, T = r.track, d = P.prog - c.prog, j = (c.i + Math.max(3, Math.round((5 + Math.abs(c.vf) * 0.36) / T.ds))) % T.n, l = r.line[j]; c.ctl.fire = c.ctl.mine = false; steerTo(r, c, dt, T.px[j] - T.ty[j] * l, T.py[j] + T.tx[j] * l, Math.min(c.ai.prof[j], Math.max(4, P.vf + clamp((d - 11) * 0.8, -8, 9)))); }
  take(p) { this.pris = p.kind; return 0; }
  prise(p, c) { if (c === this.P && this.geste?.id === 'bonus') this.suivant(); }
  step(dt) {
    const { r, P } = this; if (r.countdown > 0 || this.R.done) return; P.hp = Math.max(P.hp, P.hpMax * 0.4); if (this.pause > 0) { this.pause -= dt; if (this.pause <= 0) this.lancer(); return; } this.t += dt; const g = this.geste?.id, s = P.prog;
    if (g === 'gaz') { if (P.vf > 15 && this.t > 2) this.suivant(); }
    else if (g === 'tourne') { const q = this.portes[0]; if (s > q.s) { const v = -(P.x - q.x) * Math.sin(q.a) + (P.y - q.y) * Math.cos(q.a), ok = Math.abs(v) < q.w * 0.5 + 0.4; if (ok) this.passees++; r.emit('porte', ok ? { k: this.passees, n: 4 } : { l: null }); this.portes.shift(); if (this.passees >= 4) this.suivant(); this.marques(); } }
    else if (g === 'frein') { const f = this.cadre, ca = Math.cos(f.a), sa = Math.sin(f.a), u = (P.x - f.x) * ca + (P.y - f.y) * sa; this.tenu = Math.abs(u) < (f.l - P.len) / 2 + 0.8 && Math.hypot(P.vx, P.vy) < 1.3 ? this.tenu + dt : 0; if (this.tenu > 0.35) { this.suivant(); this.marques(); } else if (s > f.s + 16 && P.vf > 0) { r.emit('dit', { t: 'Trop loin. Une autre place arrive', k: '', d: 1700 }); this.poserCadre(); this.marques(); } }
    else if (g === 'recule') { if (P.vf < -2.2) this.suivant(); }
    else if (g === 'nitro') { if (P.boosting) this.souffle += dt; if (P.nitro < 15 && !P.boosting) P.nitro = 60; if (this.souffle > 1.3) this.suivant(); }
    else if (g === 'tir') { P.ammo = 100; const n = this.cib.filter((c) => c.dead).length; if (n > (this.n || 0)) r.emit('cible', { n, of: 3 }); this.n = n; if (n >= 3) this.suivant(); else if (s > this.sC + 14) this.poserCibles(); }
    else if (g === 'mine') { if (P.mines < this.mines) this.suivant(); }
    else if (g === 'bonus') { if (s > this.sB + 10) this.poserCaisses(); }
    else if (g === 'camera') { if (this.cam || this.t > 25) this.suivant(this.cam); }
  }
  // le conducteur des essais : fait ce que la consigne demande
  static auto(R) {
    const G = R.game, rouler = (r, c, dt, v = 1) => { const T = r.track, j = (c.i + Math.max(3, Math.round((5 + Math.abs(c.vf) * 0.36) / T.ds))) % T.n, l = r.line[j]; steerTo(r, c, dt, T.px[j] - T.ty[j] * l, T.py[j] + T.tx[j] * l, c.ai.prof[j] * v); };
    return (r, c, dt) => {
      const g = G.geste?.id, q = c.ctl; q.fire = q.mine = false; if (g === 'tourne' && G.portes?.[0] && G.pret) { const p = G.portes[0]; steerTo(r, c, dt, p.x, p.y, 13); return; } if (g === 'frein' && G.pret) { const d = G.cadre.s - c.prog; rouler(r, c, dt, 0.7); q.turbo = false; const v = d > 0 ? Math.sqrt(18 * d) : 0; if (c.vf > v) { q.gas = 0; q.brake = c.vf > 0.8 ? 1 : 0; } return; } if (g === 'recule') { q.gas = 0; q.brake = 1; q.steer = 0; return; }
      if (g === 'tir' && G.pret) { const o = G.cib.filter((k) => !k.dead && !k.out)[0]; if (o) { const d = Math.hypot(o.x - c.x, o.y - c.y); if (d < 60 && o.prog > c.prog) { steerTo(r, c, dt, o.x, o.y, 9); q.fire = d < 44; return; } } }
      if (g === 'bonus' && r.pickups[0] && G.sB - c.prog < 45) { steerTo(r, c, dt, r.pickups[1].x, r.pickups[1].y, 15); return; } rouler(r, c, dt); q.turbo = g === 'nitro' && G.pret; q.mine = g === 'mine' && G.pret && G.t > 1; if (g === 'camera' && G.t > 2) G.cam = true;
    };
  }
}

// --- monter les trois parties qui se conduisent -----------------------------------------------------------
const UPV = { engine: 1, tires: 1, armor: 1, gun: 1 };
export const PIECES = { engine: ['Un moteur mieux nourri', 'Il pousse plus fort et plus longtemps.', 'Vitesse'], tires: ['Des pneus tendres', 'Tu passes les virages sans lever le pied.', 'Tenue'], armor: ['Un blindage', 'Tu encaisses, et on hésite à te pousser.', 'Solidité'] };
export const statsV = (p) => fightStats(racerById('mistral'), p ? { ...UPV, [p]: 4 } : UPV, false);
export function monterV(m, me, piece, seed = 1) {
  if (m === 'ecole') {
    const car = racerById('mistral'), E = [{ isPlayer: true, did: 'me', ...me, car, up: UPV, stats: fightStats(car, UPV, false), skill: 0.9, aggr: 0.4, slot: 0, arme: 'mine', mines: 3, life: 2 }], autre = (npc, i, id, o) => { const c = racerById(id), s = fightStats(c, {}, false); E.push({ npc, did: npc + i, name: c.name, color: ['#d8d2c2', '#7a8b99', '#b98a2e', '#c3271b'][i], color2: '#e8e6e0', pattern: 'uni', num: 0, car: c, up: {}, stats: s, skill: 0.9, aggr: 0, mines: 0, slot: 1 + i, ...o }); };
    ['clea', 'deuche', 'sept'].forEach((id, i) => autre('cible', i, id, { life: 0.4 })); autre('suiveur', 3, 'rs', { life: 1 });
    return { track: PLACE_V, E, opts: { mode: 'jeu', laps: 999, seed, soft: false, unarmed: false, special: true, bonus: false, rubber: 0, countdown: 3, rules: { goal: 'service', guide: true } } };
  }
  const re = m === 'revanche', mix = cleanMix({ ...defMix(), place: 'port', car: 'mistral', n: re ? 5 : 3, laps: 2, lvl: re ? 1 : 0, opp: 'cat' }), B = buildMix(mix, false, me, seed), P = B.E.find((e) => e.isPlayer), up = re && piece ? { ...UPV, [piece]: 4 } : UPV; P.life = 2; P.up = up; P.stats = fightStats(P.car, up, false);
  // des adversaires à portée : un peu en dessous la première fois, à peu près au même niveau ensuite
  const ref = fightStats(P.car, UPV, false), f = re ? 0.985 : 0.92; for (const e of B.E) if (!e.isPlayer) { for (const q of ['vmax', 'acc', 'grip']) e.stats[q] = e.stats[q] * 0.25 + ref[q] * f * 0.75; e.up = { ...e.up, gun: re ? 1 : 0 }; e.stats.gunDmg = (ref.gunDmg || 1) * (re ? 0.55 : 0.35); e.aggr = re ? 0.5 : 0.15; }
  return { track: mix.place, E: B.E, opts: { ...B.opts, bonus: true }, laps: 2 };
}
export const cleanVisite = (o) => (o && typeof o === 'object' ? { k: clamp(Math.round(+o.k) || 0, 0, PARTIES_V.length), piece: PIECES[o.piece] ? o.piece : null, fini: !!o.fini, p1: clamp(Math.round(+o.p1) || 0, 0, 9), p2: clamp(Math.round(+o.p2) || 0, 0, 9), t: Math.max(0, +o.t || 0) } : null);
