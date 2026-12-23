import pyarrow.fs as fs,pyarrow.parquet as pq,pyarrow as pa,pyarrow.compute as pc,os,time,sys,concurrent.futures as cf
s=fs.S3FileSystem(anonymous=True,region='us-west-2',proxy_options=os.environ.get('HTTPS_PROXY'))
b='overturemaps-us-west-2/release/2026-12-16.0/'
W,S,E,N=68.0,6.7,97.5,37.2
def pull(theme,typ,cols,flt=None):
    t0=time.time(); files=[x.path for x in s.get_file_info(fs.FileSelector(f'{b}theme={theme}/type={typ}'))]
    def meta(p):
        f=pq.ParquetFile(s.open_input_file(p)); m=f.metadata; names=[m.schema.column(i).path for i in range(len(m.schema))]
        ix={k:names.index('bbox.'+k) for k in('xmin','xmax','ymin','ymax')}; keep=[]
        for r in range(m.num_row_groups):
            st={k:m.row_group(r).column(i).statistics for k,i in ix.items()}
            if any(v is None for v in st.values()) or not(st['xmin'].min>E or st['xmax'].max<W or st['ymin'].min>N or st['ymax'].max<S): keep.append(r)
        return p,keep
    with cf.ThreadPoolExecutor(24) as ex: M=[x for x in ex.map(meta,files) if x[1]]
    J=[(p,r) for p,k in M for r in k]; print(typ,len(files),'files',len(J),'rowgroups',round(time.time()-t0),flush=True)
    def rd(j):
        f=pq.ParquetFile(s.open_input_file(j[0])); t=f.read_row_group(j[1],columns=cols+['bbox'])
        bb=pc.struct_field; m=pc.and_(pc.and_(pc.less(bb(t['bbox'],'xmin'),E),pc.greater(bb(t['bbox'],'xmax'),W)),pc.and_(pc.less(bb(t['bbox'],'ymin'),N),pc.greater(bb(t['bbox'],'ymax'),S)))
        t=t.filter(m); return flt(t) if flt else t
    with cf.ThreadPoolExecutor(8) as ex: P=list(ex.map(rd,J))
    t=pa.concat_tables([x for x in P if len(x)]); pq.write_table(t,f'in_{typ}.parquet'); print(typ,len(t),round(time.time()-t0),flush=True)
w=sys.argv[1]
if w=='division': pull('divisions','division',['id','geometry','names','subtype','class','country','region','population'],lambda t:t.filter(pc.equal(t['country'],'IN')))
if w=='area': pull('divisions','division_area',['id','geometry','names','subtype','class','country','region'],lambda t:t.filter(pc.and_(pc.equal(t['country'],'IN'),pc.is_in(t['subtype'],pa.array(['region','county','localadmin'])))))
if w=='segment': pull('transportation','segment',['id','geometry','subtype','class','names'],lambda t:t.filter(pc.or_(pc.equal(t['subtype'],'rail'),pc.is_in(t['class'],pa.array(['motorway','trunk','primary'])))))
if w=='water': pull('base','water',['id','geometry','subtype','class'],lambda t:t.filter(pc.is_in(t['subtype'],pa.array(['lake','reservoir','river','ocean','water','canal']))))
if w=='landuse': pull('base','land_use',['id','geometry','names','subtype','class','sources'],lambda t:t.filter(pc.or_(pc.is_in(t['class'],pa.array(['industrial','construction','brownfield','greenfield','logistics','works','commercial','quarry','landfill','military','protected','national_park','nature_reserve','aboriginal_land','salt_pond','airfield'])),pc.is_in(t['subtype'],pa.array(['construction','protected','military'])))))
if w=='seg2': 
    _o=pq.write_table
    pull('transportation','segment',['id','geometry','subtype','class','names'],lambda t:t.filter(pc.or_(pc.equal(t['subtype'],'rail'),pc.is_in(t['class'],pa.array(['motorway','trunk'])))))
if w=='infra': pull('base','infrastructure',['id','geometry','names','subtype','class'],lambda t:t.filter(pc.is_in(t['class'],pa.array(['airport','international_airport','regional_airport','municipal_airport','railway_station','railway_halt','subway_station','light_rail_station','station','bus_station','toll_booth','substation','plant','power_plant']))))
