// Toutes les textures du jeu sont peintes ici, par code, au chargement.
import * as THREE from '../../vendor/three.module.js';
import { rng, fbm, clamp, lerp } from '../util.js';

export const cv = (w, h = w) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rgb = (r, g, b, a = 1) => `rgba(${r | 0},${g | 0},${b | 0},${a})`;
export const hex = (h) => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
export const shade = (h, f) => { const c = hex(h); return rgb(...c.map((v) => clamp(f > 1 ? lerp(v, 255, f - 1) : v * f, 0, 255))); };

export function tex(canvas, { srgb = true, repeat = true, aniso = 4, mip = true } = {}) {
  const t = new THREE.CanvasTexture(canvas);
  t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = aniso; t.generateMipmaps = mip; if (!mip) t.minFilter = THREE.LinearFilter;
  return t;
}
// Texture de sol : couleur + relief (luminance) rangé dans l'alpha.
function groundTex(canvas) {
  const n = canvas.width, im = canvas.getContext('2d').getImageData(0, 0, n, n), d = im.data;
  for (let i = 0; i < d.length; i += 4) d[i + 3] = d[i] * 0.3 + d[i + 1] * 0.55 + d[i + 2] * 0.15;
  const t = new THREE.DataTexture(new Uint8Array(d.buffer), n, n, THREE.RGBAFormat);
  t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true; return t;
}

let NF = null;
const NS = 256;
function noiseFields() {
  if (NF) return NF;
  NF = [0, 1, 2].map((s) => {
    const a = new Float32Array(NS * NS), per = [4, 8, 16][s];
    for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) a[y * NS + x] = fbm((x / NS) * per, (y / NS) * per, 5, 40 + s * 9, per);
    return a;
  });
  return NF;
}
let NT = null;
export function noiseTexture() {
  if (NT) return NT;
  const F = noiseFields(), d = new Uint8Array(NS * NS * 4), R = rng(5);
  const st = F.map((f) => { let a = 1, b = 0; for (const v of f) { if (v < a) a = v; if (v > b) b = v; } return [a, b]; });
  for (let i = 0; i < NS * NS; i++) { for (let c = 0; c < 3; c++) d[i * 4 + c] = 255 * (F[c][i] - st[c][0]) / (st[c][1] - st[c][0]); d[i * 4 + 3] = 255 * R(); }
  NT = new THREE.DataTexture(d, NS, NS, THREE.RGBAFormat);
  NT.wrapS = NT.wrapT = THREE.RepeatWrapping; NT.magFilter = THREE.LinearFilter; NT.minFilter = THREE.LinearMipmapLinearFilter; NT.generateMipmaps = true; NT.needsUpdate = true;
  return NT;
}

