// L'écran de la revue : qui est devant et de combien, la courbe des écarts où l'on se déplace du doigt, et le bilan virage par virage.
// Et le petit panneau de la fin de course à la télé.
import { RenduUI } from './uirendu.js';
import { gapTxt } from './uimodes.js';
import { VUES } from './revoir.js';
import { clamp, esc, fmtTime, ordinal } from './util.js';
import { placeById } from './data/places.js';

const $ = (s, r = document) => r.querySelector(s), rond = (c) => `<i class="dot" style="background:${c}"></i>`, sec = (t) => t.toFixed(2).replace('.', ','), VITS = [0.25, 0.5, 1, 2, 4], petit = (n) => n.replace(/^(Virage|Partie|Porte)/, (x) => x.toLowerCase()), ditV = (v) => `×${String(v).replace('.', ',')}`;
const IC = { joue: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3l15 9-15 9z"/></svg>', pause: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 3h5v18H5zM14 3h5v18h-5z"/></svg>', debut: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h4v18H4zM20 3v18L9 12z"/></svg>' };
export class RevueUI extends RenduUI {
  constructor(app) { super(app); addEventListener('resize', () => { if (this.screen === 'revue') this.taillerRevue(); }); }

  // --- la fin de la course, à la télé
  telefin() {
    const F = this.app.fint, r = this.app.race, p = r.player; if (!F) return; this.hTf = null; this.set('telefin', `<div class="tf"><div class="tf-h"><b>${p.dead ? 'Hors course' : `Tu finis ${ordinal(p.pos)}`}</b><span class="tf-d"><i></i>En direct</span></div><div class="tf-l"></div><div class="tf-b">${F.reste ? '' : '<button class="btn go" data-f data-a="tf-reste">Regarder la fin</button>'}<button class="btn" ${F.reste ? 'data-f' : ''} data-a="tf-res" data-back>Résultats</button></div></div>`); this.teleMaj(r);
  }
  teleMaj(r) {
    const e = $('.tf-l', this.el), F = this.app.fint; if (!e || !F) return; const O = r.order.filter((c) => !c.out || c.finished), t = O.find((c) => c.finished), k = Math.max(0, O.indexOf(F.c)), a = clamp(k - 2, 0, Math.max(0, O.length - 5));
    const txt = (c) => (c.finished ? c === t ? fmtTime(c.finishTime) : gapTxt(c.finishTime - t.finishTime, 1) : c.dead ? 'Abandon' : `Tour ${clamp(c.lap + 1, 1, r.laps)}/${r.laps}`), h = O.slice(a, a + 5).map((c) => `<button data-a="tf-c" data-v="${c.id}" class="${c === F.c ? 'vu' : ''} ${c.isPlayer ? 'cmoi' : ''}" ${c.finished || c.dead ? 'disabled' : ''}><u>${c.pos}</u>${rond(c.color)}<span>${esc(c.name)}</span><em>${c.finished || c.dead || r.laps > 1 && !r.ligne ? txt(c) : 'En course'}</em></button>`).join(''); if (e.innerHTML !== h && this.hTf !== h) { this.hTf = h; e.innerHTML = h; }
  }

  // --- avant de partir en poursuite : les autres sont déjà en piste
  attente(r, reste) { if (this.screen !== 'attente') { if (this.screen) return; this.hTf = null; this.set('attente', '<div class="tf"><div class="tf-h"><b></b><span class="tf-d"><i></i>En direct</span></div><div class="tf-l"></div><div class="tf-b"><button class="btn go" data-f data-a="at-va">Passer l\'attente</button></div></div>'); } $('.tf-h b', this.el).textContent = `Tu pars dans ${Math.ceil(reste)} s`; const Q = r.pours, O = r.order.filter((c) => !c.dead), k = O.indexOf(r.player), a = clamp(k - 3, 0, Math.max(0, O.length - 5)), h = O.slice(a, a + 5).map((c) => `<button disabled class="${c === this.app.view.watch ? 'vu' : ''} ${c.isPlayer ? 'cmoi' : ''}"><u>${c.pos}</u>${rond(c.color)}<span>${esc(c.name)}</span><em>${Q.attend(c) ? `part à ${fmtTime(c.retard).slice(0, -3)}` : 'En course'}</em></button>`).join(''); if (this.hTf !== h) { this.hTf = h; $('.tf-l', this.el).innerHTML = h; } }

