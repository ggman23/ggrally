// Analyse du tour : carte colorée, retard et vitesse le long du circuit, virage par virage.
import { MissionsUI } from './uimissions.js';
import { gapTxt } from './uimodes.js';
import { esc, fmtTime, clamp } from './util.js';
import { placeById } from './data/places.js';
import { racerById, kmhDe } from './data/race.js';
import { teinte } from './chrono.js';
import { TON } from './vision.js';
import * as X from './telemetrie.js';

const $ = (s, r = document) => r.querySelector(s), f1 = (v) => v.toFixed(1), PAS = X.PAS, MOI = '#1f5fd6', REF = '#c25e00', INK = '#17181a';
const sec = (t) => t.toFixed(2).replace('.', ','), signe = (d) => (d > 0.035 ? 'perdu' : d < -0.035 ? 'gagne' : 'egal');
const place = (T, x, k, o = x.o[k]) => T.at(k * PAS, o), long = (n) => (n < 0 ? `${-n} m plus tôt` : n > 0 ? `${n} m plus tard` : 'au même endroit');

export class ChronoUI extends MissionsUI {
  constructor(app) { super(app); addEventListener('resize', () => { if (this.screen === 'analyse' || this.screen === 'anavir') this.tracer(); }); }

  // --- ouverture : d = { o, T, tours, rec, best, mon, Q, tiers }
  analyse(d, retour) { const a = this.an; if (d) this.an = { d, retour: retour || a?.retour, moi: d.best, ref: d.rec && d.best !== 'rec' ? 'rec' : 'mon', v: null, mot: '' }; this.m = 'tt'; this.liste(); }
  // après l'exercice, on retrouve le même virage
  revenirAnalyse(q, r) { const i = this.R?.S.findIndex((s) => s.k === q.k); this.an.mot = r.n ? `${r.n} passage${r.n > 1 ? 's' : ''}. Ton mieux : ${gapTxt(r.d)} s sur la référence.` : ''; this.virage(i >= 0 ? i : 0); }
  get pile() { const { d } = this.an; return [...(d.rec ? [d.rec] : []), ...d.tours, ...(d.idl ? [d.idl] : []), ...(d.mon ? [d.mon] : [])]; }
  // la comparaison en cours
  calc() {
    const { d, moi, ref } = this.an, P = this.pile, A = P.find((q) => q.id === moi) || P[0], B0 = P.find((q) => q.id === ref && q !== A) || P.find((q) => q !== A), T = d.T, kmh = kmhDe(racerById(d.o.car), !!T.big); if (!B0) return (this.R = null); const B = B0.dep && A.x.arret ? { ...B0, x: B0.dep } : B0;
    return (this.R = { T, A, B, kmh, ...X.comparer(T, A.x, B.x, { kmh, coupes: d.Q }) });
  }
  titreAn() { const { o } = this.an.d; return `${esc(placeById(o.track).name)}, ${esc(racerById(o.car).name)}`; }

