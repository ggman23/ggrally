// Course d'accélération : une ligne droite, un feu, une boîte de vitesses à la main.
// La voiture ne tourne pas : tout se joue au régime, au feu et au moment de passer les rapports.
import { clamp, clamp01, lerp, rng } from './util.js';

export const LONGUEURS = { 200: 'Huitième de mile', 300: 'Trois cents mètres', 400: 'Quart de mile' };
export const COULOIR = 4.1, DEPART = -196; // demi-écart entre les couloirs, abscisse de la ligne
export const PARFAIT = [0.915, 0.995], BON = [0.84, 1.03], FENETRE = [0.5, 0.68], CHAUD = [0.62, 0.86];
const NITRO = 2.1, rapports = (car, st) => (car.len > 7 ? 7 : st.vmax > 46 ? 6 : 5);
// couple selon le régime : creux en bas, plein vers 85 %, coupé au rupteur
export const couple = (r) => (r >= 1.06 ? 0 : r > 0.97 ? lerp(0.94, 0.55, (r - 0.97) / 0.09) : r > 0.55 ? 0.68 + 0.36 * Math.sin(clamp01((r - 0.55) / 0.42) * Math.PI * 0.62) : 0.3 + 0.69 * r);
export class Moteur { // une voiture sur la piste d'accélération
  constructor(c, x = {}) {
    this.c = c; const st = c.st; this.N = rapports(c.car, st); this.vm = st.vmax * 1.32; this.vg = Array.from({ length: this.N }, (_, i) => this.vm * (0.26 + 0.74 * (i / (this.N - 1)) ** 0.88)); this.acc = st.acc * 0.92; this.auto = !!x.auto; this.temp = 0.18; this.raz();
  }
  raz() { this.g = 0; this.rpm = 0.12; this.v = 0; this.s = 0; this.creux = 0; this.patine = 0; this.nitro = NITRO; this.parti = false; this.react = null; this.faute = false; this.t = null; this.vmaxi = 0; this.qual = []; this.dernier = null; this.casse = 0; this.boost = false; }
  // au point mort, le régime suit la pédale
  attente(gaz, dt) { this.rpm = clamp(this.rpm + (gaz ? 1.15 * (1.12 - this.rpm) : -1.5 * (this.rpm - 0.1)) * dt * 1.6, 0.1, 1.08); }
  chauffe(gaz, dt) { this.attente(gaz, dt); this.fume = gaz && this.rpm > 0.45; if (this.fume) this.temp = Math.min(1.15, this.temp + dt * 0.27); else this.temp = Math.max(0.12, this.temp - dt * 0.03); }
  get gomme() { const t = this.temp; return t < CHAUD[0] ? lerp(0.72, 1, clamp01((t - 0.1) / (CHAUD[0] - 0.1))) : t > CHAUD[1] ? lerp(1, 0.78, clamp01((t - CHAUD[1]) / 0.26)) : 1; }
  // embrayage : le régime du départ décide de tout pendant une demi-seconde
  lancer(retard) {
    this.parti = true; this.react = retard; const r = this.rpm, w = 0.05 * (this.gomme - 0.85) / 0.15, a = FENETRE[0] - w, b = FENETRE[1] + w; this.k0 = r > b ? 'patine' : r < a ? 'cale' : 'parfait'; this.patine = r > b ? clamp((r - b) * 2.3 + (1 - this.gomme) * 0.9, 0.12, 1.1) : 0; this.creux = r < a ? clamp((a - r) * 1.7, 0.1, 0.65) : 0; if (this.k0 === 'parfait') this.v = 1.4;
  }
  passer() { // rend la qualité du passage
    if (!this.parti || this.g >= this.N - 1 || this.creux > 0.2) return null; const r = this.rpm, q = r >= PARFAIT[0] && r <= PARFAIT[1] ? 2 : r >= BON[0] && r <= BON[1] ? 1 : 0; this.tard = r > BON[1]; this.g++; this.creux = q === 2 ? 0.05 : q ? 0.15 : 0.32; if (q === 2) this.v += 0.55; if (r > 1.045) this.casse = Math.min(0.3, this.casse + 0.06); this.qual.push(q); this.dernier = q; return q;
  }
  avance(dt, turbo) {
    const cible = this.v / this.vg[this.g]; this.patine = Math.max(0, this.patine - dt * 0.75); this.rpm = lerp(this.rpm, Math.min(1.08, cible + this.patine * 0.6 + (this.g === 0 && this.v < 6 ? 0.28 : 0)), Math.min(1, dt * 14)); let a = 0; if (this.creux > 0) this.creux -= dt; else a = this.acc * couple(this.rpm) * (this.vg[0] / this.vg[this.g]) ** 0.5 * (1 - this.casse) * lerp(0.94, 1, (this.gomme - 0.72) / 0.28);
    this.boost = !!turbo && this.nitro > 0; if (this.boost) { this.nitro = Math.max(0, this.nitro - dt); a = a * 1.42 + 3; if (this.g === 0) this.patine = Math.min(0.9, this.patine + dt * 2.2); }
    a *= 1 - 0.75 * Math.min(1, this.patine); a -= 0.0032 * this.v * this.v + 0.25; this.v = Math.max(0, this.v + a * dt); this.s += this.v * dt; this.vmaxi = Math.max(this.vmaxi, this.v);
    if (this.auto && this.rpm > 0.955 && this.g < this.N - 1 && this.creux <= 0) { this.g++; this.creux = 0.17; }
  }
}
const TIRAGE = { quart: 'Quart de finale', demi: 'Demi-finale', finale: 'Finale' };
export class Accel {
  // o : { dist, but: 'coupe' | 'essai' | 'deux', auto, names, force }
  constructor(R, o) {
    this.R = R; const r = (this.r = R.r); this.o = o; this.dist = o.dist || 300; this.P = r.player; this.but = o.but || 'coupe'; this.rng = rng(r.seed0 || 5); r.soft = true; r.manuel = true; this.manche = 0; this.J = r.cars.map((c, i) => ({ c, m: new Moteur(c, { auto: c.isPlayer ? o.auto : false }), hum: c.isPlayer || (this.but === 'deux' && i === 1), i })); this.moi = this.J.find((j) => j.c.isPlayer); this.res = []; for (const j of this.J) { j.c.mot = j.m; j.c.guide = (q, c, dt) => this.pousser(j, dt); j.y = (this.but === 'deux' ? !!j.i : j.c.isPlayer) ? COULOIR : -COULOIR; } this.elimines = this.J.filter((j) => !j.hum); this.manches();
  }
  manches() { const n = this.elimines.length; this.lui = this.but === 'essai' ? null : this.J.find((j) => j !== this.moi && (this.but === 'deux' || j === this.elimines[this.manche])); for (const j of this.J) { j.c.out = j !== this.moi && j !== this.lui; } this.tour = this.but === 'coupe' ? ['quart', 'demi', 'finale'][Math.max(0, 3 - n + this.manche)] : null; this.placer(); }
  get deux() { return [this.moi, this.lui].filter(Boolean); }
  placer() { for (const j of this.deux) { j.m.raz(); j.fini = false; const c = j.c; Object.assign(c, { x: DEPART - 9 - c.len / 2, y: j.y, a: 0, px: DEPART - 9 - c.len / 2, py: j.y, pa: 0, vx: 0, vy: 0, vf: 0, vl: 0, w: 0, spin: 0, z: 0, slip: 0, boosting: false }); j.m.temp = 0.18; j.ia = this.cerveau(j); } this.st = 'chauffe'; this.t = 0; this.feu = 0; this.dt0 = null; this.r.emit('accel', { k: 'chauffe', tour: this.tour }); }
  cerveau(j) { const R = this.rng, f = j.c.skill ?? 0.85, k = clamp01((f - 0.7) / 0.3); return { react: lerp(0.42, 0.13, k) * R.range(0.8, 1.25), temp: lerp(R.range(0.4, 1.0), 0.74, k), rpm: lerp(R.range(0.4, 0.8), 0.6, k), vise: () => (R() < lerp(0.18, 0.78, k) ? R.range(0.92, 0.985) : R.range(0.84, 1.03)), cible: 0.95, nitro: R.int(1, 3) }; }
  // le robot tient la pédale et passe ses vitesses ; un humain fait pareil avec ses touches
  commande(j) {
    const c = j.c, k = c.ctl, m = j.m; if (j.hum && !c.auto) { const p = j.av || {}, o = { gaz: k.gas > 0.3 || k.fire, passe: !!k.fire && !p.fire, turbo: !!k.turbo }; j.av = { fire: !!k.fire }; return o; }
    const I = j.ia; if (this.st === 'chauffe') return { gaz: m.temp < I.temp, passe: false }; if (!m.parti) return { gaz: m.rpm < I.rpm, passe: this.st === 'course' && this.t >= I.react, turbo: false }; const passe = m.rpm >= I.cible && m.creux <= 0; if (passe) I.cible = I.vise(); return { gaz: true, passe, turbo: m.g >= I.nitro };
  }
  pousser(j, dt) {
    const r = this.r, m = j.m, c = j.c, C = this.commande(j); if (this.R.done && !j.fini) return; if (this.st === 'chauffe') { m.chauffe(C.gaz, dt); c.slip = m.fume ? 0.95 : 0; } else if (this.st === 'place') { m.attente(C.gaz, dt); c.slip = 0; c.x = Math.min(DEPART - c.len / 2, c.x + 5 * dt); }
    else if (!m.parti && !j.fini) {
      m.attente(C.gaz, dt); const depart = C.passe || (m.auto && this.st === 'course' && C.gaz && this.t > 0.22); if (depart) { if (this.st !== 'course') { m.faute = true; m.parti = true; r.emit('accel', { k: 'faux', car: c }); this.fauter(j); return; } m.lancer(this.t); r.emit('accel', { k: 'depart', car: c, q: m.k0, react: this.t }); }
    } else if (!j.fini) { if (C.passe && !m.auto) { const q = m.passer(); if (q !== null) r.emit('accel', { k: 'vitesse', car: c, q, tard: m.tard, g: m.g + 1 }); } m.avance(dt, C.turbo); if (m.s >= this.dist) { j.fini = true; m.t = this.t - (m.s - this.dist) / Math.max(1, m.v); r.emit('accel', { k: 'arrivee', car: c, t: m.t, v: m.v }); } }
    else { m.v = Math.max(0, m.v - dt * (m.v > 9 ? 27 : 9)); m.s += m.v * dt; m.boost = false; m.rpm = lerp(m.rpm, 0.15, dt * 2); }
    if (m.parti && !m.faute) { c.x = DEPART - c.len / 2 + m.s; c.slip = m.patine > 0.25 && !j.fini ? clamp01(m.patine) : j.fini && m.v > 12 ? 0.35 : 0; } c.y = j.y + (m.v > 4 ? Math.sin(m.s * 0.05 + j.i) * 0.16 * (1 + m.patine * 2) : 0); c.vx = m.v; c.vf = m.v; c.boosting = m.boost; c.i = r.track.nearestIdx(c.x, c.y);
  }
  fauter(j) { j.fini = true; for (const k of this.deux) if (k !== j) k.fini ||= false; if (!this.lui) { this.terminer(); } else { this.st = 'faux'; this.t = 0; } }
  step(dt) {
    if (this.R.done) return; this.t += dt; const r = this.r;
    if (this.st === 'chauffe') { if (this.t >= 5.2) { this.st = 'place'; this.t = 0; r.emit('accel', { k: 'place' }); } }
    else if (this.st === 'place') { if (this.t >= 2.1) { this.st = 'feux'; this.t = 0; this.feu = 0; this.vert = 1.5 + this.rng() * 0.9; } }
    else if (this.st === 'feux') { const f = this.t > this.vert - 0.5 ? 3 : this.t > this.vert - 1 ? 2 : 1; if (f !== this.feu) { this.feu = f; r.emit('beep', { n: 4 - f }); } if (this.t >= this.vert) { this.st = 'course'; this.t = 0; this.feu = 4; r.emit('go', {}); } }
    else if (this.st === 'course') { const L = this.deux; if (L.every((j) => j.fini) || this.t > 40) this.bilan(); else if (!this.photo && L.some((j) => j.fini)) this.photo = this.t; if (this.photo && this.t > this.photo + 3.4) this.bilan(); }
    else if (this.st === 'faux') { if (this.t > 1.8) this.bilan(); } else if (this.st === 'bilan') { if (this.t > 2.6) this.suite(); }
  }
  bilan() { this.photo = null; const [a, b] = this.deux, T = (j) => (j.m.faute ? 99 : j.m.t ?? 60), g = !b || T(a) <= T(b); this.gagne = g; this.res.push({ tour: this.tour, contre: b?.c.name || null, t: a.m.faute ? null : a.m.t, react: a.m.react, v: a.m.vmaxi, faute: a.m.faute, lui: b ? (b.m.faute ? null : b.m.t) : null, luiFaute: !!b?.m.faute, gagne: g, parfaits: a.m.qual.filter((q) => q === 2).length, passages: a.m.qual.length }); this.st = 'bilan'; this.t = 0; this.r.emit('accel', { k: 'manche', gagne: g, res: this.res[this.res.length - 1] }); if (!b) this.terminer(); }
  suite() { if (this.but === 'coupe' && this.gagne && this.manche + 1 < this.elimines.length) { this.manche++; this.manches(); } else if (this.but === 'deux' && Math.max(...this.points) < 2) { this.manche++; this.placer(); } else this.terminer(); }
  get points() { let a = 0, b = 0; for (const q of this.res) q.gagne ? a++ : b++; return [a, b]; }
  get meilleur() { const L = this.res.map((q) => q.t).filter((t) => t); return L.length ? Math.min(...L) : null; }
  terminer() {
    if (!this.res.length) this.bilan2(); const g = this.gagne, s = (t) => t.toFixed(3).replace('.', ','), m = this.meilleur; if (this.R.done) return; if (this.but === 'essai') { const q = this.res[0]; this.R.end(!!q.t, q.t ? `${s(q.t)} s` : 'Faux départ', q.t ? `réaction ${s(q.react)} s` : 'Attends le vert'); return; }
    if (this.but === 'deux') { const [a, b] = this.points; this.R.end(a > b, `${(a > b ? this.moi : this.lui).c.name} gagne !`, `${Math.max(a, b)} manches à ${Math.min(a, b)}`); return; } this.R.end(g, g ? 'La coupe est à toi' : 'Éliminé', g ? (m ? `meilleur passage ${s(m)} s` : '') : TIRAGE[this.tour] || '');
  }
  bilan2() { const a = this.moi; this.gagne = false; this.res.push({ tour: null, contre: null, t: null, faute: true, gagne: false, parfaits: 0, passages: 0 }); this.st = 'bilan'; this.t = 0; }
  hud() { const b = this.lui, d = b && this.st === 'course' ? this.moi.m.s - b.m.s : null; return [{ t: this.st === 'chauffe' ? 'Chauffe tes pneus' : this.st === 'place' ? 'En place' : this.st === 'feux' ? 'Attention au feu' : this.st === 'course' ? `${this.t.toFixed(1).replace('.', ',')} s` : this.st === 'faux' ? 'Faux départ' : this.gagne ? 'Gagné' : 'Perdu', sub: [TIRAGE[this.tour], b && (d === null ? `contre ${b.c.name}` : `${d >= 0 ? '+' : '−'}${Math.abs(d).toFixed(0)} m`)].filter(Boolean).join(', '), big: true }]; }
  // tout ce qu'affiche le compte-tours
  cadran(j = this.moi) { const m = j.m; return { st: this.st, rpm: m.rpm, g: m.parti ? m.g + 1 : 0, N: m.N, temp: m.temp, nitro: m.nitro / NITRO, feu: this.feu, q: m.dernier, p: m.s / this.dist, v: m.v, auto: m.auto, lance: !m.parti }; }
}
export const TIRAGES = TIRAGE;
