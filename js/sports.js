// Les sports en voiture : tirs au but, pétanque, curling, mini-golf, billard, flipper, tir, froussard.
// Chaque jeu se branche sur les règles de course (voir rules.js) ; rien ici ne touche à l'écran.
import { clamp, clamp01, lerp, wrapAngle, rng } from './util.js';
import { thing } from './things.js';
import { GOLF, TABLE, BILLES, FLIP, QUAI, BOULES, STAND, TIR } from './data/sports.js';

export const poser = (c, x, y, a) => Object.assign(c, { x, y, a, px: x, py: y, pa: a, vx: 0, vy: 0, vf: 0, vl: 0, w: 0, spin: 0, z: 0, pz: 0, vz: 0, air: false, slip: 0, boosting: false, flat: 0 });
const immobile = (r, c) => { c.vx = c.vy = c.vf = c.vl = c.w = c.spin = c.slip = 0; c.boosting = false; }, vit = (o) => Math.hypot(o.vx, o.vy), virg = (v, n = 1) => v.toFixed(n).replace('.', ',');
const gauss = (R) => (R() + R() + R() + R() - 2) * 1.0; // à peu près entre -1,5 et 1,5
// moteur coupé : la voiture file sur son élan, le volant lui donne un peu d'effet
export function filer(r, c, dt) {
  const s = vit(c), n = Math.max(0, s - (c.mu || 6) * dt), k = s > 0.01 ? n / s : 0, e = c.effet && s > 2 ? c.ctl.steer * c.effet * dt : 0, ce = Math.cos(e), se = Math.sin(e), vx = c.vx * k, vy = c.vy * k; c.vx = vx * ce - vy * se; c.vy = vx * se + vy * ce; c.spin *= Math.exp(-0.9 * dt); if (n < 0.4) c.spin *= Math.exp(-6 * dt); c.a = wrapAngle(c.a + (c.spin + (e ? e / dt : 0)) * dt); c.x += c.vx * dt; c.y += c.vy * dt; r.collideWall(c, dt); const ca = Math.cos(c.a), sa = Math.sin(c.a); c.vf = c.vx * ca + c.vy * sa; c.vl = -c.vx * sa + c.vy * ca; c.w = 0; c.slip = s > 3 ? clamp01(0.25 + Math.abs(c.vl) * 0.08) : 0; c.boosting = false; c.i = r.track.nearestIdx(c.x, c.y);
}

// chacun son tour : les noms, qui joue, et la voiture que l'on regarde
export class Tour {
  constructor(R, o) { this.R = R; this.r = R.r; this.o = o; this.names = o.names?.length ? o.names : ['Moi']; this.who = 0; this.t = 0; this.st = ''; this.P = this.r.player; this.rnd = rng((this.r.seed0 || 7) * 13 + 5); this.lvl = o.lvl ?? 1; this.suivi = this.P; }
  dire(t, k = '', d = 1500, x = {}) { this.r.emit('sport', { t, k, d, ...x }); }
  passer(st) { this.st = st; this.t = 0; }
  atoi(n) { this.dire(`À toi, ${n}`, '', 1300); }
  // où partira la balle si l'on fonce tout droit : une ligne à dessiner
  ligne(b, c) { const ca = Math.cos(c.a), sa = Math.sin(c.a), dx = b.x - c.x, dy = b.y - c.y, u = dx * ca + dy * sa, v = -dx * sa + dy * ca, R = b.r + c.r; if (u < 0 || Math.abs(v) > R * 0.96 || u > 60) return null; const e = Math.sqrt(R * R - v * v), nx = ca * e - sa * v, ny = sa * e + ca * v, l = Math.hypot(nx, ny); return { x: b.x, y: b.y, ux: nx / l, uy: ny / l }; }
  // un seul joueur face au robot, ou plusieurs : qui a gagné, et avec combien
  finir(T, mot) { const a = T[0], b = T[1]; if (T.length < 2) { this.R.end(true, mot || `${a.total}`, ''); return; } const nul = a.total === b.total; this.R.end(!nul && !!a.moi, nul ? 'Égalité' : this.names.length > 1 ? `${a.name} gagne !` : a.moi ? 'Gagné !' : 'Perdu', T.map((e) => e.total).join(' à ')); }
}

