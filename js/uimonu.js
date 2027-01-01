// Écrans des monuments : le choix, l'étape qui vient, et le point après chaque étape.
import { CoupeUI } from './uicoupe.js';
import { gapTxt } from './uimodes.js';
import { mapSvg } from './ui.js';
import { esc, fmtLong, fmtTime, ordinal } from './util.js';
import { racerById, raceStats } from './data/race.js';
import { placeById } from './data/places.js';
import { monuments, monumentDe, nomMonument, etapesM, lieuxM, compteM } from './data/monuments.js';
import { mesureCumul } from './cumul.js';
import { cleMonu, ecartRec, enCoursM, etapeDe, inscrireM, rangerM, sortirM } from './monument.js';
import * as M from './modes.js';
import * as K from './coupe.js';

const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, mesures = new Map(), cs = (t) => Math.floor(t * 100 + 1e-6) / 100;
const duree = (min) => (min < 1.5 ? 'une minute' : min < 60 ? `${Math.round(min)} minutes` : `${Math.floor(min / 60)} h ${String(Math.round(min % 60)).padStart(2, '0')}`);
export class MonuUI extends CoupeUI {
  monu(s = this.s.tt) { return monumentDe(s.mon) || monumentDe('trente'); }
  // ce que ça représente avec cette voiture
  mesureM(m, s) { const k = `${m.id}|${m.L.length}|${s.car}|${s.tuned ? JSON.stringify(M.tuneOf(this.app.pro, s.car)) : ''}`; let q = mesures.get(k); if (!q) { q = { km: 0, t: 0 }; for (const L of etapesM(m)) { const e = mesureCumul(L, raceStats(racerById(s.car), s.tuned ? M.tuneOf(this.app.pro, s.car) : {}, !!placeById(L[0]).big)); q.km += e.km; q.t += e.t; } mesures.set(k, q); } return q; }
  // --- préparer
  monuRows(s, n) {
    const p = this.app.pro, m = this.monu(s), E = etapesM(m), q = this.mesureM(m, s), c = enCoursM(p, m.id), r = p.monuR?.[cleMonu({ ...s, mon: m.id })];
    return `<div class="exos sem monu">${monuments().map((x) => { const e = enCoursM(p, x.id); return `<button data-a="mon" data-v="${x.id}" aria-pressed="${x.id === m.id}"><b>${esc(x.nom)}</b><small>${pl(x.L.length, 'circuit')}, ${pl(etapesM(x).length, 'étape')}</small>${e ? `<em>Étape ${etapeDe(e)} sur ${e.places.length}</em>` : ''}</button>`; }).join('')}</div>
      <p><b>${esc(m.dit)}</b></p><p>${q.km.toFixed(0)} km et environ ${duree(q.t / 60)} de conduite${n > 1 ? ' par personne' : ''}, en ${pl(E.length, 'étape')} de ${Math.max(...E.map((L) => L.length))} circuits au plus. Entre deux étapes, tu peux tout arrêter et reprendre un autre jour.${r ? ` Record avec cette voiture : <b>${fmtLong(r.t)}</b>, par ${esc(r.n)}.` : ''}</p>
      ${c ? `<div class="resume"><span>En cours : étape ${etapeDe(c)} sur ${c.places.length}, ${esc(racerById(c.car).name)}${c.players.length > 1 ? `, ${esc(c.players.map((e) => e.name).join(', '))}` : ''}. Les réglages du départ restent.</span><button class="btn alt" data-a="mon-efface" data-v="${m.id}">Effacer</button></div>` : ''}`;
  }
  monuGo(s) { const c = enCoursM(this.app.pro, this.monu(s).id); return c ? `Reprendre l'étape ${etapeDe(c)}` : 'Partir'; }
  reprise(c, go) { return c?.mon ? (this.s.tt.format === 'mon' && this.s.tt.mon === c.mon ? '' : `<div class="resume"><span>${esc(nomMonument(c.mon))} en cours : étape ${etapeDe(c)} sur ${c.places.length}</span><button class="btn go" data-a="mon-go" data-v="${c.mon}">Reprendre</button></div>`) : super.reprise(c, go); }
  launchMode() {
    const s = this.cur, A = this.app, p = A.pro; if (this.m !== 'tt' || s.format !== 'mon') return super.launchMode(); const m = this.monu(s); if (enCoursM(p, m.id)) { A.sound.ui('click'); sortirM(p, m.id); A.savePro(); this.reprendreC(); return; }
    A.sound.ui('click'); A.libererChrono(); p.chrono = M.newChrono({ car: s.car, tuned: s.tuned, boost: s.boost !== false, conduite: s.conduite, reverse: !!s.reverse, portes: !!s.portes, laps: 1, places: lieuxM(m), mon: m.id, robots: this.robotsDe(s, s.players), players: s.players === 1 ? [A.me().name] : Array.from({ length: s.players }, (_, i) => p.names[i] ?? `Joueur ${i + 1}`), seed: (Math.random() * 1e9) | 0 }); A.savePro(); this.debutC();
  }

