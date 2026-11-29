create or replace function public.replace_match_player_stats(p_match_id text, p_stats jsonb)
returns setof public.match_player_stats
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_match public.matches%rowtype;
  v_actor uuid := auth.uid();
  v_home_goals integer;
  v_away_goals integer;
  v_mvp_count integer;
  v_has_previous boolean;
begin
  if v_actor is null then raise exception 'Debes iniciar sesión.'; end if;

  select * into v_match from public.matches where id = p_match_id for update;
  if not found then raise exception 'Partido no encontrado.'; end if;
  if v_match.status <> 'finished' then raise exception 'Primero debes registrar el resultado del partido.'; end if;

  if not exists (
    select 1 from public.league_members lm
    where lm.league_id = v_match.league_id and lm.user_id = v_actor
      and lm.status = 'active'
      and (lm.role in ('owner', 'admin')
        or (lm.role = 'captain' and lm.team_id in (v_match.home_team_id, v_match.away_team_id)))
  ) then raise exception 'No tienes permisos para registrar estadísticas de este partido.'; end if;

  if coalesce(jsonb_typeof(p_stats), '') <> 'array' then
    raise exception 'Las estadísticas deben enviarse como una lista.';
  end if;

  if exists (
    select 1 from jsonb_to_recordset(p_stats) as s(player_id text, goals integer, assists integer, is_mvp boolean)
    where s.player_id is null or s.goals is null or s.assists is null or s.goals < 0 or s.assists < 0
  ) then raise exception 'Los datos de los jugadores no son válidos.'; end if;

  if (
    select count(*) from jsonb_to_recordset(p_stats) as s(player_id text, goals integer, assists integer, is_mvp boolean)
  ) <> (
    select count(distinct s.player_id) from jsonb_to_recordset(p_stats) as s(player_id text, goals integer, assists integer, is_mvp boolean)
  ) then raise exception 'Un jugador no puede aparecer dos veces en el mismo partido.'; end if;

  if exists (
    select 1 from jsonb_to_recordset(p_stats) as s(player_id text, goals integer, assists integer, is_mvp boolean)
    left join public.players p on p.id = s.player_id
    where p.id is null or p.team_id not in (v_match.home_team_id, v_match.away_team_id)
  ) then raise exception 'Uno de los jugadores no pertenece a los equipos de este partido.'; end if;

  select
    coalesce(sum(s.goals) filter (where p.team_id = v_match.home_team_id), 0),
    coalesce(sum(s.goals) filter (where p.team_id = v_match.away_team_id), 0),
    count(*) filter (where coalesce(s.is_mvp, false))
  into v_home_goals, v_away_goals, v_mvp_count
  from jsonb_to_recordset(p_stats) as s(player_id text, goals integer, assists integer, is_mvp boolean)
  join public.players p on p.id = s.player_id;

  if v_home_goals <> coalesce(v_match.home_score, 0) or v_away_goals <> coalesce(v_match.away_score, 0) then
    raise exception 'Los goles registrados por jugador (%) deben coincidir con el resultado (%).',
      concat(v_home_goals, '-', v_away_goals),
      concat(coalesce(v_match.home_score, 0), '-', coalesce(v_match.away_score, 0));
  end if;
  if v_mvp_count > 1 then raise exception 'Solo puede haber un MVP por partido.'; end if;

  select exists(select 1 from public.match_player_stats where match_id = p_match_id) into v_has_previous;
  if v_has_previous then
    update public.players p
    set games_played = greatest(0, p.games_played - 1)
    where p.team_id in (v_match.home_team_id, v_match.away_team_id)
      and not exists (
        select 1 from public.match_player_stats old
        where old.match_id = p_match_id and old.player_id = p.id
      );

    update public.players p
    set
      games_played = greatest(0, p.games_played - 1),
      goals = greatest(0, p.goals - old_stats.goals),
      assists = greatest(0, p.assists - old_stats.assists),
      mvp_awards = greatest(0, p.mvp_awards - old_stats.mvp_awards)
    from (
      select player_id, sum(goals)::integer as goals, sum(assists)::integer as assists,
        count(*) filter (where is_mvp)::integer as mvp_awards
      from public.match_player_stats where match_id = p_match_id group by player_id
    ) old_stats
    where p.id = old_stats.player_id;
  end if;

  delete from public.match_player_stats where match_id = p_match_id;

  insert into public.match_player_stats (id, match_id, player_id, goals, assists, is_mvp)
  select 'match-stat-' || md5(random()::text || clock_timestamp()::text || s.player_id),
    p_match_id, s.player_id, s.goals, s.assists, coalesce(s.is_mvp, false)
  from jsonb_to_recordset(p_stats) as s(player_id text, goals integer, assists integer, is_mvp boolean);

  update public.players p
  set games_played = p.games_played + 1,
    goals = p.goals + s.goals,
    assists = p.assists + s.assists,
    mvp_awards = p.mvp_awards + case when coalesce(s.is_mvp, false) then 1 else 0 end
  from jsonb_to_recordset(p_stats) as s(player_id text, goals integer, assists integer, is_mvp boolean)
  where p.id = s.player_id;

  update public.matches
  set mvp_player_id = (
    select s.player_id from jsonb_to_recordset(p_stats) as s(player_id text, goals integer, assists integer, is_mvp boolean)
    where coalesce(s.is_mvp, false) limit 1
  )
  where id = p_match_id;

  return query select * from public.match_player_stats
    where match_id = p_match_id order by created_at asc;
