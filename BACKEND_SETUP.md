# Steel Alert — Backend integration setup

The next milestone moves campaign authority away from each player's browser.

## Why the local clock is being removed

The current prototype calculates offline production from `Date.now()` in the browser. A player can change their device clock or edit local storage. That is not suitable for a competitive persistent world.

The multiplayer design uses:
- Supabase Auth for player accounts.
- Supabase Postgres as the authoritative source of player state and timestamps.
- Cloudflare Worker as the only game API entry point.
- PostgreSQL `now()` / server-side timestamps for production and operation timers.
- Validated commands instead of accepting a complete state blob from the browser.

A player changing their Windows clock will have no effect on server production. The server computes elapsed time from the last server simulation timestamp, applies production caps and rules, then saves the new state transactionally.

## What is in this repository now

- `supabase/migrations/001_initial_schema.sql`: initial account, player-state, and command-history tables; row-level security; a safe initial-player function.
- `worker/wrangler.toml`: Cloudflare Worker project configuration.
- `worker/src/index.js`: first API scaffold with health, authenticated identity, and initial state loading.
- The live game page is still the Build 0004 local prototype. It is not connected to this API yet. Do not enter real player data into it expecting multiplayer saves.

## Accounts we need you to create

1. Create a free Supabase account at https://supabase.com/ and create a new project named `steel-alert`. Choose a strong database password and save it privately.
2. When the project is ready, open **Project Settings → API**. We will need the Project URL and the publishable/anon key for browser authentication. Do not post the service-role/secret key in chat or GitHub.
3. Create a free Cloudflare account at https://dash.cloudflare.com/ if you do not already have one. We will deploy the Worker from the repository using Wrangler.
4. The Supabase service-role key must be stored as a Cloudflare Worker secret only. It must never be added to `index.html`, a public config file, or GitHub.

## Next implementation steps

1. Apply the SQL migration in the Supabase SQL Editor.
2. Configure the Worker secrets and deploy the API.
3. Add the sign-up/sign-in interface to the game and connect it to Supabase Auth.
4. Replace browser-owned saves with authenticated API state.
5. Implement server-validated game commands and database-time production/mission processing.
6. Add world membership, territory ownership, alliances, trade, and anti-abuse limits.

This is an incremental foundation, not a finished multiplayer launch. The browser must never be trusted to submit its own resource totals, elapsed time, battle result, or captured territory.
