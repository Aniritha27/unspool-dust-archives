# G1156: Unspool Dust Archives

A dark, atmospheric 2D puzzle game built step by step with HTML, CSS, and JavaScript across 25 Git commits.

## Current Progress (Commit 2 of 25)

- Initial project structure
- Atmospheric dark archive main menu with layered shelving, volumetric light shafts, floating dust motes, drifting filaments, and subtle pointer parallax
- Title block (`ARCHIVE G1156` / `Unspool Dust Archives`)
- `Start Game` button transitioning into the first playable chamber
- First playable puzzle mechanism: **Brass Spool Alignment Lock** (`js/puzzle.js`)
  - Rotate three brass spools clockwise in 90° steps to align each silk thread with its glowing target clasp
  - Live `Aligned` (`0 / 3` → `3 / 3`) and `Turns` counters plus a glowing horizontal binding thread
  - Victory confirmation (`Seal Unbound`), `Play Again` (shuffled layout), `Reset Spools`, keyboard support, and `Return to Menu` / `Esc`

## Project Structure

```text
Unspool Dust Archives/
├── index.html          # Main entry point, menu, and puzzle chamber markup
├── css/
│   └── styles.css      # Atmospheric styling, archive backdrop, menu UI, and spool puzzle styles
├── js/
│   ├── atmosphere.js   # Canvas dust mote & drifting thread background engine
│   ├── puzzle.js       # Brass spool alignment lock puzzle mechanism
│   └── main.js         # Menu initialization, screen transitions, and puzzle wiring
├── .gitignore
└── README.md
```

## Running Locally

Open `index.html` directly in any modern browser, or serve the folder with a local static server.
