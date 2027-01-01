// Analyse du tour : relevé tous les quatre mètres, découpage en virages, comparaison et conseils.
// Ne dépend pas du navigateur. Les distances sont en mètres de jeu ; `m` les traduit en mètres affichés.
import { clamp, wrapAngle } from './util.js';
import { notesOf } from './copilote.js';
import { Race } from './sim.js';
import { Recorder } from './ghost.js';
import { corriger } from './portes.js';

export const PAS = 4;
const b64 = (u) => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode(...u.subarray(i, i + 0x8000)); return btoa(s); };
const un64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const vierge = (n) => ({ t: new Float32Array(n), v: new Float32Array(n), o: new Float32Array(n), g: new Float32Array(n), b: new Float32Array(n), n: new Uint8Array(n) });
export const points = (T) => Math.floor(T.len / PAS) + 1;

// --- relevé --------------------------------------------------------------------
// Suit une voiture ; à appeler après chaque pas. `tours` se remplit à chaque passage de la ligne.
export class Telem {
  constructor(r, c = r.player) { this.r = r; this.c = c; this.T = r.track; this.N = points(this.T); this.tours = []; this.p = c.prog; this.debut(Math.max(0, Math.floor((c.prog + 1e-6) / this.T.len)), 0, true); }
  debut(lap, t0, arret) { this.lap = lap; this.t0 = t0; this.k = 0; this.x = { ...vierge(this.N), arret, len: this.T.len, time: 0 }; }
  step(dt) {
    const { r, c, T } = this, p0 = this.p, p1 = c.prog; if (this.fini || r.countdown > 0) { this.p = p1; return null; } if (p1 <= p0) return null; let clos = null;
    const o = T.offsetAt(c.i, c.x, c.y), at = (s) => r.time - dt * clamp((p1 - s) / Math.max(1e-6, p1 - p0), 0, 1);
    for (;;) {
      const x = this.x, s0 = this.lap * T.len; while (this.k < this.N && s0 + this.k * PAS <= p1) { const k = this.k++; x.t[k] = at(s0 + k * PAS) - this.t0; x.v[k] = Math.max(0, c.vf); x.o[k] = o; x.g[k] = c.boosting ? 1 : c.ctl.gas; x.b[k] = c.ctl.brake; x.n[k] = c.boosting ? 1 : 0; }
      if (p1 < s0 + T.len) break; const t = at(s0 + T.len); x.time = t - this.t0; x.n0 = this.lap; this.tours.push(x); clos = x; this.debut(this.lap + 1, t, false); if (c.finished) { this.fini = true; break; }
    }
    this.p = p1; return clos;
  }
}

export function coder(x) {
  const n = x.t.length, u = new Uint8Array(n * 5); let ms = 0; for (let i = 0; i < n; i++) { const d = clamp(Math.round(x.t[i] * 1000) - ms, 0, 65535), k = i * 5; ms += d; u[k] = d & 255; u[k + 1] = d >> 8; u[k + 2] = clamp(Math.round(x.v[i] / 0.4), 0, 255); u[k + 3] = clamp(Math.round(x.o[i] / 0.25), -127, 127) & 255; u[k + 4] = Math.round(clamp(x.g[i], 0, 1) * 7) | (Math.round(clamp(x.b[i], 0, 1) * 7) << 3) | (x.n[i] ? 64 : 0); }
  return `T1;${x.len.toFixed(2)};${x.time.toFixed(4)};${x.arret ? 1 : 0};${b64(u)}`;
}
export function decoder(s) {
  try {
    const [v, len, time, arret, d] = String(s).split(';'); if (v !== 'T1' || !(+len > 0) || !(+time > 0)) return null; const u = un64(d), n = u.length / 5; if (n % 1 || n !== Math.floor(+len / PAS) + 1) return null; const x = { ...vierge(n), arret: arret === '1', len: +len, time: +time }; let ms = 0;
    for (let i = 0; i < n; i++) { const k = i * 5; ms += u[k] | (u[k + 1] << 8); x.t[i] = ms / 1000; x.v[i] = u[k + 2] * 0.4; x.o[i] = (u[k + 3] > 127 ? u[k + 3] - 256 : u[k + 3]) * 0.25; x.g[i] = (u[k + 4] & 7) / 7; x.b[i] = ((u[k + 4] >> 3) & 7) / 7; x.n[i] = u[k + 4] & 64 ? 1 : 0; } return x;
  } catch { return null; }
}
export const memeCircuit = (x, T) => !!x && Math.abs(x.len - T.len) < 0.6 && x.t.length === points(T);

