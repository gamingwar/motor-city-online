const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const read = (name) => fs.readFileSync(path.join(root, name), "utf8");

test("online drag rooms are private, two-player and authenticated", () => {
  const sql = read("supabase/migrations/019_online_drag_rooms.sql");
  for (const table of ["online_drag_rooms", "online_drag_members", "online_drag_results"]) {
    assert.ok(sql.includes("create table if not exists public." + table));
    assert.ok(sql.includes("alter table public." + table + " enable row level security"));
  }
  for (const fn of ["create_online_drag_room", "join_online_drag_room", "set_online_drag_ready", "start_online_drag_room", "submit_online_drag_result", "leave_online_drag_room"]) {
    assert.ok(sql.includes("function public." + fn));
  }
  const grantStart = sql.indexOf("grant execute on function public.create_online_drag_room");
  const grants = sql.slice(grantStart, sql.indexOf("to authenticated;", grantStart) + "to authenticated;".length);
  for (const fn of ["create_online_drag_room", "join_online_drag_room", "set_online_drag_ready", "start_online_drag_room", "submit_online_drag_result", "leave_online_drag_room"]) {
    assert.ok(grants.includes(fn), "missing authenticated grant: " + fn);
  }
  assert.ok(sql.includes("extension in('broadcast','presence')"));
});

test("drag room row policies use the non-recursive membership helper", () => {
  const sql = read("supabase/migrations/021_online_drag_member_policy_helper.sql");
  assert.ok(sql.includes("create or replace function private.is_online_drag_member"));
  assert.ok(sql.includes("using(private.is_online_drag_member(online_drag_members.room_id))"));
  assert.ok(sql.includes("using(private.is_online_drag_member(online_drag_results.room_id))"));
});

test("leaving an active online drag room cancels it without reopening completed results", () => {
  const sql = read("supabase/migrations/028_online_drag_completed_room_preservation.sql");
  assert.ok(sql.includes("when state='racing' then 'cancelled'"));
  assert.ok(sql.includes("when state in('waiting','ready') then 'waiting' else state"));
});

test("business stock sales deliver parts and protect stock with RLS", () => {
  const schema = read("supabase/migrations/025_business_stock_market.sql");
  const delivery = read("supabase/migrations/026_business_stock_inventory_delivery.sql");
  assert.ok(schema.includes("alter table public.business_stock enable row level security"));
  assert.ok(schema.includes("function private.purchase_business_stock"));
  assert.ok(schema.includes("function private.buy_business_stock"));
  assert.ok(delivery.includes("insert into public.player_inventory"));
  assert.ok(delivery.includes("grant execute on function public.buy_business_stock"));
});

test("online race and business stock controls are wired into the account UI", () => {
  const cloud = read("cloud.js");
  for (const id of ["createOnlineDrag", "joinOnlineDrag", "dragReady", "dragStart", "dragLaunch", "dragShift", "stockBusiness", "businessMarketList"]) {
    assert.ok(cloud.includes('id="' + id + '"') || cloud.includes('el("' + id + '")'), "missing UI control: " + id);
  }
  assert.ok(cloud.includes("rpc/submit_online_drag_result"));
  assert.ok(cloud.includes("rpc/purchase_business_stock"));
  assert.ok(cloud.includes("rpc/buy_business_stock"));
});
