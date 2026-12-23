from select_ import *
t2=2020; t1=int(sys.argv[1]) if len(sys.argv)>1 else 2018
Y=W[2023]-W[t2]; set_=W[t2]>10; thr=np.quantile(Y[set_],.95); hot=Y>=thr; m=set_&(W[t2]<1600); r=(W[t2]-W[t1])/(t2-t1); i=nms(r,2500,8,m)
B=[]; e=[1e9,90,70,55,45,35,28,20,12,5]
for hi,lo_ in zip(e,e[1:]):
    q=i[(r[i]>=lo_)&(r[i]<hi)]; 
    if len(q)>=25: B.append([float(np.median(r[q])),float(hot[q].mean()),len(q),float(np.median(Y[q]))])
low=np.flatnonzero(m&(r<5)); B.append([2.0,float(hot[low].mean()),len(low),float(np.median(Y[low]))]); B.append([-50,float(hot[low].mean())*.5,0,0]); B.sort(); print([[round(z,2) for z in b] for b in B],'thr',thr,'base',hot[m].mean())
big_=nms(W[t2],300,8,m); near=nms(-pdist(t2),300,8,m); ring=nms((R[t2]-R[t1]),300,8,m); rnd=np.random.default_rng(5).choice(np.flatnonzero(m),3000,replace=False)
H=lambda z:round(float(hot[z].mean()),3)
row=dict(rule=[H(i[:100]),H(i[:300])],biggest=[H(big_[:100]),H(big_)],ring=[H(ring[:100]),H(ring)],near=[H(near[:100]),H(near)],chance=H(rnd),med=float(np.median(Y[i[:300]])),medall=float(np.median(Y[m]))); print(row)
S_={}
for s in range(len(names['states'])):
    q=[k for k in i[:300] if st[k]==s]; 
    if len(q)>=8: S_[names['states'][s]]=[len(q),H(np.array(q))]
print(S_)
z=np.load('bt.npz') if os.path.exists('bt.npz') else None
if z is not None: 
    for n in('held','allp'): k=nms(z[n],300,8,m); row[n]=[H(k[:100]),H(k)]; print(n,row[n])
json.dump(dict(bins=B,thr=float(thr),row=row,states=S_,chance='less than 1',t1=t1),open('cal.json','w'))
