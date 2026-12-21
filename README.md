# Steel Alert: Eastern Front

**Build 0002 — Strategic Command Prototype**

A browser-based alternate-history WWII empire-building strategy game inspired by the long-term economic and expedition loops of OGame. Build an industrial base, research technology, train military forces, and dispatch autonomous expeditions to capture strategic regions.

## Play

The game is a static website. Open `index.html` locally, or publish the repository with GitHub Pages:

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch **main** and folder **/(root)**, then save.
4. Wait for GitHub Pages to finish publishing. The site URL will be shown on the Pages screen.

## Build 0002 features

- Redesigned command interface with five navigation screens.
- Illustrated infantry, tank, artillery, and fighter unit cards using original inline SVG graphics.
- Eight strategic regions with resource and logistics bonuses.
- Upgradable industrial buildings with timed construction.
- Research projects for armor, logistics, and industrial methods.
- Unit recruitment and production costs.
- Timed autonomous expeditions, simulated combat outcomes, territory capture, and returned survivors.
- Three starting faction doctrines with different initial trade-offs.
- Browser-local campaign saves using localStorage.
- Build 0001 archive Easter egg preserved: click the **BUILD 0002** label five times.

## Current limitations

This is a single-player prototype. Saves are stored in the current browser, and production only advances while the page is open. Offline catch-up, cross-device accounts, shared multiplayer worlds, server-authoritative battles, and persistent AI factions require a backend service. Faction balance and combat probabilities remain provisional and need playtesting.
