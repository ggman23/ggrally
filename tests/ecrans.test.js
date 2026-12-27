// Les écrans s'empilent par héritage : une méthode redéfinie sans appeler l'ancienne la fait disparaître.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { UI } from '../js/ui.js';
import { ModesUI } from '../js/uimodes.js';
import { PartiesUI } from '../js/uiparties.js';
import { GarageUI } from '../js/uigarage.js';
import { MissionsUI } from '../js/uimissions.js';
import { ChronoUI } from '../js/uichrono.js';
import { MondeUI } from '../js/uimonde.js';
import { AffairesUI } from '../js/uiaffaires.js';
import { PilotageUI } from '../js/uipilotage.js';
import { ConfortUI } from '../js/uiconfort.js';
import { DecorsUI } from '../js/uidecors.js';
import { AideUI } from '../js/uiaide.js';
import { Confort } from '../js/confort.js';
import { GrandVoyage } from '../js/grandvoyage.js';
import { MultiUI } from '../js/uimulti.js';
import { Multi } from '../js/multi.js';
import { Parties } from '../js/parties.js';
import { Chrono } from '../js/chrono.js';
import { Voyage } from '../js/voyage.js';

const L = [UI, ModesUI, PartiesUI, GarageUI, MissionsUI, ChronoUI, MondeUI, AffairesUI, PilotageUI, MultiUI, ConfortUI, DecorsUI, AideUI], noms = (C) => Object.getOwnPropertyDescriptors(C.prototype);

test('aucun écran n\'écrase par mégarde une méthode d\'un autre', () => {
  // remplacements voulus : l'accueil et les listes de choix de la version précédente
  const VOULU = new Set(['PartiesUI.title', 'PartiesUI.cur']); const pb = [];
  L.forEach((C, i) => { for (const [k, d] of Object.entries(noms(C))) { if (k === 'constructor' || VOULU.has(`${C.name}.${k}`)) continue; const av = L.slice(0, i).reverse().find((B) => k in noms(B)); if (av && !String(d.value || d.get).includes(`super.${k}`)) pb.push(`${C.name}.${k} remplace ${av.name}.${k}`); } });
  assert.deepEqual(pb, []);
});
test('les morceaux de l\'application ne portent pas les mêmes noms', () => { const M = [Parties, Chrono, Voyage, Multi, Confort, GrandVoyage]; M.forEach((A, i) => assert.deepEqual(Object.keys(A).filter((k) => M.slice(0, i).some((B) => k in B)), [])); });

test('la version affichée est celle du paquet', async () => { const { VERSION } = await import('../js/version.js'); assert.equal(VERSION, JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')).version); });
