// Le grand voyage : une seule longue course, d'étape en étape, à travers la Côte de Fer.
// Le temps, la tôle, la nitro et l'argent se gardent d'un relais à l'autre. Aucun rendu ici.
import { clamp, rng } from './util.js';
import { lapTime } from './ai.js';
import { fightStats, racerById } from './data/race.js';
import { rivalsFor } from './mix.js';
import { RADARS } from './data/monde.js';

// --- les relais : [nom, « vers… », ce qu'on y entend] ----------------------------------
export const RELAIS = {
  pizza: ['Port-Ferraille', 'Les mouettes, les grues, et ta voiture au milieu.'], loup: ['Le Bois du Loup', 'Il n\'y a pas de loup. Il y a beaucoup de traces.'], champignons: ['Bois-Dormant', 'Un village, deux cheminées, trois mille champignons.'], vaccins: ['Le Refuge', 'De la soupe, des chaussettes qui sèchent, et la neige à la fenêtre.'],
  phare: ['Le Phare', 'Le gardien n\'avait vu personne depuis mardi.'], aurore: ['L\'Observatoire', 'On y regarde les étoiles. Elles regardent la route.'], convoi: ['L\'Oasis', 'Trois palmiers, une pompe à essence, aucun reçu.'], veuve: ['Le Motel de la Veuve', 'Chambre libre. Toujours.'],
  anse: ['L\'Anse aux Épaves', 'La mer rend les voitures. Pas toujours les bonnes.'], camions: ['Fonte-les-Forges', 'Il pleut de la limaille. Parapluie conseillé.'], reine: ['Le Vieux Circuit', 'Les tribunes sont vides, mais elles applaudissent encore.'], presse: ['Saint-Bitume', 'Ici, même les églises ont une ligne de départ.'],
};
// une étape : arrivée, et deux routes, [nom, carrefours traversés]
const E = (a, ...R) => ({ a, R: R.map(([nom, p]) => ({ nom, P: p.split(' ') })) });
export const VOYAGES = [
  { id: 'viree', nom: 'La Virée', de: 'pizza', prix: [6000, 3500, 2000, 1000, 500], blurb: 'La boucle de l\'ouest : les bois, le col, la plaine et les usines. Une demi-douzaine de cafés suffit.', E: [
    E('champignons', ['Par les bois', 'pizza casino ouest loup greve oeufs champignons'], ['Par la nationale', 'pizza quartier caid pont presse garde soimeme champignons']),
    E('vaccins', ['Par la côte nord', 'champignons cap falaise patins vaccins'], ['Par le garde-chasse', 'champignons soimeme garde vaccins']),
    E('presse', ['Par la forêt', 'vaccins garde presse'], ['Par le col', 'vaccins yeti reine papy motard presse']),
    E('camions', ['Par les paddocks', 'presse motard papy gants camions'], ['Par la vieille gare', 'presse cent gants photo plan camions']),
    E('pizza', ['Par le canal', 'camions nitro boulot fournil caid quartier pizza'], ['Par les docks', 'camions gants cent pont caid avis monnaie papiers pizza'])] },
  { id: 'grand', nom: 'Le Grand Voyage', de: 'pizza', prix: [14000, 8500, 5000, 2500, 1200], blurb: 'Huit étapes, tous les climats. On part à l\'aube avec un pull, on arrive de nuit sans pare-chocs.', E: [
    E('champignons', ['Par les bois', 'pizza casino ouest loup descente tortillard soimeme champignons'], ['Par la nationale', 'pizza quartier caid pont presse garde soimeme champignons']),
    E('vaccins', ['Par la côte nord', 'champignons cap falaise patins vaccins'], ['Par le garde-chasse', 'champignons soimeme garde vaccins']),
    E('aurore', ['Par la digue', 'vaccins falaise patins digue eboulis aurore'], ['Par le blizzard', 'vaccins galerie deneigeuse yeti blizzard aurore']),
    E('convoi', ['Par la corniche', 'aurore pigeons pointe epi convoi'], ['Par le mur de sable', 'aurore pigeons contrebande mirage convoi']),
    E('veuve', ['Par les dunes', 'convoi mur contrebande mirage ramassage veuve'], ['Par la mer', 'convoi levant anse marais contremaitre veuve']),
    E('camions', ['Par les hauts fourneaux', 'veuve contremaitre marais quaisud aufeu camions'], ['Par la bretelle', 'veuve ramassage bretelle photo plan camions']),
    E('presse', ['Par le canal', 'camions nitro boulot fournil caid pont presse'], ['Par les paddocks', 'camions plan photo bretelle reine papy motard presse']),
    E('pizza', ['Par la nationale', 'presse cent pont caid avis monnaie papiers pizza'], ['Par les bois', 'presse garde bucherons descente loup ouest casino pizza'])] },
  { id: 'boucle', nom: 'La Boucle de Fer', de: 'pizza', prix: [26000, 16000, 9500, 5000, 2500], blurb: 'Douze étapes. Tout le pays, île comprise. Prévois un sandwich et un deuxième sandwich.', E: [
    E('loup', ['Par la corniche', 'pizza papiers monnaie quartier sortie casino ouest loup'], ['Par la forêt', 'pizza quartier caid pont presse garde bucherons descente loup']),
    E('champignons', ['Par la grève', 'loup greve oeufs champignons'], ['Par le tortillard', 'loup descente tortillard soimeme champignons']),
    E('phare', ['Par la côte nord', 'champignons cap falaise patins digue embarcadere calanque phare'], ['Par les cols', 'champignons soimeme garde vaccins patins digue embarcadere ressac phare']),
    E('aurore', ['Par la corniche', 'phare ressac embarcadere digue eboulis corniche pointe pigeons aurore'], ['Par la neige', 'phare calanque embarcadere digue patins deneigeuse eboulis aurore']),
    E('convoi', ['Par la pointe', 'aurore pigeons pointe epi convoi'], ['Par le mur de sable', 'aurore pigeons contrebande mirage convoi']),
    E('veuve', ['Par le ramassage', 'convoi mur contrebande mirage ramassage veuve'], ['Par l\'erg', 'convoi mirage erg veuve']),
    E('anse', ['Par le quai sud', 'veuve contremaitre aufeu quaisud marais anse'], ['Par le désert', 'veuve ramassage mirage erg anse']),
    E('camions', ['Par les quais', 'anse marais quaisud aufeu train nitro camions'], ['Par la photo', 'anse marais contremaitre plan photo gants camions']),
    E('reine', ['Par les paddocks', 'camions gants cent presse motard papy reine'], ['Par la bretelle', 'camions plan contremaitre veuve ramassage bretelle reine']),
    E('vaccins', ['Par la nationale', 'reine papy motard presse garde vaccins'], ['Par la glace', 'reine yeti deneigeuse patins vaccins']),
    E('presse', ['Par la forêt', 'vaccins falaise cap champignons soimeme garde presse'], ['Par le col', 'vaccins yeti reine papy gants cent presse']),
    E('pizza', ['Par le canal', 'presse pont caid fournil avis monnaie papiers pizza'], ['Par les bois', 'presse garde bucherons descente loup ouest casino pizza'])] },
];
export const voyageById = (id) => VOYAGES.find((v) => v.id === id);
export const NIVEAUX = ['Promenade', 'Sérieux', 'Coriace'];
export const PNEUS = { route: ['Route', 'Collent au bitume, patinent ailleurs.', 1.05, -0.22], mixte: ['Mixtes', 'Bons partout, parfaits nulle part.', 1, 0], crampons: ['Crampons', 'Pour la terre, la neige et le sable. Bruyants sur la route.', 0.95, 0.3] };
export const PIECES_V = { engine: ['Moteur', 'plus vite, plus fort'], tires: ['Châssis', 'tient mieux en virage'], armor: ['Blindage', 'encaisse davantage'], nitro: ['Bouteille', 'la nitro dure plus longtemps'] };
export const COUT_V = [700, 1200, 1900], REPARE = 16, NITRO_V = 180, BOURSE = 1500, MAX_V = COUT_V.length;
export const PEINES = { panne: 40, plouf: 15, sortie: 45 }, PRIME_E = [1, 0.62, 0.42, 0.28, 0.2];

