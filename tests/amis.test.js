// Les parties entre amis : épreuves notées, décathlon, « Cap ou pas cap », « Contre nous-mêmes », et la ligue qui retient tout.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Race } from '../js/sim.js';
import { buildTrack } from '../js/track.js';
import { buildBig } from '../js/bigtrack.js';
import { placeById } from '../js/data/places.js';
import { buildMix, cleanMix } from '../js/mix.js';
import { EPREUVES, FORMATS_D, CORSER, MOTS } from '../js/data/defis.js';
import { monter, mesurer, points, valeur, possible, engin, lire } from '../js/epreuves.js';
import { racerById } from '../js/data/race.js';
import * as A from '../js/amis.js';

const TR = {}, lieu = (id, rev = false) => (TR[id + rev] ||= (placeById(id).big ? buildBig : buildTrack)(placeById(id), rev)), J = (n) => ['Ana', 'Bob', 'Cléo', 'Dan', 'Élie', 'Fay', 'Gus', 'Hoa'].slice(0, n).map((nom, i) => ({ nom, col: A.TEINTES_L[i] })), copie = (o) => JSON.parse(JSON.stringify(o)), ME = { name: 'Ana', color: '#ff5a3c', color2: '#f3efe6', pattern: 'bandes', num: 7 };

test('chaque épreuve existe, se lance, et rapporte des points raisonnables', () => {
  for (const e of EPREUVES) {
    for (const c of Object.keys(CORSER)) if (possible(e.id, c)) { const car = engin(e.id, c); assert.ok(car === null || racerById(car), `${e.id} ${c} ${car}`); }
    assert.equal(points(e.id, e.zero), 0, e.id); assert.equal(points(e.id, e.or), 1000, e.id); assert.equal(points(e.id, null), 0); assert.ok(points(e.id, valeur(e.id, 500)) > 250 && points(e.id, valeur(e.id, 500)) < 800, e.id); assert.ok(lire(e.id, e.or).length > 1);
    const M = monter(e.id, ME, { seed: 3 }), r = new Race(lieu(M.offre.track, M.offre.reverse), M.E, { ...M.opts, laps: M.offre.laps }); for (let i = 0; i < 240; i++) { r.step(1 / 120); r.events.length = 0; } assert.ok(r.player && !r.player.gone, e.id); r.player.gone = true; assert.equal(mesurer(e.id, r), null, `${e.id} abandonnée`);
  }
  for (const [, n, L] of Object.values(FORMATS_D)) if (L) { assert.equal(L.length, n); assert.equal(new Set(L).size, n); }
});

test('décathlon : chacun passe partout, le premier à passer change, et on peut s\'arrêter au milieu', () => {
  let d = A.newDeca({ fmt: 'dix', J: J(3), bots: 5, lvl: 1, seed: 4 }); const ouvre = []; let g = 0; while (!A.finiD(d) && g++ < 99) { const q = A.quiD(d); if (d.i === 0) ouvre.push(q); const r = A.passerD(d, q === 1 ? valeur(d.L[d.k], 900) : g % 7 ? valeur(d.L[d.k], 400) : null); assert.equal(r.q, q); if (!A.finiD(d)) assert.deepEqual(A.cleanDeca(copie(d)), d, 'relecture identique'), (d = A.cleanDeca(copie(d))); }
  assert.equal(g, 30); assert.deepEqual(ouvre.slice(0, 4), [0, 1, 2, 0]); const T = A.general(d); assert.equal(T.length, 8); assert.equal(T.filter((e) => !e.bot)[0].nom, 'Bob'); assert.deepEqual(T.map((e) => e.pos), [...T.map((e) => e.pos)].sort((a, b) => a - b)); assert.ok(T.every((e, i) => !i || e.p <= T[i - 1].p)); assert.equal(A.tableau(d, 0).length, 8);
  const R = {}; A.noterRecordsD(R, d, { id: 'accel', q: 1, v: 8 }); assert.equal(R.ep.accel.nom, 'Bob'); assert.equal(R.tot.dix.nom, 'Bob'); assert.deepEqual(A.cleanRecD(copie(R)), R); assert.equal(A.cleanDeca({ L: ['zut'] }), null); assert.equal(A.cleanDeca(null), null);
});

test('cap ou pas cap : faire aussi bien ou prendre une lettre, jusqu\'au dernier debout', () => {
  const c = A.newCap({ mot: 'TOLE', J: J(3), seed: 9 }); let g = 0, r; while (!c.fini && g++ < 200) { if (!c.defi) { assert.equal(c.P.length, 3); assert.ok(c.P.every((p) => possible(p.id, p.corse))); A.choisir(c, c.P[0].id, c.P[0].corse); } const i = A.quiC(c), id = c.defi.id; r = A.jouerC(c, i === 0 ? valeur(id, 950) : i === 1 ? valeur(id, 700) : null); if (!c.fini) assert.ok(A.cleanCap(copie(c))); }
  assert.ok(g < 200); assert.equal(r.suite, 'fin'); assert.deepEqual(A.podiumC(c).map((e) => e.nom), ['Ana', 'Bob', 'Cléo']); assert.equal(A.debout(c).length, 1); assert.ok(c.J[2].o < c.J[1].o, 'le premier sorti est le dernier du classement');
  const e = A.newCap({ mot: 'CASSE', J: J(2), seed: 2 }); A.choisir(e, 'slalom'); assert.equal(A.jouerC(e, null).suite, 'passe', 'le meneur rate : personne ne prend de lettre'); assert.equal(e.m, 1); assert.ok(e.J.every((j) => j.l === 0)); for (const m of Object.keys(MOTS)) assert.ok(m.length >= 4); assert.equal(A.cleanCap({ mot: 'ZUT' }), null);
});

