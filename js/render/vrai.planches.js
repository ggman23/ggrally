// Rendu réaliste : les images photographiées (sols, arbres, herbes, ciels), chargées seulement quand on s'en sert,
// puis gardées d'une course à l'autre. Sources : Poly Haven, licence CC0. Fabriquées par tools/reel.py.
import * as THREE from '../../vendor/three.module.js';

// Chaque image vit dans son fichier : un décor n'ouvre que les siennes.
const SOL = {
  fissure: () => import('../data/reel/sol-asphalt_02.js'),
  herbe: () => import('../data/reel/sol-leafy_grass.js'),
  seche: () => import('../data/reel/sol-withered_grass.js'),
  foret: () => import('../data/reel/sol-forest_ground_04.js'),
  gravier: () => import('../data/reel/sol-gravel_ground_01.js'),
  roche: () => import('../data/reel/sol-rock_face_03.js'),
  rocaille: () => import('../data/reel/sol-rocky_terrain_02.js'),
  grain: () => import('../data/reel/sol-worn_asphalt.js'),
  piste: () => import('../data/reel/sol-asphalt_pit_lane.js'),
  dune: () => import('../data/reel/sol-aerial_sand.js'),
  sable: () => import('../data/reel/sol-coast_sand_01.js'),
  neige: () => import('../data/reel/sol-snow_02.js'),
  terre: () => import('../data/reel/sol-brown_mud_dry.js'),
  beton: () => import('../data/reel/sol-concrete_floor_worn_001.js'),
  dalles: () => import('../data/reel/sol-concrete_pavement_02.js'),
  paves: () => import('../data/reel/sol-cobblestone_floor_04.js'),
};
const ARBRE = {
  'sap-a': () => import('../data/reel/arbre-sap-a.js'),
  'sap-b': () => import('../data/reel/arbre-sap-b.js'),
  'fir-a': () => import('../data/reel/arbre-fir-a.js'),
  'fir-b': () => import('../data/reel/arbre-fir-b.js'),
  'fe-a': () => import('../data/reel/arbre-fe-a.js'),
  'fe-b': () => import('../data/reel/arbre-fe-b.js'),
  'fe-c': () => import('../data/reel/arbre-fe-c.js'),
};
export const MATIERES = Object.keys(SOL), ESSENCES = Object.keys(ARBRE);
const NB = 8; let SOLS = null, BOIS = null, CIELS = null;
const octets = (u) => { const b = atob(u.slice(u.indexOf(',') + 1)), d = new Uint8Array(b.length); for (let i = 0; i < d.length; i++) d[i] = b.charCodeAt(i); return new Blob([d], { type: 'image/webp' }); };
const ouvrir = (u) => createImageBitmap(octets(u), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const toile = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
// une image ordinaire ; la première ligne est en haut (v = 0)
async function plane(r, u, { srgb = false, bord = false, aniso = 4, mip = true } = {}) { const t = new THREE.Texture(await ouvrir(u)); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = bord ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mip; t.anisotropy = Math.min(aniso, r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; r.initTexture(t); return t; }

// huit matières en deux piles d'images : couleur + hauteur, et relief (x, y) + rugosité + creux. `noms` : lesquelles, dans l'ordre des rôles
export async function sols(r, T, noms) {
  const cle = T + noms.join(); if (SOLS?.cle === cle) return SOLS; SOLS?.c.dispose(); SOLS?.n.dispose(); SOLS = null; const C = new Uint8Array(T * T * 4 * NB), N = new Uint8Array(T * T * 4 * NB), moy = [], k = toile(T, T), g = k.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  for (let i = 0; i < NB; i++) {
    const deja = noms.indexOf(noms[i]), o = i * T * T * 4; if (deja < i) { const q = deja * T * T * 4; C.copyWithin(o, q, q + T * T * 4); N.copyWithin(o, q, q + T * T * 4); moy.push(moy[deja]); continue; }
    const D = (await SOL[noms[i]]()).default, [c, n, m] = await Promise.all([ouvrir(D.c), ouvrir(D.n), ouvrir(D.m)]), W = m.width / 3, lire = (im, x = 0, w = im.width) => { g.drawImage(im, x, 0, w, im.height, 0, 0, T, T); return g.getImageData(0, 0, T, T).data; };
    let d = lire(c); C.set(d, o); { let a = 0, b = 0, e = 0, q = 0; for (let j = 0; j < d.length; j += 388) { a += lin(d[j]); b += lin(d[j + 1]); e += lin(d[j + 2]); q++; } moy.push(new THREE.Vector3(a / q, b / q, e / q)); } d = lire(n); N.set(d, o);
    for (let z = 0; z < 3; z++) { d = lire(m, z * W, W); const A = z ? N : C, p = o + (z === 1 ? 2 : 3); for (let j = 0; j < d.length; j += 4) A[p + j] = d[j]; } c.close(); n.close(); m.close(); await new Promise((q) => setTimeout(q));
  }
  const pile = (d, srgb) => { const t = new THREE.DataArrayTexture(d, T, T, NB); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; r.initTexture(t); return t; };
  return (SOLS = { cle, c: pile(C, true), n: pile(N, false), moy });
}
// quatre essences réunies sur une planche (huit angles chacune), leurs branches sur une autre ; écorce, herbes et buissons
export async function bois(r, esp) {
  const cle = esp.join(); if (BOIS?.cle === cle) return BOIS; if (BOIS) for (const k of ['v', 'vn', 'b', 'bn']) BOIS[k].dispose(); const H = (await import('../data/reel/herbes.js')).default, L = await Promise.all(esp.map((e) => ARBRE[e]().then((m) => m.default)));
  // la couleur déborde sous le transparent : on passe d'une texture à l'autre sans jamais toucher une toile, qui l'effacerait
  const planche = async (k, w, h, { srgb = false, aniso = 4 } = {}) => { const d = new THREE.DataTexture(new Uint8Array(w * h * 16), w, h * 4), z = new THREE.Vector2(); d.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; d.magFilter = THREE.LinearFilter; d.minFilter = THREE.LinearMipmapLinearFilter; d.generateMipmaps = true; d.anisotropy = Math.min(aniso, r.capabilities.getMaxAnisotropy()); d.needsUpdate = true; r.initTexture(d); for (let i = 0; i < 4; i++) { const s = new THREE.Texture(await ouvrir(L[i][k])); s.colorSpace = d.colorSpace; r.copyTextureToTexture(s, d, null, z.set(0, i * h)); s.image.close(); s.dispose(); } return d; };
  const [v, vn, b, bn, e, h] = [await planche('v', 2048, 512, { srgb: true }), await planche('vn', 1024, 256, { aniso: 2 }), await planche('b', 1024, 256, { srgb: true, aniso: 4 }), await planche('bn', 512, 128, { aniso: 2 }), BOIS?.e || (await plane(r, H.e, { srgb: true })), BOIS?.h || (await plane(r, H.h, { srgb: true, bord: true }))];
  return (BOIS = { cle, esp, v, vn, b, bn, e, h, X: L.map((q) => q.x) });
}
// quatre ciels ; pour chacun, sa couleur moyenne à l'horizon et sur toute la voûte
export async function ciels(r) {
  if (CIELS) return CIELS; const D = (await import('../data/reel/ciels.js')).default, O = {}; for (const k of ['jour', 'couchant', 'couvert', 'nuit']) { const t = await plane(r, D[k], { aniso: 1, mip: false }); const c = toile(64, 16), g = c.getContext('2d'); g.drawImage(t.image, 0, 0, 64, 16); const d = g.getImageData(0, 0, 64, 16).data, moy = (a, b) => { const s = [0, 0, 0]; let q = 0; for (let y = a; y < b; y++) { const p = Math.sin(((y + 0.5) / 32) * Math.PI); for (let x = 0; x < 64; x++) { q += p; for (let z = 0; z < 3; z++) { const u = Math.min(0.975, (d[(y * 64 + x) * 4 + z] / 255) ** 2.2); s[z] += (p * u) / (1 - u); } } } return new THREE.Color(s[0] / q, s[1] / q, s[2] / q); }; O[k] = { t, S: D[k + 'S'], horizon: moy(14, 16), voute: moy(0, 16) }; } return (CIELS = O);
}
