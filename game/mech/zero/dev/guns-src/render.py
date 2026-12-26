# 模型檢查用：Workbench（含凹凸陰影）正交出圖
import bpy, mathutils
def shoot(path, target, direction, scale, w=1600, h=900):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new('c'); cam.type = 'ORTHO'; cam.ortho_scale = scale
    o = bpy.data.objects.new('c', cam); sc.collection.objects.link(o)
    d = mathutils.Vector(direction).normalized()
    o.location = mathutils.Vector(target) + d * 3
    o.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
    sc.camera = o; sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading; sh.light = 'STUDIO'; sh.color_type = 'MATERIAL'; sh.show_cavity = True; sh.cavity_type = 'BOTH'; sh.show_shadows = False
    sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
