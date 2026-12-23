from win import *
import collections
PJ=json.load(open('/home/claude/ideas/bhoomi-lens/data/next/projects.json')); one=S['b2016']*A; two=S['b2023']*A
out={}
for p in PJ:
    L=G3([a[0] for a in p['line']],[a[1] for a in p['line']]); d,i=T.query(L); s=[names['states'][st[k]] for k in i[d<25]]
    o=dict(st=[{'Dadra Nagar Haveli Daman Diu':'Daman, Diu, Dadra and Nagar Haveli','Jammu And Kashmir':'Jammu and Kashmir'}.get(a,a) for a in dict.fromkeys(s)][:4])
    if len(L)==1 and p['t'] not in('metro',) and (p['ann'] or 9999)<=2020:
        n=np.array(T.query_ball_point(L[0],5)); r=np.array(T.query_ball_point(L[0],20))
        if len(n)>=20:
            r=np.setdiff1d(r,np.array(T.query_ball_point(L[0],10)))
            if one[n].sum()>=30 and one[r].sum()>=100: o['near']=round(float(two[n].sum()/one[n].sum()-1)*100); o['ring']=round(float(two[r].sum()/one[r].sum()-1)*100); o['add']=round(float(two[n].sum()-one[n].sum()))
    out[p['id']]=o
for g in(('open','part'),('build',),('paper','stuck','dropped')):
    R=[out[p['id']] for p in PJ if p['s'] in g and 'near' in out[p['id']]]; print(g,len(R),'near',np.median([r['near'] for r in R]),'ring',np.median([r['ring'] for r in R]),'beats',sum(r['near']>r['ring'] for r in R))
print(collections.Counter(a for o in out.values() for a in o['st']).most_common(40)); print([p['n'] for p in PJ if not out[p['id']]['st']])
print([(p['n'][:25],out[p['id']]) for p in PJ if p['s'] in('paper','stuck','dropped') and 'near' in out[p['id']]])
json.dump(out,open('/home/claude/ideas/bhoomi-lens/data/next/ground.json','w'),ensure_ascii=False,separators=(',',':'))
