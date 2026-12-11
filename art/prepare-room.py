"""Normalize the Meshy workshop GLB for the website and keep its painted albedo."""
from pathlib import Path
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

sys.path.insert(0, str(Path(__file__).resolve().parent))
from repair_foreground import add_chair_rails, add_lamp_join, clean_desk_corner


def vertex_islands(mesh):
    islands = []
    belongs_to = {}
    for vertex in mesh.verts:
        if vertex in belongs_to:
            continue
        group = []
        frontier = [vertex]
        label = len(islands)
        belongs_to[vertex] = label
        while frontier:
            current = frontier.pop()
            group.append(current)
            for edge in current.link_edges:
                other = edge.other_vert(current)
                if other not in belongs_to:
                    belongs_to[other] = label
                    frontier.append(other)
        islands.append(group)
    return islands, belongs_to


def trim_isolated_fragments(mesh, *, last_pass=False):
    """Repair the small disconnected fragments from the image-to-mesh step."""
    islands, belongs_to = vertex_islands(mesh)
    mesh.verts.index_update()
    vertices = [vertex.co.copy() for vertex in mesh.verts]
    faces = [tuple(v.index for v in face.verts) for face in mesh.faces]
    face_groups = [belongs_to[face.verts[0]] for face in mesh.faces]
    tree = BVHTree.FromPolygons(vertices, faces, all_triangles=True)
    discard = []
    for label, group in enumerate(islands):
        if len(group) > (14 if last_pass else 120):
            continue
        closest = None
        for vertex in group:
            for point, _, face, distance in tree.find_nearest_range(vertex.co, 0.075):
                if face_groups[face] == label:
                    continue
                if closest is None or distance < closest[0]:
                    closest = (distance, point - vertex.co)
        if last_pass:
            if closest is None or closest[0] > 0.015:
                discard.extend(group)
            continue
        if closest is None:
            coords = [vertex.co for vertex in group]
            extent = max(max(point[axis] for point in coords) - min(point[axis] for point in coords)
                         for axis in range(3))
            if extent < 0.23:
                discard.extend(group)
        elif closest[0] > 0.014:
            for vertex in group:
                vertex.co += closest[1] * 0.97
    if discard:
        bmesh.ops.delete(mesh, geom=discard, context="VERTS")


def separate_overlapping_faces(mesh):
    """Move submillimeter sheet overlaps apart without changing their UV charts."""
    for _ in range(12):
        mesh.verts.index_update()
        mesh.normal_update()
        coordinates = [v.co.copy() for v in mesh.verts]
        faces = list(mesh.faces)
        triangles = [tuple(v.index for v in face.verts) for face in faces]
        triangle_sets = [set(triangle) for triangle in triangles]
        areas = [face.calc_area() for face in faces]
        normals = [face.normal.copy() for face in faces]
        tree = BVHTree.FromPolygons(coordinates, triangles, all_triangles=True)
        offsets = {}
        for index, triangle in enumerate(triangles):
            points = [coordinates[vertex] for vertex in triangle]
            midpoint = sum(points, Vector()) / 3
            for spot in (midpoint, *(midpoint.lerp(point, 0.6) for point in points)):
                for _, _, hit, _ in tree.find_nearest_range(spot, 0.001):
                    if hit == index or triangle_sets[index] & triangle_sets[hit]:
                        continue
                    normal = normals[hit]
                    if abs(normals[index].dot(normal)) < 0.999:
                        continue
                    a, b, c = [coordinates[vertex] for vertex in triangles[hit]]
                    sample = spot - normal * normal.dot(spot - a)
                    if any((end - start).cross(sample - start).dot(normal) < -1e-9
                           for start, end in ((a, b), (b, c), (c, a))):
                        continue
                    moving, fixed = sorted((index, hit), key=lambda face: (areas[face], face))
                    plane_normal = normals[fixed]
                    delta = coordinates[triangles[moving][0]] - coordinates[triangles[fixed][0]]
                    side = 1 if delta.dot(plane_normal) >= 0 else -1
                    for corner, vertex in enumerate(triangles[moving]):
                        shift = plane_normal * side * (0.0017 + corner * 0.0016)
                        offsets.setdefault(vertex, shift)
        if not offsets:
            break
        for vertex in mesh.verts:
            if vertex.index in offsets:
                vertex.co += offsets[vertex.index]


def orient_closed_shells(mesh):
    # Meshy occasionally seals a tiny shell with the reverse orientation.
    islands, _ = vertex_islands(mesh)
    for group in islands:
        edges = {edge for vertex in group for edge in vertex.link_edges}
        if not all(edge.is_manifold for edge in edges):
            continue
        faces = {face for edge in edges for face in edge.link_faces}
        volume = 0.0
        for face in faces:
            a, b, c = (vertex.co for vertex in face.verts)
            volume += a.dot(b.cross(c)) / 6
        if volume < 0:
            bmesh.ops.reverse_faces(mesh, faces=list(faces))

