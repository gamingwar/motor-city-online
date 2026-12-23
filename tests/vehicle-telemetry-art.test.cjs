const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");

test("vehicle artwork provides three interactive views and product illustrations", () => {
  const art = read("art.js"), html = read("index.html"), cloud = read("cloud.js");
  for (const view of ["SIDE PROFILE", "FRONT VIEW", "REAR VIEW"]) assert.ok(art.includes(view));
  assert.ok(html.includes('id:"chevelle",name:"1970 Chevrolet Chevelle SS 454 · Blackout"'));
  assert.ok(art.includes('chevelle:"M29 128'));
  assert.ok(cloud.includes('chevelle:"Chevelle SS 454"'));
  assert.ok(read("supabase/migrations/034_chevrolet_chevelle_ss.sql").includes("Chevelle SS 454"));
  assert.ok(art.includes("data-art-prev") && art.includes("data-art-next"));
  for (const product of ["intake", "exhaust", "ecu", "cam", "tires", "brakes", "suspension", "body", "utility"]) assert.ok(art.includes(product));
  assert.ok(html.includes('MCOArt.gallery(c,true)'));
  assert.ok(html.includes('MCOArt.product(p.id,p.category,p.name)'));
  for (const item of ["onlineDealerShowcase", "onlinePartShowcase", "onlineCarShowcase", "auctionCarShowcase", "sellCarShowcase", "sellPartShowcase", "stockPartShowcase", "serviceShopArt", "serviceVehicleArt", "onlineServiceArt"]) assert.ok(cloud.includes(item));
  assert.ok(cloud.includes('MCOArt.business'));
  assert.ok(html.indexOf('src="art.js"') < html.indexOf('src="cloud.js"'));
});

test("online vehicle telemetry is connected to server RPCs and visible in the account", () => {
  const cloud = read("cloud.js");
  for (const id of ["onlineCarStats", "onlineCarHistory", "serviceOnlineCar", "vehicle_lifetime_stats", "vehicle_ownership_history"]) assert.ok(cloud.includes(id));
  assert.ok(cloud.includes("rpc/record_vehicle_telemetry"));
  assert.ok(cloud.includes("rpc/service_player_vehicle"));
  assert.ok(cloud.includes("mco:vehicle-mileage"));
  assert.ok(cloud.includes("mco:online-race-result"));
});

test("vehicle lifetime tables and RPCs are secured and preserve vehicle identity", () => {
  const sql = read("supabase/migrations/029_vehicle_lifetime_telemetry.sql");
  const lineage = read("supabase/migrations/030_vehicle_transfer_lineage.sql");
  for (const table of ["vehicle_lifetime_stats", "vehicle_ownership_history"]) {
    assert.ok(sql.includes("create table if not exists public." + table));
    assert.ok(sql.includes("alter table public." + table + " enable row level security"));
    assert.ok(sql.includes("grant select on public.vehicle_lifetime_stats,public.vehicle_ownership_history to authenticated"));
  }
  for (const fn of ["record_vehicle_telemetry", "service_player_vehicle"]) {
    assert.ok(sql.includes("function public." + fn));
    assert.ok(sql.includes("function private." + fn));
    assert.ok(sql.includes("grant execute on function public." + fn));
  }
  assert.ok(sql.includes("track_vehicle_ownership"));
  assert.ok(sql.includes("new.owner_id is distinct from old.owner_id"));
  assert.ok(lineage.includes("marketplace_sale"));
  assert.ok(lineage.includes("auction_sale"));
  assert.ok(lineage.includes("set_config('mco.vehicle_transfer_type'"));
});

test("career ledger tracks additional driver stats and ownership transfer counts", () => {
  const html = read("index.html");
  for (const field of ["careerWins", "careerLosses", "careerWinRate", "careerBestEt", "careerEvents", "careerCars", "careerTransfers", "careerUpgrades"]) assert.ok(html.includes(field));
  assert.ok(html.includes("upgradeSpend"));
  assert.ok(html.includes("tuningSpend"));
  assert.ok(html.includes("Ownership transfers"));
});

test("local odometers include 3D free driving and derby/circuit distance", () => {
  const html = read("index.html"), modes = read("modes.js"), drive = read("drive3d.mjs");
  assert.equal((html.match(/addEventListener\("mco:vehicle-mileage"/g)||[]).length,1);
  assert.ok(html.includes("vehicleRecord(id).miles+=miles"));
  assert.ok(drive.includes('mode:"free-drive"'));
  assert.ok(modes.includes('mode:"circuit"'));
  assert.ok(modes.includes('mode:"derby"'));
  assert.ok(modes.includes("impacts:0"));
  assert.ok(modes.includes("hits:derby.impacts"));
});

test("SHIFT durability system adds glovebox vehicle reports, component wear and tire shop", () => {
  const html = read("index.html"), durability = read("durability.js"), engine = read("game-engine.js");
  assert.ok(html.includes('src="durability.js"'));
  assert.ok(html.includes('mco:shop-purchase'));
  for (const part of ["engine","transmission","brakes","suspension","cooling","battery","body"]) assert.ok(durability.includes('"'+part+'"'));
  for (const tire of ["allseason","touring","summer","uhp","track","drag","slick","rally","drift"]) assert.ok(durability.includes('id:"'+tire+'"'));
  assert.ok(durability.includes("shiftGlovebox") && durability.includes("shiftServiceAll"));
  assert.ok(durability.includes("mco:vehicle-mileage"));
  assert.ok(engine.includes("d.traction") && engine.includes("d.engine"));
});

test("SHIFT maintenance supports individual repairs and improved arcade road dressing", () => {
  const durability = read("durability.js"), drive = read("drive3d.mjs"), modes = read("modes.js"), art = read("art.js");
  assert.ok(durability.includes("data-service-part"));
  assert.ok(durability.includes("RECORDED OWNERSHIP HISTORY"));
  assert.ok(durability.includes("tireSpend"));
  assert.ok(drive.includes("Painted lane dashes") && drive.includes("lampGlow") && drive.includes("curbMat"));
  assert.ok(drive.includes("TorusGeometry(.31"));
  assert.ok(drive.includes("Compact arcade-game proportions vary by vehicle family"));
  assert.ok(drive.includes("chevelle:[1.1,1.12,.98]"));
  assert.ok(drive.includes("g.userData.arcadeProfile=profile"));
  for (const style of ["skyline","wrx","muscle"]) assert.ok(drive.includes(style));
  assert.ok(modes.includes("Arcade track dressing") && modes.includes("wear.brakes"));
  assert.ok(art.includes("const stripe=id==="));
});

test("SHIFT 3D cars use sculpted arcade body geometry and modeled glazing", () => {
  const drive = read("drive3d.mjs");
  assert.ok(drive.includes("new THREE.ExtrudeGeometry(footprint"));
  assert.ok(drive.includes("Faceted cabin with sloped glass surfaces"));
  assert.ok(drive.includes("Arcade-readable side glazing"));
  assert.ok(drive.includes("grilleMat"));
  assert.ok(drive.includes("TorusGeometry(.31"));
});