// --- tirs au but ----------------------------------------------------------------------
export class Tirs extends Tour {
  constructor(R, o) {
    super(R, o); const A = this.r.track.arena; this.gx = A.goal[0]; this.gw = A.goal[1]; this.n = o.tirs || 5; this.robot = this.r.cars.find((c) => !c.isPlayer); this.duel = this.names.length < 2 && !o.seul; this.S = this.duel ? [[], []] : this.names.map(() => []); this.b = thing('ballon', 0, 0, { live: true, lift: 0.17 }); this.ball = this.b; this.r.things.push(this.b); this.k = 0; this.placer();
  }
  // en duel, on alterne : je tire, il tire ; à plusieurs, le robot garde pour tout le monde
  get tireur() { return this.duel && this.k % 2 ? this.robot : this.P; } get gardien() { return this.tireur === this.P ? this.robot : this.P; }
  get camp() { return this.duel ? this.k % 2 : this.k % this.names.length; }
  placer() {
    const T = this.tireur, G = this.gardien, b = this.b, R = this.rnd; poser(T, this.gx + TIR.depart, R.range(-9, 9), 0); poser(G, this.gx - 1.6 - 0.2, 0, -Math.PI / 2); G.y = G.py = 0; Object.assign(b, { x: this.gx + TIR.ballon, y: 0, px: this.gx + TIR.ballon, py: 0, vx: 0, vy: 0, z: 0, pz: 0, vz: 0, last: null, gone: false, sans: null });
    T.a = T.pa = Math.atan2(b.y - T.y, b.x - T.x); T.nitro = 60; G.guide = (r, c, dt) => this.garder(c, dt); T.guide = T === this.robot ? (r, c, dt) => this.elancer(c, dt) : null; this.vise = (R() < 0.5 ? -1 : 1) * R.range(0.3, 0.8) * this.gw + gauss(R) * [2.2, 1.3, 0.6][this.lvl]; this.pas = R.range(0.6, 1.4); this.bon = R(); this.react = null; this.vu = false; this.passer('elan'); this.suivi = this.P; this.cadre = { x0: this.gx + TIR.depart - 7, x1: this.gx + 9, y0: -24, y1: 24, tilt: 0.3 };
    if (!this.duel && this.names.length > 1) this.atoi(this.names[this.camp]); else this.dire(T === this.P ? 'À toi de tirer' : 'À toi de garder', '', 1200);
  }
  // la voiture du gardien ne quitte pas sa ligne : elle avance ou recule, en travers
  garder(c, dt) {
    const b = this.b, vol = this.st === 'vol'; let u = 0; if (c === this.P) { const k = c.ctl; u = clamp((k.brake > 0 ? 1 : 0) - (k.gas > 0 ? 1 : 0) + k.steer, -1, 1); }
    else { const L = [[0.38, 10.5, 3.4], [0.3, 13, 2.4], [0.2, 16.5, 1.3]][this.lvl]; if (vol) { this.react ??= L[0] * this.rnd.range(0.7, 1.3); this.react -= dt; if (this.react <= 0) { this.but ??= (() => { const t = (c.x - b.x) / Math.max(4, b.vx); return clamp(b.y + b.vy * t + gauss(this.rnd) * L[2], -this.gw, this.gw); })(); u = clamp((this.but - c.y) * 0.9, -1, 1); } this.vmax = L[1]; } else { this.but = null; u = clamp((Math.sin(this.r.time * 2.1) * 2.6 - c.y) * 0.5, -0.3, 0.3); } }
    const V = c === this.P ? 15.5 : this.vmax || 13; c.vy += (u * V - c.vy) * Math.min(1, 7 * dt); c.vx = 0; c.y = clamp(c.y + c.vy * dt, -this.gw - 1, this.gw + 1); if (Math.abs(c.y) > this.gw + 0.9) c.vy = 0; c.x = this.gx - 1.8; c.a = -Math.PI / 2; c.vf = -c.vy; c.vl = c.w = c.spin = 0; c.slip = Math.abs(u * V - c.vy) > 7 ? 0.5 : 0; c.i = this.r.track.nearestIdx(c.x, c.y);
  }
  elancer(c, dt) { // le robot court vers le ballon pour l'envoyer là où il regarde
    const b = this.b; if (this.st !== 'elan') { c.guide = null; c.brain = (r, k) => { k.ctl.gas = 0; k.ctl.brake = k.vf > 0.5 ? 1 : 0; k.ctl.steer = 0; }; return; } if (this.t < this.pas) { immobile(this.r, c); return; } const u = Math.atan2(this.vise - b.y, this.gx - b.x), e = c.len / 2 + b.r, tx = b.x - Math.cos(u) * e, ty = b.y - Math.sin(u) * e, d = Math.hypot(tx - c.x, ty - c.y), l = clamp01((d - 1) / 9), a = Math.atan2(ty - Math.sin(u) * 9 * l - c.y, tx - Math.cos(u) * 9 * l - c.x), V = Math.min(lerp(22, 33, this.lvl / 2), vit(c) + 17 * dt);
    c.a = wrapAngle(c.a + wrapAngle((d < 2 ? u : a) - c.a) * Math.min(1, 9 * dt)); c.vx = Math.cos(c.a) * V; c.vy = Math.sin(c.a) * V; c.vf = V; c.vl = 0; c.x += c.vx * dt; c.y += c.vy * dt; c.i = this.r.track.nearestIdx(c.x, c.y);
  }
  step(dt) {
    this.t += dt; const b = this.b, T = this.tireur, r = this.r; if (this.R.done) return;
    if (this.st === 'elan') { this.trait = T === this.P ? this.ligne(b, T) : null; if (b.last === T) { this.trait = null; this.passer('vol'); b.sans = T; if (T === this.robot) { const u = Math.atan2(this.vise - b.y, this.gx - b.x), v = Math.min(52, vit(b)); b.vx = Math.cos(u) * v; b.vy = Math.sin(u) * v; } r.emit('frappe', { x: b.x, y: b.y }); } else if (this.t > 22) { b.last = T; this.passer('vol'); } return; }
    if (this.st === 'vol') {
      if (T === this.P) { T.ctl.gas = 0; T.ctl.turbo = false; T.ctl.brake = T.vf > 0.5 ? 1 : 0; const f = Math.exp(-2.4 * dt); T.vx *= f; T.vy *= f; } const but = b.x > this.gx + 0.6 && Math.abs(b.y) < this.gw && b.z < 5, stop = b.vx < 1.5 || this.t > 4.5; if (b.last === this.gardien) this.arret = true;
      if (but || stop) { this.S[this.camp].push(but ? 1 : 0); const moi = T === this.P; if (but) { r.emit('but', { k: moi ? 0 : 1, car: null, x: b.x, y: b.y, muet: true }); this.dire(moi ? 'But !' : 'But encaissé', moi ? 'gold' : 'bad', 1500, { buzz: moi ? 160 : 60 }); } else this.dire(this.arret ? (moi ? 'Arrêté !' : 'Tu l\'as !') : 'À côté', moi ? 'bad' : 'gold', 1500, { son: moi ? '' : 'buy' }); this.arret = false; this.passer('compte'); } return;
    }
    if (this.st === 'compte' && this.t > 1.6) { this.k++; const c = this.duel ? 2 : this.names.length, [a, q] = this.S, reste = (S) => this.n - S.length; if (this.duel && ((this.k >= this.n * 2 && !(this.k % 2) && somme(a) !== somme(q)) || (this.k < this.n * 2 && (somme(a) > somme(q) + reste(q) || somme(q) > somme(a) + reste(a)))) || !this.duel && this.k >= this.n * c || this.k >= this.n * c + 14) { this.finir(this.table()); return; } if (this.duel && this.k === this.n * 2) this.dire('Égalité : mort subite', 'gold', 1600); this.placer(); }
  }
  table() { const nom = this.duel ? [this.names[0], this.robot.name] : this.names; return this.S.map((s, i) => ({ name: nom[i], i, moi: !i, total: somme(s), sub: s.map((v) => (v ? '●' : '○')).join(' ') })).sort((a, b) => b.total - a.total); }
  hud() { return this.duel ? { t: `${somme(this.S[0])} – ${somme(this.S[1])}`, sub: `${this.k >= this.n * 2 ? 'Mort subite' : `Frappe ${Math.min(this.n, (this.k >> 1) + 1)}/${this.n}`}, ${this.tireur === this.P ? 'tu tires' : 'tu gardes'}`, col: ['#4aa8ff', '#ff5a3c'] } : { t: `${somme(this.S[this.camp])} but${somme(this.S[this.camp]) > 1 ? 's' : ''}`, sub: `${this.names[this.camp]}, frappe ${Math.floor(this.k / this.names.length) + 1}/${this.n}` }; }
}
const somme = (L) => L.reduce((a, b) => a + b, 0);

