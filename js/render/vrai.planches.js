// Rendu réaliste : les images photographiées (sols, arbres, herbes, ciels), chargées seulement quand on s'en sert,
// puis gardées d'une course à l'autre. Sources : Poly Haven, licence CC0. Fabriquées par tools/reel.py.
import * as THREE from '../../vendor/three.module.js';

const NB = 8; let SOLS = null, BOIS = null, CIELS = null;
const octets = (u) => { const b = atob(u.slice(u.indexOf(',') + 1)), d = new Uint8Array(b.length); for (let i = 0; i < d.length; i++) d[i] = b.charCodeAt(i); return new Blob([d], { type: 'image/webp' }); };
const ouvrir = (u) => createImageBitmap(octets(u), { premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
const toile = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const lin = (v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; };
// une image ordinaire ; la première ligne est en haut (v = 0)
async function plane(r, u, { srgb = false, bord = false, aniso = 4, mip = true } = {}) { const t = new THREE.Texture(await ouvrir(u)); t.flipY = false; t.premultiplyAlpha = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = bord ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping; t.minFilter = mip ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.generateMipmaps = mip; t.anisotropy = Math.min(aniso, r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; r.initTexture(t); return t; }

// huit matières en deux piles d'images : couleur + hauteur, et relief (x, y) + rugosité + creux
export async function sols(r, T) {
  if (SOLS?.T === T) return SOLS; SOLS?.c.dispose(); SOLS?.n.dispose(); const D = (await import('../data/reel/sols.js')).default, C = new Uint8Array(T * T * 4 * NB), N = new Uint8Array(T * T * 4 * NB), moy = [], k = toile(T, T), g = k.getContext('2d', { willReadFrequently: true }); g.imageSmoothingQuality = 'high';
  for (let i = 0; i < NB; i++) {
    const [c, n, m] = await Promise.all([ouvrir(D['c' + i]), ouvrir(D['n' + i]), ouvrir(D['m' + i])]), o = i * T * T * 4, W = m.width / 3, lire = (im, x = 0, w = im.width) => { g.drawImage(im, x, 0, w, im.height, 0, 0, T, T); return g.getImageData(0, 0, T, T).data; };
    let d = lire(c); C.set(d, o); { let a = 0, b = 0, e = 0, q = 0; for (let j = 0; j < d.length; j += 388) { a += lin(d[j]); b += lin(d[j + 1]); e += lin(d[j + 2]); q++; } moy.push(new THREE.Vector3(a / q, b / q, e / q)); } d = lire(n); N.set(d, o);
    for (let z = 0; z < 3; z++) { d = lire(m, z * W, W); const A = z ? N : C, p = o + (z === 1 ? 2 : 3); for (let j = 0; j < d.length; j += 4) A[p + j] = d[j]; } c.close(); n.close(); m.close(); await new Promise((q) => setTimeout(q));
  }
  const pile = (d, srgb) => { const t = new THREE.DataArrayTexture(d, T, T, NB); t.format = THREE.RGBAFormat; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = Math.min(8, r.capabilities.getMaxAnisotropy()); t.needsUpdate = true; r.initTexture(t); return t; };
  return (SOLS = { T, c: pile(C, true), n: pile(N, false), moy });
}
// sapins sous huit angles, branches, écorce, herbes et buissons
export async function bois(r) {
  if (BOIS) return BOIS; const D = (await import('../data/reel/arbres.js')).default, [v, vn, b, bn, e, h] = await Promise.all([plane(r, D.v, { srgb: true, bord: true }), plane(r, D.vn, { bord: true, aniso: 2 }), plane(r, D.b, { srgb: true, bord: true, aniso: 4 }), plane(r, D.bn, { bord: true, aniso: 2 }), plane(r, D.e, { srgb: true }), plane(r, D.h, { srgb: true, bord: true })]);
  return (BOIS = { v, vn, b, bn, e, h, arbres: D.arbres, branches: D.branches, buissons: D.buissons });
}
// quatre ciels ; pour chacun, sa couleur moyenne à l'horizon et sur toute la voûte
export async function ciels(r) {
  if (CIELS) return CIELS; const D = (await import('../data/reel/ciels.js')).default, O = {}; for (const k of ['jour', 'couchant', 'couvert', 'nuit']) { const t = await plane(r, D[k], { aniso: 1, mip: false }); const c = toile(64, 16), g = c.getContext('2d'); g.drawImage(t.image, 0, 0, 64, 16); const d = g.getImageData(0, 0, 64, 16).data, moy = (a, b) => { const s = [0, 0, 0]; let q = 0; for (let y = a; y < b; y++) { const p = Math.sin(((y + 0.5) / 32) * Math.PI); for (let x = 0; x < 64; x++) { q += p; for (let z = 0; z < 3; z++) { const u = Math.min(0.975, (d[(y * 64 + x) * 4 + z] / 255) ** 2.2); s[z] += (p * u) / (1 - u); } } } return new THREE.Color(s[0] / q, s[1] / q, s[2] / q); }; O[k] = { t, S: D[k + 'S'], horizon: moy(14, 16), voute: moy(0, 16) }; } return (CIELS = O);
}
