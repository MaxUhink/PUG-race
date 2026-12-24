# Baut alle acht Fahrzeuge des Spiels in Blender und speichert sie als public/models/<art>.glb.
#   python3 blender/fahrzeuge.py [auto sport ...]     (mit dem Python-Paket bpy)   oder   blender -b -P blender/fahrzeuge.py -- auto
# Achsen: +X vorn, Y seitlich, Z oben, 1 = 1 m. Materialien: Lack (Spielerfarbe), Glas, Teile (gemeinsames Bild mit Farbfeldern, Kennzeichen, Leuchten).
import bpy, bmesh, math, sys, os, cairocffi as cairo
from mathutils import Vector, Matrix
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(HERE, '../public/models/'); TMP = '/tmp/teile'; os.makedirs(TMP, exist_ok=True)

# ---------- Teile-Bild: 512 x 512, oben Farbfelder (8 x 4 zu 64 px), unten Bilder ----------
CELL = ['schwarz', 'grau', 'weiss', 'silber', 'gummi', 'orange', 'rot', 'licht', 'anthrazit', 'haut', 'jeans', 'schuh', 'leder', 'maehne', 'beige', 'nuss', 'dunkelrot', 'bremse', 'gold', 'huf', 'creme', 'rosa', 'auge', 'blau', 'schnecke', 'horn', 'helm', 'visier', 'hell', 'gruen', 'braun', 'chrom']
COLS = ['#14161a', '#4a4f57', '#f3f1ea', '#b9c0c8', '#1b1c1f', '#f0962e', '#d3202a', '#fff3d0', '#2a2f37', '#e9b48e', '#2f4668', '#e8e6e0', '#5a3421', '#3a2418', '#e3d3b2', '#a8703f', '#7c1118', '#8d9299', '#d9a93a', '#2b211c', '#f1e2c4', '#e79a97', '#0b0b0d', '#2c6fb7', '#cdb58a', '#a58c62', '#f7f7f5', '#10161d', '#d6dade', '#4f8a35', '#7a5230', '#dfe4e9']
RECT = dict(kennz=(0, 256, 256, 64), rueck=(256, 256, 128, 64), schein=(384, 256, 128, 64), grill=(0, 320, 128, 64), fell=(128, 320, 128, 64))
def rgb(h): return tuple(int(h[i:i + 2], 16) / 255 for i in (1, 3, 5))
def atlas(emit):
    s = cairo.ImageSurface(cairo.FORMAT_RGB24, 512, 512); g = cairo.Context(s); g.set_source_rgb(0, 0, 0); g.paint()
    for i, c in enumerate(COLS):
        if emit and CELL[i] not in ('rot', 'licht'): continue
        k = {'rot': .55, 'licht': .75}.get(CELL[i], 1) if emit else 1; g.rectangle(i % 8 * 64, i // 8 * 64, 64, 64); g.set_source_rgb(*[v * k for v in rgb(c)]); g.fill()
    def at(n): x, y, w, h = RECT[n]; g.save(); g.rectangle(x, y, w, h); g.clip(); g.translate(x, y); return w, h
    if not emit:
        w, h = at('kennz'); g.set_source_rgb(.96, .96, .93); g.paint(); g.set_source_rgb(*rgb('#1f4fa8')); g.rectangle(0, 0, 26, h); g.fill(); g.set_source_rgb(.08, .09, .1); g.set_line_width(4); g.rectangle(2, 2, w - 4, h - 4); g.stroke()
        g.select_font_face('DejaVu Sans', cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD); g.set_font_size(46); e = g.text_extents('PUG 07'); g.move_to(26 + (w - 26 - e[2]) / 2 - e[0], 48); g.show_text('PUG 07'); g.restore()
        w, h = at('grill'); g.set_source_rgb(*rgb('#0d0f12')); g.paint(); g.set_source_rgb(*rgb('#3a4049')); g.set_line_width(2)
        for r in range(6):
            for c in range(9):
                cx, cy = c * 15 + (r % 2) * 7.5, r * 12.5
                for a in range(7): (g.line_to if a else g.move_to)(cx + 7 * math.sin(a * math.pi / 3), cy + 7 * math.cos(a * math.pi / 3))
                g.stroke()
        g.restore()
    w, h = at('rueck'); base = (.10, .004, .008) if emit else (.42, .03, .05); g.set_source_rgb(*base); g.paint(); g.set_source_rgb(*((1, .10, .07) if emit else (1, .32, .27))); g.set_line_width(9); g.set_line_join(cairo.LINE_JOIN_ROUND)
    g.move_to(116, 14); g.line_to(40, 14); g.line_to(16, 32); g.line_to(40, 50); g.line_to(116, 50); g.stroke(); g.set_line_width(6); g.move_to(112, 32); g.line_to(52, 32); g.stroke(); g.restore()
    w, h = at('schein'); g.set_source_rgb(*((.02, .025, .03) if emit else (.12, .14, .17))); g.paint(); g.set_source_rgb(1, .97, .88); g.set_line_width(7); g.move_to(8, 12); g.line_to(116, 12); g.line_to(116, 34); g.stroke()
    for x in (34, 66, 96): g.arc(x, 40, 11, 0, 7); g.fill()
    g.restore(); p = f'{TMP}/{"leuchten" if emit else "teile"}.png'; s.write_to_png(p); return p
A_C, A_E = atlas(False), atlas(True)

# ---------- Helfer ----------
M = {}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); M.clear()
    def mat(n, c, r, me=0.0):
        m = bpy.data.materials.new(n); m.use_nodes = True; b = next(x for x in m.node_tree.nodes if x.type == 'BSDF_PRINCIPLED'); b.inputs['Base Color'].default_value = (*c, 1); b.inputs['Roughness'].default_value = r; b.inputs['Metallic'].default_value = me; M[n] = m; return m, b
    mat('Lack', (.02, .35, .33), .28, .15); mat('Glas', (.012, .018, .026), .05, .0); m, b = mat('Teile', (1, 1, 1), .5)
    for p, s in ((A_C, 'Base Color'), (A_E, 'Emission Color')):
        t = m.node_tree.nodes.new('ShaderNodeTexImage'); t.image = bpy.data.images.load(p); m.node_tree.links.new(t.outputs['Color'], b.inputs[s])
    b.inputs['Emission Strength'].default_value = 1
