import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const source = await readFile(new URL("../worker/src/index.js", import.meta.url), "utf8");
const { default: worker } = await import("data:text/javascript;base64," + Buffer.from(source).toString("base64"));

test("personal campaign saves load, update and detect stale revisions", async () => {
  const originalFetch = globalThis.fetch;
  const row = { personal_snapshot: null, snapshot_revision: 0, snapshot_updated_at: null };
  globalThis.fetch = async (url, options = {}) => {
    if (url.includes("/auth/v1/user")) return Response.json({ id: "player-one" });
    if (url.includes("/rpc/initialize_player")) return Response.json({});
    if (url.includes("/player_states?")) {
      if (options.method === "PATCH") {
        const expected = Number(new URL(url).searchParams.get("snapshot_revision").slice(3));
        if (expected !== row.snapshot_revision) return Response.json([]);
        Object.assign(row, JSON.parse(options.body));
      }
      return Response.json([row]);
    }
    throw Error("Unexpected request");
  };
  try {
    const env = { SUPABASE_URL: "https://example.test", SUPABASE_ANON_KEY: "public", SUPABASE_SERVICE_ROLE_KEY: "server" };
    const call = (method, body) => worker.fetch(new Request("https://api.test/api/personal-save", {
      method, headers: { Authorization: "Bearer test", "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {})
    }), env);
    assert.equal((await (await call("GET")).json()).snapshot, null);
    const snapshot = { version: 4, started: true };
    assert.equal((await (await call("POST", { snapshot, revision: 0 })).json()).revision, 1);
    assert.deepEqual((await (await call("GET")).json()).snapshot, snapshot);
    assert.equal((await call("POST", { snapshot, revision: 0 })).status, 409);
  } finally {
    globalThis.fetch = originalFetch;
  }
});
