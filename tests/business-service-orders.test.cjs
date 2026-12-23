const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = name => fs.readFileSync(path.join(root, name), "utf8");

test("business service jobs use escrow and role-checked workflow RPCs", () => {
  const sql = read("supabase/migrations/032_business_service_orders.sql");
  const cloud = read("cloud.js");
  for (const table of ["business_service_orders"]) {
    assert.ok(sql.includes("create table if not exists public." + table));
    assert.ok(sql.includes("alter table public." + table + " enable row level security"));
  }
  for (const fn of ["create_business_service_order", "accept_business_service_order", "complete_business_service_order", "cancel_business_service_order"]) {
    assert.ok(sql.includes("function private." + fn));
    assert.ok(sql.includes("function public." + fn));
    assert.ok(sql.includes("grant execute on function public." + fn));
    assert.ok(cloud.includes("rpc/" + fn));
  }
  assert.ok(sql.includes("Escrowed business service order"));
  assert.ok(sql.includes("Refunded cancelled business service order"));
  assert.ok(sql.includes("Vehicle has an accepted service job"));
  assert.ok(cloud.includes("serviceOrders"));
  assert.ok(cloud.includes("postServiceOrder"));
});

test("real online catalog matches the nine real-car-inspired local vehicles", () => {
  const sql = read("supabase/migrations/031_real_vehicle_catalog.sql");
  const cloud = read("cloud.js");
  for (const model of ["Supra Turbo Mk IV", "Challenger R/T 440 Six Pack", "Civic Type R FK8", "Mustang Fastback 390 GT", "RX-7 FD", "Skyline GT-R R34", "S2000 AP2", "Impreza WRX STI", "NSX NA1"]) assert.ok(sql.includes(model));
  assert.ok(sql.includes("make='Toyota' and model='Supra Turbo Mk IV'"));
  assert.ok(cloud.includes("localCatalogModel"));
});

test("all external game art and UI assets are loaded without external image dependencies", () => {
  const html = read("index.html"), theme = read("theme.css"), art = read("art.js");
  assert.ok(html.includes('href="theme.css"'));
  assert.ok(html.includes('src="art.js"'));
  assert.ok(theme.includes("prefers-reduced-motion"));
  assert.ok(art.includes("FRONT VIEW") && art.includes("REAR VIEW") && art.includes("SIDE PROFILE"));
  assert.ok(!/https?:\/\//.test(theme));
});

test("global stat leaderboard exposes safe owner and vehicle summary fields", () => {
  const sql = read("supabase/migrations/033_vehicle_stat_leaderboards.sql");
  const cloud = read("cloud.js");
  assert.ok(sql.includes("security_invoker=true"));
  assert.ok(sql.includes("current_owner_id"));
  assert.ok(sql.includes("vehicle_stats_leaderboard"));
  assert.ok(sql.includes("grant select on public.vehicle_stats_leaderboard to authenticated"));
  for (const id of ["leaderboardMileage", "leaderboardWins", "leaderboardET"]) assert.ok(cloud.includes(id));
  assert.ok(cloud.includes("vehicle_stats_leaderboard?select="));
});
