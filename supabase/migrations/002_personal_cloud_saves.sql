-- Personal campaign snapshots remain separate from the multiplayer simulation.
alter table public.player_states
  add column if not exists personal_snapshot jsonb,
  add column if not exists snapshot_revision bigint not null default 0,
  add column if not exists snapshot_updated_at timestamptz;
