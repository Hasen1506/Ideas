from select_ import *
import shutil,collections,subprocess,sys
sys.path.insert(0,'/tmp/s2'); from chips import sid
DN='/home/claude/ideas/bhoomi-lens/data/next'; os.makedirs(DN+'/p',exist_ok=True); os.makedirs(DN+'/img',exist_ok=True)
SKIP=set(json.load(open('skip.json')))
allys=[y for y in range(2016,2024) if y in ys]; CAL=json.load(open('cal.json'))
def prob(rate):
    x=[c[0] for c in CAL['bins']]; v=[c[1] for c in CAL['bins']]; return float(np.interp(rate,x,v))
def iso(v):  # roofs seldom vanish: pool years that go down
    v=list(map(float,v)); w=[[a,1] for a in v]; i=0
    while i<len(w)-1:
        if w[i][0]>w[i+1][0]+1e-9: a,b=w[i],w[i+1]; w[i:i+2]=[[(a[0]*a[1]+b[0]*b[1])/(a[1]+b[1]),a[1]+b[1]]]; i=max(i-1,0)
        else: i+=1
    return [a for a,n in w for _ in range(n)]
sel=[o for o in json.load(open('sel.json')) if o['i'] not in SKIP]; proj=json.load(open(DN+'/projects.json'))
t=open('/home/claude/ideas/bhoomi-lens/data/private.js').read(); j=json.loads(t[t.index('{'):t.rindex('}')+1])
RE=j['rera']; rxy=G3([r[0] for r in RE],[r[1] for r in RE]); RT=cKDTree(rxy); lay=np.array(['Layout' in r[6] for r in RE])
INV=j['inv']; ixy=G3([r['ll'][0] for r in INV],[r['ll'][1] for r in INV])
SI=json.load(open('/home/claude/ideas/bhoomi-lens/data/streets/index.json')); SV=[v for v in SI['villages'] if v[7]]; sxy=G3([v[8] for v in SV],[v[7] for v in SV]); ST=cKDTree(sxy)
MH={'Pune':13034,'Thane':7003,'Mumbai Suburban':6326,'Raigarh':5406,'Raigad':5406,'Nashik':3840,'Nagpur':2520,'Mumbai City':1291,'Aurangabad':1186,'Ratnagiri':973,'Satara':970,'Kolhapur':783,'Sangli':733,'Solapur':474,'Ahmadnagar':418,'Ahmednagar':418,'Wardha':252,'Jalgaon':192,'Jalna':62,'Nandurbar':10}
SOUTH={'Tamil Nadu','Karnataka','Andhra Pradesh','Telangana','Kerala'}
def pkm(o,q): 
    a=G3([c_[0] for c_ in q['line']],[c_[1] for c_ in q['line']]); me=G3(o['x'],o['y']); return float(nrm(a-me).min())
