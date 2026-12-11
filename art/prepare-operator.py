"""Normalize a Meshy character GLB, resize its albedo, and render a fallback portrait."""
from pathlib import Path
import math
import sys

import bpy
from mathutils import Matrix, Vector


source, target, poster = [
    Path(argument).resolve() for argument in sys.argv[sys.argv.index("--") + 1:]
]
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(source), merge_vertices=True)
meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
if not meshes:
    raise ValueError("The GLB contains no character meshes")

bpy.context.view_layer.update()
points = [obj.matrix_world @ Vector(point) for obj in meshes for point in obj.bound_box]
low = Vector(tuple(min(point[axis] for point in points) for axis in range(3)))
high = Vector(tuple(max(point[axis] for point in points) for axis in range(3)))
center = Vector(((low.x + high.x) / 2, (low.y + high.y) / 2, low.z))
normalize = Matrix.Scale(2.25 / (high.z - low.z), 4) @ Matrix.Translation(-center)
for obj in meshes:
    transform = obj.matrix_world.copy()
    obj.parent = None
    obj.matrix_world = Matrix.Identity(4)
    obj.data.transform(normalize @ transform)
    obj.data.update()

# Separate close surfaces inside the boots and clothing joins, preserving
# the UVs. The recorded face centers also identify the intended source mesh.
contacts_by_face_count = {
    11347: (
        (281, 7759, (-0.260, -0.065, 0.123)),
        (5928, 7834, (0.368, -0.063, 0.948)),
        (7101, 11129, (-0.063, -0.163, 1.333)),
        (75, 11332, (-0.235, -0.025, 0.194)),
    ),
    11846: (
        (5262, 9224, (0.366, 0.042, 1.087)),
    ),
}
for obj in meshes:
    mesh = obj.data
    contacts = contacts_by_face_count.get(len(mesh.polygons), ())
    for reference, moving, expected_center in contacts:
        fixed_face, face = mesh.polygons[reference], mesh.polygons[moving]
        if (face.center - Vector(expected_center)).length > 0.003:
            continue
        normal = fixed_face.normal.copy()
        side = 1 if (face.center - fixed_face.center).dot(normal) >= 0 else -1
        for index in face.vertices:
            mesh.vertices[index].co += normal * (side * 0.0022)
    mesh.update()

# Meshy supplied an opaque base-color map. Keep its sRGB data and texture layout.
for image in bpy.data.images:
    width, height = image.size
    longest = max(width, height)
    if longest > 1024:
        image.scale(round(width * 1024 / longest), round(height * 1024 / longest))
        image.pack()

bpy.ops.export_scene.gltf(filepath=str(target), export_format="GLB", export_animations=False,
                         export_image_format="JPEG", export_image_quality=87,
                         export_keep_originals=False)
if poster.suffix.lower() != ".png":
    raise ValueError("Use a PNG path for the fallback portrait")

scene = bpy.context.scene
scene.render.engine = "BLENDER_EEVEE"
scene.render.resolution_x = scene.render.resolution_y = 420
scene.render.resolution_percentage = 100
scene.render.film_transparent = True
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.view_settings.view_transform = "Standard"
scene.view_settings.exposure = -0.35
scene.world = bpy.data.worlds.new("Studio ambient")
background = next(node for node in scene.world.node_tree.nodes if node.type == "BACKGROUND")
background.inputs["Color"].default_value = (0.65, 0.55, 0.44, 1)
background.inputs["Strength"].default_value = 0.35

for name, position, power, size, color in (
    ("Key", (-3, -4, 5), 560, 4, (1, .87, .72)),
    ("Fill", (3, -3, 2), 360, 4, (.85, .92, 1)),
    ("Rim", (1, 2, 4), 400, 3, (1, .82, .64)),
):
    light = bpy.data.lights.new(name, "AREA")
    light.energy, light.size, light.color = power, size, color
    obj = bpy.data.objects.new(name, light)
    scene.collection.objects.link(obj)
    obj.location = position
    obj.rotation_euler = (Vector((0, 0, 1.12)) - obj.location).to_track_quat("-Z", "Y").to_euler()

camera = bpy.data.objects.new("Operator portrait", bpy.data.cameras.new("Operator portrait"))
scene.collection.objects.link(camera)
scene.camera = camera
camera.data.type = "ORTHO"
camera.data.ortho_scale = 2.54


def render(path, angle):
    distance = 6.5
    camera.location = (distance * math.sin(angle), -distance * math.cos(angle), 2.36)
    camera.rotation_euler = (Vector((0, 0, 1.135)) - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.render.filepath = str(path)
    bpy.ops.render.render(write_still=True)


render(poster, 0.31)
bpy.ops.wm.save_as_mainfile(filepath=str(target.with_suffix(".blend")))
for obj in meshes:
    obj.data.calc_loop_triangles()
print(f"Operator: {len(meshes)} objects, {sum(len(obj.data.loop_triangles) for obj in meshes)} triangles, {target.stat().st_size} bytes.")
