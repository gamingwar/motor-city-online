(() => {
  const SESSION_KEY = "steelAlertCloudSession";
  const CONFIG_KEY = "steelAlertCloudConfig";
  const LOCAL_KEY = "steelAlertSaveV2";
  const SYNC_KEY = "steelAlertCloudRevision";
  let config = { ...window.STEEL_CLOUD_CONFIG, ...JSON.parse(localStorage.getItem(CONFIG_KEY) || "{}") };
  let session = JSON.parse(localStorage.getItem(SESSION_KEY) || "null");
  let revision = null;
  let enabled = false;
  let dirty = false;
  let busy = false;
  let message = "Local saves active";

  const dialog = document.createElement("dialog");
  dialog.style.cssText = "max-width:440px;width:94%;background:#1b2a21;color:#e7e9dc;border:1px solid #71835f;border-radius:6px;padding:20px;z-index:10";
  dialog.innerHTML = `
    <h2 style="margin-top:0">Cloud campaign saves</h2>
    <p id="cloudMessage" role="status"></p>
    <details id="cloudSetup"><summary>Connection settings</summary>
      <p class="muted">Enter the public settings for this game's deployment.</p>
      <label>Supabase project URL<input id="cloudProject" type="url"></label>
      <label>Supabase public key<input id="cloudKey" type="text"></label>
      <label>Game API URL<input id="cloudApi" type="url"></label>
      <button id="cloudConfigSave">Save settings</button>
    </details>
    <div id="cloudLogin">
      <p><label>Email<input id="cloudEmail" type="email" autocomplete="email"></label></p>
      <p><label>Password<input id="cloudPassword" type="password" autocomplete="current-password"></label></p>
      <button id="cloudSignIn">Sign in</button> <button id="cloudSignUp">Create account</button>
    </div>
    <div id="cloudActions" hidden>
      <p class="muted">Choose which campaign to keep when connecting. Automatic uploads begin after you choose.</p>
      <button id="cloudLoad">Load cloud save</button>
      <button id="cloudUpload">Use this browser save</button>
      <button id="cloudSignOut">Sign out</button>
    </div>
    <p><button id="cloudClose">Close</button></p>`;
  document.body.append(dialog);
  dialog.querySelectorAll("input").forEach(input => {
    input.style.cssText = "display:block;width:100%;padding:8px;margin:4px 0 8px;background:#101815;color:#e7e9dc;border:1px solid #587260";
  });
  const el = id => dialog.querySelector("#" + id);
  const badge = document.createElement("button");
  badge.textContent = "Cloud saves";
  badge.style.cssText = "font-size:11px;padding:5px 8px";
  document.querySelector(".header-right").prepend(badge);
  badge.onclick = () => dialog.showModal();
  el("cloudClose").onclick = () => dialog.close();
  const configured = () => Boolean(config.supabaseUrl && config.publicKey && config.apiUrl);
  const trim = value => value.trim().replace(/\/+$/, "");
  function display(text) {
    message = text;
    el("cloudMessage").textContent = message;
    el("cloudLogin").hidden = Boolean(session);
    el("cloudActions").hidden = !session;
    badge.textContent = enabled ? "Cloud connected" : "Cloud saves";
  }
  function fillSettings() {
    el("cloudProject").value = config.supabaseUrl || "";
    el("cloudKey").value = config.publicKey || "";
    el("cloudApi").value = config.apiUrl || "";
  }
  function storeSession(value) {
    session = value;
    if (value) localStorage.setItem(SESSION_KEY, JSON.stringify(value));
    else localStorage.removeItem(SESSION_KEY);
  }
  function acceptSession(value) {
    storeSession({ access_token: value.access_token, refresh_token: value.refresh_token,
      expires_at: value.expires_at || Math.floor(Date.now() / 1000) + (value.expires_in || 3600) });
  }
  async function auth(path, data) {
    const response = await fetch(trim(config.supabaseUrl) + "/auth/v1/" + path, {
      method: "POST", headers: { apikey: config.publicKey, "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.msg || result.error_description || "Sign-in failed");
    return result;
  }
  async function api(method, body) {
    if (!session) throw Error("Sign in first");
    if (session.expires_at <= Date.now() / 1000 + 30) {
      acceptSession(await auth("token?grant_type=refresh_token", { refresh_token: session.refresh_token }));
    }
    const response = await fetch(trim(config.apiUrl) + "/api/personal-save", {
      method, headers: { Authorization: "Bearer " + session.access_token, "Content-Type": "application/json" },
      ...(body ? { body: JSON.stringify(body) } : {})
    });
    const result = await response.json();
    if (!response.ok) {
      if (response.status === 409) enabled = false;
      throw Error(result.error || "Cloud request failed");
    }
    return result;
  }
  async function connect() {
    enabled = false;
    const remote = await api("GET");
    revision = remote.revision;
    if (!remote.snapshot && s.started) {
      await upload();
      display("Browser campaign copied to the cloud.");
    } else if (remote.snapshot && localStorage.getItem(SYNC_KEY) === String(remote.revision) && s.started) {
      enabled = true;
      dirty = true;
      display("Cloud connected. Automatic sync is on.");
    } else if (!remote.snapshot) {
      enabled = true;
      display("Cloud connected. Your next campaign will be saved.");
    } else {
      display("Cloud campaign found. Load it or choose this browser save.");
    }
  }
  async function upload() {
    if (!s.started) throw Error("Start a campaign before uploading.");
    const snapshot = JSON.parse(localStorage.getItem(LOCAL_KEY) || "null");
    if (!snapshot) throw Error("No browser campaign found.");
    dirty = false;
    try {
      const result = await api("POST", { snapshot, revision });
      revision = result.revision;
      localStorage.setItem(SYNC_KEY, String(revision));
      enabled = true;
    } catch (error) {
      dirty = true;
      throw error;
    }
  }
  async function action(fn) {
    if (busy) return;
    busy = true;
    try { await fn(); } catch (error) { display(error.message || "Cloud unavailable. Browser saving continues."); }
    finally { busy = false; }
  }
  el("cloudConfigSave").onclick = () => action(async () => {
    if (session) throw Error("Sign out before changing connection settings.");
    config = { supabaseUrl: trim(el("cloudProject").value), publicKey: el("cloudKey").value.trim(), apiUrl: trim(el("cloudApi").value) };
    if (!configured()) throw Error("Fill in all three connection settings.");
    localStorage.setItem(CONFIG_KEY, JSON.stringify(config));
    display("Connection settings saved.");
  });
  async function signIn(signup) {
    if (!configured()) { el("cloudSetup").open = true; throw Error("Enter the connection settings first."); }
    const email = el("cloudEmail").value.trim();
    const password = el("cloudPassword").value;
    if (!email || !password) throw Error("Enter your email and password.");
    const result = await auth(signup ? "signup" : "token?grant_type=password", { email, password });
    el("cloudPassword").value = "";
    if (!result.access_token) { display("Check your email to confirm your account, then sign in."); return; }
    acceptSession(result);
    localStorage.removeItem(SYNC_KEY);
    await connect();
  }
  el("cloudSignIn").onclick = () => action(() => signIn(false));
  el("cloudSignUp").onclick = () => action(() => signIn(true));
  el("cloudLoad").onclick = () => action(async () => {
    const remote = await api("GET");
    if (!remote.snapshot) throw Error("No cloud campaign exists yet.");
    if (!confirm("Replace this browser campaign with the cloud campaign?")) return;
    load(remote.snapshot);
    if (s.started) $("startModal").classList.add("hidden");
    render();
    revision = remote.revision;
    localStorage.setItem(SYNC_KEY, String(revision));
    enabled = true;
    save();
    display("Cloud campaign loaded. Automatic sync is on.");
  });
  el("cloudUpload").onclick = () => action(async () => {
    if (!confirm("Replace the cloud campaign with this browser save?")) return;
    const remote = await api("GET");
    revision = remote.revision;
    await upload();
    display("Browser campaign uploaded. Automatic sync is on.");
  });
  el("cloudSignOut").onclick = () => {
    if (busy) return;
    enabled = false;
    revision = null;
    storeSession(null);
    localStorage.removeItem(SYNC_KEY);
    display("Signed out. Browser saving continues.");
  };
  window.SteelCloud = { changed() { dirty = true; } };
  setInterval(() => {
    if (!enabled || !dirty || busy || !s.started) return;
    action(async () => { await upload(); display("Cloud save synced."); });
  }, 20000);
  fillSettings();
  display(configured() ? "Sign in to sync campaigns." : "Cloud connection has not been configured.");
  if (!configured()) el("cloudSetup").open = true;
  if (session && configured()) action(connect);
})();