// fond nuancé par bruit
function base(n, c1, c2, { grain = 10, f = 0, pow = 1, seed = 1 } = {}) {
  const c = cv(n), g = c.getContext('2d'), im = g.createImageData(n, n), d = im.data, F = noiseFields()[f], F2 = noiseFields()[2], R = rng(seed);
  const A = hex(c1), B = hex(c2), k = NS / n;
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const i = (y * n + x) * 4, q = ((y * k) | 0) * NS + ((x * k) | 0);
    const q2 = ((y * k * 2 + 31) % NS | 0) * NS + ((x * k * 2 + 77) % NS | 0);
    const t = clamp((F[q] - 0.5) * 2.2 + (F2[q2] - 0.5) * 1.1 + 0.5, 0, 1) ** pow, s = (R() - 0.5) * grain;
    d[i] = lerp(A[0], B[0], t) + s; d[i + 1] = lerp(A[1], B[1], t) + s; d[i + 2] = lerp(A[2], B[2], t) + s; d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return [c, g, R];
}
// dessine en répétant sur les bords pour que la texture boucle
const wrap = (g, n, x, y, r, fn) => {
  for (const ox of [0, -n, n]) for (const oy of [0, -n, n]) {
    if (x + ox < -r || x + ox > n + r || y + oy < -r || y + oy > n + r) continue;
    g.save(); g.translate(x + ox, y + oy); fn(g); g.restore();
  }
};
const stones = (g, n, R, count, rmin, rmax, cols) => {
  for (let i = 0; i < count; i++) {
    const x = R() * n, y = R() * n, r = R.range(rmin, rmax), e = R.range(0.65, 1), a = R() * 3.14, c = R.pick(cols), s = R.range(0.8, 1.12);
    wrap(g, n, x, y, r * 2, (q) => {
      q.rotate(a); q.fillStyle = 'rgba(0,0,0,.38)'; q.beginPath(); q.ellipse(r * 0.22, r * 0.28, r * 1.08, r * e * 1.08, 0, 0, 7); q.fill();
      q.fillStyle = shade(c, s); q.beginPath(); q.ellipse(0, 0, r, r * e, 0, 0, 7); q.fill();
      q.fillStyle = 'rgba(255,255,255,.2)'; q.beginPath(); q.ellipse(-r * 0.25, -r * 0.3 * e, r * 0.5, r * 0.36 * e, 0, 0, 7); q.fill();
    });
  }
};
const blades = (g, n, R, count, len, cols, w = 1.3) => {
  g.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const x = R() * n, y = R() * n, a = R() * 6.28, l = R.range(len * 0.5, len), c = R.pick(cols), s = R.range(0.7, 1.15);
    wrap(g, n, x, y, len, (q) => { q.strokeStyle = shade(c, s); q.lineWidth = R.range(w * 0.6, w * 1.3); q.beginPath(); q.moveTo(0, 0); q.quadraticCurveTo(Math.cos(a) * l * 0.5, Math.sin(a) * l * 0.5, Math.cos(a + 0.5) * l, Math.sin(a + 0.5) * l); q.stroke(); });
  }
};
const cracks = (g, n, R, count, col, seg = 26) => {
  for (let i = 0; i < count; i++) {
    let x = R() * n, y = R() * n, a = R() * 6.28; const P = [[0, 0]]; const x0 = x, y0 = y;
    for (let s = 0; s < seg; s++) { a += (R() - 0.5) * 1.1; x += Math.cos(a) * 6; y += Math.sin(a) * 6; P.push([x - x0, y - y0]); }
    const w = R.range(0.8, 2);
    wrap(g, n, x0, y0, seg * 6, (q) => { q.strokeStyle = col; q.lineWidth = w; q.beginPath(); P.forEach((p, j) => (j ? q.lineTo(...p) : q.moveTo(...p))); q.stroke(); q.globalAlpha = 0.25; q.strokeStyle = '#fff'; q.lineWidth = 0.7; q.translate(1.2, 1.2); q.stroke(); });
  }
};

