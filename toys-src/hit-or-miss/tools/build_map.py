#!/usr/bin/env python3
"""Writes src/map-data.js: the maps, and the places with the outlines of their built-up areas.

  sh tools/fetch_sources.sh                       # once: the sources, into tools/sources/
  pip install shapely numpy pillow pyogrio geopandas
  python3 tools/build_map.py [folder]             # the optional folder gets a picture of some outlines to check

Each map is drawn ready projected, in units of 1 degree of arc (111.19 km) from its centre, with y downwards, as integers
counted in steps of `q` from `o`, each point as its difference from the last. The continents and the UK are in Lambert's
azimuthal equal-area projection and the world is in Equal Earth; index.html has the same formulas, for the pins.

Outlines. In Great Britain they are Ordnance Survey's built-up areas, and London is Greater London. Elsewhere Natural
Earth has urban areas, but joins neighbouring cities into one (Tokyo's runs for 200 km), so they are shared out: each
spot goes to the city it is nearest to, in proportion to the square root of the cities' populations. Where there is no
urban area, or one far too small for the population, a circle the population would fill makes up the difference.
"""
import base64, io, json, os, re, sys, unicodedata
import numpy as np, shapely, geopandas as gpd
from PIL import Image, ImageFilter
from shapely.geometry import shape, box, Point, Polygon, MultiPolygon
from shapely.ops import unary_union
from shapely.strtree import STRtree
from shapely import affinity

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'sources')
R = 180/np.pi
KM = 111.19

def load(n): return [f for f in json.load(open(f'{SRC}/ne/{n}.geojson'))['features'] if f['geometry']]
def prop(f, k): p = f['properties']; return p.get(k, p.get(k.lower(), p.get(k.upper())))
def valid(f): return shapely.make_valid(shape(f['geometry']))
def parts(g, kind):
    if g is None or g.is_empty: return []
    if g.geom_type == kind: return [g]
    return [q for p in g.geoms for q in parts(p, kind)] if hasattr(g, 'geoms') else []
def polygons(g): return MultiPolygon(parts(g, 'Polygon'))

# ---------- projections ----------
def laea(lon0, lat0):
    a, s0, c0 = lon0/R, np.sin(lat0/R), np.cos(lat0/R)
    def fwd(p):
        l, f = p[:, 0]/R-a, p[:, 1]/R
        k = np.sqrt(2/np.maximum(1e-9, 1+s0*np.sin(f)+c0*np.cos(f)*np.cos(l)))
        return np.c_[R*k*np.cos(f)*np.sin(l), -R*k*(c0*np.sin(f)-s0*np.cos(f)*np.cos(l))]
    def inv(x, y):
        x, y = x/R, -y/R
        r = np.maximum(1e-12, np.hypot(x, y)); c = 2*np.arcsin(np.minimum(1, r/2))
        return ((a+np.arctan2(x*np.sin(c), r*c0*np.cos(c)-y*s0*np.sin(c)))*R+180) % 360-180, np.arcsin(np.clip(np.cos(c)*s0+y*np.sin(c)*c0/r, -1, 1))*R
    return fwd, inv
EE = (1.340264, -.081106, .000893, .003796)
def equal_earth(lon0):
    A, B, C, D = EE; M = np.sqrt(3)/2
    def fwd(p):
        t = np.arcsin(M*np.sin(p[:, 1]/R)); u = t*t
        return np.c_[(p[:, 0]-lon0)*np.cos(t)/(M*(A+3*B*u+u**3*(7*C+9*D*u))), -R*t*(A+B*u+u**3*(C+D*u))]
    def inv(x, y):
        Y = -y/R; t = Y/A
        for _ in range(12):
            u = t*t; t = t-(t*(A+B*u+u**3*(C+D*u))-Y)/(A+3*B*u+u**3*(7*C+9*D*u))
        u = t*t; lon = x*M*(A+3*B*u+u**3*(7*C+9*D*u))/np.cos(t)
        lon[(np.abs(lon) > 180) | (np.abs(t) > np.pi/3)] = np.nan
        return (lon+lon0+180) % 360-180, np.arcsin(np.clip(np.sin(t)/M, -1, 1))*R
    return fwd, inv

