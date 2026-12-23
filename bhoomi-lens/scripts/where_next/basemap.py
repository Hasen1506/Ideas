"""The map inside the app: roads, rail, water and names cut into small files.

Reads Overture Maps (OpenStreetMap contributors, ODbL) and the app's own
data/next/land.json, and writes data/next/base/:
  over.json    every tile from zoom 2 to 5, and the list of detail tiles
  8-X-Y.json   one zoom 8 tile each, sharp enough to stretch to about zoom 13
A tile is a gzipped vector tile written as base64 text, because plain .json is
the one thing every host serves without touching it.

India's outline and the state lines come only from land.json. Overture's own
country borders are never read.

  pip install pyarrow shapely numpy scipy mapbox-vector-tile
  python basemap.py pull     about 4 minutes, 1 GB into WORK
  python basemap.py build    about 5 minutes on 4 cores
"""
import base64, concurrent.futures as cf, gzip, json, math, os, re, sys, time
from multiprocessing import get_context
from pathlib import Path
import numpy as np, shapely
import pyarrow as pa, pyarrow.compute as pc, pyarrow.fs as fs, pyarrow.parquet as pq
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components
from shapely import STRtree, box

RELEASE = "2026-12-16.0"
WORK = Path(os.environ.get("BASEMAP_WORK", "/tmp/ov/base"))
NEXT = Path(__file__).resolve().parents[2] / "data" / "next"
OUT = NEXT / "base"
W, S, E, N = 67, 5.5, 98.5, 37.6
FIRST = ["Delhi", "Mumbai", "Kolkata", "Chennai", "Bengaluru", "Hyderabad", "Ahmedabad", "Srinagar", "Guwahati", "Jaipur", "Lucknow", "Bhopal", "Nagpur", "Pune", "Patna", "Visakhapatnam", "Kochi", "Bhubaneswar", "Raipur", "Chandigarh", "Indore"]
ROADS = ["motorway", "trunk", "primary", "secondary", "tertiary"]

# ---------------------------------------------------------------- pull
isin = lambda c, v: pc.is_in(c, pa.array(v))
side = lambda t, a: pc.subtract(pc.struct_field(t["bbox"], a + "max"), pc.struct_field(t["bbox"], a + "min"))
WANT = {
    "segment": ("transportation", ["geometry", "subtype", "class", "subclass", "routes"], lambda t: t.filter(pc.or_(pc.equal(t["subtype"], "rail"), isin(t["class"], ROADS)))),
    # Water under about 440 m across is left out here: at zoom 13 it is a speck.
    "water": ("base", ["geometry", "subtype", "class", "names"], lambda t: t.filter(pc.and_(isin(t["subtype"], ["lake", "reservoir", "river", "ocean", "water"]), pc.greater(pc.max_element_wise(side(t, "x"), side(t, "y")), 0.004)))),
    "infrastructure": ("base", ["geometry", "names", "class"], lambda t: t.filter(isin(t["class"], ["railway_station", "railway_halt", "subway_station", "light_rail_station"]))),
    "division": ("divisions", ["geometry", "names", "subtype", "class", "country", "population"], lambda t: t.filter(pc.equal(t["country"], "IN"))),
}


def pull(typ):
    theme, cols, keep = WANT[typ]
    t0, s3 = time.time(), fs.S3FileSystem(anonymous=True, region="us-west-2", proxy_options=os.environ.get("HTTPS_PROXY"))
    files = [f.path for f in s3.get_file_info(fs.FileSelector(f"overturemaps-us-west-2/release/{RELEASE}/theme={theme}/type={typ}"))]

    def groups(p):
        m = pq.ParquetFile(s3.open_input_file(p)).metadata
        names = [m.schema.column(i).path for i in range(len(m.schema))]
        at = {k: names.index("bbox." + k) for k in ("xmin", "xmax", "ymin", "ymax")}
        for r in range(m.num_row_groups):
            st = {k: m.row_group(r).column(i).statistics for k, i in at.items()}
            if any(v is None for v in st.values()) or not (st["xmin"].min > E or st["xmax"].max < W or st["ymin"].min > N or st["ymax"].max < S):
                yield p, r

    def read(job):
        for go in range(4):
            try:
                t = pq.ParquetFile(s3.open_input_file(job[0])).read_row_group(job[1], columns=cols + ["bbox"])
                break
            except OSError:
                if go == 3: raise
                time.sleep(2)
        b = lambda k: pc.struct_field(t["bbox"], k)
        t = t.filter(pc.and_(pc.and_(pc.less(b("xmin"), E), pc.greater(b("xmax"), W)), pc.and_(pc.less(b("ymin"), N), pc.greater(b("ymax"), S))))
        return keep(t).drop(["bbox"])

    WORK.mkdir(parents=True, exist_ok=True)
    out, n = None, 0
    with cf.ThreadPoolExecutor(12) as ex:
        jobs = [j for g in ex.map(lambda p: list(groups(p)), files) for j in g]
        for t in ex.map(read, jobs):
            out = out or pq.ParquetWriter(WORK / f"{typ}.parquet", t.schema)
            out.write_table(t); n += len(t)
    out.close()
    print(typ, n, "rows", round(time.time() - t0), "s", flush=True)