export const GROUND = {
  asphalt: () => {
    const [c, g, R] = base(512, '#3d3e42', '#57575a', { grain: 26, seed: 3 });
    for (let i = 0; i < 5200; i++) { g.fillStyle = R.chance(0.5) ? rgb(150, 148, 140, R() * 0.35) : rgb(10, 10, 14, R() * 0.4); g.fillRect(R() * 512, R() * 512, R.range(1, 2.4), R.range(1, 2.4)); }
    for (let i = 0; i < 3; i++) { const x = R() * 512, y = R() * 512, w = R.range(50, 130), h = R.range(40, 90); wrap(g, 512, x, y, 140, (q) => { q.fillStyle = 'rgba(28,28,32,.42)'; q.fillRect(-w / 2, -h / 2, w, h); q.strokeStyle = 'rgba(12,12,14,.7)'; q.lineWidth = 2.5; q.strokeRect(-w / 2, -h / 2, w, h); }); }
    cracks(g, 512, R, 9, 'rgba(14,14,17,.85)'); return c;
  },
  tarmac: () => { // enrobé de circuit : grain serré, joints discrets
    const [c, g, R] = base(512, '#444549', '#525356', { grain: 20, seed: 31 });
    for (let i = 0; i < 7600; i++) { g.fillStyle = R.chance(0.5) ? rgb(158, 156, 150, R() * 0.28) : rgb(8, 8, 12, R() * 0.34); g.fillRect(R() * 512, R() * 512, R.range(0.8, 2), R.range(0.8, 2)); }
    cracks(g, 512, R, 2, 'rgba(22,22,25,.5)', 34); return c;
  },
  concrete: () => {
    const [c, g, R] = base(512, '#77746c', '#96938a', { grain: 16, seed: 9 });
    cracks(g, 512, R, 8, 'rgba(50,48,44,.75)');
    g.strokeStyle = 'rgba(48,46,42,.8)'; g.lineWidth = 4; g.strokeRect(0, 0, 512, 512); g.beginPath(); g.moveTo(256, 0); g.lineTo(256, 512); g.moveTo(0, 256); g.lineTo(512, 256); g.stroke();
    for (let i = 0; i < 14; i++) { const r = R.range(12, 50); wrap(g, 512, R() * 512, R() * 512, r, (q) => { const k = q.createRadialGradient(0, 0, 0, 0, 0, r); k.addColorStop(0, 'rgba(40,30,20,.34)'); k.addColorStop(1, 'rgba(40,30,20,0)'); q.fillStyle = k; q.fillRect(-r, -r, 2 * r, 2 * r); }); }
    return c;
  },
  gravel: () => { const [c, g, R] = base(512, '#5b5145', '#766a5a', { grain: 22, seed: 4 }); stones(g, 512, R, 2600, 1.6, 5.2, ['#8a7f70', '#6f6557', '#9b9182', '#5d5449', '#a39a8c']); return c; },
  grass: () => { const [c, g, R] = base(512, '#33451f', '#4d5f2a', { grain: 18, seed: 5 }); blades(g, 512, R, 9000, 13, ['#4e6a2a', '#64803a', '#3c5522', '#7c8f45', '#55702c']); return c; },
  drygrass: () => { const [c, g, R] = base(512, '#6b5c33', '#8a7842', { grain: 20, seed: 6 }); blades(g, 512, R, 7000, 14, ['#a08b4d', '#8a7740', '#b9a562', '#6d6a35', '#7c6a3a']); stones(g, 512, R, 90, 2, 6, ['#8b8070', '#a0937c']); return c; },
  dirt: () => { const [c, g, R] = base(512, '#4b3826', '#6d5238', { grain: 18, seed: 7 }); stones(g, 512, R, 420, 1.2, 4.6, ['#7f6547', '#5c4630', '#93795a']); cracks(g, 512, R, 6, 'rgba(38,26,16,.5)'); return c; },
  sand: () => {
    const [c, g, R] = base(512, '#b98f5c', '#d6b07a', { grain: 13, seed: 8 });
    g.lineWidth = 3; for (let y = 0; y < 512; y += 16) { g.strokeStyle = 'rgba(255,232,180,.16)'; g.beginPath(); for (let x = -8; x <= 520; x += 8) g.lineTo(x, y + Math.sin((x / 512) * 12.566 + y * 0.0491) * 7); g.stroke(); g.strokeStyle = 'rgba(96,62,30,.15)'; g.beginPath(); for (let x = -8; x <= 520; x += 8) g.lineTo(x, y + 5 + Math.sin((x / 512) * 12.566 + y * 0.0491) * 7); g.stroke(); }
    stones(g, 512, R, 130, 1.2, 4, ['#a9855a', '#caa877', '#8c6c46']); return c;
  },
  salt: () => { const [c, g, R] = base(512, '#cfc3ae', '#ece4d4', { grain: 10, seed: 10 }); for (let i = 0; i < 26; i++) cracks(g, 512, R, 1, 'rgba(128,108,82,.6)', 18); stones(g, 512, R, 120, 1, 3, ['#b9a88c', '#f6f0e4']); return c; },
  chalk: () => { const [c, g, R] = base(512, '#bdb5a2', '#e3ddcd', { grain: 14, seed: 11 }); stones(g, 512, R, 700, 1.6, 8, ['#d9d3c3', '#f2eee2', '#b3aa96', '#c9c1ae']); cracks(g, 512, R, 10, 'rgba(120,108,86,.45)'); return c; },
  snow: () => { const [c, g, R] = base(512, '#c4d2e4', '#f4f8fd', { grain: 7, seed: 12 }); for (let i = 0; i < 60; i++) { const r = R.range(10, 38); wrap(g, 512, R() * 512, R() * 512, r, (q) => { const k = q.createRadialGradient(-r * 0.2, -r * 0.2, 0, 0, 0, r); k.addColorStop(0, 'rgba(255,255,255,.5)'); k.addColorStop(0.7, 'rgba(150,175,210,.14)'); k.addColorStop(1, 'rgba(150,175,210,0)'); q.fillStyle = k; q.fillRect(-r, -r, 2 * r, 2 * r); }); } return c; },
  leaves: () => {
    const [c, g, R] = base(512, '#3d2c1a', '#5a4123', { grain: 20, seed: 13 }); blades(g, 512, R, 1600, 11, ['#6a5a2c', '#4e5a28']);
    for (let i = 0; i < 2600; i++) { const r = R.range(2.4, 5.6), col = R.pick(['#b5561b', '#d07a22', '#8a3b14', '#c99a2e', '#7a4a20', '#a1441a']), a = R() * 6.28, s = R.range(0.7, 1.1); wrap(g, 512, R() * 512, R() * 512, 8, (q) => { q.rotate(a); q.fillStyle = 'rgba(0,0,0,.3)'; q.beginPath(); q.ellipse(1.2, 1.4, r, r * 0.55, 0, 0, 7); q.fill(); q.fillStyle = shade(col, s); q.beginPath(); q.ellipse(0, 0, r, r * 0.52, 0, 0, 7); q.fill(); q.strokeStyle = 'rgba(50,20,5,.5)'; q.lineWidth = 0.7; q.beginPath(); q.moveTo(-r, 0); q.lineTo(r, 0); q.stroke(); }); }
    return c;
  },
  cobble: () => {
    const [c, g, R] = base(512, '#37322c', '#4a433b', { grain: 14, seed: 14 });
    for (let r = 0; r < 16; r++) for (let i = 0; i < 12; i++) {
      const w = 512 / 12, x = i * w + (r % 2) * w * 0.5 + w / 2, y = r * 32 + 16, col = R.pick(['#7d746a', '#6c645b', '#8b8176', '#746a5e', '#665f59']), s = R.range(0.85, 1.12), a = (R() - 0.5) * 0.08;
      wrap(g, 512, x, y, 40, (q) => { q.rotate(a); const k = q.createLinearGradient(-w / 2, -16, w / 2, 16); k.addColorStop(0, shade(col, s * 1.12)); k.addColorStop(1, shade(col, s * 0.74)); q.fillStyle = k; q.beginPath(); q.roundRect(-w / 2 + 2, -14, w - 4, 28, 7); q.fill(); q.strokeStyle = 'rgba(255,255,255,.12)'; q.lineWidth = 1.5; q.stroke(); });
    }
    return c;
  },
};
const gCache = {};
export const ground = (k) => (gCache[k] ||= groundTex(GROUND[k]()));

