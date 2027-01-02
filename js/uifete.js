// Écran des courses de fête : quatre fêtes, deux courses chacune, un chapeau à la clé.
import { TrajetUI } from './uitrajet.js';
import { esc, money } from './util.js';
import { racerById } from './data/race.js';
import { placeById } from './data/places.js';
import { cleanMix, defMix, tell, LVL } from './mix.js';
import { FETES, feteDe } from './saisons.js';
import { COURSES_FETE, QUAND, CHAPEAUX, SAISON_FETE, courseFete, chapeauGagne } from './data/fetes.js';
import { mapSvg } from './ui.js';

export const cleanF = (o) => { const v = o && typeof o === 'object' ? o : {}, f = feteDe(); return { id: courseFete(v.id) ? v.id : (COURSES_FETE.find((c) => c.fete === f) || COURSES_FETE[0]).id, car: typeof v.car === 'string' && racerById(v.car) ? v.car : 'mistral', lvl: [0, 1, 2, 3].includes(v.lvl) ? v.lvl : 1, boost: v.boost !== false }; };
export const mixFete = (s) => { const c = courseFete(s.id); return cleanMix({ ...defMix(), ...c.mix, car: s.car, lvl: s.lvl, boost: s.boost }); };

export class FeteUI extends TrajetUI {
  constructor(app) { super(app); this.x.fete = cleanF((app.opts.parties || {}).fete); }
  relire() { super.relire(); if (this.s) this.x.fete = cleanF(this.x.fete); }
  setup(m = this.m) { if (m !== 'fete') return super.setup(m); this.m = m; this.prepFete(this.cur); }
  prepFete(s) {
    const p = this.app.pro, F = p.fetes || {}, c = courseFete(s.id), m = mixFete(s), jour = feteDe(), G = Object.keys(CHAPEAUX).filter((k) => chapeauGagne(F, k)); this.app.previewPure(s.car, null, c.fete);
    this.side('setup', 'Courses de fête', `<p>${jour ? `C'est le moment : ${esc(FETES[jour])}, ${QUAND[jour]}. ` : ''}Quatre fêtes, deux courses chacune, à courir quand tu veux. Gagne les deux, et le chapeau est à toi toute l'année.</p>
      ${Object.entries(FETES).map(([k, n]) => `<div class="fete f-${k}"><h3>${esc(n)}<small>${chapeauGagne(F, k) ? `${CHAPEAUX[k]} gagné` : QUAND[k]}</small></h3><div class="exos">${COURSES_FETE.filter((q) => q.fete === k).map((q) => `<button data-a="set" data-v="id:${q.id}" aria-pressed="${q.id === s.id}">${mapSvg(q.mix.place)}<b>${esc(q.nom)}</b><small>${F[q.id] ? 'Gagnée' : esc(placeById(q.mix.place).name)}</small></button>`).join('')}</div></div>`).join('')}
      <p><b>${esc(c.nom)}.</b> ${esc(c.t)}</p><ul class="ingr">${tell(m).map((t) => `<li>${esc(t)}</li>`).join('')}</ul>${this.carBtn(s.car)}${this.fieldRow('Niveau', this.chips('lvl', LVL.map((n, i) => [i, n]), s.lvl))}${this.boostRow(s, 'Nitro')}${G.length ? this.fieldRow('Ton chapeau, dans tous les modes', `<div class="chips" role="group">${[['', 'Aucun'], ...G.map((k) => [k, CHAPEAUX[k]])].map(([k, n]) => `<button data-a="chapeau" data-v="${k}" aria-pressed="${(this.app.opts.chapeaux === 'tous' ? p.chapeau || '' : '') === k}">${n}</button>`).join('')}</div>`, 'pour les jours de fête, c\'est dans les Options, à « Décor »') : ''}${this.camRow('camera')}`, this.acts('Go'));
  }
  launchMode() { if (this.m !== 'fete') return super.launchMode(); const s = this.cur, c = courseFete(s.id); this.app.sound.ui('click'); return this.app.startMix(mixFete(s), { from: 'fete', fete: c.id, nom: c.nom, air: { fete: c.fete, saison: this.app.opts.saison === 'non' ? null : SAISON_FETE[c.fete] } }); }
  mixResults(o, r, out) {
    super.mixResults(o, r, out); const c = courseFete(o.x.fete); if (!c) return; const g = this.el.querySelector('.gardez'), F = this.app.pro.fetes, autre = COURSES_FETE.find((q) => q.fete === c.fete && q.id !== c.id), t = out.chapeau ? `<p class="good"><b>${CHAPEAUX[c.fete]} gagné !</b> ${this.app.opts.chapeaux === 'tous' ? 'Il est sur ta voiture, dans tous les modes. Pour l\'enlever' : 'Pour le mettre sur ta voiture'}, passe par « Courses de fête ».</p>` : F[c.id] && !F[autre.id] ? `<p>Encore « ${esc(autre.nom)} » à gagner, et le chapeau est à toi.</p>` : ''; if (g) g.outerHTML = t; const b = this.el.querySelector('[data-a="res-changer"]'); if (b) b.textContent = 'Les fêtes'; void money;
  }
  act(a, v, b) {
    const A = this.app, snd = (k = 'click') => A.sound.ui(k); switch (a) {
      case 'm-fete': snd(); this.carBack = null; if (A.mode === 'garage') this.setup('fete'); else A.toModes('fete'); return;
      case 'chapeau': snd('buy'); A.pro.chapeau = v || ''; if (v) { A.opts.chapeaux = 'tous'; A.applyOptions('chapeaux'); } A.savePro(); this.setup('fete'); return;
    } return super.act(a, v, b);
  }
}
