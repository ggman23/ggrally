// Écrans du record de vitesse : la préparation sur le sel, puis la feuille des chronométreurs.
import { esc, money } from './util.js';
import { racerById } from './data/race.js';
import { PREPA_SEL, ENGINS_SEL, VRAIS_RECORDS, PONTS, ELANS, HEURES_SEL } from './data/sel.js';
import { fiche, choixSel, prepaDe, meilleure, rangVrai, nbK, ideal, Lanceur } from './record.js';
import { cleRecord } from './pilotage.js';

const MED = ['Or', 'Argent', 'Bronze'], nb = (n) => Math.round(n).toLocaleString('fr-FR');
const medailles = (M, m = -1) => `<div class="medals">${M.map((k, i) => `<span class="m${i} ${m >= 0 && m <= i ? 'on' : ''}"><b>${MED[i]}</b>${k} km/h</span>`).join('')}</div>`;
// les vrais, avec sa propre ligne au milieu
const echelle = (v, nom) => { const L = [...VRAIS_RECORDS.map(([k, n, a, q]) => [k, `${esc(n)}<small>${a}, ${esc(q)}</small>`]), ...(v ? [[v, `Toi<small>${esc(nom)}</small>`, 1]] : [])].sort((a, b) => b[0] - a[0]); return `<table class="tlg vrai">${L.map((e) => `<tr class="${e[2] ? 'me' : ''}"><td>${e[1]}</td><td>${nbK(e[0])} km/h</td></tr>`).join('')}</table>`; };
const resume = (car, p) => { const f = fiche(car), L = new Lanceur(car, p), P = (f.P * (L.P / f.P)) / 735.5 / 0.86; return `${nb(L.m)} kg pilote à bord, ${nb(P)} ch. Au régime maxi sur le dernier rapport : ${nb(f.v * PONTS[p.pont] * 3.6)} km/h. Elle ne peut pas aller plus vite que ça.`; };
export function prepRecord(ui, s) {
  const car = racerById(s.car), p = prepaDe(car, s), B = meilleure(car, p.elan), b = ui.app.pro.best[cleRecord({ jeu: 'record', car: s.car, prepa: p })], n = (v) => `${nbK(v.v)} km/h`;
  const ligne = (k) => { const L = choixSel(car, k), q = L.find((e) => e[0] === p[k]); if (L.length < 2) return ''; return ui.fieldRow(PREPA_SEL[k][0], ui.chips(k, L.map((e) => [e[0], e[1]]), p[k]), q?.[2] || ''); };
  ui.side('setup', 'Record de vitesse', `<p>Un lac salé, une ligne noire. Tu t'élances, un kilomètre est chronométré, puis tu refais tout dans l'autre sens : seule la moyenne des deux compte.</p>${ui.carBtn(s.car)}<div class="chips engs">${ENGINS_SEL.map((e) => `<button data-a="set" data-v="car:${e.id}" aria-pressed="${s.car === e.id}">${esc(e.name)}</button>`).join('')}</div>${car.seul ? `<p>${esc(car.blurb)}</p>` : '<p class="petit">Deux engins de record, qui ne roulent que sur le sel.</p>'}${medailles(B.M)}${b ? `<dl class="recs"><dt>Ton record avec ${esc(car.name)}</dt><dd>${n(b)}<small>élan de ${ELANS[p.elan][0]}</small></dd></dl>` : ''}
    <h3 class="sub">Préparation</h3>${['heure', 'elan', 'pont', 'aero', 'lest', 'pneus', 'jus', 'radia'].map(ligne).join('')}<p class="mot">${resume(car, p)}</p>${ui.camRow('camSel')}
    <ol class="pas"><li><b>Les gaz se dosent.</b> Tiens l'accélérateur : la pédale s'enfonce peu à peu. Au-dessus du trait, les roues patinent, et la caisse part.</li><li><b>La ligne noire.</b> Le vent te pousse : corrige par petites touches. Hors de la bande préparée, le sel freine.</li><li><b>La chaleur.</b> Moteur et pneus chauffent. Dans le rouge, tu perds de la puissance, puis tout.</li><li><b>La bouteille.</b> Six secondes par passage : ouvre-la juste avant le kilomètre.</li></ol>
    <h3 class="sub">Les vrais, pour comparer</h3>${echelle(b?.v, car.name)}`, ui.acts('Sur le sel'));
}
export const attenteRecord = (j) => { const p = prepaDe(racerById(j.car), j.prepa); return `${HEURES_SEL[p.heure].nom}, élan de ${ELANS[p.elan][0]}`; };
export function resRecord(ui, o, r, out) {
  const j = o.jeu, g = r.rules.game, d = r.rules.done, car = racerById(j.car), P = g.passes, q = (k) => PREPA_SEL[k][1].find((e) => e[0] === g.prepa[k])?.[1].toLowerCase(), R = rangVrai(out.v || 0); const t = out.v ? `${nbK(out.v)} km/h${out.m >= 0 ? `, ${MED[out.m].toLowerCase()} !` : ''}` : d?.title || 'Tentative arrêtée', sub = out.v ? `${car.name}, moyenne des deux sens${out.rec ? ', nouveau record' : ''}` : d?.sub || car.name;
  const L = `${medailles(out.M, out.m)}<table class="tlg vrai">${P.map((e, i) => `<tr><td>${i ? 'Retour' : 'Aller'}</td><td>${nbK(e.v)} km/h<small>pointe ${nb(e.maxi)} km/h${e.bornes.length ? `, aux bornes ${e.bornes.map(nb).join(', ')}` : ''}</small></td><td>${e.t.toFixed(3).replace('.', ',')} s</td></tr>`).join('') || '<tr><td>Aucun passage mesuré</td></tr>'}</table>${g.conseil() ? `<p class="mot">${g.conseil()}</p>` : ''}<h3 class="sect">Face aux vrais</h3>${echelle(out.v, car.name)}`;
  const C = `<dl>${out.v ? `<dt>Moyenne</dt><dd>${nbK(out.v)} km/h</dd>` : ''}${out.old ? `<dt>${out.rec ? 'Ancien record' : 'Ton record'}</dt><dd>${nbK(out.old.v)} km/h</dd>` : ''}${out.v && R.suivant ? `<dt>Prochain à battre</dt><dd>${esc(R.suivant[1])}, ${nbK(R.suivant[0])} km/h</dd>` : ''}${out.prize ? `<dt>Prime</dt><dd>${money(out.prize)}</dd>` : ''}<dt>Préparation</dt><dd>${q('heure')}, pont ${q('pont')}, ${q('aero')}, pneus ${q('pneus')}${g.prepa.lest ? `, ${g.prepa.lest} kg de lest` : ''}</dd></dl>`;
  return { t, sub, L, R: C };
}
export { ideal };