// --- textures d'objets -------------------------------------------------------
export function containerTex(col, label) {
  const c = cv(512, 256), g = c.getContext('2d'), R = rng(label.length * 77 + col.charCodeAt(2));
  g.fillStyle = col; g.fillRect(0, 0, 512, 256);
  for (let x = 0; x < 512; x += 16) { const k = g.createLinearGradient(x, 0, x + 16, 0); k.addColorStop(0, 'rgba(0,0,0,.38)'); k.addColorStop(0.3, 'rgba(255,255,255,.14)'); k.addColorStop(0.62, 'rgba(255,255,255,.04)'); k.addColorStop(1, 'rgba(0,0,0,.34)'); g.fillStyle = k; g.fillRect(x, 0, 16, 256); }
  g.save(); g.globalAlpha = 0.86; g.fillStyle = '#f5efe2'; g.font = '900 104px "FR Titre", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(label, 256, 132, 440); g.restore();
  for (let i = 0; i < 90; i++) { const x = R() * 512, y = R.chance(0.6) ? R() * 30 : 226 + R() * 30, h = R.range(12, 90); const k = g.createLinearGradient(0, y, 0, y + h); k.addColorStop(0, rgb(110, 52, 20, R() * 0.6)); k.addColorStop(1, 'rgba(110,52,20,0)'); g.fillStyle = k; g.fillRect(x, y, R.range(2, 9), h); }
  g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(0, 0, 512, 7); g.fillRect(0, 249, 512, 7);
  return tex(c);
}

