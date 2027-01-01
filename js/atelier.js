// Garage personnel : voitures montées pièce par pièce, occasions, marchandage, ferrailleur.
// Logique pure, sans affichage. Une voiture : { id, m (châssis), name, p (pièces), tole, look, paye, t }.
// Une pièce montée ou en rayon : [modèle, état de 0 à 1].
import { clamp, rng, hashStr } from './util.js';
import { DE_LEGENDE, MOTEURS, CURIEUX, PRIX, RAYON, POSTES, MOTIFS, AUTOCOLLANTS, ZONES, TEINTES, NEONS, JANTES } from './data/pieces.js';
import { ALL, FERRAILLE, racerById, raceStats, fightStats, kmhDe, setGarage } from './data/race.js';
import { effets, cleanVie } from './carnet.js';
import { engageeA } from './attente.js';

export const PLACES_GARAGE = 12, PLACES_STOCK = 40;
const SANS_AILE = ['formula', 'formula80', 'formula72', 'formula04', 'moto', 'sidecar', 'torpedo', 'gp12', 'gp36', 'aeroglisseur', 'motoneige', 'dameuse', 'quad', 'agricole', 'tuktuk', 'golfette', 'fenwick', 'tondeuse'], pc = (v) => Math.round(v / 10) * 10, N = (v, d) => (Number.isFinite(v) ? v : d);
const base = (m) => ALL.find((c) => c.id === m);
// les karts se louent au karting : ils ne s'achètent pas, et n'ont ni pièces ni atelier
export const EN_VENTE = ALL.filter((c) => c.cls !== 'kart');
export const postes = (m) => Object.keys(POSTES).filter((s) => s !== 'aile' || !SANS_AILE.includes(base(m).body));
export const pieceDe = (s, k) => (s === 'moteur' ? MOTEURS[k] && { name: MOTEURS[k][3], ch: MOTEURS[k][0], kg: MOTEURS[k][1] } : RAYON[s]?.[k]);
export const nomPiece = (s, k) => pieceDe(s, k)?.name || 'Rien';

// --- prix ---------------------------------------------------------------------
export const prixPiece = (s, k) => (s !== 'moteur' ? RAYON[s][k].prix : k === 'reacteur' ? 58000 : k === 'tondeuse' ? 250 : pc(450 + 3.1 * MOTEURS[k][0] ** 1.35));
export const chassis = (m) => pc(Math.max(PRIX[m] * 0.32, PRIX[m] - prixPiece('moteur', m) - 500));
const usure = (u) => 0.3 + 0.7 * u;
export const valPiece = (s, [k, u]) => pc(prixPiece(s, k) * usure(u) * 0.5);
export const cote = (c) => pc(chassis(c.m) * (0.22 + 0.5 * c.tole) + Object.entries(c.p).reduce((v, [s, q]) => v + (q ? valPiece(s, q) : 0), 0));
export const neuf = (m) => chassis(m) + prixPiece('moteur', m) + 500;
export const reprise = (c) => pc(cote(c) * 0.8);
export const prixTole = (c) => (c.tole > 0.995 ? 0 : Math.max(20, pc(chassis(c.m) * 0.3 * (1 - c.tole))));
export const prixRemise = (s, [k, u]) => (u > 0.995 ? 0 : Math.max(20, pc(prixPiece(s, k) * 0.45 * (1 - u))));
export const prixTotal = (c) => prixTole(c) + Object.entries(c.p).reduce((v, [s, q]) => v + (q ? prixRemise(s, q) : 0), 0);
export const etat = (c) => { const L = [c.tole, c.tole, ...Object.entries(c.p).map(([s, q]) => (!q ? 0 : prixPiece(s, q[0]) ? q[1] : null)).filter((v) => v !== null)]; return L.reduce((a, b) => a + b, 0) / L.length; };

