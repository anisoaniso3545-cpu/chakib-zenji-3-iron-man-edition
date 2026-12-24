# Inside AEGIS

The game uses native ES modules and Three.js. The version suffix in a file name usually records the release that introduced the system. Modules with different suffixes run together.

| Start here | Responsibility |
|---|---|
| [main.js](../src/main.js) · [pilot-actions.js](../src/pilot-actions.js) | Game loop, mode transitions and input |
| [suits.js](../src/suits.js) · [hero.js](../src/hero.js) · [motion.js](../src/motion.js) | Suit profiles, character assembly and animation |
| [city.js](../src/city.js) · [buildings.js](../src/buildings.js) · [fracture.js](../src/fracture.js) | City generation and building damage |
| [invasion33.js](../src/invasion33.js) · [defense35.js](../src/defense35.js) | Invasion progression, reinforcements and relay defenses |
| [carrier33.js](../src/carrier33.js) · [altitude36.js](../src/altitude36.js) | Meridian, altitude and collision rules |
| [touch33.js](../src/touch33.js) · [gamepad32.js](../src/gamepad32.js) | Touch and controller input |
| [build.mjs](../scripts/build.mjs) · [embed19.mjs](../scripts/embed19.mjs) | Bundle JavaScript, embed [models](../models/README.md), fonts, textures and notices |

For the reasoning behind these systems and ways to reuse them, see [Design decisions](DECISIONS.md).

## Worked examples

### The same drift response at different frame rates

In [the maneuver controller](../src/aero.js), drift blends toward a target using elapsed simulation time. For a fixed target, the gap left after a step is the old gap multiplied by `exp(−k × dt)`. Here `dt` is in seconds and `k` is the response rate per second.

Suppose the pilot starts with zero drift and holds a target of one. After 100 ms at a response rate of 11 per second, drift reaches `1 − exp(−1.1) ≈ 0.667`. Six equal steps at 60 Hz and twelve at 120 Hz leave the same gap because the exponents add. This comparison assumes the target stays fixed throughout the interval.

### Why the pilot slides along the portal

[Portal contact](../src/altitude36.js) starts in the tilted ring’s local frame. The solver compares penetration through a flat face with penetration through the curved rim and pushes the pilot out along the shorter route. It then projects velocity onto the outward normal.

For an example in local coordinates, let the outward normal be `(0, 1, 0)` and the incoming velocity be `(12, −5, 0)` m/s. The dot product is −5. Removing that component leaves `(12, 0, 0)` m/s. If the pilot is already moving away from the surface, the solver leaves the velocity unchanged. [Airspace tests](../test/airspace36.mjs) approach the portal from both sides.

### How to spot drift on a moving boat

A world-space screenshot can make a good landing look like sliding because the boat moves between frames. Transform the pilot’s foot position back into deck coordinates and compare it with the landing point. [The browser test](../test/altitude36.mjs) measures this distance while the boat travels and checks that the ride does not count as running. [The harbor test](../test/harbor.mjs) also checks that the boat stops carrying the player after separation.

## Local verification

From the repository root, install with `npm ci --ignore-scripts`. No deploy account or API key is needed.

| Command | What it exercises |
|---|---|
| `npm run setup` | Clean dependency install, production build and verification |
| `npm run test:kit` | Generate an isolated game, validate the skill copy, build with the locked dependencies and test overwrite protection |
| `npm run test:kit -- --browser` | Also fly the starter offline, finish the route, restart and test drag steering |
| `npm run build` | Production game and Motion Lab |
| `npm run check` | Model hashes, bundled credits, dependency sources and basic tracked-file checks |
| `npm test` | Simulation and asset checks, including destruction, targeting, suit animation and altitude |
| `npm run test:browser` | Build the release and diagnostics, test the offline game, controls, relay locations, altitude and Credits, then play the generated starter |

Browser tests use Playwright Core. Set `STEEL_BROWSER` to an absolute Chrome or Chromium executable path if Chrome or Edge is outside the default Windows locations. The shared page helper disables pointer lock in tests. Use the regular release to test pointer capture manually.

The supported suite is listed in [scripts/test.mjs](../scripts/test.mjs). Other scripts in `test/` include historical, version-specific benchmarks and capture tools. Some expect earlier builds or extra local fixtures. Outputs go to `artifacts/` for the supported browser suite.

## Hosting

For a static host, copy just `dist/AEGIS.html` to `index.html`. The game runs without the optional trailer. Keep `test/diagnostics.html` local. It exposes testing controls.

The [font helper](../scripts/fonts.mjs) reads the installed WOFF2 files. The game, Motion Lab and the [trailer player](../cloudflare/player.mjs) embed those fonts and their licenses during assembly. Keep the HTML templates free of font binaries. Edit [lab.css](../src/lab.css) and [trailer.css](../cloudflare/trailer.css) for their respective styles.

The optional [Cloudflare adapter](../cloudflare/) can serve a trailer using byte ranges. To use it, place your own fast-start MP4 files named `aegis-ignition.mp4` and `aegis-ignition-av1.mp4` plus `poster-ignition.jpg` under `cloudflare/web-media/`. Update the player metadata and canonical URLs for your host. Run `node cloudflare/prepare.mjs` after building. It generates `cloudflare/public/` and `media.json`. Copy the example configuration locally to supply your own Worker settings. This repository does not deploy automatically.
