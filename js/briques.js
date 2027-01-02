// Le casse-briques : la voiture glisse de côté au bas de la table, son pare-chocs renvoie la balle, des épaves compressées font le mur.
import { clamp } from './util.js';
import { Tour, poser } from './sports.js';
import { CASSE as Q, MURS, LOTS_B, PTS_B, TOLES } from './data/briques.js';

const SAC = Object.entries(LOTS_B).flatMap(([k, l]) => Array(l.n).fill(k)), LARGE = Q.h * 2, DX = Q.lx / 2 - 0.08, DY = Q.ly / 2 - 0.1;
export class Briques extends Tour {
  constructor(R, o) {
    super(R, o); this.n = o.balles || 3; this.glisse = true; this.J = this.names.map((name, i) => ({ name, i, pts: 0, perdues: 0, vies: this.n, mur: 0, casse: 0, L: null })); this.P.guide = (r, c, dt) => this.rouler(c, dt); this.balles = []; this.lots = []; this.tirs = []; this.but = null; this.cadre = { x0: -19.6, x1: 19.6, y0: -23.4, y1: 23.4, tilt: 0.26, debout: true, dur: true }; for (const j of this.J) this.murer(j); this.dep();
  }
  get large() { return LARGE; } get pret() { return this.st === 'colle'; } get j() { return this.J[this.who]; } get L() { return this.j.L; } get M() { return MURS[this.j.mur % MURS.length]; } get tourN() { return Math.floor(this.j.mur / MURS.length); }
  // un mur tout neuf pour ce joueur ; après le dernier, on recommence avec des tôles qui résistent
  murer(j) {
    const m = MURS[j.mur % MURS.length], dur = Math.floor(j.mur / MURS.length); j.L = []; j.cran = 0; j.tp = 0;
    m.g.forEach((l, i) => [...l].forEach((g, k) => { if (g !== '.') j.L.push({ g, i, x: Q.x0 - i * Q.lx, y: -Q.h + (k + 0.5) * Q.ly, v: (g === 'M' ? 2 : 1) + (dur && g !== 'B' && g !== 'X' ? Math.min(2, dur) : 0), w: m.roule?.[i] || 0, k: 0, on: true, c: TOLES[g] }); })); for (const b of j.L) b.v0 = b.v;
  }
  dep() { this.demi = Q.demi; this.effets = {}; this.balles = []; this.lots = []; this.tirs = []; this.serie = 0; this.calme = 0; this.filet = false; poser(this.P, Q.voiture, 0, Math.PI / 2); this.but = null; this.v = this.vitesse0(); this.balles.push(this.neuve()); this.passer('colle'); if (this.names.length > 1) this.atoi(this.j.name); else this.dire(this.M.nom, '', 1400); }
  vitesse0() { return Math.min(Q.vmax - 6, Q.v0 + this.j.mur * 1.3); }
  neuve() { return { x: Q.barre + Q.r, y: this.P.y, px: Q.barre + Q.r, py: this.P.y, vx: 0, vy: 0, colle: true }; }
  // le doigt qui glisse déplace la voiture d'autant ; il sert aussi à lancer
  glisser(m) { this.but = clamp((this.but ?? this.P.y) + m, -Q.h + this.demi, Q.h - this.demi); }
  rouler(c, dt) {
    const k = c.ctl, lim = Q.h - this.demi; let v = 0; if (!this.R.done && this.st !== 'perdue' && this.st !== 'mur') { v = k.steer * (k.gas > 0 || k.turbo ? 46 : 31); if (Math.abs(k.steer) > 0.05) this.but = null; else if (this.but !== null) v = clamp((this.but - c.y) / dt * 0.35, -90, 90); }
    const y0 = c.y; c.x = Q.voiture; c.y = clamp(c.y + v * dt, -lim, lim); c.vy = (c.y - y0) / dt; c.vx = 0; c.vf = c.vy; c.vl = 0; c.w = 0; c.spin = 0; c.a = Math.PI / 2; c.slip = Math.abs(c.vy) > 26 ? 0.2 : 0; c.boosting = Math.abs(c.vy) > 40 && !this.but; c.i = this.r.track.nearestIdx(c.x, c.y);
    if (this.st === 'colle') { const b = this.balles[0]; if (b) { b.y = c.y; b.py = c.y; } if (this.t > 0.35 && (k.fire || k.gas > 0 && Math.abs(k.steer) < 0.3 || this.t > 4.5)) { b.colle = false; const a = this.rnd.range(-0.5, 0.5); b.vx = Math.cos(a) * this.v; b.vy = Math.sin(a) * this.v; this.passer('joue'); this.r.emit('batteur', { x: b.x, y: b.y, fort: true }); } }
  }
  marquer(n, x, y, vu = true) { this.j.pts += n; if (vu) this.r.emit('points', { x, y, n }); }
  // une brique touchée ; `net` : soufflée par un bidon
  toucher(b, net) {
    if (!b.on || b.g === 'B' && !net) { if (b.on) { b.k = 1; this.r.emit('brique', { x: b.x, y: b.y, g: 'B' }); } return; } if (b.g === 'B') return;
    if (!net && --b.v > 0) { b.k = 1; this.r.emit('brique', { x: b.x, y: b.y, g: 'M', c: b.c }); return; }
    b.on = false; this.calme = 0; this.j.casse++; this.serie++; const n = Math.min(300, (PTS_B[b.g] || 50) + 10 * (this.serie - 1)); this.marquer(n, b.x, b.y, n >= 100); this.r.emit('brique', { x: b.x, y: b.y, g: b.g, c: b.c || (b.g === '$' ? '#d8a23a' : '#aab0ba'), n: this.serie, mort: true });
    if (b.g === 'X') { this.r.emit('souffle', { x: b.x, y: b.y }); for (const q of this.L) if (q.on && q !== b && Math.abs(q.x - b.x) < Q.lx * 1.5 && Math.abs(q.y - b.y) < Q.ly * 1.5) this.toucher(q, true); }
    if (b.g === '$' || this.rnd.chance(0.1)) this.lots.push({ g: this.rnd.pick(SAC), x: b.x, y: b.y, px: b.x, py: b.y, v: 3, t: 0 });
    if (!this.L.some((q) => q.on && q.g !== 'B') && this.st === 'joue') { this.marquer(1000, 0, 0); this.passer('mur'); this.dire(`${this.M.nom} : rasé`, 'gold', 1700, { son: 'buy', buzz: 120 }); }
  }
  prendre(l) {
    const d = LOTS_B[l.g], E = this.effets; if (d.d) E[l.g] = d.d; if (l.g === 'large') delete E.court; if (l.g === 'court') delete E.large; if (l.g === 'vite') delete E.lent; if (l.g === 'lent') delete E.vite;
    if (l.g === 'trio') { const S = this.balles.slice(); for (const b of S) for (const a of [0.42, -0.42]) if (this.balles.length < 7) { const c = Math.cos(a), s = Math.sin(a); this.balles.push({ ...b, vx: b.vx * c - b.vy * s, vy: b.vx * s + b.vy * c }); } } if (l.g === 'vie') this.j.vies++; if (l.g === 'filet') this.filet = true;
    this.marquer(l.g === 'or' ? 500 : d.mal ? 50 : 150, l.x + 2, l.y); this.dire(d.nom, d.mal ? 'bad' : 'gold', 900, { buzz: d.mal ? 60 : 30 }); this.r.emit('lot', { x: l.x, y: l.y, c: d.c, mal: d.mal });
  }
  avancer(b, dt) {
    const s = this.allure, V = Math.hypot(b.vx, b.vy) || 1; b.vx *= s / V; b.vy *= s / V; const n = Math.ceil((s * dt) / 0.3), h = dt / n, H = Q.w - 1.2 - this.j.cran * Q.lx; // la presse, quand elle descend, baisse aussi le plafond
    for (let i = 0; i < n; i++) {
      b.x += b.vx * h; b.y += b.vy * h; const r = this.r; if (Math.abs(b.y) > Q.h - Q.r) { b.y = Math.sign(b.y) * (Q.h - Q.r); if (b.vy * b.y > 0) { b.vy *= -1; r.emit('rebond', { x: b.x, y: b.y, v: 9 }); } } if (b.x > H - Q.r) { b.x = H - Q.r; if (b.vx > 0) { b.vx *= -1; r.emit('rebond', { x: b.x, y: b.y, v: 9 }); } }
      if (this.filet && b.vx < 0 && b.x < Q.bas + 2.4) { b.vx *= -1; this.filet = false; r.emit('batteur', { x: b.x, y: b.y, fort: true }); this.dire('Sauvée par le filet', 'gold', 1000); }
      // le pare-chocs : l'endroit du choc donne l'angle, et l'élan de la voiture un peu d'effet
      const dy = b.y - this.P.y, e = this.demi + Q.r * 0.7; if (b.vx < 0 && b.x < Q.barre + Q.r && b.x > Q.barre - 1.6 && Math.abs(dy) < e) { const a = clamp((dy / e) * 1.02 + clamp(this.P.vy, -40, 40) * 0.004, -1.12, 1.12); b.x = Q.barre + Q.r; b.vx = Math.cos(a) * s; b.vy = Math.sin(a) * s; this.serie = 0; this.v = Math.min(Q.vmax, this.v + 0.22); r.emit('batteur', { x: b.x, y: b.y }); }
      for (const q of this.L) { if (!q.on) continue; const ex = clamp(b.x, q.x - DX, q.x + DX), ey = clamp(b.y, q.y - DY, q.y + DY), ux = b.x - ex, uy = b.y - ey, d2 = ux * ux + uy * uy; if (d2 >= Q.r * Q.r) continue;
        const d = Math.sqrt(d2); let nx, ny; if (d > 1e-6) { nx = ux / d; ny = uy / d; } else { const px = DX - Math.abs(b.x - q.x), py = DY - Math.abs(b.y - q.y); nx = px < py ? Math.sign(b.x - q.x) || 1 : 0; ny = nx ? 0 : Math.sign(b.y - q.y) || 1; } b.x = ex + nx * (Q.r + 0.01); b.y = ey + ny * (Q.r + 0.01); const vn = b.vx * nx + b.vy * ny; if (vn < 0) { b.vx -= 2 * vn * nx; b.vy -= 2 * vn * ny; } this.toucher(q); break; }
    }
    // jamais tout à fait à l'horizontale : elle finirait par faire la navette sans rien toucher
    const m = s * 0.24; if (Math.abs(b.vx) < m) { b.vx = (b.vx < 0 ? -1 : 1) * m; }
  }
  get allure() { return this.v * (this.effets.lent ? 0.66 : this.effets.vite ? 1.28 : 1); }
  step(dt) {
    this.t += dt; const { r, P } = this; if (this.R.done) return; for (const k in this.effets) if ((this.effets[k] -= dt) <= 0) delete this.effets[k]; const d = this.effets.large ? Q.demi * 1.55 : this.effets.court ? Q.demi * 0.66 : Q.demi; this.demi += clamp(d - this.demi, -6 * dt, 6 * dt);
    for (const b of this.L) { b.k = Math.max(0, b.k - dt * 5); if (b.w && b.on && this.st !== 'perdue') { b.y += b.w * dt; if (b.y > Q.h) b.y -= LARGE; else if (b.y < -Q.h) b.y += LARGE; } }
    if (this.st === 'joue') {
      this.calme += dt; if (this.M.presse && (this.j.tp += dt) > this.M.presse && Math.min(...this.L.filter((q) => q.on).map((q) => q.x)) > Q.barre + 9) { this.j.tp = 0; this.j.cran++; for (const q of this.L) q.x -= Q.lx; r.emit('cogne', { x: 10, y: 0 }); this.dire('La presse descend', 'bad', 900, { buzz: 70 }); }
      // les deux ou trois dernières n'obligent pas à viser pendant une minute
      { const S = this.L.filter((q) => q.on && q.g !== 'B'); this.reste = S.length <= 3 ? (this.reste || 0) + dt : 0; if (this.reste > 11) { this.reste = 0; for (const q of S) { r.emit('souffle', { x: q.x, y: q.y }); this.toucher(q, true); } } }
      if (this.calme > 9) { this.calme = 4; for (const b of this.balles) { const a = this.rnd.range(-0.5, 0.5), c = Math.cos(a), s = Math.sin(a), vx = b.vx; b.vx = b.vx * c - b.vy * s; b.vy = vx * s + b.vy * c; } }
      if (this.effets.tir) { this.tt = (this.tt || 0) - dt; if (this.tt <= 0) { this.tt = 0.3; for (const s of [-1, 1]) this.tirs.push({ x: Q.barre + 1, y: P.y + s * (this.demi - 0.5), px: Q.barre, py: P.y + s * (this.demi - 0.5) }); r.emit('rafale', { x: Q.barre + 1, y: P.y }); } }
      for (const b of this.balles) { b.px = b.x; b.py = b.y; this.avancer(b, dt); } const av = this.balles.length; this.balles = this.balles.filter((b) => b.x > Q.bas);
      if (this.st === 'joue' && av && !this.balles.length) { this.j.perdues++; this.j.vies--; this.passer('perdue'); this.dire(this.j.vies ? 'Balle perdue' : 'Dernière balle perdue', 'bad', 1400, { buzz: 200 }); r.emit('bosse', { x: Q.bas + 2, y: P.y, petit: true }); }
    }
    for (const t of this.tirs) { t.px = t.x; t.py = t.y; t.x += 62 * dt; const q = this.L.find((b) => b.on && Math.abs(b.x - t.x) < DX + 0.4 && Math.abs(b.y - t.y) < DY + 0.2); if (q) { t.fin = true; this.toucher(q); } if (t.x > Q.w - 1.4) t.fin = true; } this.tirs = this.tirs.filter((t) => !t.fin);
    for (const l of this.lots) { l.px = l.x; l.py = l.y; l.t += dt; l.v = Math.min(9.5, l.v + 9 * dt); l.x -= l.v * dt; if (this.st !== 'perdue' && l.x < Q.barre + 1.2 && l.x > Q.voiture - 1.4 && Math.abs(l.y - P.y) < this.demi + 1.1) { l.fin = true; this.prendre(l); } if (l.x < Q.bas) l.fin = true; } this.lots = this.lots.filter((l) => !l.fin);
    if (this.st === 'mur' && this.t > 1.7) { this.j.mur++; this.murer(this.j); this.dep(); } if (this.st === 'perdue' && this.t > 1.4) this.suite();
  }
  suite() { const J = this.J; if (!J.some((j) => j.vies > 0)) { const T = this.table(); this.R.end(true, T.length > 1 ? `${T[0].name} gagne !` : `${T[0].total.toLocaleString('fr-FR')} points`, ''); return; } do this.who = (this.who + 1) % J.length; while (J[this.who].vies <= 0); this.dep(); }
  table() { return this.J.map((j) => ({ name: j.name, i: j.i, moi: !j.i, total: j.pts, sub: `${j.casse} épave${j.casse > 1 ? 's' : ''}, mur ${j.mur + 1}` })).sort((a, b) => b.total - a.total); }
  hud() { const j = this.j, E = Object.entries(this.effets).sort((a, b) => b[1] - a[1])[0]; return { t: j.pts.toLocaleString('fr-FR'), sub: `${this.names.length > 1 ? `${j.name}, ` : ''}${E ? `${LOTS_B[E[0]].nom.toLowerCase()} ${Math.ceil(E[1])} s` : `mur ${j.mur + 1}, ${j.vies} balle${j.vies > 1 ? 's' : ''}`}` }; }
}
