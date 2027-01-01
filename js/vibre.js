// Vibrations qui renseignent. Un motif est une liste de [durée en ms, force de 0 à 1] ; force 0 : silence.
// Rien ici ne dépend du navigateur : la sortie (téléphone, manette) est donnée à la construction.
import { clamp, clamp01, lerp } from './util.js';

export const NIVEAUX = [['non', 'Jamais'], ['chocs', 'Chocs seulement'], ['tout', 'Elles renseignent']];
export const LOIN = 75, SEUIL = 0.2; // police : distance où le cœur commence ; glisse : à partir d'où on frémit
const P = {
  glisse: (f) => [[16, 0.16 + 0.5 * f], [Math.round(lerp(72, 26, f)), 0]],
  avance: () => [[26, 0.55], [70, 0], [44, 0.95]],
  retard: () => [[180, 0.45]],
  coeur: (f) => [[24, 0.4 + 0.6 * f], [84, 0], [36, 0.3 + 0.6 * f]],
};
export const DITS = { glisse: ['La voiture glisse', 'un frémissement, plus serré quand ça part'], avance: ['Tour en avance', 'deux coups secs'], retard: ['Tour en retard', 'une longue note sourde'], coeur: ['Police proche', 'un cœur qui bat, de plus en plus vite'] };
export const TIC = [[11, 0.42]];
export const duree = (M) => M.reduce((s, e) => s + e[0], 0);
// de quoi sentir chaque motif depuis les options, du plus faible au plus fort
export function echantillon(k) { const L = []; if (k === 'glisse') for (let i = 0; i < 16; i++) L.push(...P.glisse(i / 15)); else if (k === 'coeur') for (let i = 0; i < 5; i++) L.push(...P.coeur(i / 4), [Math.round(lerp(720, 210, i / 4)), 0]); else L.push(...P[k]()); return L; }
export const rythme = (f) => lerp(1.15, 0.36, f); // secondes entre deux battements

export class Vibre {
  constructor(sortie) { this.sortie = sortie; this.niveau = 'tout'; this.raz(); }
  raz() { this.t = 0; this.fin = 0; this.rang = -1; this.tc = 0.7; this.tg = 0; }
  // un motif plus important coupe l'autre ; un moins important attend son tour
  jouer(M, rang) { if (this.t < this.fin && rang < this.rang) return false; this.fin = this.t + duree(M) / 1000; this.rang = rang; this.sortie(M); return true; }
  // un tic très court sous le doigt ; il ne coupe jamais ce que la route est en train de dire
  tic() { this.jouer(TIC, -1); }
  choc(ms) { if (this.niveau !== 'non') this.jouer([[Math.round(ms), clamp(0.35 + ms / 260, 0.35, 1)]], 3); }
  tour(ecart) { if (this.niveau === 'tout' && ecart) this.jouer(ecart < 0 ? P.avance() : P.retard(), 2); }
  // à chaque image : q = { glisse: 0..1, flic: distance du plus proche, ou rien }
  pas(dt, q) {
    this.t += dt; if (this.niveau !== 'tout') return;
    if (q.flic !== null && q.flic < LOIN) { const f = 1 - clamp01((q.flic - 6) / (LOIN - 6)); this.tc += dt / rythme(f); if (this.tc >= 1 && this.jouer(P.coeur(f), 1)) this.tc = 0; } else this.tc = 0.7;
    this.tg = q.glisse > SEUIL ? this.tg + dt : 0; if (this.tg > 0.06 && this.t >= this.fin) this.jouer(P.glisse(clamp01((q.glisse - SEUIL) / (1 - SEUIL))), 0);
  }
}
// ce que la course a à dire à cet instant
export function sentir(race, me) {
  if (!me || me.dead || me.finished || race.countdown > 0) return { glisse: 0, flic: null };
  const pose = me.pit || me.air || Math.abs(me.vf) < 4, glisse = pose ? 0 : Math.max(me.slip || 0, me.ctl?.brake && me.vf > 14 && !me.car.race ? 0.32 : 0);
  let flic = 1e9; if (me.npc !== 'police' && !race.rules?.runner) for (const c of race.cars) if (c.npc === 'police' && !c.dead && !c.out && c.role !== 'barrage') flic = Math.min(flic, Math.hypot(c.x - me.x, c.y - me.y));
  return { glisse, flic: flic < 1e9 ? flic : null };
}
// pour un moteur qui ne sait que « marche » ou « arrêt » : la force devient de la durée
export function tout_ou_rien(M) { const L = []; for (const [d, f] of M) { const on = f ? Math.max(8, Math.round(d * (0.4 + 0.6 * f))) : 0, off = d - on; if (f) { if (L.length % 2) L[L.length - 1] += on; else L.push(on); if (off > 0) L.push(off); } else if (L.length % 2) L.push(d); else if (L.length) L[L.length - 1] += d; } return L; }
export const enTexte = (M) => M.map(([d, f]) => `${Math.round(d)}:${Math.round(clamp01(f) * 255)}`).join(',');
