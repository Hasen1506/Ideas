import rasterio,os,time,numpy as np,json,math,concurrent.futures as cf
from rasterio.windows import from_bounds
from rasterio.enums import Resampling
os.environ.update(GDAL_DISABLE_READDIR_ON_OPEN='EMPTY_DIR',CPL_VSIL_CURL_ALLOWED_EXTENSIONS='.tif',GDAL_HTTP_MAX_RETRY='4',GDAL_HTTP_RETRY_DELAY='1',VSI_CACHE='FALSE')
z=np.load('cand.npz'); F='land_out.json'; R=json.load(open(F)) if os.path.exists(F) else {}
def rd(u,x,y,n,fill,hx,hy):
    with rasterio.open('/vsicurl/'+u) as d: return d.read(1,window=from_bounds(x-hx,y-hy,x+hx,y+hy,d.transform),out_shape=(n,n),boundless=True,fill_value=fill,resampling=Resampling.nearest)
def one(k):
    i,x,y=int(z['i'][k]),float(z['lo'][k]),float(z['la'][k]); hy=3.125/110.6; hx=3.125/(111.32*math.cos(math.radians(y))); o={}
    a3,b3=int(y//3*3),int(x//3*3)
    for yr,v,p in((2020,'v100','v100/2020'),(2021,'v200','v200/2021')):
        a=rd(f'https://esa-worldcover.s3.eu-central-1.amazonaws.com/{p}/map/ESA_WorldCover_10m_{yr}_{v}_N{a3:02d}E{b3:03d}_Map.tif',x,y,210,0,hx,hy); n=max((a>0).sum(),1); o[f'wc{yr}']={int(c):round(float((a==c).sum()/n),4) for c in np.unique(a) if c}
    t,l=int(math.ceil(y/10)*10),int(x//10*10)
    w=rd(f'https://storage.googleapis.com/global-surface-water/downloads2021/occurrence/occurrence_{l}E_{t}Nv1_4_2021.tif',x,y,210,255,hx,hy); v=(w>0)&(w<=100); o['ever']=round(float(v.mean()),4); o['season']=round(float((v&(w<=50)).mean()),4)
    try:
        e=rd(f'https://copernicus-dem-30m.s3.eu-central-1.amazonaws.com/Copernicus_DSM_COG_10_N{int(y//1):02d}_00_E{int(x//1):03d}_00_DEM/Copernicus_DSM_COG_10_N{int(y//1):02d}_00_E{int(x//1):03d}_00_DEM.tif',x,y,210,-999,hx,hy).astype(float); ok=e>-900; gx,gy=np.gradient(np.where(ok,e,np.nan),30.); s=np.hypot(gx,gy); o['steep']=round(float(np.nanmean(s>.15)),4); o['low']=round(float(np.nanpercentile(np.where(ok,e,np.nan),50)),1)
    except Exception as er: pass
    return str(i),o
todo=[k for k in range(len(z['i'])) if str(int(z['i'][k])) not in R]; t0=time.time(); bad=0
with cf.ThreadPoolExecutor(28) as ex:
    fu=[ex.submit(one,k) for k in todo]
    for n,f in enumerate(cf.as_completed(fu)):
        try: i,o=f.result(); R[i]=o
        except Exception as e:
            bad+=1; 
            if bad<4: print(str(e)[:160],flush=True)
        if n%200==199: print(n+1,len(todo),round(time.time()-t0),bad,flush=True); json.dump(R,open(F,'w'))
json.dump(R,open(F,'w')); print('done',len(R),bad,round(time.time()-t0))
