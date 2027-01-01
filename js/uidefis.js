// Écrans des défis au volant des vraies voitures : battre un vrai temps, refaire un exploit, et le classement de toutes les voitures sur un circuit.
import { ColsUI } from './uicols.js';
import { TITRE } from './uiparties.js';
import { mapSvg } from './ui.js';
import { gapTxt } from './uimodes.js';
import { esc, money, fmtTime, ordinal } from './util.js';
import { racerById, raceStats, ALL, CLASSES } from './data/race.js';
import { placeById } from './data/places.js';
import { EXPLOITS, exploitDe } from './data/exploits.js';
import { PRIME_M } from './data/moments.js';
import { dire } from './moments.js';
import * as M from './modes.js';
import * as V from './vrais.js';

Object.assign(TITRE, { vrai: 'Bats le vrai temps', rapide: 'La plus rapide ici ?', exploits: 'Une voiture, un exploit' });
const MODES_D = ['vrai', 'rapide', 'exploits'], DEF = { vrai: { id: 'mans-r18' }, rapide: { place: 'spa', car: 'f499', cl: 'tout', reverse: false }, exploits: { car: 'mini' } }, pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, mil = (t) => `${Math.floor(Math.round(t * 1000) / 60000)}:${((Math.round(t * 1000) % 60000) / 1000).toFixed(3).padStart(6, '0')}`;
export function cleanDefi(k, s) {
  const o = { ...DEF[k], ...(s && typeof s === 'object' ? s : {}) }; if (k === 'vrai') return { id: V.vraiById(o.id) ? o.id : DEF.vrai.id }; if (k === 'exploits') return { car: exploitDe(o.car) ? o.car : DEF.exploits.car };
  return { place: placeById(o.place) ? o.place : DEF.rapide.place, car: racerById(o.car) ? o.car : DEF.rapide.car, cl: o.cl === 'tout' || CLASSES[o.cl] ? o.cl : 'tout', reverse: !!o.reverse };
}
// toutes les voitures sur un circuit, de la plus rapide à la plus lente, pilotées à la perfection et sans boost
const RANGS = new Map();
export function rangs(T, cle, big) { if (!RANGS.has(cle)) { if (RANGS.size > 12) RANGS.clear(); RANGS.set(cle, ALL.map((c) => ({ c, t: V.idealV(T, raceStats(c, {}, big)) })).filter((e) => Number.isFinite(e.t)).sort((a, b) => a.t - b.t)); } return RANGS.get(cle); }
const points = (p, n = 4) => `<span class="ets" aria-label="${p} sur ${n}">${Array.from({ length: n }, (_, i) => `<i class="${i < p ? 'on' : ''}"></i>`).join('')}</span>`;
const FAM = [['cote', 'Course de côte', ['montagne']], ['rallye', 'Rallye', ['rallye']], ['raid', 'Rallye-raid', ['raid']], ['piste', 'Endurance et GT', ['endu', 'gt']], ['tourisme', 'Tourisme', ['tourisme']], ['petites', 'Petites sportives', ['petites']], ['popu', 'Populaires', ['popu']], ['motos', 'Motos de course', ['motos']], ['gend', 'Gendarmerie', ['route']], ['glace', 'Trophée sur glace', ['glace']], ['f1', 'Formule 1', ['f1']]];

export class DefisUI extends ColsUI {
  constructor(app) { super(app); const o = app.opts.parties || {}; for (const k of MODES_D) this.x[k] = cleanDefi(k, o[k]); }
  relire() { super.relire(); if (this.s) for (const k of MODES_D) this.x[k] = cleanDefi(k, this.x[k]); }
  cats() { return this.m === 'rapide' ? ['f1', 'legende', 'perdu', 'rue', 'col', 'vraie', 'cote', 'rallye', 'rx', 'raid', 'glace', 'ferraille', 'dur', 'mini', 'perso'] : super.cats(); }
  setup(m = this.m) { if (!MODES_D.includes(m)) return super.setup(m); this.m = m; this['d_' + m](this.cur); }

