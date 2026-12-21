# Steel Alert: Eastern Front

**Build 0003 — Settlement & Territory Prototype**

A browser-based alternate-history WWII strategy game combining persistent-world empire building with Stronghold-inspired settlement development and autonomous military operations.

## Play

The game is a static website. Open `index.html` locally, or publish the repository with GitHub Pages:

1. Open **Settings → Pages** in this repository.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select branch **main** and folder **/(root)**, then save.
4. Wait for GitHub Pages to finish publishing. The site URL will be shown on the Pages screen.

## Build 0003 features

Everything from Build 0002, plus:

- A dedicated settlement-management screen for every friendly territory.
- Stronghold-inspired local development: farms, sawmills, workshops, supply depots, worker housing, and fortifications.
- Settlement levels, building plots, expansion projects, and local construction queues.
- Settlement structures contribute to the shared empire economy.
- Fortifications increase the defensive difficulty of capturing a developed settlement.
- Newly captured sectors receive a settlement that can be developed.
- Existing Build 0002 browser saves are migrated into the new Build 0003 save format.

## Current limitations

This remains a single-player browser prototype. Saves are stored in the current browser, and production advances only while the page is open. There is no account system, shared multiplayer world, offline catch-up, server-authoritative combat, alliance diplomacy, or live player trading yet. Settlement production and combat balance are early prototype values and need playtesting.

## Planned next steps

1. Build out settlement visuals and a more detailed territorial map.
2. Add player accounts and a server-authoritative persistent world.
3. Add alliances, diplomacy, trade, and coordinated warfare.
4. Add offline production and persistent operations.

**Backend setup timing:** Do not create Supabase or Cloudflare accounts yet. First we should finish the local gameplay structure and confirm the GitHub Pages prototype works. I will tell you when we reach the backend integration build; at that point we can set up the free-tier accounts together and connect them securely without putting secret keys in the public repository.
