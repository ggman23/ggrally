#!/usr/bin/env python3
# Fabrique js/data/vaires.js : la ville de Vaires-sur-Marne (77360), rues, bâtiments, eau, rails et arbres.
#   python3 -I tools/vaires.py <osm.json> <dossier des réponses de l'IGN> js/data/vaires.js
# osm.json  : Overpass, « out body geom », cadre 48.8560,2.6030,48.8850,2.6630 (rues, bâtiments, eau, rails, occupation du sol, arbres).
# IGN       : service WFS de la Géoplateforme, couche BDTOPO_V3:batiment (hauteur, nombre d'étages, usage), même cadre, fichiers ign-*.json.
# Sources : © les contributeurs d'OpenStreetMap, licence ODbL ; IGN, BD TOPO, Licence Ouverte Etalab.
import json, math, sys, glob, base64, collections as C

osm, ign, sortie = sys.argv[1:4]
E = json.load(open(osm))['elements']
LAT0, LON0 = 48.8703, 2.6332
KY = 111132.0; KX = 111320.0 * math.cos(math.radians(LAT0))
W, N, EST, S = 2.6030, 48.8850, 2.6630, 48.8560          # cadre des données
def xy(lat, lon): return ((lon - LON0) * KX, (LAT0 - lat) * KY)   # mètres, x vers l'est, y vers le sud
X0, Y0 = xy(N, W); X1, Y1 = xy(S, EST)
def geom(w): return [xy(p['lat'], p['lon']) for p in w['geometry'] if p]
def aire(P): return sum(P[i - 1][0] * P[i][1] - P[i][0] * P[i - 1][1] for i in range(len(P))) / 2
def dedans(P, x, y):
    r = False
    for i in range(len(P)):
        ax, ay = P[i - 1]; bx, by = P[i]
        if (ay > y) != (by > y) and x < (bx - ax) * (y - ay) / (by - ay) + ax: r = not r
    return r
def dseg(x, y, a, b):
    ux, uy = b[0] - a[0], b[1] - a[1]; l = ux * ux + uy * uy or 1; t = max(0, min(1, ((x - a[0]) * ux + (y - a[1]) * uy) / l))
    return math.hypot(x - a[0] - ux * t, y - a[1] - uy * t)
def simplifier(P, e):
    if len(P) < 3: return P
    g = [False] * len(P); g[0] = g[-1] = True; pile = [(0, len(P) - 1)]
    while pile:
        i, j = pile.pop(); m = 0; k = -1
        for q in range(i + 1, j):
            d = dseg(P[q][0], P[q][1], P[i], P[j])
            if d > m: m, k = d, q
        if m > e: g[k] = True; pile += [(i, k), (k, j)]
    return [p for p, v in zip(P, g) if v]
def anneaux(membres):   # recoud les morceaux d'une relation
    L = [geom(m) for m in membres if m['type'] == 'way' and m.get('geometry')]; L = [s for s in L if len(s) > 1]; R = []
    while L:
        r = L.pop(0)
        while r[0] != r[-1]:
            for i, s in enumerate(L):
                if s[0] == r[-1]: r = r + s[1:]; L.pop(i); break
                if s[-1] == r[-1]: r = r + s[::-1][1:]; L.pop(i); break
            else: break
        if len(r) > 3: R.append(r if r[0] != r[-1] else r[:-1])
    return R
def objets(ok):          # surfaces : chemins fermés et multipolygones
    for e in E:
        t = e.get('tags', {})
        if not ok(t): continue
        if e['type'] == 'way' and e.get('geometry'):
            P = geom(e)
            if len(P) > 3 and P[0] == P[-1]: yield t, [P[:-1]]
        elif e['type'] == 'relation' and t.get('type') == 'multipolygon':
            A = anneaux([m for m in e['members'] if m.get('role') != 'inner']) + anneaux([m for m in e['members'] if m.get('role') == 'inner'])
            if A: yield t, A