// Un ancien fantôme ne contient que des positions : vitesse et trajectoire s'en déduisent, pas les pédales.
export function deFantome(g, T, time) {
  if (!g?.ok) return null; const n = points(T), x = { ...vierge(n), len: T.len, time, arret: false, muet: true }, at = (s) => g.timeAt(s) ?? time; let t = 0;
  for (let k = 0; k < n; k++) { const s = k * PAS; t = x.t[k] = Math.max(t, clamp(at(s), 0, time)); // vitesse sur la trajectoire vraiment suivie, lissée sur trois relevés
    const v = at(s), w = (d) => g.at(clamp(v + d, g.t0, g.end - 0.01)).v; x.v[k] = clamp((w(-0.2) + 2 * w(0) + w(0.2)) / 4, 0, 110); const q = g.at(v); x.o[k] = T.offsetAt(q.i, q.x, q.y); } x.arret = x.v[1] < Math.max(...x.v) * 0.3; return x;
}

// Le moniteur : un pilote artificiel sans adversaire, dans la même voiture. Avance par petits bouts pour ne rien figer.
export class Moniteur {
  // sur la terre et la neige, attaquer plus fort n'est pas aller plus vite : il essaie plusieurs rythmes et garde le meilleur
  constructor(T, moi, essais = T.rs && T.rs[0] > 7 ? [1, 0.92, 0.84, 0.76] : [1, 0.93], sansBoost = false, simu = false, portes = false) { this.T = T; this.sb = sansBoost; this.simu = simu; this.portes = portes; this.moi = moi; this.essais = essais.slice(); if (portes) this.essais = T.rs && T.rs[0] > 7 ? [0.95, 0.9, 0.85, 0.8, 0.76] : [1, 0.97, 0.94, 0.9, 0.86]; this.suivant(); }
  suivant() { const av = this.r; this.r = new Race(this.T, [{ ...this.moi, slot: 0, isPlayer: true, skill: this.essais.shift(), aggr: 0.5 }], { mode: 'chrono', laps: 2, seed: 1, rubber: 0, countdown: 0, sansBoost: this.sb, simu: this.simu, portes: this.portes }); this.r.player.auto = true; if (av?.portes) this.r.line = this.LP = corriger(av, this.LP || av.line); this.m = new Telem(this.r); this.rec = new Recorder(this.r.player); }
  avance(n = 1e9) {
    for (let i = 0; i < n && !this.fini; i++) { const { r, m, rec } = this; r.step(1 / 120); m.step(1 / 120); rec.step(r.time, 1 / 120); r.events.length = 0; if (!(r.player.finished && rec.done) && r.time < 1500 && !(this.top && r.time > this.top.r.time + 3)) continue; const note = (q) => q.m.tours[1].time + (this.portes ? q.m.tours[0].time : 0); if (m.tours.length === 2 && !(this.top && note(this.top) <= note(this))) this.top = { r, m, rec }; if (this.essais.length) this.suivant(); else { this.fini = true; Object.assign(this, this.top); } } return !!this.fini;
  }
  get ok() { return !!this.fini && !!this.top; }
  tour(arret = false) { return this.m.tours[arret ? 0 : 1]; }
  // fantôme du tour voulu, à relire avec Ghost
  fantome(arret = false) { const [a, b] = this.r.player.laps; return arret ? this.rec.lap(0, a) : this.rec.lap(a, a + b); }
}

