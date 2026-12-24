# Beispielauto für das Ustinov-Rennen: baut ein einfaches Auto und speichert es als .glb.
# In Blender: Arbeitsbereich „Scripting“ -> Neu -> diesen Text einfügen -> Abspielen (▶). Danach kannst du das Auto umbauen.
# Ohne Fenster:  blender -b -P beispielauto.py -- ausgabe.glb
# Regeln: 1 Einheit = 1 m, Vorderseite nach +X (oder −Y), Material „Lack“ bekommt im Spiel die Spielerfarbe,
#         jedes Rad ist ein eigenes Objekt „Rad…“ und dreht sich im Spiel.
import bpy, sys, math

bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()

def material(name, farbe, rau=0.4, leuchten=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*farbe, 1); b.inputs['Roughness'].default_value = rau
    if leuchten: b.inputs['Emission Color'].default_value = (*farbe, 1); b.inputs['Emission Strength'].default_value = leuchten
    return m

LACK = material('Lack', (0.8, 0.05, 0.05), 0.25)
GLAS = material('Glas', (0.02, 0.04, 0.08), 0.1)
GUMMI = material('Gummi', (0.02, 0.02, 0.02), 0.9)
FELGE = material('Felge', (0.6, 0.63, 0.67), 0.3)
LICHT = material('Licht', (1.0, 0.9, 0.55), 0.3, 0.6)
RUECK = material('Ruecklicht', (0.8, 0.02, 0.02), 0.3, 0.5)

def fertig(o, name, mat, fase=0.0):
    o.name = name; o.data.materials.clear(); o.data.materials.append(mat)
    if fase:
        b = o.modifiers.new('Fase', 'BEVEL'); b.width = fase; b.segments = 2
    return o

def quader(name, pos, masse, mat, fase=0.0, oben=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=pos); o = bpy.context.object
    for v in o.data.vertices:
        v.co.x *= masse[0]; v.co.y *= masse[1]; v.co.z *= masse[2]
        if oben and v.co.z > 0:                      # oben schmaler: (Faktor Länge, Faktor Breite, Versatz nach hinten)
            v.co.x = v.co.x * oben[0] - oben[2]; v.co.y *= oben[1]
    return fertig(o, name, mat, fase)

quader('Karosserie', (0, 0, 0.62), (4.2, 1.8, 0.55), LACK, 0.14)
quader('Kabine', (-0.25, 0, 1.13), (2.3, 1.55, 0.55), GLAS, 0.06, (0.62, 0.86, 0.1))
quader('Dach', (-0.35, 0, 1.41), (1.45, 1.36, 0.08), LACK, 0.03)
quader('Spoiler', (-1.95, 0, 1.12), (0.35, 1.7, 0.06), LACK, 0.02)
for y in (0.6, -0.6):
    quader('Spoilerfuss', (-1.95, y, 0.98), (0.12, 0.06, 0.26), GUMMI)
    quader('Scheinwerfer', (2.06, y, 0.68), (0.1, 0.36, 0.16), LICHT, 0.02)
    quader('Ruecklicht', (-2.06, y, 0.7), (0.1, 0.36, 0.14), RUECK, 0.02)
for x, y, n in ((1.3, 0.86, 'VL'), (1.3, -0.86, 'VR'), (-1.3, 0.86, 'HL'), (-1.3, -0.86, 'HR')):
    bpy.ops.mesh.primitive_cylinder_add(vertices=20, radius=0.4, depth=0.3, location=(x, y, 0.4), rotation=(math.pi / 2, 0, 0))
    rad = fertig(bpy.context.object, 'Rad_' + n, GUMMI, 0.03)
    for k in range(3):                               # Speichen, damit man die Drehung sieht
        s = quader('Speiche', (x, y + math.copysign(0.15, y), 0.4), (0.56, 0.04, 0.1), FELGE)
        s.rotation_euler = (0, k * math.pi / 3, 0); bpy.context.view_layer.update()
        s.parent = rad; s.matrix_parent_inverse = rad.matrix_world.inverted()

if '--' in sys.argv: ziel = sys.argv[sys.argv.index('--') + 1]
else: ziel = bpy.path.abspath('//auto.glb') if bpy.data.filepath else bpy.app.tempdir + 'auto.glb'
bpy.ops.export_scene.gltf(filepath=ziel, export_format='GLB', export_apply=True, export_yup=True)
print('Gespeichert:', ziel)
