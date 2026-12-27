// La salle d'arcade : une partie entière de chaque mode, puis les règles qui comptent. Et les dix règles de la fabrique, et le pouce.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildGame } from '../js/jeux.js';
import { placeById, placesOf } from '../js/data/places.js';
import { racerById } from '../js/data/race.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { Race } from '../js/sim.js';
import { drive } from '../js/ai.js';
import { ARCADE, ARC_IDS, OBJETS, COUPE, PTS_COUPE } from '../js/data/arcade.js';
import { cleanArcade, bilanArcade, cleanArcades, lieuxDe, enginsDe } from '../js/salle.js';
import { EL } from '../js/elec.js';
import { QUOTA } from '../js/piege.js';
import { cleanMulti, buildMulti, bilanMulti, finiMulti } from '../js/plusieurs.js';
import { defMix, cleanMix, buildMix, dailyMix, tell, nameMix } from '../js/mix.js';
import { mixKey } from '../js/modes.js';
import { EXTRA, EXTRA_K, A_DEUX, TAILLES } from '../js/extra.js';
import { Pouce, enFile, pouceOk } from '../js/pouce.js';

const H = 1 / 120, P0 = {}, piste = (id) => { const d = placeById(id); return (P0[id] ||= (d.big ? buildBig : buildTrack)(d, {})); }, moi = { name: 'Moi', color: '#d42810', color2: '#fff', pattern: 'uni', num: 7 };
const sain = (r) => { for (const c of r.cars) assert.ok(Number.isFinite(c.x + c.y + c.vx + c.vy + c.a), `position perdue : ${c.name}`); };
// une partie jouée jusqu'au bout ; `actif` : le joueur aussi suit le cerveau des robots
function partie(j, { seed = 3, max = 260, actif = true, voir } = {}) {
  const g = { ...j }, B = buildGame(g, moi, seed), r = new Race(piste(B.track), B.E, { ...B.opts, laps: B.laps || 1 }), P = r.player, G = r.rules.game, ev = {}, tete = P.brain || (G?.brain ? (_, c, dt) => G.brain(c, dt) : drive); if (G?.brain) P.flair ??= 0.6; if (j.jeu === 'drapeau') P.decal = 0;
  for (let n = 0; n < max * 120 && !(r.rules.done && r.time - r.rules.done.t > 0.4) && !(P.finished && r.over); n++) { if (actif && !P.finished && !P.dead && !(P.trou > 0)) { tete(r, P, H); if (j.jeu === 'karts' && P.objet) G.robot(P, H); if (j.jeu === 'monstre' && P.mines) r.dropMine(P); if (j.jeu === 'elec') { P.isPlayer = false; P.errT ??= 1; P.err ??= 0; P.ctl.gas = G.gaz(P, H); P.isPlayer = true; } } r.step(H); for (const e of r.events) ev[e.type] = (ev[e.type] || 0) + 1; voir?.(r, G); r.events.length = 0; if (n % 60 === 0) sain(r); }
  return { r, G, P, ev, g };
}
const pro = () => ({ cash: 0, best: {}, arcade: {} });

