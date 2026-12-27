// Écran « Ton trajet devient un circuit » : choisir un fichier, régler la boucle, l'enregistrer.
import { AilleursUI } from './uiailleurs.js';
import { esc } from './util.js';
import * as J from './trajet.js';
import * as M from './modes.js';
import { LARGEURS, DECORS, largeur, dist } from './trace.js';
import { oubliCarte } from './ui.js';

const $ = (s, r = document) => r.querySelector(s), TYPES = '.gpx,.tcx,.kml,.geojson,.json,.txt,.csv,application/gpx+xml,application/vnd.google-earth.kml+xml,application/geo+json,text/xml,text/plain';

export class TrajetUI extends AilleursUI {
  // --- premier écran : d'où vient le tracé
  trajet(msg = '') {
    this.m = 'tt'; this.set('trajet', `<div class="plate picker trj"><div class="whead"><h2>Ton trajet devient un circuit</h2><div class="acts"><button class="btn alt" data-a="atelier" data-back>Retour</button></div></div><div class="scroll"><p>Une sortie à vélo, une randonnée, la route des vacances : si une montre ou un téléphone l'a enregistrée, tu peux courir dessus. Le jeu lit le fichier, referme la boucle, l'adoucit et pose les murs.</p>
      <div class="acts"><button class="btn go" data-f data-a="tj-fichier">Choisir un fichier</button><button class="btn" data-a="tj-exemple">Essayer avec un exemple</button></div><p class="retour ko" id="tj-m" aria-live="polite">${esc(msg)}</p>
      <h3 class="sub">Où trouver ce fichier</h3><ul class="lst"><li><b>Strava, Garmin Connect, Komoot, Visorando, Decathlon :</b> ouvre ta sortie sur leur site, puis « Exporter en GPX » ou « Télécharger le GPX ».</li><li><b>Google Earth, My Maps :</b> « Exporter en KML ».</li><li><b>Autre chose :</b> GPX, TCX, KML et GeoJSON se lisent tous. Une liste de positions aussi, une par ligne.</li></ul>
      <h3 class="sub">Ou colle le texte ici</h3><textarea id="tj-t" rows="4" spellcheck="false" aria-label="Contenu du fichier ou liste de positions" placeholder="48.8584, 2.2945"></textarea><div class="acts"><button class="btn" data-a="tj-coller">Lire ce texte</button></div>
      <p class="petit">Tout se passe sur ton appareil : le fichier n'est envoyé nulle part, et le jeu n'en garde que la forme, sans les positions.</p></div></div>`);
  }
  lireTj(t) {
    const q = J.lireTrajet(t); if (q.err) { this.app.sound.ui('no'); const e = $('#tj-m', this.el); if (this.screen === 'trajet' && e) { e.textContent = J.ERREURS[q.err]; e.scrollIntoView?.({ block: 'nearest' }); } else this.trajet(J.ERREURS[q.err]); return; }
    this.app.sound.ui('buy'); this.tj = { q, name: q.nom, long: J.parDefaut(q.m), route: 'normal', decor: 'campagne', sens: 1, seed: 1 + Math.floor(Math.random() * 9000) }; this.trajetVue();
  }
  // --- second écran : le vrai trajet en pointillé, la piste par-dessus
  trajetVue() {
    const e = this.tj, q = e.q, f = this.fieldRow.bind(this), on = (k, L) => `<div class="chips" role="group">${L.map(([x, n]) => `<button data-a="tj-set" data-v="${k}:${x}" aria-pressed="${String(e[k]) === String(x)}">${n}</button>`).join('')}</div>`, cle = `${e.long}/${e.route}/${e.sens}`; if (e.cle !== cle) { e.cle = cle; e.r = J.versCircuit(q, e); }
    const vrai = Math.round(q.m), long = J.longueurs(q.m).map((m) => [m, m === vrai ? `${dist(m)}, taille réelle` : dist(m)]);
    this.set('trajetvue', `<div class="edit"><div class="toile plate"><canvas id="tj-c" aria-label="Le trajet et le circuit qu'il devient"></canvas><p id="tj-m" class="${e.r.faute ? 'ko' : 'good'}" aria-live="polite">${esc(e.r.faute || (e.r.route !== e.route ? 'Piste valable, un peu plus étroite que demandé pour que tout tienne.' : 'Piste valable. En pointillé, ta route à toi.'))}</p></div><div class="plate cote"><div class="scroll form"><label class="field"><span>Nom</span><input type="text" id="tj-nom" maxlength="24" value="${esc(e.name)}" autocomplete="off" spellcheck="false"></label>
      <dl class="recs"><dt>En vrai</dt><dd>${dist(q.m)}${q.tours > 1 ? `<small>un tour sur les ${q.tours} du fichier</small>` : ''}</dd>${q.haut > 9 ? `<dt>Dénivelé</dt><dd>${q.haut.toLocaleString('fr-FR')} m</dd>` : ''}<dt>Dans le jeu</dt><dd>${dist(e.r.long)}<small>${q.boucle ? 'la boucle est la tienne' : 'le retour passe à côté de l\'aller'}</small></dd></dl>
      ${f('Longueur du tour', on('long', long))}${f('Route', on('route', Object.entries(LARGEURS)))}${f('Décor', on('decor', DECORS.map((d) => [d[0], d[1]])))}${f('Sens', on('sens', [[1, 'Le tien'], [-1, 'À l\'envers']]))}</div><div class="acts"><button class="btn go" data-f data-a="tj-ok">Enregistrer</button><button class="btn" data-a="tj-retouche">Retoucher</button><button class="btn alt" data-a="trajet" data-back>Retour</button></div></div></div>`); this.dessinTj(); addEventListener('resize', () => { if (this.screen === 'trajetvue') this.dessinTj(); }, { once: true });
  }
  dessinTj() {
    const c = $('#tj-c'), e = this.tj; if (!c) return; const b = c.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); c.width = Math.max(10, b.width * d); c.height = Math.max(10, b.height * d); const g = c.getContext('2d'), bas = 34 * d, m = 34 * d, B = (P) => { let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9; for (const p of P) { x0 = Math.min(x0, p[0]); x1 = Math.max(x1, p[0]); y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); } return [x0, y0, Math.max(1, x1 - x0), Math.max(1, y1 - y0)]; }, A = B(e.r.P), V = B(e.q.P), k = Math.min((c.width - 2 * m) / A[2], (c.height - bas - 2 * m) / A[3]), ox = (c.width - A[2] * k) / 2, oy = (c.height - bas - A[3] * k) / 2, w = Math.max(8 * d, 2 * largeur('grand', e.r.route) * k), s = Math.min(A[2] / V[2], A[3] / V[3]) * k;
    g.strokeStyle = 'rgba(23,24,26,.1)'; g.lineWidth = d; g.beginPath(); for (let x = 0; x < c.width; x += 26 * d) { g.moveTo(x, 0); g.lineTo(x, c.height); } for (let y = 0; y < c.height; y += 26 * d) { g.moveTo(0, y); g.lineTo(c.width, y); } g.stroke(); g.lineJoin = g.lineCap = 'round';
    const X = (p) => (p[0] - A[0]) * k + ox, Y = (p) => (p[1] - A[1]) * k + oy, piste = () => { g.beginPath(); e.r.P.forEach((p) => g.lineTo(X(p), Y(p))); g.closePath(); }; g.strokeStyle = '#17181a'; g.lineWidth = w + 7 * d; piste(); g.stroke(); g.strokeStyle = '#8f8d8e'; g.lineWidth = w; piste(); g.stroke();
    const vx = ox + (A[2] * k - V[2] * s) / 2, vy = oy + (A[3] * k - V[3] * s) / 2; for (const [col, l] of [['#17181a', 5], ['#ffc21a', 2.6]]) { g.strokeStyle = col; g.lineWidth = l * d; g.setLineDash(col === '#ffc21a' ? [7 * d, 7 * d] : []); g.beginPath(); for (const p of e.q.P) g.lineTo((p[0] - V[0]) * s + vx, (p[1] - V[1]) * s + vy); g.globalAlpha = col === '#ffc21a' ? 1 : 0.35; g.stroke(); } g.setLineDash([]); g.globalAlpha = 1;
    const a = e.r.P[0], z = e.r.P[1], t = Math.atan2(z[1] - a[1], z[0] - a[0]); g.save(); g.translate(X(a), Y(a)); g.rotate(t); g.fillStyle = '#d4280f'; g.fillRect(-3 * d, -w / 2 - 5 * d, 6 * d, w + 10 * d); g.beginPath(); g.moveTo(30 * d, 0); g.lineTo(13 * d, -9 * d); g.lineTo(13 * d, 9 * d); g.fill(); g.restore();
  }
  input(t, done) { if (t.id === 'tj-nom') { this.tj.name = t.value; return; } if (t.id === 'tj-t') return; super.input(t, done); }
  act(a, v, b) {
    const A = this.app, snd = (k = 'click') => A.sound.ui(k), e = this.tj; switch (a) {
      case 'trajet': snd(); if (A.mode === 'garage') this.trajet(); else A.swap(() => { A.ensureGarage(); this.trajet(); }); return;
      case 'tj-fichier': snd(); A.choisirFichier(TYPES, (t) => this.lireTj(t)); return; case 'tj-exemple': this.lireTj(J.exemple()); return; case 'tj-coller': this.lireTj($('#tj-t', this.el).value); return;
      case 'tj-set': { snd('move'); const [k, x] = v.split(':'); e[k] = k === 'long' || k === 'sens' ? +x : x; this.trajetVue(); return; }
      case 'tj-ok': case 'tj-retouche': {
        const c = { id: null, name: (e.name || '').trim() || 'Mon trajet', taille: 'grand', route: e.r.route, decor: e.decor, sauts: 0, galeries: 0, croix: [], seed: e.seed, raw: e.r.P, trajet: { m: e.q.m, long: e.r.long } }; if (a === 'tj-retouche') { snd(); this.ed = { ...c, sel: true }; this.edScreen(); return; } if (e.r.faute) { snd('no'); const m = $('#tj-m'); if (m) m.className = 'ko sec'; return; }
        const p = A.pro, t = M.keepTrack(p, { ...c, id: undefined }); if (!t) { snd('no'); return; } oubliCarte(t.id); A.pro = p; A.savePro(); snd('buy'); this.jouerIci(t.id); return;
      }
    } return super.act(a, v, b);
  }
}
