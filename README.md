# Motor City Online

A browser-based automotive multiplayer world inspired by classic online car-life games.

## Design

- Manual drag racing, classic top-down circuit racing, and demolition derbies.
- 3D racing with detailed 2D garages, tuning, dealerships, and marketplace interfaces.
- Persistent player garages, shared city instances, auctions, and a mixed NPC/player economy.
- Advanced component tuning, realistic mechanical wear, and visual derby damage.
- Racing crews with territory, rankings, competitions, and shared resources.
- Rare barn finds and player-owned automotive businesses staffed by AI and players.

## Development status

This repository is being converted from the retired Steel Alert prototype. The previous game is not part of Motor City Online. The current phase is a zero-cost prototype using local development and free-tier services only. No paid hosting, subscriptions, or upgrades may be enabled without explicit approval.

Supabase is the planned persistence/authentication layer. It does not replace an authoritative real-time racing server; that capability will be prototyped locally before any hosting decision.

## Safety and secrets

Never commit database passwords, Supabase service-role/secret keys, or other private credentials. Browser code may use only the project's public publishable/anon key with appropriate row-level security.