// --- le chemin : la suite des points de la route, et les passages obligés -----------------
const memo = new Map();
export function chemin(T, P) {
  const k = P.join(' '); if (memo.has(k)) return memo.get(k); const no = T.noeud, L = []; for (let q = 1; q < P.length; q++) { const a = no[P[q - 1]], b = no[P[q]], v = T.par[a].find(([e, z]) => (z ? e.a : e.b) === b); if (!v) throw new Error(`Pas de route de ${P[q - 1]} à ${P[q]}`); const [e, z] = v; for (let i = 0; i < e.n; i++) L.push(z ? e.o + e.n - 1 - i : e.o + i); }
  const cum = [0]; for (let q = 1; q < L.length; q++) cum.push(cum[q - 1] + Math.hypot(T.px[L[q]] - T.px[L[q - 1]], T.py[L[q]] - T.py[L[q - 1]]));
  // un carrefour n'est un passage obligé que si, sans lui, le plus court chemin passerait ailleurs
  const ici = (n) => { const x = T.nx[no[n]], y = T.ny[no[n]]; let b = 1e18, q = 0; L.forEach((i, j) => { const d = (T.px[i] - x) ** 2 + (T.py[i] - y) ** 2; if (d < b) { b = d; q = j; } }); return { n, x, y, q }; }, N = P.map(ici), D = N.map((p) => T.champ(p.x, p.y)), reste = (a, b) => D[b].D[no[P[a]]], V = []; let d = 0; for (let b = 2; b < P.length; b++) if (Math.abs(cum[N[b].q] - cum[N[d].q] - reste(d, b)) > 30) { V.push({ ...N[b - 1], C: D[b - 1] }); d = b - 1; }
  const fin = N[N.length - 1], o = { L, cum, len: cum[cum.length - 1], V: [...V, { ...fin, C: D[D.length - 1] }], B: { x: fin.x, y: fin.y }, C: D[D.length - 1] }; memo.set(k, o); return o;
}
// ce qu'on trouvera sous les roues : part de chaque revêtement, virages, radars
const SOLS = { n: 'bitume', r: 'bitume', v: 'rues', t: 'terre', g: 'neige', s: 'sable' };
export function decrire(T, c) { const S = {}; let v = 0; const A = new Set(); for (const i of c.L) { const e = T.A[T.ed[i]]; A.add(e.i); S[SOLS[e.t]] = (S[SOLS[e.t]] || 0) + e.ds; v += T.lk[i] * e.ds; } const t = Object.values(S).reduce((a, b) => a + b, 0); return { sols: Object.entries(S).map(([k, l]) => [k, l / t]).filter((q) => q[1] > 0.04).sort((a, b) => b[1] - a[1]), virages: (v / t) * 1000, radars: T.radars.filter((q) => A.has(T.ed[q.i])).length, sauts: T.sauts.filter((q) => A.has(T.ed[q.i])).length }; }
// temps qu'y mettrait un bon pilote avec ces réglages, départ arrêté compris
export function tempsChemin(T, c, st, soin = 0.93) { const n = c.L.length; return lapTime({ n, ds: c.len / n, lk: Float32Array.from(c.L, (i) => T.lk[i]), rs: Uint8Array.from(c.L, (i) => T.rs[i]) }, st, soin) + 2; }

