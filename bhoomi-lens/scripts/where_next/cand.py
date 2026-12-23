from select_ import *
# candidates standing in 2020 and (as a second origin) in 2019, plus today's selection
c20=nms(np.where((W[2020]>10)&(W[2020]<1600),W[2020]-W[2017],0),700,8,(W[2020]>10)&(W[2020]<1600))
c19=nms(np.where((W[2019]>10)&(W[2019]<1600),W[2019]-W[2016],0),700,8,(W[2019]>10)&(W[2019]<1600))
sel=[o['i'] for o in json.load(open('sel.json'))]
json.dump(dict(c20=[int(i) for i in c20],c19=[int(i) for i in c19],sel=sel),open('cand.json','w')); u=sorted({*map(int,c20),*map(int,c19),*sel}); print(len(u)); np.savez('cand.npz',i=u,lo=lo[u],la=la[u])
