// Son entièrement synthétisé : moteurs, chocs, armes et musiques originales.
import { clamp, clamp01, rng } from './util.js';

const mtof = (m) => 440 * 2 ** ((m - 69) / 12);
function noiseBuf(ctx, sec = 1.5) { const b = ctx.createBuffer(1, ctx.sampleRate * sec, ctx.sampleRate), d = b.getChannelData(0), R = rng(3); for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; return b; }
function curveOf(k) { const c = new Float32Array(1024); for (let i = 0; i < 1024; i++) { const x = (i / 511.5) - 1; c[i] = Math.tanh(x * k) / Math.tanh(k); } return c; }

// ---- musique : chaque morceau est une grille de seizièmes, rendue hors ligne
const X = null;
const SONGS = {
  menu: { bpm: 88, root: 36, bars: 16, swing: 0.16, prog: [0, 0, -4, -2, 0, 0, 3, -5],
    kick: 'x.....x...x.....', snare: '....x.......x..x', hat: 'x.xxx.x.x.xxx.xx', clank: '.......x......x.', bass: [0, X, X, 0, X, X, 12, X, 10, X, X, 7, X, 5, 3, X], stab: [X, X, X, X, 0, X, X, X, X, X, X, 0, X, X, X, X], lead: [[X, X, 15, X, X, 12, X, X, 10, X, X, X, 7, X, X, X], [X, X, 10, X, X, 12, X, X, 7, X, X, X, X, X, 3, 5]], chord: [0, 7, 15, 22], tone: 'keys', dist: 1.4 },
  tole: { bpm: 142, root: 28, bars: 16, prog: [0, 0, 3, 5, 0, 0, -2, 1],
    kick: 'x..x..x.x..x..x.', snare: '....x.......x...', hat: 'x.x.x.x.x.x.x.xx', clank: 'x......x......x.', bass: [0, 0, 12, 0, 0, 10, 0, 0, 12, 0, 0, 7, 0, 6, 5, 3], stab: [0, X, X, 0, X, X, X, X, 0, X, X, 0, X, X, 1, X], lead: [[24, X, X, 27, X, X, 29, X, 30, X, 29, X, 27, X, 24, X], [22, X, X, 24, X, X, X, X, 27, X, 26, X, 24, X, 22, X]], chord: [0, 7, 12], tone: 'lead', dist: 5 },
  gasoil: { bpm: 126, root: 33, bars: 16, swing: 0.24, prog: [0, 0, 5, 0, 7, 5, 0, -2],
    kick: 'x...x...x...x...', snare: '....x..x....x...', hat: 'x.xxx.xxx.xxx.xx', clank: '..x.......x...x.', bass: [0, X, 3, X, 5, X, 6, 7, X, 5, X, 3, 0, X, -2, X], stab: [X, X, 0, X, X, X, 0, X, X, X, 0, X, X, 0, X, X], lead: [[X, 12, 15, X, 17, 18, 17, X, 15, X, 12, X, X, X, 10, 12], [X, X, 19, X, 17, X, 15, 17, X, 15, 12, X, 10, X, 12, X]], chord: [0, 7, 10], tone: 'harp', dist: 3 },
  neon: { bpm: 132, root: 38, bars: 16, prog: [0, -4, 3, -2, 0, -4, 5, 7],
    kick: 'x...x...x...x.x.', snare: '....x.......x...', hat: '..x...x...x...xx', clank: '................', bass: [0, X, 0, 12, X, 0, 0, 12, 0, X, 0, 12, X, 0, 7, 12], stab: [0, X, X, X, X, X, 0, X, X, X, X, X, 0, X, X, X], lead: [[24, 19, 15, 12, 24, 19, 15, 12, 26, 19, 15, 12, 27, 24, 19, 15], [31, 27, 24, 19, 29, 26, 24, 19, 27, 24, 19, 15, 26, 22, 19, 14]], chord: [0, 7, 15, 19], tone: 'arp', dist: 2 },
};
const THEME_SONG = { port: 'tole', quarry: 'gasoil', forest: 'gasoil', neon: 'neon', desert: 'tole', snow: 'neon', refinery: 'tole', arena: 'tole', plaine: 'tole', vert: 'gasoil', parc: 'tole', ardennes: 'gasoil', alpage: 'gasoil', automne: 'gasoil', sec: 'gasoil', tropical: 'neon', savane: 'gasoil', dunes: 'tole', desertnuit: 'neon', corniche: 'neon', riviera: 'gasoil', ville: 'tole', villenuit: 'neon', neon2: 'neon', rforet: 'gasoil', rneige: 'neon', rglace: 'neon', rcol: 'gasoil', rboue: 'tole', rsafari: 'gasoil', rsable: 'tole', rpierre: 'tole', rnuit: 'neon' };
// timbre des moteurs par catégorie : [fréquence de base, rapports, brillance]
const VOICE = { f1: [118, 8, 1.7], endu: [84, 7, 1.35], gt: [66, 6, 1.15], route: [62, 5, 0.85], camion: [30, 6, 0.6], rallye: [72, 6, 1.2], raid: [50, 5, 0.9] }, BODYV = { formula80: [96, 6, 1.6], van: [48, 5, 0.7], deuche: [58, 4, 0.8], suv: [52, 6, 0.75], rtruck: [28, 6, 0.6], gt9: [80, 6, 1.4] };

