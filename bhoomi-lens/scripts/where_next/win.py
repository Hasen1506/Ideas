# 6.25 km squares: is the ranking better than simple rules? Everything dated.
import numpy as np,json,sys
from scipy.spatial import cKDTree
from scipy.stats import spearmanr
import lightgbm as lgb
c=np.load('cells2.npz'); S=np.load('stack.npz'); lo,la,st=c['lon'],c['lat'],c['state']; names=json.load(open('names.json')); ys=[int(y) for y in S['years']]
def G3(lon,lat):
    lon=np.radians(np.asarray(lon,float)); lat=np.radians(np.asarray(lat,float)); return 6371.0*np.stack([np.cos(lat)*np.cos(lon),np.cos(lat)*np.sin(lon),np.sin(lat)],-1)
nrm=lambda v:np.sqrt((np.asarray(v)**2).sum(-1))
xy=G3(lo,la); T=cKDTree(xy)
import os
if not os.path.exists('nn.npy'): np.save('nn.npy',T.query(xy,k=121,workers=4)[1].astype('i4'))
nn=np.load('nn.npy'); A=1.5625*247.105 # acres per cell
W={y:(S[f'b{y}'][nn[:,:25]].sum(1)*A) for y in ys}   # acres of roof in the ~6 km square
R={y:(S[f'b{y}'][nn].sum(1)*A) for y in ys}          # same, ~14 km across
C={y:(S[f'c{y}'][nn[:,:25]].sum(1)) for y in ys}
P=json.load(open('proj.json'))
def pdist(year):
    p=np.array([q for r in P if r['ann'] and r['ann']<=year for q in r['pts']]); t=cKDTree(G3(p[:,0],p[:,1])); return np.minimum(t.query(xy)[0],200)
FN=['roof','growth','ring roof','ring growth','count','count growth','peak cell','relative growth','ring share of growth','project distance']
def F(t0,t1):
    d=t1-t0; g=(W[t1]-W[t0])/d; rg=(R[t1]-R[t0])/d; return np.c_[W[t1],g,R[t1],rg,C[t1],(C[t1]-C[t0])/d,S[f'b{t1}'][nn[:,:25]].max(1),g/(W[t1]+20),g/(rg+5),pdist(t1)]
def nms(score,k,r=8,mask=None):
    o=np.argsort(-score); sel=[]; blocked=np.zeros(len(score),bool)
    if mask is not None: blocked|=~mask
    for i in o:
        if blocked[i]: continue
        sel.append(i); blocked[T.query_ball_point(xy[i],r)]=True
        if len(sel)>=k: break
    return np.array(sel)
par=dict(objective='regression',learning_rate=.05,num_leaves=31,min_child_samples=400,subsample=.5,subsample_freq=1,colsample_bytree=.8,verbose=-1,num_threads=3)
def fit(X,y,m): 
    r=np.random.default_rng(1); i=np.flatnonzero(m); i=r.choice(i,min(len(i),350000),replace=False); return lgb.train(par,lgb.Dataset(X[i],y[i]),160)
if __name__=='__main__':
    t0,t1,t2,t3=2016,2018,2020,2023
    set_=W[t2]>10; Y=W[t3]-W[t2]; rg=np.random.default_rng(0)
    thr=np.quantile(Y[set_],.95); hot=Y>=thr; print('settled squares',set_.sum(),'fast = top 5%: at least',round(thr),'acres of new roof in 3 years')
    Xtr,ytr,Xte=F(t0,t1),(W[t2]-W[t1])/2,F(t1,t2); tr=W[t1]>10
    g=rg.permutation(len(names['states']))%5; gs=g[st]; held=np.zeros(len(Y))
    for f in range(5): held[gs==f]=fit(Xtr,ytr,tr&(gs!=f)).predict(Xte[gs==f])
    m=fit(Xtr,ytr,tr); allp=m.predict(Xte)
    M={'chance':rg.random(len(Y)),'biggest already':Xte[:,0],'same growth again':Xte[:,1],'growth around it':Xte[:,3],'near an announced project':-Xte[:,9],'model, state never seen':held,'model':allp}
    out={}
    for n,s in M.items():
        r={}; 
        for k in (100,300,1000):
            i=nms(s,k,8,set_); r[k]=[float(hot[i].mean()),float(np.median(Y[i]))]
        r['rho']=float(spearmanr(s[set_][::11],Y[set_][::11])[0]); out[n]=r; print(f"{n:28s}",{k:(round(v[0],3),round(v[1])) for k,v in r.items() if k!='rho'},'rho',round(r['rho'],3))
    perf=nms(Y,1000,8,set_); print('best possible median acres',[round(float(np.median(Y[perf[:k]]))) for k in(100,300,1000)])
    print(sorted(zip((m.feature_importance('gain')/m.feature_importance('gain').sum()).round(3),FN),reverse=True))
    np.savez('bt.npz',held=held,allp=allp,Y=Y,hot=hot,set_=set_); json.dump(dict(thr=float(thr),out=out),open('bt.json','w'))
