from win import *
import re
raw_=json.load(open('places_raw.json')); LANG={'Tamil Nadu':'ta','Puducherry':'ta','Karnataka':'kn','Kerala':'ml','Andhra Pradesh':'te','Telangana':'te','Maharashtra':'mr','Gujarat':'gu','West Bengal':'bn','Tripura':'bn','Punjab':'pa','Odisha':'or','Assam':'as'}
pxy=G3([p['lon'] for p in raw_],[p['lat'] for p in raw_]); PT=cKDTree(pxy)
G=W[2023]-W[2020]; G0=W[2020]-W[2018]
def name(i,used):
    c=[]
    for j in PT.query_ball_point(xy[i],4.2):
        p=raw_[j]; d=nrm(pxy[j]-xy[i]); w={0:1.2,1:0.3,2:0.0,3:0.6,4:1.4}[p['k']]; c.append((d+w,j))
    for s,j in sorted(c):
        if raw_[j]['n'].lower() not in used: return j
    return None
def pick(score,k,mask,r=8): return nms(score,k,r,mask)
if __name__=='__main__':
    # test the "just starting" list the same way, standing in 2020
    Y=W[2023]-W[2020]; set_=W[2020]>10; thr=np.quantile(Y[set_],.95); hot=Y>=thr
    for lab,m,s in [('low base, abs growth',(W[2018]<120)&(W[2018]>8),G0),('low base, accel',(W[2018]<120)&(W[2018]>8),G0/2-(W[2018]-W[2016])/2),('low base <60',(W[2018]<60)&(W[2018]>8),G0),('low base x size chance',(W[2018]<120)&(W[2018]>8),W[2020])]:
        i=nms(s,300,8,m&set_); print(lab,[ (k,round(float(hot[i[:k]].mean()),2),round(float(np.median(Y[i[:k]])))) for k in(50,100,300)],'base',round(float(hot[m&set_].mean()),3))
    for r in (3,):
        pass
