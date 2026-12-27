// La salle d'arcade : prépare chaque partie (qui joue, avec quoi, où) et dit ce qu'elle rapporte. Rien ici ne touche à l'écran.
import { rng, clamp } from './util.js';
import { ALL, RACERS, CAISSES, racerById, fightStats, raceStats, kmhDe } from './data/race.js';
import { CARS, carStats } from './data/cars.js';
import { placeById, placesOf } from './data/places.js';
import { ARCADE, CAMPS, EQUIPES, COUPE, PTS_COUPE, FILES } from './data/arcade.js';
import { MONSTRES, BOSS_IDS } from './data/boss.js';
import { adversaires } from './pilotage.js';
import { listeRelais, UP_A } from './arcade.js';
import { EL } from './elec.js';
import { QUOTA } from './piege.js';

const arr = (v) => Math.round(v / 50) * 50, ADR = [[0.8, 0.88], [0.87, 0.95], [0.93, 1.0]], VIT = [0.93, 0.985, 1.03];
export const estArcade = (id) => !!ARCADE[id];
export const KARTS_A = RACERS.filter((c) => c.cls === 'kart').map((c) => c.id);
export const MANCHES_P = ['piege-ruee', 'piege-dalles', 'piege-balai'], ROUTE_M = ['broyeur', 'mille', 'goliath'];
// où peut-on jouer ? Les circuits dessinés à la main comptent aussi, tant qu'ils existent encore
export function lieuxDe(id) { const S = ARCADE[id]; return S.cats ? S.cats.flatMap((c) => (c === 'perso' ? [] : placesOf(c))).filter((p) => !p.arena?.sport && !p.arena?.goal && !p.arena?.lane && !p.arena?.drag) : []; }
export const lieuBon = (id, place) => { const S = ARCADE[id], p = placeById(place); if (!S.cats || !p) return false; return S.cats.includes('perso') && p.cat === 'perso' || lieuxDe(id).some((q) => q.id === place); };
export const enginsDe = (id) => { const k = ARCADE[id].cars; return k === 'kart' ? KARTS_A : k === 'monstre' ? BOSS_IDS.map((b) => 'boss-' + b) : k === 'ferraille' ? CARS.map((c) => c.id) : k === 'caisse' ? CAISSES.map((c) => c.id) : k === 'aucun' ? [] : null; };

// réglages complets et sûrs, quoi qu'on ait enregistré
export function cleanArcade(j) {
  const S = ARCADE[j?.jeu]; if (!S) return null; const L = enginsDe(j.jeu), o = { jeu: j.jeu, lvl: clamp(Math.round(j.lvl ?? 1), 0, 2) };
  o.car = L ? (L.includes(j.car) ? j.car : L.length ? (L.includes(S.car) ? S.car : L[0]) : null) : racerById(j.car) && racerById(j.car).cls !== 'kart' ? j.car : S.car || 'mistral'; o.place = lieuBon(j.jeu, j.place) ? j.place : S.place;
  for (const [k, [, V]] of Object.entries(S.opts)) o[k] = V.some(([v]) => v === j[k]) ? j[k] : S.def[k];
  if (j.jeu === 'piege') { o.manche = clamp(Math.round(j.manche || 0), 0, 2); o.reste = Array.isArray(j.reste) && o.manche ? j.reste.slice(0, 16) : null; if (!o.reste) o.manche = 0; o.graine = j.graine || 0; }
  if (j.jeu === 'trois') { o.k = clamp(Math.round(j.k || 0), 0, 2); o.vie = o.k ? clamp(+j.vie || 1, 0.05, 1) : 1; o.temps = o.k ? Math.max(0, +j.temps || 0) : 0; }
  if (j.jeu === 'karts' && o.format === 'coupe') { o.k = clamp(Math.round(j.k || 0), 0, 3); o.pts = o.k && j.pts && typeof j.pts === 'object' ? j.pts : null; if (!o.pts) o.k = 0; o.graine = j.graine || 0; o.place = COUPE[o.k]; }
  return o;
}
const moi = (me, car, up, st, x = {}) => ({ isPlayer: true, did: 'me', ...me, car, up: { ...up }, stats: st, skill: 0.94, aggr: 0.5, mines: 0, slot: 0, ...x });
// le peloton : `n` adversaires dans le même genre d'engin, réglés sur celui du joueur
function peloton(car, n, lvl, seed, big) { const [a, b] = ADR[lvl], L = adversaires(car, n, lvl, seed, big); return L.map((e, i) => ({ ...e, skill: a + ((b - a) * (i + 0.5)) / n, stats: { ...e.stats, vmax: e.stats.vmax * VIT[lvl], acc: e.stats.acc * VIT[lvl] } })); }
// ta place sur la grille : derrière le milieu, il faut bien doubler quelqu'un
const grille = (E, P, f = 0.62) => { const L = E.slice().sort((a, b) => b.skill - a.skill); L.splice(Math.round(L.length * f), 0, P); return L.map((e, i) => ({ ...e, slot: i })); };

