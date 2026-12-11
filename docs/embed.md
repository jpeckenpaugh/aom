# Embed / INDEX control API

The Pygbag page exposes a small control hook for ticker/embed pages. It drives
the game's existing **Auto Guide** ("Auto Play" in Options) — no new AI and no
scripted gameplay.

```js
await window.ageOfMycology.control.startDemo();
window.ageOfMycology.control.getState();
window.ageOfMycology.control.stopDemo();
```

## Shape

```js
window.ageOfMycology = {
  version: "1.0.0",
  control: {
    getState(): State,                 // sync, always safe
    startDemo(opts?): Promise<{ok, state, alreadyRunning?}>,
    stopDemo(reason?): {ok, wasActive, state},
  },
  // flat aliases: getState(), startDemo(), stopDemo()
}
```

`State` comes from the Python bridge (`AoM/web_embed.py`) and is published to
`window.__AOM_EMBED_STATE__` every game frame:

```js
{
  game: "ageOfMycology", version, bridge: true, booted: true,
  demoActive,                  // true after startDemo() until stopDemo()/input
  title,                       // title screen still up
  demo,                        // AutoGuide enabled
  autoplay,                    // "Off" | "Slow" | "Fast"
  phase, lumens, growth,
}
```

Before the bridge is ready, `getState()` returns
`{ booted: !!window.__AOM_LOADED__, bridge: false, demoActive, autoplay: "unknown", note: ... }`.

## Start / stop behaviour

- `startDemo()` waits up to 45 s for the Pyodide/Pygbag bridge. If the title
  screen is showing it calls the game's normal `start_game()`; once gameplay
  begins it turns on Auto Guide at `Slow` speed (the reliability of Python state
  beats synthetic key events).
- `stopDemo()` turns Auto Guide off and leaves the game running and playable.
- Real keyboard or pointer input stops the demo. Auto Guide also stops itself
  through the game's own `note_manual_activity()` path.
- Link-layer hook: the wrapper writes `__AOM_DEMO_REQUEST__ = "start" | "stop"`;
  Python consumes it in `Game.update()` via `update_web_embed(self)`.

## Events

`window` receives `"ageOfMycology:event"` with
`{ game: "ageOfMycology", type, at, ... }`:

| type | when | extra |
| --- | --- | --- |
| `ready` | Python state bridge first publishes | `state` |
| `demo:start` | Auto Guide confirmed running | `autoplay`, `state` |
| `demo:stop` | API or real input stops the demo | `reason` (`api`/`user-input`/`game`/custom) |
| `score` | `lumens` count changes during a demo | `score`, `phase`, `autoplay` |

Age of Mycology has no win/lose or scoreboard signal in the web runtime, so
`score` is the lumen counter; there is no combat result event to bridge. Haptics
should map to `demo:start` / `demo:stop` / `score` only.

## Caveat

`window.__AOM_EMBED_STATE__` is written by Python each frame. If the bundle is
served from an older build without `AoM/web_embed.py`, `getState()` reports
`bridge: false` and `startDemo()` resolves `{ok:false, error}` after a timeout
instead of guessing at key sequences.

## Tests

```sh
uv run pytest -v
```

`tests/test_web_embed.py` covers request consumption, title→gameplay handoff,
stop, JSON safety, and the native no-op path. The Pages workflow also runs a
headless-Chromium boot smoke gate.
