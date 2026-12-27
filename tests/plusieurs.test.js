// À plusieurs : manches sur un seul écran, course à deux, football, démolition, accélération.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/sim.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { placeById } from '../js/data/places.js';
import { JEUX_M, CMD, defMulti, cleanMulti, decoupe, buildMulti, finiMulti, bilanMulti, compter, lieuxM } from '../js/plusieurs.js';

const TR = {}, lieu = (id) => (TR[id] ||= (placeById(id).big ? buildBig : buildTrack)(placeById(id))), H = 1 / 120;
const jouer = (m, { max = 200, seed = 5, skills = [0.95, 0.7, 0.8, 0.9], noms = ['Ana', 'Bob', 'Cléo', 'Dan'], fn = null } = {}) => { const M = cleanMulti({ ...defMulti(), ...m }), B = buildMulti(M, noms, seed), r = new Race(lieu(B.track), B.E, { ...B.opts, countdown: Math.min(0.5, B.opts.countdown) }), E = {}; r.humains.forEach((c, i) => { c.auto = true; c.skill = skills[i]; }); while (!finiMulti(M, r) && r.time < max) { r.step(H); for (const e of r.events) (E[e.type] ||= []).push(e); r.events.length = 0; fn?.(r); } return { M, r, E, fini: finiMulti(M, r), out: bilanMulti(M, r) }; };