// --- pétanque et curling ---------------------------------------------------------------
export class Boules extends Tour {
  constructor(R, o) {
    super(R, o); this.q = BOULES[o.sport]; this.glace = o.sport === 'curling'; this.n = o.manches || 3; this.C = []; for (const c of this.r.cars) (this.C[c.camp] ||= []).push(c); this.pts = this.C.map(() => 0); this.H = this.C.map(() => []); this.m = 0; this.tete = 0; this.but = { x: 0, y: 0 }; if (!this.glace) { this.coch = thing('cochonnet', 0, 0, { live: false }); this.r.things.push(this.coch); } for (const c of this.r.cars) { c.st = { ...c.st, acc: Math.max(c.st.acc, 12.5), vmax: Math.max(c.st.vmax, 31) }; c.home = null; } this.manche();
  }
  nom(k) { return this.C.length === this.names.length ? this.names[k] : k ? this.C[k][0].name : this.names[0]; }
  manche() { const q = this.q, R = this.rnd; for (const c of this.r.cars) { c.out = true; c.jouee = false; c.guide = immobile; } if (this.glace) this.but = { x: q.maison[0], y: q.maison[1] }; else { this.but = { x: R.range(...q.but[0]), y: R.range(...q.but[1]) }; Object.assign(this.coch, { ...this.but, px: this.but.x, py: this.but.y, vx: 0, vy: 0, live: false }); this.but = this.coch; } this.m++; this.lancer(this.tete); }
  d(c) { return Math.hypot(c.x - this.but.x, c.y - this.but.y); }
  // du plus près au plus loin, voitures lancées seulement
  ordre() { return this.r.cars.filter((c) => c.jouee && !c.out).map((c) => ({ c, d: this.d(c) })).sort((a, b) => a.d - b.d); }
  marque() { const L = this.ordre(); if (!L.length || (this.glace && L[0].d > this.q.R[2] + 2)) return null; const k = L[0].c.camp; let n = 0; for (const e of L) { if (e.c.camp !== k || (this.glace && e.d > this.q.R[2] + 2)) break; n++; } return { k, n, d: L[0].d }; }
  suivant() { const reste = this.C.map((L) => L.filter((c) => !c.jouee).length); if (!somme(reste)) return -1; const N = this.C.length; if (this.glace) { for (let i = 1; i <= N; i++) { const k = (this.camp + i) % N; if (reste[k]) return k; } } const M = this.marque(), pire = (k) => Math.min(...this.C[k].filter((c) => c.jouee).map((c) => this.d(c)), 1e9); const L = reste.map((n, k) => (n && k !== M?.k ? k : -1)).filter((k) => k >= 0).sort((a, b) => pire(b) - pire(a) || reste[b] - reste[a]); return L.length ? L[0] : M.k; }
  lancer(k) {
    this.camp = k; const c = this.C[k].find((e) => !e.jouee), q = this.q, bot = this.C.length !== this.names.length && k > 0; c.out = false; poser(c, q.depart, 0, 0); c.jouee = true; c.auto = bot; c.guide = bot ? this.robot(c) : null; c.nitro = 0; c.mu = q.mu; c.effet = bot ? 0 : q.effet; this.act = this.suivi = c; this.r.player = c; this.passer('elan'); this.vl = 0;
    if (this.names.length > 1) this.atoi(this.names[k]); else if (this.m === 1 && !bot && !this.dit) { this.dit = true; this.dire('Prends ton élan, lâche à la ligne', '', 2200); }
  }
  // viser le but, ou chasser la voiture qui tient le point ; l'angle qui évite les autres
  robot(c) {
    const q = this.q, R = this.rnd, L = this.lvl, M = this.marque(), prox = M && M.k !== c.camp && M.d < 4.5 ? this.ordre()[0].c : null, tire = prox && R() < [0.15, 0.4, 0.62][L], cx = tire ? prox.x : this.but.x - (this.glace ? 0 : 1.6), cy = tire ? prox.y : this.but.y, H = this.r.track.arena.h - 3; let best = null;
    for (let y0 = -H * 0.6; y0 <= H * 0.6; y0 += 1.2) { const a = Math.atan2(cy - y0, cx - q.depart); let g = 0; for (const o of this.r.cars) { if (o === c || o.out || !o.jouee || o === prox) continue; const dx = o.x - q.depart, dy = o.y - y0, u = dx * Math.cos(a) + dy * Math.sin(a), v = Math.abs(-dx * Math.sin(a) + dy * Math.cos(a)); if (u > 0 && u < Math.hypot(cx - q.depart, cy - y0) + 1) g += Math.max(0, 4 - v); } const s = g * 3 + Math.abs(y0) * 0.12 + R() * 0.4; if (!best || s < best.s) best = { s, y0, a }; }
    const a = best.a + gauss(R) * [0.028, 0.016, 0.008][L] * (this.glace ? 0.6 : 1), x1 = q.ligne - c.len / 2, D = (cx - x1) / Math.cos(a), v = Math.sqrt(2 * q.mu * Math.max(4, D)) * (1 + gauss(R) * [0.06, 0.034, 0.016][L]) * (tire ? 1.22 : 1), run = (x1 - q.depart) / Math.cos(a), acc = (v * v) / (2 * run), pause = R.range(0.5, 1.1); poser(c, q.depart, best.y0, a);
    return (r, k, dt) => { if (this.t < pause) { immobile(r, k); return; } const s = vit(k) + acc * dt; k.a = a; k.vx = Math.cos(a) * s; k.vy = Math.sin(a) * s; k.vf = s; k.x += k.vx * dt; k.y += k.vy * dt; k.i = r.track.nearestIdx(k.x, k.y); };
  }
  step(dt) {
    this.t += dt; const { r, q, act: c } = this; if (this.R.done) return; const nez = c.x + Math.cos(c.a) * c.len * 0.5; this.vue();
    if (this.st === 'elan') { if (nez > q.ligne) { this.vl = vit(c); c.guide = filer; c.boosting = false; this.passer('roule'); r.emit('lancer', { v: this.vl, sec: true }); } else if (this.t > 45) { c.guide = filer; this.passer('roule'); } return; }
    if (this.st === 'roule') {
      if (this.glace && c.effet) { const b = c.ctl.gas > 0 && vit(c) > 1.5; c.mu = b ? q.mu * 0.8 : q.mu; if (b && !this.bal) this.r.emit('sport', { t: '', balai: true }); this.bal = b; } const bouge = r.cars.some((k) => !k.out && vit(k) > 0.12) || (this.coch && vit(this.coch) > 0.2); this.calme = bouge ? 0 : (this.calme || 0) + dt; if ((this.calme > 0.45 && this.t > 0.6) || this.t > 24) { for (const k of r.cars) if (!k.out) immobile(r, k); this.compter(); } return;
    }
    if (this.st === 'compte' && this.t > 1.35) { const k = this.suivant(); if (k >= 0) { this.lancer(k); return; } this.passer('bilan'); const M = this.marque(); if (M) { this.pts[M.k] += M.n; this.tete = M.k; } this.C.forEach((_, i) => this.H[i].push(M && M.k === i ? M.n : 0)); const moi = M && this.names.length < 2 ? M.k === 0 : null; this.dire(!M ? 'Mène nulle' : `${this.nom(M.k)} : ${M.n} point${M.n > 1 ? 's' : ''}`, moi === false ? 'bad' : 'gold', 2400, { son: moi === false ? '' : 'buy' }); return; }
    if (this.st === 'bilan' && this.t > 2.9) { if (this.m >= this.n) { const [a, b] = this.table(); if (b && a.total === b.total && this.m < this.n + 3) { this.dire('Égalité : une de plus', 'gold', 1600); this.manche(); } else this.finir(this.table()); } else this.manche(); }
  }
  compter() { const c = this.act, d = this.d(c), M = this.marque(), tient = M && this.ordre()[0].c === c, bot = c.auto; if (this.glace && c.x < q0(this)) { c.out = true; this.dire('Trop court, la pierre est retirée', bot ? '' : 'bad', 1400); } else this.dire(`${virg(d)} m${tient ? ', le point' : ''}`, tient && !bot ? 'gold' : tient ? 'bad' : '', 1300, { buzz: tient && !bot ? 60 : 0 }); this.passer('compte'); }
  vue() { const q = this.q, b = this.but, c = this.act, W = this.r.track.arena.h + 1.5; if (this.st === 'bilan') this.cadre = { x0: b.x - 17, x1: b.x + 17, y0: b.y - 13, y1: b.y + 13, tilt: 0.24 }; else { const x = Math.min(c.x, b.x) - 9; this.cadre = { x0: Math.max(q.depart - 7, Math.min(x, b.x - 26)), x1: Math.max(b.x, this.st === 'elan' ? b.x : c.x) + 15, y0: -W, y1: W, tilt: 0.3 }; } }
  table() { return this.C.map((_, i) => ({ name: this.nom(i), i, moi: !i, total: this.pts[i], sub: this.H[i].join(' + ') || '0' })).sort((a, b) => b.total - a.total); }
  hud() { const M = this.marque(); return { t: this.C.length === 2 ? `${this.pts[0]} – ${this.pts[1]}` : `${this.nom(this.camp)} : ${this.pts[this.camp]}`, sub: `${this.glace ? 'Manche' : 'Mène'} ${Math.min(this.m, this.n)}/${this.n}${M ? `, ${this.nom(M.k)} tient ${M.n > 1 ? `${M.n} points` : 'le point'}` : ''}`, col: this.C.length === 2 ? ['#ffc21a', '#ff5a3c'] : null }; }
}
const q0 = (g) => g.q.maison[0] - g.q.R[2] * 3.2; // en deçà, une pierre gêne plus qu'elle ne sert

