import json,sys,os,re,time
from s2 import *
from concurrent.futures import ProcessPoolExecutor
O='/tmp/s2/out'; os.makedirs(O,exist_ok=True)
sel=json.load(open('/tmp/an/sel.json')); 
def sid(o): return re.sub(r'[^a-z0-9]+','-',(o['n']+' '+o['d'].split(' (')[0]).lower()).strip('-')
def job(o):
    k=sid(o); f=f'{O}/{k}.json'
    if os.path.exists(f): return k,'have'
    try:
        r={}
        for tag,ys,ms in(('a',[2018,2017,2019],(1,2,3,4,5,11,12)),('b',[2026,2025],(11,10,4,3,2,1,5) )):
            c,p=best(o['y'],o['x'],ys,ms,want=.985)
            if not p or c<.9: return k,f'cloudy {tag} {c}'
            Image.fromarray(tone(chip(p,o['y'],o['x'],3000,640))).save(f'{O}/{k}-{tag}.webp',quality=60,method=5)
            d=re.search(r'_(\d{8})_',p).group(1); r['d'+tag]=f'{d[:4]}-{d[4:6]}-{d[6:]}'; r['clear'+tag]=round(c,3); r['p'+tag]=p
        with rasterio.open('/vsicurl/'+B+p+'SCL.tif') as ds:
            w,_=window(ds,o['y'],o['x'],3000); a=ds.read(1,window=w,out_shape=(150,150),boundless=True,fill_value=0,resampling=Resampling.nearest); r['water']=round(float((a==6).mean()),3)
        json.dump(r,open(f,'w')); return k,r
    except Exception as e: return k,'ERR '+str(e)[:120]
if __name__=='__main__':
    t=time.time(); n=0
    with ProcessPoolExecutor(5) as ex:
        for k,r in ex.map(job,sel):
            n+=1
            if isinstance(r,str) and r!='have': print(k,r,flush=True)
            if n%20==0: print(n,round(time.time()-t),flush=True)
    print('done',flush=True)
