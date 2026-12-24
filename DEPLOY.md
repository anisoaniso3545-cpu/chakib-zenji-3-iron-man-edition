# Put Chakib Zenji 3 online with Railway

1. Unzip and push this folder to a new GitHub repository (keep LICENSE and CREDITS.md).
2. On railway.com: New Project > Deploy from GitHub repo > pick it. The Dockerfile builds everything.
3. Settings > Networking > Generate Domain. That link is your game.
4. Settings > Deploy > Region: choose EU West (lowest delay from Algeria).

Play: open the link > Multiplayer > type a name > Create lobby > Copy invite link > send it to friends.
Up to 4 players. The host picks Co-op, Team deathmatch (first to 30) or Free for all (first to 20).

Run on your own PC (Node 24): npm ci --ignore-scripts && npm run build && npm start
then open http://localhost:4173 . Server rule tests: node test/server.mjs
