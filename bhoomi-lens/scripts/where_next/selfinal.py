from sel_common import *
prev=json.load(open('sel.json')); SK_=set(json.load(open('skip.json'))); prev=[o for o in prev if o['i'] not in SK_]
import re as _r; sid=lambda o:_r.sub(r'[^a-z0-9]+','-',(o['n']+' '+o['d'].split(' (')[0]).lower()).strip('-')
prev=[o for o in prev if os.path.exists(f'/tmp/s2/out/{sid(o)}.json')]; pi=np.array([o['i'] for o in prev]); PX=cKDTree(xy[pi]); bad=cKDTree(xy[np.array(list(SK_))])
s2_=s_&(bad.query(xy)[0]>5)
def snap(i,ok):
    c=[(-G[pi[j]],j) for j in PX.query_ball_point(xy[i],4.5) if ok[pi[j]] and G[pi[j]]>=.88*G[i]]; return int(pi[min(c)[1]]) if c else int(i)
def pick(score,k,m):
    out=[];blocked=np.zeros(len(score),bool)
    for i in np.argsort(-score):
        if len(out)>=k: break
        if blocked[i] or not m[i] or score[i]<=0: continue
        j=snap(i,m); 
        if any(nrm(xy[j]-xy[o])<7 for o in out): blocked[T.query_ball_point(xy[i],4)]=True; continue
        out.append(j); blocked[T.query_ball_point(xy[j],8)]=True
    return out
keep=pick(G,150,s2_)
for k,n in enumerate(names['states']):
    have=[i for i in keep if st[i]==k]
    if len(have)>=6 or not (s2_&(st==k)).any(): continue
    for i in pick(G,12,s2_&(st==k)):
        if len(have)>=6: break
        if G[i]>=12 and all(nrm(xy[i]-xy[j])>7.5 for j in keep): keep.append(i); have.append(i)
dcity=BT.query(xy)[0]; m=s2_&(W[2020]>60)&(W[2020]<450)&(G>25)&(dcity<45)&(W[2021]>W[2020])&(W[2023]>W[2021]); start=pick(np.where(m,G/(W[2020]+60),0),70,m)
for i in start:
    if i not in keep: keep.append(i)
byi={o['i']:o for o in prev}; used={byi[i]['n'].lower() for i in keep if i in byi}; out=[]; new=0
for i in keep:
    s=names['states'][st[i]]; S2={'Dadra Nagar Haveli Daman Diu':'Daman, Diu, Dadra and Nagar Haveli','Jammu And Kashmir':'Jammu and Kashmir'}.get(s,s)
    if i in byi: o=dict(byi[i])
    else:
        j=nm(i,used)
        if j is None:
            c_=[(nrm(pxy[a]-xy[i]),a) for a in PT.query_ball_point(xy[i],7) if raw_[a]['n'].lower() not in used and raw_[a]['k']!=4 and len(raw_[a]['n'])<=24]; j=min(c_)[1] if c_ else None
        if j is None: print('unnamed',lo[i],la[i],G[i]); continue
        p=raw_[j]; used.add(p['n'].lower()); L=p['c'].get(LANG.get(s,'hi'),''); L='' if L==p['n'] or re.match(r'[A-Za-z]',L or 'a') else L; new+=1
        o=dict(i=int(i),n=p['n'],l=L,d=dist(names['dist'][c['dist'][i]]['n'],s),s=S2,x=round(float(lo[i]),5),y=round(float(la[i]),5))
    dd,b=BT.query(xy[i]); cc=CITY[big[b]]; ang=(np.degrees(np.arctan2((lo[i]-cc['lon'])*np.cos(np.radians(la[i])),la[i]-cc['lat']))+360)%360; DIR=['north','north-east','east','south-east','south','south-west','west','north-west'][int((ang+22.5)//45)%8]
    o.update(g=round(float(G[i]),1),c=[cc['n'],round(float(dd)),DIR] if dd<=60 else None,w=[round(float(W[y][i])) for y in ys]); out.append(o)
json.dump(out,open('sel.json','w'),ensure_ascii=False); json.dump([int(i) for i in start],open('start.json','w'))
print(len(out),'new',new,'start',len(start),[ (o['n'],o['d'],o['w'][0],o['w'][-1]) for o in out if o['i'] not in byi][:60])
