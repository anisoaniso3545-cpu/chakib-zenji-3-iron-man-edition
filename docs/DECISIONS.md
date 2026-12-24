# Design decisions you can reuse

Start with the behavior you want to keep. Each section pairs a change with a way to catch a regression. See [Inside AEGIS](ENGINE.md) for the module map, calculations and test setup.

## Ship a game that opens offline

The [build](../scripts/build.mjs) puts the game, worker code, textures, fonts and notices into one HTML file. This removes runtime fetches at the cost of a larger initial download. For a smaller game, follow Motion Lab's example in the build script. Give [`embed19`](../scripts/embed19.mjs) just the model keys your scene needs and await `prepare19()` before constructing meshes from compressed data.

Open the result from disk. The [release test](../test/release34.mjs) checks the bytes Chromium actually loaded, records HTTP requests and rejects leaked debug controls. A smaller game can reuse those assertions with its own start screen. Keep the [license](../LICENSE) and [visible credits](../CREDITS.md) in the new distribution.

## Choose an export format by how you draw the model

| Use case | Implementation | What to preserve |
|---|---|---|
| Rigid parts with named joints or materials | [GLB reader](../src/assets19.js) | It flattens node transforms into triangles and caches shared geometry. Clone before editing vertices. Skinning and animation channels need a different loader. |
| Many copies of a moving object | [Fleet exporter](../models/generators/fleet33.py) and [runtime decoder](../src/fleet33-loader.js) | The decoder caches packed arrays by type and detail level. Keep the part IDs, quantization and index width in sync with the exporter. [Fleet tests](../test/fleet33.mjs) check dimensions, channels, normals and draw counts. |

For a new GLB, register its key in the reader and include it in the appropriate build. Check the decoded part names and bounds. A missing key can silently yield an empty array. Update the [manifest](../models/manifest.json) for changed GLB or Blender files after inspecting the export. [Verification](../scripts/verify.mjs) checks the digest but cannot tell if a pivot moved.

## Keep the rig stable across suits

[Titan](../src/titan19.js) batches parts by pivot, reads `joint__track__detail` from node names and uses numeric material names as palette slots. The runtime mirrors positive-X limb parts, including normals and winding. Export one side for those parts. For another colorway, start with [suit finishes](../src/suits.js).

For another action, [bake the motion curves](../models/generators/motion32.py) and sample them by normalized action phase in the [pose mixer](../src/motion32.js). This lets the same gesture follow different action durations. Check contacts and release frames in Motion Lab. The [motion tests](../test/motion32.mjs) measure palm travel and aim through transitions that can look fine in a still pose.

## Size collision steps to the fastest movement

Use meters, seconds and Y up. The pilot faces local −Z. The [game loop](../src/main.js) caps elapsed simulation time after a stall and subdivides pilot motion, with shorter steps near rides. Animation and rendering run outside that inner loop. Applying a full frame's input delta in every substep would multiply it on slow frames.

When adding an obstacle, connect it to `trace` and honor the nearest hit distance and query radius. Pilot movement sweeps several heights, projects out inward speed, then tests the remaining slide against corners. Passive contact can scuff a wall without cutting through it. Test fast approaches from both sides as in [airspace](../test/airspace36.mjs). For an opening, compare visible triangles and collision rays as in the [launch tunnel](../test/tower20.mjs).

## Separate a ride from a walk

The [harbor](../src/harbor.js) checks support afresh each frame, moves the contact point with the deck, and rejects jumps at route boundaries. Pass the resulting displacement to [foot locks](../src/motion.js) and [distance tracking](../src/stats.js). Otherwise an idle rider can slide or earn running distance. Check [launching and losing support](../test/harbor.mjs) and [riding without input](../test/altitude36.mjs).

## Open the hole before adding cracks

During a beam sweep, [buildings](../src/buildings.js) swap the original triangle mask and the cut shell together. [Fracture geometry](../src/fracture.js) keeps the surviving façade's `skinUVW` coordinates, including the texture layer. Bevels and cracks can wait. A second hit can arrive while that detail is still queued.

Probe a surviving window and the hole **on the impact frame**, during refinement and after the camera switches detail levels. [Façade tests](../test/facade32.mjs) check the visible surface and collision opening. [Queue tests](../test/destruction-queue.mjs) replay hits at different intervals, compare settled geometry and verify reset clears pending work.

## Measure the cost of a change

At 60 Hz a frame has about 16.7 ms for all work. The building scheduler reduces its work allowance after expensive hits. Refinement checks elapsed time between batches of work, so one expensive operation can still overrun a frame.

Compare runs on the same hardware, browser, resolution, quality and adaptive scaling settings. The [browser suite](../scripts/test.mjs) writes Invasion frame samples to `artifacts/release/report.json` by default. Compare canvas dimensions, p95 and worst frame time alongside FPS. To measure a collapse, also replay the same impacts in the local diagnostics build and inspect `window.pilot.blocks.backlog` until it drains. The launch sample alone cannot measure that workload.