// --- une balle à pousser : golf et billard se jouent de la même façon ---------------------
// Gauche et droite tournent autour de la balle ; garder l'accélérateur remplit la jauge, le lâcher lance la voiture.
class Queue extends Tour {
  // la place est libre, et rien ne sépare la voiture de la balle
  libre(d) { const T = this.r.track, c = this.P, b = this.b, ca = Math.cos(this.ang), sa = Math.sin(this.ang), l = c.len / 2 + b.r + d; for (let k = l + c.len / 2; k > b.r + 0.6; k -= 0.9) if (T.wallAt(b.x - ca * k, b.y - sa * k) > -c.wid * 0.5 - 0.15) return false; return this.gene ? !this.gene(b.x - ca * l, b.y - sa * l, this.ang, c) : true; }
  poserPour(a, bot) { const P = this.P, b = this.b; this.ang = a; this.p = 0; this.sens = 1; this.arme = false; this.tenu = 0; this.lacher = true; this.rec = this.haut = undefined; b.last = null; b.sans = P; P.auto = !!bot; this.passer('vise'); this.ranger(0); P.guide = bot || ((r, c, dt) => this.viserMain(c, dt)); }
  // derrière la balle, aussi loin que la place le permet ; adossée à un mur, la voiture grimpe dessus
  ranger(dt) { const P = this.P, b = this.b, D = [7, 5, 3.4, 2, 0.9, 0.3], d = D.find((q) => this.libre(q)), v = d ?? 1.4, z = d === undefined ? 1.15 : 0, k = 1 - Math.exp(-10 * dt); this.rec = this.rec === undefined ? v : this.rec + (v - this.rec) * k; this.haut = this.haut === undefined ? z : this.haut + (z - this.haut) * k; const l = P.len / 2 + b.r + this.rec, x = P.px, y = P.py; immobile(this.r, P); P.a = this.ang; P.x = b.x - Math.cos(P.a) * l; P.y = b.y - Math.sin(P.a) * l; P.z = this.haut; P.i = this.r.track.nearestIdx(P.x, P.y); if (!dt) Object.assign(P, { px: P.x, py: P.y, pa: P.a, pz: P.z }); else P.vf = Math.hypot(P.x - x, P.y - y) / dt * 0.3; }
  viserMain(c, dt) {
    const k = c.ctl, s = Math.abs(k.steer) > 0.15 ? k.steer : 0; if (this.R.done || this.st !== 'vise') return; this.tenu = s ? this.tenu + dt : 0; this.ang = wrapAngle(this.ang + s * lerp(0.22, 1.9, clamp01((this.tenu - 0.12) / 0.9)) * dt); this.ranger(dt);
    if (this.lacher) { if (!k.gas) this.lacher = false; return; } if (k.gas > 0) { this.arme = true; this.p += this.sens * dt / 1.25; if (this.p >= 1) { this.p = 1; this.sens = -1; } else if (this.p <= 0) { this.p = 0; this.sens = 1; } } else if (this.arme) { if (this.p < 0.03) { this.arme = false; this.p = 0; this.sens = 1; } else this.foncer(this.p * this.VB); } if (k.brake > 0 && this.arme) { this.arme = false; this.p = 0; this.sens = 1; this.lacher = true; }
  }
  // la voiture part tout droit et donne exactement cette vitesse à la balle
  foncer(vb) {
    const P = this.P, b = this.b, a = this.ang, V = Math.min(46, vb * 0.75 + 3), d0 = Math.max(0.2, this.rec), acc = (V * V) / (2 * d0); let v = 0, d = d0; this.passer('elan'); this.r.emit('lancer', { v: vb, sec: true }); P.guide = (r, c, dt) => {
      if (this.st === 'elan') { v = Math.min(V, v + acc * dt); d -= v * dt; if (d <= 0) { d = 0; b.vx = Math.cos(a) * vb; b.vy = Math.sin(a) * vb; b.last = c; b.live = true; this.frappe(vb); this.r.emit('clac', { x: b.x, y: b.y, v: vb, car: c }); v *= 0.3; } } else v *= Math.exp(-5 * dt); if (v < 0.2) v = 0; c.vx = Math.cos(a) * v; c.vy = Math.sin(a) * v; c.x += c.vx * dt; c.y += c.vy * dt; c.vf = v; c.vl = c.w = c.spin = 0; c.z = Math.max(0, c.z - 4 * dt); c.slip = v > 6 && this.st !== 'elan' ? 0.7 : 0; if (r.track.wallAt(c.x, c.y) > -c.len * 0.5) v = 0; c.i = r.track.nearestIdx(c.x, c.y);
    };
  }
  // jusqu'où file la ligne de visée avant le premier mur
  rayon(x, y, a, max = 70) { const T = this.r.track, ca = Math.cos(a), sa = Math.sin(a); for (let k = 0; k < max; k += 0.7) if (T.wallAt(x + ca * k, y + sa * k) > -this.b.r) return k; return max; }
}

// --- mini-golf ---------------------------------------------------------------------------
export class Golf extends Queue {
  constructor(R, o) { super(R, o); this.VB = 52; this.n = o.trous || 9; this.S = this.names.map(() => []); this.k = 0; this.b = this.ball = thing('balle', 0, 0, { live: true, bb: 0.7 }); this.r.things.push(this.b); this.helices = GOLF.filter((t) => t.h).map((t) => ({ x: t.h[0], y: t.h[1], l: t.h[2], v: t.h[3] * Math.PI * 2, a: 0, k: t.k })); this.depart(); }
  get T() { return GOLF[this.k]; }
  // distance parcourue sur l'herbe, d'après la vitesse
  portee(v) { return Math.max(0, v - 5) / 0.55 + Math.min(v, 6) ** 2 / 9; }
  depart() { const T = this.T, b = this.b; this.coups = 0; this.der = [...T.tee]; Object.assign(b, { x: T.tee[0], y: T.tee[1], px: T.tee[0], py: T.tee[1], vx: 0, vy: 0, z: 0, vz: 0, gone: false, last: null }); this.viser(); this.cadre = { x0: T.cx - 43, x1: T.cx + 43, y0: T.cy - 27, y1: T.cy + 27, tilt: 0.2 }; if (this.names.length > 1) this.dire(`${T.nom} : à ${this.names[this.who]}`, '', 1500); else this.dire(`Trou ${this.k + 1} : ${T.nom}, par ${T.par}`, '', 1700); }
  // prochain point à viser : le trou s'il est en vue, sinon le premier passage du chemin qui l'est
  but() { const T = this.T, b = this.b, L = [T.trou, ...T.v.slice().reverse()], voit = (p) => { const d = Math.hypot(p[0] - b.x, p[1] - b.y), n = Math.ceil(d); for (let i = 1; i < n; i++) if (this.r.track.wallAt(lerp(b.x, p[0], i / n), lerp(b.y, p[1], i / n)) > -1.6 || this.mouille(lerp(b.x, p[0], i / n), lerp(b.y, p[1], i / n), -0.5)) return false; return true; }; return L.find(voit) || T.v[0] || T.trou; }
  mouille(x, y, m = 0) { return this.T.e.some((q) => Math.hypot(x - q[0], y - q[1]) < q[2] - m); }
  replacer() { if (this.st === 'vise') this.viser(); }
  viser() { const p = this.but(), b = this.b; this.poserPour(Math.atan2(p[1] - b.y, p[0] - b.x)); }
  frappe() { this.coups++; this.trait = null; this.passer('roule'); this.dire(`${this.coups}${this.coups > 1 ? 'e' : 'er'} coup`, '', 800); }
  step(dt) {
    this.t += dt; const { r, b, T } = this; if (this.R.done) return; for (const h of this.helices) { h.a = (h.a + h.v * dt) % (Math.PI * 2); if (h.k === this.k) { pale(h, b); } }
    const d = Math.hypot(b.x - T.trou[0], b.y - T.trou[1]), v = vit(b);
    if (this.st === 'vise') { const l = this.rayon(b.x, b.y, this.ang), p = this.arme ? this.p : 0; this.trait = { x: b.x, y: b.y, ux: Math.cos(this.ang), uy: Math.sin(this.ang), l: Math.min(l, this.arme ? Math.max(3, this.portee(p * this.VB)) : 16), p }; return; }
    if (this.st === 'elan') return;
    if (this.st === 'roule') {
      const sable = T.s.some((q) => Math.hypot(b.x - q[0], b.y - q[1]) < q[2]); if (sable) { const f = Math.exp(-4.2 * dt); b.vx *= f; b.vy *= f; } if (v < 6) { const k = Math.max(0, v - (sable ? 5 : 2.2) * dt) / (v || 1); b.vx *= k; b.vy *= k; } if (d < 3.2 && v < 11) { b.vx += ((T.trou[0] - b.x) / d) * 26 * dt; b.vy += ((T.trou[1] - b.y) / d) * 26 * dt; }
      if (d < 1.7 && v < 25) { b.gone = true; this.S[this.who][this.k] = this.coups; const e = this.coups - T.par; this.dire(this.coups === 1 ? 'Trou en un !' : e < -1 ? 'Aigle !' : e === -1 ? 'Oiselet !' : e === 0 ? 'Le par' : `+${e}`, e <= 0 ? 'gold' : '', 1700, { son: e <= 0 ? 'buy' : '', buzz: 80 }); r.emit('rentre', { x: T.trou[0], y: T.trou[1] }); this.passer('compte'); return; }
      if (this.mouille(b.x, b.y, 0.4) && b.z < 0.5) { this.coups++; r.emit('jet', { x: b.x, y: b.y, gros: true, car: b }); this.dire('Dans l\'eau : un coup de plus', 'bad', 1400); Object.assign(b, { x: this.der[0], y: this.der[1], px: this.der[0], py: this.der[1], vx: 0, vy: 0 }); this.arret(); return; }
      if ((v < 0.35 && this.t > 0.4) || this.t > 14) this.arret(); return;
    }
    if (this.st === 'compte' && this.t > 1.5) { this.who++; if (this.who >= this.names.length) { this.who = 0; this.k++; } if (this.k >= this.n) { this.k = this.n - 1; const L = this.table(); this.R.end(true, L.length > 1 ? `${L[0].name} gagne !` : `${L[0].total} coups`, L.length > 1 ? `${L[0].total} coups` : ''); return; } this.depart(); }
  }
  arret() { const b = this.b; b.vx = b.vy = 0; this.der = [b.x, b.y]; if (this.coups >= 10) { this.S[this.who][this.k] = 10; this.dire('Dix coups : on ramasse', 'bad', 1500); this.passer('compte'); return; } this.viser(); }
  table() { return this.S.map((s, i) => ({ name: this.names[i], i, moi: !i, total: somme(s.map((v) => v || 0)), sub: s.map((v) => v || '–').join(' ') })).sort((a, b) => a.total - b.total); }
  hud() { const s = somme(this.S[this.who].map((v) => v || 0)); return { t: `Trou ${this.k + 1}/${this.n}`, sub: `${this.names.length > 1 ? this.names[this.who] + ', ' : ''}${this.coups} coup${this.coups > 1 ? 's' : ''}, par ${this.T.par}, total ${s}`, ...(this.arme && this.st === 'vise' ? { p: this.p } : {}) }; }
}
// une pale de moulin repousse ce qu'elle touche
function pale(h, q) {
  const rayon = q.r;
  for (const s of [1, -1]) { const ca = Math.cos(h.a) * s, sa = Math.sin(h.a) * s, dx = q.x - h.x, dy = q.y - h.y, t = clamp(dx * ca + dy * sa, 0, h.l), ex = dx - ca * t, ey = dy - sa * t, d = Math.hypot(ex, ey), p = rayon + 0.6 - d; if (p <= 0 || !d) continue; const nx = ex / d, ny = ey / d, vx = -h.v * t * sa, vy = h.v * t * ca, vn = (q.vx - vx) * nx + (q.vy - vy) * ny; q.x += nx * p; q.y += ny * p; if (vn < 0) { q.vx -= nx * vn * 1.5; q.vy -= ny * vn * 1.5; q.live = true; } }
}