// --- conduite -------------------------------------------------------------------
// Rapport de chaque qualité avec celle de l'engin d'origine.
export function bilan(c) {
  const B = base(c.m), [ch0, me0, n0] = MOTEURS[c.m], q = (s) => (c.p[s] && RAYON[s][c.p[s][0]]) || {}, u = (s) => c.p[s]?.[1] ?? 1, [ch, me, nf] = MOTEURS[c.p.moteur?.[0]] || [1, 0, 1];
  const R = q('roues'), F = q('freins'), A = q('aile'), D = q('blinde'), I = q('nitro'), kg0 = B.mass * 1000, E = effets(c), kg = Math.max(kg0 * 0.4, kg0 - me0 + me + [R, F, A, D, I].reduce((s, e) => s + (e.kg || 0), 0)), P = ch * (0.78 + 0.22 * u('moteur')), lourd = kg0 / kg;
  const r0 = raceStats(B, {}, true), pointe = r0.vmax * kmhDe(B, true), g = (R.g || 1) * (0.93 + 0.07 * u('roues')) * lourd ** 0.22 * E.g, av = Math.max(1, (0.98 * r0.grip * g) / r0.acc);
  return {
    v: clamp((P / ch0) ** 0.33 * (R.v || 1) * (A.v || 1) * (0.97 + 0.03 * c.tole) * E.v, 46 / pointe, 400 / pointe), a: clamp(((P * nf) / (ch0 * n0) * lourd) ** 0.72 * (R.a || 1) * E.a, 0.2, av), g, b: E.b * (F.b || 1) * (0.86 + 0.14 * u('freins')) * lourd ** 0.2,
    df: A.df || 0, off: clamp((B.off || 0) + (R.off || 0) + E.off, 0, 1), hp: E.hp * (D.hp || 1) * (0.7 + 0.3 * c.tole), mass: kg / kg0, nit: (I.nit || 1) * E.nit, ch: Math.round(P), kg: Math.round(kg),
  };
}
export const roulante = (c) => !!c.p.moteur && !!c.p.roues;
// Voiture prête pour le reste du jeu : mêmes champs qu'un engin du catalogue.
export function deriver(c) { const B = base(c.m); const k = bilan(c); return { ...B, id: c.id, name: c.name, maker: `${B.name}, ${k.ch} ch`, blurb: nomPiece('moteur', c.p.moteur?.[0]), off: k.off, k, base: c.m, son: c.p.moteur?.[0] || c.m, look: c.look, pieces: Object.fromEntries(Object.entries(c.p).map(([s, q]) => [s, q?.[0] || null])), tole: c.tole }; }
// Voiture de carrière : prêtée aux autres modes telle qu'elle est.
function carriere(B, c) { const id = 'c-' + B.id, moi = c?.car === B.id; if (!moi) return { ...B, id, base: B.id }; const u = c.up; return { ...B, id, base: B.id, maker: 'Ta voiture de carrière', look: { c1: c.color, c2: c.color2, pat: c.pattern, num: c.num, ...(c.look || {}) }, carriere: true, k: { v: (1 + 0.035 * u.engine) / 1.07, a: (1 + 0.075 * u.engine) / 1.15, g: (1 + 0.065 * u.tires) / 1.13, b: 1, df: 0, off: B.off, hp: (1 + 0.24 * u.armor) / 1.48, mass: (1 + 0.05 * u.armor) / 1.1, nit: 1 } }; }
export function brancher(p, c) { setGarage([...p.cars.filter(roulante).map(deriver), ...FERRAILLE.map((B) => carriere(B, c))]); }
// Indice de performance : pointe, reprises, tenue, freins, ramenés à la monoplace (1000).
export function indice(car) { const s = raceStats(car, {}, true); return Math.round(330 * (s.vmax * kmhDe(car, true)) / 342 + 260 * s.acc / 15.75 + 270 * (s.grip * (1 + 0.35 * (s.df || 0))) / (19.8 * 1.28) + 140 * s.brk / 42.9); }

