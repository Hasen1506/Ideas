from win import *
PJ=json.load(open('/home/claude/ideas/bhoomi-lens/data/next/projects.json')); one=S['b2016']*A; two=S['b2023']*A
res=[]
for p in PJ:
    if len(p['line'])!=1 or p['t'] in('metro',) or (p['ann'] or 9999)>2020: continue
    x,y=p['line'][0]; q=np.array([x*np.cos(np.radians(y))*111.32,y*110.574]); n=np.array(T.query_ball_point(q,5)); r=np.array(T.query_ball_point(q,20)); 
    if len(n)<20: continue
    r=np.setdiff1d(r,np.array(T.query_ball_point(q,10))); a=two[n].sum()/max(one[n].sum(),20)-1; b=two[r].sum()/max(one[r].sum(),20)-1; res.append((p['s'],p['n'],round(a*100),round(b*100),round(one[n].sum()),round(two[n].sum()-one[n].sum())))
import collections
for g in(('open','part'),('build',),('paper','stuck','dropped')):
    R=[r for r in res if r[0] in g]; print(g,len(R),'median near',np.median([r[2] for r in R]),'ring',np.median([r[3] for r in R]),'near beats ring',sum(r[2]>r[3] for r in R)); print(sorted([(r[1][:28],r[2],r[3]) for r in R],key=lambda r:r[1]-r[2],reverse=True)[:6])
print([r for r in res if 'Parandur' in r[1] or 'Ponneri' in r[1]])