test('réglages : tout est ramené à quelque chose de jouable', () => {
  for (const jeu of ARC_IDS) { const a = cleanArcade({ jeu }); assert.deepEqual(cleanArcade({ ...a }), a, jeu); const b = cleanArcade({ jeu, car: 'zut', place: 'monaco2', lvl: 99, tours: -4, n: 'dix' }); assert.ok(b.lvl === 2 && placeById(b.place), jeu); const L = enginsDe(jeu); if (L?.length) assert.ok(L.includes(b.car), jeu); if (ARCADE[jeu].cats) assert.ok(lieuxDe(jeu).some((p) => p.id === b.place), jeu); }
  assert.notEqual(cleanArcade({ jeu: 'radars', car: 'kart' }).car, 'kart', 'un kart reste au karting'); assert.equal(cleanArcade({ jeu: 'zut' }), null); assert.deepEqual(cleanArcades({ karts: { n: 3, v: 1 }, zut: 4, elec: 'x' }), { karts: { n: 3, v: 1 } });
});
for (const [jeu, x, max] of [['karts', { tours: 3, n: 8 }, 200], ['peinture', { duree: 60, n: 4 }, 90], ['zones', { but: 40, n: 6 }, 200], ['zones', { but: 40, n: 6, camp: 'deux' }, 200], ['drapeau', { n: 3, but: 2 }, 260], ['relais', { tours: 3, n: 5 }, 220], ['elec', { tours: 3, n: 3 }, 160], ['monstre', { tours: 3, n: 5 }, 260]]) test(`${jeu}${x.camp ? ' par équipes' : ''} : une partie va au bout`, () => {
  const { r, P, ev, g } = partie({ jeu, ...x }, { max }); assert.ok(r.rules.done || P.finished || P.dead, `rien de fini à ${r.time.toFixed(0)} s`); const q = pro(), b = bilanArcade(q, g, r); assert.ok(b.table.length > 1 && b.fini); assert.ok(b.prize >= 0 && b.prize < 20000); assert.equal(q.cash, b.prize); assert.equal(q.arcade[jeu].n, 1);
  if (jeu === 'karts') assert.ok(ev.objet > 5, 'des objets sortent des caisses'); if (jeu === 'relais') assert.ok(ev.engin >= 2, 'on change d\'engin'); if (jeu === 'elec') assert.equal(b.sorties, P.sorties);
});
test('radars : chaque passage s\'ajoute, le total décide, pas l\'arrivée', () => {
  const { r, G, P, g } = partie({ jeu: 'radars', place: 'port', tours: 2, n: 5 }, { max: 160 }); assert.ok(P.finished); assert.ok(G.L.length >= 3); for (const c of r.racers) if (c.finished && !c.perdu) assert.equal(c.nr, G.L.length * 2, `${c.name} : tous les radars, deux fois`); r.rank(); for (let i = 1; i < r.order.length; i++) assert.ok(r.order[i - 1].score >= r.order[i].score); const q = pro(), b = bilanArcade(q, g, r); assert.equal(q.best['a/radars/port/2'].v, P.score); assert.equal(b.radars.length, G.L.length);
});
test('karts : le tirage est meilleur derrière, et la coupe additionne', () => {
  for (const o of Object.values(OBJETS)) assert.ok(o.w.length === 3 && o.nom && o.dit); assert.ok(OBJETS.fusee.w[2] > 1 && OBJETS.fusee.w[0] === 0 && OBJETS.mine.w[0] > OBJETS.mine.w[2]);
  let j = { jeu: 'karts', format: 'coupe', tours: 3, n: 5 }; const q = pro(); for (let k = 0; k < 4; k++) { const { r, g } = partie(j, { seed: 8 + k, max: 200 }); assert.equal(r.track.def.id, COUPE[k]); const b = bilanArcade(q, g, r); assert.equal(b.coupe.length, 6); assert.equal(b.coupe.reduce((s, e) => s + e.p, 0), PTS_COUPE.slice(0, 6).reduce((a, v) => a + v, 0) * (k + 1)); if (k < 3) { assert.ok(b.suite && !b.der); j = b.suite; } else assert.ok(b.der && !b.suite && b.rang >= 1); }
  assert.equal(new Set(placesOf('kart').map((p) => p.id)).size, 4);
});
test('peinture : la somme des surfaces ne dépasse pas le sol, et repasser reprend', () => {
  const { G, r } = partie({ jeu: 'peinture', duree: 60, n: 6 }, { max: 80 }); const L = r.racers.map((c) => G.part(c.camp)), s = L.reduce((a, b) => a + b, 0); assert.ok(L.every((v) => v >= 0) && s > 20 && s <= 100.01, `${s} %`); const c = r.racers[0], a = G.part(c.camp); G.tache(0, 0, 9, c.camp); assert.ok(G.part(c.camp) >= a);
});
test('drapeau : pris, lâché, rapporté ; et le porteur traîne', () => {
  let porte = 0, traine = 0; const { ev, G } = partie({ jeu: 'drapeau', n: 3, but: 3 }, { max: 260, voir: (r, g) => { for (const f of g.D) if (f.by) { porte++; assert.ok(f.by.camp !== f.k, 'on ne porte pas le sien'); if (f.by.kx[0] < 1) traine++; } } }); assert.ok(ev.drapeau > 2 && porte > 100 && traine > porte * 0.95); assert.ok(Math.max(...G.S) >= 1);
});
test('circuit électrique : trop de courant, et la voiture sort ; bien dosé, elle reste', () => {
  const B = buildGame({ jeu: 'elec', n: 1, tours: 5 }, moi, 4), r = new Race(piste(B.track), B.E, { ...B.opts, laps: 5 }), P = r.player; let ch = 0; for (let i = 0; i < 120 * 25; i++) { P.ctl.gas = 1; r.step(H); ch = Math.max(ch, P.charge); r.events.length = 0; } assert.ok(P.sorties >= 1 && ch >= 0.9, 'à fond partout, ça ne passe pas'); assert.ok(r.racers.every((c) => Math.abs(EL.voies[c.file]) < 6)); assert.equal(new Set(r.racers.map((c) => c.file)).size, 2, 'chacun son rail');
});
test('parcours piégé : huit, puis quatre, puis une ; perdu, on recommence', () => {
  assert.deepEqual([...QUOTA].slice(0, 2), [8, 4]); let j = { jeu: 'piege' }, gagne = 0; for (let k = 0; k < 3; k++) { const { r, G, g } = partie(j, { seed: 21, max: 200 }); assert.ok(r.rules.done, `manche ${k + 1} : finie`); assert.equal(r.racers.length, [16, 8, 4][k]); const b = bilanArcade(pro(), g, r); if (b.suite) { assert.equal(b.suite.reste.length, QUOTA[k]); j = b.suite; gagne++; } else { j = { ...g, manche: k + 1, reste: [...(G.pris || [])].slice(0, QUOTA[k] || 1), graine: g.graine }; if (!j.reste.length) break; } } assert.ok(gagne >= 0);
  assert.equal(cleanArcade({ jeu: 'piege', manche: 2 }).manche, 0, 'sans liste de survivants, on repart du début');
});
test('trois monstres : la tôle qui reste suit d\'une manche à l\'autre', () => {
  const B = buildGame({ jeu: 'trois', k: 1, vie: 0.4, temps: 62 }, moi, 5), r = new Race(piste(B.track), B.E, { ...B.opts, laps: B.laps }); assert.ok(Math.abs(r.player.hp / r.player.hpMax - 0.4) < 0.01); assert.ok(r.monstre || r.rules.monstre); for (let i = 0; i < 120 * 20; i++) { r.step(H); r.events.length = 0; } sain(r); assert.equal(cleanArcade({ jeu: 'trois', k: 0, vie: 0.2 }).vie, 1);
});

