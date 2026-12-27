// Écrans de la filière : le premier volant, les contrats de l'hiver, la saison, les bilans et le parcours.
import { AmisUI } from './uiamis.js';
import { TITRE } from './uiparties.js';
import { mapSvg } from './ui.js';
import { esc, money, ordinal, fmtTime } from './util.js';
import { gapTxt } from './uimodes.js';
import { racerById } from './data/race.js';
import { placeById } from './data/places.js';
import { TYRES } from './endurance.js';
import { PNEUS } from './rallye.js';
import * as F from './filiere.js';

Object.assign(TITRE, { filiere: 'La filière' });
const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, pc = '\u00a0%', rond = (c) => `<i class="dot" style="background:${c}"></i>`, CIEL = { sec: 'temps sec', pluie: 'pluie', variable: 'ciel changeant', brume: 'brume', averses: 'averses' };
export const cleanFil = (o) => ({ qualif: !!o?.qualif });
const jauge = (t, v, sur = 5) => `<span class="jfil"><small>${t}</small><u><i style="width:${(100 * v) / sur}%"></i></u></span>`;

export class FiliereUI extends AmisUI {
  constructor(app) { super(app); this.x.filiere = cleanFil((app.opts.parties || {}).filiere); this.fi = { sel: 0, voie: null }; }
  relire() { super.relire(); if (this.s) this.x.filiere = cleanFil(this.x.filiere); }
  setup(m = this.m) { if (m !== 'filiere') return super.setup(m); this.m = m; const S = this.app.pro.filiere; if (!S) return this.debutF(); return S.etat === 'saison' ? this.saisonF(S) : this.offresF(S); }

  debutF() {
    this.app.previewPure('kart'); this.side('setup', TITRE.filiere, `<p>Une vie de pilote, sans une seule balle. Tu commences en karting, sur quatre pistes de campagne. Si tu t'y fais remarquer, trois mondes s'ouvrent.</p>
      <div class="voies">${F.APRES.map((v) => `<div><b>${F.VOIES[v].nom}</b><p>${esc(F.VOIES[v].t)}</p><small>${F.VOIES[v].niv.map((n) => n.court).join(', puis ')}</small></div>`).join('')}</div>
      <p>Chaque hiver, des écuries t'appellent, ou pas. Une bonne voiture vient avec un objectif sévère ; une mauvaise te laisse le temps d'apprendre. Tout tourne autour de ta cote, et elle se compare toujours à ce que valait ta voiture.</p><p class="petit">Rien de tout cela ne touche à la carrière, ni à ton argent.</p>`, '<button class="btn go" data-f data-a="fl-debut">Commencer au karting</button><button class="btn alt" data-a="title" data-back>Retour</button>');
  }
  teteF(S) { const b = F.bilan(S); return `<div class="cotef">${jauge(`Ta cote : ${S.cote}`, S.cote, 100)}<p>${F.mention(S.cote)}${b.saisons ? `, ${pl(b.saisons, 'saison')}, ${pl(b.v, 'victoire')}` : ''}<b>${money(S.argent)}</b></p></div>`; }

