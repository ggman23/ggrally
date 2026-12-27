// La carrière de gendarme : des services, des indices, un suspect à désigner, puis à rattraper.
// Logique pure, sans affichage. L'état vit dans le profil (`gend`) et ne touche ni à la carrière, ni à l'argent.
import { rng, clamp, hashStr } from './util.js';
import { racerById, fightStats } from './data/race.js';
import { placeById } from './data/places.js';
import { NPC, civil } from './mix.js';
import { vivant } from './vie.js';
import { collegue } from './services.js';
import { GRADES, SERVICES, PARC, MATERIEL, TRAITS, DITS, GENS, AFFAIRES, JOURS } from './data/gendarme.js';
export { GRADES, SERVICES, PARC, MATERIEL, TRAITS, DITS, GENS, AFFAIRES, JOURS };

const tire = (...a) => rng(hashStr(a.join('/')) >>> 1), K = Object.keys(TRAITS), V = Object.fromEntries(K.map((k) => [k, Object.keys(TRAITS[k].v)]));
export const gens = (id) => { const g = GENS.find((q) => q[0] === id); return { id: g[0], nom: g[1], mot: g[2] }; };
export const affaire = (id) => AFFAIRES.find((a) => a.id === id);
export const grade = (G) => { let k = 0; GRADES.forEach(([, x], i) => { if (G.xp >= x) k = i; }); return k; };
export const niveau = (G) => Math.min(3, grade(G) >> 1);
export const suite = (G) => { const k = grade(G), n = GRADES[k + 1]; return n ? { nom: n[0], reste: n[1] - G.xp, p: (G.xp - GRADES[k][1]) / (n[1] - GRADES[k][1]) } : null; };