// --- découpage -------------------------------------------------------------------
const mini = (v, a, b) => { let k = a; for (let i = a; i <= b; i++) if (v[i] < v[k]) k = i; return k; }, maxi = (v, a, b) => { let k = a; for (let i = a; i <= b; i++) if (v[i] > v[k]) k = i; return k; };
// Un tronçon par virage : il commence là où la référence est au plus vite avant le freinage, et finit au suivant.
export function decouper(T, ref) {
  const N = ref.t.length - 1, at = (s) => clamp(Math.round(s / PAS), 0, N), L = []; notesOf(T).filter((n) => !n.saut && !n.mot).forEach((n, i) => { const a = at(n.s - 6), b = at(n.e + 6); if (b <= a) return; const k = mini(ref.v, a, b); L.push({ num: [i + 1], n: [n], k, s: n.s, e: n.e, v: ref.v[k] }); });
  // les courbes prises à fond ne comptent pas, celles qui s'enchaînent sans reprendre de vitesse vont ensemble
  const vus = []; for (let i = 0; i < L.length; i++) { const q = L[i], a = i ? L[i - 1].k : 0, b = i < L.length - 1 ? L[i + 1].k : N, p = Math.min(ref.v[maxi(ref.v, Math.max(0, Math.min(a, q.k - 30)), q.k)], ref.v[maxi(ref.v, q.k, Math.min(N, Math.max(b, q.k + 30)))]); if (q.v < p * 0.95) vus.push(q); }
  vus.forEach((q, i) => { q.num = [i + 1]; }); const G = []; for (const q of vus) { const p = G[G.length - 1]; if (p && q.s - p.e < 60 && ref.v[maxi(ref.v, p.kf, q.k)] < Math.max(q.v, p.vf) * 1.07) { p.num.push(...q.num); p.n.push(...q.n); p.e = q.e; p.kf = q.k; p.vf = q.v; if (q.v < p.v) { p.v = q.v; p.k = q.k; } } else G.push({ ...q, kf: q.k, vf: q.v }); }
  if (!G.length) return [{ nom: 'Le tour', num: [], de: 0, a: N, k: mini(ref.v, 0, N), d: 0, sev: 5, e: T.len }];
  return G.map((q, i) => { const n = q.n[0]; return { nom: q.num.length > 1 ? `Virages ${q.num[0]} à ${q.num[q.num.length - 1]}`.replace(/^Virages (\d+) à (\d+)$/, (t, a, b) => (+b === +a + 1 ? `Virages ${a} et ${b}` : t)) : `Virage ${q.num[0]}`, num: q.num, de: i ? maxi(ref.v, G[i - 1].kf, q.k) : 0, a: i < G.length - 1 ? maxi(ref.v, q.kf, G[i + 1].k) : N, k: q.k, d: n.d, sev: Math.min(...q.n.map((z) => z.sev)), s: q.s, e: q.e }; });
}
const DUR = ['', 'épingle', 'serré', 'moyen', 'rapide', 'très rapide'];
export const genre = (q) => (q.num.length > 1 ? 'enchaînement' : q.d ? (q.sev === 1 ? `épingle à ${q.d > 0 ? 'droite' : 'gauche'}` : `${q.d > 0 ? 'droite' : 'gauche'} ${DUR[q.sev]}`) : '');
// temps passé dans un tronçon
export const duree = (x, q) => (q.a >= x.t.length - 1 ? x.time : x.t[q.a]) - (q.de ? x.t[q.de] : 0);

// ce qu'on retient d'un passage : freinage, vitesse au plus lent, remise des gaz, sortie, écart de corde
function passage(T, x, q) {
  const { v } = x, k = mini(v, Math.max(q.de, q.k - 12), Math.min(q.a, q.k + 12)), h = maxi(v, q.de, k), chute = v[h] - v[k]; let f = k, r = k; if (chute > 1.5) { while (f > h && v[f] < v[h] - chute * 0.06) f--; } else f = -1; while (r < q.a && v[r] < v[k] + Math.max(0.8, v[k] * 0.035)) r++;
  let hors = 0; for (let i = q.de; i <= q.a; i++) if (Math.abs(x.o[i]) > T.hw[Math.min(T.n - 1, Math.round((i * PAS) / T.ds))] + 0.7) hors++; let nit = 0; for (let i = q.de; i <= q.a; i++) nit += x.n[i];
  return { k, f, r, vmin: v[k], pointe: v[h], sortie: v[Math.min(q.a, Math.round(((q.e ?? k * PAS) + 14) / PAS))], o: x.o[q.k], hors: hors * PAS, nit: nit * PAS };
}

