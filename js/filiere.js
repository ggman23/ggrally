// La filière : une vie de pilote sans armes. Une saison de karting, puis une voie, un contrat, un équipier, un objectif.
// Logique pure, sans affichage. L'état vit dans le profil (`filiere`), à côté de la carrière et sans jamais y toucher.
import { rng, clamp, hashStr } from './util.js';
import { racerById, raceStats, field, PTS_GP } from './data/race.js';
import { DRIVERS } from './data/drivers.js';
import { placeById } from './data/places.js';
import { chronos, chausser, essais, parts } from './rallye.js';
import { VOIES, ECURIES, SEMAINE, MENTIONS, APRES, voieDe, nivDe, ecurieDe } from './data/filiere.js';
export { VOIES, ECURIES, SEMAINE, MENTIONS, APRES, voieDe, nivDe, ecurieDe };

export const FORCE = [1.018, 1.009, 1, 0.99, 0.98], OBJ = [2, 3, 5, 7, 9], EXIGE = [50, 38, 26, 12, -99], PAS = 15, SALAIRE = [0.5, 0.6, 0.75, 0.95, 1.1];
export const COTE0 = 20, DEV = 0.005, MAX_DEV = 5;
const tire = (...a) => rng(hashStr(a.join('/')) >>> 1);
export const mention = (c) => MENTIONS.find((m) => c >= m[0])[1];
export const nivS = (S) => nivDe(S.voie, S.niv);

// --- les forces en présence --------------------------------------------------------------
// l'hiver change un peu la valeur de chaque écurie : celle qu'on voyait gagner peut reculer d'un rang
export function forceE(S, e, an = S.an) { const R = tire(S.seed, 'hiver', an, e.id); return FORCE[e.r] + (an > 1 ? R.range(-0.005, 0.005) : 0); }
export const etoiles = (S, e, an) => clamp(Math.round(((forceE(S, e, an) - 0.976) / 0.044) * 8) / 2 + 1, 1, 5);
// les pilotes d'une saison : deux par écurie, et le joueur prend l'un des volants de la sienne
export function plateau(S) {
  const N = nivS(S), L = ECURIES[S.voie], R = tire(S.seed, S.an, S.voie, S.niv), D = field(DRIVERS, L.length * 2 - 1, R).sort((a, b) => b.skill - a.skill), E = [];
  // les meilleurs vont plutôt aux meilleures écuries, avec un peu de désordre
  const P = L.flatMap((e) => (e.id === S.ec ? [e] : [e, e])).map((e) => ({ e, k: e.r + R.range(-1.2, 1.2) })).sort((a, b) => a.k - b.k), n = P.length;
  P.forEach(({ e }, i) => { const d = D[i], [a, b] = N.talent; E.push({ id: d.id, name: d.name, color: e.col, ec: e.id, k: Math.round((b - ((b - a) * i) / Math.max(1, n - 1) + R.range(-0.012, 0.012)) * 1000) / 1000 }); }); return E;
}
export const equipier = (S) => S.E.find((e) => e.ec === S.ec);

