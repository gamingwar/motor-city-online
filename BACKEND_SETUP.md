# Steel Alert — Build 0007 cloud saves

## Deployment

1. Apply `supabase/migrations/001_initial_schema.sql` if the initial schema is not already installed.
2. Apply `supabase/migrations/002_personal_cloud_saves.sql` in the Supabase SQL Editor.
3. Deploy the Worker in `worker/` to the configured Cloudflare account. It uses the existing Supabase project settings described by the Worker configuration.
4. Set the three public values in `cloud-config.js` to the Supabase project URL, its publishable/anon key, and the deployed Worker URL. Publish the updated site to GitHub Pages.
5. Open Cloud saves in the game, create an account or sign in, then choose the campaign to keep. On a new account with a browser campaign, the first connection copies it automatically.

The connection settings can also be entered in the Cloud saves dialog for a single browser while testing. These settings override the published defaults on that browser.

## Behavior

Personal campaigns sync approximately every 20 seconds while the game is running. The browser continues saving locally when the network is unavailable. If another device has updated the cloud save, syncing stops until the player chooses which copy to keep. The reset control resets the local campaign. It does not erase the cloud copy.

Snapshots are intended for personal play. They are stored separately from the multiplayer simulation and are not imported into the authoritative world. Offline progress still uses the prototype's local clock. A server-authoritative shared simulation remains future work.

## Local checks

Run `node --test tests/cloud-save.test.mjs` from the repository root. The test uses a simulated database connection and does not deploy or access a live account.
