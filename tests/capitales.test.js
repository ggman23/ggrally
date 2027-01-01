// Les cinquante et une grandes villes : chaque relevé se lit, toutes les rues se rejoignent, et les épreuves ont la bonne longueur.
import test from 'node:test';
import assert from 'node:assert/strict';
import { chargerVille, buildVille, nomsLocaux } from '../js/ville.js';
import { CAPITALES } from '../js/data/capitales.js';
import { tirerRues, cherchables } from '../js/viree.js';

const [PART, EN] = (process.env.PART || '0/1').split('/').map(Number); // PART=1/3 : un tiers des villes, pour aller plus vite à plusieurs
for (const V of CAPITALES.filter((_, i) => i % EN === PART)) test(`${V.name} : rues reliées et praticables, épreuves à la bonne longueur`, async () => {
  await chargerVille(V.id); const T = buildVille(V.id), out = { x: 0, y: 0 }; assert.ok(T.batis.length > 300, `${T.batis.length} bâtiments`); assert.equal(nomsLocaux(V.id).length, V.nbRues); assert.ok(T.depart && T.dedans(T.depart.x, T.depart.y)); assert.ok(T.repere.every((l) => l.nom && !l.nom.includes(';')));
  const vus = new Set([0]), file = [0]; while (file.length) { const k = file.pop(); for (const [e, z] of T.par[k]) { const o = z ? e.a : e.b; if (!vus.has(o)) { vus.add(o); file.push(o); } } } assert.equal(vus.size, T.nx.length, 'un carrefour isolé');
  let bloque = 0, noye = 0; for (let i = 0; i < T.n; i++) { assert.ok(Number.isFinite(T.k[i])); if (!(T.terre(T.px[i], T.py[i], T.zs[i]) > 0)) noye++; if (T.hit(i, T.px[i], T.py[i], 1, out, T.zs[i]) > 0) bloque++; assert.ok(Math.abs(T.elAt(i, T.px[i], T.py[i], T.zs[i]) - T.zs[i]) < 0.6, `${T.nomEn(i)} : ${T.zs[i]} m, et la voiture à ${T.elAt(i, T.px[i], T.py[i], T.zs[i])} m`); } assert.ok(bloque < T.n * 0.003, `${bloque} points bouchés sur ${T.n}`); assert.ok(noye === 0, `${noye} points noyés`);
  const adr = (q) => T.repere.find((l) => l.nom === q) || T.parNom.find((l) => l.nom === q); for (const f of V.epreuves) { let a = adr(f.de), m = 0; assert.ok(a, f.de); for (const v of f.via) { const b = adr(v); assert.ok(b, `${f.nom} : ${v}`); const i = T.acces(b); m += T.longueur(T.itineraire(T.champ(T.px[i], T.py[i], i), T.acces(a))); a = b; } assert.ok(Math.abs(m - f.m) < 25, `${f.nom} : ${Math.round(m)} m au lieu de ${f.m}`); }
  assert.ok(cherchables(T).length >= 30); assert.equal(new Set(tirerRues(T, T.depart.x, T.depart.y, 10, 11)).size, 10);
});