LAND=json.load(open('land_out.json')); SM=json.load(open('sigmodel.json')); DIRS=['north','north-east','east','south-east','south','south-west','west','north-west']
CITY=[p for p in raw_ if p['k']==0 and p['pop']>=400000]; DC=cKDTree(G3([p['lon'] for p in CITY],[p['lat'] for p in CITY])).query(xy)[0]
def op_20(i): return sum(LAND[str(i)]['wc2020'].get(z,0) for z in('20','30','40','60')) if str(i) in LAND and 'wc2020' in LAND[str(i)] else 0
cnow=nms(np.where((W[2023]>10)&(W[2023]<1600),G,0),700,8,(W[2023]>10)&(W[2023]<1600)); ct=cKDTree(xy[cnow]); CLU={o['i']:sum(1 for d_ in ct.query(xy[o['i']],k=4)[0] if 5<d_<=15)>0 for o in sel}
t_=open('/home/claude/ideas/bhoomi-lens/data/evidence.js').read(); EV_=json.loads(t_[t_.index('{'):t_.rindex('}')+1])['localities']; EXY=G3([e['lon'] for e in EV_],[e['lat'] for e in EV_]); base_hot=np.quantile((W[2023]-W[2020])[W[2020]>10],.95)
P_=[]; miss=[]; idx_={}
for o in sel:
    k=sid(o); f=f'/tmp/s2/out/{k}.json'
    if not os.path.exists(f): miss.append(k); continue
    im=json.load(open(f)); i=o['i']; me=xy[i]; b=iso([W[y][i] for y in allys]); rate=(W[2023][i]-W[2020][i])/3
    near=[q for q in proj if pkm(o,q)<=15]; x=dict(south=o['s'] in SOUTH,water=im.get('water',0))
    gf=f'/tmp/s2/grid/{k}.json'
    if os.path.exists(gf): x['grid']=json.load(open(gf))
    ev=dict(projects=len(near),rera=None)
    if o['s']=='Tamil Nadu':
        q=RT.query_ball_point(me,5); nl=int(lay[q].sum()) if q else 0; x['rera']=dict(b=len(q)-nl,layouts=nl,u='https://rera.tn.gov.in/'); ev['rera']=len(q)
        d,v=ST.query(me); 
        if d<4:
            v=SV[v]; x['rates']=dict(v=v[3],m=v[6],g=v[9],id=f'{v[0]}-{v[1]}')
            S_=json.load(open(f'/home/claude/ideas/bhoomi-lens/data/streets/{v[0]}.json')); byd=collections.defaultdict(list)
            for vv in ST.query_ball_point(me,4):
                w=SV[vv]; 
                try: S2=json.load(open(f'/home/claude/ideas/bhoomi-lens/data/streets/{w[0]}.json'))['villages'][w[1]]
                except KeyError: continue
                for r in S2:
                    if r[3] and r[4]: byd[(r[3][:7],w[3])].append(r[0])
            x['streets']=[dict(d=dd,v=vn,n=len(a),eg=next((z for z in a if re.match(r'^[A-Za-z .&]+$',z)),'')) for (dd,vn),a in sorted(byd.items(),reverse=True)[:4]]
    if o['s']=='Maharashtra' and o['d'] in MH: x['reraDistrict']=MH[o['d']]
    q=np.flatnonzero(nrm(ixy-me)<=15); x['industry']=[dict(n=f"{INV[a]['co']}, {INV[a]['loc'].split(',')[0]}",s=f"{INV[a]['p']}. Status: {INV[a]['s']}.",d=INV[a]['sd'],km=round(float(nrm(ixy[a]-me))),u=INV[a]['src'][0]['u'] if INV[a]['src'] else '') for a in q]; ev['industry']=len(q)
    lf=LAND.get(str(i),{}); wc=lf.get('wc2021',{}); op=sum(wc.get(z,0) for z in('20','30','40','60'))
    ring_=lambda y:R[y][i]-W[y][i]; oct_=[]
    nb=np.array(T.query_ball_point(me,14)); nb=nb[nrm(xy[nb]-me)>4]; an_=(np.degrees(np.arctan2((lo[nb]-lo[i])*np.cos(np.radians(la[i])),la[nb]-la[i]))+382.5)%360//45
    ad=(S['b2023'][nb]-S['b2020'][nb])*A; tot=max(ad.sum(),1); oc=[float(ad[an_==q].sum()/tot) for q in range(8)]; bo=int(np.argmax(oc))
    dC=float(C[2023][i]-C[2016][i]); dA=float(W[2023][i]-W[2016][i])
    x['case']=dict(g1=round(float(W[2020][i]-W[2017][i])),g2=round(float(W[2023][i]-W[2020][i])),ring=round(float(ring_(2023)/max(ring_(2020),1)-1)*100),from_=[DIRS[bo],round(oc[bo]*100)] if oc[bo]>.24 else None,size=round(dA*4046.9/dC) if dC>40 else None,open=round(op*100),built=round(wc.get('50',0)*100),trees=round(wc.get('10',0)*100),ever=round(lf.get('ever',0)*100),season=round(lf.get('season',0)*100),steep=round(lf.get('steep',0)*100),
      four=[int(op_20(i)>.5),int(lf.get('ever',1)<.05),int(DC[i]<45),int(CLU[i])] if lf else None)
    ask=[(round(float(z_),1),e['loc'],e['typ'],e.get('n_sites',1),e.get('n_points',0)) for z_,e in zip(nrm(EXY-me),EV_) if z_<=6 and e.get('typ')]; ask.sort()
    if ask: x['ask']=[dict(km=a_[0],n=a_[1],r=round(a_[2]),s=a_[3]) for a_ in ask[:2]]
    if x['case']['four'] is not None: pr=1/(1+np.exp(-(SM['b']+SM['coef'][0]*np.log(max(x['case']['g2'],1))+sum(c_*v_ for c_,v_ in zip(SM['coef'][1:],x['case']['four'])))))
    json.dump(x,open(f'{DN}/p/{k}.json','w'),ensure_ascii=False,separators=(',',':'))
    for s in 'ab': shutil.copy(f'/tmp/s2/out/{k}-{s}.webp',f'{DN}/img/{k}-{s}.webp')
    im_=__import__('PIL.Image').Image.open(f'{DN}/img/{k}-b.webp').resize((184,184),1); im_.save(f'{DN}/img/{k}-t.webp',quality=62,method=6)
    nm_={'Kodad Karajgoan Raod':'Karajgaon'}.get(o['n'],o['n']); nm_=' '.join(w[:1].upper()+w[1:] for w in nm_.split(' ')) if nm_[:1].islower() else nm_
    P_.append(dict(id=k,n=nm_,l=o['l'],d=o['d'],s=o['s'],c=o['c'],x=o['x'],y=o['y'],b=[round(v) for v in b],g=round(rate*3),p=round(float(min(pr,.93)) if x['case']['four'] is not None and x['case']['g2']>=30 else prob(rate),2),r={},ev=ev,_pr=float(pr) if x['case']['four'] is not None and x['case']['g2']>=30 else float(prob(rate))*.5,img=dict(a=f'data/next/img/{k}-a.webp',b=f'data/next/img/{k}-b.webp',da=im['da'],db=im['db']))); idx_[i]=P_[-1]