// --- billard -------------------------------------------------------------------------------
export class Billard extends Queue {
  constructor(R, o) {
    super(R, o); this.VB = 58; this.robot = o.contre === 'robot' && this.names.length < 2 ? o.adv || { name: 'Le robot' } : null; const N = this.robot ? 2 : this.names.length; this.S = Array.from({ length: N }, () => 0); this.F = this.S.map(() => 0); this.coups = 0; this.n0 = 0; const T = TABLE, mk = (x, y, n) => { const [c, raye] = n < 0 ? ['#f7f3e6'] : BILLES[n]; const q = thing('bille', x, y, { r: T.r, live: true, col: c, raye: !!raye, num: n + 1, fixe: n >= 0 }); this.r.things.push(q); return q; };
    this.b = this.ball = mk(...T.blanche, -1); this.L = []; const ordre = [0, 7, 1, 2, 9, 8, 3, 4, 5, 6]; let k = 0; for (let i = 0; i < 4; i++) for (let j = 0; j <= i; j++) this.L.push(mk(T.pied + i * T.r * 1.76, (j - i / 2) * T.r * 2.03, ordre[k++])); this.cadre = { x0: -T.w - 3, x1: T.w + 3, y0: -T.h - 3, y1: T.h + 3, tilt: 0.1 }; this.tour(true);
  }
  nom(k) { return this.robot && k ? this.robot.name : this.names[k]; } get restent() { return this.L.filter((q) => !q.gone); }
  gene(x, y, a, c) { return this.L.some((q) => !q.gone && [-0.4, 0, 0.4].some((k) => Math.hypot(q.x - x - Math.cos(a) * c.len * k, q.y - y - Math.sin(a) * c.len * k) < q.r + c.wid * 0.5 + 0.2)); }
  // meilleure bille à jouer : blanche dégagée, poche dégagée, coupe pas trop fine
  coup() {
    const b = this.b, r = TABLE.r, L = this.restent; let best = null; const clair = (x0, y0, x1, y1, sauf) => { const dx = x1 - x0, dy = y1 - y0, l = Math.hypot(dx, dy) || 1; return !L.some((q) => { if (q === sauf) return false; const t = clamp(((q.x - x0) * dx + (q.y - y0) * dy) / l, 0, l); return Math.hypot(q.x - x0 - (dx / l) * t, q.y - y0 - (dy / l) * t) < r * 2.02; }); };
    for (const q of L) for (const p of TABLE.P) { const d2 = Math.hypot(p[0] - q.x, p[1] - q.y) || 1, ux = (p[0] - q.x) / d2, uy = (p[1] - q.y) / d2, gx = q.x - ux * r * 2, gy = q.y - uy * r * 2, d1 = Math.hypot(gx - b.x, gy - b.y) || 1, vx = (gx - b.x) / d1, vy = (gy - b.y) / d1, cos = vx * ux + vy * uy; if (cos < 0.42 || !clair(b.x, b.y, gx, gy, q) || !clair(q.x, q.y, p[0], p[1], q)) continue; if (!p[0] && Math.abs(uy) < 0.5) continue; const s = cos * cos * 60 - d1 * 0.35 - d2 * 0.5; if (!best || s > best.s) best = { s, a: Math.atan2(vy, vx), v: ((9 + 0.3 * d2) / (cos * 0.95) + 0.3 * d1) }; }
    if (best) return best; const q = L.reduce((m, e) => (Math.hypot(e.x - b.x, e.y - b.y) < Math.hypot(m.x - b.x, m.y - b.y) ? e : m), L[0]); return { s: -99, a: Math.atan2(q.y - b.y, q.x - b.x), v: 34 };
  }
  tour(neuf) {
    const bot = this.robot && this.who === 1, C = this.coup(); this.rentrees = 0; this.blanche = false; for (const q of this.L) q.sans = this.P; this.poserPour(C.a + (bot ? 0 : this.n0 ? this.ecart(0.35) : 0), bot && this.robotJoue(C));
    if (neuf && bot) this.dire(`À ${this.robot.name}`, '', 900); else if (neuf && this.S.length > 1) { if (this.robot) this.dire('À toi', '', 900); else this.atoi(this.names[this.who]); }
  }
  // jamais posé pile dans l'axe : viser, c'est le jeu
  ecart(k) { return (this.rnd() < 0.5 ? -1 : 1) * k * this.rnd.range(0.6, 1.4); }
  replacer() { if (this.st === 'vise' && !this.P.auto) this.poserPour(this.coup().a + this.ecart(0.35)); }
  // le robot cherche son angle à vue, puis frappe avec l'erreur de son niveau
  robotJoue(C) { const R = this.rnd, a = C.a + gauss(R) * [0.075, 0.042, 0.018][this.lvl], v = (this.n0 ? C.v : 52) * (1 + gauss(R) * 0.06), d = R.range(0.3, 0.6) * (R() < 0.5 ? -1 : 1), pause = R.range(0.9, 1.5); return (r, c, dt) => { if (this.st !== 'vise') return; this.ang = a + d * Math.max(0, 1 - this.t / pause) ** 2; this.ranger(dt); if (this.t > pause + 0.35) { this.ang = a; this.foncer(Math.min(this.VB, v)); } }; }
  frappe() { this.coups++; this.n0++; this.F[this.who]++; this.trait = null; this.passer('roule'); }
  step(dt) {
    this.t += dt; const { r, b } = this; if (this.R.done) return; if (this.st === 'vise') { this.trait = { x: b.x, y: b.y, ux: Math.cos(this.ang), uy: Math.sin(this.ang), p: this.arme ? this.p : 0 }; this.suite(this.trait); return; } if (this.st === 'elan') return;
    if (this.st === 'roule') {
      let bouge = false; for (const q of [b, ...this.L]) { if (q.gone) continue; const v = vit(q); if (v < 4) { const k = Math.max(0, v - 1.9 * dt) / (v || 1); q.vx *= k; q.vy *= k; } if (v > 0.15) bouge = true; for (const p of TABLE.P) if (Math.hypot(q.x - p[0], q.y - p[1]) < p[2]) { q.gone = true; q.vx = q.vy = 0; r.emit('rentre', { x: p[0], y: p[1] }); if (q === b) { this.blanche = true; this.dire('La blanche ! Un point de moins', 'bad', 1500, { buzz: 120 }); } else { const n = q.num === 10 ? 2 : 1; this.S[this.who] += n; this.rentrees++; this.dire(n > 1 ? 'La noire : deux points' : this.rentrees > 1 ? `${this.rentrees} d'un coup !` : 'Rentrée !', 'gold', 1100, { son: 'buy', buzz: 60 }); } break; } }
      if ((!bouge && this.t > 0.5) || this.t > 16) { for (const q of [b, ...this.L]) q.vx = q.vy = 0; if (this.blanche) { this.S[this.who]--; this.remettre(); } if (!this.restent.length || (this.S.length < 2 && this.coups >= 60)) { const T = this.table(); if (T.length < 2) this.R.end(true, `Table vidée en ${this.coups} coups`, ''); else this.finir(T); return; } const garde = this.rentrees && !this.blanche; if (!garde && this.S.length > 1) this.who = (this.who + 1) % this.S.length; this.tour(!garde); }
    }
  }
  remettre() { const b = this.b, [x, y] = TABLE.blanche; b.gone = false; for (let k = 0; k < 40; k++) { const yy = y + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 1.2, xx = x - (k > 20 ? 8 : 0); if (!this.L.some((q) => !q.gone && Math.hypot(q.x - xx, q.y - yy) < TABLE.r * 2.2)) { Object.assign(b, { x: xx, y: yy, px: xx, py: yy }); break; } } }
  // la ligne va jusqu'à la première bille touchée, puis montre où celle-ci partira
  suite(t) { let d = 200, q0 = null; const R = TABLE.r * 2; for (const q of this.restent) { const dx = q.x - t.x, dy = q.y - t.y, u = dx * t.ux + dy * t.uy, v = -dx * t.uy + dy * t.ux; if (u <= 0 || Math.abs(v) >= R) continue; const e = u - Math.sqrt(R * R - v * v); if (e < d) { d = e; q0 = q; } } const mx = t.ux > 0 ? (TABLE.w - TABLE.r - t.x) / t.ux : t.ux < 0 ? (-TABLE.w + TABLE.r - t.x) / t.ux : 1e9, my = t.uy > 0 ? (TABLE.h - TABLE.r - t.y) / t.uy : t.uy < 0 ? (-TABLE.h + TABLE.r - t.y) / t.uy : 1e9, m = Math.min(mx, my); if (m < d) { t.l = m; return; } t.l = d; if (q0) { const gx = t.x + t.ux * d, gy = t.y + t.uy * d, l = Math.hypot(q0.x - gx, q0.y - gy); t.b = { x: q0.x, y: q0.y, ux: (q0.x - gx) / l, uy: (q0.y - gy) / l, gx, gy }; } }
  table() { return this.S.map((s, i) => ({ name: this.nom(i), i, moi: !i, total: this.S.length < 2 ? this.coups : s, sub: `${this.F[i]} coup${this.F[i] > 1 ? 's' : ''}` })).sort((a, b) => b.total - a.total); }
  hud() { const J = this.arme && this.st === 'vise' && !this.P.auto ? { p: this.p } : {}; return this.S.length < 2 ? { t: `${this.coups} coup${this.coups > 1 ? 's' : ''}`, sub: `${this.restent.length} bille${this.restent.length > 1 ? 's' : ''} sur la table`, ...J } : { t: this.S.length === 2 ? `${this.S[0]} – ${this.S[1]}` : `${this.names[this.who]} : ${this.S[this.who]}`, sub: `${this.nom(this.who)} joue, reste ${this.restent.length}`, col: this.S.length === 2 ? ['#ffc21a', '#ff5a3c'] : null, ...J }; }
}