  // --- la revue
  revue(D) {
    const R = D.R, duo = R.P.length > 1, n = R.P.length; this.rvB = false; this.rvT = null; this.rvN = 0; this.rvC = null;
    this.set('revue', `<div class="rv ${n > 8 ? 'foule' : ''}"><div class="rv-l" role="group" aria-label="Qui suivre">${R.P.map((_, k) => `<button data-a="rv-f" data-k="${k}"><u>${k + 1}</u><i></i><span></span><em></em></button>`).join('')}</div>
      <div class="rv-h"><b>${esc(D.titre || 'Revoir')}</b><small></small></div><div class="rv-m"><canvas></canvas></div><div class="rv-a" aria-live="polite"></div>
      <div class="rv-b"><canvas class="rv-c" role="slider" tabindex="0" aria-label="Avancement du parcours"></canvas><div class="rv-k"><button class="btn ic" data-a="rv-debut" aria-label="Depuis le début">${IC.debut}</button><button class="btn go ic" data-f data-a="rv-joue" aria-label="Lecture ou pause"></button><button class="btn" data-a="rv-vit" aria-label="Vitesse"></button><button class="btn" data-a="rv-cam"></button>${duo ? '<button class="btn" data-a="rv-rec" aria-pressed="false">Ensemble à chaque virage</button><button class="btn" data-a="rv-bil">Où ça se joue</button>' : ''}<button class="btn alt" data-a="rv-fin" data-back>Retour</button></div></div><div class="plate rv-p" hidden></div></div>`);
    const c = $('.rv-c', this.el), va = (e) => { const b = c.getBoundingClientRect(); R.allerA(R.dep + (R.but - R.dep) * clamp((e.clientX - b.left) / b.width, 0, 1)); this.dire(null); this.rvN = 0; }; c.onpointerdown = (e) => { this.rvJ = R.joue; R.joue = false; try { c.setPointerCapture(e.pointerId); } catch { /* vieux navigateur */ } va(e); }; c.onpointermove = (e) => { if (e.buttons && this.rvJ !== undefined) va(e); }; c.onpointerup = c.onpointercancel = () => { if (this.rvJ !== undefined) { R.joue = this.rvJ && !R.fini; this.rvJ = undefined; this.boutonsR(); } };
    this.taillerRevue(); this.boutonsR(); this.revueMaj(0);
  }
  get D() { return this.app.rv; }
  nomR(i) { return esc(this.D.R.P[i].nom); }
  boutonsR() { const R = this.D?.R; if (!R || this.screen !== 'revue') return; const b = (k) => $(`[data-a="rv-${k}"]`, this.el); b('joue').innerHTML = R.joue ? IC.pause : IC.joue; b('vit').textContent = ditV(R.vit); b('cam').textContent = VUES[this.D.vue][1]; b('rec')?.setAttribute('aria-pressed', R.recale); b('bil')?.setAttribute('aria-pressed', this.rvB); }
  dire(h) { const e = $('.rv-a', this.el); if (!e) return; if (h) { e.innerHTML = h; e.classList.add('on'); clearTimeout(this.rvD); this.rvD = setTimeout(() => e.classList.remove('on'), 3600); } else e.classList.remove('on'); }
  // à chaque image ; les textes ne changent que quelques fois par seconde
  revueMaj() {
    if (this.screen !== 'revue') return; const D = this.D, R = D.R, a = R.annonce(); if (a) { const d = a.d, g = d < 0 ? a.i : a.v, p = d < 0 ? a.v : a.i; this.dire(`<b>${esc(a.q.nom)}</b> ${Math.abs(d) < 0.03 ? `${this.nomR(a.i)} et ${this.nomR(a.v)} font pareil` : `${rond(R.P[g].teinte)}${this.nomR(g)} prend <b>${sec(Math.abs(d))} s</b> à ${this.nomR(p)}`}`); }
    if (R.joue !== this.rvJ0) { this.rvJ0 = R.joue; this.boutonsR(); } this.curseurR(); if (this.rvN++ % 8) return;
    const L = [...this.el.querySelectorAll('.rv-l>button')]; R.L.forEach((p, k) => { const b = L[k], h = `${p.nom}|${p.out ? 'x' : p.d.toFixed(2)}|${p.i === R.f}|${p.fini}`; if (b.h === h) return; b.h = h; b.dataset.v = p.i; b.className = `${p.i === R.f ? 'vu' : ''} ${p.fini ? 'fini' : ''}`; b.children[1].style.background = p.teinte; b.children[2].textContent = p.nom; b.children[3].textContent = p.out || p.d === Infinity ? 'Abandon' : k && p.d > 0 ? gapTxt(p.d) : p.fini && p.time !== null && !R.recale ? fmtTime(p.time) : k ? '=' : 'Devant'; });
    const q = R.S[R.j], T = R.T; $('.rv-h small', this.el).textContent = `${R.laps > 1 && !T.mont ? `Tour ${q.tour + 1} sur ${R.laps}, ` : ''}${petit(q.nom)}. ${fmtTime(Math.min(R.t, R.P[R.f].raw))}`; if (this.rvN % 24 === 1) this.carteR();
  }

