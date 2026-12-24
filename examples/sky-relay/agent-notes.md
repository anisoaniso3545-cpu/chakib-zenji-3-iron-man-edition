# Working on Sky Relay

This is a standalone Three.js game derived from AEGIS. Use Node.js 24 with npm. From this project's root, run `npm run setup` once, then `npm start`. Play at http://127.0.0.1:4174/ or open `dist/index.html` directly.

- Start with `course.js` for speed, suit and gate positions. Keep distances positive and increasing. See `game.js` for the coordinate limits, flight loop, score and input.
- Edit the HTML and CSS templates here. `build.mjs` embeds code, sky, models and notices. Preserve the injection markers and edit the source rather than the generated page.
- Keep shared geometry and pivot names intact. Model hashes live in `models/manifest.json`. Read `.agents/skills/aegis-dev/SKILL.md` for the rig workflow.
- After edits run `npm run build` and `npm test`. Use `npm run test:browser` with local Chromium to check steering, scoring, finish and replay from the offline file. Avoid shipping debug controls.
- Preserve LICENSE, third-party notices and both visible AEGIS credit links. Identify your changes when distributing the game.
