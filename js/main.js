// Chef d'orchestre : états du jeu, boucle, tableau de bord.
import { jaugesSel } from './cadransel.js';
import { pouceOk, enFile } from './pouce.js';
import * as THREE from '../vendor/three.module.js';
import { clamp, clamp01, esc, fmtTime, money, rng, camCle } from './util.js';
import { TRACKS } from './data/tracks.js';
import { MONSTRES } from './data/boss.js';
import { placeById, setCustom } from './data/places.js';
import { CARS, carById, carStats } from './data/cars.js';
import { DRIVERS } from './data/drivers.js';
import { buildTrack } from './track.js';
import { buildBig } from './bigtrack.js';
import { buildMonde } from './monde.js';
import { buildVille, chargerVille } from './ville.js';
import { villeById } from './data/ville.js';
import { EnVille } from './envilles.js';
import { buildCumul } from './cumul.js';
import { Enchainer } from './enchainer.js';
import { Voyage } from './voyage.js';
import { GrandVoyage } from './grandvoyage.js';
import { Race } from './sim.js';
import * as C from './career.js';
import { Post } from './render/post.js';
import { RaceView } from './render/raceview.js';
import { Garage } from './render/garage.js';
import { gapTxt } from './uimodes.js';
import { cadran } from './cadran.js';
import { PanneauxUI, Panneaux } from './uipanneaux.js';
import { Revoir } from './revoir.js';
import { PRIME, Suite } from './poursuite.js';
import { Essais } from './essais.js';
import { Biathlon } from './uitir.js';
import { Confort } from './confort.js';
import { Multi } from './multi.js';
import { Simu } from './simu.js';
import { Saga, sansReprise } from './saga.js';
import { deuxCat, plateauCat, grilleCat, ordreCat, placeCat, quiArrive, CATP } from './plateaux.js';
import { Progres } from './progres.js';
import { GrandeTraversee } from './grandetraversee.js';
import { GrandeRoyale } from './granderoyale.js';
import { Tablee } from './tablee.js';
import { Tournois } from './tournois.js';
import { qui, matchC } from './coupe.js';
import { Voisins } from './voisins.js';
import { Parcours } from './parcours.js';
import { Brigade } from './brigade.js';
import { Accueillir } from './accueillir.js';
import { manettes, virtuelles } from './manettes.js';
import { Temoin } from './temoin.js';
import { AIR } from './render/saison.js';
import { Cadence } from './cadence.js';
import { airDuTemps } from './saisons.js';
import { finiMulti } from './plusieurs.js';
import { Partage } from './render/vues.js';
import { engages, tricher, officiel, taper, aveugle, EFFETS } from './codes.js';
import { sabotage, neveux } from './affaires.js';
import { Parties } from './parties.js';
import { Bande, teinte } from './profil.js';
import { Chrono } from './chrono.js';
import { camsDe, camDe } from './ui.js';
import { Ghost, Recorder } from './ghost.js';
import * as M from './modes.js';
import { racerById, raceStats, kmhDe } from './data/race.js';
import { brancher } from './atelier.js';
import { TYRES } from './endurance.js';
import { makeProfile } from './ai.js';
import { brider } from './conduite.js';
import { RATEE } from './portes.js';
import { etatU } from './usure.js';
import { estSport } from './matchs.js';
import { decor, signe, vivant, tirage } from './vie.js';
import * as V from './vrais.js';
import { Input } from './input.js';
import { Sound } from './audio.js';
import { loadOptions, saveOptions, loadCareer, saveCareer, localSave, connectCloud, loadPro, savePro, vault, exportAll, readAll, NATIVE } from './save.js';

const $ = (s) => document.querySelector(s), H = 1 / 120;
const coarse = matchMedia('(pointer: coarse)').matches;
const QUAL = {
  ultra: { nom: 'ultra', shadow: 4096, bake: 2048, terrain: 1.5, particles: 2000, weather: true, samples: 4, bloom: true, dpr: 2.5 },
  high: { nom: 'high', shadow: 2048, bake: 2048, terrain: 2, particles: 1500, weather: true, samples: 4, bloom: true, dpr: 2 },
  medium: { nom: 'medium', shadow: 1536, bake: 1600, terrain: 2.5, particles: 1000, weather: true, samples: 4, bloom: true, dpr: 1.7 },
  low: { nom: 'low', shadow: 1024, bake: 1024, terrain: 3, particles: 500, weather: false, samples: 0, bloom: false, dpr: 1.1 },
};

