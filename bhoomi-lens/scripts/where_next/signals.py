from sel_common import *
L=json.load(open('land_out.json')); CA=json.load(open('cand.json')); PJ=json.load(open('/home/claude/ideas/bhoomi-lens/data/projects.json')) if 0 else json.load(open('/home/claude/ideas/bhoomi-lens/data/next/projects.json'))
pts=[(p['ann'],p['t'],p['s'],q) for p in PJ if p['ann'] for q in p['line']]
def near(i,o,types=None):
    q=[q for a,t,s,q in pts if a<=o and (not types or t in types)]; return cKDTree(G3([a[0] for a in q],[a[1] for a in q])).query(xy[i])[0]<=15
dcity=BT.query(xy)[0]
def feats(i,o):
    m3=W[o]-W[o-3]; e=W[o-2]-W[max(o-4,2016)]; l=W[o]-W[o-2]; e=e if o-4>=2016 else (W[2017]-W[2016])*2 # 2019 origin: one early year, scaled
    ring=lambda y:R[y]-W[y]; rg=(ring(o)-ring(o-3)); C3=C[o]-C[o-3]; size=np.where(C3>5,m3*4046.9/np.maximum(C3,1),np.nan)
    wc=lambda k:sum(L[str(k)].get('wc2020',{}).get(c_,0) for c_ in('20','30','40','60'))
    F=dict(accel=(l>e*1.15)[i],spread=rg[i]>np.median(rg[i]),sheds=np.nan_to_num(size[i])>120,project=near(i,o),industry=near(i,o,('industrial','port','freight')),openland=np.array([wc(k)>.5 for k in i]),dry=np.array([L[str(k)].get('ever',1)<.05 for k in i]),city=dcity[i]<45,steady=((W[o]>W[o-1])&(W[o-1]>W[o-2])&(W[o-2]>W[o-3]))[i])
    t=cKDTree(xy[i]); F['cluster']=np.array([len(a)>1 for a in t.query_ball_point(xy[i],15)])
    F['accel+spread']=F['accel']&F['spread']; F['sheds+openland']=F['sheds']&F['openland']; F['spread+openland']=F['spread']&F['openland']; F['project+sheds']=F['project']&F['sheds']; F['five or more']=sum(F[k].astype(int) for k in('accel','spread','sheds','openland','dry','city','steady'))>=5
    return F,m3[i],size[i],rg[i]
def run(o,cn):
    i=np.array(CA[cn]); set_=W[o]>10; Y=W[o+3]-W[o]; hot=(Y>=np.quantile(Y[set_],.95))[i]; F,m3,size,rg=feats(i,o); half=np.array([k%2 for k in st[i]]); dec=np.argsort(np.argsort(-m3))*10//len(i); r={}
    for k,f in F.items():
        def d(mask):
            num=den=0
            for q in range(10):
                a=mask&(dec==q)&f; b=mask&(dec==q)&~f
                if a.sum()>=2 and b.sum()>=2: w=a.sum()*b.sum()/(a.sum()+b.sum()); num+=w*(hot[a].mean()-hot[b].mean()); den+=w
            return round(num/den*100) if den else None
        r[k]=(int(f.sum()),d(half==0),d(half==1),d(half>=0))
    print(o,'n',len(i),'hot',hot.mean().round(3),'size median',np.nanmedian(size).round(0)); return r,hot,F,m3
a,h1,F1,m1=run(2020,'c20'); b,h2,F2,m2=run(2019,'c19')
keep=[]
for k in a: 
    ok=all(v is not None and v>=3 for v in(a[k][1],a[k][2],b[k][3])); keep+= [k] if ok else []; print(f'{k:18s} n={a[k][0]:4d}/{b[k][0]:4d} 2020 half A {a[k][1]} half B {a[k][2]} all {a[k][3]} | 2019 all {b[k][3]} (halves {b[k][1]},{b[k][2]})', 'KEEP' if ok else '')
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import roc_auc_score
def X(F,m,ks): return np.c_[[np.log(np.maximum(m,1))]+[F[k].astype(float) for k in ks]].T
print('train on origin 2019, judge origin 2020: AUC rule only',round(roc_auc_score(h1,m1),3))
for nme,ks in(('kept',keep),('all ten',list(F1)[:10])):
    if not ks: continue
    M=LogisticRegression(C=.5,max_iter=500).fit(X(F2,m2,ks),h2); p=M.predict_proba(X(F1,m1,ks))[:,1]; o=np.argsort(-p); q=np.argsort(-m1); print(nme,ks,'AUC',round(roc_auc_score(h1,p),3),'top100',h1[o[:100]].mean(),'rule',h1[q[:100]].mean(),'top300',h1[o[:300]].mean().round(3),h1[q[:300]].mean().round(3),dict(zip(['m']+ks,M.coef_[0].round(2))))
json.dump(dict(a=a,b=b,keep=keep),open('signals.json','w'))
print('---- held-out states: learn on 2019 origin in other states, judge 2020 in unseen ones')
i1=np.array(CA['c20']); i2=np.array(CA['c19']); G5=np.random.default_rng(3).permutation(len(names['states']))%5
K4=['openland','dry','city','cluster']
import warnings; warnings.filterwarnings('ignore')
def cv(ks):
    p=np.zeros(len(i1))
    for f in range(5):
        tr=G5[st[i2]]!=f; te=G5[st[i1]]==f; M=LogisticRegression(max_iter=500).fit(X(F2,m2,ks)[tr],h2[tr]); p[te]=M.predict_proba(X(F1,m1,ks)[te])[:,1]
    o=np.argsort(-p); return round(roc_auc_score(h1,p),3),h1[o[:100]].mean().round(3),h1[o[:300]].mean().round(3),p
for ks in([],K4,K4+['project'],['openland','city'],list(F1)[:10]): r=cv(ks); print(ks,r[:3])
n1=sum(F1[k].astype(int) for k in K4); n2=sum(F2[k].astype(int) for k in K4)
for c_ in range(5): print('supports',c_,'2020:',(n1==c_).sum(),h1[n1==c_].mean().round(2),'| 2019:',(n2==c_).sum(),h2[n2==c_].mean().round(2))
band=np.digitize(m1/3,[12,18,25,40]); 
for b_ in range(5):
    print('rate band',b_,[( int(((band==b_)&(n1==c_)).sum()), round(float(h1[(band==b_)&(n1==c_)].mean()),2) if ((band==b_)&(n1==c_)).sum()>7 else None) for c_ in range(5)])
# final chance per place: learnt on both origins
Mx=LogisticRegression(max_iter=500).fit(np.r_[X(F1,m1,K4),X(F2,m2,K4)],np.r_[h1,h2]); print(Mx.coef_,Mx.intercept_)
# honest calibration of the held-out predictions
p=cv(K4)[3]
for a_,b_ in((0,.5),(.5,.65),(.65,.75),(.75,.85),(.85,.95),(.95,1)): z=(p>=a_)&(p<b_); print('said',a_,b_,'n',z.sum(),'was',h1[z].mean().round(2) if z.sum() else None)
json.dump(dict(coef=Mx.coef_[0].tolist(),b=float(Mx.intercept_[0]),K=K4),open('sigmodel.json','w'))
