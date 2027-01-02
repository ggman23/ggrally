// Les vraies villes : chaque relevé se lit, on y roule, le guidage respecte les sens uniques, et ce qu'on y fait se garde.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chargerVille, relever, rues, buildVille, dansPoly, nomsLocaux, SOL, passer, chezVoisin, SEUIL } from '../js/ville.js';
import { Race } from '../js/sim.js';
import { newFiche, newVille, ficheDe, cleanVille, joindreVille, tirerRues, cherchables, cleRue } from '../js/viree.js';
import { COMMUNES, VILLES, villeById, NIVEAUX, NOMBRES, PRIME_RUE, PEINE_AIDE, CREDIT } from '../js/data/ville.js';
import { PLACES, placeById } from '../js/data/places.js';
import { racerById, fightStats } from '../js/data/race.js';
import { newPro, sanitizePro } from '../js/modes.js';
import { mergePro } from '../js/save.js';
import { rivalsFor } from '../js/mix.js';
import { foule } from '../js/voyage.js';
import { heureVille } from '../js/envilles.js';
import { rng } from '../js/util.js';
import { noter } from '../js/chercher.js';

await chargerVille('lemansv');
const T = buildVille('vaires'), EPREUVES = villeById('vaires').epreuves, H = 1 / 120, lieu = (n) => T.repere.find((l) => l.nom === n);
function monter(o = {}, { monde = newFiche(), seed = 7, n = 12 } = {}, T0 = T) {
  const c = racerById('mistral'), st = fightStats(c, {}, true), R = rng(seed), E = [{ isPlayer: true, did: 'me', name: 'Moi', car: c, up: {}, stats: st, color: '#d9280f', color2: '#ffffff', num: 9, pattern: 'uni', life: 1.4, at: { x: monde.x ?? 0, y: monde.y ?? 0, a: monde.a } }], npc = foule(E, st, R, n); for (const e of rivalsFor({ car: 'mistral', opp: 'cat', n: 3, lvl: 1, arms: false, arme: 'aucune' }, true, R, st)) npc('rival', e);
  const r = new Race(T0, E, { mode: 'jeu', unarmed: true, special: false, countdown: 0, seed, rubber: 1, balade: { ville: true, monde, ...o } }); return { r, P: r.player, R: r.rules, m: monde };
}
const rouler = (r, s, fin = () => false) => { const V = []; for (let i = 0; i < s * 120; i++) { r.step(H); for (const e of r.events) V.push(e); r.events.length = 0; if (fin(V)) break; } return V; };
const pilote = (R, P) => { P.auto = true; P.soin = 0.93; P.brain = (q, k, dt) => { if (R.course) P.reste = R.course.reste; R.courir(P, dt); }; };

