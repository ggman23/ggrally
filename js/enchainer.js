// Le cumul de circuits et les temps à battre, côté jeu : bâtir la piste géante, dire où l'on en est,
// et montrer en direct sa place parmi ceux qui sont déjà passés. S'ajoute à l'application (voir main.js).
import { monterCumul } from './cumul.js';
import { placeById } from './data/places.js';
import { compteM } from './data/monuments.js';
import { makeProfile, lapTime } from './ai.js';
import { brider } from './conduite.js';
import { everyone, lieuC, matchC, qui, robots } from './coupe.js';
import { Ghost } from './ghost.js';
import { gapTxt } from './uimodes.js';
import { clamp, esc, fmtTime, ordinal } from './util.js';

const $ = (s) => document.querySelector(s), court = (t) => (t >= 60 ? fmtTime(t) : t.toFixed(2).replace('.', ','));
export const Enchainer = {
  // un cumul se bâtit circuit par circuit, sans figer l'écran ; les autres pistes gardées en mémoire lui laissent la place
  async preparerCumul(id, rev = false) {
    const k = id + !!rev; if (this.tracks[k]) return; this.view.dispose(); this.tracks = {}; const t = await monterCumul(id, async (i, n, nom) => { this.ui.progress(0.02 + (0.2 * i) / n, `Tracé : ${nom}, ${i + 1} sur ${n}`); await new Promise((r) => setTimeout(r, 0)); }, !!rev); this.tracks[k] = t;
  },
  // tant qu'on se passe le téléphone sur le même cumul, ses décors restent en mémoire : le suivant part sans attendre
  cumulEnCours() { const c = this.pro.chrono; return !!c && !(c.tn && c.tn.v !== null) && this.view.C && this.view.piste.def.id === lieuC(c) && !!this.view.piste.reverse === !!c.reverse; },
  // la trajectoire conseillée, circuit par circuit
  guideC(on) { const r = this.race, C = r.track.cumul, v = on && makeProfile(r.track, r.simu ? brider(r.player.st) : r.player.st, 0.95); this.view.D.forEach(({ world: w }, k) => { if (!on) { if (w.roadU) w.roadU.uGuide.value = 0; return; } const P = new Float32Array(C.subs[k].n).fill(r.player.st.vmax); for (const g of C.segs) if (g.s === k) for (let q = 0; q < g.nb; q++) P[(g.a + q) % P.length] = v[g.de + q]; w.setGuide?.(P, r.player.st.vmax); }); },
  // on vient de passer d'un circuit au suivant
  changerCircuit(k) {
    if (!this.map) return; this.drawMapBase(); this.input.buzz(18); const r = this.race, p = r.player, C = r.track.cumul; if (!this.tt || p.finished || r.countdown > 0) return; const av = (k + C.N - 1) % C.N, t = r.time - (this.tt.tC || 0); this.tt.tC = r.time;
    if (k || p.lap < r.laps - 1) this.msg(C.subs[k].def.name, '', 1500); const e = this.rangC(), L = e ? [e.av, e.ar].filter(Boolean).map((q) => `<div><span>${esc(q.name)}</span><b class="${q.d < 0 ? 'good' : 'bad'}">${gapTxt(q.d)}</b></div>`).join('') : ''; if (!k) return; // au premier circuit, c'est le temps du tour qui s'affiche
    const b = $('#lapbox'); b.innerHTML = `<div class="t"><small>${esc(C.subs[av].def.name)}</small><strong>${court(t)}</strong></div><div class="n">${L}</div>`; b.className = 'on'; clearTimeout(this.lt); this.lt = setTimeout(() => (b.className = ''), 2600);
  },
  tourC() { const r = this.race, C = r.track.cumul, p = r.player, m = this.offer.kind === 'chrono' && this.pro.chrono; if (m?.mon) { const q = compteM(m.places, m.round); return `Étape ${m.round + 1}/${m.places.length}\nCircuit ${q.avant + (p.prog < 3 ? 0 : C.segs[C.segOf[p.i]].s) + 1}/${q.tous}`; } return `Tour ${clamp(p.lap + 1, 1, r.laps)}/${r.laps}\nCircuit ${(p.prog < 3 ? 0 : C.segs[C.segOf[p.i]].s) + 1}/${C.N}`; },

  // avec des portes : où l'on en est dans le tour
  tourP() { const r = this.race, P = r.portes, n = P.G.length; return `Tour ${clamp(r.player.lap + 1, 1, r.laps)}/${r.laps}\nPorte ${Math.min(n, (P.k % n) + (P.k < P.total ? 1 : n))}/${n}`; },

  // la prochaine porte, qu'on la voie ou non : une flèche au bord de la vue, la distance, et le côté de la route quand la vue tourne avec la voiture
  viserPorte() {
    const r = this.race, E = $('#h-vise'), c = this.hudCache, p = r.player, g = r.portes && !p.finished && r.marks.find((q) => q.tt && q.on), d = g ? g.s - p.prog : 0, on = !!g && d > 9; if (c.vise !== on) { c.vise = on; E.classList.toggle('on', on); } if (!on) return;
    const v = this.view.viser(g.x, g.y), W = innerWidth, H = innerHeight, vu = v.devant && Math.abs(v.x) < 0.9 && v.y < 0.66 && v.y > -0.8, X = v.x * W, Y = -v.y * H * (v.devant ? 1 : -1), a = Math.atan2(!v.devant && Y < 0 ? -Y : Y, X); let x = vu ? ((v.x + 1) / 2) * W : W / 2 + Math.cos(a) * W * 0.25, y = vu ? ((1 - v.y) / 2) * H - 20 : Math.max(H * 0.54 + Math.sin(a) * H * 0.24, this.note ? 170 : 0);
    // jamais sur la colonne des écarts : à côté
    if (!(c.viseN = ((c.viseN || 0) + 1) % 30) || !c.viseB) { const q = $('#h-gaps').getBoundingClientRect(); c.viseB = [q.right, q.bottom, E.offsetWidth / 2]; } const [gd, gb, gl] = c.viseB; if (gd && y < gb + 18 && x - gl < gd + 8) x = gd + 8 + gl;
    E.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; const k = vu ? 'vu' : ''; if (c.viseK !== k) { c.viseK = k; E.classList.toggle('vu', vu); } if (!vu) E.firstElementChild.style.transform = `rotate(${a.toFixed(3)}rad)`;
    const o = g.o / r.track.hw[g.i], cote = this.view.camMode && Math.abs(o) > 0.14 ? (o > 0 ? 'à droite, ' : 'à gauche, ') : ''; this.setText('#h-vise b', `${cote}${Math.max(10, Math.round(d / 10) * 10)} m`);
  },

  // --- ceux qui sont déjà passés, pilotes artificiels compris : où en étaient-ils au même endroit ?
  armRivaux(tt, c) {
    const r = this.race, T = r.track, n = r.laps, moi = qui(c), m = c.tn && matchC(c), k = c.round, dans = (i) => i !== moi && (!m || i === m.a || i === m.b), E = everyone(c); let R = c.results[k] || [];
    if (c.bots.length) { const f = { ...c, pars: (c.pars || []).slice(), results: c.results.slice() }; f.pars[k] = tt.par; if (r.portes) (f.nbp = (c.nbp || []).slice())[k] = r.portes.G.length; if (r.tirs) (f.nbt = (c.nbt || []).slice())[k] = r.tirs.n; f.results[k] = R.slice(); robots(f, this.mesure(c), k, m ? [m.a, m.b] : null); R = f.results[k]; } // leur temps ne dépend que du tirage : on le connaît d'avance
    // sans fantôme, on répartit le temps le long du tour comme le ferait un pilote régulier
    let jal = null, tour = 1; const part = (s) => { if (!jal) { jal = new Float32Array(T.n); tour = lapTime(r.Tp || T, r.player.st, 0.95, jal); } const l = Math.min(n - 1, Math.floor(s / T.len)), f = (s - l * T.len) / T.ds; return (l + (f >= T.n ? 1 : jal[Math.floor(f)] / tour)) / n; };
    tt.riv = E.map((e, i) => ({ e, i, t: R[i]?.time })).filter((q) => q.t && dans(q.i)).map(({ e, i, t }) => { const g = tt.lines.find((q) => q.i === i)?.ghost; return { i, name: e.name, color: c.players[i]?.tint || '#9aa0a4', time: t, at: (s) => (s >= T.len * n - 0.5 ? t : g ? g.timeAt(s) ?? t : t * part(s)) }; });
  },
  // ma place à cet instant, et mes deux voisins : { pos, n, av, ar } ; `d` négatif : je suis devant
  rangC(s = this.race.player.prog, t = null) {
    const r = this.race, p = r.player, V = this.tt?.riv; if (!V?.length || r.countdown > 0 || s < 4) return null; t ??= p.finished ? p.finishTime : r.time; let av = null, ar = null, pos = 1; for (const q of V) { const d = t - q.at(Math.min(s, r.track.len * r.laps)), e = { name: q.name, color: q.color, d }; if (d > 0) { pos++; if (!av || d < av.d) av = e; } else if (!ar || d > ar.d) ar = e; } return { pos, n: V.length + 1, av, ar };
  },
  rangDit(e) { return e.n === 2 ? (e.av ? 'En retard' : 'En avance') : `${ordinal(e.pos)} sur ${e.n}`; },
  gapsRivaux(row) { const e = this.rangC(); return e ? [`<div class="rang ${e.n === 2 ? (e.av ? 'bad' : 'good') : e.pos === 1 ? 'good' : ''}"><b>${this.rangDit(e)}</b></div>`, ...[e.av, e.ar].filter(Boolean).map((q) => row(q.color, esc(q.name), gapTxt(q.d), q.d < 0 ? 'good' : 'bad'))] : []; },

  // après l'arrivée : le temps passé sur chaque circuit, tous tours confondus, et l'écart avec le plus rapide des autres
  bilanCumul(full) {
    const r = this.race, T = r.track, C = T.cumul; if (!C || !full) return null; const G = new Ghost(full, T), V = (this.tt.riv || []).slice().sort((a, b) => a.time - b.time)[0]; if (!G.ok) return null; const fin = r.player.finishTime, moi = (s) => (s < 1 ? 0 : s >= T.len * r.laps - 0.5 ? fin : G.timeAt(s) ?? fin), lui = V && ((s) => (s < 1 ? 0 : V.at(s))), S = (f, k) => { let t = 0; for (let l = 0; l < r.laps; l++) for (const g of C.segs) if (g.s === k) t += f((l * T.n + g.de + g.nb) * T.ds) - f((l * T.n + g.de) * T.ds); return t; };
    return { qui: V?.name || '', L: C.subs.map((t, k) => { const a = S(moi, k); return { nom: t.def.name, t: a, d: lui ? a - S(lui, k) : null }; }) };
  },
};
export const nomsCumul = (id) => (placeById(id)?.cumul || []).map((q) => placeById(q).name);
