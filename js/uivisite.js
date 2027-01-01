// Écrans de la visite guidée : le programme, la pièce à choisir, les bilans et le tour des modes.
import { GendarmeUI } from './uigendarme.js';
import { TITRE } from './uiparties.js';
import { esc, money, ordinal, fmtTime } from './util.js';
import { FAMILLES } from './data/accueil.js';
import * as V from './visite.js';

Object.assign(TITRE, { visite: 'Visite guidée' });
const RAYON = { arcade: 'Des karts à objets, des monstres, la police aux trousses. On y va pour s\'amuser dix minutes.', simu: 'Vrais circuits, vrais freins, arrêts aux stands. Ici, une demi-seconde se mérite.', vrai: 'L\'île de Man, les grands cols, les circuits disparus : des lieux et des chronos qui existent pour de bon.', sports: 'Du foot, du bowling, du billard. Le ballon pèse une tonne, et tu es dedans.', multi: 'Sur un seul écran, chacun son téléphone, ou chacun son tour.', aventure: 'Un pays entier à parcourir, des missions, un permis, une carrière de gendarme.', inventer: 'Tes circuits, tes règles, ou le hasard aux commandes.' };
const barre = (t, a, b) => `<span class="jfil duo2"><small>${t}</small><u><i style="width:${Math.round(b * 100)}%"></i><em style="width:${Math.round(a * 100)}%"></em></u></span>`;

