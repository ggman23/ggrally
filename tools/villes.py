#!/usr/bin/env python3
# Fabrique js/data/villes/<ville>.js : une vraie commune, rues, bâtiments, eau, rails et arbres.
#   python3 -I tools/villes.py <ville> <osm.json> <dossier des réponses de l'IGN> [js/data/villes/<ville>.js]
#   python3 -I tools/villes.py <ville> <osm.json> <dossier> alti      demande d'abord le relief des terrils, et l'écrit dans <dossier>/alti.json
# osm.json  : Overpass, « out body geom », sur le cadre de la ville (rues, bâtiments, eau, rails, occupation du sol, arbres, limites de la commune).
# IGN       : service WFS de la Géoplateforme, couche BDTOPO_V3:batiment (hauteur, nombre d'étages, usage), même cadre, fichiers ign-*.json.
# Sources : © les contributeurs d'OpenStreetMap, licence ODbL ; IGN, BD TOPO et RGE ALTI, Licence Ouverte Etalab.
import json, math, re, sys, glob, base64, collections as C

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
# Les grandes villes du monde : pas de commune, un cadre ; les hauteurs d'OpenStreetMap (hauteur, étages, sinon celle des voisins), et de l'IGN en France quand le dossier en contient.
# poly : le contour, quand ce n'est pas tout le cadre ; tunnels : les noms des longs tunnels à garder ; desserte : où garder les voies sans nom ; larges : demi-largeur de certaines rues
# h : hauteur courante, e : hauteur d'un étage, bloc : surface jusqu'où l'on réunit les maisons mitoyennes, max : plafond des hauteurs, renom : des noms de lieux à changer, ou à écarter (None)
def M(nom, pays, cadre, h=18, e=3.2, bloc=700, **x): o, n, l, s = cadre; return dict(nom=nom, cp=pays, o=(round((n + s) / 2, 4), round((o + l) / 2, 4)), cadre=tuple(cadre), monde=True, marge=x.pop('marge', 0), petit=24, h=h, e=e, bloc=bloc, max=x.pop('max', 90), **x)
VILLES.update({
    'paris': M('Paris', 'France', (2.2840, 48.8765, 2.3540, 48.8500), 19),
    'lemansv': M('Le Mans', '72000', (0.1500, 48.0205, 0.2560, 47.9060), 7, 2.9, 420, large=True, commune=True, circuits=True, marge=190,
        renom={'Choeur de guitare': None, 'Scène de jazz + chorus': None, 'Vidéo publique du projet achéologique': None, 'École de batterie': None, 'Exposition': None, 'Salle du Conseil / Forum': None, 'Bâtiment principal': None, 'Conservatoire de musique - Annexe': None, 'Annexe du conservatoire (orchestre)': None, "L'élastique à musique": None, 'Princesse Cascarabia': None, 'Rosace nord de la cathédrale Saint-Julien': None, 'Petit gymnase': None, 'Chapelle de saint louis le mans': None, 'Police nationale': None, 'Multi-Accueil Atlas': None, 'Local Maryse Bastié': None, 'CBM': None, 'JALT': None, 'Parc de la résidence verte': None, 'Le Hangar - Cool kids club': None, 'Lycée Saint-Charles (annexe)': None, 'ZAC de la Rivière': None, 'Pianotes': None, 'Salle du Royaume des Témoins de Jéhovah': None, 'Centre sportif': None, 'Le châpiteau': None, 'Région 24 Heures du Mans': None, 'Antarès': None, 'Le Mans Gare Nord': 'Gare du Mans, côté nord', 'Le Mans Gare Sud': 'Gare du Mans, côté sud', 'Palais des comtes du Maine': 'Mairie du Mans', 'Musée Jean-Claude-Boulard / Carré Plantagenêt': 'Musée du Carré Plantagenêt', "Les Cinéastes / Cinéma d'art & d'essai": 'Cinéma Les Cinéastes', 'Eglise protestante Baptiste': 'Église baptiste', 'M24 - Musée du Sport Automobile': 'Musée des 24 Heures', "Théâtre Paul-Scarron / Théâtre de l'Éphémère": 'Théâtre Paul-Scarron', 'Lycée Polyvalent Gabriel Touchard - Washington': 'Lycée Touchard-Washington', 'Église Panorama': 'Église du Panorama', 'Collège privé Maupertuis-St Benoit': 'Collège Maupertuis Saint-Benoît'},
        larges={'Ligne Droite des Hunaudières': 4.4, 'Route de Mulsanne': 4.2}, poly=[(0.183, 48.015), (0.214, 48.015), (0.222, 48.006), (0.225, 47.99), (0.225, 47.97), (0.233, 47.962), (0.256, 47.943), (0.256, 47.9062), (0.2378, 47.9062), (0.2377, 47.8953), (0.2357, 47.8958), (0.2317, 47.8958), (0.2307, 47.9021), (0.2297, 47.9047), (0.2287, 47.9099), (0.2277, 47.9114), (0.2267, 47.9119), (0.2257, 47.918), (0.2227, 47.9182), (0.2217, 47.9186), (0.2197, 47.9224), (0.2158, 47.9214), (0.2148, 47.9199), (0.2138, 47.9197), (0.2108, 47.9179), (0.2088, 47.9159), (0.2078, 47.9157), (0.2058, 47.9169), (0.2038, 47.9172), (0.2008, 47.9167), (0.1969, 47.9166), (0.1959, 47.9161), (0.1919, 47.9125), (0.1899, 47.9118), (0.1889, 47.9088), (0.1859, 47.9072), (0.1849, 47.9074), (0.1829, 47.9068), (0.1809, 47.9069), (0.1799, 47.9073), (0.1789, 47.9089), (0.1779, 47.9088), (0.177, 47.9076), (0.175, 47.9071), (0.169, 47.9106), (0.168, 47.9102), (0.168, 47.942), (0.179, 47.956), (0.183, 47.975)]),
    'londres': M('Londres', 'Royaume-Uni', (-0.1560, 51.5160, -0.0720, 51.4970), 17),
    'newyork': M('New York', 'États-Unis', (-74.0060, 40.7720, -73.9640, 40.7390), 30, 3.5, 900, max=130),
    'amsterdam': M('Amsterdam', 'Pays-Bas', (4.8740, 52.3820, 4.9160, 52.3560), 13, 3, 260),
    'rome': M('Rome', 'Italie', (12.4490, 41.9130, 12.5000, 41.8830), 18, 3.5),
    'berlin': M('Berlin', 'Allemagne', (13.3480, 52.5260, 13.4170, 52.5050), 20),
    'madridv': M('Madrid', 'Espagne', (-3.7200, 40.4290, -3.6800, 40.4040), 19),
    'lisbonne': M('Lisbonne', 'Portugal', (-9.1600, 38.7290, -9.1240, 38.7040), 14, 3, 500),
    'bruxelles': M('Bruxelles', 'Belgique', (4.3380, 50.8580, 4.3960, 50.8340), 14, 3.2, 500),
    'vienne': M('Vienne', 'Autriche', (16.3520, 48.2190, 16.3990, 48.1960), 21, 3.6),
    'prague': M('Prague', 'Tchéquie', (14.3960, 50.0940, 14.4380, 50.0720), 17, 3.4, 600),
    'athenes': M('Athènes', 'Grèce', (23.7130, 37.9870, 23.7480, 37.9630), 17, 3.1, 500),
    'budapestv': M('Budapest', 'Hongrie', (19.0300, 47.5170, 19.0800, 47.4930), 20, 3.8),
    'copenhague': M('Copenhague', 'Danemark', (12.5580, 55.6950, 12.6060, 55.6690), 17),
    'stockholm': M('Stockholm', 'Suède', (18.0480, 59.3390, 18.0960, 59.3160), 19),
    'tokyo': M('Tokyo', 'Japon', (139.7420, 35.6890, 139.7720, 35.6560), 26, 3.5, 500, max=130),
    'washington': M('Washington', 'États-Unis', (-77.0540, 38.9060, -77.0030, 38.8820), 20, 3.5),
    'lecaire': M('Le Caire', 'Égypte', (31.2200, 30.0560, 31.2650, 30.0270), 18, 3.1),
    'dakar': M('Dakar', 'Sénégal', (-17.4520, 14.6900, -17.4220, 14.6580), 10, 3.1, 500, large=True),
    'rabat': M('Rabat', 'Maroc', (-6.8480, 34.0320, -6.8130, 34.0050), 11, 3.1, 500, large=True),
    'buenosaires': M('Buenos Aires', 'Argentine', (-58.3960, -34.5950, -58.3620, -34.6190), 24, 3, large=True),
    'mexicov': M('Mexico', 'Mexique', (-99.1720, 19.4400, -99.1290, 19.4180), 12, 3.2, large=True),
    'ottawa': M('Ottawa', 'Canada', (-75.7200, 45.4340, -75.6840, 45.4110), 14, 3.3),
    'seoul': M('Séoul', 'Corée du Sud', (126.9650, 37.5810, 126.9960, 37.5530), 14, 3.5, 400, max=110),
    'delhi': M('New Delhi', 'Inde', (77.1960, 28.6360, 77.2360, 28.6080), 9, 3.2, large=True),
    'singapourv': M('Singapour', 'Singapour', (103.8440, 1.3000, 103.8690, 1.2740), 26, 3.4, max=130),
    'pekin': M('Pékin', 'Chine', (116.3780, 39.9260, 116.4180, 39.8960), 9, 3.2),
    'canberra': M('Canberra', 'Australie', (149.1050, -35.2760, 149.1500, -35.3130), 9, 3.3, large=True),
    'dublin': M('Dublin', 'Irlande', (-6.2850, 53.3570, -6.2400, 53.3330), 12, 3.1, 400),
    'varsovie': M('Varsovie', 'Pologne', (20.9960, 52.2530, 21.0350, 52.2240), 18, 3.3, max=110),
    'moscou': M('Moscou', 'Russie', (37.5950, 55.7690, 37.6450, 55.7400), 17, 3.5, renom={'Pushkin Square': 'Place Pouchkine', 'Bolotnaya Square': 'Place Bolotnaïa', 'Ivan the Great Bell Tower': "Clocher d'Ivan le Grand", 'Aleksandrovskiy sad': 'Jardin Alexandre', 'Aquarium garden': "Jardin de l'Aquarium", 'Zaryadye park': 'Parc Zariadié', 'Tsar Bell': 'Tsar Kolokol', 'Tsar Cannon': 'Tsar Pouchka', 'Tainitsky Garden': 'Jardin Taïnitski', "Morozov's garden": None, 'Diamond Fund': 'Fonds des diamants', 'Yermolov Theatre': 'Théâtre Ermolova', 'Cathédrale Basile-le-Bienheureux': None, 'Iglesia de la Deposición del Manto de la Virgen': None, 'Cyrille et Methode': 'Monument à Cyrille et Méthode'}),
    'monacov': M('Monaco', 'Monaco', (7.4090, 43.7515, 7.4400, 43.7250), 22, 3.1, 500, max=130),
    'oslo': M('Oslo', 'Norvège', (10.7140, 59.9260, 10.7640, 59.9020), 18, 3.3, renom={'Det kongelige slott': 'Palais royal', 'Akershus slott': "Forteresse d'Akershus", 'Oslo rådhus': "Hôtel de ville d'Oslo", 'Oslo domkirke': "Cathédrale d'Oslo", 'Nationaltheatret': 'Théâtre national', 'Bislett stadion': 'Stade Bislett', 'Oslo Østbanestasjon (Oslo Ø)': None}),
    'hambourg': M('Hambourg', 'Allemagne', (9.9600, 53.5620, 10.0130, 53.5370), 19, 3.4, renom={'Finnische Seemannskirche': None}),
    'munich': M('Munich', 'Allemagne', (11.5440, 48.1550, 11.5990, 48.1270), 19, 3.4, renom={'München Hbf Gleis 27-36, Starnberger Bahnhof': None, 'Auf der Insel': None, 'Gedenkstein Alte Hauptsynagoge': None}),
    'barcelonev': M('Barcelone', 'Espagne', (2.1470, 41.4070, 2.1920, 41.3720), 19, 3.2, 900, max=130, renom={'Museu Eròtic de Barcelona': None, 'Museu de la Marihuana': None, 'Fountaine de Neptune': 'Fontaine de Neptune', 'Barcelona-Estació de França': None}),
    'porto': M('Porto', 'Portugal', (-8.6370, 41.1620, -8.5950, 41.1340), 12, 3, 500, renom={'Porto - São Bento': None, 'São Bento': None, 'Estação de São Bento': 'Gare de São Bento', 'Câmara Municipal do Porto': 'Hôtel de ville de Porto', 'Igreja e Torre dos Clérigos': None, 'Museu e Igreja da Misericórdia do Porto': None, 'Pinheiro bunya': None}),
    'milan': M('Milan', 'Italie', (9.1660, 45.4890, 9.2090, 45.4560), 21, 3.4, 900, max=130),
    'turin': M('Turin', 'Italie', (7.6620, 45.0800, 7.7040, 45.0500), 20, 3.5, 900),
    'naples': M('Naples', 'Italie', (14.2350, 40.8580, 14.2750, 40.8270), 20, 3.6, 900, renom={'Naples': None}),
    'marseille': M('Marseille', 'France', (5.3580, 43.3065, 5.4010, 43.2675), 15, 3.1, max=130),
    'lyon': M('Lyon', 'France', (4.8170, 45.7790, 4.8640, 45.7460), 19, 3.2, max=130, renom={'Hôtel de ville': 'Hôtel de ville de Lyon', 'Fourvière': None, 'Minimes - Théâtres romains': 'Théâtres romains', "Tête d'Or": None}),
    'toulouse': M('Toulouse', 'France', (1.4230, 43.6150, 1.4600, 43.5815), 13, 3.1),
    'nice': M('Nice', 'France', (7.2440, 43.7110, 7.2920, 43.6880), 18, 3.1),
    'nantes': M('Nantes', 'France', (-1.5760, 47.2270, -1.5330, 47.1990), 14, 3.1, max=120),
    'chicago': M('Chicago', 'États-Unis', (-87.6450, 41.9010, -87.6030, 41.8700), 36, 3.6, 900, max=150, renom={'Merchandise Mart CTA Station': 'Merchandise Mart', 'Van Buren Street Station': None, 'Bataan-Corregidor Memorial Bridge': None}),
    'losangeles': M('Los Angeles', 'États-Unis', (-118.2760, 34.0640, -118.2300, 34.0350), 11, 3.7, 900, max=140, renom={'Union Station': None, 'Japanese American National Museum': 'Little Tokyo'}),
    'sanfrancisco': M('San Francisco', 'États-Unis', (-122.4870, 37.8362, -122.3880, 37.7750), 10, 3.3, 500, max=150, tunnels={'Presidio Parkway'}, desserte=lambda lon, lat: lon < -122.4475 or lat > 37.8028 and lon < -122.4230, larges={'Golden Gate Bridge': 5.9}, renom={'Alcatraz Island': None, 'Chinatown / Him Mark Lai Branch Library': 'Chinatown', 'San Francisco 4th & King Street': 'Gare de 4th & King', 'Union Square/Market Street Station': None, "Sergeant John Macaulay Park": None, 'WWII Pacific War Memorial Hall': None, 'Presidio of San Francisco': 'Presidio', 'Théâtre Great Star': None},
        poly=[(-122.4870, 37.8362), (-122.3880, 37.8362), (-122.3880, 37.7750), (-122.4475, 37.7750), (-122.4475, 37.7862), (-122.4870, 37.7862)]),
    'houston': M('Houston', 'États-Unis', (-95.3850, 29.7700, -95.3440, 29.7420), 12, 3.8, 900, max=150, large=True, renom={"'Burp the Bayou' Red Button": 'Le bouton rouge du bayou', 'Houston': 'Gare Amtrak de Houston', 'HPL Express': None, 'Harris County Law Library': None, 'Houston City Hall Annex': None, 'George H. W. Bush': 'Statue de George H. W. Bush'}),
    'philadelphie': M('Philadelphie', 'États-Unis', (-75.1850, 39.9690, -75.1420, 39.9420), 13, 3.5, 700, max=140, renom={'William H. Gray III 30th Street Station': None, "Jeanne d'Arc": "Statue de Jeanne d'Arc"}),
    'dallas': M('Dallas', 'États-Unis', (-96.8200, 32.7960, -96.7830, 32.7690), 12, 3.8, 900, max=150, large=True, renom={'EBJ Union Station': None, 'Economy in Action': None, 'Dallas County Courthouse': 'Old Red Courthouse', 'Nathional Shrine Cathedral of Our Lady of Guadalupe': 'Cathédrale Notre-Dame de Guadalupe'}),
})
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