class App {
  constructor() {
    this.opts = loadOptions(); this.career = loadCareer(); this.pro = loadPro(); this.dl = globalThis.claude?.use?.('downloads')?.catch(() => null) ?? null; this.sound = new Sound(this.opts); this.input = new Input(this.opts); this.mode = null; this.busy = false; this.paused = false; this.acc = 0; this.slow = 1; this.tracks = {}; this.ft = 0; this.fn = 0; this.hudCache = {};
    this.input.vibre = this.vibre; this.input.on.key = (k, e, rep) => this.key(k, e, rep); this.input.on.mode = (v) => this.touchMode(v); this.input.on.tic = () => this.toucherBouton(); $('#hud').addEventListener('pointerdown', (e) => { if (e.target.closest('[data-tap]')) this.toucherBouton(); }); this.input.bind($('#touch')); this.touchMode(this.input.isTouch);
    this.r = new THREE.WebGLRenderer({ canvas: $('#c'), antialias: false, powerPreference: 'high-performance', stencil: false }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFShadowMap; this.r.info.autoReset = true;
    this.post = new Post(this.r); this.scale = 1; this.cad = new Cadence(); this.q = this.pickQuality(); this.view = new RaceView(this.r, this.post, this.q); this.ui = new PanneauxUI(this); this.bindHud(); this.applyOptions(); this.resize();
    addEventListener('resize', () => this.resize()); addEventListener('orientationchange', () => setTimeout(() => this.resize(), 250));
    document.addEventListener('visibilitychange', () => { if (document.hidden) { if (this.mode === 'race' && !this.done) this.pause(); this.sound.ctx?.suspend(); } else this.sound.ctx?.resume(); });
    for (const ev of ['pointerup', 'keydown', 'touchend']) addEventListener(ev, () => this.sound.unlock(), { passive: true }); $('#h-pause').addEventListener('click', () => this.pause());
    $('#c').addEventListener('pointermove', (e) => { if (e.buttons && this.mode === 'garage') this.garage.drag(e.movementX * 0.8); }); document.addEventListener('contextmenu', (e) => { if (!e.target.closest('input,textarea')) e.preventDefault(); });
  }
  get sensVoulu() { return this.opts.pouce === 'debout' ? 'portrait' : 'landscape'; }
  // un seul doigt sur la vitre, si le réglage est mis et que l'épreuve s'y prête
  unGlisse() { document.body.classList.toggle('glisse', this.mode === 'race' && !!this.race?.rules?.game?.glisse && this.input.isTouch && this.offer?.jeu?.doigt !== 'boutons'); }
  unPouce() { this.unGlisse(); const on = this.opts.pouce !== 'non' && this.mode === 'race' && !this.multi && pouceOk(this.race), B = document.body.classList; if (B.contains('pouce') !== on) this.input.pouce.raz(); B.toggle('pouce', on); if (!on) return; this.input.pouce.inv = !!this.offer?.inverse; const s = $('#pouce span'); s.textContent = enFile(this.race) ? 'Glisse : ta file' : 'Glisse : le volant'; }
  // le profil porte aussi les circuits dessinés : ils entrent dans la liste des lieux avec lui
  get pro() { return this.prof; }
  set pro(p) { this.prof = p; this.autos(); setCustom(p.tracks); for (const k of Object.keys(this.tracks || {})) if (/^p-|^cumul:/.test(k)) delete this.tracks[k]; this.ui?.relire(); }
  // les voitures du garage entrent dans la liste des engins, avec celle de la carrière
  autos() { if (this.prof) brancher(this.prof, this.career); }
  pickQuality() { return QUAL[this.opts.quality] || (coarse ? QUAL.medium : QUAL.high); }
  resize() {
    const w = innerWidth, h = innerHeight, max = Math.min(devicePixelRatio || 1, this.q.dpr); this.r.setPixelRatio(max * this.scale); this.r.setSize(w, h, false); this.post.set(this.q.samples, this.q.bloom); if (this.view.world) this.view.resize(); if (this.mj) this.placerMulti(); if (this.garage) this.garageShift(); this.poserTouches(); this.poserPanneaux();
  }
  applyOptions(k) {
    if (k === 'rendu' || k === 'quality') this.cad.raz();
    const o = this.opts; saveOptions(o); this.sound.volumes(); for (const q of ['camera', 'camBig', 'camFoot', 'camQuil', 'camDrag', 'camSport', 'camTable', 'camArene', 'camElec', 'camSel', 'recul', 'tags', 'ghosts', 'rendu']) this.view.opts[q] = o[q]; if (this.mode === 'race') { this.camClass(); this.guide(); this.unPouce(); } AIR.porte = o.chapeaux; if (k === 'chapeaux' && this.mode === 'race') for (const c of this.race.cars) if (!c.out) this.view.refaire(c); if (k === 'pouce') this.orienter(this.sensVoulu); $('#touch').style.setProperty('--k', o.size); $('#hud').style.setProperty('--ho', o.hud); $('#touch').classList.toggle('swap', o.swap); this.confort(o, k); if (k === 'quality') { this.q = this.pickQuality(); this.view.q = this.q; this.scale = 1; this.resize(); }
  }
  touchMode(v) { document.body.classList.toggle('touch', v); if (this.view) this.view.touch = v; $('#touch').hidden = !(v && this.mode === 'race' && !this.paused && !this.done && !this.fint && !this.att && !(this.multi && this.multi.joueurs > 1)); if (this.post) this.poserTouches(); }
  save() { this.career.t = Date.now(); saveCareer(this.career); this.autos(); }
  // reprend une carrière venue d'un autre appareil
  adopt(c) { if (this.mode === 'race' && this.offer?.kind === 'career') { this.later = c; return; } this.career = c; localSave(c); this.autos(); const s = this.ui.screen; if (s === 'title') this.ui.title(); else if (s === 'hub') this.toHub(); else if (s === 'profile') this.toTitle(); }
  fullscreen() { if (NATIVE) return; const d = document; try { if (d.fullscreenElement) { d.exitFullscreen(); return; } const p = d.documentElement.requestFullscreen?.({ navigationUI: 'hide' }); p?.then(() => screen.orientation?.lock?.(this.sens || 'landscape').catch(() => {})).catch(() => {}); } catch { /* refusé par le navigateur */ } }
  track(id, rev) { if (id === 'monde') return buildMonde(); if (villeById(id)) return buildVille(id); const k = id + !!rev, d = placeById(id); if (!this.tracks[k]) { const L = Object.keys(this.tracks); if (L.length > 5) delete this.tracks[L[0]]; this.tracks[k] = d.cumul ? buildCumul(id, !!rev) : (d.big ? buildBig : buildTrack)(d, { reverse: rev }); } const T = this.tracks[k]; if (T.borner) T.borner(T.def.part); return T; }
  fade(on) { $('#fade').classList.toggle('on', on); return new Promise((r) => setTimeout(r, on ? 340 : 20)); }

  // --- états
  async demo() { // course de démonstration derrière l'écran titre
    this.mode = 'demo'; const t = TRACKS[Math.floor(Math.random() * TRACKS.length)], R = rng((Math.random() * 1e9) | 0), T = this.track(t.id), L = R.shuffle(DRIVERS).slice(0, 6).map((d, i) => { const car = CARS[R.int(1, 5)], up = { engine: 2, tires: 3, armor: 3, gun: R.int(0, 3) }; return { did: d.id, name: d.name, color: d.color, color2: d.helmet[1], pattern: d.helmet[3], num: 11 + i * 9, car, up, stats: carStats(car, up), skill: d.skill, aggr: d.aggr * 0.6, mines: 1, slot: i }; });
    this.race = new Race(T, L, { seed: R.int(1, 1e6), laps: 50, countdown: 0 }); for (let i = 0; i < 120 * 9; i++) this.race.step(H); this.race.events.length = 0; this.view.partage = null; this.orienter(this.sensVoulu); Object.assign(AIR, airDuTemps(this.opts)); await this.view.load(this.race); this.view.watch = this.race.order[Math.min(1, this.race.order.length - 1)]; this.view.intro = 0;
  }
  async toTitle() {
    this.hud(false); this.sound.music('menu'); this.ui.title(); if (this.mode === 'demo' && this.view.world) return; this.busy = true; await this.fade(true); this.view.watch = null; try { await this.demo(); } catch (e) { console.error(e); this.mode = null; } this.busy = false; this.fade(false);
  }
  ensureGarage() { this.garage ||= new Garage(this.r, this.post, this.q); this.garage.vrai = this.opts.rendu === 'vrai'; if (this.view.C ? !this.cumulEnCours() : this.mode !== 'garage') this.view.dispose(); if (this.mode !== 'garage') { if (this.view.C) this.view.dormir(); this.view.partage = null; this.orienter(this.sensVoulu); this.race = null; } this.mode = 'garage'; this.garageShift(); this.sound.music('menu'); this.hud(false); this.done = false; }
  garageShift(large = false) { const p = innerWidth < innerHeight; this.garage.shift = p ? [0, large ? -0.245 : -0.27] : [-0.25, 0.02]; this.garage.zoom = p ? (large ? 1.22 : 1) : innerHeight < 480 ? 1.1 : 1.16; }
  async toHub() { this.offers = C.offers(this.career); if (this.career.health < 0.7) this.ui.tab = 'shop'; else if (!this.ui.tab) this.ui.tab = 'race'; await this.swap(() => { this.ensureGarage(); this.refreshGarage(); this.ui.hub(); }); }
  async swap(fn) { try { if (this.mode === 'garage') { fn(); return; } this.busy = true; await this.fade(true); fn(); this.busy = false; this.fade(false); } catch (e) { this.secours(e); } }
  // un écran qui plante ne doit jamais laisser le voile gris : retour à l'accueil, avec le détail affiché
  secours(e) { console.error(e); this.ui.panne = String(e?.message || e).slice(0, 160); this.busy = this.paused = false; this.panne = 0; this.fade(false); this.toTitle(); }
  refreshGarage(doux = false) { const c = this.career; this.garage.show(carById(c.car), { color: c.color, color2: c.color2, pattern: c.pattern, num: c.num, name: c.name, look: c.look, up: { ...c.up }, spikes: c.items.spikes, damage: clamp(1.02 - c.health * 1.05, 0, 0.9) }, doux); }
  toProfile() { const R = Math.random; this.ui.draft = { name: this.career?.name || 'Pilote', color: '#d9280f', color2: '#f3efe6', pattern: 'bandes', num: 1 + Math.floor(R() * 98) }; this.swap(() => { this.ensureGarage(); this.previewDraft(); this.ui.profile(); }); }
  previewDraft() { const d = this.ui.draft; this.garage.show(CARS[0], { color: d.color, color2: d.color2, pattern: d.pattern, num: d.num, up: {} }); }
  createCareer(d) { this.career = C.newCareer({ ...d, name: d.name.trim() || 'Pilote' }); this.save(); this.ui.tab = 'race'; this.toHub(); }

  startCareerRace(o) { const c = this.career, seed = c.seed + c.round, v = C.vifDe(c, o); this.launch({ ...o, ...v, vif: !!v, nuit: v?.heure === 'nuit' }, C.entrants(c, o), { cashUnit: C.TIERS[o.tier].unit, seed, heat: C.heatOf(c, o), ...C.reglages(o), ...(v ? { wet: v.weather === 'pluie' ? 0.75 : 0, vie: vivant({ ...v, ciel: v.weather }, seed) } : {}) }); }
  async launch(o, L, ro) { try { await this.lancer(o, L, ro); } catch (e) { this.secours(e); } }
  async lancer(o, L, ro) {
    o.kind ||= 'career'; if (!o.multi) { this.orienter(this.sensVoulu); this.poserMulti(false); } this.offer = o; this.rec = null; this.tt = null; this.boucle = null; this.busy = true; if (this.view.C && !this.cumulEnCours()) this.view.dispose(); const have = o.track === 'monde' || villeById(o.track) ? (this.view.T?.def.id === o.track ? this.view.T : null) : this.tracks[o.track + !!o.reverse], air = airDuTemps(this.opts, new Date(), o.air), same = !!have && air.saison === AIR.saison && air.fete === AIR.fete && !!this.view.world && this.view.piste === have && this.mode !== 'demo' && this.view.memeRendu(have) && (have.big || (ro?.wet || 0) === (this.view.wetLoaded || 0)) && (o.nuit || false) === (this.view.nuit || false) && signe(decor(ro?.vie, have.big)) === signe(this.view.world.vif); Object.assign(AIR, air, { chapeau: o.multi ? '' : this.pro.chapeau || '' }); if (same) this.ui.clear(); else this.ui.loading(o); this.sound.music(null); this.sound.prepare(placeById(o.track).theme); if (this.input.isTouch && !document.fullscreenElement) this.fullscreen(); await new Promise((r) => setTimeout(r, same ? 5 : 60));
    const dk = [0.94, 1, 1.05][this.opts.diff]; if (dk !== 1) L = L.map((e) => (e.isPlayer ? e : { ...e, stats: C.paced(e.stats, dk) }));
    if (this.opts.nitro === 'merite' && ['career', 'gp', 'biat', 'champ', 'endu', 'filiere'].includes(o.kind)) ro = { ...ro, merite: true };
    const E = officiel(o) || o.kind === 'revue' ? [] : this.opts.codes; L = engages(L, E); [L, ro] = this.armerFin(o, L, ro); const cumul = !!placeById(o.track).cumul; if (cumul) await this.preparerCumul(o.track, o.reverse); { const v = villeById(o.track)?.id || placeById(o.track).cite; if (v) await chargerVille(v); } const T = this.track(o.track, o.reverse); this.view.surDecor = cumul ? (k) => this.changerCircuit(k) : null; if (!same) this.view.dispose(); const race = (this.race = new Race(T, L, { ...ro, laps: o.laps, rubber: (ro.rubber ?? 1) * [1.5, 1, 0.5][this.opts.diff], assist: [4, 2.5, 1][this.opts.diff] })); race.playerDmg = [0.5, 0.78, 1.05][this.opts.diff] * (0.7 + 0.3 * race.heat); tricher(race, E); this.fermerTele(); this.rv = null; if (o.kind === 'revue') this.poserRevue(o, race); else this.derRo = ro; this.filmer(o, race); this.compte = null; this.temoin = race.player && !o.multi ? new Temoin(race) : null; if (o.kind === 'saga' || o.pose) this.poserSaga(o, race); else if (o.kind === 'wifi') this.poserWifi(race); this.view.film = this.opts.vieuxFilm === false ? 0 : o.film || 0; this.view.watch = null; this.view.partage = o.multi ? new Partage(this.view, o.multi) : null; if (same) this.view.restart(race); else await this.view.load(race, (p, t) => this.ui.progress(cumul ? 0.22 + 0.78 * p : p, t), o.nuit || false, decor(ro.vie, T.big)); if (o.kind === 'tt' || o.kind === 'chrono') await this.armGhosts(o); else if (o.kind === 'virage') this.armBoucle(o); this.ui.progress(1, 'Moteurs !');
    await new Promise((r) => setTimeout(r, same ? 30 : 200)); if (o.kind === 'revue') { this.ouvrirRevue(o); return; } this.ui.clear(); this.mode = 'race'; this.vibre.raz(); this.derH = null; this.guide(); this.done = false; this.paused = false; this.acc = 0; this.slow = 1; this.input.enabled = true; this.input.clear(); this.busy = false; document.body.classList.toggle('vrai', !!this.view.world?.vrai); this.hud(true); this.drawMapBase(); this.sound.raceMusic(T.def.theme); this.feedN = 0; $('#feed').textContent = ''; this.annoncer(o, E); this.last = performance.now();
  }
  pause() { if (this.mode !== 'race' || this.paused || this.done || this.busy) return; if (this.offer.kind === 'wifi') { this.flou = true; this.ui.pause(); return; } this.paused = true; this.input.enabled = false; this.input.clear(); this.touchMode(this.input.isTouch); if (this.enMonde) this.poserMonde(); this.ui.pause(); }
  // remet la voiture sur la piste, au plus une fois toutes les trois secondes
  peutReplacer() { const r = this.race, p = r?.player; return this.mode === 'race' && !!p && !p.guide && !this.multi && !r.manuel && !r.sel && !p.dead && !p.finished && r.countdown <= 0 && !(p.trou > 0); }
  replacer() { const r = this.race, p = r?.player; if (estSport(this.offer?.jeu?.jeu)) { if (this.peutReplacer()) r.rules.game.replacer?.(); return true; } if (!this.peutReplacer() || r.time - (p.manT ?? -9) <= 3) return false; p.manT = r.time; r.reset(p); return true; }
  resume() { this.flou = false; this.cm?.lacher(); this.paused = false; this.input.enabled = true; this.ui.clear(); this.last = performance.now(); this.touchMode(this.input.isTouch); }
  takeLater() { if (this.later) { this.career = this.later; this.later = null; } }
  quit() {
    if (this.essai) { this.finEssai(); return; } this.takeLater(); const k = this.offer.kind, p = this.race.player; this.paused = false; this.hush(); if (this.offer.passe) { p.gone = true; this.finishRace(); return; } if (k === 'wifi') { this.quitterWifi(); return; } if (k === 'monde') { this.quitterMonde(); return; } if (k === 'ville') { this.quitterVille(); return; } if (k === 'saga') { this.quitterSaga(); return; } if (this.unique(this.offer.jeu)) { this.race.rules.game.abandon(); p.gone = false; this.finishRace(); return; } if (k === 'multi') { this.poserMulti(false); this.swap(() => { this.ensureGarage(); this.ui.setup('multi'); }); return; } if (k === 'mix' || k === 'jeu') { p.gone = true; this.swap(() => { this.ensureGarage(); this.ui.retour(this.offer); }); return; } if (k === 'qualif') { this.tt = null; this.toModes(this.offer.of, this.offer.of === 'champ'); return; } if (k === 'virage') { this.finVirage(); return; } if (k === 'tt' || k === 'chrono') { this.endRun(); return; } if (k === 'champ' || k === 'filiere' || k === 'gendarme' || k === 'visite') { p.gone = true; this.finishRace(); return; } if (k !== 'career') { this.toModes(k); return; }
    p.dead = true; p.deadT = this.race.time; p.hp = Math.max(1, p.hp); const h = p.hp / p.hpMax; this.race.rank(); C.applyResult(this.career, this.offer, this.race); this.career.health = h; this.career.stats.wrecked--; this.save(); this.toHub(); }
  // ce qui attend le joueur en piste, dit au départ
  annoncer(o, E) {
    if (E.length) this.feed(`Codes : ${E.map((k) => EFFETS[k].nom.toLowerCase()).join(', ')}`); if (o.kind !== 'career') return; const s = sabotage(this.career, o.tier), q = s && this.race.cars.find((c) => c.did === s.did); if (q && !o.boss && !o.duel) this.feed(s.pris ? `${q.name} a trouvé le boulon desserré` : `${q.name} fume déjà sur la grille`); const n = neveux(this.career, o); if (n) this.feed(n > 1 ? 'Les neveux de Tata Crochet sont là pour toi' : 'Le neveu de Tata Crochet est là pour toi');
  }
  // un code de triche, tapé dans l'écran prévu ou à l'aveugle dans un menu
  coder(mot) { const r = taper(mot, { c: this.career, p: this.pro, o: this.opts }); if (r.ok) { if (this.career) this.save(); this.savePro(); saveOptions(this.opts); } this.sound.ui(r.ok ? 'buy' : 'no'); return r; }
  dansLeVide(e) {
    if (e.key?.length !== 1 || e.ctrlKey || e.metaKey || e.altKey || e.target?.closest?.('input,textarea,select')) return; const t = performance.now(); if (t - (this.frT || 0) > 2500) { this.frappe = ''; this.muet0 = this.opts.mute; } this.frT = t; const [b, mot] = aveugle(this.frappe || '', e.key); this.frappe = b; if (!mot || !['title', 'hub', 'codes', 'setup', 'garage'].includes(this.ui.screen)) return;
    setTimeout(() => { if (this.opts.mute !== this.muet0) { this.opts.mute = this.muet0; this.applyOptions(); } this.ui.codeTape(this.coder(mot)); });
  }
  finishRace() { if (this.fint) this.fermerTele(); try { this.bilan(); } catch (e) { this.secours(e); } }
  bilan() {
    this.takeLater(); this.done = true; this.input.enabled = false; this.touchMode(this.input.isTouch); this.hud(false); this.hush(); const o = this.offer; let r; if (o.passe) { this.finPasse(o); return; } if (o.kind === 'wifi') { this.finWifi(); return; } if (o.multi) { this.finMulti(o); return; } if (o.kind === 'saga') { this.finSaga(o); return; } if (o.kind === 'filiere') { this.finFiliere(o); return; } if (o.kind === 'gendarme') { this.finGendarme(o); return; } if (o.kind === 'visite') { this.finVisite(o); return; } if (o.kind === 'mix') { this.endMix(o); return; } if (o.kind === 'jeu') { this.endGame(o); return; } if (o.kind === 'qualif') { this.endQualif(o); return; } if (o.kind === 'tt' || o.kind === 'chrono') { this.endRun(); return; } if (o.kind !== 'career') { this.endPure(o); return; }
    if (o.pari) { const r = this.race, t0 = performance.now(); while (!r.racers.some((q) => q.finished) && r.racers.some((q) => !q.dead) && r.time < 900 && performance.now() - t0 < 900) { r.step(H); r.events.length = 0; } } // un pari se règle à l'arrivée du premier, même si tu n'y es plus
    r = C.applyResult(this.career, o, this.race); this.save(); if (this.race.player.bestLap < Infinity) { this.inscrire('k', o.track, 'c-' + this.career.car, this.race.player.bestLap, '', !!o.reverse); this.savePro(); } this.ui.results(o, r, this.race); const p = this.race.player; this.suivre({ mode: 'career', but: this.race.derby ? 'derby' : 'course', lieu: o.track, car: 'c-' + this.career.car, pos: r.dead ? 0 : r.place, gagne: r.place === 1 && !r.dead, fini: !r.dead && p.finished, meteo: o.weather, heure: o.heure, vif: +(o.piste > 1) }); }

  key(k, e, rep) {
    if (this.busy) return; if (this.flou) { if (k === 'KeyP' || k === 'Escape' && this.ui.screen === 'pause') this.resume(); else this.ui.key(k, e); return; } if (this.multi && this.mode === 'race' && !this.paused && !this.done) { if (k === 'Escape' || k === 'KeyP') this.pause(); else if (k === 'KeyV' && this.multi.vue === 'split') this.nextCam(); else if (k === 'KeyM') { this.opts.mute = !this.opts.mute; this.applyOptions(); } return; } if (this.mode === 'race' && !this.paused && !this.done) { if (k === 'Escape' || k === 'KeyP') this.pause(); else if (k === 'KeyR' && !rep) this.replacer(); else if (k === 'KeyV') this.nextCam(); else if ((k === 'KeyE' || k === 'Enter') && !rep && this.porteL) this.entrer(); else if (k === 'KeyB') this.pitToggle(); else if (k === 'KeyT') this.pitCycle('tyre'); else if (k === 'KeyG') this.pitCycle('fuel'); else if (k === 'KeyH') this.pitCycle('fix'); else if (k === 'Backspace' && !rep && (this.tt || this.offer.kind === 'jeu') && !this.unique(this.offer.jeu)) this.redo(); }
    else { if (this.paused && k === 'KeyP') { this.resume(); return; } this.ui.key(k, e); if (this.mode !== 'race') this.dansLeVide(e); } if (k === 'KeyM' && !e.target?.closest?.('input,textarea')) { this.opts.mute = !this.opts.mute; this.applyOptions(); }
  }

  // la vue derrière est-elle au ras de la route, ici ?
  camBasse() { return !!(this.race?.track.col || this.view.world?.vrai); }
  nextCam() { const k = this.camKey(), b = this.camBasse(), L = camsDe(k, b), d = camDe(k, this.opts, b), n = L[(L.findIndex((q) => q[0] === d) + 1) % L.length]; this.opts[k] = n[0]; this.applyOptions(); if (this.offer?.vi?.m === 'ecole') this.race.rules.game.cam = true; if (this.paused) this.view.update(1 / 60, this.acc / H); if (this.multi) this.dire(-1, 'Caméra : ' + n[1].toLowerCase(), '', 1100); else this.feed('Caméra : ' + n[1].toLowerCase()); }
  // chaque genre de terrain garde sa caméra : circuits courts, grands circuits, football, quilles
  camKey() { const T = this.race?.track; return T ? camCle(T) : 'camera'; }

  // --- courses sans armes, chronos, démolition --------------------------------
  savePro() { this.pro.t = Date.now(); savePro(this.pro); this.autos(); }
  // couleurs du pilote ; une voiture du garage apporte sa propre peinture
  previewAuto(d, doux = false) { if (this.mode !== 'garage') return; const l = d.look; this.garage.show(d, { ...this.me(), color: l.c1, color2: l.c2, pattern: l.pat, num: l.num, look: l, up: {}, pure: true }, doux); }
  oublier(L) { for (const k of L) vault.del(k); }
  me(id) { const c = this.career, v = id && racerById(id), l = v?.look, h = v?.liv && !this.pro.miennes ? v.liv : null, m = { name: c?.name || 'Pilote', color: c?.color || '#d9280f', color2: c?.color2 || '#f3efe6', pattern: c?.pattern || 'bandes', num: c?.num ?? 9 }; return l ? { ...m, color: l.c1, color2: l.c2, pattern: l.pat, num: l.num, look: l } : h ? { ...m, color: h[0], color2: h[1], pattern: h[2], num: h[3] } : m; }
  toModes(m, champ = false) { this.swap(() => { this.ensureGarage(); this.ui.m = m; if (champ) this.ui.champ(); else this.ui.setup(m); }); }
  previewMonstre(id) { const M = MONSTRES[id.slice(5)]; if (this.mode === 'garage' && M) this.garage.show(M.car, { color: M.color, color2: M.color2 }); }
  previewPure(id, tint = null, chapeau = AIR.porte === 'tous' ? this.pro.chapeau : '') { if (this.mode !== 'garage') return; this.garage.show(racerById(id), { ...this.me(id), ...(tint ? { color: tint } : {}), up: {}, pure: true, chapeau }); }
  mine(id, up, big, x = {}) { const car = racerById(id); return { isPlayer: true, did: 'me', ...this.me(id), car, up: { ...up, gun: 0, armor: 0 }, stats: raceStats(car, up, big), skill: 0.92, aggr: 0.4, ...x }; }
  // les plus rapides devant, le joueur au milieu du plateau
  gridUp(L, me, at = 0.55) { const E = L.slice().sort((a, b) => (b.skill || 0) - (a.skill || 0)); E.splice(Math.round(E.length * at), 0, me); return E.map((e, i) => ({ ...e, slot: i })); }
  startPure(o) {
    o = M.propre(o);     if (o.kind === 'filiere') return this.courirFiliere(o);
    if (o.qualif && !o.grille && o.kind !== 'endu') return this.startQualif(o); const big = !!placeById(o.track).big, seed = o.seed || (o.pours && o.graine) || (Math.random() * 1e9) | 0, duo = o.kind === 'endu' && deuxCat(o), L = duo ? plateauCat(this.pro, { ...o, seed }) : M.pureField(this.pro, { ...o, seed }), up = M.tuneOf(this.pro, o.car), off = { ...o, seed: undefined, grille: o.pours ? o.grille : undefined, graine: seed, nuit: o.heure === 'nuit' }, me = this.mine(o.car, up, big); if (o.champ) M.lester(o.champ, [...L, me]); const G = o.grille ? [...L, me].sort((a, b) => o.grille.indexOf(a.did) - o.grille.indexOf(b.did)).map((e, i) => ({ ...e, slot: i })) : duo ? grilleCat(L, me, o) : this.gridUp(L, me);
    return this.launch(off, G, { mode: 'course', seed, ...M.tirOpt(o), pours: o.pours, sansBoost: o.boost === false, wet: o.kind !== 'endu' && o.weather === 'pluie' ? 0.75 : 0, endurance: o.kind === 'endu' ? { weather: o.weather, seed, tyre: o.tyre, fuel: o.fuel } : null, vie: vivant({ heure: o.heure, ciel: o.kind === 'endu' ? null : o.weather, piste: o.piste }, seed) });
  }
  startChampRace() { const c = this.pro.champ, track = c.places[c.round]; return this.startPure({ kind: 'champ', track, reverse: !!c.reverse, laps: M.raceLaps(track, c.laps), car: c.car, champ: c, boost: c.boost, qualif: !!c.qualif, seed: M.seedOf(c.seed, c.round) || 1, ...(c.vif ? tirage(M.seedOf(c.seed, c.round)) : {}) }); }
  async startTT(o) { o = M.propre(o); const big = !!placeById(o.track).big, up = o.tuned ? M.tuneOf(this.pro, o.car) : {}, c = this.pro.chrono, who = o.kind === 'chrono' && c.players.length > 1 ? c.players[qui(c)] : null; const E = this.mine(o.car, up, big, who ? { name: who.name, color: who.tint, slot: 0 } : { slot: 0 }); if (o.vrai) E.stats = V.caler(V.vraiById(o.vrai), this.track(o.track, false), E.stats); await this.launch(o, [E], { mode: 'chrono', seed: 1, rubber: 0, countdown: 3, sansBoost: o.boost === false, simu: M.enSimu(o), usure: M.enDeg(o), portes: !!o.portes, ...M.tirOpt(o), enfile: o.engins ? new M.Enfilade(o.engins.map((id) => { const q = racerById(id); return [q, raceStats(q, o.tuned ? M.tuneOf(this.pro, id) : {}, big)]; })) : null }); }
  redo() { const o = this.offer; if (o.kind === 'visite' && !this.busy) { this.paused = false; this.hush(); this.visiter(o.vi.m); return; } if (this.busy || sansReprise(o.saga?.m) || o.passe || (o.kind === 'chrono' && this.pro.chrono?.tn) || o.kind === 'wifi' || o.kind === 'filiere' || o.kind === 'gendarme') return; this.paused = false; this.hush(); if (o.multi) { this.startMulti(o.multi); return; } if (o.kind === 'saga') { this.refaireSaga(); return; } if (o.kind === 'ville') { this.startVille(o.x); return; } if (o.kind === 'monde') { if (o.royale) this.startRoyale(o.royale); else if (o.trav) this.startTraversee(o.trav); else if (o.etape) this.startEtape(); else this.startMonde(); return; } if (o.kind === 'chrono' && this.pro.chrono?.mon) { this.pro.chrono.rep = (this.pro.chrono.rep || 0) + 1; this.savePro(); } if (o.kind === 'tt' || o.kind === 'chrono') this.startTT(o); else if (o.kind === 'virage') this.startVirage(o); else if (o.kind === 'mix') this.startMix(o.mix, o.x); else if (o.kind === 'jeu') this.startGame(o.jeu); else if (o.kind === 'qualif') this.startQualif({ ...o, kind: o.of, laps: o.but }); else this.startPure({ ...o }); }
  // prépare l'enregistrement et les fantômes de l'essai
  async armGhosts(o) {
    const T = this.race.track, car = racerById(o.car), rec = M.recOf(this.pro, o), c = o.kind === 'chrono' ? this.pro.chrono : null, G = [], load = async (k) => { const s = await vault.get(k), g = s && new Ghost(s, T); return g && g.ok ? g : null; }; this.rec = new Recorder(this.race.player); const tt = (this.tt = { rec, lines: [], par: M.parDe(T, o, o.tuned ? M.tuneOf(this.pro, o.car) : undefined) });
    const lapG = rec.lap ? await load(M.ghostKey(o, 0)) : null; tt.lap = { ghost: lapG, car, color: '#ffc21a', name: T.mont || o.tir ? 'Record' : 'Record du tour', lap: true, ref: rec.lap?.t }; G.push(tt.lap);
    if (c) for (let i = 0; i < c.players.length; i++) { const e = c.results[c.round]?.[i], t = c.tn && matchC(c); if (!e?.time || (t && i !== t.a && i !== t.b)) continue; const g = await load(this.sKey(i)); if (g) { const q = { i, ghost: g, car, color: c.players[i].tint, name: i === qui(c) ? 'Mon essai' : c.players[i].name, ref: e.time }; tt.lines.push(q); } } tt.lines.sort((a, b) => a.ref - b.ref); G.push(...tt.lines.slice(0, 5)); // à seize, seuls les plus rapides roulent avec toi
    if (c?.gar) M.parsGar(c, T, o); if (c) this.armRivaux(tt, c);
    const best = T.mont || o.tir ? null : rec.race[o.laps]; if (best && !tt.lines.some((q) => Math.abs(q.ref - best.t) < 0.011)) { const g = await load(M.ghostKey(o, o.laps)); if (g) { const q = { ghost: g, car, color: '#6fe0ff', name: 'Record de la course', ref: best.t }; G.push(q); tt.lines.unshift(q); } }
    if (o.vrai && T.mont) { const v = V.vraiById(o.vrai), g = new Ghost(V.fantomeV(v, T, this.race.player.st), T); if (g.ok) { const q = { ghost: g, car, color: '#ff9a5c', name: v.qui, ref: v.t }; G.unshift(q); tt.lines.unshift(q); } }
    if (o.tir) tt.parT = M.parBiat(tt.par, o, this.race.tirs.n); if (!T.cumul && !T.mont && !o.tir) await this.armTel(o, tt, lapG); if (tt.mon && ['moniteur', 'deux'].includes(tt.fan)) { const g = new Ghost(tt.mon.f[1], T); if (g.ok) { tt.monG = { ghost: g, car, color: '#c9a2ff', name: 'Moniteur', lap: true, mon: true }; if (tt.fan === 'moniteur') G.shift(); G.unshift(tt.monG); } } if (tt.plusG) { G.shift(); G.unshift(tt.plusG); }
    this.view.setGhosts(G.slice(0, 7)); tt.view = this.view.ghosts;
  }
  // nouveau meilleur tour pendant l'essai : son fantôme prend aussitôt le relais
  lapDone(e) {
    const o = this.offer, tt = this.tt, r = this.rec; if (!tt || !r) return; if (o.vrai) this.tourVrai(e.time); const best = Math.min(tt.lap.ref ?? 1e9, tt.newLap ?? 1e9); e.ref = best < 1e9 ? best : null; if (e.time < best - 1e-6) { tt.newLap = e.time; tt.str = r.lap(e.t0, e.t0 + e.time); const g = new Ghost(tt.str, this.race.track); if (g.ok) { tt.lap.ghost = g; const v = this.view.ghosts.find((q) => q.lap && !q.mon); if (v) v.ghost = g; } }
    this.telTour({ best: e.time < best - 1e-6 });
  }
  endRun() {
    this.done = true; this.input.enabled = false; this.hud(false); const o = this.offer, race = this.race, p = race.player, c = this.pro.chrono, run = { name: p.name, time: p.finished ? p.finishTime : null, best: p.laps.length ? Math.min(...p.laps) : null, ...(race.portes ? { rat: race.portes.ratees } : {}), ...(race.tirs ? { fau: p.tir.f } : {}) }, rec = run.best && !o.engins ? M.putRecord(this.pro, o, run) : {}; if (!o.engins) { const u = M.suffK(o); this.inscrire('c', o.track, o.car, run.time, o.laps + u, !!o.reverse, run.name); if (!o.tir) this.inscrire('t', o.track, o.car, run.best, u, !!o.reverse, run.name); } this.pro.stats.races += run.time ? 1 : 0;
    if (o.vrai && run.best) this.tourVrai(run.best); if (rec.lap && this.tt.str) vault.put(M.ghostKey(o, 0), this.tt.str); const full = run.time ? this.rec.race() : null; this.passage = { str: full, time: run.time, nom: run.name, par: race.tirs ? M.parBiat(M.parDe(race.track, o), o, race.tirs.n) : M.parDe(race.track, o), i: o.kind === 'chrono' && c ? qui(c) : 0 }; if (rec.race) vault.put(M.ghostKey(o, o.laps), full);
    if (o.kind === 'chrono' && c) { const i = qui(c), old = c.results[c.round]?.[i]?.time; M.putRun(c, run); if (c.bots.length) this.noterPar(c, race, o); if (full && (!old || run.time < old)) vault.put(this.sKey(i), full); } this.savePro(); this.ui.ttResults(o, run, rec, race, this.telFin(o, rec), this.bilanCumul(full)); this.suivre({ mode: 'tt', lieu: o.track, car: o.car, fini: !!run.best, medaille: run.best ? M.medalOf(run.best, race.tirs ? M.parBiat(M.parDe(race.track, o), o, race.tirs.n) : M.parDe(race.track, o)) : -1 });
  }
  // l'arrivée du joueur connue, on déroule la fin de course des autres d'un trait
  endPure(o) {
    const r = this.race, p = r.player, st = this.pro.stats, out = {}, duo = !!p.cat;
    const t0 = performance.now(); if (!p.gone) for (let i = 0; i < 120 * 90 && !r.over && performance.now() - t0 < 900; i++) { r.step(H); this.tourner(r, H); r.events.length = 0; } if (r.tirs && !p.gone) r.tirs.finir(); r.rank(); if (p.gone) { r.order.splice(r.order.indexOf(p), 1); r.order.push(p); r.order.forEach((c, i) => (c.pos = i + 1)); }
    const pos = duo ? placeCat(r, p) : p.pos; out.prize = p.gone ? 0 : M.prize(pos, duo ? ordreCat(r, p.cat).length + 2 : r.cars.length, ((r.ligne ? r.ligne.long : r.track.len * r.laps) * (r.track.big ? 6 : 4.6)) / 3600 * 1, o.kind === 'endu'); if (o.pours) out.prize = Math.round((out.prize * PRIME) / 50) * 50; if (o.piste > 1) out.prize = Math.round((out.prize * 1.1) / 50) * 50; this.pro.cash += out.prize; st.races++; if (pos === 1) st.wins++; if (pos <= 3) st.podiums++;
    if (p.laps?.length && !r.tirs) this.inscrire('g', o.track, o.car, Math.min(...p.laps), '', !!o.reverse); const c = this.pro.champ; if (o.kind === 'champ' && c) M.champResult(c, r.order.map((q) => q.did)); this.savePro(); this.ui.pureResults(o, r, out); this.suivre({ mode: o.kind, lieu: o.track, car: o.car, pos: p.gone || !p.finished ? 0 : pos, gagne: pos === 1 && p.finished && !p.gone, fini: p.finished && !p.gone, meteo: o.weather, heure: o.heure, vif: +(o.piste > 1) });
  }
  guide() { const w = this.view.world, r = this.race; if (!w?.setGuide || !r?.player) return; if (r.track.cumul) { this.guideC(!!this.opts.guide && !r.portes); return; } if (!this.opts.guide || r.derby || r.track.arena || r.portes || r.jeu && !['temps', 'duel', 'lecon', 'soi'].includes(r.rules?.goal)) { if (w.roadU) w.roadU.uGuide.value = 0; return; } w.setGuide(makeProfile(r.track, r.simu ? brider(r.player.st) : r.player.st, 0.95), r.player.st.vmax); }

  // --- stands
  pitToggle() { const r = this.race, p = r?.player; if (!r?.endu || p.pit || p.finished) return; p.pitReq = !p.pitReq; if (p.pitReq) p.plan = { ...r.endu.suggest(p) }; this.pitUi(); this.sound.ui('click'); }
  pitCycle(k) { const r = this.race, p = r?.player; if (!r?.endu || (!p.pitReq && !p.pit)) return; const q = p.plan; if (k === 'tyre') { const L = [...Object.keys(TYRES), null]; q.tyre = L[(L.indexOf(q.tyre) + 1) % L.length]; } else if (k === 'fuel') { const need = r.endu.suggest(p).fuel, L = [0, 0.25, 0.5, 0.75, 1, need].filter((f, i, a) => f >= p.tank - 0.02 || f === 0).sort((a, b) => a - b), i = L.findIndex((f) => f > q.fuel + 0.005); q.fuel = i < 0 ? L[0] : L[i]; } else q.fix = !q.fix; this.pitUi(); this.sound.ui('move'); }
  pitUi() {
    const r = this.race, p = r.player, e = r.endu, on = !!e && (p.pitReq || (p.pit && p.pit.ph < 2)); $('#pit').hidden = !on; $('#h-stand').classList.toggle('on', !!p.pitReq); if (!on) return; const q = p.plan, laps = Math.max(q.fuel, p.tank) * e.tankLen / r.track.len;
    $('#pit').innerHTML = `<button data-tap data-p="tyre">Pneus <i style="background:${q.tyre ? TYRES[q.tyre].color : '#777'}"></i>${q.tyre ? TYRES[q.tyre].name : 'On garde'}</button><button data-tap data-p="fuel">Essence ${q.fuel <= p.tank ? 'rien' : Math.round(q.fuel * 100) + ' %'}<small>${laps.toFixed(1).replace('.', ',')} tours</small></button><button data-tap data-p="fix">Carrosserie ${q.fix && p.hp < p.hpMax ? 'réparer' : 'laisser'}</button><em>${p.pit ? 'Arrêt en cours' : 'Stand à la fin du tour'}, ${e.serviceTime(p).toFixed(1).replace('.', ',')} s immobile</em>`;
  }

  // --- fichier de sauvegarde
  async saveFile() {
    const s = await exportAll(this.career, this.pro, this.opts), d = new Date(), n = `ferraille-royale-${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}.json`, say = (t) => { const m = $('#f-msg'); if (m) m.textContent = t; };
    if (NATIVE) { globalThis.frExport = (ok) => say(ok ? 'Fichier enregistré.' : 'Enregistrement annulé.'); NATIVE.exporter(n, s); return; }
    if (globalThis.claude?.use) { const dl = await Promise.race([this.dl, new Promise((r) => setTimeout(r, 3000, null))]); if (!dl) { say('Cette vue ne permet pas d\'enregistrer un fichier. Ouvre la page dans un navigateur.'); return; } try { await dl.save({ filename: n, data: new Blob([s], { type: 'application/json' }) }); say('Fichier enregistré.'); } catch (e) { say(e?.code === 'declined' ? 'Enregistrement annulé.' : 'L\'enregistrement a échoué. Ouvre la page dans un navigateur et réessaie.'); } return; }
    try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([s], { type: 'application/json' })); a.download = n; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say(`Fichier « ${n} » enregistré dans tes téléchargements.`); } catch { say('Le navigateur a refusé l\'enregistrement.'); }
  }
  loadFile() {
    const take = (t) => { const d = t && readAll(t); if (!d) { this.sound.ui('no'); this.ui.files('Ce fichier n\'est pas une sauvegarde de Ferraille Royale.'); return; } this.ui.pending = d; this.ui.files(); };
    this.choisirFichier('.json,application/json', take);
  }
  // le contenu d'un fichier choisi par le joueur ; « ? » quand il est illisible
  choisirFichier(types, take) {
    if (NATIVE) { globalThis.frImport = (ok) => { const t = NATIVE.importe(); if (t) take(t); else if (ok) take('?'); }; NATIVE.importer(); return; }
    const i = document.createElement('input'); i.type = 'file'; i.accept = types; i.onchange = async () => { const f = i.files[0]; if (f) take(await f.text()); }; i.click();
  }
  async applyFile(d) { if (!d) return; for (const [k, v] of Object.entries(d.ghosts)) await vault.put(k, v); if (d.career) { this.career = d.career; this.save(); } this.pro = d.pro; this.savePro(); const o = this.opts, keep = { quality: o.quality, size: o.size, swap: o.swap, autoGas: o.autoGas, pouce: o.pouce }; Object.assign(o, d.options, keep); this.applyOptions(); }

  // --- tableau de bord
  bindHud() { $('#h-passer').addEventListener('click', () => this.passerGeste()); $('#h-cam').addEventListener('click', () => { if (this.mode === 'race' && !this.paused && !this.done && !this.busy) this.nextCam(); }); $('#h-porte').addEventListener('click', () => this.entrer()); $('#h-map').addEventListener('click', () => { if (this.enMonde && this.mode === 'race' && !this.paused && !this.done && !this.busy) this.pause(); }); $('#h-stand').addEventListener('click', () => this.pitToggle()); $('#h-redo').addEventListener('click', () => this.redo()); $('#pit').addEventListener('click', (e) => { const b = e.target.closest('[data-p]'); if (b) this.pitCycle(b.dataset.p); }); }
  camClass() { const m = this.view.camMode, L = document.body.classList; L.toggle('chase', m === 2 || m === 6); L.toggle('ensemble', m === 3); L.toggle('dessus', m < 2 || m === 4); L.toggle('pilote', m === 5); this.poserPanneaux(); }
  hud(on) {
    $('#hud').hidden = !on; this.touchMode(this.input.isTouch); if (!on) return; if (this.multi) { this.hudCache = {}; this.camClass(); this.poserMulti(true); return; } const r = this.race, B = document.body.classList; this.hudCache = { monde: this.enMonde }; $('#msg').className = ''; $('#count').textContent = ''; $('#lapbox').className = ''; $('#h-gaps').innerHTML = ''; $('#h-wx').textContent = ''; this.camClass();
    B.toggle('pure', r.pure || r.soft); B.toggle('enville', !!r.track.ville); if (!this.enVille) this.plaqueRue(''); $('#hud .lap').classList.toggle('c2', !!r.track.cumul || !!r.portes || !!r.tirs || this.offer?.saga?.m === 'rx'); B.toggle('usure', !!r.usure); B.toggle('tirs', !!r.tirs); $('#h-vise').className = ''; $('#l-hp').textContent = r.usure ? 'Moteur' : 'Vie'; if (r.usure) { $('#l-ty').textContent = 'Pneus'; $('.bar.ty').classList.remove('low'); } B.toggle('chrono', r.mode === 'chrono'); B.toggle('endu', !!r.endu); B.toggle('derby', r.derby); B.toggle('col', !!r.track.col); this.unPouce(); { const j = this.offer.jeu?.jeu, s = estSport(j); B.toggle('rallye', ['rallye', 'raid10'].includes(this.offer.saga?.m) || !!this.offer.spe); B.toggle('noboost', !!r.sansBoost || s); B.toggle('sport', s); B.toggle('table', ['golf', 'billard', 'flipper'].includes(j)); } B.toggle('ciel', !r.endu && !!r.vie && (r.vie.heure !== null || !!r.vie.genre)); $('#h-map').toggleAttribute('data-tap', this.enMonde); $('#h-stand').hidden = !r.endu; $('#h-redo').hidden = r.mode !== 'chrono' && this.offer.kind !== 'jeu' || this.unique(this.offer.jeu) || ['saga', 'filiere', 'gendarme'].includes(this.offer.kind); $('#l-ni').textContent = r.pure ? 'Boost' : 'Nitro'; $('#touch .turbo').textContent = r.pure ? 'Boost' : 'Nitro'; $('#touch .fire').textContent = r.manuel ? 'Vitesse' : 'Feu'; B.toggle('accel', !!r.manuel); B.toggle('record', !!r.sel); B.toggle('elec', !!r.elec); B.toggle('casse', !!r.rules?.game?.glisse); this.gasSvg ||= $('#touch .gas').innerHTML; $('#touch .gas').innerHTML = r.elec ? 'Gaz' : this.gasSvg; if (r.endu) this.pitUi(); else $('#pit').hidden = true; this.hudParty(); B.toggle('monde', this.enMonde); $('#h-porte').className = ''; this.porteL = null; if (this.enMonde) this.mondeHud();
  }
  // une course de côte : la montée seule, du départ au drapeau, plus claire vers le sommet
  // un grand col : la partie courue, et la couleur de chaque pente
  mapCol(g, T, P) { const { dep: a, fin: b } = T.mont; g.lineCap = 'round'; for (const w of [11, 6]) for (let i = a; i < b; i += 8) { const j = Math.min(b, i + 8); g.lineWidth = w; g.strokeStyle = w > 6 ? 'rgba(23,24,26,.9)' : teinte((T.el[j] - T.el[i]) / ((j - i) * T.ds)); g.beginPath(); for (let k = i; k <= j; k += 2) g.lineTo(...P(k)); g.stroke(); } const [x, y] = P(b); g.beginPath(); g.arc(x, y, 7, 0, 7); g.fillStyle = '#d9280f'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fffaf0'; g.stroke(); this.bande = new Bande(T); }
  mapCote(g, T, P) { const f = T.mont.fin; for (const [w, col] of [[11, 'rgba(23,24,26,.85)'], [5, null]]) for (let i = 0; i < f; i += 4) { g.lineWidth = w; g.strokeStyle = col || `hsl(${38 + 160 * (T.el[T.mont.idx(i)] / T.mont.den)} 70% ${64 + 14 * (T.el[T.mont.idx(i)] / T.mont.den)}%)`; g.beginPath(); for (let k = i; k <= Math.min(f, i + 5); k++) g.lineTo(...P(k)); g.stroke(); } g.fillStyle = '#ff5a3c'; const [a, b] = P(T.mont.rev ? f : 0), [x, y] = P(T.mont.rev ? 0 : f); g.fillRect(a - 2, b - 7, 4, 14); g.beginPath(); g.arc(x, y, 6, 0, 7); g.fillStyle = '#ffc21a'; g.fill(); g.lineWidth = 2.5; g.strokeStyle = '#17181a'; g.stroke(); }
  // le pont repasse au-dessus de la route qu'il franchit, le tunnel plonge dans le noir
  mapOuvrages(g, T, P) {
    const n = T.n, W = (i) => ((i % n) + n) % n, [e, l] = T.big ? [11, 5] : [15, 8], L = (a, m, w, c) => { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); for (let q = 0; q <= m; q++) g.lineTo(...P(W(a + q))); g.stroke(); }, O = T.ouv; g.save(); g.lineCap = 'butt';
    for (const t of O?.tunnels || []) { L(t.a, t.m, e - 1, '#17181a'); g.setLineDash([4, 4]); L(t.a, t.m, l * 0.6, '#8d867a'); g.setLineDash([]); }
    for (const [h, r] of T.big && T.cross ? [[T.cross[1], 26]] : (O?.ponts || []).map((q) => [q.h, q.a + 12])) { const m = Math.round(r / T.ds); L(h - m, 2 * m, e, 'rgba(23,24,26,.95)'); L(h - m, 2 * m, l, '#f1e8d6'); } g.restore();
  }
  drawMapBase() { if (this.enMonde) return; const T = this.race.track.cumul ? this.view.T : this.race.track, c = $('#h-map'), W = c.width, Ht = c.height; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (let i = T.col ? T.mont.dep : 0, ib = T.col ? T.mont.fin : T.n; i < ib; i++) { x0 = Math.min(x0, T.px[i]); x1 = Math.max(x1, T.px[i]); y0 = Math.min(y0, T.py[i]); y1 = Math.max(y1, T.py[i]); } if (T.arena) { x0 = T.cx0 - T.R; x1 = T.cx0 + T.R; y0 = T.cy0 - T.R; y1 = T.cy0 + T.R; } const s = Math.min((W - 26) / (x1 - x0), (Ht - 26) / (y1 - y0)), ox = (W - s * (x1 - x0)) / 2 - x0 * s, oy = (Ht - s * (y1 - y0)) / 2 - y0 * s, b = document.createElement('canvas'); b.width = W; b.height = Ht; const g = b.getContext('2d'); g.lineJoin = 'round';
    this.bande = null; if (T.arena) T.drawMap(g, s, ox, oy); else if (T.col) this.mapCol(g, T, (i) => [T.px[i] * s + ox, T.py[i] * s + oy]); else if (T.mont) this.mapCote(g, T, (k) => { const i = T.mont.idx(k); return [T.px[i] * s + ox, T.py[i] * s + oy]; }); else { for (const [w, col] of T.big ? [[11, 'rgba(23,24,26,.85)'], [5, '#f1e8d6']] : [[15, 'rgba(23,24,26,.85)'], [8, '#f1e8d6']]) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); for (let i = 0; i < T.n; i += 2) g.lineTo(T.px[i] * s + ox, T.py[i] * s + oy); g.closePath(); g.stroke(); } if (T.fourches) for (const [w, col] of [[9, 'rgba(23,24,26,.85)'], [4, '#ff9d3c']]) for (const F of T.fourches) { g.lineWidth = w; g.strokeStyle = col; g.beginPath(); for (const [x, y] of F.P) g.lineTo(x * s + ox, y * s + oy); g.stroke(); } this.mapOuvrages(g, T, (i) => [T.px[i] * s + ox, T.py[i] * s + oy]); { const v = this.race.vie?.voie; if (v) { g.lineWidth = 3; g.strokeStyle = '#8f9296'; g.setLineDash([5, 4]); g.beginPath(); const E = this.race.vie.train.E; g.moveTo((v.x - v.dx * E) * s + ox, (v.y - v.dy * E) * s + oy); g.lineTo((v.x + v.dx * E) * s + ox, (v.y + v.dy * E) * s + oy); g.stroke(); g.setLineDash([]); } } g.fillStyle = '#ff5a3c'; g.fillRect(T.px[0] * s + ox - 2, T.py[0] * s + oy - 7, 4, 14); } this.map = { b, s, ox, oy, g: c.getContext('2d'), W, Ht, k: T.big ? 0.8 : 1 }; }
  setText(id, v) { if (this.hudCache[id] !== v) { this.hudCache[id] = v; $(id).textContent = v; } }
  setW(id, f) { const v = Math.round(clamp01(f) * 100); if (this.hudCache[id] !== v) { this.hudCache[id] = v; $(id).style.width = v + '%'; } }
  setHtml(id, v) { if (this.hudCache[id] !== v) { this.hudCache[id] = v; $(id).innerHTML = v; } }
  msg(t, k = '', d = 1700) { const m = $('#msg'); m.textContent = t; m.className = `on ${k}${t.length > 17 ? ' long' : ''}`; clearTimeout(this.mt); this.mt = setTimeout(() => m.classList.remove('on'), d); }
  feed(t, k = '') { const f = $('#feed'), d = document.createElement('div'); d.className = k; if (t.startsWith('Caméra') && f.lastChild?.textContent.startsWith('Caméra')) f.lastChild.remove(); d.textContent = t; f.append(d); while (f.children.length > 4) f.firstChild.remove(); setTimeout(() => d.remove(), 4000); }
  // écart avec une voiture : en secondes, ou en tours si elle en a un d'avance ou de retard
  gapOf(o, ahead) { const r = this.race, p = r.player; if (r.tirs) return gapTxt(r.tirs.ecart(o, p), 1); const L = r.track.len, d = Math.abs(o.prog - p.prog); if (d >= L) { const n = Math.floor(d / L); return `${ahead ? '+' : '−'}${n} tour${n > 1 ? 's' : ''}`; } const g = ahead ? r.gap(o, p) : r.gap(p, o); return g === null ? '' : gapTxt(ahead ? g : -g, 1); }
  // écarts permanents : voisins en course, fantômes en chrono
  gaps() {
    const r = this.race, p = r.player, tt = this.tt, row = (c, n, v, k = '') => `<div class="${k}"><i style="background:${c}"></i><span>${n}</span><b>${v}</b></div>`; if (tt?.quali) { const b = p.laps.length ? Math.min(...p.laps) : null, k = b ? 1 + tt.quali.filter((e) => e.time < b).length : 0, q = tt.quali[0]; return row(q.color, 'Pole', fmtTime(q.time)) + (k ? row(p.color, `Ta place : ${k}e`.replace(' 1e', ' 1re'), fmtTime(b), k < 4 ? 'good' : '') : ''); } if (this.boucle) return this.gapsVirage(row); if (tt) {
      const out = [], tl = r.time - p.lapStart, pl = r.tirs ? p.prog : p.prog - p.lap * r.track.len, cls = (d) => (d < 0 ? 'good' : 'bad'); if (r.portes?.ratees) out.push(row('#ff5a3c', 'Portes ratées', `${r.portes.ratees}, +${r.portes.ratees * RATEE} s`, 'bad')); if (r.tirs) out.push(this.fautesT(row)); if (r.countdown <= 0) { if (tt.monG) { const z = tt.monG.ghost.timeAt(pl); if (z != null && pl > 4) out.push(row('#c9a2ff', 'Moniteur', gapTxt(tl - z), cls(tl - z))); } if (tt.plusG) { const q = tt.plusG, z = q.ghost?.timeAt(pl); if (z != null && pl > 4) out.push(row(q.color, esc(q.name), gapTxt(tl - z), cls(tl - z))); else if (q.vide) out.push(row(q.color, q.vide, '')); } const seul = tt.plusG || tt.fan === 'moniteur' && tt.monG, g = seul ? null : tt.lap.ghost, t = g?.timeAt(pl); if (r.track.cumul && tt.riv?.length) { /* seul compte le temps total */ } else if (t != null && pl > 4) out.push(row('#ffc21a', r.ligne || r.tirs ? 'Record' : 'Tour', gapTxt(tl - t), cls(tl - t))); else if (!g && !seul) out.push(row('#ffc21a', 'Or', fmtTime(M.medals(tt.parT ?? tt.par)[0])));
        if (tt.riv?.length) out.unshift(...this.gapsRivaux(row)); for (const q of tt.riv?.length ? tt.lines.filter((e) => !tt.riv.some((z) => z.i === e.i)).slice(0, 2) : tt.lines.slice(0, 4)) { const u = q.ghost.timeAt(p.prog); if (u != null && p.prog > 4) out.push(row(q.color, q.name === 'Record de la course' ? 'Course' : q.name, gapTxt(r.time - u), cls(r.time - u))); } } return out.join('');
    }
    if (r.mode === 'chrono') return ''; if (!r.pure || r.countdown > 0 || p.finished) return ''; const ft = r.tirs ? this.fautesT(row) : ''; const O = p.cat ? ordreCat(r, p.cat) : r.order, i = O.indexOf(p), a = O[i - 1], b = O[i + 1]; return ft + (a ? row(a.color, a.name, a.finished && !r.tirs ? 'arrivé' : this.gapOf(a, true)) : '') + (b ? row(b.color, b.name, this.gapOf(b, false)) : '');
  }
  // bilan bref au passage de la ligne
  lapBox(e) {
    const r = this.race, p = r.player, tt = this.tt?.quali ? null : this.tt, b = $('#lapbox'), L = [], left = r.laps - e.lap, ref = tt ? e.ref : e.prev < 1e9 ? e.prev : null, d = ref ? e.time - ref : null; this.vibre.tour(d); let head = left === 1 ? 'Dernier tour' : `Tour ${e.lap}`; if (e.last) head = r.ligne ? 'Arrivée' : `Tour ${e.lap}`;
    const line = (n, v, k = '') => L.push(`<div class="${k === 'up' || k === 'dn' ? k : ''}"><span>${n}</span><b class="${k}">${v}</b></div>`); 
    const rg = tt && this.rangC(Math.min(p.prog, r.track.len * e.lap), e.t0 + e.time); if (rg) { head += `, ${this.rangDit(rg).toLowerCase()}`; for (const q of [rg.av, rg.ar]) if (q) line(esc(q.name), gapTxt(q.d), q.d < 0 ? 'good' : 'bad'); } else if (tt) { for (const q of tt.lines.slice(0, 3)) { const u = q.ghost.timeAt(Math.min(p.prog, r.track.len * e.lap)); if (u != null) line(q.name, gapTxt(e.t0 + e.time - u), e.t0 + e.time < u ? 'good' : 'bad'); } } else { const O = p.cat ? ordreCat(r, p.cat) : r.order, i = O.indexOf(p), a = O[i - 1], z = O[i + 1]; if (a && !a.dead) line(esc(a.name), this.gapOf(a, true), 'up'); if (z && !z.dead) line(esc(z.name), this.gapOf(z, false), 'dn'); if (i === 0 && r.racers.length > 1) L.push(`<div class="lead">En tête${p.cat ? ` en ${CATP[p.cat].court}` : ''}</div>`); }
    b.innerHTML = `<div class="t"><small>${head}</small><strong class="${d !== null && d < 0 ? 'best' : ''}">${fmtTime(e.time)}</strong>${d !== null ? `<b class="${d < 0 ? 'good' : 'bad'}">${gapTxt(d)}</b>` : ''}</div><div class="n">${L.join('')}</div>`; b.className = 'on'; clearTimeout(this.lt); this.lt = setTimeout(() => (b.className = ''), 3400);
  }
  updateHud() {
    const r = this.race, p = r.player, c = this.hudCache; this.tick = (this.tick || 0) + 1; const pos = p.cat ? placeCat(r, p) : p.pos; this.setText('#h-pos', pos); if (c.first !== (pos === 1)) { c.first = pos === 1; $('.pos').classList.toggle('first', c.first); }
    const lt = this.boucle ? this.boucle.q.nom : r.tirs ? this.tourT() : r.track.cumul ? this.tourC() : r.portes ? this.tourP() : r.ligne ? r.ligne.texte(p).d : this.lapText(); if (lt) this.setText('#h-lap', lt); else if (r.derby) this.setText('#h-lap', `${r.racers.filter((q) => !q.dead).length} en vie`); else this.setText('#h-lap', `Tour ${clamp(p.lap + 1, 1, r.laps)}/${r.laps}`); if (c.monde) this.mondeTick(); else this.setText('#h-time', fmtTime(r.time)); if (r.mode === 'chrono') this.setText('#h-cur', r.countdown > 0 ? '0:00.00' : fmtTime(p.finished ? p.lastLap : r.time - p.lapStart)); if (c.cash !== p.cash) { const e = $('#h-cash'); e.textContent = money(p.cash); if (c.cash !== undefined) { e.classList.remove('pop'); void e.offsetWidth; e.classList.add('pop'); } c.cash = p.cash; }
    const U = r.usure && etatU(p), hp = U ? U.mo : p.hp / p.hpMax; if (U) { this.setW('#b-ty', U.pn); this.setText('#h-ty', `${Math.round(U.pn * 100)}\u00a0%`); if (c.pn !== U.pn < 0.45) { c.pn = U.pn < 0.45; $('.bar.ty').classList.toggle('low', c.pn); } } this.setW('#b-hp', hp); this.setText('#h-hp', `${p.hp > 0 ? Math.max(1, Math.round(hp * 100)) : 0}\u00a0%`); this.setW('#b-ni', p.nitro / 100); this.setW('#b-am', p.ammo / 100); const lv = hp < 0.27 ? 'low' : hp < 0.55 ? 'mid' : ''; if (c.lv !== lv) { c.lv = lv; $('.bar.hp').className = 'bar hp ' + lv; } if (this.tick % 5 === 0) this.setText('#h-spd', Math.round(Math.abs(p.vf) * kmhDe(p.car, r.track.big))); if (c.mines !== p.mines) { c.mines = p.mines; $('#h-mines').innerHTML = (this.armName !== 'Mine' ? `<em>${this.armName}</em>` : '') + '<i></i>'.repeat(p.mines); $('#touch .mine').style.opacity = p.mines ? 1 : 0.35; }
    if (r.rules && this.tick % 6 === 0) this.setHtml('#h-rules', this.chips()); if (this.offer.vi) this.guider(); if (this.tick % 3 === 0) { this.copStep(); this.degHud(); if (this.offer.kind === 'saga') this.sagaHud(); else if (this.offer.spe) this.posteR(); } if (this.tt?.tel) { this.telHud(); this.coachTick(); }
    if (p.wrong > 1 && !p.dead && !r.derby && (!r.jeu || r.aide) && !r.track.arena) { if (!c.wr) { c.wr = true; this.msg('Demi-tour !', 'bad', 900); setTimeout(() => (c.wr = false), 1100); } }
    if (this.bande && this.tick % 4 === 0) this.bande.dessiner($('#h-prof').getContext('2d'), r);
    if (this.tick % 10 === 0 && (r.pure || this.tt)) this.setHtml('#h-gaps', this.gaps());
    if (r.manuel) this.cadranHud(r.rules.game); if (r.sel) jaugesSel($('#h-cad'), r.rules.game.jauges(), devicePixelRatio);
    if (r.endu && this.tick % 12 === 0) this.enduHud(p); if (r.vie && !c.monde && this.tick % 12 === 0) this.vieHud(r.vie); if (r.derby && this.tick % 20 === 0) { const t = r.heatAt - r.time; this.setText('#h-wx', t < 30 && t > 0 ? `Surchauffe dans ${Math.ceil(t)} s` : t <= 0 ? 'Surchauffe générale' : ''); }
    if (c.monde) { if (this.tick % 2 === 0) this.mondeMap(); } else if (this.tick % 2 === 0) { const m = this.map, g = m.g; g.clearRect(0, 0, m.W, m.Ht); g.drawImage(m.b, 0, 0); if (m.p) g.drawImage(m.p, 0, 0); const dot = (x, y, r0, f, st, w) => { g.beginPath(); g.arc(x * m.s + m.ox, y * m.s + m.oy, r0 * m.k, 0, 7); g.fillStyle = f; g.fill(); g.lineWidth = w; g.strokeStyle = st; g.stroke(); }; if (this.tt && this.opts.ghosts) for (const q of this.view.ghosts) if (q.ghost && q.g.visible) dot(q.ghost.o.x, q.ghost.o.y, 6, q.color, '#17181a', 2); for (const q of r.marks) if ((q.tt || q.kind === 'tir') && q.on) dot(q.x, q.y, q.tt ? 6 : 8, q.tt ? '#ffc21a' : '#f4f1e8', '#17181a', q.tt ? 2.5 : 4); for (const q of r.marks) if (q.kind === 'planque' && q.on) dot(q.x, q.y, 9, '#6ecb4f', '#f1e8d6', 3); for (const q of r.pickups) if (q.on && (q.kind === 'sac' || q.kind === 'jeton')) dot(q.x, q.y, q.kind === 'sac' ? 8 : 4, '#ffc21a', '#17181a', 2); if (r.vie) this.vieMap(r.vie, dot); if (r.rules?.game?.arcade) for (const q of r.rules.game.carte()) dot(...q); for (const q of r.things) if (q.ball) dot(q.x, q.y, 9, '#fbf6ea', '#17181a', 3); const cl = (this.tick >> 3) % 2; for (const q of r.cars) if (!q.isPlayer && !q.out && !(r.derby && q.dead)) { if (q.npc === 'trafic') dot(q.x, q.y, 4, '#8f9296', '#17181a', 1.5); else if (q.npc === 'police') dot(q.x, q.y, 8, q.dead ? '#6b6b6b' : (cl + q.id) % 2 ? '#ff3b30' : '#3d7bff', '#17181a', 2.5); else dot(q.x, q.y, 7, q.dead ? '#6b6b6b' : q.color, '#17181a', 2.5); } if (r.heli) dot(r.heli.x, r.heli.y, 9, '#e9ecff', '#3d7bff', 4); if (r.doubles) for (const q of r.doubles) if (q.on && !(q.neuf > 0 && cl)) dot(q.x, q.y, 7, q.teinte, q.sens < 0 ? '#ff3b20' : '#17181a', q.sens < 0 ? 4 : 2.5); if (r.hunter) dot(r.hunter.x, r.hunter.y, 8, '#c77dff', '#17181a', 3); dot(p.x, p.y, 10, p.color, '#ffc21a', 4); }
  }
  // compte-tours et feux de l'accélération
  cadranHud(G) { const c = this.hudCache, q = G.cadran(), b = G.lui; cadran($('#h-cad'), q, { dpr: devicePixelRatio, lui: b && { p: b.m.s / G.dist, c: b.c.color } }); const f = G.st === 'faux' ? 'faux' : G.st === 'feux' ? `f${G.feu}` : G.st === 'course' && G.t < 1.2 ? 'vert' : G.st === 'place' ? 'f0' : ''; if (c.feux !== f) { c.feux = f; $('#h-feux').className = f; } }
  enduHud(p) {
    const r = this.race, e = r.endu, c = this.hudCache, t = TYRES[p.tyre], w = clamp01(1 - p.wear); this.setHtml('#l-ty', `<i style="background:${t.color}"></i>${t.name}`); this.setW('#b-ty', w); this.setText('#h-ty', Math.round(w * 100) + '\u00a0%'); this.setW('#b-fu', p.tank); this.setText('#h-fu', `${e.lapsOfFuel(p).toFixed(1).replace('.', ',')} t`); $('.bar.ty').classList.toggle('low', w < 0.2); $('.bar.fu').classList.toggle('low', e.lapsOfFuel(p) < 1.3 && e.need(p) > p.tank);
    const f = e.forecast(), m = (s) => (s > 90 ? `${Math.round(s / 60)} min` : `${Math.max(5, Math.round(s / 5) * 5)} s`), wet = r.wet > 0.6 ? 'Piste détrempée' : r.wet > 0.15 ? 'Piste humide' : 'Piste sèche', hr = this.heureTxt(r.vie); this.setText('#h-wx', `${p.cat ? `${CATP[p.cat].court}. ` : ''}${hr}${hr ? wet.toLowerCase() : wet}${f && f[0] < e.span * 0.3 ? `, ${f[1] === 'pluie' ? 'pluie' : 'fin de la pluie'} dans ${m(f[0])}` : ''}`);
    const a = e.advice(p); if (a && a !== c.adv && r.time - (c.advT ?? -99) > 12) { c.adv = a; c.advT = r.time; this.msg(a, 'gold', 3000); } if (!a) c.adv = null; if (p.pitReq || p.pit) this.pitUi();
    if (p.cat && !p.finished && r.countdown <= 0) { const q = quiArrive(r, p); if (q && r.time - (q.vu ?? -99) > 25) { q.vu = r.time; this.msg(`${CATP[q.cat].un} arrive`, 'gold', 1400); this.input.buzz(30); } }
  }
  events(ev) {
    const r = this.race, me = r.player; for (const e of ev) { this.partyEvent(e); if (e.type === 'tir') { this.evenementTir(e); continue; } if (r.fin) this.finEvent(e); switch (e.type) {
      case 'beep': case 'go': { const c = $('#count'); c.textContent = e.type === 'go' ? 'Go !' : e.n; c.classList.toggle('go', e.type === 'go'); c.classList.remove('z'); void c.offsetWidth; c.classList.add('z'); break; }
      case 'wreck': if (e.car === me) { this.msg(me.elim === 'bombe' || me.elim === 'lent' ? 'Boum !' : 'Épave !', 'bad', 2600); this.slow = 0.3; this.input.buzz(400); } else { if (e.by === me) { this.msg('Démoli !', 'gold'); this.slow = Math.min(this.slow, 0.55); } this.feed(e.by && e.by !== me ? `${e.by.name} démolit ${e.car.name}` : `${e.car.name} est hors course`); } break;
      case 'lap': if (e.car === me) { e.t0 = me.lapStart - e.time; if (this.tt) this.lapDone(e); if (!e.last || this.tt) this.lapBox(e); } break;
      case 'finish': if (e.car === me) { if (r.mode === 'chrono' || r.tirs) this.msg(fmtTime(me.finishTime), 'gold', 2600); else if (r.jeu) { /* le bilan vient des règles */ } else this.msg(e.place === 1 ? 'Victoire !' : `${e.place}e place`, e.place === 1 ? 'gold' : '', 2600); } else if (!me.finished) this.feed(`${e.car.name} a fini`); break; case 'lastman': if (e.car === me) this.msg('Plus personne debout', 'gold', 2400); break;
      case 'overheat': this.msg('Surchauffe générale', 'bad', 2400); break;
      case 'pitin': if (e.car === me) { this.pitUi(); this.feed('Entrée aux stands'); } else if (r.cars.length < 9 || e.car.pos < 4) this.feed(`${e.car.name} s'arrête`); break; case 'pitgo': if (e.car === me) { this.pitUi(); this.msg('Go !', 'gold', 900); this.input.buzz(60); } break; case 'pitout': if (e.car === me) this.pitUi(); break; case 'dry': if (e.car === me) this.msg('Panne sèche', 'bad', 2600); break;
      case 'pte': if (e.car !== me) break; if (e.ok) this.input.buzz(10); else { this.msg(`Porte ratée : +${RATEE} s`, 'bad', 1300); this.input.buzz(70); } break; case 'usure': if (e.car === me && Math.round(e.d * 100) > 1) this.feed(`${e.why === 'chute' ? 'Chute' : e.k === 'mo' ? 'Choc' : 'Sortie de piste'} : ${e.k === 'mo' ? 'moteur' : 'pneus'} −${Math.round(e.d * 100)}\u00a0%`, 'bad'); break;
      case 'egare': if (e.car === me) { this.msg('Mauvaise route !', 'bad', 1300); this.input.buzz(80); } break;
      case 'kit': if (e.car === me) this.msg('Kit de secours', '', 1200); break; case 'hurt': if (e.car === me && e.d > 4) this.input.buzz(clamp(e.d * 5, 20, 120)); break; case 'pickup': if (e.car === me) { this.input.buzz(12); if (e.kind === 'cash') this.feed(`+${money(e.val)}`); } break; case 'empty': if (!this.hudCache.em) { this.hudCache.em = 1; this.msg('Plus de balles', '', 900); setTimeout(() => (this.hudCache.em = 0), 5000); } break;
    } }
  }

  frame(now) { requestAnimationFrame((t) => this.frame(t)); if (this.cad.sauter(now, this.mode === 'race' && !this.busy && !!this.view.world?.vrai)) return; try { this.image(now); this.panne = 0; } catch (e) { this.panne = (this.panne || 0) + 1; if (this.panne === 1) console.error(e); if (this.panne > 5 && this.mode === 'race' && !this.busy) this.secours(e); } }
  image(now) { const t0 = performance.now(); try { this.dessiner(now); } finally { this.calcul = performance.now() - t0; } }
  dessiner(now) {
    if (this.busy || this.mode === 'manette') { this.last = now; return; } const raw = Math.min(0.1, Math.max(0, (now - (this.last ?? now)) / 1000)); this.last = now; if (raw > 0) { this.adapt(raw); this.compter(raw); } if (manettes().length) this.naviguer(raw); if (virtuelles.length) this.informer(raw);
    if (this.mode === 'garage') { this.garage.update(raw); this.garage.render(); this.sound.update(null, null, false); return; } if (!this.race || !this.view.world) return; if (this.mode === 'revue') { this.imageRevue(raw); return; }
    const r = this.race, run = !this.paused; if (this.convoi && this.mode === 'race') this.battreConvoi(raw); this.slow += (1 - this.slow) * Math.min(1, raw * 0.9); const dt = run ? raw * this.slow * (r.pours && !this.done ? this.attendre(r) : 1) : 0;
    if (run) { if (this.multi) { if (!this.done) this.lireMulti(raw); } else if (r.player && !this.done && !r.player.auto && !this.lireTir(raw)) { this.input.read(r.player.ctl, r, r.player, raw); if (this.offer?.inverse && !document.body.classList.contains('pouce')) r.player.ctl.steer *= -1; } this.acc += dt; let n = 0; while (this.acc >= H && n < 14) { r.step(H); if (this.temoin) this.temoin.step(H); if (this.films) this.tourner(r, H); if (this.compte) this.fourchePas(H); if (this.rec && r.countdown <= 0) this.rec.step(r.time, H); if (this.tt) this.telStep(H); this.acc -= H; n++; } if (n === 14) this.acc = 0; if (r.events.length) { this.temoin?.lire(r.events); this.view.events(r.events); if (this.mode === 'race') { this.sound.events(r.events, this.view, r.player); if (!this.multi) this.events(r.events); else if (!this.done) this.evenementsMulti(r.events); } r.events.length = 0; } this.view.update(dt, this.acc / H); if (this.mode === 'race') this.sentirCourse(raw); }
    this.tirImage(run ? raw : 0); this.info = this.view.render(); this.sound.update(r, this.view, this.mode === 'race' && run && !this.done);
    if (this.mode === 'race' && this.multi) { if (!this.done) { this.tableauMulti(); if (finiMulti(this.multi, r)) this.finishRace(); } }
    else if (this.mode === 'race') { if (!this.done) { if (!this.fint && !this.att) { this.updateHud(); if (r.portes) this.viserPorte(); } if (this.finie(r, run ? raw : 0)) this.finishRace(); } }
    else if (this.mode === 'demo') { const w = this.view.watch; if (w && w.dead && r.time - w.deadT > 3) this.view.watch = r.order[0]; if (r.over && !this.again) { this.again = true; this.view.watch = null; this.mode = null; this.toTitle().then(() => (this.again = false)); } }
  }
  // ajuste la définition pour tenir la cadence
  adapt(dt) {
    this.ft += dt; this.fn++; if (this.fn < 50) return; const a = this.ft / this.fn; this.ft = this.fn = 0; const w = this.view.world, vrai = !!w?.vrai && this.mode === 'race', bas = this.opts.quality === 'auto' ? 0.55 : 0.7; if (this.opts.quality !== 'auto' && !vrai || this.capped) return; const s = this.scale; if (vrai && this.cad.juger(a)) return; const reg = vrai && this.cad.regulier; // au pas régulier, 60 par seconde est le plafond : on juge autour de lui
    // changer de définition coûte une image longue : on ne remonte qu'après un moment d'aisance, plus tard encore si la fois d'avant n'a pas tenu
    if (a > (reg ? 0.0185 : 0.0205)) {
      this.aise = 0; if (this.haussee) { this.haussee = false; this.prud = Math.min(40, this.prud * 3); }
      // si réduire l'image ne change rien (écran bridé à 30 Hz, économie d'énergie), on rend la netteté
      if (s === 1) this.a0 = a; this.scale = Math.max(bas, s * 0.88); if (this.scale <= 0.7 && this.a0 && a > this.a0 * 0.93) { this.scale = 1; this.capped = true; }
    } else if (a < (reg ? 0.0172 : 0.0128) && s < 1) { if (++this.aise > (this.prud ||= 3)) { this.aise = 0; this.haussee = true; this.scale = s > 0.86 ? 1 : s / 0.88; } } else this.aise = 0; if (vrai) w.alleger(this.scale < 0.78);
    if (Math.abs(s - this.scale) > 0.01) this.resize();
  }
}