  // --- l'hiver : qui t'appelle
  offresF(S) {
    const O = S.offres, V = [...new Set(O.map((o) => o.voie))], c = S.cv[S.cv.length - 1]; if (!V.includes(this.fi.voie)) this.fi.voie = V.includes(c?.voie) ? c.voie : V[0]; if (O[this.fi.sel]?.voie !== this.fi.voie) this.fi.sel = O.findIndex((o) => o.voie === this.fi.voie); const o = O[this.fi.sel], N = F.nivDe(o.voie, o.niv), e = F.ecurieDe(o.voie, o.ec), an = S.cv.length ? S.an + 1 : 1; this.app.previewPure(N.car, e.col);
    const carte = (q, i) => { const n = F.nivDe(q.voie, q.niv), z = F.ecurieDe(q.voie, q.ec); return `<button class="offre" style="--c:${z.col}" data-a="fl-sel" data-v="${i}" aria-pressed="${i === this.fi.sel}"><b>${esc(z.nom)}</b><small>${esc(n.court)}${q.prix ? `, volant à acheter : ${money(q.prix)}` : ''}</small>${jauge('Voiture', F.etoiles(S, z, an))}<dl><dt>Par course</dt><dd>${money(q.sal)}</dd><dt>Il attend</dt><dd>${q.obj === 1 ? 'le titre' : `${ordinal(q.obj)} ou mieux`}</dd></dl></button>`; };
    this.side('setup', S.cv.length ? `L'hiver, année ${S.an}` : 'Ton premier volant', `${S.cv.length ? this.teteF(S) : '<p>Quelques équipes ont un baquet libre. Aucune ne te connaît, alors ne fais pas le difficile.</p>'}${S.legende ? '<p class="note">Champion du monde dans les trois disciplines. Personne n\'avait fait ça avant toi. Tu peux continuer, personne n\'osera te dire d\'arrêter.</p>' : ''}
      ${V.length > 1 ? `<div class="chips" role="group" aria-label="Discipline">${V.map((v) => `<button data-a="fl-voie" data-v="${v}" aria-pressed="${v === this.fi.voie}">${F.VOIES[v].court}</button>`).join('')}</div><p class="petit">${esc(F.VOIES[this.fi.voie].t)}${S.haut[this.fi.voie] === undefined && this.fi.voie !== 'kart' ? ' Tu y débuterais au premier échelon.' : ''}</p>` : ''}
      <div class="offres">${O.map((q, i) => (q.voie === this.fi.voie ? carte(q, i) : '')).join('')}</div><blockquote class="chef">${esc(e.mot)}<cite>${esc(e.chef)}, ${esc(e.nom)}</cite></blockquote><p class="petit">${esc(N.nom)}, ${esc(racerById(N.car).name)}. ${pl(N.lieux.length, N.spe ? 'spéciale' : 'course')} : ${N.lieux.map((l) => esc(placeById(l).name)).join(', ')}.</p>`,
      `<button class="btn go" data-f data-a="fl-signer" ${o.prix > S.argent ? 'disabled' : ''}>${o.prix > S.argent ? `Il manque ${money(o.prix - S.argent)}` : o.prix ? `Payer ${money(o.prix)} et signer` : 'Signer'}</button>${S.cv.length ? '<button class="btn" data-a="fl-cv">Parcours</button>' : ''}<button class="btn alt" data-a="title" data-back>Plus tard</button>`);
  }

