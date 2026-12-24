// Joue des carrières complètes avec un pilote automatique pour vérifier l'équilibre.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/career.js';
import { CARS, carById, upgradePrice, UPGRADES } from '../js/data/cars.js';
import { trackById } from '../js/data/tracks.js';
import { buildTrack } from '../js/track.js';
import { Race } from '../js/sim.js';

const cache = {}; const T = (id, r) => (cache[id + r] ||= buildTrack(trackById(id), { reverse: r }));
export function runRace(c, o, skill) {
  const ent = C.entrants(c, o); const race = new Race(T(o.track, o.reverse), ent, { seed: c.round + 1, laps: o.laps, cashUnit: C.TIERS[o.tier].unit });
  race.player.auto = true; race.player.skill = skill; race.player.aggr = 0.7; race.player.ai.prof = race.cars.find((q) => q !== race.player).ai.prof.slice();
  // profil recalculé pour la voiture du joueur
  return import('../js/ai.js').then(({ makeProfile }) => { race.player.ai.prof = makeProfile(race.track, race.player.st, skill); while (!race.over && !race.player.finished && !race.player.dead && race.time < 260) { race.step(1 / 90); race.events.length = 0; } return race; });
}
async function career(skill, maxRounds, seed) {
  const c = C.newCareer({ name: 'Test' }); c.seed = seed; const log = [];
  while (c.round < maxRounds && !c.champion) {
    if (c.health < 0.85) C.repair(c); const next = CARS[CARS.findIndex((k) => k.id === c.car) + 1];
    if (next && c.cash >= next.price - C.tradeIn(c)) C.buyCar(c, next.id); else for (let i = 0; i < 6; i++) { const k = Object.keys(UPGRADES).filter((q) => c.up[q] < UPGRADES[q].max).sort((a, b) => c.up[a] - c.up[b])[0]; if (k && c.cash > upgradePrice(carById(c.car), k, c.up[k]) * 2.6 && c.up[k] < 2) C.buyUpgrade(c, k); else if (!next && k) C.buyUpgrade(c, k); }
    const O = C.offers(c), ci = CARS.findIndex((k) => k.id === c.car); let o = O[ci >= 3 && !O[2].locked ? 2 : ci >= 1 && !O[1].locked ? 1 : 0]; if (C.canDuel(c)) o = C.duelOffer();
    const race = await runRace(c, o, skill), r = C.applyResult(c, o, race); assert.ok(Number.isFinite(c.cash) && c.cash >= 0); log.push(`${o.duel ? 'D' : o.tier}:${r.dead ? 'X' : r.place}`);
  } return { c, log };
}
for (const [skill, name] of [[0.95, 'bon pilote'], [0.8, 'pilote moyen']]) test(`carrière d'un ${name}`, async () => {
  const { c, log } = await career(skill, 34, 1234 + skill * 100); const w = log.filter((l) => l.endsWith(':1')).length;
  console.log(`${name} : ${c.round} courses, ${w} victoires, ${c.stats.wrecked} abandons, ${c.car}, rang ${C.rankOf(c)}, ${c.pts} pts, ${c.cash} F, titre ${c.champion}`); console.log(log.join(' '));
  assert.ok(CARS.findIndex((k) => k.id === c.car) >= 2, 'la progression permet de changer de voiture');
});
test('la sauvegarde abîmée est réparée', () => { const c = C.sanitize({ car: 'inconnue', up: { engine: 99 }, cash: 'x', color: 'red', name: 'x'.repeat(60) }); assert.equal(c.car, 'puce'); assert.equal(c.up.engine, 4); assert.equal(c.name.length, 16); assert.ok(Number.isFinite(c.cash)); assert.equal(C.sanitize(null), null); });
