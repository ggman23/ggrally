// Trophées : le cahier des compteurs, les trois défis de chaque circuit, et la centaine de succès. Logique pure.
import { rng, hashStr } from './util.js';
import { placeById, placesOf } from './data/places.js';
import { racerById, kmhDe } from './data/race.js';
import { SUCCES, PRIMES, PALIERS_T, succesById } from './data/trophees.js';

const base = (l) => String(l || '').replace(/~.*$/, ''), NOMBRES = ['n', 'fin', 'km', 'vm', 'vic', 'pod', 'prop', 'vprop', 'vsb', 'tp', 'nuit', 'pluie', 'orage', 'inv', 'ret', 'der', 'tete', 'or', 'sauts', 'air', 'gl', 'maxch', 'maxar', 'photo', 'suite'], TABLES_T = ['li', 'lv', 'en', 'ev', 'mo'];
export const neufs = () => ({ ...Object.fromEntries(NOMBRES.map((k) => [k, 0])), ...Object.fromEntries(TABLES_T.map((k) => [k, {}])) });
export const tro = (p) => (p.tro ||= { c: neufs(), ok: {}, d: {}, dep: 0 });

// --- trois défis par circuit : un facile, un sérieux, un dur, toujours les mêmes ---------------
export const CATS_D = ['ferraille', 'dur', 'f1', 'legende', 'rallye', 'raid', 'glace', 'kart', 'fourche'], PRIME_D = [300, 600, 1200], PRIME_T = 1500;
const G = (f) => f.course && f.gagne, DEFIS = {
  podium: ['Monter sur le podium', (f) => f.course && f.pos > 0 && f.pos <= 3], medaille: ['Une médaille au chrono, n\'importe laquelle', (f) => f.mode === 'tt' && f.medaille >= 0 && f.medaille < 3], tour: ['Boucler un tour sans rien toucher', (f, w) => !!w && w.propres > 0],
  gagne: ['Gagner', G], boost: ['Finir sur le podium sans toucher au boost', (f, w) => f.course && f.pos > 0 && f.pos <= 3 && w && !w.boost], inverse: ['Gagner à l\'envers', (f) => G(f) && f.inv], pluie: ['Gagner sous la pluie', (f) => G(f) && ['pluie', 'averses', 'tempete'].includes(f.meteo)],
  or: ['L\'or au chrono', (f) => f.mode === 'tt' && f.medaille === 0], propre: ['Gagner sans toucher personne', (f, w) => G(f) && w?.propre], retour: ['Gagner après avoir roulé dernier', (f, w) => G(f) && w && w.pire >= f.nb], petite: ['Gagner avec une voiture de tous les jours', (f) => G(f) && f.classe === 'route'], large: ['Gagner avec trois secondes d\'avance', (f) => G(f) && f.ecart >= 3],
};
const memo = {};
const vrai = (id) => !!placeById(id) && !placeById(id).cumul; // un cumul n'est pas un lieu de plus
export function defisDe(id) { id = base(id); const pl = placeById(id); if (!pl || !CATS_D.includes(pl.cat)) return []; return (memo[id] ||= (() => { const R = rng(hashStr('defis/' + id) >>> 1); return [R.pick(['podium', 'medaille', 'tour']), R.pick(pl.cat === 'raid' ? ['gagne', 'boost', 'inverse'] : ['gagne', 'boost', 'inverse', 'pluie']), R.pick(['or', 'propre', 'retour', 'petite', 'large'])]; })()).map((k) => DEFIS[k][0]); }
export const etatD = (p, id) => p.tro?.d[base(id)] || 0;
export const circuitsD = () => CATS_D.flatMap((c) => placesOf(c));
export function totalD(p) { const d = p.tro?.d || {}; let n = 0, c = 0; for (const v of Object.values(d)) { n += (v & 1) + ((v >> 1) & 1) + ((v >> 2) & 1); c += v === 7; } return { n, c, sur: circuitsD().length }; }

