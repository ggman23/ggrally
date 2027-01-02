// Déplacer les panneaux : on est en pause, la vraie course derrière, et chaque panneau se prend au doigt.
import { RevueUI } from './uirevue.js';
import { esc, clamp } from './util.js';
import { sensDe } from './touches.js';
import { PANNEAUX, FIXES, KMAX, PROPS, NB_CAM, kMin, ancrer, style, glisser, touche, cleanPanneaux } from './panneaux.js';
import { camsDe, camDe } from './ui.js';

const $ = (s, r = document) => r.querySelector(s);
// côté course : poser la disposition de la caméra du moment ; brouillon : celle qu'on est en train de régler
export const Panneaux = {
  poserPanneaux() {
    const W = innerWidth, H = innerHeight, L = this.multi ? null : (this.brouillonP || this.opts.panneaux)?.[sensDe(W, H)]?.[this.view.camMode] || null; if (!L && !this.panPoses) return; this.panPoses = !!L;
    for (const k in PANNEAUX) { const e = $(PANNEAUX[k][1]); if (!e) continue; const S = L?.[k] ? style(L[k], W, H) : {}; for (const p of PROPS) if (S[p] !== undefined) e.style.setProperty(p, S[p], 'important'); else e.style.removeProperty(p); if (this.brouillonP && L?.[k]?.c) { e.style.removeProperty('visibility'); e.style.setProperty('opacity', '.25', 'important'); } else e.style.removeProperty('opacity'); }
  },
};
export class PanneauxUI extends RevueUI {
  constructor(app) { super(app); addEventListener('resize', () => { if (this.screen === 'panneaux') this.panneaux(); }); }
  pause() { const A = this.app; if (A.brouillonP) { A.brouillonP = null; A.panPoses = true; A.poserPanneaux(); A.touchMode(A.input.isTouch); } super.pause(); if (A.multi || A.flou || A.mode !== 'race') return; const q = $('[data-a=options]', this.el), b = '<button class="btn" data-a="panneaux">Déplacer les panneaux</button>'; if (q?.closest('.pz')) q.insertAdjacentHTML('beforebegin', b); else $('[data-a=cam-next]', this.el)?.insertAdjacentHTML('beforebegin', '<button class="btn" data-a="panneaux" aria-label="Déplacer les panneaux">Panneaux</button>'); }
  panneaux() {
    const A = this.app; A.brouillonP ||= structuredClone(A.opts.panneaux || {}); const C = camsDe(A.camKey(), A.camBasse()), nom = C.find((q) => q[0] === camDe(A.camKey(), A.opts, A.camBasse()))?.[1] || 'Caméra'; if (A.input.isTouch) $('#touch').hidden = false; A.poserPanneaux();
    this.set('panneaux', `<div class="pnz"><div class="plate pnp"><p id="pn-dit"></p><div class="pn-o"><button class="btn" data-a="pn-t" data-v="0.92" aria-label="Plus petit">−</button><button class="btn" data-a="pn-t" data-v="1.087" aria-label="Plus grand">+</button><button class="btn" data-a="pn-c">Cacher</button><button class="btn alt" data-a="pn-un">À sa place</button></div><div class="pn-o">${C.length > 1 ? `<button class="btn" data-a="pn-cam">Caméra : ${esc(nom.toLowerCase())}</button>` : ''}<button class="btn alt" data-a="pn-tout">Pareil partout</button><button class="btn alt" data-a="pn-raz">Tout remettre</button></div><div class="acts"><button class="btn alt" data-back data-a="pn-non">Annuler</button><button class="btn go" data-f data-a="pn-ok">Garder</button></div></div></div>`);
    const z = $('.pnz', this.el); let g = null; z.addEventListener('pointerdown', (e) => { const b = e.target.closest('.pn'), pl = !b && !e.target.closest('button') && e.target.closest('.pnp'); if (!b && !pl) return; e.preventDefault(); z.setPointerCapture(e.pointerId); if (pl) { const r = pl.getBoundingClientRect(); g = { pl, id: e.pointerId, dx: r.left - e.clientX, dy: r.top - e.clientY }; return; } this.pnk = b.dataset.p; const q = this.rectP(this.pnk); g = { k: this.pnk, id: e.pointerId, dx: q.x - e.clientX, dy: q.y - e.clientY, x0: e.clientX, y0: e.clientY }; this.cadresP(); });
    z.addEventListener('pointermove', (e) => { if (!g || e.pointerId !== g.id) return; if (g.pl) { const r = g.pl.getBoundingClientRect(); g.pl.style.cssText = `left:${clamp(e.clientX + g.dx, 0, innerWidth - r.width)}px;top:${clamp(e.clientY + g.dy, 0, innerHeight - r.height)}px;transform:none`; return; } if (!g.va && Math.hypot(e.clientX - g.x0, e.clientY - g.y0) < 5) return; g.va = true; this.mettreP(g.k, glisser({ ...this.rectP(g.k), x: e.clientX + g.dx, y: e.clientY + g.dy }, innerWidth, innerHeight)); });
    for (const ev of ['pointerup', 'pointercancel']) z.addEventListener(ev, () => { g = null; }); this.cadresP();
  }
  dispoP() { const A = this.app, T = A.brouillonP, s = sensDe(innerWidth, innerHeight); return ((T[s] ||= {})[A.view.camMode] ||= {}); }
  rectP(k) { const e = $(PANNEAUX[k][1]), r = e?.getBoundingClientRect(); return r && r.width > 6 && r.height > 6 && getComputedStyle(e).display !== 'none' && (e.textContent.trim() || e.matches('canvas,svg') || e.querySelector('svg,i')) ? { x: r.left, y: r.top, w: r.width, h: r.height } : null; }
  mettreP(k, q) { const L = this.dispoP(); L[k] = { ...ancrer(q, innerWidth, innerHeight, L[k]?.k || 1), ...(L[k]?.c ? { c: true } : {}) }; this.app.poserPanneaux(); this.cadresP(); }
  cadresP() {
    const z = $('.pnz', this.el); if (!z) return; const L = this.dispoP(), V = []; for (const k in PANNEAUX) { const q = this.rectP(k); if (q) V.push([k, q]); } if (!V.some(([k]) => k === this.pnk)) this.pnk = V.find(([k]) => k === 'jauges')?.[0] || V[0]?.[0];
    const T = [...document.querySelectorAll('#touch .k')].map((b) => b.getBoundingClientRect()).filter((r) => r.width).map((r) => ({ x: r.left, y: r.top, w: r.width, h: r.height })); let dit = '';
    for (const [k, q] of V) { let b = $(`[data-p="${k}"]`, z); if (!b) { b = document.createElement('div'); b.className = 'pn'; b.dataset.p = k; b.innerHTML = `<span>${this.nomP(k)}</span>`; z.append(b); } b.style.cssText = `left:${q.x - 3}px;top:${q.y - 3}px;width:${q.w + 6}px;height:${q.h + 6}px`; b.classList.toggle('la', k === this.pnk); b.classList.toggle('cache', !!L[k]?.c); b.classList.toggle('bas', q.y < 24); b.classList.toggle('dr', q.x + q.w / 2 > innerWidth / 2); if (k === this.pnk) { const sur = V.find(([j, r]) => j !== k && !L[j]?.c && touche(q, r)); dit = L[k]?.c ? 'caché pendant la course.' : sur ? `par-dessus « ${this.nomP(sur[0])} ».` : T.some((r) => touche(q, r)) ? 'sous un bouton de conduite.' : 'fais-le glisser où tu veux.'; } }
    for (const b of z.querySelectorAll('.pn')) if (!V.some(([k]) => k === b.dataset.p)) b.remove(); const k = this.pnk; $('#pn-dit').innerHTML = k ? `<b>${this.nomP(k)}</b> : ${dit}` : 'Rien à déplacer ici.'; const c = $('[data-a=pn-c]', z); c.textContent = L[k]?.c ? 'Montrer' : 'Cacher'; c.disabled = FIXES.includes(k);
  }
  nomP(k) { const P = document.body.classList; return k === 'jauges' ? (P.contains('pure') ? (P.contains('noboost') ? 'Vitesse' : 'Boost et vitesse') : 'Vie, nitro et vitesse') : k === 'plan' && P.contains('sport') ? 'Plan' : PANNEAUX[k][0]; }
  sortirP(garder) { const A = this.app; if (garder) { A.opts.panneaux = cleanPanneaux(A.brouillonP); A.applyOptions('panneaux'); } this.pause(); }
  act(a, v, b) {
    const A = this.app, snd = (k = 'click') => A.sound.ui(k), k = this.pnk, W = innerWidth, H = innerHeight; switch (a) {
      case 'pn-usine': snd('wrench'); A.opts.panneaux = {}; A.applyOptions('panneaux'); this.options(); return;
      case 'panneaux': snd(); this.panneaux(); return; case 'pn-ok': snd('buy'); this.sortirP(true); return; case 'pn-non': snd(); this.sortirP(false); return;
      case 'pn-t': { if (!k) return; snd('move'); const q = this.rectP(k), L = this.dispoP(), k0 = L[k]?.k || 1, k1 = clamp(k0 * v, kMin(k), KMAX), f = k1 / k0, P = ancrer(q, W, H, k0), w = q.w * f, h = q.h * f; this.mettreP(k, q); L[k].k = k1; this.mettreP(k, glisser({ x: P.a === 'g' ? q.x : P.a === 'd' ? q.x + q.w - w : q.x + (q.w - w) / 2, y: P.v === 'h' ? q.y : q.y + q.h - h, w, h }, W, H)); return; }
      case 'pn-c': { if (!k || FIXES.includes(k)) return; snd('move'); const L = this.dispoP(); L[k] = { k: 1, ...L[k] }; if (L[k].c) delete L[k].c; else L[k].c = true; A.poserPanneaux(); this.cadresP(); return; }
      case 'pn-un': snd('wrench'); delete this.dispoP()[k]; A.poserPanneaux(); this.cadresP(); return; case 'pn-raz': { snd('wrench'); const s = sensDe(W, H); if (A.brouillonP[s]) A.brouillonP[s][A.view.camMode] = {}; A.panPoses = true; A.poserPanneaux(); this.cadresP(); return; }
      case 'pn-tout': { snd('wrench'); const T = A.brouillonP, s = sensDe(W, H), L = this.dispoP(); for (let c = 0; c < NB_CAM; c++) T[s][c] = structuredClone(L); $('#pn-dit').innerHTML = '<b>Toutes les caméras</b> ont maintenant cette disposition.'; return; }
      case 'pn-cam': { const p = $('.pnp', this.el).style.cssText; A.nextCam(); this.panneaux(); $('.pnp', this.el).style.cssText = p; return; }
    } return super.act(a, v, b);
  }
}
