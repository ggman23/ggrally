// La piste vivante : l'heure qui passe, le ciel qui change, le sol qui s'use et
// ce qui tombe, s'effondre, s'ouvre ou traverse. Aucun rendu ici : voir render/vie.js.
import { clamp, clamp01, lerp, rng, smooth, vnoise } from './util.js';
import { SURF } from './track.js';
import { thing } from './things.js';
import { lapTime } from './ai.js';

export const HEURES = { lieu: 'Celle du lieu', soir: 'Le jour tombe', aube: 'Le jour se lève', cycle: 'Un jour entier' };
export const PISTES = [['Toujours la même', 'Le dernier tour ressemble au premier.'], ['Qui s\'use', 'La gomme se dépose, les ornières se creusent, la trajectoire sèche d\'abord.'], ['Vivante', 'Elle s\'use, et en plus il s\'y passe des choses : éboulements, trous, portes, train.']];
// ce que le décor doit prévoir : l'heure qui tourne et la voie ferrée ; sa signature dit si un décor déjà bâti convient
export const CIELS = { averses: ['Averses', 'Il pleut, ça sèche, il repleut. La trajectoire sèche la première.'], tempete: ['Tempête', ''], brume: ['Brume', 'Elle s\'épaissit. On voit le prochain virage, pas celui d\'après.'] };
const TEMPETES = { orage: ['Orage', 'Pluie battante, rafales de côté et éclairs.'], sable: ['Tempête de sable', 'Le vent pousse de côté et le sable recouvre la piste.'], neige: ['Blizzard', 'Le vent pousse de côté et la neige recouvre la piste.'] };
// nom et effet d'un ciel, selon l'endroit : une tempête n'est pas la même au désert et au col
export const ciel = (k, def) => (k === 'tempete' && def ? TEMPETES[lieu(def).tempete] : CIELS[k]) || ['', ''];
// ce qu'un réglage { heure, ciel, piste } met en route ; rien du tout s'il ne demande rien
export function vivant(s, seed, x) { const heure = JOUR[s.heure] ? s.heure : null, k = CIELS[s.ciel] ? s.ciel : null, piste = clamp(s.piste | 0, 0, 2); return heure || k || piste ? { heure, ciel: k, piste, seed, ...x } : undefined; }
// conditions d'une manche, tirées de sa graine : toujours les mêmes pour la même course
export function tirage(seed) { const R = rng((seed >>> 0) * 13 + 5); R(); return { heure: R.pick(['lieu', 'lieu', 'soir', 'soir', 'aube', 'nuit']), weather: R.pick(['sec', 'sec', 'averses', 'averses', 'tempete', 'brume', 'pluie']), piste: R.pick([1, 2, 2]) }; }
// la même chose en français, pour l'annoncer avant le départ
export function dire(s, def) { const L = []; if (s.heure === 'nuit') L.push('Nuit'); else if (JOUR[s.heure]) L.push(HEURES[s.heure]); if (s.weather === 'pluie') L.push('Pluie'); else if (CIELS[s.weather]) L.push(ciel(s.weather, def)[0]); if (s.piste) L.push(s.piste > 1 ? 'Piste vivante' : 'Piste qui s\'use'); return L; }
export const decor = (v, big) => (v ? { heure: JOUR[v.heure] ? v.heure : null, voie: v.piste > 1 && !big && v.train !== false } : null);
export const signe = (d) => (d && (d.heure || d.voie) ? `${d.heure || ''}|${d.voie ? 1 : 0}` : '');
const JOUR = { soir: [16.5, 22.6], aube: [4.2, 10.5], cycle: [15, 39] };

// --- ce que chaque décor a à raconter ----------------------------------------
// chute : ce qui tombe en travers ; coulee : ce qui recouvre ; tempete : son gros temps
const D = (chute, coulee, tempete, x = {}) => ({ chute, coulee, tempete, ...x });
const LIEUX = {
  port: D('conteneur', 'sable', 'orage', { grille: 1 }), quarry: D('rochers', 'sable', 'sable'), forest: D('arbre', 'boue', 'orage'), neon: D('enseigne', 'sable', 'orage', { grille: 1 }),
  desert: D('aile', 'sable', 'sable'), snow: D('sapin', 'neige', 'neige'), refinery: D('tuyau', 'boue', 'orage', { grille: 1, huile: 1 }), arena: D('gravats', 'sable', 'orage', { grille: 1 }),
};
const GENRES = [[/neige|polaire|alpage|rneige|glace|ice/, D('sapin', 'neige', 'neige')], [/sable|dune|desert|tenere|erg|reg|savane|sec|rnuit|rsec/, D('rochers', 'sable', 'sable')], [/ville|riviera|corniche|neon/, D('enseigne', 'sable', 'orage')]];
export function lieu(def) {
  const t = String(def.theme || ''); if (LIEUX[t]) return LIEUX[t]; const s = def.surf; if (s === 'neige' || s === 'glace') return GENRES[0][1]; if (s === 'sable') return GENRES[1][1];
  for (const [r, d] of GENRES) if (r.test(t)) return def.cat === 'f1' || def.cat === 'legende' ? { ...d, chute: 'enseigne' } : d; if (def.cat === 'f1') return D('enseigne', 'boue', 'orage'); return D('arbre', 'boue', 'orage');
}
export const QUOI = {
  conteneur: ['Conteneur', 'Un conteneur est tombé de la grue'], rochers: ['Éboulement', 'La paroi a lâché'], arbre: ['Arbre couché', 'Un arbre est tombé en travers'], sapin: ['Arbre couché', 'Un sapin a cédé sous la neige'], enseigne: ['Panneau tombé', 'Un panneau s\'est décroché'],
  aile: ['Aile d\'avion', 'Une aile s\'est détachée'], tuyau: ['Conduite tombée', 'Une conduite a lâché'], gravats: ['Mur écroulé', 'Un pan de mur est tombé'],
  trou: ['Effondrement', 'La chaussée s\'est effondrée'], sable: ['Ensablement', 'Le sable recouvre la piste'], neige: ['Coulée de neige', 'La neige recouvre la piste'], boue: ['Coulée de boue', 'La boue recouvre la piste'], huile: ['Fuite d\'huile', 'Une cuve fuit sur la trajectoire'],
  ouvre: ['Raccourci ouvert', 'La porte du raccourci s\'ouvre'], ferme: ['Raccourci fermé', 'La porte du raccourci se ferme'], grille: ['Porte coulissante', 'Une porte se met à coulisser'],
};
// ce que la couche laisse de [vitesse, adhérence] quand elle est épaisse
const COUCHE = { sable: [0.8, 0.6], neige: [0.86, 0.54], boue: [0.74, 0.56] };