// --- commencer, signer --------------------------------------------------------------------
export const nouvelle = (seed) => { const S = { v: 1, seed, an: 1, voie: 'kart', niv: 0, etat: 'offres', ec: null, k: 0, res: [], E: [], cote: COTE0, argent: 0, dev: 0, simu: false, fait: true, cv: [], titres: {}, haut: { kart: 0 }, offres: [], t: Date.now() }; S.offres = offres(S); return S; };
const valeur = (S, niv) => S.cote - niv * PAS;
export const prochaine = (S) => { const c = S.cv[S.cv.length - 1]; return !!c && (c.pos <= 3 || valeur(S, c.niv + 1) >= EXIGE[2]); };
// les échelons ouverts cet hiver : [voie, niveau]
export function portes(S) {
  const c = S.cv[S.cv.length - 1]; if (!c) return [['kart', 0]]; const L = [], monte = prochaine(S);
  for (const v of APRES) { const h = S.haut[v], N = VOIES[v].niv.length - 1; if (h === undefined) { L.push([v, 0]); continue; } if (v === c.voie && monte && c.niv < N) L.push([v, c.niv + 1]); L.push([v, Math.min(h, N)]); }
  if (c.voie === 'kart' && !monte) L.push(['kart', 0]); return L.filter(([v, n], i, A) => A.findIndex((q) => q[0] === v && q[1] === n) === i);
}
export function offres(S) {
  const an = S.cv.length ? S.an + 1 : S.an, O = []; for (const [voie, niv] of portes(S)) {
    const N = nivDe(voie, niv), v = valeur(S, niv) + (S.cv.length ? 0 : 6), der = S.cv[S.cv.length - 1], G = ECURIES[voie].map((e) => ({ e, v: v + tire(S.seed, 'offre', an, e.id).range(-5, 5) - (der && der.ec === e.id && der.voie === voie ? (der.ok ? -12 : 40) : 0) })).sort((a, b) => a.e.r - b.e.r), oui = G.filter((g) => g.v >= EXIGE[g.e.r]), non = G.filter((g) => g.v < EXIGE[g.e.r] && !(der?.ec === g.e.id && !der.ok)), L = oui.slice(0, 3); for (const g of G.slice().reverse()) if (L.length < 2 && !L.includes(g) && !(der?.ec === g.e.id && !der.ok)) L.push(g); L.sort((a, b) => a.e.r - b.e.r);
    const une = (g, prix = 0) => ({ voie, niv, ec: g.e.id, sal: Math.round((N.prime * SALAIRE[g.e.r] * (1 + clamp(g.v - EXIGE[Math.min(3, g.e.r)], 0, 40) / 100)) / 50) * 50, obj: Math.min(OBJ[g.e.r], ECURIES[voie].length * 2 - 1), ...(prix ? { prix } : {}) }); for (const g of L) O.push(une(g));
    // un volant plus rapide s'achète, si l'on a de quoi
    const p = non.filter((g) => !L.includes(g)).pop(); if (p && S.cv.length) O.push(une(p, Math.round((N.prime * (3 + Math.min(4, (EXIGE[p.e.r] - p.v) / 8))) / 500) * 500));
  } return O;
}
export function signer(S, i) {
  const o = S.offres[i]; if (S.etat !== 'offres' || !o || (o.prix || 0) > S.argent) return false; if (S.cv.length) S.an++; S.argent -= o.prix || 0; Object.assign(S, { voie: o.voie, niv: o.niv, ec: o.ec, sal: o.sal, obj: o.obj, etat: 'saison', k: 0, res: [], dev: 0, simu: false, fait: true, sem: null, offres: [], t: Date.now() }); S.haut[o.voie] = Math.max(S.haut[o.voie] || 0, o.niv); S.E = plateau(S); return true;
}

// --- entre deux courses --------------------------------------------------------------------
export const coutInge = (S) => Math.round((nivS(S).prime * (0.3 + 0.25 * S.dev)) / 50) * 50;
export const gainSpon = (S) => Math.round((nivS(S).prime * (0.4 + S.cote / 90)) / 50) * 50;
export const peutFaire = (S, q) => S.etat === 'saison' && !S.fait && !!SEMAINE[q] && (q !== 'inge' || (S.dev < MAX_DEV && S.argent >= coutInge(S)));
export function faire(S, q) {
  if (!peutFaire(S, q)) return null; S.fait = true; S.sem = q; S.t = Date.now(); if (q === 'simu') { S.simu = true; return {}; } if (q === 'inge') { const c = coutInge(S); S.argent -= c; S.dev++; return { c }; } if (q === 'spon') { const g = gainSpon(S); S.argent += g; return { g }; } S.cote = clamp(S.cote + 4, 0, 100); return { cote: 4 };
}

