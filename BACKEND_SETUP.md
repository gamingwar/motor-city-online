# Motor City Online — backend setup

## Current phase

Zero-cost development only. Use local development and free-tier services. Do not enable paid plans, paid compute, custom domains, or usage-based services without explicit approval.

## Supabase

A separate Supabase project has been created for Motor City Online. Before connecting the browser, verify the project's URL and public publishable key from the Supabase dashboard. Never put a service-role or secret key in browser code.

Apply reviewed SQL migrations to the Motor City Online project only. Every table exposed through the API must have row-level security and least-privilege policies. Keep authoritative economy, inventory, and race outcomes on trusted server-side functions rather than accepting client claims.

## Multiplayer architecture

Supabase Auth/Postgres/Realtime can support accounts, persistence, and notifications, but Realtime alone is not an authoritative physics or racing server. Begin with local race simulation and validate the architecture before considering any hosted game server. No paid hosting is authorized.
