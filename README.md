# SHIFT — Street Hustle, Imports, Fast Tuning

**Play:** https://gamingwar.github.io/motor-city-online/  
**Repository:** https://github.com/gamingwar/motor-city-online

A browser-based automotive life and racing game inspired by the social car culture of classic online racers.

## Playable build

**SHIFT** is a street-racing and automotive-culture game: build your ride, tune it, race it, and make your name. The acronym stands for **Street Hustle, Imports, Fast Tuning**. The project keeps its existing GitHub Pages address while the in-game brand changes.

- Manual five-speed quarter-mile drag racing with staging, launch control, RPM and shift timing.
- Five independent gear ratios, final drive, suspension balance, tire compound, turbo boost, ignition timing, rev limiter and fuel-map tuning.
- Engine heat, mechanical wear, repair costs and performance loss.
- Classic top-down three-lap circuit racing with selectable downtown, forest and quarry environments, moving deer/wildlife, pedestrians, taxis, ambulances, roadworks, barrels, forklifts, ramps and rocks.
- Lifetime odometer, per-car repair spending, race starts/wins/losses, best quarter-mile ET, hazard impacts and ownership-lineage records. Local stats persist in the browser; authenticated online stats sync to the matching owned car. Marketplace and auction transfers preserve the same vehicle identity and its history. Community leaderboards show mileage, race wins and best drag ET.
- Real-world catalog platforms with original game trims: 1998 Toyota Supra Turbo Mk IV, 1970 Dodge Challenger R/T, 2018 Honda Civic Type R, 1967 Ford Mustang Fastback, 1993 Mazda RX-7 FD, 1999 Nissan Skyline GT-R R34, 2004 Honda S2000, 2004 Subaru WRX STI and 1991 Acura NSX and 1970 Chevrolet Chevelle SS 454 in gloss black. Vehicle performance starts from period-inspired baseline specs and can be tuned.
- Procedural 3D city driving and an AI-rival checkpoint sprint, with painted lane dashes, curbs, sidewalks, street lamps, collisions and a chase camera. Arcade car models use sculpted beveled body meshes, sloped glass cabins, side windows, grille slats, bumpers, chunky wheels with spokes, underglow, spoilers and model-specific aero. Vehicle visuals follow a colorful arcade-racer direction: bold paint, readable silhouettes, chunky wheels, bright trim and stylized lighting rather than photorealistic simulation.
- Private two-driver online drag rooms with ready checks, synchronized countdowns, live opponent telemetry and saved friendly results (unranked; no cash stakes).
- Demolition derby against AI opponents with visual damage, impact scoring and survival.
- Garage, vehicle upgrades, dealership, NPC parts counter, crew creation and local campaign saves.
- Rare barn-find vehicles hidden at discoverable locations in the 3D city; restore them to full condition.
- Refined neon-lit automotive interface, custom lightweight vector artwork for vehicles and parts, and three flip-through views per car (side, front and rear), with a distinct long-hood black Chevelle SS profile and custom 3D grille, round headlights, chrome bumpers and SS trim. Purchasable parts, vehicles, businesses, barn finds, auctions and player listings have item artwork. No external image downloads are required for the showroom art.

## Garage condition and tire shop

- The glovebox opens a Carfax-style local vehicle history report with component condition, recorded mileage and service entries. It is generated from the player's own SHIFT save; it is not an external vehicle-history lookup.
- Engine, transmission, brakes, suspension, cooling, battery, body and tire tread wear with mileage and impacts. Worn engine, transmission, suspension and tire condition reduce drag performance.
- The Tire Shop offers nine tire families: all-season, touring, summer performance, ultra-high-performance, track semi-slick, drag radial, drag slick, rally/gravel and drift. Each has its own grip and estimated tread life.
- Full component service restores wear and creates a glovebox service entry.

## Online foundation

The separate SHIFT Supabase project is connected to the browser account UI. The 3D city now supports authenticated private-channel presence and low-frequency vehicle-position broadcasts for small multiplayer tests. Players can create an account, initialize a persistent online profile, purchase catalog vehicles and parts, form or join crews, purchase active marketplace listings, bid in escrowed vehicle auctions, expand garage capacity, persist five-speed drivetrain, suspension and engine setups, open tuning shops, dealerships, parts stores and restoration shops, upgrade business levels for greater hourly income, buy wholesale parts stock, sell parts to other players, collect revenue and process employee payroll, hire AI staff, invite real players to work in a shop, use a shared crew bank, invest in district influence, and persist rare barn-find discoveries/restorations. Database-side functions validate account ownership and wallet balances. The browser only contains the public publishable key. Persistent vehicle telemetry and ownership history are stored in Supabase with RLS; full mechanical service is wallet-backed, and player-owned shops can accept escrowed repair, restoration, detailing and inspection jobs. Service escrow is refunded if the vehicle transfers before a shop accepts the job.

**Important current boundary:** local campaign cash, tuning and local per-car telemetry remain in this browser profile. Online odometer and race telemetry sync only when the player owns the matching online vehicle; race results are client-reported and marked as such, so they are not suitable for ranked leaderboards or stakes. Marketplace and auction ownership transfers preserve the vehicle's lifetime history. Pink-slip wagering/settlement gameplay is not yet integrated. Online drag rooms remain friendly/unranked. A dedicated authoritative game server is not deployed.

## Zero-cost rule

Development and early testing must remain at **$0**. Use local development, GitHub Pages and the existing free-tier Supabase project only. Do not enable paid plans, paid compute, custom domains, paid services or usage-based features without explicit approval.

## Development

- Static browser app: index.html, theme.css, art.js, cloud.js, game-engine.js, modes.js, drive3d.mjs, durability.js.
- Database bootstrap and changes: supabase/migrations/.
- Tests: node --check cloud.js && node --check art.js && node --check modes.js && node --check game-engine.js && node --check durability.js && node --check drive3d.mjs && node scripts/check-browser-syntax.cjs && node --test tests/*.test.cjs (no package installation required).
- GitHub Actions runs the automated tests on pushes and pull requests.

Never commit service-role/secret keys, passwords or private credentials.