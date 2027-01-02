// Écrans des modes à histoire : les époques, les moments de légende, le vrai rallye et les routes à embranchements.
import { SimuUI } from './uisimu.js';
import { TITRE } from './uiparties.js';
import { mapSvg } from './ui.js';
import { esc, money, ordinal, fmtTime } from './util.js';
import { racerById } from './data/race.js';
import { placeById, placesOf } from './data/places.js';
import { EPOQUES, ANS, NOMS } from './data/epoques.js';
import { MOMENTS, momentById, PRIME_M } from './data/moments.js';
import { EXPLOITS } from './data/exploits.js';
import { dire } from './moments.js';
import * as R from './rallye.js';
import { SAGAS, estSaga } from './saga.js';
import { gapTxt } from './uimodes.js';
import { PENALITE } from './rallycross.js';
import { GENRES, grandeById, grandesDe } from './data/grandes.js';

Object.assign(TITRE, { epoques: 'À travers les époques', moments: 'Moments de légende', rallye: 'Vrai rallye', fourche: 'Court ou long ?', rx: 'Rallycross', ...GENRES });
const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, vir = (v, n = 1) => v.toFixed(n).replace('.', ','), NIV = ['Tranquilles', 'Sérieux', 'Affamés'], CIEL = { sec: 'Sec', pluie: 'Pluie', averses: 'Averses', brume: 'Brume' };
const DEF = { epoques: { place: 'spa', format: 'serie', lvl: 1, film: true }, moments: { id: 'garde' }, rallye: { id: 'cols', car: 'wrc', lvl: 1 }, fourche: { place: 'f-vallees', car: 'mistral', laps: 4, size: 10, lvl: 1, reverse: false, boost: true, weather: 'sec' }, rx: { place: 'loheac', car: 'p208rx', laps: 6, size: 6, lvl: 1, boost: false, weather: 'sec' }, tauto: { id: 'tour-court', car: 'ms650', lvl: 1, boost: true }, saison: { id: 's1970', car: 'p917', lvl: 1, court: true, boost: false }, raid10: { id: 'raid-dix', car: 'zx', lvl: 1, boost: true } };
const un = (v, L, d) => (L.includes(v) ? v : d);
export function cleanSaga(k, s) {
  const d = DEF[k], o = { ...d, ...(s && typeof s === 'object' ? s : {}) }, car = (id) => (racerById(id) ? id : d.car); if (k === 'epoques') { const p = placeById(o.place); return { place: p && ['f1', 'legende', 'perdu'].includes(p.cat) && !p.epoque ? o.place : d.place, format: o.format === 'serie' ? 'serie' : un(+o.format, ANS, 'serie'), lvl: un(+o.lvl, [0, 1, 2], 1), film: o.film !== false }; }
  if (k === 'moments') return { id: momentById(o.id) ? o.id : d.id }; if (k === 'rallye') return { id: R.rallyeById(o.id) ? o.id : d.id, car: car(o.car), lvl: un(+o.lvl, [0, 1, 2], 1) };
  if (GENRES[k]) { const g = grandeById(o.id)?.m === k ? grandeById(o.id) : grandesDe(k)[0], a = car(o.car); return { id: g.id, car: g.autos && !g.autos[a] ? Object.keys(g.autos)[0] : a, lvl: un(+o.lvl, [0, 1, 2], 1), court: !!o.court && !!g.court, boost: !!o.boost }; }
  if (k === 'rx') return { place: placeById(o.place)?.cat === 'rx' ? o.place : d.place, car: car(o.car), laps: un(+o.laps, [4, 6, 8, 10], 6), size: un(+o.size, [4, 6, 8], 6), lvl: un(+o.lvl, [0, 1, 2], 1), boost: !!o.boost, weather: un(o.weather, ['sec', 'pluie'], 'sec') };
  return { place: placeById(o.place)?.cat === 'fourche' ? o.place : d.place, car: car(o.car), laps: un(+o.laps, [3, 4, 6, 8], 4), size: un(+o.size, [6, 8, 10, 12], 10), lvl: un(+o.lvl, [0, 1, 2], 1), reverse: !!o.reverse, boost: o.boost !== false, weather: un(o.weather, ['sec', 'pluie'], 'sec') };
}
const etat = (v) => `<span class="ets" aria-label="${v & 1 ? 'Réussi' : 'À faire'}${v & 2 ? ', exploit' : ''}"><i class="${v & 1 ? 'on' : ''}"></i><i class="${v & 2 ? 'on' : ''}"></i></span>`;

