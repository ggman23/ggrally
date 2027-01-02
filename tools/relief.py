#!/usr/bin/env python3
# Le relief d'une ville : une grille de hauteurs de sol nu, une tous les 25 mètres, et le niveau de chaque plan d'eau.
#   node tools/relief.mjs sortir <dossier>            d'abord : cadre, eau et maisons de chaque ville
#   python3 tools/relief.py <dossier> <cache> [ville…]   (numpy, scipy, pillow, rasterio)
#   node tools/relief.mjs ecrire <dossier>            enfin : les hauteurs vont dans js/data/villes/
# Sources : IGN RGE ALTI (France) ; « elevation-tiles-prod » (3DEP, LIDAR Composite, Kartverket, data.gv.at) ; GSI (Japon) ;
# ailleurs Copernicus GLO-30, un modèle de surface : on lui retire les maisons avant de le lisser.
import io, json, math, os, sys, urllib.request
import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage as nd

D, CACHE, *ids = sys.argv[1:]; ids = ids or sorted(f[:-5] for f in os.listdir(D) if f.endswith('.json') and '.alti' not in f)
os.makedirs(CACHE, exist_ok=True); P, PAS, KY = 12.5, 25, 111132.0
FR = {'vaires', 'meudon', 'monts', 'ndm', 'calonne', 'auchel', 'monce', 'monchy', 'paris', 'marseille', 'lyon', 'toulouse', 'nice', 'nantes', 'monacov', 'lemansv'}
PLAFOND = {'buenosaires': 20}   # ville plate : au-dessus, ce sont des immeubles mal effacés
FONDS = {'sanfrancisco'}   # ces tuiles-là descendent jusqu'au fond de la mer
NU = {'newyork', 'washington', 'chicago', 'losangeles', 'houston', 'philadelphie', 'dallas', 'sanfrancisco', 'londres', 'oslo', 'vienne'}
SRC = {'ign': 'IGN, RGE ALTI, Licence Ouverte Etalab', 'tuiles': 'Terrain Tiles (USGS 3DEP, Environment Agency, Kartverket, data.gv.at)', 'gsi': 'Geospatial Information Authority of Japan', 'cop': 'Copernicus DEM GLO-30, © DLR e.V. 2010-2014 et © Airbus Defence and Space GmbH 2014-2018, fourni par l’Union européenne et l’ESA dans le cadre de COPERNICUS'}

def prendre(u, f):
    f = os.path.join(CACHE, f)
    if not os.path.exists(f):
        for k in range(4):
            try: b = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'city-import/1.0'}), timeout=60).read(); break
            except Exception as e:
                if k == 3: raise
        open(f, 'wb').write(b)
    return open(f, 'rb').read()

def ign(id, la, lo):   # la grille entière en une demande, du nord au sud
    h, w = la.shape; dl, dn = lo[0, 1] - lo[0, 0], la[0, 0] - la[1, 0]; B = (la[-1, 0] - dn / 2, lo[0, 0] - dl / 2, la[0, 0] + dn / 2, lo[0, -1] + dl / 2)
    b = prendre('https://data.geopf.fr/wms-r/wms?SERVICE=WMS&VERSION=1.3.0&REQUEST=GetMap&LAYERS=ELEVATION.ELEVATIONGRIDCOVERAGE.HIGHRES&STYLES=&FORMAT=image/x-bil;bits=32&CRS=EPSG:4326&BBOX=%.7f,%.7f,%.7f,%.7f&WIDTH=%d&HEIGHT=%d' % (*B, w, h), f'ign-{id}-{w}x{h}.bil')
    Z = np.frombuffer(b, '<f4').reshape(h, w).astype(float); Z[Z < -50] = np.nan; return Z

