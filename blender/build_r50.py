"""
Canon EOS R50 + RF-S 18-45mm kit lens, built procedurally in Blender.

Run headless:
  blender -b --factory-startup -P blender/build_r50.py -- <out.glb> <out.blend>

All geometry is authored in millimetres (Blender Z up):
  X  camera width   (grip on -X, i.e. on the right when seen from behind)
  Y  depth          (lens points to -Y, screen faces +Y)
  Z  height
The root empty scales everything by 0.01 for export.

Every moving part is its own object with its pivot placed where it really
pivots, so the web page can animate buttons, dials, flash and screen.
"""

import bpy
import bmesh
import math
import sys
from mathutils import Vector, Matrix

# --------------------------------------------------------------------------
# args
# --------------------------------------------------------------------------
argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT_GLB = argv[0] if len(argv) > 0 else "canon_r50.glb"
OUT_BLEND = argv[1] if len(argv) > 1 else ""

FONT_LOGO = "C:/Windows/Fonts/RockwellNova-ExtraBold.ttf"
FONT_UI = "C:/Windows/Fonts/arialbd.ttf"

# --------------------------------------------------------------------------
# scene reset
# --------------------------------------------------------------------------
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'

root = bpy.data.objects.new("CanonR50", None)
scene.collection.objects.link(root)
root.scale = (0.01, 0.01, 0.01)

# --------------------------------------------------------------------------
# materials
# --------------------------------------------------------------------------
MATS = {}


def principled(name, color, rough=0.5, metal=0.0, coat=0.0, coat_rough=0.1,
               transmission=0.0, ior=1.45, emission=None, emission_strength=0.0,
               alpha=1.0, thin_film=0.0, spec=0.5):
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    nt = m.node_tree
    p = nt.nodes.get("Principled BSDF")
    if p is None:
        p = nt.nodes.new("ShaderNodeBsdfPrincipled")
        out = nt.nodes.get("Material Output") or nt.nodes.new("ShaderNodeOutputMaterial")
        nt.links.new(p.outputs[0], out.inputs[0])

    def setin(key, val):
        if key in p.inputs:
            p.inputs[key].default_value = val

    setin("Base Color", (*color, 1.0))
    setin("Roughness", rough)
    setin("Metallic", metal)
    setin("Coat Weight", coat)
    setin("Coat Roughness", coat_rough)
    setin("Transmission Weight", transmission)
    setin("IOR", ior)
    setin("Specular IOR Level", spec)
    setin("Alpha", alpha)
    if thin_film > 0:
        setin("Thin Film Thickness", thin_film)
        setin("Thin Film IOR", 1.38)
    if emission is not None:
        setin("Emission Color", (*emission, 1.0))
        setin("Emission Strength", emission_strength)
    if alpha < 1.0:
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            pass
    MATS[name] = m
    return m


def srgb(h):
    h = h.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(((x + 0.055) / 1.055) ** 2.4 if x > 0.04045 else x / 12.92 for x in c)


principled("Body", srgb("#121214"), rough=0.42, spec=0.45)
principled("BodySatin", srgb("#17171a"), rough=0.33, spec=0.5)
principled("Leatherette", srgb("#0d0d0e"), rough=0.78, spec=0.3)
principled("Rubber", srgb("#0b0b0c"), rough=0.86, spec=0.25)
principled("ButtonBlack", srgb("#19191c"), rough=0.36, spec=0.5)
principled("Knurl", srgb("#1b1b1e"), rough=0.4, metal=0.0, spec=0.55)
principled("MetalMount", srgb("#c9ccd1"), rough=0.22, metal=1.0)
principled("MetalDark", srgb("#55585e"), rough=0.3, metal=1.0)
principled("MetalContacts", srgb("#d8b46a"), rough=0.25, metal=1.0)
principled("Print", srgb("#e9e9e6"), rough=0.55)
principled("PrintGrey", srgb("#8d8f93"), rough=0.55)
principled("RedAccent", srgb("#d0121b"), rough=0.35)
principled("LensGlass", srgb("#04060a"), rough=0.02, coat=1.0, coat_rough=0.0,
           thin_film=420.0, spec=0.9)
principled("EVFGlass", srgb("#020203"), rough=0.04, coat=1.0, coat_rough=0.0)
principled("LCD", srgb("#000000"), rough=0.08, emission=srgb("#1b2230"), emission_strength=1.0)
principled("FlashWindow", srgb("#8f8f8c"), rough=0.28, transmission=0.3, ior=1.49)
principled("AFLamp", srgb("#e6c7a0"), rough=0.2, transmission=0.4)
principled("Interior", srgb("#030303"), rough=0.9)

# --------------------------------------------------------------------------
# geometry helpers (all coordinates in mm, world space)
# --------------------------------------------------------------------------
OBJECTS = []