export class VisiteUI extends GendarmeUI {
  constructor(app) { super(app); this.vk = null; }
  get partV() { return Math.min(this.vk ?? this.app.visite.k, V.PARTIES_V.length - 1); }
  setup(m = this.m) { if (m !== 'visite') return super.setup(m); this.m = m; const v = this.app.visite, k = this.partV, id = V.PARTIES_V[k][0]; this.app.previewPure('mistral'); return id === 'piece' && v.k >= 2 ? this.pieceV(v) : this.programmeV(v, k); }
  programmeV(v, k) {
    const [, nom] = V.PARTIES_V[k], n = v.k; this.side('setup', TITRE.visite, `<p>${n ? 'Tu peux reprendre où tu t\'étais arrêté, ou refaire une étape.' : 'Dix minutes pour savoir tout faire. On commence sur une piste vide, et on finit devant tous les modes.'}</p>
      <ol class="progv">${V.PARTIES_V.map(([id, t, d], i) => `<li><button data-a="vi-k" data-v="${i}" aria-pressed="${i === k}" ${i > n ? 'disabled' : ''} class="${i < n ? 'ok' : ''}"><i>${i < n ? '✓' : i + 1}</i><b>${t}</b><small>${id === 'course' && v.p1 ? `Tu as fini ${ordinal(v.p1)}.` : id === 'revanche' && v.p2 ? `Tu as fini ${ordinal(v.p2)}.` : id === 'piece' && v.piece ? `${V.PIECES[v.piece][0]}.` : d}</small></button></li>`).join('')}</ol>${n >= V.PARTIES_V.length ? '' : '<p class="petit">La voiture est prêtée : tu peux la cogner.</p>'}`,
      `<button class="btn go" data-f data-a="vi-go">${n || k ? nom : 'Commencer'}</button><button class="btn alt" data-a="title" data-back>${n >= V.PARTIES_V.length ? 'Retour' : 'Plus tard'}</button>`);
  }
  pieceV(v) {
    const a = V.statsV(null), M = Object.fromEntries(['vmax', 'grip', 'hp'].map((k) => [k, Math.max(...Object.keys(V.PIECES).map((q) => V.statsV(q)[k])) * 1.12])), c = v.piece || 'engine', b = V.statsV(c), q = (k) => Math.min(1, a[k] / M[k]), r = (k) => Math.min(1, b[k] / M[k]);
    this.side('setup', 'Une pièce, une seule', `<p>${v.p1 === 1 ? 'Tu as gagné, bravo. Ils demandent une revanche, et ils viennent à cinq.' : `${ordinal(v.p1 || 4)}, pour une première, c'est honnête. Choisis de quoi faire mieux.`}</p><div class="exos sem ga">${Object.entries(V.PIECES).map(([k, [t, d]]) => `<button data-a="vi-piece" data-v="${k}" aria-pressed="${k === c}"><b>${t}</b><small>${d}</small></button>`).join('')}</div>
      <div class="plusv">${barre('Vitesse', q('vmax'), r('vmax'))}${barre('Tenue de route', q('grip'), r('grip'))}${barre('Solidité', q('hp'), r('hp'))}</div><p class="petit">En rouge, ce que la pièce ajoute. Dans la carrière et dans Mon garage, c'est pareil : on court, on gagne, on achète, et la voiture change sous tes yeux.</p>`, '<button class="btn go" data-f data-a="vi-monter">Monter la pièce, et la revanche</button><button class="btn alt" data-a="vi-prog" data-back>Retour</button>');
  }
  finVisite(o, r) {
    const m = o.vi.m, p = r.player, i = V.PARTIES_V.findIndex((q) => q[0] === m), nx = V.PARTIES_V[i + 1]; this.vk = i + 1;
    const t = m === 'ecole' ? 'Tu sais conduire' : p.pos === 1 ? (m === 'course' ? 'Première victoire !' : 'Belle victoire !') : p.dead ? 'En morceaux' : `${ordinal(p.pos)} sur ${r.racers.length}`;
    const D = m === 'ecole' ? ['Le frein sert plus que l\'accélérateur. Tous les pilotes le disent, aucun ne le fait.', 'La nitro se garde pour les lignes droites. Dans un virage, elle t\'emmène voir le décor.', 'Une mine se pose quand quelqu\'un est juste derrière. Pas avant.', 'Perdu, coincé, à l\'envers ? Bouton pause, puis « Se replacer ».'] : m === 'course' ? ['Tu gagnes surtout dans les virages : freine avant, accélère en sortant.', 'Les caisses rouges réparent, les bleues rechargent la nitro.', 'Celui de devant est dans ta ligne de mire. Celui de derrière aussi pense à toi.'] : ['La pièce a fait une partie du travail. Toi, le reste.', 'C\'est tout le principe de la carrière : des courses, des billets, une voiture de plus en plus méchante.'];
    this.set('res', `<div class="res"><div class="head"><h2>${t}</h2><p>Visite guidée, étape ${i + 1} sur ${V.PARTIES_V.length}</p></div><div class="plate scroll">${m === 'ecole' ? `<h3 class="sub">À retenir</h3><ul class="notes2">${D.map((q) => `<li>${q}</li>`).join('')}</ul>` : `<table>${r.order.map((c, k) => `<tr class="${c.isPlayer ? 'me' : ''}"><td>${k + 1}</td><td>${c.isPlayer ? this.myHelm() : this.helmFor(c.did, c.color)}</td><td>${esc(c.name)}</td><td>${c.finished ? fmtTime(c.finishTime) : c.dead ? 'Épave' : ''}</td></tr>`).join('')}</table>`}</div>
      <div class="plate scroll"><div class="acts suitev"><button class="btn go" data-f data-a="vi-suite">${nx[1]}</button><button class="btn" data-a="vi-refaire">Refaire</button><button class="btn alt" data-a="title" data-back>Menu</button></div>${m === 'ecole' ? `<p>Les réglages de conduite sont dans Options : gaz automatiques, tir automatique, conduite d'un seul pouce, taille et place des boutons.</p>` : `<ul class="notes2">${D.map((q) => `<li>${q}</li>`).join('')}</ul>`}</div></div>`);
  }
  tourV() {
    const g = this.app.finirVisite(), c = this.app.career; this.set('vtour', `<div class="famv vtour"><div class="whead"><div><h2>Sept familles de modes</h2><p>${g ? `Visite terminée : ${money(g)} pour Mon garage.` : 'Touche une famille pour voir ses modes.'}</p></div><div class="acts"><button class="btn" data-a="title" data-back>Accueil</button></div></div><div class="scroll"><div class="six">${FAMILLES.map((f) => `<button class="tile v fa v-f-${f.id}" data-a="famille" data-v="${f.id}"><b>${f.nom}</b><span>${RAYON[f.id]}</span><i>${f.modes.length}</i></button>`).join('')}</div>
      <h3>Par où commencer ?</h3><div class="par4"><button class="mag" data-f data-a="${c ? 'hub' : 'new'}"><b>La carrière</b><small>${c ? 'La tienne t\'attend.' : 'Une voiture, des billets, vingt pilotes à dépasser.'}</small></button><button class="mag" data-a="m-karts"><b>Les karts</b><small>Trois minutes, et tu ris.</small></button><button class="mag" data-a="m-gp"><b>Un Grand Prix</b><small>Un vrai circuit, sans armes.</small></button><button class="mag" data-a="m-multi"><b>À deux, tout de suite</b><small>Sur ce même écran.</small></button></div>
      <ul class="notes2"><li>Le bouton « ? », en haut de chaque écran, explique ce que tu regardes.</li><li>Options : la difficulté, les gaz et le tir automatiques, la taille des textes, les vibrations.</li><li>Cette visite reste disponible dans la famille Aventure et dans Commandes.</li></ul></div></div>`);
  }
  help() { super.help(); if (this.back === 'pause') return; this.el.querySelector('.modal .acts')?.insertAdjacentHTML('afterbegin', '<button class="btn" data-a="visite">Visite guidée</button>'); }
  loading(o) { super.loading(o); if (o.kind !== 'visite') return; const P = this.el.querySelectorAll('.load p'), q = V.PARTIES_V.find((k) => k[0] === o.vi.m); if (P[0]) P[0].textContent = q[1]; if (P[1]) P[1].textContent = q[2]; }
  pause() { super.pause(); if (this.app.offer?.kind !== 'visite') return; const q = this.el.querySelector('[data-a="quit"]'); if (q) q.textContent = 'Quitter la visite'; }

  act(a, v, b) {
    const A = this.app, snd = (k = 'click') => A.sound.ui(k), ouvrir = () => { if (A.mode === 'garage') this.setup('visite'); else A.toModes('visite'); };
    switch (a) {
      case 'visite': snd(); this.vk = null; this.carBack = null; ouvrir(); return; case 'vi-k': snd('move'); this.vk = +v; return this.programmeV(A.visite, +v); case 'vi-prog': snd(); return this.programmeV(A.visite, this.partV);
      case 'vi-go': { snd(); const id = V.PARTIES_V[this.partV][0]; if (id === 'piece') return this.pieceV(A.visite); if (id === 'tour') return this.tourV(); return A.visiter(id); } case 'vi-refaire': snd(); return A.visiter(A.offer.vi.m);
      case 'vi-suite': { snd(); const id = V.PARTIES_V[this.partV][0]; if (id === 'tour') return this.tourV(); if (id === 'piece') return ouvrir(); return A.visiter(id); }
      case 'vi-piece': snd('wrench'); A.visite.piece = v; A.savePro(); return this.pieceV(A.visite); case 'vi-monter': snd('buy'); A.visite.piece ||= 'engine'; A.avancerVisite(3); return A.visiter('revanche');
    } return super.act(a, v, b);
  }
}