  // --- bats le vrai temps
  d_vrai(s) {
    const v = V.vraiById(s.id), p = this.app.pro, e = p.vrais?.[v.id], c = racerById(v.car), L = placeById(v.lieu), col = M.route(v.lieu); this.app.previewPure(v.car);
    const reste = V.PALIERS_V.map(([k, g], i) => `<li class="${(e?.p | 0) > i ? 'ok' : ''}"><span>${V.DIT_V[i]} <small>${i < 3 ? `${fmtTime(v.t * k)} ou mieux` : `moins de ${mil(v.t)}`}</small></span><em>${(e?.p | 0) > i ? 'Fait' : money(g)}</em></li>`).join('');
    this.side('setup', TITRE.vrai, `<div class="where">${mapSvg(L.vrai || v.lieu)}<div><h3>${esc(L.name)}</h3><p>${esc(c.name)}</p></div></div>
      <dl class="recs"><dt>${esc(v.qui)}, ${v.an}</dt><dd>${mil(v.t)}<small>${esc(v.quand)}</small></dd>${e ? `<dt>Toi</dt><dd class="${e.t < v.t ? 'good' : ''}">${mil(e.t)}<small>${gapTxt(e.t - v.t, 3)} s</small></dd>` : ''}</dl><p>${esc(v.txt)}</p>
      <ul class="crit">${reste}</ul><p class="petit">${col ? 'Une montée, et le fantôme du vrai pilote devant toi' : 'Dix tours, et seul le meilleur compte. Le fantôme du vrai pilote roule avec toi'}. Pas de boost : il n'en avait pas. Le tracé est à l'échelle, et la voiture tient la route comme la vraie.</p>${this.camRow(true)}
      <h3 class="sub">Les chronos <small>${V.battus(p)} battu${V.battus(p) > 1 ? 's' : ''} sur ${V.VRAIS.length}</small></h3><div class="exos arc mom">${V.VRAIS.map((q) => `<button data-a="set" data-v="id:${q.id}" aria-pressed="${q.id === v.id}"><b>${esc(placeById(q.lieu).name)}</b><small>${esc(racerById(q.car).name)}, ${fmtTime(q.t)}</small>${points(p.vrais?.[q.id]?.p | 0)}</button>`).join('')}</div>`, this.acts(col ? 'Monter' : 'En piste'));
  }

  // --- une voiture, un exploit
  d_exploits(s) {
    const m = exploitDe(s.car), c = racerById(s.car), p = this.app.pro, D = p.moments || {}, v = D[m.id] | 0, n = EXPLOITS.filter((q) => D[q.id] & 1).length, x = EXPLOITS.filter((q) => D[q.id] & 2).length; this.app.previewPure(s.car);
    this.side('setup', TITRE.exploits, `<div class="where">${mapSvg(m.lieu)}<div><h3>${esc(m.titre)}</h3><p>${esc(c.name)}, ${esc(placeById(m.lieu).name)}</p></div></div><p>${esc(m.txt)}</p><p class="fait"><b>En vrai.</b> ${esc(m.fait)}</p>
      <ul class="crit"><li class="${v & 1 ? 'ok' : ''}"><span>${dire(m.but)}</span><em>${v & 1 ? 'Fait' : money(PRIME_M[0])}</em></li><li class="${v & 2 ? 'ok' : ''}"><span>L'exploit : ${dire(m.plus)[0].toLowerCase()}${dire(m.plus).slice(1)}</span><em>${v & 2 ? 'Fait' : money(PRIME_M[1])}</em></li></ul>${this.camRow(true)}
      <h3 class="sub">Toutes les voitures <small>${n} sur ${EXPLOITS.length}, ${pl(x, 'exploit')}</small></h3>${FAM.map(([, t, K]) => `<h4 class="fam">${t}</h4><div class="exos arc mom">${EXPLOITS.filter((q) => K.includes(racerById(q.car).cls)).map((q) => `<button data-a="set" data-v="car:${q.car}" aria-pressed="${q.car === s.car}"><b>${esc(racerById(q.car).name)}</b><small>${esc(q.titre)}</small>${points((D[q.id] & 1) + ((D[q.id] >> 1) & 1), 2)}</button>`).join('')}</div>`).join('')}`, this.acts('Prendre le volant'));
  }