// --- l'état d'un voyage -----------------------------------------------------------------------
const n0 = (v, d = 0) => (Number.isFinite(v) ? v : d), ent = (v, a, b, d = a) => (Number.isInteger(v) ? clamp(v, a, b) : d);
export function partir(id, car, lvl, seed) {
  const v = voyageById(id), R = rng(seed), st = fightStats(racerById(car), {}, true), L = rivalsFor({ car, opp: 'cat', n: 4, lvl: 1, arms: false, arme: 'aucune' }, true, R, st).sort((a, b) => b.skill - a.skill);
  return { id, car, lvl, seed, k: 0, h: 6.5, t: 0, vie: 1, nitro: 0.7, argent: BOURSE, pneus: 'mixte', route: 0, up: { engine: 0, tires: 0, armor: 0, nitro: 0 }, R: L.map((e, i) => ({ did: e.did, car: e.car.id, f: 1 - i * 0.021 - R() * 0.012, t: 0, dm: 0 })), res: [], ren: null, vus: [], en: false, sab: null, pen: 0, dep: v.de };
}
export function cleanVoyage(v, auto) {
  if (!v || typeof v !== 'object') return null; const V = voyageById(v.id); if (!V || typeof v.car !== 'string' || (auto && !auto(v.car)) || !Array.isArray(v.R) || v.R.length !== 4 || !v.R.every((r) => r && typeof r.did === 'string' && racerById(r.car))) return null; const k = ent(v.k, 0, V.E.length), up = v.up || {};
  return { id: v.id, car: v.car, lvl: ent(v.lvl, 0, 2, 1), seed: n0(v.seed, 1), k, h: ((n0(v.h, 6.5) % 24) + 24) % 24, t: Math.max(0, n0(v.t)), vie: clamp(n0(v.vie, 1), 0.05, 1), nitro: clamp(n0(v.nitro, 0.7), 0, 1), argent: Math.max(0, Math.round(n0(v.argent))), pneus: PNEUS[v.pneus] ? v.pneus : 'mixte', route: ent(v.route, 0, 1), up: Object.fromEntries(Object.keys(PIECES_V).map((q) => [q, ent(up[q], 0, MAX_V)])), R: v.R.map((r) => ({ did: r.did.slice(0, 20), car: r.car, f: clamp(n0(r.f, 0.95), 0.8, 1.1), t: Math.max(0, n0(r.t)), dm: clamp(n0(r.dm), 0, 1) })), res: (Array.isArray(v.res) ? v.res : []).slice(0, k).map((r) => ({ route: ent(r?.route, 0, 1), t: Math.max(0, n0(r?.t)), pos: ent(r?.pos, 1, 5), prime: Math.max(0, n0(r?.prime)) })), ren: v.ren && RENCONTRES[v.ren.id] ? { id: v.ren.id, oui: v.ren.oui === true ? true : v.ren.oui === false ? false : null, x: ent(v.ren.x, 0, 3) } : null, vus: (Array.isArray(v.vus) ? v.vus : []).filter((q) => RENCONTRES[q]).slice(0, 20), en: !!v.en, sab: ent(v.sab, 0, 3, null), pen: Math.max(0, n0(v.pen)), dep: V.de };
}
export const cleanRecV = (o) => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).filter(([k, r]) => voyageById(k) && r && n0(r.n) > 0).map(([k, r]) => [k, { n: r.n | 0, v: Math.max(0, n0(r.v) | 0), m: ent(r.m, 1, 5, 5), t: n0(r.t) > 0 ? r.t : null }]));
export const joindreRecV = (a = {}, b = {}) => { const o = { ...a }; for (const [k, r] of Object.entries(b)) { const q = o[k]; o[k] = q ? { n: Math.max(q.n, r.n), v: Math.max(q.v, r.v), m: Math.min(q.m, r.m), t: q.t && r.t ? Math.min(q.t, r.t) : q.t || r.t } : r; } return o; };

