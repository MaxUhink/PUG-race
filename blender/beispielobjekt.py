# Beispiel-Objekt für die Schulwelt: eine Tischtennisplatte aus Beton (2,74 x 1,53 m), gespeichert als .glb.
# In Blender: Arbeitsbereich „Scripting“ -> Neu -> diesen Text einfügen -> Abspielen (▶). Danach umbauen oder etwas Eigenes modellieren.
# Ohne Fenster:  blender -b -P beispielobjekt.py -- ausgabe.glb
# Regeln: 1 Einheit = 1 m (echte Größe!). Farben kommen aus den Materialien. Unter 8 000 Dreiecke, höchstens 8 Materialien.
import bpy, sys

bpy.ops.object.select_all(action='SELECT'); bpy.ops.object.delete()

def material(name, farbe, rau=0.8, metall=0.0):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    b.inputs['Base Color'].default_value = (*farbe, 1); b.inputs['Roughness'].default_value = rau; b.inputs['Metallic'].default_value = metall
    return m

BETON, GRUEN, WEISS, STAHL = material('Beton', (0.42, 0.41, 0.39)), material('Platte', (0.03, 0.17, 0.10), 0.55), material('Linien', (0.85, 0.85, 0.82), 0.6), material('Stahl', (0.45, 0.47, 0.50), 0.35, 0.6)

def quader(name, ort, masse, mat, rund=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=ort); o = bpy.context.object; o.name = name; o.scale = masse
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True); o.data.materials.append(mat)
    if rund:
        b = o.modifiers.new('Kanten', 'BEVEL'); b.width = rund; b.segments = 2; bpy.ops.object.modifier_apply(modifier=b.name)
    return o

quader('Platte', (0, 0, 0.72), (2.74, 1.525, 0.08), GRUEN, 0.015)
for s in (-1, 1):
    quader('Fuss', (s * 0.85, 0, 0.34), (0.22, 1.05, 0.68), BETON, 0.03)
    quader('Seitenlinie', (0, s * 0.75, 0.7625), (2.72, 0.02, 0.004), WEISS)
    quader('Grundlinie', (s * 1.35, 0, 0.7625), (0.02, 1.5, 0.004), WEISS)
quader('Mittellinie', (0, 0, 0.7625), (2.72, 0.01, 0.004), WEISS)
quader('Netz', (0, 0, 0.84), (0.015, 1.72, 0.15), STAHL, 0.004)
quader('Sockel', (0, 0, 0.03), (2.3, 1.3, 0.06), BETON, 0.02)

ziel = sys.argv[sys.argv.index('--') + 1] if '--' in sys.argv else bpy.path.abspath('//tischtennis.glb')
bpy.ops.export_scene.gltf(filepath=ziel, export_format='GLB', export_apply=True, export_yup=True)
print('Gespeichert:', ziel)
