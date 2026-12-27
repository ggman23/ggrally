// Écrans : titre, fiche pilote, garage, chargement, résultats, options.
import { esc, money, ordinal, fmtTime, clamp } from './util.js';
import * as C from './career.js';
import { CARS, UPGRADES, ITEMS, ARMOIRE, carById, carStats, upgradePrice, itemPrice } from './data/cars.js';
import { ARMS, ARM_IDS } from './arms.js';
import { DRIVERS, BOSS, PLAYER_COLORS, HELMET_PATTERNS } from './data/drivers.js';
import { TRACKS } from './data/tracks.js';
import { placeById } from './data/places.js';
import { decode, wander } from './bigtrack.js';
import { montee } from './cote.js';
import { edge, apercu } from './track.js';
import { crossings } from './trace.js';
import { exportCode, importCode, NATIVE } from './save.js';
import { dire } from './vie.js';
import { VISIONS } from './vision.js';
import { NIVEAUX, DITS } from './vibre.js';

const $ = (s, r = document) => r.querySelector(s);
const PNAME = { bandes: 'Bandes', fleche: 'Flèches', eclair: 'Éclair', damier: 'Damier', cible: 'Cible', croix: 'Croix', rivets: 'Pare-chocs' };

// casque de profil, dessiné selon les couleurs du pilote
let hid = 0;
export function helmet([a, b, v, p]) {
  const id = 'h' + hid++, m = { bandes: `<path d="M4 22h56v5H4zM4 30h56v3H4z" fill="${b}"/>`, fleche: `<path d="M2 10 26 26 2 44v-9l12-9L2 19z" fill="${b}"/>`, eclair: `<path d="M2 34 24 18l-2 9 18-7-20 18 3-9z" fill="${b}"/>`, damier: `<path d="M6 8h8v8H6zM22 8h8v8h-8zM14 16h8v8h-8zM30 16h8v8h-8zM6 24h8v8H6zM22 24h8v8h-8zM14 32h8v8h-8zM6 40h8v8H6z" fill="${b}"/>`, cible: `<circle cx="22" cy="28" r="14" fill="${b}"/><circle cx="22" cy="28" r="9" fill="${a}"/><circle cx="22" cy="28" r="4" fill="${b}"/>`, croix: `<path d="M16 4h9v52h-9zM2 24h40v9H2z" fill="${b}"/>`, rivets: `<path d="M2 42h60v12H2zM2 4h14v44H2z" fill="${b}"/>`, flammes: `<path d="M62 4 30 16l10 4-26 10 22 3-16 12 42-4z" fill="${b}"/>`, camo: `<path d="M6 12h14l6 8-10 8-12-4zM30 6h16l-4 10-12-2zM12 36h18l4 8-14 6zM44 38h14v10H42z" fill="${b}"/>`, degrade: `<path d="M2 4h22v52H2z" fill="${b}"/><path d="M24 4h9v52h-9zM37 4h4v52h-4z" fill="${b}" opacity=".7"/>`, tigre: `<path d="M8 6 18 30 13 6zM22 4l8 22-3-22zM36 4l5 14v-14zM6 52l12-18-6 18zM22 54l9-18-4 18z" fill="${b}"/>`, moitie: `<path d="M2 34h60v24H2z" fill="${b}"/>` }[p] || '';
  return `<svg class="helm" viewBox="0 0 64 60" aria-hidden="true"><defs><clipPath id="${id}"><path d="M6 34C4 14 18 4 34 4s27 11 27 27v7H42l-3 10 3 7H18C9 53 7 44 6 34z"/></clipPath></defs><g clip-path="url(#${id})"><rect width="64" height="60" fill="${a}"/>${m}<path d="M34 20h30v16H40c-6 0-9-5-9-9 0-4 1-7 3-7z" fill="#17181a"/><path d="M36 22h28v11H41c-5 0-7-3-7-6 0-3 0-5 2-5z" fill="${v}"/><path d="M39 24h20l-2 3H38z" fill="#fff" opacity=".55"/><path d="M12 14c6-7 14-8 22-8" stroke="#fff" stroke-width="3" opacity=".35" fill="none"/></g><path d="M6 34C4 14 18 4 34 4s27 11 27 27v7H42l-3 10 3 7H18C9 53 7 44 6 34z" fill="none" stroke="#17181a" stroke-width="3"/></svg>`;
}
const helmOf = (id, c) => helmet(id === 'me' ? [c.color, c.color2, '#5fc3e8', c.pattern] : id === 'boss' ? BOSS.helmet : DRIVERS.find((d) => d.id === id).helmet);
// dessus de la vignette : un pont repasse par-dessus, un tunnel plonge dans le noir
function ouvragesSvg(d, o) {
  if (d.lacets) { const [x, y] = o[o.length - 1]; return `<g class="but"><path d="M${x.toFixed(1)} ${y.toFixed(1)}v-22l16 7-16 7"/></g>`; } let q = null; if (d.big) { const n = o.length; q = { ponts: crossings(o).map(([, j]) => Array.from({ length: 13 }, (_, k) => o[(j - 6 + k + n) % n])), tunnels: (d.tunnels || []).map(([a, b]) => o.slice(Math.round(a * n), Math.round(b * n) + 1)) }; } else q = apercu(d); if (!q) return '';
  const D = (L) => 'M' + L.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L'); return q.tunnels.filter((L) => L.length > 1).map((L) => `<g class="tun"><path d="${D(L)}"/><path d="${D(L)}"/></g>`).join('') + q.ponts.map((L) => `<g><path d="${D(L)}"/><path d="${D(L)}"/></g>`).join('');
}
const maps = {};
export const oubliCarte = (id) => { delete maps[id]; };
const spline = (P) => { const n = P.length, o = []; for (let i = 0; i < n; i++) for (let j = 0; j < 8; j++) { const t = j / 8, a = P[(i - 1 + n) % n], b = P[i], c = P[(i + 1) % n], d = P[(i + 2) % n], f = (k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3); o.push([f(0), f(1)]); } return o; };
// contour d'un tracé, ramené à une taille constante pour les grands circuits
export function outline(id) { const d = placeById(id); if (d.arena) return edge(d.arena); if (d.lacets) { const P = montee(d.lacets), k = 170 / Math.max(...P.map((p) => Math.abs(p[1] - P[0][1]))); return P.filter((_, i) => i % 2 === 0).map((p) => [p[0] * k, p[1] * k]); } if (!d.big) return spline(d.pts); const P = d.raw || (d.enc ? decode(d.enc) : wander(d.gen)), st = Math.max(1, Math.floor(P.length / 260)), Q = P.filter((_, i) => i % st === 0), xs = Q.map((p) => p[0]), ys = Q.map((p) => p[1]), k = 190 / Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)); return Q.map((p) => [p[0] * k, p[1] * k]); }
export function mapSvg(id) {
  if (!maps[id]) { const o = outline(id), xs = o.map((p) => p[0]), ys = o.map((p) => p[1]), x0 = Math.min(...xs) - 14, y0 = Math.min(...ys) - (placeById(id).lacets ? 26 : 14); const D = 'M' + o.map((p) => p.map((v) => v.toFixed(1)).join(' ')).join('L') + (placeById(id).lacets ? '' : 'Z'); if (placeById(id).arena) { const a = placeById(id).arena; maps[id] = `<svg class="map arena" viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${(Math.max(...xs) + 14 - x0).toFixed(1)} ${(Math.max(...ys) + 14 - y0).toFixed(1)}" aria-hidden="true"><path d="${D}"/>${a.obst.map((q) => (q.r ? `<circle cx="${q.x}" cy="${q.y}" r="${q.r}"/>` : `<rect x="${q.x - q.w}" y="${q.y - q.h}" width="${2 * q.w}" height="${2 * q.h}"/>`)).join('')}</svg>`; return maps[id]; } maps[id] = `<svg class="map" viewBox="${x0.toFixed(1)} ${y0.toFixed(1)} ${(Math.max(...xs) + 14 - x0).toFixed(1)} ${(Math.max(...ys) + 14 - y0).toFixed(1)}" aria-hidden="true"><path d="${D}"/><path d="${D}"/>${ouvragesSvg(placeById(id), o)}<circle cx="${o[0][0].toFixed(1)}" cy="${o[0][1].toFixed(1)}" r="9"/></svg>`; }
  return maps[id];
}
export const CAMS = [[0, 'Vue du dessus'], [1, 'Dessus, tournante'], [2, 'Derrière la voiture']];
export const camsDe = (k) => (k === 'camFoot' ? [[3, 'Tout le terrain'], ...CAMS] : k === 'camQuil' ? [[3, 'Voiture et quilles'], ...CAMS] : CAMS);
const svgGear = '<svg viewBox="0 0 24 24"><path d="m10 2-.5 2.6-1.8.8L5.400 4 3.300 6.200l1.400 2.200-.7 1.800L1.500 11v3l2.600.6.700 1.700-1.500 2.200 2.200 2.200 2.200-1.500 1.700.7L10 22h3l.6-2.600 1.800-.7 2.200 1.500 2.100-2.200-1.400-2.200.7-1.700 2.500-.6v-3l-2.500-.7-.8-1.800 1.500-2.200-2.200-2.100-2.200 1.400-1.700-.7L13 2zm1.500 6.500a4 4 0 1 1 0 8 4 4 0 0 1 0-8z" transform="translate(.5 0)"/></svg>';

