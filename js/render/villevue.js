// Ce qui s'affiche autour de la voiture dans la vraie ville : adresses, destination, itinéraire au sol.
import { PaysVue } from './paysvue.js';
import { cv, tex } from './textures.js';
import { lerp } from '../util.js';
import { enseigne, TEINTES_VILLE, GENRES_VILLE } from '../plan.js';

export class VilleVue extends PaysVue {
  reset(race) { this.proches = race.track.repere.map((l) => ({ ...l, r: 0.62 })); super.reset(race); }
  region() { this.v.dust = [0.3, 0.27, 0.21]; this.W.th.weather = { hiver: 'snow', automne: 'leaves', printemps: 'petales' }[this.W.th.saison] || null; this.z = this.R.reg; }
  icone(l) { const k = 'i/' + l.k; let t = this.texs.get(k); if (!t) { const c = cv(160); enseigne(c.getContext('2d'), l.k, 80, 80, 76); this.texs.set(k, (t = this.K(tex(c, { repeat: false })))); } return t; }
  nom(l) { const k = `n/${l.k}/${l.nom}`; let t = this.texs.get(k); if (!t) { const c = cv(640, 108), g = c.getContext('2d'); g.textAlign = 'center'; g.lineJoin = 'round'; g.strokeStyle = 'rgba(16,17,19,.9)'; const e = (s, px, y, f, w) => { g.font = `700 ${px}px "FR Texte", Arial Narrow, sans-serif`; g.lineWidth = w; g.strokeText(s, 320, y, 620); g.fillStyle = f; g.fillText(s, 320, y, 620); }; e(GENRES_VILLE[l.k] || 'Destination', 27, 30, TEINTES_VILLE[l.k] || '#35c8ff', 7); e(l.nom || '', 44, 80, '#fbf6ea', 9); this.texs.set(k, (t = this.K(tex(c, { repeat: false, mip: false })))); if (this.texs.size > 70) this.texs.delete(this.texs.keys().next().value); } return t; }
  update(dt, al, still) { super.update(dt, al, still); const p = this.race.player, u = this.W.uVo?.value; if (u) u.set(lerp(p.px, p.x, al), 0.8 + (p.el || 0), lerp(p.py, p.y, al), this.v.capot ? 0 : 1); }
  but() { const g = this.R.gps; if (!g) return null; const fin = !!this.R.course; return Object.assign((this.vis ||= {}), { k: fin ? 'fin' : 'gps', x: g.x, y: g.y, r: fin ? 11 : 7, nom: g.nom }); }
}
