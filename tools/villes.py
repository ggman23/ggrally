#!/usr/bin/env python3
# Fabrique js/data/villes/<ville>.js : une vraie commune, rues, bâtiments, eau, rails et arbres.
#   python3 -I tools/villes.py <ville> <osm.json> <dossier des réponses de l'IGN> [js/data/villes/<ville>.js]
#   python3 -I tools/villes.py <ville> <osm.json> <dossier> alti      demande d'abord le relief des terrils, et l'écrit dans <dossier>/alti.json
# osm.json  : Overpass, « out body geom », sur le cadre de la ville (rues, bâtiments, eau, rails, occupation du sol, arbres, limites de la commune).
# IGN       : service WFS de la Géoplateforme, couche BDTOPO_V3:batiment (hauteur, nombre d'étages, usage), même cadre, fichiers ign-*.json.
# Sources : © les contributeurs d'OpenStreetMap, licence ODbL ; IGN, BD TOPO et RGE ALTI, Licence Ouverte Etalab.
import json, math, sys, glob, base64, collections as C

# nom, code postal, origine, cadre (ouest, nord, est, sud), limite administrative ; puis, selon la ville :
# marge (ce qu'on garde autour, en mètres), camps (campings : contour, entrée, piscines), nord (on coupe la commune à cette latitude), abords (rues et lieux d'à côté comptés aussi), petit (surface minimale d'un bâtiment)
VILLES = {
    'vaires': dict(nom='Vaires-sur-Marne', cp='77360', o=(48.8703, 2.6332), cadre=(2.6030, 48.8850, 2.6630, 48.8560), rel=402741),
    'meudon': dict(nom='Meudon-la-Forêt', cp='92360', o=(48.7880, 2.2290), cadre=(2.2020, 48.8010, 2.2570, 48.7770), rel=31341, nord=48.7972, marge=230),
    'monts': dict(nom='Saint-Jean-de-Monts', cp='85160', o=(46.7895, -2.0650), cadre=(-2.1340, 46.8240, -2.0220, 46.7600), rel=156340, petit=15, marge=700, camps=True),
    'ndm': dict(nom='Notre-Dame-de-Monts', cp='85690', o=(46.8310, -2.1300), cadre=(-2.1600, 46.8690, -2.0700, 46.8060), rel=156334, petit=15, marge=700, camps=True),
    'calonne': dict(nom='Calonne-Ricouart', cp='62470', o=(50.4887, 2.4862), cadre=(2.4545, 50.5010, 2.5180, 50.4765), rel=1149574),
    'auchel': dict(nom='Auchel', cp='62260', o=(50.5080, 2.4690), cadre=(2.4370, 50.5300, 2.4945, 50.4915), rel=1121033),
    'monce': dict(nom='Moncé-en-Belin', cp='72230', o=(47.8950, 0.1990), cadre=(0.1495, 47.9255, 0.2420, 47.8675), rel=107387),
    'monchy': dict(nom='Monchy-Cayeux', cp='62134', o=(50.4370, 2.2740), cadre=(2.2280, 50.4500, 2.3080, 50.4180), rel=2915664, marge=1500, abords=True),
}
ville, osm, ign = sys.argv[1:4]; sortie = (sys.argv + [f'js/data/villes/{ville}.js'])[4]; VI = VILLES[ville]
E = json.load(open(osm))['elements']
LAT0, LON0 = VI['o']
KY = 111132.0; KX = 111320.0 * math.cos(math.radians(LAT0))
W, N, EST, S = VI['cadre']          # cadre des données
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

commune = max(anneaux([m for m in next(e for e in E if e['type'] == 'relation' and e['id'] == VI['rel'])['members'] if m.get('role') == 'outer']), key=len)
if 'nord' in VI:          # un quartier : la commune, coupée par une latitude
    y0 = xy(VI['nord'], LON0)[1]; Q = []
    for a, b in zip(commune, commune[1:] + commune[:1]):
        if a[1] >= y0: Q.append(a)
        if (a[1] >= y0) != (b[1] >= y0): Q.append((a[0] + (b[0] - a[0]) * (y0 - a[1]) / (b[1] - a[1]), y0))
    commune = Q