const KEYSP = `<div class="keys"><kbd>↑ ou Z</kbd><span>Accélérer</span><kbd>↓ ou S</kbd><span>Freiner, reculer</span><kbd>← → ou Q D</kbd><span>Tourner</span><kbd>Espace</kbd><span>Tirer</span><kbd>Maj ou N</kbd><span>Nitro</span><kbd>X ou C</kbd><span>Arme spéciale : mine, missile, harpon…</span><kbd>R</kbd><span>Se replacer sur la piste</span><kbd>V</kbd><span>Changer de caméra</span><kbd>E</kbd><span>La Côte de Fer : entrer quelque part</span><kbd>B</kbd><span>Endurance : demander l'arrêt</span><kbd>T, G, H</kbd><span>Pneus, essence, réparation</span><kbd>Retour arr.</kbd><span>Chrono : recommencer</span><kbd>M</kbd><span>Couper le son</span><kbd>P ou Échap</kbd><span>Pause</span></div>`, TOUCHP = `<p style="margin:10px 0">Au doigt : flèches à gauche ; accélérateur, frein, feu, nitro et arme spéciale à droite. L'icône caméra, sous le bouton pause, change de vue. Un même pouce peut couvrir deux touches, et feu, nitro ou arme spéciale gardent les gaz ouverts. Une manette branchée fonctionne aussi.</p>`;