# ---------------------------------------------------------------- build
def world(g):
    """Longitude and latitude to web map squares, 0 to 1, north at the top."""
    def f(c):
        y = np.radians(np.clip(c[:, 1], -85, 85))
        return np.column_stack([(c[:, 0] + 180) / 360, (1 - np.log(np.tan(y) + 1 / np.cos(y)) / np.pi) / 2])
    return shapely.transform(g, f)


def load(name, cols=None):
    t = pq.read_table(WORK / f"{name}.parquet", columns=cols)
    return t, shapely.from_wkb(t["geometry"].to_numpy(zero_copy_only=False))


LATIN = re.compile(r"^[ -\u024f\u1e00-\u1eff\u2019]+$")
def english(n):
    if not n: return None
    s = dict(n["common"] or []).get("en") or n["primary"]
    s = s.strip() if s and LATIN.match(s) else None
    return s[0].upper() + s[1:] if s else None


def outline():
    """India from land.json, with the real shore from the sea polygons.

    land.json is rounded to about 1 km. Its land borders are used as they are;
    along the sea it may grow by up to 6 km to meet the mapped shoreline."""
    land = json.loads((NEXT / "land.json").read_text())
    states = [shapely.make_valid(shapely.geometry.shape(f["geometry"])) for f in land["features"]]
    india = shapely.union_all([shapely.buffer(s, 0.004) for s in states]).buffer(-0.004)
    t, g = load("water", ["geometry", "subtype"])
    sea = g[pc.equal(t["subtype"], "ocean").to_numpy(zero_copy_only=False)]
    rough = shapely.union_all(shapely.buffer(shapely.simplify(sea, 0.004), 0.001))
    # Never grow at the two ends where a land border meets the sea.
    ends = shapely.union_all([box(67, 23.2, 68.62, 24.6), box(88.98, 21, 92, 23)])
    isles = shapely.union_all([box(71, 8, 74.6, 14), box(92, 6.5, 94.5, 13.75)])
    shore = rough.buffer(0.06)
    ours = shapely.union_all([india, india.buffer(0.06).intersection(shore).difference(ends), isles])
    outer = shapely.boundary(india)
    lines = shapely.union_all([shapely.boundary(s) for s in states])
    inner = shapely.line_merge(lines.difference(outer.buffer(0.012)))
    border = outer.difference(shore)
    return ours, sea, inner, border, land["cities"]


def names(cities):
    """Every place name with the zoom it first shows at and a size to rank by."""
    far = lambda a, b: math.hypot((a[0] - b[0]) * math.cos(math.radians(a[1])), a[1] - b[1]) * 111
    built = {}
    for p in json.loads((NEXT / "towns.json").read_text())["places"]: built.setdefault(p["n"].lower(), []).append((p["x"], p["y"], p["b"][-1]))
    out = [(n, x, y, z, 0, 9e4 - i) for i, (n, x, y, z) in enumerate(cities)]
    big = [(o[1], o[2]) for o in out]
    # The all-India view has room for about a dozen names, so these are chosen by hand.
    out = [(n, x, y, 2 + (FIRST.index(n) > 7), c, 1e5 - FIRST.index(n)) if n in FIRST else (n, x, y, max(z, 4), c, k) for n, x, y, z, c, k in out]
    t, g = load("division")
    xy = shapely.get_coordinates(g)
    KIND = {"city": (5, 1), "town": (7, 2), "village": (10, 3), "macrohood": (10, 3), "neighborhood": (11, 4)}
    for r, (x, y) in zip(t.select(["names", "subtype", "class", "population"]).to_pylist(), xy):
        k = KIND.get(r["class"] if r["subtype"] == "locality" else r["subtype"])
        n = english(r["names"]) if k else None
        if not n or len(n) > 32: continue
        if k[1] < 3 and any(far((x, y), b) < 5 for b in big): continue
        size = max([b for a, c, b in built.get(n.lower(), []) if far((x, y), (a, c)) < 6] + [min(r["population"] or 0, 9e6) / 300, 0])
        z = k[0] + (k[1] == 1 and size < 1200) + (k[1] == 2 and size < 250) - (k[1] == 3 and size > 40)
        out.append((n, x, y, z, k[1], size))
    out.sort(key=lambda o: (o[3], -o[5]))
    return out


