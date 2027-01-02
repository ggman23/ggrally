// Écrans de la progression : le carnet de bord d'une voiture, les trophées et les défis des circuits.
import { GrandesUI } from './uigrandes.js';
import { mapSvg } from './ui.js';
import { esc, money } from './util.js';
import * as K from './carnet.js';
import * as T from './trophees.js';
import { SUCCES, FAMS, RANGS, PRIMES, PALIERS_T } from './data/trophees.js';
import { CATS, placeById, placesOf } from './data/places.js';
import { racerById } from './data/race.js';
import { JANTES, NEONS } from './data/pieces.js';
import * as A from './atelier.js';
import { icone } from './uigarage.js';

const pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, nb = (v, d = 0) => v.toLocaleString('fr-FR', { maximumFractionDigits: d }), jour = (s) => new Date(s * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
const COUPE = '<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M14 6h20v5h7c0 9-3 14-10 15-1 4-3 6-5 7v5h7v5H15v-5h7v-5c-2-1-4-3-5-7C10 25 7 20 7 11h7zM11 15c0 3 2 6 4 6.500V15zM37 15h-4v6.500c2-.5 4-3.500 4-6.500z"/></svg>';
export const pts3 = (v) => `<span class="ets d3" aria-label="${(v & 1) + ((v >> 1) & 1) + ((v >> 2) & 1)} défis sur 3">${[0, 1, 2].map((i) => `<i class="${v & (1 << i) ? 'on' : ''}"></i>`).join('')}</span>`;
const barre = (k) => `<u class="xpb"><i style="width:${Math.round(100 * k)}%"></i></u>`;

export class ProgresUI extends GrandesUI {
  constructor(app) { super(app); this.tr = { tab: 'succes', cat: 'ferraille', id: null }; }

  // trois points sous chaque circuit, dans le choix du lieu
  pts3(id) { return T.defisDe(id).length ? pts3(T.etatD(this.app.pro, id)) : ''; }

  // --- dans le bilan d'une course
  progres({ auto, xp, d, T: L }) {
    const a = [...this.el.querySelectorAll('.res .plate .acts')].pop() || [...this.el.querySelectorAll('.plate .acts')].pop(); if (!a) return; const S = L.filter((e) => e.k === 'succes'), H = [];
    if (xp) { const n = xp.n1, haut = n > xp.n0; H.push(`<div class="ann xp ${haut ? 'fini' : ''}"><b>${esc(auto.name)}, niveau ${n}</b><span>+${xp.gain} d'expérience${xp.L.length > 1 ? ` : ${xp.L.map(([q, v]) => `${esc(q[0].toLowerCase() + q.slice(1))} ${v}`).join(', ')}` : ''}</span>${barre(K.part(xp.x))}${xp.choix ? `<button class="btn" data-a="g-carnet" data-v="${auto.id}">Choisir son talent</button>` : ''}</div>`); }
    if (d) H.push(`<div class="ann fini"><b>${d.neuf.length > 1 ? 'Défis du circuit' : 'Défi du circuit'} ${pts3(d.v)}</b><span>${d.neuf.map(esc).join(', ')}. ${money(d.prime)}</span></div>`);
    for (const e of S.slice(0, 3)) H.push(`<div class="ann suc r${e.s.r}">${COUPE}<b>${esc(e.s.nom)}</b><span>${esc(e.s.d)}. ${money(e.prime)}</span></div>`); if (S.length > 3) H.push(`<p class="petit">Et ${pl(S.length - 3, 'autre')} succès, dans les Trophées.</p>`); for (const e of L.filter((q) => q.k === 'palier')) H.push(`<div class="ann fini"><b>${esc(e.q.nom)}</b><span>${e.q.n} succès : à poser depuis la peinture de tes voitures</span></div>`);
    a.insertAdjacentHTML('beforebegin', H.join(''));
  }

  // --- carnet de bord
  g_voitures(p) { const R = super.g_voitures(p), c = this.sienne; if (c) R[1] = R[1].replace(/(<button class="btn" data-a="g-peinture">)/, `<button class="btn ${K.aChoisir(c).length ? 'pt' : ''}" data-a="g-carnet">Carnet</button>$1`); return R; }
  carnet() {
    const c = this.sienne; if (!c) { this.mongarage('voitures'); return; } const v = c.vie || K.neuve(), n = K.niveauDe(c), d = this.montre(c, true), nx = K.PALIERS[n], choix = K.aChoisir(c);
    this.cadre('carnet', 'Carnet de bord', this.fiche3(d, `Niveau ${n}, ${nb(v.km)} km ensemble`), `<div class="xpt"><b>Niveau ${n}</b>${barre(K.part(v.x))}<span>${n >= K.NMAX ? 'Tout en haut. Elle ne te doit plus rien.' : `Encore ${nb(nx - v.x)} d'expérience avant le niveau ${n + 1}`}</span></div>
      <div class="cbr">${[[nb(v.km), 'km'], [v.n, v.n > 1 ? 'sorties' : 'sortie'], [v.v, v.v > 1 ? 'victoires' : 'victoire'], [v.p, v.p > 1 ? 'podiums' : 'podium'], [v.li.length, v.li.length > 1 ? 'lieux' : 'lieu'], [v.vm || '—', 'km/h, sa pointe']].map(([a, b]) => `<div><b>${a}</b><small>${b}</small></div>`).join('')}</div>
      <h3 class="sub">Talents <small>${choix.length ? 'à toi de choisir, et c\'est définitif' : 'un choix tous les deux niveaux'}</small></h3><div class="tal">${K.TALENTS.map((t, i) => { const pris = v.tal[i], ok = n >= t.n; return `<div class="${ok ? '' : 'lock'}"><em>${t.n}</em>${t.c.map((q, k) => `<button data-a="g-talent" data-v="${i}${k}" ${ok && !Number.isInteger(pris) ? '' : 'disabled'} aria-pressed="${pris === k}"><b>${q.nom}</b><small>${q.t}</small></button>`).join('')}</div>`; }).join('')}</div>
      <h3 class="sub">Souvenirs</h3>${v.j.length ? `<ul class="souv">${v.j.slice().reverse().map((e) => `<li><time>${jour(e[0])}</time><span>${esc(K.raconter(e))}</span></li>`).join('')}</ul>` : '<p class="mot">Pas encore de souvenir. Emmène-la quelque part : l\'expérience vient en roulant, en finissant et en gagnant, dans tous les modes sauf la carrière.</p>'}`, { back: 'garage', bas: `${A.roulante(c) ? '<button class="btn go" data-f data-a="g-rouler">Rouler</button>' : ''}<button class="btn" data-a="g-atelier">Atelier</button>` });
  }
  // les décorations de palier restent fermées tant qu'elles ne sont pas gagnées
  peinture(...q) {
    super.peinture(...q); const p = this.app.pro, L = [['g-look', 'jante:', 'jante', JANTES], ['g-look', 'neon:', 'neon', NEONS], ['g-stk', 'k:', 'st', null]]; for (const [a, pre, g] of L) for (const b of this.el.querySelectorAll(`[data-a="${a}"][data-v^="${pre}"]`)) { const v = b.dataset.v.slice(pre.length); if (!T.ouverteT(p, g, v)) { const s = PALIERS_T.find((e) => e.k[0] === g && e.k[1] === v); b.disabled = true; b.classList.add('ferme'); b.title = `${s.nom} : à partir de ${s.n} succès`; b.setAttribute('aria-label', b.title); } }
  }

  // --- trophées
  trophees(tab = this.tr.tab) {
    const tr = this.tr, p = this.app.pro, k = this.app.career; tr.tab = tab; const neufs = T.verifierT(p, k); if (neufs.length) { this.app.savePro(); this.app.sound.ui('buy'); } const n = T.nbSucces(p), D = T.totalD(p), nx = PALIERS_T.find((q) => q.n > n);
    this.set('trophees', `<div class="famv trov"><div class="whead"><div><h2>Trophées</h2><p>${n} succès sur ${SUCCES.length}, ${D.n} défis de circuit sur ${D.sur * 3}</p></div><div class="acts">${[['succes', 'Succès'], ['circuits', 'Circuits'], ['dons', 'Récompenses']].map(([q, t]) => `<button class="btn ${q === tab ? 'la' : 'alt'}" data-a="tro" data-v="${q}" aria-pressed="${q === tab}">${t}</button>`).join('')}<button class="btn" data-f data-a="title" data-back>Retour</button></div></div>
      <div class="scroll trb">${this['tro_' + tab](p, k, n, nx)}</div></div>`);
  }
  tro_succes(p, k) {
    const c = T.contexte(p, k), ok = p.tro.ok; return Object.entries(FAMS).map(([f, nom]) => { const L = SUCCES.filter((s) => s.f === f), g = L.filter((s) => ok[s.id]).length; return `<h3>${nom} <small>${g} sur ${L.length}</small></h3><div class="suc-g">${L.map((s) => { const v = T.valeur(s, c), fait = ok[s.id]; return `<div class="su r${s.r} ${fait ? 'on' : ''}">${COUPE}<div><b>${esc(s.nom)}</b><span>${esc(s.d)}</span>${fait ? `<small>Gagné le ${jour(fait)}</small>` : s.but > 1 ? `${barre(v / s.but)}<small>${nb(Math.floor(v * 10) / 10, 1)} sur ${nb(s.but)}${s.u ? ` ${s.u}` : ''}</small>` : `<small>${RANGS[s.r]}, ${money(PRIMES[s.r])}</small>`}</div></div>`; }).join('')}</div>`; }).join('');
  }
  tro_circuits(p) {
    const tr = this.tr, L = placesOf(tr.cat), sel = L.find((q) => q.id === tr.id), v = sel ? T.etatD(p, sel.id) : 0; return `<div class="chips cls">${T.CATS_D.map((c) => { const Q = placesOf(c), n = Q.filter((q) => T.etatD(p, q.id) === 7).length; return `<button data-a="tro-cat" data-v="${c}" aria-pressed="${c === tr.cat}">${CATS[c]} <small>${n}/${Q.length}</small></button>`; }).join('')}</div>
      ${sel ? `<div class="plate dsel">${mapSvg(sel.id)}<div><h2>${esc(sel.name)}</h2><ul class="crit">${T.defisDe(sel.id).map((t, i) => `<li class="${v & (1 << i) ? 'ok' : ''}"><span class="ets"><i class="${v & (1 << i) ? 'on' : ''}"></i></span><span>${esc(t)}</span><em>${v & (1 << i) ? 'Fait' : money(T.PRIME_D[i])}</em></li>`).join('')}</ul><div class="acts"><button class="btn go" data-a="tro-la" data-v="${sel.cat === 'fourche' ? 'fourche' : 'gp'}">Y courir</button><button class="btn" data-a="tro-la" data-v="tt">Au chrono</button></div></div></div>` : `<p class="trp">Trois défis par circuit, toujours les mêmes. Le trio complet rapporte ${money(T.PRIME_T)} de plus. Touche un circuit pour lire les siens.</p>`}
      <div class="dgr">${L.map((q) => `<button class="card" data-a="tro-lieu" data-v="${q.id}" aria-pressed="${q.id === tr.id}">${mapSvg(q.id)}<b>${esc(q.name)}</b>${pts3(T.etatD(p, q.id))}</button>`).join('')}</div>`;
  }
  tro_dons(p, k, n, nx) { return `<p class="trp">${nx ? `Encore ${nx.n - n} succès avant « ${esc(nx.nom)} ».` : 'Tu as tout débloqué.'} Ces décorations se posent depuis la peinture, dans Mon garage. Elles ne changent rien à la conduite.</p><div class="suc-g">${PALIERS_T.map((q) => { const on = n >= q.n, c = q.k[0] === 'st' ? `<img src="${icone(q.k[1], '#ffc21a')}" alt="">` : `<i class="rond" style="background:${q.k[1]}"></i>`; return `<div class="su ${on ? 'on' : ''}">${c}<div><b>${esc(q.nom)}</b><span>${q.n} succès</span>${on ? '<small>À toi</small>' : `${barre(n / q.n)}<small>${n} sur ${q.n}</small>`}</div></div>`; }).join('')}</div><p class="trp">En argent : ${RANGS.map((r, i) => `${money(PRIMES[i])} pour un succès de ${r.toLowerCase()}`).join(', ')}. Le tout va dans la caisse des primes, celle du garage. Une course jouée avec un code actif ne compte pas.</p>`; }

  act(a, v, b) {
    const app = this.app, p = app.pro, g = this.g, snd = (q = 'click') => app.sound.ui(q), tr = this.tr; switch (a) {
      case 'g-carnet': snd(); if (v && !['garage', 'poste0', 'carnet'].includes(this.screen)) { g.sel = v; return app.swap(() => { app.ensureGarage(); this.carnet(); }); } return this.carnet();
      case 'g-talent': { const c = this.sienne; if (!b.dataset.sure) { for (const q of this.el.querySelectorAll('.tal [data-sure]')) { delete q.dataset.sure; q.querySelector('small').textContent = q.dataset.t; } b.dataset.sure = 1; const s = b.querySelector('small'); b.dataset.t = s.textContent; s.textContent = 'Touche encore pour confirmer'; return snd(); } if (K.choisir(c, +v[0], +v[1])) { snd('buy'); A.brancher(p, app.career); app.savePro(); } return this.carnet(); }
      case 'g-vendre': case 'g-demonter': if (!b.dataset.sure && this.sienne?.vie?.km > 20 && !A.engagee(p, g.sel)) { b.dataset.sure = 1; b.textContent = `Sûr ? ${nb(this.sienne.vie.km)} km ensemble`; return snd(); } break;
      case 'trophees': snd(); return this.trophees(); case 'tro': snd('move'); return this.trophees(v); case 'tro-cat': snd('move'); tr.cat = v; tr.id = null; return this.trophees('circuits'); case 'tro-lieu': snd(); tr.id = tr.id === v ? null : v; return this.trophees('circuits');
      case 'tro-la': { snd(); if (v === 'fourche') this.x.fourche.place = tr.id; else { const s = this.s[v]; s.track = tr.id; if (v === 'tt') { s.format = 'un'; s.players = 1; } if (tr.cat === 'kart' && racerById(s.car)?.cls !== 'kart') s.car = 'kart'; } this.keep(); return this.act('m-' + v, undefined, b); }
    } return super.act(a, v, b);
  }
}
