// L'entraîneur et le tour idéal : tous deux partent du relevé du tour. Ne dépend pas du navigateur.
import { clamp, wrapAngle } from './util.js';
import { PAS, duree, comparer, coder, decoder, memeCircuit } from './telemetrie.js';

// --- tour idéal : tes meilleurs passages, mis bout à bout ------------------------
const COLS = ['t', 'v', 'o', 'g', 'b', 'n'];
const copie = (x) => Object.fromEntries([...COLS.map((k) => [k, x[k].slice()]), ['arret', x.arret], ['len', x.len], ['time', x.time]]);
// `idl` : le tour idéal connu (ou null), `x` : le tour qu'on vient de boucler, `Q` : les tronçons. Rend le nouveau et ce qui a changé.
export function assembler(idl, x, Q) {
  if (!idl || idl.t.length !== x.t.length) return { x: copie(x), pris: Q.map((_, i) => i), gain: 0 }; const N = x.t.length - 1, pris = [], old = idl.time, src = Q.map((q, i) => { if (duree(x, q) < duree(idl, q) - 0.004) { pris.push(i); return x; } return idl; }); if (!pris.length) return { x: idl, pris, gain: 0 };
  const y = copie(idl); let t = 0; Q.forEach((q, i) => { const s = src[i], a = q.de, b = i < Q.length - 1 ? q.a : N, d = s.t[a]; for (let k = a; k <= b; k++) { y.t[k] = t + s.t[k] - (a ? d : 0); for (const c of ['v', 'o', 'g', 'b', 'n']) y[c][k] = s[c][k]; } t += duree(s, q); }); y.time = t; y.arret = src[0].arret;
  // là où deux tours se rejoignent, la trajectoire passe de l'un à l'autre en douceur
  const o = y.o.slice(); Q.forEach((q, i) => { if (!i || src[i] === src[i - 1]) return; const a = Math.max(0, q.de - 6), b = Math.min(N, q.de + 6), A = o[a], B = o[b]; for (let k = a; k <= b; k++) { const f = (k - a) / (b - a), u = f * f * (3 - 2 * f); y.o[k] = A + (B - A) * u; } }); return { x: y, pris, gain: old - t };
}
export const garder = (x) => coder(x), relire = (s, T) => { const x = typeof s === 'string' ? decoder(s) : null; return memeCircuit(x, T) ? x : null; };

// Fantôme tiré d'un relevé : même usage que Ghost. `k` l'étire pour lui faire viser un temps donné.
export class GhostTel {
  constructor(x, T, k = 1) { this.x = x; this.T = T; this.k = k; this.ok = x.t.length > 2; this.t0 = 0; this.end = x.time * k; const q = T.at(0, x.o[0]); this.o = { x: q.x, y: q.y, a: q.a, i: q.i, v: 0, on: false }; }
  at(t) {
    const { x, T, k, o } = this, u = t / k, n = x.t.length; let a = 0, b = n - 1; if (u >= x.t[b]) a = b; else while (b - a > 1) { const m = (a + b) >> 1; if (x.t[m] <= u) a = m; else b = m; } const e = a >= n - 1 ? x.time - x.t[a] : x.t[a + 1] - x.t[a], f = clamp((u - x.t[a]) / Math.max(1e-4, e), 0, 1), g = a >= n - 1 ? T.len : (a + 1) * PAS, s = a * PAS + (g - a * PAS) * f, oa = x.o[a], ob = x.o[Math.min(n - 1, a + 1)], q = T.at(s % T.len, oa + (ob - oa) * f);
    const p = T.at((s + 3) % T.len, x.o[Math.min(n - 1, a + 2)]); o.x = q.x; o.y = q.y; o.i = q.i; const w = Math.atan2(p.y - q.y, p.x - q.x); o.a = o.on ? o.a + wrapAngle(w - o.a) * 0.35 : w; o.v = x.v[a] / k; o.on = t >= -0.01 && t <= this.end; return o;
  }
  timeAt(p) { const { x, k, T } = this; if (p <= 0) return 0; if (p >= T.len) return null; const i = Math.min(x.t.length - 1, Math.floor(p / PAS)), f = p / PAS - i, b = i + 1 < x.t.length ? x.t[i + 1] : x.time; return (x.t[i] + (b - x.t[i]) * f) * k; }
}

