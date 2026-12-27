// Le style : ce qu'un beau coup de volant rapporte. Sert au turbo mérité et au concours de dérapage.
// Sans DOM. Les angles sont en radians, `beta` est l'angle entre le capot et la trajectoire.
import { clamp, clamp01, wrapAngle } from './util.js';
import { makeProfile } from './ai.js';

export const beta = (c) => (c.vf > 3 ? Math.atan2(-c.vl, c.vf) : 0);
// virages d'un circuit : ceux où la route tourne d'au moins `min` radians. Renvoie [{ a, b, m, ang, n }] en indices de piste.
export function virages(T, min = 0.55) {
  if (T.vir?.min === min) return T.vir.L; const { n, ds } = T, w = Math.max(1, Math.round(3 / ds)), k = new Float32Array(n), L = [];
  for (let i = 0; i < n; i++) { let s = 0; for (let q = -w; q <= w; q++) s += T.k[(i + q + n) % n]; k[i] = s / (2 * w + 1); }
  const seuil = T.big ? 0.009 : 0.016; let d = 0; for (let i = 0; i < n; i++) if (Math.abs(k[i]) < seuil) { d = i; break; } // part d'une ligne droite, pour ne couper aucun virage
  for (let u = 0, c = null; u <= n; u++) { const i = (d + u) % n, s = Math.abs(k[i]) < seuil || u === n ? 0 : Math.sign(k[i]); if (c && s !== c.sg) { c.b = (i + n - 1) % n; if (Math.abs(c.ang) >= min) L.push(c); c = null; } if (s && !c) c = { a: i, sg: s, ang: 0, m: 0 }; if (c) { c.ang += k[i] * ds; c.m++; } }
  L.sort((a, b) => a.a - b.a).forEach((q, i) => { q.n = i + 1; q.len = q.m * ds; }); T.vir = { min, L }; return L;
}
export const dedans = (T, q, i) => ((i - q.a + T.n) % T.n) < q.m;

// --- turbo mérité ---------------------------------------------------------------
// Rien ne se recharge tout seul : la glisse, l'aspiration, le virage propre, le frôlement et le saut réussi remplissent la jauge.
export const GAINS = { glisse: 'Glisse', aspi: 'Aspiration', virage: 'Virage propre', frole: 'Frôlement', saut: 'Beau saut' };
export class Merite {
  constructor(r) { this.r = r; this.V = r.track.arena || r.track.libre ? [] : virages(r.track, 0.6); this.S = new Map(); for (const c of r.racers) { c.nitro = Math.min(c.nitro, 30); this.S.set(c, { g: 0, a: 0, q: null, sale: false, fr: new Map(), v0: 0 }); } }
  donne(c, k, n) { if (c.nitro >= 100) return; c.nitro = Math.min(100, c.nitro + n); this.r.emit('style', { car: c, k, n: Math.round(n) }); }
  choc(c) { const s = this.S.get(c); if (s) { s.sale = true; s.g = 0; } }
  step(dt) {
    const r = this.r, T = r.track; for (const c of r.racers) {
      const s = this.S.get(c); if (!s || c.dead || c.finished || c.pit || c.out) continue; const b = Math.abs(beta(c)), v = c.vf;
      // glisse tenue : elle ne paie qu'une fois reprise en main, un tête-à-queue ne vaut rien
      if (b > 0.2 && b < 1.5 && v > 9 && !c.air && c.surf !== 4 && c.surf !== 5) s.g += dt * (9 + 26 * Math.min(1, b / 0.8)) * Math.min(1.3, v / 20); else if (s.g > 0 && b < 0.13) { if (s.g > 4 && v > 7) this.donne(c, 'glisse', Math.min(34, s.g)); s.g = 0; } else if (b >= 1.5) s.g = 0;
      // aspiration : dans le sillage d'une voiture qui roule fort
      let as = 0; if (v > 14) for (const o of r.cars) { if (o === c || o.out || o.dead || o.vf < 11) continue; const dx = o.x - c.x, dy = o.y - c.y, ca = Math.cos(c.a), sa = Math.sin(c.a), u = dx * ca + dy * sa, w = Math.abs(-dx * sa + dy * ca); if (u > 3 && u < 21 && w < 2.1) as = 1; else if (Math.abs(u) < 3 && w < c.wid * 0.5 + o.wid * 0.5 + 0.75 && Math.abs(v - o.vf) > 5 && !(s.fr.get(o) > r.time)) { s.fr.set(o, r.time + 4); this.donne(c, 'frole', 8); } }
      if (as) { c.nitro = Math.min(100, c.nitro + 13 * dt); s.a += 13 * dt; } else if (s.a > 0) { if (s.a > 6) r.emit('style', { car: c, k: 'aspi', n: Math.round(s.a), deja: true }); s.a = 0; }
      // virage propre : pas de mur, pas d'herbe, et l'allure d'un bon pilote au point de corde
      const q = s.q, i = c.i; if (q) { if (c.surf === 4 || c.surf === 5 || c.wrong > 0) s.sale = true; if (c.ai.prof) { s.t += c.ai.prof[i] * dt; s.v += v * dt; } if (!dedans(T, q, i)) { s.q = null; if (!s.sale && s.v > s.t * 0.82 && s.t > 4) this.donne(c, 'virage', clamp(6 + Math.abs(q.ang) * 6, 8, 20)); } }
      if (!s.q) for (const z of this.V) if (dedans(T, z, i) && s.der !== z.n) { s.q = z; s.der = z.n; s.sale = false; s.t = s.v = 0; break; }
      if (c.air) { s.vol = (s.vol || 0) + dt; } else if (s.vol) { if (s.vol > 0.35 && b < 0.25) this.donne(c, 'saut', Math.min(16, 6 + s.vol * 14)); s.vol = 0; }
    }
  }
}

