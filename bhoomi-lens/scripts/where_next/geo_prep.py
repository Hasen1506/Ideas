import pyarrow.parquet as pq,shapely,numpy as np,json,re
from win import G3
AC=lambda g,lat:shapely.area(g)*(111.32**2)*np.cos(np.radians(lat))*247.105
t=pq.read_table('/tmp/ov/in_land_use.parquet').to_pylist(); g=shapely.from_wkb([x['geometry'] for x in t]); c=shapely.centroid(g); X,Y=shapely.get_x(c),shapely.get_y(c); ac=AC(g,Y)
cls=np.array([x['class'] for x in t]); up=np.array([(x['sources'][0].get('update_time') or '2000')[:10] for x in t]); nm=np.array([ (lambda n:(dict(n['common'] or []).get('en') or n['primary']) if n else '')(x['names']) or '' for x in t],object)
k={'i':np.isin(cls,['industrial','works']),'c':np.isin(cls,['construction','greenfield']),'p':np.isin(cls,['military','base','national_park','nature_reserve','species_management_area','protected','wilderness_area','airfield','range','training_area'])}
np.savez('geo/lu.npz',x=X,y=Y,ac=ac,up=up,nm=nm,cls=cls,**k)
t=pq.read_table('/tmp/ov/in_infrastructure.parquet').to_pylist(); g=shapely.centroid(shapely.from_wkb([x['geometry'] for x in t])); 
np.savez('geo/inf.npz',x=shapely.get_x(g),y=shapely.get_y(g),cls=np.array([x['class'] for x in t]),nm=np.array([(lambda n:(dict(n['common'] or []).get('en') or n['primary']) if n else '')(x['names']) or '' for x in t],object))
print(len(X),{a:int(b.sum()) for a,b in k.items()})