  liste() {
    const a = this.an, d = a.d, R = d.attente ? null : this.calc(), P = this.pile, ch = (k, L, v) => `<div class="chips" role="group">${L.map((q) => `<button data-a="an-${k}" data-v="${q.id}" aria-pressed="${q.id === v}">${esc(q.nom)}</button>`).join('')}</div>`; let corps = '<p class="an-at">Le moniteur boucle son tour, pour te donner une référence…</p>';
    if (!d.attente && !R) corps = '<p>Il n\'y a qu\'un tour ici, et rien à quoi le comparer.</p>';
    if (R) {
      const { S, A, B, total } = R, pire = S.map((s, i) => [s.dt, i]).filter((e) => e[0] > 0.06 && !S[e[1]].depart).sort((x, y) => y[0] - x[0]).slice(0, 3), mx = Math.max(0.12, ...S.filter((s) => !s.depart).map((s) => Math.abs(s.dt))), id = d.tours.length > 1 ? X.ideal(d.tours.map((q) => q.x), S) : null, bout = Math.min(...d.tours.map((q) => q.x.time)), nr = B.id === 'idl' ? 'ton tour idéal' : B.id === 'mon' ? 'le moniteur' : B.id === 'rec' ? `ton ${B.nom.toLowerCase()}` : `ton ${B.nom.toLowerCase()}`;
      const tiers = d.tiers ? [0, ...d.tiers, 0].slice(0, 3).map((s, i) => { const e = i < 2 ? d.tiers[i] : null, t = (x) => (e ? X.tempsA(x, e) : x.time) - (i ? X.tempsA(x, s) : 0); return `<div class="${signe(t(A.x) - t(B.x))}"><small>Secteur ${i + 1}</small><b>${sec(t(A.x))}</b><em>${gapTxt(t(A.x) - t(B.x))}</em></div>`; }).join('') : '';
      corps = `<div class="an-qui"><span>Ton tour</span>${ch('moi', P.filter((q) => q.id !== 'mon' && q.id !== 'idl'), A.id)}<span>Comparé à</span>${ch('ref', [...P.filter((q) => q.id !== A.id)].reverse(), B.id)}</div>
      <div class="an-tot"><b class="${signe(total)}">${gapTxt(total)} s</b><p>${fmtTime(A.x.time)} contre ${fmtTime(B.x.time)}. ${total <= 0 ? `Tu bats ${nr}.` : pire.length ? `Le plus gros se perd ici : ${pire.map(([t, i]) => `<button data-a="an-v" data-v="${i}">${S[i].nom.toLowerCase()} (${gapTxt(t)})</button>`).join(', ')}` : 'Rien de flagrant : ça se perd un peu partout.'}</p></div>
      ${tiers ? `<div class="an-sec">${tiers}</div>` : ''}${id && id.time < bout - 0.02 ? `<p class="petit">En mettant bout à bout tes meilleurs passages de l'essai : <b>${fmtTime(id.time)}</b>, soit ${gapTxt(id.time - bout)} s sur ton meilleur tour.</p>` : ''}
      <div class="an-ch"><h3>Retard cumulé <small>en secondes ; quand la courbe monte, tu perds</small></h3><div id="an-c1" class="an-c"></div><h3>Vitesse <small>en km/h</small></h3><div class="an-lg"><span><i style="background:${MOI}"></i>${esc(A.nom)}</span><span><i style="background:${REF}"></i>${esc(B.nom)}</span></div><div id="an-c2" class="an-c"></div><p id="an-lu" aria-live="polite">Glisse sur les courbes pour lire un point du circuit.</p></div>
      <h3 class="sub">Virage par virage</h3><div class="an-ls">${S.map((s, i) => `<button class="an-l ${signe(s.dt)}" data-a="an-v" data-v="${i}"><i>${s.num[0] ?? ''}</i><span><b>${s.nom}</b><small>${s.conseil}</small></span><em>${gapTxt(s.dt)}<u><s style="width:${Math.round(clamp(Math.abs(s.dt) / mx, 0.02, 1) * 50)}%"></s></u></em></button>`).join('')}</div>`;
    }
    this.set('analyse', `<div class="an"><div class="plate an-g"><div id="an-m"></div><div class="an-lm"><span class="gagne"><i></i>Tu gagnes</span><span class="egal"><i></i>Pareil</span><span class="perdu"><i></i>Tu perds</span></div></div><div class="plate an-d"><div class="an-h"><h2>Analyse du tour</h2><small>${this.titreAn()}</small><button class="btn alt" data-f data-back data-a="an-retour">Retour</button></div><div class="scroll">${corps}</div></div></div>`); this.tracer();
  }

  virage(i) {
    const R = this.R || this.calc(); if (!R) return; const { S, A, B, T, kmh } = R, n = S.length; i = ((i % n) + n) % n; this.an.v = i; const s = S[i], m = kmh / 3.6, k = (v) => Math.round(v * kmh), rows = [], mot = this.an.mot; this.an.mot = ''; const row = (t, a, b, e) => rows.push(`<tr><td>${t}</td><td>${a}</td><td>${b}</td><td>${e}</td></tr>`), dk = (a, b) => { const d = k(a) - k(b); return d ? `${d > 0 ? '+' : '−'}${Math.abs(d)}` : '='; };
    row('Temps', sec(X.duree(A.x, s)), sec(X.duree(B.x, s)), gapTxt(s.dt)); row('Vitesse en arrivant', k(s.moi.pointe), k(s.ref.pointe), dk(s.moi.pointe, s.ref.pointe)); row('Au plus lent', k(s.moi.vmin), k(s.ref.vmin), dk(s.moi.vmin, s.ref.vmin)); row('En sortie', k(s.moi.sortie), k(s.ref.sortie), dk(s.moi.sortie, s.ref.sortie));
    const fr = s.moi.f >= 0 && s.ref.f >= 0 ? long(Math.round((s.moi.f - s.ref.f) * PAS * m)) : s.moi.f >= 0 ? 'lui ne freine pas' : s.ref.f >= 0 ? 'tu ne freines pas' : 'personne ne freine', gz = long(Math.round((s.moi.r - s.ref.r) * PAS * m)), libre = !(B.x.muet && B.id !== 'mon') && !this.an.d.o.portes;
    this.set('anavir', `<div class="an"><div class="plate an-g"><div id="an-m"></div><div class="an-lm"><span><i style="background:${MOI}"></i>${esc(A.nom)}</span><span><i style="background:${REF}"></i>${esc(B.nom)}</span><span class="mk"><svg viewBox="0 0 14 14"><path d="M7 1v12" stroke="#17181a" stroke-width="4"/></svg>Freinage</span><span class="mk"><svg viewBox="0 0 14 14"><circle cx="7" cy="7" r="5" fill="#17181a"/></svg>Au plus lent</span><span class="mk"><svg viewBox="0 0 14 14"><path d="M7 1l6 11H1z" fill="#17181a"/></svg>Gaz</span></div></div>
      <div class="plate an-d"><div class="an-h"><h2>${s.nom}</h2><small>${X.genre(s)}</small><b class="an-dt ${signe(s.dt)}">${gapTxt(s.dt)}</b></div><div class="scroll">${mot ? `<p class="good an-mot">${mot}</p>` : ''}<p class="an-co">${s.conseil}</p>
      <table class="an-t"><thead><tr><th></th><th><i style="background:${MOI}"></i>Toi</th><th><i style="background:${REF}"></i>${B.id === 'mon' ? 'Moniteur' : 'Référence'}</th><th>Écart</th></tr></thead><tbody>${rows.join('')}</tbody></table><p class="petit">Freinage : ${fr}. Remise des gaz : ${gz}.</p>
      <div class="an-ch"><h3>Vitesse <small>en km/h</small></h3><div id="an-c2" class="an-c"></div>${A.x.muet || B.x.muet ? '' : '<h3>Pédales <small>noir : frein, plein : gaz, vide : rien</small></h3><div id="an-pd" class="an-c"></div>'}<p id="an-lu" aria-live="polite">Glisse sur la courbe pour lire un point.</p></div></div>
      <div class="acts">${libre ? '<button class="btn go" data-f data-a="an-boucle">Travailler ce virage</button>' : ''}<button class="btn" data-a="an-v" data-v="${i - 1}" aria-label="Virage précédent">‹</button><button class="btn" data-a="an-v" data-v="${i + 1}" aria-label="Virage suivant">›</button><button class="btn alt" data-back data-a="an-liste">Tout le tour</button></div></div></div>`); this.tracer();
  }

  // --- dessins, à la taille exacte de leur cadre
  tracer() {
    const R = this.an?.d.attente ? null : this.R, zoom = this.screen === 'anavir'; this.vue = null; if (zoom) this.carteZoom(R, R.S[this.an.v]); else this.carte(R); if (!R) return; const N = R.A.x.t.length - 1, z = zoom ? X.zone(R.T, R.S[this.an.v], R.B.x) : null, v = (this.vue = z ? { a: Math.max(0, z.a - 10), b: Math.min(N, z.b + 6) } : { a: 0, b: N });
    if (!zoom) this.courbe($('#an-c1'), v, [{ f: (k) => R.d[k], c: INK }], 104, { zero: true }); this.courbe($('#an-c2'), v, [{ f: (k) => R.B.x.v[k] * R.kmh, c: REF }, { f: (k) => R.A.x.v[k] * R.kmh, c: MOI }], zoom ? 120 : 128, { bas: !zoom }); if ($('#an-pd')) this.pedales($('#an-pd'), v);
  }
  cadreCarte(e, B, mg) { const W = e.clientWidth, H = e.clientHeight, s = Math.min((W - 2 * mg) / Math.max(1, B[2] - B[0]), (H - 2 * mg) / Math.max(1, B[3] - B[1])), ox = W / 2 - ((B[0] + B[2]) / 2) * s, oy = H / 2 - ((B[1] + B[3]) / 2) * s; return { W, H, s, X: (x) => x * s + ox, Y: (y) => y * s + oy }; }
  carte(R) {
    const e = $('#an-m'), T = this.an.d.T; if (!e) return; let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (let i = 0; i < T.n; i++) { x0 = Math.min(x0, T.px[i]); x1 = Math.max(x1, T.px[i]); y0 = Math.min(y0, T.py[i]); y1 = Math.max(y1, T.py[i]); } const C = this.cadreCarte(e, [x0, y0, x1, y1], 40), pt = (i) => `${f1(C.X(T.px[i % T.n]))} ${f1(C.Y(T.py[i % T.n]))}`, st = Math.max(1, Math.floor(T.n / 700)); let D = 'M' + pt(0); for (let i = st; i < T.n; i += st) D += 'L' + pt(i); D += 'Z'; let h = `<path d="${D}" class="fd"/>`;
    if (!R) h += `<path d="${D}" class="nu"/>`; else {
      const N = R.d.length - 1, P = Math.max(4, Math.round(N / 220)), G = { [TON.GAIN]: '', [TON.PERTE]: '', [TON.NEUTRE]: '' }, S0 = R.S[0]; for (let a = 0; a < N; a += P) { const b = Math.min(N, a + P), dep = S0.depart && a * PAS < 100, c = dep ? TON.NEUTRE : teinte(((R.d[b] - R.d[a]) * 100) / ((b - a) * PAS)), i0 = Math.round((a * PAS) / T.ds), i1 = Math.round((b * PAS) / T.ds); let q = 'M' + pt(i0); for (let i = i0 + 1; i <= i1; i++) q += 'L' + pt(i); G[c] += q; }
      h += `<path d="${G[TON.NEUTRE]}" stroke="${TON.NEUTRE}" class="tr"/><path d="${G[TON.GAIN]}" stroke="${TON.GAIN}" class="tr"/><path d="${G[TON.PERTE]}" stroke="${TON.PERTE}" class="tr"/><path d="${G[TON.PERTE]}" class="ha"/>`;
      // un numéro par virage, du côté extérieur ; les plus coûteux avec leur écart
      const L = [], ord = R.S.map((s, i) => [Math.abs(s.dt), i]).sort((a, b) => b[0] - a[0]); for (const [, i] of ord) { const s = R.S[i], sg = -(Math.sign(s.d) || 1); let best = null; for (const [o, r] of [[sg, 24], [-sg, 24], [sg, 36], [-sg, 36], [sg, 50]]) { const p = T.at(s.k * PAS, (o * r) / C.s), x = clamp(C.X(p.x), 14, C.W - 14), y = clamp(C.Y(p.y), 14, C.H - 14); if (!L.some((q) => Math.hypot(q.x - x, q.y - y) < 25)) { best = { x, y, i }; break; } } if (best) L.push({ ...best, g: L.length < 3 && Math.abs(s.dt) > 0.05 && !s.depart }); }
      h += L.map(({ x, y, i, g }) => { const s = R.S[i], w = g ? 62 : 24, t = `${s.num[0] ?? ''}`, bx = clamp(x - 12, 2, C.W - w - 2); return `<g class="bu ${signe(s.dt)}" data-a="an-v" data-v="${i}" role="button" aria-label="${s.nom}, ${gapTxt(s.dt)}"><rect x="${f1(bx - 6)}" y="${f1(y - 18)}" width="${w + 12}" height="36" fill="transparent"/><rect x="${f1(bx)}" y="${f1(y - 12)}" width="${w}" height="24" rx="12"/><text x="${f1(bx + 12)}" y="${f1(y + 5.5)}">${t}</text>${g ? `<text class="g" x="${f1(bx + 41)}" y="${f1(y + 5)}">${gapTxt(s.dt)}</text>` : ''}</g>`; }).join('');
    }
    const u = Math.atan2(T.ty[0], T.tx[0]), a = [C.X(T.px[0]), C.Y(T.py[0])], n = [-Math.sin(u) * 10, Math.cos(u) * 10]; h += `<path d="M${f1(a[0] - n[0])} ${f1(a[1] - n[1])}L${f1(a[0] + n[0])} ${f1(a[1] + n[1])}" class="li"/><circle id="an-pt" r="7" cx="-50" cy="-50"/>`; e.innerHTML = `<svg width="${C.W}" height="${C.H}" viewBox="0 0 ${C.W} ${C.H}" aria-label="Carte du circuit">${h}</svg>`; this.C = C;
  }
  carteZoom(R, s) {
    const e = $('#an-m'), { T, A, B, kmh } = R, z = X.zone(T, s, B.x), N = A.x.t.length - 1, a = Math.max(0, Math.min(z.a, ...[s.moi.f, s.ref.f].filter((q) => q > 0)) - 6), b = Math.min(N, Math.max(Math.round((s.e + 30) / PAS), s.moi.r + 6, s.ref.r + 6)), bd = (k, sg) => { const i = Math.round((k * PAS) / T.ds) % T.n; return T.at(k * PAS, sg * T.hw[i]); }, g = [], d = []; for (let k = a; k <= b; k++) { g.push(bd(k, -1)); d.push(bd(k, 1)); } const L = [...g, ...d], xs = L.map((p) => p.x), ys = L.map((p) => p.y), C = this.cadreCarte(e, [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)], 26), pt = (p) => `${f1(C.X(p.x))} ${f1(C.Y(p.y))}`, li = (P) => 'M' + P.map(pt).join('L');
    let h = `<path d="${li([...g, ...d.slice().reverse()])}Z" class="rt"/><path d="${li(g)}" class="bo"/><path d="${li(d)}" class="bo"/>`; const ks = Array.from({ length: b - a + 1 }, (_, i) => a + i), tr = (x) => li(ks.map((k) => place(T, x, k)));
    h += `<path d="${tr(B.x)}" stroke="${REF}" class="lg"/><path d="${tr(A.x)}" stroke="${MOI}" class="lg"/>`; const vus = [], mk = (x, q, c, sd) => { const i = (k) => Math.min(b, Math.max(a, k)), o = []; if (q.f >= a) { const k = i(q.f), p = place(T, x, k), n = [-Math.sin(p.a) * 9, Math.cos(p.a) * 9]; o.push(`<path d="M${f1(C.X(p.x) - n[0])} ${f1(C.Y(p.y) - n[1])}L${f1(C.X(p.x) + n[0])} ${f1(C.Y(p.y) + n[1])}" stroke="${c}" class="fr"/>`); } { const k = i(q.r), p = place(T, x, k), X0 = C.X(p.x), Y0 = C.Y(p.y); o.push(`<path d="M7 0L-5 6L-5 -6Z" transform="translate(${f1(X0)} ${f1(Y0)}) rotate(${f1((p.a * 180) / Math.PI)})" fill="${c}" class="gz"/>`); }
      { const p = place(T, x, i(q.k)), n = [-Math.sin(p.a) * sd * 21, Math.cos(p.a) * sd * 21], X0 = C.X(p.x), Y0 = C.Y(p.y); let X1 = clamp(X0 + n[0], 18, C.W - 18), Y1 = clamp(Y0 + n[1], 12, C.H - 12); if (vus.some((v) => Math.abs(v[0] - X1) < 32 && Math.abs(v[1] - Y1) < 18)) { X1 = clamp(X0 - n[0] * 1.6, 18, C.W - 18); Y1 = clamp(Y0 - n[1] * 1.6, 12, C.H - 12); } vus.push([X1, Y1]); o.push(`<circle cx="${f1(X0)}" cy="${f1(Y0)}" r="6" fill="${c}" class="gz"/><rect x="${f1(X1 - 17)}" y="${f1(Y1 - 10)}" width="34" height="20" fill="#fffaf0" stroke="${c}" stroke-width="2"/><text x="${f1(X1)}" y="${f1(Y1 + 5.5)}" class="vi">${Math.round(q.vmin * kmh)}</text>`); } return o.join(''); };
    h += mk(B.x, s.ref, REF, 1) + mk(A.x, s.moi, MOI, -1); { const p = T.at(a * PAS + 5, 0); h += `<path d="M9 0L-5 8L-1 0L-5 -8Z" transform="translate(${pt(p)}) rotate(${f1((p.a * 180) / Math.PI)})" fill="${INK}" opacity=".45"/>`; } e.innerHTML = `<svg width="${C.W}" height="${C.H}" viewBox="0 0 ${C.W} ${C.H}" aria-label="Trajectoires dans ${s.nom.toLowerCase()}">${h}<circle id="an-pt" r="6" cx="-50" cy="-50"/></svg>`; this.C = C;
  }
  // une grille discrète, des traits fins, un seul axe
  courbe(e, v, L, H, o = {}) {
    if (!e) return; const R = this.R, W = e.clientWidth, ml = 38, mr = 8, mt = 8, mb = o.zero || o.bas ? 20 : 6, n = v.b - v.a, st = Math.max(1, Math.floor(n / Math.max(120, W))); let lo = 1e9, hi = -1e9; for (let k = v.a; k <= v.b; k += st) for (const q of L) { const y = q.f(k); lo = Math.min(lo, y); hi = Math.max(hi, y); } if (o.zero) { lo = Math.min(0, lo); hi = Math.max(0, hi); if (hi - lo < 0.1) hi = lo + 0.1; } const pas = [0.02, 0.05, 0.1, 0.2, 0.5, 1, 2, 5, 10, 20, 50, 100].find((p) => (hi - lo) / p <= 3.4) || 200; lo = Math.floor(lo / pas + 1e-6) * pas; hi = Math.ceil(hi / pas - 1e-6) * pas;
    const x = (k) => ml + ((k - v.a) / n) * (W - ml - mr), y = (q) => mt + (1 - (q - lo) / (hi - lo)) * (H - mt - mb); let h = ''; for (let q = lo; q <= hi + 1e-6; q += pas) h += `<path d="M${ml} ${f1(y(q))}H${W - mr}" class="${o.zero && Math.abs(q) < 1e-6 ? 'ze' : 'gr'}"/><text x="${ml - 5}" y="${f1(y(q) + 4)}" class="ay">${o.zero ? (Math.abs(q) < 1e-6 ? '0' : gapTxt(q, pas < 0.1 ? 2 : 1)) : Math.round(q)}</text>`;
    if (mb > 10) { let der = -99; for (const s of R.S) { const X0 = x(s.k); h += `<path d="M${f1(X0)} ${mt}V${H - mb}" class="vt"/>`; if (X0 - der < 15 || s.num[0] === undefined) continue; der = X0; h += `<text x="${f1(X0)}" y="${H - 5}" class="ax">${s.num[0]}</text>`; } }
    const tr = (f) => { let D = ''; for (let k = v.a; k <= v.b; k += st) D += `${D ? 'L' : 'M'}${f1(x(k))} ${f1(y(f(k)))}`; return D; }; if (o.zero) { const D = `${tr(L[0].f)}L${f1(x(v.b))} ${f1(y(0))}L${f1(x(v.a))} ${f1(y(0))}Z`, z = f1(y(0)); h = `<clipPath id="an-h"><rect x="0" y="0" width="${W}" height="${z}"/></clipPath><clipPath id="an-b"><rect x="0" y="${z}" width="${W}" height="${H}"/></clipPath><path d="${D}" fill="${TON.PERTE}" opacity=".4" clip-path="url(#an-h)"/><path d="${D}" fill="${TON.GAIN}" opacity=".55" clip-path="url(#an-b)"/>${h}`; } for (const q of L) h += `<path d="${tr(q.f)}" stroke="${q.c}" class="ln"/>`;
    e.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${h}<path class="cu" d="M-9 0V${H}"/></svg>`; this.lire(e, (px) => clamp(Math.round(v.a + ((px - ml) / (W - ml - mr)) * n), v.a, v.b), x, H);
  }
  pedales(e, v) {
    const { A, B } = this.R, W = e.clientWidth, ml = 38, mr = 8, n = v.b - v.a, x = (k) => ml + ((k - v.a) / n) * (W - ml - mr), H = 46; let h = ''; [[A.x, MOI, 6], [B.x, REF, 27]].forEach(([q, c, y]) => { h += `<rect x="${ml}" y="${y}" width="${W - ml - mr}" height="14" fill="none" stroke="${c}" stroke-width="1"/><path d="M${ml - 26} ${y + 7}h18" stroke="${c}" stroke-width="4"/>`; const bande = (f, col, H2) => { let k = v.a; while (k < v.b) { if (!f(k)) { k++; continue; } let j = k; while (j < v.b && f(j)) j++; h += `<rect x="${f1(x(k))}" y="${y}" width="${f1(Math.max(1.5, x(j) - x(k)))}" height="${H2}" fill="${col}"/>`; k = j; } }; bande((k) => q.b[k] < 0.1 && q.g[k] > 0.15, c, 14); bande((k) => q.b[k] >= 0.1, INK, 14); }); e.innerHTML = `<svg width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${h}<path class="cu" d="M-9 0V${H}"/></svg>`; this.lire(e, (px) => clamp(Math.round(v.a + ((px - ml) / (W - ml - mr)) * n), v.a, v.b), x, H);
  }
  // un trait commun à toutes les courbes, le point sur la carte, les chiffres dessous
  lire(e, kDe, x, H) { (this.lus ||= new Map()).set(e.id, { x, H }); const va = (ev) => { if (ev.type === 'pointermove' && ev.pointerType !== 'mouse' && !ev.buttons) return; this.point(kDe(ev.clientX - e.getBoundingClientRect().left)); }; e.onpointermove = va; e.onpointerdown = va; }
  point(k) {
    const R = this.R, C = this.C; if (!R) return; for (const [id, q] of this.lus) { const e = document.getElementById(id), c = e && $('.cu', e); if (c) c.setAttribute('d', `M${f1(q.x(k))} 0V${q.H}`); } const p = place(R.T, R.A.x, k), m = $('#an-pt'); if (m && C) { m.setAttribute('cx', f1(C.X(p.x))); m.setAttribute('cy', f1(C.Y(p.y))); } const s = R.S.find((q) => k <= q.a) || R.S[R.S.length - 1], A = R.A.x, B = R.B.x, d = R.d[k], n = Math.round(k * PAS * (R.kmh / 3.6)), dz = this.screen === 'anavir' ? d - R.d[R.S[this.an.v].de] : d;
    $('#an-lu').innerHTML = `<b>${s.nom}</b>, ${n} m : <b>${Math.round(A.v[k] * R.kmh)}</b> km/h contre ${Math.round(B.v[k] * R.kmh)}, ${this.screen === 'anavir' ? 'écart dans ce virage' : 'retard'} <b>${gapTxt(dz)}</b> s`;
  }

  motTT(t) { const h = $('.side h2', this.el); if (h) { $('.ko', this.el)?.remove(); h.insertAdjacentHTML('afterend', `<p class="ko" role="alert"><b>${t}</b></p>`); } }
  async act(a, v, b) {
    const A = this.app, snd = (k = 'click') => A.sound.ui(k), an = this.an; switch (a) {
      case 'an-record': snd(); A.analyserRecord(this.s.tt); return; case 'an-tour': { snd(); const f = this.finTT; A.analyser(f[4], { fin: f, offre: A.offer }); return; }
      case 'an-moi': snd('move'); an.moi = v; if (an.ref === v) an.ref = this.pile.find((q) => q.id !== v && (q.id === 'rec' || q.id === 'mon'))?.id; this.liste(); return; case 'an-ref': snd('move'); an.ref = v; this.liste(); return;
      case 'an-v': snd(); this.virage(+v); return; case 'an-liste': snd(); this.liste(); return;
      case 'an-retour': { snd(); const r = an.retour; if (r?.fin) { A.offer = r.offre; this.ttResults(...r.fin); } else if (A.mode === 'garage') this.setup('tt'); else A.toModes('tt'); return; }
      case 'an-boucle': { snd(); const R = this.R, d = an.d, q = R.S[an.v], ref = R.B.x.arret && q.de === 0 || R.B.x.arret ? (d.mon ? d.mon.x : R.B.x) : R.B.x, M = await A.moniteur(d.o); A.startVirage({ track: d.o.track, reverse: d.o.reverse, car: d.o.car, tuned: d.o.tuned, boost: d.o.boost, conduite: d.o.conduite === 'simuD' ? 'simu' : d.o.conduite, vx: { q, ref, moni: ref === d.mon?.x, f: M?.f[0] } }); return; }
    } return super.act(a, v, b);
  }
}