def mosaique(la, lo, z, url, nom, lire):
    n = 2 ** z * 256; X = (lo + 180) / 360 * n; s = np.radians(la); Y = (1 - np.log(np.tan(s) + 1 / np.cos(s)) / math.pi) / 2 * n
    a, b, c, d = int(X.min() // 256), int(Y.min() // 256), int(X.max() // 256), int(Y.max() // 256); G = np.zeros(((d - b + 1) * 256, (c - a + 1) * 256))
    for v in range(b, d + 1):
        for u in range(a, c + 1): G[(v - b) * 256:(v - b + 1) * 256, (u - a) * 256:(u - a + 1) * 256] = lire(np.asarray(Image.open(io.BytesIO(prendre(url.format(z=z, x=u, y=v), f'{nom}-{z}-{u}-{v}.png'))).convert('RGB')).astype(float))
    return nd.map_coordinates(nd.gaussian_filter(G, 0.6), [Y - b * 256 - .5, X - a * 256 - .5], order=1, mode='nearest')
def tuiles(la, lo): return mosaique(la, lo, 14, 'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png', 'ter', lambda t: t[..., 0] * 256 + t[..., 1] + t[..., 2] / 256 - 32768)
def gsi(la, lo):
    def lire(t): v = t[..., 0] * 65536 + t[..., 1] * 256 + t[..., 2]; return np.where(v == 8388608, 0, np.where(v > 8388608, v - 16777216, v)) * .01
    return mosaique(la, lo, 14, 'https://cyberjapandata.gsi.go.jp/xyz/dem_png/{z}/{x}/{y}.png', 'gsi', lire)
def copernicus(la, lo):
    import rasterio; from rasterio.windows import from_bounds
    Z = np.full(la.shape, np.nan)
    for a in range(math.floor(la.min()), math.floor(la.max()) + 1):
        for o in range(math.floor(lo.min()), math.floor(lo.max()) + 1):
            n = 'Copernicus_DSM_COG_10_%s%02d_00_%s%03d_00_DEM' % ('N' if a >= 0 else 'S', abs(a), 'E' if o >= 0 else 'W', abs(o)); f = os.path.join(CACHE, f'{n}-{la.min():.3f}-{lo.min():.3f}.npz')
            if not os.path.exists(f):
                with rasterio.open(f'/vsicurl/https://copernicus-dem-30m.s3.amazonaws.com/{n}/{n}.tif') as r: w = from_bounds(lo.min() - .002, la.min() - .002, lo.max() + .002, la.max() + .002, r.transform).round_offsets().round_lengths(); w = w.intersection(rasterio.windows.Window(0, 0, r.width, r.height)); t = r.window_transform(w); np.savez(f, z=r.read(1, window=w), t=np.array([t.c, t.a, t.f, t.e]))
            q = np.load(f); c, pa, g, pe = q['t']; G = q['z'].astype(float); V = nd.map_coordinates(G, [(la - g) / pe - .5, (lo - c) / pa - .5], order=1, mode='nearest'); ok = (np.floor(la) == a) & (np.floor(lo) == o); Z[ok] = V[ok]
    return Z

def boucher(Z, trou):   # une nappe tendue entre les bords
    i = nd.distance_transform_edt(trou, return_distances=False, return_indices=True); Z = np.where(trou, Z[tuple(i)], Z)
    for s in (16, 8, 4, 2, 1, 1, 1):
        for _ in range(30): Z = np.where(trou, nd.gaussian_filter(Z, s, mode='nearest'), Z)
    return Z

for id in ids:
    V = json.load(open(f'{D}/{id}.json')); (la0, lo0), (x0, y0, x1, y1) = V['o'], V['c']; KX = 111320 * math.cos(math.radians(la0)); m = 150
    X0, Y0 = math.floor((x0 - m) / PAS) * PAS, math.floor((y0 - m) / PAS) * PAS; n, k = math.ceil((x1 + m - X0) / PAS) + 1, math.ceil((y1 + m - Y0) / PAS) + 1; w, h = (n - 1) * 2 + 1, (k - 1) * 2 + 1
    x, y = np.meshgrid(X0 + np.arange(w) * P, Y0 + np.arange(h) * P); la, lo = la0 - y / KY, lo0 + x / KX
    src = 'ign' if id in FR else 'gsi' if id == 'tokyo' else 'tuiles' if id in NU else 'cop'; Z = ign(id, la, lo) if src == 'ign' else gsi(la, lo) if src == 'gsi' else tuiles(la, lo) if src == 'tuiles' else copernicus(la, lo)
    if id in FONDS: Z = np.maximum(Z, 0)
    if np.isnan(Z).any(): C = copernicus(la, lo); Z = np.where(np.isnan(Z), C, Z)
    E = 5.0; W, H = int((w - 1) * P / E) + 1, int((h - 1) * P / E) + 1; px = lambda Q: [((a - X0) / E, (b - Y0) / E) for a, b in Q]
    eau = np.full((H, W), -1, int); niv = []; im = Image.new('I', (W, H), 0); dr = ImageDraw.Draw(im)
    for i, R in enumerate(V['eau']):
        if len(R[0]) < 3: continue
        dr.polygon(px(R[0]), fill=i + 1)
        for t in R[1:]:
            if len(t) > 2: dr.polygon(px(t), fill=0)
    eau = np.asarray(im); mouille = nd.zoom(nd.uniform_filter((eau > 0).astype(float), 3), ((h) / H, (w) / W), order=1)[:h, :w] > .25
    if src == 'cop':   # un modèle de surface : une ouverture efface les maisons, plus large là où elles sont hautes
        b = Image.new('F', (W, H), 0); d = ImageDraw.Draw(b)
        for t, Q in V['toits']:
            if len(Q) > 2: d.polygon(px(Q), fill=float(t))
        B = nd.gaussian_filter(nd.zoom(nd.uniform_filter(np.asarray(b), 3), (h / H, w / W), order=1)[:h, :w], 5); e = np.clip((B - 5) / 9, 0, 1); Zs = nd.gaussian_filter(np.where(mouille, np.minimum(Z, nd.grey_erosion(Z, size=3)), Z), .8)
        def ouvre(r): yy, xx = np.mgrid[-r:r + 1, -r:r + 1]; return nd.grey_opening(Zs, footprint=xx ** 2 + yy ** 2 <= r * r + 1)
        O = ouvre(4) * (1 - e) + ouvre(9) * e; dz = np.percentile(O[~mouille], 97) - np.percentile(O[~mouille], 3); sig = 7 if dz < 14 else 5 if dz < 30 else 3.2
    else: O, sig = Z, 1.1
    for t in V['terrils']:   # les terrils ont leur propre relevé, plus fin : on remet le sol dessous
        M = np.zeros((h, w), bool); T = np.array(t['h']).reshape(t['m'], t['n']); u, v = (x - t['x']) / 12, (y - t['y']) / 12; ok = (u >= 0) & (v >= 0) & (u <= t['n'] - 1) & (v <= t['m'] - 1); M[ok] = nd.map_coordinates(T, [v[ok], u[ok]], order=1) > .4; O = boucher(O, nd.binary_dilation(M, iterations=1))
    # l'eau : chaque nappe a son niveau ; le sol, lui, passe par-dessus d'une rive à l'autre
    for i, R in enumerate(V['eau']):
        M = eau == i + 1; A = M.sum() * E * E; S = nd.binary_erosion(M, iterations=3)
        def lire(M, p): j, q = np.nonzero(M); return np.percentile(nd.map_coordinates(Z, [j * E / P, q * E / P], order=1, mode='nearest'), p)
        niv.append((float(lire(S, 30)) if S.sum() > 12 else float(lire(M, 15)) if M.any() else 1e9, A))
    if id in FONDS: niv = [(0.0 if z < 2.5 else z, a) for z, a in niv]   # la baie et l'océan, c'est la même eau
    sol = boucher(O, mouille) if mouille.any() else O; sol = nd.gaussian_filter(sol, sig); bas = np.percentile(sol[~mouille], .5)
    if any(a > 20000 and z < bas + 6 for z, a in niv): bas = min(z for z, a in niv if a > 20000)
    if id in ('monts', 'ndm', 'nice', 'marseille', 'monacov', 'barcelonev', 'dakar', 'sanfrancisco', 'naples'): bas = min(bas, 0.0) if bas > -3 and bas < 3 else bas
    if src == 'cop' and niv:   # entre deux rangées de maisons, le niveau d'un canal se lit mal : les nappes qui se touchent partagent le leur, et aucune ne dépasse sa rive
        lab, _ = nd.label(nd.binary_dilation(eau > 0, iterations=2)); par = {}
        for i, (z, a) in enumerate(niv):
            M = np.argwhere(eau[::2, ::2] == i + 1)
            if len(M): par.setdefault(lab[M[0][0] * 2, M[0][1] * 2], []).append(i)
        for L in par.values():
            g = max(L, key=lambda i: niv[i][1]); z = niv[g][0]; M = nd.binary_dilation(eau == g + 1, iterations=6) & (eau == 0); j, q = np.nonzero(M)
            if len(j): z = min(z, float(np.percentile(nd.map_coordinates(sol, [j * E / P, q * E / P], order=1, mode='nearest'), 20)) - 1)
            for i in L:
                if abs(niv[i][0] - z) < 7 or i == g: niv[i] = (z, niv[i][1])
        bas = min([bas] + [z for z, a in niv if a > 20000 and z > bas - 8])
    if src == 'cop' and mouille.any():   # ce modèle reste un peu haut entre les maisons : la rive dit de combien
        i = nd.distance_transform_edt(~mouille, return_distances=True, return_indices=True); d, (a, b) = i; N = np.where(eau > 0, np.array([0] + [z for z, _ in niv])[np.clip(eau, 0, len(niv))], np.nan); q = (d > 1.5) & (d < 5); j, k2 = np.nonzero(q); u = N[np.clip((a[j, k2] * P / E).astype(int), 0, H - 1), np.clip((b[j, k2] * P / E).astype(int), 0, W - 1)]; e = (sol[j, k2] - u)[~np.isnan(u)]; biais = float(np.clip(np.percentile(e, 20) - 1.3, 0, 4)) if len(e) > 50 else 0; sol = np.where(mouille, sol, sol) - biais * np.clip((sol - bas) / 6, 0, 1); print('   ', id, 'biais', round(biais, 1))
    grand = max(niv, key=lambda q: q[1], default=(0, 0))
    if any(grand) and 0 < grand[0] - bas < 1.6: bas = grand[0]   # la grande nappe est à zéro
    L = [max(0, min(z, 1e4) - bas) if z < 1e8 else 0 for z, a in niv]; sol = sol - bas; near = np.zeros((h, w))
    for l, (z, a), R in zip(L, niv, V['eau']):   # jamais plus bas que l'eau d'à côté
        if l <= 0 and a < 1: continue
        Q = np.array(R[0]); i0, i1, j0, j1 = [int(v) for v in (max(0, (Q[:, 0].min() - X0) / P - 3), min(w, (Q[:, 0].max() - X0) / P + 4), max(0, (Q[:, 1].min() - Y0) / P - 3), min(h, (Q[:, 1].max() - Y0) / P + 4))]
        if i1 <= i0 or j1 <= j0: continue
        im = Image.new('L', (i1 - i0, j1 - j0), 0); ImageDraw.Draw(im).polygon([((a - X0) / P - i0, (b - Y0) / P - j0) for a, b in R[0]], fill=1, outline=1); M = nd.binary_dilation(np.asarray(im) > 0, iterations=1); near[j0:j1, i0:i1] = np.where(M, np.maximum(near[j0:j1, i0:i1], l + .1), near[j0:j1, i0:i1])
    if id in PLAFOND: h0 = PLAFOND[id]; sol = np.where(sol > h0, h0 + (sol - h0) * .25, sol)
    sol = np.maximum(np.maximum(sol, 0), near); g = sol[::2, ::2]; sol = nd.gaussian_filter(sol, .8); g = np.maximum(sol[::2, ::2], 0)
    gy, gx = np.gradient(g, PAS); q = np.hypot(gx, gy); terre = ~mouille[::2, ::2]
    json.dump({'x0': X0, 'y0': Y0, 'pas': PAS, 'n': n, 'm': k, 'h': [int(round(v * 5)) for v in g.ravel()], 'niv': [int(round(l * 5)) for l in L], 'src': SRC[src], 'bas': round(float(bas), 1)}, open(f'{D}/{id}.alti.json', 'w'))
    Image.fromarray((np.clip(g / max(1, g.max()), 0, 1) * 255).astype('uint8')).save(f'{D}/{id}.png')
    print(f"{id:13s} {src:6s} base {bas:6.1f} sol {np.percentile(g[terre], 2):5.1f} {np.median(g[terre]):5.1f} {np.percentile(g[terre], 98):6.1f} max {g.max():6.1f}  pente méd {np.median(q[terre]) * 100:4.1f} % p95 {np.percentile(q[terre], 95) * 100:4.1f} % max {q[terre].max() * 100:4.0f} %  eaux {', '.join(f'{z - bas:.1f}' for z, a in sorted(niv, key=lambda q: -q[1])[:4])}", flush=True)