def bord(x, y): return min(dseg(x, y, commune[i - 1], commune[i]) for i in range(len(commune)))
MARGE = VI.get('marge', 190)
def ici(x, y): return dedans(commune, x, y) or (VI.get('abords', False) and garde(x, y))   # compte pour cette ville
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
CL = {'motorway': 0, 'motorway_link': 0, 'trunk': 0, 'trunk_link': 0, 'primary': 0, 'primary_link': 0, 'secondary': 1, 'secondary_link': 1, 'tertiary': 2, 'tertiary_link': 2, 'busway': 2, 'residential': 3, 'unclassified': 3, 'living_street': 4, 'pedestrian': 4, 'service': 5, 'track': 6}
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
    if t.get('tunnel') == 'yes' and sum(math.dist(p, q) for p, q in zip(geom(e), geom(e)[1:])) > 150: continue   # une autoroute sous la ville n'est pas une rue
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
    if a['nom'] and any(ici(*p) for p in a['p']): com[a['nom']] += sum(math.dist(p, q) for p, q in zip(a['p'], a['p'][1:]))
print(f'rues : {len(A)} tronçons, {len(no)} carrefours, {long / 1000:.1f} km, {len(noms)} noms dont {len(com)} dans la commune ; {len(perdu)} tronçons isolés écartés')

# --- chemins à pied, rails : pour l'œil
for t, R in list(objets(lambda t: t.get('man_made') == 'pier' and t.get('area') == 'yes')):   # une jetée dessinée en surface : on en garde l'axe
    a, b = max(((p, q) for p in R[0] for q in R[0]), key=lambda c: math.dist(*c))
    if math.dist(a, b) > 60: E.append({'type': 'way', 'tags': {'highway': 'jetee'}, 'geometry': [{'lon': LON0 + p[0] / KX, 'lat': LAT0 - p[1] / KY} for p in (a, b)]})
def lignes(ok, e=0.3):
    G = Flux(); L = []
    for w in E:
        t = w.get('tags', {})
        if w['type'] != 'way' or not w.get('geometry') or (k := ok(t)) is None: continue
        P = geom(w); run = []
        for p in P + [None]:
            if p and (k == 3 or garde(*p)): run.append(p)
            else:
                if len(run) > 1: L.append((k, simplifier(run, e)))
                run = []
    G.u(len(L)); x = y = 0
    for k, P in L:
        G.u(k); G.u(len(P))
        for p in P: q = (round(p[0] * 5), round(p[1] * 5)); G.i(q[0] - x); G.i(q[1] - y); x, y = q
    return G, L
pieds, Lp = lignes(lambda t: None if t.get('footway') in ('sidewalk', 'crossing') or t.get('tunnel') else {'footway': 0, 'path': 1, 'cycleway': 2, 'jetee': 3}.get(t.get('highway')))
rails, Lr = lignes(lambda t: 0 if t.get('railway') == 'rail' and not t.get('tunnel') else 1 if t.get('railway') == 'disused' else None, 0.1)
clos, Lc = lignes(lambda t: {'hedge': 0, 'wall': 1, 'fence': 2}.get(t.get('barrier')))
print(f'chemins {len(Lp)}, voies ferrées {len(Lr)}, clôtures {len(Lc)}')

# --- campings et aires de camping-cars : le contour, et l'entrée, là où l'allée quitte la rue
CAMP = ('camp_site', 'caravan_site'); camps = []
for e in E if VI.get('camps') else []:
    t = e.get('tags', {})
    if t.get('tourism') not in CAMP or e['type'] == 'node': continue
    R = [r[:-1] if r[0] == r[-1] else r for r in ([geom(e)] if e['type'] == 'way' else anneaux([m for m in e['members'] if m.get('role') != 'inner']))]; R = [r for r in R if len(r) > 2 and abs(aire(r)) > 400]
    if not R or not any(garde(*p) for r in R for p in r): continue
    nom = t.get('name', '').replace('\'', '’' if '’' in t.get('name', '') else '\''); aire_cc = t['tourism'] == 'caravan_site' and abs(aire(R[0])) < 6000
    if nom and not any(m in nom.lower() for m in ('camping', 'aire ')): nom = ('Aire de camping-cars, ' if aire_cc else 'Camping ') + nom
    nom = nom.replace('Camping Car', 'camping-cars').replace('Camping-Cars', 'camping-cars')
    if nom.startswith('Aire'): nom = nom.split(' Place ')[0].split(' Saint-Jean')[0].split(', Notre')[0]
    camps.append({'nom': nom, 'R': R})