export class SagaUI extends SimuUI {
  constructor(app) { super(app); const o = app.opts.parties || {}; for (const k of SAGAS) this.x[k] = cleanSaga(k, o[k]); }
  relire() { super.relire(); if (this.s) for (const k of SAGAS) this.x[k] = cleanSaga(k, this.x[k]); }
  cats() { return this.m === 'epoques' ? ['f1', 'legende', 'perdu'] : super.cats(); }
  setup(m = this.m) { if (!estSaga(m)) return super.setup(m); this.m = m; this['saga_' + m](this.cur); }
  nivRow(s, L = NIV) { return this.fieldRow('Adversaires', this.chips('lvl', L.map((n, i) => [i, n]), s.lvl)); }

  // --- à travers les époques
  saga_epoques(s) {
    const e = EPOQUES[s.format === 'serie' ? 1912 : s.format], h = this.app.pro.epo?.[s.place], serie = s.format === 'serie'; this.app.previewPure(e.car);
    this.side('setup', TITRE.epoques, `<p>Le même circuit, à quatre âges. D'abord la terre et les talus, puis les haies, puis les turbos, puis aujourd'hui. Huit pilotes, tous dans la même voiture : celle de l'année.</p>${this.placeBtn(s.place)}${this.fieldRow('Époque', this.chips('format', [['serie', 'Les quatre à la suite'], ...ANS.map((a) => [a, a])], s.format), serie ? 'une course courte par époque, et un classement au bout' : '')}
      ${serie ? `<ol class="etp q">${ANS.map((a) => `<li><b>${a}</b><small>${esc(racerById(EPOQUES[a].car).name)}</small></li>`).join('')}</ol>` : `<p><b>${e.nom}.</b> ${esc(e.pays)}. ${esc(e.regle)}</p>`}${this.nivRow(s)}${this.fieldRow('Image d\'époque', this.chips('film', [[true, 'Oui'], [false, 'Non']], s.film), s.film ? 'sépia, noir et blanc, puis cassette vidéo' : '')}${this.camRow(true)}
      ${h ? `<h3 class="sub">Tes tours ici</h3><table class="tlg">${ANS.map((a) => `<tr><td>${a}</td><td>${esc(NOMS[a])}</td><td>${h.t[a] ? fmtTime(h.t[a]) : '—'}</td></tr>`).join('')}</table>${h.p ? `<dl class="recs"><dt>Meilleure série</dt><dd>${h.p} points sur 40${h.v ? `, ${pl(h.v, 'victoire')}` : ''}</dd></dl>` : ''}` : ''}`, this.acts(serie ? 'Partir en 1912' : `Partir en ${s.format}`));
  }

  // --- moments de légende
  saga_moments(s) {
    const m = momentById(s.id), p = this.app.pro, D = p.moments || {}, n = MOMENTS.filter((q) => D[q.id] & 1).length, x = MOMENTS.filter((q) => D[q.id] & 2).length, v = D[m.id] | 0, L = placeById(m.lieu); this.app.previewPure(m.car);
    this.side('setup', TITRE.moments, `<div class="where">${mapSvg(m.lieu)}<div><h3>${esc(m.titre)}</h3><p>${esc(L.name)}${L.epoque ? `, ${L.epoque}` : ''}, ${esc(racerById(m.car).name)}</p></div></div><p>${esc(m.txt)}</p>
      <ul class="crit">${[m.but, m.plus].map((q, i) => `<li class="${v & (1 << i) ? 'ok' : ''}">${etat(v & (1 << i) ? 1 << i : 0).replace(/<i class=""><\/i>/, '')}<span>${i ? 'L\'exploit : ' : ''}${dire(q)}</span><em>${v & (1 << i) ? 'Fait' : money(PRIME_M[i])}</em></li>`).join('')}</ul>${this.camRow(!!L.big)}
      <h3 class="sub">Les moments <small>${n} sur ${MOMENTS.length}, ${pl(x, 'exploit')}</small></h3><div class="exos arc mom">${MOMENTS.map((q) => `<button data-a="set" data-v="id:${q.id}" aria-pressed="${q.id === m.id}"><b>${esc(q.titre)}</b><small>${esc(placeById(q.lieu).name)}</small>${etat(D[q.id] | 0)}</button>`).join('')}</div>`, this.acts('Reprendre la course'));
  }