// --- lecture d'une sauvegarde -----------------------------------------------------
const couleur = (v, d) => (/^#[0-9a-f]{6}$/i.test(v) ? v : d), dans = (o, v, d) => (Object.hasOwn(o, v) ? v : d);
export const LOOK0 = { c1: '#d9280f', c2: '#f3efe6', pat: 'uni', num: 9, jante: '', neon: '', plaque: '', st: [] };
export function cleanLook(l) { const o = l && typeof l === 'object' ? l : {}; return { c1: couleur(o.c1, LOOK0.c1), c2: couleur(o.c2, LOOK0.c2), pat: dans(MOTIFS, o.pat, 'uni'), num: clamp(N(o.num, 9) | 0, 0, 99), jante: dans(JANTES, o.jante, ''), neon: dans(NEONS, o.neon, ''), plaque: String(o.plaque || '').toUpperCase().replace(/[^A-Z0-9·\- ]/g, '').slice(0, 8), st: (Array.isArray(o.st) ? o.st : []).filter((s) => s && AUTOCOLLANTS[s.k] && ZONES[s.z]).slice(0, 6).map((s) => ({ k: s.k, z: s.z, c: couleur(s.c, '#f3efe6'), t: clamp(N(s.t, 1), 0.5, 1.6), d: clamp(N(s.d, 0), -1, 1) })) }; }
const cleanQ = (s, q) => (Array.isArray(q) && pieceDe(s, q[0]) ? [q[0], clamp(N(q[1], 1), 0.02, 1)] : null);
const ORIGINE = { roues: 'serie', freins: 'serie', aile: 'rien', blinde: 'rien', nitro: 'rien' };
export function cleanCar(c) {
  if (!c || typeof c !== 'object' || !/^g-[\w-]{1,24}$/.test(c.id) || !PRIX[c.m] || !base(c.m)) return null; const p = {};
  for (const s of postes(c.m)) p[s] = cleanQ(s, c.p?.[s]) || (s === 'moteur' || s === 'roues' ? null : [ORIGINE[s], 1]);
  return { id: c.id, m: c.m, name: String(c.name || base(c.m).name).slice(0, 18), p, tole: clamp(N(c.tole, 1), 0.02, 1), look: cleanLook(c.look), paye: Math.max(0, N(c.paye, 0)), t: N(c.t, 0), ...(c.vie ? { vie: cleanVie(c.vie) } : {}) };
}
export const cleanStock = (L) => (Array.isArray(L) ? L : []).map((e) => { const q = e && POSTES[e.s] && cleanQ(e.s, [e.k, e.u]); return q && prixPiece(e.s, q[0]) ? { id: String(e.id || uid('q')).slice(0, 24), s: e.s, k: q[0], u: q[1] } : null; }).filter(Boolean).slice(0, PLACES_STOCK);

// --- gestes d'atelier ----------------------------------------------------------------
let ser = 0; export const uid = (k) => k + Date.now().toString(36) + (ser = (ser + 1) % 1296).toString(36) + Math.floor(Math.random() * 1296).toString(36);
const payer = (p, v) => { if (!(v >= 0) || p.cash < v) return false; p.cash -= v; p.t = Date.now(); return true; }, touche = (p, c) => { c.t = p.t = Date.now(); };
export const monAuto = (p, id) => p.cars.find((c) => c.id === id);
export const neuve = (m, look) => ({ id: uid('g-'), m, name: base(m).name, p: Object.fromEntries(postes(m).map((s) => [s, [s === 'moteur' ? m : ORIGINE[s], 1]])), tole: 1, look: cleanLook(look), paye: 0, t: Date.now() });
const ranger = (p, c, v) => { if (p.cars.length >= PLACES_GARAGE || !payer(p, v)) return null; c.paye = v; p.cars.unshift(c); touche(p, c); return c; };
// Commande : châssis nu, ou engin complet.
export function commander(p, m, nu, look) { if (!EN_VENTE.some((c) => c.id === m)) return null; const c = neuve(m, look); if (nu) { c.p.moteur = null; c.p.roues = null; } return ranger(p, c, nu ? chassis(m) + 200 : neuf(m)); }
const poser = (p, s, q) => { if (q && prixPiece(s, q[0]) && p.stock.length < PLACES_STOCK) p.stock.unshift({ id: uid('q'), s, k: q[0], u: q[1] }); };
// Monte une pièce neuve du catalogue ; l'ancienne part en réserve.
export function monterNeuf(p, id, s, k) { const c = monAuto(p, id); if (!c || !postes(c.m).includes(s) || !pieceDe(s, k) || (c.p[s]?.[0] === k && c.p[s][1] > 0.995) || !payer(p, prixPiece(s, k))) return false; poser(p, s, c.p[s]); c.p[s] = [k, 1]; touche(p, c); return true; }
export function monterStock(p, id, qid) { const c = monAuto(p, id), i = p.stock.findIndex((q) => q.id === qid); if (!c || i < 0 || !postes(c.m).includes(p.stock[i].s)) return false; const [q] = p.stock.splice(i, 1), old = c.p[q.s]; c.p[q.s] = [q.k, q.u]; poser(p, q.s, old); touche(p, c); return true; }
export function retaper(p, id, s) { const c = monAuto(p, id); if (!c) return false; if (s === 'tout') { const v = prixTotal(c); if (!v || !payer(p, v)) return false; c.tole = 1; for (const q of Object.values(c.p)) if (q) q[1] = 1; } else if (s === 'tole') { const v = prixTole(c); if (!v || !payer(p, v)) return false; c.tole = 1; } else { const q = c.p[s], v = q ? prixRemise(s, q) : 0; if (!v || !payer(p, v)) return false; q[1] = 1; } touche(p, c); return true; }
export const engagee = (p, id) => p.champ?.car === id || p.chrono?.car === id || engageeA(p, id);
// La voiture s'en va : ses formules reprennent l'engin d'origine, ses records partent avec elle.
function sortir(p, id) { const c = monAuto(p, id); p.cars = p.cars.filter((q) => q.id !== id); p.gone[id] = Date.now(); for (const q of p.mixes) if (q.mix.car === id) q.mix = { ...q.mix, car: c.m }; for (const k of Object.keys(p.rec)) if (k.split('|')[2] === id) delete p.rec[k]; for (const k of Object.keys(p.adr)) if (k.split('|')[1] === id) delete p.adr[k]; for (const k of Object.keys(p.best)) if (k.split('/').includes(id)) delete p.best[k]; p.t = Date.now(); return c; }
export function vendre(p, id) { const c = monAuto(p, id); if (!c || engagee(p, id)) return 0; const v = reprise(c); sortir(p, id); p.cash += v; return v; }
export function demonter(p, id) { const c = monAuto(p, id); if (!c || engagee(p, id)) return 0; const v = pc(chassis(c.m) * 0.08); sortir(p, id); for (const [s, q] of Object.entries(c.p)) poser(p, s, q); p.cash += v; return v || 1; }
export function vendrePiece(p, qid) { const q = p.stock.find((e) => e.id === qid); if (!q) return 0; p.stock = p.stock.filter((e) => e !== q); const v = Math.max(10, pc(valPiece(q.s, [q.k, q.u]) * 0.85)); p.cash += v; p.t = Date.now(); return v; }
export function virer(car, p, v) { v = Math.min(Math.floor(v), car?.cash || 0); if (!(v > 0)) return 0; car.cash -= v; p.cash += v; car.t = p.t = Date.now(); return v; }

// --- occasions -----------------------------------------------------------------------
// sol : plancher de négociation, pat : patience, vice : risque de vice caché, m : prix demandé face à la cote.
export const VENDEURS = {
  presse: { name: 'Vendeur pressé', sol: 0.79, pat: 4, vice: 0.15, m: [1.0, 1.15], dit: ['Je pars à l\'étranger demain. Enfin, bientôt.', 'Il me faut la place dans le garage avant ce soir.', 'Cause bébé. Le troisième.'] },
  mamie: { name: 'Première main', sol: 0.9, pat: 4, vice: 0, m: [0.98, 1.12], dit: ['Elle n\'a servi que pour aller au marché, le dimanche.', 'Toujours dormi au garage, sous une couverture.', 'Carnet d\'entretien complet, avec des petits cœurs.'] },
  louche: { name: 'Vendeur louche', sol: 0.74, pat: 3, vice: 0.75, m: [0.86, 1.02], dit: ['Aucun bruit. Enfin, aucun nouveau.', 'Les papiers arrivent. L\'essai, c\'est pas possible.', 'Regarde pas dessous, tu vas te salir.'] },
  passion: { name: 'Collectionneur', sol: 0.86, pat: 3, vice: 0.05, m: [1.12, 1.32], dit: ['Je cherche quelqu\'un qui la mérite.', 'Chaque vis a été changée. Je peux te les présenter.', 'Baisser le prix ? Tu baisserais celui d\'un tableau, toi ?'] },
  marchand: { name: 'Marchand', sol: 0.9, pat: 5, vice: 0.1, m: [1.12, 1.24], dit: ['Révisée, garantie jusqu\'au bout de la rue.', 'Une affaire. C\'est toujours une affaire.', 'À ce prix-là, je perds de l\'argent. Demande à ma femme.'] },
  dur: { name: 'Dur en affaires', sol: 0.93, pat: 2, vice: 0.1, m: [0.98, 1.1], dit: ['Prix ferme. Presque.', 'Pas sérieux s\'abstenir.', 'J\'ai déjà refusé mieux.'] },
};
export const jourDe = (d = new Date()) => Math.floor((d.getTime() - d.getTimezoneOffset() * 6e4) / 864e5), semaineDe = (j) => Math.floor((j + 3) / 7);
const LOTS = [['deuche', 'clea', 'puce', 'fourgon', 'remorque', 'glaces', 'torpedo', 'traction', 'sept'], ['route8', 'mistral', 'taureau', 'moto', 'sidecar', 'bus', 'moisson', 'ailerons', 'rs', 'patrouille', 'berlinette', 'pompier'], ['baronne', 'buggy', 'raid4', 'craid', 'tracteur', 'orage', 'junior', 'wrc', 'groupeb', 'gtv8', 'gtita', 'gt9'], ['bolide36', 'leviathan', 'groupec', 'hyper', 'turbo86', 'mono']];
// les engins de la 5.3 n'arrivent dans les annonces qu'à partir du 4 janvier 2027 : celles d'avant ne bougent pas
const NEUFS = [['golfette', 'tuktuk', 'tondeuse'], ['quad', 'agricole', 'fenwick', 'motoneige'], ['aeroglisseur', 'dameuse', 'electrique'], []], LUNDI = semaineDe(20457 + 365), LOTS2 = LOTS.map((L, i) => [...L, ...NEUFS[i]]), INEDITS = new Set(NEUFS.flat().filter((k) => k !== 'tondeuse'));
const lots = (w) => (w >= LUNDI ? LOTS2 : LOTS), moteursDe = (w) => Object.keys(MOTEURS).filter((k) => !DE_LEGENDE.has(k) && (w >= LUNDI || !INEDITS.has(k)));
const robe = (R) => ({ c1: R.pick(TEINTES), c2: R.pick(['#f3efe6', '#17181a', ...TEINTES]), pat: R() < 0.45 ? 'uni' : R.pick(Object.keys(MOTIFS)), num: R.int(1, 98), jante: R() < 0.7 ? '' : R.pick(Object.keys(JANTES)) });
function annonce(id, R, lot, w) {
  const m = R.pick(lots(w)[lot]), vk = R.pick(Object.keys(VENDEURS)), V = VENDEURS[vk], c = neuve(m, robe(R)), age = R.range(0.25, 0.95), q = () => clamp(age + R.range(-0.18, 0.18), 0.12, 0.98); c.id = 'g-' + id; c.t = 0; c.tole = q();
  for (const s of Object.keys(c.p)) c.p[s][1] = prixPiece(s, c.p[s][0]) ? q() : 1;
  const greffe = R() < 0.34; if (greffe) { const L = moteursDe(w).filter((k) => k !== m && k !== 'reacteur' && prixPiece('moteur', k) < PRIX[m] * 1.3 + 3000); c.p.moteur[0] = R.pick(L); if (R() < 0.5) c.p.roues[0] = R.pick(Object.keys(RAYON.roues)); if (c.p.aile && R() < 0.4) c.p.aile[0] = R.pick(['becquet', 'aileron']); }
  // l'annonce peut mentir : l'état annoncé n'est pas toujours l'état réel
  const dit = { tole: c.tole, ...Object.fromEntries(Object.entries(c.p).map(([s, e]) => [s, e[1]])) }, vices = []; if (R() < V.vice) { const s = R.pick(['moteur', 'moteur', 'freins', 'roues']), faux = clamp(dit[s] + R.range(0.1, 0.3), 0.7, 0.96); c.p[s][1] = R.range(0.08, 0.3); dit[s] = faux; vices.push(s); }
  const vu = { ...c, p: Object.fromEntries(Object.entries(c.p).map(([s, e]) => [s, [e[0], dit[s]]])) };
  return { id, v: vk, car: c, dit, vices, greffe, prix: Math.max(300, pc(cote(vu) * R.range(...V.m))), mot: R.pick(V.dit) };
}
export function epave(id, R, lot, w = 0) { const c = neuve(R.pick(lots(w)[lot]), robe(R)); c.id = 'g-' + id; c.t = 0; c.tole = R.range(0.06, 0.3); for (const s of Object.keys(c.p)) if (prixPiece(s, c.p[s][0])) c.p[s][1] = R.range(0.08, 0.55); if (R() < 0.55) c.p.moteur = null; if (R() < 0.4) c.p.roues = null; return { id, v: 'casse', car: c, dit: null, vices: [], prix: Math.max(200, pc(cote(c) * R.range(0.76, 0.94))), mot: R.pick(['Elle a dormi dans un étang. Trois étés.', 'Le compteur est faux, le reste aussi.', 'Une poule y a élu domicile. Elle part avec.', 'Il manque des choses. On ne sait plus lesquelles.', 'Roulait encore au siècle dernier.']) }; }
const memo = new Map(), garder = (k, f) => { if (!memo.has(k)) { if (memo.size > 24) memo.clear(); memo.set(k, f()); } return memo.get(k); };
// Six annonces par semaine, plus l'arrivage du jour. Chez le ferrailleur : trois épaves et dix pièces.
export const annonces = (j = jourDe()) => { const w = semaineDe(j); return [garder('j' + j, () => { const R = rng(hashStr('arrivage/' + j)); return { ...annonce('j' + j, R, R.pick([0, 1, 1, 2, 2, 3]), w), jour: true }; }), ...garder('w' + w, () => [0, 0, 1, 1, 2, 3].map((lot, i) => annonce(`w${w}-${i}`, rng(hashStr(`occasion/${w}/${i}`)), lot, w)))]; };
export const casse = (j = jourDe()) => { const w = semaineDe(j); return garder('c' + w, () => { const R = rng(hashStr('casse/' + w)), E = [0, 1, 2].map((lot, i) => epave(`e${w}-${i}`, rng(hashStr(`epave/${w}/${i}`)), lot, w)), Q = Array.from({ length: 10 }, (_, i) => { const s = i < 5 ? 'moteur' : R.pick(['roues', 'roues', 'freins', 'aile', 'blinde', 'nitro']), L = s === 'moteur' ? (i === 4 ? CURIEUX : moteursDe(w)) : Object.keys(RAYON[s]).filter((k) => RAYON[s][k].prix > 250), k = R.pick(L), u = R.range(0.2, 0.9); return { id: `q${w}-${i}`, s, k, u, prix: Math.max(60, pc(valPiece(s, [k, u]) * 1.25)) }; }); return { E, Q }; }); };

const suivi = (p, id) => (p.nego[id] ||= { n: 0 });
export const estVendue = (p, id) => !!p.nego[id]?.vendu, prixDe = (p, a) => p.nego[a.id]?.prix ?? a.prix, plancher = (a) => a.prix * VENDEURS[a.v].sol * rng(hashStr('sol/' + a.id)).range(0.97, 1.03);
export const peutOffrir = (p, a) => a.v !== 'casse' && !p.nego[a.id]?.fin;
// Marchandage. Réponses : 'oui' (vendu à ce prix), 'contre', 'ferme' (dernier prix), 'parti' (vexé, plus rien à vendre).
export function offrir(p, a, montant) {
  if (!peutOffrir(p, a)) return { r: 'ferme', prix: prixDe(p, a) }; const V = VENDEURS[a.v], q = suivi(p, a.id), sol = plancher(a), prix = prixDe(p, a), k = montant / sol; p.t = Date.now();
  if (montant >= Math.min(sol, prix)) { q.prix = pc(Math.min(montant, prix)); q.fin = 'oui'; return { r: 'oui', prix: q.prix }; }
  q.n += k < 0.74 ? 2 : 1; if (k < 0.6 && q.n >= V.pat) { q.fin = 'parti'; return { r: 'parti', prix }; }
  if (k >= 0.74) q.prix = Math.max(pc(sol), pc(prix - (prix - sol) * rng(hashStr(`contre/${a.id}/${q.n}`)).range(0.3, 0.6))); if (q.n >= V.pat) { q.fin = 'ferme'; return { r: 'ferme', prix: prixDe(p, a) }; }
  return { r: k < 0.74 ? 'non' : 'contre', prix: prixDe(p, a) };
}
export const prixControle = (a) => Math.max(80, pc(a.prix * 0.03));
export function controler(p, a) { const q = suivi(p, a.id); if (q.vu || !payer(p, prixControle(a))) return false; q.vu = 1; return true; }
export const vuDe = (p, a) => !!p.nego[a.id]?.vu || a.v === 'casse';
export function acheter(p, a) { const q = p.nego[a.id]; if (q?.vendu || q?.fin === 'parti') return null; const c = ranger(p, JSON.parse(JSON.stringify(a.car)), prixDe(p, a)); if (c) suivi(p, a.id).vendu = 1; return c; }
export function acheterPiece(p, q) { if (estVendue(p, q.id) || p.stock.length >= PLACES_STOCK || !payer(p, q.prix)) return false; suivi(p, q.id).vendu = 1; p.stock.unshift({ id: uid('q'), s: q.s, k: q.k, u: q.u }); return true; }
// On oublie les affaires des semaines passées.
export function cleanNego(o, j = jourDe()) { const w = semaineDe(j), n = {}; for (const [k, v] of Object.entries(o && typeof o === 'object' ? o : {})) { const m = /^(j|[weq])(\d+)(-\d+)?$/.exec(k); if (!m || !v || typeof v !== 'object' || (m[1] === 'j' ? +m[2] < j - 1 : +m[2] < w - 1)) continue; n[k] = { n: clamp(N(v.n, 0), 0, 9) }; if (N(v.prix, 0) > 0) n[k].prix = v.prix; if (['oui', 'ferme', 'parti'].includes(v.fin)) n[k].fin = v.fin; for (const q of ['vu', 'vendu']) if (v[q]) n[k][q] = 1; } return n; }
export { racerById, fightStats };
