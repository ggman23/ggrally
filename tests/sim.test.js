// Vérifie que chaque circuit se boucle, sans pilote bloqué ni valeur aberrante.
import test from 'node:test';
import assert from 'node:assert/strict';
import { TRACKS } from '../js/data/tracks.js';
import { CARS, carStats } from '../js/data/cars.js';
import { DRIVERS } from '../js/data/drivers.js';
import { buildTrack } from '../js/track.js';
import { Race } from '../js/sim.js';

for (const [ti, def] of TRACKS.entries()) {
  test(`circuit ${def.name}`, () => {
    for (const reverse of [false, true]) {
      const T = buildTrack(def, { reverse });
      const ci = Math.min(5, ti >> 1);
      const ent = [0, 3, 6, 9, 12, 14].map((d, i) => {
        const car = CARS[Math.min(5, ci + (i % 2))], up = { engine: 2, tires: 2, armor: 2, gun: 1 };
        return { car, stats: carStats(car, up), skill: DRIVERS[d].skill, aggr: DRIVERS[d].aggr, mines: 1, name: DRIVERS[d].name, slot: i };
      });
      const race = new Race(T, ent, { seed: 5 + ti, laps: 3 });
      let resets = 0, wrecks = 0, off = 0, steps = 0; const shots = {};
      while (!race.over && race.time < 240) {
        race.step(1 / 120); steps++;
        for (const e of race.events) { shots[e.type] = (shots[e.type] || 0) + 1; if (e.type === 'reset') resets++; if (e.type === 'wreck') wrecks++; }
        race.events.length = 0;
        for (const c of race.cars) {
          assert.ok(Number.isFinite(c.x + c.y + c.a + c.vx + c.vy + c.z), 'état fini');
          assert.ok(T.wallAt(c.x, c.y) < 1.5, `${c.name} hors du couloir`);
          if (c.surf === 1) off++;
        }
      }
      const fin = race.cars.filter((c) => c.finished);
      const best = Math.min(...race.cars.map((c) => c.bestLap));
      console.log(`${def.id}${reverse ? ' (inv)' : ''} : ${fin.length} arrivés, ${wrecks} épaves, ${resets} remises, meilleur tour ${best.toFixed(1)} s, ${race.time.toFixed(0)} s, bas-côté ${(100 * off / steps / 6).toFixed(1)} %, tirs ${shots.shot || 0}, sauts ${shots.jump || 0}`);
      assert.ok(race.over, 'la course se termine');
      assert.ok(fin.length >= 2, 'au moins deux arrivés');
      assert.ok(resets <= 3, `trop de remises en piste (${resets})`);
    }
  });
}