test('le relevé : rues, maisons, rails, eau, adresses, dans le cadre', () => {
  const B = relever('vaires'), [x0, y0, x1, y1] = B.cadre; assert.ok(B.R.length > 1200 && B.N.length > 1000); assert.ok(B.toits.length > 5000); assert.equal(B.noms.length, 141); assert.equal(B.locales.length, 130); assert.equal(B.lieux.length, 38); assert.ok(B.rails.length > 150 && B.arbres.length > 1200 && B.passages.length > 350);
  for (const b of B.toits) { assert.ok(b.h >= 2 && b.h < 40, `hauteur ${b.h}`); assert.ok(b.P.length >= 3); } const S = new Set(B.sols.map((s) => s.k)); for (const k of ['bois', 'eau', 'ballast', 'stade', 'parking', 'cimetiere']) assert.ok(S.has(SOL[k]), k); for (const r of B.R) { assert.ok(r.hw > 1.2 && r.hw < 7); assert.ok(r.nom < B.noms.length); }
  for (const l of B.lieux) assert.ok(l.x > x0 && l.x < x1 && l.y > y0 && l.y < y1, l.nom); assert.ok(dansPoly(B.contour, 400, -300), 'le centre est dans la commune'); const km = rues('vaires').A.reduce((s, e) => s + e.len, 0) / 1000; assert.ok(km > 85 && km < 95, `${km} km`);
});
test('les repères sont à leur place les uns par rapport aux autres', () => { // vraies positions : gare au nord, Marne au sud, mairie tout près de la gare
  const g = lieu('Gare de Vaires - Torcy'), m = lieu('Mairie de Vaires-sur-Marne'), s = lieu('Stade Nautique Olympique - Eaux Calmes - Paris 2024'); assert.ok(g.y < m.y && m.y < s.y); const d = Math.hypot(g.x - m.x, g.y - m.y); assert.ok(d > 150 && d < 250, `gare-mairie ${d} m`); assert.ok(T.terre(-200, 760) < 0 || T.cote(-532, 829) < 400); assert.ok(T.sols.some((q) => q.k === SOL.eau));
});
test('toutes les rues se rejoignent, aucune n\'est sous l\'eau ni murée', () => {
  const vus = new Set([0]), file = [0]; while (file.length) { const n = file.pop(); for (const [e, z] of T.par[n]) { const o = z ? e.a : e.b; if (!vus.has(o)) { vus.add(o); file.push(o); } } } assert.equal(vus.size, T.nx.length, 'un carrefour isolé');
  const out = { x: 0, y: 0 }; let bloque = 0; for (let i = 0; i < T.n; i++) { assert.ok(T.terre(T.px[i], T.py[i], T.zs[i]) > 0, `rue noyée : ${T.nomEn(i)}`); if (T.hit(i, T.px[i], T.py[i], 1, out, T.zs[i]) > 0) bloque++; assert.ok(Number.isFinite(T.k[i])); } assert.ok(bloque < 8, `${bloque} points bouchés`);
});
test('les murs arrêtent une voiture, et la repoussent dehors', () => {
  const out = { x: 0, y: 0 }; let n = 0; for (const b of T.batis) { if (b.k !== 0 || b.porche || n > 300) continue; const a = b.P[0], c = b.P[1], l = Math.hypot(c[0] - a[0], c[1] - a[1]); if (l < 6) continue; const x = (a[0] + c[0]) / 2, y = (a[1] + c[1]) / 2, nx = (c[1] - a[1]) / l, ny = -(c[0] - a[0]) / l; if (T.bord(x, y) < 1 || [0.9, 1.8, 2.8].some((u) => T.dansBati(x + nx * u, y + ny * u))) continue; const p = T.hit(0, x + nx * 0.6, y + ny * 0.6, 1, out); if (p < 0) continue; n++; assert.ok(p > 0.3); const q = { x: x + nx * 0.6 - out.x * p, y: y + ny * 0.6 - out.y * p }; assert.ok(!T.dansBati(q.x, q.y), 'poussée dans la maison'); } assert.ok(n > 200, `${n} murs essayés`);
});
test('le guidage mène partout, et prend les sens uniques dans le bon sens', () => {
  const g = lieu('Gare de Vaires - Torcy'), contre = []; for (const l of T.repere) { const i = T.rueProche(l.x, l.y), C = T.champ(T.px[i], T.py[i], i), L = T.itineraire(C, T.rueProche(g.x, g.y)); assert.equal(L[L.length - 1], i, `${l.nom} : on n'arrive pas`); for (let q = 1; q < L.length; q++) { assert.ok(Math.hypot(T.px[L[q]] - T.px[L[q - 1]], T.py[L[q]] - T.py[L[q - 1]]) < 6.5, `${l.nom} : un saut`); const e = T.A[T.ed[L[q]]]; if (e.s && T.ed[L[q]] === T.ed[L[q - 1]] && Math.sign(L[q] - L[q - 1]) !== e.s) contre.push(l.nom); } } assert.ok(new Set(contre).size <= 1, [...new Set(contre)].join(', '));
  assert.ok(T.A.filter((e) => e.s).length > 150, 'des sens uniques');
});
test('la ville n\'entre dans aucune liste de circuits', () => { assert.ok(placeById('vaires').ville); assert.ok(!PLACES.some((p) => p.id === 'vaires')); assert.match(CREDIT, /OpenStreetMap.*ODbL.*IGN/); });
test('on démarre devant la gare, et chaque nouvelle rue se compte une fois', () => {
  const { r, P, R, m } = monter(), g = lieu('Gare de Vaires - Torcy'); assert.ok(Math.hypot(P.x - g.x, P.y - g.y) < 60); const dans = (nom) => { const q = T.parNom.find((z) => z.nom === nom); R.deposer(q.x, q.y); P.x = T.px[q.i]; P.y = T.py[q.i]; P.i = q.i; return rouler(r, 1); };
  const V = dans('Avenue Jean Jaurès'), e = V.find((q) => q.type === 'rue' && q.nom === 'Avenue Jean Jaurès'); assert.ok(e?.neuve); assert.ok(m.rues.includes('Avenue Jean Jaurès')); assert.ok(R.gain >= PRIME_RUE); dans('Boulevard de Lorraine'); const V2 = dans('Avenue Jean Jaurès'); assert.ok(!V2.some((q) => q.type === 'rue' && q.neuve && q.nom === 'Avenue Jean Jaurès')); assert.equal(m.rues.filter((q) => q === 'Avenue Jean Jaurès').length, 1);
});
test('la circulation roule dans le bon sens, sans se monter dessus', () => {
  const { r, R, P } = monter({}, { n: 12 }); let pas = 0, contre = 0, max = 0, bouge = 0; for (let s = 0; s < 45; s++) { rouler(r, 1); let n = 0; for (const c of R.trafic) { if (c.out) continue; n++; pas++; if (c.vf > 2) bouge++; const v = c.vo; if (v.e.s && v.dir !== v.e.s) contre++; } max = Math.max(max, n); } assert.ok(max >= 6, `${max} voitures`); assert.ok(contre / pas < 0.02, `${contre} à contresens sur ${pas}`); assert.ok(bouge / pas > 0.6, `${bouge}/${pas} roulent`); assert.ok(P.hp > 0);
  const vide = monter({ trafic: 'aucun' }, { n: 0 }); rouler(vide.r, 3); assert.equal(vide.R.trafic.length, 0);
});
test('une course d\'une adresse à l\'autre se gagne ou se perd, et se garde', () => {
  const { r, R, P, m } = monter({ course: { id: 'vague' } }); assert.equal(R.course.X.length, 3); pilote(R, P); const V = rouler(r, 170, (L) => L.some((e) => e.type === 'bilan')), b = V.find((e) => e.type === 'bilan'); assert.ok(b, `pas fini, reste ${R.course?.reste}`); assert.equal(b.n, 4); assert.ok(b.t > 40 && b.t < 170); assert.equal(m.rec['vague/3'].pos, b.pos); assert.ok(R.rivaux.filter((c) => c.arrive).length >= b.pos - 1);
});
test('une tournée enchaîne ses adresses dans l\'ordre', () => {
  const { r, R, P, m } = monter({ course: { id: 'facteur' } }), f = EPREUVES.find((e) => e.id === 'facteur'), V = []; assert.equal(R.course.X.length, 0); rouler(r, 4); for (let k = 0; k < f.via.length; k++) { assert.equal(R.course.k, k); const B = R.course.B, i = T.nearestIdx(B.x, B.y); Object.assign(P, { x: B.x, y: B.y, px: B.x, py: B.y, vx: 0, vy: 0, vf: 0, i }); V.push(...rouler(r, 0.1)); } assert.deepEqual(V.filter((e) => e.type === 'escale').map((e) => e.nom), f.via.slice(0, -1)); assert.ok(V.some((e) => e.type === 'bilan' && e.win)); assert.ok(m.rec.facteur.t > 0); assert.equal(R.course, null);
});
test('les épreuves : vraies adresses, et la longueur annoncée', () => {
  for (const f of EPREUVES) { let a = lieu(f.de), m = 0; assert.ok(a, f.de); for (const v of f.via) { const b = lieu(v); assert.ok(b, v); const i = T.rueProche(b.x, b.y); m += T.longueur(T.itineraire(T.champ(T.px[i], T.py[i], i), T.rueProche(a.x, a.y))); a = b; } assert.ok(Math.abs(m - f.m) < 25, `${f.nom} : ${Math.round(m)} m`); }
});
test('trouve la rue : des rues différentes, pas trop près, et le même tirage pour la même graine', () => {
  const g = lieu('Gare de Vaires - Torcy'), L = tirerRues(T, g.x, g.y, 10, 42); assert.equal(new Set(L).size, 10); assert.deepEqual(tirerRues(T, g.x, g.y, 10, 42).map((q) => q.nom), L.map((q) => q.nom)); assert.notDeepEqual(tirerRues(T, g.x, g.y, 10, 43).map((q) => q.nom), L.map((q) => q.nom)); let x = g.x, y = g.y; for (const q of L) { const d = Math.hypot(q.x - x, q.y - y); assert.ok(d > 260 && d < 1100, `${q.nom} à ${Math.round(d)} m`); x = q.x; y = q.y; } assert.ok(cherchables(T).length > 80);
  const { r, R, P, m } = monter({ rues: { niv: 'memoire', n: 3, seed: 5 } }), V = []; assert.equal(R.gps, null); rouler(r, 4); assert.ok(R.souffler()); assert.ok(!R.souffler(), 'une seule fois par rue'); assert.ok(R.gps); const noms = R.quete.L.map((q) => q.nom); for (let k = 0; k < 3; k++) { const q = R.quete.L[k]; Object.assign(P, { x: T.px[q.i], y: T.py[q.i], px: T.px[q.i], py: T.py[q.i], vx: 0, vy: 0, vf: 0, i: q.i }); V.push(...rouler(r, 0.05)); } const b = V.find((e) => e.type === 'bilan'); assert.ok(b); assert.deepEqual(b.quete.res.map((q) => q.nom), noms); assert.ok(b.t > PEINE_AIDE); assert.equal(m.rec[cleRue('memoire', 3)].n, 1);
});
test('au bout de la carte, on est ramené', () => {
  const { r, R, P } = monter(); let hors = -1; for (let i = 0; i < T.n; i++) if (!T.dedans(T.px[i], T.py[i])) { hors = i; break; } assert.ok(hors >= 0); rouler(r, 0.5); Object.assign(P, { x: T.px[hors], y: T.py[hors], px: T.px[hors], py: T.py[hors], vx: 0, vy: 0, vf: 0, i: hors }); const V = rouler(r, 2); assert.ok(V.some((e) => e.type === 'limite')); assert.ok(T.dedans(P.x, P.y)); assert.ok(R.sur >= 0);
});
test('ce qu\'on garde : nettoyé, fusionné, et l\'heure choisie', () => {
  const v = cleanVille({ car: 'mistral', ici: 'auchel', v: { vaires: { x: 10, y: NaN, h: 27, km: -4, rues: ['Rue Carnot', 'Rue Inventée', 'Rue Carnot', 3], rec: { jeux: { t: 90, pos: 1, n: 2 }, 'jeux/3': { t: -1 }, faux: { t: 3 }, [cleRue('boussole', 5)]: { t: 60 } }, semes: 2.7 }, auchel: { rues: ['Rue Carnot', 'Boulevard Émile Basly'], rec: { basly: { t: 120, pos: 1, n: 1 }, jeux: { t: 9 } } }, atlantide: { rues: ['Rue des Algues'] } } }, () => true), q = v.v.vaires;
  assert.equal(v.ici, 'auchel'); assert.deepEqual(Object.keys(v.v).sort(), ['auchel', 'vaires']); assert.equal(q.x, null); assert.equal(q.h, 3); assert.equal(q.km, 0); assert.deepEqual(q.rues, ['Rue Carnot']); assert.deepEqual(Object.keys(q.rec).sort(), ['jeux', 'rue/boussole/5']); assert.equal(q.semes, 2); assert.ok(v.v.auchel.rues.includes('Boulevard Émile Basly')); assert.deepEqual(Object.keys(v.v.auchel.rec), ['basly']); assert.deepEqual(cleanVille(null), newVille()); assert.equal(cleanVille({ ici: 'atlantide' }).ici, 'vaires');
  const V = (o) => ({ ...newVille(), v: { vaires: { ...newFiche(), ...o } } }), a = V({ km: 3, rues: ['Rue Carnot'], rec: { jeux: { t: 100, pos: 1, n: 4, car: 'a' }, 'jeux/3': { t: 80, pos: 2, n: 1, car: 'a' } } }), b = V({ km: 9, rues: ['Rue Carnot', 'Rue Mansard'], rec: { jeux: { t: 90, pos: 1, n: 2, car: 'b' }, 'jeux/3': { t: 95, pos: 1, n: 1, car: 'b' } } }); b.v.monts = { ...newFiche(), rues: ['Esplanade'] }; const m = joindreVille(a, b), c = m.v.vaires; assert.equal(c.km, 9); assert.equal(c.rues.length, 2); assert.deepEqual([c.rec.jeux.t, c.rec.jeux.n, c.rec['jeux/3'].pos], [90, 4, 1]); assert.deepEqual(m.v.monts.rues, ['Esplanade']);
  const p = newPro(); ficheDe(p.ville).rues.push('Rue Carnot'); p.t = 5; const z = sanitizePro(JSON.parse(JSON.stringify(p))); assert.deepEqual(z.ville.v.vaires.rues, ['Rue Carnot']); const o = newPro(); delete o.ville; assert.deepEqual(sanitizePro(o).ville, newVille()); assert.deepEqual(mergePro(p, newPro()).ville.v.vaires.rues, ['Rue Carnot']);
  assert.equal(heureVille('vraie', {}, new Date(2027, 0, 1, 18, 30)), 18.5); assert.equal(heureVille('suite', { h: 7 }), 7); assert.equal(heureVille('23', {}), 23); assert.equal(NIVEAUX.length * NOMBRES.length, 6);
});
test('une partie d\'avant les autres villes garde ses rues et ses records de Vaires', () => {
  const o = newPro(); o.ville = { car: 'berlinette', x: 120, y: -40, a: 1, h: 9, km: 31, rues: ['Rue Carnot', 'Avenue Jean Jaurès'], rec: { jeux: { t: 88, pos: 1, n: 3, car: 'mistral' } }, semes: 2, pris: 1 }; const v = sanitizePro(o).ville, f = v.v.vaires; assert.equal(v.car, 'berlinette'); assert.equal(v.ici, 'vaires'); assert.deepEqual([f.x, f.y, f.km, f.semes], [120, -40, 31, 2]); assert.deepEqual(f.rues, ['Rue Carnot', 'Avenue Jean Jaurès']); assert.equal(f.rec.jeux.t, 88);
});

