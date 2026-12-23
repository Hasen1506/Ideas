from win import *
import re
from scipy.stats import spearmanr
idx=json.load(open('/home/claude/ideas/bhoomi-lens/data/streets/index.json')); V=[v for v in idx['villages'] if v[7]]
vx=G3([v[8] for v in V],[v[7] for v in V]); d,i=T.query(vx)
g1=W[2020][i]-W[2016][i]; rel=g1/(W[2016][i]+20); g2=W[2023][i]-W[2020][i]
s17=np.array([np.nan if v[9] is None else v[9] for v in V],float); s23=np.array([np.nan if v[10] is None else v[10] for v in V],float); add=np.array([v[11] for v in V],float)
m=np.isfinite(s17); print('villages',len(V),'with same-street change',m.sum())
print('building 2016-20 vs same-street official rate 2017->2024: rho abs',round(spearmanr(g1[m],s17[m])[0],3),'rel',round(spearmanr(rel[m],s17[m])[0],3))
q=np.quantile(g1[m],[.5,.9]); print('median rate change: bottom half',np.median(s17[m][g1[m]<=q[0]]),'top tenth',np.median(s17[m][g1[m]>=q[1]]))
print('dated new streets since 2024 vs building 2020-23 rho',round(spearmanr(g2,add)[0],3),'share with any: top tenth',round((add[g2>=np.quantile(g2,.9)]>0).mean(),2),'bottom half',round((add[g2<=np.median(g2)]>0).mean(),2))
# RERA 2024-26 (not used by the ranking) against the ranking from maps to 2023
t=open('/home/claude/ideas/bhoomi-lens/data/private.js').read(); j=json.loads(t[t.index('{'):t.rindex('}')+1]) if t.lstrip()[0]!='(' else None
R=[r for r in j['rera'] if 'Layout' in r[6]]; rp=cKDTree(G3([r[0] for r in R],[r[1] for r in R]))
tn=names['states'].index('Tamil Nadu'); mask=(st==tn)&(W[2020]>10)&(W[2023]<1600); G=W[2023]-W[2020]
def cnt(ix): return np.array([len(a) for a in rp.query_ball_point(xy[ix],5)])
top=nms(G,40,8,mask); big=nms(W[2020],40,8,mask); r=np.random.default_rng(1).choice(np.flatnonzero(mask),400,replace=False)
print('RERA layouts',len(R),'within 5km: ranking top40 mean',cnt(top).mean(),'any',(cnt(top)>0).mean(),'| biggest 40',cnt(big).mean(),(cnt(big)>0).mean(),'| random settled',cnt(r).mean(),(cnt(r)>0).mean())
