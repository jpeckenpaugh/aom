import tomllib
from pathlib import Path

import config
import version_info


def test_default_toml_matches_config():
    toml_path = Path(__file__).resolve().parent.parent / "config" / "default.toml"
    data = tomllib.loads(toml_path.read_text(encoding="utf-8"))

    assert data["display"]["base_screen_width"] == config.BASE_SCREEN_WIDTH
    assert data["display"]["base_screen_height"] == config.BASE_SCREEN_HEIGHT
    assert data["frame_rate"]["native_fps"] == config.FPS
    assert data["frame_rate"]["browser_fps"] == config.BROWSER_FPS
    assert data["frame_rate"]["web_fixed_fps"] == config.WEB_FIXED_FPS


def test_effective_fps_native():
    assert config.effective_fps(60) == 60
    assert config.effective_fps(30) == 30


def test_build_stamp_returns_tuple():
    build_hash, built_at = version_info.build_stamp()
    assert isinstance(build_hash, str) and len(build_hash) > 0
    assert isinstance(built_at, str) and len(built_at) > 0
