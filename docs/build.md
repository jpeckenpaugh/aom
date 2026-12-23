# Build & Deployment

## Repository Scope

This repository holds the game's **runtime build inputs**:

- `AoM/`: Python source plus compiled runtime assets under `AoM/assets/`.
- `three-preview/` contains the Vite project, optimized mushroom model and a link to the original inventory frames.
- `tools/pack_web_atlas.py`: Atlas build helper run by the Pages job.
- `config/default.toml`: Default display, frame-rate, and build settings.

Raw/authoring assets, Blender/GLB source, render tooling, and the full release gate live in the private `aom-internal` repository.

## GitHub Pages Build (`pages.yml`)

The [Pages workflow](../.github/workflows/pages.yml) publishes [Pygame at the root](https://aom.livive.net/) and [Three.js at /v2/](https://aom.livive.net/v2/) in one artifact. Every push to `main` rebuilds both.

1. Build v2 with Node.js 24 **before packing the Pygame atlases**. Vite copies the individual inventory frames through the `public/collectibles` symlink. Packing removes those source frames from the CI checkout.
2. Check the optimized mushroom, root icon and a lumen frame in `dist/`. The local raw `hero.glb` must stay out of the build.
3. Pack and build Pygame with Python 3.14 and Pygbag 0.9.3. Run the Chromium smoke test against the original game.
4. Move `three-preview/dist` into `AoM/build/web/v2` and deploy the combined `web/` directory. Check the [v2 startup and controls](../three-preview/README.md#release-checks) separately.

The Pygame step applies the locked `web-10fps` profile with [`tools/pack_web_atlas.py`](../tools/pack_web_atlas.py). It repacks sprite directories into lossless grid atlases under `AoM/assets/atlas/`, shrinking `aom.tar.gz` from ~143 MB to ~63 MB. A size gate fails the deploy if the profile was skipped. Native builds keep the full source frames.

The large `aom.tar.gz` bundle is produced in CI and deployed as a Pages artifact; it is **never committed to git**.

## Local Three.js release build

From the repository root, run the same checks as Pages and serve the resulting build locally.

```sh
cd three-preview
npm ci --ignore-scripts
npm run check
npm test
npm run build -- --base=/v2/
npx vite preview --base=/v2/
```

Open the printed URL at `/v2/`. Keep the trailing slash so relative model and inventory URLs resolve correctly.

## Local Pygame web build

```bash
python -m pip install pygbag==0.9.3 -r requirements.txt
cd AoM
python -m pygbag --build --template default-browserfs.tmpl \
  --PYBUILD 3.14 --width 1280 --height 720 .
# output: AoM/build/web/
```

## Contributing

Contributions land directly on `main` (auto-deploys to Pages): push changes straight to `origin main` and confirm the CI/deploy workflows are green.
