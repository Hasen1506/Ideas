from select_ import *
import collections
SK={'Lakshadweep','Andaman And Nicobar Islands'}
s_=(W[2020]>10)&(W[2023]<1600)&~np.isin(st,[names['states'].index(x) for x in SK if x in names['states']])
CITY=[p for p in raw_ if p['k']==0]; cxy=G3([p['lon'] for p in CITY],[p['lat'] for p in CITY]); big=[k for k,p in enumerate(CITY) if p['pop']>=400000]; print(len(CITY),len(big)); BT=cKDTree(cxy[big])
BADN=re.compile(r'dham$|park$|vihar$|enclave|garden|cooperative|society|heights|puram extension|industrial area$|^new |^old |\bcity$|mills|awas|quarters|camp|farm|estate|complex|market|chowk|scheme',re.I)
def nm(i,used):
    c=[]
    for j in PT.query_ball_point(xy[i],4.0):
        p=raw_[j]; n=p['n']
        if n.lower() in used or BADN.search(n) or len(n)>24: continue
        d=nrm(pxy[j]-xy[i]); w={0:2.0,1:-.4,2:0.9,3:0.4,4:1.6}[p['k']]-(0.5 if p['pop']>8000 else 0)-(0.2 if len(p['c'])>=1 else 0); c.append((d+w,j))
    return min(c)[1] if c else None
def dist(n,s):
    n=re.sub(r'\s*\(.*?\)','',n).replace(' Gramin','').replace(' Rural','').strip(); n={'Sas Nagar':'Mohali','Gautam Buddha Nagar':'Noida (Gautam Buddha Nagar)','Kamrup Metro':'Guwahati (Kamrup Metro)'}.get(n,n)
    return n+' Delhi' if s=='Delhi' and n not in('New Delhi',) else n
