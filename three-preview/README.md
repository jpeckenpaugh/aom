# Age of Mycology — Speleos Prime preview

Run `npm ci` and `npm run dev` from this directory. Use the local URL printed by Vite. Run `npm run check` for TypeScript and `npm run build` for the static preview.

## Playtest

- Use WASD, arrow keys, or click the ground to move. Scroll to zoom.
- Collect all ten lumens and return to the center. AutoGuide can complete the route. Moving manually takes over.
- Use the circular arrow to restart. Only the lumen counter is active. Building, combat, and the colony economy are outside this slice.

## Local models

The default scene uses an optional optimized `mushroom.glb`. Without it, the procedural red Amanita is the fallback. Use `?model=classic` to force the Amanita or `?model=1` to inspect the original raw `hero.glb`. The raw mesh is large and has no embedded textures.

Only the optimized public/mushroom.glb ships with the preview. Keep hero.glb at the project root for local use. Run npm run build -- --base=/v2/ to reproduce the Pages build.

To prepare the optimized mushroom, obtain the LFS content of `source_assets/models/meshy_mushroom_bioluminescent.blend` from the private aom-internal repository. With Python 3.11 and bpy 5.0.1 installed, run `python export_hero.py /path/to/meshy_mushroom_bioluminescent.blend public/mushroom.glb`. The export is a static mesh. The browser applies idle and walking motion.

## Inventory

Select any of the six resource buttons to inspect it even when the count is zero. Drag across the preview to turn the item. Select another resource to switch, or close with Escape, the close button, or the selected resource.

The artwork uses the original 159 pre-rendered rotation frames. The relative symlink at `public/collectibles` points to the Pygame assets in this checkout. Vite copies them into the build. Keep the symlink intact when moving the preview. The item names and descriptions in `items.json` come from `item_detail_data` in `AoM/rendering.py`.