const vit = (u, kmh) => Math.round(u * kmh), sg = (n) => `${n} m`;
// une phrase, la plus utile, pour gagner du temps ici
function conseil(q, A, B, dt, { kmh, m, muet }) {
  const dv = vit(A.vmin, kmh) - vit(B.vmin, kmh), ds = vit(A.sortie, kmh) - vit(B.sortie, kmh), df = A.f >= 0 && B.f >= 0 ? Math.round((A.f - B.f) * PAS * m) : 0, dr = Math.round((A.r - B.r) * PAS * m), va = vit(A.vmin, kmh), vb = vit(B.vmin, kmh);
  if (q.depart) return ['depart', 'Départ arrêté contre tour lancé : cet écart est normal.'];
  if (Math.abs(dt) < 0.035) return ['=', 'Pareil que la référence.'];
  if (dt < 0) return df > 6 && dv >= -2 ? ['+', `Gagné au freinage, ${sg(df)} plus tard.`] : dv > 2 ? ['+', `Gagné au milieu : ${va} km/h au lieu de ${vb}.`] : ds > 2 ? ['+', `Gagné en sortie, ${ds} km/h de plus.`] : ['+', 'Gagné un peu partout. Garde ça.'];
  if (A.hors > 6 && A.hors > B.hors + 4) return ['hors', 'Tu mords dehors et le sol te freine. Reste sur la piste, même un peu moins vite.'];
  if (A.f < 0 && B.f >= 0 && dv < -3) return ['lent', `Tu arrives déjà lent : garde les gaz jusqu'au freinage.`];
  if (df > 7 && (dv < -2 || ds < -2)) return ['tard', `Tu freines ${sg(df)} trop tard et tu ressors moins vite. Freine un peu plus tôt.`];
  if (df < -7) return dv < -4 ? ['tot', `Freine ${sg(-df)} plus tard, et garde ${-dv} km/h de plus au milieu.`] : ['tot', `Tu freines ${sg(-df)} trop tôt. Le reste est bon : retarde, simplement.`];
  if (dv < -3) return ['lent', `Tu passes à ${va} km/h au lieu de ${vb}. ${q.sev > 3 || B.f < 0 || B.pointe < B.vmin * 1.25 ? 'Lève moins le pied.' : 'Relâche le frein plus tôt.'}`];
  if (dr > 7) return ['gaz', `Remets les gaz ${sg(dr)} plus tôt en sortie.`];
  if (ds < -3) return ['sortie', `Tu ressors ${-ds} km/h moins vite. Laisse la voiture aller jusqu'au bord.`];
  if (!muet && B.nit > 30 && A.nit < B.nit * 0.4) return ['boost', 'La référence met un coup de boost ici.'];
  if (Math.abs(A.o - B.o) > 2.2) return ['ligne', `Ta trajectoire passe à ${sg(Math.max(1, Math.round(Math.abs(A.o - B.o) * m)))} de la sienne au plus serré.`];
  return ['peu', 'Un peu perdu partout, rien de précis à corriger.'];
}

// Compare un tour à une référence. d[k] : retard cumulé, positif quand on perd.
export function comparer(T, moi, ref, { kmh = 6, coupes = null } = {}) {
  const N = ref.t.length, d = new Float32Array(N), Q = coupes || decouper(T, ref), m = kmh / 3.6; for (let i = 0; i < N; i++) d[i] = moi.t[i] - ref.t[i]; if (!moi.arret && !ref.arret) d[0] = 0;
  const S = Q.map((q, i) => { const A = passage(T, moi, q), B = passage(T, ref, q), dt = duree(moi, q) - duree(ref, q), depart = !i && moi.arret !== ref.arret, c = conseil({ ...q, depart }, A, B, dt, { kmh, m, muet: moi.muet || ref.muet }); return { ...q, moi: A, ref: B, dt, depart, code: c[0], conseil: c[1] }; });
  return { d, S, total: moi.time - ref.time };
}
// Le meilleur de chaque virage, mis bout à bout.
export function ideal(tours, Q) { if (!tours.length) return null; const L = Q.map((q) => { let b = 1e9, n = 0; tours.forEach((x, i) => { const t = duree(x, q); if (t < b) { b = t; n = i; } }); return { t: b, n }; }); return { time: L.reduce((s, e) => s + e.t, 0), L }; }

// Deux points de passage qui partagent le tour en trois durées égales pour cette voiture.
export function tiers(T, prof) { let t = 0; const c = new Float32Array(T.n); for (let i = 0; i < T.n; i++) { t += T.ds / Math.max(5, prof[i]); c[i] = t; } return [1, 2].map((k) => { let i = 0; while (c[i] < (t * k) / 3) i++; return Math.round((i * T.ds) / PAS) * PAS; }); }
export const tempsA = (x, s) => x.t[clamp(Math.round(s / PAS), 0, x.t.length - 1)];

