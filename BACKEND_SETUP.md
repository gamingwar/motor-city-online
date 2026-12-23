# Motor City Online — backend setup

## Cost boundary

This project must remain at **$0** during development and early testing. The browser is hosted as a static GitHub Pages site and the separate Supabase project is used on its free tier. Do not enable paid plans, paid compute, custom domains or usage-based services without explicit approval.

## Supabase connection

The Motor City Online project is configured in cloud-config.js with its project URL and public publishable key. That key is designed for browser exposure. Never put a Supabase service-role or secret key in the repository or browser.

The account panel supports email sign-up/sign-in and initializes:
- Driver profile and wallet.
- Private garage and starter vehicle.
- Vehicle catalog and performance build data.
- Parts inventory and catalog.
- Racing crews and memberships.
- Player marketplace listings.
- Player-owned tuning shops, dealerships, parts stores and restoration shops; level upgrades that scale hourly income; wholesale parts stock and player sales; AI and player staff; hourly business income and payroll.
- Append-only wallet transaction history, daily driver rewards, escrowed vehicle auctions and garage capacity expansion.
- Barn-find spawns, discoveries and restoration transactions.
- Lifetime per-vehicle telemetry (odometer, repair spending, race record, best drag ET, hazard impacts) and ownership lineage. Vehicle stats stay attached to vehicle IDs across marketplace and auction sales.
- Escrowed player-business service jobs: repair, restoration, detailing and inspection. Owners/player employees accept work; completion releases escrow to the business owner; customers can cancel open jobs; open orders refund automatically if the vehicle transfers.
- Crew districts, influence standings, shared crew bank deposits/withdrawals, and scheduled crew events.

## Security model

All public-schema tables have RLS enabled. Owner-specific rows are scoped by auth.uid(). Direct client writes to wallet, inventory, vehicles, builds, marketplace and business records are blocked; controlled RPC functions perform purchases and ownership changes after checking the authenticated player and available funds. RPC execute permissions are revoked from anon and public, and granted only to authenticated.

The privileged SECURITY DEFINER transaction functions live in the non-exposed private schema. Public API wrappers are SECURITY INVOKER; execute permission is revoked from anon/public and granted to authenticated. The private functions check auth.uid(), use an empty search path, and validate ownership, garage capacity and transaction values. Review migrations 003 through 032. The newer vehicle telemetry, service-order and ownership-history tables also have RLS enabled; their public RPC wrappers are callable by authenticated users only.

## Current limitations

- The playable drag, circuit and derby modes run locally in the browser. Circuit environments include downtown traffic, forest wildlife and quarry/industrial obstacles.
- Local vehicle telemetry is stored in localStorage. Authenticated online telemetry is synced to the matching online-owned vehicle and stored server-side. The online stats RPC marks race outcomes as client-reported; they are not authoritative or ranked.
- Ownership lineage follows vehicle IDs through marketplace and auction sales. Pink-slip wagering and settlement gameplay is not yet integrated.
- Player-owned business service orders use wallet escrow; accepted work blocks vehicle transfers, while open orders are refunded if a vehicle is transferred.
- Local race payouts and the local garage save are not yet submitted as trusted server-side race results.
- The online wallet, vehicles, parts, crews, business, marketplace, auctions, barn finds and crew resources are persistent.
- The 3D city uses authenticated private Realtime channels for presence and 1 Hz position broadcasts. Physics are still client-side, so this is not cheat-proof authoritative racing. The game always requests private channels; the project-level public-channel setting was not changed.
- Online head-to-head drag rooms exist as friendly, unranked practice; their times are client-reported. Automatic auction settlement and scheduled employee wage/job loops remain in development.
- No dedicated game server or Cloudflare Worker is deployed. The current backend game transactions use Supabase Postgres RPCs and Realtime; the 3D driving simulation still runs client-side.

## Database migrations

Use the ordered SQL files in supabase/migrations/ for a fresh setup. The connected project has the core schema and world/economy foundation provisioned; the gameplay command functions are also registered in Supabase migration history. Latest applied migration: 034_chevrolet_chevelle_ss.sql. The 1970 Chevrolet Chevelle SS 454 is available in the shared catalog with a black local-game finish. The community vehicle leaderboard is a security-invoker view over RLS-protected stats, profiles and catalog data. The online catalog uses real-world model names and period-inspired baseline specifications. Verify RLS and permissions after schema changes.