// départ du sommet : les places se comptent en remontant depuis l'arrivée de la course de côte
const haut = (E) => E.map((e) => ({ ...e, haut: e.slot }));

export function buildArcade(j0, me, seed = 1) {
  const j = Object.assign(j0, cleanArcade(j0)), S = ARCADE[j.jeu], p = placeById(j.place), big = !!p?.big, R = rng(seed), rules = { goal: 'course', arcade: { ...j, jeu: j.jeu } }, base = { soft: true, unarmed: true, special: false, seed, rules, rubber: [0.7, 1, 1.15][j.lvl] };
  const out = (E, opts, x = {}) => ({ track: j.place, E, opts: { ...base, ...opts }, laps: j.tours || 1, ...x });
  switch (j.jeu) {
    case 'karts': {
      if (j.format === 'coupe' && !j.graine) j.graine = seed; const g = j.format === 'coupe' ? j.graine : seed, car = racerById(j.car), up = { engine: 2, tires: 2, brakes: 2, boost: 1 }, st = raceStats(car, up, big), D = adversaires(car, j.n, j.lvl, g, big), [a, b] = ADR[j.lvl], Q = rng(g + 5);
      const E = D.map((e, i) => { const c = racerById(Q.pick(KARTS_A)), s = raceStats(c, up, big), f = VIT[j.lvl]; for (const q of ['vmax', 'acc', 'grip', 'brk']) s[q] = s[q] * 0.3 + st[q] * 0.7; s.vmax *= f; s.acc *= f; return { ...e, car: c, stats: s, up: {}, skill: a + ((b - a) * (i + 0.5)) / j.n }; }); // sur les grands circuits, un kart reste un kart
      return out(grille(E, moi(me, car, up, st), j.format === 'coupe' && j.k ? 0.5 : 0.7), { mode: 'course', sansBoost: true }, j.format === 'coupe' ? { track: COUPE[j.k] } : {});
    }
    case 'peinture': case 'zones': case 'drapeau': {
      const car = racerById(j.car), duo = j.jeu === 'drapeau' || j.camp === 'deux', n = j.jeu === 'drapeau' ? j.n * 2 : j.n, E = [moi(me, car, UP_A, fightStats(car, UP_A)), ...peloton(car, n - 1, j.lvl, seed, false)].map((e, i) => ({ ...e, slot: i, ...(duo ? { team: i % 2 ? 'rouge' : 'bleu', color: EQUIPES[i % 2][0], color2: '#f3efe6', robe: undefined } : i || j.jeu !== 'drapeau' ? { color: CAMPS[i % 8] } : {}) }));
      return out(E, { mode: 'jeu', countdown: 3, special: j.jeu !== 'peinture', power: j.jeu !== 'peinture' }, { track: j.place, E: j.jeu === 'peinture' ? E : E.map((e) => ({ ...e, arme: 'onde', mines: 1 })) });
    }
    case 'radars': { const car = racerById(j.car), E = peloton(car, j.n, j.lvl, seed, big); return out(grille(E, moi(me, car, UP_A, fightStats(car, UP_A, big)), 0.5), { mode: 'combat' }); }
    case 'descente': {
      const car = racerById(j.car), st = raceStats(car, {}, true), D = adversaires(racerById('deuche'), j.n, j.lvl, seed, true), [a, b] = ADR[j.lvl], Q = rng(seed + 3), f = [0.88, 0.97, 1.05][j.lvl];
      const E = D.map((e, i) => { const c = Q.pick(CAISSES), s = raceStats(c, {}, true), k = f * (0.97 + (0.05 * i) / j.n); s.grip = (s.grip * 0.4 + st.grip * 0.6) * k; s.caisse = c.caisse.map((v, q) => (v * 0.4 + car.caisse[q] * 0.6) / (q < 3 ? k : 1 / k)); return { ...e, car: c, stats: s, up: {}, skill: a + ((b - a) * (i + 0.5)) / j.n }; });
      return { ...out(haut(grille(E, moi(me, car, {}, st), 0.7)), { mode: 'course', sansBoost: !j.pied, rubber: 0 }), reverse: true, laps: 1 };
    }
    case 'avalanche': { const car = racerById(j.car), P = moi(me, car, UP_A, fightStats(car, UP_A, true)), E = j.n ? peloton(car, j.n, j.lvl, seed, true) : []; return { ...out(haut(grille(E, P, 0.5)), { mode: 'course', rubber: 0, bonus: false }), track: `${j.place}~blanc`, reverse: true, laps: 1 }; }
    case 'jouet': { const car = racerById(j.car), E = peloton(car, j.n, j.lvl, seed, false); return out(grille(E, moi(me, car, UP_A, fightStats(car, UP_A)), 0.6), { mode: 'course', sansBoost: !j.boost }); }
    case 'relais': {
      const L = (j.engins = Array.isArray(j.engins) && j.engins.length === j.tours && j.engins.every(racerById) && j.liste === 'meme' ? j.engins : listeRelais(j.tours, rng(j.liste === 'meme' ? j.tours * 77 + 5 : seed))), car = racerById(L[0]), f = VIT[j.lvl], st = fightStats(car, UP_A, big), [a, b] = ADR[j.lvl];
      const E = adversaires(car, j.n, j.lvl, seed, big).map((e, i) => { const k = f * (0.95 + (0.05 * i) / j.n), s = { ...st }; for (const q of ['vmax', 'acc', 'grip']) s[q] *= k; return { ...e, car, stats: s, fac: k, skill: a + ((b - a) * (i + 0.5)) / j.n }; });
      rules.arcade.liste = L; return out(grille(E, moi(me, car, UP_A, st, { fac: 1 })), { mode: 'combat' });
    }
    case 'elec': {
      const C = R.shuffle(['gt9', 'gtv8', 'rs', 'berlinette', 'gtita', 'wrc']), D = adversaires(racerById('gt9'), j.n, j.lvl, seed), F = R.shuffle([0, 1, 2, 3]), k0 = F.pop(); // ta file change à chaque course, comme sur le vrai
      const E = [moi({ ...me, robe: undefined }, racerById(C[0]), UP_A, fightStats(racerById(C[0]), UP_A), { color: FILES[k0], color2: '#f3efe6', file: k0 }), ...D.map((e, i) => { const c = racerById(C[i + 1]), f = F[i]; return { ...e, car: c, stats: fightStats(c, UP_A), color: FILES[f], color2: '#f3efe6', file: f, slot: i + 1 }; })].map((e) => ({ ...e, ech: EL.ech }));
      return out(E, { mode: 'course', sansBoost: true, countdown: 3.6 });
    }
    case 'piege': {
      j.graine ||= seed; const g = rng(j.graine), car = racerById(j.car), n = [16, ...QUOTA][j.manche], tous = [moi(me, car, UP_A, fightStats(car, UP_A)), ...peloton(car, 15, j.lvl, j.graine, false)]; void g; let E = tous; if (j.reste) { const Q = new Set(j.reste); E = tous.filter((e) => Q.has(e.did)); for (const e of tous) if (E.length < n && !E.includes(e)) E.push(e); if (!E[0].isPlayer) E.unshift(tous[0]); E = E.slice(0, n); }
      return out(E.map((e, i) => ({ ...e, slot: i })), { mode: 'jeu', countdown: 3 }, { track: MANCHES_P[j.manche], laps: 1 });
    }
    case 'monstre': {
      const id = j.car.replace('boss-', ''), M = MONSTRES[id], st = carStats(M.car), f = [1.05, 1, 0.95][j.lvl], P = moi({ ...me, robe: undefined, look: undefined }, M.car, {}, { ...st, vmax: Math.max(33, st.vmax) * 1.04, acc: Math.max(19, st.acc) * 1.1, grip: Math.max(38, st.grip) * 1.06, hp: (520 + 130 * M.tier) * f, gun: 1, gunDmg: 5, gunRate: 6 }, { boss: id, name: me.name, color: M.color, color2: M.color2, pattern: 'uni', mines: 1, arme: 'mine', slot: 0 });
      const C = ['mistral', 'taureau', 'baronne', 'orage'].map(racerById).filter(Boolean), pool = C.length ? C : ALL.filter((c) => c.cls === 'ferraille'), D = adversaires(pool[0], j.n, j.lvl, seed), v = P.stats.vmax;
      const E = D.map((e, i) => { const c = pool[i % pool.length], up = { engine: 1 + j.lvl, tires: 2, armor: 1 + j.lvl, gun: 1 }, s = fightStats(c, up); return { ...e, car: c, up, stats: { ...s, vmax: v * (1.04 + 0.03 * j.lvl), acc: Math.max(s.acc, 26), grip: Math.max(s.grip, 44), hp: 230 + 45 * j.lvl, gun: 1, gunDmg: 3.7 + 1.3 * j.lvl, gunRate: 7 }, mines: i % 3 ? 0 : 2, arme: 'mine', team: 'meute', slot: i + 1 }; });
      return out([P, ...E], { mode: 'combat', soft: false, unarmed: false, special: true, bonus: true, rubber: 0 });
    }
    case 'trois': {
      const id = ROUTE_M[j.k], M = MONSTRES[id], car = racerById(j.car), up = j.prepa === 'usine' ? { engine: 4, tires: 4, armor: 4, gun: 3 } : { engine: 3, tires: 3, armor: 3, gun: 2 }, st = carStats(M.car), v = [0.97, 1, 1.04][j.lvl], hp = [0.75, 1, 1.3][j.lvl] * [1.7, 1.25, 1][j.k] * (j.prepa === 'usine' ? 1.35 : 1);
      return out([{ did: id, npc: 'boss', boss: id, name: M.nom, color: M.color, color2: M.color2, pattern: 'uni', num: 0, car: M.car, up: {}, stats: { ...st, vmax: st.vmax * v, acc: st.acc * v, grip: st.grip * v, hp: M.hp * hp }, skill: 0.92, aggr: 0.2, mines: 0, slot: 0 }, moi(me, car, up, fightStats(car, up), { slot: 4, mines: 4, arme: 'mine', health: j.vie })], { mode: 'combat', soft: false, unarmed: false, special: true, bonus: true, rubber: 0, rules: { goal: 'boss', boss: { tours: M.tours + 1 } } }, { track: M.piste, laps: M.tours + 1 });
    }
  }
  return null;
}

