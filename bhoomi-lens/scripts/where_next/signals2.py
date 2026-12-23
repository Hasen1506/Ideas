import io,contextlib
with contextlib.redirect_stdout(io.StringIO()): exec(open('signals.py').read().split("a,h1,F1,m1=run(2020")[0])
lu=np.load('geo/lu.npz',allow_pickle=True); inf=np.load('geo/inf.npz',allow_pickle=True); tr=lambda x,y:cKDTree(G3(x,y))
road=np.load('geo/road.npz')['p']; rail=np.load('geo/rail.npz')['p']; RT_=tr(road[:,0],road[:,1])
stn=np.isin(inf['cls'],['railway_station','railway_halt']); ST_=tr(inf['x'][stn],inf['y'][stn]); air=np.isin(inf['cls'],['airport','international_airport','regional_airport']); AT=tr(inf['x'][air],inf['y'][air])
def extra(i,o):
    m=lu['i']&(lu['up']<=f'{o}-06-30'); t=tr(lu['x'][m],lu['y'][m]); a=lu['ac'][m]; ind=np.array([a[q].sum() if q else 0 for q in t.query_ball_point(xy[i],5)])
    p=lu['p']&(lu['ac']>20); pt=tr(lu['x'][p],lu['y'][p])
    return {'highway 2 km':RT_.query(xy[i])[0]<=2,'station 5 km':ST_.query(xy[i])[0]<=5,'airport 30 km':AT.query(xy[i])[0]<=30,'mapped industry 5 km':ind>=50,'army or forest 4 km':pt.query(xy[i])[0]<=4}
def run(o,cn):
    i=np.array(CA[cn]); set_=W[o]>10; Y=W[o+3]-W[o]; hot=(Y>=np.quantile(Y[set_],.95))[i]; F,m3,s_,r_=feats(i,o); E=extra(i,o); half=np.array([k%2 for k in st[i]]); dec=np.argsort(np.argsort(-m3))*10//len(i); r={}
    for k,f in E.items():
        def d(mask):
            num=den=0
            for q in range(10):
                a=mask&(dec==q)&f; b=mask&(dec==q)&~f
                if a.sum()>=2 and b.sum()>=2: w=a.sum()*b.sum()/(a.sum()+b.sum()); num+=w*(hot[a].mean()-hot[b].mean()); den+=w
            return round(num/den*100) if den else None
        r[k]=(int(f.sum()),d(half==0),d(half==1),d(half>=0))
    return r,hot,{**F,**E},m3,i
a,h1,F1,m1,i1=run(2020,'c20'); b,h2,F2,m2,i2=run(2019,'c19'); keep=[]
for k in a:
    ok=all(v is not None and v>=3 for v in(a[k][1],a[k][2],b[k][3])); keep+=[k] if ok else []; print(f'{k:22s} n={a[k][0]}/{b[k][0]} 2020 halves {a[k][1]},{a[k][2]} all {a[k][3]} | 2019 {b[k][3]}','KEEP' if ok else '')
from sklearn.linear_model import LogisticRegression; from sklearn.metrics import roc_auc_score
G5=np.random.default_rng(3).permutation(len(names['states']))%5; K4=['openland','dry','city','cluster']
X=lambda F,m,ks:np.c_[[np.log(np.maximum(m,1))]+[F[k].astype(float) for k in ks]].T
def cv(ks):
    p=np.zeros(len(i1))
    for f in range(5): te=G5[st[i1]]==f; p[te]=LogisticRegression(max_iter=500).fit(X(F2,m2,ks)[G5[st[i2]]!=f],h2[G5[st[i2]]!=f]).predict_proba(X(F1,m1,ks)[te])[:,1]
    o=np.argsort(-p); return round(roc_auc_score(h1,p),3),h1[o[:100]].mean().round(3),h1[o[:300]].mean().round(3)
for ks in(K4,K4+keep,K4+list(a)): print(ks,cv(ks))
json.dump(dict(a=a,b=b,keep=keep),open('signals2.json','w'))
