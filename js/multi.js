// Le jeu à plusieurs vu de l'application : lancement, panneau et messages de chacun, boutons du téléphone posé à plat, fin de partie.
import { esc, fmtTime, ordinal, clamp, clamp01, camCle } from './util.js';
import { kmhDe } from './data/race.js';
import { cleanMulti, buildMulti, bilanMulti, compter, boutH, decoupe, teinte } from './plusieurs.js';
import { Commandes } from './commandes.js';
import { cadran } from './cadran.js';
import { NATIVE } from './save.js';

const $ = (s, r = document) => r.querySelector(s), pl = (n, m) => `${n} ${m}${n > 1 ? 's' : ''}`, mmss = (t) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`, virg = (t) => t.toFixed(3).replace('.', ',');
const ICO = { l: '<svg viewBox="0 0 24 24"><path d="M16 4 6 12l10 8z"/></svg>', r: '<svg viewBox="0 0 24 24"><path d="M8 4l10 8-10 8z"/></svg>', gas: '<svg viewBox="0 0 24 24"><path d="M4 16 12 6l8 10z"/></svg>', brake: '<svg viewBox="0 0 24 24"><path d="M4 8l8 10 8-10z"/></svg>' };
export const Multi = {
  // la partie à plusieurs en cours, ou rien
  get multi() { return this.offer?.kind === 'multi' ? this.offer.multi : null; },
  startMulti(j) {
    const m = cleanMulti(j), seed = (Math.random() * 1e9) | 0, noms = Array.from({ length: m.joueurs }, (_, i) => (this.pro.names[i] ?? '').trim() || (m.joueurs === 1 ? this.me().name : `Joueur ${i + 1}`)), B = buildMulti(m, noms, seed);
    this.orienter(m.pose === 'plat' && m.jeu !== 'elec' ? 'portrait' : 'landscape'); this.cm = new Commandes(this.input, m); this.opts[camCle(this.track(B.track))] ??= 0; return this.launch({ kind: 'multi', track: B.track, reverse: false, laps: m.tours, multi: m, x: {} }, B.E, B.opts);
  },
  // le téléphone à plat se tient debout, le reste du jeu couché
  orienter(s) { if ((this.sens || 'landscape') === s) return; this.sens = s; if (NATIVE) { NATIVE.orienter?.(s); return; } if (document.fullscreenElement) try { screen.orientation?.lock?.(s)?.catch?.(() => {}); } catch { /* refusé */ } },

  // --- le tableau de bord de chacun
  poserMulti(on) {
    let D = $('#multi'); if (!on) { D?.remove(); this.mj = null; document.body.classList.remove('multi', 'aplat'); return; } const m = this.multi, r = this.race, plat = m.pose === 'plat', solo = m.joueurs === 1; $('#hud').hidden = true; document.body.classList.add('multi'); document.body.classList.toggle('aplat', plat);
    if (!D) { D = document.createElement('div'); D.id = 'multi'; $('#ui').before(D); for (const ev of ['touchstart', 'touchmove', 'touchend', 'touchcancel']) D.addEventListener(ev, (e) => { if (!this.cm || e.target.closest?.('[data-tap]')) return; if (e.cancelable) e.preventDefault(); this.cm.toucher(e); }, { passive: false }); }
    const vie = !r.soft && !r.pure, ni = !r.manuel && !r.sansBoost, bout = (i) => r.elec ? '<div class="bk"><div class="k prise" data-k="gas">Gaz</div></div>' : `<div class="bk"><div class="bg">${r.manuel ? (m.auto ? '' : '<div class="k large" data-k="fire">Vitesse</div>') : `<div class="k" data-k="l">${ICO.l}</div><div class="k" data-k="r">${ICO.r}</div>`}</div><div class="bd${m.armes ? ' q' : ''}">${m.armes ? '<div class="k feu" data-k="fire">Feu</div><div class="k mine" data-k="mine">Mine</div>' : ''}${r.manuel ? '' : `<div class="k frein" data-k="brake">${ICO.brake}</div>`}${r.sansBoost ? '' : '<div class="k tb" data-k="turbo">Nitro</div>'}${!m.gaz || r.manuel ? `<div class="k gaz" data-k="gas">${ICO.gas}</div>` : ''}</div></div>`;
    const info = (c) => `<div class="mp"><b class="n">${esc(c.name)}</b><b class="v"></b><small class="s"></small>${vie ? '<u class="hp"><i></i></u>' : ''}${ni ? '<u class="ni"><i></i></u>' : ''}${r.elec ? '<u class="ch"><i></i></u>' : ''}</div>`;
    D.className = `${m.vue} ${plat ? 'plat' : 'droit'} n${m.joueurs}${r.elec ? ' rail' : ''}`; D.innerHTML = `${r.humains.map((c, i) => `<div class="mj" data-i="${i}" style="--c:${teinte(m, i)[0]}">${plat ? `<div class="bout">${info(c)}${bout(i)}</div>` : info(c)}${r.manuel ? '<canvas class="mc" aria-hidden="true"></canvas>' : ''}<div class="mm" aria-live="polite"></div></div>`).join('')}<div class="mcadre" hidden></div><div class="mg" aria-live="polite"></div><div class="mt" hidden></div><button data-tap class="mpause" aria-label="Pause"><i></i><i></i></button>`;
    this.mj = [...D.querySelectorAll('.mj')].map((e) => ({ e, mm: $('.mm', e), v: $('.v', e), s: $('.s', e), hp: $('.hp i', e), ni: $('.ni i', e), ch: $('.ch i', e), cv: $('.mc', e), c: {} })); $('.mpause', D).addEventListener('click', () => this.pause()); this.cm.brancher(D); this.mcad = $('.mcadre', D); this.placerMulti(); if (solo) this.touchMode(this.input.isTouch);
  },
  // les panneaux suivent la découpe de l'image
  placerMulti() {
    const m = this.multi, D = $('#multi'); if (!m || !D || !this.mj) return; const H = innerHeight, b = boutH(H); D.style.setProperty('--bh', `${b}px`); const rail = m.jeu === 'elec' && m.pose === 'plat'; document.body.classList.toggle('coince', m.pose === 'plat' && (rail ? innerWidth < H && innerWidth < 560 : innerWidth > H && H < 560)); const cx = Math.min(0.3, 214 / innerWidth), L = rail ? [[1 - cx, 0.5], m.joueurs === 2 ? [0, 0, 1] : [0, 0.5], [0, 0, 1], [1 - cx, 0, 1]].map(([x, y, t]) => ({ r: [x, y, cx, 0.5], tete: !!t })) : m.pose === 'plat' ? [{ r: [0, 0.5, 1, 0.5] }, { r: [0, 0, 1, 0.5], tete: true }] : decoupe(m, innerWidth >= H);
    this.mj.forEach((q, i) => { const d = L ? L[i] : { r: [i / m.joueurs, 0, 1 / m.joueurs, 1] }; Object.assign(q.e.style, { left: `${d.r[0] * 100}%`, top: `${d.r[1] * 100}%`, width: `${d.r[2] * 100}%`, height: `${d.r[3] * 100}%` }); q.e.classList.toggle('tete', !!d.tete); });
    D.classList.toggle('empile', !!L && m.pose !== 'plat' && L.length === 2 && L[1].r[0] === 0);
  },
  // un message pour un joueur, ou pour tout le monde
  dire(i, t, k = '', d = 1500) {
    const m = this.multi; if (!this.mj) return; const f = (e) => { e.textContent = t; e.className = `${e.dataset.b ||= e.className.split(' ')[0]} on ${k}${t.length > 12 ? ' long' : ''}`; clearTimeout(e.fin); e.fin = setTimeout(() => e.classList.remove('on'), d); }; if (i >= 0) { if (this.mj[i]) f(this.mj[i].mm); } else if (m.vue === 'meme' && m.pose === 'droit') f($('#multi .mg')); else this.mj.forEach((q) => f(q.mm));
  },
  lireMulti(dt) {
    const r = this.race, m = this.multi; r.humains.forEach((c, i) => {
      if (c.auto) return; if (m.joueurs === 1) this.input.read(c.ctl, r, c, dt); else this.cm.lire(c, i, r, dt);
      // coincé contre un mur sans marche arrière en tête : la dépanneuse passe toute seule
      if (m.jeu === 'course') { c.colle = r.countdown <= 0 && c.ctl.gas && Math.abs(c.vf) < 1.4 && !c.dead && !c.finished && !c.boosting ? (c.colle || 0) + dt : 0; if (c.colle > 2.6) { c.colle = 0; r.reset(c); } }
    });
  },
  tableauMulti() {
    const r = this.race, m = this.multi, G = r.rules?.game; this.tick = (this.tick || 0) + 1; if (this.tick % 3) return; const mis = (q, k, v) => { if (q.c[k] !== v) { q.c[k] = v; q[k].textContent = v; } }, larg = (q, k, f) => { const v = Math.round(clamp01(f) * 100); if (q[k] && q.c[k] !== v) { q.c[k] = v; q[k].style.width = `${v}%`; } };
    r.humains.forEach((c, i) => {
      const q = this.mj[i]; if (!q) return; let v = '', s = ''; const debout = r.racers.filter((e) => !e.dead).length;
      if (m.jeu === 'manches') { const e = G.L.find((z) => z.c === c); v = `${e.pts}`; s = e.hors ? 'dehors' : `sur ${G.but}`; } else if (m.jeu === 'course') { v = c.dead ? 'Épave' : `${c.pos}/${r.racers.length}`; s = c.finished ? fmtTime(c.finishTime) : c.dead ? '' : `Tour ${clamp(c.lap + 1, 1, r.laps)}/${r.laps}, ${Math.round(Math.abs(c.vf) * kmhDe(c.car, r.track.big))} km/h`; }
      else if (m.jeu === 'elec') { v = `${c.pos}e`.replace(/^1e/, '1er'); s = c.finished ? fmtTime(c.finishTime) : c.sorti > 0 ? 'Dans le décor' : `Tour ${clamp(c.lap + 1, 1, r.laps)}/${r.laps}`; larg(q, 'ch', c.charge); const k = c.charge > 0.82; if (q.c.k !== k) { q.c.k = k; q.e.classList.toggle('chaud', k); } }
      else if (m.jeu === 'demo') { v = c.dead ? 'Épave' : pl(c.kills || 0, 'démolie'); s = `${debout} debout`; } else if (m.jeu === 'foot') { const [a, b] = c.team === 'rouge' ? [G.s[1], G.s[0]] : G.s; v = `${a} – ${b}`; s = G.hud().sub; } else { const k = G.deux.findIndex((z) => z.c === c); v = `${G.points[k] ?? 0}`; s = 'sur 2'; if (q.cv && k >= 0 && this.tick % 2) cadran(q.cv, G.cadran(G.deux[k]), { dpr: devicePixelRatio, lui: { p: G.deux[1 - k].m.s / G.dist, c: G.deux[1 - k].c.color } }); }
      mis(q, 'v', v); mis(q, 's', s); larg(q, 'hp', c.hp / c.hpMax); larg(q, 'ni', c.nitro / 100); const mort = c.dead || c.out; if (q.c.mort !== mort) { q.c.mort = mort; q.e.classList.toggle('mort', !!mort); }
    });
    const P = this.view.partage, B = P?.bords?.(), cad = this.mcad; if (cad) { const on = !!B && (B.k < 0.995 || B.L.length > 0); cad.hidden = !on; if (on) { const M = P.marges(), w = (G.cadre.w * B.k + 1.2) * P.px, h = (G.cadre.h * B.k + 1.2) * P.px, y = M.t + (innerHeight - M.t - M.b) / 2; Object.assign(cad.style, { left: `${innerWidth / 2 - w}px`, top: `${y - h}px`, width: `${2 * w}px`, height: `${2 * h}px` }); cad.style.setProperty('--c', B.L[0] ? B.L.reduce((a, b) => (b.m > a.m ? b : a)).c.color : '#f1e8d6'); } }
  },
  evenementsMulti(ev) {
    const r = this.race, m = this.multi, H = r.humains, n = (c) => H.indexOf(c), tous = (f) => H.forEach((c, i) => f(c, i)); for (const e of ev) { const i = n(e.car); switch (e.type) {
      case 'beep': this.dire(-1, String(e.n), 'cpt', 800); break; case 'go': this.dire(-1, 'Go !', 'cpt gold', 700); break;
      case 'lap': if (i >= 0 && !e.last) this.dire(i, e.lap + 1 >= r.laps ? 'Dernier tour' : fmtTime(e.time), '', 1500); break;
      case 'derail': if (i >= 0) { this.dire(i, 'Dans le décor !', 'bad', 1200); this.input.buzz(70); } break; case 'finish': if (i >= 0 && (m.jeu === 'course' || m.jeu === 'elec')) { this.dire(i, e.place === 1 ? 'Victoire !' : `${ordinal(e.place)}`, e.place === 1 ? 'gold' : '', 4000); const reste = H.filter((c) => !c.finished && !c.dead); if (reste.length && H.filter((c) => c.finished).length === 1) reste.forEach((c) => this.dire(n(c), 'Quarante secondes pour finir', 'bad', 2600)); } break;
      case 'wreck': if (i >= 0) { if (m.jeu !== 'manches') this.dire(i, 'Épave !', 'bad', 2600); this.input.buzz(180); } if (n(e.by) >= 0 && e.by !== e.car) this.dire(n(e.by), 'Démoli !', 'gold', 1300); break;
      case 'overheat': this.dire(-1, 'Surchauffe générale', 'bad', 2200); break; case 'egare': if (i >= 0) this.dire(i, 'Mauvaise route !', 'bad', 1300); break;
      case 'manche': if ((e.k === 'hors' || e.k === 'casse') && i >= 0) { this.dire(i, e.k === 'hors' ? 'Dehors !' : 'Épave !', 'bad', 1500); this.input.buzz(60); } else if (e.k === 'gagne') { if (m.pose === 'plat') tous((c, k) => this.dire(k, c === e.car ? 'Un point !' : 'Perdu', c === e.car ? 'gold' : 'bad', 1700)); else this.dire(-1, e.car ? `Point pour ${e.car.name}` : 'Personne', e.car ? 'gold' : '', 1700); } else if (e.k === 'match') { if (m.pose === 'plat') tous((c, k) => this.dire(k, c === e.car ? 'Gagné !' : 'Battu', c === e.car ? 'gold' : 'bad', 3000)); else this.dire(-1, `${e.car.name} gagne !`, 'gold', 3000); } else if (e.k === 'pret') this.dire(-1, `Manche ${e.n}`, '', 1100); break;
      case 'but': tous((c, k) => { const pour = (c.team === 'bleu') === !e.k; if (m.vue === 'split' || m.pose === 'plat') this.dire(k, pour ? 'But !' : 'Encaissé', pour ? 'gold' : 'bad', 1800); }); if (m.vue === 'meme' && m.pose === 'droit') this.dire(-1, e.car ? `But de ${e.car.name}${e.csc ? ', contre son camp' : ''} !` : `But ${e.k ? 'rouge' : 'bleu'} !`, 'gold', 1900); this.slow = 0.5; this.input.buzz(120); break; case 'or': this.dire(-1, 'Le prochain but gagne', 'gold', 2400); break;
      case 'accel': if (e.k === 'faux') tous((c, k) => this.dire(k, c === e.car ? 'Faux départ !' : 'À toi la manche', c === e.car ? 'bad' : 'gold', 1700)); else if (i < 0) { /* sans joueur */ } else if (e.k === 'depart') this.dire(i, e.q === 'parfait' ? 'Départ parfait' : e.q === 'patine' ? 'Ça patine !' : 'Il s\'étouffe', e.q === 'parfait' ? 'gold' : 'bad', 900); else if (e.k === 'vitesse') this.dire(i, e.q === 2 ? 'Parfait' : e.q ? 'Bien' : e.tard ? 'Trop tard' : 'Trop tôt', e.q === 2 ? 'gold' : e.q ? '' : 'bad', 550); else if (e.k === 'arrivee') this.dire(i, `${virg(e.t)} s`, 'gold', 2200); break;
    } }
  },
  finMulti(o) { const out = bilanMulti(o.multi, this.race); this.soiree = compter(this.soiree || {}, out); this.poserMulti(false); this.ui.multiResults(o, out, this.soiree); },
};
