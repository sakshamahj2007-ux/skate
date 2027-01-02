# SKATE CATS: APEX

A browser-based 3D skateboarding game built with Three.js. The project keeps a simple static entry point while separating markup, styling and gameplay code by language.

## Project structure

```text
.
├── index.html                 # HTML entry point and interface markup
├── styles.css                 # All custom CSS styling and responsive rules
├── src/
│   └── game.js                # Three.js scene, physics, controls and game systems
├── scripts/
│   └── check-inline-js.mjs    # JavaScript syntax validation helper
└── .github/
    └── workflows/
        └── validate.yml       # Automated syntax validation on pushes and PRs
```

The HTML loads `styles.css` and `src/game.js`. Three.js is imported as an ES module through the import map in `index.html`.

## Run

Open `index.html` through a local static web server (recommended) or GitHub Pages. The game imports Three.js from jsDelivr and uses Google Fonts, so the first load requires an internet connection.

For a quick local server with Python:

```bash
python -m http.server 8000
```

Then visit http://localhost:8000.

## Modes

- **Bot Race** — race three AI riders through a 1,020 m obstacle course.
- **Sunset Plaza** — free skate in the enclosed skatepark.
- **Apex Bowl Park** — a second free-skate venue with a deep transition bowl, quarter-pipes, banks, stairs, hubbas and grind rails.
- **Neon Rooftop** — elevated decks, transfer ramps, neon rails and a technical street section.
- **2P Split-Screen** — local two-player skate session.

## Controls

| Action | Player 1 | Player 2 |
|---|---|---|
| Move / carve | W A S D | Arrow keys |
| Ollie | Space | Enter / Numpad 0 |
| Kickflip | Q | J |
| 360 Shuvit | E | K |
| Backflip grab | F | L |
| Hardflip | G | U |
| Manual / nose manual | Z / X | — |
| Pump / crouch | Shift | Right Shift |
| Camera | C | — |
| Photo mode | P | — |
| Hitbox debug | H | — |
| Reset rider | R | — |
| Pause | Esc | — |

Touch controls are available on touch-first devices.

## Systems

- Fixed-step 120 Hz rider simulation with buffered ollies and collision registries.
- Curved quarter-pipe contact with analytic surface velocity, natural coping release, ramp-normal ollie impulse and crouch pumping.
- Swept landing capture, impact compression, slope-projected gravity and full 3D rail-grind projection.
- Skatepark geometry, ramps, quarter-pipes, rails, ledges and obstacles.
- Trick chains (kickflip, 360 shuvit, backflip grab and hardflip), balance/grind state, race sectors, lane-aware AI opponents and split-screen.
- Procedural surface/deck textures, fur-shell cat rigs, shadows, sunset sky and audio synthesis.
- Persistent local profile for rider appearance, deck, difficulty, realism, camera, audio and best race time.
- Adaptive render resolution, focus-loss input clearing and WebGL context recovery.

## Upgrade notes

- Apex Bowl Park adds a second skateable layout with transition and street obstacles.
- Race opponents now steer between lanes instead of following fixed straight-line paths.
- Hardflip is available in the air with G (Player 1) or U (Player 2).
- Career missions track podiums, race wins, score targets and best-combo targets across the plaza, bowl and rooftop. Rewards and mission completions persist in the player profile.
- Air steering and surface-dependent rolling grip improve control on ramps and flat concrete.
- Physics regression checks validate quarter-pipe derivative math, ramp attachment, swept landings, 3D rail contact and impact response.

## Performance notes

The renderer caps device pixel ratio and dynamically adjusts render resolution when sustained frame rate is low or high. For consistent testing, compare the same browser, window size and graphics settings. The realism slider remains available for manual quality control.

## Development branch

The APEX upgrade work is being developed on `upgrade/apex-realistic-2.0`. The `main` branch is intentionally left untouched until the upgrade is tested and reviewed.

## Current verification status

The changes in this branch have been committed to GitHub, but a full browser-based gameplay pass across desktop, mobile and split-screen hardware is still required before calling the build release-ready.
