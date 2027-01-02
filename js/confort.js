// Le confort côté jeu : vibrations, couleurs, plein soleil, place des boutons et journal des temps.
import { NATIVE } from './save.js';
import { manettes } from './manettes.js';
import { Vibre, TIC, echantillon, enTexte, tout_ou_rien, sentir } from './vibre.js';
import { choisirVision, matrice } from './vision.js';
import { BOUTONS, sensDe, placer } from './touches.js';
import { cleH, noter } from './histoire.js';

const $ = (s, r = document) => r.querySelector(s);
export const Confort = {
  // --- vibrations : le téléphone s'il est en main, sinon la manette
  get vibre() { return (this.vib ||= new Vibre((M) => this.trembler(M))); },
  trembler(M) { if (this.opts.haptique === false) return; if (this.multi?.joueurs > 1 && !this.input.isTouch) return; if (this.input.secouer(M) || !this.input.isTouch) return; try { if (NATIVE?.vibrer) NATIVE.vibrer(enTexte(M)); else navigator.vibrate?.(tout_ou_rien(M)); } catch { /* sans vibreur */ } },
  essayerVibre(k) { const M = echantillon(k); this.vibre.raz(); if (!this.input.isTouch && !manettes().length) this.sound.ui('move'); this.trembler(M); },
  // le doigt se pose sur un bouton, à l'écran ou en course
  toucherBouton() { if (!this.opts.haptique || !this.opts.tact || !this.input.isTouch) return; if (this.mode === 'race' && !this.paused && !this.done) this.vibre.tic(); else this.trembler(TIC); },
  peutVibrer() { return this.input.isTouch || manettes().length > 0; },
  basculerHaptique() { this.opts.haptique = !this.opts.haptique; this.applyOptions('haptique'); if (this.opts.haptique) { this.vibre.raz(); this.trembler([[30, 0.8], [60, 0], [30, 0.8]]); } },
  // à chaque image de course ; à plusieurs, seuls les chocs parlent
  sentirCourse(dt) { if (!this.multi && !this.done) this.vibre.pas(dt, sentir(this.race, this.race.player)); },

  // --- options qui changent l'image
  confort(o, k) {
    this.vibre.niveau = o.haptique === false ? 'non' : o.vibrate; const B = document.body; B.classList.toggle('soleil', !!o.jour); B.dataset.vision = o.vision; choisirVision(o.vision); this.post.jour = !!o.jour; this.post.vision = matrice(o.vision); $('#hud').style.setProperty('--ho', o.jour ? 1 : o.hud);
    if (k === 'vision') { this.hudCache.vis = null; for (const v of this.view.cars || []) if (v.tag && !v.gone) this.view.drawTag(v); if (this.mj) this.poserMulti(true); } this.poserTouches(); this.poserPanneaux();
  },
  poserTouches() {
    const R = $('#touch'), W = innerWidth, H = innerHeight, L = this.opts.touches?.[sensDe(W, H)], P = L && !document.body.classList.contains('accel') ? placer(L, W, H) : null; R.classList.toggle('perso', !!P);
    for (const b of R.querySelectorAll('.k')) { const q = P?.[b.dataset.k], s = b.style; for (const [n, v] of q ? [['position', 'fixed'], ['left', `${q.x - q.d / 2}px`], ['top', `${q.y - q.d / 2}px`], ['right', 'auto'], ['bottom', 'auto'], ['width', `${q.d}px`], ['height', `${q.d}px`], ['--k', q.d / BOUTONS[b.dataset.k][1]]] : ['position', 'left', 'top', 'right', 'bottom', 'width', 'height', '--k'].map((n) => [n, ''])) s.setProperty(n, v); }
  },

  // --- journal : une ligne par essai, et la dernière série pour le bouton du bilan
  inscrire(g, lieu, car, v, x = '', inverse = false, nom = '') { if (!(v > 0) || !isFinite(v) || !lieu || lieu === 'monde') return; const k = cleH(g, lieu, car, x, inverse); if (noter(this.pro, k, v, nom)) this.derH = k; },
};
