// Le relief des villes, en deux temps autour de tools/relief.py (qui lit les modèles de terrain) :
//   node tools/relief.mjs sortir <dossier> [ville…]   ce que Python doit savoir : le cadre, l'eau, les maisons, les terrils
//   node tools/relief.mjs ecrire <dossier> [ville…]   range les hauteurs calculées dans js/data/villes/<ville>.js
import fs from 'fs';
import { chargerVille, relever } from '../js/ville.js';
import { LOIN } from '../js/data/villes/monde.js';
import { VILLES } from '../js/data/ville.js';
const [quoi, dir, ...choix] = process.argv.slice(2), ids = choix.length ? choix : VILLES.map((v) => v.id), r1 = (v) => Math.round(v * 10) / 10, f = (id) => new URL(`../js/data/villes/${id}.js`, import.meta.url);
for (const id of ids) {
  if (quoi === 'sortir') {
    await chargerVille(id); const R = LOIN[id] ? (await LOIN[id]()).RELEVE : (await import(f(id))).RELEVE, B = relever(id), an = (P) => P.map((p) => p.map(r1));
    fs.writeFileSync(`${dir}/${id}.json`, JSON.stringify({ id, o: R.origine, c: B.cadre, eau: B.sols.filter((s) => s.k === 9).map((s) => s.R.map(an)), toits: B.toits.map((t) => [r1(t.h), an(t.P)]), terrils: B.terrils.map((t) => ({ x: t.x, y: t.y, n: t.n, m: t.m, h: [...t.h] })) }));
  } else {
    const o = JSON.parse(fs.readFileSync(`${dir}/${id}.alti.json`)), b = [], u = (v) => { do { const c = v % 128; v = Math.floor(v / 128); b.push(v ? c | 128 : c); } while (v); }, i = (v) => u(v >= 0 ? v * 2 : -v * 2 - 1);
    i(o.x0); i(o.y0); u(o.pas); u(o.n); u(o.m); for (let j = 0, q = 0; j < o.m; j++) for (let k = 0; k < o.n; k++, q++) i(o.h[q] - (k ? o.h[q - 1] : j ? o.h[q - o.n] : 0)); u(o.niv.length); for (const v of o.niv) u(v);
    let t = fs.readFileSync(f(id), 'utf8').replace(/,?\n? *alti: ?'[^']*'/, ''); const k = t.lastIndexOf('}'); let a = k; while (/[\s,]/.test(t[a - 1])) a--; t = `${t.slice(0, a)},\n  alti: '${Buffer.from(b).toString('base64')}'\n${t.slice(k)}`; fs.writeFileSync(f(id), t); console.log(id, o.n + '×' + o.m, Math.round(b.length / 750) + ' Ko');
  }
}
