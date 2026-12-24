// Enrichit les matériaux standard : lumière au sol (lampadaires, néons…)
// lue dans une carte de lumière, occlusion près du sol, patine.
import * as THREE from '../../vendor/three.module.js';
import { noiseTexture } from './textures.js';

const black = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); black.needsUpdate = true;
export const WL = {
  uLM: { value: black }, uLMo: { value: new THREE.Vector4(0, 0, 1, 1) }, uLMi: { value: 0 },
  uNz: { value: null }, uTime: { value: 0 },
};
export function setWorldLight(texture, x0, y0, w, h, intensity) { WL.uLM.value = texture || black; WL.uLMo.value.set(x0, y0, 1 / w, 1 / h); WL.uLMi.value = texture ? intensity : 0; }

export function lit(m, { grunge = 0.1, ao = 1, uniforms = {}, pars = '', color = '', emissive = '', rough = '', vpars = '', vert = '', key = '' } = {}) {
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
        varying vec3 vWP; varying vec3 vWN; uniform sampler2D uLM, uNz; uniform vec4 uLMo; uniform float uLMi, uTime; float gRough = 0.;\n${pars}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
        ${grunge ? `{ vec2 gp = abs(vWN.y) > .6 ? vWP.xz : vec2(vWP.x + vWP.z, vWP.y); vec3 gn = texture2D(uNz, gp*.17).rgb; float g2 = texture2D(uNz, gp*.61).g; diffuseColor.rgb *= 1. + (${grunge.toFixed(3)})*((gn.r - .5)*1.6 + (g2 - .5)*1.4); gRough = (g2-.5)*.25; }` : ''}
        ${ao ? `diffuseColor.rgb *= mix(${(1 - 0.5 * ao).toFixed(3)}, 1., smoothstep(-.1, 1.3, vWP.y));` : ''}
        ${color}`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + gRough, .04, 1.);\n${rough}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${emissive}
        { vec3 L = texture2D(uLM, (vWP.xz - uLMo.xy)*uLMo.zw).rgb; float fa = exp(-max(vWP.y,0.)*.16); totalEmissiveRadiance += diffuseColor.rgb * L * uLMi * fa * (.55 + .45*clamp(1. - vWN.y*.35, 0., 1.)); }`);
  };
  m.customProgramCacheKey = () => `lit|${key}|${grunge}|${ao}|${color.length}|${emissive.length}|${rough.length}|${vert.length}|${pars.length}`;
  return m;
}
