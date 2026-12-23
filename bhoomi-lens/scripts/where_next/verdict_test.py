import io,contextlib
src=open('signals2.py').read().split("def cv(ks)")[0]
with contextlib.redirect_stdout(io.StringIO()): exec(src)
p=np.zeros(len(i1)); ks=K4
for f in range(5): te=G5[st[i1]]==f; p[te]=LogisticRegression(max_iter=500).fit(X(F2,m2,ks)[G5[st[i2]]!=f],h2[G5[st[i2]]!=f]).predict_proba(X(F1,m1,ks)[te])[:,1]
print(len(i1),h1.mean(),'m3 range',np.quantile(m1,[0,.5,.9]))
go=(m1>=31)&(p>=.7); skip=p<.5; wait=~go&~skip
# spaced 8 km apart, best first
from scipy.spatial import cKDTree
def spaced(mask):
    o=[i for i in np.argsort(-p) if mask[i]]; t=cKDTree(xy[i1]); blocked=np.zeros(len(i1),bool); r=[]
    for i in o:
        if blocked[i]: continue
        r.append(i); blocked[t.query_ball_point(xy[i1][i],8)]=True
    return np.array(r)
fast=m1>=12
for n,g in(('go',go),('wait',wait&fast),('skip',skip&fast)):
    s=spaced(g); print(n,g.sum(),h1[g].mean().round(3),'spaced',len(s),h1[s].mean().round(3))
json.dump([['go','Go and look',round(100*h1[go].mean()),int(go.sum())],['wait','Wait',round(100*h1[wait].mean()),int(wait.sum())],['skip','Skip',round(100*h1[skip].mean()),int(skip.sum())]],open('verdict.json','w'))