export async function renderSong(name) {
  const S = SONGS[name], sr = 32000, st = 60 / S.bpm / 4, total = S.bars * 16 * st, tail = 1.6, C = new OfflineAudioContext(2, Math.ceil((total + tail) * sr), sr), nz = noiseBuf(C, 1);
  const out = C.createDynamicsCompressor(); out.threshold.value = -14; out.ratio.value = 4; out.attack.value = 0.004; out.release.value = 0.16; const mg = C.createGain(); mg.gain.value = 0.72; out.connect(mg).connect(C.destination);
  const dly = C.createDelay(1), fb = C.createGain(), dg = C.createGain(); dly.delayTime.value = st * 3; fb.gain.value = 0.34; dg.gain.value = 0.3; dly.connect(fb).connect(dly); dly.connect(dg).connect(out);
  const env = (g, t, a, d, v) => { g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  const drive = (k) => { const w = C.createWaveShaper(); w.curve = curveOf(k); return w; }; const pan = (p) => { const n = C.createStereoPanner(); n.pan.value = p; return n; };
  const kick = (t) => { const o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(155, t); o.frequency.exponentialRampToValueAtTime(43, t + 0.11); env(g, t, 0.002, 0.27, 1.05); o.connect(g).connect(out); o.start(t); o.stop(t + 0.32); };
  const nsh = (t, f, q, d, v, type = 'bandpass', p = 0) => { const s = C.createBufferSource(), b = C.createBiquadFilter(), g = C.createGain(); s.buffer = nz; b.type = type; b.frequency.value = f; b.Q.value = q; env(g, t, 0.001, d, v); s.connect(b).connect(g).connect(pan(p)).connect(out); s.start(t, (t * 7.3) % 0.7); s.stop(t + d + 0.05); };
  const snare = (t) => { nsh(t, 1900, 0.6, 0.17, 0.75); nsh(t, 5200, 0.7, 0.09, 0.35, 'highpass'); const o = C.createOscillator(), g = C.createGain(); o.frequency.setValueAtTime(230, t); o.frequency.exponentialRampToValueAtTime(150, t + 0.08); env(g, t, 0.001, 0.1, 0.5); o.connect(g).connect(out); o.start(t); o.stop(t + 0.15); };
  const clank = (t, p) => { for (const [f, v] of [[523, 0.1], [811, 0.09], [1377, 0.07], [2210, 0.05]]) { const o = C.createOscillator(), g = C.createGain(); o.type = 'square'; o.frequency.value = f; env(g, t, 0.001, 0.14, v); o.connect(g).connect(pan(p)).connect(out); g.connect(dly); o.start(t); o.stop(t + 0.2); } };
  const bd = drive(S.dist), bg = C.createGain(); bg.gain.value = 0.4; bd.connect(bg).connect(out);
  const bass = (t, m, d) => { const g = C.createGain(), f = C.createBiquadFilter(); f.type = 'lowpass'; f.Q.value = 5; f.frequency.setValueAtTime(190 + S.dist * 180, t); f.frequency.exponentialRampToValueAtTime(130, t + d); env(g, t, 0.004, d, 0.85); for (const [ty, det] of [['sawtooth', -5], ['square', 5]]) { const o = C.createOscillator(); o.type = ty; o.frequency.value = mtof(m); o.detune.value = det; o.connect(f); o.start(t); o.stop(t + d + 0.05); } f.connect(g).connect(bd); };
  const sd = drive(S.dist * 1.7), sg = C.createGain(), sl = C.createBiquadFilter(); sl.type = 'lowpass'; sl.frequency.value = 3000; sg.gain.value = S.tone === 'keys' ? 0.13 : 0.15; sd.connect(sl).connect(sg).connect(out); sg.connect(dly);
  const stab = (t, m, d) => { for (const c of S.chord) for (const det of [-8, 8]) { const o = C.createOscillator(), g = C.createGain(); o.type = S.tone === 'keys' ? 'triangle' : 'sawtooth'; o.frequency.value = mtof(m + c); o.detune.value = det; env(g, t, 0.004, d, 0.26); o.connect(g).connect(sd); o.start(t); o.stop(t + d + 0.06); } };
  const lead = (t, m, d, p) => { const o = C.createOscillator(), o2 = C.createOscillator(), g = C.createGain(), f = C.createBiquadFilter(), ty = { keys: ['sine', 'triangle'], lead: ['square', 'sawtooth'], harp: ['sawtooth', 'square'], arp: ['sawtooth', 'square'] }[S.tone], v = { keys: 0.2, lead: 0.085, harp: 0.09, arp: 0.075 }[S.tone]; o.type = ty[0]; o2.type = ty[1]; o.frequency.value = mtof(m); o2.frequency.value = mtof(m) * (S.tone === 'keys' ? 2 : 1); o2.detune.value = 9; if (S.tone === 'harp') { o.frequency.setValueAtTime(mtof(m - 1), t); o.frequency.linearRampToValueAtTime(mtof(m), t + 0.05); } f.type = 'lowpass'; f.frequency.setValueAtTime(3600, t); f.frequency.exponentialRampToValueAtTime(900, t + d); env(g, t, 0.006, d, v); o.connect(f); o2.connect(f); f.connect(g).connect(pan(p)).connect(out); g.connect(dly); o.start(t); o2.start(t); o.stop(t + d + 0.05); o2.stop(t + d + 0.05); };
  for (let b = 0; b < S.bars; b++) { const r = S.root + S.prog[(b >> 1) % S.prog.length], sec = b >> 2, fill = b % 8 === 7; for (let i = 0; i < 16; i++) {
    const t = (b * 16 + i + (i % 2 ? S.swing || 0 : 0)) * st + 0.005; if (S.kick[i] === 'x' && !(sec === 2 && b % 4 < 2 && i > 0)) kick(t); if (S.snare[i] === 'x' || (fill && i > 11)) snare(t); if (S.hat[i] === 'x') nsh(t, 8200, 0.8, i % 4 === 2 ? 0.09 : 0.035, 0.2, 'highpass', 0.25); if (S.clank[i] === 'x' && b % 2) clank(t, -0.4);
    const n = S.bass[i]; if (n !== X) bass(t, r + n, st * 1.5); const s = S.stab[i]; if (s !== X && sec !== 2) stab(t, r + 24 + s, st * (S.tone === 'keys' ? 5 : 1.8)); const L = S.lead[b % 2]; if (L[i] !== X && (S.tone === 'arp' ? true : sec === 1 || sec === 3 || (S.tone === 'keys' && b > 3))) lead(t, r + (S.tone === 'arp' ? 12 : 24) + L[i], st * (S.tone === 'arp' ? 1.3 : 2.6), i % 2 ? 0.3 : -0.3); } }
  const R = await C.startRendering(), n = Math.round(total * sr), o = new AudioBuffer({ length: n, numberOfChannels: 2, sampleRate: sr }); // la queue de réverbération revient au début : boucle sans couture
  for (let c = 0; c < 2; c++) { const a = R.getChannelData(c), d = o.getChannelData(c); d.set(a.subarray(0, n)); for (let i = n; i < a.length; i++) d[i - n] += a[i]; } return o;
}

export class Sound {
  constructor(opts) { this.o = opts; this.songs = {}; this.eng = []; this.ctx = null; this.want = null; this.last = {}; }
  // doit être appelé depuis un geste de l'utilisateur
  unlock() {
    if (this.ctx) { if (this.ctx.state === 'suspended') this.ctx.resume().catch(() => {}); return; }
    try { this.ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); } catch { return; }
    const c = this.ctx, comp = c.createDynamicsCompressor(); comp.threshold.value = -12; comp.ratio.value = 5; this.master = c.createGain(); this.master.connect(comp).connect(c.destination); this.sfx = c.createGain(); this.mus = c.createGain(); this.sfx.connect(this.master); this.mus.connect(this.master); this.nz = noiseBuf(c); this.volumes();
    this.sk = this.loopNoise(1150, 5); this.sk2 = this.loopNoise(2500, 7); this.bo = this.loopNoise(700, 0.7); this.wi = this.loopNoise(420, 0.4); c.resume().catch(() => {}); if (this.want) this.music(this.want, true);
  }
  volumes() { if (!this.ctx) return; const m = this.o.mute ? 0 : 1; this.master.gain.value = m; this.sfx.gain.value = this.o.sfx ** 1.5; this.mus.gain.value = this.o.music ** 1.5 * 0.62; }
  loopNoise(f, q) { const c = this.ctx, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.nz; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.sfx); s.start(0, Math.random()); return { g, b, s }; }

  async music(name, force) {
    if (name === this.want && !force) return; this.want = name; if (!this.ctx) return;
    if (this.cur) { const g = this.cur; g.g.gain.setTargetAtTime(0, this.ctx.currentTime, 0.25); setTimeout(() => { try { g.s.stop(); } catch { /* déjà arrêté */ } }, 1200); this.cur = null; }
    if (!name) return; const b = await (this.songs[name] ||= renderSong(name).catch(() => null)); if (!b || this.want !== name || this.cur) return;
    const s = this.ctx.createBufferSource(), g = this.ctx.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; g.gain.setTargetAtTime(1, this.ctx.currentTime, 0.12); s.connect(g).connect(this.mus); s.start(); this.cur = { s, g };
  }
  raceMusic(theme) { this.music(THEME_SONG[theme] || 'tole'); }
  prepare(theme) { const n = THEME_SONG[theme] || 'tole'; this.songs[n] ||= renderSong(n).catch(() => null); }

  // --- bruitages
  tone(f0, f1, d, v, type = 'sine', at = 0, pan = 0) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at, o = c.createOscillator(), g = c.createGain(), p = c.createStereoPanner(); p.pan.value = pan; o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + d); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + 0.004); g.gain.exponentialRampToValueAtTime(0.0001, t + d); o.connect(g).connect(p).connect(this.sfx); o.start(t); o.stop(t + d + 0.03); }
  burst(f, q, d, v, type = 'bandpass', f1 = 0, pan = 0, at = 0) { if (!this.ctx) return; const c = this.ctx, t = c.currentTime + at, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(); p.pan.value = pan; s.buffer = this.nz; b.type = type; b.frequency.setValueAtTime(f, t); if (f1) b.frequency.exponentialRampToValueAtTime(f1, t + d); b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d); s.connect(b).connect(g).connect(p).connect(this.sfx); s.start(t, Math.random()); s.stop(t + d + 0.03); }
  lim(k, gap) { const t = performance.now(); if (t - (this.last[k] || 0) < gap) return true; this.last[k] = t; return false; }
  ui(k = 'click') { if (k === 'click') { this.burst(2600, 2, 0.035, 0.3); this.tone(340, 210, 0.05, 0.14, 'square'); } else if (k === 'move') this.burst(3200, 4, 0.02, 0.14); else if (k === 'no') { this.tone(150, 95, 0.18, 0.25, 'square'); } else if (k === 'buy') { [0, 0.07, 0.15].forEach((t, i) => this.tone([1240, 1560, 2090][i], [1230, 1550, 2080][i], 0.22, 0.14, 'triangle', t)); this.burst(4200, 1, 0.08, 0.25, 'highpass'); } else if (k === 'wrench') { for (let i = 0; i < 6; i++) this.burst(2300 + i * 160, 7, 0.035, 0.5, 'bandpass', 0, 0, i * 0.055); this.tone(700, 480, 0.12, 0.2, 'square', 0.36); } }

  events(ev, view, me) {
    if (!this.ctx) return; const at = (x, y) => { const dx = x - view.cx, dy = y - view.cz, d = Math.hypot(dx, dy); return [clamp01(1 - d / 62) ** 1.6, clamp(dx / 42, -0.85, 0.85)]; };
    for (const e of ev) { const src = e.car || e.a, [v, p] = src ? at(e.x ?? src.x, e.y ?? src.y) : e.x !== undefined ? at(e.x, e.y) : [1, 0], mine = e.car === me; if (v < 0.03 && !['beep', 'go', 'lap', 'finish'].includes(e.type)) continue;
      switch (e.type) {
        case 'beep': this.tone(440, 438, 0.3, 0.4, 'square'); break; case 'go': this.tone(880, 876, 0.7, 0.42, 'square'); this.tone(1320, 1316, 0.7, 0.2, 'square'); break;
        case 'shot': if (this.lim('sh' + e.car.id, 40)) break; { const h = e.car.st.gun >= 2 ? 0.75 : 1; this.burst(1700 * h, 0.7, 0.075, 0.6 * v, 'bandpass', 420 * h, p); this.tone(210 * h, 60, 0.07, 0.42 * v, 'square', 0, p); } break;
        case 'bullethit': if (!this.lim('bh', 45)) { this.tone(1700 + Math.random() * 1200, 800, 0.08, 0.13 * v, 'triangle', 0, p); this.burst(3800, 3, 0.04, 0.3 * v, 'bandpass', 0, p); } break;
        case 'ricochet': if (!this.lim('ri', 90)) this.tone(2600 + Math.random() * 900, 900, 0.16, 0.05 * v, 'sine', 0, p); break;
        case 'bump': if (this.lim('bu', 70)) break; { const k = clamp(e.v / 18, 0.12, 1) * v; this.burst(340, 0.8, 0.17, 1.1 * k, 'lowpass', 110, p); this.burst(1500, 3, 0.1, 0.5 * k, 'bandpass', 700, p); this.tone(96, 42, 0.16, 0.6 * k, 'sine', 0, p); } break;
        case 'scrape': if (!this.lim('sc', 60)) this.burst(2300, 1.4, 0.09, clamp(e.v / 30, 0.05, 0.4) * v, 'bandpass', 1500, p); break;
        case 'crash': this.burst(500, 0.7, 0.3, 0.95 * v, 'lowpass', 90, p); this.burst(2800, 2, 0.2, 0.4 * v, 'bandpass', 900, p); this.tone(80, 34, 0.25, 0.7 * v, 'sine', 0, p); break;
        case 'boom': case 'wreck': { const k = (e.type === 'wreck' ? 1.25 : 0.95) * v; this.burst(1800, 0.5, 0.22, 1.1 * k, 'lowpass', 300, p); this.burst(420, 0.6, 1.15, 1.5 * k, 'lowpass', 45, p); this.tone(125, 24, 0.75, 1.1 * k, 'sine', 0, p); this.burst(3400, 1, 0.5, 0.2 * k, 'bandpass', 900, p, 0.12); break; }
        case 'pickup': if (mine) { if (e.kind === 'cash') { this.tone(1180, 1175, 0.09, 0.2, 'triangle'); this.tone(1770, 1765, 0.2, 0.2, 'triangle', 0.07); if (e.big) this.tone(2360, 2355, 0.3, 0.2, 'triangle', 0.15); } else if (e.kind === 'fix') { for (let i = 0; i < 4; i++) this.burst(2400 + i * 260, 7, 0.04, 0.5, 'bandpass', 0, 0, i * 0.05); this.tone(520, 780, 0.2, 0.16, 'triangle', 0.18); } else if (e.kind === 'ammo') { this.burst(1300, 3, 0.06, 0.6); this.burst(2200, 3, 0.07, 0.6, 'bandpass', 0, 0, 0.1); } else { this.burst(900, 0.8, 0.4, 0.45, 'bandpass', 4200); this.tone(260, 900, 0.3, 0.14, 'sawtooth'); } } break;
        case 'kit': if (mine) this.ui('wrench'); break; case 'minedrop': this.tone(620, 300, 0.1, 0.3 * v, 'square', 0, p); this.burst(900, 2, 0.08, 0.4 * v, 'bandpass', 0, p); break; case 'empty': this.burst(2600, 5, 0.03, 0.35); break; case 'land': this.burst(260, 0.7, 0.2, 0.9 * v * clamp(e.v / 10, 0.2, 1), 'lowpass', 80, p); break; case 'jump': if (mine) this.burst(500, 0.6, 0.35, 0.25, 'bandpass', 1400); break;
        case 'lap': if (mine) { this.tone(660, 658, 0.12, 0.25, 'square'); this.tone(990, 988, 0.22, 0.25, 'square', 0.11); } break;
        case 'finish': if (mine) { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f * 0.998, i === 3 ? 0.7 : 0.16, 0.26, 'square', i * 0.13)); this.crowd(); } break;
      } }
  }
  crowd() { for (let i = 0; i < 5; i++) this.burst(900 + i * 240, 0.8, 2.4, 0.22, 'bandpass', 700 + i * 180, (i - 2) * 0.35, i * 0.12); }

  // moteurs : le joueur au centre, puis les trois voitures les plus proches
  engine(i) { if (this.eng[i]) return this.eng[i]; const c = this.ctx, a = c.createOscillator(), b = c.createOscillator(), s = c.createOscillator(), w = c.createWaveShaper(), f = c.createBiquadFilter(), g = c.createGain(), p = c.createStereoPanner(), m = c.createGain(), m2 = c.createGain(); a.type = 'sawtooth'; b.type = 'square'; s.type = 'triangle'; w.curve = curveOf(2.6); f.type = 'lowpass'; f.Q.value = 1.4; m.gain.value = 0.5; m2.gain.value = 0.34; g.gain.value = 0; a.connect(m).connect(w); b.connect(m2).connect(w); s.connect(w); w.connect(f).connect(g).connect(p).connect(this.sfx); a.start(); b.start(); s.start(); return (this.eng[i] = { a, b, s, f, g, p, r: 0.3 }); }
  update(race, view, on) {
    if (!this.ctx) return; const t = this.ctx.currentTime, set = (q, v, k = 0.05) => q.setTargetAtTime(v, t, k); if (!on || !race) { for (const e of this.eng) if (e) set(e.g.gain, 0); for (const n of [this.sk, this.sk2, this.bo, this.wi]) set(n.g.gain, 0); return; }
    const me = race.player || race.cars[0], L = race.cars.filter((c) => c !== me && !c.dead).sort((a, b) => Math.hypot(a.x - view.cx, a.y - view.cz) - Math.hypot(b.x - view.cx, b.y - view.cz)).slice(0, 3); [me, ...L].forEach((c, i) => {
      const e = this.engine(i), V = BODYV[c.car.body] || VOICE[c.car.cls], sp = Math.abs(c.vf) / c.st.vmax; let r; if (V) { const n = V[1], q = Math.min(sp, 1.2) ** 0.82 * n, k = Math.min(n - 1, Math.floor(q)); r = 0.42 + 0.56 * (q - k) * (k ? 1 : 0.9); } else { const gears = [0, 0.16, 0.32, 0.52, 0.76, 1.35]; let k = 0; while (k < 4 && sp > gears[k + 1]) k++; r = 0.34 + 0.62 * (sp - gears[k]) / (gears[k + 1] - gears[k]); } if (race.countdown > 0) r = 0.25 + (c.ctl.gas ? 0.4 + 0.1 * Math.sin(t * 19) : 0); if (c.air) r = 1; if (c.boosting) r = Math.min(1.15, r + 0.16); e.r += (r - e.r) * 0.28;
      const base = { puce: 74, mistral: 68, taureau: 44, baronne: 47, orage: 82, leviathan: 58, fourriere: 36 }[c.car.id] || V?.[0] || 60, br = V?.[2] || 1, f = base * (0.55 + e.r * 1.55), d = Math.hypot(c.x - view.cx, c.y - view.cz), v = c.dead || (c.finished && i) ? 0 : i ? clamp01(1 - d / 46) ** 2 * 0.16 : 0.2; set(e.a.frequency, f, 0.03); set(e.b.frequency, f * 0.5, 0.03); set(e.s.frequency, f * 1.007, 0.03); set(e.f.frequency, (260 + e.r * 1500 + (c.ctl.gas ? 700 : 0)) * br, 0.06); set(e.g.gain, v * (c.ctl.gas || c.boosting ? 1 : 0.62), 0.06); set(e.p.pan, i ? clamp((c.x - view.cx) / 40, -0.8, 0.8) : 0); }); for (let i = L.length + 1; i < this.eng.length; i++) if (this.eng[i]) set(this.eng[i].g.gain, 0);
    const slip = me.dead || me.pit ? 0 : Math.max(me.slip, me.ctl.brake && me.vf > 12 && !me.car.race ? 0.4 : 0), road = me.surf === 0 || me.surf === 3 || me.surf === 6 || me.surf === 7; set(this.sk.g.gain, road ? slip * 0.3 : 0); set(this.sk.b.frequency, 950 + 260 * Math.sin(t * 9) + me.vf * 6); set(this.sk2.g.gain, road ? slip * 0.12 : 0); set(this.bo.g.gain, me.boosting ? 0.42 : 0, 0.07); set(this.bo.b.frequency, 700 + me.vf * 16); set(this.wi.g.gain, (road ? 0.05 : 0.3) * clamp01(Math.abs(me.vf) / 40), 0.1); set(this.wi.b.frequency, road ? 700 : 260);
  }
}
