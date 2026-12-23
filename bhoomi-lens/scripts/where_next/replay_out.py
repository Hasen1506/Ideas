import json,os,shutil
DN='/home/claude/ideas/bhoomi-lens/data/next'; R=json.load(open('/tmp/an/replay.json')); out=[]
F={'Jammu And Kashmir':'Jammu and Kashmir'}
for k,r in enumerate(R):
    C=lambda o,t:f'/tmp/s2/rep/r{k}-{o["i"]}-{t}'
    if not all(os.path.exists(C(o,'a')+'.json') for o in r['o']) or not os.path.exists(C(r['o'][r['best']],'b')+'.json'): print('no photo',r['state']); continue
    if len(out)>=8: break
    n=len(out); g=[o['Y'][2]-o['Y'][1] for o in r['o']]; rk=sorted(g,reverse=True).index(g[r['best']]); b=r['o'][r['best']]
    why=f"{b['n']} had put up {g[r['best']]} acres of roof from 2017 to 2020, "+['more than the other three, so the ranking picked it.','the second most of the four. The ranking went for the first.','only the third most of the four, so the ranking missed it.','the least of the four, so the ranking missed it.'][rk]
    q=[]
    for m,o in enumerate(r['o']):
        a=f'data/next/img/r{n}-{m}.webp'; shutil.copy(C(o,'a')+'.webp',f'{DN}/img/r{n}-{m}.webp'); e=dict(n=o['n'],d=o['d'],a=a,da=json.load(open(C(o,'a')+'.json')),y=[o['Y'][0],o['Y'][2],o['Y'][3]])
        if m==r['best']: shutil.copy(C(o,'b')+'.webp',f'{DN}/img/r{n}-{m}b.webp'); e['b']=f'data/next/img/r{n}-{m}b.webp'
        q.append(e)
    out.append(dict(state=F.get(r['state'],r['state']),when=q[r['best']]['da'],then=json.load(open(C(b,'b')+'.json')),pick=r['pick'],why=why,o=q))
json.dump(dict(rounds=out),open(DN+'/replay.json','w'),ensure_ascii=False,separators=(',',':')); print(len(out),[(o['state'],o['when'],o['then']) for o in out])
