// Écrans des parties entre amis : décathlon, « Cap ou pas cap », « Contre nous-mêmes », et la ligue.
import { FeteUI } from './uifete.js';
import { TITRE } from './uiparties.js';
import { esc, ordinal, fmtTime } from './util.js';
import { racerById } from './data/race.js';
import { placeById } from './data/places.js';
import { EPREUVES, epreuveById, FORMATS_D, CORSER, MOTS } from './data/defis.js';
import { lire, engin, possible } from './epreuves.js';
import * as A from './amis.js';
import * as M from './modes.js';
import { SENS } from './doubles.js';
import { mapSvg } from './ui.js';

Object.assign(TITRE, { deca: 'Décathlon', cap: 'Cap ou pas cap', nous: 'Contre nous-mêmes' });
const de = (n) => (/^[aeiouyhàâäéèêëîïôöùûü]/i.test(n) ? `d'${n}` : `de ${n}`), N = ' ', pl = (n, m) => `${n} ${m}${Math.abs(n) > 1 ? 's' : ''}`, rond = (c) => `<i class="dot" style="background:${c}"></i>`, seul = (j) => `À toi, <span style="color:${j.col};-webkit-text-stroke:1.5px #17181a;paint-order:stroke">${esc(j.nom)}</span>`, un = (v, L, d) => (L.includes(v) ? v : d), jm = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
export const AMIS = ['deca', 'cap', 'nous'];
const DEF = { deca: { joueurs: 1, fmt: 'dix', bots: 5, lvl: 1, auto: false }, cap: { joueurs: 2, mot: 'CASSE', auto: false }, nous: { joueurs: 2, place: 'port', car: 'mistral', sens: 'deux', manches: 2, boost: true } };
export function cleanAmis(k, o) {
  const d = DEF[k], v = { ...d, ...(o && typeof o === 'object' ? o : {}) }, n = (a) => un(+v.joueurs, [1, 2, 3, 4, 5, 6, 7, 8].filter((q) => q >= a), d.joueurs); if (k === 'deca') return { joueurs: n(1), fmt: FORMATS_D[v.fmt] ? v.fmt : 'dix', bots: un(+v.bots, [0, 3, 5, 7], 5), lvl: un(+v.lvl, [0, 1, 2], 1), auto: !!v.auto };
  if (k === 'cap') return { joueurs: n(2), mot: MOTS[v.mot] ? v.mot : 'CASSE', auto: !!v.auto }; const p = placeById(v.place); return { joueurs: n(2), place: p && !p.arena && !p.montagne && p.cat !== 'cote' ? v.place : 'port', car: racerById(v.car) ? v.car : 'mistral', sens: SENS[v.sens] ? v.sens : 'deux', manches: un(+v.manches, [1, 2, 3, 4], 2), boost: v.boost !== false };
}

export class AmisUI extends FeteUI {
  constructor(app) { super(app); const o = app.opts.parties || {}; for (const k of AMIS) this.x[k] = cleanAmis(k, o[k]); this.li = { t: 'class', jeu: null, j: null }; }
  relire() { super.relire(); if (this.s) for (const k of AMIS) this.x[k] = cleanAmis(k, this.x[k]); }
  cats() { return this.m === 'nous' ? ['ferraille', 'f1', 'legende', 'rallye', 'raid', 'mini', 'kart', 'perso'] : super.cats(); }
  setup(m = this.m) { if (!AMIS.includes(m)) return super.setup(m); this.m = m; if (this.app.pro[m]) return this.passe(m); this['prep_' + m](this.cur); }
  // --- les joueurs, avec les noms de la ligue sous la main
  tables(n) { const p = this.app.pro, m = this.app.me(); return n === 1 ? [{ nom: m.name, col: m.color }] : Array.from({ length: n }, (_, i) => { const nom = (p.names[i] ?? '').trim() || `Joueur ${i + 1}`; return { nom, col: M.PLAYER_TINTS[i] }; }); }
  joueursA(s, L) { return `${this.fieldRow('Joueurs', this.chips('joueurs', L.map((n) => [n, n === 1 ? 'Seul' : n]), s.joueurs), s.joueurs > 1 ? 'chacun son tour, on se passe le téléphone' : '')}${s.joueurs > 1 ? this.names(s.joueurs) : ''}`; }
  boite(s) { return this.fieldRow('Vitesses, à l\'accélération', this.chips('auto', [[false, 'À la main'], [true, 'Automatique']], s.auto)); }
  side(...a) { super.side(...a); this.poserProfils(); }
  // un nom de la ligue se pose d'un doigt, là où il reste un « Joueur 3 »
  poserProfils() { const L = this.app.pro.ligue?.J || [], C = this.el.querySelector('.names, .jm'); if (!L.length || !C || !C.querySelector('[data-name]')) return; const pris = [...C.querySelectorAll('[data-name]')].map((e) => e.value.trim().toLowerCase()); C.insertAdjacentHTML('afterend', `<div class="chips qui" role="group" aria-label="Joueurs de la ligue">${L.map((j) => `<button data-a="li-qui" data-v="${j.id}" aria-pressed="${pris.includes(j.nom.toLowerCase())}">${rond(j.col)}${esc(j.nom)}</button>`).join('')}</div>`); }
  placerNom(id) { const p = this.app.pro, j = p.ligue.J.find((q) => q.id === id), n = this.el.querySelectorAll('[data-name]').length, K = p.names; if (!j || !n) return; for (let i = K.length; i < n; i++) K[i] = `Joueur ${i + 1}`; const a = K.findIndex((q, i) => i < n && q.trim().toLowerCase() === j.nom.toLowerCase()); if (a >= 0) K[a] = `Joueur ${a + 1}`; else { let i = K.findIndex((q, k) => k < n && !A.profil(p.ligue, q)); if (i < 0) i = n - 1; K[i] = j.nom; } this.app.savePro(); this.setup(); }