# ---------- places ----------
def plain(s): return re.sub(r"[‘’'`ʻ]", '', ''.join(c for c in unicodedata.normalize('NFD', s) if not unicodedata.combining(c))).replace('ł', 'l').replace('Ł', 'L').replace('ı', 'i').lower().strip()
GN = []
for l in open(f'{SRC}/cities15000.txt', encoding='utf8'):
    c = l.rstrip('\n').split('\t')
    GN.append(dict(name=c[1], ascii=c[2], alt=c[3], lat=float(c[4]), lon=float(c[5]), code=c[7], cc=c[8], a1=c[10], pop=int(c[14] or 0)))
NEP = [dict(name=prop(f, 'name') or '', ascii=prop(f, 'nameascii') or '', alt='', lat=f['geometry']['coordinates'][1], lon=f['geometry']['coordinates'][0], cc=prop(f, 'iso_a2'), a1='', code='', pop=int(prop(f, 'pop_min') or 0)) for f in load('10m_populated_places_simple')]
BY = {}
for g in GN: BY.setdefault(g['cc'], []).append(g)
def find(name, cc):
    name, _, a1 = name.partition('@'); k = plain(name)
    here = [g for g in BY.get(cc, []) if not a1 or g['a1'] == a1]
    for test in (lambda g: k in (plain(g['name']), plain(g['ascii'])), lambda g: k in [plain(a) for a in g['alt'].split(',')]):
        hit = [g for g in here if test(g) and g['code'] != 'PPLX']
        if hit: return max(hit, key=lambda g: g['pop'])
    hit = [g for g in NEP if g['cc'] == cc and k in (plain(g['name']), plain(g['ascii']))]
    if hit: return max(hit, key=lambda g: g['pop'])
    raise SystemExit(f'no such place: {name} in {cc}')

LAND = [valid(f) for f in load('10m_land')]; LAND = [p for g in LAND for p in parts(g, 'Polygon')]; LANDT = STRtree(LAND)
URBAN = [p for f in load('10m_urban_areas') for p in parts(valid(f), 'Polygon')]; URBANT = STRtree(URBAN)
BUA = gpd.read_file(f'{SRC}/os_open_built_up_areas.gpkg', layer='os_open_built_up_areas').to_crs(4326)
ADMIN1 = load('10m_admin_1_states_provinces')
STATES = [valid(f) for f in ADMIN1 if prop(f, 'adm0_a3') == 'USA']
LONDON = unary_union([valid(f).buffer(1e-5) for f in ADMIN1 if prop(f, 'region') == 'Greater London'])
GNT = STRtree([Point(g['lon'], g['lat']) for g in GN])

def outline(name, lat, lon, cc, g=None):
    """A list of rings of (lon, lat), and the outline's area in square km"""
    fwd, inv = laea(lon, lat)
    km = lambda q: shapely.transform(q, lambda p: fwd(p)*KM)
    o = Point(0, 0); near = box(lon-1.2/max(.15, np.cos(lat/R)), lat-1, lon+1.2/max(.15, np.cos(lat/R)), lat+1)
    gb = cc == 'GB' and not (lon < -5.35 and 54 < lat < 55.35)
    if name == 'London': area = km(LONDON)
    elif gb:
        h = BUA.iloc[BUA.sindex.query(near)]; d = [(km(q).distance(o), i) for i, q in zip(h.index, h.geometry)]; m, i = min(d)
        if m > 1.5: raise SystemExit(f'{name}: nearest built-up area is {m:.1f} km away')
        area = km(BUA.geometry[i]).buffer(.15).buffer(-.15)
    else:
        pop = max(g['pop'] if g else 0, 8000); r = max(1.5, np.sqrt(pop/(np.pi*5000)))
        land = unary_union([km(LAND[i].intersection(near)) for i in LANDT.query(near)] or [o.buffer(50)])
        urban = [km(URBAN[i].intersection(near)) for i in URBANT.query(near)]
        urban = [u for u in urban if u.distance(o) < max(3, r*.5)]
        disc = lambda k: o.buffer(r*k, 24).intersection(land.buffer(.5))
        area = unary_union(urban).intersection(o.buffer(1.4*r+2)) if urban else Polygon()
        rivals = []
        for i in GNT.query(near):
            c = GN[i]
            if c is g or c['code'] == 'PPLX' or c['pop'] < max(50000, pop*.015): continue
            x, y = (fwd(np.array([[c['lon'], c['lat']]]))*KM)[0]; d = np.hypot(x, y)
            if d < 1 or c['pop'] <= pop and c['cc'] == cc and g and c['a1'] == g['a1'] and d < np.sqrt(pop/(np.pi*10000)): continue # part of the city
            rivals.append((x, y, np.sqrt(c['pop']/pop)))
        def share(a): # Apollonius: the spots nearer, by this measure, to another city than to this one
            for x, y, k in rivals:
                if abs(k-1) < .02: k = .98 if k < 1 else 1.02
                d = np.hypot(x, y)
                if k < 1: a = a.difference(Point(x/(1-k*k), y/(1-k*k)).buffer(k*d/(1-k*k), 48))
                else: m = 1/k; a = a.intersection(Point(-m*m*x/(1-m*m), -m*m*y/(1-m*m)).buffer(m*d/(1-m*m), 48))
            return a
        area = unary_union([area, disc(.5)])
        if area.area < np.pi*(.6*r)**2: area = area.union(disc(.8))
        area = share(area)
        if cc == 'US': area = area.intersection(unary_union([km(h) for h in STATES if h.contains(Point(lon, lat))]))
        s = min(.6, r*.1); area = area.buffer(-s).buffer(2*s).buffer(-s)
        if area.is_empty: area = o.buffer(1)
    ps = sorted(parts(area, 'Polygon'), key=lambda p: -p.area); big = min(ps, key=lambda p: (p.distance(o), -p.area))
    ps = [p for p in ps if p is big or p.area > big.area*.05 and (gb or p.distance(big) < 3)]
    total = sum(p.area for p in ps); tol = np.sqrt(total)*(.012 if gb else .02)
    rings = []
    for p in ps:
        c = np.array(Polygon(p.exterior).simplify(tol).exterior.coords)[:-1]; lo, la = inv(c[:, 0]/KM, c[:, 1]/KM); rings.append(np.c_[lo, la])
    return rings, total