  // --- en route
  lieuDit(c, k = c.round) { if (!c.mon) return super.lieuDit(c, k); const L = placeById(c.places[k])?.cumul || [c.places[k]], n = (id) => placeById(id)?.name || ''; return L.length > 1 ? `${n(L[0])} – ${n(L.at(-1))}` : n(L[0]); }
  // avant une étape : ce qu'on va traverser, et le classement général
  avantEtape(c) {
    if (!c.mon) return ''; const q = compteM(c.places, c.round), L = placeById(c.places[c.round])?.cumul || [], d = c.players.length === 1 ? ecartRec(this.app.pro, c, 0, c.round) : null, H = c.round ? K.cumulTable(c, c.round) : [];
    return `<ol class="etm">${L.map((id, i) => `<li value="${q.avant + i + 1}">${mapSvg(id)}<span>${q.avant + i + 1}. ${esc(placeById(id).name)}</span></li>`).join('')}</ol>${d !== null ? `<p>${d < 0 ? 'En avance' : 'En retard'} sur le record : <b class="${d < 0 ? 'good' : 'ko'}">${gapTxt(d)}</b></p>` : ''}${H.length > 1 ? `<h3 class="sub">Classement général</h3>${this.generalM(c, H)}` : H.length ? `<p>Temps total : <b>${fmtLong(H[0].time)}</b></p>` : ''}`;
  }
  generalM(c, H) { return `<table>${H.map((e) => `<tr class="${c.players.length === 1 && !e.i ? 'me' : ''}"><td>${e.pos}</td><td><i class="dot" style="background:${this.teinte(c, e.i)}"></i></td><td>${esc(e.name)}</td><td>${e.pos === 1 ? fmtLong(e.time) : gapTxt(e.time - H[0].time)}${e.nul ? '*' : ''}</td></tr>`).join('')}</table>${H.some((e) => e.nul) ? '<p class="petit">* Une étape pas finie compte le plus mauvais temps, plus 60 secondes.</p>' : ''}`; }
  chronoRound() {
    const c = this.app.cc(); if (!c.mon) { super.chronoRound(); return; } const p = this.app.pro, n = c.places.length, fin = c.round >= n - 1, T = K.roundTable(c), H = K.cumulTable(c, c.round + 1), seul = c.players.length === 1, moi = H.find((e) => !e.i), q = compteM(c.places, c.round + 1), rec = fin ? inscrireM(p, c) : null, d = seul && !fin ? ecartRec(p, c, 0, c.round + 1) : null; if (fin) this.app.savePro();
    const t = !fin ? `Étape ${c.round + 1} sur ${n}` : rec?.neuf && seul ? 'Nouveau record !' : seul ? (moi.pos === 1 ? 'Le monument est à toi !' : `${ordinal(moi.pos)} au bout`) : H[1]?.pos === 1 ? 'Égalité en tête !' : `${esc(H[0].name)} l'emporte`, sub = !fin ? `${q.avant} circuits faits, ${q.tous - q.avant} à venir${d === null ? '' : `. ${d < 0 ? 'En avance' : 'En retard'} sur le record : ${gapTxt(d)}`}` : `${esc(nomMonument(c.mon))}, ${q.tous} circuits${seul && !moi.nul ? ` en ${fmtLong(moi.time)}` : ''}${c.rep ? `, ${pl(c.rep, 'étape')} recommencée${c.rep > 1 ? 's' : ''}` : ''}${rec?.old ? `. Ancien record : ${fmtLong(rec.old.t)}` : ''}`;
    this.set('round', `<div class="res"><div class="head"><h2>${t}</h2><p>${sub}</p></div>
      <div class="plate scroll"><h3 class="sect">${esc(this.lieuDit(c))}</h3><table>${T.map((e) => `<tr class="${seul && !e.i ? 'me' : ''}"><td>${e.pos}</td><td><i class="dot" style="background:${this.teinte(c, e.i)}"></i></td><td>${esc(e.name)}${this.ratT(c, e)}</td><td>${e.time === null ? 'Pas fini' : e.pos === 1 ? fmtTime(e.time) : gapTxt(cs(e.time) - cs(T[0].time))}</td></tr>`).join('')}</table></div><div class="plate scroll"><h3 class="sect">${fin ? 'Classement final' : 'Classement général'}</h3>${this.generalM(c, H)}</div>
      <div class="plate pied"><div class="acts">${fin ? '<button class="btn go" data-f data-a="chrono-end">Terminer</button>' : '<button class="btn go" data-f data-a="chrono-next">Étape suivante</button><button class="btn" data-a="mon-pause" data-back>Continuer plus tard</button>'}<button class="btn alt" data-a="chrono-again">Recommencer l'étape</button></div></div></div>`);
  }
  async act(a, v, b) {
    const A = this.app, p = A.pro, snd = (k = 'click') => A.sound.ui(k); switch (a) {
      case 'mon': snd('move'); this.s.tt.mon = v; this.keep(); this.setup(); return;
      case 'mon-go': snd(); this.m = 'tt'; if (sortirM(p, v)) { A.savePro(); this.reprendreC(); } return;
      // l'étape est faite : la suivante attendra
      case 'mon-pause': snd(); if (p.chrono?.mon) { A.etapeFaite(); rangerM(p); A.savePro(); } this.setup('tt'); return;
      case 'mon-efface': if (!b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Vraiment ?'; snd(); return; } snd('no'); if (sortirM(p, v)) A.dropChrono(); A.savePro(); this.setup(); return;
    } return super.act(a, v, b);
  }
}
