// L'aide dans le jeu : une liste de chapitres, une recherche, et un bouton « ? » sur chaque écran qui ouvre le bon.
import { DecorsUI } from './uidecors.js';
import { CHAPITRES, GROUPES, chapitre, chapitreDe, mettre, chercher } from './data/aide.js';
import { esc } from './util.js';

const $ = (s, r = document) => r.querySelector(s), RENVOI = (id, t) => `<button class="lk" data-a="aide" data-v="${id}">${t}</button>`;
const SANS = ['load', 'aide', 'profile', 'palier', 'res', 'round', 'champ', 'touches', 'panneaux', 'arrivee', 'manette']; // là, le bouton gênerait : chargement, résultats, écrans à une seule question
export class AideUI extends DecorsUI {
  constructor(app) { super(app); this.ad = { id: null, q: '', av: null }; }
  // le chapitre qui parle de l'écran affiché, ou de la partie en pause
  ici(nom = this.screen) {
    const A = this.app, o = A.offer; if (nom === 'hub') return { aff: 'affaires', gear: 'armes' }[this.tab] || 'carriere'; if (nom === 'cars') return 'vehicules'; if (nom === 'places') return 'lieux'; if (nom === 'missions') return $('[data-v=contrats][aria-selected=true]', this.el) ? 'contrats' : 'missions'; if (nom === 'files') return 'partie'; if (nom === 'help') return 'commandes'; if (nom === 'passe' || nom === 'joindre') return chapitreDe(this.m); if (o?.passe && nom !== 'setup') return chapitreDe(o.passe.m);
    if (nom === 'pause' && o) { if (A.etape) return 'voyage'; if (o.trav) return 'traversee'; if (o.royale) return 'royale'; if (o.x?.from === 'fete') return 'fetes'; if (o.kind === 'mix') return o.x?.mission ? 'missions' : chapitreDe(o.x?.from) || chapitreDe({ tenir: 'pour', semer: 'pour', butin: 'pour', police: 'pour', elim: 'elim', derby: 'derby', soi: 'soi' }[o.mix?.goal]) || 'fabrique'; if (o.kind === 'jeu') return chapitreDe(o.jeu?.jeu) || 'permis'; return { virage: 'analyse', qualif: 'gp', career: 'carriere' }[o.kind] || chapitreDe(o.kind) || 'commandes'; }
    return chapitreDe(nom === 'setup' ? this.m : nom);
  }
  set(name, html, o) {
    super.set(name, html, o); if (SANS.includes(name)) return; if (name === 'title') { $('.menu [data-a=options]', this.el)?.insertAdjacentHTML('beforebegin', '<button class="btn alt" data-a="aide">Aide</button>'); return; }
    const id = this.ici(name), b = (k = '') => `<button class="qm ${k}" data-a="aide" data-v="${id}" aria-label="Aide : ${esc(chapitre(id).t)}">?</button>`, top = $('.top', this.el), p = $('.plate.side,.modal>.plate', this.el); if (!id) return;
    if (top) top.insertAdjacentHTML('beforeend', b('icon')); else if (p) p.insertAdjacentHTML('beforeend', b());
  }
  pause() { super.pause(); if (!this.app.peutReplacer()) return; const q = $('[data-a=quit]', this.el), b = '<button class="btn" data-a="replacer">Se replacer</button>'; if (q) q.insertAdjacentHTML('beforebegin', b); else [...this.el.querySelectorAll('.hub .acts')].pop()?.insertAdjacentHTML('beforeend', b.replace('btn', 'btn alt')); }

  // --- l'aide elle-même. L'écran d'avant est mis de côté tel quel, puis remis en place.
  aide(id = null) {
    const a = this.ad; if (this.screen !== 'aide') { const D = [...this.el.querySelectorAll('.scroll')].map((e) => [e, e.scrollTop]); a.av = { nom: this.screen, N: [...this.el.childNodes], D, f: document.activeElement, w: innerWidth }; this.el.replaceChildren(); a.q = ''; }
    a.id = id; const c = chapitre(id) || CHAPITRES[0];
    this.set('aide', `<div class="modal dim aide ${id ? 'lu' : ''}"><div class="plate adl"><div class="adt"><h2>Aide</h2><button class="btn alt ferme" data-a="aide-non">Fermer</button></div><input type="search" id="ad-q" placeholder="Chercher : stand, nitro, drapeau…" value="${esc(a.q)}" autocomplete="off" spellcheck="false" aria-label="Chercher dans l'aide"><div class="scroll" id="ad-l">${this.sommaire()}</div></div>
      <div class="plate adc"><div class="adt"><button class="btn alt liste" data-a="aide">Sommaire</button><h2>${c.t}</h2><button class="btn alt ferme" data-back data-f data-a="aide-non">Fermer</button></div><div class="scroll">${c.f ? `<dl class="faits">${c.f.map(([k, v]) => `<div><dt>${k}</dt><dd>${mettre(v, RENVOI)}</dd></div>`).join('')}</dl>` : ''}${mettre(c.h, RENVOI)}${this.suite(c)}</div></div></div>`); const s = $('.adc .scroll', this.el); if (s) s.scrollTop = 0; $('.adl .la', this.el)?.scrollIntoView({ block: 'nearest' });
  }
  sommaire() {
    const a = this.ad, b = (c, t = '') => `<button class="${c.id === (a.id || CHAPITRES[0].id) ? 'la' : ''}" data-a="aide" data-v="${c.id}">${c.t}${t ? `<small>${esc(t)}</small>` : ''}</button>`; if (a.q.trim().length > 1) { const L = chercher(a.q); return L.length ? L.slice(0, 20).map((r) => b(r.c, r.extrait)).join('') : '<p>Rien trouvé. Essaie un seul mot, le plus simple.</p>'; }
    return GROUPES.map(([g, n]) => `<h3>${n}</h3>${CHAPITRES.filter((c) => c.g === g).map((c) => b(c)).join('')}`).join('');
  }
  suite(c) { const i = CHAPITRES.indexOf(c), v = CHAPITRES[i + 1]; return v ? `<div class="acts"><button class="btn alt" data-a="aide" data-v="${v.id}">Suite : ${v.t}</button></div>` : ''; }
  fermerAide() { const v = this.ad.av; if (!v) { this.title(); return; } this.ad.av = null; this.screen = v.nom; this.el.replaceChildren(...v.N); for (const [e, y] of v.D) e.scrollTop = y; if (v.f?.isConnected) v.f.focus({ preventScroll: true }); if (v.w !== innerWidth) dispatchEvent(new Event('resize')); }
  clear() { this.ad.av = null; super.clear(); }
  input(t, done) { if (t.id === 'ad-q') { this.ad.q = t.value; $('#ad-l', this.el).innerHTML = this.sommaire(); return; } super.input(t, done); }
  async act(a, v, b) {
    const A = this.app; switch (a) {
      case 'aide': A.sound.ui('move'); this.aide(v || null); return; case 'aide-non': A.sound.ui(); this.fermerAide(); return;
      case 'replacer': A.sound.ui(); A.resume(); A.replacer(); return;
    } return super.act(a, v, b);
  }
}
