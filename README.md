# Unspool Dust Archives

> Every forgotten thread still remembers where it was wound.

**Unspool Dust Archives** is a browser-based puzzle game set in a shadowed archive of brass mechanisms and silk-bound memories. Rotate interdependent spools, align each thread with its clasp, and uncover the records sealed in three increasingly intricate chambers.

**GitHub Pages:** Pending — a published Pages site has not been configured or verified yet.

## Features and game modes

- **Three-chamber campaign:** Progress from independent spools to linked and cascading mechanisms. Completing chambers unlocks the next level.
- **Daily Challenge:** Play a deterministic, date-based puzzle. Completed dates, best turns, and streaks are kept in the calendar history.
- **Interactive tutorial:** Learn the board, spool rotation, counters, and hints in a guided practice puzzle.
- **Hints, reset, undo, pause, and continue:** Get a clue, reset the current board, undo rotations, pause play, or resume a saved campaign/daily attempt from the main menu.
- **Progress and collectibles:** Review personal records, campaign unlocks, achievements, and chamber lore.
- **Shareable results:** Share or copy a completion summary.
- **Settings:** Adjust sound and volume, ambient animation, high contrast, and puzzle-board colors. Export or restore a local archive backup.
- **Atmospheric presentation:** Animated dust, archive scenery, procedural sound effects, and brass-themed puzzle visuals.
- **Responsive and accessible controls:** Keyboard-operable buttons, screen-reader status announcements, focus handling, reduced-motion support, and mobile layouts.

Game records, settings, daily history, and saved attempts are stored locally in the browser. They are not synced to an account or server. Use **Settings → Archive Backup** to export or restore local data.

## How to play

Each spool points a silk thread toward one of four directions: North, East, South, or West. Rotate spools clockwise until every thread tip meets its glowing clasp. In later chambers, turning one spool may also turn linked spools.

Use the live **Aligned**, **Turns**, and **Hints** counters to track your attempt. Hints are limited per attempt; fewer turns contribute to better records. Complete campaign chambers to unlock the next chamber and its lore.

### Controls

| Action | Control |
| --- | --- |
| Rotate a focused spool clockwise | Click/tap it, or press **Enter** / **Space** while it is focused |
| Move between controls | **Tab** / **Shift+Tab** |
| Get a clue | Select **Get Hint** |
| Undo the last rotation | Select **Undo Move** |
| Reset the current puzzle | Select **Reset Spools** and confirm |
| Pause or resume | Select **Pause**; press **Esc** from the pause screen to resume |
| Open keyboard help | Select **Controls** in the top-right utility bar |
| Return from the active chamber | Press **Esc** or select the relevant navigation button; attempts are saved locally for continuation |

## Technologies

- HTML5 for the game screens and controls
- CSS3 for the responsive interface, themes, and animated presentation
- Vanilla JavaScript for puzzle logic, progression, settings, audio, and local persistence
- Web Audio API for procedural sound effects
- Browser `localStorage` for local game data

No package manager or build step is required. Google Fonts are requested by the page for Cinzel, Cormorant Garamond, and JetBrains Mono; system font fallbacks are defined in the stylesheet.

## Run locally

1. Download or clone this repository.
2. Open `index.html` in a current desktop or mobile browser.
3. If you prefer serving the static files locally, run a simple HTTP server from the project directory (for example, Python's `http.server`) and open the local address it prints.

The game is a static site: there is no application server, database, or build command.

## Project structure

```text
.
├── index.html
├── README.md
├── css/
│   └── styles.css
└── js/
    ├── achievements.js
    ├── atmosphere.js
    ├── audio.js
    ├── daily.js
    ├── lore.js
    ├── main.js
    ├── puzzle.js
    ├── settings.js
    └── tutorial.js
```

## Credits and project information

- **Project:** G1156 — Unspool Dust Archives
- **Repository:** [github.com/Aniritha27/unspool-dust-archives](https://github.com/Aniritha27/unspool-dust-archives)
- **Typography:** Cinzel, Cormorant Garamond, and JetBrains Mono, loaded from Google Fonts with local fallbacks
- **Audio and visuals:** Procedurally generated in the project using CSS, Canvas, SVG, and the Web Audio API; no external game-audio assets are required

A public playable GitHub Pages URL will be added here once Pages is configured and the deployment is verified.
