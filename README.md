# Steel Alert: Eastern Front

**Build 0007 — Personal Cloud Saves**

A browser-based alternate-history WWII strategy game combining persistent-world empire building with Stronghold-inspired settlement development and autonomous military operations.

## Play

The playable page is hosted on GitHub Pages:
https://gamingwar.github.io/steel-alert-eastern-front/

## Backend foundation added

- Initial Supabase schema for player profiles, player states, and command history.
- Row-level security prevents browsers from directly changing player state.
- A PostgreSQL initialization function creates a new commander record using the authenticated user identity.
- Cloudflare Worker API scaffold with health, authenticated identity, and initial state routes.
- Server-generated timestamps are introduced as the basis for authoritative production and operation timers.
- Setup and security instructions are in [BACKEND_SETUP.md](BACKEND_SETUP.md).

## Personal cloud saves

Build 0007 adds account sign-in, personal campaign upload and download, automatic syncing, and a choice when browser and cloud saves differ. Existing browser campaigns can be copied to the cloud after connecting. Browser saves remain available while offline.

Cloud saves require the Supabase migration and Cloudflare Worker deployment described in [BACKEND_SETUP.md](BACKEND_SETUP.md). Until the public connection settings are configured, the game continues to save locally.

Personal snapshots are separate from the multiplayer simulation. The game still calculates its offline progress locally. Shared-world simulation remains a future milestone.

## Roadmap

1. Complete backend account setup and deployment for cloud saves.
2. Move game simulation to the server for shared multiplayer.
3. Build the persistent shared world, faction balance, diplomacy, alliances, and trade.
4. Continue the visual overhaul.

**Security rule:** never commit Supabase service-role keys, database passwords, or Cloudflare secrets to this public repository.
