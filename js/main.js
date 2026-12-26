// Chef d'orchestre : états du jeu, boucle, tableau de bord.
import * as THREE from '../vendor/three.module.js';
import { clamp, clamp01, fmtTime, money, rng } from './util.js';
import { TRACKS } from './data/tracks.js';
import { placeById } from './data/places.js';
import { CARS, carById, carStats } from './data/cars.js';
import { DRIVERS } from './data/drivers.js';
import { buildTrack } from './track.js';
import { buildBig } from './bigtrack.js';
import { Race } from './sim.js';
import * as C from './career.js';
import { Post } from './render/post.js';
import { RaceView } from './render/raceview.js';
import { Garage } from './render/garage.js';
import { UI } from './ui.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { loadOptions, saveOptions, loadCareer, saveCareer, localSave, connectCloud, NATIVE } from './save.js';

const $ = (s) => document.querySelector(s), H = 1 / 120;
const coarse = matchMedia('(pointer: coarse)').matches;
const QUAL = {
  high: { shadow: 2048, bake: 2048, terrain: 2, particles: 1500, weather: true, samples: 4, bloom: true, dpr: 2 },
  medium: { shadow: 1536, bake: 1600, terrain: 2.5, particles: 1000, weather: true, samples: 4, bloom: true, dpr: 1.7 },
  low: { shadow: 1024, bake: 1024, terrain: 3, particles: 500, weather: false, samples: 0, bloom: false, dpr: 1.1 },
};

