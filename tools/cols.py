#!/usr/bin/env python3
"""Fabrique js/data/cols/<clé>.js : une route de montagne, son profil, le relief et ce qui pousse autour.

  python3 -I tools/cols.py <clé> <dossier> <dossier des tuiles> <dossier des tuiles lointaines> <sortie>

Le dossier contient, pour chaque clé :
  <clé>.route.json   la route, du bas au sommet, ou du départ à l'arrivée : [[lon, lat], …] (OpenStreetMap, par OSRM ou Overpass)
  <clé>.ign.json     facultatif : altitudes de l'IGN le long de la route, tous les 25 mètres
  <clé>.ov2.json     facultatif : forêts, rochers, glaciers, eau, maisons et lieux-dits (Overpass)
Les tuiles sont celles d'« elevation-tiles-prod » (format terrarium) : niveau 13 autour de la route, niveau 10 pour l'horizon.
"""
import json, math, os, sys
import numpy as np
from PIL import Image, ImageDraw

SC = 0.62  # un mètre de jeu vaut 1,6 mètre de vraie route, en long comme en hauteur
CAR = ''.join(chr(c) for c in range(35, 126) if chr(c) not in '$\'"\\`'); DEMI = len(CAR) // 2

def charge(f): return json.load(open(f, encoding='utf-8')) if os.path.exists(f) else None
def nb(v): # un écart : un signe s'il est petit, sinon « ~ » et trois signes
    if -DEMI <= v <= DEMI - 1: return CAR[v + DEMI]
    u = v + 200000; n = len(CAR); return '~' + CAR[u // n // n] + CAR[u // n % n] + CAR[u % n]

class Relief:
    def __init__(s, d, z): s.d, s.z, s.T = d, z, {}
    def tuile(s, x, y):
        if (x, y) not in s.T: a = np.asarray(Image.open(f'{s.d}/{x}-{y}.png').convert('RGB')).astype(np.float32); s.T[x, y] = a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768
        return s.T[x, y]
    def px(s, i, j): return float(s.tuile(i // 256, j // 256)[j % 256, i % 256])
    def alt(s, lo, la):
        N = 2 ** s.z * 256; r = math.radians(la); x = (lo + 180) / 360 * N - .5; y = (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * N - .5; i, j = int(x), int(y); f, g = x - i, y - j
        return (s.px(i, j) * (1 - f) + s.px(i + 1, j) * f) * (1 - g) + (s.px(i, j + 1) * (1 - f) + s.px(i + 1, j + 1) * f) * g

def simplifie(P, t):
    G = [False] * len(P); G[0] = G[-1] = True; S = [(0, len(P) - 1)]
    while S:
        a, b = S.pop(); (ax, ay), (bx, by) = P[a], P[b]; dx, dy = bx - ax, by - ay; l2 = dx * dx + dy * dy or 1e-9; m, k = 0, -1
        for i in range(a + 1, b):
            x, y = P[i]; u = min(1, max(0, ((x - ax) * dx + (y - ay) * dy) / l2)); d = math.hypot(x - ax - u * dx, y - ay - u * dy)
            if d > m: m, k = d, i
        if m > t: G[k] = True; S += [(a, k), (k, b)]
    return [p for p, g in zip(P, G) if g]

def boite(P): # le plus petit rectangle qui suit un des côtés
    B = None
    for i in range(len(P) - 1):
        a = math.atan2(P[i + 1][1] - P[i][1], P[i + 1][0] - P[i][0]); c, s = math.cos(a), math.sin(a); U = [x * c + y * s for x, y in P]; V = [-x * s + y * c for x, y in P]; l, w = max(U) - min(U), max(V) - min(V)
        if B is None or l * w < B[0]: u, v = (max(U) + min(U)) / 2, (max(V) + min(V)) / 2; B = (l * w, u * c - v * s, u * s + v * c, a, l / 2, w / 2)
    _, x, y, a, l, w = B
    if w > l: l, w, a = w, l, a + math.pi / 2
    return x, y, math.atan2(math.sin(a), math.cos(a)) % math.pi, l, w

# pentes les plus fortes de la vraie route ; ailleurs, 15 % suffisent à écarter les erreurs du relevé
RAIDE = {'angliru': .225, 'zoncolan': .205, 'mortirolo': .19, 'gavia': .16, 'finestre': .15, 'sani': .2, 'lavaredo': .175, 'maunakea': .165, 'covadonga': .16, 'veleta': .14, 'stelvio': .135, 'transfa': .1, 'khardung': .1, 'glockner': .125, 'tremola': .125, 'trollstigen': .11, 'pikes': .115, 'hafeet': .13, 'calobra': .115, 'irohazaka': .12, 'tianmen': .14, 'caracoles': .11, 'man': .13, 'targa': .13, 'ouni': .11, 'fafe': .16, 'condor': .13}

def main(cle, d, tu, tl, sortie):
    R = charge(f'{d}/{cle}.route.json'); lo0 = sum(p[0] for p in R) / len(R); la0 = sum(p[1] for p in R) / len(R); kx, ky = 111320 * math.cos(math.radians(la0)) * SC, 110574 * SC
    xy = lambda lo, la: ((lo - lo0) * kx, (la0 - la) * ky); geo = lambda x, y: (lo0 + x / kx, la0 - y / ky); P = [xy(*p) for p in R]; Q = [P[0]]
    for p in P[1:]:
        if math.hypot(p[0] - Q[-1][0], p[1] - Q[-1][1]) > .4: Q.append(p)
    P = Q; cum = [0]
    for a, b in zip(P, P[1:]): cum.append(cum[-1] + math.hypot(b[0] - a[0], b[1] - a[1]))
    L = cum[-1]; D, DL = Relief(tu, 13), Relief(tl, 10)
    # --- profil de la route : un point tous les 16 mètres de jeu, adouci
    pas = 16; n = int(L / pas) + 1; S = [min(L, i * L / (n - 1)) for i in range(n)]; X = np.interp(S, cum, [p[0] for p in P]); Y = np.interp(S, cum, [p[1] for p in P]); ign = charge(f'{d}/{cle}.ign.json')
    if ign: E = np.interp(np.array(S) / L, np.linspace(0, 1, len(ign)), ign); sig = 2.2
    else: E = np.array([D.alt(*geo(x, y)) for x, y in zip(X, Y)]); sig = 6
    def lisse(E, sig):
        k = int(sig * 3) + 1; G = np.exp(-.5 * (np.arange(-k, k + 1) / sig) ** 2); G /= G.sum(); F = np.concatenate([2 * E[0] - E[k:0:-1], E, 2 * E[-1] - E[-2:-k - 2:-1]]); return np.convolve(F, G, 'valid')
    brut = E.copy(); E = lisse(E, sig)
    for _ in range(900): # aucune route ne dépasse ces pentes : au-delà, c'est une erreur du relevé
        p = np.diff(E) / (pas / SC); m = np.abs(p).max()
        if m < (.245 if ign else RAIDE.get(cle, .15)): break
        E = lisse(E, 1.2)
    else: # le relevé saute au bout de la route (une falaise) : on garde la pente permise, et le sommet redescend d'autant
        lim = RAIDE.get(cle, .15) * pas / SC * .8; E = lisse(np.concatenate([[E[0]], E[0] + np.cumsum(np.clip(np.diff(E), -lim, lim))]), 3)
    E = E * SC; z0 = math.floor(E.min()) - 4
    # --- relief autour : une grille dont la maille suit la taille du col
    mg = 1700 * SC; x0, x1, y0, y1 = min(X) - mg, max(X) + mg, min(Y) - mg, max(Y) + mg; g = max(36, math.ceil(max(x1 - x0, y1 - y0) / (158 if L < 16000 else 230))); # une très longue route a droit à une grille plus fine
    w, h = math.ceil((x1 - x0) / g) + 1, math.ceil((y1 - y0) / g) + 1; H = np.zeros((h, w), int)
    for j in range(h):
        for i in range(w): H[j, i] = round(D.alt(*geo(x0 + i * g, y0 + j * g)) * SC - z0)
    hs = ''.join(nb(int(H[j, i] - (H[j, i - 1] + H[j - 1, i] - H[j - 1, i - 1] if i and j else H[j, i - 1] if i else H[j - 1, i] if j else 0))) for j in range(h) for i in range(w))
    # --- l'horizon : les sommets alentour, une maille large
    gl = 300; lx, ly = (x0 + x1) / 2, (y0 + y1) / 2; lw, lh = math.ceil((x1 - x0 + 17000) / gl / 2) * 2 + 1, math.ceil((y1 - y0 + 17000) / gl / 2) * 2 + 1; LX, LY = lx - lw // 2 * gl, ly - lh // 2 * gl; HL = np.zeros((lh, lw), int)
    for j in range(lh):
        for i in range(lw): HL[j, i] = round(DL.alt(*geo(LX + i * gl, LY + j * gl)) * SC / 3 - z0 / 3)
    ls = ''.join(nb(int(HL[j, i] - (HL[j, i - 1] + HL[j - 1, i] - HL[j - 1, i - 1] if i and j else HL[j, i - 1] if i else HL[j - 1, i] if j else 0))) for j in range(lh) for i in range(lw))
    # --- couverture du sol : 0 alpage, 1 forêt, 2 rocher, 3 glacier, 4 eau, 5 village, 6 lande, 7 cultures
    o = charge(f'{d}/{cle}.ov2.json'); im = Image.new('L', (w, h), 0); dr = ImageDraw.Draw(im); B, N = [], []
    if o:
        A = []; G = {'wood': 1, 'forest': 1, 'bare_rock': 2, 'scree': 2, 'shingle': 2, 'sand': 2, 'glacier': 3, 'water': 4, 'reservoir': 4, 'residential': 5, 'scrub': 6, 'heath': 6, 'grassland': 0, 'meadow': 0, 'farmland': 7, 'vineyard': 7, 'orchard': 7}
        cell = lambda q: ((xy(q['lon'], q['lat'])[0] - x0) / g, (xy(q['lon'], q['lat'])[1] - y0) / g)
        def anneaux(M):
            M = [[(q['lon'], q['lat']) for q in m if q] for m in M]; O = []
            while M:
                a = M.pop(0); ok = True
                while a[0] != a[-1] and ok:
                    ok = False
                    for i, b in enumerate(M):
                        if b[0] == a[-1]: a += b[1:]
                        elif b[-1] == a[-1]: a += b[-2::-1]
                        elif b[-1] == a[0]: a = b[:-1] + a
                        elif b[0] == a[0]: a = b[:0:-1] + a
                        else: continue
                        M.pop(i); ok = True; break
                if len(a) > 3: O.append([((xy(*q)[0] - x0) / g, (xy(*q)[1] - y0) / g) for q in a])
            return O
        for e in o['elements']:
            t = e.get('tags', {}); k = G.get(t.get('natural')) if t.get('natural') in G else G.get(t.get('landuse'))
            if k is not None and not t.get('building'):
                if e['type'] == 'way' and len(e.get('geometry', [])) > 3: A.append((k, [[cell(q) for q in e['geometry'] if q]], []))
                elif e['type'] == 'relation': M = e.get('members', []); A.append((k, anneaux([m['geometry'] for m in M if m.get('geometry') and m.get('role') != 'inner']), anneaux([m['geometry'] for m in M if m.get('geometry') and m.get('role') == 'inner'])))
            if t.get('building') and e['type'] == 'way' and len(e.get('geometry', [])) > 3: B.append((e, t))
            if t.get('name') and not t.get('building') and e['type'] == 'node' or t.get('tourism') and t.get('name'): N.append((e, t))
        rang = {5: 0, 7: 1, 0: 2, 6: 3, 1: 4, 2: 5, 4: 7, 3: 6}; A.sort(key=lambda a: rang[a[0]])
        for k, O, I in A:
            for P2 in O:
                if len(P2) > 2: dr.polygon(P2, fill=k)
            for P2 in I:
                if len(P2) > 2: dr.polygon(P2, fill=0 if k == 1 else 1 if k == 2 else 0)
    c = np.asarray(im).reshape(-1); rl, i = '', 0
    while i < len(c): # longueurs de plages : un chiffre, puis la longueur
        j = i
        while j < len(c) and c[j] == c[i] and j - i < DEMI * 2 - 1: j += 1
        rl += str(c[i]) + CAR[j - i]; i = j
    def sur(x, y): d2 = (X - x) ** 2 + (Y - y) ** 2; k = int(d2.argmin()); return k, math.sqrt(d2[k])
    M = []
    for e, t in B:
        q = [xy(p['lon'], p['lat']) for p in e['geometry']]; x, y, a, l, v = boite(q); k, dd = sur(x, y)
        if l < 1.6 or v < 1.2 or dd - min(l, v) < 3: continue
        try: et = float(str(t.get('building:levels', '')).replace(',', '.'))
        except ValueError: et = 0
        M.append((dd, round(x * 2), round(y * 2), round(a * 100), round(l * 2), round(v * 2), round(min(12, et or (3 if l > 9 else 2)))))
    M.sort(); M = M[:max(420, int(L / SC / 1000 * 20))]; lieux = []; vus = set(); ordre = ['town', 'village', 'hamlet', 'saddle', 'alpine_hut', 'hotel', 'museum', 'viewpoint', 'isolated_dwelling', 'locality', 'peak']
    for e, t in sorted(N, key=lambda q: ordre.index(next((q[1][k] for k in ('place', 'tourism', 'natural') if q[1].get(k) in ordre), 'peak'))):
        nom = t.get('name:fr') or t.get('name:en') or t['name']
        la, lo = (e['lat'], e['lon']) if 'lat' in e else (e['geometry'][0]['lat'], e['geometry'][0]['lon']) if e.get('geometry') else (None, None)
        if la is None or nom in vus or not all(ord(z) < 592 for z in nom): continue
        k, dd = sur(*xy(lo, la)); ge = next((t[k2] for k2 in ('place', 'tourism', 'natural') if t.get(k2) in ordre), 'peak')
        if ge == 'peak' or dd > (170 if ge in ('town', 'village') else 110) * SC * 1.6 or any(abs(k - z[2]) < 11 for z in lieux) or len(nom) > 30: continue
        vus.add(nom); lieux.append([nom, {'town': 'v', 'village': 'v', 'hamlet': 'h', 'saddle': 'c', 'alpine_hut': 'r', 'hotel': 'r', 'museum': 'r', 'viewpoint': 'p'}.get(ge, 'l'), k])
    lieux.sort(key=lambda z: z[2]); PS = simplifie(P, .3); U = [(round(x * 4), round(y * 4)) for x, y in PS]; pt = ''.join(nb(v) for a, b in zip([(0, 0)] + U, U) for v in (b[0] - a[0], b[1] - a[1])); e10 = [round((v - z0) * 10) for v in E]; es = ''.join(nb(b - a) for a, b in zip([0] + e10, e10))
    dist = L / SC; pen = np.diff(E) / pas; km = max(1, round(1000 * SC / pas)); raide = max((E[min(n - 1, i + km)] - E[i]) / (min(n - 1, i + km) - i) / pas for i in range(max(1, n - km)))
    Oj = {'km': round(dist / 1000, 2), 'alt': [round(E[0] / SC), round(E[-1] / SC)], 'o': [round(lo0, 5), round(la0, 5)], 'z': round(z0), 'g': [round(x0, 1), round(y0, 1), g, w, h], 'f': [round(LX), round(LY), gl, lw, lh], 'L': lieux}
    txt = '// Route, forêts et lieux : © les contributeurs d\'OpenStreetMap, licence ODbL. Relief : Mapzen/AWS Terrain Tiles' + (', IGN RGE ALTI (Licence Ouverte)' if ign else '') + '. Fabriqué par tools/cols.py.\nexport default { ' + ', '.join(f'{k}: {json.dumps(v, ensure_ascii=False, separators=(",", ":"))}' for k, v in Oj.items()) + f",\n  P: '{pt}',\n  E: '{es}',\n  H: '{hs}',\n  F: '{ls}',\n  C: '{rl}',\n  B: {json.dumps([v for m in M for v in m[1:]], separators=(',', ':'))} }};\n"
    open(sortie, 'w', encoding='utf-8').write(txt); som = (Oj['alt'][1] - Oj['alt'][0]) / dist * 100
    print(f"{cle:12} {Oj['km']:5.1f} km  {Oj['alt'][0]:4}→{Oj['alt'][1]:4} m  moyenne {som:4.1f} %, km le plus raide {raide * 100:4.1f} %, max {pen.max() * 100:4.1f} %  {len(PS)} pts, grille {w}×{h} à {g} m, {len(M)} maisons, {len(lieux)} lieux, {len(txt) // 1024} Ko, couverture {100 * np.count_nonzero(c) // len(c)} %, écart au relief {np.abs(E / SC - brut).max():.0f} m")

main(*sys.argv[1:])
