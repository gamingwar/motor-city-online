const test = require("node:test");
const assert = require("node:assert/strict");
const vm = require("node:vm");
const path = require("node:path");
const { readFile } = require("node:fs/promises");
const { spawnSync } = require("node:child_process");
const root = path.resolve(__dirname, "..");

test("all browser scripts parse without syntax errors", async () => {
  const files = ["cloud.js", "cloud-config.js", "game-engine.js", "modes.js", "workshop.js", "drag-art.js", "art.js", "durability.js"];
  for (const file of files) {
    const source = await readFile(path.join(root, file), "utf8");
    assert.doesNotThrow(() => new vm.Script(source, { filename: file }), file);
  }
  const moduleCheck = spawnSync(process.execPath, ["--check", path.join(root, "drive3d.mjs")], { encoding: "utf8" });
  assert.equal(moduleCheck.status, 0, moduleCheck.stderr);
  const html = await readFile(path.join(root, "index.html"), "utf8");
  const scripts = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  assert.ok(scripts.length > 0, "main game script exists");
  for (const [i, match] of scripts.entries()) {
    assert.doesNotThrow(() => new vm.Script(match[1], { filename: "index-inline-" + i }), "inline game script");
  }
});

