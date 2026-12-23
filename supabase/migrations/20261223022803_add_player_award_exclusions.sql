create table if not exists public.player_award_exclusions (
  id text primary key,
  league_id text not null references public.leagues(id) on delete cascade,
  season_id text not null references public.seasons(id) on delete cascade,
  player_id text not null references public.players(id) on delete cascade,
  award_type text not null check (award_type in ('all', 'ballon_or', 'golden_boot', 'puskas')),
  created_at timestamptz not null default now(),
  unique (league_id, season_id, player_id, award_type)
);

create index if not exists player_award_exclusions_lookup_idx
  on public.player_award_exclusions (league_id, season_id, award_type);

alter table public.player_award_exclusions enable row level security;

drop policy if exists player_award_exclusions_read on public.player_award_exclusions;
create policy player_award_exclusions_read
  on public.player_award_exclusions for select to anon, authenticated
  using (true);

drop policy if exists player_award_exclusions_admin_insert on public.player_award_exclusions;
create policy player_award_exclusions_admin_insert
  on public.player_award_exclusions for insert to authenticated
  with check (private.is_league_admin(league_id));

drop policy if exists player_award_exclusions_admin_delete on public.player_award_exclusions;
create policy player_award_exclusions_admin_delete
  on public.player_award_exclusions for delete to authenticated
  using (private.is_league_admin(league_id));

grant select on public.player_award_exclusions to anon, authenticated;
grant insert, delete on public.player_award_exclusions to authenticated;