  // --- préparer
  prep_deca(s) {
    const p = this.app.pro, F = FORMATS_D[s.fmt], R = p.decas, r = R.tot[s.fmt], L = F[2] || EPREUVES.map((e) => e.id); this.app.previewPure('berlinette');
    this.side('setup', 'Décathlon', `<p>${s.fmt === 'hasard' ? 'Sept épreuves tirées au sort' : s.fmt === 'cinq' ? 'Cinq épreuves' : 'Dix épreuves'} à la suite, et un seul classement. Le matériel est fourni : tout le monde a le même. Mille points, c'est une très belle performance ; on peut faire mieux.</p>${this.fieldRow('Format', this.chips('fmt', Object.entries(FORMATS_D).map(([k, q]) => [k, `${q[0]}, ${q[1]}`]), s.fmt))}${this.joueursA(s, [1, 2, 3, 4, 5, 6, 7, 8])}${this.fieldRow('Robots', this.chips('bots', [0, 3, 5, 7].map((n) => [n, n || 'Aucun']), s.bots))}${s.bots ? this.fieldRow('Leur niveau', this.chips('lvl', A.NIV_D.map((n, i) => [i, n]), s.lvl)) : ''}${this.boite(s)}
      <h3 class="sub">${s.fmt === 'hasard' ? 'Ce qui peut tomber' : 'Le programme'} <small>et les records de la maison</small></h3><ol class="etp deca">${L.map((id) => { const e = epreuveById(id), q = R.ep[id]; return `<li><b>${esc(e.nom)}</b><small>${q ? `${lire(id, q.v)}, ${esc(q.nom)}` : 'Pas encore de record'}</small></li>`; }).join('')}</ol>${r ? `<dl class="recs"><dt>Meilleur total, ${esc(r.nom)}</dt><dd>${r.p.toLocaleString('fr-FR')} points</dd></dl>` : ''}`, this.acts('Que les jeux commencent'));
  }
  prep_cap(s) {
    this.app.previewPure('orage'); this.side('setup', 'Cap ou pas cap', `<p>L'un choisit un défi, et le réussit devant tout le monde. Les autres doivent faire au moins aussi bien. Celui qui rate prend une lettre ; celui qui a tout le mot va se rasseoir. Le dernier debout a gagné.</p>${this.joueursA(s, [2, 3, 4, 5, 6, 7, 8])}${this.fieldRow('Le mot', this.chips('mot', Object.entries(MOTS), s.mot), `${s.mot.length} défis ratés, et c'est fini`)}${this.boite(s)}<p class="petit">Le meneur change à chaque tour. S'il rate son propre défi, personne ne prend rien.</p>`, this.acts('On commence'));
  }
  prep_nous(s) {
    this.app.previewPure(s.car); this.side('setup', 'Contre nous-mêmes', `<p>Chacun boucle un tour, puis passe le volant. Mais ton tour reste en piste : une vraie voiture, à ta couleur, qui refait ton chemin au ralenti et qui gêne tous les suivants. La toucher coûte ${A.TOUCHE} secondes, et en rend une à son auteur.</p>${this.placeBtn(s.place)}${this.carBtn(s.car)}${this.joueursA(s, [2, 3, 4, 5, 6, 7, 8])}${this.fieldRow('Tours chacun', this.chips('manches', [1, 2, 3, 4].map((n) => [n, n]), s.manches))}${this.fieldRow('Les doubles', this.chips('sens', Object.entries(SENS).map(([k, [n]]) => [k, n]), s.sens))}${this.boostRow(s, 'Nitro')}${this.camRow(!!placeById(s.place).big)}<p class="petit">Astuce de tricheur : une trajectoire tordue gêne plus longtemps que la bonne.</p>`, this.acts('Au premier'));
  }
  launchMode() {
    if (!AMIS.includes(this.m)) return super.launchMode(); const m = this.m, s = this.cur, a = this.app, J = this.tables(s.joueurs), seed = ((Math.random() * 1e9) | 0) || 1; a.sound.ui('click');
    a.pro[m] = m === 'deca' ? A.newDeca({ ...s, J, seed }) : m === 'cap' ? A.newCap({ ...s, J, seed }) : A.newNous({ ...s, J, seed }); a.savePro(); this.passe(m);
  }

  // --- à qui le tour
  passe(m) { this.m = m; const o = this.app.pro[m]; if (!o) return this.setup(m); if (m === 'cap') return this.tourCap(o); this['tour_' + m](o); }
  actsP(go, dire, extra = '') { return `<button class="btn go" data-f data-a="pa-go">${go}</button>${extra}<button class="btn alt" data-a="title" data-back>${dire || 'Plus tard'}</button><button class="btn alt" data-a="pa-stop">Arrêter là</button>`; }
  rangs(L, f, n = 9) { const mixte = L.some((e) => e.bot); return `<table class="tlg">${L.slice(0, n).map((e) => `<tr class="${mixte ? (e.bot ? '' : 'me') : e.pos === 1 && L.length > 1 ? 'me' : ''}"><td>${e.pos}</td><td>${rond(e.col)}</td><td>${esc(e.nom)}</td><td>${f(e)}</td></tr>`).join('')}</table>`; }
  tour_deca(d) {
    const q = A.quiD(d), j = d.J[q], id = d.L[d.k], e = epreuveById(id), T = A.tableau(d, d.k).filter((x) => x.v !== undefined), solo = d.J.length === 1, car = engin(id), rec = this.app.pro.decas.ep[id]; if (car) this.app.previewPure(car, solo ? null : j.col); else this.app.previewPure('sept');
    const B = T.filter((x) => x.i !== q || !x.bot && x.i !== undefined && x.i !== q); this.side('passe', solo ? `Épreuve ${d.k + 1} sur ${d.L.length}` : seul(j), `<div class="defi"><h3>${esc(e.nom)}</h3><p>${esc(e.quoi)}</p><small>${car ? esc(racerById(car).name) : 'Voiture sur rail'}${solo ? '' : `, épreuve ${d.k + 1} sur ${d.L.length}`}. Mille points : ${lire(id, e.or)}${rec ? `. Record : ${lire(id, rec.v)}, ${esc(rec.nom)}` : ''}</small></div>
      ${B.length ? `<h3 class="sub">Déjà passés</h3>${this.rangs(B.map((x, i) => ({ ...x, pos: i + 1 })), (x) => `${lire(id, x.v)}<small> ${x.p}</small>`)}` : ''}${d.k ? `<h3 class="sub">Classement après ${pl(d.k, 'épreuve')}</h3>${this.rangs(A.general(d), (x) => `${x.p.toLocaleString('fr-FR')} pts`)}` : ''}`, this.actsP('Je suis prêt'));
  }
  lettres(c, i) { const j = c.J[i]; return `<span class="mot5" aria-label="${j.l} lettre${j.l > 1 ? 's' : ''} sur ${c.mot.length}">${[...c.mot].map((l, k) => `<i class="${k < j.l ? 'on' : ''}">${k < j.l ? l : ''}</i>`).join('')}</span>`; }
  tableC(c) { return `<table class="tlg capt">${c.J.map((j, i) => `<tr class="${j.l >= c.mot.length ? 'dead' : i === c.m && c.barre === null ? 'me' : ''}"><td>${rond(j.col)}</td><td>${esc(j.nom)}</td><td>${this.lettres(c, i)}</td></tr>`).join('')}</table>`; }
  tourCap(c) {
    const i = A.quiC(c), j = c.J[i], d = c.defi; if (!d) {
      const L = this.libre, car = engin(L?.id || c.P[0].id, L?.corse); this.app.previewPure(car || 'sept', j.col); this.side('passe', seul(j), `<p>À toi de proposer. Prends un défi que tu sais faire, et que les autres rateront.</p><div class="exos capx">${c.P.map((q, k) => `<button data-a="cap-prop" data-v="${k}"><b>${esc(epreuveById(q.id).nom)}</b><small>${q.corse === 'rien' ? esc(epreuveById(q.id).quoi) : `${CORSER[q.corse][0]} : ${CORSER[q.corse][1]}`}</small></button>`).join('')}</div>
        <h3 class="sub">Ou compose le tien</h3><div class="chips" role="group">${EPREUVES.map((e) => `<button data-a="cap-lib" data-v="${e.id}" aria-pressed="${L?.id === e.id}">${esc(e.nom)}</button>`).join('')}</div>${L ? `<div class="chips" role="group" style="margin-top:8px">${Object.entries(CORSER).filter(([k]) => possible(L.id, k)).map(([k, q]) => `<button data-a="cap-cor" data-v="${k}" aria-pressed="${L.corse === k}">${q[0]}</button>`).join('')}</div><p class="petit">${esc(epreuveById(L.id).quoi)} ${CORSER[L.corse][0]} : ${CORSER[L.corse][1]}${L.corse === 'engin' ? `, ${esc(racerById(engin(L.id, 'engin')).name)}` : ''}.</p>` : ''}<h3 class="sub">Les lettres</h3>${this.tableC(c)}`, L ? this.actsP('Proposer celui-là').replace('pa-go', 'cap-ok') : `<button class="btn alt" data-a="title" data-back>Plus tard</button><button class="btn alt" data-a="pa-stop">Arrêter là</button>`); return;
    }
    const e = epreuveById(d.id), car = engin(d.id, d.corse), men = c.barre === null; this.app.previewPure(car || 'sept', j.col);
    this.side('passe', seul(j), `<div class="defi"><h3>${esc(e.nom)}${d.corse === 'rien' ? '' : `, ${CORSER[d.corse][0].toLowerCase()}`}</h3><p>${esc(e.quoi)}${d.corse === 'rien' ? '' : ` ${CORSER[d.corse][0]} : ${CORSER[d.corse][1]}.`}</p>${men ? '<small>C\'est ton défi : réussis-le d\'abord. Ce que tu fais sera la barre.</small>' : `<div class="barre"><small>${esc(c.J[c.m].nom)} a fait</small><b>${lire(d.id, c.barre)}</b><small>fais au moins aussi bien</small></div>`}</div>${c.F.length > 1 ? this.rangs(c.F.map((f, k) => ({ ...c.J[f.i], pos: k + 1, v: f.v, ok: f.ok })), (f) => `<span class="${f.ok ? 'good' : 'ko'}">${lire(d.id, f.v)}</span>`) : ''}<h3 class="sub">Les lettres</h3>${this.tableC(c)}`, this.actsP(men ? 'Je le fais' : 'Cap', '', men ? '' : '<button class="btn" data-a="cap-non">Pas cap</button>'));
  }
  enPiste(n) { const C = n.J.map((j, i) => [j, n.T.filter((t) => t.j === i).length]).filter((e) => e[1]); return C.length ? `<p class="pistes">${C.map(([j, k]) => `<span>${rond(j.col).repeat(k)} ${esc(j.nom)}</span>`).join('')}</p>` : '<p>Personne en piste pour l\'instant. Profite.</p>'; }
  tour_nous(n) {
    const j = n.J[A.quiN(n)], p = placeById(n.place), T = A.tableN(n).filter((e) => e.tours); this.app.previewPure(n.car, j.col);
    this.side('passe', seul(j), `<div class="where">${mapSvg(n.place)}<div><h3>${esc(p.name)}</h3><p>Tour ${n.k + 1} sur ${n.manches}, ${esc(racerById(n.car).name)}</p></div></div><h3 class="sub">${n.T.length ? `${pl(n.T.length, 'double')} t'attend${n.T.length > 1 ? 'ent' : ''}` : 'La voie est libre'}</h3>${this.enPiste(n)}${T.length ? `<h3 class="sub">Classement</h3>${this.tabNous(T)}` : ''}`, this.actsP('Je suis prêt'));
  }
  tabNous(T) { return this.rangs(T, (e) => `${fmtTime(e.t)}<small> ${e.c ? `${pl(e.c, 'contact')}` : 'propre'}${e.g ? `, −${pl(e.g, 'seconde')}` : ''}</small>`); }

  // --- après le passage
  finPasse(o, x) { this.finA = [o, x]; this['fin_' + o.passe.m](o, x); }
  bas(L) { return `<div class="acts" style="margin-top:12px">${L.map(([a, t, k]) => `<button class="btn ${k || ''}" ${k === 'go' ? 'data-f' : ''} data-a="${a}">${t}</button>`).join('')}</div>`; }
  ligueTxt() { const G = this.app.derLigue; this.app.derLigue = null; return G ? `<h3 class="sect">La ligue</h3><p>${G.G.map((e) => `${esc(e.nom)} <b>+${e.p}</b>`).join(', ')}</p>` : ''; }
  suiteP(m) { const o = this.app.pro[m], j = o && (m === 'deca' ? o.J[A.quiD(o)] : m === 'cap' ? o.J[A.quiC(o)] : o.J[A.quiN(o)]); return j; }
  fin_deca(o, x) {
    const d = this.app.pro.deca, j = d.J[x.q], T = A.tableau(d, x.k), solo = d.J.length === 1, moi = T.find((e) => !e.bot && e.i === x.q), e = epreuveById(x.id), G = A.general(d), nx = !x.fin && (x.manche ? `Épreuve suivante : ${epreuveById(d.L[d.k]).nom}` : `Au tour ${de(this.suiteP('deca').nom)}`);
    this.set('res', `<div class="res"><div class="head"><h2>${x.v === null ? 'Rien du tout' : lire(x.id, x.v)}</h2><p>${solo ? '' : `${esc(j.nom)}, `}${esc(e.nom)}${x.rec.ep ? ', record de la maison' : ''}</p></div><div class="plate scroll"><h3 class="sect">${esc(e.nom)}</h3>${this.rangs(T, (q) => `${lire(x.id, q.v)}<small> ${q.p} pts</small>`, 15)}</div>
      <div class="plate scroll"><dl><dt>Points</dt><dd>${x.p}</dd>${x.manche && T.length > 1 ? `<dt>Place dans l'épreuve</dt><dd>${ordinal(moi.pos)}</dd>` : ''}${x.rec.ep?.nom ? `<dt>Ancien record, ${esc(x.rec.ep.nom)}</dt><dd>${lire(x.id, x.rec.ep.v)}</dd>` : ''}</dl>${x.manche ? `<h3 class="sect">Après ${pl(d.k, 'épreuve')}</h3>${this.rangs(G, (q) => `${q.p.toLocaleString('fr-FR')} pts`, 15)}` : ''}${this.bas(x.fin ? [['deca-fin', 'Résultat final', 'go']] : [['pa-suite', esc(nx), 'go'], ['title', 'Plus tard', 'alt']])}</div></div>`);
  }
  decaFinal() {
    const d = this.app.pro.deca, x = this.finA[1], G = A.general(d), v = G[0], solo = d.J.length === 1, moi = G.find((e) => e.i === 0 && !e.bot), nom = FORMATS_D[d.fmt][0].toLowerCase(), t = solo ? (moi.pos === 1 && G.length > 1 ? 'Champion !' : G.length > 1 ? `${ordinal(moi.pos)} sur ${G.length}` : `${moi.p.toLocaleString('fr-FR')} points`) : `${esc(v.nom)} gagne !`;
    this.set('res', `<div class="res"><div class="head"><h2>${t}</h2><p>${d.fmt === 'hasard' ? 'Sept épreuves au hasard' : `${nom[0].toUpperCase()}${nom.slice(1)}`}, ${v.p.toLocaleString('fr-FR')} points pour ${solo && v.i === 0 && !v.bot ? 'toi' : esc(v.nom)}${x.rec.tot ? '. Record de la maison' : ''}</p></div><div class="plate scroll">${this.rangs(G, (q) => `${q.p.toLocaleString('fr-FR')} pts`, 15)}${this.ligueTxt()}</div>
      <div class="plate scroll"><h3 class="sect">Épreuve par épreuve</h3><table class="tlg epr">${d.L.map((id, k) => { const T = A.tableau(d, k), m = solo ? T.find((e) => e.i === 0 && !e.bot) : T[0]; return `<tr class="${solo && m.pos === 1 ? 'me' : ''}"><td>${rond(m.col)}</td><td>${esc(epreuveById(id).nom)}<small>${solo ? (T.length > 1 ? ordinal(m.pos) : '') : esc(m.nom)}</small></td><td>${lire(id, m.v)}<small> ${m.p}</small></td></tr>`; }).join('')}</table>${this.bas([['pa-revanche', 'La revanche', 'go'], ['pa-changer', 'Changer'], ['ligue', 'La ligue', 'alt'], ['pa-menu', 'Menu', 'alt']])}</div></div>`);
  }
  fin_cap(o, x) {
    const c = this.app.pro.cap, j = c.J[x.i], e = epreuveById(x.id), P = A.podiumC(c), t = x.suite === 'fin' ? `${esc(P[0].nom)} gagne !` : x.meneur ? (x.ok ? 'La barre est posée' : 'Raté !') : x.ok ? 'Cap !' : x.sorti ? 'Le mot est complet' : `Une lettre : ${x.lettre}`;
    const dit = x.meneur ? (x.ok ? `Les autres doivent faire au moins ${lire(x.id, x.v)}.` : 'Personne ne prend de lettre, et la main passe.') : x.ok ? (x.v === null ? '' : 'Aussi bien, ou mieux. Tranquille.') : x.sorti ? `${j.nom} va se rasseoir.` : `La barre était à ${lire(x.id, x.bilan ? x.bilan.barre : c.barre)}.`, nx = x.suite !== 'fin' && this.suiteP('cap');
    this.set('res', `<div class="res"><div class="head"><h2>${t}</h2><p>${esc(j.nom)}, ${esc(e.nom)}${x.corse === 'rien' ? '' : ` (${CORSER[x.corse][0].toLowerCase()})`} : ${lire(x.id, x.v)}</p></div><div class="plate scroll"><h3 class="sect">Les lettres</h3>${this.tableC(c)}${x.suite === 'fin' ? this.ligueTxt() : ''}</div>
      <div class="plate scroll"><p class="grosp">${esc(dit)}</p>${x.bilan ? `<table class="tlg">${x.bilan.F.map((f) => `<tr><td>${rond(c.J[f.i].col)}</td><td>${esc(c.J[f.i].nom)}</td><td class="${f.ok ? 'good' : 'ko'}">${lire(x.id, f.v)}</td></tr>`).join('')}</table>` : ''}${this.bas(x.suite === 'fin' ? [['pa-revanche', 'La revanche', 'go'], ['pa-changer', 'Changer'], ['ligue', 'La ligue', 'alt'], ['pa-menu', 'Menu', 'alt']] : [['pa-suite', esc(x.suite ? `À ${nx.nom} de proposer` : `Au tour ${de(nx.nom)}`), 'go'], ['title', 'Plus tard', 'alt']])}</div></div>`);
  }
  fin_nous(o, x) {
    const n = this.app.pro.nous, T = A.tableN(n), j = n.J[x.q], nx = !x.fin && this.suiteP('nous'), t = x.fin ? `${esc(T[0].nom)} gagne !` : x.t === null ? 'Pas de tour' : fmtTime(x.t);
    this.set('res', `<div class="res"><div class="head"><h2>${t}</h2><p>${x.fin ? `${esc(placeById(n.place).name)}, ${pl(n.manches, 'tour')} chacun` : `${esc(j.nom)}, tour ${n.i ? n.k + 1 : n.k} sur ${n.manches}`}</p></div><div class="plate scroll">${this.tabNous(T)}${x.fin ? this.ligueTxt() : ''}</div>
      <div class="plate scroll"><dl>${x.fin && x.t !== null ? `<dt>Dernier tour, ${esc(j.nom)}</dt><dd>${fmtTime(x.t)}</dd>` : ''}<dt>Contacts</dt><dd>${x.c ? `${x.c}, soit +${x.c * A.TOUCHE} s` : 'Aucun'}</dd>${x.dons.map((d) => `<dt>${esc(n.J[d.j].nom)} récupère</dt><dd class="good">−${d.n * A.CADEAU} s</dd>`).join('')}</dl>${x.t === null ? '<p>Un tour abandonné coûte une minute de plus que le plus lent.</p>' : ''}${x.fin ? '' : `<p>${n.T.length ? `${pl(n.T.length, 'double')} en piste pour ${esc(nx.nom)}.` : ''}</p>`}${this.bas(x.fin ? [['pa-revanche', 'La revanche', 'go'], ['pa-changer', 'Changer'], ['ligue', 'La ligue', 'alt'], ['pa-menu', 'Menu', 'alt']] : [['pa-suite', `Au tour ${esc(de(nx.nom))}`, 'go'], ['title', 'Plus tard', 'alt']])}</div></div>`);
  }
  pause() { super.pause(); if (!this.app.offer?.passe) return; this.el.querySelector('[data-a="redo"]')?.remove(); const q = this.el.querySelector('[data-a="quit"]'); if (q) q.textContent = 'Abandonner ce passage'; }

  // les autres jeux à plusieurs : leurs résultats comptent aussi pour la ligue
  mentionner() { const t = this.ligueTxt(); if (t) this.el.querySelector('.res .plate')?.insertAdjacentHTML('beforeend', t); }
  gameResults(o, r, out) { super.gameResults(o, r, out); const j = o.jeu; if (!(j.names?.length > 1) || !out.table || !r.rules.done || r.player.gone) return; const T = out.table; this.app.liguer(j.jeu, T.map((e) => ({ nom: e.name, col: M.PLAYER_TINTS[e.i], pos: T.findIndex((q) => q.total === e.total) + 1 }))); this.mentionner(); }
  multiResults(o, out, S) { const neuf = !out.vu; super.multiResults(o, out, S); if (!neuf) return; out.vu = true; const H = out.table.filter((e) => e.joueur !== null); if (H.length < 2) return; this.app.liguer('multi', H.map((e) => ({ nom: e.name, col: e.color, pos: H.filter((q) => q.v > e.v).length + 1 }))); this.mentionner(); }
  finChrono() { const c = this.app.pro.chrono; if (!c || c.players.length < 2) return; const G = M.chronoTable(c).filter((e) => !e.bot); if (G.some((e) => e.time)) this.app.liguer('chrono', G.map((e) => ({ nom: e.name, col: c.players[e.i].tint, pos: e.pos }))); }

  // --- la ligue
  ligue(back) {
    if (back) this.li.back = back; const l = this.app.pro.ligue, t = this.li.t, V = [['class', 'Classement'], ['joueurs', 'Joueurs'], ['parties', 'Parties'], ['palm', 'Palmarès']], vide = '<p class="vide">Personne pour l\'instant. Joue à n\'importe quel jeu à plusieurs avec de vrais noms : ils entrent ici tout seuls, et chaque partie compte. Tu peux aussi les ajouter à la main, dans « Joueurs ».</p>';
    this.set('ligue', `<div class="famv trov"><div class="whead"><div><h2>Ligue entre amis</h2><p>${l.J.length ? `Saison ${l.s}, ${pl(l.J.length, 'joueur')}, ${pl(l.M.filter((m) => m.s === l.s).length, 'partie')}` : 'Des noms, des parties, et un classement qui dure'}</p></div><div class="acts">${V.map(([k, n]) => `<button class="btn ${k === t ? 'la' : 'alt'}" data-a="li-t" data-v="${k}" aria-pressed="${k === t}">${n}</button>`).join('')}<button class="btn" data-f data-a="${this.li.back === 'res' ? 'pa-menu' : 'title'}" data-back>Retour</button></div></div><div class="plate scroll lig">${this['li_' + t](l, vide)}</div></div>`); this.el.querySelector('#li-form')?.addEventListener('submit', (e) => e.preventDefault());
  }
  li_class(l, vide) {
    if (!l.J.length) return vide; const K = [...new Set(l.M.filter((m) => m.s === l.s).map((m) => m.j))], jeu = K.includes(this.li.jeu) ? this.li.jeu : null, T = A.classement(l, l.s, jeu), n = T.some((e) => e.n); return `${K.length > 1 ? `<div class="chips" role="group"><button data-a="li-jeu" data-v="" aria-pressed="${!jeu}">Tous les jeux</button>${K.map((k) => `<button data-a="li-jeu" data-v="${k}" aria-pressed="${jeu === k}">${A.JEUX_L[k]}</button>`).join('')}</div>` : ''}
      <table class="tlg grand"><thead><tr><th></th><th></th><th>Joueur</th><th>Points</th><th>Parties</th><th>Gagnées</th><th>En forme ?</th></tr></thead>${T.map((e) => `<tr class="${e.pos === 1 && n ? 'me' : ''}"><td>${e.pos || ''}</td><td>${rond(e.col)}</td><td><button class="lien" data-a="li-j" data-v="${e.id}">${esc(e.nom)}</button></td><td>${e.p}</td><td>${e.n}</td><td>${e.v}</td><td class="forme5">${e.f.map((q) => `<i class="${q === 1 ? 'un' : ''}">${q}</i>`).join('')}</td></tr>`).join('')}</table>
      <p class="petit">Un point par joueur battu, un de plus pour qui gagne seul. Les cinq dernières places sont à droite.</p>${n ? '<div class="acts"><button class="btn alt" data-a="li-saison">Finir la saison</button></div>' : ''}`;
  }
  li_joueurs(l) {
    const j = l.J.find((q) => q.id === this.li.j) || l.J[0]; const L = `<div class="chips" role="group">${l.J.map((q) => `<button data-a="li-j" data-v="${q.id}" aria-pressed="${q === j}">${rond(q.col)}${esc(q.nom)}</button>`).join('')}</div>`, plus = l.J.length < A.MAX_J ? '<form class="taper lin" id="li-form"><input type="text" id="li-nom" maxlength="14" autocomplete="off" spellcheck="false" aria-label="Nom du nouveau joueur" placeholder="Un nom de plus"><button class="btn" type="submit" data-a="li-plus">Ajouter</button></form>' : '';
    if (!j) return `<p>Ajoute les gens avec qui tu joues.</p>${plus}`; const e = A.classement(l, 0).find((q) => q.id === j.id), F = A.faceAFace(l, j.id), d = A.domaine(l, j.id), titres = l.P.filter((p) => p.L[0]?.nom === j.nom).length;
    return `${L}<div class="lij"><div><label class="lin"><span>Nom</span><input type="text" id="li-ren" maxlength="14" data-id="${j.id}" value="${esc(j.nom)}" autocomplete="off" spellcheck="false"></label><div class="field"><span>Couleur</span><div class="teintes">${A.TEINTES_L.map((c) => `<button data-a="li-col" data-v="${j.id}:${c}" style="background:${c}" aria-label="Couleur ${c}" aria-pressed="${c === j.col}"></button>`).join('')}</div></div>
      <dl class="recs"><dt>Parties</dt><dd>${e.n}</dd><dt>Gagnées</dt><dd>${e.v}${e.n ? ` (${Math.round((e.v / e.n) * 100)}${N}%)` : ''}</dd><dt>Points, toutes saisons</dt><dd>${e.p}</dd>${titres ? `<dt>Saisons gagnées</dt><dd>${titres}</dd>` : ''}${d ? `<dt>Son terrain</dt><dd>${A.JEUX_L[d]}</dd>` : ''}</dl><div class="acts"><button class="btn alt" data-a="li-oter" data-v="${j.id}">Retirer de la ligue</button></div></div>
      <div><h3 class="sub">Face à face</h3>${F.length ? `<table class="tlg">${F.map((q) => `<tr><td>${rond(q.col)}</td><td>${esc(q.nom)}</td><td class="${q.g > q.p ? 'good' : q.g < q.p ? 'ko' : ''}">${q.g} à ${q.p}${q.n ? `<small> ${pl(q.n, 'nul')}</small>` : ''}</td></tr>`).join('')}</table>` : '<p>Personne en face pour l\'instant.</p>'}</div></div>${plus}`;
  }
  li_parties(l, vide) { const L = l.M.slice().reverse().slice(0, 60); return L.length ? `<table class="tlg">${L.map((m) => `<tr><td>${m.d ? jm(m.d) : ''}</td><td>${A.JEUX_L[m.j]}${m.s !== l.s ? `<small> saison ${m.s}</small>` : ''}</td><td>${A.gains(m).map(([id, p, pos]) => { const j = l.J.find((q) => q.id === id); return `<span class="ptn">${rond(j.col)}${pos === 1 ? `<b>${esc(j.nom)}</b>` : esc(j.nom)} <small>+${p}</small></span>`; }).join(' ')}</td></tr>`).join('')}</table>` : vide; }
  li_palm(l) { return l.P.length ? `<table class="tlg">${l.P.slice().reverse().map((p) => `<tr><td>Saison ${p.s}</td><td>${jm(p.d)}, ${pl(p.n, 'partie')}</td><td>${p.L.map((e, i) => `<span class="ptn">${rond(e.col)}${i ? esc(e.nom) : `<b>${esc(e.nom)}</b>`} <small>${e.p} pts</small></span>`).join(' ')}</td></tr>`).join('')}</table>` : '<p class="vide">Aucune saison terminée. Quand le classement devient trop injuste, finis la saison : son podium reste ici, et tout le monde repart de zéro.</p>'; }

  async act(a, v, b) {
    const G = this.app, p = G.pro, snd = (k = 'click') => G.sound.ui(k), sur = () => { if (b.dataset.sure) return true; b.dataset.sure = 1; b.dataset.txt = b.textContent; b.textContent = 'Sûr ?'; snd('move'); setTimeout(() => { if (b.isConnected && b.dataset.sure) { delete b.dataset.sure; b.textContent = b.dataset.txt; } }, 2600); return false; };
    switch (a) {
      case 'm-deca': case 'm-cap': case 'm-nous': { snd(); this.carBack = null; const m = a.slice(2); if (G.mode === 'garage') this.setup(m); else G.toModes(m); return; }
      case 'pa-go': snd(); G.startPasse(this.m); return; case 'pa-suite': snd(); G.versPasse(this.finA[0].passe.m); return; case 'deca-fin': snd('buy'); this.decaFinal(); return;
      case 'pa-stop': if (!sur()) return; p[this.m] = null; G.savePro(); this.setup(this.m); return;
      case 'pa-menu': snd(); this.classer(); G.toTitle(); return; case 'pa-changer': snd(); { const m = this.classer(); G.toModes(m); } return;
      case 'pa-revanche': { snd(); const m = this.finA[0].passe.m, o = p[m], J = o.J.map((j) => ({ nom: j.nom, col: j.col })), seed = ((Math.random() * 1e9) | 0) || 1; J.push(J.shift()); p[m] = m === 'deca' ? A.newDeca({ fmt: o.fmt, J: o.J, bots: o.B.length, lvl: o.lvl, auto: o.auto, seed }) : m === 'cap' ? A.newCap({ mot: o.mot, J, auto: o.auto, seed }) : A.newNous({ ...o, J, seed }); G.savePro(); G.versPasse(m); return; }
      case 'cap-prop': { const c = p.cap, q = c.P[+v]; snd('move'); this.libre = null; if (q && A.choisir(c, q.id, q.corse)) { G.savePro(); this.passe('cap'); } return; }
      case 'cap-lib': snd('move'); this.libre = { id: v, corse: possible(v, this.libre?.corse || 'rien') ? this.libre?.corse || 'rien' : 'rien' }; this.passe('cap'); return; case 'cap-cor': snd('move'); this.libre.corse = v; this.passe('cap'); return;
      case 'cap-ok': snd(); if (this.libre && A.choisir(p.cap, this.libre.id, this.libre.corse)) { this.libre = null; G.savePro(); this.passe('cap'); } return;
      case 'cap-non': { if (!sur()) return; const c = p.cap, q = c.defi, x = A.jouerC(c, null); if (c.fini) G.liguer('cap', A.podiumC(c)); G.savePro(); snd('no'); this.finPasse({ passe: { m: 'cap', ...q } }, x); return; }
      case 'chrono-end': this.finChrono(); break;
      case 'ligue': snd(); this.li.back = this.screen; if (this.screen === 'res') { this.classer(); G.swap(() => { G.ensureGarage(); this.ligue('res'); }); } else if (G.mode === 'garage' || G.mode === 'demo') this.ligue(); else G.swap(() => { G.ensureGarage(); this.ligue(); }); return;
      case 'li-t': snd('move'); this.li.t = v; this.ligue(); return; case 'li-jeu': snd('move'); this.li.jeu = v || null; this.ligue(); return; case 'li-j': snd('move'); this.li.j = +v; this.li.t = 'joueurs'; this.ligue(); return;
      case 'li-qui': snd('move'); this.placerNom(+v); return; case 'li-plus': { const e = this.el.querySelector('#li-nom'), j = A.inscrire(p.ligue, e.value); snd(j ? 'buy' : 'no'); if (j) { this.li.j = j.id; G.savePro(); this.ligue(); } return; }
      case 'li-col': { snd('move'); const [id, c] = v.split(':'), j = p.ligue.J.find((q) => q.id === +id); if (j) { j.col = c; G.savePro(); this.ligue(); } return; } case 'li-oter': if (!sur()) return; A.retirer(p.ligue, +v); this.li.j = null; G.savePro(); this.ligue(); return;
      case 'li-saison': if (!sur()) return; if (A.nouvelleSaison(p.ligue)) { snd('buy'); G.savePro(); this.li.t = 'palm'; this.ligue(); } return;
    } return super.act(a, v, b);
  }
  // une partie finie quitte le profil dès qu'on en sort
  classer() { const m = this.finA?.[0].passe.m, o = m && this.app.pro[m]; if (o && (o.fini || (m === 'deca' && A.finiD(o)) || (m === 'nous' && A.finiN(o)))) { this.app.pro[m] = null; this.app.savePro(); } return m; }
  input(t, done) { if (t.id === 'li-ren') { if (done && !A.renommer(this.app.pro.ligue, +t.dataset.id, t.value)) { this.app.sound.ui('no'); this.ligue(); } else if (done) { this.app.savePro(); this.ligue(); } return; } super.input(t, done); }
}