export const SPONSORS = [
  ['ZINC & FILS', 'Récupération générale', '#c8321a', '#fff1d8'], ['PNEUS GARGOUILLE', 'Ils s\'accrochent', '#1b1f24', '#ffc93c'],
  ['HUILE ROTONDE', 'La 20W-50 des braves', '#0c6b58', '#fdf3dc'], ['CAFÉ CAMBOUIS', 'Noir. Serré. Gras.', '#5a2c14', '#ffd9a0'],
  ['FRIPOUILLE', 'Assurances après coup', '#e6a400', '#24180a'], ['VIS & VERSA', 'Quincaillerie', '#1a4fa3', '#ffffff'],
  ['TÔLE FROIDE', 'Bière de garage', '#14323b', '#8fe3e8'], ['KLAXON FM', '98.4 — trop fort', '#b11a5b', '#ffe66b'],
];
export function sponsorTex(i, w = 512, h = 160) {
  const [a, b, bg, fg] = SPONSORS[i % SPONSORS.length], c = cv(w, h), g = c.getContext('2d'), R = rng(i + 3);
  g.fillStyle = bg; g.fillRect(0, 0, w, h);
  g.globalAlpha = 0.12; g.fillStyle = fg; for (let q = 0; q < 7; q++) { g.save(); g.translate(q * w / 6, 0); g.transform(1, 0, -0.5, 1, 0, 0); g.fillRect(0, 0, w * 0.06, h); g.restore(); } g.globalAlpha = 1;
  g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.font = `900 ${h * 0.52}px "FR Titre", Impact, sans-serif`; g.fillText(a, w / 2, h * 0.42, w * 0.92);
  g.font = `600 ${h * 0.17}px "FR Texte", Arial Narrow, sans-serif`; g.fillText(b, w / 2, h * 0.79, w * 0.9);
  g.strokeStyle = fg; g.lineWidth = h * 0.035; g.strokeRect(h * 0.05, h * 0.05, w - h * 0.1, h * 0.9);
  for (let q = 0; q < 160; q++) { g.fillStyle = rgb(0, 0, 0, R() * 0.12); g.fillRect(R() * w, R() * h, R.range(1, 14), R.range(1, 5)); }
  return tex(c, { repeat: false });
}

// façade : fenêtres ; renvoie couleur + émission (fenêtres allumées)
export function facadeTex(wall, { night = 0.4, seed = 1, cols = 6, rows = 6, frame = '#2b2b2e', glass = '#33424d', warm = ['#ffcf7a', '#ffe3ad', '#ffb95a'] } = {}) {
  const c = cv(512), e = cv(512), g = c.getContext('2d'), h = e.getContext('2d'), R = rng(seed * 31);
  g.fillStyle = wall; g.fillRect(0, 0, 512, 512); h.fillStyle = '#000'; h.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 900; i++) { g.fillStyle = rgb(0, 0, 0, R() * 0.06); g.fillRect(R() * 512, R() * 512, R.range(2, 40), R.range(1, 8)); }
  const w = 512 / cols, k = 512 / rows;
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const X = x * w + w * 0.2, Y = y * k + k * 0.2, W = w * 0.6, H = k * 0.58, on = R() < night;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(X - 2, Y - 2, W + 7, H + 7); g.fillStyle = frame; g.fillRect(X - 3, Y - 3, W + 6, H + 6);
    const q = g.createLinearGradient(X, Y, X + W, Y + H); q.addColorStop(0, shade(glass, 1.25)); q.addColorStop(0.5, glass); q.addColorStop(1, shade(glass, 0.6)); g.fillStyle = on ? R.pick(warm) : q; g.fillRect(X, Y, W, H);
    if (on) { h.fillStyle = R.pick(warm); h.globalAlpha = R.range(0.5, 1); h.fillRect(X, Y, W, H); h.globalAlpha = 1; }
    g.fillStyle = frame; g.fillRect(X + W / 2 - 1.5, Y, 3, H);
    g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(X - 5, Y + H + 4, W + 10, 4);
  }
  return [tex(c), tex(e)];
}
export function roofTex(col, kind = 'flat', seed = 1) {
  const c = cv(512), g = c.getContext('2d'), R = rng(seed * 13);
  g.fillStyle = col; g.fillRect(0, 0, 512, 512);
  if (kind === 'sheet') for (let x = 0; x < 512; x += 20) { const k = g.createLinearGradient(x, 0, x + 20, 0); k.addColorStop(0, 'rgba(0,0,0,.32)'); k.addColorStop(0.35, 'rgba(255,255,255,.18)'); k.addColorStop(1, 'rgba(0,0,0,.2)'); g.fillStyle = k; g.fillRect(x, 0, 20, 512); }
  if (kind === 'tile') for (let y = 0; y < 512; y += 22) for (let x = -20; x < 532; x += 26) { const X = x + ((y / 22) % 2) * 13; const k = g.createLinearGradient(0, y, 0, y + 24); k.addColorStop(0, 'rgba(255,255,255,.12)'); k.addColorStop(1, 'rgba(0,0,0,.45)'); g.fillStyle = shade(col, R.range(0.78, 1.18)); g.beginPath(); g.roundRect(X, y, 25, 24, [0, 0, 10, 10]); g.fill(); g.fillStyle = k; g.fill(); }
  if (kind === 'flat') { for (let i = 0; i < 2500; i++) { g.fillStyle = rgb(R.chance(0.5) ? 255 : 0, R.chance(0.5) ? 255 : 0, 0, 0.03); g.fillStyle = R.chance(0.5) ? 'rgba(255,255,255,.07)' : 'rgba(0,0,0,.09)'; g.fillRect(R() * 512, R() * 512, R.range(1, 5), R.range(1, 5)); } g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; for (let x = 0; x <= 512; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); } }
  for (let i = 0; i < 40; i++) { const r = R.range(16, 80), x = R() * 512, y = R() * 512, k = g.createRadialGradient(x, y, 0, x, y, r); k.addColorStop(0, kind === 'sheet' ? 'rgba(120,58,22,.3)' : 'rgba(0,0,0,.16)'); k.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = k; g.fillRect(x - r, y - r, 2 * r, 2 * r); }
  return tex(c);
}