// --- voie ferrée : une droite qui coupe la piste franchement, sans la longer ----
export function voieFerree(T) {
  if (T.big || T.arena) return null; if (T.voie !== undefined) return T.voie; let best = null; const n = T.n, mer = T.def.theme === 'port' || T.def.theme === 'neon';
  for (let q = 0; q < 24; q++) {
    const a = (q / 24) * Math.PI, dx = Math.cos(a), dy = Math.sin(a); if (mer && Math.abs(dy) > 0.36) continue;
    for (let c = -90; c <= 90; c += 6) {
      const X = [], S = (i) => -T.px[i] * dy + T.py[i] * dx - c; let ok = true, note = 0; for (let i = 0; i < n && ok; i++) { const s = S(i), z = S((i + 1) % n); if (s * z > 0 || s === z) continue; const cr = Math.abs(T.tx[i] * dy - T.ty[i] * dx), d = i * T.ds; if (cr < 0.8 || T.occupe?.(i) || d < 46 || d > T.len - 66 || T.lk[i] > 0.03 || T.ramps.some((r) => Math.abs(r.s - d) < 20)) { ok = false; break; } X.push({ i, s: T.px[i] * dx + T.py[i] * dy, cr }); note += cr - T.lk[i] * 12; }
      if (!ok || X.length < 2 || X.length > 4) continue; for (let i = 0; i < n && ok; i++) if (Math.abs(S(i)) < T.hw[i] + 5.5 && !X.some((x) => { const d = Math.abs(x.i - i); return Math.min(d, n - d) * T.ds < (T.hw[i] + 5.5) / x.cr + 5; })) ok = false;
      if (ok) for (const k of T.cuts) if (k.pts.some((p, i) => { const s = (o) => -o[0] * dy + o[1] * dx - c, o = k.pts[i + 1]; return Math.abs(s(p)) < k.w + 4 || (o && s(p) * s(o) < 0); })) ok = false;
      if (!ok) continue; note -= Math.abs(c) * 0.004 + (X.length - 2) * 0.6; if (!best || note > best.note) best = { note, x: -dy * c, y: dx * c, dx, dy, a, X: X.map((x) => ({ i: x.i, s: x.s })) };
    }
  }
  return (T.voie = best);
}
// distance d'un point à la voie
export const aVoie = (v, x, y) => Math.abs(-(x - v.x) * v.dy + (y - v.y) * v.dx);

// Emplacement et taille de la porte d'un raccourci : à chaque bout, juste après le bas-côté.
export function portes(T) {
  const L = []; for (const c of T.cuts) for (const rev of [0, 1]) { const P = rev ? c.pts.slice().reverse() : c.pts; for (let i = 1; i < P.length - 1; i++) if (T.roadAt(P[i][0], P[i][1]) > 3.4) { const a = P[i - 1], b = P[i + 1], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; L.push({ x: P[i][0], y: P[i][1], ux: -(b[1] - a[1]) / l, uy: (b[0] - a[0]) / l, w: c.w + 1 }); break; } } return L;
}

export class Vie {
  // o : { heure, ciel, piste, seed, dur }
  constructor(race, o) {
    this.r = race; this.o = o; const T = (this.T = race.track), R = (this.R = rng((o.seed || 1) * 17 + 3)), P = race.player || race.cars[0]; this.lieu = lieu(T.def); let t = T.libre ? 60 : lapTime(T, P.st, P.skill ?? 0.9);
    this.fin = !race.jeu && !race.derby && race.laps < 90; this.span = o.dur || (this.fin ? Math.max(40, t * race.laps * 1.05) : 200); this.f = 0; this.t = 0;
    this.heure = this.h0 = JOUR[o.heure] ? JOUR[o.heure][0] : null; this.piste = o.piste | 0;
    // ciel
    this.pluie = 0; this.eau = race.wet; this.force = 0; this.brume = 0; this.couche = 0; this.sky = []; this.vx = this.vy = 0; const c = o.ciel; this.genre = c === 'tempete' ? this.lieu.tempete : c === 'brume' ? 'brume' : c === 'averses' ? 'averses' : null; this.fixe = race.wet;
    if (this.genre === 'averses' && !race.endu) { const S = this.span; let q = S * R.range(0.1, 0.26); while (q < S * (this.fin ? 1.1 : 6)) { const d = Math.max(14, S * R.range(0.18, 0.32)); this.sky.push([q, q + d, R.range(0.6, 1)]); q += d + Math.max(16, S * R.range(0.2, 0.36)); } }
    if (this.genre && this.genre !== 'averses') { const S = this.span; this.houle = [S * R.range(0.08, 0.2), S * R.range(0.72, 0.95)]; const a = R() * 6.28; this.wx = Math.cos(a); this.wy = Math.sin(a); this.ecl = 4; }
    this.matiere = this.genre === 'sable' || this.genre === 'neige' ? this.genre : this.lieu.coulee;
    // sol
    race.blocs = []; this.evts = []; this.trous = []; if (this.piste || this.genre) this.initSol(); if (this.piste > 1 && !T.arena && !race.derby) this.prevoir();
    for (const q of race.cars) { q.eau = race.wet; q.trou = 0; } this.step(0);
  }