// --- la course ------------------------------------------------------------------------------
export const TEMPS = ['sec', 'sec', 'sec', 'pluie'];
export const manche = (S, k = S.k) => {
  const N = nivS(S), id = N.lieux[k], p = placeById(id), R = tire(S.seed, S.an, 'manche', k), ciel = N.spe ? (['suede', 'lac'].includes(id) ? 'sec' : R.pick(['sec', 'sec', 'pluie', 'brume'])) : N.stands ? 'variable' : S.voie === 'kart' ? (R() < 0.15 ? 'pluie' : 'sec') : R.pick(TEMPS), heure = N.spe ? R.pick(['lieu', 'lieu', 'soir', 'aube']) : 'lieu';
  return { track: id, laps: N.tours > 3 && p.km > 9 ? 2 : N.tours, car: N.car, ciel, heure, seed: (hashStr(`${S.seed}/${S.an}/${k}`) >>> 1) || 1 };
};
export const mienne = (S) => forceE(S, ecurieDe(S.voie, S.ec)) * (1 + DEV * S.dev);
const muscle = (s, f) => ({ ...s, vmax: s.vmax * (0.5 + 0.5 * f), acc: s.acc * f, grip: s.grip * f });
export const statsMoi = (S, big) => muscle(raceStats(racerById(nivS(S).car), {}, big), mienne(S));
export function engages(S, big) {
  const N = nivS(S), car = racerById(N.car), base = raceStats(car, {}, big); return S.E.map((e, i) => { const d = [...DRIVERS, ...field(DRIVERS, 99, rng(1))].find((q) => q.id === e.id), f = forceE(S, ecurieDe(S.voie, e.ec)) * (0.955 + 0.045 * clamp((e.k - 0.7) / 0.28, 0, 1)); return { did: e.id, name: e.name, color: e.color, color2: d?.helmet[1] || '#f3efe6', pattern: d?.helmet[3] || 'uni', num: 2 + i * 4 + (i % 3), car, up: {}, stats: muscle(base, f), skill: clamp(e.k, 0.74, 1.02), aggr: 0.2, slot: i }; });
}
// en rallye, chacun roule seul : la feuille de temps des autres, et la voiture chaussée comme le mécano l'entend
export const AVANCE = 3;
export function speciale(S, T) {
  const m = manche(S), N = nivS(S), pneus = essais(T, N.car, m.ciel)[0].k, base = raceStats(racerById(N.car), {}, true), st = chausser(statsMoi(S, true), pneus, T, m.ciel), o = { seed: m.seed, ciel: [m.ciel], E: engages(S, true).map((e) => ({ did: e.did, car: N.car, skill: e.skill, vm: e.stats.vmax, ac: e.stats.acc, gr: e.stats.grip })) };
  return { pneus, st, feuille: chronos(o, T, 0).sort((a, b) => a.t - b.t), parts: parts(T, st), base };
}
// l'ordre d'arrivée d'une spéciale : `t` du joueur, ou rien s'il n'a pas fini. Le simulateur vaut trois secondes
export function ordreSpe(S, F, t) { const L = F.map((e) => ({ id: e.did, t: e.t, note: e.note })); L.push({ id: 'me', t: t ? t - (S.simu ? AVANCE : 0) : 1e9 }); return L.sort((a, b) => a.t - b.t); }
// la grille sans qualifications : chacun à la place de sa voiture, à peu près
export function grille(S, simu = S.simu) { const R = tire(S.seed, S.an, 'grille', S.k), P = S.E.map((e) => ({ id: e.id, v: e.k + forceE(S, ecurieDe(S.voie, e.ec)) * 2 + R.range(-0.03, 0.03) })), m = nivS(S).talent; P.push({ id: 'me', v: (m[0] + m[1]) / 2 + mienne(S) * 2 }); P.sort((a, b) => b.v - a.v); const L = P.map((p) => p.id), i = L.indexOf('me'); if (simu) { L.splice(i, 1); L.splice(Math.max(0, i - 3), 0, 'me'); } return L; }