// feuillages (cartes à découpe alpha)
export function leafTex(cols, kind = 'leaf') {
  const c = cv(256), g = c.getContext('2d'), R = rng(cols[0].charCodeAt(3) + 4);
  if (kind === 'palm') {
    g.translate(0, 128); g.lineCap = 'round';
    for (let x = 6; x < 250; x += 3.4) { const l = Math.sin(Math.min(1, x / 90) * 1.57) * 88 * (1 - (x / 262) ** 3); for (const s of [-1, 1]) { g.strokeStyle = shade(R.pick(cols), R.range(0.7, 1.15)); g.lineWidth = 3.2; g.beginPath(); g.moveTo(x, 0); g.quadraticCurveTo(x + 14, s * l * 0.5, x + 30, s * l); g.stroke(); } }
    g.strokeStyle = shade(cols[0], 1.3); g.lineWidth = 4; g.beginPath(); g.moveTo(0, 0); g.lineTo(250, 0); g.stroke();
  } else if (kind === 'nu') {
    // une fourche de branches, vue de partout : les feuilles sont tombées
    g.lineCap = 'round'; const br = (x, y, a, l, w) => { const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l; g.strokeStyle = shade(R.pick(cols), R.range(0.8, 1.25)); g.lineWidth = w; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo((x + x2) / 2 + R.range(-6, 6), (y + y2) / 2 + R.range(-6, 6), x2, y2); g.stroke(); if (w > 2.6) for (let k = 0; k < 3; k++) br(x + (x2 - x) * R.range(0.4, 1), y + (y2 - y) * R.range(0.4, 1), a + R.range(-0.95, 0.95), l * R.range(0.55, 0.8), w * 0.62); };
    for (let k = 0; k < 7; k++) br(128, 128, (k / 7) * 6.28 + R.range(-0.3, 0.3), R.range(44, 62), 8);
  } else for (let i = 0; i < 260; i++) {
    const a = R() * 6.28, r = Math.sqrt(R()) * 104, x = 128 + Math.cos(a) * r, y = 128 + Math.sin(a) * r, l = R.range(9, 19);
    g.save(); g.translate(x, y); g.rotate(R() * 6.28); g.fillStyle = shade(R.pick(cols), 0.55 + 0.6 * (i / 260)); g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.62, l, 0); g.quadraticCurveTo(0, l * 0.62, -l, 0); g.fill(); g.strokeStyle = 'rgba(0,0,0,.18)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore();
  }
  // étale la couleur sous l'alpha pour éviter les liserés sombres
  const im = g.getImageData(0, 0, 256, 256), d = im.data, m = hex(cols[0]);
  for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 8) { d[i] = m[0]; d[i + 1] = m[1]; d[i + 2] = m[2]; }
  const t = new THREE.DataTexture(new Uint8Array(d.buffer.slice(0)), 256, 256, THREE.RGBAFormat); t.colorSpace = THREE.SRGBColorSpace; t.generateMipmaps = true; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.needsUpdate = true;
  return t;
}

