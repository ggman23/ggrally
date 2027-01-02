// Écrans des grands espaces : la traversée du pays.
import { ProgresUI } from './uiprogres.js';
import { esc, money, fmtTime } from './util.js';
import { racerById } from './data/race.js';
import { carteSvg } from './data/carte.js';
import { ECH, NOEUDS, COTE } from './data/monde.js';
import { TRAVERSEES, NIV_T, DEPARTS_T } from './data/traversees.js';
import * as X from './traversee.js';
import { buildMonde } from './monde.js';

const N = ' ', min = (t) => fmtTime(t).replace(/\.\d+$/, ''), km = (m) => `${(m / 1000).toFixed(1).replace('.', ',')}${N}km`, pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`;
export const defTraversee = () => ({ id: 'est', car: 'mistral', lvl: 0, dep: 'prevu', boost: true });
export const cleanTrav = (o) => { const d = defTraversee(), v = o && typeof o === 'object' ? o : {}; return { id: X.traverseeById(v.id) ? v.id : d.id, car: typeof v.car === 'string' && racerById(v.car) ? v.car : d.car, lvl: [0, 1, 2].includes(v.lvl) ? v.lvl : 0, dep: DEPARTS_T[v.dep] ? v.dep : 'prevu', boost: v.boost !== false }; };
const trace = (T, e) => { let d = ''; for (let q = 0; q < e.L.length; q += 3) d += `${d ? 'L' : 'M'}${(T.px[e.L[q]] / ECH).toFixed(1)} ${(T.py[e.L[q]] / ECH).toFixed(1)}`; return d; };

export class AilleursUI extends ProgresUI {
  constructor(app) { super(app); this.x.traversee = cleanTrav((app.opts.parties || {}).traversee); }
  relire() { super.relire(); if (this.s) this.x.traversee = cleanTrav(this.x.traversee); }
  setup(m = this.m) { if (m !== 'traversee') return super.setup(m); this.m = m; this.prepTraversee(this.cur); }
  prepTraversee(s) {
    const T = buildMonde(), H = this.app.pro.traversees || {}, t = X.traverseeById(s.id), r = H[`${s.id}/${s.lvl}`]; this.app.previewPure(s.car);
    this.side('setup', 'La grande traversée', `<p>Le pays d'un bout à l'autre, contre un compte à rebours. Chaque relais te redonne du temps. Entre deux, le chemin est libre, la circulation arrive dans les deux sens, et les gendarmes ont reçu ta photo.</p>
      <div class="exos monts voys">${TRAVERSEES.map((q) => { const z = H[`${q.id}/${s.lvl}`]; return `<button data-a="set" data-v="id:${q.id}" aria-pressed="${q.id === s.id}"><svg class="map" viewBox="30 0 960 600" aria-hidden="true"><path class="cote" d="${COTE}"/>${X.etapesT(T, q.id).map((e) => `<path d="${trace(T, e)}"/>`).join('')}</svg><b>${esc(q.nom)}</b><small>${z?.ok ? min(z.t) : z ? `${Math.floor(z.m * 100)}${N}% du chemin` : km(X.longueurT(T, q.id))}</small></button>`; }).join('')}</div>
      <p>${esc(t.txt)}</p><p class="petit">${t.R.map((n) => esc(X.nomRelais(n))).join(', ')}.</p>${this.carBtn(s.car)}${this.fieldRow('Temps donné', this.chips('lvl', NIV_T.map((n, i) => [i, n]), s.lvl), ['large, et les gendarmes dorment', 'il faut un bon rythme, et quelques barrages', 'presque un sans-faute, barrages compris'][s.lvl])}${this.fieldRow('Départ', this.chips('dep', Object.entries(DEPARTS_T), s.dep))}${this.boostRow(s, 'Nitro')}${this.camRow(true)}
      <dl class="recs"><dt>Prime à l'arrivée</dt><dd>${money(Math.round((t.prix * [0.6, 1, 1.5][s.lvl]) / 50) * 50)}</dd>${r ? `${r.t ? `<dt>Meilleur temps</dt><dd>${fmtTime(r.t)}</dd>` : `<dt>Plus loin</dt><dd>${Math.floor(r.m * 100)}${N}% du chemin</dd>`}<dt>Traversées</dt><dd>${r.ok} réussie${r.ok > 1 ? 's' : ''} sur ${r.n}</dd>${r.f ? `<dt>Voitures frôlées, au mieux</dt><dd>${r.f}</dd>` : ''}` : ''}</dl><p class="petit">Le temps donné se règle sur ta voiture : une petite en reçoit davantage. Les pistes de terre et de sable demandent une voiture qui les aime.</p>`, this.acts('Le plein, et on part'));
  }
  launchMode() { if (this.m !== 'traversee') return super.launchMode(); this.app.sound.ui('click'); return this.app.startTraversee(this.cur); }
  carteT(j, moi, k = -1) {
    const T = buildMonde(), S = X.etapesT(T, j.id), t = X.traverseeById(j.id), at = (n) => `left:${NOEUDS[n][0].toFixed(1)}px;top:${(NOEUDS[n][1] + 20).toFixed(1)}px`, L = t.R.filter((n, i) => !(i === t.R.length - 1 && n === t.R[0]));
    return `<div class="cb wm vm" id="w-carte"><div class="feuille libre">${carteSvg()}<svg class="routes" viewBox="0 -20 1000 640" aria-hidden="true">${S.map((e, i) => `<path class="fond gros" d="${trace(T, e)}"/><path class="${i < k ? 'fait' : 'choix'}" style="stroke:${i < k ? '#7a7f86' : '#ff8a1f'}" d="${trace(T, e)}"/>`).join('')}</svg>${L.map((n) => { const i = t.R.indexOf(n); return `<i class="vp ${i <= k ? 'ok' : i === k + 1 ? 'but' : ''}" style="${at(n)}"><b>${i || 'D'}</b><span>${esc(X.nomRelais(n))}</span></i>`; }).join('')}${moi ? `<i class="moi" style="left:${(moi.x / ECH).toFixed(1)}px;top:${(moi.y / ECH + 20).toFixed(1)}px;--a:${((moi.a * 180) / Math.PI + 90).toFixed(0)}deg"><svg viewBox="0 0 24 24"><path d="M12 1 21 22 12 17 3 22z"/></svg></i>` : ''}</div>
      <div class="zoom"><button data-a="w-zoom" data-v="1.6" aria-label="Agrandir">+</button><button data-a="w-zoom" data-v="0.625" aria-label="Réduire">−</button></div></div>`;
  }
  loading(o) { if (!o.trav) { super.loading(o); return; } const t = X.traverseeById(o.trav.id), T = buildMonde(); this.set('load', `<div class="load pays"><div><h2>${esc(t.nom)}</h2><p>${t.R.length - 1} relais, ${km(X.longueurT(T, t.id))}, ${NIV_T[o.trav.lvl].toLowerCase()}</p></div><div class="mini wm">${carteSvg()}<svg class="routes" viewBox="0 -20 1000 640" style="--ik:1" aria-hidden="true">${X.etapesT(T, t.id).map((e) => `<path class="fond gros" d="${trace(T, e)}"/><path class="choix" style="stroke:#ff8a1f" d="${trace(T, e)}"/>`).join('')}</svg></div><div class="step" id="l-t">On met les sandwichs à l'avant</div><div class="bar2"><i id="l-b" style="width:2%"></i></div></div>`); }
  pause() {
    const A = this.app, j = A.offer?.trav; if (!j || !A.enMonde) { super.pause(); return; } const p = A.race.player, R = A.race.rules, c = R.course; if (!['pause', 'options', 'help', 'touches', 'panneaux'].includes(this.screen)) { this.w.vue = null; this.viserVue(p.x, p.y, 1.7); }
    this.set('pause', `<div class="wpause"><div class="top"><button class="icon" data-a="resume" data-back aria-label="Reprendre"><svg viewBox="0 0 24 24"><path d="M14.500 4 6.500 12l8 8 2.200-2.200L10.900 12l5.800-5.800z"/></svg></button><div class="who"><span>${esc(X.traverseeById(j.id).nom)}</span></div><div class="money">${Math.ceil(R.temps)} s</div></div>${this.carteT(j, p, R.k)}<div class="hub g mi"><div class="plate"><div class="scroll"><dl class="wd"><dt>Prochain relais</dt><dd>${esc(X.nomRelais(R.S[R.k].a.n))}</dd><dt>Il est à</dt><dd>${km(R.reste || 0)}</dd><dt>Jusqu'au bout</dt><dd>${km(Math.max(0, c.reste))}</dd><dt>Voitures frôlées</dt><dd>${R.froles}</dd><dt>Carrosserie</dt><dd>${Math.round((p.hp / p.hpMax) * 100)}${N}%</dd></dl><p>La ligne orange est le chemin le plus court. Rien ne t'oblige à le suivre : seuls les relais comptent.</p></div><div class="acts bas deux"><button class="btn go" data-f data-a="resume">Reprendre</button><button class="btn" data-a="v-refaire">Recommencer</button>${this.camBtn()}<button class="btn" data-a="options">Options</button><button class="btn" data-a="help">Commandes</button><button class="btn alt" data-a="quit">Abandonner</button></div></div></div></div>`); this.tenir();
  }
  finTraversee(o) {
    const t = X.traverseeById(o.id), S = X.etapesT(buildMonde(), o.id), r = o.old, L = [['Temps', fmtTime(o.t)], ...(o.ok ? [['Avance au relais final', `${o.av.toFixed(1).replace('.', ',')} s`]] : [['Relais atteints', `${o.k} sur ${S.length}`]]), ...(o.froles ? [['Voitures frôlées', o.froles]] : []), ...(o.touches ? [['Voitures touchées', o.touches]] : []), ...(o.semes ? [['Gendarmes semés', o.semes]] : []), ...(o.pris ? [['Contrôles', `${o.pris}, et ${o.pris} papillon${o.pris > 1 ? 's' : ''}`]] : []), ...(o.peine ? [['Dont pénalités', `${o.peine} s`]] : []), ['Prime', money(o.prime)]];
    this.set('lieu', `<div class="modal dim"><div class="plate wlieu ve"><div class="vh"><small>${esc(t.nom)}, ${NIV_T[o.lvl].toLowerCase()}</small><h2>${o.ok ? 'Le pays est traversé' : `Arrêté à ${km(Math.max(0, o.manque))} de ${esc(o.vers)}`}</h2></div><div class="scroll"><dl class="wd">${L.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl>${o.ok ? (o.record ? `<p class="good">${r?.t ? `Record battu de ${(r.t - o.t).toFixed(1).replace('.', ',')} s.` : 'Premier record sur cette route.'}</p>` : `<p class="mot">Ton meilleur temps : ${fmtTime(r.t)}.</p>`) : `<p class="mot">${o.k === S.length - 1 ? 'Si près. On voyait les lumières.' : 'Le moteur tousse, le compteur est à zéro. La dépanneuse connaît le chemin.'}</p>`}</div><div class="acts"><button class="btn ${o.ok ? '' : 'go'}" ${o.ok ? '' : 'data-f'} data-a="v-refaire">Recommencer</button><button class="btn ${o.ok ? 'go' : ''}" ${o.ok ? 'data-f' : ''} data-a="t-changer">Une autre route</button><button class="btn alt" data-back data-a="t-menu">Menu principal</button></div></div></div>`);
  }
  act(a, v, b) {
    const A = this.app, snd = (k = 'click') => A.sound.ui(k); switch (a) {
      case 'm-traversee': snd(); this.carBack = null; if (A.mode === 'garage') this.setup('traversee'); else A.toModes('traversee'); return;
      case 't-changer': snd(); A.quitterTraversee(); return; case 't-menu': snd(); clearTimeout(A.verdictT); A.enRoute = false; A.toTitle(); return;
    } return super.act(a, v, b);
  }
}
export { pl };
