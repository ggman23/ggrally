// Écrans du pilotage poussé : les cases à cocher sous chaque course, et les trois molettes juste avant de partir.
import { ArcadeUI } from './uiarcade.js';
import { esc, fmtTime } from './util.js';
import { mapSvg } from './ui.js';
import { racerById } from './data/race.js';
import { placeById } from './data/places.js';
import { FINESSE, FIN_K, REGL, cleanRegl, neutre } from './finesse.js';
import { gapTxt } from './uimodes.js';
import { TITRE } from './uiparties.js';
import * as K from './cent.js';
import { money } from './util.js';

TITRE.cent = 'Cent temps à battre';

const AVEC = ['gp', 'champ', 'endu', 'libre'];
export class SimuUI extends ArcadeUI {
  boostRow(s, nom) { return super.boostRow(s, nom) + this.finRow(s); }
  finRow(s) {
    const m = this.m, f = this.app.opts.fin, L = AVEC.includes(m) && !['derby', 'survie'].includes(s.goal) ? FIN_K : m === 'tt' && s.players === 1 && s.format === 'un' ? ['reglages'] : []; if (!L.length) return ''; const on = L.filter((k) => f[k]);
    return this.fieldRow('Pilotage poussé', `<div class="chips" role="group">${L.map((k) => `<button data-a="fin" data-v="${k}" aria-pressed="${!!f[k]}">${FINESSE[k][0]}</button>`).join('')}</div>${on.map((k) => `<small class="fin">${esc(FINESSE[k][1])}</small>`).join('')}`, on.length ? '' : 'autant que tu veux, ou rien');
  }
  act(a, v, b) {
    const A = this.app, f = A.opts.fin, s = this.s?.[this.m] || this.cur; if (a === 'fin') { f[v] = !f[v]; A.applyOptions(); A.sound.ui('click'); this.setup(this.m); return; }
    if (f.reglages) { if (a === 'launch' && (['gp', 'endu', 'libre'].includes(this.m) || (this.m === 'tt' && s.players === 1 && s.format === 'un'))) return this.molettes({ track: s.track || s.place, car: s.car, reverse: !!(s.reverse || s.rev), tuned: this.m === 'tt' ? !!s.tuned : this.m !== 'libre', go: 'launch' }); if (a === 'champ-go') { const c = A.pro.champ; return this.molettes({ track: c.places[c.round], car: c.car, reverse: false, tuned: true, go: 'champ-go' }); } }
    if (a === 'mol') { const [k, n] = v.split(':').map(Number); this.mol.r[k] = n; A.sound.ui('click'); return this.voirMolettes(); } if (a === 'mol-mec') { this.mol.r = this.mol.mec.conseil.r.slice(); A.sound.ui('buy'); return this.voirMolettes(); } if (a === 'mol-zero') { this.mol.r = [0, 0, 0]; A.sound.ui('click'); return this.voirMolettes(); }
    if (a === 'mol-go') { const q = this.mol; A.poserRegl(q.track, q.car, q.r); return super.act(q.go, undefined, b); }
    if (a === 'mol-non') { A.sound.ui('click'); if (this.mol.go === 'champ-go') return this.champ(); return this.setup(this.m); }
    return super.act(a, v, b);
  }
  molettes(q) { this.app.sound.ui('click'); this.mol = { ...q, r: this.app.reglDe(q.track, q.car), mec: this.app.mecano(q.track, q.car, q.reverse, q.tuned) }; this.app.previewPure(q.car); this.voirMolettes(); }
  voirMolettes() {
    const q = this.mol, M = q.mec, r = (q.r = cleanRegl(q.r)), t = M.temps(r), d = t - M.ref, p = placeById(q.track), pareil = r.every((v, i) => v === M.conseil.r[i]);
    this.side('regl', 'Réglages', `<div class="where">${mapSvg(p.id)}<div><h3>${esc(p.name)}</h3><p>${esc(M.dit)}</p></div></div>
      <div class="est"><span>Tour estimé</span><b>${fmtTime(t)}</b><em class="${d < -0.005 ? 'good' : d > 0.005 ? 'bad' : ''}">${Math.abs(d) < 0.005 ? 'comme en sortie d\'usine' : `${gapTxt(d)} sur les réglages d'usine`}</em></div>
      <div class="acts"><button class="btn" data-a="mol-mec" ${pareil ? 'disabled' : ''}>${pareil ? 'C\'est le réglage du mécano' : 'Demander au mécano'}</button>${neutre(r) ? '' : '<button class="btn alt" data-a="mol-zero">Tout au milieu</button>'}</div>
      ${REGL.map(([n, L, a, b], k) => `<div class="mol"><div><b>${n}</b><span>${L[r[k] + 2]}</span></div><div class="cran" role="radiogroup" aria-label="${n}">${L.map((x, i) => `<button role="radio" data-a="mol" data-v="${k}:${i - 2}" aria-checked="${r[k] === i - 2}" aria-label="${x}"><i></i></button>`).join('')}</div><div class="bouts"><small>${a}</small><small>${b}</small></div></div>`).join('')}
      <p class="petit">Le tour estimé est celui d'un bon pilote dans ${esc(racerById(q.car).name)}. Ces réglages sont gardés pour ce circuit et cette voiture.</p>`, '<button class="btn go" data-f data-a="mol-go">Partir</button><button class="btn alt" data-a="mol-non" data-back>Retour</button>');
  }

  // --- cent temps à battre
  setup(m = this.m) { if (m !== 'cent') return super.setup(m); this.m = m; this.app.previewPure(this.s.cent.car); this.cent(); }
  cent(attente = true) {
    const A = this.app, s = this.s.cent, p = A.pro, e = p.cent?.[s.track], r = e?.r ?? K.N + 1, k = `${s.track}|${s.car}`, par = this.parC?.k === k ? this.parC.t : null, L = par ? K.voisins(s.track, par, r, 4, 2) : [], tot = K.total(p), but = K.cible(r);
    const ech = par ? `<ol class="ech">${r > 6 ? `<li><b>1</b><span>${esc(K.noms(s.track)[0])}</span><em>${fmtTime(K.temps(1, par))}</em></li><li class="saut">…</li>` : ''}${L.map((q) => (q.moi ? `<li class="toi"><b>${q.r}</b><span>Toi</span><em>${fmtTime(e.f * par)}</em></li>` : `<li class="${q.r === but ? 'but' : ''}"><b>${q.r}</b><span>${esc(q.n)}</span><em>${fmtTime(q.t)}</em></li>`)).join('')}</ol>` : '<p class="an-at">Le moniteur boucle son tour, pour régler les temps sur ta voiture…</p>';
    this.side('setup', 'Cent temps à battre', `<p>Cent pilotes ont laissé un temps ici, ajusté à ce que vaut ta voiture. Le prochain roule devant toi, en fantôme. Dépasse-le, et le suivant prend sa place.</p>${this.placeBtn(s.track)}${this.carBtn(s.car)}${ech}<div class="pal">${K.PALIERS.map(([q, g]) => `<span class="${e?.p.includes(q) ? 'ok' : ''}"><b>${q === 1 ? 'Premier' : `Top ${q}`}</b>${money(g)}</span>`).join('')}</div>${this.coachRow(s)}${this.camRow(placeById(s.track).big)}${tot.n ? `<dl class="recs"><dt>Circuits commencés</dt><dd>${tot.n}</dd><dt>Dans les dix premiers</dt><dd>${tot.dix}</dd><dt>Premier sur cent</dt><dd>${tot.haut}</dd></dl>` : ''}`, '<button class="btn go" data-f data-a="launch">Partir</button><button class="btn alt" data-a="title" data-back>Retour</button>');
    if (!par && attente) A.moniteur({ track: s.track, reverse: false, car: s.car, tuned: false }).then((q) => { this.parC = { k, t: q ? q.tour.time : 1e3 }; if (this.screen === 'setup' && this.m === 'cent' && `${this.s.cent.track}|${this.s.cent.car}` === k) { const y = this.el.querySelector('.scroll')?.scrollTop || 0; this.cent(false); const z = this.el.querySelector('.scroll'); if (z) z.scrollTop = y; } });
  }
  launchMode() { if (this.m !== 'cent') return super.launchMode(); const s = this.s.cent; this.app.sound.ui('click'); return this.app.startTT({ kind: 'tt', cent: true, track: s.track, car: s.car, reverse: false, tuned: false, boost: true, laps: 10 }); }
  // au bilan d'un essai : le tour idéal, et l'échelle si on la gravissait
  ttResults(o, run, rec, race, ana = null, bc = null) {
    super.ttResults(o, run, rec, race, ana, bc); const tt = this.app.tt, D = this.el.querySelector('.res dl'), C = this.el.querySelector('.res .medals'); if (tt?.idl && run.best && D) D.insertAdjacentHTML('beforeend', `<dt>Ton tour idéal</dt><dd>${fmtTime(tt.idl.time)}${tt.idl.time < run.best - 0.005 ? `<small> ${gapTxt(tt.idl.time - run.best)}</small>` : ''}</dd>`);
    if (!o.cent || !tt?.parC || !C) return; const r = tt.rg, p = tt.parC, L = K.voisins(o.track, p, r, 3, 2), e = this.app.pro.cent?.[o.track]; C.outerHTML = `<h3 class="sub">${r > K.N ? 'Pas encore dans les cent' : r === 1 ? 'Premier sur cent' : `${r}e sur cent`}${tt.rg0 > r ? `<small> ${tt.rg0 > K.N ? 'premier temps' : `${tt.rg0 - r} place${tt.rg0 - r > 1 ? 's' : ''} de mieux`}</small>` : ''}</h3><ol class="ech">${L.map((q) => (q.moi ? `<li class="toi"><b>${q.r}</b><span>Toi</span><em>${fmtTime(e.f * p)}</em></li>` : `<li class="${q.r === r - 1 ? 'but' : ''}"><b>${q.r}</b><span>${esc(q.n)}</span><em>${fmtTime(q.t)}</em></li>`)).join('')}</ol>${tt.gainC ? `<p>Paliers franchis : <b>+${money(tt.gainC)}</b></p>` : ''}`;
  }
}
