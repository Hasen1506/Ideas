import numpy as np,json,sys
c=np.load('cells2.npz'); idx=c['idx']; N=28952
ys=[y for y in range(2016,2024) if np.memmap(f'/tmp/ob/in/{y}.done',dtype='u1',mode='r',shape=(N,)).mean()>.99]; print(ys)
out={}
for y in ys:
    m=np.memmap(f'/tmp/ob/in/{y}.dat',dtype='f2',mode='r',shape=(N,3,50,50)); 
    for ch,nm in((0,'c'),(1,'b')):
        b=np.zeros(N*100,'f4')
        for i in range(0,N,2000):
            a=np.asarray(m[i:i+2000,ch],'f4').reshape(-1,10,5,10,5); b[i*100:(i+2000)*100]=(a.mean((2,4)) if ch else a.sum((2,4))).ravel()
        out[f'{nm}{y}']=b[idx]
    print(y,out[f'b{y}'].mean(),out[f'c{y}'].sum()/1e6)
np.savez('stack.npz',years=ys,**out)