  // --- la courbe : pour chacun, le retard sur le meilleur, le long du parcours. Une bande en bas dit qui a été le plus rapide dans chaque virage
  taillerRevue() { this.app.cadrerRevue($('.rv-b', this.el)); for (const c of this.el.querySelectorAll('.rv canvas')) { const b = c.getBoundingClientRect(), d = Math.min(2.5, devicePixelRatio || 1); c.width = Math.max(2, Math.round(b.width * d)); c.height = Math.max(2, Math.round(b.height * d)); c.d = d; } this.rvC = null; this.rvM = null; if (this.D) { this.curseurR(); this.carteR(); } }
  fondCourbe(c) {
    const R = this.D.R, W = c.width, H = c.height, d = c.d, o = document.createElement('canvas'), g = o.getContext('2d'), N = Math.round(W / 2), bas = 7 * d, x = (s) => ((s - R.dep) / (R.but - R.dep)) * W, seul = R.P.length < 2; o.width = W; o.height = H; const C = R.P.map((p) => R.courbe(p.i, R.ref, N)); let m = 0.4; C.forEach((q, i) => { if (R.P[i].time !== null || i === R.f) for (const v of q) if (Number.isFinite(v)) m = Math.max(m, v); }); let lo = 0; C.forEach((q) => { for (const v of q) if (v < lo) lo = v; }); lo = Math.max(lo, -m); const haut = 6 * d, y = (v) => haut + ((clamp(v, lo, m) - lo) / (m - lo)) * (H - bas - haut - 5 * d);
    g.fillStyle = 'rgba(241,232,214,.16)'; for (const q of R.S) { if (q.tour && !q.k) { g.fillRect(x(q.de) - d, 0, 2 * d, H - bas); } } g.fillStyle = 'rgba(241,232,214,.09)'; for (const q of R.S) if (q.i % 2) g.fillRect(x(q.de), 0, x(q.a) - x(q.de), H - bas); if (!seul) { g.fillStyle = 'rgba(241,232,214,.5)'; g.fillRect(0, y(0) - d / 2, W, d); }
    // l'échelle, en secondes
    const pas = [0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 30, 60, 120, 300].find((p) => m / p <= 2.4) || 600; g.font = `600 ${11 * d}px "FR Texte",sans-serif`; g.textAlign = 'right'; if (!seul) for (let v = pas; v <= m; v += pas) { g.fillStyle = 'rgba(241,232,214,.16)'; g.fillRect(0, y(v), W, d / 2); g.fillStyle = 'rgba(241,232,214,.75)'; g.fillText(`+${String(Math.round(v * 10) / 10).replace('.', ',')} s`, W - 4 * d, y(v) - 2 * d); }
    g.lineJoin = 'round'; const ordre = R.P.map((p) => p.i).sort((a, b) => (a === R.f) - (b === R.f)); if (!seul) for (const i of ordre) { const f = i === R.f; for (const [w, col, al] of f ? [[5.5, '#17181a', 0.9], [3, R.P[i].teinte, 1]] : [[1.8, R.P[i].teinte, 0.8]]) { g.globalAlpha = al; g.strokeStyle = col; g.lineWidth = w * d; g.beginPath(); let on = false; C[i].forEach((v, k) => { if (!Number.isFinite(v)) { on = false; return; } const X = (k / N) * W, Y = y(v); if (on) g.lineTo(X, Y); else g.moveTo(X, Y); on = true; }); g.stroke(); } } g.globalAlpha = 1;
    for (const q of R.S) { const D = R.P.map((p) => R.duree(p.i, q)), b = D.reduce((a, v, i) => (v !== null && (a < 0 || v < D[a]) ? i : a), -1); g.fillStyle = b < 0 ? '#777' : R.P[b].teinte; g.fillRect(x(q.de) + d / 2, H - bas, Math.max(d, x(q.a) - x(q.de) - d), bas); } return { o, f: R.f, y, C, N };
  }
  curseurR() {
    const c = $('.rv-c', this.el), R = this.D.R; if (!c) return; if (!this.rvC || this.rvC.f !== R.f) this.rvC = this.fondCourbe(c); const g = c.getContext('2d'), F = this.rvC, W = c.width, H = c.height, d = c.d, s = clamp((R.P[R.f].s - R.dep) / (R.but - R.dep), 0, 1), X = s * W; g.clearRect(0, 0, W, H); g.drawImage(F.o, 0, 0); g.fillStyle = 'rgba(14,14,15,.34)'; g.fillRect(X, 0, W - X, H); g.fillStyle = '#fbf6ea'; g.fillRect(X - d, 0, 2 * d, H); if (R.P.length > 1) { const v = F.C[R.f][Math.round(s * F.N)]; if (Number.isFinite(v)) { g.beginPath(); g.arc(X, F.y(v), 5 * d, 0, 7); g.fillStyle = R.P[R.f].teinte; g.fill(); g.lineWidth = 2 * d; g.strokeStyle = '#fbf6ea'; g.stroke(); } }
  }
  // --- la carte : chaque tronçon a la couleur du plus rapide, et tout le monde s'y déplace
  carteR() {
    const c = $('.rv-m canvas', this.el), A = this.app, R = this.D.R, m = A.map; if (!c || !m) return; const T = R.T, C = T.cumul, V = C ? A.view.T : T, W = c.width, H = c.height, k = Math.min(W / m.W, H / m.Ht), ox = (W - m.W * k) / 2, oy = (H - m.Ht * k) / 2, X = (x) => (x * m.s + m.ox) * k + ox, Y = (y) => (y * m.s + m.oy) * k + oy, tr = R.S[R.j].tour, cle = `${tr}|${C ? A.view.dk : 0}|${W}|${m.b === this.rvB0}`;
    if (!this.rvM || this.rvM.cle !== cle) { this.rvB0 = m.b; const o = document.createElement('canvas'); o.width = W; o.height = H; const g = o.getContext('2d'); g.drawImage(m.b, ox, oy, m.W * k, m.Ht * k); if (R.P.length > 1 && !C) { g.lineCap = 'butt'; g.lineJoin = 'round'; g.lineWidth = 5 * k * (T.big ? 1 : 1.5); for (const q of R.S) { if (q.tour !== tr) continue; const D = R.P.map((p) => R.duree(p.i, q)), b = D.reduce((a, v, i) => (v !== null && (a < 0 || v < D[a]) ? i : a), -1); if (b < 0) continue; g.strokeStyle = R.P[b].teinte; g.beginPath(); for (let s = q.de, i = 0; s <= q.a + 0.1; s += Math.max(T.ds, 3)) { i = Math.floor((((s % T.len) + T.len) % T.len) / T.ds) % T.n; g.lineTo(X(T.px[i]), Y(T.py[i])); } g.stroke(); } } this.rvM = { o, cle: `${tr}|${C ? A.view.dk : 0}|${W}|true` }; }
    const g = c.getContext('2d'); g.clearRect(0, 0, W, H); g.drawImage(this.rvM.o, 0, 0); for (const p of [...R.P].sort((a, b) => (a.i === R.f) - (b.i === R.f))) { if (p.c.out) continue; const f = p.i === R.f; g.beginPath(); g.arc(X(p.c.x), Y(p.c.y), (f ? 8 : 6) * m.k * k, 0, 7); g.fillStyle = p.teinte; g.fill(); g.lineWidth = (f ? 3.5 : 2) * k; g.strokeStyle = f ? '#fbf6ea' : '#17181a'; g.stroke(); } void V;
  }