MONDE = VI.get('monde', False)
commune = [xy(b, a) for a, b in VI['poly']] if 'poly' in VI else [(X0, Y0), (X1, Y0), (X1, Y1), (X0, Y1)] if MONDE else max(anneaux([m for m in next(e for e in E if e['type'] == 'relation' and e['id'] == VI['rel'])['members'] if m.get('role') == 'outer']), key=len)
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
    if MONDE and 'poly' not in VI: return True
    k = (int(x // 20), int(y // 20))
    if k not in cache: cx, cy = k[0] * 20 + 10, k[1] * 20 + 10; cache[k] = dedans(commune, cx, cy) or bord(cx, cy) < MARGE
    return cache[k]

# le nom tel qu'on le lit en France : en français s'il existe, sinon en lettres latines
def latin(s): return bool(s) and all(ord(c) < 0x250 or 0x1E00 <= ord(c) < 0x2070 for c in s)
def nomme(t, lieu=False):
    if not MONDE: return t.get('name', '')
    for k in (['name:fr', 'name', 'int_name', 'name:en'] if lieu else ['name', 'int_name', 'name:en', 'name:fr', 'name:ja-Latn', 'name:ja_rm', 'name:ko-Latn', 'name:zh_pinyin', 'name:el-Latn', 'name:ar-Latn']):
        if latin(t.get(k, '')): return t[k].strip()
    return ''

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
if VI.get('circuits'): CL['raceway'] = 5   # les pistes se roulent aussi ; leur largeur est connue, on n'y touche plus
V = []
for e in E:
    t = e.get('tags', {}); h = t.get('highway')
    if e['type'] != 'way' or h not in CL or t.get('area') == 'yes' or t.get('service') in ('drive-through',): continue
    if h == 'raceway' and (t.get('sport') not in ('motor', 'karting') or 'lap penalty' in t.get('name', '')): continue
    if MONDE and (h == 'service' and (t.get('service') in ('driveway', 'parking_aisle', 'emergency_access') or t.get('access') in ('private', 'no') or t.get('tunnel')) or t.get('layer', '0').startswith('-') and h in ('service', 'pedestrian') or t.get('indoor') == 'yes'): continue
    c = CL[h]; un = t.get('oneway'); rond = t.get('junction') == 'roundabout'; sens = 1 if un in ('yes', '1') or rond else -1 if un == '-1' else 0; d = DEMI[c]
    if sens and not rond and c < 5: d = {0: 3.6, 1: 3.2, 2: 3.0}.get(c, 2.5)
    try: n = int(t.get('lanes', 0))
    except ValueError: n = 0
    if n > 2: d = max(d, n * 1.6)
    if t.get('service') in ('driveway', 'parking_aisle'): d = 2.0
    if h == 'raceway': d = 4.0 if t.get('sport') == 'karting' else 3.6 if re.search('[Pp]it', t.get('name', '')) else 5.6
    if h == 'service' and 'desserte' in VI and not t.get('name') and not VI['desserte'](e['geometry'][0]['lon'], e['geometry'][0]['lat']): continue
    d = VI.get('larges', {}).get(t.get('name'), d)
    if t.get('tunnel') == 'yes' and t.get('name') not in VI.get('tunnels', ()) and sum(math.dist(p, q) for p, q in zip(geom(e), geom(e)[1:])) > 150: continue   # une autoroute sous la ville n'est pas une rue
    V.append({'n': e['nodes'], 'p': geom(e), 'c': c, 's': sens, 'd': round(d * 10), 'fixe': h == 'raceway', 'nom': nomme(t) if h != 'busway' else '', 'f': (1 if t.get('bridge') else 0) | (2 if t.get('tunnel') else 0) | (4 if rond else 0) | (8 if t.get('service') in ('driveway', 'parking_aisle') or t.get('access') in ('private', 'no') else 0)})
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
# la vraie largeur d'une avenue n'est presque jamais relevée : on la déduit des façades, et de la chaussée d'à côté quand les deux sens sont séparés
if MONDE:
    FA = C.defaultdict(list); VO = C.defaultdict(list); tot0 = sum(a['d'] * 1. for a in A)
    for e in E:
        t = e.get('tags', {})
        if t.get('building') in (None, 'no', 'roof', 'construction') or t.get('layer', '0').startswith('-'): continue
        for r in ([geom(e)] if e['type'] == 'way' and e.get('geometry') else anneaux([m for m in e.get('members', []) if m.get('role') != 'inner']) if e['type'] == 'relation' else []):
            for p, q in zip(r, r[1:] + r[:1]):
                l = math.dist(p, q)
                for k in range(int(l / 3) + 1): x = p[0] + (q[0] - p[0]) * k * 3 / (l or 1); y = p[1] + (q[1] - p[1]) * k * 3 / (l or 1); FA[int(x // 12), int(y // 12)].append((x, y))
    def points_de(a, pas):
        r = pas / 2
        for p, q in zip(a['p'], a['p'][1:]):
            l = math.dist(p, q)
            while r < l: yield p[0] + (q[0] - p[0]) * r / l, p[1] + (q[1] - p[1]) * r / l, (q[0] - p[0]) / l, (q[1] - p[1]) / l; r += pas
            r -= l
    for n, a in enumerate(A):
        for x, y, u, v in points_de(a, 4): VO[int(x // 12), int(y // 12)].append((x, y, u, v, n))
    CAP = [86, 76, 64, 50, 42, 26, 17]
    for n, a in enumerate(A):
        if a['c'] > 5 or a['f'] & 2 or a['fixe']: continue
        L1, L2 = [], []
        for x, y, u, v in points_de(a, 7):
            i, j = int(x // 12), int(y // 12); m = o = 19.
            for di in (-1, 0, 1):
                for dj in (-1, 0, 1):
                    for p in FA.get((i + di, j + dj), ()):
                        if abs(p[0] - x) < m: m = min(m, math.hypot(p[0] - x, p[1] - y))
                    for p in VO.get((i + di, j + dj), ()):       # une autre chaussée, à peu près parallèle
                        if p[4] != n and abs(p[2] * u + p[3] * v) > .9 and abs((p[0] - x) * u + (p[1] - y) * v) < 4: o = min(o, abs((p[0] - x) * -v + (p[1] - y) * u))
            L1.append(m); L2.append(o if o > 2 else 19.)
        if not L1: continue
        L1.sort(); L2.sort(); m = L1[len(L1) // 5]; o = L2[len(L2) // 4]; cap = CAP[a['c']] * (.8 if a['s'] else 1)
        a['d'] = round(max(min(a['d'], (m - .5) * 10, 90), min(cap, (m - 2.6) * 10, (o / 2 + .1) * 10 if o < 18 else 999), 20))
    print(f"largeur moyenne {tot0 / len(A) / 5:.1f} m -> {sum(a['d'] for a in A) / len(A) / 5:.1f} m")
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
if MONDE:                 # les trottoirs des grandes villes sont relevés un par un : on ne garde que les allées des parcs
    parcs = [(min(p[0] for p in r), min(p[1] for p in r), max(p[0] for p in r), max(p[1] for p in r), r) for t, R in objets(lambda t: t.get('leisure') in ('park', 'garden')) for r in R[:1] if abs(aire(r)) > 9000]
    for e in E:
        t = e.get('tags', {})
        if e['type'] == 'way' and t.get('highway') in ('footway', 'path', 'cycleway'):
            P = geom(e) if e.get('geometry') else []; m = P[len(P) // 2] if P else (1e9, 1e9)
            if sum(math.dist(a, b) for a, b in zip(P, P[1:])) < 32 or not any(a < m[0] < c and b < m[1] < d and dedans(r, *m) for a, b, c, d, r in parcs): t['highway'] = 'aucun'
pieds, Lp = lignes(lambda t: None if t.get('footway') in ('sidewalk', 'crossing') or t.get('tunnel') else {'footway': 0, 'path': 1, 'cycleway': 2, 'jetee': 3}.get(t.get('highway')), 0.8 if MONDE else 0.3)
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
if cotes and MONDE:       # fleuves et rades au trait de côte en morceaux : une grille, le trait pour mur ; chaque étendue vote, l'eau est à droite du trait ; puis on suit les rives
    PAS = 5; gx, gy = X0, Y0; nw, nh = int((X1 - X0) / PAS), int((Y1 - Y0) / PAS); M = [bytearray(nw) for _ in range(nh)]; vote = []
    for c in cotes:
        for a, b in zip(c, c[1:]):
            l = math.dist(a, b)
            if not l: continue
            ux, uy = (b[0] - a[0]) / l, (b[1] - a[1]) / l
            for k in range(int(l / 2) + 1):
                x, y = a[0] + ux * min(l, k * 2), a[1] + uy * min(l, k * 2)
                for o, v in ((0, 0), (4, 0), (10, 1), (-7, -1)):
                    i, j = int((x - uy * o - gx) // PAS), int((y + ux * o - gy) // PAS)
                    if 0 <= i < nw and 0 <= j < nh:
                        if v: vote.append((i, j, v))
                        else: M[j][i] = 1
    voix = {}
    for i, j, v in vote:
        if M[j][i] != 1: voix[i, j] = voix.get((i, j), 0) + v
    for i0, j0 in list(voix):
        if M[j0][i0]: continue
        P = [(i0, j0)]; M[j0][i0] = 3; g = []; s = 0
        while P:
            i, j = P.pop(); g.append((i, j)); s += voix.get((i, j), 0)
            for u, v in ((i + 1, j), (i - 1, j), (i, j + 1), (i, j - 1)):
                if 0 <= u < nw and 0 <= v < nh and not M[v][u]: M[v][u] = 3; P.append((u, v))
        if s > 0:
            for i, j in g: M[j][i] = 2
    m = 14; M = [bytearray([l[0]] * m) + l + bytearray([l[-1]] * m) for l in [M[max(0, min(nh - 1, j))] for j in range(-m, nh + m)]]; gx -= m * PAS; gy -= m * PAS; nw += 2 * m; nh += 2 * m   # et l'eau continue un peu au-delà du cadre
    suite = {}; eau = lambda i, j: 0 <= i < nw and 0 <= j < nh and M[j][i] == 2
    for j in range(nh):
        for i in range(nw):
            if M[j][i] == 2:
                for (di, dj), a, b in (((0, -1), (0, 0), (1, 0)), ((1, 0), (1, 0), (1, 1)), ((0, 1), (1, 1), (0, 1)), ((-1, 0), (0, 1), (0, 0))):
                    if not eau(i + di, j + dj): suite.setdefault((i + a[0], j + a[1]), []).append((i + b[0], j + b[1]))
    An = []
    while suite:
        p = next(iter(suite)); r = [p]
        while p in suite:
            L = suite[p]; q = L.pop()
            if not L: del suite[p]
            p = q; r.append(p)
            if p == r[0]: break
        r = r[:-1]; n = len(r)
        if n < 24: continue
        O = [(gx + i * PAS, gy + j * PAS) for i, j in r]; O = [(sum(O[(q + d) % n][0] for d in range(-3, 4)) / 7, sum(O[(q + d) % n][1] for d in range(-3, 4)) / 7) for q in range(n)]; An.append(simplifier(O + O[:1], .9)[:-1])
    print(f'rades : {sum(v == 2 for l in M for v in l) * PAS * PAS / 1e4:.0f} ha, {len(An)} rives')
    if An: Z.append((ordre.index(9), -1e12, 9, {}, An))
elif cotes:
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
def metres(s):
    try: return float(str(s).replace(',', '.').split()[0].rstrip('m'))
    except (ValueError, IndexError): return 0
def dessus(r):            # la hauteur de l'IGN, s'il y en a une ici
    if not grille: return 0
    x, y = dansplus(r); return next((o['h'] for o in grille.get((int(x // 30), int(y // 30)), []) if o['h'] and dedans(o['r'], x, y)), 0)
def reunir():             # les maisons mitoyennes de même hauteur ne font plus qu'un contour : on efface les murs communs
    L = []; coin = {}
    for e in E:
        t = e.get('tags', {}); b = t.get('building')
        if b in (None, 'no', 'roof', 'carport', 'construction') or t.get('layer', '0').startswith('-') or t.get('location') == 'underground': continue
        for r in ([geom(e)] if e['type'] == 'way' and e.get('geometry') else anneaux([m for m in e.get('members', []) if m.get('role') != 'inner']) if e['type'] == 'relation' else []):
            if r[0] == r[-1]: r = r[:-1]
            r = [(round(x, 2), round(y, 2)) for x, y in r]; r = [p for i, p in enumerate(r) if p != r[i - 1]]
            if len(r) < 3 or abs(aire(r)) < 6: continue
            if aire(r) < 0: r.reverse()
            x = sum(p[0] for p in r) / len(r); y = sum(p[1] for p in r) / len(r)
            if not garde(x, y): continue
            h = metres(t.get('height', 0)) or dessus(r) or metres(t.get('building:levels', 0)) * VI['e'] + (1.5 if t.get('building:levels') else 0)
            L.append({'r': r, 'a': aire(r), 'h': h, 't': t, 'c': (x, y), 's': bool(h)})
    G2 = C.defaultdict(list)
    for o in L:
        if o['s']: G2[int(o['c'][0] // 60), int(o['c'][1] // 60)].append(o['h'])
    for o in L:           # hauteur inconnue : celle des voisins, sinon celle de la ville ; un petit bâtiment reste bas
        src['hauteur' if o['s'] else 'estimée'] += 1
        if o['s']: continue
        i, j = int(o['c'][0] // 60), int(o['c'][1] // 60); V = sorted(h for u in (-1, 0, 1) for v in (-1, 0, 1) for h in G2.get((i + u, j + v), [])); m = V[len(V) // 2] if len(V) > 2 else VI['h']; g = ((o['a'] * 7.3) % 1 - .5) * .22 + 1
        o['h'] = 3.4 if o['a'] < 40 else min(m, 8) if o['a'] < 90 else min(m, 40) * g
    seul = lambda o: o['t'].get('amenity') == 'place_of_worship' or o['t'].get('building') in ('church', 'cathedral', 'chapel', 'mosque', 'temple') or o['t'].get('wikidata') or o['t'].get('tourism') or o['h'] > 45
    for n, o in enumerate(L):
        for a, b in zip(o['r'], o['r'][1:] + o['r'][:1]): coin[a, b] = n
    pere = list(range(len(L))); tot = [o['a'] for o in L]; haut = [(o['h'], o['h']) for o in L]
    def chef(i):
        while pere[i] != i: pere[i] = pere[pere[i]]; i = pere[i]
        return i
    for (a, b), n in sorted(coin.items(), key=lambda c: -math.dist(*c[0])):
        m = coin.get((b, a))
        if m is None or seul(L[n]) or seul(L[m]): continue
        p, q = chef(n), chef(m)
        if p == q or tot[p] + tot[q] > VI['bloc']: continue
        u = (min(haut[p][0], haut[q][0]), max(haut[p][1], haut[q][1]))
        if u[1] - u[0] > 3.6: continue
        pere[q] = p; tot[p] += tot[q]; haut[p] = u
    gr = C.defaultdict(list)
    for n in range(len(L)): gr[chef(n)].append(n)
    for g in gr.values():
        o = max((L[n] for n in g), key=lambda o: o['a'])
        if len(g) == 1: yield o['t'], o['r'], o['h']; continue
        A = {}
        for n in g:
            for a, b in zip(L[n]['r'], L[n]['r'][1:] + L[n]['r'][:1]): A[a, b] = 1
        A = [c for c in A if (c[1], c[0]) not in A]; S = C.defaultdict(list); [S[a].append(b) for a, b in A]; R = []
        while S:
            p = next(iter(S)); r = [p]
            while p in S:
                q = S[p].pop(); 
                if not S[p]: del S[p]
                p = q; r.append(p)
                if p == r[0]: break
            R.append(r[:-1])
        r = max(R, key=lambda r: aire(r) if len(r) > 2 else 0); yield o['t'], r, sum(L[n]['h'] * L[n]['a'] for n in g) / sum(L[n]['a'] for n in g)
for t, r, h in (reunir() if MONDE else ()):
    r = simplifier(r + [r[0]], 0.7)[:-1]; a = abs(aire(r)); b = t['building']
    if len(r) < 3 or a < VI['petit']: continue
    x, y = r[0]; culte = t.get('amenity') == 'place_of_worship' or b in ('church', 'cathedral', 'chapel', 'mosque', 'temple', 'synagogue', 'shrine')
    if culte: k = 5 if t.get('religion', 'christian') == 'christian' and b not in ('mosque', 'temple', 'shrine', 'synagogue') and a > 140 else 4
    elif b in ('civic', 'public', 'government', 'train_station', 'museum', 'palace', 'castle', 'townhall', 'theatre', 'university', 'triumphal_arch') or t.get('amenity') in ('townhall', 'theatre', 'courthouse', 'university', 'library') or t.get('tourism') in ('museum', 'attraction') or t.get('historic') or t.get('railway') == 'station': k = 4
    elif h < 4.5 and a < 60: k = 3
    elif h < 9.5 and a < 260: k = 0
    else: k = 1
    B.append((int(y // 128), int(x // 128), k, min(VI['max'], max(2.4, h)), r, t))
for t, R in () if MONDE else objets(lambda t: t.get('building') not in (None, 'no', 'roof', 'carport') ):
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
QT = 0.4 if MONDE else 0.2; B.sort(key=lambda b: b[:2]); T = Flux(); T.u(len(B)); x = y = 0
for _, _, k, h, r, t in B:
    T.u(k); T.u(round(h * 5)); T.u(len(r))
    for p in r: q = (round(p[0] / QT), round(p[1] / QT)); T.i(q[0] - x); T.i(q[1] - y); x, y = q
print(f'bâtiments : {len(B)}, {dict(src)}, genres {dict(C.Counter(b[2] for b in B))}, plus haut {max(b[3] for b in B):.1f} m')

# --- arbres et passages pour piétons
def points(L):
    L = sorted({(round(x * 2), round(y * 2)) for x, y in L if garde(x, y)}, key=lambda p: (p[1] // 128, p[0])); G = Flux(); G.u(len(L)); x = y = 0
    for p in L: G.i(p[0] - x); G.i(p[1] - y); x, y = p
    return G, len(L)
Ar = [xy(e['lat'], e['lon']) for e in E if e['type'] == 'node' and e.get('tags', {}).get('natural') == 'tree']
if MONDE and len(Ar) > 7000: Ar = Ar[::math.ceil(len(Ar) / 7000)]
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
    if MONDE and not VI.get('commune'):   # monuments, places, gares, parcs et musées
        h, o = t.get('historic'), t.get('tourism')
        if t.get('office') == 'diplomatic' or a == 'embassy' or 'mbass' in t['name'] or 'Toit' in t['name'] or t['name'].startswith('Statue of'): return None
        if t.get('railway') == 'station' and t.get('station') not in ('subway', 'light_rail') and not t.get('subway') or t.get('building') == 'train_station' and t.get('wikidata'): return 'gare'
        if not (t.get('wikidata') or t.get('wikipedia')) and not LARGE: return None
        if a == 'townhall': return 'mairie'
        if a == 'place_of_worship' and t.get('religion', 'christian') == 'christian': return 'eglise'
        if o == 'museum' or a in ('theatre', 'library', 'arts_centre'): return 'culture'
        if h in ('monument', 'castle', 'city_gate', 'ruins', 'palace', 'fort', 'triumphal_arch', 'archaeological_site', 'temple', 'tower', 'memorial') and (h != 'memorial' or 'name:fr' in t) or o in ('attraction', 'viewpoint') or a in ('place_of_worship', 'fountain') or t.get('man_made') in ('tower', 'obelisk', 'bridge') or t.get('building') in ('palace', 'tower', 'skyscraper', 'government', 'triumphal_arch'): return 'monument'
        if t.get('place') == 'square': return 'place'
        if l in ('park', 'garden'): return 'parc'
        if l == 'stadium': return 'sport'
        return None
    if a == 'townhall': return 'mairie'
    if t.get('building') == 'train_station': return 'gare'
    if a == 'place_of_worship': return 'eglise' if t.get('religion', 'christian') == 'christian' else 'service'
    if a in ('school', 'college', 'university'): return None if VI.get('commune') and not re.match('(Lycée|Collège|Université|École sup)', t['name']) else 'ecole'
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
L = {}; cote = {}; LARGE = VI.get('large', False)   # large : peu de lieux décrits, on prend aussi ceux qui n'ont pas de fiche
for e in E:
    t = e.get('tags', {}); g = t.get('name') and genre(t)
    if not g or t.get('access') == 'private' and not MONDE: continue
    if MONDE:
        t = {**t, 'name': (n := nomme(t, True))[:1].upper() + n[1:]}
        if not n or (n := (RENOM := VI.get('renom', {})).get(t['name'], t['name'])) is None: continue
        t['name'] = n
    if e['type'] == 'node': p = xy(e['lat'], e['lon'])
    elif e['type'] == 'way' and e.get('geometry'): p = dansplus(geom(e))
    elif e['type'] == 'relation': R = anneaux(e.get('members', [])); p = dansplus(max(R, key=len)) if R else None
    else: p = None
    if t.get('amenity') == 'post_office' and 'oste' not in t['name']: t = {**t, 'name': 'La Poste'}
    if p and (ici(*p) or g in ('plage', 'vue') and garde(*p)) and len(t['name']) < 60: L.setdefault(t['name'], [g, round(p[0], 1), round(p[1], 1)])
    if MONDE and p and t['name'] in L: cote[t['name']] = max(cote.get(t['name'], 0), sum(k.startswith('name:') for k in t) + 4 * ('name:fr' in t))
if not MONDE and not any(v[0] == 'gare' for v in L.values()):   # une halte sans bâtiment à son nom
    for e in E:
        t = e.get('tags', {})
        if e['type'] == 'node' and t.get('railway') in ('station', 'halt') and ici(*(p := xy(e['lat'], e['lon']))): L.setdefault('Gare de ' + t['name'] if t['name'][0] not in 'AEIOUÉH' else "Gare d'" + t['name'], ['gare', round(p[0], 1), round(p[1], 1)])
for c in camps:
    c['e'] = entree(c); i = dansplus(c['R'][0])
    if c['nom'] and garde(*i): L.setdefault(c['nom'], ['camping', round(c['e'][0], 1), round(c['e'][1], 1)])
for e in E if camps else []:   # une ferme ou un petit camping relevés par un simple point
    t = e.get('tags', {})
    if e['type'] == 'node' and t.get('tourism') in CAMP and t.get('name') and ici(*(p := xy(e['lat'], e['lon']))): n = t['name'] if 'amping' in t['name'] else 'Camping ' + t['name']; L.setdefault(n, ['camping', round(p[0], 1), round(p[1], 1)])
if MONDE and not VI.get('commune'):   # les plus connus d'abord : on compte les langues où le lieu a un nom
    for g, m in (('gare', 7), ('mairie', 3), ('eglise', 9), ('culture', 12), ('monument', 28), ('place', 14), ('parc', 9), ('sport', 3)):
        for i, n in enumerate(sorted((n for n in L if L[n][0] == g), key=lambda n: -cote.get(n, 0))):
            if i >= m or g in ('place', 'parc', 'culture', 'monument') and i > 5 and cote.get(n, 0) < 2: del L[n]
    print('TOP:', ' | '.join(f'{L[n][0][:2]} {n}' for n in sorted(L, key=lambda n: -cote.get(n, 0))[:30]))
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
// {('Le centre seulement ; hauteurs des bâtiments : IGN, BD TOPO, Licence Ouverte Etalab.' if grille else 'Le centre seulement ; hauteurs des bâtiments : OpenStreetMap, ou celles des voisins.') if MONDE else f"Hauteurs des bâtiments{' et relief des terrils' if nt else ''} : IGN, BD TOPO{' et RGE ALTI' if nt else ''}, Licence Ouverte Etalab."}
export const RELEVE = {{
  nom: '{VI['nom']}', cadre: {J([round(X0), round(Y0), round(X1), round(Y1)])}, origine: {J([LAT0, LON0])},{' q: 0.4,' if MONDE else ''}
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