  // --- vrai rallye : l'inscription, puis la journée
  saga_rallye(s) {
    const p = this.app.pro, o = p.rallye; if (o) return o.k && o.serv !== o.k ? this.assistance() : this.journee(); this.app.previewPure(s.car); const r = R.rallyeById(s.id), h = p.rallyes?.[r.id];
    this.side('setup', TITRE.rallye, `<p>Six spéciales dans la journée, une seule voiture. Entre deux, le mécano a quelques minutes : ce qu'il ne répare pas, tu le gardes. Pointer en retard coûte dix secondes par minute.</p><div class="exos arc">${R.RALLYES.map((q) => { const z = p.rallyes?.[q.id]; return `<button data-a="set" data-v="id:${q.id}" aria-pressed="${q.id === s.id}">${mapSvg(q.S[q.id === 'tour' ? 4 : 0][0])}<b>${esc(q.nom)}</b><small>${z?.m ? `Meilleure place : ${ordinal(z.m)}` : 'Jamais couru'}</small></button>`; }).join('')}</div><p>${esc(r.txt)}</p>${this.carBtn(s.car)}${this.nivRow(s, R.FORCES_R)}${this.camRow(true)}${h?.n ? `<dl class="recs"><dt>Courus</dt><dd>${h.n}${h.v ? `, ${pl(h.v, 'victoire')}` : ''}</dd></dl>` : ''}<p class="petit">Le premier touche ${money(Math.round(r.prime * (0.7 + 0.3 * s.lvl)))}. Le rallye est gardé : tu peux t'arrêter après n'importe quelle spéciale.</p>`, this.acts('S\'inscrire'));
  }
  etapesR(o) { return `<ol class="etp rs ral">${R.rallyeById(o.id).S.map(([id, rev], k) => { const e = o.t[k]; return `<li class="${k < o.k ? 'ok' : k === o.k ? 'on' : ''}"><b>${esc(placeById(id).name)}</b><small>${R.DEPARTS[k]}, ${CIEL[o.ciel[k]].toLowerCase()}${rev ? ', à l\'envers' : ''}</small>${e ? `<em>${fmtTime(e)}, ${ordinal(R.surSpeciale(o, k).findIndex((q) => q.moi) + 1)}</em>` : ''}</li>`; }).join('')}</ol>`; }
  tableR(L, n = 10) { const G = L.slice(0, n); return `<table>${G.map((e) => `<tr class="${e.moi ? 'me' : ''}"><td>${e.pos}</td><td>${e.moi ? this.myHelm() : this.helmFor(e.did, e.color)}</td><td>${e.moi ? esc(this.app.me().name) : esc(e.name)}${e.note ? `<small>${esc(e.note)}</small>` : e.pen ? `<small>${e.pen} s de pénalité</small>` : ''}</td><td>${e.pos === 1 ? fmtTime(e.t) : `+${vir(e.d, 2)}`}</td></tr>`).join('')}</table>`; }
  // l'avis du mécano sur les pneus de la prochaine spéciale ; le tracé est construit une fois, il servira à la course
  pneusR(o, choix) { const s = R.speciale(o), E = (this.avisR?.k === `${o.seed}/${o.k}` ? this.avisR : (this.avisR = { k: `${o.seed}/${o.k}`, E: R.essais(this.app.trR(), o.car, s.weather) })).E, b = E[0].t; return this.fieldRow('Pneus', `<div class="chips" role="group">${Object.entries(R.PNEUS).map(([k, q]) => `<button data-a="r-pneus" data-v="${k}" aria-pressed="${k === choix}">${q[0]}</button>`).join('')}</div>`, `${R.PNEUS[choix][1]} Avis du mécano : ${E.map((e, i) => `${R.PNEUS[e.k][0].toLowerCase()}${i ? ` ${gapTxt(e.t - b, 1)}` : ' d\'abord'}`).join(', ')}.`); }
  journee() {
    const o = this.app.pro.rallye, r = R.rallyeById(o.id), s = R.speciale(o), p = placeById(s.track); this.app.previewPure(o.car); this.rp = o.pneus; const casse = Object.keys(R.TRAVAUX).filter((q) => o.dg[q] > 0.3);
    this.side('setup', r.nom, `${this.etapesR(o)}<div class="where">${mapSvg(s.track)}<div><h3>Spéciale ${o.k + 1} : ${esc(p.name)}</h3><p>${s.depart}, ${CIEL[s.weather].toLowerCase()}. ${esc(p.blurb)}</p></div></div>${o.k ? '' : this.pneusR(o, o.pneus)}${o.k ? `<p>Pneus : ${R.PNEUS[o.pneus][0].toLowerCase()}.${casse.length ? ` Toujours abîmé : ${casse.map((q) => R.TRAVAUX[q][0].toLowerCase()).join(', ')}.` : ''}</p>` : ''}${this.camRow(true)}${o.k ? `<h3 class="sub">Classement général</h3>${this.tableR(R.general(o))}` : ''}`, `<button class="btn go" data-f data-a="r-partir">Prendre le départ</button><button class="btn alt" data-a="r-abandon">Abandonner</button><button class="btn alt" data-a="title" data-back>Retour</button>`);
  }
  assistance() {
    const o = this.app.pro.rallye; this.app.previewPure(o.car); if (this.as?.k !== o.k) this.as = { k: o.k, F: R.conseil(o, o.pneus), pneus: o.pneus }; const a = this.as, d = R.devis(o, a.F, a.pneus), [lieu, max] = R.PARCS[o.k - 1], s = R.speciale(o), G = R.general(o), moi = G.findIndex((e) => e.moi), av = G[moi - 1], ar = G[moi + 1], abi = Object.keys(R.TRAVAUX).filter((q) => R.minutes(o.dg, q));
    this.side('setup', lieu, `<p>Spéciale ${o.k} finie, la suivante part à ${s.depart}. Tu as <b>${max} minutes</b>.</p><div class="assi"><u><i style="width:${Math.min(100, (d.m / max) * 100)}%" class="${d.trop ? 'ko' : ''}"></i></u><b class="${d.trop ? 'bad' : ''}">${d.m} min sur ${max}${d.trop ? `, ${d.pen} s de pénalité` : ''}</b></div>
      ${abi.length ? abi.map((q) => `<button class="row rep" data-a="r-fix" data-v="${q}" aria-pressed="${a.F.includes(q)}"><span><b>${R.TRAVAUX[q][0]}</b><small>${o.dg[q] >= 1 ? 'Cassé' : `Abîmé à ${Math.round(o.dg[q] * 100)}\u00a0%`}</small></span><em>${R.minutes(o.dg, q)} min</em><i>${a.F.includes(q) ? 'On répare' : 'On laisse'}</i></button>`).join('') : '<p class="good">Rien à réparer. Le mécano a l\'air déçu.</p>'}
      ${this.pneusR(o, a.pneus)}<p class="petit">Changer de pneus prend ${R.GOMME} minutes. Prochaine : ${esc(s.nom)}, ${CIEL[s.weather].toLowerCase()}.</p><dl class="recs"><dt>Au général</dt><dd>${ordinal(moi + 1)}</dd>${av ? `<dt>${esc(av.name)} devant</dt><dd>${vir(G[moi].t - av.t, 2)} s</dd>` : ''}${ar ? `<dt>${esc(ar.name)} derrière</dt><dd>${vir(ar.t - G[moi].t, 2)} s</dd>` : ''}</dl>`, `<button class="btn go" data-f data-a="r-serv">${d.trop ? `Repartir en retard, ${d.pen} s` : 'Repartir'}</button><button class="btn alt" data-a="title" data-back>Retour</button>`);
  }

