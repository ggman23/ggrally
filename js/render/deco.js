// Décoration des voitures du garage : autocollants posés sur la tôle, néon, et pièces visibles.
import * as THREE from '../../vendor/three.module.js';
import { clamp, rng } from '../util.js';
import { cv, tex } from './textures.js';
import { lit } from './lit.js';

// --- motifs supplémentaires, dans le même repère que pattern() : avant à droite ---
export const PLUS = ['uni', 'flammes', 'camo', 'degrade', 'tigre', 'moitie'];
export function motifPlus(g, kind, c2, w, h, flanc = false) {
  g.fillStyle = c2; if (kind === 'uni') return true;
  if (kind === 'flammes') { const n = flanc ? 3 : 7; for (const [k, a] of [[1, 1], [0.62, 0.35]]) { g.globalAlpha = a; g.fillStyle = k < 1 ? '#fff3b0' : c2; g.beginPath(); g.moveTo(w, 0); for (let i = 0; i < n; i++) { const y0 = (h * i) / n, y1 = (h * (i + 1)) / n, ym = (y0 + y1) / 2, tip = w * (1 - k * [0.42, 0.56, 0.48, 0.62, 0.46, 0.58, 0.44][(i + (flanc ? 1 : 0)) % 7]), b = w * (1 - k * 0.2); g.quadraticCurveTo(w * (1 - k * 0.36), y0 + (ym - y0) * 0.2, tip, ym); g.quadraticCurveTo(w * (1 - k * 0.3), ym + (y1 - ym) * 0.5, i < n - 1 ? b : w, y1); } g.closePath(); g.fill(); } g.globalAlpha = 1; }
  else if (kind === 'camo') { const R = rng(flanc ? 8 : 5); for (const [c, a] of [[c2, 1], ['#0b0c0a', 0.42]]) { g.fillStyle = c; g.globalAlpha = a; for (let i = 0; i < (flanc ? 16 : 26); i++) { const x = R() * w, y = R() * h; for (let j = 0; j < 5; j++) { g.beginPath(); g.ellipse(x + R.range(-0.05, 0.05) * w, y + R.range(-0.07, 0.07) * h, w * R.range(0.018, 0.05), h * R.range(0.03, flanc ? 0.16 : 0.075), R() * 3, 0, 7); g.fill(); } } } g.globalAlpha = 1; }
  else if (kind === 'degrade') { const k = g.createLinearGradient(0, 0, w, 0); k.addColorStop(0.06, c2); k.addColorStop(0.78, c2 + '00'); g.fillStyle = k; g.fillRect(0, 0, w, h); }
  else if (kind === 'tigre') { for (let i = 0; i < 11; i++) { const x = w * (0.04 + i * 0.09); for (const s of flanc ? [0] : [0, 1]) { const y0 = s ? h : 0, d = s ? -1 : 1, l = h * (flanc ? 0.9 : 0.4) * (i % 2 ? 0.72 : 1); g.beginPath(); g.moveTo(x, y0); g.quadraticCurveTo(x + w * 0.05, y0 + d * l * 0.5, x - w * 0.015, y0 + d * l); g.quadraticCurveTo(x + w * 0.012, y0 + d * l * 0.45, x + w * 0.038, y0); g.fill(); } } }
  else if (kind === 'moitie') { if (flanc) g.fillRect(0, h * 0.42, w, h * 0.58); else g.fillRect(w * 0.12, h * 0.24, w * 0.5, h * 0.52); }
  else return false; return true;
}

