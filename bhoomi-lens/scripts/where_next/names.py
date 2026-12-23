import pyarrow.parquet as pq,shapely,numpy as np,json,re,collections
t=pq.read_table('/tmp/ov/in_division.parquet').to_pylist()
out=[]; lat=re.compile(r'^[A-Za-z][A-Za-z .\'\-()&]+$')
LANG={'Tamil Nadu':'ta','Puducherry':'ta','Karnataka':'kn','Kerala':'ml','Andhra Pradesh':'te','Telangana':'te','Maharashtra':'mr','Gujarat':'gu','West Bengal':'bn','Tripura':'bn','Punjab':'pa','Odisha':'or','Orissa':'or','Assam':'as'}
W={('locality','city'):0,('locality','town'):1,('macrohood',None):2,('locality','village'):3,('locality',None):4}
for x in t:
    k=(x['subtype'],x['class']); 
    if k not in W or not x['names']: continue
    cm=dict(x['names']['common'] or []); n=cm.get('en') or x['names']['primary']
    if not n or not lat.match(n) or len(n)<4 or re.search(r'\b(block|phase|sector|layout|colony|enclave|apartment|ward|society|quarters|nagar$)\b',n.lower()) and k[0]=='macrohood': continue
    p=shapely.from_wkb(x['geometry']); out.append(dict(n=n.strip(),k=W[k],lon=p.x,lat=p.y,pop=x['population'] or 0,c=cm,p=x['names']['primary']))
print(len(out),collections.Counter(o['k'] for o in out)); json.dump(out,open('places_raw.json','w'),ensure_ascii=False)
