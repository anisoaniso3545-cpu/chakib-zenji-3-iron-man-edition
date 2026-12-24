<p align="center">
  <a href="https://aegis.mnimiy.com"><img src="docs/media/banner.svg" width="100%" alt="AEGIS. Fly, fight and destroy."></a>
</p>

<h3 align="center">A destructible city and a pair of rocket boots.</h3>

<p align="center">
  <a href="src/main.js"><img alt="JavaScript" src="https://img.shields.io/badge/JavaScript-182439?style=flat-square&amp;logo=javascript&amp;logoColor=F7DF1E"></a>
  <a href="src/view.js"><img alt="Three.js" src="https://img.shields.io/badge/Three.js-182439?style=flat-square&amp;logo=threedotjs"></a>
  <a href="src/index.html"><img alt="HTML" src="https://img.shields.io/badge/HTML-182439?style=flat-square&amp;logo=html5&amp;logoColor=FF865F"></a>
  <a href="src/style.css"><img alt="CSS" src="https://img.shields.io/badge/CSS-182439?style=flat-square&amp;logo=css&amp;logoColor=AC9AFF"></a>
  <a href="models/generators/"><img alt="Python" src="https://img.shields.io/badge/Python-182439?style=flat-square&amp;logo=python&amp;logoColor=8DCAFF"></a>
  <a href="models/"><img alt="Blender" src="https://img.shields.io/badge/Blender-182439?style=flat-square&amp;logo=blender&amp;logoColor=FFAE54"></a>
</p>

<p align="center">
  <strong>JavaScript</strong> runs the game in your browser. <strong>Three.js</strong> renders the city with WebGL.<br>
  <strong>Python</strong> scripts build models and animations in <strong>Blender</strong>. The menus and HUD use <strong>HTML and CSS</strong>.
</p>

<p align="center">
  <a href="https://aegis.mnimiy.com"><strong>Play AEGIS ↗</strong></a> &nbsp; · &nbsp;
  <a href="#run-it-locally">Quick start</a> &nbsp; · &nbsp;
  <a href="#build-with-an-agent">Agent quick start</a> &nbsp; · &nbsp;
  <a href="#flight-math">Flight math</a> &nbsp; · &nbsp;
  <a href="#development-guide">Development</a> &nbsp; · &nbsp;
  <a href="src/">Source code</a> &nbsp; · &nbsp;
  <a href="models/">3D models</a> &nbsp; · &nbsp;
  <a href="#credits">Credits</a>
</p>

