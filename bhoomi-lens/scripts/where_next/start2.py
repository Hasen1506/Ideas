from sel_common import *
Y=W[2023]-W[2020]; set_=W[2020]>10; thr=np.quantile(Y[set_],.95); hot=Y>=thr
dcity=BT.query(xy)[0]; cc={y:C[y] for y in(2017,2018,2020,2023)}
def rule(a,b,mid,lo_=60,hi_=450,km=45,gmin=25,k=60):
    g=W[b]-W[a]; g1=W[mid]-W[a]; g2=W[b]-W[mid]; rg=R[b]-R[a]
    base=(W[b]<1600)&(W[a]>lo_)&(W[a]<hi_)&(g>gmin)&(dcity<km)
    m=base&(g1>0)&(g2>0)
    return nms(np.where(m,g/(W[a]+60),0),k,8,m),m.sum()
for kw in(dict(),dict(km=30),dict(km=60),dict(lo_=100),dict(gmin=40),dict(hi_=600),dict(hi_=600,lo_=100),dict(hi_=600,lo_=100,gmin=40)):
    i,n=rule(2017,2020,2018,**kw); z,n2=rule(2020,2023,2021,**kw); print(kw,n,len(i),'hot',round(hot[i].mean(),2),'median new',round(float(np.median(Y[i]))),'| now',n2,[names['dist'][c['dist'][j]]['n'][:12] for j in z[:14]])
