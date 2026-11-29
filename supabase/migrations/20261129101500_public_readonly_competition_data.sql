-- Public visitors can read competition data for public leagues only.
-- Anonymous visitors receive SELECT on explicitly safe columns and no write privileges.

revoke all privileges on all tables in schema public from anon;
grant usage on schema public to anon;

-- Core public competition data. Sensitive ownership, invite, captain and user-link fields stay private.
grant select (id, name, description, sport, color, logo_url, is_public, format, playoff_format, group_stage_config, status, created_at)
  on public.leagues to anon;
grant select (id, league_id, name, short_name, city, color, logo_url, description, created_at, banner_url)
  on public.teams to anon;
grant select (id, league_id, season_id, round, date, venue, home_team_id, away_team_id, home_score, away_score, status, went_to_overtime, phase, playoff_round, playoff_series_id, playoff_leg, playoff_seed_home, playoff_seed_away)
  on public.matches to anon;

-- Public roster and performance data; user_id is deliberately not exposed.
grant select (id, team_id, name, position, jersey_number, photo_url, games_played, goals, assists, mvp_awards, yellow_cards, red_cards, minutes_played)
  on public.players to anon;
grant select (id, match_id, player_id, goals, assists, is_mvp, created_at)
  on public.match_player_stats to anon;

-- Public season history, awards and group-stage data.
grant select (id, league_id, name, status, phase, start_date, end_date, created_at, champion_team_id)
  on public.seasons to anon;
grant select (id, league_id, season_id, type, winner_player_id, voting_status, voting_started_at, voting_ends_at, winner_vote_count, winning_video_url, winning_video_duration_seconds, created_at, finalized_at)
  on public.season_awards to anon;
grant select (id, league_id, season_id, player_id, player_name, team_id, created_at, vote_count, is_winner, winning_video_url, winning_video_duration_seconds)
  on public.puskas_nominations to anon;
grant select (id, season_id, name, position)
  on public.season_groups to anon;
grant select (id, group_id, team_id)
  on public.season_group_teams to anon;

drop policy if exists anon_read_public_players on public.players;
create policy anon_read_public_players
  on public.players for select to anon
  using (exists (
    select 1
    from public.teams t
    join public.leagues l on l.id = t.league_id
    where t.id = players.team_id and l.is_public = true
  ));

drop policy if exists anon_read_public_match_player_stats on public.match_player_stats;
create policy anon_read_public_match_player_stats
  on public.match_player_stats for select to anon
  using (exists (
    select 1
    from public.matches m
    join public.leagues l on l.id = m.league_id
    where m.id = match_player_stats.match_id and l.is_public = true
  ));

drop policy if exists anon_read_public_seasons on public.seasons;
create policy anon_read_public_seasons
  on public.seasons for select to anon
  using (exists (
    select 1 from public.leagues l
    where l.id = seasons.league_id and l.is_public = true
  ));

drop policy if exists anon_read_public_season_awards on public.season_awards;
create policy anon_read_public_season_awards
  on public.season_awards for select to anon
  using (exists (
    select 1 from public.leagues l
    where l.id = season_awards.league_id and l.is_public = true
  ));

drop policy if exists anon_read_public_puskas_nominations on public.puskas_nominations;
create policy anon_read_public_puskas_nominations
  on public.puskas_nominations for select to anon
  using (exists (
    select 1 from public.leagues l
    where l.id = puskas_nominations.league_id and l.is_public = true
  ));

drop policy if exists anon_read_public_season_groups on public.season_groups;
create policy anon_read_public_season_groups
  on public.season_groups for select to anon
  using (exists (
    select 1
    from public.seasons s
    join public.leagues l on l.id = s.league_id
    where s.id = season_groups.season_id and l.is_public = true
  ));

drop policy if exists anon_read_public_season_group_teams on public.season_group_teams;
create policy anon_read_public_season_group_teams
  on public.season_group_teams for select to anon
  using (exists (
    select 1
    from public.season_groups sg
    join public.seasons s on s.id = sg.season_id
    join public.leagues l on l.id = s.league_id
    where sg.id = season_group_teams.group_id and l.is_public = true
  ));