[![Titan in the suit hangar](docs/media/hangar.jpg)](https://aegis.mnimiy.com)

Pick a suit. Hold **W + Shift** to launch from the tower. Thread the bridge cables, skim the harbor and touch down on a moving boat. Head above the clouds to find Meridian. Take out a rotor and watch the deck tilt under your feet.

| Free flight · Harbor | Meridian · Above the skyline |
|:---:|:---:|
| ![A moving boat at sunset](docs/media/harbor.jpg) | ![Meridian above the cloud deck](docs/media/meridian.jpg) |
| **Invasion · Street level** | **Invasion · Portal** |
| ![A capital ship passing between buildings](docs/media/fleet.jpg) | ![Approaching the rift](docs/media/rift.jpg) |

In **Invasion**, follow the beams to find the relays shielding the central tower. As the shield returns, watch the skyline for fresh relays. Close the rift to cut off reinforcements.

Press **H** in the hangar for controls and flight tricks.

## Run it locally

Use Git, [Node.js 24 with npm](.github/workflows/check.yml) and a browser with WebGL 2. Blender is optional. For a smaller project with just the pilot and a new flight course, [skip to the starter](#make-your-own-game).

```sh
git clone --depth 1 https://github.com/Mnilax/aegis.git
cd aegis
npm run setup
npm start
```

`setup` replaces local dependencies using the lockfile with install scripts disabled, builds the game and Motion Lab, then verifies the output. For later edits, run `npm run build` and refresh the browser.

Open [the game](http://127.0.0.1:4173/) or [Motion Lab](http://127.0.0.1:4173/lab). To play offline, open `dist/AEGIS.html` directly. It embeds the game code, audio, fonts, textures and meshes. The second file, `dist/Motion Lab.html`, lets you step through suit animations frame by frame.

| Input | Action |
|---|---|
| **W A S D** + mouse | Move and steer |
| **Space** / **C** | Lift off and climb / descend and land |
| **Shift** / **F** | Boost / toggle flight |
| **LMB** / **RMB** | Pulse / beam |
| **7** / **G** / **Home** | Meridian / Northstar Pier / tower |
| **H** | Open the manual, including Credits under System |

Touch controls appear on supported phones. Use the left thumb to move and swipe on the right to steer.

## Build with an agent

Use [AGENTS.md](AGENTS.md) with any coding assistant. Codex users can open this checkout and invoke [`$aegis-dev`](.agents/skills/aegis-dev/SKILL.md) from the project. The skill and the game sources live together. No global installation is required.

**Copy this into a coding agent to start a new game**

> Clone https://github.com/Mnilax/aegis with Git into a fresh folder. Read AGENTS.md and .agents/skills/aegis-dev/SKILL.md. Generate a separate Sky Relay project in a new sibling folder. Make the course easier by slowing the pilot and widening the gates. Build it, test it offline, and give me the playable file and the changed files. Keep it local.

### Make your own game

[![Sky Relay, a standalone flight course built with the AEGIS pilot](docs/media/sky-relay.jpg)](examples/sky-relay/)

**Sky Relay** gives you the animated Titan pilot, a sunset harbor, a scored flight course and keyboard and touch controls. The generator copies the required source modules, meshes, animation clips, notices, build scripts and lockfile. You can move the finished project away from this checkout.

From the AEGIS root, even before installing dependencies, run the following commands with Node.js 24 and npm. Choose a directory that does not exist.

```sh
npm run create-game -- ../my-game
cd ../my-game
npm run setup
npm start
```

Open [Sky Relay](http://127.0.0.1:4174/) or `dist/index.html`. Edit [course.js](examples/sky-relay/course.js) in **your generated folder** for the route, suit and speed. Change [game.js](examples/sky-relay/game.js) for the rules. Run `npm run build` and `npm test` after edits. With Chrome or Chromium, `npm run test:browser` flies the course offline and saves screenshots in `artifacts/starter/`.

### Extend AEGIS or reuse specific parts

| Goal | Start here |
|---|---|
| Keep the full city, destruction and traffic | Use the [full setup](#run-it-locally) in your own checkout. Ask your agent to trace one change from the [module map](docs/ENGINE.md) to a test. |
| Reuse the pilot or a building | Browse the [Blender sources and GLBs](models/). Read [how the game assembles meshes, pivots and motion](docs/DECISIONS.md) before changing an export. |
| Bring the skill to an existing project | From the AEGIS root run `npm run install-skill -- ../existing-project`. This adds only `.agents/skills/aegis-dev/` there and refuses to replace an existing skill. |

Keep the [license and credit links](CREDITS.md) with your work. The generated game includes both.

## Flight math

Land on a moving boat and let go of the controls. Your position changes as the boat crosses the harbor, but your running distance stays put. The game tracks where your feet are relative to the deck.

| What you see | Calculation | Why it matters |
|---|---|---|
| [Airspeed](src/main.js) | `round(3.6 × √(vx² + vy² + vz²))` | A vertical climb counts toward speed. At 18 m/s forward and 24 m/s up, the display reads **108 km/h**. |
| [A barrel roll](src/aero.js) | `s = u²(3 − 2u)`, then `turns = 0.2u + 0.8s` | The suit rolls fastest in the middle. It turns **63°** in the first quarter of the roll and reaches **180°** halfway through. |
| [A moving deck](src/harbor.js) | `local = inverse(M₀) × foot`, then `foot′ = M₁ × local` | The old deck transform converts the contact point to local coordinates. The new transform carries that point through translation and rotation. |
| [A glancing hit on the rift](src/altitude36.js) | `v′ = v − min(0, v · n) n` | The game cancels only the inward component of velocity along the outward unit normal `n`. The pilot can slide along the rim or fly away. |

Here `u` is elapsed time divided by the roll duration, clamped to [0, 1]. The roll direction sets the sign. [Follow the calculations in the engine](docs/ENGINE.md#worked-examples).

## Development guide

[![Build and verify](https://github.com/Mnilax/aegis/actions/workflows/check.yml/badge.svg?branch=main)](https://github.com/Mnilax/aegis/actions/workflows/check.yml) [![License](https://img.shields.io/badge/License-AEGIS_Attribution-86DEEA?style=flat-square)](LICENSE)

| If you change… | Start here | Check the result |
|---|---|---|
| Suit animation | [Blender motion scene](models/blender/v32/motion/AEGIS-Motion.blend) → [clip exporter](models/generators/motion32.py) → [pose mixer](src/motion32.js) | [Motion tests](test/motion32.mjs) check that the arm moves and blend weights stay in range. Step through the pose in Motion Lab. |
| Building damage | [Buildings](src/buildings.js) → [fracture geometry](src/fracture.js) | [Façade tests](test/facade32.mjs) check that surviving windows keep their texture coordinates. [Reset tests](test/destruction-queue.mjs) compare restored triangle indices against the original mesh. |
| Moving platforms | [Harbor simulation](src/harbor.js) → [player movement](src/main.js) | [Deck tests](test/harbor.mjs) check that the pilot stays anchored while riding and moves independently after stepping off. |
| Offline packaging | [Asset embedding](scripts/embed19.mjs) → [build](scripts/build.mjs) | [Release tests](test/release34.mjs) open the finished HTML in Chromium and flag external requests and page errors. |

Run `npm test` for simulation checks and `npm run test:browser` for browser tests. See [the engine guide](docs/ENGINE.md) for browser setup and [the model library](models/) for editable scenes and game exports.

[Contributing](.github/CONTRIBUTING.md) · [Security](.github/SECURITY.md) · [Hosting](docs/ENGINE.md#hosting)

## Credits

**[AEGIS](https://github.com/Mnilax/aegis) by [Mnilax](https://x.com/mnilax)**

You can use, modify and sell the original code and models under the [AEGIS Attribution License](LICENSE). Keep the license with distributed files and credit the project and author with both links in your Credits and any end titles. See [the ready-to-copy credit and third-party notices](CREDITS.md).
