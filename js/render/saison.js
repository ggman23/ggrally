// La saison d'un lieu : feuillages, sols, lumière et ce qui tombe du ciel. L'été, chaque circuit garde son visage d'origine.
import * as THREE from '../../vendor/three.module.js';
import { saisonIci } from '../saisons.js';

// ce que l'on affiche en ce moment ; l'application le règle avant de bâtir un décor
export const AIR = { saison: null, fete: null, chapeau: '', porte: 'non' };
const FRAIS = [['#86ad3c', '#a5c94e', '#6a8c30'], ['#f0bfd2', '#fbe6ee', '#e593b4'], ['#94bd4a', '#b3d35c', '#769a38']], ROUX = [['#c9651c', '#a8431a', '#e39a2c'], ['#b8932a', '#dcb440', '#8f701e'], ['#8a7a28', '#a8662a', '#c08a34']], NUS = [['#5b4a3a', '#6e5b48', '#47392c'], ['#66564a', '#7a6857', '#4f4238'], ['#54483a', '#6b5a45', '#40352a']], TIEDE = [['#7d8a34', '#a2a344', '#c09a38'], ['#6e8038', '#8c9a46', '#b48a34'], ['#5d7c36', '#7c9a46', '#a89a3a']];
const c1 = new THREE.Color(), c2 = new THREE.Color(), vers = (a, b, k) => `#${c1.set(a).lerp(c2.set(b), k).getHexString()}`;
const lum = (t, sol, haut, bas, k) => ({ sun: [vers(t.sun[0], sol, k), t.sun[1], t.sun[2]], hemi: [vers(t.hemi[0], haut, k), vers(t.hemi[1], bas, k), t.hemi[2]], bg: vers(t.bg, haut, k * (t.night > 0.5 ? 0.12 : 0.5)) }), tombe = (t, w) => (['none', 'embers', 'confetti'].includes(t.weather) ? t.weather : w), herbe = new Set(['grass', 'drygrass', 'leaves']);
export function saisonner(th, def) {
  const s = saisonIci(def, AIR.saison); if (!s || s === 'ete' || !th.sun) return th; const G = th.ground || [], jardin = G.some((g) => herbe.has(g)), nuit = th.night > 0.5;
  if (s === 'printemps') return { ...th, ...lum(th, '#fff3dc', '#c4dcf0', '#74853e', nuit ? 0.1 : 0.35), leaf: FRAIS, ground: G.map((g) => (g === 'leaves' || g === 'drygrass' ? 'grass' : g)), weather: jardin && !['rain', 'snow'].includes(th.weather) ? tombe(th, 'petales') : th.weather, saison: s };
  if (s === 'automne') return { ...th, ...lum(th, '#ffcf96', '#b3bccb', '#6e5230', nuit ? 0.1 : 0.4), leaf: ROUX, ground: jardin ? [G[0] === 'grass' ? 'drygrass' : G[0], 'leaves', G[2]] : G, weather: th.weather === 'rain' ? 'rain' : tombe(th, jardin ? 'leaves' : th.weather), saison: s };
  if (s === 'doux') return { ...th, ...lum(th, '#ffe4c4', '#b9c8da', '#7a7058', 0.35), leaf: th.leaf && !jardin ? th.leaf : TIEDE, saison: s };
  return { ...th, ...lum(th, '#ffe6cc', '#b4cbe8', '#8a9ab6', nuit ? 0.25 : 0.6), leaf: NUS, nu: true, neige: 1, weather: tombe(th, 'snow'), grade: [th.grade[0] * 0.975, th.grade[1], th.grade[2] * 1.03], saison: s };
}
// la neige se pose sur tout ce qui regarde le ciel
export const NEIGE = '{ vec2 nq = vWP.xz; float nv = smoothstep(.42,.74, vWN.y + (texture2D(uNz, nq*.29).g-.5)*.4) * smoothstep(.22,.5, texture2D(uNz, nq*.071 + vWP.y*.05).r*.6 + .28); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.70,.77,.87)*(.84+.3*texture2D(uNz, nq*.53).b), nv*.96); }';
// au sol : par plaques, avec l'herbe ou le bitume qui percent
export const nappe = (dst, plat = '1.', k = '.95') => `{ float nv = ${k}*smoothstep(.27,.45, n1.g*.4+n2.r*.42+n3.g*.26)*(${plat}); ${dst} = mix(${dst}, vec4(vec3(.68,.75,.86)*(.8+.34*n3.r)*(.9+.2*n2.b), .62+.2*n3.g), nv); }`;
