import json, sys
from shapely.geometry import shape, box, mapping
from shapely.ops import unary_union
import os
D=os.path.join(os.path.dirname(os.path.abspath(__file__)),'ne','')
def load(n): return json.load(open(D+n+'.geojson'))['features']
bb=box(-26,43,19,67)
mu=load('ne_10m_admin_0_map_units')
print(sorted(set(f['properties'].get('GEOUNIT') for f in mu if f['properties'].get('ADM0_A3')=='GBR')))
gb=unary_union([shape(f['geometry']).buffer(0) for f in mu if f['properties'].get('GEOUNIT') in('England','Scotland','Wales')])
land=unary_union([shape(f['geometry']).buffer(0).intersection(bb) for f in load('ne_10m_land')])
T=0.004
def polys(g,T=T):
    g=g.simplify(T)
    out=[]
    for p in (g.geoms if hasattr(g,'geoms') else [g]):
        if p.geom_type!='Polygon' or p.area<2e-4: continue
        out.append([round(v,3) for xy in p.exterior.coords for v in xy])
    return out
def lines(g):
    out=[]
    def rec(g):
        if g.is_empty: return
        if g.geom_type=='LineString':
            g2=g.simplify(T)
            if len(g2.coords)>1: out.append([round(v,3) for xy in g2.coords for v in xy])
        elif hasattr(g,'geoms'):
            for q in g.geoms: rec(q)
    rec(g); return out
other=land.difference(gb.buffer(0.01))
gbb=gb.buffer(0.02)
riv=[]
names=set()
for n in('ne_10m_rivers_lake_centerlines','ne_10m_rivers_europe'):
    for f in load(n):
        if not f['geometry']: continue
        g=shape(f['geometry'])
        if not g.intersects(gbb): continue
        riv+=lines(g.intersection(gbb)); names.add(f['properties'].get('name'))
lk=[]
for n in('ne_10m_lakes','ne_10m_lakes_europe'):
    for f in load(n):
        if not f['geometry']: continue
        g=shape(f['geometry']).buffer(0)
        if g.intersects(gb):
            lk+=polys(g,0.002); names.add(f['properties'].get('name'))
print(sorted(x for x in names if x))

M=[[55.23,-2.58,55.14,-2.25,55.03,-2.13,54.97,-2.10,54.965,-1.85,54.967,-1.60,54.99,-1.50,55.01,-1.42],
[55.43,-3.65,55.55,-3.70,55.67,-3.78,55.74,-3.92,55.78,-3.99,55.82,-4.10,55.855,-4.26,55.89,-4.40,55.93,-4.57],
[53.41,-2.16,53.42,-2.30,53.40,-2.45,53.385,-2.60,53.34,-2.73],
[54.66,-2.30,54.62,-2.08,54.545,-1.92,54.52,-1.72,54.49,-1.55,54.51,-1.35,54.56,-1.30,54.585,-1.23],
[57.08,-4.05,57.19,-3.83,57.33,-3.61,57.43,-3.37,57.53,-3.20,57.67,-3.10],
[57.00,-3.40,57.05,-3.04,57.07,-2.78,57.05,-2.50,57.09,-2.27,57.14,-2.08],
[56.18,-4.38,56.15,-4.15,56.12,-3.94,56.11,-3.79]]
for m in M: riv.append([v for i in range(0,len(m),2) for v in (m[i+1],m[i])])
out={'gb':polys(gb,0.002),'other':polys(other,0.012),'rivers':riv,'lakes':lk}
s=json.dumps(out,separators=(',',':'))
open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'..','src','map-data.js'),'w').write('window.HIT_OR_MISS_MAP='+s+';\n')
print(len(s),{k:(len(v),sum(len(a) for a in v)//2) for k,v in out.items()})