export const etapeDe = (V, k = V.k) => voyageById(V.id).E[k];
export const depuis = (V, k = V.k) => (k ? voyageById(V.id).E[k - 1].a : voyageById(V.id).de);
export const finV = (V) => V.k >= voyageById(V.id).E.length;
// le ciel de l'étape, tiré au sort une fois pour toutes
export function cielEtape(V, k = V.k) { const R = rng(V.seed * 7 + k * 131 + 3); R(); const x = R(); return k && x < 0.24 ? 'averses' : k && x < 0.38 ? 'brume' : null; }
// ce que valent la voiture, les pièces et les pneus du jour
export function statsV(V, pneus = V.pneus) { const c = racerById(V.car), up = { engine: V.up.engine, tires: V.up.tires, armor: V.up.armor }, s = { ...fightStats(c, up, true) }, [, , g, o] = PNEUS[pneus]; s.grip *= g; s.off = clamp((s.off ?? c.off ?? 0) + o, 0, 1); s.nit = (s.nit || 1) * (1 - 0.14 * V.up.nitro); return s; }
// qui passe par où ? chacun a ses habitudes ; il en reste toujours deux sur chaque route au plus
export function choixRivaux(V, k = V.k) { const R = rng(V.seed * 13 + k * 977 + 1); R(); const L = V.R.map(() => (R() < 0.5 ? 0 : 1)); while (L.filter((q) => q === V.route).length < 2) { const j = R.int(0, 3); L[j] = V.route; } return L; }
export const routesDe = (T, V, k = V.k) => etapeDe(V, k).R.map((r) => { const c = chemin(T, r.P), d = decrire(T, c); return { ...r, c, d, len: c.len, t: tempsChemin(T, c, statsV(V)) }; });
export const reparer = (V) => Math.ceil((1 - V.vie) * 100) * REPARE;
export const classement = (V) => [{ moi: true, t: V.t }, ...V.R.map((r, i) => ({ i, did: r.did, car: r.car, t: r.t, dm: r.dm }))].sort((a, b) => a.t - b.t).map((e, k, L) => ({ ...e, pos: k + 1, ecart: e.t - L[0].t }));

