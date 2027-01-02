// La voiture du rendu réaliste : une seule peau lissée, des planches peintes (couleur, matière, relief, lumière), un vernis qui
// reflète le ciel photographié, de vraies roues. Mêmes cotes et mêmes points d'attache que dans l'autre rendu : la conduite n'en sait rien.
// Repère : +x vers l'avant, +y vers le haut, z vers la droite du pilote ; u va de 0 (arrière) à 1 (avant).
import * as THREE from '../../vendor/three.module.js';
import { clamp, clamp01, lerp, smooth, rng } from '../util.js';
import { cv, tex } from './textures.js';
import { Mesher, mat } from './geom.js';
import { lit } from './lit.js';
import { damageTex, pattern } from './carmodel.js';
import { BODY_R } from './reelles.js';
import { lisse, Planches, poly, trait, doux, rond, MAT, normale, peau, profil, plaque3, TA, ZT, ZF, ZB, NOIR } from './vrai.peau.js';

// Les formes. `epaule` : ligne d'épaule ; `pavillon` : ligne de toit au milieu ; `taille` : largeur (1 = tout) ; `vitre` : pied et haut des vitres.
const FORMES = {
  p208: {
    bas: 0.13, xc: 0.9, n: 5.5, passage: 0.425, axe: 0.36,
    epaule: lisse([[0, 0.83], [0.06, 0.9], [0.18, 0.95], [0.34, 0.9], [0.6, 0.86], [0.72, 0.89], [0.82, 0.93], [0.9, 0.87], [0.955, 0.77], [0.985, 0.68], [1, 0.62]]),
    bombe: lisse([[0, 0.02], [0.3, 0.03], [0.7, 0.06], [0.82, 0.045], [0.92, 0.06], [1, 0.05]]),
    pavillon: lisse([[0, 0.8], [0.018, 0.9], [0.04, 1.08], [0.068, 1.29], [0.1, 1.36], [0.2, 1.405], [0.34, 1.425], [0.46, 1.405], [0.54, 1.345], [0.62, 1.2], [0.7, 1.03], [0.74, 0.945], [0.77, 0.85], [1, 0.4]]),
    taille: lisse([[0, 0.9], [0.05, 0.94], [0.3, 0.85], [0.5, 0.83], [0.64, 0.84], [0.9, 0.93], [1, 0.88]]), ailes: 0.145,
    vitre: [lisse([[0, 0.7], [0.1, 0.7], [0.3, 0.72], [0.6, 0.72], [0.78, 0.7]]), lisse([[0, 0.62], [0.06, 0.58], [0.12, 0.53], [0.3, 0.54], [0.5, 0.545], [0.62, 0.59], [0.74, 0.66]])],
  },
};
export const vraieVoiture = (car, o = {}) => !!FORMES[car.body] && !car.pieces && !o.spikes && !o.look?.st?.length;