// --- toutes les villes -------------------------------------------------------------------
const ATTENDU = { vaires: [5000, 130], meudon: [700, 83], monts: [13000, 439], ndm: [5300, 263], calonne: [5500, 97], auchel: [8500, 211], lemansv: [22000, 1276], monce: [3300, 125], monchy: [1300, 38] }; // maisons au moins, rues à découvrir
test('neuf communes, chacune à son adresse', () => {
  assert.deepEqual(COMMUNES.map((v) => [v.name, v.cp]), [['Vaires-sur-Marne', 77360], ['Meudon-la-Forêt', 92360], ['Saint-Jean-de-Monts', 85160], ['Notre-Dame-de-Monts', 85690], ['Calonne-Ricouart', 62470], ['Auchel', 62260], ['Le Mans', 72000], ['Moncé-en-Belin', 72230], ['Monchy-Cayeux', 62134]]); assert.equal(new Set(COMMUNES.map((v) => v.id)).size, 9); assert.ok(VILLES.every((v) => placeById(v.id).ville && !PLACES.some((p) => p.id === v.id)));
});
for (const V of COMMUNES) test(`${V.name} : rues reliées et praticables, repères dans le cadre, trajets à la bonne longueur`, () => {
  const T = buildVille(V.id), [maisons, n] = ATTENDU[V.id], out = { x: 0, y: 0 }; assert.ok(T.batis.length > maisons, `${T.batis.length} maisons`); assert.equal(nomsLocaux(V.id).length, n); assert.equal(T.locales.length, n); assert.ok(T.depart && T.dedans(T.depart.x, T.depart.y)); assert.ok(T.dedans(V.vue[0], V.vue[1]));
  const vus = new Set([0]), file = [0]; while (file.length) { const k = file.pop(); for (const [e, z] of T.par[k]) { const o = z ? e.a : e.b; if (!vus.has(o)) { vus.add(o); file.push(o); } } } assert.equal(vus.size, T.nx.length, 'un carrefour isolé');
  let bloque = 0; for (let i = 0; i < T.n; i++) { assert.ok(Number.isFinite(T.k[i]) && Math.abs(T.elAt(i, T.px[i], T.py[i], T.zs[i]) - T.zs[i]) < 0.6, `${T.nomEn(i)} : ${T.zs[i]} m, et la voiture à ${T.elAt(i, T.px[i], T.py[i], T.zs[i])} m`); assert.ok(T.terre(T.px[i], T.py[i], T.zs[i]) > 0, `rue noyée : ${T.nomEn(i)}`); if (T.hit(i, T.px[i], T.py[i], 1, out, T.zs[i]) > 0) bloque++; } assert.ok(bloque < T.n * 0.002, `${bloque} points bouchés sur ${T.n}`);
  const adr = (q) => T.repere.find((l) => l.nom === q) || T.parNom.find((l) => l.nom === q); assert.ok(V.epreuves.length >= 6); assert.equal(new Set(V.epreuves.map((f) => f.id)).size, V.epreuves.length); for (const f of V.epreuves) { let a = adr(f.de), m = 0; assert.ok(a, f.de); for (const v of f.via) { const b = adr(v); assert.ok(b, `${f.nom} : ${v}`); const i = T.acces(b); m += T.longueur(T.itineraire(T.champ(T.px[i], T.py[i], i), T.acces(a))); a = b; } assert.ok(Math.abs(m - f.m) < 25, `${f.nom} : ${Math.round(m)} m au lieu de ${f.m}`); }
  assert.ok(cherchables(T).length >= 30); assert.equal(new Set(tirerRues(T, T.depart.x, T.depart.y, 10, 11)).size, 10); const { r, P, R } = monter({}, { n: 6 }, T); assert.ok(Math.hypot(P.x - T.depart.x, P.y - T.depart.y) < 80, 'loin du départ'); rouler(r, 2); assert.ok(R.sur >= 0 && P.hp > 0);
});
test('les terrils ont leur hauteur au-dessus des rues, et partout le sol est lisse', () => {
  const haut = (id, x, y, r) => { const T = buildVille(id); let h = 0, b = 1e9; for (let u = -r; u <= r; u += 8) for (let v = -r; v <= r; v += 8) { const z = T.haut(x + u, y + v); h = Math.max(h, z); b = Math.min(b, z); } return h - b; }, n14 = buildVille('auchel').repere.find((l) => l.nom.includes('n°14')); const h = haut('auchel', n14.x, n14.y, 300); assert.ok(h > 75 && h < 95, `${h} m`); assert.ok(['calonne', 'auchel', 'vaires'].every((v) => buildVille(v).denivele)); const g = [0, 0], A = buildVille('auchel'); for (let i = 0; i < 400; i++) { const x = n14.x - 200 + i, y = n14.y; const a = A.sol(x, y, g), b = A.haut(x + 0.5, y); assert.ok(Math.abs(b - a - g[0] * 0.5) < 0.4, 'une marche dans la pente'); }
});
test('un terril se grimpe en voiture', () => {
  const A = buildVille('auchel'), t = A.repere.find((l) => l.nom.includes('n°14')); let b = [0, 0, 0]; for (let x = t.x - 300; x < t.x + 300; x += 10) for (let y = t.y - 300; y < t.y + 300; y += 10) { const h = A.haut(x, y); if (h > b[0]) b = [h, x, y]; } let mieux = 0; for (let k = 0; k < 8 && mieux < 60; k++) { const a = k * 0.785, x = b[1] + Math.cos(a) * 250, y = b[2] + Math.sin(a) * 250; if (A.cote(x, y) < 5 || A.dansBati(x, y)) continue; const { r, P } = monter({ trafic: 'aucun' }, { n: 0 }, A); Object.assign(P, { x, y, px: x, py: y, a: a + Math.PI, pa: a + Math.PI, i: A.nearestIdx(x, y) }); P.auto = true; P.brain = () => { const d = Math.atan2(b[2] - P.y, b[1] - P.x) - P.a; P.ctl.steer = Math.max(-1, Math.min(1, Math.atan2(Math.sin(d), Math.cos(d)) * 2)); P.ctl.gas = 1; P.ctl.brake = 0; }; for (let i = 0; i < 40 * 120; i++) { r.step(H); r.events.length = 0; mieux = Math.max(mieux, A.haut(P.x, P.y)); } } assert.ok(mieux > 60, `monté à ${mieux} m`);
});
test('Saint-Jean-de-Monts : la mer est à l\'ouest, la plage se roule, et on ne roule pas sur l\'eau', () => {
  const M = buildVille('monts'), p = M.repere.find((l) => l.k === 'plage'); assert.equal(M.solEn(-1420, 330), SOL.sable); assert.ok(M.cote(-1800, 900) < -30 && M.large(-1800, 900) && !M.large(0, 0)); assert.ok(p && M.alt(-1420, 330) < 6); const { r, P } = monter({ trafic: 'aucun' }, { n: 0 }, M); rouler(r, 0.5); Object.assign(P, { x: -1700, y: 760, px: -1700, py: 760, vx: 0, vy: 0, vf: 0, i: M.nearestIdx(-1700, 760) }); assert.ok(rouler(r, 1).some((e) => e.type === 'plouf'));
});
test('les campings : un nom, une entrée, des allées où l\'on roule entre les mobil-homes', () => {
  for (const [id, nb] of [['monts', 35], ['ndm', 20]]) {
    const T = buildVille(id), L = T.repere.filter((l) => l.k === 'camping'), out = { x: 0, y: 0 }; assert.ok(L.length >= nb, `${L.length} campings`); assert.ok(T.portiques.length >= nb - 2); for (const k of [6, 7, 8]) assert.ok(T.batis.filter((b) => b.k === k).length > 150, `genre ${k}`);
    for (const l of L) { const i = T.acces(l), C = T.champ(T.px[i], T.py[i], i), R = T.itineraire(C, T.rueProche(T.depart.x, T.depart.y)); assert.equal(R[R.length - 1], i, `${l.nom} : on n'arrive pas`); } for (const p of T.portiques) assert.ok(T.hit(p.i, T.px[p.i], T.py[p.i], 1.1, out) <= 0, `${p.nom} : l'entrée est bouchée`);
    for (const c of T.camps) for (const e of T.A) if (e.c === 5 && dansPoly(c.P, T.px[e.o + (e.n >> 1)], T.py[e.o + (e.n >> 1)])) for (let i = e.o + 1; i < e.o + e.n - 1; i++) assert.ok(T.hit(i, T.px[i], T.py[i], 1, out) <= 0.02, `${c.nom} : allée bouchée`); }
  const M = buildVille('monts'), a = M.repere.find((l) => l.nom === 'Camping Aux Cœurs Vendéens'); assert.ok(a); assert.equal(M.campEn(a.x, a.y)?.nom, a.nom); const { r, P, R } = monter({ trafic: 'aucun' }, { n: 0 }, M); R.deposer(a.x, a.y, a); assert.ok(M.campEn(P.x, P.y)?.nom === a.nom, 'déposé dehors'); assert.ok(rouler(r, 3).some((e) => e.type === 'rue' && e.nom === a.nom), 'la plaque annonce le camping');
});
test('la recherche se moque des accents, des petits mots et d\'une faute', () => {
  const n = 'Camping Aux Cœurs Vendéens'; for (const t of ['camping aux cœurs vendéens', 'Camping aux coeurs vendeens', 'coeur vendéen', 'vendéens camping', 'camping au coeur vendéens']) assert.ok(noter(t, n) >= 2, t); assert.equal(noter('campng coeurs vendens', n), 1); for (const t of ['', 'le', 'camping des flots', 'mairie']) assert.equal(noter(t, n), 0, t); assert.equal(noter('gambetta', 'Rue Gambetta'), 3); assert.equal(noter('gambeta', 'Rue Gambetta'), 1);
});
test('deux communes qui se touchent : on passe de l\'une à l\'autre, avec sa destination', () => {
  for (const V of VILLES) for (const v of V.voisines || []) assert.ok(villeById(v).voisines.includes(V.id)); const [x, y] = passer('monts', 'ndm', ...passer('ndm', 'monts', 321, -654)); assert.ok(Math.hypot(x - 321, y + 654) < 0.01);
  for (const [a, b, nom] of [['monts', 'ndm', 'Camping Le Lagon Bleu'], ['ndm', 'monts', 'Camping Aux Cœurs Vendéens'], ['auchel', 'calonne', 'Gare de Calonne-Ricouart'], ['calonne', 'auchel', 'Mairie d\'Auchel'], ['lemansv', 'monce', 'Mairie de Moncé-en-Belin'], ['monce', 'lemansv', 'Musée des 24 Heures']]) {
    const B = relever(b).lieux.find((l) => l.nom === nom), T = buildVille(a), { r, P, R, m } = monter({ trafic: 'aucun' }, { n: 0 }, T); assert.ok(R.viserVoisin(b, nom, B.x, B.y), `${a} vers ${b}`); rouler(r, 0.6); const V = []; for (let g = 0; g < 400 && !V.length; g++) { const L = R.route, i = L[Math.min(L.length - 1, 12)]; Object.assign(P, { x: T.px[i], y: T.py[i], px: T.px[i], py: T.py[i], i, vx: 0, vy: 0, vf: 9 }); V.push(...rouler(r, 0.45).filter((e) => e.type === 'frontiere')); } const e = V[0]; assert.ok(e, `${a} vers ${b} : jamais passé`); assert.equal(e.id, b); assert.equal(e.vers, nom);
    assert.equal(chezVoisin(b, e.x, e.y), null, 'on repartirait aussitôt'); const U = buildVille(b), f = { ...newFiche(), x: e.x, y: e.y, a: e.a }, S = monter({ trafic: 'aucun', vers: nom, elan: 9 }, { n: 0, monde: f }, U); rouler(S.r, 0.5); assert.ok(U.bord(S.P.x, S.P.y) < 3, 'hors de la route'); assert.equal(S.R.gps?.nom, nom); assert.ok(S.P.hp > 0); }
  assert.ok(SEUIL > 60);
});
test('chaque décor de circuit a sa propre ambiance, et Bakou garde ses immeubles', async () => {
  const { readFileSync } = await import('node:fs'), { BIG } = await import('../js/render/themes2.js'), noms = [...readFileSync(new URL('../js/render/themes2.js', import.meta.url), 'utf8').split('export const BIG')[1].matchAll(/^ {2}(\w+): (?:T\(|\{)/gm)].map((m) => m[1]); assert.ok(noms.length > 15); assert.deepEqual(noms.filter((n, i) => noms.indexOf(n) !== i), [], 'une ambiance en remplace une autre'); for (const id of ['bakou', 'madrid']) { const t = BIG[placeById(id).theme]; assert.ok(t.city.n > 0 && t.flora.length, id); } for (const v of VILLES) assert.ok(BIG[v.theme] && !PLACES.some((p) => p.cat !== 'rue' && p.theme === v.theme), v.id);
});
test('Le Mans : le tour des 24 Heures suit la vraie piste, à sa vraie longueur', () => {
  const M = buildVille('lemansv'), f = villeById('lemansv').epreuves.find((e) => e.id === 'tour24'), ou = (n) => M.acces(M.repere.find((l) => l.nom === n) || M.parNom.find((l) => l.nom === n)), vus = new Set(); let a = ou(f.de), m = 0;
  for (const v of f.via) { const b = ou(v), L = M.itineraire(M.champ(M.px[b], M.py[b], b), a); for (let q = 1; q < L.length; q++) { m += Math.hypot(M.px[L[q]] - M.px[L[q - 1]], M.py[L[q]] - M.py[L[q - 1]]); vus.add(M.nomEn(L[q])); } a = b; }
  assert.ok(Math.abs(m - 13626) < 60, `${m} m`); for (const n of ['Chicane Dunlop', 'Esses de la Forêt', 'Tertre Rouge', 'Ligne droite des Hunaudières', 'Virage de Mulsanne', 'Virage d\'Arnage', 'Virage Porsche', 'Chicane Ford']) assert.ok(vus.has(n), n);
});
