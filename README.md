# Motor City Online

**Play:** https://gamingwar.github.io/motor-city-online/  
**Repository:** https://github.com/gamingwar/motor-city-online

A browser-based automotive life and racing game inspired by the social car culture of classic online racers.

## Playable build

- Manual five-speed quarter-mile drag racing with staging, launch control, RPM and shift timing.
- Five independent gear ratios, final drive, suspension balance, tire compound, turbo boost, ignition timing, rev limiter and fuel-map tuning.
- Engine heat, mechanical wear, repair costs and performance loss.
- Classic top-down three-lap circuit racing with selectable downtown, forest and quarry environments, moving deer/wildlife, pedestrians, taxis, ambulances, roadworks, barrels, forklifts, ramps and rocks.
- Lifetime odometer, per-car repair spending, race starts/wins/losses, best quarter-mile ET, hazard impacts and ownership-lineage records. Mileage is tracked in drag, circuit and 3D free-drive modes; vehicle records remain attached to the vehicle identity through supported sale/pink-slip transfer events.
- Expanded real-car-inspired catalog: Toyota Supra Mk IV, Dodge Challenger R/T, Honda Civic Type R, Ford Mustang Fastback, Mazda RX-7 FD, Nissan Skyline GT-R R34, Subaru WRX STI, Honda S2000 and Acura NSX, with original retro, arcade and cyberpunk-inspired trim treatments.
- Procedural 3D city driving and an AI-rival checkpoint sprint, with collisions and a chase camera.
- Private two-driver online drag rooms with ready checks, synchronized countdowns, live opponent telemetry and saved friendly results (unranked; no cash stakes).
- Demolition derby against AI opponents with visual damage, impact scoring and survival.
- Garage, vehicle upgrades, dealership, NPC parts counter, crew creation and local campaign saves.
- Rare barn-find vehicles hidden at discoverable locations in the 3D city; restore them to full condition.
- Refined neon-lit automotive interface and custom low-poly 3D car models, with procedural canvas art and no heavy external image assets.

## Online foundation

The separate Motor City Online Supabase project is connected to the browser account UI. The 3D city now supports authenticated private-channel presence and low-frequency vehicle-position broadcasts for small multiplayer tests. Players can create an account, initialize a persistent online profile, purchase catalog vehicles and parts, form or join crews, purchase active marketplace listings, bid in escrowed vehicle auctions, expand garage capacity, persist five-speed drivetrain, suspension and engine setups, open tuning shops, dealerships, parts stores and restoration shops, upgrade business levels for greater hourly income, buy wholesale parts stock, sell parts to other players, collect revenue and process employee payroll, hire AI staff, invite real players to work in a shop, use a shared crew bank, invest in district influence, and persist rare barn-find discoveries/restorations. Database-side functions validate account ownership and wallet balances. The browser only contains the public publishable key.

**Important current boundary:** local campaign cash, tuning and per-car telemetry are stored in this browser profile (localStorage); they are not yet synchronized to the online account. The vehicle-history API can record ownership transfers, including sale and pink-slip loss, but the full pink-slip wagering and online vehicle-transfer gameplay still need integration. Online wallet and inventory transactions are persistent and audited in a wallet ledger, but race rewards are not yet server-validated or synced. Ranked racing and server-authoritative competitive timing are not enabled; online drag-room times are client-reported friendly practice results. Automated payroll scheduling, full business service jobs and authoritative racing remain in development.

## Zero-cost rule

Development and early testing must remain at **$0**. Use local development, GitHub Pages and the existing free-tier Supabase project only. Do not enable paid plans, paid compute, custom domains, paid services or usage-based features without explicit approval.

## Development

- Static browser app: index.html, cloud.js, game-engine.js, modes.js, drive3d.mjs.
- Database bootstrap and changes: supabase/migrations/.
- Tests: node --check cloud.js && node --check drive3d.mjs && node scripts/check-browser-syntax.cjs && node --test tests/*.test.cjs (no package installation required).
- GitHub Actions runs the automated tests on pushes and pull requests.

Never commit service-role/secret keys, passwords or private credentials.