  // --- routes à embranchements
  saga_fourche(s) {
    const p = placeById(s.place); this.app.previewPure(s.car);
    this.side('setup', TITRE.fourche, `<p>Deux ou trois fois par tour, la route se sépare. La grande est large et sûre. La petite coupe au plus court, en terre, avec ce qu'il faut d'ennuis dessus. Les autres choisissent aussi.</p><div class="exos arc">${placesOf('fourche').map((q) => `<button data-a="set" data-v="place:${q.id}" aria-pressed="${q.id === s.place}">${mapSvg(q.id)}<b>${esc(q.name)}</b><small>${pl(q.fourches.length, 'embranchement')}</small></button>`).join('')}</div><p>${esc(p.blurb)}</p><ul class="petites">${p.fourches.map((f) => `<li><b>${esc(f.nom)}</b> ${esc(f.dit)}</li>`).join('')}</ul>
      ${this.carBtn(s.car)}${this.fieldRow('Tours', this.chips('laps', [3, 4, 6, 8].map((n) => [n, n]), s.laps))}${this.fieldRow('Voitures au départ', this.chips('size', [6, 8, 10, 12].map((n) => [n, n]), s.size))}${this.nivRow(s)}${this.fieldRow('Sens', this.chips('reverse', [[false, 'Normal'], [true, 'Inverse']], s.reverse))}${this.fieldRow('Ciel', this.chips('weather', [['sec', 'Sec'], ['pluie', 'Pluie']], s.weather))}${this.boostRow(s)}${this.camRow(false)}`, this.acts('Prendre le départ'));
  }

