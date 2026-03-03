# LCARS Terminal — Design Document

## Overview

A standalone Electron desktop application that functions as a real terminal emulator wrapped in a faithful LCARS (Library Computer Access/Retrieval System) interface inspired by Star Trek: The Next Generation. It is a daily-driver coding terminal that looks like a Starfleet bridge console, with functional data panels and full sound effects.

## Tech Stack

- **Electron** — Desktop app shell
- **xterm.js** + `xterm-addon-fit` — Terminal emulator, auto-sizing
- **node-pty** — Spawns a real shell (zsh on macOS)
- **systeminformation** — Cross-platform system metrics (CPU, memory, processes)
- **simple-git** — Git status and operations
- **Web Audio API** — Low-latency sound effect playback
- **No framework** — Plain HTML, CSS, and JavaScript

## Architecture

Three layers:

1. **Main process (Node.js)** — Spawns PTY, collects system metrics on a timer, reads git status, watches for Claude Code processes. Communicates with the renderer via Electron IPC.
2. **Renderer process (HTML/CSS/JS)** — The LCARS interface. xterm.js terminal connected to the PTY over IPC. All visual chrome, panels, and animations.
3. **Audio layer** — Sound manager using Web Audio API. Plays clips for UI events. Off by default, toggled via panel button.

## Visual Design

### Color Palette (TNG-era)

| Name          | Hex       | Usage                        |
|---------------|-----------|------------------------------|
| Peach/Salmon  | `#FF9966` | Primary bars, elbows         |
| Butterscotch  | `#FFCC66` | Secondary bars, headers      |
| Lilac         | `#CC99CC` | Accent panels, alerts        |
| Periwinkle    | `#9999FF` | Data readouts, highlights    |
| Ice Blue      | `#99CCFF` | Status text, labels          |
| Mars Red      | `#CC6666` | Error states, red alert      |
| White         | `#FFFFFF` | Terminal text default        |
| Deep Black    | `#000000` | Terminal background, gaps    |

### Color Theming

All chrome colors are driven by CSS custom properties and stored in a `theme.json` config file. The app ships with presets:

- **Operations** (default) — Peach, butterscotch, lilac. Iconic TNG bridge.
- **Sciences** — Blues and teals. Stellar cartography.
- **Engineering** — Oranges and reds. Main engineering.
- **Medical** — Blues and greens. Sickbay.

Users can edit `theme.json` directly or cycle presets via a panel button.

```json
{
  "name": "My Custom Theme",
  "elbowPrimary": "#FF9966",
  "elbowSecondary": "#CC99CC",
  "barTop": "#FFCC66",
  "barBottom": "#9999FF",
  "panelText": "#99CCFF",
  "alertColor": "#CC6666",
  "terminalForeground": "#FFFFFF",
  "terminalBackground": "#000000"
}
```

### Typography

- **Antonio** (Google Font) — Primary font for all panel labels and readouts.
- Optional drop-in support for LCARS GTJ or other fan-made LCARS fonts.
- All panel text rendered in ALL CAPS with wide letter-spacing.
- Numbers in panels use monospace variant to prevent layout jitter.

### The LCARS "Elbow"

The defining visual element. A vertical sidebar bar curves into horizontal bars at top and bottom via quarter-circle border-radius. Solid colored blocks with rounded pill-shaped ends. Black gaps between elements create the characteristic cutout look.

### Terminal Area

- Black background, white/green text (configurable via theme).
- Optional subtle CSS scanline overlay for CRT feel.

### Panel Labels — Trek-Style Flavor Text

Mundane system stats are labeled as starship operations:

- CPU Usage → `PROCESSING CORE UTILIZATION`
- Memory → `PRIMARY MEMORY ALLOCATION`
- Git branch → `ACTIVE SUBSPACE CHANNEL`
- Claude status → `NEURAL INTERFACE`
- Directory → `CURRENT SYSTEM PATH`

## Layout

```
┌──────────────────────────────────────────────────────┐
│  LCARS TERMINAL v1.0              [AUDIO] [THEME]  X │
├──────┬───────────────────────────────────────────────┤
│██████│  STARDATE 79125.4                             │
│██    │───────────────────────────────────────────────│
│██ GIT│                                               │
│██    │                                               │
│██    │   [         MAIN TERMINAL AREA          ]     │
│██    │                                               │
│██PROC│                                               │
│██████│───────────────────────────────────────────────│
│██████│  CPU: ████░░ 23%  │  MEM: 4.2G  │  CLAUDE  │
└──────┴───────────────────────────────────────────────┘
```

