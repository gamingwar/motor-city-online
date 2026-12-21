const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
  "Access-Control-Allow-Headers": "Authorization, Content-Type",
  "Content-Type": "application/json; charset=utf-8"
};

function reply(data, status = 200) {
  return new Response(JSON.stringify(data), { status, headers: corsHeaders });
}

async function authenticatedUser(request, env) {
  const auth = request.headers.get("Authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  const response = await fetch(env.SUPABASE_URL + "/auth/v1/user", {
    headers: {
      "apikey": env.SUPABASE_ANON_KEY,
      "Authorization": auth
    }
  });
  if (!response.ok) return null;
  return response.json();
}

async function supabaseRequest(path, env, options = {}) {
  return fetch(env.SUPABASE_URL + "/rest/v1/" + path, {
    ...options,
    headers: {
      "apikey": env.SUPABASE_SERVICE_ROLE_KEY,
      "Authorization": "Bearer " + env.SUPABASE_SERVICE_ROLE_KEY,
      "Content-Type": "application/json",
      ...(options.headers || {})
    }
  });
}

// Personal snapshots are portable copies of the single-player campaign.
// They are never used as input to the multiplayer simulation.
async function personalSave(request, env) {
  const user = await authenticatedUser(request, env);
  if (!user) return reply({ error: "Authentication required" }, 401);

  const initialized = await fetch(env.SUPABASE_URL + "/rest/v1/rpc/initialize_player", {
    method: "POST",
    headers: {
      apikey: env.SUPABASE_ANON_KEY,
      Authorization: request.headers.get("Authorization"),
      "Content-Type": "application/json"
    },
    body: "{}"
  });
  if (!initialized.ok) return reply({ error: "Could not initialize save storage" }, 502);

  const filter = "player_states?player_id=eq." + encodeURIComponent(user.id);
  const fields = "&select=personal_snapshot,snapshot_revision,snapshot_updated_at";
  if (request.method === "GET") {
    const response = await supabaseRequest(filter + fields, env);
    if (!response.ok) return reply({ error: "Could not load cloud save" }, 502);
    const [row] = await response.json();
    if (!row) return reply({ error: "Save storage unavailable" }, 502);
    return reply({ snapshot: row.personal_snapshot, revision: row.snapshot_revision, updatedAt: row.snapshot_updated_at });
  }
  const body = await request.text();
  if (new TextEncoder().encode(body).length > 1048576) return reply({ error: "Save is too large" }, 413);
  let data;
  try { data = JSON.parse(body); } catch { return reply({ error: "Invalid JSON" }, 400); }
  if (!data || !data.snapshot || Array.isArray(data.snapshot) ||
      ![2, 3, 4].includes(data.snapshot.version) ||
      !Number.isSafeInteger(data.revision) || data.revision < 0) {
    return reply({ error: "Invalid save" }, 400);
  }
  const updatedAt = new Date().toISOString();
  const response = await supabaseRequest(filter + "&snapshot_revision=eq." + data.revision + fields, env, {
    method: "PATCH",
    headers: { Prefer: "return=representation" },
    body: JSON.stringify({
      personal_snapshot: data.snapshot,
      snapshot_revision: data.revision + 1,
      snapshot_updated_at: updatedAt
    })
  });
  if (!response.ok) return reply({ error: "Could not save cloud campaign" }, 502);
  const [row] = await response.json();
  if (!row) return reply({ error: "Cloud save changed on another device" }, 409);
  return reply({ revision: row.snapshot_revision, updatedAt: row.snapshot_updated_at });
}

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
    if (url.pathname === "/api/personal-save" && ["GET", "POST"].includes(request.method)) {
      try { return await personalSave(request, env); }
      catch { return reply({ error: "Cloud save service unavailable" }, 502); }
    }
    if (url.pathname === "/api/health" && request.method === "GET") {
      return reply({ service: "steel-alert-api", status: "online", serverTime: new Date().toISOString() });
    }

    if (url.pathname === "/api/me" && request.method === "GET") {
      const user = await authenticatedUser(request, env);
      if (!user) return reply({ error: "Authentication required" }, 401);
      return reply({ id: user.id, email: user.email, serverTime: new Date().toISOString() });
    }

    if (url.pathname === "/api/state" && request.method === "GET") {
      const user = await authenticatedUser(request, env);
      if (!user) return reply({ error: "Authentication required" }, 401);

      // Preserve the verified player JWT so auth.uid() is available inside
      // the SECURITY DEFINER initialization function. The service-role key is
      // deliberately not needed for this read/initialize route.
      const response = await fetch(env.SUPABASE_URL + "/rest/v1/rpc/initialize_player", {
        method: "POST",
        headers: {
          "apikey": env.SUPABASE_ANON_KEY,
          "Authorization": request.headers.get("Authorization"),
          "Content-Type": "application/json"
        },
        body: "{}"
      });
      if (!response.ok) {
        return reply({ error: "Could not initialize or load commander state" }, 502);
      }
      const state = await response.json();
      return reply({
        playerId: user.id,
        state: state.state,
        revision: state.revision,
        lastSimulatedAt: state.last_simulated_at,
        serverTime: new Date().toISOString()
      });
    }

    // Intentionally no generic state-write endpoint. The next server milestone
    // adds validated commands (construction, recruitment, research, dispatch)
    // and advances production from database time, never the player's device clock.
    return reply({ error: "Not found" }, 404);
  }
};