  // --- rallycross
  saga_rx(s) {
    const p = placeById(s.place); this.app.previewPure(s.car);
    this.side('setup', TITRE.rx, `<div class="where">${mapSvg(s.place)}<div><h3>${esc(p.name)} <small>${esc(p.pays)}</small></h3><p>${esc(p.blurb)}</p></div></div><p>En orange sur le plan, le <b>tour joker</b> : un détour que chacun doit prendre une fois dans la course. Personne ne te dit quand. Qui l'oublie, ou le prend deux fois, reçoit ${PENALITE} secondes.</p>
      ${this.carBtn(s.car)}${this.fieldRow('Tours', this.chips('laps', [4, 6, 8, 10].map((n) => [n, n]), s.laps))}${this.fieldRow('Voitures au départ', this.chips('size', [4, 6, 8].map((n) => [n, n]), s.size), s.size === 6 ? 'comme en finale' : '')}${this.nivRow(s)}${this.fieldRow('Ciel', this.chips('weather', [['sec', 'Sec'], ['pluie', 'Pluie']], s.weather), s.weather === 'pluie' ? 'la terre devient de la boue' : '')}${this.boostRow(s)}${this.camRow(false)}`, this.acts('Prendre le départ'));
  }

  launchMode() {
    const m = this.m, s = this.cur, A = this.app; if (!estSaga(m)) return super.launchMode(); A.sound.ui('click'); if (m === 'epoques') return A.startEpoques({ ...s }); if (m === 'moments') return A.startMoment(s.id); if (m === 'fourche') return A.startFourche({ ...s }); if (m === 'rx') return A.startRx({ ...s }); A.nouveauRallye(s); this.as = null; return this.setup('rallye');
  }
  act(a, v, b) {
    const A = this.app, o = A.pro.rallye, snd = (k = 'click') => A.sound.ui(k); switch (a) {
      case 'r-pneus': snd('move'); if (o.k) this.as.pneus = v; else { o.pneus = v; A.savePro(); } return this.setup('rallye'); case 'r-fix': { snd('wrench'); const F = this.as.F, i = F.indexOf(v); if (i < 0) F.push(v); else F.splice(i, 1); return this.setup('rallye'); }
      case 'r-serv': snd('wrench'); R.reparer(o, this.as.F, this.as.pneus); o.serv = o.k; this.as = null; A.savePro(); return this.setup('rallye'); case 'r-partir': snd(); return A.startSpeciale(); case 'r-abandon': if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Vraiment abandonner ?'; return snd(); } A.pro.rallye = null; A.savePro(); snd(); return this.setup('rallye');
      case 'r-suite': case 'saga-menu': snd(); return A.toModes(A.offer.saga.menu || A.offer.saga.m); case 'ep-suite': snd(); return A.epoqueSuivante();
    } return super.act(a, v, b);
  }