// --- autocollants ---------------------------------------------------------------
const etoile = (g, r, k, n) => { g.beginPath(); for (let i = 0; i < n * 2; i++) { const a = (i * Math.PI) / n - Math.PI / 2, q = i % 2 ? r * k : r; g.lineTo(Math.cos(a) * q, Math.sin(a) * q); } g.closePath(); };
const NOIR = '#121316';
// Dessine dans un carré de 128, centré, vers le haut et vers la droite.
const DESSIN = {
  etoile(g, c) { etoile(g, 54, 0.42, 5); g.fillStyle = c; g.fill(); g.lineWidth = 6; g.strokeStyle = NOIR; g.stroke(); },
  eclair(g, c) { g.beginPath(); for (const [x, y] of [[14, -56], [-34, 10], [-4, 10], [-16, 56], [36, -14], [6, -14]]) g.lineTo(x, y); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = NOIR; g.stroke(); g.fillStyle = c; g.fill(); },
  coeur(g, c) { g.beginPath(); g.moveTo(0, 50); g.bezierCurveTo(-80, -10, -46, -62, 0, -24); g.bezierCurveTo(46, -62, 80, -10, 0, 50); g.lineWidth = 8; g.strokeStyle = NOIR; g.stroke(); g.fillStyle = c; g.fill(); },
  crane(g, c) { g.fillStyle = c; g.strokeStyle = NOIR; g.lineWidth = 6; g.beginPath(); g.moveTo(-26, 50); g.lineTo(-26, 26); g.bezierCurveTo(-74, 10, -52, -56, 0, -56); g.bezierCurveTo(52, -56, 74, 10, 26, 26); g.lineTo(26, 50); g.closePath(); g.fill(); g.stroke(); g.fillStyle = NOIR; for (const s of [-1, 1]) { g.beginPath(); g.ellipse(s * 22, -10, 14, 16, s * 0.3, 0, 7); g.fill(); g.fillRect(s * 9 - 2, 32, 4, 18); } g.beginPath(); g.moveTo(0, 6); g.lineTo(-7, 20); g.lineTo(7, 20); g.fill(); },
  flamme(g, c) { for (const [k, q] of [[1, c], [0.52, '#fff3b0']]) { g.save(); g.translate(0, 54 * (1 - k)); g.scale(k, k); g.beginPath(); g.moveTo(0, 54); g.bezierCurveTo(-58, 48, -46, 0, -22, -18); g.bezierCurveTo(-20, -4, -12, 0, -8, 2); g.bezierCurveTo(-20, -30, 0, -46, 10, -58); g.bezierCurveTo(8, -26, 44, -14, 40, 20); g.bezierCurveTo(38, 44, 20, 54, 0, 54); if (k === 1) { g.lineWidth = 7; g.strokeStyle = NOIR; g.stroke(); } g.fillStyle = q; g.fill(); g.restore(); } },
  dents(g, c) { g.beginPath(); g.moveTo(-60, 6); g.quadraticCurveTo(0, -40, 60, -44); g.quadraticCurveTo(48, 40, -60, 6); g.fillStyle = '#7a1010'; g.fill(); g.lineWidth = 6; g.strokeStyle = NOIR; g.stroke(); g.fillStyle = c; for (let i = 0; i < 7; i++) { const x = -44 + i * 15, y = 0 - (x + 60) * 0.34; g.beginPath(); g.moveTo(x - 7, y); g.lineTo(x + 8, y - 4); g.lineTo(x + 2, y + 17); g.fill(); const z = 9 + Math.sin(((i + 1) / 8) * Math.PI) * 14; g.beginPath(); g.moveTo(x - 6, z); g.lineTo(x + 7, z - 1); g.lineTo(x + 1, z - 14); g.fill(); } },
  oeil(g, c) { g.beginPath(); g.moveTo(-56, 10); g.quadraticCurveTo(-6, -46, 56, -30); g.quadraticCurveTo(36, 40, -56, 10); g.fillStyle = '#f7f3e8'; g.fill(); g.lineWidth = 8; g.strokeStyle = NOIR; g.stroke(); g.fillStyle = c; g.beginPath(); g.arc(12, -8, 19, 0, 7); g.fill(); g.fillStyle = NOIR; g.beginPath(); g.arc(14, -8, 10, 0, 7); g.fill(); },
  pique(g, c) { g.beginPath(); g.moveTo(0, -56); g.bezierCurveTo(80, 6, 46, 54, 8, 26); g.lineTo(20, 54); g.lineTo(-20, 54); g.lineTo(-8, 26); g.bezierCurveTo(-46, 54, -80, 6, 0, -56); g.lineWidth = 7; g.strokeStyle = NOIR; g.stroke(); g.fillStyle = c; g.fill(); },
  patte(g, c) { g.fillStyle = c; g.strokeStyle = NOIR; g.lineWidth = 5; for (const [x, y, a, b, r] of [[0, 24, 32, 26, 0], [-42, -8, 13, 18, -0.4], [-17, -36, 13, 19, -0.1], [17, -36, 13, 19, 0.1], [42, -8, 13, 18, 0.4]]) { g.beginPath(); g.ellipse(x, y, a, b, r, 0, 7); g.fill(); g.stroke(); } },
  couronne(g, c) { g.beginPath(); for (const [x, y] of [[-50, 40], [-56, -26], [-26, 4], [0, -48], [26, 4], [56, -26], [50, 40]]) g.lineTo(x, y); g.closePath(); g.lineJoin = 'round'; g.lineWidth = 8; g.strokeStyle = NOIR; g.stroke(); g.fillStyle = c; g.fill(); g.fillStyle = NOIR; g.fillRect(-48, 24, 96, 5); for (const x of [-28, 0, 28]) { g.beginPath(); g.arc(x, 12, 5, 0, 7); g.fill(); } },
  laurier(g, c) { g.lineCap = 'round'; for (const p of [0, 1]) for (const s of [-1, 1]) { g.lineWidth = p ? 5 : 13; g.strokeStyle = g.fillStyle = p ? c : NOIR; g.beginPath(); g.arc(0, -4, 42, Math.PI / 2 + s * 0.12, Math.PI / 2 + s * 2.5, s < 0); g.stroke(); for (let i = 0; i < 7; i++) { const a = Math.PI / 2 + s * (0.42 + i * 0.32), x = Math.cos(a) * 42, y = -4 + Math.sin(a) * 42; for (const o of [-1, 1]) { g.save(); g.translate(x, y); g.rotate(a + s * Math.PI / 2 + o * 0.7); g.beginPath(); g.ellipse(9, 0, p ? 10 : 14, p ? 5 : 9, 0, 0, 7); g.fill(); g.restore(); } } } },
  coupe(g, c) { g.lineJoin = 'round'; for (const p of [0, 1]) { g.lineWidth = p ? 7 : 19; g.strokeStyle = p ? c : NOIR; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 26, -36); g.bezierCurveTo(s * 62, -40, s * 54, 2, s * 18, 2); g.stroke(); } } g.fillStyle = c; g.strokeStyle = NOIR; g.lineWidth = 7; g.beginPath(); g.moveTo(-32, -50); g.lineTo(32, -50); g.bezierCurveTo(34, -8, 20, 10, 7, 16); g.lineTo(7, 32); g.lineTo(26, 38); g.lineTo(26, 52); g.lineTo(-26, 52); g.lineTo(-26, 38); g.lineTo(-7, 32); g.lineTo(-7, 16); g.bezierCurveTo(-20, 10, -34, -8, -32, -50); g.closePath(); g.stroke(); g.fill(); g.fillStyle = NOIR; g.save(); g.translate(0, -24); g.scale(0.26, 0.26); etoile(g, 54, 0.42, 5); g.fill(); g.restore(); },
  cent(g, c) { g.beginPath(); for (let i = 0; i < 32; i++) { const a = (i * Math.PI) / 16, r = i % 2 ? 50 : 58; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 6; g.strokeStyle = NOIR; g.stroke(); g.fillStyle = NOIR; g.font = '900 52px "FR Titre", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('100', 0, 4, 84); },
  cible(g, c) { for (const [r, q] of [[56, NOIR], [51, c], [36, '#f4efe4'], [21, c]]) { g.fillStyle = q; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); } },
};
export function sticker(g, k, c, nom, w = 128) { if (k !== 'nom') { DESSIN[k]?.(g, c); return; } const t = (nom || 'Pilote').toUpperCase(); g.font = '900 92px "FR Titre", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 18; g.strokeStyle = NOIR; g.strokeText(t, 0, 6, w - 26); g.fillStyle = c; g.fillText(t, 0, 6, w - 26); }

// Pose à plat une image sur la tôle : hauteur de la surface lue triangle par triangle sur une grille.
// axe 'y' : vue de dessus ; axe 'z' : vue de côté, `sd` = 1 à droite, -1 à gauche.
function relief(geos, axe, sd, x0, y0, w, h, N) {
  const Z = new Float32Array((N + 1) * (N + 1)).fill(-1e9), fx = N / w, fy = N / h, a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0];
  for (const G of geos) { const P = G.attributes.position.array, I = G.index?.array, n = I ? I.length : P.length / 3; for (let t = 0; t < n; t += 3) {
    for (const [q, k] of [[a, 0], [b, 1], [c, 2]]) { const i = (I ? I[t + k] : t + k) * 3; q[0] = (P[i] - x0) * fx; if (axe === 'y') { q[1] = (P[i + 2] - y0) * fy; q[2] = P[i + 1]; } else { q[1] = (P[i + 1] - y0) * fy; q[2] = P[i + 2] * sd; } }
    const i0 = Math.max(0, Math.ceil(Math.min(a[0], b[0], c[0]) - 1e-6)), i1 = Math.min(N, Math.floor(Math.max(a[0], b[0], c[0]) + 1e-6)), j0 = Math.max(0, Math.ceil(Math.min(a[1], b[1], c[1]) - 1e-6)), j1 = Math.min(N, Math.floor(Math.max(a[1], b[1], c[1]) + 1e-6)); if (i0 > i1 || j0 > j1) continue;
    const d = (b[1] - c[1]) * (a[0] - c[0]) + (c[0] - b[0]) * (a[1] - c[1]); if (Math.abs(d) < 1e-9) continue;
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const u = ((b[1] - c[1]) * (i - c[0]) + (c[0] - b[0]) * (j - c[1])) / d, v = ((c[1] - a[1]) * (i - c[0]) + (a[0] - c[0]) * (j - c[1])) / d, r = 1 - u - v; if (u < -1e-4 || v < -1e-4 || r < -1e-4) continue; const z = u * a[2] + v * b[2] + r * c[2], k = j * (N + 1) + i; if (z > Z[k]) Z[k] = z; }
  } } return Z;
}
// zones : { capot: [x, z], toit, coffre, flancs: [x, y] }, `st` : autocollants du joueur
export function autocollants(geos, zones, st, nom, L, W) {
  const L2 = st.filter((s) => zones[s.z]); if (!L2.length) return null; const ROW = 128, cvs = cv(512, ROW * 6), g = cvs.getContext('2d'), P = [], U = [], I = [], N = 16;
  L2.forEach((s, r) => {
    const long = s.k === 'nom'; let lg = 1; if (long) { g.font = '900 92px "FR Titre", Impact, sans-serif'; lg = clamp((g.measureText((nom || 'Pilote').toUpperCase()).width + 30) / 512, 0.2, 1); } const pw = long ? Math.round(512 * lg) : 128; g.save(); g.translate(pw / 2, r * ROW + 64); sticker(g, s.k, s.c, nom, pw); g.restore(); const v0 = 1 - (r * ROW + 1) / (ROW * 6), v1 = 1 - ((r + 1) * ROW - 1) / (ROW * 6), um = pw / 512;
    const [zx, zy, bh] = zones[s.z], cote = s.z === 'flancs', h = bh * s.t * (long ? 0.8 : 1), w = Math.min(h * (long ? 4 : 1), cote ? L * 0.62 : W * 0.86) * (long ? lg : 1), hh = long ? w / 4 / lg : h, x = zx + s.d * (cote ? L * 0.36 : zones[s.z][3] ?? 0.4);
    for (const sd of cote ? [1, -1] : [1]) {
      const gw = cote ? w : hh, gh = cote ? hh : w, x0 = x - gw / 2, y0 = zy - gh / 2, Z = relief(geos, cote ? 'z' : 'y', sd, x0, y0, gw, gh, N), o = P.length / 3, S = N + 1;
      for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) { const z = Z[j * S + i], fx = i / N, fy = j / N; if (cote) { P.push(x0 + fx * gw, y0 + fy * gh, sd * (z + 0.012)); const k = long && sd < 0 ? 1 - fx : fx; U.push(k * um, v1 + (v0 - v1) * fy); } else { P.push(x0 + fx * gw, z + 0.012, y0 + fy * gh); U.push(fy * um, v1 + (v0 - v1) * fx); } }
      const lim = Math.max(gw, gh) / N * 3; for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const q = [j * S + i, j * S + i + 1, (j + 1) * S + i, (j + 1) * S + i + 1], z = q.map((k) => Z[k]); if (Math.min(...z) < -1e8 || Math.max(...z) - Math.min(...z) > lim) continue; const [A, B, C, D] = q.map((k) => k + o); if (cote ? sd > 0 : false) I.push(A, B, C, B, D, C); else I.push(A, C, B, B, C, D); }
    }
  });
  if (!I.length) return null; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P.map((v) => clamp(v, -30, 30)), 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); geo.setIndex(I); geo.computeVertexNormals();
  const map = tex(cvs, { repeat: false, aniso: 8 }), m = new THREE.Mesh(geo, lit(new THREE.MeshStandardMaterial({ map, transparent: true, depthWrite: false, roughness: 0.42, metalness: 0.1, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), { ao: 0 })); m.receiveShadow = true; m.renderOrder = 2; m.userData.fin = () => { map.dispose(); m.material.dispose(); }; return m;
}

