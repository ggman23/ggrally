// Le cumul : plusieurs circuits mis bout à bout. Un tour les traverse tous, l'un après l'autre, sans s'arrêter.
// Chaque circuit garde sa piste et son décor ; tous sont tournés et posés sur la ligne de départ du premier.
// Un peu avant cette ligne, sur le bout droit, on passe de l'un au suivant : ni saut, ni changement de cap.
// Quand un des deux n'a pas de bout droit, on change pile sur la ligne, seul endroit où ils se superposent toujours.
import { lerp } from './util.js';
import { buildTrack, axe } from './track.js';
import { buildBig, forme } from './bigtrack.js';
import { droit } from './raccord.js';
import { notesOf } from './copilote.js';
import { lapTime } from './ai.js';
import { placeById, partiesC } from './data/places.js';

const Q0 = 8, Q1 = 44; // où l'on change de circuit : entre 8 et 44 m avant la ligne, selon la place ; sinon sur la ligne

// `pas` est appelé avant chaque circuit (numéro, nombre, nom) ; il peut faire attendre
export async function monterCumul(id, pas = () => {}, rev = false) { const G = etapes(id, rev); for (;;) { const r = G.next(); if (r.done) return r.value; await pas(...r.value); } }
export function buildCumul(id, rev = false) { const G = etapes(id, rev); for (;;) { const r = G.next(); if (r.done) return r.value; } }

// `rev` : les mêmes circuits, dans le même ordre, chacun pris à l'envers
function* etapes(id, rev) {
  const D = partiesC(id).map(placeById), big = !!D[0].big, N = D.length, w = (k) => (k + N) % N;
  const A = D.map((d) => { if (big) { const S = forme(d, rev); return { S, px: S.X, py: S.Y, n: S.n, ds: S.ds, hw: d.hw }; } const a = axe(rev ? d.pts.slice().reverse() : d.pts, d); return { ...a, hw: a.hw[0] }; });
  // le bout droit commun à deux voisins ; largeur : la plus étroite de toutes
  const dr = A.map((a) => droit(a.px, a.py, a.n, a.ds)), Q = D.map((_, k) => { const q = Math.min(dr[k], dr[w(k + 1)]) - 3; return q < Q0 ? 0 : 2 * Math.round(Math.min(q, Q1) / 2); }), hw = Math.min(...A.map((a) => a.hw)), t0 = Math.atan2(A[0].py[1] - A[0].py[A[0].n - 1], A[0].px[1] - A[0].px[A[0].n - 1]), pose = { x: A[0].px[0], y: A[0].py[0], a: t0 }, subs = [];
  for (let k = 0; k < N; k++) { yield [k, N, D[k].name]; const o = { pose, reverse: rev, raccord: { hw, q: [Q[w(k - 1)], Q[k]] } }; subs.push(big ? buildBig(D[k], { ...o, S: A[k].S }) : buildTrack(D[k], o)); }
  return assembler(placeById(id), subs, Q, rev);
}

