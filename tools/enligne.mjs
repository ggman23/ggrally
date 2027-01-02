// La version en ligne : tout le code dans un seul js/main.js, les villes et les cols restant à côté (l'hébergeur limite le nombre de fichiers).
//   node tools/enligne.mjs <dossier>
import { build } from 'esbuild';
import { resolve, relative, dirname, join } from 'node:path';
const root = new URL('..', import.meta.url).pathname, out = process.argv[2];
if (!out) throw new Error('node tools/enligne.mjs <dossier>');
const dehors = { name: 'dehors', setup(b) { b.onResolve({ filter: /\/(villes|cols|reel)\/[^/]+\.js$/ }, (a) => ({ external: true, path: './' + relative(join(root, 'js'), resolve(dirname(a.importer), a.path)) })); } };
const r = await build({ entryPoints: [join(root, 'js/main.js')], outfile: join(out, 'js/main.js'), bundle: true, minify: true, format: 'esm', target: 'es2020', legalComments: 'none', plugins: [dehors], metafile: true });
const m = Object.values(r.metafile.outputs)[0]; console.log(`js/main.js : ${(m.bytes / 1e6).toFixed(2)} Mo, ${m.imports.length} fichiers à côté`);
