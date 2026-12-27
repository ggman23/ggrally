// Les grands décors : le monde miniature (des voitures-jouets sur une table) et le grand voyage.
import { ConfortUI } from './uiconfort.js';
import { mapSvg } from './ui.js';
import { esc, ordinal } from './util.js';
import { placeById } from './data/places.js';
import { TABLES } from './data/tables.js';
import { GOALS, OPP, LVL, defMix, cleanMix } from './mix.js';
import * as M from './modes.js';

const $ = (s, r = document) => r.querySelector(s);
export const BUTS_MINI = ['course', 'elim', 'jetons', 'derby'];
const DIRE = { course: 'Premier à l\'arrivée. Pousser quelqu\'un dans le vide est permis, et même conseillé.', elim: 'Le dernier sort, tour après tour. Une chute au mauvais moment, et c\'est toi.', jetons: 'Ils sont éparpillés sur la table. Le premier au compte gagne.', derby: 'Ni tours, ni arrivée. Chaque chute coûte un tiers de la carrosserie : le dernier sur la table gagne.' };
export const defMini = () => cleanMix({ ...defMix(), goal: 'course', place: 'dejeuner', car: 'mistral', n: 5, laps: 3, arms: false, arme: 'aucune' });
export const cleanMini = (o) => { const m = cleanMix({ ...defMini(), ...(o && typeof o === 'object' ? o : {}) }); return BUTS_MINI.includes(m.goal) && placeById(m.place)?.cat === 'mini' ? m : defMini(); };

export class DecorsUI extends ConfortUI {
  constructor(app) { super(app); const o = app.opts.parties || {}; this.x.mini = cleanMini(o.mini); }
  relire() { super.relire(); if (this.s) this.x.mini = cleanMini(this.x.mini); }
  cats() { return this.m === 'mini' ? ['mini'] : super.cats(); }
  title() {
    super.title(); const g = $('.fam.f3', this.el), k = Object.values(this.app.pro.tables).filter((v) => v === 1).length, t = document.createElement('button'); t.className = 'tile'; t.dataset.a = 'd-mini'; t.innerHTML = `<b>Monde miniature</b><span>${k ? `${k}/${TABLES.length} tables gagnées` : 'Des jouets sur la table'}</span>`; g.querySelector('[data-a="m-derive"]').before(t);
  }
  setup(m = this.m) { if (m !== 'mini') return super.setup(m); this.m = m; this.prepMini(this.cur); }
  prepMini(s) {
    const f = this.fieldRow.bind(this), on = (k, L) => this.chips(k, L, s[k]), T = this.app.pro.tables, b = this.app.pro.best[M.mixKey(s)], q = placeById(s.place); this.app.previewMix(s);
    this.side('setup', 'Monde miniature', `<p>Des voitures à remontoir sur une table de cuisine, un bureau ou un établi. Il n'y a pas toujours de barrière : au bord, c'est le vide.</p><div class="exos monts">${TABLES.map((t) => `<button data-a="set" data-v="place:${t.id}" aria-pressed="${t.id === s.place}">${mapSvg(t.id)}<b>${esc(t.name)}</b><small>${T[t.id] ? (T[t.id] === 1 ? 'gagnée' : `meilleure place : ${ordinal(T[t.id])}`) : { cuisine: 'la cuisine', bureau: 'le bureau', etabli: 'l\'atelier' }[t.theme]}</small></button>`).join('')}</div><p>${esc(q.blurb)}</p>${this.carBtn(s.car)}
      ${f('But', on('goal', BUTS_MINI.map((k) => [k, k === 'derby' ? 'Dernier sur la table' : GOALS[k].name])), DIRE[s.goal])}${s.goal === 'course' ? f('Tours', on('laps', [1, 2, 3, 5, 8].map((n) => [n, n]))) : ''}${f('Adversaires', on('n', [1, 3, 5, 7, 9].filter((n) => s.goal !== 'elim' || n > 1).map((n) => [n, n])))}${f('Ils roulent en', on('opp', Object.entries(OPP)))}${f('Difficulté', on('lvl', LVL.map((n, i) => [i, n])))}
      ${f('Mitrailleuse', on('arms', [[true, 'Oui'], [false, 'Non']]))}${this.armeRow(s)}${f('Sens', on('rev', [[false, 'Normal'], [true, 'Inverse']]))}${f('Bonus', on('bonus', [[true, 'Au sol'], [false, 'Sans']]))}${this.camRow(false)}${b ? `<dl class="recs"><dt>Meilleur résultat, réglages identiques</dt><dd>${this.montreScore(b)}</dd></dl>` : ''}`, this.acts('Remonter la clé et partir'));
  }
  launchMode() { if (this.m !== 'mini') return super.launchMode(); this.app.sound.ui('click'); return this.app.startMix(this.cur, { from: 'mini' }); }
  loading(o) { super.loading(o); if (o.x?.from !== 'mini') return; const t = $('.load p + p', this.el); if (t && o.mix.goal === 'derby') t.textContent = 'Dernier sur la table'; }
  act(a, v, b) {
    const A = this.app, s = this.cur, snd = (k = 'click') => A.sound.ui(k);
    switch (a) {
      case 'd-mini': snd(); this.carBack = null; if (A.mode === 'garage') this.setup('mini'); else A.toModes('mini'); return;
      case 'set': if (this.m === 'mini') { const i = v.indexOf(':'), k = v.slice(0, i), x = v.slice(i + 1); if (k === 'cam') break; snd('move'); s[k] = x === 'true' ? true : x === 'false' ? false : x !== '' && !isNaN(x) ? +x : x; this.x.mini = cleanMini(s); this.keep(); this.setup(); return; } break;
    }
    return super.act(a, v, b);
  }
}