def cellUV(c): i = CELL.index(c); return ((i % 8 * 64 + 32) / 512, 1 - (i // 8 * 64 + 32) / 512)
def obj(name, bm, mats, smooth=40, sub=0, bevel=0, seg=2):
    me = bpy.data.meshes.new(name); bm.normal_update(); bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); bpy.context.collection.objects.link(o)
    for m in mats: me.materials.append(M[m])
    if bevel: b = o.modifiers.new('b', 'BEVEL'); b.width = bevel; b.segments = seg; b.limit_method = 'ANGLE'; b.angle_limit = .6
    if sub: s = o.modifiers.new('s', 'SUBSURF'); s.levels = sub
    bake(o, smooth); return o
def bake(o, smooth=40):
    dg = bpy.context.evaluated_depsgraph_get(); me = bpy.data.meshes.new_from_object(o.evaluated_get(dg)); o.modifiers.clear(); o.data = me
    me.polygons.foreach_set('use_smooth', [True] * len(me.polygons)); me.set_sharp_from_angle(angle=math.radians(smooth))
def paint(o, c, rect=None, face=None, flip=False):        # Farbfeld zuweisen; rect = Bild auf Flächen, die nach ±x zeigen
    me = o.data; uv = me.uv_layers.get('UVMap') or me.uv_layers.new(name='UVMap'); u0 = cellUV(c)
    for l in uv.data: l.uv = u0
    if rect:
        x, y, w, h = RECT[rect]; fs = [p for p in me.polygons if p.normal.x * face > .55]; vs = [me.vertices[v].co for p in fs for v in p.vertices]
        y0, y1, z0, z1 = min(v.y for v in vs), max(v.y for v in vs), min(v.z for v in vs), max(v.z for v in vs)
        for p in fs:
            for li in p.loop_indices:
                v = me.vertices[me.loops[li].vertex_index].co; a = (v.y - y0) / (y1 - y0); a = 1 - a if (face < 0) != flip else a; uv.data[li].uv = ((x + 1 + a * (w - 2)) / 512, 1 - (y + h - 1 - (v.z - z0) / (z1 - z0) * (h - 2)) / 512)
    return o
def box(name, p, s, c, bevel=.01, taper=None, rot=(0, 0, 0), mat='Teile', seg=2, **k):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1)
    for v in bm.verts:
        v.co = Vector((v.co.x * s[0], v.co.y * s[1], v.co.z * s[2]))
        if taper and v.co.z > 0: v.co.x *= taper[0]; v.co.y *= taper[1]
    from mathutils import Euler
    bm.transform(Matrix.Translation(p) @ Euler(rot).to_matrix().to_4x4()); o = obj(name, bm, [mat], 40, 0, bevel, seg)
    return paint(o, c, **k) if mat == 'Teile' else o
def poly(name, pts, x0, x1, c, bevel=.008, **k):         # Vieleck in der YZ-Ebene, entlang x verdickt
    bm = bmesh.new(); f = bm.faces.new([bm.verts.new((x0, y, z)) for y, z in pts]); r = bmesh.ops.extrude_face_region(bm, geom=[f]); bmesh.ops.translate(bm, verts=[v for v in r['geom'] if isinstance(v, bmesh.types.BMVert)], vec=(x1 - x0, 0, 0)); bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return paint(obj(name, bm, ['Teile'], 40, 0, bevel), c, **k)
def cyl(name, a, b, r1, r2, c, n=16, mat='Teile', bevel=0):
    a, b = Vector(a), Vector(b); d = b - a; bm = bmesh.new(); bmesh.ops.create_cone(bm, cap_ends=True, segments=n, radius1=r1, radius2=r2, depth=d.length); bm.transform(Matrix.Translation((a + b) / 2) @ d.to_track_quat('Z', 'Y').to_matrix().to_4x4())
    o = obj(name, bm, [mat], 45, 0, bevel); return paint(o, c) if mat == 'Teile' else o
def ball(name, p, s, c, mat='Teile', n=12, rot=None):
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=max(6, n * 2 // 3), radius=1); m = Matrix.Diagonal((*(s if hasattr(s, '__len__') else (s, s, s)), 1))
    if rot: m = Matrix.Rotation(rot, 4, 'Y') @ m
    bm.transform(Matrix.Translation(p) @ m); o = obj(name, bm, [mat], 180); return paint(o, c) if mat == 'Teile' else o
def capsule(name, a, b, r1, r2, c, mat='Teile', n=10):
    a, b = Vector(a), Vector(b); d = b - a; bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=n, v_segments=8, radius=1)
    q = d.to_track_quat('Z', 'Y').to_matrix(); L = d.length
    for v in bm.verts: r = r2 if v.co.z > .01 else r1 if v.co.z < -.01 else (r1 + r2) / 2; v.co = Vector((v.co.x * r, v.co.y * r, v.co.z * r + (L if v.co.z > .01 else 0 if v.co.z < -.01 else L / 2)))
    bm.transform(Matrix.Translation(a) @ q.to_4x4()); o = obj(name, bm, [mat], 180); return paint(o, c) if mat == 'Teile' else o