def number(routes):
    """National highway number, or nothing."""
    for r in routes or []:
        if r["network"] == "IN:NH":
            m = re.search(r"^(?:NH[ -]?)?(\d{1,3}[A-Z]{0,2})$", r["ref"] or r["name"] or "")
            if m: return m[1]
    return ""


D = {}  # shared with the workers by fork
def prepare():
    ours, sea, inner, border, cities = outline()
    D["ours"], D["sea"] = world(ours), world(sea)
    D["sea"] = np.append(D["sea"], world(box([30, 40], [-40, -40], [130, 67], [5.5, 24.4])))  # open sea outside the area read
    D["seatree"] = STRtree(D["sea"])
    D["state"], D["border"] = world(inner), world(border)
    near = shapely.simplify(ours, 0.01); shapely.prepare(near)
    print("outline ready", flush=True)

    t, g = load("segment", ["geometry", "subtype", "class", "subclass", "routes"])
    link = pc.is_valid(t["subclass"]).to_numpy(zero_copy_only=False)
    kind = np.array([ROADS.index(c) if s == "road" else 7 if c in ("subway", "light_rail", "monorail") else 6 if c in ("standard_gauge", "narrow_gauge", "unknown") else -1
                     for s, c in zip(t["subtype"].to_pylist(), t["class"].to_pylist())], np.int8)
    kind[link] = np.where(kind[link] < 3, 5, -1)  # slip roads of the big roads join them up; the rest are dropped
    keep = kind >= 0
    keep[keep] = shapely.intersects(near, g[keep])
    nh = np.where(keep & (kind < 3))[0]
    ref = np.full(len(kind), "", object)
    ref[nh] = [number(r) for r in t["routes"].take(pa.array(nh)).to_pylist()]
    D["way"], D["kind"], D["ref"] = world(g[keep]), kind[keep], ref[keep]
    D["waytree"] = STRtree(D["way"])
    print(int(keep.sum()), "roads and rails", flush=True)

    t, g = load("water")
    sub = np.array(t["subtype"].to_pylist()); dim = shapely.get_dimensions(g)
    keep = (sub != "ocean") & (dim > 0); keep[keep] = shapely.intersects(near, g[keep])
    area = keep & (dim == 2); line = keep & (dim == 1) & (np.array(t["class"].to_pylist()) == "river")
    D["lake"] = world(shapely.make_valid(g[area])); D["laketree"] = STRtree(D["lake"])
    # Rivers are drawn in pieces, so their length is added up by name.
    called = [english(n) for n in t["names"].filter(pa.array(line)).to_pylist()]
    D["river"] = world(g[line]); D["rivertree"] = STRtree(D["river"])
    total = {}
    for n, l in zip(called, shapely.length(D["river"]) * 37000): total[n] = total.get(n, 0) + l
    D["long"] = np.array([total[n] if n else 0 for n in called]); D["called"] = np.array([n or "" for n in called], object)
    print(int(area.sum()), "lakes,", int(line.sum()), "river lines", flush=True)

    P = names(cities)
    D["name"] = P; D["nametree"] = STRtree(world(shapely.points([p[1:3] for p in P])))
    t, g = load("infrastructure")
    st = [(english(n), c.startswith(("sub", "light"))) for n, c in zip(t["names"].to_pylist(), t["class"].to_pylist())]
    g = shapely.centroid(g); ok = shapely.intersects(near, g) & np.array([bool(s[0]) for s in st])
    D["stop"] = [s for s, k in zip(st, ok) if k]; D["stoptree"] = STRtree(world(g[ok]))
    print(len(P), "names,", len(D["stop"]), "stations", flush=True)


