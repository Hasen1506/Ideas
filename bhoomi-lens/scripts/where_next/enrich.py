# Adds mapped industry, building sites, access and RERA counts to each place. Run after export.py, before build_case.mjs.
import numpy as np,json,re,glob
from scipy.spatial import cKDTree
def G3(lon,lat):
    lon=np.radians(np.asarray(lon,float)); lat=np.radians(np.asarray(lat,float)); return 6371.0*np.stack([np.cos(lat)*np.cos(lon),np.cos(lat)*np.sin(lon),np.sin(lat)],-1)
DN='/home/claude/ideas/bhoomi-lens/data/next/'; J=lambda f:json.load(open(f))
lu=np.load('geo/lu.npz',allow_pickle=True); lu={k:lu[k] for k in lu.files}; inf=np.load('geo/inf.npz',allow_pickle=True); inf={k:inf[k] for k in inf.files}
tr=lambda x,y:cKDTree(G3(x,y)); road=np.load('geo/road.npz')['p']; RT=tr(road[:,0],road[:,1])
NOFLY=re.compile(r'Safdarjung|Begumpet|Jakkur|Behala|Sarsawa|Kota |Patiala|Narnaul|Bhilai|Warangal|Dhanbad|Kailashahar|Comilla|Bhadrapur|Simara|^Rajkot Airport$|Sahnewal|Ambikapur|Rupsi|Pasighat|Pakyong|Shimla|Homalin|Chorhata') # no regular flights that we know of, or across a border
ok=lambda n:bool(re.match(r"^[A-Za-z][A-Za-z0-9 .,&'()/-]{3,47}$",n)) and not re.search(r'\d{4,}|https?|www',n)
def pick(m): return dict(x=lu['x'][m],y=lu['y'][m],a=lu['ac'][m],n=lu['nm'][m],u=lu['up'][m],c=lu['cls'][m],t=tr(lu['x'][m],lu['y'][m]))
I=pick(lu['i']); K=pick(lu['c']&(lu['up']>='2024-01-01')&(lu['ac']>=.25)); G=pick(lu['p']&(lu['ac']>40))
s=np.isin(inf['cls'],['railway_station','railway_halt','subway_station']); SX,SY,SN,SC=inf['x'][s],inf['y'][s],inf['nm'][s],inf['cls'][s]; S=tr(SX,SY)
a=np.isin(inf['cls'],['airport','international_airport','regional_airport'])&np.array([bool(re.search('airport',n,re.I)) and not NOFLY.search(n) for n in inf['nm']]); AX=[inf[k][a] for k in('x','y','nm')]; AT=tr(AX[0],AX[1])
D=J(DN+'places.json'); tot=[0]*4
for p in D['places']:
    me=G3(p['x'],p['y']); f=f"{DN}p/{p['id']}.json"; x=J(f); m={}
    q=I['t'].query_ball_point(me,5); q=np.array(q,int); ac=float(I['a'][q].sum()) if len(q) else 0
    big=[z for z in q if I['a'][z]>=25 and ok(str(I['n'][z]))]; big.sort(key=lambda z:-I['a'][z])
    m['ind']=dict(n=len(q),ac=round(ac),top=[[str(I['n'][z]),round(float(I['a'][z])),round(float(np.linalg.norm(G3(I['x'][z],I['y'][z])-me)),1)] for z in big[:2]])
    q=np.array(K['t'].query_ball_point(me,5),int); m['con']=dict(n=len(q),ac=round(float(K['a'][q].sum()),1) if len(q) else 0,on=max(K['u'][q]) if len(q) else '')
    d,z=G['t'].query(me); 
    if d<=4: m['guard']=[round(float(d),1),'defence land' if 'milit' in str(G['c'][z]) or G['c'][z] in('base','range','airfield','training_area','barracks') else 'protected forest or wildlife land',str(G['n'][z]) if ok(str(G['n'][z])) else '']
    m['hw']=round(float(RT.query(me)[0]),1); d,z=S.query(me); m['stn']=[round(float(d),1),str(SN[z]) if ok(str(SN[z])) else '','metro' if SC[z]=='subway_station' else 'railway']; d,z=AT.query(me); m['air']=[round(float(d)),str(AX[2][z]) if ok(str(AX[2][z])) else '']
    x['map']=m; json.dump(x,open(f,'w'),ensure_ascii=False,separators=(',',':')); tot[0]+=ac>=100; tot[1]+=m['con']['n']>0; tot[2]+=m['hw']<=2; tot[3]+='guard' in m