test('circuit électrique à quatre : chacun son rail, sa couleur, et un classement', () => {
  const m = cleanMulti({ jeu: 'elec', pose: 'plat', joueurs: 3, bots: 3, tours: 3 }); assert.deepEqual([m.joueurs, m.bots, m.vue], [3, 1, 'meme']); const B = buildMulti(m, ['Ana'], 5), r = new Race(piste(B.track), B.E, { ...B.opts, laps: m.tours }); assert.equal(r.humains.length, 3); assert.equal(new Set(r.racers.map((c) => c.file)).size, 4); assert.equal(new Set(r.racers.map((c) => c.color)).size, 4);
  let n = 0; const V = r.rules.game.V; while (!finiMulti(m, r) && n++ < 120 * 200) { r.humains.forEach((c, i) => { c.ctl.gas = c.v < V[c.i] * (0.8 + i * 0.05) ? 1 : 0; }); r.step(H); r.events.length = 0; } const b = bilanMulti(m, r); assert.ok(r.humains.every((c) => c.finished), 'tout le monde arrive'); assert.equal(b.table.length, 4); assert.equal(b.gagnants.length, 1); assert.ok(b.table.every((e) => /sortie/.test(e.sub)));
});

// --- les dix règles de la fabrique ----------------------------------------------------------------
const mix = (k, x = {}) => cleanMix({ ...defMix(), place: 'port', laps: 2, n: 5, arms: false, arme: 'aucune', [k]: true, ...x }), course = (m, seed = 5) => { const B = buildMix(m, !!placeById(m.place).big, moi, seed), r = new Race(piste(m.place), B.E, { ...B.opts }); r.player.auto = true; return r; };
test('dix règles : chacune se coche, se raconte, se range à part, et la course va au bout', () => {
  assert.equal(EXTRA_K.length, 10); for (const k of EXTRA_K) { const m = mix(k); assert.equal(m[k], true, k); assert.ok(tell(m).includes(EXTRA[k][0])); assert.ok(nameMix(m)); assert.ok(mixKey(m).includes(`/${k}`) && !mixKey(defMix()).includes(`/${k}`)); const r = course(m); let n = 0; while (!r.rules.done && n++ < 120 * 150) { r.step(H); r.events.length = 0; } assert.ok(r.rules.done, `${k} : course finie`); sain(r); assert.ok(Array.isArray(r.rules.extra.hud())); }
  for (const k of A_DEUX) assert.equal(mix(k, { n: 0 })[k], false, `${k} : pas tout seul`); const N = mix('noir', { nuit: true, heure: 'soir' }); assert.deepEqual([N.nuit, N.heure, buildMix(N, false, moi, 1).nuit], [false, 'lieu', 'noir']);
});
test('dix règles : absentes du défi du jour avant le 14 janvier 2027, présentes ensuite', () => {
  const jour = (d) => new Date(d).toISOString().slice(0, 10); for (let d = Date.UTC(2026, 11, 20); d < Date.UTC(2027, 0, 14); d += 864e5) assert.ok(!EXTRA_K.some((k) => dailyMix(jour(d))[k]), jour(d)); let n = 0; for (let d = Date.UTC(2027, 0, 14); d < Date.UTC(2027, 3, 14); d += 864e5) if (EXTRA_K.some((k) => dailyMix(jour(d))[k])) n++; assert.ok(n > 15, `${n} jours sur 90`);
});
test('dix règles : aimants, câble, tailles, échange, décharge et ressorts font ce qu\'ils disent', () => {
  const pas = (r, s, f) => { for (let i = 0; i < s * 120; i++) { r.step(H); f?.(r); r.events.length = 0; } };
  { const r = course(mix('laisse')), C = r.extra.C; assert.ok(C.some((p) => p.includes(r.player)), 'le joueur aussi est attaché'); let mx = 0; pas(r, 30, () => { for (const p of C) if (p.on) mx = Math.max(mx, Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y)); }); assert.ok(mx < 20, `câble à ${mx.toFixed(1)} m`); }
  { const r = course(mix('tailles')); const G = new Set(); pas(r, 40, () => { for (const c of r.racers) { G.add(c.gv); assert.ok(Math.abs(c.len / c.dim.len - c.gab) < 1e-6); } }); assert.ok(G.size >= 4 && [...G].every((g) => TAILLES.includes(g))); assert.ok(racerById('mistral').len === r.player.dim.len, 'le catalogue ne bouge pas'); }
  { const r = course(mix('echange')); let n = 0; pas(r, 60, () => { const e = r.events.find((q) => q.type === 'echange'); if (e) { n++; assert.ok(e.a !== e.b && e.a.lap === e.b.lap, 'même tour'); } }); assert.ok(n >= 2, `${n} échanges`); }
  { const r = course(mix('murs', { n: 0 })), P = r.player; pas(r, 4); const h = P.hp; const q = r.track.at(P.i * r.track.ds, r.track.hw[P.i] + 1.4); Object.assign(P, { x: q.x, y: q.y }); let d = 0; pas(r, 0.4, () => { d += r.events.filter((e) => e.type === 'decharge').length; }); assert.ok(d === 1 && P.hp < h, 'hors de la route, une décharge'); }
  { const r = course(mix('aimant')); assert.equal(r.extra.pole, 1); pas(r, 12); assert.equal(r.extra.pole, -1); } { const r = course(mix('crescendo')); const a = r.extra.cres; pas(r, 60); assert.ok(r.extra.cres > a + 0.3 && r.extra.cres <= 1.42); } { const r = course(mix('rebond')); let n = 0; pas(r, 30, () => { n += r.events.filter((e) => e.type === 'boing').length; }); assert.ok(n > 5, `${n} rebonds`); }
});