def tile(job):
    import mapbox_vector_tile as mvt
    z, x, y = job
    far = z == 8
    ext = 16384 if far else 8192 if z == 5 else 4096
    k, pad = 2 ** z * ext, ext // 64
    at = lambda g: shapely.transform(g, lambda c: c * k - [x * ext, y * ext])
    frame, wide = box(-pad, -pad, ext + pad, ext + pad), box((x - .02) / 2 ** z, (y - .02) / 2 ** z, (x + 1.02) / 2 ** z, (y + 1.02) / 2 ** z)
    layers = []

    def add(name, feats):
        fs_ = []
        for g, p in feats:
            if g is None or g.is_empty: continue
            dim = shapely.get_dimensions(g)
            q = shapely.get_parts(shapely.set_precision(shapely.make_valid(g), 1))
            q = shapely.get_parts(q); q = q[(shapely.get_dimensions(q) == dim) & ~shapely.is_empty(q)]  # rounding can leave stray points
            if len(q): fs_.append({"geometry": q[0] if len(q) == 1 else [shapely.multipoints, shapely.multilinestrings, shapely.multipolygons][dim](q), "properties": p})
        if fs_: layers.append({"name": name, "features": fs_})

    def lines(g, tol, short, grid=1):
        if not len(g): return None
        m = shapely.line_merge(shapely.union_all(shapely.set_precision(at(g), grid)))
        p = shapely.get_parts(shapely.clip_by_rect(m, -pad, -pad, ext + pad, ext + pad))
        p = p[shapely.get_dimensions(p) == 1]
        if not len(p): return None
        # Drop a piece only when all it is joined to is short too, or long roads fall into dashes.
        ends = shapely.get_coordinates([shapely.get_point(p, 0), shapely.get_point(p, -1)])
        node = np.unique(ends, axis=0, return_inverse=True)[1].reshape(2, -1)
        group = connected_components(coo_matrix((np.ones(len(p)), node), shape=(node.max() + 1,) * 2), directed=False)[1][node[0]]
        p = p[np.bincount(group, shapely.length(p))[group] >= short]
        return shapely.multilinestrings(shapely.simplify(p, tol)) if len(p) else None

    def areas(g, tol, small):
        if not len(g): return None
        c = shapely.get_parts(shapely.make_valid(shapely.clip_by_rect(at(g), -pad, -pad, ext + pad, ext + pad)))
        c = shapely.get_parts(shapely.union_all(c[shapely.get_dimensions(c) == 2]))
        c = c[shapely.area(c) >= small]
        c = shapely.make_valid(shapely.simplify(c, tol)) if len(c) else c
        c = shapely.get_parts(c); c = c[shapely.get_dimensions(c) == 2]
        return shapely.multipolygons(c) if len(c) else None

    # Sea first as one plain square, then land over it, so only shores cost space.
    tol = 2 if far else 1.2
    sea = areas(D["sea"][D["seatree"].query(wide)], 0, 0)
    ground = frame if sea is None else frame.difference(sea)
    ours = shapely.make_valid(shapely.clip_by_rect(at(D["ours"]), -pad, -pad, ext + pad, ext + pad))
    def solid(g, small):
        p = shapely.get_parts(shapely.make_valid(g)); p = p[(shapely.get_dimensions(p) == 2) & (shapely.area(p) > small)]
        p = shapely.get_parts(shapely.make_valid(shapely.simplify(p, tol))); p = p[shapely.get_dimensions(p) == 2]
        return shapely.multipolygons(p) if len(p) else None
    speck = 30 if far else 6
    mine = ground.intersection(ours)
    add("land", [(frame, {"k": "sea"}), (solid(ground, speck), {"k": "out"}), (solid(mine, speck), {"k": "in"})])
    if mine.is_empty and far: return job, None

    lake = D["lake"][D["laketree"].query(wide)]
    add("water", [(areas(lake, 3 if far else 2.5, 130 if far else 260 if z == 5 else 140), {})])
    i = D["rivertree"].query(wide); i = i[D["long"][i] > (12 if far else {2: 900, 3: 700, 4: 400, 5: 220}[z])]
    big = D["long"][i] > 250
    named = {n for n in set(D["called"][i][big]) if n} if z >= 5 else set()
    add("river", [(lines(D["river"][i[D["called"][i] == n]], 2.5 if far else 1.5, 60), {"b": 1, "n": n}) for n in sorted(named)]
        + [(lines(D["river"][i[big & (not named)]], 1.5, 30), {"b": 1}), (lines(D["river"][i[~big]], 3, 120), {"b": 0})])

    i = D["waytree"].query(wide); kind, ref = D["kind"][i], D["ref"][i]
    ways = []
    for c in range(8):
        if not far and c not in (0, 1, 6)[:3 if z == 5 else 2]: continue
        hit = kind == c
        for r in (sorted(set(ref[hit])) if c < 3 and far else [None]):
            w = i[hit & (ref == r)] if r is not None else i[hit]
            # Side by side tracks fall onto one line on a grid of about 40 m.
            g = lines(D["way"][w], 3 if far and c > 2 else tol, (60 if c == 6 else 20) if far else 40, 4 if far and c == 6 else 1 if far else 3)
            if g is not None: ways.append((g, {"c": c, **({"r": r} if r else {})}))
    add("road", ways)
    cut = lambda g, t_: shapely.simplify(shapely.line_merge(shapely.clip_by_rect(at(g), -pad, -pad, ext + pad, ext + pad)), t_)
    add("state", [(cut(D["state"], tol), {"k": "s"}), (cut(D["border"], tol), {"k": "n"})])

    q = sorted(D["nametree"].query(box(x / 2 ** z, y / 2 ** z, (x + 1) / 2 ** z, (y + 1) / 2 ** z)))
    top = 99 if far else z + 3
    pts = [(shapely.Point(*np.round(shapely.get_coordinates(at(D["nametree"].geometries[j]))[0])), {"n": D["name"][j][0], "z": int(D["name"][j][3]), "c": D["name"][j][4], "o": min(999, o)}) for o, j in enumerate(j for j in q if D["name"][j][3] < top)]
    add("name", pts)
    if far:
        q = D["stoptree"].query(box(x / 2 ** z, y / 2 ** z, (x + 1) / 2 ** z, (y + 1) / 2 ** z))
        add("stop", [(at(D["stoptree"].geometries[j]), {"n": D["stop"][j][0], "m": int(D["stop"][j][1])}) for j in sorted(q)])
    raw = mvt.encode(layers, default_options={"extents": ext, "y_coord_down": True})
    size = {l["name"]: len(gzip.compress(mvt.encode([l], default_options={"extents": ext, "y_coord_down": True}), 6)) for l in layers}
    return job, base64.b64encode(gzip.compress(raw, 9, mtime=0)).decode(), len(raw), size