export const PTS = PTS_GP;
export function classement(S, n = S.res.length) {
  const P = { me: { id: 'me', moi: true, ec: S.ec, pts: 0, v: 0, best: 99 } }; for (const e of S.E) P[e.id] = { ...e, pts: 0, v: 0, best: 99 }; for (const r of S.res.slice(0, n)) r.forEach((id, i) => { const q = P[id]; if (!q) return; q.pts += PTS[i] || 0; if (!i) q.v++; q.best = Math.min(q.best, i + 1); });
  return Object.values(P).sort((a, b) => b.pts - a.pts || b.v - a.v || a.best - b.best || (a.moi ? -1 : b.moi ? 1 : 0)).map((e, i) => ({ ...e, pos: i + 1 }));
}
export function ecuries(S) { const C = classement(S); return ECURIES[S.voie].map((e) => ({ ...e, pts: C.filter((c) => c.ec === e.id).reduce((s, c) => s + c.pts, 0), moi: e.id === S.ec })).sort((a, b) => b.pts - a.pts || a.r - b.r).map((e, i) => ({ ...e, pos: i + 1 })); }
export const duelEq = (S) => { const q = equipier(S)?.id; return S.res.reduce((a, r) => (r.indexOf('me') < r.indexOf(q) ? [a[0] + 1, a[1]] : [a[0], a[1] + 1]), [0, 0]); };
// la place attendue, d'après la voiture : c'est à elle que l'on te compare
export const attendue = (S) => { const L = ECURIES[S.voie], f = mienne(S), n = L.filter((e) => e.id !== S.ec && forceE(S, e) > f).length; return 1.5 + n * 2; };
// ordre : les identifiants, du premier au dernier. `abandon` : le joueur n'a pas vu l'arrivée
export function courue(S, ordre, abandon = false) {
  const N = nivS(S), pos = ordre.indexOf('me') + 1, q = equipier(S)?.id, avant = S.cote, att = attendue(S); S.res.push(ordre.slice());
  let d = abandon ? -4 : clamp((att - pos) * 0.8, -4, 5) + (pos === 1 ? 2 : pos <= 3 ? 1 : 0) + (pos < ordre.indexOf(q) + 1 ? 1 : -0.5); d = Math.round(d); S.cote = clamp(S.cote + d, 0, 100);
  const prime = abandon ? 0 : Math.round((N.prime * ([1, 0.7, 0.5, 0.35, 0.25, 0.18][pos - 1] || 0.08)) / 50) * 50, gain = S.sal + prime; S.argent += gain; S.k++; S.simu = false; S.fait = false; S.sem = null; S.t = Date.now(); const fini = S.k >= N.lieux.length, out = { pos, pts: PTS[pos - 1] || 0, d: S.cote - avant, prime, sal: S.sal, att, devant: pos < ordre.indexOf(q) + 1, fini, mot: parole(S, pos, abandon, att) };
  if (fini) out.saison = clore(S); return out;
}
function parole(S, pos, ab, att) { if (ab) return 'On ramasse les morceaux, et on n\'en parle plus.'; if (pos === 1) return ['Voilà. C\'est pour ça que je me lève.', 'Je n\'ai pas pleuré. C\'était l\'huile.', 'Encadrez-moi cette journée.'][S.k % 3]; const e = att - pos; return e >= 3 ? 'Avec cette voiture-là ? Tu m\'expliqueras.' : e >= 0 ? 'Du travail propre. Continue.' : e > -3 ? 'La voiture valait un peu mieux que ça.' : 'Je vais aller marcher un moment.'; }
function clore(S) {
  const C = classement(S), m = C.find((c) => c.moi), N = nivS(S), ok = m.pos <= S.obj, voie = S.voie, der = S.niv === VOIES[voie].niv.length - 1, titre = m.pos === 1 && der && voie !== 'kart', avant = S.cote; S.cote = clamp(S.cote + (ok ? 3 : -5) + (m.pos === 1 ? 3 : 0), 0, 100); const bonus = ok ? Math.round((N.prime * 1.5) / 50) * 50 : 0; S.argent += bonus;
  const premier = titre && !S.titres[voie]; if (titre) S.titres[voie] = (S.titres[voie] || 0) + 1; const c = { an: S.an, voie, niv: S.niv, ec: S.ec, pos: m.pos, pts: m.pts, v: m.v, ok: +ok }; S.cv.push(c); if (S.cv.length > 60) S.cv.shift(); const legende = premier && APRES.every((v) => S.titres[v]); if (legende) S.legende = S.an; S.etat = 'offres'; S.offres = offres(S); return { ...c, ok, titre, premier, legende, bonus, cote: S.cote - avant, champion: m.pos === 1, C };
}
export const bilan = (S) => ({ courses: S.cv.reduce((s, c) => s + (nivDe(c.voie, c.niv)?.lieux.length || 0), 0) + (S.etat === 'saison' ? S.k : 0), v: S.cv.reduce((s, c) => s + c.v, 0) + (S.etat === 'saison' ? classement(S).find((c) => c.moi).v : 0), saisons: S.cv.length, champ: S.cv.filter((c) => c.pos === 1).length, titres: Object.values(S.titres).reduce((a, b) => a + b, 0) });