// --- flipper : la voiture est la bille --------------------------------------------------------
const G0 = 15.5, RB = 1.75;
export class Flipper extends Tour {
  constructor(R, o) { super(R, o); this.n = o.billes || 3; this.S = this.names.map(() => 0); this.B = this.names.map(() => 0); this.lames = [1, -1].map((s) => ({ s, x: FLIP.pivot[0], y: FLIP.pivot[1] * s, l: FLIP.lame, a: FLIP.repos, w: 0 })); this.bosses = FLIP.bosses.map(([x, y, r]) => ({ x, y, r, k: 0 })); this.frondes = FLIP.frondes.map((q) => ({ q, k: 0 })); this.cibles = FLIP.cibles.map(([x, y]) => ({ x, y, on: true })); this.couloirs = FLIP.couloirs.map(([x, y]) => ({ x, y, on: false })); this.P.guide = (r, c, dt) => this.rouler(c, dt); this.dep(); }
  dep() { this.mult = 1; for (const q of this.cibles) q.on = true; for (const q of this.couloirs) q.on = false; this.ball0(); this.passer('lance'); this.garde = 9; if (this.names.length > 1) this.atoi(this.names[this.who]); }
  ball0() { const R = this.rnd; poser(this.P, -20, R.range(-4, 4), 0); }
  marquer(n, x, y) { n *= this.mult; this.S[this.who] += n; this.r.emit('points', { x, y, n }); }
  // l'extrémité d'un batteur, selon son angle : vers le bas au repos, vers le haut levé
  lame(f, a = f.a) { const c = Math.cos(a), s = Math.sin(a); return [f.x + s * f.l, f.y - f.s * c * f.l]; }
  rouler(c, dt) {
    const k = c.ctl, r = this.r; if (this.R.done) { immobile(r, c); return; } const lev = [k.steer > 0.3 || k.fire, k.steer < -0.3 || k.fire]; // la voiture monte : sa droite est vers +y
    this.lames.forEach((f, i) => { const on = lev[i] && this.st === 'joue', but = on ? FLIP.leve : FLIP.repos, d = but - f.a, w = clamp(d / dt, -7, 5.6); if (on && !f.on) r.emit('batteur', { x: f.x, y: f.y }); f.on = on; f.w = w; f.a += w * dt; });
    if (this.st === 'lance') { immobile(r, c); c.a = 0; if (this.t > 0.9) { c.vx = 52 + this.rnd.range(0, 9); c.vy = this.rnd.range(-7, 7); this.passer('joue'); r.emit('batteur', { x: c.x, y: c.y, fort: true }); } return; } if (this.st !== 'joue') { if (this.st === 'perdue') { c.x -= 9 * dt; } return; }
    const N = 3, h = dt / N; for (let i = 0; i < N; i++) { c.vx -= G0 * (k.gas > 0 ? 0.82 : 1) * h; c.vy += k.steer * 5 * h; const s0 = vit(c); if (s0 > 74) { c.vx *= 74 / s0; c.vy *= 74 / s0; } c.x += c.vx * h; c.y += c.vy * h; this.murs(c); }
    const s = vit(c), q = Math.atan2(c.vy, c.vx); if (s > 3) { let d = wrapAngle(q - c.a); if (Math.abs(d) > 1.9) d = wrapAngle(d + Math.PI) * 0.6; c.a = wrapAngle(c.a + d * Math.min(1, 7 * dt)); } c.vf = c.vx * Math.cos(c.a) + c.vy * Math.sin(c.a); c.vl = 0; c.slip = s > 20 ? 0.18 : 0; c.w = 0; c.i = r.track.nearestIdx(c.x, c.y);
  }
  // rebond sur un point : normale, restitution, coup de fouet, vitesse de la surface
  rebond(c, nx, ny, p, e, fouet = 0, sx = 0, sy = 0) { c.x += nx * p; c.y += ny * p; const vn = (c.vx - sx) * nx + (c.vy - sy) * ny; if (vn < 0) { c.vx -= nx * vn * (1 + e); c.vy -= ny * vn * (1 + e); } if (fouet) { const v = c.vx * nx + c.vy * ny; if (v < fouet) { c.vx += nx * (fouet - v); c.vy += ny * (fouet - v); } } return -vn; }
  seg(c, x1, y1, x2, y2, r) { const dx = x2 - x1, dy = y2 - y1, t = clamp(((c.x - x1) * dx + (c.y - y1) * dy) / (dx * dx + dy * dy), 0, 1), ex = c.x - x1 - dx * t, ey = c.y - y1 - dy * t, d = Math.hypot(ex, ey), p = r - d; return p > 0 && d ? { nx: ex / d, ny: ey / d, p, t } : null; }
  murs(c) {
    const r = this.r, T = r.track, N = (this.tmp ||= {}), pen = T.wallAt(c.x, c.y) + RB; if (pen > 0) { T.wallNormal(c.x, c.y, N); const v = this.rebond(c, -N.x, -N.y, pen, 0.42); if (v > 7) r.emit('rebond', { x: c.x, y: c.y, v }); }
    for (const q of FLIP.segs) { const h = this.seg(c, ...q, RB + 0.5); if (h) this.rebond(c, h.nx, h.ny, h.p, 0.35); }
    for (const b of this.bosses) { const dx = c.x - b.x, dy = c.y - b.y, d = Math.hypot(dx, dy) || 1, p = b.r + RB - d; if (p > 0) { this.rebond(c, dx / d, dy / d, p, 0.5, 34); b.k = 1; this.marquer(100, b.x, b.y); r.emit('bosse', { x: b.x, y: b.y }); } }
    for (const f of this.frondes) { const h = this.seg(c, ...f.q, RB + 0.9); if (h) { const dedans = h.ny * Math.sign(f.q[1]) < 0, v = this.rebond(c, h.nx, h.ny, h.p, 0.4, dedans && vit(c) > 7 ? 27 : 0); if (dedans && v > 4) { f.k = 1; this.marquer(50, c.x, c.y); r.emit('bosse', { x: c.x, y: c.y, petit: true }); } } }
    for (const f of this.lames) { const [ex, ey] = this.lame(f), h = this.seg(c, f.x, f.y, ex, ey, RB + 0.85); if (!h) continue; const L = h.t * f.l, sx = Math.cos(f.a) * f.w * L, sy = f.s * Math.sin(f.a) * f.w * L, v = this.rebond(c, h.nx, h.ny, h.p, f.w > 2 ? 0.45 : 0.18, 0, sx, sy); if (f.w > 2 && v > 6) r.emit('rebond', { x: c.x, y: c.y, v }); }
  }
  step(dt) {
    this.t += dt; const { r, P: c } = this; if (this.R.done) return; const z = clamp(c.x + 6, -34, 34); this.zx = this.zx === undefined ? z : lerp(this.zx, z, 1 - Math.exp(-4.5 * dt)); this.cadre = { x0: this.zx - 29, x1: this.zx + 29, y0: -36, y1: 36, tilt: 0.3, debout: true, dur: true }; for (const b of [...this.bosses, ...this.frondes]) b.k = Math.max(0, b.k - dt * 3.4);
    if (this.st === 'joue') {
      this.garde -= dt; for (const q of this.cibles) if (q.on && Math.abs(c.x - q.x) < 3.4 && Math.abs(c.y - q.y) < 3.2) { q.on = false; this.marquer(500, q.x, q.y); r.emit('cible2', { x: q.x, y: q.y }); if (!this.cibles.some((e) => e.on)) { for (const e of this.cibles) e.on = true; this.monter(); } }
      for (const q of this.couloirs) if (!q.on && Math.abs(c.x - q.x) < 2.6 && Math.abs(c.y - q.y) < 3.6) { q.on = true; this.marquer(200, q.x, q.y); r.emit('clac', { x: q.x, y: q.y, v: 12 }); if (this.couloirs.every((e) => e.on)) { for (const e of this.couloirs) e.on = false; this.monter(); } }
      this.lent = vit(c) < 1.6 ? (this.lent || 0) + dt : 0; if (this.lent > 2.5) { this.lent = 0; c.vx = 30; c.vy = this.rnd.range(-12, 12); }
      if (c.x < FLIP.bas) { if (this.garde > 0) { this.garde = 0; this.dire('Bille sauvée', 'gold', 1200); this.ball0(); this.passer('lance'); } else { this.passer('perdue'); this.dire('Bille perdue', 'bad', 1500, { buzz: 200 }); } } return;
    }
    if (this.st === 'perdue' && this.t > 1.5) { this.B[this.who]++; this.who = (this.who + 1) % this.names.length; if (this.B.every((n) => n >= this.n)) { const T = this.table(); this.R.end(true, T.length > 1 ? `${T[0].name} gagne !` : `${T[0].total.toLocaleString('fr-FR')} points`, ''); return; } this.zx = undefined; this.dep(); }
  }
  monter() { this.mult = Math.min(6, this.mult + 1); this.marquer(1000, 20, 0); this.dire(`Tout vaut ${this.mult} fois plus`, 'gold', 1600, { son: 'buy', buzz: 90 }); }
  table() { return this.S.map((s, i) => ({ name: this.names[i], i, moi: !i, total: s, sub: `${this.B[i]} bille${this.B[i] > 1 ? 's' : ''}` })).sort((a, b) => b.total - a.total); }
  hud() { return { t: this.S[this.who].toLocaleString('fr-FR'), sub: `${this.names.length > 1 ? this.names[this.who] + ', b' : 'B'}ille ${Math.min(this.n, this.B[this.who] + 1)}/${this.n}${this.mult > 1 ? `, points × ${this.mult}` : ''}` }; }
}

