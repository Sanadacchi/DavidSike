"""Studio preview renders of the R50 build.  blender -b canon_r50.blend -P render_views.py -- <outdir> [engine]"""
import bpy, sys, math
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = argv[0] if argv else "//renders"
ENGINE = argv[1] if len(argv) > 1 else "EEVEE"

scene = bpy.context.scene
if ENGINE == "CYCLES":
    scene.render.engine = 'CYCLES'
    scene.cycles.samples = 96
    scene.cycles.use_denoising = True
    try:
        prefs = bpy.context.preferences.addons['cycles'].preferences
        prefs.compute_device_type = 'OPTIX'
        prefs.get_devices()
        for d in prefs.devices:
            d.use = True
        scene.cycles.device = 'GPU'
    except Exception as e:
        print("GPU setup failed", e)
else:
    for eng in ('BLENDER_EEVEE', 'BLENDER_EEVEE_NEXT'):
        try:
            scene.render.engine = eng
            break
        except Exception:
            pass
scene.render.resolution_x = 1600
scene.render.resolution_y = 1100
scene.render.film_transparent = False
try:
    scene.view_settings.view_transform = 'AgX'
    scene.view_settings.look = 'AgX - Medium High Contrast'
except Exception:
    pass

world = bpy.data.worlds.new("Studio")
scene.world = world
try:
    world.use_nodes = True
except Exception:
    pass
bg = world.node_tree.nodes.get("Background")
bg.inputs[0].default_value = (0.92, 0.92, 0.92, 1)
bg.inputs[1].default_value = 0.6

# floor
bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 0, -0.005))
floor = bpy.context.active_object
fm = bpy.data.materials.new("Floor")
try:
    fm.use_nodes = True
except Exception:
    pass
fm.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (0.95, 0.95, 0.95, 1)
fm.node_tree.nodes["Principled BSDF"].inputs["Roughness"].default_value = 0.6
floor.data.materials.append(fm)


def area(name, loc, size, energy, target=(0, 0, 0.4)):
    l = bpy.data.lights.new(name, 'AREA')
    l.size = size
    l.energy = energy
    o = bpy.data.objects.new(name, l)
    scene.collection.objects.link(o)
    o.location = loc
    d = Vector(target) - Vector(loc)
    o.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    return o


area("Key", (-2.2, -2.4, 2.6), 2.5, 400)
area("Fill", (2.8, -1.0, 1.2), 3.0, 120)
area("Rim", (0.5, 3.0, 2.4), 2.0, 300)
area("Top", (0, 0, 3.5), 3.0, 150)

cam_data = bpy.data.cameras.new("Cam")
cam_data.lens = 70
cam = bpy.data.objects.new("Cam", cam_data)
scene.collection.objects.link(cam)
scene.camera = cam

views = {
    "front34": (-1.6, -2.6, 1.25),
    "back34": (1.7, 2.5, 1.35),
    "front": (0.06, -3.4, 0.38),
    "back": (0.06, 3.4, 0.4),
    "top": (0.05, 0.25, 3.6),
    "side_grip": (-3.4, -0.4, 0.5),
    "hero": (-2.1, -2.0, 0.55),
}
target = Vector((0.0, -0.15, 0.40))
for name, pos in views.items():
    cam.location = pos
    d = target - Vector(pos)
    cam.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()
    scene.render.filepath = f"{OUT}/{name}.png"
    bpy.ops.render.render(write_still=True)
    print("rendered", name)