  // --- avant le départ
  loading(o) {
    super.loading(o); if (o.kind !== 'saga') return; const j = o.saga, h = this.el.querySelector('.load h2'), P = this.el.querySelectorAll('.load p'), d = this.el.querySelector('.load'), met = (t, a, b) => { h.textContent = t; h.classList.toggle('lg', t.length > 16); P[0].textContent = a; if (P[1]) P[1].textContent = b; };
    if (j.m === 'epoques') { const e = EPOQUES[j.an]; met(String(j.an), e.carton[0], e.carton[1]); d.classList.add('carton', `an${j.an}`); if (P[1]) P[1].insertAdjacentHTML('afterend', `<p class="regle">${esc(e.regle)}</p>`); } else if (j.m === 'moments') { const m = momentById(j.id); met(m.titre, m.txt, `${dire(m.but)}. L'exploit : ${dire(m.plus)[0].toLowerCase()}${dire(m.plus).slice(1)}.`); }
    else if (j.m === 'rallye') { const s = R.speciale(this.app.pro.rallye); met(`Spéciale ${j.k + 1}`, `${s.nom}, départ à ${s.depart}`, `${CIEL[s.weather]}. Pneus ${R.PNEUS[this.app.pro.rallye.pneus][0].toLowerCase()}. ${placeById(s.track).blurb}`); } else if (!GENRES[j.m]) met(placeById(o.track).name, placeById(o.track).blurb, j.m === 'rx' ? `${o.laps} tours. Le joker se prend une fois, quand tu veux.` : `${o.laps} tours, ${pl(placeById(o.track).fourches.length, 'embranchement')} par tour.`);
  }
  pause() { super.pause(); const j = this.app.offer?.saga; if (!j) return; const h = this.el.querySelector('.pz h2'); if (j.m === 'rallye') { this.el.querySelector('[data-a="redo"]')?.remove(); const q = this.el.querySelector('[data-a="quit"]'); if (q) q.textContent = 'Abandonner la spéciale'; h?.insertAdjacentHTML('afterend', '<p class="rap">Pas de seconde chance en rallye. Abandonner donne le plus mauvais temps, et une minute de plus.</p>'); } else if (j.m === 'moments') h?.insertAdjacentHTML('afterend', `<p class="rap">${dire(momentById(j.id).but)}. L'exploit : ${dire(momentById(j.id).plus).toLowerCase()}.</p>`); }

