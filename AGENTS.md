# Working on AEGIS

Use the [AEGIS developer skill](.agents/skills/aegis-dev/SKILL.md) as a plain Markdown guide or invoke `$aegis-dev` in a compatible client. No account, Blender installation or deployment credentials are needed to play or edit the JavaScript.

- **Run the game** with Node.js 24 and npm. Use `npm run setup` once in a fresh checkout. Run `npm start` for http://127.0.0.1:4173/ and Motion Lab at `/lab`. Rebuild after source changes.
- **Extend the city** using the [module map](docs/ENGINE.md) and [design decisions](docs/DECISIONS.md). Change `src/` or the appropriate generator. The HTML in `dist/` is generated. For model changes follow the [asset guide](models/README.md) and keep the manifest, exports and editable sources together.
- **Make another game** with `npm run create-game -- ../my-game` from this root. Choose a new directory. Enter it and follow its own AGENTS.md. This copies the pilot stack and a playable course. Use a separate full checkout for a game built around the city.
- **Verify** with `npm run build`, `npm run check` and `npm test`. Use `npm run test:kit` for the generator and skill. Use `npm run test:browser` for browser changes. See [Contributing](.github/CONTRIBUTING.md) and [Security](.github/SECURITY.md).

Keep diagnostics and captures local. Report the changed behavior, test results and any missing browser or hardware checks. Retain the [license](LICENSE) and [attribution](CREDITS.md). Publishing is a separate action.
