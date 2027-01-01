// Écrit js/data/villes/monde.js : où trouver le relevé de chaque grande ville, et combien de rues y portent un nom.
// node tools/monde.mjs, après tools/villes.py ; node tools/monde.mjs nantes,porto pour ne refaire que ces villes
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const dir = new URL('../js/data/villes/', import.meta.url).pathname, py = readFileSync(new URL('./villes.py', import.meta.url), 'utf8');
const L = [...py.matchAll(/^ {4}'(\w+)': M\(/gm)].map((m) => m[1]).filter((id) => existsSync(dir + id + '.js')), R = {};
for (const id of L) R[id] = (await import(dir + id + '.js')).RELEVE.locales.length;
// longueurs des trajets, et de quoi cadrer le plan ; au premier passage, le fichier n'existe pas encore
const ecrire = (T = {}, V = {}) => writeFileSync(dir + 'monde.js', `// Les grandes villes du monde, fabriqué par tools/monde.mjs : chaque relevé est lu à la demande.\nexport const LOIN = {\n${L.map((id) => `  ${id}: () => import('./${id}.js'),`).join('\n')}\n};\nexport const RUES = ${JSON.stringify(R).replace(/"/g, '').replace(/,/g, ', ').replace(/:/g, ': ').replace('{', '{ ').replace('}', ' }')};\nexport const VUES = ${JSON.stringify(V)};\nexport const TRAJETS = ${JSON.stringify(T)};\n`);
if (!existsSync(dir + 'monde.js') || process.argv[2] === 'neuf') { ecrire(); process.exit(); }
const { CAPITALES } = await import('../js/data/capitales.js'), { chargerVille, buildVille } = await import('../js/ville.js'), vieux = process.argv[2] ? await import('../js/data/villes/monde.js') : {}, T = { ...vieux.TRAJETS }, V = { ...vieux.VUES }, E = [], SEULES = process.argv[2]?.split(',');
for (const D of CAPITALES) { if (!L.includes(D.id) || (SEULES && !SEULES.includes(D.id))) continue; await chargerVille(D.id); const P = buildVille(D.id), i = (nom) => { const l = P.repere.find((q) => q.nom === nom) || P.parNom.find((q) => q.nom === nom); if (!l) { E.push(`${D.id} : ${nom}`); return 0; } return P.acces(l); }; T[D.id] = {}; if (D.depart) i(D.depart); const [a, b, c, d] = P.B?.cadre || [P.x0, P.y0, P.x1, P.y1]; V[D.id] = [0, 0, Math.round((c - a) * 0.86)]; for (const e of D.epreuves) { let m = 0, j = i(e.de); for (const v of e.via) { const k = i(v); m += P.longueur(P.itineraire(P.champ(0, 0, k), j)); j = k; } T[D.id][e.id] = Math.round(m); } }
ecrire(T, V); console.log(E.length ? 'noms inconnus :\n' + E.join('\n') : 'tous les noms existent');
console.log(L.length, 'villes', Object.values(R).reduce((a, b) => a + b, 0), 'rues');
