#!/usr/bin/env python3
"""Local Spotify bridge for the Pomodoro app.

This server reads the desktop Spotify player through playerctl/MPRIS and exposes
small JSON endpoints on 127.0.0.1 so index.html can poll it from the browser.
"""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from typing import Any
from urllib.parse import urlparse


DEFAULT_HOST = "127.0.0.1"
DEFAULT_PORT = 4317
DEFAULT_PLAYER = "spotify"


class PlayerctlError(RuntimeError):
    pass


def run_playerctl(player: str, args: list[str], *, required: bool = True) -> str:
    if not shutil.which("playerctl"):
        raise PlayerctlError("playerctl is not installed")

    command = ["playerctl", "-p", player, *args]
    try:
        result = subprocess.run(
            command,
            capture_output=True,
            check=False,
            text=True,
            timeout=2,
        )
    except subprocess.TimeoutExpired as exc:
        raise PlayerctlError("playerctl timed out") from exc

    output = result.stdout.strip()
    error = result.stderr.strip()

    if result.returncode != 0:
        if required:
            raise PlayerctlError(error or output or "Spotify is not available")
        return ""

    return output


def metadata_value(player: str, key: str) -> str:
    return run_playerctl(player, ["metadata", key], required=False)


def parse_int(value: str) -> int | None:
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return None


def parse_float(value: str) -> float | None:
    try:
        return float(value)
    except (TypeError, ValueError):
        return None


def unavailable(message: str, player: str) -> dict[str, Any]:
    return {
        "available": False,
        "player": player,
        "status": "Unavailable",
        "message": message,
        "title": "",
        "artist": "",
        "album": "",
        "art_url": "",
        "position_ms": None,
        "length_ms": None,
    }


def get_now_playing(player: str) -> dict[str, Any]:
    if not shutil.which("playerctl"):
        return unavailable("Install playerctl to read local Spotify.", player)

    try:
        status = run_playerctl(player, ["status"])
    except PlayerctlError as exc:
        return unavailable(str(exc), player)

    title = metadata_value(player, "xesam:title")
    artist = metadata_value(player, "xesam:artist")
    album = metadata_value(player, "xesam:album")
    art_url = metadata_value(player, "mpris:artUrl")
    length_us = parse_int(metadata_value(player, "mpris:length"))
    position_seconds = parse_float(run_playerctl(player, ["position"], required=False))

    return {
        "available": True,
        "player": player,
        "status": status or "Unknown",
        "is_playing": status.lower() == "playing",
        "title": title,
        "artist": artist,
        "album": album,
        "art_url": art_url,
        "position_ms": round(position_seconds * 1000) if position_seconds is not None else None,
        "length_ms": round(length_us / 1000) if length_us is not None else None,
    }


def send_control(player: str, action: str) -> dict[str, Any]:
    actions = {
        "play": "play",
        "pause": "pause",
        "play-pause": "play-pause",
        "next": "next",
        "previous": "previous",
    }

    command = actions.get(action)
    if not command:
        raise ValueError(f"Unsupported action: {action}")

    run_playerctl(player, [command])
    return get_now_playing(player)


class SpotifyBridgeHandler(BaseHTTPRequestHandler):
    player = DEFAULT_PLAYER

    def log_message(self, format: str, *args: Any) -> None:
        return

    def end_headers(self) -> None:
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def send_json(self, status_code: int, payload: dict[str, Any]) -> None:
        body = json.dumps(payload).encode("utf-8")
        self.send_response(status_code)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self) -> None:
        self.send_response(204)
        self.end_headers()

    def do_GET(self) -> None:
        path = urlparse(self.path).path

        if path == "/health":
            self.send_json(200, {"ok": True, "player": self.player})
            return

        if path == "/now-playing":
            self.send_json(200, get_now_playing(self.player))
            return

        self.send_json(404, {"error": "Not found"})

    def do_POST(self) -> None:
        path = urlparse(self.path).path

        if path != "/control":
            self.send_json(404, {"error": "Not found"})
            return

        length = int(self.headers.get("Content-Length", "0"))
        raw_body = self.rfile.read(length) if length else b"{}"

        try:
            body = json.loads(raw_body.decode("utf-8"))
            action = str(body.get("action", ""))
            self.send_json(200, send_control(self.player, action))
        except (json.JSONDecodeError, ValueError) as exc:
            self.send_json(400, {"error": str(exc)})
        except PlayerctlError as exc:
            self.send_json(503, unavailable(str(exc), self.player))


def main() -> None:
    parser = argparse.ArgumentParser(description="Local Spotify bridge for the Pomodoro app.")
    parser.add_argument("--host", default=DEFAULT_HOST)
    parser.add_argument("--port", default=DEFAULT_PORT, type=int)
    parser.add_argument("--player", default=DEFAULT_PLAYER)
    args = parser.parse_args()

    SpotifyBridgeHandler.player = args.player
    server = ThreadingHTTPServer((args.host, args.port), SpotifyBridgeHandler)

    print(f"Spotify bridge running at http://{args.host}:{args.port}")
    print(f"Using playerctl player: {args.player}")
    print("Open index.html and keep this process running.")

    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\nStopping Spotify bridge.")
    finally:
        server.server_close()


if __name__ == "__main__":
    main()