// --- néon sous la caisse --------------------------------------------------------------
let HALO = null;
function halo() { if (HALO) return HALO; const c = cv(128, 64), g = c.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, 128, 64); g.filter = 'blur(9px)'; g.fillStyle = '#fff'; g.fillRect(24, 17, 80, 30); g.filter = 'none'; const k = g.getImageData(0, 0, 128, 64), D = k.data; for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) { const q = Math.min(1, Math.min(x, 127 - x) / 14, Math.min(y, 63 - y) / 11), i = (y * 128 + x) * 4; for (let j = 0; j < 3; j++) D[i + j] *= q; } g.putImageData(k, 0, 0); return (HALO = tex(c, { repeat: false })); }
export function neon(color, L, W, sill, y = 0.07) {
  const G = new THREE.Group(), c = new THREE.Color(color), sol = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.5, W * 2.3), new THREE.MeshBasicMaterial({ map: halo(), color: c.clone().multiplyScalar(1.5), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 })); sol.rotation.x = -Math.PI / 2; sol.position.y = y; sol.renderOrder = 1; G.add(sol);
  const tube = new THREE.MeshBasicMaterial({ color: c.clone().multiplyScalar(2.2), fog: false }), t = new THREE.BoxGeometry(L * 0.5, 0.03, 0.03); for (const s of [-1, 1]) { const m = new THREE.Mesh(t, tube); m.position.set(0, sill, s * W * 0.43); G.add(m); }
  G.userData.fin = () => { sol.geometry.dispose(); sol.material.dispose(); t.dispose(); tube.dispose(); }; return G;
}
