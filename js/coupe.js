// Championnats et tournois où chacun passe à son tour : ordre de passage, classement aux points, classement au cumul, tableau à élimination.
// Sert au contre-la-montre et aux autres épreuves (voir disciplines.js). Rien ici ne touche à l'écran.
// c : { players, bots, places, round, turn, results[manche][joueur] = { time, best }, seed, tirage, ord, haut, prec, pen, tn }
//   `haut` : le plus grand gagne (des points) ; sinon le plus petit (un temps, des coups). `prec` : ce que l'écran affiche. `pen` : ce qu'ajoute un passage raté au cumul.
import { rng } from './util.js';
import { PTS_GP } from './data/race.js';
import { PTS_16 } from './data/joueurs.js';

export const everyone = (c) => [...c.players, ...c.bots.map((b) => ({ name: b.name, bot: true, id: b.id }))];
// au-delà de dix inscrits, un barème plus long : personne ne repart les mains vides
export const bareme = (c) => (c.players.length + c.bots.length > 10 ? PTS_16 : PTS_GP);
export const lieuC = (c, k = c.round) => c.places[k % c.places.length];
// ce qu'on sait de cette manche, ou d'une autre jouée au même endroit
export const connu = (c, T, k) => T?.[k] || T?.find((v, i) => v && lieuC(c, i) === lieuC(c, k));
// on juge ce qui est affiché : deux temps identiques au centième sont à égalité
const aff = (c, v) => Math.floor(v * (c.prec || 100) + 1e-6) / (c.prec || 100), pareil = (c, d) => Math.abs(d) < 0.4 / (c.prec || 100);
// négatif : a est devant ; un passage raté est derrière tous les autres
export function duel(c, a, b) { if (a === null || b === null) return a === b ? 0 : a === null ? 1 : -1; const d = c.haut ? aff(c, b) - aff(c, a) : aff(c, a) - aff(c, b); return pareil(c, d) ? 0 : d; }
const PEN = (c) => c.pen ?? 60;

// --- ordre de passage --------------------------------------------------------------------------
// Tiré au sort à chaque circuit, mais juste : sur autant de circuits que de joueurs, chacun passe une fois à chaque rang, et ne suit pas toujours la même personne.
export function ordreC(c, k = c.ord ?? c.round) {
  const n = c.players.length, id = Array.from({ length: n }, (_, i) => i); if (!c.tirage || n < 2) return id;
  const R = rng((c.seed * 7 + Math.floor(k / n) * 7919 + 13) >>> 0), S = R.shuffle(id.slice()), d = R.shuffle(id.slice())[k % n]; return id.map((p) => S[((p % 2 ? n - (p + 1) / 2 : p / 2) + d) % n]);
}
// ceux qui passent sur la manche en cours, dans l'ordre. En duel, un seul lancer pour les deux.
export function passants(c) { if (!c.tn) return ordreC(c); const M = matchC(c), q = c.round - debutT(c), ouvre = belle(c) ?? ((q + M.r) % 2 ? (M.p === M.a ? M.b : M.a) : M.p), P = [ouvre, ouvre === M.a ? M.b : M.a].filter((i) => i < c.players.length); return c.duel ? P.slice(0, 1) : P; }
// les deux adversaires ouvrent la piste à tour de rôle ; sur le dernier circuit d'un compte impair, c'est à celui qui mène de l'ouvrir
export function belle(c) { const m = manchesT(c), q = c.round - debutT(c); if (m < 3 || m % 2 === 0 || q !== m - 1) return null; const M = matchC(c), e = etatM(c, c.tn.t, c.tn.j, q), d = c.haut ? e.ta - e.tb : e.tb - e.ta, v = e.pa - e.pb || (pareil(c, d) ? 0 : d); return v ? (v > 0 ? M.a : M.b) : null; }
export const qui = (c) => passants(c)[c.turn] ?? 0;

