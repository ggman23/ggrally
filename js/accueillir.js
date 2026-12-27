// La visite guidée côté jeu : lancer ses parties, tenir le panneau des consignes, retenir où l'on en est. S'ajoute à l'application.
import * as V from './visite.js';
import { manettes } from './manettes.js';

const $ = (s) => document.querySelector(s), hasard = () => ((Math.random() * 1e9) | 0) || 1;
export const Accueillir = {
  get visite() { return (this.pro.visite ||= V.cleanVisite({ t: Date.now() })); },
  avancerVisite(k, x = {}) { const v = this.visite; Object.assign(v, x, { k: Math.max(v.k, k), t: Date.now() }); this.savePro(); },
  visiter(m) { const B = V.monterV(m, { ...this.me(), did: 'me' }, this.visite.piece, hasard()); return this.launch({ kind: 'visite', vi: { m }, track: B.track, reverse: false, laps: B.laps || 1, car: 'mistral' }, B.E, B.opts); },
  // ce que le joueur a dans les mains, là, maintenant
  mains() { return !this.input.isTouch && manettes()[0] ? 'manette' : !this.input.isTouch ? 'clavier' : document.body.classList.contains('pouce') ? 'pouce' : 'doigt'; },
  guider() {
    const E = $('#h-guide'), g = this.offer?.vi?.m === 'ecole' && this.mode === 'race' && !this.done ? this.race.rules?.game : null, q = g?.pret ? g.geste : null, T = q?.touche, main = q && this.mains(); if (E.hidden !== !q) E.hidden = !q; const cle = q ? q.id + main + this.opts.autoGas + this.opts.autoFire : ''; if (cle === this.gCle) return; this.gCle = cle;
    for (const e of document.querySelectorAll('.montre')) e.classList.remove('montre'); if (!q) return; $('#h-guide b').textContent = q.t; $('#h-guide p').textContent = V.consigne(q, main, this.opts); $('#h-guide i').textContent = `${g.k + 1}/${V.GESTES.length}`; if (main === 'doigt' && T) for (const s of T === 'lr' ? ['[data-k=l]', '[data-k=r]'] : [`[data-k=${T}]`]) $(`#touch ${s}`)?.classList.add('montre'); if (T === 'cam') $('#h-cam').classList.add('montre');
  },
  passerGeste() { const g = this.race?.rules?.game; if (this.offer?.vi?.m === 'ecole' && g?.pret) g.suivant(false); },
  finVisite(o) {
    const r = this.race, p = r.player, m = o.vi.m, i = V.PARTIES_V.findIndex((q) => q[0] === m); this.guider(); if (p.gone) { this.toModes('visite'); return; }
    if (m !== 'ecole') { const t0 = performance.now(); for (let k = 0; k < 120 * 60 && !r.over && performance.now() - t0 < 700; k++) { r.step(1 / 120); r.events.length = 0; } r.rank(); this.pro.stats.races++; if (p.pos === 1) this.pro.stats.wins++; }
    this.avancerVisite(i + 1, m === 'course' ? { p1: p.pos } : m === 'revanche' ? { p2: p.pos } : {}); this.ui.finVisite(o, r); this.suivre({ mode: 'visite', lieu: o.track, car: o.car, pos: m === 'ecole' ? 0 : p.pos, gagne: m !== 'ecole' && p.pos === 1, fini: true });
  },
  finirVisite() { const v = this.visite, un = !v.fini && !this.pro.recus.visite; v.fini = true; if (un) { this.pro.recus.visite = Date.now(); this.pro.cash += V.PRIME_V; } this.avancerVisite(V.PARTIES_V.length); return un ? V.PRIME_V : 0; },
};