  // --- la plus rapide ici ?
  d_rapide(s) {
    const P = placeById(s.place), big = !!P.big, T = this.app.track(s.place, s.reverse), L = rangs(T, `${s.place}|${s.reverse}`, big), C = Object.keys(CLASSES).filter((k) => L.some((e) => e.c.cls === k)), cl = C.includes(s.cl) ? s.cl : 'tout', F = cl === 'tout' ? L : L.filter((e) => e.c.cls === cl), t0 = F[0].t, me = F.findIndex((e) => e.c.id === s.car), R = (c) => M.recOf(this.app.pro, { track: s.place, car: c.id, reverse: s.reverse, boost: false }).lap || M.recOf(this.app.pro, { track: s.place, car: c.id, reverse: s.reverse }).lap; this.app.previewPure(s.car);
    const c = racerById(s.car), i = L.findIndex((e) => e.c.id === s.car), rec = R(c), pire = F[F.length - 1].t;
    this.side('setup', TITRE.rapide, `${this.placeBtn(s.place)}<p>${L.length} voitures, pilotées à la perfection et sans boost. ${esc(L[0].c.name)} l'emporte en ${fmtTime(L[0].t)}.</p>${this.fieldRow('Sens', this.chips('reverse', M.route(s.place) ? [[false, 'Montée'], [true, 'Descente']] : [[false, 'Normal'], [true, 'Inverse']], s.reverse))}
      <div class="chips cls une">${[['tout', 'Toutes'], ...C.map((k) => [k, CLASSES[k].name])].map(([k, n]) => `<button data-a="set" data-v="cl:${k}" aria-pressed="${k === cl}">${n}</button>`).join('')}</div>
      ${i >= 0 ? `<dl class="recs"><dt>${esc(c.name)}</dt><dd>${ordinal(i + 1)}<small>${fmtTime(L[i].t)}${rec ? `, et toi ${fmtTime(rec.t)}` : ', tu n\'as pas encore de temps ici avec elle'}</small></dd></dl>` : ''}
      <ol class="rang">${F.map((e, k) => { const r = R(e.c); return `<li class="${k === me ? 'on' : ''}"><button data-a="rg-car" data-v="${e.c.id}" aria-pressed="${k === me}"><i>${k + 1}</i><b>${esc(e.c.name)}</b><u style="width:${(8 + 92 * (pire > t0 ? (pire - e.t) / (pire - t0) : 1)).toFixed(1)}%"></u><em>${k ? gapTxt(e.t - t0, e.t - t0 < 100 ? 2 : 0) : fmtTime(e.t)}</em>${r ? `<small>Toi ${fmtTime(r.t)}</small>` : ''}</button></li>`; }).join('')}</ol>`, `<button class="btn go" data-f data-a="launch">Rouler avec elle</button><button class="btn alt" data-a="title" data-back>Retour</button>`);
    const z = this.el.querySelector('.chips.une'), b = z?.querySelector('[aria-pressed=true]'); if (b) z.scrollLeft += b.getBoundingClientRect().left - z.getBoundingClientRect().left - z.clientWidth / 3;
  }

  launchMode() {
    const A = this.app, s = this.cur; if (!MODES_D.includes(this.m)) return super.launchMode(); A.sound.ui('click'); this.keep(); if (this.m === 'exploits') return A.startMoment(exploitDe(s.car).id, 'exploits');
    if (this.m === 'vrai') { const v = V.vraiById(s.id); return A.startTT({ kind: 'tt', vrai: v.id, track: v.lieu, car: v.car, laps: 10, reverse: false, tuned: false, boost: false }); }
    return A.startTT({ kind: 'tt', track: s.place, car: s.car, laps: 3, reverse: s.reverse, tuned: false, boost: false });
  }
  act(a, v, b) { if (a === 'rg-car') { this.app.sound.ui('move'); this.cur.car = v; this.keep(); const q = this.el.querySelector('.side .scroll'), y = q?.scrollTop || 0; this.setup(); const z = this.el.querySelector('.side .scroll'); if (z) z.scrollTop = y; return; } return super.act(a, v, b); }

  loading(o) {
    super.loading(o); if (!o.vrai) return; const v = V.vraiById(o.vrai), P = this.el.querySelectorAll('.load p'), h = this.el.querySelector('.load h2'); if (h) { h.textContent = mil(v.t); h.classList.remove('lg'); } if (P[0]) P[0].textContent = `${v.qui}, ${v.an}, ${racerById(v.car).name}. ${placeById(v.lieu).name}.`; if (P[1]) P[1].textContent = v.txt;
  }
  ttResults(o, run, rec, race, ana = null, bc = null) {
    super.ttResults(o, run, rec, race, ana, bc); if (!o.vrai) return; const v = V.vraiById(o.vrai), e = this.app.pro.vrais?.[v.id], q = (s) => this.el.querySelector(s), t = run.best, gain = this.app.tt?.gainV | 0, n = e?.p | 0, nx = V.PALIERS_V[n];
    const h = q('.res .head h2'), m = q('.res .medals'), d = q('.res dl'); if (h) h.textContent = !t ? 'Pas de temps' : t < v.t ? `Plus vite que ${v.qui.split(' ').pop()} !` : `${gapTxt(t - v.t, 2)} s`; const w = q('.res .head p'); if (w) w.textContent = `${placeById(v.lieu).name}, ${racerById(v.car).name}, ${v.qui} en ${v.an} : ${mil(v.t)}`;
    if (m) m.innerHTML = V.PALIERS_V.map(([k], i) => `<span class="m${[2, 1, 1, 0][i]} ${n > i ? 'on' : ''}"><b>${V.DIT_V[i]}</b>${fmtTime(v.t * k)}</span>`).join('');
    if (d && t) d.insertAdjacentHTML('afterbegin', `<dt>${esc(v.qui)}, ${v.an}</dt><dd>${mil(v.t)}</dd><dt class="${t < v.t ? 'good' : ''}">Ton meilleur ${M.route(o.track) ? 'temps' : 'tour'}</dt><dd class="${t < v.t ? 'good' : ''}">${mil(t)}<small>&nbsp;${gapTxt(t - v.t, 3)}</small></dd>${gain ? `<dt>Prime</dt><dd>${money(gain)}</dd>` : ''}${nx && n < 4 ? `<dt>Prochain palier</dt><dd>${fmtTime(v.t * nx[0])}</dd>` : ''}`);
  }
}
