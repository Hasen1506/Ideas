import json,os,re,numpy as np,rasterio,concurrent.futures as cf,sys
from rasterio.enums import Resampling
from rasterio.windows import Window
from pyproj import Transformer
sys.path.insert(0,'/tmp/s2')
from chips import sid
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_MAX_RETRY='4')
T=json.load(open('/tmp/ob/tiles_in.json')); by={}
for t in T:
    if t['year'] in(2016,2018,2020,2023): by.setdefault((t['epsg'],t['year']),[]).append(t)
O='/tmp/s2/grid'; os.makedirs(O,exist_ok=True); N=120
def one(o):
    f=f'{O}/{sid(o)}.json'
    if os.path.exists(f): return 0
    e=32600+int((o['x']+180)//6)+1; x,y=Transformer.from_crs(4326,e,always_xy=True).transform(o['x'],o['y']); X0,Y1=x-3000,y+3000; L=[]
    for yr in(2016,2018,2020,2023):
        g=np.zeros((750,750),'f4')  # 8 m
        for t in by[(e,yr)]:
            a,b,c,d=t['b']
            if a>=X0+6000 or c<=X0 or b>=Y1 or d<=Y1-6000: continue
            x0,x1=max(a,X0),min(c,X0+6000); y0,y1=max(b,Y1-6000),min(d,Y1); c0,c1=int(round((x0-X0)/8)),int(round((x1-X0)/8)); r0,r1=int(round((Y1-y1)/8)),int(round((Y1-y0)/8))
            if c1<=c0 or r1<=r0: continue
            with rasterio.open('/vsicurl/'+t['url']) as s: q=s.read(3,window=Window((x0-a)/.5,(d-y1)/.5,(x1-x0)/.5,(y1-y0)/.5),out_shape=(r1-r0,c1-c0),resampling=Resampling.nearest)
            g[r0:r1,c0:c1]=np.maximum(g[r0:r1,c0:c1],q)
        m=(g>.34).astype('f4'); i=(np.arange(750)*N//750); s=np.zeros((N,N)); n=np.zeros((N,N)); np.add.at(s,(i[:,None],i[None,:]),m); np.add.at(n,(i[:,None],i[None,:]),1); L.append(s/n)
    B=np.stack(L)>.22; out=np.zeros((N,N),int); run=B[3].copy()
    for k in(3,2,1,0):
        run&=B[k]; out[run]=k+1
    json.dump(dict(n=N,s=''.join(map(str,out.ravel()))),open(f,'w')); return 1
if __name__=='__main__':
    sel=json.load(open('/tmp/an/sel.json'))
    with cf.ThreadPoolExecutor(10) as ex:
        for n,r in enumerate(ex.map(lambda o:one(o),sel)):
            if n%50==49: print(n+1,flush=True)
    print('done')