export class UI {
  constructor(app) {
    this.app = app; this.el = $('#ui'); this.tab = 'race'; this.screen = null; 
    this.el.addEventListener('click', (e) => { const b = e.target.closest('[data-a]'); if (!b || b.disabled) return; app.sound.unlock(); if (app.busy) { clearTimeout(this.att); const re = () => { if (b.isConnected) { if (app.busy) this.att = setTimeout(re, 60); else b.click(); } }; this.att = setTimeout(re, 60); return; } this.act(b.dataset.a, b.dataset.v, b); }); // un appui pendant un chargement est honoré juste après
    this.el.addEventListener('input', (e) => this.input(e.target)); this.el.addEventListener('change', (e) => this.input(e.target, true));
  }
  set(name, html, o = {}) { const same = this.screen === name, s = same ? $('.scroll', this.el)?.scrollTop : 0, f = same && document.activeElement?.dataset?.a ? [document.activeElement.dataset.a, document.activeElement.dataset.v] : null; this.screen = name; this.el.innerHTML = html; if (s) { const k = $('.scroll', this.el); if (k) k.scrollTop = s; } if (f) [...this.el.querySelectorAll('[data-a]')].find((b) => b.dataset.a === f[0] && b.dataset.v === f[1])?.focus({ preventScroll: true }); else if (!this.app.input.isTouch && !o.nofocus) (this.el.querySelector('[data-f]') || this.el.querySelector('.btn'))?.focus({ preventScroll: true }); }
  clear() { this.screen = null; this.el.innerHTML = ''; }

