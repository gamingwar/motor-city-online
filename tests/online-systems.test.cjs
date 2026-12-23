const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("online drag rooms are private, two-player and authenticated", () => {
  const sql = read("supabase/migrations/019_online_drag_rooms.sql");
  for (const table of ["online_drag_rooms", "online_drag_members", "online_drag_results"]) {
    assert.match(sql, new RegExp("create table if not exists public\\." + table));
    assert.match(sql, new RegExp("alter table public\\." + table + " enable row level security"));
  }
  for (const fn of ["create_online_drag_room", "join_online_drag_room", "set_online_drag_ready", "start_online_drag_room", "submit_online_drag_result", "leave_online_drag_room"]) {
    assert.match(sql, new RegExp("function public\\." + fn));
    assert.match(sql, new RegExp("grant execute on function public\\." + fn));
  }
  assert.match(sql, /extension in\('broadcast','presence'\)/);
});

test("drag room row policies use the non-recursive membership helper", () => {
  const sql = read("supabase/migrations/021_online_drag_member_policy_helper.sql");
  assert.match(sql, /create or replace function private\\.is_online_drag_member/);
  assert.match(sql, /using\\(private\\.is_online_drag_member\\(online_drag_members\\.room_id\\)\\)/);
  assert.match(sql, /using\\(private\\.is_online_drag_member\\(online_drag_results\\.room_id\\)\\)/);
});

test("business stock sales deliver parts and protect stock with RLS", () => {
  const schema = read("supabase/migrations/025_business_stock_market.sql");
  const delivery = read("supabase/migrations/026_business_stock_inventory_delivery.sql");
  assert.match(schema, /alter table public\\.business_stock enable row level security/);
  assert.match(schema, /function private\\.purchase_business_stock/);
  assert.match(schema, /function private\\.buy_business_stock/);
  assert.match(delivery, /insert into public\\.player_inventory/);
  assert.match(delivery, /grant execute on function public\\.buy_business_stock/);
});

test("online race and business stock controls are wired into the account UI", () => {
  const cloud = read("cloud.js");
  for (const id of ["createOnlineDrag", "joinOnlineDrag", "dragReady", "dragStart", "dragLaunch", "dragShift", "stockBusiness", "businessMarketList"]) {
    assert.ok(cloud.includes('id="' + id + '"') || cloud.includes('el("' + id + '")'), "missing UI control: " + id);
  }
  assert.match(cloud, /rpc\\/submit_online_drag_result/);
  assert.match(cloud, /rpc\\/purchase_business_stock/);
  assert.match(cloud, /rpc\\/buy_business_stock/);
});