// --- une affaire : six suspects, un seul coupable, et des ressemblances gênantes ------------------------
export function nouvelle(seed) { const G = { v: 1, seed, xp: 0, dot: 0, n: 0, reu: 0, arr: 0, car: 'patrouille', parc: ['patrouille'], mat: {}, faits: [], aff: null, t: Date.now() }; ouvrir(G); return G; }
export function ouvrir(G) {
  const n = G.faits.length, tour = Math.floor(n / AFFAIRES.length), ordre = tire(G.seed, 'ordre', tour).shuffle(AFFAIRES.map((a) => a.id)), R = tire(G.seed, 'affaire', n), noms = R.shuffle(GENS.map((g) => g[0])).slice(0, 6); let L;
  for (let essai = 0; ; essai++) {
    const c = Object.fromEntries(K.map((k) => [k, R.pick(V[k])])); L = [c]; while (L.length < 6) { const memes = R.shuffle([...K]).slice(0, R() < 0.55 ? 2 : 1), s = Object.fromEntries(K.map((k) => [k, memes.includes(k) ? c[k] : R.pick(V[k].filter((v) => v !== c[k]))])); if (!L.some((q) => K.every((k) => q[k] === s[k]))) L.push(s); }
    // chaque trait du coupable se retrouve chez quelqu'un d'autre : un seul indice ne suffit jamais
    if (K.every((k) => L.slice(1).some((s) => s[k] === c[k])) || essai > 60) break;
  }
  const P = R.shuffle([0, 1, 2, 3, 4, 5]); G.aff = { id: ordre[n % AFFAIRES.length], sus: P.map((i, j) => ({ g: noms[j], ...L[i] })), qui: P.indexOf(0), jour: 0, ind: [], out: [], jobs: [], rate: 0, acc: null }; journee(G); return G.aff;
}
const LIEUX = { patrouille: ['vieuxport', 'docks', 'port', 'bois', 'quais', 'remparts', 'neon', 'etang', 'vieilleville'], radar: ['vieuxport', 'docks', 'vieilleville'], urgence: ['vieuxport', 'docks', 'vieilleville'], escorte: ['port', 'quais', 'etang', 'bois', 'raffinerie', 'viaduc'], filature: ['quais', 'bois', 'port', 'etang', 'neon', 'refuge'] };
export const ouverts = (G) => Object.keys(LIEUX).filter((s) => SERVICES[s].g <= grade(G));
// trois services au tableau : chacun peut apprendre quelque chose, et jamais la même chose tant qu'il reste à apprendre
export function journee(G) {
  const A = G.aff, R = tire(G.seed, G.faits.length, 'jour', A.jour, A.rate), su = A.ind.filter((i) => i.oui).map((i) => i.k), reste = R.shuffle(K.filter((k) => !su.includes(k))), S = R.shuffle(ouverts(G)).slice(0, 3); if (A.jour >= JOURS) return (A.jobs = []);
  return (A.jobs = S.map((type, i) => ({ type, k: reste.length ? reste[i % reste.length] : null, place: R.pick(LIEUX[type]), nuit: R() < 0.35, seed: R.int(1, 1e9) })));
}
// ceux que les indices n'excluent pas
export const possibles = (A) => A.sus.map((s, i) => i).filter((i) => A.ind.every((d) => d.v === null || (A.sus[i][d.k] === d.v) === d.oui));
export const restants = (A) => A.sus.map((s, i) => i).filter((i) => !A.out.includes(i));
export const ecarter = (G, i) => { const A = G.aff; if (A.acc !== null) return; if (A.out.includes(i)) A.out = A.out.filter((q) => q !== i); else if (A.out.length < 5) A.out.push(i); G.t = Date.now(); };
// un service réussi donne un trait ; un service raté laisse au mieux une chose à exclure
export function temoin(A, k, ok, R) {
  if (!k) return null; const c = A.sus[A.qui][k]; if (ok) return { k, v: c, oui: true }; const dits = A.ind.filter((d) => d.k === k).map((d) => d.v), P = possibles(A), W = V[k].filter((v) => v !== c && !dits.includes(v)).map((v) => [v, A.sus.filter((s, i) => P.includes(i) && s[k] === v).length + R() * 0.5]).filter((w) => w[1] >= 1).sort((a, b) => a[1] - b[1]); return W.length ? { k, v: W[0][0], oui: false } : { k, v: null, oui: false };
}
export const dit = (d) => (d.v === null ? 'Personne n\'a rien vu. Tout le monde dormait, à trois heures de l\'après-midi.' : DITS[d.k][d.v][d.oui ? 0 : 1]);

// --- fin d'un service, fin d'une arrestation -------------------------------------------------------------
const gagner = (G, xp, dot) => { const a = grade(G); G.xp = Math.max(GRADES[a][1], G.xp + xp); const b = grade(G); G.dot += dot + (b > a ? 3 : 0); G.t = Date.now(); return { xp, dot: dot + (b > a ? 3 : 0), promo: b > a ? GRADES[b][0] : null, neufs: b > a ? Object.keys(SERVICES).filter((s) => SERVICES[s].g === b && b) : [] }; };
export function finService(G, i, ok) {
  const A = G.aff, j = A.jobs[i]; if (!j || A.acc !== null) return null; const d = temoin(A, j.k, ok, tire(j.seed, 'dit')); if (d) A.ind.push(d); A.jour++; G.n++; if (ok) G.reu++; const g = gagner(G, ok ? 20 + 4 * niveau(G) : 7, ok ? 1 : 0); journee(G); return { type: j.type, ok, d, ...g };
}
export const accuser = (G) => { const A = G.aff, L = restants(A); if (A.acc !== null || L.length !== 1) return false; A.acc = L[0]; G.t = Date.now(); return true; };
const clore = (G, ok) => { G.faits.push({ id: G.aff.id, ok, j: G.aff.jour, qui: G.aff.sus[G.aff.qui].g }); if (G.faits.length > 60) G.faits.splice(0, AFFAIRES.length); };
// pris : l'a-t-on rattrapé ? Rend ce qui s'est passé : 'resolue', 'innocent', 'enfui', et si l'affaire est classée
export function finArret(G, pris) {
  const A = G.aff, i = A.acc; if (i === null) return null; const s = A.sus[i], id = A.id, bon = i === A.qui; A.acc = null; G.n++; let g, cas;
  if (pris && bon) { cas = 'resolue'; G.arr++; g = gagner(G, 60 + 12 * Math.max(0, JOURS - A.jour), 3 + (A.jour <= 3 ? 2 : 0)); }
  else if (pris) { cas = 'innocent'; A.jour += 2; g = gagner(G, -10, 0); }
  else { cas = 'enfui'; A.jour++; A.rate++; g = gagner(G, 5, 0); }
  const fin = cas === 'resolue' || (cas === 'innocent' && A.jour >= JOURS) || (cas === 'enfui' && A.rate > 1 && A.jour >= JOURS), vrai = A.sus[A.qui].g, jour = A.jour; if (fin) { clore(G, cas === 'resolue'); ouvrir(G); } else { A.out = cas === 'innocent' ? [...new Set([...A.out.filter((q) => possibles(A).indexOf(q) < 0), i])] : A.out; journee(G); }
  return { cas, fin, s, id, jour, vrai: fin ? vrai : null, ...g };
}