places = []; index = {}
def add(name, lat, lon, tiers, cc, g=None):
    rings, a = outline(name, lat, lon, cc, g); enc = []
    for r in rings:
        v = np.round(r*2000).astype(int); v = np.r_[v[:1], np.diff(v, axis=0)]; enc.append([int(x) for x in v.ravel()])
    places.append([name, round(lat, 3), round(lon, 3), tiers, enc]); index[name, cc] = places[-1]; sizes.append((a, name, cc, lat, lon, rings))
sizes = []
for l in open(f'{HERE}/places_uk.txt'):
    if l[0] != '#': n, la, lo, t = l.strip().split('; '); add(n, float(la), float(lo), {'uk': int(t)}, 'GB', dict(pop=340000 if n == 'Belfast' else 85000 if n == 'Derry' else 25000, a1='NIR', cc='GB'))
here = tier = None
for l in open(f'{HERE}/places.txt'):
    l = l.strip()
    if not l or l[0] == '#': continue
    if l[0] == '[': here, tier = l[1:-1].split(); tier = int(tier); continue
    cc, names = l.split(': ')
    for n in names.split(', '):
        star = n[0] == '*'; n, _, real = n.lstrip('*').partition('='); tiers = {here: tier}
        if here == 'world' or tier == 1: tiers['world'] = tier if here == 'world' else 1 if star else 2
        if (n, cc) in index:
            assert cc == 'GB', n
            index[n, cc][3].update(tiers)
        else: g = find(real or n, cc); add(n, g['lat'], g['lon'], tiers, cc, g)
for m in ('uk', 'world', 'europe', 'africa', 'asia', 'northamerica', 'southamerica', 'oceania'):
    ns = [p[0] for p in places if m in p[3]]; assert len(ns) == len(set(ns)), (m, {n for n in ns if ns.count(n) > 1})
    print(m, [sum(p[3].get(m) == t for p in places) for t in (1, 2)])

# ---------- maps ----------
UNITS = load('10m_admin_0_map_units')
RANKED = {n: [(shape(f['geometry']), prop(f, 'scalerank') or 0) for f in load(n)] for n in ('10m_rivers_lake_centerlines', '10m_lakes', '50m_rivers_lake_centerlines', '50m_lakes')}
def heights(z, x0, x1, y0, y1): # a mosaic of terrain tiles, which are in Web Mercator, and the metres in their colours
    a = np.zeros(((y1-y0)*256, (x1-x0)*256), 'f4')
    for x in range(x0, x1):
        for y in range(y0, y1):
            t = np.asarray(Image.open(f'{SRC}/height/{z}-{x}-{y}.png').convert('RGB')).astype('f4'); a[(y-y0)*256:(y-y0+1)*256, (x-x0)*256:(x-x0+1)*256] = t[..., 0]*256+t[..., 1]+t[..., 2]/256-32768
    return np.maximum(a, 0)