test('réglages : tout est ramené à quelque chose de jouable', () => {
  assert.deepEqual(cleanMulti(null), cleanMulti(defMulti())); assert.deepEqual(cleanMulti(cleanMulti({ jeu: 'foot', joueurs: 4 })), cleanMulti({ jeu: 'foot', joueurs: 4 }));
  const a = cleanMulti({ jeu: 'zut', joueurs: 99, place: 'monza', J: [{ cmd: 'fl', car: 'x' }, { cmd: 'fl' }, 3, null] }); assert.equal(a.jeu, 'manches'); assert.equal(a.joueurs, 4); assert.equal(a.place, 'port'); assert.equal(new Set(a.J.map((q) => q.cmd)).size, 4, 'jamais deux joueurs sur les mêmes touches'); assert.ok(a.J.every((q) => q.car === 'mistral'));
  assert.equal(cleanMulti({ jeu: 'course', pose: 'plat', joueurs: 4 }).joueurs, 2); assert.equal(cleanMulti({ jeu: 'manches', joueurs: 1, bots: 0 }).bots, 1); assert.equal(cleanMulti({ jeu: 'course', place: 'monza' }).place, 'monza'); assert.equal(cleanMulti({ jeu: 'foot', armes: true }).armes, false); assert.equal(cleanMulti({ jeu: 'accel', pose: 'plat' }).vue, 'split');
  const K = Object.values(CMD).filter((c) => c.k).flatMap((c) => Object.values(c.k).flat()); assert.equal(new Set(K).size, K.length, 'aucune touche en double entre les joueurs'); for (const k of ['KeyP', 'KeyM', 'Escape', 'KeyV']) assert.ok(!K.includes(k), k);
  for (const k in JEUX_M) if (JEUX_M[k].cats) assert.ok(lieuxM(k).length >= (k === 'elec' ? 3 : 5), k); const e = cleanMulti({ jeu: 'elec', pose: 'plat', joueurs: 4, tours: 1 }); assert.deepEqual([e.joueurs, e.vue, e.bots, e.tours, e.place], [4, 'meme', 0, 5, 'elec-salon'], 'circuit électrique : à quatre autour du même téléphone');
});
test('l\'écran se coupe sans trou ni recouvrement', () => {
  for (const [n, sens, pose] of [[2, 'cote', 'droit'], [2, 'haut', 'droit'], [3, 'cote', 'droit'], [4, 'cote', 'droit'], [2, 'cote', 'plat']]) { const L = decoupe(cleanMulti({ jeu: 'course', joueurs: n, sens, pose })); assert.equal(L.length, n); const s = L.reduce((q, v) => q + v.r[2] * v.r[3], 0); assert.equal(s, n === 3 ? 0.75 : 1); for (const a of L) for (const b of L) if (a !== b) assert.ok(a.r[0] + a.r[2] <= b.r[0] || b.r[0] + b.r[2] <= a.r[0] || a.r[1] + a.r[3] <= b.r[1] || b.r[1] + b.r[3] <= a.r[1]); assert.equal(L.filter((v) => v.tete).length, pose === 'plat' ? 1 : 0); }
  assert.equal(decoupe(cleanMulti({ jeu: 'manches' })), null);
});
test('manches : le meilleur l\'emporte, chaque manche a un gagnant ou personne, et on repart côte à côte', () => {
  let depart = null; const { r, E, fini, out, M } = jouer({ jeu: 'manches', joueurs: 2, points: 3 }, { max: 400, fn: (r) => { const G = r.rules.game; if (G.st === 'pret' && G.t < 0.02) { const L = G.L.map((e) => e.c); depart = Math.max(depart || 0, Math.hypot(L[0].x - L[1].x, L[0].y - L[1].y)); assert.ok(L.every((c) => !c.out && !c.dead)); } } });
  assert.ok(fini, `pas finie en ${r.time | 0} s`); assert.equal(out.gagnants.length, 1); assert.equal(out.table[0].v, 3); assert.equal(out.table[0].name, 'Ana'); assert.ok(depart > 1.8 && depart < 9, `écart au départ ${depart}`); assert.ok(E.manche.filter((e) => e.k === 'pret').length >= 2); assert.equal(E.manche.filter((e) => e.k === 'match').length, 1); assert.equal(E.manche.filter((e) => e.k === 'hors').length + E.manche.filter((e) => e.k === 'casse').length, r.rules.game.n); assert.equal(M.points, 3);
});
test('manches : celui qui s\'arrête sort de l\'écran, la caméra garde la tête', () => {
  const M = cleanMulti({ jeu: 'manches', joueurs: 2, points: 3 }), B = buildMulti(M, ['A', 'B'], 2), r = new Race(lieu('port'), B.E, { ...B.opts, countdown: 0 }), G = r.rules.game, [a] = r.humains; a.auto = true; let t = null; while (r.time < 20 && t === null) { r.step(H); const H1 = G.L[0]; if (!H1.hors) assert.ok(Math.abs(a.x - G.x) < G.cadre.w && Math.abs(a.y - G.y) < G.cadre.h, 'la tête reste dans l\'image'); if (r.events.some((e) => e.type === 'manche' && e.k === 'hors')) t = r.time; r.events.length = 0; } assert.ok(t && t < 9, `sorti à ${t}`); assert.ok(G.L[1].hors); assert.equal(G.L[0].pts, 1);
});
test('manches à quatre avec des armes : tout le monde revient à neuf', () => {
  const { r, fini } = jouer({ jeu: 'manches', joueurs: 3, bots: 1, points: 3, armes: true, place: 'neon' }, { max: 500, fn: (r) => { const G = r.rules.game; if (G.st === 'pret' && G.t < 0.02) for (const e of G.L) assert.ok(e.c.hp === e.c.hpMax && e.c.ammo === 100 && !e.c.dead); } }); assert.ok(fini); assert.equal(r.racers.length, 4);
});
test('course à deux : chacun finit, la partie attend le second mais pas toute la nuit', () => {
  const a = jouer({ jeu: 'course', joueurs: 2, tours: 2, bots: 2 }, { max: 260 }); assert.ok(a.fini); assert.equal(a.out.table.length, 4); assert.equal(a.out.gagnants.length, 1); assert.ok(a.r.humains.every((c) => c.finished));
  const M = cleanMulti({ jeu: 'course', joueurs: 2, tours: 1 }), B = buildMulti(M, [], 3), r = new Race(lieu('port'), B.E, { ...B.opts, countdown: 0 }); r.humains[0].auto = true; while (!finiMulti(M, r) && r.time < 200) r.step(H); assert.ok(r.time < 130, `le second n'est jamais parti, fin à ${r.time | 0} s`); assert.equal(bilanMulti(M, r).table[0].name, 'Joueur 1');
});
test('course sur un grand circuit, avec robots', () => { const { fini, out } = jouer({ jeu: 'course', joueurs: 2, tours: 1, bots: 3, place: 'monaco', J: [{ car: 'mono', cmd: 'fl' }, { car: 'gt', cmd: 'zq' }] }, { max: 300 }); assert.ok(fini); assert.equal(out.table.length, 5); });
test('football : à deux l\'un contre l\'autre, ou ensemble contre des robots', () => {
  const a = jouer({ jeu: 'foot', joueurs: 2, duree: 60 }, { max: 400 }); assert.ok(a.fini); assert.deepEqual(a.r.cars.map((c) => c.team), ['bleu', 'rouge']); assert.equal(a.out.score.length, 2); if (!a.out.nul) assert.equal(a.out.gagnants.length, 1);
  const B = buildMulti(cleanMulti({ jeu: 'foot', joueurs: 2, camp: 'ensemble' }), [], 4); assert.equal(B.E.filter((e) => e.team === 'bleu' && e.isPlayer).length, 2); assert.equal(B.E.filter((e) => e.team === 'rouge' && !e.isPlayer).length, 2); const C = buildMulti(cleanMulti({ jeu: 'foot', joueurs: 3 }), [], 4); assert.equal(C.E.length, 4);
  const h = jouer({ jeu: 'foot', sol: 'glace', joueurs: 2, duree: 60 }, { max: 400 }); assert.equal(h.r.track.def.id, 'glace'); assert.equal(h.r.rules.game.ball.kind, 'palet'); assert.ok(h.fini); assert.equal(cleanMulti({ jeu: 'foot', sol: 'boue' }).place, 'stade');
});
test('démolition : le dernier debout gagne', () => { const { fini, out, r } = jouer({ jeu: 'demo', joueurs: 2, bots: 2 }, { max: 330 }); assert.ok(fini, `encore ${r.racers.filter((c) => !c.dead).length} debout à ${r.time | 0} s`); assert.equal(out.table.length, 4); assert.equal(out.gagnants.length, 1); });
test('accélération à deux : premier à deux passages', () => { const { fini, out, r } = jouer({ jeu: 'accel', dist: 200 }, { max: 90, skills: [1, 0.7] }); assert.ok(fini); assert.equal(out.table[0].v, 2); assert.equal(out.table[0].name, 'Ana'); assert.ok(r.rules.game.deux.every((j) => j.hum)); assert.notEqual(r.humains[0].y, r.humains[1].y); });
test('à armes égales, une 2 CV tient tête à une monoplace', () => { const J = [{ car: 'mono', cmd: 'fl' }, { car: 'bus', cmd: 'zq' }], f = (egal) => { const E = buildMulti(cleanMulti({ jeu: 'course', joueurs: 2, egal, J }), [], 1).E; return E[0].stats.vmax / E[1].stats.vmax; }; assert.ok(f(true) < 1.25); assert.ok(f(false) > 1.5); });
test('la soirée compte les victoires par nom', () => { const s = compter({ Ana: 1 }, { gagnants: [{ name: 'Ana', joueur: 0 }, { name: 'Robot', joueur: null }] }); assert.deepEqual(s, { Ana: 2 }); });