def entree(c):            # parmi les allées qui traversent la clôture, celle qui touche la vraie rue la plus proche ; on vise quinze mètres plus loin
    b = None
    for a in A:
        for r in c['R']:
            I = [dedans(r, *p) for p in a['p']]
            for k in range(1, len(I)):
                if I[k] == I[k - 1]: continue
                q = a['p'][k] if not I[k] else a['p'][k - 1]; d = min((math.dist(q, s) for o in A if o['c'] < 5 for s in o['p'] if abs(s[0] - q[0]) < 400 and abs(s[1] - q[1]) < 400), default=400) + (0 if a['c'] == 5 else 30)
                if b and d >= b[0]: continue
                D = a['p'][k:] if I[k] else a['p'][:k][::-1]; x, y = D[0]; m = 0
                for u, v in zip(D, D[1:]):
                    l = math.dist(u, v) or 1; f = min(1, (16 - m) / l); x, y = u[0] + (v[0] - u[0]) * f, u[1] + (v[1] - u[1]) * f; m += l
                    if m >= 16: break
                b = (d, x, y)
    if b: return b[1:]
    L = [p for a in A if a['c'] < 6 for p in a['p']]; return min(L, key=lambda p: min(dseg(*p, r[i - 1], r[i]) for r in c['R'] for i in range(len(r))))

# --- occupation du sol : classe, puis anneaux (pair-impair)
def sol(t):
    if t.get('bassin'): return 12
    if t.get('tourism') in CAMP and VI.get('camps'): return 3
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
    if l == 'landfill' or t.get('man_made') == 'spoil_heap': return 11
    return None
ordre = [11, 4, 1, 3, 2, 5, 8, 10, 7, 6, 9, 12]; Z = []
if camps:                 # les piscines des campings, et les grandes ailleurs
    for e in E:
        t = e.get('tags', {})
        if t.get('leisure') == 'swimming_pool' and e['type'] == 'way' and e.get('geometry') and (abs(aire(P := geom(e))) > 90 or any(dedans(r, *P[0]) for c in camps for r in c['R'])): t['bassin'] = 1
# la mer : le trait de côte d'OpenStreetMap, l'eau à sa droite ; on la prend à marée basse, plages découvertes
cotes = [geom(e) for e in E if e['type'] == 'way' and e.get('tags', {}).get('natural') == 'coastline']
if cotes:
    while len(cotes) > 1:
        a = cotes.pop(0); k = next((i for i, c in enumerate(cotes) if c[0] == a[-1]), None)
        if k is not None: cotes[k] = a + cotes[k][1:]
        else: cotes.append(a)
    cote = cotes[0]; PAS = 4; gx, gy = cote[0][0] - 800, cote[0][1] - 800; mer = [cote[-1], (cote[-1][0], cote[-1][1] + 900), (cote[0][0] - 700, cote[-1][1] + 900), (cote[0][0] - 700, cote[0][1])] + cote
    nw = int((cote[-1][0] + 200 - gx) / PAS); nh = int((cote[-1][1] + 1100 - gy) / PAS); M = [bytearray(nw) for _ in range(nh)]
    def remplir(R, v):
        for j in range(nh):
            y = gy + j * PAS + .01; X = sorted((b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] for P in R for a, b in zip(P, P[1:] + P[:1]) if (a[1] > y) != (b[1] > y))
            for a, b in zip(X[::2], X[1::2]):
                for i in range(max(0, math.ceil((a - gx) / PAS)), min(nw - 1, int((b - gx) / PAS)) + 1): M[j][i] = v
    remplir([mer], 1)
    for t, R in objets(lambda t: t.get('natural') == 'beach'): remplir([R[0]], 0)
    vu = set(); taches = []      # la plus grande étendue d'un seul tenant, et son contour
    for j0 in range(0, nh, 9):
        for i0 in range(0, nw, 9):
            if not M[j0][i0] or (i0, j0) in vu: continue
            g = {(i0, j0)}; P = [(i0, j0)]
            while P:
                i, j = P.pop()
                for q in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
                    if 0 <= q[0] < nw and 0 <= q[1] < nh and M[q[1]][q[0]] and q not in g: g.add(q); P.append(q)
            vu |= g; taches.append(g)
    g = max(taches, key=len); suite = {}
    for i, j in g:               # arêtes orientées autour des cases pleines
        for (di, dj), a, b in (((0, -1), (0, 0), (1, 0)), ((1, 0), (1, 0), (1, 1)), ((0, 1), (1, 1), (0, 1)), ((-1, 0), (0, 1), (0, 0))):
            if (i + di, j + dj) not in g: suite.setdefault((i + a[0], j + a[1]), []).append((i + b[0], j + b[1]))
    anneau = []
    while suite:
        p = next(iter(suite)); r = [p]
        while p in suite:
            L = suite[p]; q = L.pop(); p0 = p
            if not L: del suite[p]
            p = q; r.append(p)
        if len(r) > len(anneau): anneau = r
    O = [(gx + (i - .5) * PAS, gy + (j - .5) * PAS) for i, j in anneau[:-1]]; n = len(O); LI = 9   # la grille laisse des marches : on les lisse
    O = [(sum(O[(q + d) % n][0] for d in range(-LI, LI + 1)) / (2 * LI + 1), sum(O[(q + d) % n][1] for d in range(-LI, LI + 1)) / (2 * LI + 1)) for q in range(n)]; mer = simplifier(O + O[:1], .7)[:-1]; print(f'mer : {len(g) * PAS * PAS / 1e4:.0f} ha, {len(mer)} points')
    Z.append((ordre.index(9), -1e12, 9, {}, [mer]))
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
    if len(r) < 3 or a < VI.get('petit', 7): continue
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
    if l in ('stadium', 'sports_centre', 'swimming_pool', 'marina', 'golf_course', 'horse_riding', 'water_park') or t.get('building') == 'sports_hall': return 'sport'
    if l in ('park', 'nature_reserve'): return 'parc'
    if t.get('natural') == 'beach': return 'plage'
    if t.get('place') in ('hamlet', 'isolated_dwelling') and not t.get('highway'): return 'hameau'
    if t.get('man_made') == 'windmill': return 'moulin'
    if t.get('tourism') == 'viewpoint': return 'vue'
    if 'erril' in t['name'] and (t.get('landuse') == 'landfill' or t.get('man_made') == 'spoil_heap') and 'ncien' not in t['name']: return 'terril'
    if t.get('historic') == 'memorial' and t['name'].startswith('Puits'): return 'puits'