// --- la dotation ------------------------------------------------------------------------------------------
export const prix = (genre, id) => (genre === 'parc' ? PARC[id][0] : MATERIEL[id][1]);
export const possede = (G, genre, id) => (genre === 'parc' ? G.parc.includes(id) : !!G.mat[id]);
export function acheter(G, genre, id) { if (!(genre === 'parc' ? PARC : MATERIEL)[id] || possede(G, genre, id) || G.dot < prix(genre, id)) return false; G.dot -= prix(genre, id); if (genre === 'parc') { G.parc.push(id); G.car = id; } else G.mat[id] = true; G.t = Date.now(); return true; }
export const prendre = (G, id) => G.parc.includes(id) && ((G.car = id), (G.t = Date.now()), true);

// --- monter un service : qui est en piste, avec quelles règles -----------------------------------------------
const UP = { engine: 2, tires: 2, armor: 2, gun: 0 }, BLANC = { color: '#f1f2f4', color2: '#1d3f8f', pattern: 'uni' }, PLAINE = ['vieuxport', 'docks', 'vieilleville'];
const mele = (a, b, k) => ({ ...a, ...Object.fromEntries(['vmax', 'acc', 'grip', 'brk'].map((q) => [q, (a[q] || 46) * (1 - k) + (b[q] || 46) * k])) });
export const job = (G, i) => (i === 'arret' ? (() => { const A = G.aff, s = A.sus[A.acc]; return { type: 'arret', place: TRAITS.lieu.v[s.lieu][1], nuit: false, seed: (hashStr(`${G.seed}/${G.faits.length}/${A.acc}/${A.rate}`) >>> 1) || 1, s }; })() : G.aff.jobs[i]);
export function monter(G, j, me = {}) {
  const l = niveau(G), M = G.mat, T = j.type, R = rng(j.seed), big = !!placeById(j.place).big, city = PLAINE.includes(j.place), car = racerById(G.car), pur = fightStats(car, UP, big), ref = mele(pur, fightStats(racerById('patrouille'), UP, big), 0.6), f = M.prepa ? 1.04 : 1, st = { ...pur, vmax: pur.vmax * f, acc: pur.acc * f, grip: pur.grip * f };
  const E = [{ isPlayer: true, did: 'me', ...me, ...BLANC, car, up: UP, stats: st, skill: 0.94, aggr: 0.5, slot: 0, arme: null, mines: 0, life: 2.4, siren: !['radar', 'filature'].includes(T) }], P = E[0], npc = (kind, o) => E.push({ npc: kind, did: kind + E.length, num: 0, color2: '#f3efe6', pattern: 'uni', skill: 0.95, aggr: 0.5, mines: 0, arme: null, slot: E.length, up: {}, ...o });
  const trafic = (n) => { n = Math.round(n * (M.gyro && T !== 'radar' ? 0.5 : 1)); for (let i = 0; i < n; i++) npc('trafic', civil(i, R, big)); }, rules = { goal: 'service', lvl: l, contre: '' }, x = { mode: 'jeu', laps: 999, seed: j.seed, unarmed: true, special: false, soft: true, rubber: 0, countdown: 3, vie: vivant({ heure: null, ciel: R() < 0.2 ? 'averses' : null }, j.seed) };
  if (T === 'patrouille' || T === 'arret') {
    const n = T === 'arret' ? 1 : [2, 2, 3, 3][l], CAR = ['gtv8', 'gtita', 'rs', 'route8', 'raid4', 'sept', 'berlinette', 'fourgon'], q = [0.87, 0.91, 0.94, 0.97][l];
    for (let i = 0; i < n; i++) { const s = j.s, c = racerById(s ? TRAITS.engin.v[s.engin][1] : R.pick(CAR)), k = q + (s ? 0.012 : i * 0.012); npc('fuyard', { name: s ? gens(s.g).nom : R.pick(GENS)[1], color: s ? TRAITS.coul.v[s.coul][1] : R.pick(Object.values(TRAITS.coul.v))[1], car: c, stats: { ...ref, vmax: ref.vmax * k, acc: ref.acc * k * 1.05, grip: ref.grip * k, mass: clamp(c.mass, 0.8, 1.6), hp: 900 } }); }
    if (M.radio) npc('collegue', { name: 'Collègue', ...BLANC, car: NPC.police, siren: true, stats: { ...ref, mass: 1.35, hp: 900 }, brain: collegue }); trafic(city ? 7 : 4);
    Object.assign(rules, { goal: 'police', dur: (T === 'arret' ? 95 : [80, 90, 95, 105][l]) + (M.helico ? 30 : 0), prise: M.pare ? 1.5 : 1, tenue: M.pare ? 1.3 : 1 }); if (M.grappin) { x.special = true; P.arme = 'harpon'; P.mines = 4; }
  } else if (T === 'radar') { trafic(13); rules.service = { type: 'radar', n: [5, 6, 7, 8][l], dur: [85, 85, 85, 90][l], portee: M.jumelles ? 58 : 40, vif: M.jumelles ? 1.5 : 1 }; }
  else if (T === 'urgence') { trafic(8); Object.assign(rules, { goal: 'colis', colis: 'fragile', stops: [3, 4, 4, 5][l], mots: ['Livré à temps', 'Le chirurgien te doit un café'] }); }
  else if (T === 'escorte') {
    P.s0 = 8; P.o0 = -2.6; const lourd = racerById('fourgon'); npc('convoi', { name: 'Blindé', color: '#3a4350', color2: '#e5a91c', car: { ...NPC.lourd, body: 'van', id: 'npc-van', len: lourd.len * 1.1, wid: lourd.wid * 1.08 }, s0: 24, o0: 0, stats: { ...ref, vmax: 24, mass: 3.4, hp: 900 } });
    const n = [2, 3, 3, 4][l]; for (let i = 0; i < n; i++) { const c = racerById(R.pick(['gtv8', 'rs', 'route8', 'gtita', 'sept'])); npc('bandit', { name: ['Le Grand', 'Le Petit', 'Le Muet', 'Le Neveu'][i], color: '#24262b', color2: '#c3271b', car: c, stats: { ...ref, vmax: ref.vmax * [0.9, 0.94, 0.98, 1.02][l], acc: ref.acc * 1.05, mass: clamp(c.mass, 0.8, 1.5), hp: 900 } }); }
    rules.service = { type: 'escorte', metres: 1500, vagues: [[[0.12, 1], [0.38, 1], [0.66, 2]], [[0.1, 1], [0.32, 2], [0.66, 2]], [[0.08, 2], [0.36, 2], [0.68, 3]], [[0.08, 2], [0.3, 3], [0.55, 2], [0.76, 4]]][l], dur: [0.8, 0.95, 1.1, 1.2][l], force: M.pare ? 1.5 : 1 };
  } else {
    P.s0 = 6; const c = racerById(R.pick(['gtita', 'route8', 'rs', 'sept', 'gtv8'])), s = fightStats(c, {}, big); npc('eleve', { name: 'Suspect', color: R.pick(Object.values(TRAITS.coul.v))[1], car: c, s0: 34, o0: 0, stats: { ...s, vmax: [16.5, 18, 19.5, 21][l], acc: Math.max(s.acc, 14), grip: Math.max(s.grip, 26), hp: 900 } });
    rules.goal = 'service'; rules.service = { type: 'filature', max: 130, libre: true, ref: 60, suivre: { t: [24, 28, 32, 36][l], de: [9, 10, 11, 12][l], a: [44, 40, 37, 34][l] }, vue: M && G.car === 'electrique' ? 0.5 : 1 };
  }
  return { track: j.place, E, nuit: j.nuit || false, opts: { ...x, rules } };
}