// --- classements ----------------------------------------------------------------------------------
export function putRun(c, run, i = qui(c)) { const r = (c.results[c.round] ||= []), old = r[i], n = { time: run.time ?? null, best: run.best ?? null }, rat = { ...(run.rat === undefined ? {} : { rat: run.rat }), ...(run.fau === undefined ? {} : { fau: run.fau }) }; if (!old || (n.time !== null && (old.time === null || duel(c, n.time, old.time) < 0))) r[i] = { time: n.time, best: Math.min(n.best ?? 1e9, old?.best ?? 1e9), ...rat }; else if (n.best && (!old.best || n.best < old.best)) old.best = n.best; if (r[i].best >= 1e9) r[i].best = null; c.t = Date.now(); }
// une manche : [{ i, name, time, best, pos, pts }] ; à égalité, même place et mêmes points
export function roundTable(c, k = c.round) { const r = c.results[k] || [], L = everyone(c).map((p, i) => ({ i, ...p, time: r[i]?.time ?? null, best: r[i]?.best ?? null, rat: r[i]?.rat ?? 0, fau: r[i]?.fau ?? 0 })).sort((a, b) => duel(c, a.time, b.time) || a.i - b.i); return L.map((e, j) => { const p = e.time === null ? j : L.findIndex((q) => duel(c, q.time, e.time) === 0); return { ...e, pos: p + 1, pts: e.time === null ? 0 : bareme(c)[p] || 0 }; }); }
// le total de chacun. Un circuit raté compte le pire temps de la manche, plus une pénalité ; personne à l'arrivée : la manche ne compte pour personne
export function cumuls(c, upto = c.results.length) {
  const P = everyone(c).map(() => ({ t: 0, nul: 0 })); for (let k = 0; k < upto; k++) { const V = P.map((_, i) => c.results[k]?.[i]?.time ?? null), F = V.filter((v) => v !== null); if (!F.length) continue; const pire = c.haut ? 0 : aff(c, Math.max(...F)) + PEN(c); V.forEach((v, i) => { P[i].t += v === null ? pire : aff(c, v); if (v === null) P[i].nul++; }); } return P;
}
const ranger = (c, L, f) => { const S = L.sort((a, b) => f(a, b) || a.i - b.i); return S.map((e) => ({ ...e, pos: S.findIndex((q) => !f(q, e)) + 1 })); }, parCumul = (c) => (a, b) => { const d = c.haut ? b.time - a.time : a.time - b.time; return pareil(c, d) ? 0 : d; };
// aux points ; à égalité, c'est le cumul qui départage, puis les victoires
export function chronoTable(c, upto = c.results.length) { const T = cumuls(c, upto), P = everyone(c).map((p, i) => ({ i, ...p, pts: 0, wins: 0, time: T[i].t, nul: T[i].nul })), g = parCumul(c); for (let k = 0; k < upto; k++) if (c.results[k]) for (const e of roundTable(c, k)) { P[e.i].pts += e.pts; if (e.pos === 1 && e.time !== null) P[e.i].wins++; } return ranger(c, P, (a, b) => b.pts - a.pts || g(a, b) || b.wins - a.wins); }
// au cumul de toutes les manches
export function cumulTable(c, upto = c.results.length) { return ranger(c, chronoTable(c, upto), parCumul(c)); }