def torus(name, p, R, r, c, axis='Y', arc=(0, 360), n=28, m=8, sq=1.0, mat='Teile'):
    bm = bmesh.new(); full = arc[1] - arc[0] >= 360; rings = []; k = n if full else n + 1
    for i in range(k):
        a = math.radians(arc[0] + (arc[1] - arc[0]) * i / n); ring = []
        for j in range(m): b = 2 * math.pi * j / m; q = R + r * math.cos(b); ring.append(bm.verts.new((p[0] + q * math.cos(a), p[1] + r * sq * math.sin(b), p[2] + q * math.sin(a))))
        rings.append(ring)
    for i in range(n if full else k - 1):
        A, B = rings[i], rings[(i + 1) % k]
        for j in range(m): bm.faces.new((A[j], A[(j + 1) % m], B[(j + 1) % m], B[j]))
    if not full: bm.faces.new(rings[0]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = obj(name, bm, [mat], 50); return paint(o, c) if mat == 'Teile' else o
def join(name, os_):
    for o in bpy.context.selected_objects: o.select_set(False)
    for o in os_: o.select_set(True)
    bpy.context.view_layer.objects.active = os_[0]; bpy.ops.object.join(); o = bpy.context.object; o.name = name; o.select_set(False); return o
def organic(name, parts, tris=2200, voxel=.05, smooth=6, mat='Lack'):   # viele Kugeln/Kapseln zu einem weichen Körper verschmelzen
    o = join(name, parts); m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel; s = o.modifiers.new('g', 'SMOOTH'); s.iterations = smooth; s.factor = .5; bake(o, 180); n = sum(len(p.vertices) - 2 for p in o.data.polygons)
    d = o.modifiers.new('d', 'DECIMATE'); d.ratio = min(1, tris / n); bake(o, 180); o.data.materials.clear(); o.data.materials.append(M[mat]); return o
def export(kind):
    bpy.ops.export_scene.gltf(filepath=OUT + kind + '.glb', export_format='GLB', export_apply=True, export_yup=True, export_image_format='WEBP', export_image_quality=90)
    print('FERTIG', kind, sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in bpy.data.objects if o.type == 'MESH'), os.path.getsize(OUT + kind + '.glb') // 1000, 'KB', flush=True)

def fern(kind, tris=1500):                                # einfache Fassung für die Ferne: ein Körper, wenige Dreiecke
    o = join('Fern', [q for q in bpy.data.objects if q.type == 'MESH']); n = sum(len(p.vertices) - 2 for p in o.data.polygons); d = o.modifiers.new('d', 'DECIMATE'); d.ratio = tris / n; bake(o, 50)
    os.makedirs(OUT + 'fern', exist_ok=True); bpy.ops.export_scene.gltf(filepath=OUT + 'fern/' + kind + '.glb', export_format='GLB', export_yup=True, export_image_format='WEBP', export_image_quality=80)

def rad(name, x, y, r, w, spokes=5, rim='silber', nabe='orange', sport=False, beide=False):
    P = []; ro = r * .72                                      # Reifen: Querschnitt drehen
    prof = [(ro, -.5), (r * .93, -.5), (r * .985, -.40), (r, -.26), (r, .26), (r * .985, .40), (r * .93, .5), (ro, .5)]; n = 26; bm = bmesh.new(); R = []
    for i in range(n): a = 2 * math.pi * i / n; R.append([bm.verts.new((x + q * math.cos(a), y + t * w, r + q * math.sin(a))) for q, t in prof])
    for i in range(n):
        A, B = R[i], R[(i + 1) % n]
        for j in range(len(prof) - 1): bm.faces.new((A[j], A[j + 1], B[j + 1], B[j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); P.append(paint(obj('t', bm, ['Teile'], 35), 'gummi'))
    for s in ((1, -1) if beide else (1 if y > 0 else -1,)):
        yo = y + s * w * .5; P.append(torus('f', (x, yo - s * .02, r), ro * .97, .022, rim, n=26, m=6)); P.append(cyl('b', (x, yo - s * .13, r), (x, yo - s * .10, r), ro * .72, ro * .72, 'bremse', 20)); P.append(cyl('i', (x, yo - s * .17, r), (x, yo - s * .15, r), ro, ro, 'schwarz', 20))
        for k in range(spokes):
            a = 2 * math.pi * k / spokes + .3
            for da in ((-.13, .13) if sport else (-.16, .16)):
                v = Vector((math.cos(a + da), 0, math.sin(a + da))); w0 = Vector((math.cos(a + da * .35), 0, math.sin(a + da * .35))); t = Vector((-v.z, 0, v.x)); bm = bmesh.new(); c = Vector((x, yo - s * .035, r)); vs = []
                for q, e, h in ((w0, .06, .022), (v, ro * .97, .016)):
                    for sx, dy in ((-1, 0), (1, 0), (1, -.04), (-1, -.04)): vs.append(bm.verts.new(c + q * e + t * sx * h + Vector((0, s * (dy + (.0 if e < .1 else .02)), 0))))
                for f in ((0, 1, 5, 4), (1, 2, 6, 5), (3, 0, 4, 7), (2, 3, 7, 6)): bm.faces.new([vs[q] for q in f])
                bmesh.ops.recalc_face_normals(bm, faces=bm.faces); P.append(paint(obj('s', bm, ['Teile'], 30), rim))
        P.append(cyl('n', (x, yo - s * .06, r), (x, yo - s * .012, r), .062, .05, nabe, 12))
    return join(name, P)

# ---------- Autokarosserie: Querschnitte entlang der Länge, geglättet ----------
def karosserie(S, wheels, Ra, cab, pillar, stripes=True, crease=.35, wr=.36):
    """S: Stationen x -> (zc, yT, zT, yB, zB, yS, zS, yM, zM, yL, zL).  cab=(xCowl, xDachVorn, xDachHinten, xHeckscheibe)"""
    xs = sorted(S, reverse=True); K = len(S[xs[0]])
    def at(x):
        for a, b in zip(xs, xs[1:]):
            if a >= x >= b: t = (a - x) / (a - b); return [S[a][i] * (1 - t) + S[b][i] * t for i in range(K)]
    st = set(xs)
    for w in wheels:
        for f in (1.0, .86, .5, 0, -.5, -.86, -1.0): st.add(round(w + f * Ra, 3))
        for q in list(st):
            if abs(q - w) < Ra * 1.12 and q not in cab and min(abs(q - w - f * Ra) for f in (1.0, .86, .5, 0, -.5, -.86, -1.0)) > .004: st.discard(q)
    for p in pillar: st.add(p[0]); st.add(p[1])
    X = sorted(st, reverse=True); bm = bmesh.new(); rows = []
    for x in X:
        zc, yT, zT, yB, zB, yS, zS, yM, zM, yL, zL = at(x); w = min(wheels, key=lambda q: abs(q - x)); d = abs(x - w); arch = d <= Ra + 1e-3
        z = lambda y: zc + (zT - zc) * (y / yT) ** 2
        P = [(0, zc), (.085, z(.085)), (.27, z(.27)), (yT * .90, z(yT * .90)), (yT, zT), (yB, zB), (yS, zS)]
        if arch: za = wr + math.sqrt(max(0, Ra * Ra - d * d)); za = max(za, zL); P += [(yM, max(zM, za + .05) if za + .05 < zS else zS - .02), (yM - .005, za), (yM - .26, za), (yM - .28, max(za, .3)), (0, max(za, .3))]
        else: P += [(yM, zM), (yL, zL), (yL - .2, zL - .02), (yL - .3, zL - .02), (0, zL - .02)]
        rows.append([bm.verts.new((x, y, q)) for y, q in P])
    n = len(rows[0]); mats = {'lack': 0, 'glas': 1, 'streifen': 2, 'schwarz': 3}; glass = {'v': [], 'l': [], 'h': [], 'd': []}
    xc, xf, xr, xh = cab; tag = {}
    for i in range(len(X) - 1):
        a, b = X[i], X[i + 1]; mx = (a + b) / 2
        for j in range(n - 1):
            f = bm.faces.new((rows[i][j], rows[i + 1][j], rows[i + 1][j + 1], rows[i][j + 1])); m = 'lack'
            if j < 3 and xf < mx < xc: glass['v'].append(f)
            elif j < 3 and xh < mx < xr: glass['h'].append(f)
            elif j == 4 and xh + .10 < mx < xc:
                if any(p[1] < mx < p[0] for p in pillar): m = 'schwarz'
                else: glass['l' if mx > pillar[0][0] else 'd'].append(f)
            elif j == 1 and stripes: m = 'streifen'
            if j >= n - 4: m = 'schwarz'
            f.material_index = mats[m]
    for r, sg in ((rows[0], 1), (rows[-1], -1)): bm.faces.new(r if sg > 0 else r[::-1]).material_index = 0
    cr = bm.edges.layers.float.new('crease_edge')
    for k, fs in glass.items():
        if not fs: continue
        for f in fs: f.material_index = 1
        r = bmesh.ops.inset_region(bm, faces=fs, thickness=.028, depth=-.008, use_even_offset=True)
        for f in r['faces']: f.material_index = 3
        E = {e for f in fs for e in f.edges if any(g not in fs for g in e.link_faces)} | {e for f in r['faces'] for e in f.edges}
        for e in E: e[cr] = .85
    for i in range(len(X) - 1):
        for j, c in ((4, crease), (5, crease), (7, .5), (8, .9)):
            e = bm.edges.get((rows[i][j], rows[i + 1][j]))
            if e: e[cr] = max(e[cr], c)
    for r in (rows[0], rows[-1]):
        for a, b in zip(r, r[1:]):
            e = bm.edges.get((a, b)); e[cr] = .55
    # Spiegeln
    g = bmesh.ops.duplicate(bm, geom=bm.verts[:] + bm.edges[:] + bm.faces[:]); 
    for v in [q for q in g['geom'] if isinstance(q, bmesh.types.BMVert)]: v.co.y = -v.co.y
    bmesh.ops.reverse_faces(bm, faces=[q for q in g['geom'] if isinstance(q, bmesh.types.BMFace)]); bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=1e-4)
    for f in [f for f in bm.faces if all(abs(v.co.y) < 1e-4 for v in f.verts)]: bm.faces.remove(f)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    o = obj('Karosserie', bm, ['Lack', 'Glas', 'Teile', 'Teile'], 38, 1); me = o.data; uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        c = cellUV('weiss' if p.material_index == 2 else 'schwarz')
        for li in p.loop_indices: uv.data[li].uv = c
    return o
def spiegel(f):
    for s in (1, -1): f(s)

def auto():
    #      x      zc    yT   zT    yB   zB    yS   zS    yM   zM   yL   zL
    S = { 2.10: (.745, .60, .725, .72, .68, .76, .58, .73, .40, .66, .24),
          1.98: (.845, .68, .825, .81, .77, .87, .62, .86, .40, .80, .20),
          1.60: (.925, .72, .905, .85, .845, .93, .66, .93, .40, .88, .19),
          1.00: (.98, .72, .95, .85, .90, .94, .70, .92, .40, .88, .18),
           .78: (1.02, .70, .985, .85, .93, .94, .72, .905, .40, .88, .18),
           .02: (1.42, .60, 1.37, .855, .955, .94, .74, .90, .40, .88, .18),
          -.60: (1.47, .61, 1.42, .86, .975, .945, .75, .90, .40, .88, .18),
         -1.22: (1.45, .60, 1.39, .85, .995, .955, .76, .92, .40, .88, .19),
         -1.62: (1.37, .56, 1.31, .82, 1.01, .95, .77, .93, .40, .88, .20),
         -1.92: (1.05, .62, 1.03, .78, .985, .90, .76, .90, .42, .85, .23),
         -2.08: (.96, .62, .945, .74, .90, .82, .72, .82, .44, .76, .28)}
    karosserie(S, (1.30, -1.28), .445, (.78, .02, -1.62, -1.92), [(-.42, -.52)], wr=.37)
    spiegel(lambda s: [rad('Rad_V' + 'LR'[s < 0], 1.30, s * .80, .37, .25), rad('Rad_H' + 'LR'[s < 0], -1.28, s * .80, .37, .27)])
    for x in (1.30, -1.28): spiegel(lambda s: torus('Radlauf', (x, s * .925, .37), .455, .026, 'schwarz', arc=(-14, 194), n=22, m=6, sq=1.3))
    spiegel(lambda s: [box('Schweller', (0, s * .915, .235), (1.66, .09, .10), 'schwarz', .02), box('Zierlinie', (0, s * .964, .245), (1.5, .012, .022), 'orange', 0)])
    # Heck
    box('Stossfaenger', (-2.03, 0, .36), (.24, 1.62, .24), 'anthrazit', .05); box('Diffusor', (-2.13, 0, .25), (.08, .86, .12), 'schwarz', .015); [box('Finne', (-2.16, y, .25), (.12, .018, .13), 'schwarz', 0) for y in (-.32, -.16, 0, .16, .32)]
    def heck(s):
        poly('Rueckleuchte', [(s * y, z) for y, z in ((.42, .86), (.55, .93), (.875, .915), (.89, .84), (.80, .74), (.55, .75))], -2.115 + .0, -1.86, 'dunkelrot', .012, rect='rueck', face=-1, flip=s > 0)
        pts = [(s * .56 + .088 * math.cos(a * math.pi / 3) * 1.35, .335 + .062 * math.sin(a * math.pi / 3) * 1.15) for a in range(6)]; poly('Auspuff', pts, -2.21, -2.05, 'chrom', .008); poly('AuspuffInnen', [((y - s * .56) * .72 + s * .56, (z - .335) * .72 + .335) for y, z in pts], -2.214, -2.1, 'schwarz', 0)
        box('Reflektor', (-2.145, s * .73, .43), (.03, .16, .035), 'rot', .006)
    spiegel(heck); box('Schildrahmen', (-2.135, 0, .585), (.05, .58, .165), 'schwarz', .012); box('Kennzeichen', (-2.158, 0, .585), (.02, .53, .125), 'weiss', 0, rect='kennz', face=-1); box('Griffleiste', (-2.10, 0, .725), (.05, .62, .03), 'schwarz', .008)
    box('Spoiler', (-1.70, 0, 1.392), (.40, 1.20, .04), None, .018, (1, 1), (0, -.10, 0), 'Lack'); box('Spoilerkante', (-1.895, 0, 1.366), (.04, 1.16, .03), 'schwarz', .01, rot=(0, -.10, 0)); box('Bremslicht', (-1.918, 0, 1.366), (.012, .42, .016), 'rot', 0)
    spiegel(lambda s: box('Spoilerseite', (-1.70, s * .585, 1.33), (.26, .035, .11), None, .012, mat='Lack')); box('Wischer', (-1.88, .12, 1.10), (.02, .42, .018), 'schwarz', 0, rot=(.1, 0, 0)); cyl('Antenne', (-1.35, 0, 1.44), (-1.56, 0, 1.60), .012, .005, 'schwarz', 6)
    # Front
    poly('Grill', [(-.60, .30), (.60, .30), (.70, .42), (.56, .53), (-.56, .53), (-.70, .42)], 1.9, 2.125, 'schwarz', .012, rect='grill', face=1); box('Lippe', (2.03, 0, .215), (.22, 1.56, .05), 'schwarz', .015); box('Logo', (2.10, 0, .63), (.03, .16, .07), 'chrom', .012)
    spiegel(lambda s: poly('Scheinwerfer', [(s * y, z) for y, z in ((.40, .625), (.44, .70), (.76, .755), (.88, .74), (.865, .665), (.70, .61))], 2.105, 1.80, 'visier', .010, rect='schein', face=1, flip=s < 0)); box('KennzeichenV', (2.135, 0, .40), (.02, .46, .108), 'weiss', 0, rect='kennz', face=1)
    def seite(s):
        ball('Spiegel', (.62, s * 1.03, 1.03), (.085, .12, .075), 'orange'); box('Spiegelglas', (.553, s * 1.03, 1.03), (.02, .17, .10), 'visier', .006); box('Spiegelfuss', (.62, s * .91, .985), (.06, .14, .03), 'schwarz', .006)
        for x in (-.28, -1.02): box('Griff', (x, s * .944, .83), (.17, .03, .03), 'schwarz', .01)
        for x in (.70, -.47): box('Fuge', (x, s * .925, .60), (.008, .03, .58), 'schwarz', 0)
    spiegel(seite); box('Unterboden', (0, 0, .24), (3.7, 1.2, .1), 'schwarz', 0)

def sport():
    S = { 2.20: (.52, .60, .505, .72, .48, .78, .42, .77, .30, .70, .18),
          2.02: (.62, .70, .605, .84, .575, .92, .48, .92, .30, .86, .14),
          1.60: (.735, .66, .745, .86, .80, .965, .735, .965, .34, .92, .13),
           1.10: (.79, .66, .785, .85, .825, .965, .755, .955, .34, .92, .13),
           .72: (.84, .64, .82, .82, .82, .945, .66, .90, .32, .92, .13),
          -.22: (1.17, .50, 1.13, .80, .82, .95, .62, .89, .32, .92, .13),
          -.75: (1.17, .49, 1.125, .81, .84, .96, .64, .92, .32, .93, .13),
         -1.45: (1.00, .50, .965, .84, .885, .99, .68, .985, .34, .94, .15),
         -1.95: (.90, .62, .89, .86, .86, .96, .68, .96, .36, .92, .20),
         -2.18: (.86, .62, .85, .80, .80, .88, .66, .87, .40, .82, .26)}
    karosserie(S, (1.38, -1.32), .395, (.72, -.22, -.75, -1.45), [(-.66, -.75)], wr=.335, crease=.55)
    spiegel(lambda s: [rad('Rad_V' + 'LR'[s < 0], 1.38, s * .83, .335, .27, 5, 'anthrazit', 'rot', True), rad('Rad_H' + 'LR'[s < 0], -1.32, s * .82, .345, .34, 5, 'anthrazit', 'rot', True)])
    def fluegel(s):
        box('Stuetze', (-1.92, s * .52, 1.03), (.14, .03, .30), 'schwarz', .006, rot=(0, .25, 0)); box('Endplatte', (-2.02, s * .93, 1.20), (.42, .025, .17), None, .01, mat='Lack')
        poly('Rueckleuchte', [(s * y, z) for y, z in ((.10, .775), (.12, .81), (.80, .80), (.87, .755), (.80, .72), (.12, .735))], -2.215, -1.95, 'dunkelrot', .008, rect='rueck', face=-1, flip=s > 0)
        cyl('Auspuff', (-2.02, s * .20, .33), (-2.27, s * .20, .33), .075, .08, 'chrom', 16); cyl('AuspuffI', (-2.2, s * .20, .33), (-2.273, s * .20, .33), .058, .062, 'schwarz', 14)
        poly('Scheinwerfer', [(s * y, z) for y, z in ((.38, .50), (.44, .555), (.80, .60), (.90, .565), (.86, .51), (.62, .485))], 2.17, 1.70, 'visier', .008, rect='schein', face=1, flip=s < 0)
        poly('Lufteinlass', [(s * y, z) for y, z in ((.42, .20), (.44, .37), (.80, .40), (.82, .22))], 2.205, 1.9, 'schwarz', .008, rect='grill', face=1); box('Seiteneinlass', (-.72, s * .965, .56), (.42, .05, .16), 'schwarz', .02, rot=(0, .25, 0)); box('Schweller', (0, s * .94, .155), (1.9, .10, .06), 'schwarz', .015)
        ball('Spiegel', (.50, s * 1.02, .93), (.08, .11, .055), None, 'Lack'); box('Spiegelfuss', (.50, s * .90, .875), (.05, .16, .022), 'schwarz', .004); torus('Radlauf', (-1.32, s * .955, .335), .405, .018, 'schwarz', arc=(-10, 190), n=20, m=6)
    spiegel(fluegel); box('Fluegel', (-2.04, 0, 1.215), (.36, 1.84, .035), None, .012, rot=(0, -.13, 0), mat='Lack'); box('Fluegelkante', (-2.215, 0, 1.20), (.03, 1.80, .02), 'schwarz', 0)
    box('Diffusor', (-2.13, 0, .24), (.22, 1.50, .16), 'schwarz', .03); [box('Finne', (-2.22, y, .22), (.16, .016, .17), 'anthrazit', 0) for y in (-.55, -.38, .38, .55)]; box('Splitter', (2.10, 0, .12), (.36, 1.72, .035), 'schwarz', .01); box('Kennzeichen', (-2.20, 0, .52), (.02, .48, .113), 'weiss', 0, rect='kennz', face=-1); box('Schildrahmen', (-2.17, 0, .52), (.05, .54, .16), 'schwarz', .012)
    [box('Lamelle', (-1.02 - k * .13, 0, 1.115 - k * .035), (.10, .82 - k * .02, .012), 'schwarz', 0, rot=(0, -.10, 0)) for k in range(4)]; box('Unterboden', (0, 0, .2), (3.9, 1.2, .1), 'schwarz', 0)

# ---------- Fahrerfigur ----------
def figur(hip, chest, hand, foot, knee=None, helm='Lack', jacke='Lack', hose='jeans', b=.17, look=0):
    hip, chest = Vector(hip), Vector(chest); up = (chest - hip).normalized()
    capsule('Rumpf', hip + up * .06, chest - up * .06, .155, .185, None, jacke, 12); ball('Becken', hip, (.17, .18, .13), hose); capsule('Hals', chest, chest + Vector((.04, 0, .16)), .06, .06, 'haut'); hd = chest + up * .12 + Vector((.05, 0, .23))
    ball('Helm', hd, (.170, .150, .155), 'helm' if helm != 'Lack' else None, 'Teile' if helm != 'Lack' else 'Lack', 16); ball('Visier', hd + Vector((.045, 0, .0)), (.135, .125, .075), 'visier', n=12)
    for s in (1, -1):
        sh = chest + Vector((0, s * .20, -.01)); h = Vector((hand[0], s * hand[1], hand[2])); el = (sh + h) / 2 + Vector((-.05, s * .09, -.10)); capsule('Oberarm', sh, el, .072, .058, None, jacke); capsule('Unterarm', el, h, .056, .044, None, jacke); ball('Hand', h, .056, 'schwarz', n=8)
        hp = hip + Vector((0, s * .10, -.02)); f = Vector((foot[0], s * foot[1], foot[2])); kn = Vector((knee[0], s * knee[1], knee[2])) if knee else (hp + f) / 2 + Vector((.14, s * .05, .05)); capsule('Schenkel', hp, kn, .098, .072, hose); capsule('Wade', kn, f + Vector((0, 0, .05)), .068, .048, hose); ball('Schuh', f + Vector((.05, 0, .01)), (.135, .058, .058), 'schuh', n=10)

def moto():
    for n, x, w in (('Rad_V', .98, .16), ('Rad_H', -.92, .24)): rad(n, x, 0, .42, w, 5, 'anthrazit', 'orange', True, True)
    def teil(n, st, m='Lack', c=None):                       # Verkleidung: Querschnitte (x, z, Breite, Höhe)
        bm = bmesh.new(); R = []
        for x, z, w, h in st: R.append([bm.verts.new((x, w * math.copysign(abs(math.cos(a)) ** .8, math.cos(a)), z + h * math.copysign(abs(math.sin(a)) ** .8, math.sin(a)))) for a in [2 * math.pi * k / 10 for k in range(10)]])
        for A, B in zip(R, R[1:]):
            for j in range(10): bm.faces.new((A[j], A[(j + 1) % 10], B[(j + 1) % 10], B[j]))
        bm.faces.new(R[0]); bm.faces.new(R[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = obj(n, bm, [m], 50, 1); return paint(o, c) if m == 'Teile' else o
    teil('Tank', [(.52, .98, .08, .06), (.40, 1.0, .19, .13), (.10, 1.0, .20, .14), (-.18, .93, .13, .08), (-.28, .90, .08, .04)]); teil('Bug', [(1.02, .93, .05, .05), (.90, .97, .17, .13), (.66, .92, .22, .20), (.40, .75, .20, .26), (.05, .62, .15, .20), (-.2, .56, .10, .10)]); teil('Heck', [(-.35, .93, .10, .05), (-.62, .99, .14, .06), (-1.0, 1.10, .09, .045), (-1.16, 1.14, .04, .02)])
    teil('Sitz', [(-.12, .96, .10, .03), (-.32, .97, .15, .045), (-.60, 1.03, .13, .035)], 'Teile', 'schwarz'); teil('Scheibe', [(.92, 1.06, .05, .03), (.76, 1.14, .13, .09), (.58, 1.18, .12, .10)], 'Glas')
    box('Motor', (.05, 0, .52), (.62, .30, .34), 'anthrazit', .05); [box('Rippe', (.22, 0, .44 + k * .06), (.30, .34, .02), 'grau', 0) for k in range(4)]; box('KZ', (-1.13, 0, .86), (.015, .24, .10), 'weiss', 0, rect='kennz', face=-1); poly('Licht', [(-.13, .90), (-.05, .96), (.05, .96), (.13, .90), (0, .86)], .98, 1.03, 'licht', .004); box('Ruecklicht', (-1.165, 0, 1.13), (.03, .13, .035), 'rot', .005)
    def s(q):
        capsule('Gabel', (.72, q * .13, .92), (.98, q * .13, .42), .034, .028, 'gold'); capsule('Schwinge', (-.15, q * .15, .50), (-.92, q * .15, .42), .045, .035, 'grau'); capsule('Lenker', (.60, q * .10, 1.05), (.52, q * .32, 1.02), .02, .022, 'schwarz')
    spiegel(s); cyl('Auspuff', (-.35, -.20, .42), (-1.0, -.24, .62), .055, .075, 'chrom', 14); cyl('AuspuffE', (-1.0, -.24, .62), (-1.03, -.24, .63), .055, .05, 'schwarz', 12); torus('SchutzV', (.98, 0, .42), .46, .02, None, arc=(35, 150), n=12, m=6, sq=4, mat='Lack')
    figur((-.32, 0, 1.08), (.10, 0, 1.45), (.52, .30, 1.04), (-.30, .20, .50), (.06, .24, .84), hose='anthrazit', helm='Lack', jacke='Lack')

def scooter():
    for n, x in (('Rad_V', .62), ('Rad_H', -.58)): rad(n, x, 0, .15, .09, 5, 'silber', 'orange', False, True)
    box('Trittbrett', (0, 0, .20), (.92, .22, .06), None, .025, mat='Lack'); box('Belag', (-.02, 0, .235), (.78, .17, .012), 'schwarz', .004); capsule('Kopf', (.42, 0, .22), (.56, 0, .34), .035, .035, 'anthrazit'); capsule('Stange', (.60, 0, .20), (.46, 0, 1.12), .028, .024, 'anthrazit'); capsule('Lenker', (.45, -.27, 1.13), (.45, .27, 1.13), .02, .02, 'schwarz')
    [capsule('Griff', (.45, s * .18, 1.13), (.45, s * .28, 1.13), .027, .027, 'orange') for s in (1, -1)]; cyl('Lampe', (.49, 0, 1.03), (.55, 0, 1.03), .04, .045, 'licht', 12); box('Display', (.42, 0, 1.165), (.08, .09, .02), 'visier', .005); torus('Blech', (-.58, 0, .15), .175, .014, 'schwarz', arc=(20, 170), n=10, m=6, sq=3.2); box('Ruecklicht', (-.77, 0, .20), (.02, .06, .03), 'rot', .003); torus('BlechV', (.62, 0, .15), .175, .014, 'schwarz', arc=(30, 160), n=10, m=6, sq=3.2)
    figur((-.10, 0, .98), (0, 0, 1.46), (.44, .24, 1.15), (-.05, .06, .27), (.05, .13, .62), helm='helm'); box('Rucksack', (-.24, 0, 1.28), (.17, .28, .38), 'anthrazit', .05); box('RucksackT', (-.335, 0, 1.22), (.03, .20, .18), 'orange', .012)

def bike():
    def rd(n, x):
        P = [torus('t', (x, 0, .36), .335, .024, 'gummi', n=28, m=6), torus('f', (x, 0, .36), .30, .014, None or 'orange', n=28, m=5)]
        for k in range(12): a = k * math.pi / 6; P.append(cyl('s', (x, .012 * (-1) ** k, .36), (x + .30 * math.cos(a), 0, .36 + .30 * math.sin(a)), .004, .004, 'chrom', 4))
        P.append(cyl('n', (x, -.05, .36), (x, .05, .36), .03, .03, 'anthrazit', 10)); return join(n, P)
    rd('Rad_V', .56); rd('Rad_H', -.52); T = lambda a, b, r=.024: capsule('Rahmen', a, b, r, r, None, 'Lack', 8)
    T((.34, 0, .84), (-.18, 0, .80)); T((.36, 0, .76), (-.06, 0, .32), .03); T((-.20, 0, .86), (-.06, 0, .32)); spiegel(lambda s: [T((-.18, s * .03, .78), (-.52, s * .05, .36), .013), T((-.06, s * .04, .32), (-.52, s * .05, .36), .015), T((.38, s * .045, .70), (.56, s * .05, .36), .017)]); T((.33, 0, .90), (.38, 0, .70), .026)
    capsule('Sattelstuetze', (-.20, 0, .84), (-.23, 0, .96), .016, .016, 'silber'); ball('Sattel', (-.24, 0, .985), (.14, .07, .028), 'schwarz'); capsule('Vorbau', (.33, 0, .92), (.42, 0, .98), .018, .018, 'schwarz'); capsule('Lenker', (.42, -.27, .99), (.42, .27, .99), .015, .015, 'schwarz'); [capsule('Griff', (.42, s * .18, .99), (.40, s * .29, .99), .022, .022, 'leder') for s in (1, -1)]
    cyl('Kettenblatt', (-.06, -.055, .32), (-.06, -.045, .32), .09, .09, 'silber', 18); [capsule('Kurbel', (-.06, s * .07, .32), (-.06 + s * .15, s * .09, .32), .012, .012, 'silber') for s in (1, -1)]; ball('Licht', (.45, 0, .90), .035, 'licht', n=8); box('Ruecklicht', (-.25, 0, .88), (.02, .04, .05), 'rot', .004)
    spiegel(lambda s: torus('Blech', (.56 if s > 0 else -.52, 0, .36), .375, .012, 'anthrazit', arc=(40, 160) if s > 0 else (20, 170), n=12, m=5, sq=3)); figur((-.22, 0, 1.06), (.08, 0, 1.44), (.41, .25, 1.02), (-.04, .11, .30), (.10, .13, .70), helm='helm')

def horse():
    b = [ball('k', (.0, 0, 1.28), (.72, .30, .33), None, 'Lack'), ball('k', (.52, 0, 1.30), (.36, .29, .36), None, 'Lack'), ball('k', (-.56, 0, 1.34), (.38, .31, .36), None, 'Lack'), capsule('k', (.62, 0, 1.42), (1.12, 0, 1.98), .24, .145, None, 'Lack'), capsule('k', (1.12, 0, 2.02), (1.50, 0, 1.76), .145, .085, None, 'Lack'), ball('k', (1.52, 0, 1.74), (.10, .085, .085), None, 'Lack'), ball('k', (1.17, 0, 1.96), (.15, .115, .16), None, 'Lack')]
    for s in (1, -1): b += [capsule('k', (1.05, s * .07, 2.10), (1.06, s * .085, 2.25), .05, .018, None, 'Lack'), capsule('k', (.52, s * .15, 1.22), (.50, s * .16, .92), .16, .10, None, 'Lack'), capsule('k', (-.62, s * .16, 1.24), (-.60, s * .17, .94), .20, .11, None, 'Lack')]
    organic('Koerper', b, 2600, .04, 5)
    def bein(n, x, s, k):
        o = join(n, [capsule('b', (x, s * .16, .98), (x + k, s * .16, .56), .10, .062, None, 'Lack'), capsule('b', (x + k, s * .16, .56), (x, s * .16, .14), .058, .044, None, 'Lack'), cyl('b', (x, s * .16, .20), (x + .01, s * .16, .10), .052, .06, 'weiss', 10), cyl('b', (x + .01, s * .16, .10), (x + .02, s * .16, 0), .062, .08, 'huf', 10)]); return o
    bein('Bein_1', .50, 1, .03); bein('Bein_2', .50, -1, .03); bein('Bein_3', -.62, 1, -.06); bein('Bein_4', -.62, -1, -.06)
    join('Schweif', [capsule('s', (-.90, 0, 1.46), (-1.12, 0, 1.22), .06, .09, 'maehne'), capsule('s', (-1.12, 0, 1.22), (-1.16, 0, .82), .095, .07, 'maehne'), capsule('s', (-1.16, 0, .84), (-1.12, 0, .56), .07, .015, 'maehne')])
    for k in range(8): t = k / 7; ball('Maehne', (.66 + .44 * t, 0, 1.70 + .44 * t), (.12, .045, .13), 'maehne', rot=.6, n=8)
    capsule('Pony', (1.14, 0, 2.18), (1.33, 0, 2.02), .05, .02, 'maehne'); spiegel(lambda s: [ball('Auge', (1.27, s * .105, 1.98), .026, 'auge', n=8), ball('Nuester', (1.575, s * .045, 1.76), .016, 'auge', n=6)])
    ball('Blesse', (1.335, 0, 1.915), (.17, .035, .02), 'weiss', rot=.60, n=8); torus('Halfter', (1.40, 0, 1.83), .10, .012, 'leder', n=14, m=5); ball('Decke', (-.12, 0, 1.40), (.36, .325, .245), 'weiss', n=14); ball('Sattel', (-.12, 0, 1.60), (.27, .17, .07), 'leder', n=12)
    spiegel(lambda s: capsule('Zuegel', (1.42, s * .10, 1.82), (.34, s * .10, 1.86), .010, .010, 'leder', n=6)); figur((-.14, 0, 1.76), (-.06, 0, 2.20), (.30, .12, 1.86), (.02, .36, 1.05), (.16, .34, 1.52), helm='helm', jacke='Teile' if False else 'Lack', hose='beige')

def squirrel():
    b = [ball('k', (-.15, 0, .52), (.46, .34, .40), None, 'Lack', 16), ball('k', (.28, 0, .62), (.32, .26, .32), None, 'Lack', 16), ball('k', (.62, 0, .98), (.27, .25, .25), None, 'Lack', 16), ball('k', (.84, 0, .92), (.14, .13, .115), None, 'Lack')]
    for s in (1, -1): b += [ball('k', (-.22, s * .24, .36), (.27, .15, .26), None, 'Lack'), capsule('k', (.36, s * .20, .56), (.52, s * .17, .30), .10, .07, None, 'Lack'), capsule('k', (.54, s * .14, 1.18), (.50, s * .18, 1.42), .075, .02, None, 'Lack')]
    organic('Koerper', b, 2600, .04, 5); ball('Bauch', (.33, 0, .56), (.30, .20, .30), 'creme', n=14)
    q = [((-.52, .46), .15), ((-.82, .62), .22), ((-.98, .95), .27), ((-.92, 1.32), .29), ((-.68, 1.58), .25), ((-.46, 1.56), .17)]; t = [capsule('k', (*[a[0]], 0, a[1]), (c[0], 0, c[1]), r, r2, None, 'Lack') for (a, r), (c, r2) in zip(q, q[1:])]; organic('Schweif', t, 1200, .05, 6)
    def s(q): ball('Auge', (.80, q * .165, 1.05), (.055, .045, .065), 'auge', n=10); ball('Glanz', (.835, q * .195, 1.075), .016, 'weiss', n=6); ball('Pfote', (.60, q * .17, .10), (.15, .075, .07), 'braun', n=10); ball('PfoteH', (-.05, q * .28, .09), (.24, .09, .085), 'braun', n=10); capsule('Arm', (.42, q * .20, .50), (.60, q * .17, .13), .075, .055, None, 'Lack'); capsule('Pinsel', (.50, q * .18, 1.38), (.47, q * .20, 1.58), .035, .006, 'braun', n=6)
    spiegel(s); ball('Nase', (.975, 0, .955), (.035, .045, .032), 'schwarz', n=8); [box('Zahn', (.945, y, .835), (.02, .032, .05), 'weiss', .004) for y in (-.018, .018)]; ball('Nuss', (.955, 0, .70), (.12, .12, .14), 'nuss', n=12); ball('NussHut', (.955, 0, .775), (.13, .13, .075), 'braun', n=12)
    box('Brille', (.70, 0, 1.225), (.10, .34, .085), 'orange', .02, rot=(0, .45, 0)); box('BrilleGlas', (.745, 0, 1.205), (.03, .28, .055), 'visier', .012, rot=(0, .45, 0)); torus('Band', (.60, 0, 1.12), .235, .016, 'schwarz', n=16, m=5, arc=(100, 260))

def snail():
    b = [ball('k', (.0, 0, .20), (1.35, .36, .20), 'schnecke', n=16), ball('k', (.95, 0, .42), (.42, .28, .30), 'schnecke', n=16), ball('k', (1.20, 0, .66), (.27, .23, .25), 'schnecke', n=16), ball('k', (-1.2, 0, .14), (.5, .2, .11), 'schnecke')]
    for o in b: o.data.materials.clear()
    paint(organic('Koerper', b, 1800, .05, 8, 'Teile'), 'schnecke'); C = Vector((-.22, 0, .92))
    for s in (1, -1):                                          # Haus: Spirale aus dicker werdendem Rohr
        bm = bmesh.new(); R = []; n = 54; m = 10
        for i in range(n):
            t = i / (n - 1); a = 3.36 + t * 4.6 * math.pi; q = .06 + .56 * t ** 1.15; r = .05 + .235 * t; y = s * (.34 - .26 * t); R.append([bm.verts.new((C.x + (q + r * math.cos(u) * .95) * math.cos(a), y + r * math.sin(u) * 1.12, C.z + (q + r * math.cos(u) * .95) * math.sin(a))) for u in [2 * math.pi * k / m for k in range(m)]])
        for A, B in zip(R, R[1:]):
            for j in range(m): bm.faces.new((A[j], A[(j + 1) % m], B[(j + 1) % m], B[j]))
        bm.faces.new(R[-1]); bmesh.ops.recalc_face_normals(bm, faces=bm.faces); obj('Haus', bm, ['Lack'], 180)
        pts = []; 
        for i in range(0, 64): t = i / 63; a = 3.36 + t * 4.6 * math.pi; q = .06 + .56 * t ** 1.15; r = .05 + .235 * t; pts.append((C.x + q * math.cos(a), s * (.34 - .26 * t) + s * r * 1.12, C.z + q * math.sin(a)))
        bm = bmesh.new(); V = []
        for i, p in enumerate(pts): d = Vector((p[0] - C.x, 0, p[2] - C.z)).normalized(); w = .012 + .035 * i / 63; V.append((bm.verts.new(Vector(p) + d * w + Vector((0, s * .004, 0))), bm.verts.new(Vector(p) - d * w + Vector((0, s * .004, 0)))))
        for A, B in zip(V, V[1:]): bm.faces.new((A[0], A[1], B[1], B[0]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces); o = paint(obj('Band', bm, ['Teile'], 180), 'creme')
        if sum(p.normal.y for p in o.data.polygons) * s < 0: o.data.flip_normals()
        capsule('Fuehler', (1.25, s * .10, .82), (1.42, s * .17, 1.22), .045, .032, 'schnecke'); ball('Augapfel', (1.44, s * .175, 1.27), .085, 'weiss', n=12); ball('Pupille', (1.505, s * .185, 1.28), .042, 'auge', n=8); capsule('FuehlerU', (1.40, s * .09, .60), (1.56, s * .13, .55), .03, .02, 'schnecke')
        poly('Flamme', [(s * .30, .30), (s * .37, .30), (s * .37, .46), (s * .30, .46)], -.95, -.30, 'orange', .02); cyl('Duese', (-.95, s * .335, .38), (-1.18, s * .335, .40), .06, .085, 'chrom', 14); cyl('DueseI', (-1.1, s * .335, .395), (-1.185, s * .335, .40), .05, .066, 'schwarz', 12)
    capsule('Mund', (1.44, -.07, .58), (1.44, .07, .58), .014, .014, 'braun', n=6)

ALL = dict(auto=auto, sport=sport, moto=moto, scooter=scooter, bike=bike, horse=horse, squirrel=squirrel, snail=snail)
if __name__ == '__main__':
    a = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else sys.argv[1:]
    for k in (a or ALL): reset(); ALL[k](); export(k); fern(k)
    sys.path.insert(0, os.path.join(HERE, '../werkzeug')); from glb_klein import klein
    for k in (a or ALL): klein(OUT + k + '.glb'); klein(OUT + 'fern/' + k + '.glb')
    import json; F = OUT + 'fern/index.json'; d = json.load(open(F)) if os.path.exists(F) else {}                 # Größe der zugehörigen Datei: das Spiel nutzt "fern" nur, wenn sie passt
    for k in (a or ALL): d[k] = os.path.getsize(OUT + k + '.glb')
    json.dump(d, open(F, 'w'))