def orient_surfaces(mesh):
    bmesh.ops.recalc_face_normals(mesh, faces=list(mesh.faces))
    orient_closed_shells(mesh)
    # Near a pinched or folded leaf, remove the narrow sheet that doubles back.
    invalid = set()
    for edge in mesh.edges:
        if edge.is_manifold and not edge.is_contiguous:
            smaller = min(edge.link_faces, key=lambda face: face.calc_area())
            invalid.add(smaller)
    if invalid:
        bmesh.ops.delete(mesh, geom=list(invalid), context="FACES")


def lower_hidden_floor_faces(mesh):
    # These Meshy floor triangles overlap the finished planks from underneath.
    centers = (
        (Vector((0.20459, -0.89769, 0.15037)), 0.009),
        (Vector((0.37742, 0.94520, 0.14608)), 0.022),
        (Vector((-0.40478, -0.16682, 0.15832)), 0.009),
    )
    displacement = {}
    for face in mesh.faces:
        center = face.calc_center_median()
        for point, offset in centers:
            if (center - point).length < 0.004:
                for vertex in face.verts:
                    displacement[vertex] = max(offset, displacement.get(vertex, 0))
    for vertex, offset in displacement.items():
        vertex.co.z -= offset



def keep_uvs_nonzero(mesh):
    layer = mesh.loops.layers.uv.active
    if layer is None:
        return
    for face in mesh.faces:
        a, b, c = (loop[layer].uv for loop in face.loops)
        if abs((b - a).cross(c - a)) > 1e-10:
            continue
        center = (a + b + c) / 3
        a[:] = center + Vector((-0.00014, -0.0001))
        b[:] = center + Vector((0.00014, -0.0001))
        c[:] = center + Vector((0, 0.00017))


def repair(obj):
    mesh = bmesh.new()
    mesh.from_mesh(obj.data)
    trim_isolated_fragments(mesh)
    orient_surfaces(mesh)
    separate_overlapping_faces(mesh)
    orient_surfaces(mesh)
    separate_overlapping_faces(mesh)
    lower_hidden_floor_faces(mesh)
    trim_isolated_fragments(mesh, last_pass=True)
    orient_closed_shells(mesh)
    keep_uvs_nonzero(mesh)
    mesh.to_mesh(obj.data)
    mesh.free()
    obj.data.update()


def add_floor_backing():
    # A shallow wooden deck closes the gaps between the generated floor slats.
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 0.076))
    deck = bpy.context.object
    deck.name = "Wooden subfloor"
    deck.dimensions = (5.47, 5.43, 0.085)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    material = bpy.data.materials.new("Honey pine underlayer")
    principled = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    principled.inputs["Base Color"].default_value = (0.373, 0.184, 0.065, 1)
    principled.inputs["Roughness"].default_value = 0.97
    material.diffuse_color = (0.373, 0.184, 0.065, 1)
    deck.data.materials.append(material)
    return deck


args = sys.argv[sys.argv.index("--") + 1:]
source, output = (Path(arg).resolve() for arg in args[:2])
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete(use_global=False)
bpy.ops.import_scene.gltf(filepath=str(source), merge_vertices=True)

meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
if not meshes:
    raise ValueError("The source GLB contains no room geometry")

bpy.context.view_layer.update()
points = [obj.matrix_world @ Vector(point) for obj in meshes for point in obj.bound_box]
low = Vector(tuple(min(point[axis] for point in points) for axis in range(3)))
high = Vector(tuple(max(point[axis] for point in points) for axis in range(3)))
origin = Vector(((high.x + low.x) / 2, (high.y + low.y) / 2, low.z))
normalize = Matrix.Scale(5.8 / (high.x - low.x), 4) @ Matrix.Translation(-origin)
for obj in meshes:
    transform = obj.matrix_world.copy()
    obj.parent = None
    obj.matrix_world = Matrix.Identity(4)
    obj.data.transform(normalize @ transform)
    repair(obj)
    clean_desk_corner(obj, vertex_islands)

meshes.append(add_floor_backing())
meshes.extend(add_chair_rails())
meshes.append(add_lamp_join())

# The input has one opaque color map. Preserve its atlas and UVs.
for image in bpy.data.images:
    width, height = image.size
    longest = max(width, height)
    if longest > 1536:
        image.scale(round(width * 1536 / longest), round(height * 1536 / longest))
        image.pack()

bpy.ops.export_scene.gltf(filepath=str(output), export_format="GLB",
                         export_animations=False, export_image_format="JPEG",
                         export_image_quality=88, export_keep_originals=False)
if "--review" in args:
    bpy.ops.wm.save_as_mainfile(filepath=str(output.with_suffix(".blend")))
for obj in meshes:
    obj.data.calc_loop_triangles()
print(f"Workshop: {sum(len(obj.data.loop_triangles) for obj in meshes)} triangles across {len(meshes)} objects; {output.stat().st_size} bytes")
