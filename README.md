# Steel Alert: Eastern Front

**Build 0005 — Backend Foundation (in progress)**

A browser-based alternate-history WWII strategy game combining persistent-world empire building with Stronghold-inspired settlement development and autonomous military operations.

## Play

The current playable page remains the Build 0004 GitHub Pages prototype:
https://gamingwar.github.io/steel-alert-eastern-front/

## Backend foundation added

- Initial Supabase schema for player profiles, player states, and command history.
- Row-level security prevents browsers from directly changing player state.
- A PostgreSQL initialization function creates a new commander record using the authenticated user identity.
- Cloudflare Worker API scaffold with health, authenticated identity, and initial state routes.
- Server-generated timestamps are introduced as the basis for authoritative production and operation timers.
- Setup and security instructions are in [BACKEND_SETUP.md](BACKEND_SETUP.md).

## Important current status

The website is **not yet connected** to the backend. The current game still uses browser-local saves and its local clock-based offline production. The backend files are a secure starting foundation; account setup, deployment, authentication UI, server-side command validation, and the actual multiplayer simulation are the next steps.

## Roadmap

1. Complete backend account setup and deployment.
2. Connect player registration, sign-in, and server-backed saves.
3. Move all economy, construction, research, recruitment, and operations to server-authoritative simulation.
4. Build the persistent shared world, faction balance, diplomacy, alliances, trade, and coordinated warfare.
5. Continue the visual overhaul with distinct illustrated battlefields, isometric settlements, production facilities, aircraft, and armored units.

**Security rule:** never commit Supabase service-role keys, database passwords, or Cloudflare secrets to this public repository.
