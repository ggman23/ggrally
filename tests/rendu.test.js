// Rendu réaliste : où il s'applique, ce qu'il ne touche pas, et la mesure de fluidité.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { Mesure, Essais, avis, ESSAI, DUREE } from '../js/essais.js';
import { Cadence } from '../js/cadence.js';
import { RENDUS, QUALITES } from '../js/uirendu.js';
import { DEFAULTS } from '../js/save.js';
import { placeById } from '../js/data/places.js';
import { racerById } from '../js/data/race.js';

const R = new URL('../js/', import.meta.url), lire = (f) => readFileSync(new URL(f, R), 'utf8');
test('la mesure compte les images, les plus lentes et la définition', () => {
  const m = new Mesure(); assert.equal(m.bilan(), null); for (let i = 0; i < 198; i++) m.image(1 / 60, 1); m.image(0.1, 0.5); m.image(0.1, 0.5); m.image(0, 1); m.image(-1, 1); const b = m.bilan(); assert.equal(b.n, 200); assert.ok(Math.abs(b.ips - 200 / (198 / 60 + 0.2)) < 1e-9); assert.ok(Math.abs(b.lent - 10) < 1e-9); assert.ok(Math.abs(b.def - 199 / 200) < 1e-9); m.raz(); assert.equal(m.bilan(), null);
  assert.equal(avis({ ips: 60, lent: 50 }), 'Fluide'); assert.equal(avis({ ips: 60, lent: 12 }), 'Fluide, avec des à-coups'); assert.equal(avis({ ips: 45, lent: 30 }), 'Correct'); assert.match(avis({ ips: 31, lent: 20 }), /^Jouable/); assert.equal(avis({ ips: 20, lent: 10 }), 'Trop lourd'); assert.ok(DUREE >= 10);
});
test('l\'essai enchaîne les trois passages, puis remet le réglage d\'avant', async () => {
  const vus = [], A = { ...Essais, opts: { rendu: 'classique', quality: 'auto' }, scale: 0.7, capped: true, cad: new Cadence(), mode: 'race', applyOptions() {}, resize() {}, hush() {}, feed() {}, ui: { rendu() { vus.push('ecran'); } }, ensureGarage() {}, swap(f) { f(); }, async startTT(o) { vus.push(this.opts.rendu); assert.equal(o.fantome, 'aucun'); this.race = { time: 0, player: {} }; }, async startPure(o) { vus.push(`${this.opts.rendu} à ${o.size}`); assert.deepEqual(o.grille, ['me']); assert.equal(o.qualif, false); this.race = { time: 0, player: {} }; } };
  await A.comparer(1); assert.ok(A.race.player.auto, 'la voiture roule seule'); A.compter(0.02); assert.equal(A.essai.m.L.length, 0, 'rien ne compte avant le départ'); A.race.time = 3; for (let i = 0; i < 51; i++) A.compter(0.02); await null; assert.equal(A.opts.rendu, 'vrai'); A.race.time = 3; for (let i = 0; i < 51; i++) A.compter(0.02); await null;
  A.race.time = 3; for (let i = 0; i < 51; i++) A.compter(0.04); await null; assert.deepEqual(vus, ['classique', 'vrai', 'vrai à 8', 'ecran']); assert.equal(Math.round(A.mesures.foule.ips), 25); assert.equal(A.opts.rendu, 'classique'); assert.equal(A.essai, null); assert.equal(Math.round(A.mesures.vrai.ips), 50); assert.equal(Math.round(A.mesures.classique.ips), 50); assert.equal(A.mesures.q, 'auto'); assert.equal(A.scale, 1);
});
test('l\'ancien rendu reste le réglage d\'origine, et l\'essai désigne un lieu et une voiture du jeu', () => { assert.equal(DEFAULTS.rendu, 'classique'); assert.deepEqual(RENDUS.map((q) => q[0]), ['classique', 'vrai']); assert.deepEqual(QUALITES.map((q) => q[0]), ['auto', 'low', 'medium', 'high', 'ultra']); assert.equal(placeById(ESSAI.track).id, ESSAI.track); assert.equal(racerById(ESSAI.car).id, ESSAI.car); });
test('le rendu réaliste vaut pour tous les cols, avec des couleurs et des matières valables partout', async () => {
  const { vraiPossible } = await import('../js/render/vrai.js'), { lieuDe } = await import('../js/render/vrai.lieux.js'), { MATIERES, ESSENCES } = await import('../js/render/vrai.planches.js'), { COLS } = await import('../js/data/cols.js'), { BIG } = await import('../js/render/themes2.js'); assert.ok(vraiPossible({ col: {}, def: {} })); assert.ok(vraiPossible({ def: {} })); assert.ok(!vraiPossible({ def: {}, table: {} }), 'les jouets restent des jouets'); assert.ok(!vraiPossible(null)); assert.ok(COLS.length > 30);
  for (const def of COLS) { const th = { ...BIG[def.theme], ...def.lieu }; if (def.surf === 'terre') th.road = ['dirt', '#e0b78c']; const J = lieuDe({ def, rs: [0, def.sol ? 8 : 0] }, th); assert.equal(J.sols.length, 8); assert.equal(J.esp.length, 4); for (const s of J.sols) assert.ok(MATIERES.includes(s), `${def.cle} : ${s}`); for (const e of J.esp) assert.ok(ESSENCES.includes(e)); assert.equal(J.teintes.length, 8); for (const c of J.teintes) for (const v of c) assert.ok(v > 0.005 && v < 0.85, `${def.cle} : ${c}`); assert.equal(J.route[0], def.surf === 'terre' ? 1 : 0); }
});
test('le rendu réaliste vaut pour tous les grands circuits, les rallyes et les courses de côte, avec des réglages valables partout', async () => {
  const { vraiPossible } = await import('../js/render/vrai.js'), { plaineDe } = await import('../js/render/vrai.lieux.js'), { MATIERES, ESSENCES } = await import('../js/render/vrai.planches.js'), { BIG } = await import('../js/render/themes2.js'), { CIRCUITS } = await import('../js/data/circuits.js'), { STAGES } = await import('../js/data/rally.js'), { buildBig } = await import('../js/bigtrack.js');
  const L = [...CIRCUITS, ...STAGES].filter((d) => BIG[d.theme]), vus = new Set(); assert.ok(L.length > 50); for (const d of L) { if (vus.has(d.theme + d.style)) continue; vus.add(d.theme + d.style); const T = buildBig(d), th = BIG[d.theme]; assert.ok(vraiPossible(T), d.id); for (const q of [th, { ...th, nu: 1, neige: 1 }, { ...th, saison: 'automne' }]) { const J = plaineDe(T, q); assert.equal(J.sols.length, 8); assert.equal(J.teintes.length, 8); for (const s of J.sols) assert.ok(MATIERES.includes(s), `${d.id} : ${s}`); for (const e of J.esp) assert.ok(ESSENCES.includes(e), `${d.id} : ${e}`); for (const c of [...J.teintes, J.foret]) assert.ok(c.length === 3 && c.every((v) => v >= 0 && v < 1.2), `${d.id} : ${c}`); for (const v of [J.bois, J.seul, J.relief, J.sec, J.usure, J.rouille, J.pre, ...J.boue, ...J.route]) assert.ok(Number.isFinite(v), d.id); } }
  assert.ok(vus.size > 20); assert.ok(vraiPossible({ big: true, libre: true, def: {} })); assert.ok(vraiPossible({ big: true, def: { cite: 1 } })); assert.ok(vraiPossible({ big: true, def: { sel: 'matin' } })); assert.ok(!vraiPossible({ big: true, cumul: [1], def: {} }));
});
test('les petits circuits, les arènes, les villes et le pays libre ont aussi des réglages valables', async () => {
  const { petitDe, villeDe, paysDe } = await import('../js/render/vrai.lieux.js'), { MATIERES, ESSENCES } = await import('../js/render/vrai.planches.js'), { THEMES } = await import('../js/render/themes.js'), { TRACKS, ARENAS, GROUNDS } = await import('../js/data/tracks.js'), { VILLES } = await import('../js/data/ville.js');
  const bon = (J, n) => { assert.equal(J.sols.length, 8, n); assert.equal(J.teintes.length, 8, n); for (const s of J.sols) assert.ok(MATIERES.includes(s), `${n} : ${s}`); for (const e of J.esp) assert.ok(ESSENCES.includes(e), `${n} : ${e}`); for (const c of J.teintes) assert.ok(c.length === 3 && c.every((v) => v >= 0 && v < 1.2), `${n} : ${c}`); assert.ok(J.haut[0] < J.haut[1], n); };
  const vus = new Set(); for (const d of [...TRACKS, ...ARENAS, ...GROUNDS]) { vus.add(d.theme); for (const q of [{}, { nu: 1, neige: 1 }, { saison: 'automne' }]) bon(petitDe({ def: d, rs: [0, 0] }, { ...THEMES[d.theme], ...d.tone, ...q }), d.id); } assert.ok(vus.size > 7);
  assert.ok(VILLES.length > 50); for (const d of VILLES) for (const q of [{}, { nu: 1, neige: 1 }, { saison: 'automne' }]) bon(villeDe({ def: d }, q), d.id); bon(paysDe({}), 'pays');
});
test('le rendu n\'écrit rien dans la course : ni conduite, ni chrono, ni sauvegarde', () => {
  for (const f of readdirSync(new URL('render/', R)).filter((q) => /^vrai/.test(q))) { const t = lire('render/' + f); for (const m of t.matchAll(/from '([^']+)'/g)) assert.ok(!/sim|save|career|modes|main|(?<![a-z])ai\.js|physi/.test(m[1]), `${f} ne doit pas lire ${m[1]}`); assert.ok(!/\bc\.(x|y|a|vx|vy|hp|s|prog)\s*[-+*]?=[^=]/.test(t.replace(/\bc = [^;]*;/g, '')), `${f} ne déplace pas de voiture`); }
  for (const f of readdirSync(R).filter((q) => q.endsWith('.js'))) assert.ok(!/from '\.\/render\/vrai/.test(lire(f)), `${f} passe par raceview`);
});
test('les planches de photos sont là, avec leur origine libre', () => { const t = lire('../tools/reel.py') + lire('render/vrai.planches.js'); assert.match(t, /Poly Haven/); for (const m of t.matchAll(/data\/reel\/([\w-]+)\.js/g)) assert.ok(readFileSync(new URL(`data/reel/${m[1]}.js`, R)).length > 9e4, m[1]); });
test('les voitures roulent tête nue, sauf si on le demande', async () => {
  const { porteur } = await import('../js/render/fete.js'), { AIR } = await import('../js/render/saison.js'), avant = AIR.porte; assert.equal(DEFAULTS.chapeaux, 'non');
  AIR.porte = 'non'; assert.ok(!porteur(true) && !porteur(false)); AIR.porte = 'autres'; assert.ok(!porteur(true) && porteur(false)); AIR.porte = 'tous'; assert.ok(porteur(true) && porteur(false)); AIR.porte = avant;
});
test('les nuages sont tirés en nombres entiers : un même coin de case donne la même valeur partout', () => { for (const f of ['capot', 'sel']) { const t = lire(`render/${f}.js`); assert.match(t, /\$\{HASARD\}/); assert.ok(!/float H\(vec2 p\)\{ return fract\(sin/.test(t)); } });
test('la mesure dit ce que le calcul pèse dans les images lentes', () => { const m = new Mesure(); for (let i = 0; i < 99; i++) m.image(0.01, 1, 2); m.image(0.04, 1, 9); const b = m.bilan(); assert.equal(Math.round(b.lent), 25); assert.equal(b.calcLent, 9); assert.ok(Math.abs(b.calc - 2.07) < 1e-9); });
test('la forêt se pose par petits bouts, dans le temps accordé, et finit toujours', async () => {
  const { Bois } = await import('../js/render/vrai.bois.js'), faits = new Map(), B = {}, F = [[0, 1, 1], [1, 2, 2], [2, 1, 1]]; let n = 0, fins = 0; const faire = function* (i, j) { for (let k = 0; k < 5; k++) { n++; yield; } faits.set(i * 65536 + j, 1); };
  Bois.prototype.pousser.call(B, 'jC', F, faits, faire, performance.now(), -1, () => fins++); assert.equal(n, 0, 'sans temps, on ne fait rien'); Bois.prototype.pousser.call(B, 'jC', F, faits, faire, performance.now(), 1e9, () => fins++); assert.equal(fins, 2); assert.equal(n, 10, 'un carré déjà fait ne se refait pas'); assert.equal(F.length, 0); assert.equal(B.jC, null);
});
test('le rythme régulier : une image sur deux à 120 Hz, aucune de sautée à 60, et jamais deux retards de suite', () => {
  const C = new Cadence(), tour = (pas, n, actif = true, t0 = 0) => { let k = 0; for (let i = 0; i < n; i++) if (!C.sauter(t0 + i * pas, actif)) k++; return k; };
  assert.equal(tour(8.333, 61), 61, 'libre au départ'); assert.equal(C.div, 2); assert.ok(!C.juger(0.0084), 'un appareil qui suit reste libre'); assert.ok(C.juger(0.014)); assert.ok(C.regulier); assert.equal(tour(8.333, 100, true, 1000), 50); assert.equal(tour(8.333, 100, false, 2000), 100, 'les menus restent à pleine cadence');
  C.sauter(5000, true); assert.ok(C.sauter(5008.3, true)); assert.ok(!C.sauter(5025, true), 'après un retard, on dessine tout de suite'); C.raz(); assert.ok(!C.regulier);
  const D = new Cadence(); for (let i = 0; i < 61; i++) D.sauter(i * 16.67, true); assert.equal(D.div, 1); assert.ok(!D.juger(0.03)); const E = new Cadence(); for (let i = 0; i < 61; i++) E.sauter(i * 11.1, true); assert.equal(E.div, 1, 'à 90 Hz, une sur deux tomberait à 45');
  const F = new Cadence(); let t = 0; for (let i = 0; i < 61; i++) F.sauter((t += 8.333), true); for (let i = 0; i < 180; i++) F.sauter((t += 16.667), true); assert.equal(F.div, 2, 'un écran à 120 Hz reste à 120 Hz même quand la charge espace les battements'); assert.ok(F.juger(0.018)); assert.ok(F.regulier);
});
test('chaque carrosserie a sa peau réaliste : des mesures valables, des normales qui sortent, et des ailes au-dessus des roues', async () => {
  const { BODY } = await import('../js/render/carmodel.js'), { ODD } = await import('../js/render/odd.js'), { apte, formeDe } = await import('../js/render/vrai.pieces.js'), { peau } = await import('../js/render/vrai.peau.js'); let n = 0;
  for (const [k, B] of Object.entries({ ...BODY, ...ODD })) {
    if (!apte(B)) continue; n++; const L = 4.3, W = 1.9, F = formeDe(B, L, W), { g } = peau(F, B, L, W, 0), P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv.array, I = g.index.array; assert.ok([P, N, U].every((A) => A.every(Number.isFinite)), k); assert.ok(U.every((v) => v >= -0.001 && v <= 1.001), `${k} : planche`);
    let faux = 0, tous = 0; for (let i = 0; i < I.length; i += 3) { const [a, b, c] = [I[i], I[i + 1], I[i + 2]].map((q) => q * 3), e = [0, 1, 2].map((q) => P[b + q] - P[a + q]), f = [0, 1, 2].map((q) => P[c + q] - P[a + q]), m = [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], l = Math.hypot(...m); if (l < 1e-6) continue; tous++; if ((m[0] * N[a] + m[1] * N[a + 1] + m[2] * N[a + 2]) / l < -0.2) faux++; } assert.ok(faux / tous < 0.02, `${k} : ${faux} faces retournées sur ${tous}`);
    for (const a of B.ax) assert.ok(F.epaule(a) > F.axe + F.passage, `${k} : la roue dépasse de l'aile`);
  } assert.ok(n > 50, `${n} carrosseries`);
});