L = {}
for e in E:
    t = e.get('tags', {}); g = t.get('name') and genre(t)
    if not g or t.get('access') == 'private': continue
    if e['type'] == 'node': p = xy(e['lat'], e['lon'])
    elif e['type'] == 'way' and e.get('geometry'): p = dansplus(geom(e))
    elif e['type'] == 'relation': R = anneaux(e.get('members', [])); p = dansplus(max(R, key=len)) if R else None
    else: p = None
    if t.get('amenity') == 'post_office' and 'oste' not in t['name']: t = {**t, 'name': 'La Poste'}
    if p and (ici(*p) or g in ('plage', 'vue') and garde(*p)) and len(t['name']) < 60: L.setdefault(t['name'], [g, round(p[0], 1), round(p[1], 1)])
if not any(v[0] == 'gare' for v in L.values()):   # une halte sans bâtiment à son nom
    for e in E:
        t = e.get('tags', {})
        if e['type'] == 'node' and t.get('railway') in ('station', 'halt') and ici(*(p := xy(e['lat'], e['lon']))): L.setdefault('Gare de ' + t['name'] if t['name'][0] not in 'AEIOUÉH' else "Gare d'" + t['name'], ['gare', round(p[0], 1), round(p[1], 1)])
for c in camps:
    c['e'] = entree(c); i = dansplus(c['R'][0])
    if c['nom'] and garde(*i): L.setdefault(c['nom'], ['camping', round(c['e'][0], 1), round(c['e'][1], 1)])
for e in E if camps else []:   # une ferme ou un petit camping relevés par un simple point
    t = e.get('tags', {})
    if e['type'] == 'node' and t.get('tourism') in CAMP and t.get('name') and ici(*(p := xy(e['lat'], e['lon']))): n = t['name'] if 'amping' in t['name'] else 'Camping ' + t['name']; L.setdefault(n, ['camping', round(p[0], 1), round(p[1], 1)])
L = [[g, n, x, y] for n, (g, x, y) in sorted(L.items())]
print(len(L), 'lieux'); [print('  ', *l) for l in L]

# --- terrils : leur vraie forme, d'après le modèle de terrain de l'IGN, en mètres au-dessus de leur pied
PT = 12; tas = []
for e in E:
    t = e.get('tags', {})
    if e['type'] != 'way' or not e.get('geometry') or 'erril' not in t.get('name', '') and t.get('man_made') != 'spoil_heap' or 'ncien' in t.get('name', '') or t.get('highway'): continue
    P = geom(e)
    if len(P) < 5 or P[0] != P[-1] or not any(garde(*p) for p in P): continue
    P = P[:-1]; tas.append((e['id'], P, round(min(p[0] for p in P)) - PT, round(min(p[1] for p in P)) - PT, int((max(p[0] for p in P) - min(p[0] for p in P)) / PT) + 4, int((max(p[1] for p in P) - min(p[1] for p in P)) / PT) + 4))