// --- l'entraîneur --------------------------------------------------------------
const DIRE = {
  tard: (s) => `Freine un peu plus tôt, tu ressors trop lent.`, hors: () => 'Reste sur la piste, quitte à lever un peu.', gaz: (s, m) => `Remets les gaz ${m(s.moi.r - s.ref.r)} plus tôt.`, sortie: () => 'Laisse filer la voiture jusqu\'au bord en sortie.', boost: () => 'Ici, un coup de boost.', ligne: (s) => (Math.abs(s.moi.o) < Math.abs(s.ref.o) - 1 ? 'Va chercher la corde.' : 'Prends moins de corde, élargis l\'entrée.'),
  tot: (s, m) => (s.ref.f >= 0 && s.moi.f >= 0 ? `Freine ${m(s.ref.f - s.moi.f)} plus tard.` : 'Freine plus tard.'), lent: (s, m, v) => (s.ref.f < 0 ? 'Celui-là passe presque à fond : lève à peine.' : `Garde ${v(s.ref.vmin - s.moi.vmin)} kilomètres-heure de plus au milieu.`), peu: () => 'Tu perds un peu partout ici. Plus rond, sans à-coups.',
};
const ou = (s) => (s.num.length > 1 ? s.nom : s.d ? (s.sev === 1 ? 'Épingle' : s.d > 0 ? 'À droite' : 'À gauche') : s.nom);
// Écoute une voiture tour après tour. `step` rend une phrase quand il y a quelque chose à dire.
export class Coach {
  constructor(T, { kmh = 6, max = 4 } = {}) { this.T = T; this.kmh = kmh; this.max = max; this.L = []; this.i = 0; this.av = null; this.tour = 0; this.dit = -99; }
  // un tour vient de finir : on choisit les endroits où il y a le plus à gagner
  bilan(x, ref, Q) {
    this.tour++; this.i = 0; const m = (k) => `${Math.max(5, Math.round((Math.abs(k) * PAS * this.kmh) / 3.6 / 5) * 5)} mètres`, v = (d) => Math.max(2, Math.round(d * this.kmh)), R = comparer(this.T, x, ref, { kmh: this.kmh, coupes: Q }), pire = R.S.map((s, i) => ({ s, i, dt: s.dt })).filter((e) => e.dt > 0.08 && !e.s.depart && DIRE[e.s.code]).sort((a, b) => b.dt - a.dt).slice(0, this.max).sort((a, b) => a.i - b.i);
    const net = pire.filter((e) => e.s.code !== 'peu' || e.dt > 0.25), vieux = this.L; if (net.length) pire.splice(0, pire.length, ...net); this.L = pire.map(({ s, i, dt }) => ({ i, dt, s, avant: vieux.find((q) => q.i === i), t: duree(x, Q[i]), txt: DIRE[s.code](s, m, v), ou: ou(s), k: Math.max(0, (s.moi.f >= 0 ? Math.min(s.moi.f, s.ref.f >= 0 ? s.ref.f : 1e9) : s.moi.k)), a: Q[i].a })); this.x = x; this.Q = Q; this.total = R.total;
    if (!this.L.length) return R.total <= 0.05 ? 'Rien à redire. Refais le même.' : 'Propre partout. Il ne reste que des miettes.'; const g = this.L.reduce((q, e) => (e.dt > q.dt ? e : q)); const w = g.s.nom.toLowerCase(); return this.L.length > 1 ? `${['', '', 'Deux', 'Trois', 'Quatre'][this.L.length]} endroits à travailler. Le plus gros, ${w}.` : `Un seul endroit à travailler : ${w}.`;
  }
  // `tel` : le relevé en cours, `t` : l'heure de course. Parle trois secondes avant le freinage, et juge à la sortie.
  step(tel, t) {
    const k = tel.k - 1; if (this.juge && k >= this.juge.a) { const j = this.juge, d = tel.x.t[j.a] - (j.de ? tel.x.t[j.de] : 0) - j.t; this.juge = null; if (d < -0.07) return { txt: d < -0.25 ? 'Très bien, là c\'est gagné !' : 'Mieux !', q: 'bien', d }; if (d > 0.15) return { txt: 'Moins bien. On retentera.', q: 'mal', d }; }
    const e = this.L[this.i]; if (!e) return null; const v = Math.max(6, tel.c.vf), reste = (e.k - k) * PAS, loin = v * 3.1; if (reste > loin) return null; this.i++; const q = this.Q[e.i]; this.juge = { a: Math.min(e.a, tel.N - 1), de: q.de, t: e.t }; if (reste < v * 0.9) return null; this.dit = t; const enc = e.avant && e.avant.s.code === e.s.code && this.tour % 2 === 0; return { txt: `${e.ou}. ${enc ? 'Encore : ' + e.txt[0].toLowerCase() + e.txt.slice(1) : e.txt}`, q: 'conseil', i: e.i };
  }
}