HEIGHTS = {5: (heights(5, 0, 32, 0, 32), 0, 0), 7: (heights(7, 59, 66, 33, 44), 59*256, 33*256)}

MAPS = dict(
    uk=dict(c=(-3.4, 55.3), rise=.3, fall=100),
    world=dict(c=(11, 0), rise=1, fall=1500),
    europe=dict(c=(14, 53), cont='Europe', rise=.6, fall=350, rivers=6),
    africa=dict(c=(18, 2), cont='Africa', rise=.8, fall=600, rivers=6, also=('Seychelles', 'Mauritius', 'Reunion')),
    asia=dict(c=(90, 30), cont='Asia', rise=1.2, fall=700, rivers=5, also=('Russia', 'Maldives')),
    northamerica=dict(c=(-92, 42), cont='North America', rise=.9, fall=600, rivers=5),
    southamerica=dict(c=(-60, -18), cont='South America', rise=1, fall=500, rivers=5),
    oceania=dict(c=(150, -25), cont='Oceania', rise=.5, fall=500, rivers=6),
)
# Rivers that Natural Earth lacks, sketched from a few waypoints: Tyne, Clyde, Mersey, Tees, Spey, Dee, Forth (lat, lon)
SKETCHED = [[55.23,-2.58,55.14,-2.25,55.03,-2.13,54.97,-2.10,54.965,-1.85,54.967,-1.60,54.99,-1.50,55.01,-1.42],
[55.43,-3.65,55.55,-3.70,55.67,-3.78,55.74,-3.92,55.78,-3.99,55.82,-4.10,55.855,-4.26,55.89,-4.40,55.93,-4.57],
[53.41,-2.16,53.42,-2.30,53.40,-2.45,53.385,-2.60,53.34,-2.73],
[54.66,-2.30,54.62,-2.08,54.545,-1.92,54.52,-1.72,54.49,-1.55,54.51,-1.35,54.56,-1.30,54.585,-1.23],
[57.08,-4.05,57.19,-3.83,57.33,-3.61,57.43,-3.37,57.53,-3.20,57.67,-3.10],
[57.00,-3.40,57.05,-3.04,57.07,-2.78,57.05,-2.50,57.09,-2.27,57.14,-2.08],
[56.18,-4.38,56.15,-4.15,56.12,-3.94,56.11,-3.79]]
TINTS = [(0, '#f1eed9'), (100, '#e8e8c6'), (300, '#e6dcae'), (700, '#dcc18c'), (1500, '#c89f71'), (3000, '#ad8163'), (4500, '#cbb5a6'), (6000, '#f2ece8')]

