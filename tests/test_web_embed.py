"""Unit tests for the browser-only INDEX bridge (no pygame window needed)."""

import json
from types import SimpleNamespace

import web_embed


class FakeGame:
    def __init__(self, title=True):
        self.title_screen = title
        self.auto_guide_enabled = False
        self.auto_guide_speed_mode = "Off"
        self.phase = "explore"
        self.lumen_count = 0
        self.growth_state = 0
        self.player = SimpleNamespace(location="Title" if title else "Cave")
        self.calls = []

    def start_game(self):
        self.calls.append("start_game")
        self.title_screen = True  # transition still on the title screen
        self.title_exiting = True

    def stop_auto_guide(self):
        self.calls.append("stop_auto_guide")
        self.auto_guide_enabled = False
        self.auto_guide_speed_mode = "Off"

    def start_auto_guide(self, speed="Slow"):
        self.calls.append("start_auto_guide")
        self.auto_guide_enabled = True
        self.auto_guide_speed_mode = speed


class FakeWindow:
    pass


def test_start_on_title_requests_start_game_then_autoguide_after_fade():
    window = FakeWindow()
    game = FakeGame(title=True)
    window.__AOM_DEMO_REQUEST__ = "start"

    web_embed.update(game, window)
    assert "start_game" in game.calls
    assert game._web_demo_start_pending is True
    assert window.__AOM_DEMO_REQUEST__ == ""
    # Still on title: AutoGuide must wait for gameplay.
    assert game.auto_guide_enabled is False

    game.title_screen = False
    web_embed.update(game, window)
    assert game.auto_guide_enabled is True
    assert game.auto_guide_speed_mode == "Slow"
    assert game._web_demo_start_pending is False

    state = json.loads(window.__AOM_EMBED_STATE__)
    assert state["demo"] is True
    assert state["autoplay"] == "Slow"


def test_stop_request_disables_autoguide_and_publishes_off():
    window = FakeWindow()
    game = FakeGame(title=False)
    game.start_auto_guide("Slow")
    window.__AOM_DEMO_REQUEST__ = "stop"

    web_embed.update(game, window)
    assert game.auto_guide_enabled is False
    state = json.loads(window.__AOM_EMBED_STATE__)
    assert state["demo"] is False
    assert state["autoplay"] == "Off"


def test_snapshot_is_json_safe_and_tolerates_missing_attributes():
    game = SimpleNamespace()
    state = web_embed.snapshot(game)
    assert state["booted"] is True
    assert state["title"] is False
    assert state["lumens"] == 0
    json.dumps(state)


def test_native_build_without_window_is_a_noop():
    game = FakeGame(title=False)
    assert web_embed.update(game, window=None) is None
