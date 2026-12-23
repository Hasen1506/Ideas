# geometry of 1.25 km cells: lon, lat, state, district; dedupe
import json,numpy as np,shapely
from pyproj import Transformer
ks=json.load(open('/tmp/ob/in/slots.json')); N=len(ks); print(N)
def feats(fn):
    t=open('/home/claude/ideas/bhoomi-lens/data/'+fn).read(); return json.loads(t[t.index('{'):t.rstrip().rstrip(';').rindex('}')+1])['features']
lon=np.zeros((N,10,10));lat=np.zeros((N,10,10)); o=(np.arange(10)+.5)*1250
by={}
for i,(e,b) in enumerate(ks): by.setdefault(e,[]).append(i)
for e,ii in by.items():
    T=Transformer.from_crs(e,4326,always_xy=True); B=np.array([ks[i][1] for i in ii]); X=B[:,0][:,None,None]+o[None,None,:]; Y=B[:,3][:,None,None]-o[None,:,None]
    X=np.broadcast_to(X,(len(ii),10,10)); Y=np.broadcast_to(Y,(len(ii),10,10)); a,c=T.transform(X.ravel(),Y.ravel()); lon[ii]=a.reshape(-1,10,10); lat[ii]=c.reshape(-1,10,10)
ep=np.array([k[0] for k in ks]); zl=(ep-32600)*6-186; own=(lon>=zl[:,None,None])&(lon<zl[:,None,None]+6)
idx=np.flatnonzero(own.ravel()); lo=lon.ravel()[idx]; la=lat.ravel()[idx]
D=feats('districts.js'); G=[shapely.geometry.shape(f['geometry']) for f in D]; tr=shapely.STRtree(G); P=shapely.points(lo,la)
q=tr.query(P,predicate='within'); d=np.full(len(lo),-1); d[q[0]]=q[1]
m=d>=0; idx,lo,la,d=idx[m],lo[m],la[m],d[m]; print('cells in India',len(idx))
st=sorted({f['properties']['s'] for f in D}); s=np.array([st.index(D[k]['properties']['s']) for k in d])
np.savez('cells.npz',idx=idx,lon=lo,lat=la,dist=d,state=s); json.dump(dict(states=st,dist=[f['properties'] for f in D]),open('names.json','w'),ensure_ascii=False)
