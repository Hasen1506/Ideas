import pyarrow.parquet as pq,shapely,numpy as np
t=pq.read_table('/tmp/ov/in_segment.parquet',columns=['geometry','subtype','class','names']); cl=np.array([a or '' for a in t['class'].to_pylist()]); su=np.array(t['subtype'].to_pylist()); g=shapely.segmentize(shapely.from_wkb(t['geometry'].to_pylist()),.004)
for n,m in (('road',(su=='road')),('rail',(su=='rail')&np.isin(cl,['standard_gauge','broad_gauge','narrow_gauge','unknown','']))):
    p,ix=shapely.get_coordinates(g[m],return_index=True); np.savez(f'geo/{n}.npz',p=p.astype('f4')); print(n,m.sum(),len(p))