// --- stand de tir --------------------------------------------------------------------------------
export class Stand extends Tour {
  constructor(R, o) { super(R, o); this.r.unarmed = false; this.S = this.names.map(() => 0); this.D = this.names.map(() => [0, 0, 0]); this.k = 0; this.cibles = []; this.passage(); }
  passage() {
    const R = this.rnd, H = 13.2, L = (this.cibles = []); poser(this.P, STAND.depart, 0, 0); this.P.ammo = STAND.balles; this.P.st = { ...this.P.st, gunRate: Math.min(this.P.st.gunRate, 7) }; this.P.nitro = 60; const n = 13; for (let i = 0; i < n; i++) { const g = i % 4 === 2 ? 'civil' : i % 5 === 4 ? 'or' : 'rouge', x = lerp(STAND.x[0], STAND.x[1], i / (n - 1)) + R.range(-5, 5), y = R.range(-H, H) * (g === 'or' ? 0.5 : 0.95); L.push({ g, x, y, y0: y, on: true, up: 0, ph: R() * 6.28, am: g === 'or' ? R.range(4, 7) : g === 'civil' && this.k ? 2.5 : 0 }); }
    this.passer('course'); if (this.names.length > 1) this.atoi(this.names[this.who]); else this.dire(`Passage ${this.k + 1} sur 3`, '', 1200);
  }
  step(dt) {
    this.t += dt; const { r, P } = this; if (this.R.done) return; for (const q of this.cibles) { q.y = q.y0 + Math.sin(r.time * 1.5 + q.ph) * q.am; const pres = q.x - P.x < 95; q.up = clamp01(q.up + (q.on && pres ? 3.4 : -5) * dt); if (!q.on || q.up < 0.6) continue; const R = q.g === 'or' ? 1.15 : 1.55; for (const b of r.bullets) { if (b.t <= 0) continue; const dx = b.x - b.px, dy = b.y - b.py, l = dx * dx + dy * dy || 1, u = clamp(((q.x - b.px) * dx + (q.y - b.py) * dy) / l, 0, 1); if (Math.hypot(b.px + dx * u - q.x, b.py + dy * u - q.y) < R) { b.t = 0; this.toucher(q); break; } } if (q.on && Math.hypot(P.x - q.x, P.y - q.y) < 2.4) { q.on = false; r.emit('casse', { x: q.x, y: q.y, g: q.g }); if (q.g === 'civil') this.toucher(q, true); } }
    if (this.st === 'course' && (P.x > STAND.fin || this.t > 32)) { const n = Math.round(P.ammo); this.S[this.who] += n * 10; this.dire(n ? `${n} balle${n > 1 ? 's' : ''} gardée${n > 1 ? 's' : ''} : +${n * 10}` : 'Passage terminé', n ? 'gold' : '', 1400); this.passer('fin'); }
    if (this.st === 'fin' && this.t > 1.5) { this.who++; if (this.who >= this.names.length) { this.who = 0; this.k++; } if (this.k >= 3) { this.k = 2; const T = this.table(); this.R.end(true, T.length > 1 ? `${T[0].name} gagne !` : `${T[0].total} points`, ''); return; } this.passage(); }
  }
  toucher(q, bouscule) { q.on = false; const n = { rouge: 100, or: 300, civil: -200 }[q.g]; this.S[this.who] += n; this.D[this.who][{ rouge: 0, or: 1, civil: 2 }[q.g]]++; this.r.emit('casse', { x: q.x, y: q.y, g: q.g, v: n }); this.dire(n < 0 ? (bouscule ? 'Un passant bousculé : −200' : 'Un passant : −200') : `+${n}`, n < 0 ? 'bad' : n > 100 ? 'gold' : '', 700, { buzz: n < 0 ? 180 : 25 }); }
  table() { return this.S.map((s, i) => ({ name: this.names[i], i, moi: !i, total: s, sub: `${this.D[i][0]} rouges, ${this.D[i][1]} dorées, ${this.D[i][2]} passant${this.D[i][2] > 1 ? 's' : ''}` })).sort((a, b) => b.total - a.total); }
  hud() { return { t: `${this.S[this.who]} point${Math.abs(this.S[this.who]) > 1 ? 's' : ''}`, sub: `${this.names.length > 1 ? this.names[this.who] + ', ' : ''}passage ${this.k + 1}/3, ${Math.round(this.P.ammo)} balles` }; }
}

