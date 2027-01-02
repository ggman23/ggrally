// Confort : la progression circuit par circuit, la place des boutons tactiles, et de quoi sentir les vibrations.
import { sensDe as sensCol, colById } from './data/cols.js';
import { MultiUI } from './uimulti.js';
import { mapSvg } from './ui.js';
import { esc, fmtTime, clamp } from './util.js';
import { racerById } from './data/race.js';
import { placeById } from './data/places.js';
import { exoById } from './data/adresse.js';
import { PILOTAGE } from './pilotage.js';
import { estSport } from './matchs.js';
import { SPORTS } from './data/sports.js';
import { REGLES } from './biathlon.js';
import { GENRES, lireCle, lieuxH, bilanH, bornes, jourDe } from './histoire.js';
import { BOUTONS, sensDe, placer, relever, tailler, borner, chevauche } from './touches.js';

const $ = (s, r = document) => r.querySelector(s), pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, f1 = (v) => v.toFixed(1), MOI = '#1f5fd6';
const serieSport = ({ lieu, x }) => (lieu === 'golf' ? `${pl(+x, 'trou')}, ` : lieu === 'flipper' ? `${pl(+x, 'bille')}, ` : '');
const nomAuto = (id) => (racerById(id) || racerById(id.slice(2)))?.name || 'Ancienne voiture';
const sec = (v) => (v < 9.95 ? v.toFixed(2) : v < 60 ? v.toFixed(1) : `${Math.floor(v / 60)} min ${String(Math.round(v % 60)).padStart(2, '0')}`).replace('.', ',');
// « aujourd'hui à 21:40 », « hier », « 12 mars », « 12 mars 2025 »
export function quand(s, heure = false, now = Date.now()) { const d = new Date(s * 1000), n = new Date(now), j = Math.round((new Date(n.getFullYear(), n.getMonth(), n.getDate()) - new Date(d.getFullYear(), d.getMonth(), d.getDate())) / 864e5), h = heure ? ` à ${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : ''; return (j === 0 ? 'aujourd\'hui' : j === 1 ? 'hier' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', ...(d.getFullYear() === n.getFullYear() ? {} : { year: 'numeric' }) })) + h; }
export const nomLieu = (id) => (id.startsWith('accel-') ? `${id.slice(6)} mètres départ arrêté` : exoById(id)?.name || placeById(id)?.court || placeById(id)?.name || 'Circuit effacé');
export function nomSerie(k) { const q = lireCle(k), c = nomAuto(q.car), i = q.inverse ? ', sens inverse' : '', sp = `${/a/.test(q.x) ? ', préparée' : ''}${/s/.test(q.x) ? ', sans boost' : ''}${/m/.test(q.x) ? ', simulation' : /d/.test(q.x) ? ', simulation et dégâts' : ''}${/p/.test(q.x) ? ', avec les portes' : ''}${/b(\d)([irc])/.test(q.x) ? `, biathlon, ${RegExp.$1} tirs, ${REGLES[{ i: 'minute', r: 'pioche', c: 'anneau' }[RegExp.$2]].court}` : ''}`, n = parseInt(q.x, 10); return q.g === 't' ? `Tour, ${c}${sp}${i}` : q.g === 'c' ? `${pl(n, 'tour')}, ${c}${sp}${i}` : q.g === 'g' ? `Tour en course, ${c}${i}` : q.g === 'k' ? `Tour en carrière, ${c}${i}` : q.g === 'd' ? `${pl(n, 'tour')} de dérapage, ${c}` : q.g === 'a' ? `${c}${q.x === 'auto' ? ', boîte automatique' : ''}` : q.g === 'm' ? (q.lieu.startsWith('k-') ? `${sensCol(colById(q.lieu))[q.inverse ? 'descend' : 'monte']}, ${{ f: 'le final', m: 'la moitié', t: 'tout le col' }[q.x[0]] || ''}, ${c}${q.x.endsWith('s') ? ', sans boost' : ''}` : c + sp) : q.g === 's' || q.g === 'n' ? `${serieSport(q)}${c}` : c; }
// l'unité suit la série : des points, des coups, ou un temps
const val = (v, u) => (u === 'kmh' ? `${v.toFixed(1).replace('.', ',')} km/h` : u === 'pts' ? `${Math.round(v).toLocaleString('fr-FR')} pts` : u === 'coups' ? pl(v, 'coup') : fmtTime(v)), gagne = (g, u) => (u === 'kmh' ? `+${g.toFixed(1).replace('.', ',')} km/h` : u === 'pts' ? `+${Math.round(g).toLocaleString('fr-FR')} pts` : u === 'coups' ? `−${pl(g, 'coup')}` : `−${sec(g)} s`);

export class ConfortUI extends MultiUI {
  constructor(app) { super(app); this.hi = { lieu: null, cle: null }; addEventListener('resize', () => { if (this.screen === 'hist') this.courbeH(); else if (this.screen === 'touches') this.placerBoutons(true); }); }

  // --- progression : la liste des lieux, puis les courbes d'un seul
  voirHist(cle = null, retour = null) { if (retour) this.hi.retour = retour; if (cle) { this.hi.lieu = lireCle(cle).lieu; this.hi.cle = cle; } this.hist(); }
  // après une course, le bouton mène à la série qu'on vient de faire, et on revient au même bilan
  plusHist() { const k = this.app.derH, a = $('.res .acts', this.el); if (!k || !a || !this.app.pro.hist[k]) return; const b = document.createElement('button'); b.className = 'btn'; b.dataset.a = 'hist'; b.dataset.v = k; b.textContent = 'Ma progression'; a.append(b); }
  ttResults(...q) { super.ttResults(...q); this.plusHist(); }
  pureResults(...q) { super.pureResults(...q); this.plusHist(); }
  gameResults(...q) { super.gameResults(...q); this.plusHist(); }
  results(...q) { super.results(...q); this.plusHist(); }
  setup(m = this.m) { super.setup(m); if (this.screen !== 'setup' || !(m === 'tt' || PILOTAGE.includes(m) || m === 'adresse' || estSport(m) && this.app.pro.hist && Object.keys(this.app.pro.hist).some((k) => lireCle(k).lieu === SPORTS[m].track))) return; const a = $('.side .acts', this.el); if (a && Object.keys(this.app.pro.hist).length && !a.querySelector('[data-a="hist"]')) { const b = document.createElement('button'); b.className = 'btn'; b.dataset.a = 'hist'; b.textContent = 'Progression'; a.insertBefore(b, a.querySelector('[data-back]')); } }

  hist() {
    const H = this.app.pro.hist, L = lieuxH(this.app.pro), hi = this.hi; if (!L.length) { this.set('hist', `<div class="modal dim"><div class="plate"><h2>Progression</h2><p>Rien à montrer pour l'instant. Chaque essai terminé s'inscrit ici avec sa date : chrono, Grand Prix, endurance, carrière, course de côte, dérapage, accélération et adresse.</p><div class="acts"><button class="btn go" data-f data-back data-a="hist-retour">Retour</button></div></div></div>`); return; }
    const e = L.find((q) => q.lieu === hi.lieu) || L[0]; hi.lieu = e.lieu; if (!e.cles.includes(hi.cle)) hi.cle = e.cles[0]; const k = hi.cle, S = H[k], b = (hi.b = { ...bilanH(S, k), u: GENRES[k[0]].u || 's' }), g = GENRES[k[0]], nb = L.reduce((s, q) => s + q.n, 0);
    const series = e.cles.length > 5 ? `<select data-hs aria-label="Série">${e.cles.map((q) => `<option value="${esc(q)}" ${q === k ? 'selected' : ''}>${esc(nomSerie(q))} (${H[q].length})</option>`).join('')}</select>` : `<div class="chips" role="group">${e.cles.map((q) => `<button data-a="hist-s" data-v="${esc(q)}" aria-pressed="${q === k}">${esc(nomSerie(q))}</button>`).join('')}</div>`;
    const etat = b.n < 2 ? 'Un seul essai : la courbe commence au deuxième.' : b.depuis === 0 ? 'Ton dernier essai est le meilleur.' : `${pl(b.depuis, g.quoi)} depuis ce record.`;
    this.set('hist', `<div class="hi"><div class="plate hi-g"><h2>Progression</h2><p class="petit">${pl(nb, 'essai')} sur ${pl(L.length, 'lieu').replace('lieus', 'lieux')}</p><div class="scroll">${L.map((q) => `<button class="hi-l" data-a="hist-l" data-v="${esc(q.lieu)}" aria-pressed="${q.lieu === e.lieu}">${placeById(q.lieu) ? mapSvg(q.lieu) : `<svg class="map" viewBox="0 0 100 74"><path d="${q.lieu.startsWith('accel-') ? 'M8 37H92' : 'M8 40Q22 8 36 37T64 37T92 34'}"/><path d="${q.lieu.startsWith('accel-') ? 'M8 37H92' : 'M8 40Q22 8 36 37T64 37T92 34'}"/></svg>`}<span><b>${esc(nomLieu(q.lieu))}</b><small>${pl(q.n, 'essai')}, ${quand(q.der)}</small></span></button>`).join('')}</div></div>
      <div class="plate hi-d"><div class="hi-h"><h2>${esc(nomLieu(e.lieu))}</h2><button class="btn alt" data-f data-back data-a="hist-retour">Retour</button></div><div class="scroll">${series}
      <div class="hi-n"><div><small>Record${b.nom ? `, ${esc(b.nom)}` : ''}</small><b>${val(b.best, b.u)}</b><span>${quand(b.quand, true)}</span></div><div><small>Gagné depuis le premier</small><b>${b.gain > 0 ? gagne(b.gain, b.u) : '—'}</b><span>${pl(b.n, 'essai')} en ${pl(b.jours, 'jour')}</span></div></div>
      <p class="hi-e">${etat}</p>${b.n > 1 ? `<div class="hi-lg"><span><i class="r"></i>Record battu</span><span><i class="e"></i>Autre essai</span><small>${b.haut ? 'plus haut, plus de points' : b.u === 'coups' ? 'plus bas, moins de coups' : 'plus bas, plus vite'}</small></div><div id="hi-c" class="an-c"></div><p id="hi-lu" aria-live="polite">Glisse sur la courbe pour lire un essai.</p>` : ''}
      <h3 class="sub">Les records <small>${pl(b.pas.length, 'fois').replace('foiss', 'fois')}</small></h3><table class="hi-t">${b.pas.map((q, i) => `<tr class="${i ? '' : 'me'}"><td>${quand(q.t, true)}</td><td>${q.nom ? esc(q.nom) : ''}</td><td>${val(q.v, b.u)}</td><td>${q.g ? gagne(q.g, b.u) : 'premier'}</td></tr>`).join('')}</table>
      ${b.n > b.pas.length ? `<details><summary>Tous les essais (${b.n})</summary><table class="hi-t">${S.map((q, i) => `<tr class="${b.rec.includes(i) ? 'rec' : ''}"><td>${quand(q[0], true)}</td><td>${esc(q[2] || '')}</td><td>${val(q[1], b.u)}</td><td>${b.rec.includes(i) ? 'record' : ''}</td></tr>`).reverse().join('')}</table></details>` : ''}</div></div></div>`); this.courbeH();
  }
  // un point par essai, dans l'ordre ; l'escalier relie les records ; un trait fin sépare les jours
  courbeH() {
    const e = $('#hi-c'), S = this.app.pro.hist[this.hi.cle], b = this.hi.b; if (!e || !S) return; const W = e.clientWidth, H = clamp(Math.round(innerHeight * 0.3), 130, 220), ml = 58, mr = 12, mt = 14, mb = 22, n = S.length, [lo, hi] = bornes(S, b.haut), x = (i) => ml + (i / Math.max(1, n - 1)) * (W - ml - mr), y = (v) => mt + (1 - (clamp(v, lo, hi) - lo) / (hi - lo)) * (H - mt - mb), pas = [0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 15, 30, 60, 120, 300, 600, 1000, 2000, 5000, 1e4, 2e4, 5e4, 1e5].find((p) => (hi - lo) / p <= 4) || 2e5;
    let h = ''; for (let q = Math.ceil(lo / pas) * pas; q <= hi + 1e-9; q += pas) h += `<path d="M${ml} ${f1(y(q))}H${W - mr}" class="gr"/><text x="${ml - 6}" y="${f1(y(q) + 4)}" class="ay">${b.u !== 's' ? Math.round(q).toLocaleString('fr-FR') : fmtTime(q).slice(0, pas < 0.1 ? undefined : -1)}</text>`;
    let der = -99; S.forEach((q, i) => { if (i && jourDe(S[i - 1][0]) === jourDe(q[0])) return; if (i) h += `<path d="M${f1((x(i) + x(i - 1)) / 2)} ${mt}V${H - mb}" class="vt"/>`; const t = new Date(q[0] * 1000).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }), w = t.length * 6.4; if (x(i) - der < 10 || x(i) + w > W) return; der = x(i) + w; h += `<text x="${f1(x(i) - 4)}" y="${H - 6}">${t}</text>`; });
    let D = ''; b.rec.forEach((i, k) => { D += k ? `H${f1(x(i))}V${f1(y(S[i][1]))}` : `M${f1(x(i))} ${f1(y(S[i][1]))}`; }); h += `<path d="${D}H${f1(x(n - 1))}" stroke="${MOI}" class="ln"/>`; const R = new Set(b.rec);
    S.forEach((q, i) => { const X = f1(x(i)), Y = y(q[1]), hors = b.haut ? q[1] < lo : q[1] > hi; h += R.has(i) ? '' : hors ? `<path d="M${X} ${f1(Y - 6)}l5 8h-10z" fill="#6b7176" ${b.haut ? `transform="rotate(180 ${X} ${f1(Y - 2)})"` : ''}/>` : `<circle cx="${X}" cy="${f1(Y)}" r="${n > 40 ? 3.4 : 4.4}" fill="#6b7176"/>`; }); for (const i of b.rec) h += `<circle cx="${f1(x(i))}" cy="${f1(y(S[i][1]))}" r="6" fill="${MOI}" stroke="#fffaf0" stroke-width="2"/>`;
    const i0 = b.rec.at(-1), dr = x(i0) > W * 0.62; h += `<text x="${f1(x(i0) + (dr ? -10 : 10))}" y="${f1(clamp(y(b.best) + (b.haut ? -9 : 17), 12, H - mb - 2))}" class="hi-r" text-anchor="${dr ? 'end' : 'start'}">${val(b.best, b.u)}</text>`;
    e.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${pl(n, 'essai')}, record ${val(b.best, b.u)}">${h}<path class="cu" d="M-9 0V${H}"/><circle class="vu" r="8" cx="-20" cy="0" fill="none" stroke="#17181a" stroke-width="2"/></svg>`;
    const cu = $('.cu', e), vu = $('.vu', e), lu = $('#hi-lu'), lire = (ev) => { const r = e.getBoundingClientRect(), i = clamp(Math.round(((ev.clientX - r.left - ml) / (W - ml - mr)) * (n - 1)), 0, n - 1), q = S[i], d = Math.abs(q[1] - b.best); cu.setAttribute('d', `M${f1(x(i))} ${mt}V${H - mb}`); vu.setAttribute('cx', f1(x(i))); vu.setAttribute('cy', f1(y(q[1]))); lu.innerHTML = `<b>${val(q[1], b.u)}</b>, ${quand(q[0], true)}${q[2] ? `, ${esc(q[2])}` : ''}. ${i === i0 ? 'C\'est ton record.' : R.has(i) ? 'Record ce jour-là.' : `À ${b.u === 'pts' ? `${Math.round(d).toLocaleString('fr-FR')} pts` : b.u === 'coups' ? pl(d, 'coup') : `${sec(d)} s`} de ton record.`}`; }; e.onpointermove = lire; e.onpointerdown = lire;
  }

  // --- la place des boutons
  // positions d'usine, mesurées sur les vrais boutons, armes comprises
  usine() { const R = $('#touch'), c = document.body.className, h = R.hidden, st = [...R.querySelectorAll('.k')].map((b) => [b, b.style.cssText]); document.body.className = 'touch'; R.hidden = false; const P = {}; for (const [b] of st) { b.style.cssText = ''; const r = b.getBoundingClientRect(); P[b.dataset.k] = borner({ x: r.left + r.width / 2, y: r.top + r.height / 2, d: Math.round(r.width) }, innerWidth, innerHeight); } for (const [b, s] of st) b.style.cssText = s; document.body.className = c; R.hidden = h; return P; }
  touches() {
    const W = innerWidth, H = innerHeight, o = this.app.opts.touches[sensDe(W, H)]; this.tk = { P: o ? placer(o, W, H) : this.usine(), k: 'gas' };
    this.set('touches', `<div class="tkz"><div class="plate tkp"><h2>Placer les boutons</h2><p id="tk-dit"></p><div class="acts"><button class="btn" data-a="tk-t" data-v="0.92" aria-label="Plus petit">−</button><button class="btn" data-a="tk-t" data-v="1.087" aria-label="Plus grand">+</button><button class="btn alt" data-a="tk-raz">D'usine</button><button class="btn alt" data-back data-a="tk-non">Annuler</button><button class="btn go" data-f data-a="tk-ok">Garder</button></div></div>${Object.keys(BOUTONS).map((k) => { const b = $(`#touch [data-k="${k}"]`); return `<div class="tk ${k}" data-t="${k}">${k === 'mine' ? 'Mine' : b.innerHTML}</div>`; }).join('')}</div>`);
    const z = $('.tkz', this.el); let g = null; z.addEventListener('pointerdown', (e) => { const b = e.target.closest('.tk'); if (!b) return; e.preventDefault(); const k = b.dataset.t, q = this.tk.P[k]; this.tk.k = k; g = { k, id: e.pointerId, dx: q.x - e.clientX, dy: q.y - e.clientY }; b.setPointerCapture(e.pointerId); this.placerBoutons(); }); z.addEventListener('pointermove', (e) => { if (!g || e.pointerId !== g.id) return; const q = this.tk.P[g.k]; this.tk.P[g.k] = borner({ ...q, x: e.clientX + g.dx, y: e.clientY + g.dy }, innerWidth, innerHeight); this.placerBoutons(); }); for (const ev of ['pointerup', 'pointercancel']) z.addEventListener(ev, () => { g = null; }); this.placerBoutons();
  }
  placerBoutons(neuf = false) { if (neuf) { this.touches(); return; } const { P, k } = this.tk, C = chevauche(P); for (const b of this.el.querySelectorAll('.tk')) { const q = P[b.dataset.t]; b.style.cssText = `left:${q.x - q.d / 2}px;top:${q.y - q.d / 2}px;width:${q.d}px;height:${q.d}px;--k:${q.d / BOUTONS[b.dataset.t][1]}`; b.classList.toggle('la', b.dataset.t === k); b.classList.toggle('gene', C.includes(b.dataset.t)); } const t = $('#tk-dit'); t.className = C.length ? 'ko' : ''; t.textContent = C.length ? 'Deux boutons se chevauchent : un doigt appuierait sur les deux.' : `${BOUTONS[k][0]}. Fais glisser un bouton pour le déplacer, puis − et + pour sa taille.`; }

  act(a, v, b) {
    const A = this.app, snd = (k = 'click') => A.sound.ui(k), W = innerWidth, H = innerHeight; switch (a) {
      case 'hist': { snd(); const s = this.screen, N = s === 'res' ? [...this.el.childNodes] : null; this.voirHist(v || null, N ? () => { this.screen = s; this.el.replaceChildren(...N); if (!A.input.isTouch) $('[data-f]', this.el)?.focus(); } : s === 'setup' ? () => this.setup() : () => this.title()); return; }
      case 'hist-l': snd(); this.hi.lieu = v; this.hi.cle = null; this.hist(); return; case 'hist-s': snd(); this.hi.cle = v; this.hist(); return; case 'hist-retour': { snd(); const r = this.hi.retour; this.hi.retour = null; if (r) r(); else this.title(); return; }
      case 'vib': A.essayerVibre(v); return; case 'touches': snd(); this.touches(); return; case 'tk-t': snd('move'); tailler(this.tk.P, this.tk.k, +v, W, H); this.placerBoutons(); return; case 'tk-raz': snd('wrench'); this.tk.P = this.usine(); this.tk.neuf = true; this.placerBoutons(); return; case 'tk-non': snd(); this.options(); return;
      case 'tk-ok': { snd('buy'); const T = { ...A.opts.touches }, s = sensDe(W, H); if (JSON.stringify(this.tk.P) === JSON.stringify(this.usine())) delete T[s]; else T[s] = relever(this.tk.P, W, H); A.opts.touches = T; A.applyOptions('touches'); this.options(); return; }
    } return super.act(a, v, b);
  }
  input(t, done) { if (t.dataset?.hs !== undefined) { if (done) { this.hi.cle = t.value; this.hist(); } return; } super.input(t, done); }
}