  // --- navigation au clavier entre les boutons
  key(k, e) {
    if (!this.screen || this.screen === 'load') return; if (k === 'Escape') { const b = $('[data-back]', this.el); if (b) b.click(); return; }
    const d = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] }[k]; if (!d || document.activeElement?.matches?.('select,input[type=text],textarea') || (document.activeElement?.type === 'range' && d[0])) return; e.preventDefault();
    const L = [...this.el.querySelectorAll('button:not([disabled]),input,select')].filter((b) => b.offsetParent), c = document.activeElement; if (!L.includes(c)) { L[0]?.focus(); return; } const r = c.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; let best = null, bs = 1e9; for (const b of L) { if (b === c) continue; const q = b.getBoundingClientRect(), dx = q.left + q.width / 2 - x, dy = q.top + q.height / 2 - y, a = dx * d[0] + dy * d[1], o = Math.abs(dx * d[1]) + Math.abs(dy * d[0]); if (a < 6) continue; const s = a + o * 2.2; if (s < bs) { bs = s; best = b; } } if (best) { best.focus(); best.scrollIntoView({ block: 'nearest' }); this.app.sound.ui('move'); }
  }

  profile() {
    const d = this.draft, sw = (k, L) => L.map((v) => `<button data-a="d" data-v="${k}:${v}" style="background:${v}" aria-label="Couleur ${v}" aria-pressed="${d[k] === v}"></button>`).join('');
    this.set('profile', `<div class="plate side"><h2>Fiche pilote</h2><div class="scroll" style="flex:1;display:grid;gap:12px;align-content:start;padding:4px"><label class="field"><span>Nom</span><input type="text" id="p-name" maxlength="14" value="${esc(d.name)}" autocomplete="off" spellcheck="false"></label>
      <div class="field"><span>Carrosserie</span><div class="sw">${sw('color', PLAYER_COLORS)}</div></div><div class="field"><span>Couleur du motif</span><div class="sw">${sw('color2', ['#f3efe6', '#17181a', '#ffc814', '#d9280f', '#1f5fd6', '#19c3b2'])}</div></div>
      <div class="field"><span>Livrée</span><div class="sw pt">${HELMET_PATTERNS.map((p) => `<button data-a="d" data-v="pattern:${p}" aria-pressed="${d.pattern === p}">${PNAME[p]}</button>`).join('')}</div></div><label class="field"><span>Numéro ${d.num}</span><input type="range" id="p-num" min="1" max="99" value="${d.num}"></label></div>
      <div class="acts"><button class="btn go" data-f data-a="create">En piste</button><button class="btn alt" data-a="title" data-back>Retour</button></div></div>`);
  }

  hub() {
    const c = this.app.career, car = carById(c.car), T = [['race', 'Courses'], ['shop', 'Atelier'], ['cars', 'Voitures'], ['gear', 'Matériel'], ['aff', 'Affaires'], ['rank', 'Classement']];
    this.set('hub', `<div class="top"><button class="icon" data-a="title" data-back aria-label="Menu principal"><svg viewBox="0 0 24 24"><path d="M12 3 2 12h3v8h5v-6h4v6h5v-8h3z"/></svg></button><div class="who">${helmOf('me', c)}<span>${esc(c.name)}</span></div><div class="rank">${ordinal(C.rankOf(c))} · ${c.pts} pts</div><div class="money">${money(c.cash)}</div><button class="icon" data-a="options" aria-label="Options">${svgGear}</button></div>
      <div class="carname"><h2>${esc(car.name)}</h2><p>${esc(car.blurb)}</p></div>
      <div class="hub"><div class="tabs" role="tablist">${T.map(([k, n]) => `<button role="tab" data-a="tab" data-v="${k}" aria-selected="${this.tab === k}">${n}</button>`).join('')}</div><div class="plate"><div class="scroll">${this['tab_' + this.tab](c, car)}</div></div></div>`);
  }
  tab_race(c) {
    if (C.canDuel(c)) return `<div class="row offer t3">${mapSvg('bastion')}<div><span class="tier">Duel final</span><h3>Le Bastion</h3><div>Tu es en tête. ${esc(BOSS.name)} t'attend, seul à seul, 5 tours.</div><small>« ${esc(BOSS.line)} »</small></div><button class="btn go" data-f data-a="go" data-v="duel">Relever le défi</button></div>${this.offerRows(c)}`;
    return this.offerRows(c);
  }
  offerRows(c) {
    const warn = c.health < 0.4 ? `<p class="ko" style="font-weight:700">Voiture très abîmée : passe par l'atelier, sinon le garage la rafistole au minimum (35 %).</p>` : '';
    const vif = `<button class="vif" data-a="vif" aria-pressed="${!!c.vif}"><b>Piste vivante</b><small>${c.vif ? 'L\'heure tourne, le ciel change, la piste s\'abîme et des choses tombent dessus.' : 'Au choix : heure, ciel et piste qui changent pendant la course.'} Primes de place +${Math.round(C.VIF * 100)}\u00a0%.</small><i></i></button>`;
    return warn + vif + this.app.offers.map((o, i) => { const T = C.TIERS[o.tier], t = placeById(o.track); return `<div class="row offer t${o.tier} ${o.locked ? 'lock' : ''}">${mapSvg(o.track)}<div><span class="tier">${T.name}</span><h3>${esc(t.name)}</h3><div><span class="pay">${money(T.prize[0])} au vainqueur</span>, ${o.laps} tours${o.reverse ? ', sens inverse' : ''}</div>${c.vif ? `<div class="vifs">${dire(C.vifDe(c, o), t).map((q) => `<span>${esc(q)}</span>`).join('')}</div>` : ''}<div class="helms">${o.rivals.map((r) => `<span title="${esc(DRIVERS.find((d) => d.id === r).name)}">${helmOf(r)}</span>`).join('')}</div><div class="contract">Contrat : ${esc(o.contract.text)} (+${money(o.contract.pay)})</div></div>${o.locked ? `<div class="price">${o.need} pts requis</div>` : `<div class="duo2"><button class="btn go" ${i === 0 ? 'data-f' : ''} data-a="go" data-v="${i}">Courir</button><button class="btn alt" data-a="paddock" data-v="${i}">Paddock</button></div>`}</div>`; }).join('');
  }
  tab_shop(c, car) {
    const h = Math.round(c.health * 100), rc = C.repairCost(c); const st = carStats(car, c.up);
    return `<div class="row upg"><div><h3>Carrosserie à ${h}\u00a0%</h3><div class="life" style="margin-top:7px"><i class="${h < 35 ? 'low' : h < 70 ? 'mid' : ''}" style="width:${h}%"></i></div></div><button class="btn go" data-f data-a="repair" ${rc && c.cash > 0 ? '' : 'disabled'}>${rc ? `Réparer ${money(Math.min(rc, c.cash))}` : 'En parfait état'}</button></div>` + Object.entries(UPGRADES).map(([k, u]) => { const l = c.up[k], max = l >= u.max, p = max ? 0 : upgradePrice(car, k, l), n = carStats(car, { ...c.up, [k]: Math.min(u.max, l + 1) }); const g = { engine: `${Math.round(st.vmax * 4.6)} → ${Math.round(n.vmax * 4.6)} km/h`, tires: `adhérence +${Math.round((n.grip / st.grip - 1) * 100)} %`, armor: `${Math.round(st.hp)} → ${Math.round(n.hp)} points`, gun: `dégâts +${Math.round((n.gunDmg * n.gunRate / st.gunDmg / st.gunRate - 1) * 100)} %` }[k]; return `<div class="row upg"><div><h3>${u.name} : ${u.labels[l]}</h3><small>${max ? 'Niveau maximal' : `${u.labels[l + 1]}, ${g}`}</small><div class="pips">${Array.from({ length: u.max }, (_, i) => `<i class="${i < l ? 'on' : ''}"></i>`).join('')}</div></div><button class="btn" data-a="upg" data-v="${k}" ${max || c.cash < p ? 'disabled' : ''}>${max ? 'Max' : money(p)}</button></div>`; }).join('') + `<div class="row upg"><div><h3>Peinture</h3><small>Couleurs, jantes, néon, plaque, autocollants. Gratuit, et sans effet sur la conduite.</small></div><button class="btn alt" data-a="g-peinture" data-v="carriere">Ouvrir</button></div>`;
  }
  statBars(car, up, ref) { const s = carStats(car, up), r = ref || s, M = { vmax: 62, acc: 41, grip: 71, hp: 365 }, N = { vmax: 'Vitesse', acc: 'Reprises', grip: 'Tenue', hp: 'Blindage' }; return `<div class="stats">${Object.keys(M).map((k) => { const a = clamp(s[k] / M[k], 0, 1) * 100, b = clamp(r[k] / M[k], 0, 1) * 100; return `<span>${N[k]}</span><u><b class="${a < b ? 'neg' : ''}" style="width:${Math.max(a, b)}%"></b><i style="width:${Math.min(a, b)}%"></i></u>`; }).join('')}</div>`; }
  tab_cars(c, cur) { const t = C.tradeIn(c); return `<p>Ta ${esc(cur.name)} est reprise ${money(t)}, déjà déduits des prix.</p>` + CARS.map((k) => { const p = k.price - t, own = k.id === c.car; return `<div class="row cars ${own ? 'sel' : ''}"><div><h3>${esc(k.name)}</h3><small>${esc(k.maker)}</small></div>${this.statBars(k, own ? c.up : {}, C.myStats(c))}${own ? '<div class="price">Au garage</div>' : `<button class="btn ${p <= 0 ? 'alt' : c.cash >= p ? 'go' : ''}" data-a="car" data-v="${k.id}" ${c.cash >= p ? '' : 'disabled'}>${p <= 0 ? `Échanger, +${money(-p)}` : money(p)}</button>`}</div>`; }).join(''); }
  tab_gear(c, car) {
    const row = (k, n, d, full, extra = '') => { const p = itemPrice(k, car); return `<div class="row upg"><div><h3>${n}</h3><small>${d}</small></div><button class="btn" data-a="item" data-v="${k}" ${full || c.cash < p ? 'disabled' : ''}>${full ? 'Embarqué' : money(p) + extra}</button></div>`; }, k = c.items.arme || 'mine', A = ARMS[k], n = C.charges(c), [, q] = ARMOIRE[k];
    return `<div class="field"><span>Arme spéciale <small>une seule à bord, sur la touche « Mine »</small></span><div class="chips">${ARM_IDS.map((e) => `<button data-a="arme" data-v="${e}" aria-pressed="${e === k}">${ARMS[e].name}${C.charges(c, e) ? ` <small>×${C.charges(c, e)}</small>` : ''}</button>`).join('')}</div></div>${row(k, `${A.name}${n ? ` : ${n} à bord` : ''}`, `${A.desc} Recharge de ${q}, les restes se gardent d'une course à l'autre.`, n >= 8)}${Object.entries(ITEMS).map(([e, i]) => row(e, i.name, `${i.desc} Pour la prochaine course.`, c.items[e])).join('')}`;
  }
  tab_rank(c) { return `<table>${`<tr>${`<td>${c.champion > c.level ? '★' : '–'}</td>`}<td>${helmOf('boss')}</td><td>${esc(BOSS.name)}<small>${c.champion > c.level ? 'Détrôné' : 'Champion en titre'}</small></td><td></td></tr>`}${C.standings(c).map((e) => `<tr class="${e.me ? 'me' : ''}"><td>${e.rank}</td><td>${helmOf(e.id, c)}</td><td>${esc(e.name)}${e.d ? `<small>« ${esc(e.d.line)} »</small>` : ''}</td><td>${e.pts} pts</td></tr>`).join('')}</table>`; }

  loading(o) { const t = placeById(o.track); this.set('load', `<div class="load"><div><h2>${esc(t.name)}</h2><p>${esc(t.blurb)}</p><p>${o.laps} tours${o.reverse ? ', sens inverse' : ''}${o.contract ? `. Contrat : ${esc(o.contract.text)}.` : '.'}</p></div>${mapSvg(o.track)}<div class="step" id="l-t">Ouverture des grilles</div><div class="bar2"><i id="l-b" style="width:2%"></i></div></div>`); }
  progress(p, t) { const b = $('#l-b'); if (b) { b.style.width = p * 100 + '%'; $('#l-t').textContent = t; } }

  results(o, r, race) {
    const me = race.player, w = o.duel ? (r.won ? 'Champion !' : 'La fourrière gagne') : r.dead ? 'Épave' : r.place === 1 ? 'Victoire !' : r.place <= 3 ? `Podium, ${ordinal(r.place)}` : `${ordinal(r.place)}`;
    const sub = r.dead ? (me.lastHitBy ? `Achevé par ${me.lastHitBy.name}.` : 'La dépanneuse est en route.') : r.record ? `Meilleur tour battu : ${fmtTime(r.record)}` : `Meilleur tour : ${fmtTime(me.bestLap)}`;
    this.set('res', `<div class="res"><div class="head"><h2>${w}</h2><p>${esc(sub)}</p></div><div class="plate scroll"><table>${race.order.map((c) => `<tr class="${c.isPlayer ? 'me' : ''} ${c.dead ? 'dead' : ''}"><td>${c.pos}</td><td>${helmet(c.did === 'boss' ? BOSS.helmet : c.isPlayer ? [c.color, c.color2, '#5fc3e8', c.pattern] : DRIVERS.find((d) => d.id === c.did).helmet)}</td><td>${esc(c.name)}</td><td>${c.dead ? 'Épave' : c.finished ? fmtTime(c.finishTime) : 'En piste'}</td></tr>`).join('')}</table></div>
      <div class="plate">${this.comptes(r)}<div class="acts" style="margin-top:12px"><button class="btn go" data-f data-a="${r.champion ? 'champ' : 'hub'}">${r.champion ? 'Monter sur le podium' : 'Rentrer au garage'}</button></div></div></div>`);
  }
  champion() { const c = this.app.career; this.set('champ', `<div class="modal"><div class="plate"><h2>La Côte de Fer est à toi</h2><p>${esc(BOSS.name)} a rendu les clés de la fourrière. ${esc(c.name)} entre dans la légende après ${c.stats.races} courses, ${c.stats.wins} victoires et ${c.stats.kills} démolitions.</p><p>Une nouvelle saison commence : rivaux mieux armés, champion revanchard. Tu gardes ta voiture et ton argent.</p><div class="acts"><button class="btn go" data-f data-a="season">Nouvelle saison</button></div></div></div>`); }
  camBtn() { const A = this.app, k = A.camKey(); return `<button class="btn" data-a="cam-next">Caméra : ${camsDe(k).find((q) => q[0] === A.opts[k])[1].toLowerCase()}</button>`; }
  // les comptes d'une course : gains, pertes, promesses et nouvelles du paddock
  comptes(r) { const m = (v) => `${v < 0 ? '\u2212' : '+'}${money(Math.abs(v))}`; return `<dl>${r.lines.map(([a, b]) => `<dt ${b < 0 ? 'class="ko"' : ''}>${esc(a)}</dt><dd ${b < 0 ? 'class="ko"' : ''}>${m(b)}</dd>`).join('')}${r.contract && !r.contract.ok ? `<dt class="ko">Contrat manqué : ${esc(r.contract.text)}</dt><dd></dd>` : ''}${r.sponsor && !r.sponsor.ok ? `<dt class="ko">${esc(r.sponsor.nom)}, promesse manquée : ${esc(r.sponsor.txt.toLowerCase())}</dt><dd></dd>` : ''}<dt>Réputation</dt><dd>+${r.pts} pts</dd></dl>${(r.notes || []).map((n) => `<p class="note">${esc(n)}</p>`).join('')}<div class="sum"><span>${r.total < 0 ? 'Pertes' : 'Gains'}</span><b>${r.total < 0 ? m(r.total) : money(r.total)}</b></div>`; }
  pause() { this.set('pause', `<div class="modal dim"><div class="plate pz" style="width:min(420px,100%)"><h2>Pause</h2><button class="btn go" data-f data-back data-a="resume">Reprendre</button>${this.camBtn()}<button class="btn" data-a="options">Options</button><button class="btn" data-a="help">Commandes</button><button class="btn alt" data-a="quit">Abandonner la course</button></div></div>`); }
  help() { this.back = this.screen === 'help' ? this.back : this.screen; this.set('help', `<div class="modal dim"><div class="plate"><h2>Commandes</h2><div class="scroll">${this.app.input.isTouch ? TOUCHP + KEYSP : KEYSP + TOUCHP}<p style="margin-top:8px">Freiner en braquant fait partir l'arrière. Une clé rouge répare en piste, la bouteille bleue recharge la nitro, la caisse verte les balles.</p><p style="margin-top:8px">Au carrefour, personne n'a la priorité : continue tout droit. Si tu te trompes de route, tu es ramené en piste.</p></div><div class="acts"><button class="btn go" data-f data-back data-a="back">Compris</button></div></div></div>`); }
  options() {
    if (!['options', 'touches'].includes(this.screen)) this.back = this.screen; const o = this.app.opts, ck = (k, n) => `<label>${n}<input type="checkbox" data-o="${k}" ${o[k] ? 'checked' : ''}></label>`, sl = (k, n) => `<label class="w">${n}<input type="range" min="0" max="1" step="0.05" data-o="${k}" value="${o[k]}"></label>`, se = (k, n, L) => `<label>${n}<select data-o="${k}">${L.map(([v, t]) => `<option value="${v}" ${String(o[k]) === String(v) ? 'selected' : ''}>${t}</option>`).join('')}</select></label>`, tit = (t) => `<h3 class="full">${t}</h3>`;
    this.set('options', `<div class="modal dim"><div class="plate"><h2>Options</h2><div class="scroll"><div class="opts">
${tit('Lire l\'écran')}${ck('jour', 'Affichage plein soleil')}${se('vision', 'Couleurs', VISIONS)}${sl('hud', 'Opacité des infos')}${se('quality', 'Graphismes', [['auto', 'Automatiques'], ['high', 'Élevés'], ['medium', 'Moyens'], ['low', 'Légers']])}${ck('guide', 'Trajectoire conseillée')}${ck('ghosts', 'Afficher les fantômes')}${ck('tags', 'Noms des adversaires')}
${tit('Boutons et vibrations')}${se('size', 'Taille des touches', [[0.85, 'Petite'], [1, 'Normale'], [1.18, 'Grande']])}${ck('swap', 'Touches pour gaucher')}<button class="btn full" data-a="touches">Placer les boutons un par un</button>${se('vibrate', 'Vibrations', NIVEAUX)}<div class="sentir"><span>Sentir</span>${Object.entries(DITS).map(([k, [n, d]]) => `<button data-a="vib" data-v="${k}" title="${d}">${n}</button>`).join('')}</div>
${tit('Conduire')}${se('diff', 'Difficulté', [[0, 'Détendue'], [1, 'Normale'], [2, 'Coriace']])}${se('nitro', 'Nitro', [['seule', 'Se recharge seule'], ['merite', 'Se gagne en pilotant']])}${se('autoFire', 'Tir automatique', [['touch', 'Au doigt'], ['always', 'Toujours'], ['never', 'Jamais']])}${ck('autoGas', 'Accélération automatique (tactile)')}${se('copilote', 'Copilote', [[0, 'Jamais'], [1, 'En rallye'], [2, 'Partout']])}${ck('voix', 'Le copilote parle')}
${tit('Caméra')}${se('camera', 'Circuits courts', CAMS)}${se('camBig', 'Grands circuits', CAMS)}${se('camFoot', 'Football', camsDe('camFoot'))}${se('camQuil', 'Quilles', camsDe('camQuil'))}${se('camDrag', 'Accélération', CAMS)}
${tit('Son')}${sl('music', 'Musique')}${sl('sfx', 'Bruitages')}
</div></div><div class="acts"><button class="btn go" data-f data-back data-a="back">Fermer</button></div></div></div>`);
  }
  back1() { const b = $('[data-back]', this.el) || (this.screen === 'res' && $('[data-f]', this.el)); if (b) b.click(); return !!b || this.screen !== 'title'; }
  goBack() { const b = this.back; this.back = null; if (b === 'pause') this.pause(); else if (b === 'hub') this.hub(); else this.title(); }

  input(t, done) {
    const a = this.app; if (t.dataset?.o) { const k = t.dataset.o; let v = t.type === 'checkbox' ? t.checked : t.value; if (t.type === 'range' || ['size', 'diff', 'camera', 'camBig', 'camFoot', 'camQuil', 'camDrag', 'copilote'].includes(k)) v = +v; if (v === 'true') v = true; if (v === 'false') v = false; a.opts[k] = v; a.applyOptions(k); if (done && k === 'sfx') a.sound.ui('buy'); }
    else if (t.id === 'p-name') this.draft.name = t.value; else if (t.id === 'p-num') { this.draft.num = +t.value; t.previousElementSibling.textContent = 'Numéro ' + t.value; if (done) a.previewDraft(); }
  }
  async act(a, v, b) {
    const A = this.app, c = A.career, ok = (r, s = 'buy') => { A.sound.ui(r ? s : 'no'); if (r) { A.save(); A.refreshGarage(); } this.hub(); };
    if (!['repair', 'upg', 'car', 'item'].includes(a)) A.sound.ui('click');
    switch (a) {
      case 'title': A.toTitle(); break; case 'hub': A.toHub(); break; case 'full': A.fullscreen(); break; case 'exit': NATIVE.quitter(); break;
      case 'new': if (c && !b.dataset.sure) { b.dataset.sure = 1; b.textContent = 'Effacer et recommencer ?'; break; } A.toProfile(); break;
      case 'd': { const [k, x] = v.split(':'); this.draft[k] = x; A.previewDraft(); this.profile(); break; } case 'create': A.createCareer(this.draft); break;
      case 'tab': this.tab = v; this.hub(); break; case 'repair': ok(C.repair(c), 'wrench'); break; case 'upg': ok(C.buyUpgrade(c, v), 'wrench'); break; case 'car': ok(C.buyCar(c, v)); break; case 'item': ok(C.buyItem(c, v)); break; case 'arme': ok(C.chooseArm(c, v), 'move'); break;
      case 'go': A.startCareerRace(v === 'duel' ? C.duelOffer() : A.offers[+v]); break; case 'vif': c.vif = !c.vif; c.t = Date.now(); A.save(); this.hub(); break; case 'champ': this.champion(); break; case 'season': C.nextSeason(c); A.save(); A.toHub(); break;
      case 'resume': A.resume(); break; case 'cam-next': A.nextCam(); this.pause(); break; case 'quit': A.quit(); break; case 'help': this.help(); break; case 'options': this.options(); break; case 'back': this.goBack(); break;
      case 'copy': { const s = exportCode(c); $('#code').value = s; $('#code').select(); let done = false; try { if (NATIVE) NATIVE.copier(s); else await navigator.clipboard.writeText(s); done = true; } catch { /* le code reste sélectionné */ } const m = $('#code-m'); if (m) m.textContent = done ? 'Code copié. Colle-le dans les options sur l\'autre appareil.' : 'Code affiché : sélectionne-le et copie-le.'; break; }
      case 'paste': { const n = importCode($('#code').value), m = $('#code-m'); if (!n) { m.textContent = 'Ce code n\'est pas valide. Il doit commencer par FR1.'; A.sound.ui('no'); break; } n.t = Date.now(); A.career = n; A.save(); m.textContent = `Carrière de ${n.name} chargée.`; if (this.back !== 'pause') this.back = 'title'; break; }
    }
  }
}