  // --- le bilan : virage par virage, le temps de chacun
  bilanR() {
    const e = $('.rv-p', this.el), D = this.D, R = D.R; e.hidden = !this.rvB; this.el.querySelector('.rv').classList.toggle('bil', this.rvB); this.boutonsR(); if (!this.rvB) return; const O = R.P.slice().sort((a, b) => (a.time ?? 1e9) - (b.time ?? 1e9) || a.i - b.i), t = this.rvT, L = R.table(t), v = R.rival(), f = R.f, j = (i) => this.nomR(i), liste = (P) => P.map((q) => `<button data-a="rv-va" data-v="${q.i}">${esc(petit(q.nom))} (${sec(Math.abs(q.d))} s)</button>`).join(', ');
    const P = v < 0 ? [] : R.pertes(f, v, t), pire = P.filter((q) => q.d > 0.04).slice(0, 3), bon = P.filter((q) => q.d < -0.04).reverse().slice(0, 3).sort((a, b) => a.d - b.d), tot = P.reduce((s, q) => s + q.d, 0);
    e.innerHTML = `<div class="rv-ph"><h2>Où ça se joue</h2>${R.laps > 1 && !R.T.mont ? `<div class="chips" role="group"><button data-a="rv-tour" data-v="" aria-pressed="${t === null}">${R.laps > 2 ? `Les ${R.laps} tours` : 'Les deux tours'}</button>${Array.from({ length: R.laps }, (_, i) => `<button data-a="rv-tour" data-v="${i}" aria-pressed="${t === i}">Tour ${i + 1}</button>`).join('')}</div>` : ''}<button class="btn alt" data-a="rv-bil">Fermer</button></div>
      ${v < 0 ? '' : `<p class="rv-d">${rond(R.P[f].teinte)}<b>${j(f)}</b> ${Math.abs(tot) < 0.005 ? 'fait jeu égal avec' : tot > 0 ? `perd ${sec(tot)} s sur` : `gagne ${sec(-tot)} s sur`} ${rond(R.P[v].teinte)}<b>${j(v)}</b>. ${pire.length ? `Temps perdu : ${liste(pire)}. ` : ''}${bon.length ? `Temps gagné : ${liste(bon)}.` : ''}</p>`}
      <div class="scroll rv-t"><table><thead><tr><th></th>${O.map((p) => `<th class="${p.i === f ? 'vu' : ''}"><button data-a="rv-f" data-v="${p.i}">${rond(p.teinte)}${esc(p.nom)}</button></th>`).join('')}</tr></thead><tbody>${L.map((q) => `<tr><th><button data-a="rv-va" data-v="${q.i}">${esc(q.nom)}</button></th>${O.map((p) => { const d = q.D[p.i], b = d !== null && d <= q.min + 1e-6; return `<td class="${b ? 'g' : ''} ${p.i === f ? 'vu' : ''}">${d === null ? '' : b ? sec(d) : gapTxt(d - q.min)}</td>`; }).join('')}</tr>`).join('')}</tbody><tfoot><tr><th>${t === null ? 'Temps final' : 'Tour complet'}</th>${O.map((p) => `<td class="${p.i === f ? 'vu' : ''}">${t === null ? (p.time === null ? 'Abandon' : fmtTime(p.time)) : L.some((q) => q.D[p.i] === null) ? '' : fmtTime(L.reduce((s, q) => s + q.D[p.i], 0))}</td>`).join('')}</tr></tfoot></table></div>`;
  }
  key(k, e) {
    if (this.screen === 'revue' && this.D) { const R = this.D.R, s = R.P[R.f].s, pas = (R.but - R.dep) / 60; if (k === 'Space' && !e?.target?.closest?.('button')) { this.act('rv-joue'); e?.preventDefault?.(); return; } if ((k === 'ArrowLeft' || k === 'ArrowRight') && !this.rvB) { R.allerA(s + (k === 'ArrowLeft' ? -pas : pas)); return; } if (k === 'KeyV') { this.act('rv-cam'); return; } } return super.key(k, e);
  }
  async act(a, v, b) {
    const A = this.app, snd = (k = 'click') => A.sound.ui(k); if (a === 'at-va') { snd(); A.passerAttente(); return; } if (a === 'poursuite') { snd(); return A.poursuivre(); } if (a === 'tf-reste') { snd(); A.regarder(); return; } if (a === 'tf-res') { snd(); if (A.fint) A.fint.sortir = true; return; } if (a === 'tf-c') { const F = A.fint, c = A.race.cars[+v]; if (F && c && !c.finished && !c.dead) { snd('move'); F.c = c; F.main = true; F.reste = true; this.telefin(); } return; }
    if (a === 'rv-tt' || a === 'rv-round' || a === 'rv-gp' || a === 'rv-match') { snd(); return this.ouvrirR(a.slice(3), v); } const R = this.D?.R; if (!a.startsWith('rv-') || !R) return super.act(a, v, b); snd(a === 'rv-f' ? 'move' : 'click');
    switch (a) {
      case 'rv-joue': if (R.fini) { R.aller(0); R.joue = true; } else R.joue = !R.joue; this.boutonsR(); return; case 'rv-debut': R.aller(0); R.joue = true; this.boutonsR(); return; case 'rv-vit': R.vit = VITS[(VITS.indexOf(R.vit) + 1) % VITS.length]; this.boutonsR(); return; case 'rv-cam': A.vueRevue(this.D.vue + 1); this.boutonsR(); return;
      case 'rv-f': if (v === undefined) return; R.suivre(+v); this.rvN = 0; if (this.rvB) this.bilanR(); return; case 'rv-rec': R.recaler(!R.recale); this.boutonsR(); this.rvN = 0; this.dire(R.recale ? 'Tout le monde repart en même temps à chaque virage.' : 'Chacun à son heure, comme en vrai.'); return;
      case 'rv-bil': this.rvB = !this.rvB; if (this.rvB) { this.rvJ2 = R.joue; R.joue = false; } else if (this.rvJ2) R.joue = true; this.bilanR(); return; case 'rv-tour': this.rvT = v === '' ? null : +v; this.bilanR(); return;
      // aller voir un virage : on y est quelques mètres avant, tout le monde aligné
      case 'rv-va': { this.rvB = false; this.bilanR(); R.recaler(true); R.allerA(R.S[+v].de + 0.5); R.joue = true; this.rvN = 0; this.boutonsR(); return; }
      case 'rv-fin': if (this.rvB) { this.rvB = false; this.bilanR(); return; } A.fermerRevue(); return;
    }
  }
  // --- d'où l'on vient, et où l'on retourne
  async ouvrirR(d, v) {
    const A = this.app, c = A.pro.chrono, rien = () => { const h = $('.res .head p', this.el); if (h) h.textContent = 'Il ne reste pas de trace de ces passages : ils datent d\'avant.'; A.sound.ui('no'); };
    if (d === 'gp') { const [o, r, out] = this.finGP; return A.revoir({ o, ro: A.derRo, L: A.passagesGP(r), moi: r.cars.indexOf(r.player), course: true, titre: placeById(o.track).name, retour: () => this.pureResults(o, r, out) }); }
    if (d === 'tt') { const f = this.finTT, o = f[0], L = await A.passagesTT(o); return A.revoir({ o, L, moi: 0, titre: placeById(o.track).name, retour: () => this.ttResults(...f) }); }
    const k = v === undefined || v === '' ? c.round : +v, L = await A.passagesC(c, k), av = this.finM; if (!L.some((q) => q.str)) { rien(); return; } L.sort((a, b) => a.time - b.time); return A.revoir({ o: A.offreC(c, k), L, titre: this.lieuDit(c, k), retour: () => A.versC(...(d === 'match' ? ['finMatch', ...av] : ['chronoRound'])) });
  }
  ttResults(...f) { super.ttResults(...f); const P = this.app.passage; if (P?.str && f[1].time) this.boutonR('tt', this.app.offer.kind === 'chrono' && this.app.pro.chrono?.players.length + this.app.pro.chrono?.bots.length > 1 ? 'Revoir avec les autres' : 'Revoir l\'essai'); }
  pureResults(o, r, out) { super.pureResults(o, r, out); this.finGP = [o, r, out]; if (this.app.films && r.player.laps) this.boutonR('gp', 'Revoir la course'); }
  boutonR(k, t, v = '') { const L = this.el.querySelectorAll('.res .acts'), e = L[L.length - 1]; e?.insertAdjacentHTML('beforeend', `<button class="btn" data-a="rv-${k}" data-v="${v}">${t}</button>`); }
  chronoRound() { super.chronoRound(); const c = this.app.cc(); if (!c.jeu && (c.results[c.round] || []).some((e, i) => e?.time && i < c.players.length)) this.boutonR('round', 'Revoir tout le monde'); }
  finMatch(r, k) { super.finMatch(r, k); this.finM = [r, k]; const c = this.app.cc(); if (c.jeu || r.quoi === 'egal') return; r.e.L.forEach((q, i) => { if (q.va !== null && q.vb !== null) this.boutonR('match', r.e.L.length > 1 ? `Revoir le circuit ${i + 1}` : 'Revoir le match', q.k); }); }
}
