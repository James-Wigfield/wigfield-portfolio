# Headless inspection of a copied house blend: collections, objects, materials, bounds.
# blender -b <copy.blend> --python inspect.py -- <out.json>
import bpy, sys, json
from mathutils import Vector
out = sys.argv[sys.argv.index('--') + 1]
def bounds(o):
    pts = [o.matrix_world @ Vector(c) for c in o.bound_box]
    return [[round(min(p[i] for p in pts), 2) for i in range(3)], [round(max(p[i] for p in pts), 2) for i in range(3)]]
rep = {'scene': bpy.context.scene.name, 'engine': bpy.context.scene.render.engine,
       'collections': {c.name: [o.name for o in c.objects][:400] for c in bpy.data.collections},
       'objects': [], 'materials': [], 'world': bpy.context.scene.world.name if bpy.context.scene.world else None,
       'cameras': [o.name for o in bpy.data.objects if o.type == 'CAMERA'],
       'lights': [(o.name, o.data.type, o.data.energy) for o in bpy.data.objects if o.type == 'LIGHT']}
for o in bpy.data.objects:
    if o.type == 'MESH':
        rep['objects'].append({'n': o.name, 'mats': [s.material.name if s.material else None for s in o.material_slots], 'b': bounds(o), 'v': len(o.data.vertices), 'parent': o.parent.name if o.parent else None, 'hide': o.hide_render})
for m in bpy.data.materials:
    nodes = [n.bl_idname for n in m.node_tree.nodes] if m.use_nodes and m.node_tree else []
    rep['materials'].append({'n': m.name, 'nodes': nodes[:12]})
json.dump(rep, open(out, 'w'), indent=1)
print('objects', len(rep['objects']), 'materials', len(rep['materials']))
