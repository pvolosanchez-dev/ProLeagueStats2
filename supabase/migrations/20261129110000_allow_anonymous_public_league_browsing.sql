-- Allow signed-out visitors to browse public competitions without exposing private league data.
-- The anon role receives column-level SELECT grants only for fields used by the public read-only pages.

revoke select on table public.leagues from anon;
grant select (
  id, name, description, sport, color, logo_url, is_public,
  format, playoff_format, group_stage_config, status, created_at
) on table public.leagues to anon;

revoke select on table public.teams from anon;
grant select (
  id, league_id, name, short_name, city, color, logo_url,
  description, created_at, banner_url
) on table public.teams to anon;

revoke select on table public.matches from anon;
grant select (
  id, league_id, round, date, venue, home_team_id, away_team_id,
  home_score, away_score, status, went_to_overtime, phase,
  playoff_round, playoff_series_id, playoff_leg,
  playoff_seed_home, playoff_seed_away
) on table public.matches to anon;

drop policy if exists anon_can_read_public_leagues on public.leagues;
create policy anon_can_read_public_leagues
  on public.leagues for select to anon
  using (is_public = true);

drop policy if exists anon_can_read_public_league_teams on public.teams;
create policy anon_can_read_public_league_teams
  on public.teams for select to anon
  using (
    exists (
      select 1 from public.leagues
      where leagues.id = teams.league_id
        and leagues.is_public = true
    )
  );

drop policy if exists anon_can_read_public_league_matches on public.matches;
create policy anon_can_read_public_league_matches
  on public.matches for select to anon
  using (
    exists (
      select 1 from public.leagues
      where leagues.id = matches.league_id
        and leagues.is_public = true
    )
  );