  // --- la saison : où l'on en est, la semaine, la course
  tableF(S, C = F.classement(S), n = 12) { return `<table class="tlg fil">${C.slice(0, n).map((c) => { const e = F.ecurieDe(S.voie, c.ec); return `<tr class="${c.moi ? 'me' : ''}"><td>${c.pos}</td><td>${rond(e.col)}</td><td>${c.moi ? esc(this.app.me().name) : esc(c.name)}<small>${esc(e.nom)}</small></td><td>${c.pts}</td></tr>`; }).join('')}</table>`; }
  semaineF(S) {
    if (S.fait) return S.sem ? `<p class="petit">Cette semaine : ${F.SEMAINE[S.sem][0].toLowerCase()}. ${S.sem === 'simu' ? F.SEMAINE.simu[F.nivS(S).spe ? 2 : 1] : ''}</p>` : ''; const N = F.nivS(S), D = { simu: F.SEMAINE.simu[N.spe ? 2 : 1], inge: S.dev >= F.MAX_DEV ? 'Il n\'y a plus rien à gratter sur cette voiture.' : `${F.SEMAINE.inge[1]} Coûte ${money(F.coutInge(S))}.`, spon: `${F.SEMAINE.spon[1]} Environ ${money(F.gainSpon(S))}.`, press: F.SEMAINE.press[1] };
    return `<h3 class="sub">Ta semaine <small>une seule chose</small></h3><div class="exos sem">${Object.keys(F.SEMAINE).map((q) => `<button data-a="fl-sem" data-v="${q}" ${F.peutFaire(S, q) ? '' : 'disabled'}><b>${F.SEMAINE[q][0]}</b><small>${D[q]}</small></button>`).join('')}</div>`;
  }
  saisonF(S) {
    const N = F.nivS(S), e = F.ecurieDe(S.voie, S.ec), m = F.manche(S), p = placeById(m.track), C = F.classement(S), moi = C.find((c) => c.moi), q = F.equipier(S), [a, b] = F.duelEq(S); this.app.previewPure(N.car, e.col);
    this.side('setup', esc(e.nom), `<div class="contrat" style="--c:${e.col}"><b>${esc(N.nom)}</b><small>Année ${S.an}. Objectif : ${S.obj === 1 ? 'le titre' : `${ordinal(S.obj)} ou mieux`}${S.k ? `, tu es ${ordinal(moi.pos)}` : ''}. ${S.k ? `Contre ${esc(q.name)}, ton équipier : ${a} à ${b}.` : `Ton équipier : ${esc(q.name)}.`}</small></div>${this.teteF(S)}
      <ol class="etp rs ral filc">${N.lieux.map((l, k) => { const r = S.res[k], x = r && r.indexOf('me') + 1; return `<li class="${k < S.k ? 'ok' : k === S.k ? 'on' : ''}"><b>${esc(placeById(l).name)}</b>${r ? `<em>${ordinal(x)}</em>` : ''}</li>`; }).join('')}</ol>${this.semaineF(S)}
      <div class="where">${mapSvg(m.track)}<div><h3>${esc(p.name)}</h3><p>${N.spe ? 'Une spéciale, seul contre la montre' : pl(m.laps, 'tour')}, ${CIEL[m.ciel]}${N.stands ? ', avec arrêts aux stands' : ''}. ${esc(p.blurb || '')}</p></div></div>${N.spe ? '' : this.fieldRow('Place sur la grille', this.chips('qualif', [[false, 'Selon la voiture'], [true, 'Qualifications']], this.x.filiere.qualif), this.x.filiere.qualif ? 'deux tours seul en piste, le meilleur compte' : `tu partirais ${ordinal(F.grille(S).indexOf('me') + 1)}`)}${this.camRow(!!p.big)}
      ${S.k ? `<h3 class="sub">Championnat</h3>${this.tableF(S, C)}` : ''}`, `<button class="btn go" data-f data-a="fl-go">Au départ</button><button class="btn" data-a="fl-cv">Parcours</button><button class="btn alt" data-a="title" data-back>Plus tard</button>`);
  }

  // --- tout ce qui a été couru
  cvF() {
    const S = this.app.pro.filiere, b = F.bilan(S), T = F.APRES.map((v) => [v, S.titres[v] || 0]); this.side('setup', 'Mon parcours', `${this.teteF(S)}<div class="palm">${T.map(([v, n]) => `<div class="${n ? 'on' : ''}"><b>${n || '—'}</b><small>${F.VOIES[v].titre}</small></div>`).join('')}</div>
      <dl class="recs"><dt>Courses</dt><dd>${b.courses}</dd><dt>Victoires</dt><dd>${b.v}</dd><dt>Championnats gagnés</dt><dd>${b.champ}</dd></dl>${S.cv.length ? `<h3 class="sub">Saison par saison</h3><table class="tlg fil">${S.cv.slice().reverse().map((c) => { const e = F.ecurieDe(c.voie, c.ec); return `<tr class="${c.pos === 1 ? 'me' : ''}"><td>${c.an}</td><td>${rond(e.col)}</td><td>${esc(F.nivDe(c.voie, c.niv).court)}<small>${esc(e.nom)}${c.v ? `, ${pl(c.v, 'victoire')}` : ''}</small></td><td>${ordinal(c.pos)}</td></tr>`; }).join('')}</table>` : '<p>Pas encore une saison complète. Reviens dans quelques courses.</p>'}`,
      '<button class="btn go" data-f data-back data-a="fl-retour">Retour</button><button class="btn alt" data-a="fl-zero">Tout recommencer</button>');
  }

