// Fluidité : compteur d'images par seconde, et comparaison des deux rendus sur le même bout de route, piloté tout seul.
// le départ de la montée entière est en forêt : c'est là que l'image coûte le plus
export const ESSAI = { track: 'k-pikes', car: 'p208' }, DUREE = 12;
// ce que l'on compare : chaque rendu seul sur la route, puis le nouveau avec tout un plateau, toi derrière
export const PASSAGES = [{ id: 'classique', r: 'classique', n: 1, nom: 'Classique, seul' }, { id: 'vrai', r: 'vrai', n: 1, nom: 'Réaliste, seul' }, { id: 'foule', r: 'vrai', n: 8, nom: 'Réaliste, à huit' }];
export class Mesure {
  constructor() { this.raz(); }
  raz() { this.L = []; this.C = []; this.P = []; this.s = 0; this.d = 0; }
  // `pose` : un morceau de décor vient d'arriver sur la carte graphique
  // dt : durée de l'image en secondes ; ech : part de la définition demandée ; calc : ce que le processeur y a passé, en millisecondes
  image(dt, ech = 1, calc = 0, pose = false) { if (!(dt > 0)) return; this.L.push(dt); this.C.push(calc); this.P.push(pose ? 1 : 0); this.s += dt; this.d += ech; }
  // `lent` : la cadence pendant le centième d'images les plus longues, celles qui se voient
  bilan() { const n = this.L.length; if (n < 10) return null; const T = this.L.map((_, i) => i).sort((a, b) => this.L[b] - this.L[a]), k = Math.max(1, Math.round(n / 100)), moy = (A, I) => I.reduce((s, i) => s + A[i], 0) / I.length; return { ips: n / this.s, lent: 1 / moy(this.L, T.slice(0, k)), def: this.d / n, n, calc: moy(this.C, T), calcLent: moy(this.C, T.slice(0, k)), pose: moy(this.P, T), poseLent: moy(this.P, T.slice(0, k)), parts: [0.0105, 0.019, 0.027, 9].map((s, i, S) => this.L.filter((d) => d <= s && d > (S[i - 1] || 0)).length / n) }; }
}
export const avis = (b) => (b.ips >= 56 ? (b.lent >= 30 ? 'Fluide' : 'Fluide, avec des à-coups') : b.ips >= 42 ? 'Correct' : b.ips >= 29 ? 'Jouable, un peu saccadé' : 'Trop lourd');

export const Essais = {
  // à chaque image : le compteur si on l'a demandé, et l'essai en cours
  compter(dt) {
    const E = this.essai, c = this.cpt; if (this.opts.fluide && this.mode === 'race') { const m = (this.mes ||= new Mesure()); m.image(dt, this.scale); if (m.s > 0.6) { const b = m.bilan(); m.raz(); if (b) { if (!c) { this.cpt = document.createElement('div'); this.cpt.id = 'h-ips'; document.querySelector('#hud').append(this.cpt); } this.cpt.textContent = `${Math.round(b.ips)} images/s${b.def < 0.99 ? `, définition ${Math.round(b.def * 100)} %` : ''}`; } } } else if (c) { c.remove(); this.cpt = null; }
    if (!E || this.mode !== 'race' || this.busy || this.paused || this.race.time < 2.5) return; E.m.image(dt, this.scale, this.calcul, this.pose); if (E.m.s >= E.duree) this.essaiSuivant();
  },
  // trois passages, toi les mains dans les poches ; rien n'est enregistré
  comparer(duree = DUREE) { if (this.essai || this.busy) return; this.essai = { L: PASSAGES, k: -1, R: {}, avant: this.opts.rendu, m: new Mesure(), duree }; return this.essaiSuivant(); },
  async essaiSuivant() {
    const E = this.essai; if (E.k >= 0) E.R[E.L[E.k].id] = E.m.bilan(); if (++E.k >= E.L.length) { this.finEssai(E.R); return; } const q = E.L[E.k]; E.m = new Mesure(); this.opts.rendu = q.r; this.scale = 1; this.capped = false; this.prud = 3; this.applyOptions('rendu'); this.resize(); this.hush();
    const o = { ...ESSAI, laps: 1, weather: 'sec', reverse: false, boost: true, tuned: false, conduite: 'arcade', seed: 5 }; await (q.n > 1 ? this.startPure({ kind: 'gp', ...o, size: q.n, mixed: true, heure: 'lieu', piste: 0, qualif: false, grille: ['me'] }) : this.startTT({ kind: 'tt', ...o, fantome: 'aucun' })); if (this.essai !== E || !this.race?.player) return; this.cad.raz(); this.race.player.auto = true; this.race.player.skill = 0.9; this.feed(`Essai ${E.k + 1} sur ${E.L.length} : ${q.nom.toLowerCase()}`); this.feed('La voiture roule toute seule');
  },
  finEssai(R = null) { const E = this.essai, reg = this.cad.regulier; this.essai = null; this.opts.rendu = E.avant; this.scale = 1; this.capped = false; this.applyOptions('rendu'); this.resize(); if (R) this.mesures = { ...R, q: this.opts.quality, reg }; this.tt = this.rec = null; this.paused = false; this.hush(); this.swap(() => { this.ensureGarage(); this.ui.rendu(); }); },
};
