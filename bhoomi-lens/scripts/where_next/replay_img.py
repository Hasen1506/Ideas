import sys,json,os; sys.path.insert(0,'/tmp/s2')
from retry import *
D='/home/claude/ideas/bhoomi-lens/data/next/img'
R=json.load(open('/tmp/an/replay.json')); C='/tmp/s2/rep'; os.makedirs(C,exist_ok=True)
def one(a):
    k,o,tag=a; f=f'{C}/r{k}-{o["i"]}-{tag}'
    if os.path.exists(f+'.json'): return a,json.load(open(f+'.json'))
    ys,ms=([2020],(1,2,3,4,5,11,12)) if tag=='a' else ([2023,2024],(11,12,10,1,2,3,4,5))
    c,p=best2(o['y'],o['x'],ys,ms)
    if not p or c<.94: return a,None
    Image.fromarray(tone(chip(p,o['y'],o['x'],3000,640))).save(f+'.webp',quality=56,method=5); d=re.search(r'_(\d{8})_',p).group(1); r=f'{d[:4]}-{d[4:6]}-{d[6:]}'; json.dump(r,open(f+'.json','w')); return a,r
if __name__=='__main__':
    jobs=[(k,o,t) for k,r in enumerate(R) for o in r['o'] for t in('a',)]+[(k,r['o'][r['best']],'b') for k,r in enumerate(R)]
    with ProcessPoolExecutor(6) as ex:
        for a,r in ex.map(one,jobs): print(a[0],a[1]['n'],a[2],r,flush=True)
    print('done')
