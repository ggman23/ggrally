// Les parties entre amis, chacun son tour : décathlon, « Cap ou pas cap », « Contre nous-mêmes ». Et la ligue, qui se souvient de tout.
// Rien ici ne touche à l'écran. Une partie en cours vit dans le profil : on peut s'arrêter et la reprendre.
import { rng, clamp } from './util.js';
import { DRIVERS } from './data/drivers.js';
import { EPREUVES, epreuveById, FORMATS_D, CORSER, MOTS } from './data/defis.js';
import { points, valeur, mieux, possible } from './epreuves.js';
import { racerById } from './data/race.js';
import { placeById } from './data/places.js';

const obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : null), txt = (s, d = 'Joueur') => String(s ?? '').trim().slice(0, 14) || d, col = (c) => (/^#[0-9a-f]{6}$/i.test(c) ? c : '#888888'), num = (v) => (Number.isFinite(v) ? v : null);
const gauss = (R) => (R() + R() + R() + R() - 2) / 1.15;
const joueurs = (L, min = 1) => (Array.isArray(L) && L.length >= min && L.length <= 8 ? L.map((j, i) => ({ nom: txt(j?.nom, `Joueur ${i + 1}`), col: col(j?.col) })) : null);
// le premier à passer change à chaque tour de table
export const ordre = (n, k) => Array.from({ length: n }, (_, i) => (i + k) % n);

// --- décathlon ---------------------------------------------------------------------------------
export const NIV_D = ['Du dimanche', 'Du club', 'Olympiques'], MOYENNE = [470, 680, 880];
export function newDeca({ fmt = 'dix', J, bots = 0, lvl = 1, auto = false, seed = 1 }) {
  const R = rng(seed), F = FORMATS_D[fmt], L = F[2] || R.shuffle(EPREUVES.map((e) => e.id)).slice(0, F[1]), D = R.shuffle(DRIVERS.slice()).slice(0, bots);
  return { v: 1, fmt, L, J: J.map((j) => ({ ...j })), k: 0, i: 0, auto: !!auto, lvl, S: L.map(() => J.map(() => undefined)), B: D.map((d) => { const f = gauss(R) * 90; return { did: d.id, nom: d.name, col: d.color || '#888888', S: L.map((id) => valeur(id, clamp(MOYENNE[lvl] + f + gauss(R) * 190, 40, 1250))) }; }) };
}
export const quiD = (d) => ordre(d.J.length, d.k)[d.i];
export const finiD = (d) => d.k >= d.L.length;
// note le passage du joueur en cours et avance ; rend ce qu'il vient de faire
export function passerD(d, v) { const q = quiD(d), k = d.k; d.S[k][q] = v; const fin = ++d.i >= d.J.length; if (fin) { d.i = 0; d.k++; } return { q, k, id: d.L[k], v, p: points(d.L[k], v), manche: fin, fin: finiD(d) }; }
// classement d'une épreuve : ceux qui ne sont pas passés n'y figurent pas
export function tableau(d, k) { const id = d.L[k], T = d.J.map((j, i) => ({ nom: j.nom, col: j.col, i, v: d.S[k][i] })).filter((e) => e.v !== undefined); if (k < d.k || T.length === d.J.length || d.J.length === 1) d.B.forEach((b) => T.push({ nom: b.nom, col: b.col, did: b.did, bot: true, v: b.S[k] })); return T.map((e) => ({ ...e, p: points(id, e.v) })).sort((a, b) => b.p - a.p || (a.v === null) - (b.v === null) || (mieux(id, a.v, b.v) ? -1 : 1)).map((e, i, T) => ({ ...e, pos: T.findIndex((q) => q.p === e.p && q.v === e.v) + 1 })); }
export function general(d) { const n = d.k, L = [...d.J.map((j, i) => ({ nom: j.nom, col: j.col, i, P: d.L.map((id, k) => (d.S[k][i] === undefined ? null : points(id, d.S[k][i]))) })), ...d.B.map((b) => ({ nom: b.nom, col: b.col, did: b.did, bot: true, P: d.L.map((id, k) => (k < n ? points(id, b.S[k]) : null)) }))].map((e) => ({ ...e, p: e.P.reduce((a, b) => a + (b || 0), 0) })).sort((a, b) => b.p - a.p); return L.map((e) => ({ ...e, pos: L.findIndex((q) => q.p === e.p) + 1 })); }
// records de la maison : par épreuve et au total, avec le nom de celui qui l'a fait
export function noterRecordsD(R, d, passe) { const r = {}; if (passe && passe.v !== null) { const e = (R.ep ||= {})[passe.id], nom = d.J[passe.q].nom; if (!e || mieux(passe.id, passe.v, e.v)) { R.ep[passe.id] = { v: passe.v, nom }; r.ep = e || true; } } if (finiD(d) && d.fmt !== 'hasard') { const g = general(d).find((e) => !e.bot), o = (R.tot ||= {})[d.fmt]; if (g && (!o || g.p > o.p)) { R.tot[d.fmt] = { p: g.p, nom: g.nom }; r.tot = o || true; } } return r; }
export function cleanDeca(o) {
  o = obj(o); if (!o || !FORMATS_D[o.fmt] || !Array.isArray(o.L) || !o.L.length || o.L.length > 12 || o.L.some((id) => !epreuveById(id))) return null; const J = joueurs(o.J); if (!J || !Array.isArray(o.S)) return null; const n = o.L.length, k = clamp(o.k | 0, 0, n), i = clamp(o.i | 0, 0, J.length - 1); if (k >= n) return null;
  const S = o.L.map((_, q) => J.map((_, m) => { const v = o.S[q]?.[m]; return v === null ? null : num(v) ?? undefined; })), O = ordre(J.length, k); for (let q = 0; q < k; q++) for (let m = 0; m < J.length; m++) if (S[q][m] === undefined) S[q][m] = null; for (let m = 0; m < i; m++) if (S[k][O[m]] === undefined) S[k][O[m]] = null;
  return { v: 1, fmt: o.fmt, L: o.L.slice(), J, k, i, auto: !!o.auto, lvl: [0, 1, 2].includes(o.lvl) ? o.lvl : 1, S, B: (Array.isArray(o.B) ? o.B : []).slice(0, 7).filter((b) => obj(b) && Array.isArray(b.S)).map((b) => ({ did: String(b.did || ''), nom: txt(b.nom), col: col(b.col), S: o.L.map((id, q) => num(b.S[q]) ?? epreuveById(id).zero) })) };
}
export function cleanRecD(o) { o = obj(o) || {}; const r = { ep: {}, tot: {} }; for (const e of EPREUVES) { const q = obj(obj(o.ep)?.[e.id]); if (q && num(q.v) !== null) r.ep[e.id] = { v: q.v, nom: txt(q.nom) }; } for (const f of Object.keys(FORMATS_D)) { const q = obj(obj(o.tot)?.[f]); if (q && num(q.p) !== null) r.tot[f] = { p: q.p, nom: txt(q.nom) }; } return r; }

// --- cap ou pas cap -----------------------------------------------------------------------------
// le meneur choisit un défi et le réussit ; les autres font au moins aussi bien, ou prennent une lettre
export const CHOIX = 3, RATE = 60;
export function newCap({ mot = 'CASSE', J, auto = false, seed = 1 }) { const c = { v: 1, mot, seed, auto: !!auto, n: 0, J: J.map((j) => ({ ...j, l: 0 })), m: 0, P: null, defi: null, barre: null, F: [], T: null, H: [] }; proposer(c); return c; }
export const debout = (c) => c.J.map((j, i) => i).filter((i) => c.J[i].l < c.mot.length);
export function proposer(c) { const R = rng(c.seed + c.n * 7919), L = [], K = Object.keys(CORSER); for (let g = 0; L.length < CHOIX && g < 200; g++) { const id = R.pick(EPREUVES).id, corse = R.chance(0.5) ? 'rien' : R.pick(K); if (!possible(id, corse) || L.some((q) => q.id === id) || c.H.slice(-2).some((h) => h.id === id)) continue; L.push({ id, corse }); } c.P = L; c.defi = null; c.barre = null; c.F = []; c.T = null; }
export function choisir(c, id, corse = 'rien') { if (c.defi || !epreuveById(id)) return false; c.defi = { id, corse: possible(id, corse) ? corse : 'rien' }; return true; }
// à qui de jouer : le meneur d'abord, puis les autres, dans l'ordre de la table
export function quiC(c) { if (c.barre === null) return c.m; const n = c.J.length; for (let k = 1; k < n; k++) { const i = (c.m + k) % n; if (c.J[i].l < c.mot.length && !c.F.some((f) => f.i === i)) return i; } return null; }
export function jouerC(c, v) {
  const i = quiC(c), id = c.defi.id, p = points(id, v), r = { i, id, corse: c.defi.corse, v, meneur: c.barre === null, ok: false, lettre: null, suite: null };
  if (r.meneur) { r.ok = v !== null && (p >= RATE || c.defi.corse !== 'rien'); if (r.ok) c.barre = v; else { c.H.push({ id, m: i, v: null }); tourner(c); r.suite = 'passe'; return r; } } else { r.ok = v !== null && !mieux(id, c.barre, v); if (!r.ok) { c.J[i].l++; r.lettre = c.mot[c.J[i].l - 1]; r.sorti = c.J[i].l >= c.mot.length; if (r.sorti) c.J[i].o = c.J.filter((j) => j.l >= c.mot.length).length; } }
  c.F.push({ i, v, ok: r.ok }); if (debout(c).length < 2) { r.suite = 'fin'; c.fini = true; return r; } if (quiC(c) === null) { r.bilan = { barre: c.barre, F: c.F.slice(), m: c.m, id }; c.H.push({ id, m: c.m, v: c.barre }); tourner(c); r.suite = 'tour'; } return r;
}
function tourner(c) { const n = c.J.length; for (let k = 1; k <= n; k++) { const i = (c.m + k) % n; if (c.J[i].l < c.mot.length) { c.m = i; break; } } c.n++; if (c.H.length > 40) c.H.shift(); proposer(c); }
export const podiumC = (c) => c.J.map((j, i) => ({ ...j, i })).sort((a, b) => a.l - b.l || (b.o || 0) - (a.o || 0)).map((e, i, L) => ({ ...e, pos: L.findIndex((q) => q.l === e.l && (q.o || 0) === (e.o || 0)) + 1 }));
export function cleanCap(o) { o = obj(o); if (!o || !MOTS[o.mot] || o.fini) return null; const J = joueurs(o.J, 2); if (!J) return null; const c = { v: 1, mot: o.mot, seed: num(o.seed) || 1, n: Math.max(0, o.n | 0), J: J.map((j, i) => ({ ...j, l: clamp(o.J[i].l | 0, 0, o.mot.length), ...(o.J[i].o ? { o: o.J[i].o | 0 } : {}) })), auto: !!o.auto, m: clamp(o.m | 0, 0, J.length - 1), H: (Array.isArray(o.H) ? o.H : []).filter((h) => obj(h) && epreuveById(h.id)).slice(-40).map((h) => ({ id: h.id, m: h.m | 0, v: num(h.v) })) }; if (debout(c).length < 2) return null; if (c.J[c.m].l >= c.mot.length) c.m = debout(c)[0]; proposer(c); const d = obj(o.defi); if (d && choisir(c, d.id, d.corse)) { c.barre = num(o.barre); if (c.barre !== null) c.F = (Array.isArray(o.F) ? o.F : []).filter((f) => obj(f) && J[f.i]).map((f) => ({ i: f.i, v: num(f.v), ok: !!f.ok })); if (c.barre !== null && quiC(c) === null) proposer(c); } return c; }

// --- contre nous-mêmes : chaque tour bouclé reste en piste, et gêne tous ceux qui suivent -----------------------
export const TOUCHE = 2, CADEAU = 1, MAX_N = 14; // secondes perdues par contact, et rendues à celui dont le double a gagné
export function newNous({ J, place, car, sens = 'deux', manches = 2, boost = true, seed = 1 }) { return { v: 1, place, car, sens, manches, boost, seed, k: 0, i: 0, J: J.map((j) => ({ ...j })), T: [], R: J.map(() => ({ t: [], c: 0, g: 0 })) }; }
export const quiN = (n) => ordre(n.J.length, n.k)[n.i];
export const finiN = (n) => n.k >= n.manches;
// T : les tours en piste, chacun avec son auteur ; L : contacts par tour touché
export function passerN(n, { t, S, contacts = [] }) {
  const q = quiN(n), r = n.R[q], c = contacts.reduce((a, b) => a + b.n, 0); r.t.push(t); r.c += c; const dons = []; for (const e of contacts) { const o = n.T[e.k]?.j; if (o === undefined || o === q) continue; n.R[o].g += e.n * CADEAU; const d = dons.find((x) => x.j === o); if (d) d.n += e.n; else dons.push({ j: o, n: e.n }); }
  if (t !== null && S?.length > 12) { n.T.push({ j: q, k: n.k, S: S.filter((_, i) => !(i % 2)).map((p) => [+p[0].toFixed(2), +p[1].toFixed(2), +p[2].toFixed(3), +p[3].toFixed(1), +p[4].toFixed(1)]) }); if (n.T.length > MAX_N) n.T.shift(); } if (++n.i >= n.J.length) { n.i = 0; n.k++; } return { q, t, c, dons, manche: n.i === 0, fin: finiN(n) };
}
// temps pris en compte : ses tours, plus deux secondes par contact, moins ce que ses doubles ont rapporté ; un tour raté coûte une minute de plus que le pire
export function tableN(n) { const pire = Math.max(30, ...n.R.flatMap((r) => r.t.filter((t) => t !== null))); return n.J.map((j, i) => { const r = n.R[i], roule = r.t.reduce((a, t) => a + (t ?? pire + 60), 0); return { ...j, i, tours: r.t.length, rate: r.t.filter((t) => t === null).length, roule, c: r.c, g: r.g, t: roule + r.c * TOUCHE - r.g, top: Math.min(...r.t.filter((t) => t !== null), 1e9) }; }).sort((a, b) => !a.tours - !b.tours || (a.tours === b.tours ? a.t - b.t : a.t / a.tours - b.t / b.tours)).map((e, i) => ({ ...e, pos: i + 1 })); }
export function cleanNous(o) { o = obj(o); if (!o || !placeById(o.place) || !racerById(o.car)) return null; const J = joueurs(o.J, 2); if (!J || !Array.isArray(o.T) || !Array.isArray(o.R) || o.R.length !== J.length) return null; const n = { v: 1, place: o.place, car: o.car, sens: ['deux', 'meme', 'face'].includes(o.sens) ? o.sens : 'deux', manches: clamp(o.manches | 0, 1, 5), boost: o.boost !== false, seed: num(o.seed) || 1, k: Math.max(0, o.k | 0), i: clamp(o.i | 0, 0, J.length - 1), J, T: o.T.filter((e) => obj(e) && J[e.j] && Array.isArray(e.S)).slice(-MAX_N), R: o.R.map((r) => ({ t: (Array.isArray(r?.t) ? r.t : []).map(num), c: Math.max(0, r?.c | 0), g: Math.max(0, +r?.g || 0) })) }; return finiN(n) ? null : n; }

// --- la ligue ------------------------------------------------------------------------------------------
// Des profils, et toutes les parties jouées ensemble. Un point par joueur battu, un de plus pour le vainqueur.
export const JEUX_L = { deca: 'Décathlon', cap: 'Cap ou pas cap', nous: 'Contre nous-mêmes', chrono: 'Chrono', multi: 'Même écran', wifi: 'Même Wi-Fi', quilles: 'Bowling', golf: 'Mini-golf', petanque: 'Pétanque', curling: 'Curling', billard: 'Billard', flipper: 'Flipper', tir: 'Stand de tir', tirs: 'Tirs au but', froussard: 'Froussard', derive: 'Dérapage', cote: 'Course de côte' };
export const TEINTES_L = ['#ff5a3c', '#4aa8ff', '#6ecb4f', '#ffc21a', '#c77dff', '#2fd6c3', '#ff8fc7', '#f1e8d6'], MAX_J = 16, MAX_M = 600;
const cle = (s) => txt(s, '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, ''), ANONYME = /^(joueur \d+|moi|pilote)$/;
export const newLigue = () => ({ v: 1, J: [], M: [], s: 1, d0: 0, P: [], id: 0 });
export const profil = (l, nom) => l.J.find((j) => cle(j.nom) === cle(nom));
export function inscrire(l, nom, c) { const n = txt(nom, ''); if (!n || ANONYME.test(cle(n)) || profil(l, n) || l.J.length >= MAX_J) return null; const j = { id: ++l.id, nom: n, col: c && !l.J.some((q) => q.col === c) ? col(c) : TEINTES_L.find((t) => !l.J.some((q) => q.col === t)) || TEINTES_L[l.id % 8] }; l.J.push(j); return j; }
export function renommer(l, id, nom) { const j = l.J.find((q) => q.id === id), n = txt(nom, ''), a = n && profil(l, n); if (!j || !n || ANONYME.test(cle(n)) || (a && a !== j)) return false; j.nom = n; return true; }
export function retirer(l, id) { l.J = l.J.filter((j) => j.id !== id); for (const m of l.M) m.L = m.L.filter((e) => e[0] !== id); l.M = l.M.filter((m) => m.L.length > 1); }
// L : [{ nom, pos }] ; ceux qui ont tapé leur vrai nom entrent tout seuls dans la ligue
export function enregistrer(l, jeu, L, d = Date.now()) {
  const vus = new Set(), E = []; for (const e of L) { const j = profil(l, e.nom) || inscrire(l, e.nom, e.col); if (j && !vus.has(j.id)) { vus.add(j.id); E.push([j.id, e.pos]); } } if (E.length < 2) return null; if (!l.d0) l.d0 = d; const m = { d, j: JEUX_L[jeu] ? jeu : 'multi', s: l.s, L: E.sort((a, b) => a[1] - b[1]) }; l.M.push(m); if (l.M.length > MAX_M) l.M.shift(); return { m, G: gains(m).map(([id, p, pos]) => ({ nom: l.J.find((j) => j.id === id).nom, p, pos })) };
}
export const gains = (m) => { const t = m.L[0][1], seul = m.L.filter((e) => e[1] === t).length; return m.L.map(([id, pos]) => [id, m.L.filter((e) => e[1] > pos).length + (pos === t && seul === 1 ? 1 : 0), pos === t ? 1 : 1 + m.L.filter((e) => e[1] < pos).length]); };
export function classement(l, s = l.s, jeu = null) {
  const T = new Map(l.J.map((j) => [j.id, { ...j, p: 0, n: 0, v: 0, f: [] }])); for (const m of l.M) { if (s && m.s !== s || jeu && m.j !== jeu) continue; for (const [id, p, pos] of gains(m)) { const e = T.get(id); if (!e) continue; e.p += p; e.n++; if (pos === 1) e.v++; e.f.push(pos); } }
  const L = [...T.values()].filter((e) => e.n || !jeu).map((e) => ({ ...e, f: e.f.slice(-5) })).sort((a, b) => b.p - a.p || b.v - a.v || a.n - b.n); return L.map((e) => ({ ...e, pos: e.n ? L.findIndex((q) => q.p === e.p && q.v === e.v) + 1 : 0 }));
}
export function faceAFace(l, id, s = 0) { const R = new Map(); for (const m of l.M) { if (s && m.s !== s) continue; const a = m.L.find((e) => e[0] === id); if (!a) continue; for (const [q, pos] of m.L) { if (q === id) continue; const r = R.get(q) || { g: 0, p: 0, n: 0 }; if (a[1] < pos) r.g++; else if (a[1] > pos) r.p++; else r.n++; R.set(q, r); } } return l.J.filter((j) => R.has(j.id)).map((j) => ({ ...j, ...R.get(j.id) })).sort((a, b) => b.g + b.p + b.n - (a.g + a.p + a.n)); }
// le jeu où chacun est le plus fort : trois parties au moins, la meilleure part de victoires
export function domaine(l, id) { const J = {}; for (const m of l.M) { const e = gains(m).find((q) => q[0] === id); if (!e) continue; const r = (J[m.j] ||= { n: 0, v: 0 }); r.n++; if (e[2] === 1) r.v++; } return Object.entries(J).filter(([, r]) => r.n >= 3 && r.v).sort((a, b) => b[1].v / b[1].n - a[1].v / a[1].n || b[1].n - a[1].n)[0]?.[0] || null; }
// on range la saison : son podium reste au palmarès, les points repartent de zéro
export function nouvelleSaison(l, d = Date.now()) { const T = classement(l).filter((e) => e.n); if (!T.length) return false; l.P.push({ s: l.s, d, n: l.M.filter((m) => m.s === l.s).length, L: T.slice(0, 3).map((e) => ({ nom: e.nom, col: e.col, p: e.p })) }); if (l.P.length > 30) l.P.shift(); l.s++; l.d0 = 0; return true; }
export function cleanLigue(o) {
  const l = newLigue(); o = obj(o); if (!o) return l; for (const j of Array.isArray(o.J) ? o.J.slice(0, MAX_J) : []) if (obj(j) && Number.isInteger(j.id) && j.id > 0 && !l.J.some((q) => q.id === j.id || cle(q.nom) === cle(j.nom)) && txt(j.nom, '')) l.J.push({ id: j.id, nom: txt(j.nom), col: col(j.col) });
  l.id = Math.max(0, ...l.J.map((j) => j.id)); l.s = Math.max(1, o.s | 0); l.d0 = num(o.d0) || 0; const ids = new Set(l.J.map((j) => j.id)); for (const m of Array.isArray(o.M) ? o.M.slice(-MAX_M) : []) { if (!obj(m) || !Array.isArray(m.L)) continue; const L = m.L.filter((e) => Array.isArray(e) && ids.has(e[0]) && num(e[1]) !== null).map((e) => [e[0], e[1]]); if (L.length > 1) l.M.push({ d: num(m.d) || 0, j: JEUX_L[m.j] ? m.j : 'multi', s: clamp(m.s | 0, 1, l.s), L: L.sort((a, b) => a[1] - b[1]) }); }
  l.P = (Array.isArray(o.P) ? o.P : []).filter((p) => obj(p) && Array.isArray(p.L)).slice(-30).map((p) => ({ s: p.s | 0, d: num(p.d) || 0, n: p.n | 0, L: p.L.slice(0, 3).map((e) => ({ nom: txt(e?.nom), col: col(e?.col), p: num(e?.p) || 0 })) })); return l;
}
