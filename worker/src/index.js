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

export default {
  async fetch(request, env) {
    if (request.method === "OPTIONS") {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    const url = new URL(request.url);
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
