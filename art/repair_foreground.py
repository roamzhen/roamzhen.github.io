"""Remove overlapping Meshy surfaces in the desk corner before GLB export."""
from math import atan2

import bmesh
import bpy
from mathutils import Vector


def in_bounds(vertex, low, high):
    return all(low[axis] <= vertex.co[axis] <= high[axis] for axis in range(3))


def component_near(islands, low, high, count):
    return next(
        (group for group in islands if len(group) == count
         and all(in_bounds(vertex, low, high) for vertex in group)),
        None,
    )


def clean_desk_corner(obj, vertex_islands):
    mesh = bmesh.new()
    mesh.from_mesh(obj.data)
    islands, _ = vertex_islands(mesh)

    panel = component_near(islands, (-1.46, -2.78, 0.24), (-0.44, -2.68, 0.86), 5)
    damaged_struts = [
        vertex for group in islands
        if all(in_bounds(vertex, (0.12, -2.44, 0.24), (0.79, -1.73, 0.39)) for vertex in group)
        for vertex in group
    ]
    if not panel or not damaged_struts:
        mesh.free()
        raise ValueError("The desk corner no longer matches the Meshy source geometry")

    # The outer triangles carry the wood grain. The second skin turns back
    # through them and renders at exactly the same depth behind the chair.
    panel_faces = {face for vertex in panel for face in vertex.link_faces}
    rear_centers = (
        Vector((-0.36362, -1.05360, 0.63782)),
        Vector((-0.74214, -0.92345, 0.45899)),
    )
    for face in mesh.faces:
        center = face.calc_center_median()
        if any((center - point).length < 0.008 for point in rear_centers):
            for vertex in face.verts:
                panel_faces.update(vertex.link_faces)
    internal_faces = {
        face for face in panel_faces if face.normal.y > 0.9
    }

    # Retain the painted base under the floor boards, with room for the
    # boards' raised surface. The source caps crossed both the slats and
    # one another, so place each atlas patch at a separate height.
    cap_centers = (
        (Vector((-0.78282, 0.23496, 0.14445)), 0.125),
        (Vector((-0.60210, -1.11120, 0.13580)), 0.121),
        (Vector((0.90711, -0.03825, 0.13828)), 0.129),
    )
    caps = []
    redundant_slat = Vector((-1.95807, 0.97610, 0.15199))
    for face in mesh.faces:
        center = face.calc_center_median()
        if face.normal.z > 0.9:
            for point, height in cap_centers:
                if (center - point).length < 0.008:
                    caps.append((face, height))
                    internal_faces.add(face)
            if (center - redundant_slat).length < 0.008:
                internal_faces.add(face)
        elif face.normal.z < -0.9:
            points = [vertex.co for vertex in face.verts]
            if (face.calc_area() > 0.21 and all(0.114 < p.z < 0.19 for p in points)
                    and max(p.y for p in points) - min(p.y for p in points) > 1.75):
                internal_faces.add(face)

    uv = mesh.loops.layers.uv.active
    for face, height in caps:
        cover = mesh.faces.new([mesh.verts.new((v.co.x, v.co.y, height)) for v in face.verts])
        cover.material_index = face.material_index
        for old, new in zip(face.loops, cover.loops):
            new[uv].uv = old[uv].uv

    # The remaining top faces meet along the slat joint. Move only the
    # crossing endpoint into that joint, preserving its painted grain.
    slat_tip = Vector((-1.7405, 2.821, 0.1448))
    tip = min(mesh.verts, key=lambda vertex: (vertex.co - slat_tip).length_squared)
    if (tip.co - slat_tip).length < 0.006:
        tip.co.x = -1.914

    bmesh.ops.delete(mesh, geom=list(internal_faces), context="FACES")
    bmesh.ops.delete(mesh, geom=damaged_struts, context="VERTS")
    mesh.normal_update()
    mesh.to_mesh(obj.data)
    mesh.free()
    obj.data.update()
    print(f"Desk corner: removed {len(internal_faces)} overlapping faces and {len(damaged_struts)} folded rail vertices")


def add_chair_rails():
    material = bpy.data.materials.new("Chair stretcher wood")
    material.diffuse_color = (0.255, 0.102, 0.036, 1)
    node = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    node.inputs["Base Color"].default_value = material.diffuse_color
    node.inputs["Roughness"].default_value = 0.86

    # Centers inside the four original chair legs at stretcher height.
    corners = [
        Vector((0.147, -2.304, 0.350)), Vector((0.705, -2.371, 0.350)),
        Vector((0.781, -1.867, 0.350)), Vector((0.301, -1.780, 0.350)),
    ]
    rails = []
    for index, start in enumerate(corners):
        end = corners[(index + 1) % len(corners)]
        direction = end - start
        bpy.ops.mesh.primitive_cube_add(size=1, location=(start + end) / 2)
        rail = bpy.context.object
        rail.name = f"Chair stretcher {index + 1}"
        # Recess the ends into the rounded legs, while keeping each joint
        # clear of the neighboring rail.
        rail.scale = (direction.length - 0.043, 0.034, 0.046)
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        rail.rotation_euler.z = atan2(direction.y, direction.x)
        bevel = rail.modifiers.new("Soft edges", "BEVEL")
        bevel.width = 0.004
        bevel.segments = 2
        bpy.ops.object.modifier_apply(modifier=bevel.name)
        triangulate = rail.modifiers.new("Triangles", "TRIANGULATE")
        bpy.ops.object.modifier_apply(modifier=triangulate.name)
        rail.data.materials.append(material)
        rails.append(rail)
    return rails


def add_lamp_join():
    # Bridge the missing section between the existing base and stem.
    base = Vector((-1.215, -1.964, 1.061))
    stem = Vector((-1.220, -1.955, 1.179))
    axis = stem - base
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.015, depth=axis.length,
                                        location=(base + stem) / 2)
    join = bpy.context.object
    join.name = "Desk lamp stem join"
    join.rotation_euler = axis.to_track_quat("Z", "Y").to_euler()
    material = bpy.data.materials.new("Worn brass stem")
    material.diffuse_color = (0.30, 0.144, 0.040, 1)
    node = next(node for node in material.node_tree.nodes if node.type == "BSDF_PRINCIPLED")
    node.inputs["Base Color"].default_value = material.diffuse_color
    node.inputs["Roughness"].default_value = 0.67
    join.data.materials.append(material)
    for face in join.data.polygons:
        face.use_smooth = len(face.vertices) == 4
    triangles = join.modifiers.new("Triangles", "TRIANGULATE")
    bpy.ops.object.modifier_apply(modifier=triangles.name)
    return join
