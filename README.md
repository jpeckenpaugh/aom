<p align="center">
  <a href="https://www.livive.net/">
    <img src="docs/assets/livive-banner.png" alt="Livive — interactive portfolio of games, AI/ML, vision, language, and dev tools" width="100%">
  </a>
</p>

# aom

Browser-native base-building and cavern-exploration game — guide a mushroom
colony, harvest lumen, and grow a civilization. Python 3.14 + Pygame CE,
compiled to WebAssembly with Pygbag.

[![CI](https://github.com/jpeckenpaugh/aom/actions/workflows/ci.yml/badge.svg)](https://github.com/jpeckenpaugh/aom/actions/workflows/ci.yml)
[![Pages](https://github.com/jpeckenpaugh/aom/actions/workflows/pages.yml/badge.svg)](https://aom.livive.net/)

**[Play the original Pygame game](https://aom.livive.net/)** for colony building and progression, or **[try the Three.js preview](https://aom.livive.net/v2/)** for a 3D tour of Speleos Prime.

In v2, choose **Start Adventure** to explore or **Start AutoGuide** to watch the mushroom collect ten lumens and return home. The preview covers one cavern. Colony building and combat remain in the original game.

<p align="center">
  <a href="https://aom.livive.net/">
    <img src="demos/latest/gallery/03-cavern-exploration-lumens.png" alt="Age of Mycology gameplay: exploring a cavern and collecting lumen" width="100%">
  </a>
</p>
<p align="center"><sub>Cavern exploration and lumen collection · <a href="https://aom.livive.net/">Play live</a> · <a href="https://www.livive.net/p/aom/">Livive project page</a></sub></p>

## Original Pygame game

- **Runs in the browser.** Python 3.14 and Pygame CE compiled to WebAssembly
  with Pygbag; a 1280×720 canvas, no install and no native client.
- **Explore and gather.** Guide a mushroom colony through caverns, collect
  lumen wisps, and follow the intro's mycelial-pulse sequence into the world.
- **Build and progress.** Stone build menus, a structure-placement grid,
  resource rates, inventory HUD, citizen classes, level advancement, and
  auto-resolved encounters.
- **Deterministic simulation core.** The v0.2 economy and progression layer is
  Pygame-free — plain dataclasses and pure functions, seeded RNG, and
  headless-testable.
- **Release-gated deploys.** CI runs pytest under `uv`; Pages packs lossless
  sprite atlases (143 MB → 63 MB), enforces a 75 MB bundle ceiling, and boots
  the built bundle in headless Chromium before deploying.

## Quick start

### Three.js preview

Use Node.js 24 to match GitHub Pages. Open the local URL printed by Vite.

```sh
cd three-preview
npm ci
npm run dev
```

### Pygame

Run these commands from the repository root.

```sh
uv sync --frozen
uv run pytest -v
```

Run natively (requires a display):

```sh
cd AoM
uv run python main.py
```

Preview the browser build locally:

```sh
./AoM/run.sh
```

Or build for the web explicitly:

```sh
python -m pip install pygbag==0.9.3 -r requirements.txt
cd AoM
python -m pygbag --build --template default-browserfs.tmpl \
  --PYBUILD 3.14 --width 1280 --height 720 .
# output: AoM/build/web/
```

## Documentation

| Doc | Contents |
| --- | --- |
| [Three.js preview](three-preview/README.md) | Controls, startup, performance overlay, models and inventory |
| [Build & deployment](docs/build.md) | Pages pipeline, local Vite and Pygbag builds, atlas packing |
| [Pygame embed API](docs/embed.md) | Programmatic demo controls for the original game |

## Project layout

```
AoM/          Python game source, sprites, fonts, and runtime assets
three-preview/ Three.js and TypeScript preview served at /v2/
config/       default.toml display, frame-rate, and build settings
tools/        pack_web_atlas.py — lossless sprite-atlas builder for the web
demos/        latest 41-second gameplay clip, WebP thumb, six gallery stills
docker/       native Pygame CE image and headless compose service
test-runner/  Playwright container that captures demos/gallery screenshots
tests/        config and build-stamp tests
docs/         build/deployment notes and the Livive banner
.github/      CI tests plus the Pages build, smoke-gate, and deploy workflow
```

## License

No `LICENSE` file is currently included in this repository.

-----

[![Mapped by AI-Atlas](https://getaiatlas.com/api/badge/jpeckenpaugh/aom)](https://getaiatlas.com/projects/jpeckenpaugh/aom)
