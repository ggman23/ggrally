import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHAPITRES, GROUPES, chapitre, chapitreDe, mettre, texte, chercher } from '../js/data/aide.js';
import { CODES } from '../js/codes.js';
import { ALL } from '../js/data/race.js';
import { FAMILLES } from '../js/data/accueil.js';
import { PLACES } from '../js/data/places.js';

const tout = CHAPITRES.map(texte).join(' ');
test('chaque chapitre a un titre, un groupe connu et du texte', () => {
  const G = GROUPES.map((g) => g[0]); assert.equal(new Set(CHAPITRES.map((c) => c.id)).size, CHAPITRES.length);
  for (const c of CHAPITRES) { assert.ok(c.t && G.includes(c.g), c.id); assert.ok(texte(c).length > 200, `${c.id} est trop court`); } for (const g of G) assert.ok(CHAPITRES.some((c) => c.g === g), g);
});
test('les renvois mènent quelque part, et aucun signe ne traîne', () => {
  for (const c of CHAPITRES) { for (const m of c.h.matchAll(/\(\((\w+)\|/g)) assert.ok(chapitre(m[1]), `${c.id} renvoie à ${m[1]}`); const h = mettre(c.h, (id, t) => t); assert.ok(!/\[\[|\]\]|\{\{|\}\}|undefined|\[object|NaN|\(\(/.test(h), c.id); for (const b of ['p', 'ul', 'ol', 'li', 'dl', 'table', 'b']) assert.equal(h.split(new RegExp(`<${b}[ >]`)).length, h.split(`</${b}>`).length, `${c.id} : ${b} mal fermé`); }
});
test('tous les modes de l\'accueil ont leur chapitre', () => {
  for (const k of ['pour', 'elim', 'libre', 'derby', 'accel', 'soi', 'gp', 'champ', 'tt', 'endu', 'cote', 'voyage', 'multi', 'adresse', 'foot', 'quilles', 'mini', 'derive', 'fab', 'monde', 'missions', 'ecole', 'garage', 'surprise', 'formules', 'atelier', 'defi', 'options', 'hist', 'files', 'help', 'codes']) assert.ok(chapitreDe(k), `pas d'aide pour ${k}`);
  // et chaque tuile de l'accueil est nommée quelque part
  for (const f of FAMILLES) { assert.ok(tout.includes(f.nom), f.nom); for (const m of f.modes) assert.ok(chapitreDe(m.a.replace(/^[md]-/, '')) && tout.includes(m.nom), `${m.a} ${m.nom}`); }
  // les chapitres que l'écran d'aide choisit lui-même existent bien
  const src = readFileSync(new URL('../js/uiaide.js', import.meta.url), 'utf8'), ici = src.slice(src.indexOf('  ici('), src.indexOf('  set(')); for (const k of ['affaires', 'armes', 'carriere', 'vehicules', 'lieux', 'contrats', 'missions', 'partie', 'commandes', 'voyage', 'fabrique', 'permis', 'analyse', 'gp']) assert.ok(ici.includes(`'${k}'`) && chapitre(k), k);
});
test('codes, engins et lieux sont tous cités', () => { for (const c of CODES) assert.ok(tout.toUpperCase().includes(String(c.mot || c.code || c.id || c[0]).toUpperCase()), JSON.stringify(c)); for (const v of ALL) assert.ok(tout.includes(v.name), v.name); for (const p of PLACES) assert.ok(tout.includes(p.name), p.name); });
test('la recherche trouve sans accent et sans majuscule', () => { assert.equal(chercher('stand pneus')[0].c.id, 'endurance'); assert.ok(chercher('epingle').length || chercher('épingle').length); assert.equal(chercher('DEMOLITION')[0].c.id, 'demolition'); assert.deepEqual(chercher('zzzzz'), []); });
