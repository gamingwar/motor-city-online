const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const root = path.join(__dirname, "..");
const html = fs.readFileSync(path.join(root, "index.html"), "utf8");
const modes = fs.readFileSync(path.join(root, "modes.js"), "utf8");

test("vehicle catalog uses recognizable real-world platforms with original game trims", () => {
  for (const model of ["Toyota Supra Mk IV", "Dodge Challenger R/T", "Honda Civic Type R", "Ford Mustang Fastback", "Mazda RX-7 FD", "Nissan Skyline GT-R R34", "Subaru Impreza WRX STI", "Honda S2000", "Acura NSX"]) {
    assert.ok(html.includes(model), "missing vehicle platform: " + model);
  }
  assert.ok(html.includes("Cyberpunk street aero"));
  assert.ok(html.includes("Retro rally livery"));
});

test("lifetime vehicle ledger stores mileage, repairs, race results and ownership history", () => {
  for (const field of ["miles", "repairCosts", "races", "wins", "losses", "bestEt", "ownership"]) assert.ok(html.includes(field));
  assert.ok(html.includes("MCOVehicleHistory"));
  assert.ok(html.includes("pink-slip-loss"));
  assert.ok(html.includes("vehicle-transfer"));
  assert.ok(html.includes("vehicleLedger"));
  assert.ok(html.includes("careerMiles"));
});

test("circuit maps include forest wildlife, city traffic and industrial hazards", () => {
  for (const map of ["city", "forest", "quarry"]) assert.ok(html.includes('value="' + map + '"'));
  for (const obstacle of ["deer", "taxi", "ambulance", "ped", "forklift", "barrel", "ramp", "rocks"]) assert.ok(modes.includes('"' + obstacle + '"'));
  assert.ok(modes.includes("circuit.damage"));
  assert.ok(modes.includes("circuit.hits"));
});