P_.sort(key=lambda p:-p['_pr'])
for n,p in enumerate(P_): p['r']['most']=n+1; p['o']=round(p.pop('_pr'),4)
START=json.load(open('start.json'))[:60]; byi={i:p for i,p in idx_.items()}; sn=0
for i in START:
    if i in byi: sn+=1; byi[i]['r']['start']=sn; pass
sts=collections.Counter(p['s'] for p in P_)
json.dump(dict(years=allys,made='2026-12-23',test=dict(start=9),states=[dict(n=s,k=k) for s,k in sorted(sts.items())],places=P_),open(DN+'/places.json','w'),ensure_ascii=False,separators=(',',':'))
print('places',len(P_),'missing',miss,os.path.getsize(DN+'/places.json'))
# every city and town
tw=[];seen=set(p['id'] for p in P_)
for p in raw_:
    if p['k']>1: continue
    q=G3(p['lon'],p['lat']); d,i=T.query(q)
    if d>1.5: continue
    s=names['states'][st[i]]; D=names['dist'][c['dist'][i]]['n']; k=sid(dict(n=p['n'],d=re.sub(r'\s*\(.*','',D))); 
    if k in seen: k+='-town'
    if k in seen: continue
    seen.add(k); w=iso([W[y][i] for y in allys]); L=p['c'].get(LANG.get(s,'hi'),''); r=(W[2023][i]-W[2020][i])/3
    tw.append(dict(id=k,n=p['n'],l='' if L==p['n'] else L,d=re.sub(r'\s*\(.*','',D),s=s,x=round(p['lon'],4),y=round(p['lat'],4),b=[round(v) for v in w],p=round(prob(r),2) if W[2023][i]<1600 else None))
json.dump(dict(places=tw),open(DN+'/towns.json','w'),ensure_ascii=False,separators=(',',':')); print('towns',len(tw),os.path.getsize(DN+'/towns.json'))
a,b=S['b2016']*A,S['b2023']*A; g=b-a; mn=next(t for t in (8,10,12,14,16,18,20,24) if (g>=t).sum()<26000); m=g>=mn; o=np.argsort(-g[m])
json.dump(dict(min=mn,c=[[round(float(x_),3),round(float(y_),3),round(float(p)),round(float(q))] for x_,y_,p,q in np.c_[lo[m],la[m],a[m],b[m]][o]]),open(DN+'/cells.json','w'),separators=(',',':')); print('cells',m.sum(),'min',mn,os.path.getsize(DN+'/cells.json'))

json.dump(dict(read='2026-12-23',layers=[
 dict(id='roofs',n='Roof growth',on='2023',why='newest',t='Measured from space once a year, on 30 June, from 2016 to 2023. No later year was published when we read it. This decides the ranking.',u='https://sites.research.google/gr/open-buildings/temporal/'),
 dict(id='photos',n='Photos of each place',on=max(p['img']['db'] for p in P_),t='One clear day in 2018 or 2017, and one in 2026. The date is stamped on every photo. Most of the 2026 ones are from May, before the rains.',u='https://sentinels.copernicus.eu/'),
 dict(id='projects',n='Big projects',on='2026-10-24',t='Each of the 186 was checked by 24 Oct 2026. Parandur airport was checked again on 22 Dec 2026.'),
 dict(id='rera',n='RERA filings',on='2026-10-23',t='Tamil Nadu buildings from Feb 2024 to 23 Oct 2026, but plot layouts only from 2 Jan to 9 Apr 2025. In Maharashtra, totals for 18 of 36 districts, read on 23 Dec 2026. No other state yet.',u='https://rera.tn.gov.in/'),
 dict(id='industry',n='Factories and offices',on='2026-08-18',t='71 announced investments in five southern states. The newest status is from 18 Aug 2026.'),
 dict(id='rates',n='Official street rates',on='2026-10-24',t='The 2024 Tamil Nadu register, with changes dated up to 24 Oct 2026. A street with no date shows its 2024 rate.',u='https://tnreginet.gov.in/'),
 dict(id='names',n='Place names',on='2026-12-16',t='Overture Maps release of 16 Dec 2026.',u='https://overturemaps.org/'),
 dict(id='street',n='Street map',on='',t='Loaded live from OpenFreeMap, which rebuilds it from OpenStreetMap. The Map screen shows the date of the copy it received.',u='https://openfreemap.org/'),
 dict(id='old',n='Older scenario map',on='2025',t='Its satellite layer is a cloud-free blend of 2025. Its water history covers 1984 to 2024. Its recent-scene button fetches one dated photo.')]),open(DN+'/fresh.json','w'),ensure_ascii=False,separators=(',',':'))
