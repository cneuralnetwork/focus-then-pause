# Pomodoro Studio

A local-first Pomodoro timer with tasks, custom session lengths, ambient sound, browser alerts, focus view, stats, light/dark themes, and optional local Spotify controls.

## Run The App

No build step is required.

1. Download or clone this project.
2. Open `index.html` in your browser.
3. Use the timer, tasks, and theme toggle directly from the page.

The app stores timer state, session count, theme preference, and tasks in browser `localStorage`, so refreshes should preserve your current state.

## Features

- Custom focus, short break, and long break lengths
- Rain, brown noise, and cafe hum ambient sounds
- Optional browser notifications when a timer ends
- Fullscreen focus view
- Mini floating timer while scrolling
- Daily stats for focused minutes, completed tasks, and focus streak
- Todo list with saved tasks
- Optional local Spotify now-playing and controls

## Optional Spotify Bridge

The Spotify panel needs a small local bridge because a normal static web page cannot directly read or control your desktop Spotify app.

### Requirements

- Spotify desktop app running locally
- Python 3
- Linux with MPRIS support
- `playerctl`

Install `playerctl` if needed:

```bash
# Fedora
sudo dnf install playerctl

# Ubuntu / Debian
sudo apt install playerctl

# Arch
sudo pacman -S playerctl
```

Start Spotify, then run the bridge from the project folder:

```bash
python3 spotify_bridge.py
```

Keep that terminal process running while the app is open. The app polls:

```text
http://127.0.0.1:4317/now-playing
```

If your Spotify player name is different, pass it explicitly:

```bash
python3 spotify_bridge.py --player spotify
```

## Files

- `index.html` - app markup
- `style.css` - layout, themes, and visual design
- `script.js` - timer, tasks, storage, sounds, and Spotify UI logic
- `spotify_bridge.py` - optional local Spotify bridge
- `favicon.svg` - browser tab icon

## Troubleshooting

If Spotify shows `Bridge offline`, make sure `python3 spotify_bridge.py` is still running.

If it says `No track detected`, make sure Spotify is open and playing or paused with a track loaded.

If the timer sound does not play, click a button in the app first. Browsers require user interaction before Web Audio can play.

## Privacy

Everything runs locally. Tasks and timer state stay in your browser storage. The Spotify bridge only listens on `127.0.0.1`.
