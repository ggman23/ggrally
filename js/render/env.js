// Environnements de réflexion générés (ciel + sources lumineuses).
import * as THREE from '../../vendor/three.module.js';

export function makeEnv(renderer, { top = '#5b7fa8', mid = '#c9d3da', low = '#4a443c', sun = '#fff2d8', sunI = 12, sunDir = [0.5, 0.7, 0.3], strips = [] } = {}) {
  const s = new THREE.Scene();
  const m = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { a: { value: new THREE.Color(top) }, b: { value: new THREE.Color(mid) }, c: { value: new THREE.Color(low) }, s: { value: new THREE.Color(sun).multiplyScalar(sunI) }, d: { value: new THREE.Vector3(...sunDir).normalize() } },
    vertexShader: 'varying vec3 v; void main(){ v = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
    fragmentShader: `varying vec3 v; uniform vec3 a,b,c,s,d; void main(){ vec3 n = normalize(v); float y = n.y;
      vec3 k = y > 0. ? mix(b, a, pow(y, .55)) : mix(b*.7, c, pow(min(1., -y*3.), .5));
      float cl = sin(n.x*5.+n.z*3.)*sin(n.z*7.-n.x*2.)*.5+.5; k *= y > 0. ? .82 + .36*cl : 1.;
      k += s*pow(max(0., dot(n,d)), 260.) + s*.05*pow(max(0., dot(n,d)), 12.); gl_FragColor = vec4(k, 1.); }`,
  });
  s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 24), m));
  for (const q of strips) { const b = new THREE.Mesh(new THREE.BoxGeometry(...q.size), new THREE.MeshBasicMaterial({ color: new THREE.Color(q.color).multiplyScalar(q.i || 6) })); b.position.set(...q.pos); if (q.rot) b.rotation.set(...q.rot); s.add(b); }
  const p = new THREE.PMREMGenerator(renderer), rt = p.fromScene(s, 0.02, 0.1, 100); p.dispose();
  s.traverse((o) => { if (o.isMesh) { o.geometry.dispose(); o.material.dispose(); } });
  return rt;
}