// --- le jeu du froussard ----------------------------------------------------------------------------
const SOLS = [['Béton sec', 1], ['Béton mouillé', 0.62], ['Plaques de verglas', 0.4], ['Béton sec', 1], ['Mouillé', 0.62]];
export class Froussard extends Tour {
  constructor(R, o) { super(R, o); this.n = o.manches || 3; this.seul = this.names.length < 2; this.V = this.r.cars; this.J = this.seul ? this.V.map((c, i) => ({ c, i, name: c.isPlayer ? this.names[0] : c.name, moi: c.isPlayer, pts: 0, D: [] })) : this.names.map((name, i) => ({ c: this.P, i, name, moi: !i, pts: 0, D: [] })); this.m = 0; this.manche(); }
  get actifs() { return this.seul ? this.J : [this.J[this.who]]; } get sol() { return SOLS[this.m % SOLS.length]; } nez(c) { return c.x + Math.cos(c.a) * c.len * 0.5; }
  manche() {
    const x0 = QUAI.departs[[0, 1, 2, 1, 0][this.m % 5]], R = this.rnd, L = this.actifs, A = this.seul ? R.shuffle([0, 1, 2, 3]) : [1]; L.forEach((j, i) => { const c = j.c; poser(c, x0 - c.len / 2, QUAI.files[A[i % 4]], 0); c.adh = this.sol[1]; c.nitro = 50; j.y = c.y; j.fini = false; j.parti = false; j.r = R.range(0.12, 0.4); j.err = gauss(R) * [0.11, 0.06, 0.03][this.lvl]; j.freine = false; c.guide = immobile; c.brain = (r, k) => this.pilote(j, k); }); this.passer('feu'); this.x0 = x0; this.dire(`Manche ${this.m + 1} : ${this.sol[0].toLowerCase()}`, '', 1500); if (!this.seul) this.atoi(this.names[this.who]);
  }
  // le robot freine à la distance qu'il croit juste, avec une marge et une erreur bien à lui
  pilote(j, c) { const k = c.ctl, reste = QUAI.bord - this.nez(c), v = Math.max(0, c.vf), d = (v * v) / (2 * (c.st.brk || 46) * this.sol[1] * 0.98 * (c.st.df ? 1.1 : 1)); k.turbo = false; k.fire = k.mine = false; k.steer = clamp((j.y - c.y) * 0.08 - wrapAngle(c.a) * 1.6, -1, 1); if (!j.freine && d * (1.02 + j.err) + 0.7 + [3.2, 1.5, 0.5][this.lvl] > reste) j.freine = true; k.gas = j.freine || this.t < j.r ? 0 : 1; k.brake = j.freine ? (c.vf > 0.4 ? 1 : 0) : 0; }
  step(dt) {
    this.t += dt; const r = this.r; if (this.R.done) return; const L = this.actifs, X = L.map((j) => j.c.x), a = Math.max(...X), P = this.seul ? this.P : L[0].c, z = Math.max(P.x, a - 60); this.cadre = { x0: clamp(z - 22, -186, QUAI.bord - 52), x1: Math.min(QUAI.bord + 14, clamp(z - 22, -186, QUAI.bord - 52) + 78), y0: -15.5, y1: 15.5, tilt: 0.42 };
    if (this.st === 'feu') { const n = Math.ceil(1.9 - this.t); if (n !== this.bip && n > 0 && n < 3) r.emit('beep', { n }); this.bip = n; if (this.t > 1.9) { r.emit('go', { n: 0 }); this.passer('course'); for (const j of L) j.c.guide = null; } return; }
    if (this.st === 'course') {
      for (const j of L) { const c = j.c; if (j.fini) continue; const nez = this.nez(c); if (c.x > this.x0 + 14) j.parti = true; if (c.x > QUAI.bord + 0.3) { j.fini = true; j.D.push(null); c.guide = (q, k, h) => { k.vz -= 22 * h; k.z += k.vz * h; k.x += k.vx * h; k.vx *= Math.exp(-0.5 * h); k.vy = 0; k.air = true; if (k.z < -3.5 && !k.noye) { k.noye = true; q.emit('jet', { x: k.x, y: k.y, gros: true, car: k }); q.emit('jet', { x: k.x + 1.5, y: k.y, gros: true, car: k }); } if (k.z < -7) { k.vx = 0; k.z = -7; k.vz = 0; } }; c.noye = false; c.vz = 1.5; this.annonce(j, null); } else if ((j.parti && Math.abs(c.vf) < 0.5) || this.t > 30) { j.fini = true; const d = Math.max(0, QUAI.bord - nez); j.D.push(d); c.guide = immobile; this.annonce(j, d); } }
      if (L.every((j) => j.fini)) this.passer('compte'); return;
    }
    if (this.st === 'compte' && this.t > (this.seul ? 1.6 : 1.5)) { if (!this.seul) { this.who++; if (this.who < this.names.length) { this.manche(); return; } this.who = 0; } const T = this.J.filter((j) => j.D[this.m] !== null).sort((p, q) => p.D[this.m] - q.D[this.m]); this.J.forEach((j) => { j.gain = 0; }); T.forEach((j, i) => { j.gain = ([5, 3, 2, 1][i] || 0) + (j.D[this.m] < 1 ? 2 : 0); j.pts += j.gain; }); this.dire(T.length ? `${T[0].name} : ${virg(T[0].D[this.m], 2)} m` : 'Tout le monde à l\'eau', T[0]?.moi ? 'gold' : '', 2100, { son: T[0]?.moi ? 'buy' : '' }); this.passer('bilan'); return; }
    if (this.st === 'bilan' && this.t > 2.4) { this.m++; if (this.m >= this.n) { this.m = this.n - 1; this.finir(this.table()); } else this.manche(); }
  }
  annonce(j, d) { if (j.moi || !this.seul) this.dire(d === null ? 'À l\'eau !' : `${virg(d, 2)} m du bord`, d === null ? 'bad' : d < 4 ? 'gold' : '', 1600, { buzz: d === null ? 300 : 40 }); else this.r.emit('sport', { t: '', fil: d === null ? `${j.name} finit à l'eau` : `${j.name} : ${virg(d, 2)} m` }); }
  table() { return this.J.map((j) => ({ name: j.name, i: j.i, moi: j.moi, total: j.pts, sub: j.D.map((d) => (d === null ? 'à l\'eau' : `${virg(d, 2)} m`)).join(', '), car: j.c })).sort((a, b) => b.total - a.total); }
  hud() { const j = this.seul ? this.J.find((e) => e.moi) : this.J[this.who], reste = Math.max(0, QUAI.bord - this.nez(j.c)); return { t: `${j.pts} point${j.pts > 1 ? 's' : ''}`, sub: `Manche ${this.m + 1}/${this.n}, ${this.sol[0].toLowerCase()}, bord à ${Math.round(reste)} m` }; }
}
export const JEUX_S = { tirs: Tirs, petanque: Boules, curling: Boules, golf: Golf, billard: Billard, flipper: Flipper, tir: Stand, froussard: Froussard };