if sortie == 'alti':
    import subprocess, time
    out = {}
    for id, P, x0, y0, n, m in tas:
        Q = [(x0 + i * PT, y0 + j * PT) for j in range(m) for i in range(n)]; z = []
        for k in range(0, len(Q), 150):
            u = 'https://data.geopf.fr/altimetrie/1.0/calcul/alti/rest/elevation.json?resource=ign_rge_alti_wld&zonly=true&delimiter=|&lon=' + '|'.join(f'{LON0 + x / KX:.6f}' for x, y in Q[k:k + 150]) + '&lat=' + '|'.join(f'{LAT0 - y / KY:.6f}' for x, y in Q[k:k + 150])
            z += json.loads(subprocess.run(['curl', '-sS', '-g', '-m', '40', '--retry', '3', '-A', 'city-import/1.0', u], capture_output=True, text=True, check=True).stdout)['elevations']; time.sleep(.15)
        out[str(id)] = z; print(id, n, m, min(z), max(z), flush=True)
    json.dump(out, open(ign + '/alti.json', 'w')); sys.exit()
monts = Flux(); nt = 0
if tas:
    AL = json.load(open(ign + '/alti.json')); monts.u(len(tas))
    for id, P, x0, y0, n, m in tas:
        z = AL[str(id)]; at = lambda x, y: z[max(0, min(m - 1, round((y - y0) / PT))) * n + max(0, min(n - 1, round((x - x0) / PT)))]
        B2 = [(p[0] + (q[0] - p[0]) * k / 4, p[1] + (q[1] - p[1]) * k / 4) for p, q in zip(P, P[1:] + P[:1]) for k in range(4)]; B2 = [(x, y, at(x, y)) for x, y in B2]; H2 = []
        for j in range(m):
            for i in range(n):
                x, y = x0 + i * PT, y0 + j * PT
                if not dedans(P, x, y): H2.append(0); continue
                w = [(1 / ((x - a) ** 2 + (y - b) ** 2 + 30), c) for a, b, c in B2]; pied = sum(a * c for a, c in w) / sum(a for a, c in w); H2.append(max(0, z[j * n + i] - pied) * min(1, min(dseg(x, y, P[k - 1], P[k]) for k in range(len(P))) / 10))
        monts.i(x0); monts.i(y0); monts.u(n); monts.u(m); [monts.u(round(h * 2)) for h in H2]; nt += 1; print(f'terril {id} : {max(H2):.0f} m de haut')

Cp = Flux(); Cp.u(sum(len(c['R']) for c in camps)); x = y = 0
for c in camps:
    for r in c['R']:
        k = next((i + 1 for i, l in enumerate(L) if l[1] == c['nom']), 0); Cp.u(k); Cp.u(len(nc) if (nc := c['nom'].encode()) and not k else 0); [Cp.u(v) for v in (nc if not k else b'')]
        q = (round(c['e'][0] * 2), round(c['e'][1] * 2)); Cp.i(q[0] - x); Cp.i(q[1] - y); x, y = q; r = simplifier(r + [r[0]], 0.9)[:-1]; Cp.u(len(r))
        for p in r: q = (round(p[0] * 2), round(p[1] * 2)); Cp.i(q[0] - x); Cp.i(q[1] - y); x, y = q
print(len(camps), 'campings')
cont = Flux(); x = y = 0; P = simplifier(commune + [commune[0]], 1.5)[:-1]; cont.u(1); cont.u(0); cont.u(len(P))
for p in P: q = (round(p[0] * 5), round(p[1] * 5)); cont.i(q[0] - x); cont.i(q[1] - y); x, y = q
J = lambda v: json.dumps(v, ensure_ascii=False, separators=(',', ':'))
t = f'''// {VI['nom']} ({VI['cp']}), fabriqué par tools/villes.py : ne pas modifier à la main.
// © les contributeurs d'OpenStreetMap, données sous licence ODbL (openstreetmap.org/copyright).
// Hauteurs des bâtiments{' et relief des terrils' if nt else ''} : IGN, BD TOPO{' et RGE ALTI' if nt else ''}, Licence Ouverte Etalab.
export const RELEVE = {{
  nom: '{VI['nom']}', cadre: {J([round(X0), round(Y0), round(X1), round(Y1)])}, origine: {J([LAT0, LON0])},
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
  contour: '{cont.t()}',{f"""{chr(10)}  monts: '{monts.t()}',""" if nt else ''}{f"""{chr(10)}  camps: '{Cp.t()}',""" if camps else ''}
}};
'''
open(sortie, 'w').write(t); print(f'{len(t) / 1024:.0f} Ko')
