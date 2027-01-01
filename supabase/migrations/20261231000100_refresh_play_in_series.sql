create or replace function public.refresh_play_in_series(
  p_league_id text,
  p_season_id text,
  p_series_id text,
  p_first_leg_id text,
  p_second_leg_id text,
  p_home_team_id text,
  p_away_team_id text,
  p_home_seed integer,
  p_away_seed integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_user_id uuid := (select auth.uid());
  v_updated integer;
begin
  if v_user_id is null or not exists (
    select 1
    from public.league_members lm
    where lm.league_id = p_league_id
      and lm.user_id = v_user_id
      and lm.status = 'active'
      and lm.role in ('owner', 'admin')
  ) then
    raise exception 'Solo el propietario o administrador activo puede actualizar el Play-In.'
      using errcode = '42501';
  end if;

  if not exists (
    select 1 from public.matches m
    where m.id = p_first_leg_id
      and m.league_id = p_league_id
      and m.season_id = p_season_id
      and m.playoff_series_id = p_series_id
      and m.playoff_round = 'play-in'
      and m.playoff_leg = 1
      and m.phase = 'playoff'
      and m.status <> 'finished'
      and m.home_score is null
      and m.away_score is null
  ) or not exists (
    select 1 from public.matches m
    where m.id = p_second_leg_id
      and m.league_id = p_league_id
      and m.season_id = p_season_id
      and m.playoff_series_id = p_series_id
      and m.playoff_round = 'play-in'
      and m.playoff_leg = 2
      and m.phase = 'playoff'
      and m.status <> 'finished'
      and m.home_score is null
      and m.away_score is null
  ) then
    raise exception 'No se puede actualizar una serie que ya tiene resultados o no coincide con la temporada.'
      using errcode = '55000';
  end if;

  update public.matches
  set home_team_id = p_home_team_id,
      away_team_id = p_away_team_id,
      playoff_seed_home = p_home_seed,
      playoff_seed_away = p_away_seed
  where id = p_first_leg_id;

  update public.matches
  set home_team_id = p_away_team_id,
      away_team_id = p_home_team_id,
      playoff_seed_home = p_away_seed,
      playoff_seed_away = p_home_seed
  where id = p_second_leg_id;

  get diagnostics v_updated = row_count;
  if v_updated <> 1 then
    raise exception 'No se pudo actualizar la vuelta del Play-In.';
  end if;
end;
$function$;

revoke all on function public.refresh_play_in_series(text,text,text,text,text,text,text,integer,integer) from public;
revoke all on function public.refresh_play_in_series(text,text,text,text,text,text,text,integer,integer) from anon;
grant execute on function public.refresh_play_in_series(text,text,text,text,text,text,text,integer,integer) to authenticated;