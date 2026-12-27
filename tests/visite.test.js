// La visite guidée : neuf gestes qui se valident, trois courses, une sauvegarde.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as V from '../js/visite.js';
import { placeById } from '../js/data/places.js';
import { buildTrack } from '../js/track.js';
import { Race } from '../js/sim.js';
import { newPro, sanitizePro } from '../js/modes.js';
import { mergePro } from '../js/save.js';

const moi = { name: 'Moi', color: '#d42810', color2: '#fff', pattern: 'uni', num: 7 }, T0 = buildTrack(placeById(V.PLACE_V), {}), lance = (m, p, s = 3) => { const B = V.monterV(m, moi, p, s), r = new Race(T0, B.E, { ...B.opts, laps: B.laps }); r.player.auto = true; return r; };

test('les neuf gestes se valident un par un, sur une piste vide', () => { const r = lance('ecole'), ok = []; r.player.brain = V.Guide.auto(r.rules); for (let i = 0; i < 120 * 200 && !r.rules.done; i++) { r.step(1 / 120); for (const e of r.events) if (e.type === 'geste') ok.push(e.ok); r.events.length = 0; } assert.ok(r.rules.done?.win); assert.equal(ok.filter(Boolean).length, V.GESTES.length); });
test('on peut tout passer sans rien faire, et rien ne casse', () => { const r = lance('ecole'); r.player.brain = () => {}; for (let i = 0; i < 120 * 90 && !r.rules.done; i++) { r.step(1 / 120); if (r.rules.game.pret && i % 60 === 0) r.rules.game.suivant(false); r.events.length = 0; } assert.ok(r.rules.done); });
test('une consigne pour chaque façon de tenir le jeu', () => { for (const g of V.GESTES) for (const m of ['doigt', 'pouce', 'clavier', 'manette']) for (const autoGas of [true, false]) for (const autoFire of ['never', 'touch', 'always']) { const t = V.consigne(g, m, { autoGas, autoFire }); assert.ok(typeof t === 'string' && t.length > 8 && !/undefined/.test(t), `${g.id} ${m}`); } });
test('la première course se gagne, et chaque pièce change la voiture', () => { const r = lance('course'); for (let i = 0; i < 120 * 200 && !r.player.finished && !r.player.dead; i++) { r.step(1 / 120); r.events.length = 0; } assert.ok(r.player.finished); assert.ok(r.player.pos <= 2); const a = V.statsV(null); assert.ok(V.statsV('engine').vmax > a.vmax); assert.ok(V.statsV('tires').grip > a.grip); assert.ok(V.statsV('armor').hp > a.hp); });
test('la revanche accepte chaque pièce, et plus de monde', () => { for (const p of [null, 'engine', 'tires', 'armor']) { const r = lance('revanche', p); assert.ok(r.cars.length > lance('course').cars.length); for (let i = 0; i < 240; i++) r.step(1 / 120); assert.ok(Number.isFinite(r.player.x)); } });
test('sauvegarde', () => { assert.equal(V.cleanVisite(null), null); assert.deepEqual(V.cleanVisite({ k: 99, piece: 'canon', fini: 1, p1: -3 }).piece, null); assert.equal(V.cleanVisite({ k: 99 }).k, V.PARTIES_V.length); const P = newPro(), Q = newPro(); P.visite = V.cleanVisite({ k: 1, t: 5 }); Q.visite = V.cleanVisite({ k: 3, t: 9 }); assert.equal(mergePro(P, Q).visite.k, 3); assert.equal(sanitizePro(JSON.parse(JSON.stringify(P))).visite.k, 1); });