function peindre(F, L, H, { col, c2, motif, num, plaque, B, cowl }) {
  const P = new Planches(L, H), X = (u) => (u - 0.5) * L, [g, gm, gh, ge] = P.g; g.fillStyle = col; g.fillRect(0, 0, TA, TA); gm.fillStyle = `rgb(${MAT.peint.map((v) => v * 255 | 0).join()})`; gm.fillRect(0, 0, TA, TA); gh.fillStyle = '#808080'; gh.fillRect(0, 0, TA, TA); ge.fillStyle = '#000'; ge.fillRect(0, 0, TA, TA); P.g.forEach((q) => q.save());
  const or = '#e8b21c', grille = (() => { const k = cv(24), q = k.getContext('2d'); q.fillStyle = '#050506'; q.fillRect(0, 0, 24, 24); q.strokeStyle = '#2b2d31'; q.lineWidth = 3; for (const [a, b] of [[0, 0], [12, 12]]) { q.beginPath(); for (let i = 0; i <= 6; i++) { const t = i / 6 * 6.283; q.lineTo(a + Math.cos(t) * 8, b + Math.sin(t) * 8); } q.stroke(); q.beginPath(); for (let i = 0; i <= 6; i++) { const t = i / 6 * 6.283; q.lineTo(a + 24 * (a ? 0 : 1) + Math.cos(t) * 8, b + Math.sin(t) * 8); } q.stroke(); } return g.createPattern(k, 'repeat'); })();
  const maille = (p) => { P.met(p, { c: NOIR, m: MAT.trou, h: 60 }); const M = g.getTransform(); g.save(); g.clip(p); g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = grille; g.fillRect(0, 0, TA, TA); g.restore(); g.setTransform(M); };
  // --- dessus
  P.vers('d'); const s2 = [-1, 1];
  if (motif === 'eclats') { for (const s of s2) { P.met(poly([X(0.76), s * 0.16], [X(0.99), s * 0.34], [X(0.985), s * 0.62], [X(0.9), s * 0.5], [X(0.885), s * 0.6], [X(0.8), s * 0.36]), { c: c2 }); P.met(poly([X(0.1), s * 0.18], [X(0.3), s * 0.08], [X(0.42), s * 0.24], [X(0.36), s * 0.3], [X(0.55), s * 0.5], [X(0.28), s * 0.42], [X(0.1), s * 0.52]), { c: c2 }); P.met(poly([X(0), s * 1.2], [X(0), s * 0.72], [X(0.16), s * 0.74], [X(0.3), s * 0.82], [X(0.24), s * 1.2]), { c: c2 }); P.met(poly([X(0.7), s * 1.2], [X(0.76), s * 0.86], [X(0.93), s * 0.74], [X(0.9), s * 1.2]), { c: c2 }); } P.met(poly([X(0.56), -0.02], [X(0.75), -0.05], [X(0.75), 0.05], [X(0.56), 0.02]), { c: or }); }
  else { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); pattern(g, motif, c2, TA, ZT[1], B); g.restore(); }
  // capot : découpe, ouïes, prise centrale, attaches
  const xb = X(cowl), capot = doux(0.1, [xb + 0.06, -0.72], [X(0.9), -0.66], [X(0.965), -0.48], [X(0.972), 0], [X(0.965), 0.48], [X(0.9), 0.66], [xb + 0.06, 0.72], [xb + 0.16, 0]); P.joint(capot, 0.013);
  for (const s of s2) { const o = doux(0.05, [X(0.815), s * 0.2], [X(0.9), s * 0.25], [X(0.885), s * 0.5], [X(0.81), s * 0.5]); P.met(o, { c: NOIR, m: MAT.trou, h: 55 }); for (let i = 0; i < 5; i++) P.met(trait([X(0.818 + i * 0.016), s * 0.23], [X(0.818 + i * 0.016), s * 0.485]), { c: '#26282c', m: MAT.carbone, h: 120, t: 0.022 }); P.met(o, { c: '#15161a', h: 150, t: 0.014 }); for (const [u, z] of [[0.945, 0.44], [0.785, 0.62]]) { P.met(rond(X(u), s * z, 0.022), { c: '#b9bdc2', m: [1, 0.2, 1], h: 170 }); P.met(rond(X(u), s * z, 0.009), { c: '#111' }); } }
  const ouie = doux(0.03, [xb + 0.02, -0.34], [xb + 0.1, -0.34], [xb + 0.12, 0], [xb + 0.1, 0.34], [xb + 0.02, 0.34]); P.met(ouie, { c: NOIR, m: MAT.trou, h: 70 });
  // ailes avant : ouïes au-dessus des roues
  for (const s of s2) for (let i = 0; i < 5; i++) P.met(doux(0.012, [X(0.79 + i * 0.0165), s * 0.86], [X(0.799 + i * 0.0165), s * 0.86], [X(0.799 + i * 0.0165), s * 1.03], [X(0.79 + i * 0.0165), s * 1.03]), { c: NOIR, m: MAT.trou, h: 50 });
  // pare-brise, lunette, toit
  const pb = doux(0.05, [X(0.55), -0.535], [X(0.64), -0.625], [xb - 0.17, -0.735], [xb - 0.03, -0.42], [xb - 0.005, 0], [xb - 0.03, 0.42], [xb - 0.17, 0.735], [X(0.64), 0.625], [X(0.55), 0.535], [X(0.56), 0]); P.met(pb, { c: '#0b0c0e', m: MAT.joint, h: 100, t: 0.05 }); P.met(pb, { c: '#080b0e', m: MAT.verre, h: 112 });
  g.save(); g.clip(pb); g.strokeStyle = 'rgba(150,160,170,.16)'; g.lineWidth = 0.035; g.stroke(trait([X(0.6), -0.5], [X(0.6), 0.5])); g.stroke(trait([X(0.56), -0.2], [xb - 0.1, -0.5])); g.fillStyle = 'rgba(190,40,40,.3)'; g.fillRect(X(0.55), -0.6, 0.1, 1.2); g.restore(); P.met(trait([xb - 0.05, 0.05], [X(0.63), 0.28]), { c: '#101113', m: MAT.noir, h: 190, t: 0.016 });
  const lu = doux(0.04, [X(0.034), -0.58], [X(0.085), -0.53], [X(0.085), 0.53], [X(0.034), 0.58]); P.met(lu, { c: '#0b0c0e', m: MAT.joint, t: 0.035 }); P.met(lu, { c: '#080b0e', m: MAT.verre }); P.joint(trait([X(0.118), -0.5], [X(0.118), 0.5]), 0.012); for (const s of s2) P.joint(trait([X(0.12), s * 0.49], [X(0.53), s * 0.5]), 0.01);
  if (num) { const r = 0.25, x = X(0.37); P.met(rond(x, 0, r + 0.014), { c: '#17181b' }); P.met(rond(x, 0, r), { c: '#eceae2', m: [1, 0.4, 0] }); g.save(); g.translate(x, 0); g.rotate(Math.PI / 2); g.fillStyle = '#131417'; g.font = '700 .3px "FR Titre", "FR Texte", Impact, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(num), 0, 0.02, 0.42); g.restore(); }
  // --- flanc
  P.vers('f');
  if (motif === 'eclats') { P.met(poly([X(0), 0.95], [X(0.02), 0.5], [X(0.34), 0.62], [X(0.31), 0.7], [X(0.5), 0.76], [X(0.36), 0.84], [X(0.3), 1]), { c: c2 }); P.met(poly([X(0.56), 0.14], [X(0.72), 0.46], [X(0.66), 0.48], [X(0.74), 0.64], [X(0.92), 0.5], [X(1), 0.3], [X(1), 0.1]), { c: c2 }); P.met(poly([X(0.36), 0.7], [X(0.53), 0.745], [X(0.66), 0.745], [X(0.54), 0.79], [X(0.4), 0.77]), { c: or }); }
  else if (c2) P.met(poly([X(0), 0.52], [X(1), 0.4], [X(1), 0.48], [X(0), 0.64]), { c: c2 });
  { const d = g.createLinearGradient(0, 0.86, 0, 0.13); d.addColorStop(0, 'rgba(0,0,0,0)'); d.addColorStop(1, 'rgba(38,30,22,.5)'); g.fillStyle = d; g.fillRect(-L, 0, 2 * L, 0.9); }
  P.met(poly([X(0), 0.23], [X(1), 0.23], [X(1), 0], [X(0), 0]), { c: '#131417', m: MAT.carbone }); P.met(trait([X(0.02), 0.235], [X(0.98), 0.235]), { h: 60, t: 0.016 });
  P.joint(doux(0.09, [X(0.37), 0.9], [X(0.362), 0.28], [X(0.655), 0.28], [X(0.69), 0.52], [X(0.69), 0.9]), 0.012); P.joint(trait([X(0.915), 0.3], [X(0.91), 0.62], [X(0.935), 0.7]), 0.011); P.joint(trait([X(0.075), 0.25], [X(0.07), 0.6], [X(0.03), 0.66]), 0.011);
  P.met(trait([X(0.28), 0.735], [X(0.5), 0.715], [X(0.72), 0.7]), { h: 176, t: 0.03 }); P.met(trait([X(0.38), 0.4], [X(0.66), 0.34]), { h: 84, t: 0.05 });
  { const po = doux(0.02, [X(0.395), 0.66], [X(0.445), 0.66], [X(0.445), 0.69], [X(0.395), 0.69]); P.met(po, { c: '#101113', m: MAT.noir, h: 70 }); } // poignée
  { const o = doux(0.05, [X(0.255), 0.36], [X(0.325), 0.3], [X(0.335), 0.62], [X(0.275), 0.66]); P.met(o, { c: NOIR, m: MAT.trou, h: 40 }); maille(o); P.met(o, { c: '#1a1b1f', m: MAT.carbone, h: 170, t: 0.022 }); } // entrée d'air devant la roue arrière
  for (let i = 0; i < 4; i++) P.met(doux(0.012, [X(0.706 - i * 0.0), 0.32 + i * 0.07], [X(0.735), 0.33 + i * 0.07], [X(0.735), 0.365 + i * 0.07], [X(0.706), 0.355 + i * 0.07]), { c: NOIR, m: MAT.trou, h: 45 });
  const vi = [[X(0.7), 0.93], [X(0.55), 1.285], [X(0.3), 1.33], [X(0.135), 1.275], [X(0.09), 1.1], [X(0.18), 0.985], [X(0.4), 0.925]], vit = doux(0.06, ...vi); P.met(vit, { c: '#0a0b0d', m: MAT.joint, h: 105, t: 0.045 }); P.met(vit, { c: '#080b0e', m: MAT.verre, h: 112 }); for (const [a, b, t] of [[0.385, 0.372, 0.05], [0.628, 0.63, 0.022]]) P.met(trait([X(a), 0.88], [X(b), 1.35]), { c: '#0c0d0f', m: [0.9, 0.22, 0], t });
  g.save(); g.clip(vit); g.strokeStyle = 'rgba(150,160,170,.14)'; g.lineWidth = 0.035; g.stroke(trait([X(0.4), 1.25], [X(0.6), 0.86])); g.stroke(trait([X(0.2), 0.9], [X(0.34), 1.25])); g.restore();
  // --- arrière
  P.vers('ar'); if (motif === 'eclats') for (const s of s2) P.met(poly([s * 1.2, 0.95], [s * 0.2, 0.95], [s * 0.52, 0.62], [s * 0.44, 0.6], [s * 0.78, 0.36], [s * 1.2, 0.52]), { c: c2 });
  P.met(poly([-1.2, 0.36], [-0.86, 0.3], [-0.78, 0.38], [0.78, 0.38], [0.86, 0.3], [1.2, 0.36], [1.2, 0], [-1.2, 0]), { c: '#121316', m: MAT.carbone, h: 110 }); maille(doux(0.04, [-0.66, 0.17], [0.66, 0.17], [0.7, 0.335], [-0.7, 0.335])); P.joint(trait([-1.1, 0.41], [-0.82, 0.41], [-0.72, 0.5], [-0.66, 0.79], [0.66, 0.79], [0.72, 0.5], [0.82, 0.41], [1.1, 0.41]), 0.012);
  for (const s of s2) {
    const bl = doux(0.05, [s * 0.56, 0.68], [s * 0.66, 0.79], [s * 1.06, 0.8], [s * 1.08, 0.63], [s * 0.9, 0.57]); P.met(bl, { c: '#08080a', m: MAT.joint, h: 90, t: 0.022 }); P.met(bl, { c: '#1c0505', m: MAT.feu, h: 140 });
    for (let i = 0; i < 3; i++) { const z = 0.66 + i * 0.135, b = doux(0.02, [s * (z - 0.045), 0.655 - i * 0.02], [s * (z + 0.035), 0.765], [s * (z + 0.09), 0.765], [s * (z + 0.02), 0.64 - i * 0.02]); P.met(b, { c: '#ff2a16', e: '#ff1c08', h: 160 }); } P.met(trait([s * 0.63, 0.775], [s * 1.05, 0.782]), { c: '#ff2a16', e: '#ff1c08', t: 0.014 });
    const ev = doux(0.03, [s * 0.86, 0.43], [s * 1.03, 0.45], [s * 1.02, 0.56], [s * 0.9, 0.52]); maille(ev); P.met(ev, { c: '#17181b', h: 165, t: 0.014 });
  }
  { const pq = doux(0.02, [-0.27, 0.5], [0.27, 0.5], [0.27, 0.61], [-0.27, 0.61]); P.met(doux(0.03, [-0.34, 0.47], [0.34, 0.47], [0.38, 0.64], [-0.38, 0.64]), { c: '#101114', m: MAT.noir, h: 80 }); P.met(pq, { c: '#e9e7df', m: [0.6, 0.4, 0], h: 130, e: '#2a2a26' }); g.save(); g.translate(0, 0.556); g.scale(1, -1); g.fillStyle = '#15161a'; g.font = '700 .1px "FR Texte", Arial Narrow, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(plaque || 'CF·' + String(num).padStart(3, '0'), 0, 0, 0.44); g.restore(); }
  P.met(doux(0.01, [-0.24, 0.8], [0.24, 0.8], [0.24, 0.822], [-0.24, 0.822]), { c: '#ff2a16', e: '#ff1c08', m: MAT.feu });
  // --- avant
  P.vers('av'); if (motif === 'eclats') for (const s of s2) P.met(poly([s * 1.2, 0.5], [s * 0.72, 0.4], [s * 0.6, 0.62], [s * 1.2, 0.8]), { c: c2 });
  const ca = doux(0.05, [-0.36, 0.2], [0.36, 0.2], [0.5, 0.5], [0.4, 0.57], [-0.4, 0.57], [-0.5, 0.5]); maille(ca); P.met(ca, { c: '#2a2c31', m: MAT.carbone, h: 175, t: 0.025 }); P.met(poly([-1.2, 0.19], [1.2, 0.19], [1.2, 0], [-1.2, 0]), { c: '#121316', m: MAT.carbone });
  for (const s of s2) { const a = doux(0.04, [s * 0.58, 0.21], [s * 1.0, 0.22], [s * 0.98, 0.4], [s * 0.66, 0.38]); maille(a); P.met(a, { c: '#1d1f23', m: MAT.carbone, h: 170, t: 0.02 }); const op = doux(0.035, [s * 0.5, 0.6], [s * 0.66, 0.53], [s * 1.06, 0.57], [s * 1.07, 0.71], [s * 0.8, 0.69]); P.met(op, { c: '#08090b', m: MAT.joint, t: 0.02 }); P.met(op, { c: '#14181d', m: MAT.feu, h: 145 }); for (const [z, r] of [[0.74, 0.042], [0.87, 0.046]]) { P.met(rond(s * z, 0.61, r), { c: '#eef4ff', m: MAT.feu, e: '#ffeec4' }); P.met(rond(s * z, 0.61, r), { c: '#2a2f36', t: 0.012 }); } P.met(trait([s * 0.56, 0.595], [s * 0.67, 0.553], [s * 1.03, 0.587]), { c: '#ffffff', e: '#fff4dc', t: 0.014 }); }
  P.g.forEach((q) => { q.setTransform(1, 0, 0, 1, 0, 0); q.restore(); });
  // grain du vernis et projections de route
  const R = rng(num * 31 + 7); for (let i = 0; i < 500; i++) { const y = ZF[0] + ZF[1] * R.range(0.5, 0.95); g.fillStyle = `rgba(60,48,36,${(R() * 0.22).toFixed(3)})`; g.beginPath(); g.ellipse(R() * TA, y, R.range(1, 6), R.range(0.6, 2.4), 0, 0, 7); g.fill(); }
  return [tex(P.c[0], { repeat: false, aniso: 8 }), tex(P.c[1], { repeat: false, srgb: false, aniso: 4 }), normale(P.c[2]), tex(P.c[3], { repeat: false })];
}


// --- roues -------------------------------------------------------------------------------------------------------------
const RO = new Map();
function roue(r, w, jante, bande) {
  const k = [r, w, jante, bande].join(); if (RO.has(k)) return RO.get(k); const T = new Mesher(), J = new Mesher(), V2 = (L) => L.map(([a, b]) => new THREE.Vector2(a * r, b * w)), rx = Math.PI / 2, rj = 0.7;
  const pn = V2([[rj, -0.47], [rj + 0.03, -0.5], [0.8, -0.515], [0.88, -0.5], [0.945, -0.465], [0.982, -0.41], [0.998, -0.34], [1, -0.2], [1, 0.2], [0.998, 0.34], [0.982, 0.41], [0.945, 0.465], [0.88, 0.5], [0.8, 0.515], [rj + 0.03, 0.5], [rj, 0.47]]); T.add(new THREE.LatheGeometry(pn, 56), '#1b1b1d', mat(0, 0, 0, rx), (y) => (Math.abs(y) < 9 ? 1 : 1)); if (bande) for (const s of [-1, 1]) T.add(new THREE.RingGeometry(r * 0.84, r * 0.875, 56), bande, s > 0 ? mat(0, 0, w * 0.513) : mat(0, 0, -w * 0.513, 0, Math.PI));
  // fût, rebord, dix branches fines, moyeu
  J.add(new THREE.LatheGeometry(V2([[rj - 0.05, -0.4], [rj - 0.07, 0], [rj - 0.05, 0.36], [rj - 0.015, 0.44], [rj + 0.012, 0.475], [rj + 0.004, 0.44]]), 48), jante, mat(0, 0, 0, rx, 0, 0, 1, 1, 1)); for (const s of [-1, 1]) {
    J.add(new THREE.TorusGeometry(r * (rj - 0.005), r * 0.018, 8, 56), '#c9ccd1', mat(0, 0, s * w * 0.465)); for (let i = 0; i < 10; i++) { const a = (i / 10) * 6.283, f = new THREE.Shape([[0.1, -0.05], [0.3, -0.03], [rj - 0.04, -0.045], [rj - 0.02, -0.075], [rj - 0.02, 0.075], [rj - 0.04, 0.045], [0.3, 0.03], [0.1, 0.05]].map(([x, y]) => new THREE.Vector2(x * r, y * r))), g = new THREE.ExtrudeGeometry(f, { depth: 0.022, bevelEnabled: true, bevelSize: 0.005, bevelThickness: 0.006, bevelSegments: 1, steps: 1 }); const A = g.attributes.position; for (let q = 0; q < A.count; q++) { const d = Math.hypot(A.getX(q), A.getY(q)) / r; A.setZ(q, A.getZ(q) + w * (0.24 + 0.17 * smooth(0.12, rj, d))); } J.add(g, jante, mat(0, 0, 0, 0, s > 0 ? 0 : Math.PI, a)); g.dispose(); }
    J.cyl(r * 0.15, r * 0.17, 0.05, jante, 0, 0, s * (w * 0.27 + 0.02), rx, 0, 0, 20); J.cyl(r * 0.07, r * 0.085, 0.045, '#c8281a', 0, 0, s * (w * 0.27 + 0.055), rx, 0, 0, 6); for (let i = 0; i < 5; i++) { const a = i / 5 * 6.283 + 0.3; J.cyl(0.007, 0.007, 0.02, '#8d9197', Math.cos(a) * r * 0.115, Math.sin(a) * r * 0.115, s * (w * 0.27 + 0.05), rx, 0, 0, 6); } }
  const a = T.build(), b = J.build(), g = new THREE.BufferGeometry(), n0 = a.attributes.position.count; for (const [q, d] of [['position', 3], ['normal', 3], ['color', 3]]) { const x = a.attributes[q].array, y = b.attributes[q].array, z = new Float32Array(x.length + y.length); z.set(x); z.set(y, x.length); g.setAttribute(q, new THREE.Float32BufferAttribute(z, d)); } g.setIndex([...a.index.array, ...[...b.index.array].map((i) => i + n0)]); g.addGroup(0, a.index.count, 0); g.addGroup(a.index.count, b.index.count, 1); RO.set(k, g); return g;
}

const MATS = {}; let OMB = null;
const ombre = () => { if (OMB) return OMB; const c = cv(128, 64), g = c.getContext('2d'), D = g.createImageData(128, 64); for (let y = 0; y < 64; y++) for (let x = 0; x < 128; x++) { const a = Math.abs(x - 63.5) / 63.5, b = Math.abs(y - 31.5) / 31.5, q = (a ** 4 + b ** 4) ** 0.25; const k = (y * 128 + x) * 4, h = 255 * 0.9 * (1 - smooth(0.62, 1, q)) ** 1.25; D.data[k] = D.data[k + 1] = D.data[k + 2] = h; D.data[k + 3] = 255; } g.putImageData(D, 0, 0); return (OMB = tex(c, { repeat: false, srgb: false })); };
// la roue du rendu réaliste sert aussi aux autres voitures, à la place de celle de l'autre rendu
export const roueVraie = (r, w, jante = '#33363b', bande = null) => [roue(r, w, jante, bande), [MATS.pneu ||= lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86, metalness: 0, envMapIntensity: 0.55 }), { ao: 0, grunge: 0.5, key: 'pneuV' }), MATS.jante ||= lit(new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.85, envMapIntensity: 1.1 }), { ao: 0, grunge: 0.1, key: 'janteV' })]];
export function ombreContact(L, W) { const m = new THREE.Mesh(new THREE.PlaneGeometry(L * 1.34, W * 1.46).rotateX(-Math.PI / 2), (MATS.ombre ||= new THREE.MeshBasicMaterial({ alphaMap: ombre(), color: 0x000000, transparent: true, fog: false, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))); m.position.y = 0.05; m.renderOrder = 4; return m; }

// --- montage -----------------------------------------------------------------------------------------------------------
export function construireVraie(car, o = {}) {
  const F = FORMES[car.body], B = BODY_R[car.body], L = car.len, W = car.wid, H = W / 2, X = (u) => (u - 0.5) * L, col = o.color || '#23262d', c2 = o.color2 || '#d8232f', G = new THREE.Group(), body = new THREE.Group(), cowl = 0.74, ra = F.passage, wr = B.wr; G.add(body);
  const [map, orm, nmap, emap] = peindre(F, L, H, { col, c2, motif: o.pattern || 'eclats', num: o.num ?? 208, plaque: o.look?.plaque, B, cowl }), uD = { value: 0 }, uTail = { value: 0.55 }, uHead = { value: 1 }, K = peau(F, B, L, W);
  const po = { map, metalnessMap: orm, roughnessMap: orm, normalMap: nmap, normalScale: new THREE.Vector2(0.9, 0.9), emissiveMap: emap, emissive: 0xffffff, metalness: 1, roughness: 1, envMapIntensity: 1.1 }, fin = o.vernis !== false, carre = 0.25, cx = X(0.53), cy = 0.53;
  const paint = lit(fin ? new THREE.MeshPhysicalMaterial({ ...po, clearcoat: 1, clearcoatMap: orm, clearcoatRoughness: 0.035 }) : new THREE.MeshStandardMaterial({ ...po, roughness: 0.8 }), {
    ao: 0, grunge: 0, key: 'vraie' + (fin ? 1 : 0), uniforms: { uDmg: uD, uDmgT: { value: damageTex() }, uTail, uHead, uAx: { value: new THREE.Vector4(X(B.ax[0]), X(B.ax[1]), F.axe, ra) }, uNu: { value: new THREE.Vector4(cx, cy, carre, L) } },
    vpars: 'varying vec3 vL;', vert: 'vL = position;', pars: 'varying vec3 vL; uniform vec4 uAx, uNu; uniform float uDmg, uTail, uHead; uniform sampler2D uDmgT;',
    color: `if (abs(vL.z) > .6 && vL.y < 1. && min(distance(vL.xy, vec2(uAx.x, uAx.z)), distance(vL.xy, vec2(uAx.y, uAx.z))) < uAx.w) discard;
      { vec2 d = (vL.xy - uNu.xy)/uNu.z; if (vMapUv.y < ${(1 - ZF[0] / TA).toFixed(4)} && vMapUv.y > ${(1 - ZB[0] / TA).toFixed(4)} && dot(d,d) < 1.) { float s = sign(vL.z); vec4 q = texture2D(map, vec2((${(0.37).toFixed(3)}) + d.y*${(0.25 / L).toFixed(5)}, 1. - (${(ZT[1] / 2 / TA).toFixed(5)})*(1. + s*d.x*${(0.25 / H).toFixed(5)}))); diffuseColor.rgb = mix(q.rgb, diffuseColor.rgb, smoothstep(.96, 1., dot(d,d))); } }
      { float m = texture2D(uDmgT, vMapUv).r, k = smoothstep(1.02 - uDmg, 1.12 - uDmg * .75, m); diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.30,.27,.25), vec3(.05,.045,.04), smoothstep(.35,.95,m*uDmg)), k); diffuseColor.rgb *= 1. - .55*smoothstep(.55, 1., uDmg); }`,
    emissive: 'totalEmissiveRadiance *= (totalEmissiveRadiance.g < totalEmissiveRadiance.r*.4 ? uTail*4. : uHead*2.2) * step(uDmg, .995);',
  });
  const add = (g, m, sd = true) => { const q = new THREE.Mesh(g, m); q.castShadow = sd; q.receiveShadow = true; body.add(q); return q; }; add(K.g, paint);
  const C = new Mesher(), N = new Mesher(), cb = '#1b1c20', s2 = [-1, 1]; // C : carbone et pièces peintes vernies ; N : noirs mats
  // passages de roue, plancher, ouverture des ailes
  for (const a of B.ax) for (const s of s2) { N.add(new THREE.CylinderGeometry(ra + 0.012, ra + 0.012, 0.56, 36, 1, true), '#050505', mat(X(a), F.axe, s * (H - 0.33), Math.PI / 2)); N.add(new THREE.CircleGeometry(ra + 0.02, 32), '#030303', mat(X(a), F.axe, s * (H - 0.58), 0, s > 0 ? 0 : Math.PI)); const z = K.large(a), lv = [[ra - 0.004, 0.1], [ra - 0.004, -0.006], [ra + 0.012, -0.022], [ra + 0.034, -0.018], [ra + 0.046, 0.012]].map(([r, h]) => new THREE.Vector2(r, h)), g = new THREE.LatheGeometry(lv, 44, s > 0 ? -1.72 : Math.PI - 1.72, 3.44); g.rotateX(s > 0 ? -Math.PI / 2 : Math.PI / 2); C.add(g, cb, mat(X(a), F.axe, s * z)); }
  N.box(L * 0.9, 0.05, W * 0.84, '#08080a', 0, F.bas + 0.01, 0); N.box(L * 0.34, 0.3, W * 0.72, '#050506', X(0.5), 0.3, 0);
  // lame avant : plateau arrondi, joues, haubans, moustaches
  { const a = L / 2 + 0.3, e = H * 1.02, q = new THREE.Shape(); q.moveTo(X(0.9), -e); q.lineTo(a - 0.16, -e); q.quadraticCurveTo(a, -e, a + 0.02, -e * 0.7); q.quadraticCurveTo(a + 0.09, 0, a + 0.02, e * 0.7); q.quadraticCurveTo(a, e, a - 0.16, e); q.lineTo(X(0.9), e); const g = new THREE.ExtrudeGeometry(q, { depth: 0.022, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.006, bevelSegments: 2, curveSegments: 14 }); g.rotateX(Math.PI / 2); C.add(g, cb, mat(0, 0.13, 0)); for (const s of s2) { C.add(plaque3([[X(0.93), 0.13], [a - 0.06, 0.13], [a - 0.1, 0.24], [X(0.95), 0.34]], 0.014, 0.05), c2, mat(0, 0, s * (e - 0.01))); C.cyl(0.008, 0.008, 0.36, '#b9bdc2', L / 2 + 0.1, 0.26, s * 0.42, 0, 0, 0.72, 8); for (const [y, l] of [[0.4, 0.42], [0.53, 0.36]]) C.add(plaque3([[-l / 2, -0.1], [l / 2, -0.02], [l / 2, 0.05], [-l / 2, 0.1]], 0.012, 0.03), cb, mat(X(0.945), y, s * (K.large(0.94) * 0.95 + 0.04), Math.PI / 2 - s * 0.16, 0.3, 0)); } }
  // bas de caisse
  for (const s of s2) { const z = s * (H * 0.9); C.add(plaque3([[X(0.28), -0.1], [X(0.72), -0.1], [X(0.725), 0.1], [X(0.275), 0.1]], 0.02, 0.05), cb, mat(0, 0.12, z, Math.PI / 2)); C.add(plaque3([[X(0.27), 0.11], [X(0.3), 0.11], [X(0.3), 0.3], [X(0.28), 0.34]], 0.016, 0.03), c2, mat(0, 0, s * (H * 0.985))); }
  // rétroviseurs, prise de toit, antenne
  for (const s of s2) { const g = new THREE.SphereGeometry(1, 20, 12); C.add(g, c2, mat(X(0.66), 1.06, s * 1.0, 0, s * 0.12, 0, 0.075, 0.062, 0.115)); N.add(new THREE.CircleGeometry(1, 20), '#9fb0bd', mat(X(0.66) - 0.062, 1.06, s * 1.0, 0, -Math.PI / 2, 0, 0.1, 0.05, 1)); C.add(plaque3([[-0.03, 0], [0.03, 0], [0.02, 0.14], [-0.02, 0.14]], 0.012, 0.01), cb, mat(X(0.66), 1.04, s * 0.84, s * 1.45)); }
  { const q = new THREE.Shape(); q.moveTo(-0.34, 0); q.lineTo(0.16, 0); q.lineTo(0.19, 0.115); q.quadraticCurveTo(0.02, 0.15, -0.34, 0.02); const g = new THREE.ExtrudeGeometry(q, { depth: 0.36, bevelEnabled: true, bevelSize: 0.02, bevelThickness: 0.03, bevelSegments: 4, curveSegments: 10 }); g.translate(0, 0, -0.18); C.add(g, cb, mat(X(0.48), 1.395, 0, 0, 0, 0, 0.9, 0.72, 0.9)); N.box(0.01, 0.06, 0.3, '#020202', X(0.48) + 0.185, 1.44, 0); } N.cyl(0.004, 0.006, 0.42, '#0c0c0e', X(0.3), 1.6, 0.2, 0, 0, 0.3, 6);
  // grand aileron : deux plans profilés, joues à découpe, mâts
  { const xa = X(0.0) - 0.02, y = 1.68, la = W * 0.955; C.add(profil(0.46, la, 0.12, 0.1), cb, mat(xa + 0.06, y - 0.03, 0, 0, 0, -0.1)); C.add(profil(0.19, la, 0.13, 0.12), c2, mat(xa - 0.245, y + 0.075, 0, 0, 0, -0.56)); C.add(profil(0.26, W * 0.84, 0.12, 0.1), cb, mat(xa + 0.1, 1.33, 0, 0, 0, -0.1)); for (const s of s2) { C.add(plaque3([[-0.42, -0.42], [0.2, -0.42], [0.36, -0.2], [0.36, 0.08], [0.1, 0.2], [-0.42, 0.22]], 0.014, 0.06), c2, mat(xa, y - 0.03, s * la / 2)); const g = plaque3([[xa + 0.2, 0.84], [xa + 0.42, 0.84], [xa + 0.19, y - 0.05], [xa + 0.04, y - 0.05]], 0.016, 0.02); C.add(g, cb, mat(0, 0, s * 0.42)); } }
  // extracteur, échappements, crochet
  C.add(new THREE.BoxGeometry(0.5, 0.02, W * 0.7), cb, mat(X(0.055), 0.19, 0, 0, 0, -0.3)); for (let i = -3; i <= 3; i++) C.add(plaque3([[-0.2, -0.07], [0.24, -0.08], [0.24, 0.0], [-0.22, 0.1]], 0.01, 0.03), cb, mat(X(0.045), 0.19, i * W * 0.1)); for (const s of s2) { const g = new THREE.LatheGeometry([[0.036, 0], [0.05, 0], [0.058, 0.02], [0.058, 0.17]].map((p) => new THREE.Vector2(...p)), 24); C.add(g, '#a9a49c', mat(-L / 2 - 0.07, 0.3, s * 0.24, 0, 0, -Math.PI / 2)); N.add(new THREE.CircleGeometry(0.05, 20), '#030303', mat(-L / 2 - 0.02, 0.3, s * 0.24, 0, -Math.PI / 2)); } C.add(new THREE.TorusGeometry(0.045, 0.011, 8, 20), '#d8232f', mat(-L / 2 - 0.03, 0.43, 0.52, 0, 0.2));
  add(C.build(), (MATS.carbone ||= lit(new THREE.MeshPhysicalMaterial({ vertexColors: true, roughness: 0.5, metalness: 0, clearcoat: 0.5, clearcoatRoughness: 0.14, side: THREE.DoubleSide, envMapIntensity: 1 }), { ao: 0, grunge: 0.06, key: 'carbV', color: '{ vec2 q = (abs(vWN.y) > .6 ? vWP.xz : vec2(vWP.x+vWP.z, vWP.y))*90.; float w = step(.5, fract((floor(q.x)+floor(q.y))*.25)); diffuseColor.rgb *= .92+.16*w; }' }))); add(N.build(), (MATS.mat ||= new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, metalness: 0, side: THREE.DoubleSide, envMapIntensity: 0.25 })), false);
  // roues, disques et étriers
  const wheels = [], [wg, wm] = roueVraie(wr, B.ww * 0.92, o.look?.jante || car.jante || '#2b2e33', null), dg = new Mesher(); dg.cyl(wr * 0.56, wr * 0.56, 0.028, '#8e9196', 0, 0, 0, Math.PI / 2, 0, 0, 40); dg.cyl(wr * 0.3, wr * 0.3, 0.06, '#2a2c30', 0, 0, 0, Math.PI / 2, 0, 0, 24); const et = plaque3([[-0.07, wr * 0.34], [0.07, wr * 0.34], [0.085, wr * 0.6], [-0.085, wr * 0.6]], 0.1, 0.02); dg.add(et, '#c81e1a', mat(0, 0, 0, 0, 0, 1.2)); const disque = dg.build();
  for (const [ai, a] of B.ax.entries()) for (const s of s2) { const p = new THREE.Group(), m = new THREE.Mesh(wg, wm), d = new THREE.Mesh(disque, wm[1]); m.castShadow = true; m.receiveShadow = true; d.position.z = s * 0.02; p.add(m, d); p.position.set(X(a), wr, s * (H - B.ww * 0.5 + 0.015)); G.add(p); wheels.push({ p, m, front: ai === 1, k: 1, rev: false }); }
  G.add(ombreContact(L, W));
  G.userData = { body, wheels, uD, uTail, uHead, wr, lift: 0, usure: 0, muzzle: new THREE.Vector3(X(0.86) + 0.9, 0.95, 0), exhaust: new THREE.Vector3(-L / 2 - 0.2, 0.3, 0.24), dispose() { for (const t of [map, orm, nmap, emap]) t.dispose(); paint.dispose(); disque.dispose(); body.traverse((m) => m.isMesh && m.geometry.dispose()); },
    setTyre(c) { const q = roue(wr, B.ww * 0.92, o.look?.jante || car.jante || '#2b2e33', c); for (const w of wheels) w.m.geometry = q; } };
  void clamp; return G;
}
