// L'écran du pas de tir : cinq cibles, un viseur qui flotte, un cœur qui bat. Tout se fait d'un doigt :
// on le pose pour retenir son souffle, on le glisse pour viser, on le lève pour tirer. Espace ou A font pareil.
import { clamp, clamp01, lerp } from './util.js';
import { manettes } from './manettes.js';
import { CIBLES, PIOCHE, ANNEAU, MINUTE, ECART_C, POSE } from './biathlon.js';

const $ = (s) => document.querySelector(s), TITRE = '"FR Titre",Impact,sans-serif', TEXTE = '"FR Texte","Arial Narrow",sans-serif', C = { encre: '#17181a', os: '#f1e8d6', or: '#ffc21a', rouge: '#ff5a3c', vert: '#6ecb4f' };
const pl = (n, t) => `${n} ${t}${n > 1 ? 's' : ''}`;
export const coutTxt = (f, regle) => (!f ? 'sans faute' : regle === 'minute' ? `+${f} min` : pl(f, 'tour') + ' d\'anneau');

// la vue : un canevas au-dessus de la course, sous le tableau de bord
class VueTir {
  constructor(app) {
    this.app = app; this.el = $('#tir'); this.g = this.el.getContext('2d'); this.a = 0; this.cx = 0; this.doigt = null; this.glisse = [0, 0]; this.leve = false;
    const E = this.el, dans = (e) => e.pointerId === this.doigt?.id;
    E.addEventListener('pointerdown', (e) => { e.preventDefault(); if (this.doigt || !this.pret()) return; this.doigt = { id: e.pointerId, x: e.clientX, y: e.clientY, tir: this.vise() }; try { E.setPointerCapture(e.pointerId); } catch { /* vieux navigateur */ } });
    E.addEventListener('pointermove', (e) => { if (!dans(e)) return; const d = this.doigt, k = 1.15 / (this.u || 40); this.glisse[0] += (e.clientX - d.x) * k; this.glisse[1] += (e.clientY - d.y) * k; d.x = e.clientX; d.y = e.clientY; if (!d.tir && this.vise()) d.tir = true; });
    E.addEventListener('pointerup', (e) => { if (!dans(e)) return; if (this.doigt.tir) this.leve = true; this.doigt = null; }); E.addEventListener('pointercancel', (e) => { if (dans(e)) this.doigt = null; });
  }
  get q() { const r = this.app.race, p = r?.player; return r?.tirs && p?.guide === r.tirs.mener && !p.auto ? p.tir.q : null; }
  pret() { return this.app.mode === 'race' && !this.app.paused && !!this.q; }
  vise() { const q = this.q; return !!q && q.ph === 'tir' && !(q.pret > 0); }
  // ce que demandent le doigt, le clavier ou la manette
  lire(dt) {
    const r = this.app.race, m = r.tirs.main, K = this.app.input.keys, k = (...a) => a.some((x) => K.has(x)), p = manettes()[0], q = this.q; if (!q || q.ph !== 'tir') { this.raz(); this.touche = k('Space', 'Enter') || !!p?.buttons[0]?.pressed; return; }
    let dx = (k('ArrowRight', 'KeyD') ? 1 : 0) - (k('ArrowLeft', 'KeyA') ? 1 : 0), dy = (k('ArrowDown', 'KeyS') ? 1 : 0) - (k('ArrowUp', 'KeyW') ? 1 : 0), b = k('Space', 'Enter'); if (p) { const z = (v) => (Math.abs(v) > 0.14 ? v : 0); dx += z(p.axes[0] || 0); dy += z(p.axes[1] || 0); b ||= p.buttons[0]?.pressed || p.buttons[5]?.pressed || p.buttons[7]?.value > 0.3; }
    // la touche tenue en arrivant ne compte pas : il faut l'avoir lâchée une fois
    if (this.touche && !b) this.touche = false; const tenue = b && !this.touche; if (this.tenait && !b && this.vise()) this.leve = true; this.tenait = tenue && this.vise() || (this.tenait && b);
    m.dx += dx * 4.2 * dt + this.glisse[0]; m.dy += dy * 4.2 * dt + this.glisse[1]; this.glisse[0] = this.glisse[1] = 0; m.tient = (tenue || !!this.doigt) && !(q.pret > 0.3); if (this.leve) { this.leve = false; if (!(q.pret > 0)) m.feu = true; }
  }
  raz() { this.doigt = null; this.glisse[0] = this.glisse[1] = 0; this.leve = this.tenait = false; const m = this.app.race?.tirs?.main; if (m) { m.dx = m.dy = 0; m.tient = m.feu = false; } }
  fermer() { this.a = 0; this.raz(); this.el.hidden = true; document.body.classList.remove('autir'); this.la = false; }
  dessiner(dt) {
    const q = this.q, on = !!q && q.ph !== 'frein'; if (on !== this.la) { this.la = on; document.body.classList.toggle('autir', on); this.el.style.pointerEvents = on ? 'auto' : 'none'; if (on) { this.app.input.clear(); this.der = q; this.cx = 0; } else this.raz(); } if (on) this.der = q;
    this.a = clamp01(this.a + (on ? dt / 0.3 : -dt / 0.35)); this.el.hidden = this.a <= 0; if (this.a <= 0) return; const E = this.el, d = Math.min(2, devicePixelRatio || 1), W = innerWidth, H = innerHeight; if (E.width !== Math.round(W * d) || E.height !== Math.round(H * d)) { E.width = Math.round(W * d); E.height = Math.round(H * d); }
    const g = this.g; g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, W, H); g.globalAlpha = this.a; this.scene(g, W, H, this.der, dt); g.globalAlpha = 1;
  }
  txt(g, t, x, y, s, c = C.os, al = 'left', f = TEXTE, w = 700) { g.font = `${w} ${s}px ${f}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(t, x, y); return g.measureText(t).width; }
  rond(g, x, y, r, f) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = f; g.fill(); }
  scene(g, W, H, q, dt) {
    const r = this.app.race, p = r.player, T = r.tirs, haut = H > W, u = (this.u = clamp(Math.min(W * 0.1, H * 0.098), 24, 74)), x0 = W / 2, y0 = haut ? H * 0.49 : H * 0.53, P = POSE[q.pose]; this.cx = lerp(this.cx, q.cible * ECART_C, 1 - Math.exp(-7 * dt)); const X = (v) => x0 + (v - this.cx) * u, Y = (v) => y0 + v * u;
    // la butte, le ciel, la palissade
    { const f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#26343a'); f.addColorStop(0.3, '#4b5f5a'); f.addColorStop(0.55, '#3c4a33'); f.addColorStop(1, '#161a14'); g.fillStyle = f; g.fillRect(0, 0, W, H); }
    { const h = 4.6 * u, t = Y(-2.4) - 0.35 * u, f = g.createLinearGradient(0, t, 0, t + h); f.addColorStop(0, '#6e4f33'); f.addColorStop(1, '#4a3422'); g.fillStyle = f; g.fillRect(0, t, W, h + 0.5 * u); g.strokeStyle = 'rgba(20,12,6,.35)'; g.lineWidth = 2; g.beginPath(); for (let k = -30; k < 60; k++) { const x = X(k * 1.3); if (x > -5 && x < W + 5) { g.moveTo(x, t); g.lineTo(x, t + h + 0.5 * u); } } g.stroke(); }
    // le panneau blanc et ses cinq cibles
    const L = X(-2.5), D = X((CIBLES - 1) * ECART_C + 2.5), hp = 2.3 * u; g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(L + 6, Y(0) - hp + 8, D - L, 2 * hp); g.fillStyle = '#f4f1e8'; g.fillRect(L, Y(0) - hp, D - L, 2 * hp); g.strokeStyle = C.encre; g.lineWidth = 3; g.strokeRect(L, Y(0) - hp, D - L, 2 * hp);
    for (let i = 0; i < CIBLES; i++) { const x = X(i * ECART_C), y = Y(0); if (x < -3 * u || x > W + 3 * u) continue; const ok = q.R[i] === true; this.rond(g, x, y, 1.78 * u, C.encre); if (q.pose === 'couche' && !ok) { g.strokeStyle = '#7d7a72'; g.lineWidth = Math.max(1.5, u * 0.05); g.beginPath(); g.arc(x, y, u, 0, 7); g.stroke(); } if (ok) { this.rond(g, x, y, P.r * u, '#f4f1e8'); } this.txt(g, String(i + 1), x, Y(2.02), u * 0.4, ok ? '#3f8a2c' : q.R[i] === false ? '#c8341c' : '#77736a', 'center', TITRE, 900); }
    for (const e of q.I) if (!e.ok) { const x = X(e.x), y = Y(e.y), c = Math.abs(e.y) < 2.3 ? '#8b2413' : '#15110c'; this.rond(g, x, y, u * 0.13, c); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 1.5; g.beginPath(); g.arc(x, y, u * 0.17, 0, 7); g.stroke(); }
    if (q.ph === 'anneau') this.anneau(g, W, H, q, p, x0, y0, u); else if (q.ph === 'tir' && q.F) this.viseur(g, W, H, q, X, Y, u, P, p);
    { const k = Math.min(W, H), f = g.createRadialGradient(x0, y0, k * 0.42, x0, y0, Math.hypot(W, H) * 0.62); f.addColorStop(0, 'rgba(0,0,0,0)'); f.addColorStop(1, 'rgba(8,9,10,.82)'); g.fillStyle = f; g.fillRect(0, 0, W, H); }
    this.bandeau(g, W, H, q, p, T, haut); if (r.mode === 'course') this.voisins(g, W, H, r, p, T, haut);
  }
  viseur(g, W, H, q, X, Y, u, P, p) {
    const x = X(q.x + q.cible * ECART_C), y = Y(q.y), bon = Math.hypot(q.x, q.y) <= P.r + 0.12 && !(q.pret > 0), R = (P.r + 0.55) * u; g.lineCap = 'round';
    g.strokeStyle = 'rgba(12,13,15,.92)'; g.lineWidth = u * 0.5; g.beginPath(); g.arc(x, y, R + u * 0.62, 0, 7); g.stroke(); // l'œilleton
    g.strokeStyle = 'rgba(12,13,15,.9)'; g.lineWidth = u * 0.17; g.beginPath(); for (const a of [0, 1.5708, 3.1416]) { g.moveTo(x + Math.cos(a) * (R + 0.4 * u), y + Math.sin(a) * (R + 0.4 * u)); g.lineTo(x + Math.cos(a) * R * 0.94, y + Math.sin(a) * R * 0.94); } g.stroke();
    g.strokeStyle = 'rgba(12,13,15,.85)'; g.lineWidth = u * 0.2; g.beginPath(); g.arc(x, y, R * 0.86, 0, 7); g.stroke(); g.strokeStyle = bon ? C.or : '#fbf6ea'; g.lineWidth = u * 0.1; g.stroke(); this.rond(g, x, y, Math.max(2.5, u * 0.08), bon ? C.or : C.rouge);
    // le souffle qui reste, autour de l'œilleton
    const a0 = -3.771, r0 = R + u * 0.62; if (q.tient || q.air < 0.98) { g.strokeStyle = q.air > 0.35 ? C.vert : q.air > 0.03 ? C.or : C.rouge; g.lineWidth = u * 0.16; g.beginPath(); g.arc(x, y, r0, a0, a0 + Math.max(0.02, 4.4 * q.air)); g.stroke(); }
    if (q.pret > 0 && q.h > 0.3) { const k = 1 - q.pret / (q.charge ? 2.4 : 0.8); g.strokeStyle = C.os; g.lineWidth = u * 0.16; g.beginPath(); g.arc(x, y, r0, -1.5708, -1.5708 + 6.283 * clamp01(k)); g.stroke(); if (q.charge) this.etiquette(g, `Balle de pioche, ${q.pioche === 1 ? 'la dernière' : `encore ${q.pioche}`}`, W / 2, Y(3.1), 20, C.or); }
  }
  etiquette(g, t, x, y, s, c = C.os) { g.font = `700 ${s}px ${TEXTE}`; const w = g.measureText(t).width + s * 1.1; g.fillStyle = 'rgba(23,24,26,.86)'; g.fillRect(x - w / 2, y - s * 0.85, w, s * 1.7); this.txt(g, t, x, y + 1, s, c, 'center'); }
  // un tour d'anneau par cible manquée : la petite voiture tourne, et on attend
  anneau(g, W, H, q, p, x, y, u) {
    const k = Math.min(q.tours - 1, Math.floor(q.tp / ANNEAU)), f = clamp01(q.tp / ANNEAU - k), a = 2.9 * u, b = 1.55 * u, t = -1.5708 + f * 6.283, px = x + Math.cos(t) * a, py = y + Math.sin(t) * b; g.fillStyle = 'rgba(15,17,16,.72)'; g.fillRect(0, y - 2.9 * u, W, 5.8 * u);
    for (const [w, c] of [[u * 0.98, C.os], [u * 0.86, '#3b3e42']]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.stroke(); } g.strokeStyle = C.or; g.lineWidth = u * 0.1; g.beginPath(); g.ellipse(x, y, a, b, 0, -1.5708, t); g.stroke(); g.fillStyle = '#fff'; g.fillRect(x - u * 0.06, y - b - u * 0.43, u * 0.12, u * 0.86);
    g.save(); g.translate(px, py); g.rotate(Math.atan2(Math.cos(t) * b, -Math.sin(t) * a)); g.fillStyle = C.encre; g.fillRect(-u * 0.44, -u * 0.27, u * 0.88, u * 0.54); g.fillStyle = p.color; g.fillRect(-u * 0.4, -u * 0.22, u * 0.8, u * 0.44); g.fillStyle = '#cfe6ee'; g.fillRect(u * 0.02, -u * 0.17, u * 0.16, u * 0.34); g.restore();
    this.txt(g, 'Anneau de pénalité', x, y - u * 0.34, Math.min(u * 0.52, 26), C.os, 'center', TITRE, 900); this.txt(g, q.tours > 1 ? `Tour ${k + 1} sur ${q.tours}` : 'Un tour', x, y + u * 0.28, Math.min(u * 0.44, 21), C.or, 'center');
  }
  // en haut : le tir, les cinq cibles, les balles, le cœur. En bas : ce qu'il faut faire
  bandeau(g, W, H, q, p, T, haut) {
    const t = p.tir, s = haut ? 26 : clamp(H * 0.062, 20, 30), y = haut ? Math.max(206, H * 0.235) : Math.max(34, H * 0.09), x = W / 2, n = Math.min(q.g.k + 1, T.n), tt = `Tir ${n} sur ${T.n}, ${POSE[q.pose].nom}`; this.txt(g, tt, x, y, s, C.os, 'center', TITRE, 900);
    const y2 = y + s * 1.25, e = s * 0.9, w = 5 * e + s * 1.1 + CIBLES * s * 0.36 + (T.regle === 'pioche' ? s * 0.5 + PIOCHE * s * 0.36 : 0) + s * 3.1; let a = x - w / 2 + e / 2;
    for (let i = 0; i < CIBLES; i++) { const v = q.R[i]; this.rond(g, a, y2, s * 0.35, C.os); if (v !== true) this.rond(g, a, y2, s * 0.27, v === false ? C.rouge : C.encre); a += e; } a += s * 0.35;
    const balle = (c) => { g.fillStyle = c; g.beginPath(); g.moveTo(a - s * 0.09, y2 + s * 0.3); g.lineTo(a - s * 0.09, y2 - s * 0.12); g.quadraticCurveTo(a, y2 - s * 0.48, a + s * 0.09, y2 - s * 0.12); g.lineTo(a + s * 0.09, y2 + s * 0.3); g.fill(); a += s * 0.36; }; for (let i = 0; i < CIBLES; i++) balle(i < q.balles ? C.or : 'rgba(241,232,214,.22)'); if (T.regle === 'pioche') { a += s * 0.4; for (let i = 0; i < PIOCHE; i++) balle(i < q.pioche ? C.vert : 'rgba(241,232,214,.22)'); }
    { const k = 1 + 0.28 * (q.kick > 0 && q.bat < 0.3 ? 1 - q.bat / 0.3 : 0), z = s * 0.3 * k; a += s * 0.55; g.fillStyle = C.rouge; g.beginPath(); g.moveTo(a, y2 + z); g.bezierCurveTo(a - z * 1.9, y2 - z * 0.2, a - z * 0.9, y2 - z * 1.5, a, y2 - z * 0.5); g.bezierCurveTo(a + z * 0.9, y2 - z * 1.5, a + z * 1.9, y2 - z * 0.2, a, y2 + z); g.fill(); this.txt(g, String(Math.round(t.fc)), a + s * 0.5, y2 + 1, s * 0.78, C.os); }
    const yb = H - (haut ? H * 0.13 : Math.max(26, H * 0.075)), tac = this.app.input.isTouch, S = haut ? 19 : 18; if (q.ph === 'place') this.etiquette(g, q.pose === 'couche' ? 'Couché : petites cibles, arme posée' : 'Debout : cibles plus grosses, mais tout bouge', x, yb, S);
    else if (q.ph === 'fini' || q.ph === 'parti') { const f = q.f || 0; this.etiquette(g, f ? `${pl(f, 'faute')} : ${coutTxt(f, T.regle)}` : 'Sans faute !', x, yb, S + 5, f ? C.rouge : C.vert); }
    else if (q.ph === 'tir') { const L = tac ? ['Doigt posé : tu retiens ton souffle. Glisse pour viser.', 'Lève-le pour tirer.'] : ['Espace tenu : tu retiens ton souffle. Flèches pour viser.', 'Lâche pour tirer.']; if (t.k < 2) { if (haut) { this.etiquette(g, L[0], x, yb - S, S - (W < 400 ? 4 : 3)); this.etiquette(g, L[1], x, yb + S * 0.8, S - 3); } else this.etiquette(g, L.join(' '), x, yb, S - 2); } }
  }
  // en course : qui tire à côté de toi, et où ils en sont
  voisins(g, W, H, r, p, T, haut) {
    const L = r.order.filter((c) => c !== p && c.guide === T.mener && c.tir.q.g === p.tir.q.g && c.tir.q.ph !== 'frein').slice(0, haut ? 4 : 5); if (!L.length) return; const s = 15, l = s * 1.75, x = haut ? W / 2 - 150 : 18, y = haut ? H * 0.665 : H * 0.34;
    L.forEach((c, i) => { const Y = y + i * l, q = c.tir.q; g.fillStyle = 'rgba(23,24,26,.72)'; g.fillRect(x, Y - l * 0.45, haut ? 300 : 222, l * 0.9); g.fillStyle = c.color; g.fillRect(x, Y - l * 0.45, 7, l * 0.9); this.txt(g, c.name.length > 13 && !haut ? c.name.slice(0, 12) + '.' : c.name, x + 15, Y + 1, s); const a = x + (haut ? 300 : 222) - 5 * s * 0.95 - 4; if (q.ph === 'anneau') this.txt(g, 'anneau', a + 5 * s * 0.95, Y + 1, s, C.rouge, 'right'); else for (let k = 0; k < CIBLES; k++) { this.rond(g, a + (k + 0.5) * s * 0.95, Y, s * 0.37, C.os); if (q.R[k] !== true) this.rond(g, a + (k + 0.5) * s * 0.95, Y, s * 0.28, q.R[k] === false ? C.rouge : C.encre); } });
  }
}

// --- côté application --------------------------------------------------------------------------------
export const Biathlon = {
  // à chaque image : où l'on en est, et le pas de tir quand on y est
  tirImage(dt) { const r = this.race; if (!this.vt) { if (!r?.tirs || this.multi) return; this.vt = new VueTir(this); } if (!r?.tirs || this.mode !== 'race' || this.done) { if (this.vt.a > 0 || this.vt.la) this.vt.fermer(); return; } this.vt.dessiner(dt); },
  // le doigt ou les touches vont à la visée tant qu'on est arrêté au pas de tir ; vrai si c'est elle qui les prend
  lireTir(dt) { const r = this.race, p = r.player; if (!r.tirs || p.guide !== r.tirs.mener || p.auto) return false; this.vt?.lire(dt); return true; },
  tourT() { const r = this.race, p = r.player, T = r.tirs, g = T.prochain(p), d = g && Math.max(0, g.s - p.prog) / (r.track.col ? 0.62 : 1), h = r.ligne ? r.ligne.texte(p).d : r.track.cumul ? this.tourC().split('\n')[0] : `Tour ${clamp(p.lap + 1, 1, r.laps)}/${r.laps}`; return `${h}\n${g ? (p.guide === T.mener ? `Tir ${g.k + 1}/${T.n}` : `Tir à ${d < 950 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1).replace('.', ',')} km`}`) : r.ligne ? 'Sans arrêt' : 'Arrivée'}`; },
  fautesT(row, p = this.race.player) { const T = this.race.tirs, f = p.tir.f; return p.tir.L.length ? row(f ? '#ff5a3c' : '#6ecb4f', f ? pl(f, 'faute') : 'Sans faute', T.regle === 'minute' ? (f ? `+${f} min` : p.tir.L.length * CIBLES + '/' + p.tir.L.length * CIBLES) : `${p.tir.L.length * CIBLES - f}/${p.tir.L.length * CIBLES}`, f ? 'bad' : 'good') : ''; },
  evenementTir(e) {
    const me = this.race.player; if (e.car !== me) { if (e.k === 'bilan' && this.race.mode === 'course' && Math.abs(e.car.pos - me.pos) < 4) this.feed(`${e.car.name} : ${e.f ? pl(e.f, 'faute') : 'sans faute'}`); return; } if (me.auto) return;
    if (e.k === 'arrive') { this.msg(`Pas de tir, ${POSE[e.pose].nom}`, 'gold', 1500); this.input.buzz(40); } else if (e.k === 'coup') this.input.buzz(e.ok ? 35 : 22); else if (e.k === 'coeur') { if (e.h > 0.35) this.input.buzz(8); } else if (e.k === 'part') this.msg(e.reste ? 'C\'est reparti !' : 'Dernière ligne droite !', 'gold', 1100);
  },
};
export const ligneTir = (r, c) => { const T = r.tirs, f = c.tir.f; return `<dt ${f ? 'class="ko"' : 'class="good"'}>Cibles manquées, sur ${T.n * CIBLES}</dt><dd ${f ? 'class="ko"' : 'class="good"'}>${f ? `${f} (${coutTxt(f, T.regle)})` : 'Aucune'}</dd>${T.regle === 'pioche' ? `<dt>Balles de pioche</dt><dd>${c.tir.u}</dd>` : ''}`; };
// tir par tir
export const tableTir = (r, c) => c.tir.L.map((f, i) => `<tr><td></td><td></td><td>Tir ${i + 1}, ${POSE[r.tirs.S[i].pose].nom}</td><td class="${f ? 'ko' : 'good'}">${f ? pl(f, 'faute') : 'Sans faute'}</td></tr>`).join('');
export const fautesTxt = (c) => (c.tir ? `${c.tir.f ? pl(c.tir.f, 'faute') : 'sans faute'}${c.tir.L.length > 1 && c.tir.f ? ` (${c.tir.L.join('+')})` : ''}` : '');
