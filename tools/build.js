// Fabrique dist/ferraille-royale.html : le jeu entier dans un seul fichier, jouable par double-clic.
import { build } from 'esbuild';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
const root = new URL('..', import.meta.url).pathname;
const js = await build({ entryPoints: [root + 'js/main.js'], bundle: true, minify: true, format: 'iife', target: 'es2020', write: false, legalComments: 'none' });
const css = await build({ entryPoints: [root + 'css/style.css'], bundle: true, minify: true, loader: { '.woff2': 'dataurl', '.webp': 'dataurl' }, write: false });
const icon = 'data:image/svg+xml;base64,' + readFileSync(root + 'icon.svg').toString('base64');
let html = readFileSync(root + 'index.html', 'utf8');
const put = (from, to) => { if (!html.includes(from)) throw new Error('repère absent : ' + from); html = html.replace(from, () => to); };
put('href="icon.svg"', `href="${icon}"`);
put('<link rel="stylesheet" href="css/style.css">', `<style>${css.outputFiles[0].text}</style>`);
put('<script type="module" src="js/main.js"></script>', `<script>${js.outputFiles[0].text.replace(/<\/script/gi, '<\\/script')}</script>`);
mkdirSync(root + 'dist', { recursive: true }); writeFileSync(root + 'dist/ferraille-royale.html', html);
console.log(`dist/ferraille-royale.html : ${(html.length / 1e6).toFixed(2)} Mo`);