commune = max(anneaux([m for m in next(e for e in E if e['type'] == 'relation' and e['id'] == 402741)['members'] if m.get('role') == 'outer']), key=len)
def bord(x, y): return min(dseg(x, y, commune[i - 1], commune[i]) for i in range(len(commune)))
MARGE = 190
cache = {}
def garde(x, y):          # dans la commune, ou juste autour
    if not (X0 < x < X1 and Y0 < y < Y1): return False
    k = (int(x // 20), int(y // 20))
    if k not in cache: cx, cy = k[0] * 20 + 10, k[1] * 20 + 10; cache[k] = dedans(commune, cx, cy) or bord(cx, cy) < MARGE
    return cache[k]

# --- écriture compacte : entiers à longueur variable, signe replié, en base 64
class Flux:
    def __init__(s): s.b = bytearray()
    def u(s, v):
        v = int(v)
        while v > 127: s.b.append(v & 127 | 128); v >>= 7
        s.b.append(v)
    def i(s, v): v = int(v); s.u(v * 2 if v >= 0 else -v * 2 - 1)
    def t(s): return base64.b64encode(bytes(s.b)).decode()

# --- rues -----------------------------------------------------------------------------
CL = {'primary': 0, 'primary_link': 0, 'secondary': 1, 'secondary_link': 1, 'tertiary': 2, 'tertiary_link': 2, 'busway': 2, 'residential': 3, 'unclassified': 3, 'living_street': 4, 'pedestrian': 4, 'service': 5, 'track': 6}
DEMI = [4.0, 3.7, 3.5, 3.0, 2.7, 2.3, 1.7]   # demi-largeurs, en mètres
V = []
for e in E:
    t = e.get('tags', {}); h = t.get('highway')
    if e['type'] != 'way' or h not in CL or t.get('area') == 'yes' or t.get('service') in ('drive-through',): continue
    c = CL[h]; un = t.get('oneway'); rond = t.get('junction') == 'roundabout'; sens = 1 if un in ('yes', '1') or rond else -1 if un == '-1' else 0; d = DEMI[c]
    if sens and not rond and c < 5: d = {0: 3.6, 1: 3.2, 2: 3.0}.get(c, 2.5)
    try: n = int(t.get('lanes', 0))
    except ValueError: n = 0
    if n > 2: d = max(d, n * 1.6)
    if t.get('service') in ('driveway', 'parking_aisle'): d = 2.0
    if c == 5 and t.get('tunnel') == 'building_passage': pass
    V.append({'n': e['nodes'], 'p': geom(e), 'c': c, 's': sens, 'd': round(d * 10), 'nom': t.get('name', '') if h != 'busway' else '', 'f': (1 if t.get('bridge') else 0) | (2 if t.get('tunnel') else 0) | (4 if rond else 0) | (8 if t.get('service') in ('driveway', 'parking_aisle') or t.get('access') in ('private', 'no') else 0)})
use = C.Counter(n for v in V for n in set(v['n'])); bouts = {v['n'][0] for v in V} | {v['n'][-1] for v in V}; PT = {}
A = []
for v in V:
    k0 = 0
    for k in range(1, len(v['n'])):
        PT[v['n'][k - 1]] = v['p'][k - 1]; PT[v['n'][k]] = v['p'][k]
        if use[v['n'][k]] > 1 or k == len(v['n']) - 1 or (v['n'][k] in bouts):
            a = {**v, 'n': v['n'][k0:k + 1], 'p': v['p'][k0:k + 1]}; k0 = k
            if any(garde(*q) for q in a['p']) and all(X0 < q[0] < X1 and Y0 < q[1] < Y1 for q in a['p']): A.append(a)
# une boucle se coupe en deux, et deux bouts de la même rue se recousent
B = []
for a in A:
    if a['n'][0] == a['n'][-1] and len(a['n']) > 3: m = len(a['n']) // 2; B += [{**a, 'n': a['n'][:m + 1], 'p': a['p'][:m + 1]}, {**a, 'n': a['n'][m:], 'p': a['p'][m:]}]
    elif a['n'][0] != a['n'][-1]: B.append(a)
A = B; vif = True
while vif:
    vif = False; D = C.defaultdict(list)
    for a in A: D[a['n'][0]].append(a); D[a['n'][-1]].append(a)
    mort = set()
    for n, L in D.items():
        if len(L) != 2 or L[0] is L[1] or id(L[0]) in mort or id(L[1]) in mort: continue
        a, b = L
        if (a['nom'], a['c'], a['d'], a['f']) != (b['nom'], b['c'], b['d'], b['f']): continue
        if a['n'][-1] != n:
            if b['n'][-1] == n: a, b = b, a
            elif a['s']: continue
            else: a['n'].reverse(); a['p'].reverse()
        if b['n'][0] != n:
            if b['s']: continue
            b['n'].reverse(); b['p'].reverse()
        if a['s'] != b['s'] or a['n'][0] == b['n'][-1]: continue
        a['n'] += b['n'][1:]; a['p'] += b['p'][1:]; mort.add(id(b)); mort.add(id(a)); vif = True; b['mort'] = True
    A = [a for a in A if not a.get('mort')]
# on ne garde que ce qui tient au grand réseau
D = C.defaultdict(list)
for a in A: D[a['n'][0]].append(a['n'][-1]); D[a['n'][-1]].append(a['n'][0])
vus = set(); best = set()
for n in D:
    if n in vus: continue
    g = {n}; P = [n]
    while P:
        for m in D[P.pop()]:
            if m not in g: g.add(m); P.append(m)
    vus |= g
    if len(g) > len(best): best = g
perdu = [a for a in A if a['n'][0] not in best]; A = [a for a in A if a['n'][0] in best]
noms = sorted({a['nom'] for a in A if a['nom']}); rang = {n: i + 1 for i, n in enumerate(noms)}; rang[''] = 0
no = {}; F = Flux(); px = py = 0
for a in A:
    for n in (a['n'][0], a['n'][-1]): no.setdefault(n, len(no))
F.u(len(no)); pos = [(round(PT[n][0] * 5), round(PT[n][1] * 5)) for n in no]
for x, y in pos: F.i(x - px); F.i(y - py); px, py = x, y
F.u(len(A)); long = 0
for a in A:
    P = simplifier(a['p'], 0.25); Q = [(round(x * 5), round(y * 5)) for x, y in P[1:-1]]; long += sum(math.dist(p, q) for p, q in zip(a['p'], a['p'][1:]))
    F.u(no[a['n'][0]]); F.u(no[a['n'][-1]]); F.u(a['c']); F.u(a['s'] % 3); F.u(a['d']); F.u(a['f']); F.u(rang[a['nom']]); F.u(len(Q)); x, y = pos[no[a['n'][0]]]
    for p, q in Q: F.i(p - x); F.i(q - y); x, y = p, q
com = C.Counter()
for a in A:
    if a['nom'] and any(dedans(commune, *p) for p in a['p']): com[a['nom']] += sum(math.dist(p, q) for p, q in zip(a['p'], a['p'][1:]))
print(f'rues : {len(A)} tronçons, {len(no)} carrefours, {long / 1000:.1f} km, {len(noms)} noms dont {len(com)} dans la commune ; {len(perdu)} tronçons isolés écartés')

# --- chemins à pied, rails : pour l'œil
def lignes(ok, e=0.3):
    G = Flux(); L = []
    for w in E:
        t = w.get('tags', {})
        if w['type'] != 'way' or not w.get('geometry') or (k := ok(t)) is None: continue
        P = geom(w); run = []
        for p in P + [None]:
            if p and garde(*p): run.append(p)
            else:
                if len(run) > 1: L.append((k, simplifier(run, e)))
                run = []
    G.u(len(L)); x = y = 0
    for k, P in L:
        G.u(k); G.u(len(P))
        for p in P: q = (round(p[0] * 5), round(p[1] * 5)); G.i(q[0] - x); G.i(q[1] - y); x, y = q
    return G, L
pieds, Lp = lignes(lambda t: None if t.get('footway') in ('sidewalk', 'crossing') or t.get('tunnel') else {'footway': 0, 'path': 1, 'cycleway': 2}.get(t.get('highway')))
rails, Lr = lignes(lambda t: 0 if t.get('railway') == 'rail' and not t.get('tunnel') else 1 if t.get('railway') == 'disused' else None, 0.1)
clos, Lc = lignes(lambda t: {'hedge': 0, 'wall': 1, 'fence': 2}.get(t.get('barrier')))
print(f'chemins {len(Lp)}, voies ferrées {len(Lr)}, clôtures {len(Lc)}')

# --- occupation du sol : classe, puis anneaux (pair-impair)
def sol(t):
    l, r, n = t.get('landuse'), t.get('leisure'), t.get('natural')
    if n == 'water' or l in ('basin', 'reservoir') or t.get('waterway') == 'riverbank': return 9
    if t.get('amenity') == 'parking' and t.get('parking', 'surface') == 'surface': return 7
    if r in ('pitch', 'track'): return 6
    if l == 'forest' or n in ('wood', 'scrub'): return 2
    if r in ('park', 'garden', 'playground', 'golf_course') or l in ('grass', 'village_green', 'recreation_ground', 'flowerbed') or n == 'grassland': return 3
    if l in ('meadow', 'farmland', 'allotments', 'orchard') or n in ('heath', 'wetland'): return 1
    if l in ('industrial', 'commercial', 'retail', 'construction', 'farmyard', 'brownfield', 'garages') or l == 'education' or t.get('amenity') in ('school', 'college'): return 4
    if l == 'railway': return 5
    if l == 'cemetery' or t.get('amenity') == 'grave_yard': return 8
    if n in ('sand', 'beach'): return 10
    return None
ordre = [4, 1, 3, 2, 5, 8, 10, 7, 6, 9]; Z = []
for t, R in objets(lambda t: sol(t) is not None and 'building' not in t):
    if any(garde(*p) for r in R for p in r) or any(dedans(r, *commune[0]) for r in R): Z.append((ordre.index(sol(t)), -sum(abs(aire(r)) for r in R), sol(t), t, R))
Z.sort(key=lambda z: z[:2]); G = Flux(); G.u(len(Z)); x = y = 0
for _, _, k, t, R in Z:
    G.u(k); G.u(len(R))
    for r in R:
        r = simplifier(r + [r[0]], 0.6 if k == 9 else 0.9)[:-1]; G.u(len(r))
        for p in r: q = (round(p[0] * 2), round(p[1] * 2)); G.i(q[0] - x); G.i(q[1] - y); x, y = q
print('surfaces', C.Counter(z[2] for z in Z))

# --- bâtiments : le contour d'OpenStreetMap, la hauteur de l'IGN
H = {}; grille = C.defaultdict(list)
for f in sorted(glob.glob(ign + '/ign-*.json')):
    try: J = json.load(open(f))
    except ValueError: continue
    for b in J.get('features', []): H[b['id']] = b
for b in H.values():
    p = b['properties']
    for poly in b['geometry']['coordinates']:
        r = [xy(q[1], q[0]) for q in poly[0][:-1]]; cx = sum(q[0] for q in r) / len(r); cy = sum(q[1] for q in r) / len(r)
        o = {'r': r, 'c': (cx, cy), 'h': p.get('hauteur'), 'n': p.get('nombre_d_etages'), 'u': p.get('usage_1') or ''}
        for i in range(int(min(q[0] for q in r) // 30), int(max(q[0] for q in r) // 30) + 1):
            for j in range(int(min(q[1] for q in r) // 30), int(max(q[1] for q in r) // 30) + 1): grille[i, j].append(o)
def dansplus(r):          # un point sûrement à l'intérieur
    cx = sum(q[0] for q in r) / len(r); cy = sum(q[1] for q in r) / len(r)
    if dedans(r, cx, cy): return cx, cy
    for i in range(len(r)):
        a, b, c = r[i - 2], r[i - 1], r[i]; x, y = (a[0] + b[0] + c[0]) / 3, (a[1] + b[1] + c[1]) / 3
        if dedans(r, x, y): return x, y
    return cx, cy
B = []; src = C.Counter()
for t, R in objets(lambda t: t.get('building') not in (None, 'no', 'roof', 'carport') ):
    r = simplifier(R[0] + [R[0][0]], 0.25)[:-1]; a = abs(aire(r))
    if len(r) < 3 or a < 7: continue
    x, y = dansplus(r)
    if not garde(x, y): continue
    L = grille.get((int(x // 30), int(y // 30)), []); o = next((q for q in L if dedans(q['r'], x, y)), None) or next((q for q in L if dedans(r, *q['c'])), None)
    if not o and L: q = min(L, key=lambda q: math.dist(q['c'], (x, y))); o = q if math.dist(q['c'], (x, y)) < 5 else None
    b = t['building']; u = o['u'] if o else ''; h = o['h'] if o and o['h'] else None; src['hauteur' if h else 'estimée'] += 1
    if not h: h = float(t['building:levels']) * 2.9 if t.get('building:levels', '').isdigit() else 2.6 if a < 35 else 5.2
    et = t.get('amenity') == 'place_of_worship' or b in ('church', 'chapel')
    if et: k = 5
    elif b in ('garage', 'garages', 'shed') or a < 34 or (u == 'Annexe' and a < 90): k = 3
    elif b in ('industrial', 'retail', 'warehouse', 'commercial', 'hangar', 'sports_hall') or u in ('Industriel', 'Commercial et services', 'Sportif', 'Agricole') and a > 260: k = 2
    elif b in ('civic', 'school', 'train_station', 'public', 'townhall', 'office') or t.get('amenity') in ('townhall', 'school', 'post_office') or t.get('railway') == 'station': k = 4
    elif h >= 8.6 or b == 'apartments' or a > 420: k = 1 if h > 5 else 2
    else: k = 0
    if aire(r) < 0: r = r[::-1]
    B.append((int(y // 128), int(x // 128), k, min(60, max(2, h)), r, t))
B.sort(key=lambda b: b[:2]); T = Flux(); T.u(len(B)); x = y = 0
for _, _, k, h, r, t in B:
    T.u(k); T.u(round(h * 5)); T.u(len(r))
    for p in r: q = (round(p[0] * 5), round(p[1] * 5)); T.i(q[0] - x); T.i(q[1] - y); x, y = q
print(f'bâtiments : {len(B)}, {dict(src)}, genres {dict(C.Counter(b[2] for b in B))}, plus haut {max(b[3] for b in B):.1f} m')

# --- arbres et passages pour piétons
def points(L):
    L = sorted({(round(x * 2), round(y * 2)) for x, y in L if garde(x, y)}, key=lambda p: (p[1] // 128, p[0])); G = Flux(); G.u(len(L)); x = y = 0
    for p in L: G.i(p[0] - x); G.i(p[1] - y); x, y = p
    return G, len(L)
Ar = [xy(e['lat'], e['lon']) for e in E if e['type'] == 'node' and e.get('tags', {}).get('natural') == 'tree']
for e in E:
    if e['type'] == 'way' and e.get('tags', {}).get('natural') == 'tree_row' and e.get('geometry'):
        P = geom(e); r = 0
        for a, b in zip(P, P[1:]):
            l = math.dist(a, b)
            while r < l: Ar.append((a[0] + (b[0] - a[0]) * r / l, a[1] + (b[1] - a[1]) * r / l)); r += 8.5
            r -= l
arbres, na = points(Ar); pas, np = points([xy(e['lat'], e['lon']) for e in E if e['type'] == 'node' and e.get('tags', {}).get('highway') == 'crossing' and e['tags'].get('crossing') != 'unmarked'])
print('arbres', na, 'passages', np)

# --- lieux connus : équipements publics, pas les commerces
def genre(t):
    a, l = t.get('amenity'), t.get('leisure')
    if a == 'townhall': return 'mairie'
    if t.get('building') == 'train_station': return 'gare'
    if a == 'place_of_worship': return 'eglise'
    if a in ('school', 'college'): return 'ecole'
    if a in ('library', 'cinema', 'theatre', 'arts_centre', 'music_school') or t.get('tourism') == 'museum': return 'culture'
    if a in ('post_office', 'police', 'fire_station', 'community_centre', 'social_centre') or t.get('building') == 'civic': return 'service'
    if l in ('stadium', 'sports_centre', 'swimming_pool', 'marina', 'golf_course', 'horse_riding') or t.get('building') == 'sports_hall': return 'sport'
    if l in ('park', 'nature_reserve'): return 'parc'
L = {}
for e in E:
    t = e.get('tags', {}); g = t.get('name') and genre(t)
    if not g or t.get('access') == 'private': continue
    if e['type'] == 'node': p = xy(e['lat'], e['lon'])
    elif e['type'] == 'way' and e.get('geometry'): p = dansplus(geom(e))
    elif e['type'] == 'relation': R = anneaux(e.get('members', [])); p = dansplus(max(R, key=len)) if R else None
    else: p = None
    if p and dedans(commune, *p) and len(t['name']) < 60: L.setdefault(t['name'], [g, round(p[0], 1), round(p[1], 1)])
L = [[g, n, x, y] for n, (g, x, y) in sorted(L.items())]
print(len(L), 'lieux'); [print('  ', *l) for l in L]

cont = Flux(); x = y = 0; P = simplifier(commune + [commune[0]], 1.5)[:-1]; cont.u(1); cont.u(0); cont.u(len(P))
for p in P: q = (round(p[0] * 5), round(p[1] * 5)); cont.i(q[0] - x); cont.i(q[1] - y); x, y = q
J = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
t = f'''// Vaires-sur-Marne (77360), fabriqué par tools/vaires.py : ne pas modifier à la main.
// © les contributeurs d'OpenStreetMap, données sous licence ODbL (openstreetmap.org/copyright).
// Hauteurs des bâtiments : IGN, BD TOPO, Licence Ouverte Etalab.
export const VAIRES = {{
  nom: 'Vaires-sur-Marne', cadre: {J([round(X0), round(Y0), round(X1), round(Y1)])}, origine: {J([LAT0, LON0])},
  noms: {J(noms)},
  locales: {J([[rang[n], round(l)] for n, l in sorted(com.items())])},
  lieux: {J(L)},
  rues: '{F.t()}',
  pieds: '{pieds.t()}',
  rails: '{rails.t()}',
  clos: '{clos.t()}',
  sols: '{G.t()}',
  toits: '{T.t()}',
  arbres: '{arbres.t()}',
  passages: '{pas.t()}',
  contour: '{cont.t()}',
}};
'''
open(sortie, 'w').write(t); print(f'{len(t) / 1024:.0f} Ko')