// place prise par la caméra, donnée par l'application Android
if (NATIVE) globalThis.frMarges = (...m) => { ['--sl', '--st', '--sr', '--sb'].forEach((k, i) => document.documentElement.style.setProperty(k, m[i] + 'px')); };

Object.assign(App.prototype, Parties, Chrono, Simu, Saga, Progres, GrandeTraversee, GrandeRoyale, Tablee, Tournois, Enchainer, Voisins, Parcours, Brigade, Essais, Biathlon, Revoir, Suite, Panneaux); Object.defineProperties(App.prototype, Object.getOwnPropertyDescriptors(EnVille)); Object.defineProperties(App.prototype, Object.getOwnPropertyDescriptors(Accueillir)); Object.defineProperties(App.prototype, Object.getOwnPropertyDescriptors(Voyage)); Object.defineProperties(App.prototype, Object.getOwnPropertyDescriptors(Multi)); Object.defineProperties(App.prototype, Object.getOwnPropertyDescriptors(Confort)); Object.defineProperties(App.prototype, Object.getOwnPropertyDescriptors(GrandVoyage));

async function boot() {
  const wait = (p, ms) => Promise.race([p, new Promise((r) => setTimeout(r, ms))]); await wait(Promise.all(['900 40px "FR Titre"', '800 40px "FR Titre"', '600 40px "FR Titre"', '600 20px "FR Texte"', '700 20px "FR Texte"'].map((f) => document.fonts.load(f))).catch(() => {}), 4000);
  let app; try { app = new App(); } catch (e) { console.error(e); $('#ui').innerHTML = '<div class="modal"><div class="plate"><h2>Affichage 3D indisponible</h2><p>Ferraille Royale a besoin de WebGL 2. Active l\'accélération matérielle dans ton navigateur, ou essaie avec Chrome, Edge ou Firefox à jour.</p></div></div>'; return; }
  globalThis.fr = app; requestAnimationFrame((t) => app.frame(t)); await app.toTitle(); app.voisin();
  // page affichée sur un écran relié au téléphone : elle rejoint toute seule la partie qui l'attend
  { const q = new URLSearchParams(location.search); if (NATIVE?.salonRejoindre && q.has('ecran')) app.joindreSalon({ hote: 'local', port: +q.get('p'), code: q.get('c'), type: 'tele', role: 'ecran' }); }
  if (NATIVE) { // application Android : son dès l'ouverture, bouton Retour, mise en veille, encoche
    app.sound.unlock(); globalThis.frPause = () => app.pause();
    globalThis.frBack = () => { if (app.busy) return true; if (app.mode === 'race' && !app.paused && !app.done) { app.pause(); return true; } return app.ui.back1(); };
  }
  connectCloud(() => app.career, (c) => app.adopt(c), () => app.pro, (p) => { app.pro = p; if (app.ui.screen === 'title') app.ui.title(); }).then((ok) => { if (!ok) return; app.ui.cloudTxt = 'Partie synchronisée entre tes appareils.'; if (app.ui.screen === 'title') app.ui.title(); });
  // hébergé soi-même en https : installable et jouable hors ligne
  if ('serviceWorker' in navigator && location.protocol === 'https:' && !globalThis.claude && document.querySelector('script[src="js/main.js"]')) { const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.append(l); navigator.serviceWorker.register('sw.js').catch(() => {}); }
}
boot();