// --- bilan : place, prime, records -------------------------------------------------------------
const PLACE = [1, 0.62, 0.42, 0.3, 0.22, 0.16, 0.12, 0.1];
export const cleArcade = (j) => ({ radars: `a/radars/${j.place}/${j.tours}`, trois: `a/trois/${j.prepa}`, peinture: `a/peinture/${j.place}/${j.camp}/${j.n}/${j.duree}`, elec: `a/elec/${j.place}`, jouet: `a/jouet/${j.place}/${j.ressort ? 'ressort' : 'libre'}`, descente: `a/descente/${j.place}/${j.pied ? 'pied' : 'pur'}`, avalanche: `a/avalanche/${j.place}/${j.lvl}` })[j.jeu] || null;
// le record d'une partie : points, pour cent, ou temps (le plus petit gagne)
const bat = (j, a, b) => (j.jeu === 'trois' || j.jeu === 'elec' || j.jeu === 'jouet' || j.jeu === 'descente' ? a < b : a > b);
export function bilanArcade(pro, j, r) {
  const g = r.rules.game, D = r.rules.done, P = r.player, fini = !P.gone && (!!D || P.finished), n = r.racers.length, st = ((pro.arcade ||= {})[j.jeu] ||= { n: 0, v: 0 }), f = 0.7 + 0.3 * j.lvl, o = { fini, pos: P.pos, n, win: false, prize: 0, table: r.order.map((c) => ({ did: c.did, name: c.name, moi: c === P, score: c.score, dead: c.dead, car: c.car.name, camp: c.camp, col: c.color, t: c.finished && !c.perdu ? c.finishTime : null, touches: c.touches || 0, sorties: c.sorties || 0, best: c.bestLap < 1e9 ? c.bestLap : null })) }; if (!fini) return o; st.n++;
  const place = (m) => arr(m * f * (PLACE[P.pos - 1] ?? 0.08) * (0.6 + (0.4 * n) / 9)), rec = (v) => { const k = cleArcade(j); if (!k || v === undefined) return; const old = pro.best[k]?.v; o.old = old; o.val = v; if (old === undefined || bat(j, v, old)) { o.rec = old !== undefined; pro.best[k] = { v, t: 'points', d: Date.now(), ok: true }; } };
  switch (j.jeu) {
    case 'karts': o.win = P.pos === 1; o.touches = P.touches || 0; o.prize = place(2400 * (0.55 + 0.15 * j.tours));
      if (j.format === 'coupe') { const pts = { ...(j.pts || {}) }; r.order.forEach((c, i) => { const e = (pts[c.did] ||= { name: c.name, col: c.color, p: 0, moi: c === P }); e.d = PTS_COUPE[i] || 0; e.p += e.d; }); o.coupe = Object.entries(pts).map(([did, e]) => ({ did, ...e })).sort((a, b) => b.p - a.p || (a.moi ? -1 : 0)); o.k = j.k; o.der = j.k >= 3; o.suite = o.der ? null : { ...j, k: j.k + 1, pts }; o.win = o.der && o.coupe[0].moi; o.rang = o.coupe.findIndex((e) => e.moi) + 1; if (o.der) { o.bonus = arr(6500 * f * (PLACE[o.rang - 1] ?? 0.05)); o.prize += o.bonus; } } break;
    case 'peinture': case 'zones': case 'drapeau': { const eq = j.jeu === 'drapeau' || j.camp === 'deux'; o.win = !!D?.win; o.equipes = eq ? [0, 1].map((k) => ({ nom: EQUIPES[k][1], col: EQUIPES[k][0], s: j.jeu === 'peinture' ? Math.round(g.part(k) * 10) / 10 : Math.floor(g.S[k]), moi: P.camp === k })) : null; o.unite = j.jeu === 'peinture' ? '%' : j.jeu === 'zones' ? 'pts' : ''; o.prize = eq ? arr((o.win ? 2100 : 600) * f) : place(2600); if (j.jeu === 'peinture') rec(Math.round(g.part(P.camp) * 10) / 10); break; }
    case 'radars': o.win = P.pos === 1; o.radars = g.L.map((q) => ({ moi: q.moi, best: q.best, qui: q.qui === P ? 'Toi' : q.qui?.name })); o.prize = place(2600 * (0.6 + 0.2 * j.tours)); rec(P.score); break;
    case 'relais': o.win = P.pos === 1; o.engins = g.L.map((c, i) => ({ nom: c.name, t: P.laps[i] ?? null })); o.prize = place(2800 * (0.5 + 0.15 * j.tours)); break;
    case 'descente': o.win = P.pos === 1; o.sorties = g.sorties; o.top = Math.round(g.top * kmhDe(P.car, true)); o.prize = place(2300); rec(P.finishTime); break;
    case 'avalanche': o.win = P.finished && !P.dead; o.pris = g.pris; o.part = clamp((P.prog - g.dep) / (r.track.len - g.dep), 0, 1); o.avance = o.win ? Math.round(g.final * 10) / 10 : 0; o.mini = Math.max(0, Math.round(g.mini * 10) / 10); o.prize = o.win ? arr((1500 + 90 * n) * f * [0.8, 1, 1.4][j.lvl] * r.track.len / 3000) : arr(300 * o.part * f); if (o.win) rec(o.avance); break;
    case 'jouet': o.win = P.pos === 1; o.cles = P.cles; o.prize = place(2300 * (0.55 + 0.13 * j.tours)); if (P.bestLap < 1e9) rec(P.bestLap); break;
    case 'elec': o.win = P.pos === 1; o.sorties = P.sorties; o.prize = place(1900); if (P.bestLap < 1e9) rec(P.bestLap); break;
    case 'piege': o.rang = g.rang || n; o.win = j.manche === 2 && !!D?.win; o.passe = j.manche < 2 && !!D?.win; o.suite = o.passe ? { ...j, manche: j.manche + 1, reste: g.pris } : null; o.prize = o.win ? arr(6000 * f) : o.passe ? 0 : arr([400, 1100, 2200][j.manche] * f); break;
    case 'monstre': o.tues = g.tues; o.tours = j.tours; o.sauf = !P.dead; o.m = P.dead ? -1 : o.tues >= n - 1 ? 0 : o.tues >= Math.ceil((n - 1) / 2) ? 1 : 2; o.win = o.m >= 0; o.prize = P.dead ? arr(180 * o.tues * f) : arr((900 + 420 * o.tues + (o.m === 0 ? 1200 : 0)) * f); break;
    case 'trois': { o.win = !!D?.win && !P.dead; o.k = j.k; o.der = j.k >= 2; o.vie = clamp(P.hp / P.hpMax, 0, 1); o.temps = j.temps + r.time; o.suite = o.win && !o.der ? { ...j, k: j.k + 1, vie: o.vie, temps: o.temps } : null; o.prize = o.win ? arr([1800, 3200, 7000][j.k] * f) : 0; if (o.win && o.der) rec(Math.round(o.temps * 100) / 100); break; }
  }
  if (o.win && !(j.jeu === 'trois' && !o.der)) st.v++; if (o.prize) pro.cash += o.prize; return o;
}
export function cleanArcades(o) { const r = {}; if (o && typeof o === 'object') for (const k in ARCADE) { const h = o[k]; if (h && typeof h === 'object') r[k] = { n: clamp(Math.round(+h.n || 0), 0, 1e6), v: clamp(Math.round(+h.v || 0), 0, 1e6) }; } return r; }