  // --- après la course
  finFiliere(o, r, out) {
    const S = this.app.pro.filiere, me = r.player, N = F.nivS(S), casq = (id, col) => (id === 'me' ? this.myHelm() : this.helmFor(id, col)), nom = (id) => (id === 'me' ? esc(this.app.me().name) : esc(S.E.find((e) => e.id === id)?.name || id)), col = (id) => F.ecurieDe(S.voie, id === 'me' ? S.ec : S.E.find((e) => e.id === id)?.ec)?.col || '#888', t = out.abandon ? 'Abandon' : out.pos === 1 ? 'Victoire !' : out.pos <= 3 ? `Podium, ${ordinal(out.pos)}` : ordinal(out.pos), w = r.order[0]; this.bf = out.saison || null;
    const L = o.spe ? out.C.map((e, i) => [e.id, i ? (e.t < 1e8 ? gapTxt(e.t - out.C[0].t) : 'Abandon') : fmtTime(e.t), e.note]) : r.order.map((c, i) => [c.did, c.gone || c.dead ? 'Abandon' : !c.finished ? '' : !i ? fmtTime(c.finishTime) : c.lap < w.lap ? `+${pl(w.lap - c.lap, 'tour')}` : gapTxt(c.finishTime - w.finishTime), r.endu ? pl(c.pits, 'arrêt') : '']);
    this.set('res', `<div class="res"><div class="head"><h2>${t}</h2><p>${esc(placeById(o.track).name)}, ${esc(N.court)}, course ${S.res.length} sur ${N.lieux.length}</p></div><div class="plate scroll"><table>${L.map(([id, v, note], i) => `<tr class="${id === 'me' ? 'me' : ''}"><td>${i + 1}</td><td>${casq(id, col(id))}</td><td>${nom(id)}${note ? `<small>${esc(note)}</small>` : ''}</td><td>${v}<small>${pl(F.PTS[i] || 0, 'pt')}</small></td></tr>`).join('')}</table></div>
      <div class="plate scroll"><blockquote class="chef">${esc(out.mot)}<cite>${esc(F.ecurieDe(S.voie, S.ec).chef)}</cite></blockquote><dl><dt>Ta cote</dt><dd class="${out.d > 0 ? 'good' : out.d < 0 ? 'ko' : ''}">${S.cote - (out.saison?.cote || 0)} (${out.d < 0 ? '−' : '+'}${Math.abs(out.d)})</dd><dt>La voiture valait</dt><dd>${ordinal(Math.round(out.att))}</dd><dt>Devant ton équipier</dt><dd>${out.devant ? 'oui' : 'non'}</dd><dt>Salaire et prime</dt><dd>${money(out.sal + out.prime)}</dd>${me.laps?.length ? `<dt>Meilleur tour</dt><dd>${fmtTime(Math.min(...me.laps))}</dd>` : ''}</dl><div class="acts" style="margin:10px 0 4px"><button class="btn go" data-f data-a="${out.saison ? 'fl-bilan' : 'fl-suite'}">${out.saison ? 'Le bilan de la saison' : 'La semaine suivante'}</button><button class="btn alt" data-a="title" data-back>Menu</button></div><h3 class="sub">Championnat</h3>${this.tableF(S)}</div></div>`);
  }
  bilanF(b) {
    const S = this.app.pro.filiere, e = F.ecurieDe(b.voie, b.ec), N = F.nivDe(b.voie, b.niv), t = b.titre ? F.VOIES[b.voie].titre : b.champion ? 'Champion !' : `${ordinal(b.pos)} du championnat`;
    this.set('res', `<div class="res"><div class="head"><h2 ${t.length > 22 ? 'class="lg"' : ''}>${t}</h2><p>${esc(N.nom)}, année ${b.an}</p></div><div class="plate scroll">${this.tableF(S, b.C)}</div><div class="plate scroll">${b.legende ? '<p class="note">Monoplace, endurance, rallye : les trois couronnes. Ton nom sera donné à un rond-point.</p>' : b.titre ? '<p class="note">Il n\'y a rien au-dessus. Sauf, peut-être, recommencer ailleurs.</p>' : ''}
      <ul class="crit"><li class="${b.ok ? 'ok' : 'ko'}"><span>Objectif de ${esc(e.nom)} : ${S.obj === 1 ? 'le titre' : `${ordinal(S.obj)} ou mieux`}</span><em>${b.ok ? 'Tenu' : 'Manqué'}</em></li></ul><dl><dt>Points</dt><dd>${b.pts}</dd><dt>Victoires</dt><dd>${b.v}</dd>${b.bonus ? `<dt>Prime d'objectif</dt><dd>${money(b.bonus)}</dd>` : ''}<dt>Ta cote</dt><dd class="${b.cote >= 0 ? 'good' : 'ko'}">${S.cote} (${b.cote < 0 ? '−' : '+'}${Math.abs(b.cote)})</dd></dl><blockquote class="chef">${b.ok ? 'On garde ton casque au chaud, si tu reviens.' : 'On va te laisser prendre l\'air. Longtemps.'}<cite>${esc(e.chef)}</cite></blockquote><div class="acts" style="margin-top:12px"><button class="btn go" data-f data-a="fl-suite">Qui m'appelle ?</button><button class="btn alt" data-a="title" data-back>Menu</button></div></div></div>`);
  }