def build():
    prepare()
    OUT.mkdir(parents=True, exist_ok=True)
    for f in OUT.glob("*.json"): f.unlink()
    x0, y0, x1, y1 = shapely.bounds(D["ours"])
    jobs = [(z, x, y) for z in (8, 5, 4, 3, 2) for x in range(int(x0 * 2 ** z), int(x1 * 2 ** z) + 1) for y in range(int(y0 * 2 ** z), int(y1 * 2 ** z) + 1)]
    shapely.prepare(D["ours"])
    jobs = [j for j in jobs if j[0] < 8 or shapely.intersects(D["ours"], box(j[1] / 256, j[2] / 256, (j[1] + 1) / 256, (j[2] + 1) / 256))]
    over, detail, total, by = {}, [], 0, {}
    with get_context("fork").Pool(4) as pool:
        for r in pool.imap_unordered(tile, jobs):
            (z, x, y), text = r[:2]
            if not text: continue
            if z < 8: over[f"{z}/{x}/{y}"] = text
            else:
                detail.append(f"{x}-{y}"); (OUT / f"8-{x}-{y}.json").write_text(json.dumps(text))
                total += len(text) * 3 / 4
                for k, v in r[3].items(): by[k] = by.get(k, 0) + v
    (OUT / "over.json").write_text(json.dumps({"date": RELEASE[:10], "detail": sorted(detail), "tiles": dict(sorted(over.items()))}, separators=(",", ":")))
    print(len(detail), "detail tiles,", round(total / 1e6, 1), "MB gzipped, average", round(total / 1e3 / len(detail)), "KB; overview", round((OUT / "over.json").stat().st_size / 1e3), "KB")
    print({k: round(v / 1e6, 2) for k, v in by.items()})


if __name__ == "__main__":
    if sys.argv[1:] == ["pull"]:
        for w in WANT: pull(w)
    elif sys.argv[1:] == ["build"]: build()
    else: print(__doc__)