// --- après une partie -------------------------------------------------------------------------
// f = ce que `suivre` retient, complété par la course ; w = le témoin ; k = la carrière
export function completer(f, r) {
  const p = r?.player, O = r?.order || [], q = O[1], c = racerById(f.car); return { ...f, lieu: base(f.lieu), engin: c?.base || String(f.car).replace(/^c-/, ''), classe: c?.cls, inv: !!r?.track?.reverse, nb: r?.racers?.length || 0, course: (r?.racers?.length || 0) >= 4 && f.pos > 0, ecart: O[0] === p && p?.finished && q ? (q.finished ? q.finishTime - p.finishTime : (p.prog - q.prog) / Math.max(8, q.vf || 0)) : -1 };
}
export function compter(p, f, w = null, vmax = 0) {
  const c = tro(p).c, un = (t, k) => { if (k) t[k] = (t[k] || 0) + 1; }; c.n++; if (w) { c.km += w.km / 1000; c.tp += w.propres; c.sauts += w.sauts; c.air += w.air; c.gl += w.glisse; c.tete += f.course ? w.tete : 0; if (vmax > c.vm) c.vm = Math.round(vmax); } if (f.lieu && f.mode === 'defi') c.suite = Math.max(c.suite, p.defi?.suite || 0); c.suite = Math.max(c.suite, p.defi?.suite || 0);
  if (!f.fini) return c; c.fin++; un(c.li, vrai(f.lieu) ? f.lieu : ''); un(c.en, racerById(f.engin) ? f.engin : ''); if (f.medaille === 0) c.or++; if (f.pos > 0 && f.pos <= 3) c.pod++; if (f.course && f.pos === f.nb) c.der++;
  if (w) { if (f.course && w.propre && w.t > 25) c.prop++; c.maxch = Math.max(c.maxch, w.chocs + w.touches); c.maxar = Math.max(c.maxar, Math.round(w.marche)); }
  if (f.gagne) { c.vic++; un(c.mo, f.mode); un(c.ev, racerById(f.engin) ? f.engin : ''); if (f.course) { un(c.lv, vrai(f.lieu) ? f.lieu : ''); if (f.heure === 'nuit') c.nuit++; if (['pluie', 'averses', 'tempete'].includes(f.meteo)) c.pluie++; if (f.meteo === 'tempete') c.orage++; if (f.inv) c.inv++; if (w?.propre && w.t > 25) c.vprop++; if (w && !w.boost && w.t > 25) c.vsb++; if (w && w.pire >= f.nb) c.ret++; if (f.ecart >= 0 && f.ecart < 0.1) c.photo++; } }
  return c;
}
export function noterDefis(p, f, w) {
  const T = tro(p), id = f.lieu, L = defisDe(id); if (!L.length || !f.fini) return null; const K = memo[id], av = T.d[id] || 0; let v = av, prime = 0; const neuf = []; K.forEach((k, i) => { if (!(v & (1 << i)) && DEFIS[k][1](f, w)) { v |= 1 << i; prime += PRIME_D[i]; neuf.push(L[i]); } }); if (v === av) return null;
  if (v === 7) prime += PRIME_T; T.d[id] = v; p.cash += prime; return { k: 'defi', lieu: id, neuf, v, prime };
}
export const contexte = (p, k = null) => ({ p, t: tro(p).c, d: tro(p).d, k });
export const valeur = (s, c) => { let v = 0; try { v = s.v(c); } catch { v = 0; } return Math.max(0, Math.min(s.but, Number.isFinite(v) ? v : 0)); };
export const nbSucces = (p) => Object.keys(p.tro?.ok || {}).length;
// les succès qui viennent d'être gagnés ; ils sont payés une fois pour toutes
export function verifierT(p, k = null) {
  const T = tro(p), c = contexte(p, k), L = [], av = nbSucces(p); for (const s of SUCCES) if (!T.ok[s.id] && valeur(s, c) >= s.but) { T.ok[s.id] = Math.round(Date.now() / 1000); p.cash += PRIMES[s.r]; L.push({ k: 'succes', s, prime: PRIMES[s.r] }); } const ap = nbSucces(p); for (const q of PALIERS_T) if (av < q.n && ap >= q.n) L.push({ k: 'palier', q }); if (L.length) p.t = Date.now(); return L;
}
// une décoration de palier est-elle gagnée ?
export function ouverteT(p, genre, v) { const q = PALIERS_T.find((e) => e.k[0] === genre && e.k[1] === v); return !q || nbSucces(p) >= q.n; }
export const vitesse = (car, w) => (w?.vmax || 0) * kmhDe(racerById(car), !!w?.r?.track?.big);

// --- profil ------------------------------------------------------------------------------------
const num = (v) => (Number.isFinite(v) && v > 0 ? v : 0), obj = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? o : {});
export function cleanTro(o) {
  o = obj(o); const c = neufs(), q = obj(o.c), ids = (t, ok) => Object.fromEntries(Object.entries(obj(t)).filter(([k, v]) => ok(k) && num(v)).map(([k, v]) => [k, Math.round(num(v))])); for (const k of NOMBRES) c[k] = num(q[k]); c.li = ids(q.li, placeById); c.lv = ids(q.lv, placeById); c.en = ids(q.en, racerById); c.ev = ids(q.ev, racerById); c.mo = ids(q.mo, (k) => /^[a-z]{2,12}$/.test(k));
  return { c, ok: ids(o.ok, succesById), d: Object.fromEntries(Object.entries(obj(o.d)).filter(([k, v]) => defisDe(k).length && Number.isInteger(v) && v > 0 && v < 8)) };
}
// deux appareils : le plus grand de chaque compteur, tous les succès et tous les défis
export function joindreTro(a, b) { a = cleanTro(a); b = cleanTro(b); const c = neufs(); for (const k of NOMBRES) c[k] = Math.max(a.c[k], b.c[k]); for (const k of TABLES_T) for (const t of [a.c[k], b.c[k]]) for (const [q, v] of Object.entries(t)) c[k][q] = Math.max(c[k][q] || 0, v); const d = { ...a.d }; for (const [k, v] of Object.entries(b.d)) d[k] = (d[k] || 0) | v; const ok = { ...b.ok }; for (const [k, v] of Object.entries(a.ok)) ok[k] = ok[k] ? Math.min(ok[k], v) : v; return { c, ok, d }; }
