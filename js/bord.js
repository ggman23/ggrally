// Le bord de la table : on tombe par terre, et une main vous repose sur la route.
export class Bord {
  constructor(r) { this.r = r; this.T = r.track; }
  step() { const T = this.T; for (const c of this.r.cars) if (!c.out && !(c.trou > 0) && !c.air && c.z < 0.3 && T.vide(c.x, c.y) > 0.35) this.verser(c); }
  // qui l'a poussé ? celui qui l'a touché dans les deux dernières secondes et demie
  verser(c) { c.trou = 1.7; c.chu = true; c.ctl.gas = c.ctl.steer = 0; c.vz = 0; const r = this.r, by = c.lastHitBy && !c.lastHitBy.npc && r.time - c.lastHitT < 2.5 ? c.lastHitBy : null; if (by) by.pousses = (by.pousses || 0) + 1; c.chutes = (c.chutes || 0) + 1; r.emit('verse', { car: c, by, x: c.x, y: c.y }); if (!r.pure) r.damage(c, c.hpMax * (r.derby ? 0.34 : 0.08), null, 'trou'); }
  sortir(c, dt) {
    const T = this.T; c.trou -= dt; const f = Math.exp(-0.5 * dt); c.vx *= f; c.vy *= f; c.vf *= f; c.x += c.vx * dt; c.y += c.vy * dt; c.vz -= 26 * dt; c.z += c.vz * dt; c.a += c.w * dt; c.boosting = false; c.slip = 0; if (c.dead) { c.trou = Math.max(c.trou, 0.4); if (c.z < -40) c.z = -40; return; }
    if (c.trou <= 0) { const p = T.at(c.i * T.ds, 0); c.x = c.px = p.x; c.y = c.py = p.y; c.a = c.pa = p.a; c.vx = c.vy = c.w = c.spin = c.vf = c.vl = c.vz = 0; c.z = c.pz = 0; c.air = false; c.trou = 0; c.chu = false; this.r.emit('reset', { car: c, x: p.x, y: p.y }); }
  }
}