// un vrai tour de piste, conduit par le pilote automatique
function tour(n, seed, percuter = false) {
  const q = A.quiN(n), x = cleanMix({ goal: 'soi', place: n.place, car: n.car, laps: 1, sens: n.sens, boost: n.boost, bonus: false, lvl: 1 }), B = buildMix(x, false, { ...ME, name: n.J[q].nom }, seed); B.opts.rules.nous = { T: n.T, J: n.J, q }; const r = new Race(lieu(n.place), B.E, { ...B.opts, countdown: 0.2 }), D = r.rules.soi, E = []; r.player.auto = true; let vu = false;
  for (let i = 0; i < 120 * 90 && !r.rules.done; i++) { if (percuter && !vu && r.time > 6 && D.L.length) { vu = true; const d = D.L[0], P = r.player; let bf = 0, bd = 1e9; for (let f = 0; f < 1; f += 0.002) { D.poser(d, f); const q = Math.hypot(d.x - P.x, d.y - P.y); if (q < bd) { bd = q; bf = f; } } D.poser(d, bf); } r.step(1 / 120); for (const e of r.events) if (e.type === 'double') E.push(e); r.events.length = 0; } return { r, D, E, out: A.passerN(n, { t: r.rules.done?.win ? D.J[0].t : null, S: D.S, contacts: D.C2.map((c) => ({ ...c })) }) };
}
test('contre nous-mêmes : le tour des uns gêne les autres, et rapporte à son auteur', () => {
  let n = A.newNous({ J: J(2), place: 'port', car: 'mistral', manches: 2, seed: 3 }); const a = tour(n, 1); assert.ok(a.r.rules.done.win); assert.equal(a.out.c, 0); assert.equal(n.T.length, 1); n = A.cleanNous(copie(n)); assert.ok(n);
  const b = tour(n, 2, true); assert.equal(b.D.L.length, 1); assert.equal(b.D.L[0].nom, 'Ana'); assert.equal(b.E.length, 1, 'un choc, un seul'); assert.equal(b.E[0].nom, 'Ana'); assert.deepEqual(b.out.dons, [{ j: 0, n: 1 }]); assert.equal(n.R[1].c, 1); assert.equal(n.R[0].g, 1); assert.equal(n.T.length, 2); assert.ok(b.r.rules.done?.win, 'un contact ne fait pas perdre la partie');
  const T = A.tableN(n), t = (i) => T.find((e) => e.i === i); assert.ok(Math.abs(t(1).t - (n.R[1].t[0] + A.TOUCHE)) < 1e-9); assert.ok(Math.abs(t(0).t - (n.R[0].t[0] - A.CADEAU)) < 1e-9); A.passerN(n, { t: null, S: null }); assert.equal(n.R[1].t.length, 2, 'Bob ouvre la deuxième manche'); assert.equal(n.R[1].t[1], null); assert.equal(A.tableN(n)[0].nom, 'Ana'); assert.equal(n.T.length, 2, 'un tour raté ne laisse pas de double'); assert.equal(A.finiN(n), false); A.passerN(n, { t: 30, S: a.D.S }); assert.ok(A.finiN(n)); assert.equal(A.cleanNous({}), null);
});

test('la ligue : inscription toute seule, points, saisons, et relecture', () => {
  const l = A.newLigue(); assert.equal(A.enregistrer(l, 'deca', [{ nom: 'Joueur 1', pos: 1 }, { nom: 'Ana', pos: 2 }]), null, 'il faut deux vrais noms'); const r = A.enregistrer(l, 'wifi', [{ nom: 'Ana', pos: 1 }, { nom: 'Bob', pos: 2 }, { nom: 'Cléo', pos: 2 }], 1000); assert.deepEqual(r.G.map((g) => [g.nom, g.p]), [['Ana', 3], ['Bob', 0], ['Cléo', 0]]); assert.equal(l.J.length, 3);
  A.enregistrer(l, 'cap', [{ nom: 'cleo', pos: 1 }, { nom: 'ANA', pos: 2 }], 2000); assert.equal(l.J.length, 3, 'accents et majuscules : la même personne'); assert.deepEqual(A.classement(l).map((e) => [e.nom, e.p, e.pos]), [['Ana', 3, 1], ['Cléo', 2, 2], ['Bob', 0, 3]]); assert.equal(A.classement(l, null, 'cap').length, 2); const f = A.faceAFace(l, l.J[0].id); assert.deepEqual(f.map((e) => [e.nom, e.g, e.p, e.n]), [['Cléo', 1, 1, 0], ['Bob', 1, 0, 0]]);
  for (let i = 0; i < 3; i++) A.enregistrer(l, 'quilles', [{ nom: 'Bob', pos: 1 }, { nom: 'Ana', pos: 2 }]); assert.equal(A.domaine(l, A.profil(l, 'bob').id), 'quilles'); assert.ok(A.nouvelleSaison(l, 5000)); assert.equal(l.P[0].L[0].nom, 'Bob'); assert.equal(A.classement(l)[0].n, 0); assert.equal(A.nouvelleSaison(l), false, 'une saison vide ne se range pas');
  assert.deepEqual(A.cleanLigue(copie(l)), l); assert.equal(A.renommer(l, l.J[1].id, 'Ana'), false); assert.ok(A.renommer(l, l.J[1].id, 'Bobby')); A.retirer(l, l.J[1].id); assert.ok(l.M.every((m) => m.L.length > 1)); assert.deepEqual(A.cleanLigue({ J: 'x', M: [null, 3], P: {} }).M, []);
});