  loading(o) {
    super.loading(o); if (o.kind !== 'filiere') return; const S = this.app.pro.filiere, N = F.nivS(S), P = this.el.querySelectorAll('.load p'); if (P[0]) P[0].textContent = `${N.nom}, course ${S.k + 1} sur ${N.lieux.length}`; if (P[1]) P[1].textContent = o.spe ? `${CIEL[o.weather][0].toUpperCase()}${CIEL[o.weather].slice(1)}. Pneus ${PNEUS[o.pneus][0].toLowerCase()}. ${placeById(o.track).blurb || ''}` : N.stands ? `Pneus ${TYRES.medium.name.toLowerCase()}, plein complet. Prévois un arrêt : bouton « Stand », ou touche B.` : placeById(o.track).blurb || '';
  }
  pause() { super.pause(); if (this.app.offer?.kind !== 'filiere') return; this.el.querySelector('[data-a="redo"]')?.remove(); const q = this.el.querySelector('[data-a="quit"]'); if (q) q.textContent = this.app.offer.spe ? 'Abandonner la spéciale' : 'Abandonner la course'; this.el.querySelector('.pz h2')?.insertAdjacentHTML('afterend', '<p class="rap">Une course de la saison ne se recommence pas. Abandonner donne la dernière place.</p>'); }

  act(a, v, b) {
    const A = this.app, S = A.pro.filiere, snd = (k = 'click') => A.sound.ui(k); switch (a) {
      case 'm-filiere': snd(); this.carBack = null; if (A.mode === 'garage') this.setup('filiere'); else A.toModes('filiere'); return;
      case 'fl-debut': snd('buy'); A.nouvelleFiliere(); this.fi = { sel: 0, voie: null }; return this.setup('filiere'); case 'fl-voie': snd('move'); this.fi = { sel: -1, voie: v }; return this.setup('filiere'); case 'fl-sel': snd('move'); this.fi.sel = +v; return this.setup('filiere');
      case 'fl-signer': if (!F.signer(S, this.fi.sel)) return snd('no'); snd('buy'); A.savePro(); return this.setup('filiere'); case 'fl-sem': { const r = F.faire(S, v); if (!r) return snd('no'); snd(v === 'inge' ? 'wrench' : 'buy'); A.savePro(); return this.setup('filiere'); }
      case 'fl-go': snd(); return A.courirFiliere(); case 'fl-cv': snd(); return this.cvF(); case 'fl-retour': snd(); return this.setup('filiere'); case 'fl-zero': if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Vraiment tout effacer ?'; return snd(); } A.pro.filiere = null; A.pro.gone.filiere = Date.now(); A.savePro(); snd(); return this.setup('filiere');
      case 'fl-bilan': snd(); if (this.bf) return this.bilanF(this.bf); return A.toModes('filiere'); case 'fl-suite': snd(); this.fi = { sel: 0, voie: null }; return A.toModes('filiere');
    } return super.act(a, v, b);
  }
}