  // --- résultats
  sagaResults(o, r, out) {
    const j = o.saga, me = r.player, p = this.app.pro, casq = (e) => (e.moi ? this.myHelm() : this.helmFor(e.did, e.color)), acts = (L) => `<div class="acts" style="margin-top:12px">${L.map(([a, n, k], i) => `<button class="btn ${i ? k || '' : 'go'}" ${i ? '' : 'data-f'} data-a="${a}">${n}</button>`).join('')}<button class="btn alt" data-a="title" data-back>Menu</button></div>`, prime = out.prize ? `<dt>Prime</dt><dd>${money(out.prize)}</dd>` : '', caisse = `<dt>Primes en caisse</dt><dd>${money(p.cash)}</dd>`;
    const arr = () => `<table>${r.order.map((c, i) => `<tr class="${c.isPlayer ? 'me' : ''}"><td>${i + 1}</td><td>${c.isPlayer ? this.myHelm() : this.helmFor(c.did, c.color)}</td><td>${esc(c.name)}<small>${esc(c.car.name)}</small></td><td>${c.finished ? (i ? `+${vir(c.finishTime - r.order[0].finishTime)}` : fmtTime(c.finishTime)) : c.gone ? 'Abandon' : 'En piste'}</td></tr>`).join('')}</table>`; let t, sub, L, D, A;
    const place = !me.finished ? 'Abandon' : me.pos === 1 ? 'Victoire !' : me.pos <= 3 ? `Podium, ${ordinal(me.pos)}` : ordinal(me.pos);
    if (j.m === 'epoques') {
      const e = EPOQUES[j.an], h = p.epo[this.app.epo.place], base = placeById(this.app.epo.place), i = ANS.indexOf(j.an); t = out.der ? (out.rang === 1 ? 'Champion des quatre époques' : `${ordinal(out.rang)} des quatre époques`) : `${j.an} : ${place.toLowerCase()}`; sub = `${base.name}, ${e.nom.toLowerCase()}, ${racerById(e.car).name}`;
      L = out.C ? `<table class="tlg cpe">${out.C.map((c, k) => `<tr class="${c.moi ? 'me' : ''}"><td>${k + 1}</td><td><i class="dot" style="background:${c.color}"></i> ${esc(c.name)}</td><td>${c.pts} pts<small>+${out.T.find((q) => q.did === c.did).pts}</small></td></tr>`).join('')}</table>` : arr();
      D = `<h3 class="sub">Ton meilleur tour, d'une époque à l'autre</h3><table class="tlg">${ANS.map((a) => `<tr class="${a === j.an ? 'me' : ''}"><td>${a}</td><td>${esc(racerById(EPOQUES[a].car).name)}</td><td>${h.t[a] ? fmtTime(h.t[a]) : '—'}</td></tr>`).join('')}</table><dl>${out.tour ? `<dt>Meilleur tour</dt><dd class="${!out.old || out.tour < out.old ? 'good' : ''}">${fmtTime(out.tour)}</dd>` : ''}${prime}${caisse}</dl>`; const nx = this.app.epo.format === 'serie' && ANS[i + 1]; A = nx ? [['ep-suite', `Partir en ${nx}`], ['redo', `Refaire ${j.an}`]] : [['saga-menu', 'Autre circuit'], ['redo', `Refaire ${j.an}`]];
    } else if (j.m === 'moments') {
      const m = out.m, k = out.ok, D0 = p.moments || {}, X = m.exploit ? EXPLOITS : MOMENTS, nx = X[(X.indexOf(m) + 1) % X.length]; t = k[1] ? 'Un exploit !' : k[0] ? 'Réussi !' : 'Pas cette fois'; sub = `${m.titre}, ${placeById(m.lieu).name}`; L = arr(); D = `<ul class="crit">${[m.but, m.plus].map((q, i) => `<li class="${k[i] ? 'ok' : 'ko'}"><span>${i ? 'L\'exploit : ' : ''}${dire(q)}</span><em>${k[i] ? 'Fait' : 'Raté'}</em></li>`).join('')}</ul><dl>${prime}${caisse}<dt>${m.exploit ? 'Voitures à l\'honneur' : 'Moments réussis'}</dt><dd>${X.filter((q) => D0[q.id] & 1).length} sur ${X.length}</dd></dl>${m.exploit ? `<p class="fait"><b>En vrai.</b> ${esc(m.fait)}</p>` : ''}`; if (k[0]) m.exploit ? this.x.exploits.car = nx.car : this.x.moments.id = nx.id; A = k[0] ? [['saga-menu', m.exploit ? 'Une autre voiture' : 'Un autre moment'], ['redo', 'Recommencer']] : [['redo', 'Recommencer'], ['saga-menu', m.exploit ? 'Une autre voiture' : 'Un autre moment']];
    } else if (j.m === 'rallye') {
      const q = out.o, F = out.fin, S = R.surSpeciale(q, j.k).map((e, i, Z) => ({ ...e, pos: i + 1, d: e.t - Z[0].t, note: e.moi ? '' : out.C.find((c) => c.did === e.did)?.note })), G = F ? F.G : R.general(q), pos = G.findIndex((e) => e.moi) + 1; t = F ? (F.pos === 1 ? 'Rallye gagné !' : `${ordinal(F.pos)} du rallye`) : out.abandon ? 'Spéciale abandonnée' : out.place === 1 ? 'Meilleur temps !' : `${ordinal(out.place)} temps`; sub = `${R.rallyeById(q.id).nom}, spéciale ${j.k + 1} sur ${R.NB} : ${placeById(o.track).name}`;
      L = `<h3 class="sub">Cette spéciale</h3>${this.tableR(S)}`; const casse = Object.keys(R.TRAVAUX).filter((k) => q.dg[k] > 0.04); if (F) out.prize = F.prize; D = `<h3 class="sub">Classement général${F ? ' final' : ''}</h3>${this.tableR(G)}<dl>${F ? `<dt>Prime</dt><dd>${money(F.prize)}</dd>${caisse}` : `<dt>Au général</dt><dd>${ordinal(pos)}</dd><dt>La voiture</dt><dd class="${casse.some((k) => q.dg[k] >= 1) ? 'ko' : ''}">${casse.length ? casse.map((k) => `${R.TRAVAUX[k][0].toLowerCase()} ${q.dg[k] >= 1 ? 'cassé' : `${Math.round(q.dg[k] * 100)}\u00a0%`}`).join(', ') : 'intacte'}</dd>`}</dl>`; A = [['r-suite', F ? 'Un autre rallye' : 'À l\'assistance']];
    } else if (j.m === 'rx') {
      const R = out.rx, t1 = R[0].t, moi = R.find((e) => e.c.isPlayer), jk = me.jokers || 0; t = place; sub = `${placeById(o.track).name}, ${racerById(o.car).name}`;
      L = `<table>${R.map((e, i) => `<tr class="${e.c.isPlayer ? 'me' : ''}"><td>${i + 1}</td><td>${e.c.isPlayer ? this.myHelm() : this.helmFor(e.c.did, e.c.color)}</td><td>${esc(e.c.name)}<small>${esc(e.c.car.name)}</small></td><td>${e.hors ? 'Abandon' : i ? `+${vir(e.t - t1)}` : fmtTime(e.t)}${e.pen ? `<small class="ko">joker : +${e.pen} s</small>` : ''}</td></tr>`).join('')}</table>`;
      const b = out.bilan[0]; D = `${moi.pen ? `<p class="ko">${jk ? `Tu as pris le joker ${jk} fois : une seule est permise.` : 'Tu n\'as pas pris ton tour joker.'} ${PENALITE} secondes de plus.</p>` : ''}<dl><dt>Meilleur tour</dt><dd>${me.laps.length ? fmtTime(Math.min(...me.laps)) : '—'}</dd><dt>Le joker t'a coûté</dt><dd>${b.moi[0].n && b.moi[1].n ? `${vir(b.moi[0].t / b.moi[0].n - b.moi[1].t / b.moi[1].n)} s` : '—'}</dd>${prime}${caisse}</dl>`; A = [['redo', 'Rejouer'], ['saga-menu', 'Changer']];
    } else {
      const f = (s) => (s.n ? `${vir(s.t / s.n)} s` : '—'); t = place; sub = `${placeById(o.track).name}, ${racerById(o.car).name}`; L = arr(); D = `<h3 class="sub">Court ou long ?</h3><table class="tlg fork"><tr><th></th><th>Petite route</th><th>Grande route</th><th>Écart</th></tr>${out.bilan.map((b) => { const [c, l] = b.moi, [ec, el] = b.eux, z = c.n && l.n ? c.t / c.n - l.t / l.n : null; return `<tr><td>${esc(b.nom)}<small>${c.n ? `${c.n} fois la petite` : 'Jamais la petite'}${l.n ? `, ${l.n} fois la grande` : ''}</small></td><td>${f(c)}<small>eux ${f(ec)}</small></td><td>${f(l)}<small>eux ${f(el)}</small></td><td class="${z === null ? '' : z < 0 ? 'good' : 'ko'}">${z === null ? '' : gapTxt(z, 1)}</td></tr>`; }).join('')}</table><dl><dt>Meilleur tour</dt><dd>${me.laps.length ? fmtTime(Math.min(...me.laps)) : '—'}</dd>${prime}${caisse}</dl>`; A = [['redo', 'Rejouer'], ['saga-menu', 'Changer']];
    }
    this.set('res', `<div class="res"><div class="head"><h2>${t}</h2><p>${esc(sub)}</p></div><div class="plate scroll">${L}</div><div class="plate scroll">${D}${acts(A)}</div></div>`); this.plusHist?.();
  }
}