// --- concours de dérapage -------------------------------------------------------
// Des points tant que la voiture glisse, un multiplicateur qui monte avec la durée, les murs qu'on frôle, les virages notés un par un.
const MULT = 5, GRACE = 1.1;
export const PALIERS = [1, 0.6, 0.3]; // or, argent, bronze : parts du score de référence
// ce qu'un bon concurrent marque dans un virage, puis sur un tour
// Sur les grands circuits les courbes sont longues et rapides : on y reste moins longtemps en travers.
const reference = (q, big) => (120 + Math.abs(q.ang) * 150 + Math.min(120, q.len) * 2.7) * (big ? 0.45 : 1);
export const parDerive = (T, tours = 1) => { let s = 0; for (const q of virages(T)) s += reference(q, T.big); return Math.round((s * tours) / 50) * 50; };
export class Derive {
  constructor(R, o) {
    this.R = R; const r = (this.r = R.r); this.P = r.player; this.o = o; this.tours = o.tours || 2; this.noms = o.names?.length ? o.names : [this.P.name]; this.who = 0; this.V = virages(r.track); this.S = this.noms.map(() => ({ total: 0, Z: this.V.map(() => 0), best: 0, chute: 0 })); this.par = parDerive(r.track, this.tours); this.debut();
    r.derive = true; this.home = { x: this.P.x, y: this.P.y, a: this.P.a, i: this.P.i, prog: this.P.prog }; r.soft = true;
  }
  get s() { return this.S[this.who]; }
  debut() { this.pts = 0; this.m = 1; this.t = 0; this.mur = 0; this.cote = 0; this.lien = 0; this.z = null; this.fini = 0; this.t0 = this.r.time; }
  // en cours : pas encore encaissé. Une faute les perd.
  perdre(k) { if (this.pts > 40) { this.s.chute++; this.r.emit('derape', { k, n: Math.round(this.pts * this.m), rate: true }); } this.pts = 0; this.m = 1; this.t = 0; this.lien = 0; }
  encaisser() { const n = Math.round(this.pts * this.m); if (n >= 40) { const s = this.s; s.total += n; s.best = Math.max(s.best, n); if (this.zi !== undefined && this.zi !== null) s.Z[this.zi] += n; this.r.emit('derape', { k: this.lien > 1 ? 'suite' : 'ok', n, m: this.m, liens: this.lien }); } this.pts = 0; this.m = 1; this.t = 0; this.lien = 0; }
  // effleurer le mur coûte du multiplicateur, le cogner coûte la glisse entière
  choc(v) { if (v > 8.5) this.perdre('mur'); else if (v > 3 && this.pts > 0) { this.m = Math.max(1, this.m * 0.75); this.r.emit('touchette'); } }
  step(dt) {
    const { r, P } = this, T = r.track; if (this.R.done) return; if (this.pause > 0) { this.pause -= dt; P.vx = P.vy = 0; P.ctl.gas = 0; if (this.pause <= 0) { this.t0 = r.time; r.emit('sifflet'); } return; }
    const b = beta(P), a = Math.abs(b), v = Math.hypot(P.vx, P.vy), hors = P.surf === 4 || P.surf === 5 || P.surf === 1 && !T.big; if (a > 1.9 && v > 5) this.perdre('tete');
    const z = this.V.findIndex((q) => dedans(T, q, P.i)); if (z >= 0) this.zi = z; this.z = z >= 0 ? this.V[z] : null;
    if (a > 0.21 && v > 8.5 && !P.air) {
      const k = Math.sign(b); if (this.cote && k !== this.cote && this.pts > 60) { this.lien++; this.m = Math.min(MULT, this.m + 0.5); r.emit('enchaine', { n: this.lien }); } this.cote = k; this.t = GRACE;
      const mur = -this.auMur(P); this.mur = mur < 1.7 && mur > 0 ? 1 : 0; const f = clamp((a - 0.17) / 0.62, 0, 1.15), w = clamp(v / 22, 0, 1.5);
      this.pts += dt * 210 * f * w * (this.mur ? 1.6 : 1) * (this.z ? 1 : 0.5) * (hors ? 0.35 : 1); this.m = Math.min(MULT, this.m + dt * 0.42 * f);
    } else { this.mur = 0; if (this.t > 0 && (this.t -= dt) <= 0) { this.encaisser(); this.cote = 0; } }
    if (P.prog >= this.tours * T.len || this.o.temps && r.time - this.t0 > this.o.temps) this.suivant();
  }
  // distance signée du flanc arrière au mur le plus proche (négative : dans la piste)
  auMur(P) { const T = this.r.track, x = P.x - Math.cos(P.a) * P.len * 0.45, y = P.y - Math.sin(P.a) * P.len * 0.45; if (T.big) { const o = T.offsetAt(P.i, x, y), s = o > 0 ? 1 : 0; return (T.wall ? Math.abs(o) - T.wall[s][P.i] : -9) + P.wid * 0.5; } return T.wallAt(x, y) + P.wid * 0.5; }
  suivant() {
    if (this.pts) this.encaisser(); const { r, P, S } = this; if (++this.who < this.noms.length) { const h = this.home; Object.assign(P, { x: h.x, y: h.y, a: h.a, px: h.x, py: h.y, pa: h.a, i: h.i, prog: h.prog, base: h.prog, vx: 0, vy: 0, vf: 0, vl: 0, w: 0, spin: 0, z: 0, pz: 0, vz: 0, air: false, nitro: 60 }); this.debut(); this.pause = 2.6; r.emit('atoi', { name: this.noms[this.who] }); return; }
    this.who = this.noms.length - 1; const L = this.table(), seul = this.noms.length < 2, m = this.medaille(L[0].total); this.R.end(true, seul ? `${L[0].total} points` : `${L[0].name} gagne !`, seul ? (m < 0 ? `${Math.ceil(this.par * PALIERS[2])} pour le bronze` : ['Médaille d\'or', 'Médaille d\'argent', 'Médaille de bronze'][m]) : `${L[0].total} points`);
  }
  medaille(n) { return PALIERS.findIndex((p) => n >= this.par * p); }
  // étoiles d'un virage, sur trois
  etoiles(i, s = this.s) { const q = this.V[i], p = reference(q, this.r.track.big) * this.tours, n = s.Z[i] / p; return n > 1 ? 3 : n > 0.6 ? 2 : n > 0.25 ? 1 : 0; }
  table() { return this.noms.map((name, i) => ({ name, i, ...this.S[i] })).sort((a, b) => b.total - a.total); }
  hud() {
    const s = this.s, n = Math.round(this.pts), L = [{ t: `${s.total + 0}`, sub: this.noms.length > 1 ? this.noms[this.who] : 'points', big: true }]; if (n > 0) L.push({ t: `+${n}${this.m >= 1.1 ? ` ×${this.m.toFixed(1).replace('.', ',')}` : ''}`, sub: this.mur ? 'Mur frôlé' : this.z ? `Virage ${this.z.n}` : 'Hors virage : moitié', p: clamp01(this.t / GRACE), vif: this.mur });
    else L.push({ t: this.z ? `Virage ${this.z.n}` : 'Lance la glisse', sub: `${this.V.length} virages notés` }); return L;
  }
}
// Tenue de route du concours : l'arrière décroche au frein, tient aux gaz, et se rattrape au contre-braquage.
// L'angle règle le rayon : plus la voiture est en travers, plus elle tourne court. La vitesse, elle, se garde.
const ALIGNE = 2.6; export const tirer = (b) => 0.5 + 0.5 * Math.min(1, Math.abs(b) / 0.7);
// Rend [vitesse de la trajectoire en rotation, vitesse de lacet voulue].
export function glisser(c, grip, vf, ctl, G, dt) {
  const b = beta(c), a = Math.abs(b), lance = ctl.brake > 0 && Math.abs(ctl.steer) > 0.25 && vf > 9, V = Math.max(8, Math.hypot(vf, c.vl)); if (lance) G.on = 0.45; else if (a > 0.16 && ctl.gas > 0.2) G.on = Math.max(G.on || 0, 0.12); else G.on = Math.max(0, (G.on || 0) - dt);
  G.k = (G.k || 0) + ((G.on > 0 ? 1 : 0) - (G.k || 0)) * Math.min(1, 9 * dt); const q = G.k, mu = grip * (1 - q + 0.68 * q * tirer(b));
  return [mu / V, clamp((ctl.steer * grip * (1.16 + 0.6 * q)) / V - q * ALIGNE * clamp(b, -1.4, 1.4), -4, 4), q];
}
// pilote de démonstration : prend les virages en travers. `adr` règle son adresse, de 0 à 1.
export function deriveur(r, c, dt, adr = 1) {
  const T = r.track, n = T.n, D = r.rules.game, k = c.ctl, V = Math.max(8, Math.hypot(c.vx, c.vy)), g = c.st.grip, L = 5 + V * 0.5, j = (c.i + Math.round(L / T.ds)) % n, b = beta(c), z = D.V.find((q) => dedans(T, q, c.i) || dedans(T, q, (c.i + Math.round((V * 0.55) / T.ds)) % n));
  if (V < 8.1 && r.time > 2 && Math.hypot(c.vx, c.vy) < 2.5) { if ((c.cale = (c.cale || 0) + dt) > 1) { c.cale = 0; r.reset(c); } } else c.cale = 0;
  const X = T.px[j] - T.ty[j] * T.line[j] * 0.7, Y = T.py[j] + T.tx[j] * T.line[j] * 0.7, e = wrapAngle(Math.atan2(Y - c.y, X - c.x) - (c.vf > 4 ? Math.atan2(c.vy, c.vx) : c.a)), kap = (2 * Math.sin(e)) / Math.hypot(X - c.x, Y - c.y), rot = V * kap; // rotation voulue de la trajectoire
  if (!z || V < 9) { k.steer = clamp((rot * V) / (g * 1.16) * 1.5 - b * 0.8, -1, 1); const q0 = (c.profD ||= makeProfile(T, { ...c.st, grip: g * 0.8 }, 0.95)), p = Math.min(q0[c.i], q0[j]); k.gas = V < p * 0.92 ? 1 : 0; k.brake = V > p * 1.05 ? 0.8 : 0; k.turbo = k.fire = k.mine = false; return; }
  let kk = 0; for (let q = 1; q * T.ds < V * 0.38; q++) kk += T.k[(c.i + q) % n] * z.sg; kk /= Math.max(1, Math.floor((V * 0.38) / T.ds)); const m = Math.max(rot * z.sg * V, V * V * kk * 0.95) / (g * 0.68), but = clamp(((m - 0.5) / 0.5) * 0.7, 0.22 + 0.04 * adr, 0.75 + 0.2 * adr) * z.sg, libre = ((g * 0.68) / V) * tirer(but) * z.sg, prof = (c.profD ||= makeProfile(T, { ...c.st, grip: g * 0.8 }, 0.95)), lim = Math.min(prof[c.i], prof[j]) * 1.02;
  k.steer = clamp(((libre + ALIGNE * but + (but - b) * 3.2) * V) / (g * 1.76), -1, 1); k.gas = V < lim ? 1 : 0.4; k.brake = Math.abs(b) < 0.18 && V > 10 ? 1 : V > lim * 1.12 ? 0.6 : 0; k.turbo = k.fire = k.mine = false;
}
