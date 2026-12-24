# Sky Relay

Fly Titan through a course over the water. Each gate you clear adds a point. Steer with WASD, the arrow keys or a drag. Press Space to fly and R to reset.

## Get a working project

If you are browsing this template inside AEGIS, run `npm run create-game -- ../my-game` from the AEGIS root and enter the new directory. The generator brings in the pilot, animation clips, GLBs, license and dependency lock.

In the generated project, use Node.js 24 with npm.

```sh
npm run setup
npm start
```

Open [the course](http://127.0.0.1:4174/) or double-click `dist/index.html`. The built file runs offline. The source template needs the build step.

## Make it yours

Change `speed` in [course.js](course.js) to slow the approach. Add a gate at a distance beyond the last gate, or move one sideways. Each row is `[right, up, distance]` in meters. Set `suit` to an index in the generated project's `src/suits.js`. For a different goal, change scoring and the finish condition in [game.js](game.js).

Run `npm run build` followed by `npm test` and refresh the browser. Check both hits and misses and restart after finishing. The tests check data and packaging. Play the course to judge whether the turns feel fair.

With a local Chromium browser, run `npm run test:browser` to rebuild and play offline. Set `STEEL_BROWSER` to the browser executable if needed. The test predicts the score for a straight flight from your gate positions, tests restart and steering, and saves screenshots under `artifacts/starter/`. If you change how points work, update [the expected score](browser.mjs) too.

## Credits

**[AEGIS](https://github.com/Mnilax/aegis) by [Mnilax](https://x.com/mnilax)**

This adaptation uses the AEGIS pilot, rig and animations in a standalone gate race. Keep the included AEGIS license and visible credit links, preserve the embedded notices and describe your own changes. [Three.js](https://github.com/mrdoob/three.js) uses the MIT license. The [sky](https://polyhaven.com/a/kloofendal_48d_partly_cloudy_puresky) comes from Poly Haven under CC0.