print('places',len(D['places']),'industry>=100ac',tot[0],'sites since 2024',tot[1],'highway<=2',tot[2],'guard',tot[3])
# all-India layers for the map
from shapely import STRtree
import pyarrow.parquet as pq,shapely
ar=pq.read_table('/tmp/ov/in_division_area.parquet',columns=['geometry','subtype']).to_pylist(); reg=shapely.union_all([shapely.simplify(shapely.from_wkb(z['geometry']),.01) for z in ar if z['subtype']=='region']); shapely.prepare(reg); inn=lambda P:shapely.contains_xy(reg,P['x'],P['y'])
out={}
for k,P,mn in(('industry',I,60),('sites',K,4)):
    w=inn(P)&(P['a']>=mn); o=np.argsort(-P['a'][w]); out[k]=[[round(float(P['x'][w][z]),3),round(float(P['y'][w][z]),3),round(float(P['a'][w][z])),str(P['n'][w][z]) if ok(str(P['n'][w][z])) else ''] for z in o]; print(k,len(out[k]),'of',int(inn(P).sum()),'acres',round(float(P['a'][inn(P)].sum())))
json.dump(out,open(DN+'mapped.json','w'),ensure_ascii=False,separators=(',',':'))
import os; print(os.path.getsize(DN+'mapped.json'))
T24=dict(zip("Andhra Pradesh|Assam|Bihar|Chhattisgarh|Goa|Gujarat|Haryana|Himachal Pradesh|Jharkhand|Karnataka|Kerala|Madhya Pradesh|Maharashtra|Odisha|Punjab|Rajasthan|Tamil Nadu|Telangana|Tripura|Uttar Pradesh|Uttarakhand|West Bengal|Chandigarh|Daman, Diu, Dadra and Nagar Haveli|Delhi|Puducherry".split('|'),[3900,777,1658,1777,1244,12972,1461,186,1349,6582,1639,5980,45245,1053,1259,3019,21505,8227,121,3581,497,167,4,211,100,222]))
T25={'Andhra Pradesh':5956,'Bihar':1913,'Chhattisgarh':2014,'Goa':1467,'Gujarat':16116,'Haryana':1852,'Jharkhand':1619,'Karnataka':8015,'Kerala':1496,'Madhya Pradesh':5724,'Maharashtra':51610,'Odisha':1390,'Punjab':1813,'Rajasthan':3986,'Tamil Nadu':30660,'Telangana':10071,'Uttar Pradesh':3942,'West Bengal':167,'Assam':1082,'Tripura':197,'Himachal Pradesh':250,'Uttarakhand':621,'Chandigarh':3,'Daman, Diu, Dadra and Nagar Haveli':246,'Delhi':120,'Puducherry':460}
NOW={'Kerala':(1735,'https://rera.kerala.gov.in/explore-projects'),'Telangana':(11545,'https://rera.telangana.gov.in/'),'Uttar Pradesh':(4376,'https://up-rera.in/'),'Odisha':(1670,'https://rera.odisha.gov.in/home'),'Punjab':(1900,'https://rera.punjab.gov.in/')}
R={s:dict(a=T24[s],b=T25[s],**(dict(now=NOW[s][0],u=NOW[s][1]) if s in NOW else {})) for s in T25}
json.dump(dict(a='2024-04-08',b='2025-09-29',now='2026-12-23',ua='https://mohua.gov.in/upload/uploadfiles/files/RERA-Status-Tracker-08-04-2024.pdf',ub='https://mohua.gov.in/upload/uploadfiles/files/RERA-Tracker-as-on-29-09-2025-Hindi.pdf',states=R,
 districts={'Khordha':dict(n=1335,t='on the Odisha register, read on 23 Dec 2026',u='https://rera.odisha.gov.in/home'),**{d:dict(n=n,t='registered with UP RERA from January to September 2026, as reported by The Realty Today',u='https://therealtytoday.com/news/news/uttar-pradesh-registers-217-real-estate-projects-worth-rs-46795-crore-till-september-2026') for d,n in {'Lucknow':59,'Noida (Gautam Buddha Nagar)':37,'Ghaziabad':35,'Agra':12}.items()}}),open(DN+'rera.json','w'),ensure_ascii=False,separators=(',',':'))