// --- achats au relais : rendent faux si la bourse ne suit pas
export function acheter(V, quoi, k) {
  const paye = (p) => (V.argent >= p ? ((V.argent -= p), true) : false); if (quoi === 'vie') { const n = Math.min(k === 'tout' ? 100 : 25, Math.ceil((1 - V.vie) * 100), Math.floor(V.argent / REPARE)); if (n < 1) return false; paye(n * REPARE); V.vie = Math.min(1, V.vie + n / 100); return true; }
  if (quoi === 'nitro') { if (V.nitro > 0.95 || !paye(NITRO_V)) return false; V.nitro = 1; return true; } if (quoi === 'piece') { const l = V.up[k]; if (l === undefined || l >= MAX_V || !paye(COUT_V[l])) return false; V.up[k]++; return true; } return false;
}

// --- rencontres : une par relais, à prendre ou à laisser ----------------------------------------
// si(V) : possible ? tout(V, x) : effet immédiat ; fin(V, run, x) : à l'arrivée, rend [réussi, argent]
const devant = (V) => { const C = classement(V), i = C.findIndex((e) => e.moi); return (C[i - 1] || C[i + 1]).i; };
export const RENCONTRES = {
  oeufs: { qui: 'La mamie aux œufs', dit: 'Six douzaines, pour ma sœur. Si tu freines, freine poliment.', offre: 'Perds moins de 15 % de carrosserie : 700', fin: (V, r) => [r.perdu < 0.15, r.perdu < 0.15 ? 700 : 0] },
  pari: { qui: 'Le monsieur au cigare', dit: 'Cinq cents sur la table. Je dis que tu finis derrière.', offre: (V, x) => `Arrive avant ${nomR(V, x)} : il te rend 1 000`, si: (V) => V.argent >= 500, x: devant, prix: 500, fin: (V, r, x) => [r.avant.has(x), r.avant.has(x) ? 1000 : 0] },
  notaire: { qui: 'Le notaire en retard', dit: 'L\'héritage se signe là-bas, et la cousine y est déjà.', offre: 'Arrive dans les temps annoncés pour la route : 800', fin: (V, r) => [r.t <= r.prevu, r.t <= r.prevu ? 800 : 0] },
  mecano: { qui: 'La mécano sans roue', dit: 'Prête-moi ton cric cinq minutes, je te refais une beauté.', offre: 'Tout de suite : 40 % de carrosserie, et 20 secondes perdues', si: (V) => V.vie < 0.8, tout: (V) => { V.vie = Math.min(1, V.vie + 0.4); V.t += 20; } },
  valise: { qui: 'L\'homme à la valise', dit: 'Ne l\'ouvre pas. Ne la secoue pas. Ne t\'arrête pas.', offre: 'Les gendarmes te cherchent dès le départ. Pas pris : 1 200. Pris : 600 d\'amende en plus', si: (V) => V.k > 0, police: true, fin: (V, r) => [!r.pris, r.pris ? -600 : 1200] },
  bougie: { qui: (V, x) => nomR(V, x), dit: 'Ma bougie est morte. Tu ne vas pas me laisser là, quand même ?', offre: 'Tout de suite : donne 400, le jury t\'enlève 15 secondes', si: (V) => V.argent >= 400 && V.k > 0, x: devant, tout: (V) => { V.argent -= 400; V.t = Math.max(0, V.t - 15); } },
  boulon: { qui: 'Quelqu\'un dans l\'ombre', dit: 'Un boulon, ça se dévisse. Je dis ça, je ne dis rien.', offre: (V, x) => `Tout de suite : pour 350, ${nomR(V, x)} roulera moins vite à la prochaine étape`, si: (V) => V.argent >= 350, x: devant, tout: (V, x) => { V.argent -= 350; V.sab = x; } },
  garagiste: { qui: 'Le garagiste à la retraite', dit: 'Je l\'avais gardé pour ma dernière voiture. Prends, ça me fera de la place.', offre: 'Tout de suite : un cran de moteur à moitié prix', si: (V) => V.up.engine < MAX_V && V.argent >= COUT_V[V.up.engine] / 2, tout: (V) => { V.argent -= COUT_V[V.up.engine] / 2; V.up.engine++; } },
  gamins: { qui: 'Les gamins du village', dit: 'On a peint ton nom sur le mur. Tu gagnes, hein ? Hein ?', offre: 'Gagne l\'étape : 900, ramassés dans une casquette', fin: (V, r) => [r.pos === 1, r.pos === 1 ? 900 : 0] },
  caisses: { qui: 'Le livreur distrait', dit: 'J\'ai semé la moitié de mon chargement. Toute la moitié.', offre: 'Ramasse au moins 4 caisses sur la route : 600', fin: (V, r) => [r.caisses >= 4, r.caisses >= 4 ? 600 : 0] },
  sourde: { qui: 'Le garde champêtre', dit: 'Ici, on roule sans klaxonner la carrosserie des autres. Merci.', offre: 'Ne touche aucune voiture de la circulation : 650', fin: (V, r) => [!r.touches, r.touches ? 0 : 650] },
  radar: { qui: 'La photographe', dit: 'Mon radar est neuf. Il n\'a encore flashé que des tracteurs.', offre: 'Passe devant un radar à plus de 160 km/h : 600', si: (V, T) => routesDe(T, V).every((r) => r.d.radars), fin: (V, r) => [r.flash >= 160, r.flash >= 160 ? 600 : 0] },
  bidon: { qui: 'Le pompiste endormi', dit: 'Servez-vous. Le bidon du fond, pas celui de devant. Enfin je crois.', offre: 'Tout de suite : le plein de nitro, gratuit… une fois sur deux du sirop', si: (V) => V.nitro < 0.6, tout: (V) => { const R = rng(V.seed + V.k * 17); R(); if (R() < 0.6) V.nitro = 1; else { V.nitro = 0.1; return 'C\'était du sirop de grenadine.'; } return 'C\'était bien de la nitro.'; } },
};
let NOMS_R = {}; export const nommer = (o) => { NOMS_R = o; }; const nomR = (V, x) => NOMS_R[V.R[x ?? 0]?.did] || 'ton rival';
export const texteR = (V, q) => { const r = RENCONTRES[q.id], f = (v) => (typeof v === 'function' ? v(V, q.x) : v); return { qui: f(r.qui), dit: f(r.dit), offre: f(r.offre), direct: !!r.tout }; };
// tire celle du relais : jamais deux fois la même dans un voyage tant qu'il en reste
export function rencontrer(T, V) { if (V.ren || finV(V)) return V.ren; const R = rng(V.seed * 31 + V.k * 53 + 7); R(); const ok = Object.keys(RENCONTRES).filter((k) => !RENCONTRES[k].si || RENCONTRES[k].si(V, T)), L = ok.filter((k) => !V.vus.includes(k)), id = R.pick(L.length ? L : ok); V.vus.push(id); return (V.ren = { id, oui: null, x: RENCONTRES[id].x ? RENCONTRES[id].x(V) : 0 }); }
export function repondre(V, oui) { const q = V.ren; if (!q || q.oui !== null) return null; const r = RENCONTRES[q.id]; if (oui && r.prix) { if (V.argent < r.prix) return null; V.argent -= r.prix; } q.oui = oui; return oui && r.tout ? r.tout(V, q.x) || '' : ''; }

