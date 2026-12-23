# Age of Mycology — Speleos Prime preview

[Play v2](https://aom.livive.net/v2/) · [Open with performance counters](https://aom.livive.net/v2/?perf=1) · [Build for Pages](../docs/build.md#local-threejs-release-build)

Use Node.js 24. Run `npm ci` and `npm run dev` from this directory, then open the URL printed by Vite. Run `npm run check` for TypeScript and `npm test` for navigation and placement tests.

## Playtest

- Choose Start Adventure for manual play or Start AutoGuide for a guided run. Both use the same scene as the title screen.
- Add `?perf=1` to display frame rate, draw calls, frame time and rendering resolution. The title scene targets 30 FPS.
- Use WASD, arrow keys, or click the ground to move. Scroll to zoom.
- Rocks block movement. Move near a lumen with a clear path to draw it toward the mushroom. It fades as the counter increases. Collect all ten and return to the center. Moving manually takes over from AutoGuide.
- Use the circular arrow to restart. Only the lumen counter is active. Building, combat, and the colony economy are outside this slice.

## Release checks

1. Reload with network throttling. Progress follows startup stages, including loading the blue mushroom, decoding the inventory icons and warming both camera views. The first visible player should be blue. A failed model request should offer **Try again**.
2. On the title screen, check that the camera drifts while movement and collection stay paused. Choose **Start Adventure**. The camera rises into gameplay over 1.3 seconds as the HUD appears. Reduced motion skips the camera move.
3. Reload and choose **Start AutoGuide**. Watch the count reach 10, confirm the sanctuary awakens and restart to verify the count returns to zero.
4. Compare `?perf=1` during the same route at the same viewport and device scale. The title limits rendering to 30 FPS. Gameplay follows the browser refresh rate. Record frame time and draw calls alongside FPS.

## Rendering and movement

Static geometry is batched by material and shadow settings. The cavern uses a cached shadow map, a contact shadow under the player and glow pools for lumens. The renderer caps pixel ratio at 1.5 and the drawing buffer at roughly two million pixels. Movement uses steps of at most 20 ms and catches up by at most 200 ms per frame.

## Local models

The default scene waits for the optimized `mushroom.glb` before revealing the title. Use `?model=classic` to explicitly choose the procedural red Amanita or `?model=1` to inspect the original raw `hero.glb` locally. The raw mesh is large and has no embedded textures.

Only the optimized `public/mushroom.glb` ships with the preview. Keep the raw model at `three-preview/hero.glb` for local use.

To prepare the optimized mushroom, obtain the LFS content of `source_assets/models/meshy_mushroom_bioluminescent.blend` from the private aom-internal repository. With Python 3.11 and bpy 5.0.1 installed, run `python export_hero.py /path/to/meshy_mushroom_bioluminescent.blend public/mushroom.glb`. The export is a static mesh. The browser applies idle and walking motion.

## Inventory

Select any of the six resource buttons to inspect it even when the count is zero. Drag across the preview to turn the item. Select another resource to switch, or close with Escape, the close button, or the selected resource.

The artwork uses the original 159 pre-rendered rotation frames. The relative symlink at `public/collectibles` points to the Pygame assets in this checkout. Vite copies them into the build. Keep the symlink intact when moving the preview. The item names and descriptions in `items.json` come from `item_detail_data` in `AoM/rendering.py`.