def make_obj(name, bm, mat, pivot=(0, 0, 0), parent=None, smooth_angle=35.0):
    me = bpy.data.meshes.new(name)
    bm.normal_update()
    bm.to_mesh(me)
    bm.free()
    me.transform(Matrix.Translation(-Vector(pivot)))
    ob = bpy.data.objects.new(name, me)
    scene.collection.objects.link(ob)
    ob.location = pivot
    if isinstance(mat, str):
        mat = MATS[mat]
    me.materials.append(mat)
    ob.parent = parent if parent is not None else root
    if parent is not None:
        # keep the world position: express location relative to parent pivot
        ob.location = Vector(pivot) - Vector(parent["pivot_mm"])
    ob["pivot_mm"] = list(pivot)
    ob["smooth_angle"] = smooth_angle
    OBJECTS.append(ob)
    return ob


def add_bevel(ob, width, segments=3, angle=40.0):
    mod = ob.modifiers.new("Bevel", 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(angle)
    mod.profile = 0.6
    try:
        mod.miter_outer = 'MITER_ARC'
    except Exception:
        pass
    return mod


def bm_box(x0, x1, y0, y1, z0, z1):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    sx, sy, sz = x1 - x0, y1 - y0, z1 - z0
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
    bmesh.ops.translate(bm, vec=((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2), verts=bm.verts)
    return bm


def round_poly(pts, radii, seg=8):
    """2D polygon (x, z) with a per-corner fillet radius -> dense polygon."""
    out = []
    n = len(pts)
    for i in range(n):
        p0 = Vector(pts[i - 1])
        p1 = Vector(pts[i])
        p2 = Vector(pts[(i + 1) % n])
        r = radii[i] if isinstance(radii, (list, tuple)) else radii
        if r <= 0:
            out.append(tuple(p1))
            continue
        d0 = (p0 - p1).normalized()
        d2 = (p2 - p1).normalized()
        ang = d0.angle(d2)
        t = r / math.tan(ang / 2)
        t = min(t, (p0 - p1).length * 0.49, (p2 - p1).length * 0.49)
        a = p1 + d0 * t
        b = p1 + d2 * t
        # quadratic bezier-ish arc through the corner (good enough, smooth)
        for k in range(seg + 1):
            u = k / seg
            q = (1 - u) ** 2 * a + 2 * (1 - u) * u * p1 + u ** 2 * b
            out.append((q.x, q.y))
    return out


def bm_prism(profile_xz, y0, y1):
    """Extrude a closed (x, z) outline along Y from y0 to y1."""
    bm = bmesh.new()
    front = [bm.verts.new((x, y0, z)) for x, z in profile_xz]
    back = [bm.verts.new((x, y1, z)) for x, z in profile_xz]
    n = len(profile_xz)
    bm.faces.new(front)
    bm.faces.new(list(reversed(back)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((front[i], front[j], back[j], back[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_prism_x(profile_yz, x0, x1):
    bm = bmesh.new()
    a = [bm.verts.new((x0, y, z)) for y, z in profile_yz]
    b = [bm.verts.new((x1, y, z)) for y, z in profile_yz]
    n = len(profile_yz)
    bm.faces.new(a)
    bm.faces.new(list(reversed(b)))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((a[i], a[j], b[j], b[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def bm_lathe(profile, segs=96, rib=None, rib_rows=()):
    """
    Surface of revolution around local +Z.  profile = [(r, h), ...] from bottom
    to top.  r == 0 collapses to a single pole vertex.  rib(theta)->dr adds
    radial relief on the profile rows listed in rib_rows (knurling, ribs).
    """
    bm = bmesh.new()
    rings = []
    for idx, (r, h) in enumerate(profile):
        if r <= 1e-6:
            rings.append(bm.verts.new((0, 0, h)))
            continue
        ring = []
        for s in range(segs):
            th = 2 * math.pi * s / segs
            rr = r + (rib(s) if (rib and idx in rib_rows) else 0.0)
            ring.append(bm.verts.new((rr * math.cos(th), rr * math.sin(th), h)))
        rings.append(ring)
    for a, b in zip(rings[:-1], rings[1:]):
        if isinstance(a, list) and isinstance(b, list):
            for s in range(segs):
                t = (s + 1) % segs
                bm.faces.new((a[s], a[t], b[t], b[s]))
        elif isinstance(a, list):
            for s in range(segs):
                t = (s + 1) % segs
                bm.faces.new((a[s], a[t], b))
        elif isinstance(b, list):
            for s in range(segs):
                t = (s + 1) % segs
                bm.faces.new((a, b[t], b[s]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def orient(bm, axis, center):
    """Rotate a lathe (built around +Z at origin) onto an axis and move it."""
    if axis == '-Y':
        m = Matrix.Rotation(math.radians(90), 4, 'X')   # +Z -> -Y
    elif axis == '+Y':
        m = Matrix.Rotation(math.radians(-90), 4, 'X')  # +Z -> +Y
    elif axis == '+X':
        m = Matrix.Rotation(math.radians(90), 4, 'Y')
    elif axis == '-X':
        m = Matrix.Rotation(math.radians(-90), 4, 'Y')
    else:
        m = Matrix.Identity(4)
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    return bm


def button(name, center, r, h, face='+Z', mat="ButtonBlack", segs=48, dome=0.25, parent=None,
           collar=None):
    """Round push button.  face = direction the button points out of the body."""
    prof = [(0, 0), (r, 0), (r, h - 0.35), (r - 0.35, h), (r * 0.55, h + dome * 0.6), (0, h + dome)]
    bm = bm_lathe(prof, segs=segs)
    axis = {'+Z': None, '-Y': '-Y', '+Y': '+Y', '+X': '+X', '-X': '-X'}[face]
    orient(bm, axis, (0, 0, 0))
    bmesh.ops.translate(bm, vec=center, verts=bm.verts)
    ob = make_obj(name, bm, mat, pivot=center, parent=parent)
    if collar:
        cr, ch, cmat = collar
        cprof = [(r + 0.15, 0), (cr, 0), (cr, ch - 0.3), (cr - 0.3, ch), (r + 0.15, ch)]
        cbm = bm_lathe(cprof, segs=segs)
        orient(cbm, axis, (0, 0, 0))
        bmesh.ops.translate(cbm, vec=center, verts=cbm.verts)
        make_obj(name + "Collar", cbm, cmat, pivot=center, parent=parent)
    return ob


def text_mesh(name, body, size, font_path, matrix, mat="Print", align='CENTER', extrude=0.0,
              parent=None, spacing=1.0):
    cu = bpy.data.curves.new(name + "_curve", 'FONT')
    cu.body = body
    cu.size = size
    cu.align_x = align
    cu.align_y = 'CENTER'
    cu.space_character = spacing
    cu.extrude = extrude
    try:
        cu.font = bpy.data.fonts.load(font_path, check_existing=True)
    except Exception:
        pass
    tob = bpy.data.objects.new(name + "_tmp", cu)
    scene.collection.objects.link(tob)
    dg = bpy.context.evaluated_depsgraph_get()
    me = bpy.data.meshes.new_from_object(tob.evaluated_get(dg))
    bpy.data.objects.remove(tob)
    me.transform(matrix)
    bm = bmesh.new()
    bm.from_mesh(me)
    bpy.data.meshes.remove(me)
    pivot = matrix.to_translation()
    return make_obj(name, bm, mat, pivot=tuple(pivot), parent=parent, smooth_angle=10)


def M_front(x, y, z):  # text on a -Y facing surface, readable from the front
    return Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(90), 4, 'X')


def M_back(x, y, z):   # text on a +Y facing surface, readable from behind
    return (Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(180), 4, 'Z')
            @ Matrix.Rotation(math.radians(90), 4, 'X'))


def M_top(x, y, z, rot=0.0):  # text on top, readable from behind
    return (Matrix.Translation((x, y, z)) @ Matrix.Rotation(math.radians(180 + rot), 4, 'Z'))


# --------------------------------------------------------------------------
# key dimensions (mm)   R50: 116.3 x 85.5 x 68.8
# --------------------------------------------------------------------------
W = 116.3
XL, XR = -W / 2, W / 2          # -X = grip side
YF, YB = -16.0, 16.5            # body front / back faces
ZT = 70.0                       # top plate height
HUMP_LO = 78.5                  # top of fixed hump / bottom of pop-up flash
HUMP_HI = 85.5
MOUNT = Vector((6.0, YF, 35.0))  # optical axis

# ---- main body shell ------------------------------------------------------
body_outline = round_poly(
    [(XL, 0), (XR, 0), (XR, ZT), (37.5, ZT), (33.5, HUMP_LO), (-21.5, HUMP_LO), (-25.5, ZT), (XL, ZT)],
    [5.5, 5.5, 4.5, 2.0, 3.5, 3.5, 2.0, 4.5], seg=8)
body = make_obj("Body", bm_prism(body_outline, YF, YB), "Body")
add_bevel(body, 2.2, 4)

# rear upper hump (behind the pop-up flash) - carries hot shoe and EVF
hump_top = round_poly([(-21.5, HUMP_LO - 0.01), (33.5, HUMP_LO - 0.01), (30.5, HUMP_HI), (-18.5, HUMP_HI)],
                      [0, 0, 3.0, 3.0], seg=6)
hump_rear = make_obj("HumpRear", bm_prism(hump_top, -0.6, YB), "Body")
add_bevel(hump_rear, 1.6, 3)

# ---- pop-up flash (hinged at the top-rear edge) -----------------------------
flash_pivot = (6.0, -0.6, HUMP_HI - 1.2)
flash_outline = round_poly([(-21.3, HUMP_LO + 0.15), (33.3, HUMP_LO + 0.15), (30.3, HUMP_HI), (-18.3, HUMP_HI)],
                           [0, 0, 3.0, 3.0], seg=6)
flash = make_obj("PopupFlash", bm_prism(flash_outline, YF - 0.4, -0.7), "Body", pivot=flash_pivot)
add_bevel(flash, 1.4, 3)
fw = bm_box(-5.0, 17.0, YF - 0.75, YF - 0.3, HUMP_LO + 2.0, HUMP_HI - 2.0)
flash_window = make_obj("FlashWindow", fw, "FlashWindow", pivot=flash_pivot, parent=flash)
add_bevel(flash_window, 0.4, 2)

# ---- grip ----------------------------------------------------------------
grip_prof = round_poly([(-44.0, 1.5), (-12.5, 1.5), (-12.5, 66.5), (-40.0, 66.5), (-44.0, 52.0)],
                       [0, 0, 0, 0, 0], seg=4)
# grip built as a rounded slab in Y-Z, extruded over X, then softened
grip_yz = round_poly([(YF + 1.0, 1.5), (-33.0, 2.0), (-37.5, 12.0), (-39.5, 33.0), (-38.5, 52.0),
                      (-35.0, 63.5), (-27.0, 68.6), (YF + 1.0, 69.4)],
                     [2.0, 8.0, 10.0, 18.0, 12.0, 8.0, 8.0, 2.0], seg=10)
grip = make_obj("Grip", bm_prism_x(grip_yz, XL + 0.3, -30.5), "Leatherette")
add_bevel(grip, 6.5, 7, angle=30)

# thumb rest on the back
thumb_yz = round_poly([(YB - 1.0, 44.0), (YB + 3.0, 48.0), (YB + 3.2, 65.0), (YB - 1.0, 68.6)], [0, 5, 3, 0], seg=8)
thumb = make_obj("ThumbRest", bm_prism_x(thumb_yz, XL + 0.8, -47.5), "Leatherette")
add_bevel(thumb, 1.6, 3)

# side terminal door (on +X side, rubber)
door = bm_box(XR - 0.2, XR + 0.7, -9.0, 10.0, 18.0, 58.0)
door_ob = make_obj("TerminalDoor", door, "Rubber")
add_bevel(door_ob, 0.6, 2)

# ---- top plate controls --------------------------------------------------
# shutter button on the grip top, with a slim collar
shutter_c = (-45.5, -24.5, 68.4)
button("ShutterButton", shutter_c, 4.6, 2.6, '+Z', mat="BodySatin", segs=64, dome=0.6,
       collar=(6.6, 1.4, "MetalDark"))

# main dial (horizontal knurled wheel right behind the shutter)
md_c = (-49.5, -7.5, ZT - 0.2)
md = bm_lathe([(0, 0), (7.4, 0), (7.6, 0.4), (7.6, 4.6), (7.2, 5.0), (6.0, 5.2), (0, 5.2)], segs=144,
              rib=lambda s: 0.32 if (s // 2) % 2 == 0 else 0.0, rib_rows=(2, 3))
bmesh.ops.translate(md, vec=md_c, verts=md.verts)
make_obj("MainDial", md, "Knurl", pivot=md_c, smooth_angle=50)

# mode dial (rear right), knurled edge + flat top for the printed modes
mode_c = (-37.5, 6.5, ZT - 0.2)
mdb = bm_lathe([(0, 0), (10.6, 0), (10.8, 0.5), (10.8, 6.3), (10.3, 6.9), (0, 6.9)], segs=180,
               rib=lambda s: 0.38 if (s // 2) % 2 == 0 else 0.0, rib_rows=(2, 3))
bmesh.ops.translate(mdb, vec=mode_c, verts=mdb.verts)
mode = make_obj("ModeDial", mdb, "Knurl", pivot=mode_c, smooth_angle=50)
# printed mode marks around the top (child of the dial so they spin with it)
modes = ["A+", "P", "Tv", "Av", "M", "SCN", "\u2605", "\u2606", "\u25cf"]
labels = ["A+", "P", "Tv", "Av", "M", "SCN", "FV", "CA", "SP"]
for i, lab in enumerate(labels):
    ang = math.radians(-60 + i * (360 / len(labels)))
    rr = 7.2
    x = mode_c[0] + rr * math.sin(ang)
    y = mode_c[1] - rr * math.cos(ang)
    m = (Matrix.Translation((x, y, mode_c[2] + 6.95))
         @ Matrix.Rotation(-ang + math.pi, 4, 'Z'))
    text_mesh("ModeLabel_" + lab, lab, 1.9, FONT_UI, m, mat="Print", parent=mode)
# index mark on the body next to the dial
idx = bm_box(-37.8, -37.2, 17.0, 18.4, ZT - 0.6, ZT + 0.05)
make_obj("ModeIndex", idx, "Print")

# movie record button (red dot) + ISO button
button("MovieButton", (-52.5, 12.5, ZT - 0.2), 3.1, 1.3, '+Z', mat="ButtonBlack", dome=0.15)
red = bm_lathe([(0, 0), (1.15, 0), (1.15, 0.05), (0, 0.05)], segs=32)
bmesh.ops.translate(red, vec=(-52.5, 12.5, ZT - 0.2 + 1.46), verts=red.verts)
make_obj("MovieDot", red, "RedAccent", parent=bpy.data.objects["MovieButton"],
         pivot=(-52.5, 12.5, ZT - 0.2 + 1.46))
button("ISOButton", (-53.0, 2.5, ZT - 0.2), 3.0, 1.2, '+Z', mat="ButtonBlack", dome=0.15)
text_mesh("ISOLabel", "ISO", 1.7, FONT_UI, M_top(-53.0, 8.0 - 12.0, ZT + 0.06), mat="Print")

# power lever (rotates around its own axis)
pw_c = (-28.5, -6.0, ZT)
pw_prof = [(0, 0), (3.4, 0), (3.4, 2.2), (0, 2.2)]
pwb = bm_lathe(pw_prof, segs=40)
tab = bm_box(-1.2, 1.2, -7.6, -2.6, 0.2, 2.0)
bmesh.ops.translate(pwb, vec=pw_c, verts=pwb.verts)
bmesh.ops.translate(tab, vec=pw_c, verts=tab.verts)
pw = make_obj("PowerLever", pwb, "Knurl", pivot=pw_c)
pt = make_obj("PowerLeverTab", tab, "Knurl", pivot=pw_c, parent=pw)
add_bevel(pt, 0.5, 2)
text_mesh("OnLabel", "ON", 1.6, FONT_UI, M_top(-34.0, -10.5, ZT + 0.06), mat="Print")
text_mesh("OffLabel", "OFF", 1.6, FONT_UI, M_top(-24.0, -10.5, ZT + 0.06), mat="Print")

# hot shoe (on the rear part of the hump)
hs_y0, hs_y1 = 0.2, YB - 0.2
shoe_base = bm_box(-3.5, 15.5, hs_y0, hs_y1, HUMP_HI - 0.2, HUMP_HI + 0.4)
make_obj("HotShoeBase", shoe_base, "Rubber")
for sx in (-1, 1):
    rail = bm_box(6.0 + sx * 9.0 - 1.4, 6.0 + sx * 9.0 + 1.4, hs_y0 + 0.5, hs_y1, HUMP_HI + 0.4, HUMP_HI + 2.0)
    r = make_obj("HotShoeRail" + ("L" if sx < 0 else "R"), rail, "MetalMount")
    add_bevel(r, 0.3, 2)
    lip = bm_box(6.0 + sx * 9.0 - (1.4 if sx > 0 else -1.4) - (2.6 if sx > 0 else 0), 6.0 + sx * 9.0 + (0 if sx > 0 else 2.6) - (0 if sx > 0 else 0),
                 hs_y0 + 0.5, hs_y1, HUMP_HI + 1.6, HUMP_HI + 2.0)
plate = bm_box(-1.0, 13.0, hs_y0 + 1.0, hs_y1 - 1.0, HUMP_HI + 0.4, HUMP_HI + 0.6)
make_obj("HotShoePlate", plate, "MetalDark")
for k in range(5):
    c = bm_lathe([(0, 0), (0.55, 0), (0.55, 0.35), (0, 0.35)], segs=16)
    bmesh.ops.translate(c, vec=(2.0 + k * 2.5, 8.5, HUMP_HI + 0.6), verts=c.verts)
    make_obj("ShoeContact%d" % k, c, "MetalContacts", pivot=(2.0 + k * 2.5, 8.5, HUMP_HI + 0.6))

# stereo microphone holes on top of the hump
for side, x0 in (("L", -15.0), ("R", 24.0)):
    for k in range(3):
        for j in range(2):
            hole = bm_lathe([(0, 0), (0.35, 0), (0.35, 0.08), (0, 0.08)], segs=12)
            bmesh.ops.translate(hole, vec=(x0 + k * 1.2, 4.0 + j * 1.2, HUMP_HI + 0.01), verts=hole.verts)
            make_obj("Mic%s_%d_%d" % (side, k, j), hole, "Interior", pivot=(x0 + k * 1.2, 4.0 + j * 1.2, HUMP_HI))

# ---- front -----------------------------------------------------------------
# RF mount: polished bayonet ring + dark throat
mount = bm_lathe([(26.0, 0), (31.2, 0), (31.2, 1.2), (30.6, 1.6), (26.0, 1.6)], segs=160)
orient(mount, '-Y', MOUNT + Vector((0, 0.0, 0)))
make_obj("MountRing", mount, "MetalMount", pivot=tuple(MOUNT), smooth_angle=30)
throat = bm_lathe([(26.0, -14.0), (26.0, 0.0)], segs=96)
orient(throat, '-Y', MOUNT)
make_obj("MountThroat", throat, "Interior", pivot=tuple(MOUNT))
# red mount index dot
dot = bm_lathe([(0, 0), (0.9, 0), (0.9, 0.2), (0, 0.2)], segs=24)
orient(dot, '-Y', MOUNT + Vector((0, -0.01, 33.2)))
make_obj("MountIndex", dot, "RedAccent", pivot=tuple(MOUNT + Vector((0, 0, 33.2))))

# lens release button (opposite the grip)
button("LensReleaseButton", (44.5, YF, 23.0), 4.0, 1.6, '-Y', mat="BodySatin", dome=0.3)

# AF assist / self timer lamp
lamp = bm_lathe([(0, 0), (1.6, 0), (1.6, 0.4), (0, 0.5)], segs=32)
orient(lamp, '-Y', (-27.0, YF, 62.5))
make_obj("AFLamp", lamp, "AFLamp", pivot=(-27.0, YF, 62.5))

# Canon wordmark on the hump front
text_mesh("CanonLogo", "Canon", 7.6, FONT_LOGO, M_front(6.0, YF - 0.05, 73.6), mat="Print", spacing=0.95)

# strap lugs
for sx in (-1, 1):
    lug = bm_lathe([(2.0, -1.2), (3.2, -1.2), (3.2, 1.2), (2.0, 1.2)], segs=40)
    orient(lug, '+X' if sx > 0 else '-X', (sx * (W / 2 + 0.6), 1.0, 62.0))
    make_obj("StrapLug" + ("L" if sx < 0 else "R"), lug, "MetalDark", pivot=(sx * (W / 2 + 0.6), 1.0, 62.0))

# bottom: tripod socket and battery door seam
tri = bm_lathe([(2.8, 0), (4.6, 0), (4.6, 0.25), (2.8, 0.25)], segs=48)
orient(tri, None, (6.0, 2.0, -0.2))
make_obj("TripodSocket", tri, "MetalDark", pivot=(6.0, 2.0, -0.2))
seam = bm_box(-50.0, -16.0, -12.0, 13.0, -0.12, -0.02)
make_obj("BatteryDoor", seam, "BodySatin")

# ---- back ----------------------------------------------------------------
# EVF eyecup + eyepiece
cup_yz = round_poly([(YB - 1.0, 61.5), (YB + 12.5, 62.5), (YB + 12.5, 84.0), (YB - 1.0, 84.8)], [0, 3.5, 3.5, 0], seg=6)
cup = make_obj("Eyecup", bm_prism_x(cup_yz, -13.5, 25.5), "Rubber")
add_bevel(cup, 3.2, 4, angle=30)
eyep = bm_box(-7.0, 19.0, YB + 12.4, YB + 12.75, 66.0, 80.5)
ep = make_obj("EVFEyepiece", eyep, "EVFGlass")
add_bevel(ep, 1.5, 3)

# vari-angle screen: hinged on its +X edge (left side when seen from behind)
hinge = (XR - 2.0, YB + 3.2, 32.0)
scr = bm_box(-25.0, XR - 2.6, YB + 0.2, YB + 6.4, 4.2, 59.8)
screen = make_obj("ScreenAssembly", scr, "Body", pivot=hinge)
add_bevel(screen, 1.4, 3)
hingebar = bm_lathe([(2.4, -26.0), (2.4, 26.0)], segs=32)
orient(hingebar, None, (0, 0, 0))
bmesh.ops.translate(hingebar, vec=hinge, verts=hingebar.verts)
make_obj("ScreenHinge", hingebar, "BodySatin", pivot=hinge, parent=screen)

# the display itself: a single UV-mapped quad (3:2) the web page paints on
lcd_w, lcd_h = 72.0, 48.0
lcd_cx = (-25.0 + XR - 2.6) / 2
lcd_cz = 32.0
bm = bmesh.new()
uv = bm.loops.layers.uv.new("UVMap")
# seen from behind, +X is on the viewer's left, so u runs toward -X
v = [bm.verts.new((lcd_cx + lcd_w / 2, YB + 6.45, lcd_cz - lcd_h / 2)),
     bm.verts.new((lcd_cx - lcd_w / 2, YB + 6.45, lcd_cz - lcd_h / 2)),
     bm.verts.new((lcd_cx - lcd_w / 2, YB + 6.45, lcd_cz + lcd_h / 2)),
     bm.verts.new((lcd_cx + lcd_w / 2, YB + 6.45, lcd_cz + lcd_h / 2))]
f = bm.faces.new(v)
for loop, (uu, vv) in zip(f.loops, [(0, 0), (1, 0), (1, 1), (0, 1)]):
    loop[uv].uv = (uu, vv)
bm.normal_update()
if f.normal.y < 0:
    f.normal_flip()
make_obj("LCDScreen", bm, "LCD", pivot=hinge, parent=screen)
# glossy black bezel glass around the display
bez = bm_box(lcd_cx - lcd_w / 2 - 2.2, lcd_cx + lcd_w / 2 + 2.2, YB + 6.3, YB + 6.42,
             lcd_cz - lcd_h / 2 - 2.6, lcd_cz + lcd_h / 2 + 2.4)
make_obj("LCDBezel", bez, "EVFGlass", pivot=hinge, parent=screen)

# back buttons
button("MenuButton", (38.0, YB, 65.5), 2.9, 1.1, '+Y', dome=0.15)
button("InfoButton", (48.0, YB, 65.5), 2.9, 1.1, '+Y', dome=0.15)
text_mesh("MenuLabel", "MENU", 1.5, FONT_UI, M_back(38.0, YB + 0.05, 61.0), mat="Print")
text_mesh("InfoLabel", "INFO", 1.5, FONT_UI, M_back(48.0, YB + 0.05, 61.0), mat="Print")

button("AELockButton", (-40.0, YB, 63.5), 3.3, 1.4, '+Y', dome=0.2)
button("AFPointButton", (-30.5, YB, 63.5), 3.3, 1.4, '+Y', dome=0.2)
text_mesh("AELabel", "*", 3.0, FONT_UI, M_back(-40.0, YB + 1.62, 62.6), mat="Print",
          parent=bpy.data.objects["AELockButton"])
text_mesh("AFLabel", "[+]", 1.6, FONT_UI, M_back(-30.5, YB + 1.62, 63.5), mat="Print",
          parent=bpy.data.objects["AFPointButton"])

# quick control dial: knurled ring around a 4-way pad + SET
qcd_c = (-37.0, YB, 37.5)
ring = bm_lathe([(6.2, 0), (11.0, 0), (11.0, 1.3), (10.6, 1.8), (6.6, 1.8), (6.2, 1.4)], segs=144,
                rib=lambda s: 0.25 if (s // 2) % 2 == 0 else 0.0, rib_rows=(2,))
orient(ring, '+Y', qcd_c)
make_obj("QuickControlDial", ring, "Knurl", pivot=qcd_c, smooth_angle=45)
button("SetButton", qcd_c, 5.2, 1.3, '+Y', mat="BodySatin", dome=0.3)
text_mesh("SetLabel", "SET", 1.6, FONT_UI, M_back(qcd_c[0], YB + 1.62, qcd_c[2]), mat="Print",
          parent=bpy.data.objects["SetButton"])
for name, dx, dz in (("PadUp", 0, 8.5), ("PadDown", 0, -8.5), ("PadLeft", 8.5, 0), ("PadRight", -8.5, 0)):
    m = bm_lathe([(0, 0), (0.6, 0), (0.6, 0.1), (0, 0.1)], segs=12)
    orient(m, '+Y', (qcd_c[0] + dx, YB + 1.82, qcd_c[2] + dz))
    make_obj(name + "Mark", m, "Print", pivot=(qcd_c[0] + dx, YB + 1.8, qcd_c[2] + dz))

button("QButton", (-46.0, YB, 18.5), 3.1, 1.2, '+Y', dome=0.15)
button("PlaybackButton", (-31.0, YB, 18.5), 3.1, 1.2, '+Y', dome=0.15)
text_mesh("QLabel", "Q", 2.2, FONT_UI, M_back(-46.0, YB + 1.37, 18.5), mat="Print",
          parent=bpy.data.objects["QButton"])
pl = bmesh.new()
a = pl.verts.new((-31.0 - 0.9, YB + 1.37, 18.5 - 1.1))
b = pl.verts.new((-31.0 - 0.9, YB + 1.37, 18.5 + 1.1))
c = pl.verts.new((-31.0 + 1.0, YB + 1.37, 18.5))
pl.faces.new((a, b, c))
bmesh.ops.recalc_face_normals(pl, faces=pl.faces)
for fc in pl.faces:
    if fc.normal.y < 0:
        fc.normal_flip()
make_obj("PlayIcon", pl, "Print", pivot=(-31.0, YB + 1.3, 18.5), parent=bpy.data.objects["PlaybackButton"])

# access lamp
al = bm_lathe([(0, 0), (0.7, 0), (0.7, 0.1), (0, 0.1)], segs=16)
orient(al, '+Y', (-52.0, YB + 0.01, 30.0))
make_obj("AccessLamp", al, "AFLamp", pivot=(-52.0, YB, 30.0))

# model name, small, top-right of the back plate
text_mesh("ModelLabel", "EOS R50", 2.0, FONT_UI, M_back(-52.0, YB + 0.05, 74.5 - 6.0), mat="PrintGrey")

# ---- RF-S 18-45mm f/4.5-6.3 IS STM (retracted) ------------------------------
lens = bpy.data.objects.new("Lens", None)
scene.collection.objects.link(lens)
lens.parent = root
lens.location = tuple(MOUNT)
lens["pivot_mm"] = list(MOUNT)

L0 = 1.6  # starts in front of the mount ring
lens_body = bm_lathe([
    (26.6, L0 - 0.2), (29.8, L0), (30.2, L0 + 1.4),      # bayonet flange (dark)
    (33.2, L0 + 1.6), (34.2, L0 + 2.6), (34.4, L0 + 9.5),  # rear barrel
    (33.6, L0 + 10.2), (33.6, L0 + 31.6),                  # under the zoom ring
    (34.3, L0 + 32.2), (34.5, L0 + 38.8), (33.9, L0 + 41.6),  # front barrel
    (32.4, L0 + 42.6), (31.0, L0 + 42.9),                  # front edge
    (30.4, L0 + 42.9), (29.6, L0 + 41.4),                  # filter thread lip
    (27.5, L0 + 40.6), (24.6, L0 + 40.6),                  # name ring (flat)
    (23.4, L0 + 39.2)], segs=160)
orient(lens_body, '-Y', MOUNT)
make_obj("LensBarrel", lens_body, "BodySatin", pivot=tuple(MOUNT), parent=lens, smooth_angle=28)

flange = bm_lathe([(26.0, -0.1), (30.0, -0.1), (30.0, L0), (26.0, L0)], segs=120)
orient(flange, '-Y', MOUNT)
make_obj("LensMount", flange, "MetalMount", pivot=tuple(MOUNT), parent=lens)

ZR0, ZR1 = L0 + 10.6, L0 + 31.2
zoom = bm_lathe([(33.6, ZR0), (34.2, ZR0 + 0.3), (34.75, ZR0 + 1.2), (34.75, ZR1 - 1.2), (34.2, ZR1 - 0.3), (33.6, ZR1)],
                segs=200, rib=lambda s: 0.45 if (s % 4) in (1, 2) else 0.0, rib_rows=(2, 3))
orient(zoom, '-Y', MOUNT)
make_obj("LensZoomRing", zoom, "Rubber", pivot=tuple(MOUNT), parent=lens, smooth_angle=60)

# front element: a shallow dome of coated glass
glass_prof = []
R_el, sag = 23.6, 3.2
for k in range(0, 13):
    rr = R_el * (1 - k / 12)
    h = L0 + 38.6 + sag * (1 - (rr / R_el) ** 2)
    glass_prof.append((rr, h))
gl = bm_lathe(glass_prof, segs=128)
orient(gl, '-Y', MOUNT)
make_obj("LensFrontElement", gl, "LensGlass", pivot=tuple(MOUNT), parent=lens, smooth_angle=80)
# inner dark baffle visible through the glass
baffle = bm_lathe([(23.5, L0 + 34.0), (14.0, L0 + 36.0), (0, L0 + 36.2)], segs=96)
orient(baffle, '-Y', MOUNT)
make_obj("LensBaffle", baffle, "Interior", pivot=tuple(MOUNT), parent=lens)

# lens name printed flat on the name ring, as an arc of characters
lens_text = "CANON LENS RF-S 18-45mm F4.5-6.3 IS STM"
arc_r = 26.05
n = len(lens_text)
span = math.radians(150)
for i, ch in enumerate(lens_text):
    if ch == " ":
        continue
    a = -span / 2 + span * (i / (n - 1))
    # angle measured from the top, clockwise when looking at the lens front
    px = MOUNT.x + arc_r * math.sin(a)
    pz = MOUNT.z + arc_r * math.cos(a)
    py = MOUNT.y - (L0 + 40.65)
    m = (Matrix.Translation((px, py, pz)) @ Matrix.Rotation(math.radians(90), 4, 'X')
         @ Matrix.Rotation(-a, 4, 'Z'))
    text_mesh("LensText_%02d" % i, ch, 1.35, FONT_UI, m, mat="Print", parent=lens)

# zoom scale on the barrel top (18 24 35 45) and white index line
for i, (lab, ang) in enumerate((("18", -26), ("24", -9), ("35", 9), ("45", 26))):
    a = math.radians(ang)
    r = 34.58
    y = MOUNT.y - (L0 + 35.6)
    px = MOUNT.x + r * math.sin(a)
    pz = MOUNT.z + r * math.cos(a)
    # flat on the barrel top, readable from behind, tilted to follow the curve
    m = (Matrix.Translation((px, y, pz)) @ Matrix.Rotation(a, 4, 'Y')
         @ Matrix.Rotation(math.radians(180), 4, 'Z'))
    text_mesh("ZoomMark_" + lab, lab, 2.2, FONT_UI, m, mat="Print", parent=lens)
idx_line = bm_box(MOUNT.x - 0.35, MOUNT.x + 0.35, MOUNT.y - (L0 + 9.2), MOUNT.y - (L0 + 4.0), MOUNT.z + 34.2, MOUNT.z + 34.5)
make_obj("LensIndexLine", idx_line, "Print", pivot=tuple(MOUNT), parent=lens)

# --------------------------------------------------------------------------
# bake modifiers + smoothing into real meshes (robust glTF export)
# --------------------------------------------------------------------------
bpy.context.view_layer.update()
dg = bpy.context.evaluated_depsgraph_get()
for ob in OBJECTS:
    if ob.modifiers:
        new_me = bpy.data.meshes.new_from_object(ob.evaluated_get(dg))
        old = ob.data
        ob.modifiers.clear()
        ob.data = new_me
        new_me.name = ob.name
        bpy.data.meshes.remove(old)
    me = ob.data
    if len(me.materials) == 0:
        pass
    me.shade_smooth()
    try:
        me.set_sharp_from_angle(angle=math.radians(ob.get("smooth_angle", 35.0)))
    except Exception as e:
        print("smooth by angle failed", ob.name, e)
    for k in ("pivot_mm", "smooth_angle"):
        if k in ob:
            del ob[k]
for k in ("pivot_mm",):
    if k in lens:
        del lens[k]

print("objects:", len(OBJECTS))

# --------------------------------------------------------------------------
# export
# --------------------------------------------------------------------------
if OUT_BLEND:
    bpy.ops.wm.save_as_mainfile(filepath=OUT_BLEND)

bpy.ops.export_scene.gltf(
    filepath=OUT_GLB,
    export_format='GLB',
    export_apply=True,
    export_yup=True,
    export_extras=False,
    export_cameras=False,
    export_lights=False,
)
print("EXPORTED", OUT_GLB)