class App {
  constructor() {
    this.opts = loadOptions(); this.career = loadCareer(); this.sound = new Sound(this.opts); this.input = new Input(this.opts); this.mode = null; this.busy = false; this.paused = false; this.acc = 0; this.slow = 1; this.tracks = {}; this.ft = 0; this.fn = 0; this.hudCache = {};
    this.input.on.key = (k, e, rep) => this.key(k, e, rep); this.input.on.mode = (v) => this.touchMode(v); this.input.bind($('#touch')); this.touchMode(this.input.isTouch);
    this.r = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance', stencil: false }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.info.autoReset = true;
    this.post = new Post(this.r); this.scale = 1; this.q = this.pickQuality(); this.view = new RaceView(this.r, this.post, this.q); this.ui = new UI(this); this.applyOptions(); this.resize();
    addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.mode === 'race' && !this.done) this.pause(); this.sound.ctx?.suspend(); } else this.sound.ctx?.resume(); });
    for (const ev of ['pointerup', 'keydown', 'touchend']) addEventListener(ev, () => this.sound.unlock(), { passive: true }); $('#h-pause').addEventListener('click', () => this.pause());
    $('#c').addEventListener('pointermove', (e) => { if (e.buttons && this.mode === 'garage') this.garage.drag(e.movementX * 0.8); }); document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
  }
  pickQuality() { return QUAL[this.opts.quality] || (coarse ? QUAL.medium : QUAL.high); }
  resize() {
    const w = innerWidth, h = innerHeight, max = Math.min(devicePixelRatio || 1, this.q.dpr); this.r.setPixelRatio(max * this.scale); this.r.setSize(w, h, false); this.post.set(this.q.samples, this.q.bloom); if (this.view.world) this.view.resize(); if (this.garage) this.garageShift();
  }
  applyOptions(k) {
    const o = this.opts; saveOptions(o); this.sound.volumes(); this.view.opts.camera = o.camera; this.view.opts.camBig = o.camBig; this.view.opts.tags = o.tags; $('#touch').style.setProperty('--k', o.size); $('#touch').classList.toggle('swap', o.swap); if (k === 'quality') { this.q = this.pickQuality(); this.view.q = this.q; this.scale = 1; this.resize(); }
  }
  touchMode(v) { document.body.classList.toggle('touch', v); $('#touch').hidden = !(v && this.mode === 'race' && !this.paused && !this.done); }
  save() { this.career.t = Date.now(); saveCareer(this.career); }
  // reprend une carrière venue d'un autre appareil
  adopt(c) { if (this.mode === 'race' && !this.offer?.free) { this.later = c; return; } this.career = c; localSave(c); const s = this.ui.screen; if (s === 'title') this.ui.title(); else if (s === 'hub') this.toHub(); else if (s === 'profile') this.toTitle(); }
  fullscreen() { if (NATIVE) return; const d = document; try { if (d.fullscreenElement) { d.exitFullscreen(); return; } const p = d.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); p?.then(() => screen.orientation?.lock?.('landscape').catch(() => {})).catch(() => {}); } catch { /* refusé par le navigateur */ } }
  track(id, rev) { const k = id + !!rev, d = placeById(id); if (!this.tracks[k]) { const L = Object.keys(this.tracks); if (L.length > 5) delete this.tracks[L[0]]; this.tracks[k] = (d.big ? buildBig : buildTrack)(d, { reverse: rev }); } return this.tracks[k]; }
  fade(on) { $('#fade').classList.toggle('on', on); return new Promise((r) => setTimeout(r, on ? 340 : 20)); }

  // --- états
  async demo() { // course de démonstration derrière l'écran titre
    this.mode = 'demo'; const t = TRACKS[Math.floor(Math.random() * TRACKS.length)], R = rng((Math.random() * 1e9) | 0), T = this.track(t.id), L = R.shuffle(DRIVERS).slice(0, 6).map((d, i) => { const car = CARS[R.int(1, 5)], up = { engine: 2, tires: 3, armor: 3, gun: R.int(0, 3) }; return { did: d.id, name: d.name, color: d.color, color2: d.helmet[1], pattern: d.helmet[3], num: 11 + i * 9, car, up, stats: carStats(car, up), skill: d.skill, aggr: d.aggr * 0.6, mines: 1, slot: i }; });
    this.race = new Race(T, L, { seed: R.int(1, 1e6), laps: 50, countdown: 0 }); for (let i = 0; i < 120 * 9; i++) this.race.step(H); this.race.events.length = 0; await this.view.load(this.race); this.view.watch = this.race.order[Math.min(1, this.race.order.length - 1)]; this.view.intro = 0;
  }
  async toTitle() {
    this.hud(false); this.sound.music('menu'); this.ui.title(); if (this.mode === 'demo' && this.view.world) return; this.busy = true; await this.fade(true); this.view.watch = null; await this.demo(); this.busy = false; this.fade(false);
  }
  ensureGarage() { this.garage ||= new Garage(this.r, this.post, this.q); if (this.mode !== 'garage') { this.view.dispose(); this.race = null; } this.mode = 'garage'; this.garageShift(); this.sound.music('menu'); this.hud(false); this.done = false; }
  garageShift() { const p = innerWidth < innerHeight; this.garage.shift = p ? [0, -0.27] : [-0.25, 0.02]; this.garage.zoom = p ? 1 : innerHeight < 480 ? 1.1 : 1.16; }
  async toHub() { this.offers = C.offers(this.career); if (this.career.health < 0.7) this.ui.tab = 'shop'; else if (!this.ui.tab) this.ui.tab = 'race'; await this.swap(() => { this.ensureGarage(); this.refreshGarage(); this.ui.hub(); }); }
  async swap(fn) { if (this.mode === 'garage') { fn(); return; } this.busy = true; await this.fade(true); fn(); this.busy = false; this.fade(false); }
  refreshGarage() { const c = this.career; this.garage.show(carById(c.car), { color: c.color, color2: c.color2, pattern: c.pattern, num: c.num, up: { ...c.up }, spikes: c.items.spikes, damage: clamp(1.02 - c.health * 1.05, 0, 0.9) }); }
  toProfile() { const R = Math.random; this.ui.draft = { name: this.career?.name || 'Pilote', color: '#d9280f', color2: '#f3efe6', pattern: 'bandes', num: 1 + Math.floor(R() * 98) }; this.swap(() => { this.ensureGarage(); this.previewDraft(); this.ui.profile(); }); }
  previewDraft() { const d = this.ui.draft; this.garage.show(CARS[0], { color: d.color, color2: d.color2, pattern: d.pattern, num: d.num, up: {} }); }
  createCareer(d) { this.career = C.newCareer({ ...d, name: d.name.trim() || 'Pilote' }); this.save(); this.ui.tab = 'race'; this.toHub(); }
  toFree() { this.swap(() => { this.ensureGarage(); this.previewFree(); this.ui.freeRace(); }); }
  freeUp() { return { engine: 2, tires: 2, armor: 2, gun: 2 }; }
  previewFree() { const c = this.career, f = this.ui.free; this.garage.show(carById(f.car), { color: c?.color || '#d9280f', color2: c?.color2 || '#f3efe6', pattern: c?.pattern || 'bandes', num: c?.num ?? 9, up: this.freeUp() }); }

  startCareerRace(o) { this.launch(o, C.entrants(this.career, o), { cashUnit: C.TIERS[o.tier].unit, seed: this.career.seed + this.career.round, heat: C.heatOf(this.career, o) }); }
  startFreeRace(f) {
    const R = rng((Math.random() * 1e9) | 0), ci = CARS.findIndex((c) => c.id === f.car), c = this.career, up = this.freeUp(), L = R.shuffle(DRIVERS).slice(0, 5).map((d, i) => { const car = CARS[clamp(ci + R.int(-1, 1), 0, 5)], u = { engine: R.int(1, 3), tires: R.int(1, 3), armor: R.int(1, 3), gun: R.int(0, 3) }; return { did: d.id, name: d.name, color: d.color, color2: d.helmet[1], pattern: d.helmet[3], num: 11 + DRIVERS.indexOf(d) * 5, car, up: u, stats: carStats(car, u), skill: d.skill, aggr: d.aggr, mines: R.int(0, 3), slot: i }; });
    const car = carById(f.car); L.push({ isPlayer: true, did: 'me', name: c?.name || 'Pilote', color: c?.color || '#d9280f', color2: c?.color2 || '#f3efe6', pattern: c?.pattern || 'bandes', num: c?.num ?? 9, car, up, stats: carStats(car, up), mines: 4, skill: 0.9, aggr: 0.5, slot: 5 }); this.launch({ free: true, tier: 2, track: f.track, reverse: f.reverse, laps: f.laps }, L, { cashUnit: 100, seed: R.int(1, 1e6) });
  }
  async launch(o, L, ro) {
    this.offer = o; this.busy = true; this.ui.loading(o); this.sound.music(null); this.sound.prepare(placeById(o.track).theme); if (this.input.isTouch && !document.fullscreenElement) this.fullscreen(); await new Promise((r) => setTimeout(r, 60)); this.view.dispose();
    const dk = [0.94, 1, 1.05][this.opts.diff]; if (dk !== 1) L = L.map((e) => (e.isPlayer ? e : { ...e, stats: C.paced(e.stats, dk) }));
    const T = this.track(o.track, o.reverse), race = (this.race = new Race(T, L, { ...ro, laps: o.laps, rubber: [1.5, 1, 0.5][this.opts.diff], assist: [4, 2.5, 1][this.opts.diff] })); race.playerDmg = [0.5, 0.78, 1.05][this.opts.diff] * (0.7 + 0.3 * race.heat); this.view.watch = null; await this.view.load(race, (p, t) => this.ui.progress(p, t)); this.ui.progress(1, 'Moteurs !');
    await new Promise((r) => setTimeout(r, 200)); this.ui.clear(); this.mode = 'race'; this.done = false; this.paused = false; this.acc = 0; this.slow = 1; this.input.enabled = true; this.input.clear(); this.busy = false; this.hud(true); this.drawMapBase(); this.sound.raceMusic(T.def.theme); this.feedN = 0; $('#feed').textContent = ''; this.last = performance.now();
  }
  pause() { if (this.mode !== 'race' || this.paused || this.done || this.busy) return; this.paused = true; this.input.enabled = false; this.input.clear(); this.touchMode(this.input.isTouch); this.ui.pause(); }
  resume() { this.paused = false; this.input.enabled = true; this.ui.clear(); this.last = performance.now(); this.touchMode(this.input.isTouch); }
  takeLater() { if (this.later) { this.career = this.later; this.later = null; } }
  quit() { this.takeLater(); const f = this.offer.free, p = this.race.player; this.paused = false; if (f) { this.toFree(); return; } p.dead = true; p.deadT = this.race.time; p.hp = Math.max(1, p.hp); const h = p.hp / p.hpMax; this.race.rank(); C.applyResult(this.career, this.offer, this.race); this.career.health = h; this.career.stats.wrecked--; this.save(); this.toHub(); }
  finishRace() { this.takeLater(); this.done = true; this.input.enabled = false; this.touchMode(this.input.isTouch); this.hud(false); const o = this.offer; let r; if (o.free) r = { place: this.race.player.pos, dead: this.race.player.dead, won: this.race.player.pos === 1 && !this.race.player.dead }; else { r = C.applyResult(this.career, o, this.race); this.save(); } this.ui.results(o, r, this.race); }

  key(k, e, rep) {
    if (this.busy) return; if (this.mode === 'race' && !this.paused && !this.done) { if (k === 'Escape' || k === 'KeyP') this.pause(); else if (k === 'KeyR' && !rep) { const p = this.race.player; if (!p.dead && !p.finished && this.race.countdown <= 0 && this.race.time - (p.manT ?? -9) > 3) { p.manT = this.race.time; this.race.reset(p); } } else if (k === 'KeyV') this.nextCam(); }
    else { if (this.paused && k === 'KeyP') { this.resume(); return; } this.ui.key(k, e); } if (k === 'KeyM' && !e.target?.closest?.('input,textarea')) { this.opts.mute = !this.opts.mute; this.applyOptions(); }
  }

  nextCam() { const k = this.race.track.big ? 'camBig' : 'camera'; this.opts[k] = (this.opts[k] + 1) % 3; this.applyOptions(); this.feed('Caméra : ' + ['vue du dessus', 'vue tournante', 'poursuite'][this.opts[k]]); }

  // --- tableau de bord
  hud(on) { $('#hud').hidden = !on; this.touchMode(this.input.isTouch); if (on) { this.hudCache = {}; $('#msg').className = ''; $('#count').textContent = ''; $('#h-of').textContent = '/' + this.race.cars.length; } }
  drawMapBase() { const T = this.race.track, c = $('#h-map'), W = c.width, Ht = c.height; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = 0; i < T.n; i++) { x0 = Math.min(x0, T.px[i]); x1 = Math.max(x1, T.px[i]); y0 = Math.min(y0, T.py[i]); y1 = Math.max(y1, T.py[i]); } const s = Math.min((W - 26) / (x1 - x0), (Ht - 26) / (y1 - y0)), ox = (W - s * (x1 - x0)) / 2 - x0 * s, oy = (Ht - s * (y1 - y0)) / 2 - y0 * s, b = document.createElement('canvas'); b.width = W; b.height = Ht; const g = b.getContext('2d'); g.lineJoin = 'round'; for (const [w, col] of [[15, 'rgba(23,24,26,.85)'], [8, '#f1e8d6']]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); for (let i = 0; i < T.n; i += 2) g.lineTo(T.px[i] * s + ox, T.py[i] * s + oy); g.closePath(); g.stroke(); } g.fillStyle = '#17181a'; g.fillRect(T.px[0] * s + ox - 2, T.py[0] * s + oy - 7, 4, 14); this.map = { b, s, ox, oy, g: c.getContext('2d'), W, Ht }; }
  setText(id, v) { if (this.hudCache[id] !== v) { this.hudCache[id] = v; $(id).textContent = v; } }
  setW(id, f) { const v = Math.round(clamp01(f) * 100); if (this.hudCache[id] !== v) { this.hudCache[id] = v; $(id).style.width = v + '%'; } }
  msg(t, k = '', d = 1700) { const m = $('#msg'); m.textContent = t; m.className = 'on ' + k; clearTimeout(this.mt); this.mt = setTimeout(() => m.classList.remove('on'), d); }
  feed(t) { const f = $('#feed'), d = document.createElement('div'); d.textContent = t; f.append(d); while (f.children.length > 4) f.firstChild.remove(); setTimeout(() => d.remove(), 4000); }
  updateHud() {
    const r = this.race, p = r.player, c = this.hudCache; this.setText('#h-pos', p.pos); if (c.first !== (p.pos === 1)) { c.first = p.pos === 1; $('.pos').classList.toggle('first', c.first); } this.setText('#h-lap', `Tour ${clamp(p.lap + 1, 1, r.laps)}/${r.laps}`); this.setText('#h-time', fmtTime(r.time)); if (c.cash !== p.cash) { const e = $('#h-cash'); e.textContent = money(p.cash); if (c.cash !== undefined) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } c.cash = p.cash; }
    const hp = p.hp / p.hpMax; this.setW('#b-hp', hp); this.setW('#b-ni', p.nitro / 100); this.setW('#b-am', p.ammo / 100); const lv = hp < 0.27 ? 'low' : hp < 0.55 ? 'mid' : ''; if (c.lv !== lv) { c.lv = lv; $('.bar.hp').className = 'bar hp ' + lv; } if ((this.tick = (this.tick || 0) + 1) % 5 === 0) this.setText('#h-spd', Math.round(Math.abs(p.vf) * 4.6)); if (c.mines !== p.mines) { c.mines = p.mines; $('#h-mines').innerHTML = '<i></i>'.repeat(p.mines); $('#touch .mine').style.opacity = p.mines ? 1 : 0.35; }
    if (p.wrong > 1 && !p.dead) { if (!c.wr) { c.wr = true; this.msg('Demi-tour !', 'bad', 900); setTimeout(() => (c.wr = false), 1100); } }
    if (this.tick % 2 === 0) { const m = this.map, g = m.g; g.clearRect(0, 0, m.W, m.Ht); g.drawImage(m.b, 0, 0); for (const q of [...r.cars].sort((a, b) => (a.isPlayer ? 1 : 0) - (b.isPlayer ? 1 : 0))) { const x = q.x * m.s + m.ox, y = q.y * m.s + m.oy; g.beginPath(); g.arc(x, y, q.isPlayer ? 10 : 7, 0, 7); g.fillStyle = q.dead ? '#6b6b6b' : q.color; g.fill(); g.lineWidth = q.isPlayer ? 4 : 2.5; g.strokeStyle = q.isPlayer ? '#ffc21a' : '#17181a'; g.stroke(); } }
  }
  events(ev) {
    const r = this.race, me = r.player; for (const e of ev) switch (e.type) {
      case 'beep': case 'go': { const c = $('#count'); c.textContent = e.type === 'go' ? 'Go !' : e.n; c.classList.remove('z'); void c.offsetWidth; c.classList.add('z'); break; }
      case 'wreck': if (e.car === me) { this.msg('Épave !', 'bad', 2600); this.slow = 0.3; this.input.buzz(400); } else { if (e.by === me) { this.msg('Démoli !', 'gold'); this.slow = Math.min(this.slow, 0.55); } this.feed(e.by && e.by !== me ? `${e.by.name} démolit ${e.car.name}` : `${e.car.name} est hors course`); } break;
      case 'lap': if (e.car === me) { const b = Math.abs(e.time - me.bestLap) < 1e-6; this.feed(`Tour ${e.lap} : ${fmtTime(e.time)}${b && e.lap > 1 ? ', ton meilleur' : ''}`); if (e.lap === r.laps - 1) this.msg('Dernier tour', 'gold'); } break;
      case 'finish': if (e.car === me) this.msg(e.place === 1 ? 'Victoire !' : `${e.place}e place`, e.place === 1 ? 'gold' : '', 2600); else if (!me.finished) this.feed(`${e.car.name} a fini`); break; case 'lastman': if (e.car === me) this.msg('Plus personne debout', 'gold', 2400); break;
      case 'kit': if (e.car === me) this.msg('Kit de secours', '', 1200); break; case 'hurt': if (e.car === me && e.d > 4) this.input.buzz(clamp(e.d * 5, 20, 120)); break; case 'pickup': if (e.car === me) { this.input.buzz(12); if (e.kind === 'cash') this.feed(`+${money(e.val)}`); } break; case 'empty': if (!this.hudCache.em) { this.hudCache.em = 1; this.msg('Plus de balles', '', 900); setTimeout(() => (this.hudCache.em = 0), 5000); } break;
    }
  }

  frame(now) {
    requestAnimationFrame((t) => this.frame(t)); if (this.busy) { this.last = now; return; } const raw = Math.min(0.1, Math.max(0, (now - (this.last ?? now)) / 1000)); this.last = now; if (raw > 0) this.adapt(raw);
    if (this.mode === 'garage') { this.garage.update(raw); this.garage.render(); this.sound.update(null, null, false); return; } if (!this.race || !this.view.world) return;
    const r = this.race, run = !this.paused; this.slow += (1 - this.slow) * Math.min(1, raw * 0.9); const dt = run ? raw * this.slow : 0;
    if (run) { if (r.player && !this.done) this.input.read(r.player.ctl, r, r.player, raw); this.acc += dt; let n = 0; while (this.acc >= H && n < 14) { r.step(H); this.acc -= H; n++; } if (n === 14) this.acc = 0; if (r.events.length) { this.view.events(r.events); if (this.mode === 'race') { this.sound.events(r.events, this.view, r.player); this.events(r.events); } r.events.length = 0; } this.view.update(dt, this.acc / H); }
    this.info = this.view.render(); this.sound.update(r, this.view, this.mode === 'race' && run && !this.done);
    if (this.mode === 'race') { if (!this.done) this.updateHud(); const p = r.player; if (!this.done && ((p.finished && r.time - p.finishTime > 2.6) || (p.dead && r.time - p.deadT > 2.4))) this.finishRace(); }
    else if (this.mode === 'demo') { const w = this.view.watch; if (w && w.dead && r.time - w.deadT > 3) this.view.watch = r.order[0]; if (r.over && !this.redo) { this.redo = true; this.view.watch = null; this.mode = null; this.toTitle().then(() => (this.redo = false)); } }
  }
  // ajuste la définition pour tenir la cadence
  adapt(dt) {
    this.ft += dt; this.fn++; if (this.fn < 50) return; const a = this.ft / this.fn; this.ft = this.fn = 0; if (this.opts.quality !== 'auto' || this.capped) return; const s = this.scale;
    if (a > 0.0205) {
      // si réduire l'image ne change rien (écran bridé à 30 Hz, économie d'énergie), on rend la netteté
      if (s === 1) this.a0 = a; this.scale = Math.max(0.55, s * 0.88); if (this.scale < 0.7 && this.a0 && a > this.a0 * 0.93) { this.scale = 1; this.capped = true; }
    } else if (a < 0.0128 && s < 1) this.scale = Math.min(1, s * 1.07);
    if (Math.abs(s - this.scale) > 0.01) this.resize();
  }
}

