// Le crissement des pneus, en deux temps. Dès que la voiture commence à partir, une note aiguë qui monte ;
// quand elle dérape pour de bon, un cri plus grave et râpeux. Le premier prévient, le second constate.
import { clamp01, lerp } from './util.js';

// où la voiture en est : 0, elle roule ; 1, l'angle d'un virage pris fort ; 2, elle est en travers
const CHANTE = [0.07, 0.125], GLISSE = [0.125, 0.21], SIMU = [0.84, 1.14, 1.9], RAUQUE = { camion: 0.66, route: 0.92, f1: 1.16, endu: 1.08, montagne: 1.1, kart: 1.3, ferraille: 0.9 }, DUR = [0, 3, 6, 7]; // goudron, glace, dégagement, vibreur
// { debut, fond : de 0 à 1 ; note : hauteur, 1 pour une voiture ordinaire }
export function crisse(c, eau = 0) {
  const v = Math.abs(c.vf), rien = { debut: 0, fond: 0, note: 1 }; if (c.dead || c.out || c.pit || c.air || v < 6 || !DUR.includes(c.surf) || c.surf === 3) return rien;
  let d, f; if (c.sm) { const g = Math.max(Math.abs(c.sm.av), Math.abs(c.sm.ar)); d = (g - SIMU[0]) / (SIMU[1] - SIMU[0]); f = Math.max((g - SIMU[1]) / (SIMU[2] - SIMU[1]), c.sm.pat * 0.9); } else { const g = Math.abs(c.vl) / (c.st.grip || 20); d = (g - CHANTE[0]) / (CHANTE[1] - CHANTE[0]); f = (g - GLISSE[0]) / (GLISSE[1] - GLISSE[0]); if (c.ctl?.brake && v > 12 && !c.car.race) d = Math.max(d, 0.55); }
  const sec = 1 - 0.85 * clamp01(c.eau ?? eau), k = sec * clamp01((v - 6) / 6); f = clamp01(f) * k; d = clamp01(d) * k; // sous la pluie, l'eau graisse la route
  return { debut: d * (1 - 0.45 * f), fond: f, note: (RAUQUE[c.car?.cls] || 1) * lerp(0.94, 1.1, clamp01(v / 70)) };
}
// le plus fort de ceux qui tiennent une manette sur cet écran
export const pireCrisse = (L, eau) => L.reduce((a, c) => { const q = crisse(c, eau); return q.debut + 2 * q.fond > a.debut + 2 * a.fond ? q : a; }, { debut: 0, fond: 0, note: 1 });

// Deux voix de synthèse. Un pneu qui crie, c'est la gomme qui accroche et lâche des centaines de fois par seconde :
// une note avec ses harmoniques, qui ne tient jamais tout à fait en place.
export function voixPneus(c, bruit, sortie) {
  const vol = c.createGain(); vol.connect(sortie); const souffle = c.createBufferSource(), lent = c.createBiquadFilter(), rape = c.createBiquadFilter(); souffle.buffer = bruit; souffle.loop = true; lent.type = 'lowpass'; lent.frequency.value = 26; rape.type = 'bandpass'; rape.frequency.value = 190; rape.Q.value = 0.8; souffle.connect(lent); souffle.connect(rape);
  const voix = (notes, filtres, trem, rugueux) => {
    const mel = c.createGain(), som = c.createGain(), g = c.createGain(), O = notes.map(([f, type, v]) => { const o = c.createOscillator(), a = c.createGain(), l = c.createGain(), r = c.createGain(); o.type = type; o.frequency.value = f; a.gain.value = v; l.gain.value = trem; r.gain.value = rugueux; lent.connect(l).connect(o.detune); rape.connect(r).connect(o.detune); o.connect(a).connect(mel); o.start(); return [o, f]; });
    for (const [type, f, q, v] of filtres) { const b = c.createBiquadFilter(), a = c.createGain(); b.type = type; b.frequency.value = f; b.Q.value = q; a.gain.value = v; mel.connect(b).connect(a).connect(som); } g.gain.value = 0; som.connect(g).connect(vol); return { g, O };
  };
  const debut = voix([[1180, 'sawtooth', 0.5], [1191, 'triangle', 0.6], [1768, 'sine', 0.3]], [['bandpass', 1250, 2.2, 1], ['bandpass', 2480, 3, 0.9], ['bandpass', 3700, 4, 0.45]], 900, 420), fond = voix([[610, 'sawtooth', 0.6], [643, 'sawtooth', 0.45], [915, 'square', 0.2]], [['bandpass', 820, 1.3, 1], ['bandpass', 1750, 2, 0.9], ['bandpass', 3100, 3, 0.4]], 1500, 2400);
  souffle.start(0, Math.random()); return {
    vol,
    // `t` : l'instant où l'on règle ; l'attaque est vive, l'extinction plus douce
    regler(q, t) { const m = (p, v, k) => p.setTargetAtTime(v, t, k), a = q.debut ** 1.3, f = q.fond ** 0.8; m(debut.g.gain, 0.17 * a, q.debut > (this.av || 0) ? 0.025 : 0.07); m(fond.g.gain, 0.2 * f, 0.05); this.av = q.debut; const n = q.note; for (const [o, h] of debut.O) m(o.frequency, h * n * (0.86 + 0.2 * q.debut - 0.14 * q.fond), 0.05); for (const [o, h] of fond.O) m(o.frequency, h * n * (1.08 - 0.2 * q.fond), 0.07); },
  };
}