// la piste entière : les mêmes tableaux et les mêmes fonctions qu'un circuit ordinaire, chaque indice sachant à quel circuit il appartient
function assembler(def, subs, Q, rev) {
  const N = subs.length, big = !!subs[0].big, segs = [], m = (k) => Math.round(Q[k] / 2); let n = 0;
  const seg = (s, a, nb) => { if (nb) segs.push({ s, a, de: n, nb }); n += nb; }; // du point `a` du circuit `s`, `nb` points
  for (let k = 0; k < N; k++) { const av = k ? m(k - 1) : 0; seg(k, k ? subs[k].n - av : 0, subs[k].n + av - m(k)); } seg(0, subs[0].n - m(N - 1), m(N - 1));
  const segOf = new Uint8Array(n), loc = new Uint16Array(n); segs.forEach((g, z) => { const t = subs[g.s].n; for (let q = 0; q < g.nb; q++) { segOf[g.de + q] = z; loc[g.de + q] = (g.a + q) % t; } });
  const colle = (f, C = Float32Array) => { const o = new C(n); for (let i = 0; i < n; i++) o[i] = f(subs[segs[segOf[i]].s], loc[i]); return o; }, un = (k) => subs.some((t) => t[k]), tab = (k, C) => (un(k) ? colle((t, i) => (t[k] ? t[k][i] : 0), C) : undefined);
  const px = colle((t, i) => t.px[i]), py = colle((t, i) => t.py[i]), tx = colle((t, i) => t.tx[i]), ty = colle((t, i) => t.ty[i]), hw = colle((t, i) => t.hw[i]);
  const len = segs.reduce((s, g) => s + g.nb * subs[g.s].ds, 0), ds = len / n, W = (i) => ((i % n) + n) % n, port = big ? 13 : 26;
  const T = { def, cumul: { subs, segs, N, segOf, loc, Q }, n, ds, len, px, py, tx, ty, k: colle((t, i) => t.k[i]), hw, line: colle((t, i) => t.line[i]), lk: colle((t, i) => t.lk[i]), cuts: [], ramps: [], pickups: [], reverse: rev, seed: def.seed, big, rally: subs.every((t) => t.rally), pit: null, x0: Math.min(...subs.map((t) => t.x0)), y0: Math.min(...subs.map((t) => t.y0)), x1: Math.max(...subs.map((t) => t.x1)), y1: Math.max(...subs.map((t) => t.y1)) };
  if (big) T.rs = colle((t, i) => t.rs[i], Uint8Array); for (const [k, C] of [['el'], ['pente'], ['abri'], ['haut', Uint8Array]]) { const v = tab(k, C); if (v) T[k] = v; }
  // le circuit où l'on roule : il répond aux questions posées sans dire à quel endroit de la piste on se trouve
  let S = subs[0], cur = 0; T.vers = (i) => { const z = segOf[W(i)]; if (z !== cur) { cur = z; S = subs[segs[z].s]; } }; T.ou = (i) => segs[segOf[W(i)]]; const sub = (i) => subs[segs[segOf[i]].s];
  Object.defineProperties(T, { ouv: { get: () => S.ouv || null }, iceSpots: { get: () => S.iceSpots }, ramps: { get: () => S.ramps } });
  T.occupe = (i) => { i = W(i); return !!sub(i).occupe?.(loc[i]); };
  for (const f of ['wallAt', 'roadAt', 'dirtAt']) T[f] = (x, y) => S[f](x, y); T.wallNormal = (x, y, o) => S.wallNormal(x, y, o); T.iceAt = (x, y) => !!S.iceAt?.(x, y);
  if (un('vide')) T.vide = (x, y) => (S.vide ? S.vide(x, y) : -60);
  T.nearestIdx = (x, y) => { const g = segs[cur], j = S.nearestIdx(x, y), q = (j - g.a + S.n) % S.n; if (q < g.nb) return g.de + q; if (!g.s) for (const h of segs) if (!h.s) { const r = (j - h.a + S.n) % S.n; if (r < h.nb) return h.de + r; } return q - g.nb < S.n - q ? g.de + g.nb - 1 : g.de; };
  T.track = (i0, x, y) => { let b = 1e18, bi = i0; for (let o = -port; o <= port; o++) { const i = W(i0 + o), d = (x - px[i]) ** 2 + (y - py[i]) ** 2; if (d < b) { b = d; bi = i; } } if (b > (big ? 70 * 70 : 26 * 26)) { T.vers(i0); if (!S.ouv?.niveaux.length) bi = T.nearestIdx(x, y); } return bi; };
  T.offsetAt = (i, x, y) => (x - px[i]) * -ty[i] + (y - py[i]) * tx[i];
  T.at = (s, off = 0) => { let f = W(s / ds); const i = Math.floor(f) % n, j = (i + 1) % n; f -= Math.floor(f); const X = lerp(px[i], px[j], f), Y = lerp(py[i], py[j], f); let ux = lerp(tx[i], tx[j], f), uy = lerp(ty[i], ty[j], f); const l = Math.hypot(ux, uy); ux /= l; uy /= l; return { x: X - uy * off, y: Y + ux * off, a: Math.atan2(uy, ux), i }; };
  T.surfaceAt = (x, y, i) => { i ??= T.nearestIdx(x, y); return sub(i).surfaceAt(x, y, loc[i]); };
  if (un('denivele')) { T.denivele = true; T.envol = 24; Object.defineProperty(T, 'grav', { get: () => S.grav || 8 }); }
  if (un('elAt')) T.elAt = (i, x, y) => { const t = sub(i); return t.elAt ? t.elAt(loc[i], x, y) : 0; };
  if (big) T.hit = (i, x, y, r, o) => sub(i).hit(loc[i], x, y, r, o); else { T.murAt = (i, x, y) => { const t = sub(i); return t.murAt ? t.murAt(loc[i], x, y) : t.wallAt(x, y); }; T.murNormal = (i, x, y, o) => { const t = sub(i); return t.murNormal ? t.murNormal(loc[i], x, y, o) : t.wallNormal(x, y, o); }; }
  T.grid = (slot) => { const p = subs[0].grid(slot); p.i += n - subs[0].n; return p; };
  // les virages de tous les circuits, pour le copilote
  T.carnet = segs.flatMap((g) => { const t = subs[g.s], a = g.a * t.ds, L = g.nb * t.ds; return notesOf(t).map((q) => ({ ...q, s: (q.s - a + t.len) % t.len, e: 0, l: q.e - q.s })).filter((q) => q.s < L).map(({ l, ...q }) => ({ ...q, s: q.s + g.de * ds, e: q.s + g.de * ds + l })); }).sort((a, b) => a.s - b.s);
  return T;
}

// --- avant de partir : la longueur du tour et sa durée, à peu près, sans bâtir la piste
const axes = new Map(), axeDe = (d) => { let a = axes.get(d); if (!a) { if (d.big) { const S = forme(d); a = { n: S.n, ds: S.ds, px: S.X, py: S.Y, hw: new Float32Array(S.n).fill(d.hw) }; } else { const q = axe(d.pts, d); a = { n: q.n, ds: q.ds, px: q.px, py: q.py, hw: q.hw }; } a.lk = courbure(a); axes.set(d, a); } return a; };
// courbure de l'axe, prise sur une dizaine de mètres : la trajectoire réelle arrondit d'autant
function courbure({ px, py, n, ds }) { const m = Math.max(2, Math.round(9 / ds)), k = new Float32Array(n); for (let i = 0; i < n; i++) { const a = (i + n - m) % n, b = (i + m) % n, ux = px[i] - px[a], uy = py[i] - py[a], vx = px[b] - px[i], vy = py[b] - py[i]; k[i] = Math.atan2(ux * vy - uy * vx, ux * vx + uy * vy) / (m * ds); } return k; }
export function mesureCumul(L, st) { let km = 0, t = 0; for (const id of L) { const d = placeById(id), a = axeDe(d), T = { ...a, len: a.n * a.ds, rs: null }; km += T.len / 1000; t += lapTime(T, typeof st === 'function' ? st(id) : st, 0.9) * (d.terre || d.cat === 'rallye' || d.cat === 'raid' ? 1.45 : 1.18); } return { km, t }; }