  // --- sol : une case par mètre sur les circuits courts, un ruban sur les grands -------
  initSol() {
    const T = this.T, big = !!T.big, n = this.r.racers.length, N = Math.max(4, n * (this.fin ? this.r.laps : 6)); this.k = clamp(2.1 / N, 0.012, 0.16);
    if (big) { let m = 0; for (let i = 0; i < T.n; i++) m = Math.max(m, T.hw[i]); this.W = Math.min(2048, Math.ceil(T.n / 2)); this.H = 16; this.cl = T.len / this.W; this.lw = ((m + 1.5) * 2) / this.H; this.o0 = -(m + 1.5); } else { this.W = T.gw; this.H = T.gh; this.cl = this.lw = 1; }
    const c = this.W * this.H; this.use = new Float32Array(c); this.eaux = new Float32Array(c).fill(this.r.wet); this.cou = new Float32Array(c); this.px = new Uint8Array(c * 4); this.sale = 1;
    // cases à entretenir : la route seulement ; bassins : là où l'eau reste
    const L = []; this.bas = new Float32Array(c); if (big) for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) { const k = j * this.W + i, s = i * this.cl, o = this.o0 + (j + 0.5) * this.lw; L.push(k); this.bas[k] = vnoise(s * 0.045, o * 0.16 + 9, T.seed + 21) * 0.8 + vnoise(s * 0.16, o * 0.4, T.seed + 22) * 0.2; }
    else for (let k = 0; k < c; k++) { if (T.abri?.[T.near[k]]) { this.eaux[k] = 0; continue; } if (T.wall[k] > 1) continue; const x = k % this.W, y = (k / this.W) | 0; L.push(k); this.bas[k] = vnoise(x * 0.085, y * 0.085, T.seed + 21) * 0.8 + vnoise(x * 0.27, y * 0.27, T.seed + 22) * 0.2; }
    this.L = Uint32Array.from(L); this.cur = 0; this.moy = 0; for (const k of this.L) this.octets(k);
  }
  octets(k) { const p = k * 4, d = this.px; d[p] = this.use[k] * 255; d[p + 1] = this.eaux[k] * 255; d[p + 2] = this.cou[k] * 255; d[p + 3] = this.bas[k] * 255; }
  // case sous un point ; `i` : indice de piste, utile sur les grands circuits
  ou(i, x, y) { const T = this.T; if (T.haut?.[i]) return -1; if (T.big) { const u = (x - T.px[i]) * T.tx[i] + (y - T.py[i]) * T.ty[i], a = Math.floor((((i * T.ds + u) / this.cl) % this.W + this.W) % this.W), j = Math.floor((T.offsetAt(i, x, y) - this.o0) / this.lw); return j < 0 || j >= this.H ? -1 : j * this.W + a; } const a = Math.round(x - T.x0), b = Math.round(y - T.y0); return a < 0 || b < 0 || a >= this.W || b >= this.H ? -1 : b * this.W + a; }
  entretien(dt) {
    const L = this.L, m = Math.ceil(L.length * Math.min(1, dt * 2.4)), st = (dt * L.length) / m, pl = this.pluie, dry = clamp(this.span / 11, 9, 60), { eaux: E, cou: C, bas: B } = this, ne = this.genre === 'neige' ? this.force : 0, sa = this.genre === 'sable' ? this.force * 0.5 : 0; let g = 0;
    for (let q = 0; q < m; q++) {
      const k = L[(this.cur + q) % L.length], b = B[k]; if (this.fixe) E[k] += (Math.min(1, this.fixe * (0.75 + 0.7 * b)) - E[k]) * Math.min(1, st / 9); else if (pl > 0.02) { const c = Math.min(1, pl * (0.72 + 0.7 * b)); E[k] += c > E[k] ? Math.min(c - E[k], (st * (0.5 + b)) / 11) : -st / dry / 3; } else if (E[k] > 0) E[k] = Math.max(0, E[k] - (st / dry) * (1.75 - 1.5 * b));
      if (ne || sa) { const c = ne ? ne * (0.2 + 0.6 * smooth(0.3, 0.7, b)) : sa * smooth(0.4, 0.72, b); if (C[k] < c) C[k] = Math.min(c, C[k] + st / 34); } g += this.use[k]; this.octets(k);
    }
    this.cur = (this.cur + m) % L.length; this.moy += (g / m - this.moy) * 0.05; this.sale = 1;
  }
  // une voiture passe : elle dépose de la gomme, creuse, chasse l'eau et balaie la couche
  passer(c, dt) {
    if (c.air || c.out || c.pit) return; const v = Math.abs(c.vf), f = (v * dt) / this.cl; if (f < 1e-4) return; const ca = Math.cos(c.a), sa = Math.sin(c.a), k = this.k * f, w = c.wid * 0.4;
    for (const o of [-w, w]) { const i = this.ou(c.i, c.x - sa * o, c.y + ca * o); if (i < 0) continue; this.use[i] = Math.min(1, this.use[i] + k * (1 + c.slip)); if (this.eaux[i] > 0) this.eaux[i] = Math.max(0, this.eaux[i] - f * (this.pluie > 0.1 || this.fixe ? 0.035 : 0.1)); if (this.cou[i] > 0) this.cou[i] = Math.max(0, this.cou[i] - f * (this.genre === 'neige' ? 0.12 : 0.055)); }
  }
  // ce que le sol fait à la voiture : adhérence et vitesse
  toucher(c) {
    c.eau = this.r.wet; c.adh = c.vsol = 1; if (this.T.abri?.[c.i]) { c.eau = 0; return; } if (!this.use || c.air) return; const k = this.ou(c.i, c.x, c.y); if (k < 0) return; const e = this.eaux[k], u = this.lisse(this.use, k), co = this.cou[k], dur = c.surf === SURF.ROAD || c.surf === SURF.KERB || c.surf === SURF.RUNOFF; c.eau = this.r.endu && !this.piste ? this.r.wet : e; let g = 1, v = 1;
    if (this.piste) { if (dur) { const m = clamp01(this.moy * 5 - u * 2.4); g *= 1 + 0.05 * clamp01(u * 1.6) - 0.05 * m; } else { const a = clamp01(u / 0.3), b = clamp01((u - 0.35) / 0.6); g *= 1 + 0.06 * a - 0.17 * b; v *= 1 - 0.06 * b; } }
    if (e > 0.62 && dur) { const q = smooth(0.62, 0.8, this.bas[k]) * smooth(0.62, 0.85, e); if (q > 0) { g *= 1 - 0.4 * q; v *= 1 - 0.07 * q; if (q > 0.5 && c.isPlayer && Math.abs(c.vf) > 16 && !(c.flq > this.r.time)) { c.flq = this.r.time + 0.8; this.r.emit('flaque', { x: c.x, y: c.y, car: c }); } } }
    if (co > 0.02) { const m = COUCHE[this.matiere], q = clamp01(co * 1.15), a = c.aff || 0; g *= 1 - (1 - m[1]) * q * (1 - 0.5 * a); v *= 1 - (1 - m[0]) * q * (1 - 0.7 * a); }
    if (this.genre === 'sable') g *= 1 - 0.07 * this.force; c.adh = g; c.vsol = v;
  }
  lisse(A, k) { const w = this.W; return Math.max(A[k], ((A[k - 1] || 0) + (A[k + 1] || 0) + (A[k - w] || 0) + (A[k + w] || 0)) * 0.3); }

  // --- ciel --------------------------------------------------------------------------
  averse(t) { for (const [a, b, k] of this.sky) if (t >= a && t < b) return k * smooth(a - 1, a + 5, t) * (1 - smooth(b - 5, b + 1, t)); return 0; }
  // prochain changement : [secondes, 'pluie' | 'sec']
  prevision() { if (this.r.endu) return this.r.endu.forecast(); const t = this.r.time; for (const [a, b] of this.sky) { if (t < a) return [a - t, 'pluie']; if (t < b) return [b - t, 'sec']; } return null; }
  stepCiel(dt) {
    const r = this.r, t = r.time; if (r.endu) { this.pluie = r.endu.rain; } else if (this.sky.length) this.pluie = this.averse(t);
    if (this.houle) {
      const [a, b] = this.houle, S = this.span, k = this.fin ? smooth(a, a + S * 0.16, t) * (1 - 0.75 * smooth(b, b + S * 0.14, t)) : smooth(a, a + 25, t) * (0.72 + 0.28 * Math.sin(t * 0.05)); const g = this.genre; this.force = g === 'brume' ? 0 : k; this.brume = g === 'brume' ? 0.25 + 0.75 * k : g === 'sable' ? 0.85 * k : g === 'neige' ? 0.62 * k : 0.28 * k; if (g === 'orage') this.pluie = Math.max(this.pluie, k);
      if (g !== 'brume') { const raf = 0.45 + 0.55 * Math.sin(t * 0.7 + 3 * Math.sin(t * 0.23)) ** 2 + 0.3 * Math.max(0, Math.sin(t * 2.3 + 1)), v = k * raf * (g === 'sable' ? 4.6 : 3.4), w = t * 0.035; this.vx = (this.wx * Math.cos(w) - this.wy * Math.sin(w)) * v; this.vy = (this.wx * Math.sin(w) + this.wy * Math.cos(w)) * v; }
      if (g === 'orage' && k > 0.3 && (this.ecl -= dt) <= 0) { this.ecl = 3 + this.R() * 7; r.emit('eclair', { k: 0.55 + 0.45 * this.R(), d: 0.3 + this.R() * 2.2 }); }
    }
    if (!r.endu && !this.fixe) { this.eau = clamp01(this.eau + (this.pluie > 0.02 ? (Math.max(0, this.pluie - this.eau) * dt) / 9 : -dt / clamp(this.span / 11, 9, 60))); r.wet = this.eau; }
  }
  souffler(dt) { for (const c of this.r.cars) { if (c.out || c.pit || c.trou > 0 || this.T.abri?.[c.i]) continue; const m = Math.max(0.7, c.st.mass), k = Math.min(1, Math.hypot(c.vx, c.vy) / 9); c.vx += (this.vx / m) * k * dt; c.vy += (this.vy / m) * k * dt; } }

  // --- événements : calendrier tiré au sort au départ ------------------------------------
  prevoir() {
    const { T, r, R } = this, L = this.lieu, big = !!T.big, one = big && r.laps * T.len < 9000 || r.laps < 2, tot = r.laps < 90 ? T.len * r.laps : T.len * (big ? 2 : 6), n = big ? clamp(Math.round(tot / 900), 3, 9) : clamp(Math.round((r.laps < 90 ? r.laps : 6) * 1.1), 3, 7); this.tot = tot;
    r.line = Float32Array.from(T.line); r.frein = new Float32Array(T.n).fill(1); r.lo = new Float32Array(T.n); r.hi = new Float32Array(T.n); for (let i = 0; i < T.n; i++) { r.hi[i] = T.hw[i] - 1.5; r.lo[i] = -r.hi[i]; }
    this.voie = this.o.train === false ? null : voieFerree(T); if (this.voie) { const E = Math.hypot(T.x1 - T.x0, T.y1 - T.y0) / 2 + 30; this.train = { v: 0, s: -E, E, t: 10 + R() * 8, n: 5 + R.int(0, 3), g: 1, k: 0 }; }
    const K = []; // on alterne : une chute, puis ce que le décor permet d'autre
    const mou = T.rs && T.rs[0] !== SURF.ROAD, autres = R.shuffle(['trou', 'coulee', 'chute', ...(L.grille && !big ? ['grille'] : []), ...(L.huile || !mou ? ['huile'] : []), 'coulee']); for (let k = 0; k < n; k++) K.push(k % 2 ? autres[(k >> 1) % autres.length] : k % 4 === 2 ? 'trou' : 'chute');
    if (R() < 0.5) [K[0], K[1]] = [K[1], K[0]];
    const pris = []; for (let k = 0; k < n; k++) { let best = null, bn = -1e9; for (let q = 0; q < 46; q++) { const s = one ? T.len * r.laps * lerp(0.1, 0.94, (k + 0.15 + 0.7 * R()) / n) : R() * T.len, i = Math.floor((s % T.len) / T.ds) % T.n, z = this.place(K[k], i, pris); if (z > bn) { bn = z; best = [i, s]; } } if (bn < -50) continue; const i = best[0]; pris.push(i); this.evts.push(this.creer(K[k], i, one ? (best[1] - (big ? 420 : 150)) / tot : lerp(0.12, 0.8, (k + 0.3 * R()) / Math.max(1, n - 0.7)))); }
    const G = portes(T); if (G.length) { const sens = R() < 0.65; this.porte = { L: G, k: sens ? 0 : 1, but: sens ? 0 : 1 }; for (const g of G) { const b = (g.b = { ax: g.x - g.ux * g.w, ay: g.y - g.uy * g.w, bx: g.x + g.ux * g.w, by: g.y + g.uy * g.w, r: 0.45, kind: 'porte', on: !this.porte.k }); r.blocs.push(b); } this.evts.push({ type: sens ? 'ouvre' : 'ferme', f: 0.3 + 0.12 * R(), i: 0, etat: 0, t: 0, libre: true }); if (r.laps > 3 && r.laps < 90) this.evts.push({ type: sens ? 'ferme' : 'ouvre', f: (r.laps - 1.02) / r.laps, i: 0, etat: 0, t: 0, libre: true }); }
    this.evts.sort((a, b) => a.f - b.f);
    if (!r.unarmed && !r.pure && r.special && r.racers.length > 1) for (const f of [0.31, 0.78]) { const p = T.at(f * T.len, (R() * 2 - 1) * (T.hw[Math.floor((f * T.len) / T.ds) % T.n] - 2.2)); r.pickups = r.pickups.concat([{ kind: 'deton', x: p.x, y: p.y, s: f * T.len, i: p.i, on: true, t: 0 }]); }
  }
  // note d'un emplacement : rectiligne, dégagé, loin du reste
  place(k, i, pris) {
    const T = this.T, s = i * T.ds, ecart = T.big ? 150 : 46, cd = (a, b) => { const d = Math.abs(a - b); return Math.min(d, T.n - d) * T.ds; }; let z = this.R() * 0.5; if (s < 70 || s > T.len - (T.big ? 130 : 74)) return -99; if (T.pit && (s < T.pit.b + 30 || s > T.len - T.pit.a - 40)) return -99; if (pris.some((p) => cd(p, i) < ecart)) return -99; if (T.ramps.some((q) => cd(Math.round(q.s / T.ds), i) < 26)) return -99; if (T.occupe && (T.occupe(i) || T.occupe(i - 9) || T.occupe(i + 9))) return -99; if (T.cross && T.cross.some((q) => cd(q, i) < 60)) return -99; if (this.voie && this.voie.X.some((q) => cd(q.i, i) < 32)) return -99;
    let m = 0; for (let q = -7; q <= 5; q++) m = Math.max(m, T.lk[(i + q + T.n) % T.n]); if (k !== 'coulee' && k !== 'huile') { if (m > 0.035) return -99; if (T.hw[i] < (T.big ? 3.9 : 5.6)) return -99; for (const c of T.cuts) if (c.pts.some((p) => Math.hypot(p[0] - T.px[i], p[1] - T.py[i]) < T.hw[i] + 8)) return -99; } return z - m * 30 + T.hw[i] * 0.05;
  }
  creer(k, i, f) {
    const { T, R } = this, L = this.lieu, h = T.hw[i], s = Math.abs(T.line[i]) > 0.8 ? Math.sign(T.line[i]) : R() < 0.5 ? 1 : -1, a = Math.atan2(T.ty[i], T.tx[i]), e = { type: k === 'chute' ? L.chute : k === 'coulee' ? this.matiere : k, genre: k, f, i, s, a, etat: 0, t: 0, seed: R.int(1, 1e6) }, libre = Math.max(T.big ? 4.1 : 5, h * 0.86);
    e.o1 = h - libre; e.o0 = T.big ? T.wall[s > 0 ? 1 : 0][i] : h + 3.2; const p = T.at(i * T.ds, (s * (e.o0 + e.o1)) / 2); e.x = p.x; e.y = p.y; e.L = 5;
    if (k === 'trou') { e.rx = 4.4 + R() * 1.4; e.ry = Math.max(1.7, (Math.min(e.o0 - 0.6, h + 1) - e.o1) / 2); const o = s * (e.o1 + e.ry), q = T.at(i * T.ds, o); e.x = q.x; e.y = q.y; e.off = o; }
    if (k === 'coulee') { e.x = T.px[i]; e.y = T.py[i]; e.len = T.big ? 44 : 26; } if (k === 'huile') { const q = T.at(i * T.ds, T.line[i] * 0.9); e.x = q.x; e.y = q.y; }
    if (k === 'grille') { e.x = T.px[i]; e.y = T.py[i]; e.W = h + 1.2; e.w = Math.min(h - 2.6, e.W * 0.5); e.ph = R() * 7; } return e;
  }
  // formes solides de ce qui est tombé, en capsules
  formes(e) {
    const { T } = this, R = rng(e.seed), i = e.i, nx = -T.ty[i] * e.s, ny = T.tx[i] * e.s, tx = T.tx[i], ty = T.ty[i], P = (u, o) => [T.px[i] + tx * u + nx * o, T.py[i] + ty * u + ny * o], B = [], add = (u0, o0, u1, o1, r) => { const a = P(u0, o0), b = P(u1, o1); B.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], r, kind: e.type, on: true }); }, a = e.o1, b = e.o0;
    switch (e.type) {
      case 'conteneur': { const c = (a + Math.min(b, a + 6.4)) / 2, q = R.range(-0.45, 0.45), l = Math.min(1.9, (Math.min(b, a + 6.4) - a) / 2 - 0.6); e.cap = q; e.c = c; add(-Math.sin(q) * l, c - Math.cos(q) * l, Math.sin(q) * l, c + Math.cos(q) * l, 1.28); if (b - a > 7) add(-1, b - 0.6, 1.6, b - 0.8, 1.2); break; }
      case 'arbre': case 'sapin': { const q = R.range(-1.4, 1.4); e.dec = q; add(0, b + 0.4, q, a + 0.9, 0.5); add(q * 0.95, a + 1.5, q, a + 1.2, 1.15); break; }
      case 'enseigne': case 'aile': case 'tuyau': { const q = R.range(-1.2, 1.2), r = e.type === 'aile' ? 1.05 : 0.75; e.dec = q; add(0, b + 0.2, q, a + r, r); break; }
      default: { const m = Math.max(3, Math.round((b - a) / 1.15)); e.pierres = []; for (let k = 0; k < m; k++) { const r = R.range(0.75, 1.5), o = Math.max(a + r, lerp(b, a + r, k / (m - 1)) + R.range(-0.3, 0.3)), u = R.range(-1.7, 1.7); add(u, o, u, o, r * 0.92); const p = P(u, o); e.pierres.push([p[0], p[1], r, R() * 6.28]); } }
    }
    for (const q of B) { q.x = (q.ax + q.bx) / 2; q.y = (q.ay + q.by) / 2; q.R = Math.hypot(q.bx - q.ax, q.by - q.ay) / 2 + q.r; } return B;
  }
  // les autres pilotes passent désormais de l'autre côté
  devier(e, long) {
    const { T, r } = this, n = T.n, lib = e.o1 - 1.55, v = r.player?.ai.prof[e.i] || 30, La = clamp(v * 1.5, 26, 130), q1 = Math.ceil((La + long) / T.ds), s = e.s; for (let q = -q1; q <= q1; q++) { const j = (e.i + q + n) % n, d = Math.max(0, Math.abs(q) * T.ds - long), w = 1 - smooth(0, La, d), h = T.hw[j] - 1.5; if (d < 5) { if (s > 0) r.hi[j] = Math.min(r.hi[j], Math.max(-h + 0.4, lib)); else r.lo[j] = Math.max(r.lo[j], Math.min(h - 0.4, -lib)); } const L = r.line[j], g = s > 0 ? Math.min(L, lib - 0.7) : Math.max(L, -lib + 0.7), m = clamp(lerp(L, g, w), -h, h); r.line[j] = m; r.frein[j] = Math.min(r.frein[j], 1 - Math.min(0.22, 0.05 * Math.abs(g - L)) * w); }
  }
  declencher(e) {
    const r = this.r; e.etat = 1; e.t = e.genre === 'chute' ? 1.5 : e.genre === 'trou' ? 1.3 : 0.4; r.emit('alerte', { ev: e, x: e.x, y: e.y });
  }
  poser(e) {
    const { r, T } = this; e.etat = 2; e.t = 0; r.emit('evt', { ev: e, x: e.x, y: e.y });
    switch (e.genre) {
      case 'chute': { const B = (e.blocs = this.formes(e)); r.blocs.push(...B); this.devier(e, 5); for (const c of r.cars) if (!c.out && !c.dead && B.some((b) => dist(b, c.x, c.y) < b.r + c.r * 0.6)) { r.damage(c, c.hpMax * 0.16, null, 'rocher'); c.spin += (this.R() - 0.5) * 4; } break; }
      case 'trou': this.trous.push(e); this.devier(e, e.rx + 2); break;
      case 'grille': { const b = (e.b = { r: 0.5, kind: 'grille', on: true, ax: 0, ay: 0, bx: 0, by: 0, R: e.w + 1 }); r.blocs.push(b); this.coulisser(e, 0); const q1 = Math.ceil(30 / T.ds); for (let q = -q1; q <= 4; q++) { const j = (e.i + q + T.n) % T.n; r.frein[j] = Math.min(r.frein[j], 0.86); } break; }
      case 'huile': r.slicks.push({ x: e.x, y: e.y, r: 3, t: 1e9, by: null, own: 0, fuite: true }); break;
      case 'coulee': { if (!this.use) break; const m = Math.ceil(e.len / 2 / T.ds) + 3; const cases = new Map(), pas = Math.ceil(T.ds / 0.6); for (let q = -m; q <= m; q++) { const j = (e.i + q + T.n) % T.n, j2 = (j + 1) % T.n, h = T.hw[j] + 1.5; for (let g = 0; g < pas; g++) for (let f = g / pas, o = -h; o <= h; o += 0.6) { const x = (T.px[j] - T.ty[j] * o) * (1 - f) + (T.px[j2] - T.ty[j2] * o) * f, y = (T.py[j] + T.tx[j] * o) * (1 - f) + (T.py[j2] + T.tx[j2] * o) * f, k = this.ou(j, x, y), z = 1 - smooth(e.len / 2 - 9, e.len / 2 + 1, Math.abs(q + f) * T.ds + (vnoise(x * 0.2, y * 0.2, e.seed & 255) - 0.5) * 9); if (k >= 0 && z > 0) cases.set(k, Math.max(z, cases.get(k) || 0)); } r.frein[j] = Math.min(r.frein[j], 0.9); } e.reste = [...cases].flat(); break; }
    }
    if (e.type === 'ouvre' || e.type === 'ferme') this.porte.but = e.type === 'ouvre' ? 1 : 0;
  }
  // porte coulissante : elle passe d'un bord à l'autre, avec un temps d'arrêt
  cote(e, t) { const p = 7.4, u = ((((t + e.ph) % p) + p) % p) / p; return u < 0.36 ? -1 : u < 0.5 ? -Math.cos(((u - 0.36) / 0.14) * Math.PI) : u < 0.86 ? 1 : Math.cos(((u - 0.86) / 0.14) * Math.PI); }
  coulisser(e, dt) {
    const T = this.T, b = e.b, i = e.i, o0 = e.pos ?? 0; let c = this.cote(e, this.r.time) * (e.W - e.w);
    // cellule de sécurité : elle s'arrête plutôt que d'écraser quelqu'un contre le mur
    if (dt && Math.abs(c - o0) > 1e-5) { const s = Math.sign(c - o0); if (this.r.cars.some((q) => { if (q.out || Math.abs((q.x - T.px[i]) * T.tx[i] + (q.y - T.py[i]) * T.ty[i]) > q.len / 2 + 1.4) return false; const o = T.offsetAt(i, q.x, q.y) * s; return o > o0 * s + e.w - 1 && o < o0 * s + e.w + q.r + 1.6; })) { e.ph -= dt; c = o0; } }
    e.pos = c; e.vit = dt ? (c - o0) / dt : 0; const nx = -T.ty[i], ny = T.tx[i]; b.ax = T.px[i] + nx * (c - e.w + 0.5); b.ay = T.py[i] + ny * (c - e.w + 0.5); b.bx = T.px[i] + nx * (c + e.w - 0.5); b.by = T.py[i] + ny * (c + e.w - 0.5); b.x = T.px[i] + nx * c; b.y = T.py[i] + ny * c; b.vx = nx * e.vit; b.vy = ny * e.vit;
  }

  // --- train ---------------------------------------------------------------------------
  stepTrain(dt) {
    const q = this.train, v = this.voie, r = this.r; if (!q.v) { if ((q.t -= dt) <= 0) { q.v = 19 + this.R() * 4; q.g *= -1; q.s = -q.E; q.k++; q.lg = 9.4 * (q.n + 1); q.B = Array.from({ length: q.n + 1 }, () => { const b = { r: 1.5, kind: 'train', on: true, R: 4.8 }; r.blocs.push(b); return b; }); r.emit('train', {}); } if (!q.v) return; }
    q.s += q.v * dt; const dx = v.dx * q.g, dy = v.dy * q.g; q.B.forEach((b, k) => { const s = q.s - 4.6 - k * 9.4; b.x = v.x + dx * s; b.y = v.y + dy * s; b.ax = b.x - dx * 2.9; b.ay = b.y - dy * 2.9; b.bx = b.x + dx * 2.9; b.by = b.y + dy * 2.9; b.vx = dx * q.v; b.vy = dy * q.v; b.s = s; });
    if (q.s - q.lg > q.E) { r.blocs = r.blocs.filter((b) => b.kind !== 'train'); q.v = 0; q.B = null; q.t = 13 + this.R() * 16; }
  }
  // occupation d'un passage à niveau : [début, fin] en secondes à partir de maintenant, ou null
  passage(x) { const q = this.train; if (!q?.v) return null; const s = x.s * q.g; return s + 5 < q.s - q.lg ? null : [(s - 5 - q.s) / q.v, (s + 5 - q.s + q.lg) / q.v]; }
  ferme(x) { const p = this.passage(x); return !!p && p[0] < 4.6 && p[1] > 0; }
  // distance à laquelle un pilote doit s'arrêter devant un train, ou null
  halte(c) {
    if (!this.train?.v) return null; const T = this.T; for (const x of this.voie.X) { const d = ((((x.i - c.i) % T.n) + T.n) % T.n) * T.ds; if (d > 75 || d < 4.5) continue; const p = this.passage(x); if (!p) continue; const v = Math.max(9, c.vf), t = d / v; if (t + 11 / v > p[0] - 0.35 && t - 6 / v < p[1] + 0.25) return Math.max(0, d - 5.2 - c.len / 2); } return null;
  }

  // --- pièges à déclencher -----------------------------------------------------------------
  pieger(c) {
    const r = this.r, T = this.T, L = r.racers.filter((o) => o !== c && !o.dead && !o.finished); if (!L.length) return null; const dev = L.filter((o) => o.prog > c.prog).sort((a, b) => a.prog - b.prog)[0] || L.sort((a, b) => b.prog - a.prog)[0], v = Math.max(15, dev.vf); for (let k = 0; k < 4; k++) { const j = (dev.i + Math.round((v * (1.25 + k * 0.26)) / T.ds)) % T.n, m = T.hw[j] - 1.4, p = T.at(j * T.ds, clamp((r.line || T.line)[j] + (this.R() - 0.5) * 7, -m, m)); r.things.push(thing(k === 1 ? 'fut' : 'rocher', p.x, p.y, { fall: 1.05 + k * 0.12, z: 50, mort: r.time + 40, deg: 0.2 })); } r.emit('piege', { car: c, cible: dev }); return dev;
  }

  // --- bord de la table : on tombe par terre, et une main vous repose sur la route ---------------
  verser(c) { c.trou = 1.7; c.trouE = null; c.ctl.gas = c.ctl.steer = 0; c.vz = 0; this.r.emit('verse', { car: c, x: c.x, y: c.y }); if (!this.r.pure) this.r.damage(c, c.hpMax * 0.08, null, 'trou'); }
  relever(c, dt) {
    const T = this.T; c.trou -= dt; const f = Math.exp(-0.5 * dt); c.vx *= f; c.vy *= f; c.vf *= f; c.x += c.vx * dt; c.y += c.vy * dt; c.vz -= 26 * dt; c.z += c.vz * dt; c.a += c.w * dt; c.boosting = false; c.slip = 0; if (c.dead) { c.trou = Math.max(c.trou, 0.4); if (c.z < -40) c.z = -40; return; }
    if (c.trou <= 0) { const i = c.i, p = T.at(i * T.ds, 0); c.x = c.px = p.x; c.y = c.py = p.y; c.a = c.pa = p.a; c.vx = c.vy = c.w = c.spin = c.vf = c.vl = c.vz = 0; c.z = c.pz = 0; c.air = false; c.trou = 0; c.verse = (c.verse || 0) + 1; this.r.emit('reset', { car: c, x: p.x, y: p.y }); }
  }

  // --- chute dans un trou --------------------------------------------------------------------
  tomber(c, e) { c.trou = 1.35; c.trouE = e; c.ctl.gas = c.ctl.steer = 0; this.r.emit('tombe', { car: c, x: c.x, y: c.y }); if (!this.r.pure) this.r.damage(c, c.hpMax * 0.2, null, 'trou'); }
  sortir(c, dt) {
    if (!c.trouE) { this.relever(c, dt); return; } const e = c.trouE, T = this.T; c.trou -= dt; const f = Math.exp(-5 * dt); c.vx *= f; c.vy *= f; c.x += c.vx * dt + (e.x - c.x) * 2.2 * dt; c.y += c.vy * dt + (e.y - c.y) * 2.2 * dt; c.vf *= f; c.z = Math.max(-2.7, c.z - (1 + (1.35 - c.trou) * 9) * dt * 1.6); c.a += c.w * dt * 0.4; c.boosting = false; c.slip = 0; if (c.dead) { c.trou = 1; return; }
    if (c.trou <= 0) { const s = e.i * T.ds + e.rx + 7, p = T.at(s, -e.s * Math.min(3, T.hw[e.i] * 0.4)), was = c.i; c.x = c.px = p.x; c.y = c.py = p.y; c.a = c.pa = p.a; c.vx = c.vy = c.w = c.spin = c.vf = c.vl = 0; c.z = c.pz = 0; c.air = false; c.trou = 0; c.i = p.i; let d = p.i - was; if (d > T.n / 2) d -= T.n; if (d < -T.n / 2) d += T.n; this.r.advance(c, d, dt || 1e-3); this.r.emit('reset', { car: c, x: p.x, y: p.y }); }
  }

  // position de remise en piste : jamais dans un obstacle, ni sur la voie
  abri(i) { const r = this.r, T = this.T; if (!r.lo) return [i, 0]; if (this.voie) for (const x of this.voie.X) { const d = (((x.i - i) % T.n) + T.n) % T.n; if (d * T.ds < 11 || (T.n - d) * T.ds < 6) i = (x.i - Math.ceil(13 / T.ds) + T.n) % T.n; } return [i, r.lo[i] > -T.hw[i] + 1.6 || r.hi[i] < T.hw[i] - 1.6 ? (r.lo[i] + r.hi[i]) / 2 : 0]; }

  step(dt) {
    const r = this.r, T = this.T, P = r.player || r.order[0]; this.t = r.time;
    // avancement de la course, qui commande l'heure et le calendrier
    { let q = r.time / this.span; if (this.fin) { let m = 0; for (const c of r.racers) m = Math.max(m, c.prog); q = clamp01(Math.max(Math.min(q, m / (r.laps * T.len) + 0.12), m / (r.laps * T.len))); } this.f = Math.max(this.f, q); }
    if (this.h0 !== null) { const [a, b] = JOUR[this.o.heure]; if (this.o.depart !== undefined) this.heure = (this.o.depart + 24 * this.f) % 24; else this.heure = (a + (b - a) * (this.o.heure === 'cycle' ? this.f : Math.min(1, this.f))) % 24; }
    if (!dt) return; this.stepCiel(dt); if (this.vx || this.vy) this.souffler(dt); if (this.use) { this.entretien(dt); for (const c of r.cars) this.passer(c, dt); } for (const c of r.cars) this.toucher(c);
    if (this.evts.length) this.stepEvts(dt, P); if (this.train) this.stepTrain(dt);
    if (this.porte) { const p = this.porte; p.k += clamp(p.but - p.k, -dt / 1.6, dt / 1.6); for (const g of p.L) g.b.on = p.k < 0.75; }
    if (T.vide) for (const c of r.cars) if (!c.out && !(c.trou > 0) && !c.air && c.z < 0.3 && T.vide(c.x, c.y) > 0.35) this.verser(c);
    for (const e of this.trous) for (const c of r.cars) { if (c.out || c.pit || c.trou > 0 || c.z > 0.3 || c.air) continue; const dx = c.x - e.x, dy = c.y - e.y, ca = Math.cos(e.a), sa = Math.sin(e.a), u = (dx * ca + dy * sa) / e.rx, v = (-dx * sa + dy * ca) / e.ry; if (u * u + v * v < 0.62) this.tomber(c, e); }
    if (r.things.length) for (let i = r.things.length - 1; i >= 0; i--) if (r.things[i].mort < r.time) r.things.splice(i, 1);
  }
  stepEvts(dt, P) {
    const T = this.T, r = this.r; for (const e of this.evts) {
      if (e.etat === 1) { if ((e.t -= dt) <= 0) this.poser(e); continue; }
      if (e.etat === 2) { if (e.reste && e.t < 6) { e.t += dt; const { cou: C } = this, L = e.reste; for (let q = 0; q < L.length; q += 2) if (C[L[q]] < L[q + 1]) C[L[q]] = Math.min(L[q + 1], C[L[q]] + dt / 4.5); } if (e.b) this.coulisser(e, dt); continue; }
      if (this.f < e.f || r.time < 6) break; if (e.libre) { this.declencher(e); break; }
      // on attend que le joueur arrive en vue : il doit pouvoir voir la chose arriver, et l'éviter
      const d = ((((e.i - P.i) % T.n) + T.n) % T.n) * T.ds, v = Math.max(14, P.vf), vu = d > Math.max(58, v * 2.5) && d < Math.max(120, v * 4.6), tard = this.f > e.f + (this.fin ? 0.16 : 0.12) && d > 40; if ((vu || tard) && !r.cars.some((c) => !c.out && !c.dead && Math.hypot(c.x - e.x, c.y - e.y) < 9)) this.declencher(e); break;
    }
  }
  // porte coulissante devant un pilote : de quel côté passer à son arrivée
  parOu(c) { for (const e of this.evts) if (e.b) { const T = this.T, d = ((((e.i - c.i) % T.n) + T.n) % T.n) * T.ds; if (d > 62 || d < 2) continue; const k = this.cote(e, this.r.time + d / Math.max(8, c.vf)); return -Math.sign(k || 1) * (e.W - e.w - 0.6); } return null; }
  impact(x, y) { const r = this.r; for (const c of r.cars) if (!c.out && !c.dead && c.z < 1 && Math.hypot(c.x - x, c.y - y) < 2.6) r.damage(c, c.hpMax * 0.12, null, 'rocher'); }
}