// --- arrivée d'une étape -------------------------------------------------------------------------------
// run : { t, vie, nitro, X: [{ i, t, mort, dm }], perdu, touches, caisses, flash, pris, sous }
export function arriver(T, V, run) {
  const k = V.k, Q = routesDe(T, V, k), ici = choixRivaux(V, k), R = rng(V.seed * 5 + k * 401 + 2), st = statsV(V, 'mixte'), t = run.t; R(); st.off = racerById(V.car).off || 0;
  const L = V.R.map((r, i) => { const x = run.X.find((q) => q.i === i); let tr, dm = r.dm; if (x) { tr = x.mort ? Math.max(x.t, Q[V.route].t) + 60 : x.t; dm = x.mort ? 0.8 : clamp(x.dm, 0, 1); } else { tr = tempsChemin(T, Q[ici[i]].c, allure(st, V, i)) * COEF * (0.97 + 0.06 * R()); dm = clamp(r.dm + R.range(0.02, 0.16), 0, 1); } return { i, did: r.did, car: r.car, t: tr, dm, route: ici[i], mort: !!x?.mort }; });
  const T0 = [{ moi: true, t, route: V.route }, ...L].sort((a, b) => a.t - b.t).map((e, q) => ({ ...e, pos: q + 1 })), pos = T0.find((e) => e.moi).pos, avant = new Set(L.filter((e) => e.t > t).map((e) => e.i)), out = { k, de: depuis(V, k), a: etapeDe(V, k).a, route: Q[V.route].nom, T: T0, pos, t, prevu: Q[V.route].t * 1.06, panne: run.panne || 0, sous: run.sous || 0 };
  out.prime = Math.round((600 + Q[V.route].len * 0.22) * [0.8, 1, 1.25][V.lvl] * PRIME_E[pos - 1] / 10) * 10; out.avantG = classement(V).find((e) => e.moi).pos;
  if (V.ren?.oui && RENCONTRES[V.ren.id].fin) { const [ok, v] = RENCONTRES[V.ren.id].fin(V, { ...run, pos, avant, prevu: out.prevu }, V.ren.x); out.ren = { ...texteR(V, V.ren), ok, v }; }
  V.t += t; V.vie = clamp(run.vie, 0.05, 1); V.nitro = clamp(run.nitro, 0, 1); V.argent = Math.max(0, V.argent + out.prime + (out.ren?.v || 0)); V.R.forEach((r, i) => { r.t += L[i].t; r.dm = Math.max(0, L[i].dm - 0.35); }); // les rivaux réparent aussi, un peu
  V.res.push({ route: V.route, t, pos, prime: out.prime }); V.k++; V.h = (V.h + 2.4) % 24; V.en = false; V.ren = null; V.sab = null; V.route = 0; out.G = classement(V); out.posG = out.G.find((e) => e.moi).pos; out.fin = finV(V); return out;
}
// ce que valent les rivaux, par rapport à ta voiture sans ses améliorations
export const COEF = 1.04;
export const allure = (st, V, i) => { const r = V.R[i], w = [0.89, 0.95, 1][V.lvl] * r.f * (1 - 0.05 * r.dm) * (V.sab === i ? 0.92 : 1) * (1 + 0.011 * V.k * 8 / voyageById(V.id).E.length); return { ...st, vmax: st.vmax * w, acc: st.acc * w, grip: st.grip * (0.955 + 0.02 * V.lvl) }; };
// au bout du voyage : ce qui reste en bourse et la prime du classement
export function solder(V, recs) { const v = voyageById(V.id), G = classement(V), pos = G.find((e) => e.moi).pos, prix = Math.round(v.prix[pos - 1] * [0.7, 1, 1.4][V.lvl] / 50) * 50, r = recs[V.id], out = { pos, G, prix, bourse: V.argent, total: prix + V.argent, t: V.t, record: !r?.t || V.t < r.t, old: r?.t || null, premiere: pos === 1 && !r?.v }; recs[V.id] = { n: (r?.n || 0) + 1, v: (r?.v || 0) + (pos === 1 ? 1 : 0), m: Math.min(r?.m ?? 5, pos), t: Math.min(r?.t ?? 1e9, V.t) }; return out; }
export const nbRadars = RADARS.length;