// --- marquages et décalques -------------------------------------------------
export function markingTex() { // u : largeur de la route, v : le long
  const c = cv(1024, 512), g = c.getContext('2d'), R = rng(2);
  g.clearRect(0, 0, 1024, 512); g.fillStyle = 'rgba(236,232,220,.82)';
  g.fillRect(46, 0, 13, 512); g.fillRect(965, 0, 13, 512);
  g.fillStyle = 'rgba(236,232,220,.55)'; g.fillRect(506, 0, 12, 210);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 1500; i++) { g.fillStyle = `rgba(0,0,0,${R()})`; g.fillRect(R() * 1024, R() * 512, R.range(1, 6), R.range(1, 9)); }
  return tex(c, { aniso: 8 });
}
export function kerbTex(a = '#c7301c', b = '#ece6d8') {
  const c = cv(64, 256), g = c.getContext('2d'), R = rng(8);
  g.fillStyle = a; g.fillRect(0, 0, 64, 128); g.fillStyle = b; g.fillRect(0, 128, 64, 128);
  for (let i = 0; i < 500; i++) { g.fillStyle = rgb(20, 16, 14, R() * 0.3); g.fillRect(R() * 64, R() * 256, R.range(1, 8), R.range(1, 6)); }
  return tex(c);
}
export function startTex() {
  const c = cv(1024, 256), g = c.getContext('2d'), R = rng(4), s = 1024 / 20;
  for (let y = 0; y < 3; y++) for (let x = 0; x < 20; x++) { g.fillStyle = (x + y) % 2 ? 'rgba(18,18,20,.9)' : 'rgba(240,237,228,.94)'; g.fillRect(x * s, 40 + y * s, s, s); }
  g.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 1200; i++) { g.fillStyle = `rgba(0,0,0,${R() * 0.7})`; g.fillRect(R() * 1024, R() * 256, R.range(1, 9), R.range(1, 5)); }
  return tex(c, { repeat: false, aniso: 8 });
}
export function scorchTex() {
  const c = cv(256), g = c.getContext('2d'), im = g.createImageData(256, 256), d = im.data;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const dx = (x - 128) / 128, dy = (y - 128) / 128, r = Math.hypot(dx, dy), a = Math.atan2(dy, dx);
    const ray = fbm(a * 5 + 20, r * 2.2, 3, 3) * 0.8 + fbm(x / 20, y / 20, 3, 6) * 0.5;
    const v = clamp((1 - r) * 1.9 * ray + (r < 0.4 ? (0.4 - r) : 0), 0, 1), i = (y * 256 + x) * 4;
    d[i] = 14; d[i + 1] = 11; d[i + 2] = 10; d[i + 3] = 255 * Math.min(0.9, v * (r < 1 ? 1 : 0));
  }
  g.putImageData(im, 0, 0); return tex(c, { repeat: false });
}
export function oilTex() {
  const c = cv(256), g = c.getContext('2d'), im = g.createImageData(256, 256), d = im.data;
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const dx = (x - 128) / 128, dy = (y - 128) / 128, r = Math.hypot(dx, dy) + (fbm(x / 34, y / 34, 3, 8) - 0.5) * 0.7, i = (y * 256 + x) * 4;
    d[i + 3] = 255 * clamp((0.78 - r) * 12, 0, 1); d[i] = d[i + 1] = d[i + 2] = 255;
  }
  g.putImageData(im, 0, 0); return tex(c, { repeat: false });
}
export function glowTex(p = 2) {
  const c = cv(128), g = c.getContext('2d'), im = g.createImageData(128, 128), d = im.data;
  for (let y = 0; y < 128; y++) for (let x = 0; x < 128; x++) { const r = Math.hypot(x - 63.5, y - 63.5) / 63.5, v = 255 * Math.max(0, 1 - r) ** p, i = (y * 128 + x) * 4; d[i] = d[i + 1] = d[i + 2] = v; d[i + 3] = 255; }
  g.putImageData(im, 0, 0); return tex(c, { repeat: false, srgb: false });
}
export function beamTex() { // faisceau de phares, vers +x
  const w = 256, h = 128, c = cv(w, h), g = c.getContext('2d'), im = g.createImageData(w, h), d = im.data;
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = x / w, v = (y - h / 2 + 0.5) / (h / 2); let s = 0;
    for (const o of [-0.13, 0.13]) { const wd = 0.05 + u * 0.62, q = (v - o - o * u * 1.2) / wd; s += Math.exp(-q * q * 2.6) * (0.35 + 0.65 * Math.exp(-(((u - 0.32) / 0.3) ** 2))); }
    s *= Math.min(1, u * 9) * (1 - u) ** 1.3 * (1 - Math.abs(v) ** 6); const i = (y * w + x) * 4; d[i] = d[i + 1] = d[i + 2] = clamp(s * 170, 0, 255); d[i + 3] = 255;
  }
  g.putImageData(im, 0, 0); return tex(c, { repeat: false, srgb: false });
}