// distance d'un point à l'axe d'une capsule ; range aussi la normale dans N
const N = { x: 0, y: 0 };
export function dist(b, x, y) { const dx = b.bx - b.ax, dy = b.by - b.ay, l = dx * dx + dy * dy, t = l ? clamp01(((x - b.ax) * dx + (y - b.ay) * dy) / l) : 0, ex = x - b.ax - dx * t, ey = y - b.ay - dy * t, d = Math.hypot(ex, ey); N.x = d > 1e-5 ? ex / d : 1; N.y = d > 1e-5 ? ey / d : 0; return d; }
// Chocs contre ce qui est tombé, contre les portes et contre le train.
export function heurter(r, c) {
  if (c.z > 1.6 || c.trou > 0) return; const ca = Math.cos(c.a), sa = Math.sin(c.a); for (const b of r.blocs) {
    if (!b.on) continue; if (b.kind === 'train') { percuter(r, c, b); continue; } if (b.R && Math.abs(b.x - c.x) + Math.abs(b.y - c.y) > (b.R + c.len) * 1.5) continue; let hit = 0, hx = 0, hy = 0; for (const o of [-1, 0, 1]) {
      const ox = ca * c.off * o, oy = sa * c.off * o, x = c.x + ox, y = c.y + oy, d = dist(b, x, y), pen = b.r + c.r - d; if (pen <= 0) continue; const nx = N.x, ny = N.y; c.x += nx * pen; c.y += ny * pen; const vn = (c.vx - (b.vx || 0)) * nx + (c.vy - (b.vy || 0)) * ny; if (vn >= 0) continue; const e = c.dead ? 0.1 : 0.3; c.vx -= nx * vn * (1 + e); c.vy -= ny * vn * (1 + e); c.spin += clamp((ox * ny - oy * nx) * -vn * 0.055, -2.6, 2.6); if (-vn > hit) { hit = -vn; hx = x - nx * c.r; hy = y - ny * c.r; }
    }
    if (hit > 1.5) { r.emit('scrape', { x: hx, y: hy, v: hit, car: c }); if (hit > 9 && c.hitCd <= 0 && !c.dead) { c.hitCd = 0.25; r.damage(c, (hit - 9) * 0.6, null, 'mur'); r.emit('crash', { x: hx, y: hy, v: hit, car: c }); } }
  }
}
// Le train ne freine pas : il chasse la voiture sur le côté, et la tôle s'en souvient.
function percuter(r, c, b) {
  const dx = c.x - b.x, dy = c.y - b.y; if (dx * dx + dy * dy > 64) return; const v = Math.hypot(b.vx, b.vy) || 1, ux = b.vx / v, uy = b.vy / v, u = dx * ux + dy * uy, w = -dx * uy + dy * ux, q = c.a - Math.atan2(uy, ux), eu = Math.abs(Math.cos(q)) * c.off + c.r, ew = Math.abs(Math.sin(q)) * c.off + c.r, pen = 1.5 + ew - Math.abs(w); if (pen <= 0 || Math.abs(u) > 4.7 + eu) return;
  const s = w < 0 ? -1 : 1, nx = -uy * s, ny = ux * s, p = Math.min(pen, 0.22); c.x += nx * p; c.y += ny * p; const vn = c.vx * nx + c.vy * ny, front = u > 3.4; if (vn < 13) { const g = (front ? 13 : Math.min(13, pen * 9)) - vn; if (g > 0) { c.vx += nx * g; c.vy += ny * g; } }
  if (c.trn > r.time) return; c.trn = r.time + 1.4; c.trains = (c.trains || 0) + 1; const f = front ? 1 : 0.4; c.vx += ux * v * 0.45 * f; c.vy += uy * v * 0.45 * f; c.spin = clamp(c.spin + s * (front ? 4 : 1.4), -5, 5); r.damage(c, c.hpMax * 0.34 * f, null, 'train'); r.emit('crash', { x: c.x - nx * c.r, y: c.y - ny * c.r, v: front ? 24 : 12, car: c, train: true });
}
