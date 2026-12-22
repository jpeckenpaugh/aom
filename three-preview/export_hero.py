"""Offline Blender 5 export: python export_hero.py INPUT.blend OUTPUT.glb."""

import os
import sys

import bpy


def main():
    args = sys.argv[1:]
    if "--" in args:
        args = args[args.index("--") + 1:]
    if len(args) != 2:
        raise SystemExit("Usage: python export_hero.py INPUT.blend OUTPUT.glb")
    source, destination = map(os.path.abspath, args)
    bpy.ops.wm.open_mainfile(filepath=source, use_scripts=False)
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")

    meshes = [obj for obj in bpy.context.scene.objects if obj.type == "MESH"]
    if not meshes:
        raise SystemExit("No mesh found in the input scene")
    # Use base topology rather than evaluated, posed, or modifier-generated data.
    hero = max(meshes, key=lambda obj: len(obj.data.polygons))
    world = hero.matrix_world.copy()
    hero.data = hero.data.copy()
    original_materials = list(hero.data.materials)
    hero.animation_data_clear()
    hero.data.animation_data_clear()
    hero.modifiers.clear()
    hero.constraints.clear()
    hero.parent = None
    hero.matrix_world = world
    if hero.data.shape_keys:
        hero.shape_key_clear()

    bpy.ops.object.select_all(action="DESELECT")
    hero.hide_set(False)
    hero.hide_viewport = False
    hero.hide_select = False
    hero.select_set(True)
    bpy.context.view_layer.objects.active = hero
    hero.data.calc_loop_triangles()
    before_vertices = len(hero.data.vertices)
    before_triangles = len(hero.data.loop_triangles)
    bpy.ops.object.mode_set(mode="EDIT")
    bpy.ops.mesh.select_all(action="SELECT")
    bpy.ops.mesh.remove_doubles(threshold=0.00001)
    bpy.ops.object.mode_set(mode="OBJECT")
    hero.data.calc_loop_triangles()
    welded_triangles = len(hero.data.loop_triangles)
    target = 26000
    if welded_triangles > target:
        modifier = hero.modifiers.new(name="Export decimation", type="DECIMATE")
        modifier.decimate_type = "COLLAPSE"
        modifier.ratio = target / welded_triangles
        modifier.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=modifier.name)
    for polygon in hero.data.polygons:
        polygon.use_smooth = True
    hero.matrix_world = world
    assert list(hero.data.materials) == original_materials, "Material slots changed"
    hero.data.calc_loop_triangles()
    bpy.ops.export_scene.gltf(
        filepath=destination,
        export_format="GLB",
        use_selection=True,
        export_animations=False,
        export_extras=False,
        export_cameras=False,
        export_lights=False,
        export_materials="EXPORT",
        export_normals=True,
    )
    print(f"Mesh: {hero.name}")
    print(f"Vertices: {before_vertices:,} -> {len(hero.data.vertices):,}")
    print(
        f"Triangles: {before_triangles:,} -> {welded_triangles:,} welded"
        f" -> {len(hero.data.loop_triangles):,} exported (target {target:,})"
    )
    print(f"Materials: {len(hero.data.materials)}; world transform preserved")
    print(f"GLB: {destination} ({os.path.getsize(destination):,} bytes)")


if __name__ == "__main__":
    main()
