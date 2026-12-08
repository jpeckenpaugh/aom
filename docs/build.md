# Build & Deployment

## Repository Scope

This repository holds the game's **runtime build inputs**:

- `AoM/`: Python source plus compiled runtime assets under `AoM/assets/`.
- `tools/pack_web_atlas.py`: Atlas build helper run by the Pages job.
- `config/default.toml`: Default display, frame-rate, and build settings.

Raw/authoring assets, Blender/GLB source, render tooling, and the full release gate live in the private `aom-internal` repository.

## GitHub Pages Build (`pages.yml`)

The [`.github/workflows/pages.yml`](../.github/workflows/pages.yml) GitHub Action builds the bundle **server-side** with the pinned toolchain (`pygbag==0.9.3`, Python 3.14) and deploys the generated `web/` output to GitHub Pages via `actions/upload-pages-artifact` + `actions/deploy-pages`.

Before building, the workflow applies the locked `web-10fps` asset profile with [`tools/pack_web_atlas.py`](../tools/pack_web_atlas.py) — a byte-for-byte mirror of the canonical packer in `aom-internal`. It repacks per-frame sprite directories into lossless grid atlases (`AoM/assets/atlas/`) that the runtime loader reads, shrinking `aom.tar.gz` from ~143 MB to ~63 MB. A size gate fails the deploy if the profile was not applied. Native/high-fps builds keep the full source frames.

The large `aom.tar.gz` bundle is produced in CI and deployed as a Pages artifact; it is **never committed to git**.

## Local Web Build

```bash
python -m pip install pygbag==0.9.3 -r requirements.txt
cd AoM
python -m pygbag --build --template default-browserfs.tmpl \
  --PYBUILD 3.14 --width 1280 --height 720 .
# output: AoM/build/web/
```

## Contributing

Contributions land directly on `main` (auto-deploys to Pages): push changes straight to `origin main` and confirm the CI/deploy workflows are green.