// place prise par la caméra, donnée par l'application Android
if (NATIVE) globalThis.frMarges = (...m) => { ['--sl', '--st', '--sr', '--sb'].forEach((k, i) => document.documentElement.style.setProperty(k, m[i] + 'px')); };

async function boot() {
  const wait = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]); await wait(Promise.all(['900 40px "FR Titre"', '800 40px "FR Titre"', '600 40px "FR Titre"', '600 20px "FR Texte"', '700 20px "FR Texte"'].map((f) => document.fonts.load(f))).catch(() => {}), 4000);
  let app; try { app = new App(); } catch (e) { console.error(e); $('#ui').innerHTML = '<div class="modal"><div class="plate"><h2>Affichage 3D indisponible</h2><p>Ferraille Royale a besoin de WebGL 2. Active l\'accélération matérielle dans ton navigateur, ou essaie avec Chrome, Edge ou Firefox à jour.</p></div></div>'; return; }
  globalThis.fr = app; requestAnimationFrame((t) => app.frame(t)); await app.toTitle();
  if (NATIVE) { // application Android : son dès l'ouverture, bouton Retour, mise en veille, encoche
    app.sound.unlock(); globalThis.frPause = () => app.pause();
    globalThis.frBack = () => { if (app.busy) return true; if (app.mode === 'race' && !app.paused && !app.done) { app.pause(); return true; } return app.ui.back1(); };
  }
  connectCloud(() => app.career, (c) => app.adopt(c)).then((ok) => { if (!ok) return; app.ui.cloudTxt = 'Carrière synchronisée entre tes appareils.'; if (app.ui.screen === 'title') app.ui.title(); });
  // hébergé soi-même en https : installable et jouable hors ligne
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !globalThis.claude && document.querySelector('script[src="js/main.js"]')) { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.append(l); navigator.serviceWorker.register('sw.js').catch(() => {}); }
}
boot();
