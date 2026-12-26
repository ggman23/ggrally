// Leçons de pilotage : un tronçon de vrai circuit, des portes à viser, des cibles, un temps à battre.
// Chaque faute ajoute des secondes ; rien n'arrête la leçon, sauf l'horloge.
import { clamp, wrapAngle, lerp } from './util.js';
import { thing } from './things.js';
import { steerTo } from './cops.js';
import { drive } from './ai.js';

export const FAUTES = { cone: [2, 'Cône'], porte: [3, 'Porte manquée'], sortie: [2, 'Sortie de route'], contact: [3, 'Contact'] };
// or, argent, bronze, d'après le temps du moniteur ; s'arrêter ou viser demande plus de marge que rouler
export const medailles = (l) => { const r = l.ref, [a, b, c] = l.mix ? [1.1, 1.5, 2.2] : l.exo || l.stop || l.cibles || l.suivre ? [1.15, 1.42, 1.95] : [1.05, 1.16, 1.4]; return [r * a + 0.4, r * b + 0.8, r * c + 1.5]; };

export class Lecon {
  // o : { de, a, portes:[[s, décalage, largeur]], stop:{ s, l }, doubler, suivre:{ t, de, a }, cibles, libre, ref }
  constructor(R, o) {
    const r = (this.r = R.r), T = r.track; this.R = R; this.o = o; this.P = r.player; this.k = 0; this.pen = 0; this.f = {}; this.hold = 0; this.colle = 0; this.max = (o.ref || 40) * 2.4 + 12;
    for (const c of r.cars) { const s = c.s0 ?? c.i * T.ds; c.base = c.i * T.ds + T.len * Math.round((s - c.i * T.ds) / T.len); c.prog = c.base; }
    this.autres = r.cars.filter((c) => c.npc === 'eleve'); this.cib = r.cars.filter((c) => c.npc === 'cible'); this.n = this.autres.length; this.devant = this.n;
    this.portes = (o.portes || []).map((g) => { const [s, off, w = 6.4] = Array.isArray(g) ? g : [g], i = Math.floor((((s % T.len) + T.len) % T.len) / T.ds) % T.n, q = T.at(i * T.ds, off ?? T.line[i] * 0.86); return { s, x: q.x, y: q.y, a: q.a, w: Math.max(w, this.P.wid + 2.2), off }; });
    for (const g of this.portes) for (const k of [-1, 1]) r.things.push(thing('cone', g.x - Math.sin(g.a) * k * g.w * 0.5, g.y + Math.cos(g.a) * k * g.w * 0.5));
    const at = (s) => { const i = Math.floor((((s % T.len) + T.len) % T.len) / T.ds) % T.n; return { s, ...T.at(i * T.ds, 0), w: T.hw[i] * 2 }; };
    this.fin = o.stop ? { ...at(o.stop.s), l: Math.max(o.stop.l || 12, this.P.len + 5), stop: true } : o.tour ? at(T.len) : o.a !== undefined ? at(o.a) : null; if (this.fin?.stop) this.fin.w -= 0.8; this.marks();
  }
  marks() { const r = this.r, L = this.portes.slice(this.k); r.marks = r.marks.filter((m) => !m.exo); L.slice(0, 2).forEach((g, i) => r.marks.push({ ...g, kind: 'porte', exo: true, on: !i, next: !!i })); if (this.fin && L.length < 2) r.marks.push({ ...this.fin, kind: this.fin.stop ? 'place' : 'porte', exo: true, on: !L.length, next: !!L.length }); }
  get but() { return this.portes[this.k] || this.fin || this.cib.find((c) => !c.dead) || null; }
  faute(k, x = this.P.x, y = this.P.y) { if (this.R.done) return; this.f[k] = (this.f[k] || 0) + 1; this.pen += FAUTES[k][0]; this.r.emit('faute', { k, x, y, n: this.f[k] }); }
  fell(q) { if (q.kind === 'cone') this.faute('cone', q.x, q.y); }
  touch(A, B) { const P = this.P; if ((A !== P && B !== P) || this.cib.length || this.r.time < (this.ct || 0) || (A.vx - B.vx) ** 2 + (A.vy - B.vy) ** 2 < 0.5) return; this.ct = this.r.time + 1.2; this.faute('contact'); }
  get total() { return this.time ?? this.r.time + this.pen; }
  win() { this.time = this.total; this.R.end(true, '', ''); }
  rate(t, s) { this.R.end(false, t, s); }
  step(dt) {
    const { r, P } = this, T = r.track, s = P.prog; if (this.R.done) return; if (r.time > this.max) return this.rate('Trop lent', 'Le moniteur a rangé son chronomètre');
    if (!T.arena) { const off = Math.abs(T.offsetAt(P.i, P.x, P.y)) - T.hw[P.i]; if (off > 0.6 && !P.air && !this.hors) { this.hors = true; if (!this.o.libre) this.faute('sortie'); } else if (off < -0.2) this.hors = false; }
    const g = this.portes[this.k]; if (g) { const ca = Math.cos(g.a), sa = Math.sin(g.a), u = (x, y) => (x - g.x) * ca + (y - g.y) * sa, v = (x, y) => -(x - g.x) * sa + (y - g.y) * ca, a = u(P.px, P.py), b = u(P.x, P.y); if (Math.abs(s - g.s) < 14 && a <= 0 && b > 0) { const w = lerp(v(P.px, P.py), v(P.x, P.y), a / (a - b)); if (Math.abs(w) < g.w * 0.5 + 0.3) r.emit('porte', { k: this.k + 1, n: this.portes.length }); else this.faute('porte'); this.k++; this.marks(); } else if (s > g.s + 10) { this.faute('porte'); this.k++; this.marks(); } }
    if (this.n) { this.devant = this.autres.filter((c) => c.prog > s).length; const q = this.o.suivre; if (q) { const c = this.autres[0], d = c.prog - s - (c.len + P.len) / 2; this.d = d; this.zone = d >= q.de && d <= q.a; if (this.zone && P.vf > 5) this.colle += dt; if (this.colle >= q.t) this.win(); else if (d > 150) this.rate('Perdu de vue', 'Le moniteur est déjà loin'); return; } }
    if (this.cib.length) { P.ammo = 100; const left = this.cib.filter((c) => !c.dead && !c.out).length; if (left < (this.left ?? this.cib.length)) r.emit('cible', { n: this.cib.length - left, of: this.cib.length }); this.left = left; if (!left) this.win(); return; }
    const f = this.fin; if (!f || this.k < this.portes.length) return;
    if (f.stop) { const ca = Math.cos(f.a), sa = Math.sin(f.a), u = (P.x - f.x) * ca + (P.y - f.y) * sa, v = -(P.x - f.x) * sa + (P.y - f.y) * ca, ok = Math.abs(u) < (f.l - P.len) / 2 + 0.6 && Math.abs(v) < f.w / 2; this.hold = ok && Math.hypot(P.vx, P.vy) < 1.1 ? this.hold + dt : 0; if (this.hold > 0.4) this.win(); return; }
    if (s >= f.s) { if (this.o.doubler && this.devant) return this.rate('Pas assez vite', `${this.devant} voiture${this.devant > 1 ? 's' : ''} encore devant toi`); this.win(); }
  }
  hud() {
    const sub = this.pen ? `+${this.pen} s de fautes` : 'Sans faute', o = this.o, m = this.fin ? Math.max(0, Math.round(this.fin.s - this.P.prog)) : 0; if (o.suivre) return { t: this.zone ? 'Reste là' : this.d < o.suivre.de ? 'Trop près' : 'Rapproche-toi', p: this.colle / o.suivre.t, sub, warn: !this.zone };
    if (this.cib.length) return { t: `Cible ${Math.min(this.cib.length, this.cib.length - (this.left ?? this.cib.length) + 1)}/${this.cib.length}`, sub }; if (o.doubler) return { t: this.devant ? `${this.devant} à doubler` : 'Tous doublés', sub: `${m} m` }; if (this.k < this.portes.length) return { t: `Porte ${this.k + 1}/${this.portes.length}`, sub }; return { t: `${this.fin?.stop ? 'Arrêt' : 'Arrivée'} : ${m} m`, sub };
  }
  // moniteur : roule sur la trajectoire, vise les portes décalées, freine pour s'arrêter. Il donne les temps de référence.
  static auto(R) {
    const g = R.game; return (r, c, dt) => {
      const T = r.track, q = g.portes[g.k], G = c.ctl, f = g.fin, prof = c.ai.prof;
      if (g.cib.length) { const L = g.cib.filter((e) => !e.dead).sort((a, b) => Math.hypot(a.x - c.x, a.y - c.y) - Math.hypot(b.x - c.x, b.y - c.y)), e = L[0]; if (!e) return; const d = Math.hypot(e.x - c.x, e.y - c.y), a = Math.abs(wrapAngle(Math.atan2(e.y - c.y, e.x - c.x) - c.a)); if (T.arena || d < 45) steerTo(r, c, dt, e.x, e.y, d < 16 ? 7 : Math.min(18, 6 + d * 0.4), { slow: 9 }); else drive(r, c, dt); G.fire = d < 46 && a < 0.12; return; }
      if (q && q.off !== undefined && q.s - c.prog < 60) steerTo(r, c, dt, q.x, q.y, Math.min(prof[c.i], 8 + Math.sqrt(Math.max(0, q.s - c.prog)) * 3.4), { slow: 9 }); else drive(r, c, dt); G.fire = G.mine = false;
      if (g.o.suivre) { const e = g.autres[0], d = e.prog - c.prog - (e.len + c.len) / 2, vt = e.vf + clamp((d - (g.o.suivre.de + g.o.suivre.a) / 2) * 0.7, -6, 14); if (c.vf > vt + 0.5) { G.gas = 0; G.turbo = false; G.brake = c.vf > vt + 2 ? 0.7 : 0; } return; }
      if (f?.stop) { const d = f.s - c.prog, b = (c.st.brk || 46) * 0.52 * (r.glace < 1 || (T.rs && T.rs[c.i] > 7) ? 0.45 : 1) * (1 - 0.25 * r.wet), v = d > 0.2 ? Math.sqrt(2 * b * Math.max(0, d - 0.4)) : 0; if (c.vf > v) { G.gas = 0; G.turbo = false; G.brake = d < 1 ? 1 : clamp((c.vf - v) / 2.5 + 0.55, 0, 1); if (c.vf < 0.7) G.brake = 0; } else if (d < 30) { G.turbo = false; if (c.vf > v - 2.5) G.gas = 0; } }
    };
  }
}