def build(key, m):
    lon0, lat0 = m['c']; world, uk = key == 'world', key == 'uk'
    fwd, inv = equal_earth(lon0) if world else laea(lon0, lat0)
    def project(g): # cut along the far side of the globe, and join what the 180th meridian splits
        out = []
        for s in (-360, 0, 360):
            q = affinity.translate(g, s).intersection(box(lon0-(180 if world else 130), -84 if world else -70, lon0+(180 if world else 130), 84))
            if not q.is_empty: out.append(shapely.transform(shapely.segmentize(q, 1), fwd))
        return out
    pts = fwd(np.array([[-8.9, 60], [-8.9, 54], [1.9, 52.6], [-5, 49.75], [-.8, 61]] if uk else [[-160, 21], [190, -10], [178, -42], [-70, -56], [20, 76]] if world else [[p[2], p[1]] for p in places if key in p[3]]))
    (x0, y0), (x1, y1) = pts.min(0), pts.max(0); pad = 0 if uk or world else .05*max(x1-x0, y1-y0)
    home = [x0-pad, y0-pad, x1+pad, y1+pad]; ext = max(home[2]-home[0], home[3]-home[1]); w = ext*(.15 if world else .75) # enough for a wide or tall screen
    win = box(home[0]-w, home[1]-w, home[2]+w, home[3]+w); q = ext/30000; tol = ext*(.00015 if uk else .00018)
    ox, oy = win.bounds[:2]
    def coords(c):
        v = np.round((np.array(c)-[ox, oy])/q).astype(int); v = np.r_[v[:1], np.diff(v, axis=0)]; v = np.r_[v[:1], v[1:][np.any(v[1:] != 0, axis=1)]]
        return [int(x) for x in v.ravel()] if len(v) > 1 else None
    def area(gs, least=4, tol=tol):
        g = unary_union([polygons(shapely.make_valid(p)).buffer(tol*.05) for s in gs for p in project(s)]).intersection(win); out = []
        for p in parts(g, 'Polygon'):
            if p.area < least*tol*tol: continue
            p = p.simplify(tol)
            for r in [p.exterior]+[i for i in p.interiors if Polygon(i).area > 40*tol*tol]: out.append(coords(r.coords[:-1]))
        return [r for r in out if r and len(r) > 5]
    def line(gs, t=tol):
        g = [s for a in gs for p in project(a) for s in parts(p.intersection(win), 'LineString')]
        g = shapely.line_merge(unary_union(g)) if g else None
        return [r for s in parts(g, 'LineString') if s.length > 3*tol for r in [coords(s.simplify(t).coords)] if r]
    unit = {prop(f, 'GEOUNIT'): valid(f) for f in UNITS}; res = '50m' if world else '10m'
    if uk: names = ['England', 'Scotland', 'Wales', 'Northern Ireland']
    elif not world: names = [prop(f, 'GEOUNIT') for f in UNITS if prop(f, 'CONTINENT') == m['cont']]+list(m.get('also', ()))
    if world: main, other = [valid(f) for f in load('50m_land')], []
    else:
        main = [polygons(unary_union([unit[n].buffer(1e-6) for n in names]))]
        other = [p for p in LAND]; near = main[0].buffer(.02); shapely.prepare(near)
        other = [p for p in other if not near.covers(p)]; other = [unary_union(other).difference(near)]
    out = dict(c=m['c'], home=[round(float(v), 3) for v in home], fall=m['fall'], q=q, o=[ox, oy])
    out['land'], out['other'] = area(main), area(other, 20, tol*2)
    if uk:
        reach = main[0].buffer(.02); g = []
        for n in ('10m_rivers_lake_centerlines', '10m_rivers_europe'): g += [shape(f['geometry']).intersection(reach) for f in load(n)]
        out['rivers'] = line(g)+[coords(fwd(np.array(s).reshape(-1, 2)[:, ::-1])) for s in SKETCHED]
        out['lakes'] = area([h for n in ('10m_lakes', '10m_lakes_europe') for f in load(n) for h in [valid(f)] if h.intersects(main[0])])
        inside = main[0].buffer(-.004); edges = lambda gs: [unary_union([h.boundary for h in gs]).intersection(inside)]
        out['borders'] = line(edges([unit[n] for n in names])+[shape(f['geometry']) for f in load('10m_admin_0_boundary_lines_land')])
        out['regions'] = line(edges([LONDON]+[valid(f) for f in ADMIN1 if prop(f, 'adm0_a3') == 'GBR' and prop(f, 'region') != 'Greater London']))
    else: # only the countries being asked about have any detail
        reach = None if world else main[0].simplify(.01).buffer(.03); on = lambda gs: gs if world else [h for h in (shapely.make_valid(g).intersection(reach) for g in gs) if not h.is_empty]
        out['rivers'] = line(on([g for g, k in RANKED[res+'_rivers_lake_centerlines'] if k <= m.get('rivers', 4)]), tol*2)
        out['lakes'] = area(on([shapely.make_valid(g) for g, k in RANKED[res+'_lakes'] if k <= m.get('rivers', 3)]), 60)
        out['borders'] = line(on([shape(f['geometry']) for f in load(res+'_admin_0_boundary_lines_land')]))
        out['regions'] = [] if world else line(on([shape(f['geometry']) for f in load('50m_admin_1_states_provinces_lines')]), tol*2)
    # relief: tinted by height and shaded from the north west
    l = np.concatenate([np.cumsum(np.array(a).reshape(-1, 2), 0) for a in out['land']])*q+[ox, oy]; b = [*np.maximum(l.min(0)-4*tol, win.bounds[:2]), *np.minimum(l.max(0)+4*tol, win.bounds[2:])]; W = int(1500*(b[2]-b[0])/max(b[2]-b[0], b[3]-b[1])); px = (b[2]-b[0])/W; H = int((b[3]-b[1])/px)
    x, y = np.meshgrid(b[0]+(np.arange(W)+.5)*px, b[1]+(np.arange(H)+.5)*px); lo, la = inv(x.ravel(), y.ravel()); bad = np.isnan(lo); lo = np.where(bad, 0, lo)
    zoom = 7 if uk else 5; E, ex, ey = HEIGHTS[zoom]; k = 4 if world else 1; n = 256 << zoom # k: average the heights in blocks when the picture is coarser than they are
    E = E.reshape(E.shape[0]//k, k, E.shape[1]//k, k).mean((1, 3)); f = np.clip(la, -85, 85)/R
    c = ((lo+180)/360*n-ex)/k-.5; r = ((1-np.arcsinh(np.tan(f))/np.pi)/2*n-ey)/k-.5; r = np.clip(r, 0, E.shape[0]-1.001); w = E.shape[1]
    if uk: c = np.clip(c, 0, w-1.001)
    r0 = np.floor(r).astype(int); c0 = np.floor(c).astype(int); fr, fc = r-r0, c-c0
    z = (E[r0, c0 % w]*(1-fc)+E[r0, (c0+1) % w]*fc)*(1-fr)+(E[r0+1, c0 % w]*(1-fc)+E[r0+1, (c0+1) % w]*fc)*fr
    z = np.where(bad, 0, z).reshape(H, W); hs = [h*m['rise'] for h, _ in TINTS]; rgb = [[int(t[i:i+2], 16) for i in (1, 3, 5)] for _, t in TINTS]
    im = np.stack([np.interp(z, hs, [c[i] for c in rgb]) for i in range(3)], -1)
    gy, gx = np.gradient(z); sh = gx+gy; sh /= np.percentile(np.abs(sh[z > 1]), 92); im = np.clip(im*(1+.17*np.clip(sh, -1.5, 1.2))[..., None], 0, 255).astype('u1')
    buf = io.BytesIO(); Image.fromarray(im).save(buf, 'WEBP', quality=62, method=6); out['relief'] = 'data:image/webp;base64,'+base64.b64encode(buf.getvalue()).decode(); out['box'] = [round(float(v), 4) for v in b]
    print(key, 'extent %.0f' % ext, 'relief %dx%d %dk' % (W, H, len(buf.getvalue())//1024), {k: '%dk' % (len(json.dumps(v, separators=(',', ':')))//1024) for k, v in out.items() if isinstance(v, list) and len(v) > 4 or k == 'land'}, flush=True)
    return out

if __name__ == '__main__':
    if len(sys.argv) > 1: # some outlines, each against a 20 km bar
        from PIL import ImageDraw
        want = 'London Paris Tokyo Osaka Manchester Leeds Glasgow Cardiff Belfast Derry Moscow Cairo Lagos Dubai Delhi Mumbai Shanghai Shenzhen Guangzhou Jakarta Sydney Atlanta Johannesburg Singapore Istanbul Oban Rotterdam Cologne'.split()+['New York', 'Los Angeles', 'Mexico City', 'Hong Kong', 'São Paulo', 'San Francisco', 'Rio de Janeiro', 'Buenos Aires']
        im = Image.new('RGB', (1800, 1200), 'white'); d = ImageDraw.Draw(im); n = 0
        for a, name, cc, lat, lon, rings in sizes:
            if name not in want: continue
            X, Y = n % 9*200+100, n//9*300+140; n += 1; f = laea(lon, lat)[0]; s = 200/120
            for r in rings: d.polygon([(X+x*KM*s, Y+y*KM*s) for x, y in f(r)], outline='red', fill='#fdd')
            d.ellipse([X-2, Y-2, X+2, Y+2], fill='black'); d.text((X-90, Y+110), f'{name} {a:.0f} km2', fill='black'); d.line([X-90, Y+130, X-90+20*s, Y+130], fill='black')
        im.save(f'{sys.argv[1]}/outlines.png')
        print(sorted((round(a), n) for a, n, *_ in sizes)[:12], sorted((round(a), n) for a, n, *_ in sizes)[-25:])
        if len(sys.argv) > 2: raise SystemExit
    from multiprocessing import get_context
    with get_context('fork').Pool(4) as pool: built = pool.starmap(build, MAPS.items(), chunksize=1)
    out = dict(places=places, maps=dict(zip(MAPS, built)))
    s = json.dumps(out, separators=(',', ':'), ensure_ascii=False)
    open(f'{HERE}/../src/map-data.js', 'w').write('window.HIT_OR_MISS='+s+';\n'); print(len(s)//1024, 'KB; places', len(json.dumps(places))//1024)
