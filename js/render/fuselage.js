// Les engins de record : un fuselage, des roues noyées dedans, une dérive ou deux.
import * as THREE from '../../vendor/three.module.js';
import { mat } from './geom.js';
import { loft } from './formula.js';
import { wheelGeo } from './carmodel.js';

const aileron = (T, c, x0, x1, xh, y0, y1, z, e = 0.05) => { const s = new THREE.Shape(); s.moveTo(x0, y0); s.lineTo(x1, y0); s.lineTo(xh, y1); s.lineTo(x0 - 0.06, y1); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: e, bevelEnabled: false }); g.translate(0, 0, z - e / 2); T.add(g, c); };
export function fuselage({ car, T, parts, L, W, H, col, c2, wheel }) {
  if (car.quatre) { // Goldenrod : dix mètres de long, un mètre vingt de large, quatre moteurs à la file
    const h = L / 2; parts.push(loft([[h, 0.02, 0.3, 0.34], [h - 0.25, 0.16, 0.2, 0.46], [h - 1.1, 0.36, 0.13, 0.62], [h - 2.3, 0.5, 0.11, 0.7], [1, H * 0.94, 0.11, 0.72], [-1.2, H * 0.96, 0.11, 0.72], [-2.6, H * 0.94, 0.11, 0.74], [-3.8, H * 0.74, 0.13, 0.7], [-h + 0.3, 0.3, 0.2, 0.6], [-h, 0.12, 0.28, 0.5]], L, W, 3.1, 24));
    parts.push(loft([[-1.75, 0.03, 0.62, 0.72], [-2.1, 0.2, 0.6, 0.9], [-2.6, 0.27, 0.6, 0.98], [-3.3, 0.22, 0.58, 0.92], [-h + 0.15, 0.05, 0.5, 0.66]], L, W, 2.4)); T.add(new THREE.SphereGeometry(1, 20, 12), '#1a2733', mat(-2.38, 0.86, 0, 0, 0, 0, 0.36, 0.13, 0.2)); aileron(T, col, -h - 0.02, -h + 1.35, -h + 0.5, 0.6, 1.28, 0, 0.06);
    for (let i = 0; i < 4; i++) for (const s of [-1, 1]) for (let k = 0; k < 4; k++) T.cyl(0.032, 0.032, 0.16, '#2b2d31', 2.35 - i * 1.02 - k * 0.15, 0.58, s * (H * 0.93), Math.PI / 2, 0, 0, 8); T.box(4.6, 0.02, 0.05, '#2b1c08', 0.5, 0.722, 0); for (const s of [-1, 1]) T.box(3.2, 0.1, 0.02, c2, -0.2, 0.36, s * (H * 0.962));
    const g = wheelGeo(0.31, 0.2, 2, null, true, '#c9ccd1'); for (const s of [-1, 1]) { wheel(g, -3.1, 0.31, s * (H - 0.17), false); wheel(g, 2.95, 0.31, s * 0.36, true); } return;
  }
  // Étoile Filante : une goutte bleue, deux dérives jaunes et blanches, la turbine derrière le pilote
  const h = L / 2, j = '#f2b632'; parts.push(loft([[h, 0.06, 0.3, 0.38], [h - 0.12, 0.36, 0.22, 0.52], [h - 0.6, 0.72, 0.16, 0.66], [h - 1.3, 0.88, 0.14, 0.78], [0.3, 0.92, 0.14, 0.84], [-0.9, 0.92, 0.15, 0.86], [-1.7, 0.84, 0.2, 0.8], [-h + 0.12, 0.62, 0.32, 0.68], [-h, 0.5, 0.38, 0.62]], L, W, 3, 26));
  parts.push(loft([[1.0, 0.05, 0.76, 0.84], [0.66, 0.32, 0.74, 0.98], [0.1, 0.38, 0.74, 1.14], [-0.5, 0.36, 0.76, 1.1], [-1.5, 0.24, 0.74, 0.96], [-h + 0.2, 0.08, 0.6, 0.74]], L, W, 2.3)); T.add(new THREE.SphereGeometry(1, 22, 14), '#9fc4d8', mat(0.2, 1.0, 0, 0, 0, 0, 0.5, 0.26, 0.31)); T.add(new THREE.SphereGeometry(0.15, 14, 10), '#f1f2f4', mat(0.12, 1.06, 0));
  for (const s of [-1, 1]) { aileron(T, j, -h - 0.16, -h + 1.15, -h + 0.28, 0.62, 1.42, s * 0.72, 0.06); aileron(T, '#f1f2f4', -h + 0.04, -h + 0.6, -h + 0.3, 1.0, 1.12, s * 0.72, 0.08); T.box(2.6, 0.06, 0.02, '#f1f2f4', -0.1, 0.5, s * 0.925); T.box(0.5, 0.16, 0.06, '#14161a', -0.55, 0.74, s * 0.9); T.add(new THREE.SphereGeometry(0.1, 12, 8), '#f4f0d8', mat(h - 0.3, 0.46, s * 0.46, 0, 0, 0, 1, 0.8, 1)); } for (const z of [-0.18, 0.18]) T.cyl(0.13, 0.15, 0.3, '#3a3d42', -h + 0.02, 0.54, z, 0, 0, Math.PI / 2, 16);
  const g = wheelGeo(0.33, 0.19, 2, null, true, '#c9ccd1'); for (const s of [-1, 1]) { wheel(g, -1.28, 0.33, s * 0.79, false); wheel(g, 1.32, 0.33, s * 0.76, true); }
}
