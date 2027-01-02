// Enrichit les matériaux standard : lumière au sol (lampadaires, néons…)
// lue dans une carte de lumière, occlusion près du sol, patine.
import * as THREE from '../../vendor/three.module.js';
import { noiseTexture } from './textures.js';

const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
export const WL = {
  uLM: { value: black }, uLMo: { value: new THREE.Vector4(0, 0, 1, 1) }, uLMi: { value: 0 }, uLMb: { value: 0 },
  uNz: { value: null }, uTime: { value: 0 }, uHs: { value: black }, uHo: { value: new THREE.Vector4(0, 0, 1, 1) }, // uHs : l'altitude du sol, là où il n'est pas à zéro
};
export function setWorldLight(texture, x0, y0, w, h, intensity) { WL.uLM.value = texture || black; WL.uLMo.value.set(x0, y0, 1 / w, 1 / h); WL.uLMi.value = texture ? intensity : 0; if (!texture && !intensity) setSol(null); }
export function setSol(texture, x0 = 0, y0 = 0, w = 1, h = 1) { WL.uHs.value = texture || black; WL.uHo.value.set(x0, y0, 1 / w, 1 / h); }

// Ce que la piste a vécu : gomme et ornières (r), eau (g), couche de sable, neige ou boue (b), creux où l'eau reste (a).
export const VIVRE = `uniform sampler2D uVi; uniform float uVk, uVb; uniform vec3 uVc; uniform vec4 uVg; float gE = 0.;
void vivre(vec4 V, inout vec4 k, float dur, vec3 a2, vec3 a3){
  float u = smoothstep(.04,.8, V.r + (a3.g-.5)*.12*step(.02,V.r)); k.rgb *= mix(1., mix(.5+.2*a3.r, .62, dur), u); k.a -= (1.-dur)*u*.35;
  if (V.b > .01) { vec2 q = vWP.xz; float g1 = texture2D(uNz, vec2(q.x*.8+q.y*.6, q.y*.8-q.x*.6)*.157).g, g2 = texture2D(uNz, vec2(q.x*.28-q.y*.96, q.y*.28+q.x*.96)*.262+.37).b, g3 = texture2D(uNz, q*.041+.7).r; float c = smoothstep(.2,.56, V.b*1.1 + (g1-.5)*.42 + (g2-.5)*.3 + (g3-.5)*.34); k = mix(k, vec4(uVc*(.7+.34*g1+.26*g2), .35+.6*g2), c); gE = V.g*(1.-c*.85); } else gE = V.g;
  gWet = max(smoothstep(.68,.8, V.a*.62 + gE*.42 + (a3.g-.5)*.05)*smoothstep(.1,.35,gE), .62*smoothstep(.25,.75,gE)*smoothstep(.4,.62, a2.r*.55+a3.g*.45)); }`;

export function lit(m, { grunge = 0.1, ao = 1, uniforms = {}, pars = '', color = '', emissive = '', rough = '', vpars = '', vert = '', key = '', neige = '' } = {}) {
  WL.uNz.value ||= noiseTexture();
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, WL, uniforms);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; varying vec3 vWN; uniform float uTime;\n${vpars}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>
        { vec4 wq = vec4(transformed, 1.); vec3 wn = objectNormal;
        #ifdef USE_INSTANCING
          wq = instanceMatrix * wq; wn = mat3(instanceMatrix) * wn;
        #endif
        vWP = (modelMatrix * wq).xyz; vWN = normalize(mat3(modelMatrix) * wn); }`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
        varying vec3 vWP; varying vec3 vWN; uniform sampler2D uLM, uNz, uHs; uniform vec4 uLMo, uHo; uniform float uLMi, uLMb, uTime; float gRough = 0., hSol = 0.;\n${pars}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        hSol = vWP.y - texture2D(uHs, (vWP.xz - uHo.xy)*uHo.zw).r;
        ${grunge ? `{ vec2 gp = abs(vWN.y) > .6 ? vWP.xz : vec2(vWP.x + vWP.z, vWP.y); vec3 gn = texture2D(uNz, gp*.17).rgb; float g2 = texture2D(uNz, gp*.61).g; diffuseColor.rgb *= 1. + (${grunge.toFixed(3)})*((gn.r - .5)*1.6 + (g2 - .5)*1.4); gRough = (g2-.5)*.25; }` : ''}
        ${ao ? `diffuseColor.rgb *= mix(${(1 - 0.5 * ao).toFixed(3)}, 1., smoothstep(-.1, 1.3, hSol));` : ''}
        ${color}${neige}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gRough, .04, 1.);\n${rough}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}
        { vec3 L = texture2D(uLM, (vWP.xz - uLMo.xy)*uLMo.zw).rgb*(1.-uLMb*step(.5, distance(clamp((vWP.xz - uLMo.xy)*uLMo.zw, 0., 1.), (vWP.xz - uLMo.xy)*uLMo.zw)*1e4)); float fa = exp(-max(hSol,0.)*.16); totalEmissiveRadiance += diffuseColor.rgb * L * uLMi * fa * (.55 + .45*clamp(1. - vWN.y*.35, 0., 1.)); }`);
  };
  m.customProgramCacheKey = () => `lit|${key}|${grunge}|${ao}|${color.length}|${emissive.length}|${rough.length}|${vert.length}|${pars.length}|${neige.length}`;
  return m;
}