// --- tournoi : un tableau, comme au tennis ------------------------------------------------------------
// tn : { N : circuits par match à chaque tour, t : tour, j : match, T : [{ M : [{ a, b, p : qui ouvre, r : fois rejoué, w }], ex : exempté, rep : repêché }], v : vainqueur }
// Un match se joue sur tous les circuits de son tour, et tous les matchs d'un tour sur les mêmes : c'est ce qui permet de comparer les perdants.
// `places` les donne tous à la suite, tour après tour ; `round` est la place dans cette liste.
export const manchesT = (c, t = c.tn.t) => c.tn.N[t];
export const debutT = (c, t = c.tn.t) => c.tn.N.slice(0, t).reduce((s, n) => s + n, 0);
export const toursC = (c) => c.tn.N.map((n, t) => c.places.slice(debutT(c, t), debutT(c, t) + n));
export const nomTour = (n) => (n > 8 ? 'Huitième de finale' : n > 4 ? 'Quart de finale' : n > 2 ? 'Demi-finale' : 'Finale');
// combien de monde à chaque tour, du premier à la finale
export function effectifs(n) { const L = [n]; let p = 2; while (p * 2 < n) p *= 2; if (n > 2) for (; p > 1; p /= 2) L.push(p); return L; }
export const effectif = (T) => T.M.length * 2 + (T.ex === null ? 0 : 1);
export const matchC = (c, t = c.tn.t, j = c.tn.j) => c.tn.T[t].M[j];
const alea = (c, x = 0) => rng((c.seed * 31 + x * 104729 + 7) >>> 0), vif = (c, M) => M.a < c.players.length || M.b < c.players.length;
// celui qui a le moins souvent ouvert la piste passe le premier ; à égalité, le sort
function apparier(c, a, b, R) { const O = (i) => c.tn.T.reduce((s, T) => s + T.M.filter((M) => M.p === i).length, 0), d = O(a) - O(b); return { a, b, p: d < 0 ? a : d > 0 ? b : R.chance(0.5) ? a : b, r: 0, w: null }; }
// `tours` : les circuits de chaque tour, du premier à la finale ; s'il en manque, le dernier donné sert encore
export function ouvrirT(c, tours) {
  const G = effectifs(everyone(c).length).map((_, t) => tours[Math.min(t, tours.length - 1)]); c.places = G.flat(); c.tn = { N: G.map((q) => q.length), t: 0, j: 0, T: [], v: null }; const R = alea(c), L = R.shuffle(everyone(c).map((_, i) => i)), ex = L.length % 2 ? L.pop() : null, M = []; for (let i = 0; i < L.length; i += 2) M.push(apparier(c, L[i], L[i + 1], R)); c.tn.T.push({ M, ex, rep: null });
  c.round = 0; c.turn = 0; c.tn.j = Math.max(0, M.findIndex((q) => vif(c, q))); return c;
}
// où en est un match : circuits gagnés, cumul, et le vainqueur une fois tous les circuits joués. Aux circuits gagnés d'abord, au cumul ensuite ; `w` nul une fois fini : égalité parfaite
export function etatM(c, t = c.tn.t, j = c.tn.j, m = manchesT(c, t)) {
  const M = matchC(c, t, j), k0 = debutT(c, t), o = { pa: 0, pb: 0, ta: 0, tb: 0, L: [], fini: false, w: null, par: null }, cp = (v, x) => (v !== null ? aff(c, v) : c.haut ? 0 : (x === null ? 0 : aff(c, x)) + PEN(c));
  for (let q = 0; q < m; q++) { const k = k0 + q, A = c.results[k]?.[M.a], B = c.results[k]?.[M.b]; if (!A || !B) break; const d = duel(c, A.time, B.time); if (d < 0) o.pa++; if (d > 0) o.pb++; o.ta += cp(A.time, B.time); o.tb += cp(B.time, A.time); o.L.push({ k, va: A.time, vb: B.time, g: d < 0 ? M.a : d > 0 ? M.b : null }); }
  o.fini = o.L.length === m; if (o.fini) { const d = c.haut ? o.tb - o.ta : o.ta - o.tb; if (o.pa !== o.pb) { o.w = o.pa > o.pb ? M.a : M.b; o.par = 'circuits'; } else if (!pareil(c, d)) { o.w = d < 0 ? M.a : M.b; o.par = 'cumul'; } } return o;
}
// --- les pilotes artificiels : leur mesure sur une manche, toujours la même pour un même tirage. `mesure(c, k, b, R)` vient de l'épreuve
export function robots(c, mesure, k = c.round, L = null) { const n = c.players.length, r = (c.results[k] ||= []); c.bots.forEach((b, i) => { if ((L && !L.includes(n + i)) || r[n + i]) return; const M = c.tn?.T.at(-1).M.find((q) => q.a === n + i || q.b === n + i); r[n + i] = mesure(c, k, b, rng((c.seed * 131 + k * 977 + i * 31 + (M?.r || 0) * 7717 + 3) >>> 0)); }); }
// le passage est noté : qu'est-ce qui vient ? 'passe' (à quelqu'un d'autre, ou circuit suivant), 'manche' (championnat), 'match', ou 'egal' : le match se rejoue
export function suite(c, mesure) {
  const n = passants(c).length; if (c.turn + 1 < n) { c.turn++; return { quoi: 'passe' }; } if (!c.tn) { robots(c, mesure); return { quoi: 'manche' }; }
  const t = c.tn, M = matchC(c); robots(c, mesure, c.round, [M.a, M.b]); const e = etatM(c); if (!e.fini) { c.round++; c.turn = 0; return { quoi: 'passe' }; } c.turn = 0; if (e.w === null) { rejouer(c, t.t, t.j); c.round = debutT(c); return { quoi: 'egal', e }; } M.w = e.w; return { quoi: 'match', e };
}
function rejouer(c, t, j) { const M = matchC(c, t, j); for (let q = 0; q < manchesT(c, t); q++) { const r = c.results[debutT(c, t) + q]; if (r) { r[M.a] = null; r[M.b] = null; } } M.r++; }
// les perdants du tour, du meilleur au moins bon : le meilleur cumul (en duel : le plus petit écart)
export function perdants(c, t = c.tn.t) {
  const T = c.tn.T[t], N = manchesT(c, t), k0 = debutT(c, t), S = T.M.map((M) => { const l = M.w === M.a ? M.b : M.a; let s = 0; for (let q = 0; q < N; q++) { const k = k0 + q, v = c.results[k]?.[l]?.time ?? null, x = c.results[k]?.[M.w]?.time ?? null; s += c.duel ? (v ?? 0) - (x ?? 0) : v !== null ? aff(c, v) : c.haut ? 0 : (x === null ? 0 : aff(c, x)) + PEN(c) * 10; } return { l, w: M.w, s }; }); return S.sort((a, b) => (c.haut || c.duel ? b.s - a.s : a.s - b.s));
}
// personne, un repêché, ou plusieurs
export const repsT = (T) => (T.rep === null || T.rep === undefined ? [] : [].concat(T.rep));
// après un match : le suivant, le tour d'après, ou la fin. Les matchs entre pilotes artificiels se jouent en coulisse
export function prochain(c, mesure) {
  const t = c.tn, n = c.players.length; let neuf = false; for (;;) {
    const T = t.T[t.t], j = T.M.findIndex((M) => M.w === null && vif(c, M)); if (j >= 0) { t.j = j; c.round = debutT(c); c.turn = 0; return neuf ? 'tour' : 'passe'; }
    T.M.forEach((M, j) => { for (let g = 0; M.w === null; g++) { for (let q = 0; q < manchesT(c); q++) robots(c, mesure, debutT(c) + q, [M.a, M.b]); M.w = g > 20 ? M.a : etatM(c, t.t, j).w; if (M.w === null) rejouer(c, t.t, j); } });
    const V = T.M.map((M) => M.w); if (V.length === 1 && T.ex === null) { t.v = V[0]; return 'fin'; }
    const R = alea(c, t.t + 1), P = [], q = V.slice(), reps = []; if (T.ex !== null) q.push(T.ex);
    // après le premier tour il reste huit, quatre ou deux places : les meilleurs perdants prennent celles qui manquent.
    // un repêché ne retombe pas tout de suite sur celui qui l'a battu : il prend l'exempté, sinon un autre vainqueur
    for (const z of perdants(c).slice(0, effectifs(everyone(c).length)[t.t + 1] - q.length)) { const adv = q.includes(T.ex) ? T.ex : [...V.slice(V.indexOf(z.w) + 1), ...V].find((v) => v !== z.w && q.includes(v)); q.splice(q.indexOf(adv), 1); reps.push(z.l); P.push([adv, z.l]); } for (let i = q.length - 2; i >= 0; i -= 2) P.unshift([q[i], q[i + 1]]);
    t.T.push({ M: P.map(([a, b]) => apparier(c, a, b, R)), ex: null, rep: reps.length > 1 ? reps : reps[0] ?? null }); t.t++; t.j = 0; neuf = true;
  }
}
// le classement d'un tournoi : plus on a tenu longtemps, mieux on est classé
export function rangsT(c) { const t = c.tn, L = everyone(c).map((p, i) => { let k = -1; t.T.forEach((T, q) => { if (T.M.some((M) => M.w !== null && (M.a === i || M.b === i) && M.w !== i)) k = q; }); return { i, ...p, k: t.v === i ? 99 : k, n: k >= 0 ? effectif(t.T[k]) : 0 }; }).sort((a, b) => b.k - a.k || a.i - b.i); return L.map((e) => ({ ...e, pos: L.filter((q) => q.k > e.k).length + 1 })); }
// le tableau à dessiner : une colonne par tour, les matchs rangés pour que chaque vainqueur soit en face du suivant
export function tableauT(c) {
  const t = c.tn, E = effectifs(everyone(c).length); return E.map((n, k) => {
    const T = t.T[k], S = t.T[k + 1], nom = nomTour(n); if (!T) return { nom, n, L: Array.from({ length: n / 2 }, () => ({ vide: true })) }; const mat = (M) => ({ M, j: T.M.indexOf(M), e: etatM(c, k, T.M.indexOf(M)) }), seul = T.ex === null ? [] : [{ ex: T.ex }], place = E[k + 1] ? E[k + 1] : 1, W = T.M.map(mat);
    if (!S) { const L = [...W, ...seul]; while (E[k + 1] && L.length < place) L.push({ rep: null }); return { nom, n, L }; }
    return { nom, n, L: S.M.flatMap((M) => [M.a, M.b]).map((i) => (repsT(S).includes(i) ? { rep: i } : i === T.ex ? { ex: i } : W.find((q) => q.M.w === i))) };
  });
}
// une partie relue d'un fichier : tout ce qui ne tient pas debout est refusé
export function saine(c) {
  const n = c && Array.isArray(c.players) && Array.isArray(c.bots || []) ? c.players.length + (c.bots || []).length : 0; if (!n || n > 16 && !!c.tn || !Array.isArray(c.places) || !c.places.length || !Array.isArray(c.results) || !(c.round >= 0)) return false; c.bots ||= []; c.turn = Math.max(0, c.turn | 0); if (!c.tn) return c.round < c.places.length && c.turn < c.players.length;
  const t = c.tn, ix = (i) => Number.isInteger(i) && i >= 0 && i < n; const E = effectifs(n); if (n < 2) return false;
  // les tournois de la 5.8.0 : autant de circuits à chaque tour, pris à la suite dans la liste
  if (!t.N && [1, 2, 3].includes(t.m)) { c.places = Array.from({ length: t.m * E.length }, (_, k) => c.places[k % c.places.length]); t.N = E.map(() => t.m); delete t.m; }
  if (!Array.isArray(t.N) || t.N.length !== E.length || !t.N.every((q) => Number.isInteger(q) && q > 0) || debutT(c, E.length) !== c.places.length || !Array.isArray(t.T) || t.T.length > E.length || t.t !== t.T.length - 1 || !t.T.every((T) => T && Array.isArray(T.M) && T.M.length && (T.ex === null || ix(T.ex)) && repsT(T).every(ix) && T.M.every((M) => M && ix(M.a) && ix(M.b) && (M.p === M.a || M.p === M.b) && M.r >= 0 && (M.w === null || ix(M.w))))) return false; return !!t.T[t.t].M[t.j] && c.round >= debutT(c) && c.round < debutT(c, t.t + 1) && c.turn < passants(c).length;
}