// --- travailler un virage ----------------------------------------------------------
// Le même passage, en boucle : élan, freinage, sortie, et on recommence. Seul l'entre-deux est chronométré.
export function zone(T, q, ref) {
  const N = ref.t.length - 1, B = passage(T, ref, q), f = B.f >= 0 ? B.f : q.k, a = clamp(Math.min(f, Math.round(q.s / PAS)) - 12, q.de, q.k - 1), b = clamp(Math.round(((q.e ?? q.k * PAS) + 70) / PAS), q.k + 4, Math.min(q.a, N - 2)), va = (k) => ref.v[(((k % N) + N) % N)], v = Math.max(8, ref.arret && a < 20 ? va(N - 2) : va(a)), s0 = a * PAS - clamp(v * 1.7, 34, 130), k0 = Math.round(s0 / PAS);
  return { a, b: Math.max(b, a + 6), s0, v0: Math.max(8, va(k0)), o0: ref.o[((k0 % N) + N) % N], t: ref.t[Math.max(b, a + 6)] - ref.t[a] };
}
export class Boucle {
  constructor(r, q, ref, kmh) { this.r = r; this.T = r.track; this.q = q; this.ref = ref; this.kmh = kmh; this.z = zone(this.T, q, ref); this.L = []; this.c = r.player; this.poser(); }
  // remet la voiture en élan, à la vitesse et à la place de la référence
  poser() {
    const { r, T, c, z } = this, L = T.len, s = z.s0, g = T.at(((s % L) + L) % L, clamp(z.o0, -T.hw[0] + 1, T.hw[0] - 1)), v = Math.min(z.v0, c.st.vmax); Object.assign(c, { x: g.x, y: g.y, a: wrapAngle(g.a), px: g.x, py: g.y, pa: wrapAngle(g.a), vx: Math.cos(g.a) * v, vy: Math.sin(g.a) * v, vf: v, vl: 0, w: 0, spin: 0, z: 0, pz: 0, vz: 0, air: false, i: g.i, base: Math.floor(s / T.ds) * T.ds, prog: s, lap: 1, hk: 1e9, hp: c.hpMax, nitro: r.sansBoost ? 0 : 60, wrong: 0, flat: 0, oil: 0, dead: false }); Object.assign(c.ai, { wp: -1e9, wt: 0, stuck: 0, rev: 0 });
    if (T.el) c.el = T.elAt(g.i, g.x, g.y); r.countdown = 1.4; r.lastBeep = 99; this.p = s; this.k = z.a; this.x = { ...vierge(this.ref.t.length), arret: false }; for (const f of ['t', 'v', 'o', 'g', 'b', 'n']) this.x[f].set(this.ref[f]); this.t0 = null; this.fin = 0; this.der = null; c.lapStart = r.time - this.avant();
  }
  // instant de la référence au point d'élan : le fantôme part avec toi
  avant() { const { ref, z } = this, N = ref.t.length - 1; if (z.s0 >= 0) return ref.t[Math.round(z.s0 / PAS)]; return ref.t[N + Math.round(z.s0 / PAS)] - ref.time; }
  // retard en cours, une fois entré dans la zone
  get ecart() { return this.t0 === null ? null : this.der ? this.der.d : this.x.t[Math.max(this.z.a, this.k - 1)] - this.ref.t[Math.max(this.z.a, this.k - 1)]; }
  step(dt) {
    const { r, c, T, z, x } = this; if (r.countdown > 0) { c.lapStart = r.time - this.avant(); return null; } if (this.fin > 0) { if ((this.fin -= dt) <= 0) this.poser(); return null; }
    const p0 = this.p, p1 = (this.p = c.prog), at = (s) => r.time - dt * clamp((p1 - s) / Math.max(1e-6, p1 - p0), 0, 1); if (p1 < p0 - 40 || c.dead) { this.poser(); return { rate: true }; }
    while (this.k <= z.b && this.k * PAS <= p1) { const k = this.k++, t = at(k * PAS); if (this.t0 === null) this.t0 = t; x.t[k] = t - this.t0 + this.ref.t[z.a]; x.v[k] = Math.max(0, c.vf); x.o[k] = T.offsetAt(c.i, c.x, c.y); x.g[k] = c.boosting ? 1 : c.ctl.gas; x.b[k] = c.ctl.brake; x.n[k] = c.boosting ? 1 : 0; }
    if (this.k > z.b) { const t = x.t[z.b] - x.t[z.a], d = t - z.t, q = { ...this.q, de: z.a, a: z.b, depart: false }, A = passage(T, x, q), B = passage(T, this.ref, q), [code, dit] = conseil(q, A, B, d, { kmh: this.kmh, m: this.kmh / 3.6, muet: this.ref.muet }), old = this.top; this.der = { t, d, code, dit, n: this.L.length + 1, rec: !old || t < old.t }; if (this.der.rec) this.top = this.der; this.L.push(this.der); this.fin = 1.1; return this.der; }
    if (this.t0 !== null && r.time - this.t0 > z.t * 2.5 + 6) { this.poser(); return { rate: true }; } return null;
  }
}