// Atlas 4×4 de particules (blanc + alpha), teinté par particule.
export const PT = { SOFT: 0, PUFF: 1, PUFF2: 2, FIRE: 3, DOT: 4, RING: 5, SHARD: 6, LEAF: 7, STREAK: 8, FLASH: 9, SPLASH: 10, NOTE: 11, FLAKE: 12, WRENCH: 13 };
export function particleAtlas() {
  const S = 128, c = cv(S * 4), g = c.getContext('2d'), im = g.createImageData(S * 4, S * 4), d = im.data;
  const put = (cell, fn) => { const cx = (cell % 4) * S, cy = (cell >> 2) * S; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const u = (x + 0.5) / S * 2 - 1, v = (y + 0.5) / S * 2 - 1, r = Math.hypot(u, v), o = fn(u, v, r, x, y), i = ((cy + y) * S * 4 + cx + x) * 4; const e = clamp((1 - Math.max(Math.abs(u), Math.abs(v))) * 16, 0, 1); d[i] = d[i + 1] = d[i + 2] = 255 * clamp(o[0], 0, 1); d[i + 3] = 255 * clamp(o[1], 0, 1) * e; } };
  put(0, (u, v, r) => [1, Math.max(0, 1 - r) ** 1.7]);
  const puff = (sd) => (u, v, r, x, y) => { const n = fbm(x / 26 + sd * 9, y / 26, 5, sd), e = r + (n - 0.5) * 0.95, a = clamp((0.86 - e) * 2.3, 0, 1); const n2 = fbm((x + 5) / 26 + sd * 9, (y + 7) / 26, 5, sd); return [0.72 + (n - n2) * 3.4 - v * 0.14 - u * 0.06, a * a * (3 - 2 * a) * 0.92]; };
  put(1, puff(3)); put(2, puff(7));
  put(3, (u, v, r, x, y) => { const n = fbm(x / 20 + 50, y / 20, 5, 12), a = clamp((0.92 - r - (n - 0.42) * 1.25) * 2.6, 0, 1); return [0.55 + a * 0.6, a]; });
  put(4, (u, v, r) => [1, clamp((0.75 - r) * 5, 0, 1)]);
  put(5, (u, v, r) => [1, Math.exp(-(((r - 0.8) / 0.075) ** 2)) + 0.18 * Math.max(0, 0.8 - r)]);
  put(6, (u, v) => { const a = u + v * 0.5 < 0.5 && u * 0.4 - v < 0.55 && -u + v * 0.3 < 0.55 && v < 0.5; return [0.75 + v * 0.35, a ? 1 : 0]; });
  put(7, (u, v) => [0.8 + Math.abs(v) * 0.6 - (Math.abs(v) < 0.04 ? 0.3 : 0), Math.abs(v) < 0.42 * (1 - u * u) ? 1 : 0]);
  put(8, (u, v) => [1, Math.exp(-((v / 0.16) ** 2)) * clamp(1.05 - Math.abs(u), 0, 1) ** 0.7]);
  put(9, (u, v, r) => { const a = Math.atan2(v, u), s = 0.35 + 0.65 * Math.abs(Math.cos(a * 3.5 + 1)) ** 5; return [1, clamp(s - r, 0, 1) * 1.9 + Math.max(0, 0.45 - r) * 2]; });
  put(10, (u, v, r, x, y) => [1, clamp((0.7 - r - (fbm(x / 9, y / 9, 3, 4) - 0.45) * 1.8) * 4, 0, 1)]);
  put(11, (u, v) => { const b = Math.abs(u) < 0.86 && Math.abs(v) < 0.48; const l = Math.abs(u) > 0.76 || Math.abs(v) > 0.38 || Math.hypot(u, v) < 0.22; return [l ? 0.62 : 1, b ? 1 : 0]; });
  put(12, (u, v, r) => [1, clamp((0.6 - r) * 2.4, 0, 1)]);
  put(13, (u, v) => { const b = Math.abs(v) < 0.14 && Math.abs(u) < 0.6; const h = Math.hypot(u - 0.62, v) < 0.33 && !(u > 0.6 && Math.abs(v) < 0.13); const k = Math.hypot(u + 0.62, v) < 0.27 && Math.hypot(u + 0.62, v) > 0.11; return [1, b || h || k ? 1 : 0]; });
  g.putImageData(im, 0, 0); const t = tex(c, { repeat: false, srgb: false }); t.premultiplyAlpha = false; return t;
}
export { rgb, base, wrap, stones };