end;
$function$;

create or replace function public.set_team_captain(p_team_id text, p_captain_id uuid)
returns public.teams
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_team public.teams%rowtype;
  v_captain public.league_members%rowtype;
  v_actor uuid := auth.uid();
begin
  if v_actor is null then raise exception 'Debes iniciar sesión.'; end if;

  select * into v_team from public.teams where id = p_team_id for update;
  if not found then raise exception 'Equipo no encontrado.'; end if;

  if not exists (
    select 1 from public.league_members lm
    where lm.league_id = v_team.league_id and lm.user_id = v_actor
      and lm.status = 'active' and lm.role in ('owner', 'admin')
  ) then raise exception 'Solo el propietario o administrador puede asignar capitanes.'; end if;

  if exists (select 1 from public.leagues l where l.id = v_team.league_id and l.status = 'paused') then
    raise exception 'La liga está suspendida.';
  end if;

  if p_captain_id is not null then
    select * into v_captain from public.league_members
    where league_id = v_team.league_id and user_id = p_captain_id and status = 'active'
    for update;
    if not found then raise exception 'El capitán debe ser miembro activo de la liga.'; end if;
    if v_captain.team_id is distinct from v_team.id then
      raise exception 'El capitán debe pertenecer a este equipo.';
    end if;
  end if;

  if v_team.captain_id is not null and v_team.captain_id is distinct from p_captain_id then
    update public.league_members set role = 'player'
    where league_id = v_team.league_id and user_id = v_team.captain_id
      and status = 'active' and role = 'captain' and team_id = v_team.id;
  end if;

  if p_captain_id is not null then
    update public.league_members set role = 'captain'
    where league_id = v_team.league_id and user_id = p_captain_id
      and status = 'active' and role = 'player';
  end if;

  update public.teams set captain_id = p_captain_id
  where id = p_team_id returning * into v_team;
  return v_team;
end;
$function$;

revoke all on function public.replace_match_player_stats(text, jsonb) from public;
revoke all on function public.replace_match_player_stats(text, jsonb) from anon;
grant execute on function public.replace_match_player_stats(text, jsonb) to authenticated;
revoke all on function public.set_team_captain(text, uuid) from public;
revoke all on function public.set_team_captain(text, uuid) from anon;
grant execute on function public.set_team_captain(text, uuid) to authenticated;