### Top Header Bar (right of upper elbow)

- **Stardate clock** — Far left. `STARDATE 79125.4` with real time beneath. Updates every second.
- **Theme cycle button** — Far right. Pill-shaped LCARS button.
- **Sound toggle button** — Next to theme. `AUDIO ON` / `AUDIO OFF`.

### Left Sidebar (between elbows)

- **Git status (upper section)**
  - Branch: `ACTIVE SUBSPACE CHANNEL: main`
  - File counts: `MODIFIED: 3 | STAGED: 1 | UNTRACKED: 2`
  - `COMMIT` button — Opens LCARS-styled modal with message input, `ENGAGE` / `CANCEL` buttons. Runs `git add -A && git commit -m "message"`.
  - `TRANSMIT` button — Runs `git push`. Shows progress animation and success/error state.
- **Process monitor (lower section)**
  - Top 3-4 running processes by CPU as horizontal bar segments.
  - `NODE PROCESS ALPHA — 12.4%` style labels.

### Bottom Status Bar (right of lower elbow)

- **System metrics** — CPU and memory as animated horizontal fill bars. `PROCESSING CORE: 23%` and `PRIMARY MEMORY: 4.2G / 16G`.
- **Claude Code status** — Detects `claude` process. Idle: `NEURAL INTERFACE: STANDBY`. Active: `NEURAL INTERFACE: ACTIVE` with pulsing animation. Token counts if readable.
- **Directory readout** — `CURRENT SYSTEM PATH` with file count.

### Update Cadence

Panels refresh on staggered intervals (not all at once) for a living, breathing console feel:
- Stardate: every 1s
- System metrics: every 3s
- Git status: every 10s or on terminal focus
- Processes: every 5s
- Claude status: every 2s

## Startup Sequence

1. **Black screen** — 500ms pause.
2. **Frame draw** — LCARS chrome animates in piece by piece: left elbow → top bar extends right → bottom bar extends right → panels fade in. Each element ~200ms with stagger. Total ~2s.
3. **Boot text** — Terminal area shows scrolling initialization in ice blue:
   ```
   LCARS TERMINAL v1.0 — UNITED FEDERATION OF PLANETS
   INITIALIZING PRIMARY SYSTEMS...
   NEURAL GEL PACK INTERFACE... ONLINE
   SUBSPACE COMM RELAY... ONLINE
   LIBRARY COMPUTER ACCESS... ONLINE
   SYSTEM READY. WELCOME ABOARD.
   ```
4. **Shell ready** — Terminal clears, real shell prompt appears.

## Sound Design

Sounds are off by default, toggled via panel button.

| Event            | Sound                              |
|------------------|------------------------------------|
| App startup      | TNG computer startup chime         |
| Boot text lines  | Soft data processing chirps        |
| Button hover     | Light blip                         |
| Button click     | Classic LCARS beep                 |
| Commit success   | Comm badge chirp                   |
| Push / transmit  | Data transmission warble           |
| Error / failure  | Red alert tone (single, not loop)  |
| Terminal bell    | Bosun whistle                      |
| Toggle panel     | Sliding door whoosh                |

Sounds are short royalty-free recreations or fan-made clips. No copyrighted CBS audio.

## File Structure

```
lcars-terminal/
├── package.json
├── main.js                  # Electron main process
├── preload.js               # IPC bridge
├── renderer/
│   ├── index.html           # LCARS layout
│   ├── css/
│   │   ├── lcars.css        # Core LCARS visual styles
│   │   ├── theme.css        # CSS custom properties for theming
│   │   └── terminal.css     # xterm.js overrides
│   ├── js/
│   │   ├── app.js           # Main renderer entry
│   │   ├── terminal.js      # xterm.js setup and PTY connection
│   │   ├── panels.js        # Panel data updates (metrics, git, etc.)
│   │   ├── audio.js         # Sound manager
│   │   ├── theme.js         # Theme loading and cycling
│   │   └── startup.js       # Boot sequence animation
│   ├── fonts/
│   │   └── Antonio/         # Google Font files
│   └── sounds/
│       ├── startup.mp3
│       ├── beep.mp3
│       ├── chirp.mp3
│       ├── error.mp3
│       ├── whoosh.mp3
│       └── ...
├── themes/
│   ├── operations.json
│   ├── sciences.json
│   ├── engineering.json
│   └── medical.json
└── docs/
    └── plans/
        └── 2026-03-02-lcars-terminal-design.md
```
