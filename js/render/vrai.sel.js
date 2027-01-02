// Rendu réaliste du lac salé : le ciel photographié et ses reflets, et une croûte de sel dont les bourrelets accrochent la lumière.
import * as THREE from '../../vendor/three.module.js';
import { Sel } from './sel.js';
import { CielVrai } from './vrai.ciel.js';
import { ciels } from './vrai.planches.js';
import { NIVEAUX } from './vrai.js';

const NK = { aube: 0.42, matin: 0.06, midi: 0 };
export class VraiSel extends Sel {
  constructor(r, T, q, nuit, vif) { super(r, T, q, nuit, vif); this.vrai = true; this.N = NIVEAUX[q.nom] || NIVEAUX.medium; }
  async build(progress = () => {}) { this.PC = await ciels(this.r); await super.build(progress); }
  // le relief du sel vient de l'image de la croûte : plus c'est clair, plus c'est haut
  finir() {
    super.finir(); const m = this.nappe.material, t = m.map; m.onBeforeCompile = (s) => { s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>', '{ vec2 u = vMapUv, d = vec2(1./512.); float h = texture2D(map,u).r, a = texture2D(map,u+vec2(d.x,0.)).r-h, b = texture2D(map,u+vec2(0.,d.y)).r-h, l = 1.-smoothstep(20.,120.,length(vViewPosition)); normal = normalize(normal + (viewMatrix*vec4(-a,0.,b,0.)).xyz*3.4*l); }').replace('#include <map_fragment>', '{ vec4 c = texture2D(map, vMapUv); vec3 g = texture2D(map, vMapUv*.137+.3).rgb; diffuseColor.rgb *= pow(c.rgb, vec3(1.7))*mix(vec3(.86,.87,.9), vec3(1.04,1.02,.98), smoothstep(.7,.95,g.r)); }'); }; m.roughness = 0.78; m.envMapIntensity = 0.9; t.needsUpdate = true;
    this.scene.remove(this.cielQ || null); const nk = NK[this.h] ?? 0, cv = (this.cv = new CielVrai(this, this.PC)); cv.poser(nk, 0, this.sunDir, new THREE.Color().copy(this.sun.color), 0); const f = this.scene.fog.color.copy(cv.brume); cv.brouiller(f, 0); this.scene.environment = cv.refleter(this.r, new THREE.Color(0.6, 0.6, 0.62).multiplyScalar(0.8), null); this.scene.environmentIntensity = 0.95; this.hemi.intensity *= 0.35;
  }
  situer() {} alleger() {} phares() {}
  update(dt, focus) { super.update(dt, focus); this.cv?.poser(NK[this.h] ?? 0, 0, this.sunDir, (this.c1 ||= new THREE.Color()).copy(this.sun.color), this.time); }
  dispose() { this.cv?.dispose(); super.dispose(); }
}
