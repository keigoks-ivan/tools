# blender -b -P view.py -- model.glb 輸出前綴 中心z 中心y 視野寬
import bpy, sys, os
sys.path.insert(0, os.path.dirname(__file__)); from render import shoot
def B(x, y, z): return (x, -z, y)
glb, out, zc, yc, scale = sys.argv[-5], sys.argv[-4], float(sys.argv[-3]), float(sys.argv[-2]), float(sys.argv[-1])
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=glb)
cols = {'rec': (.09, .095, .1), 'steel': (.05, .052, .055), 'bright': (.5, .5, .48), 'fde': (.3, .22, .12), 'poly': (.04, .04, .04), 'rubber': (.02, .02, .02), 'mark': (.8, .8, .75), 'glass': (.05, .1, .2), 'glow': (.1, .7, 1), 'red': (.5, .03, .03), 'grip': (.2, .15, .08)}
for o in bpy.context.scene.objects:
    if o.type == 'MESH':
        n = o.name.split('__')[-1].split('.')[0]
        m = bpy.data.materials.new(n); m.diffuse_color = (*cols.get(n, (.3, .3, .3)), 1)
        o.data.materials.clear(); o.data.materials.append(m)
shoot(out + '_side.png', B(0, yc, zc), B(1, 0, 0), scale)
shoot(out + '_iso.png', B(0, yc, zc), B(.8, .45, -.55), scale * .8)