// --- relire un état enregistré, d'où qu'il vienne -------------------------------------------------------------
export function bilan(G) { const ok = G.faits.filter((f) => f.ok).length; return { services: G.n, reussis: G.reu, arrets: G.arr, affaires: G.faits.length, resolues: ok }; }
export function cleanGendarme(o) {
  if (!o || typeof o !== 'object' || !o.aff) return null; const n = (v, d = 0) => (Number.isFinite(+v) && v !== null ? Math.max(0, Math.round(+v)) : d), G = { v: 1, seed: n(o.seed, 1) || 1, xp: n(o.xp), dot: n(o.dot), n: n(o.n), reu: n(o.reu), arr: n(o.arr) };
  G.parc = Object.keys(PARC).filter((k) => k === 'patrouille' || (Array.isArray(o.parc) && o.parc.includes(k))); G.car = G.parc.includes(o.car) ? o.car : 'patrouille'; G.mat = Object.fromEntries(Object.keys(MATERIEL).filter((k) => o.mat?.[k]).map((k) => [k, true]));
  G.faits = (Array.isArray(o.faits) ? o.faits : []).filter((f) => f && affaire(f.id)).slice(-60).map((f) => ({ id: f.id, ok: !!f.ok, j: n(f.j), qui: GENS.some((g) => g[0] === f.qui) ? f.qui : GENS[0][0] })); G.t = n(o.t);
  const a = o.aff, bon = affaire(a.id) && Array.isArray(a.sus) && a.sus.length === 6 && a.sus.every((s) => s && GENS.some((g) => g[0] === s.g) && K.every((k) => V[k].includes(s[k]))) && a.qui >= 0 && a.qui < 6; if (!bon) { ouvrir(G); return G; }
  const rang = (i) => Number.isInteger(i) && i >= 0 && i < 6; G.aff = { id: a.id, sus: a.sus.map((s) => ({ g: s.g, engin: s.engin, coul: s.coul, lieu: s.lieu, signe: s.signe })), qui: a.qui, jour: n(a.jour), ind: (Array.isArray(a.ind) ? a.ind : []).filter((d) => d && K.includes(d.k) && (d.v === null || V[d.k].includes(d.v))).slice(0, 9).map((d) => ({ k: d.k, v: d.v, oui: !!d.oui })), out: [...new Set((Array.isArray(a.out) ? a.out : []).filter(rang))].slice(0, 5), jobs: [], rate: n(a.rate), acc: rang(a.acc) ? a.acc : null }; journee(G); return G;
}
