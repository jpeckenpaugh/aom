"""Browser-only demo bridge for INDEX embedding.

The template page (``default-browserfs.tmpl``) exposes
``window.ageOfMycology``. That JS wrapper writes a one-word request to
``window.__AOM_DEMO_REQUEST__`` ("start" / "stop"); this module consumes it on
the game loop and drives the existing AutoGuide automation. It also publishes a
small JSON snapshot to ``window.__AOM_EMBED_STATE__`` every frame so JS can read
state without a Python RPC. Everything is a no-op in native builds.
"""

import json

from game_platform import WEB_BUILD, browser_window


def resolve_window(window=None):
    if window is not None:
        return window
    if not WEB_BUILD:
        return None
    try:
        return browser_window()
    except Exception:
        return None


def snapshot(game):
    """Minimal JSON-safe state. Missing fields degrade to safe defaults."""
    return {
        "booted": True,
        "title": bool(getattr(game, "title_screen", False)),
        "autoplay": str(getattr(game, "auto_guide_speed_mode", "Off") or "Off")
        if getattr(game, "auto_guide_enabled", False)
        else "Off",
        "demo": bool(getattr(game, "auto_guide_enabled", False)),
        "phase": str(getattr(game, "phase", "") or ""),
        "lumens": int(getattr(game, "lumen_count", 0) or 0),
        "growth": int(getattr(game, "growth_state", 0) or 0),
    }


def publish(game, window=None):
    window = resolve_window(window)
    if window is None:
        return None
    state = snapshot(game)
    try:
        window.__AOM_EMBED_STATE__ = json.dumps(state)
    except Exception:
        return state
    return state


def consume_request(game, window=None):
    """Apply at most one pending start/stop request. Returns the request used."""
    window = resolve_window(window)
    if window is None:
        return ""
    try:
        request = str(getattr(window, "__AOM_DEMO_REQUEST__", "") or "")
    except Exception:
        return ""
    if not request:
        return ""
    try:
        window.__AOM_DEMO_REQUEST__ = ""
    except Exception:
        pass
    try:
        if request == "start":
            if getattr(game, "title_screen", False):
                # Leave the title seamlessly; AutoGuide is enabled once the
                # fade hands control to gameplay (see update()).
                game.start_game()
                game._web_demo_start_pending = True
            else:
                game.stop_auto_guide()
                game.start_auto_guide("Slow")
                game._web_demo_start_pending = False
        elif request == "stop":
            game._web_demo_start_pending = False
            game.stop_auto_guide()
    except Exception:
        return request
    return request


def update(game, window=None):
    window = resolve_window(window)
    if window is None:
        return None
    consume_request(game, window)
    if getattr(game, "_web_demo_start_pending", False) and not getattr(game, "title_screen", False):
        try:
            game.stop_auto_guide()
            game.start_auto_guide("Slow")
        except Exception:
            pass
        game._web_demo_start_pending = False
    return publish(game, window)
