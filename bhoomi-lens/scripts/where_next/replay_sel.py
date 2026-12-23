from select_ import *
import collections
rng=np.random.default_rng(2020); sts=[k for k,n in enumerate(names['states']) if (st==k).sum()>9000]
g=(W[2020]-W[2017]); Y=W[2023]-W[2020]; rounds=[]; order=rng.permutation(sts); tried=0
def nm(i):
    c=[]
    for j in PT.query_ball_point(xy[i],4.5):
        p=raw_[j]; 
        if re.search(r'dham$|park$|vihar$|enclave|garden|society|heights|industrial|sector|phase|colony|camp',p['n'],re.I) or len(p['n'])>22: continue
        if st[T.query(pxy[j])[1]]!=st[i]: continue
        c.append((nrm(pxy[j]-xy[i])+{0:1.5,1:-.4,2:.9,3:.4,4:1.6}[p['k']],p['n']))
    return min(c)[1] if c else None
for k in order:
    m=(st==k)&(W[2016]>100)&(W[2020]<700); pool=nms(g,60,9,m); pool=[i for i in pool if g[i]>8 and nm(i)]
    if len(pool)<12: continue
    for t in range(3000):
        q=rng.choice(pool,4,replace=False); y=np.sort(Y[q])[::-1]; tried+=1
        if y[0]>80 and y[0]>=1.8*max(y[1],1) and len({nm(i) for i in q})==4: break
    else: continue
    rounds.append(dict(state=names['states'][k],pick=int(np.argmax(g[q])),best=int(np.argmax(Y[q])),o=[dict(i=int(i),n=nm(i),d=re.sub(r'\s*\(.*','',names['dist'][c['dist'][i]]['n']),x=float(lo[i]),y=float(la[i]),Y=[round(float(W[z][i])) for z in(2016,2017,2020,2023)]) for i in q]))
    if len(rounds)>=12: break
print('tried',tried,[(r['state'],r['pick']==r['best'],[(o['n'],o['Y']) for o in r['o']]) for r in rounds]); json.dump(rounds,open('replay.json','w'))
# how often would the ranking win such rounds in general
w=[];b=[]
for k in sts:
    m=(st==k)&(W[2016]>100)&(W[2020]<700); pool=nms(g,60,9,m); pool=pool[g[pool]>8]
    if len(pool)<12: continue
    for t in range(300):
        q=rng.choice(pool,4,replace=False); y=np.sort(Y[q])[::-1]
        if y[0]>80 and y[0]>=1.8*max(y[1],1): w.append(np.argmax(g[q])==np.argmax(Y[q])); b.append(np.argmax(W[2020][q])==np.argmax(Y[q]))
print('ranking wins',np.mean(w),'biggest wins',np.mean(b),len(w))