// --- sauvegarde ----------------------------------------------------------------------------------
const f0 = (v, d = 0) => (Number.isFinite(v) ? v : d), ent = (v, a, b, d = a) => clamp(f0(v, d) | 0, a, b);
export function cleanFiliere(o) {
  if (!o || typeof o !== 'object' || !Number.isFinite(o.seed) || !nivDe(o.voie, o.niv)) return null; const S = { v: 1, seed: o.seed, an: ent(o.an, 1, 999), voie: o.voie, niv: o.niv, cote: ent(o.cote, 0, 100, COTE0), argent: Math.max(0, Math.round(f0(o.argent))), t: f0(o.t) };
  S.titres = Object.fromEntries(APRES.filter((v) => f0(o.titres?.[v]) > 0).map((v) => [v, o.titres[v] | 0])); S.haut = Object.fromEntries(Object.keys(VOIES).filter((v) => Number.isInteger(o.haut?.[v])).map((v) => [v, ent(o.haut[v], 0, VOIES[v].niv.length - 1)])); if (S.haut.kart === undefined) S.haut.kart = 0; if (f0(o.legende) > 0) S.legende = o.legende;
  S.cv = (Array.isArray(o.cv) ? o.cv : []).filter((c) => c && nivDe(c.voie, c.niv) && ecurieDe(c.voie, c.ec) && c.pos >= 1).slice(-60).map((c) => ({ an: ent(c.an, 1, 999), voie: c.voie, niv: c.niv, ec: c.ec, pos: ent(c.pos, 1, 20), pts: ent(c.pts, 0, 999), v: ent(c.v, 0, 20), ok: c.ok ? 1 : 0 }));
  const vide = { etat: 'offres', ec: null, k: 0, res: [], E: [], dev: 0, simu: false, fait: true }, N = nivDe(S.voie, S.niv);
  if (o.etat === 'saison' && ecurieDe(S.voie, o.ec)) {
    Object.assign(S, { etat: 'saison', ec: o.ec, sal: Math.max(0, f0(o.sal)), obj: ent(o.obj, 1, 12, 5), dev: ent(o.dev, 0, MAX_DEV), simu: !!o.simu, fait: !!o.fait, sem: SEMAINE[o.sem] ? o.sem : null, offres: [] }); S.E = plateau(S); const ids = new Set(['me', ...S.E.map((e) => e.id)]), bon = (r) => Array.isArray(r) && r.length === ids.size && r.every((id) => ids.has(id)) && new Set(r).size === r.length; S.res = (Array.isArray(o.res) ? o.res : []).filter(bon).map((r) => r.slice()).slice(0, N.lieux.length - 1); S.k = S.res.length; return S;
  }
  Object.assign(S, vide, { ec: ecurieDe(S.voie, o.ec) ? o.ec : null }); S.offres = offres(S); return S;
}