// --- conduite à un pouce ----------------------------------------------------------------------------
test('pouce : sans toucher on finit, en choisissant sa file on va plus vite', () => {
  const temps = (f) => { const r = course(cleanMix({ ...defMix(), place: 'port', laps: 2, n: 0, arms: false, arme: 'aucune' })), c = r.player, T = r.track, P = new Pouce(); c.auto = false; assert.ok(enFile(r) && pouceOk(r)); for (let i = 0; i < 120 * 120 && !c.finished; i++) { if (i % 2 === 0) { P.lire(c.ctl, r, c, 2 * H, 200); f?.(P, r, c, T); } r.step(H); r.events.length = 0; } assert.ok(c.finished); return c.finishTime; };
  const rien = temps(), file = temps((P, r, c, T) => { const j = (c.i + Math.round((5.5 + c.vf * 0.36) / T.ds)) % T.n; P.o = (r.line[j] / (T.hw[j] - 1.5)) * (T.hw[c.i] - 1.5); }); assert.ok(file < rien - 2, `${rien.toFixed(1)} sans rien faire, ${file.toFixed(1)} en choisissant`);
});
test('pouce : glisser, monter, descendre, taper', () => {
  const r = course(cleanMix({ ...defMix(), place: 'port', laps: 2, n: 0 })), c = r.player, P = new Pouce(), k = c.ctl; for (let i = 0; i < 600; i++) { r.step(H); r.events.length = 0; } c.auto = false; const lire = () => P.lire(k, r, c, H, 200); lire(); const o = P.o; P.toucher([{ id: 1, x: 200, y: 600 }], 10); lire(); assert.ok(Math.abs(P.o - o) < 0.01, 'poser le doigt ne change rien'); P.toucher([{ id: 1, x: 240, y: 600 }], 10.3); lire(); assert.ok(P.o > o + 1, 'à droite'); assert.ok(!k.turbo); P.toucher([{ id: 1, x: 240, y: 540 }], 10.5); lire(); assert.ok(k.turbo); P.toucher([{ id: 1, x: 240, y: 670 }], 10.7); lire(); assert.ok(k.brake === 1 && !k.gas && !k.turbo); P.toucher([], 11); lire(); assert.ok(!k.mine && !k.brake); P.toucher([{ id: 2, x: 100, y: 500 }], 12); P.toucher([], 12.1); lire(); assert.ok(k.mine, 'une tape brève'); for (let i = 0; i < 40; i++) lire(); assert.ok(!k.mine);
  P.inv = true; P.toucher([{ id: 3, x: 200, y: 600 }], 20); lire(); const u = P.o; P.toucher([{ id: 3, x: 230, y: 600 }], 20.4); lire(); assert.ok(P.o < u, 'volant inversé'); const a = course(cleanMix({ ...defMix(), goal: 'derby', place: 'cuve', n: 3 })); assert.ok(!enFile(a) && pouceOk(a), 'dans une arène, le doigt tient le volant'); assert.ok(!pouceOk({ elec: true }) && !pouceOk({ manuel: true }) && !pouceOk(null));
});
