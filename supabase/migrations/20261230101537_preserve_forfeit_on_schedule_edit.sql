-- Preserve an existing administrative DF result when only its schedule or venue is edited.
-- A manual score/status change clears the DF marker so the real score is counted normally.

create or replace function private._owner_edit_match(
  p_match_id text,
  p_round integer,
  p_date timestamptz,
  p_venue text,
  p_home_score integer,
  p_away_score integer,
  p_mvp_player_id text,
  p_went_to_overtime boolean
)
returns public.matches
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_match public.matches%rowtype;
  v_actor uuid := auth.uid();
  v_new_status text;
  v_stats_home integer;
  v_stats_away integer;
  v_has_stats boolean;
begin
  if v_actor is null then raise exception 'Debes iniciar sesión.'; end if;
  select * into v_match from public.matches where id = p_match_id for update;
  if not found then raise exception 'Partido no encontrado.'; end if;

  if not exists (
    select 1 from public.league_members lm
    where lm.league_id = v_match.league_id and lm.user_id = v_actor
      and lm.status = 'active' and lm.role = 'owner'
  ) then raise exception 'Solo el dueño de la liga puede editar manualmente las jornadas.'; end if;
  if exists (
    select 1 from public.leagues l
    where l.id = v_match.league_id and l.status = 'paused'
  ) then raise exception 'La liga está suspendida.'; end if;
  if p_round is null or p_round < 1 or p_date is null then
    raise exception 'La jornada y fecha del partido son obligatorias.';
  end if;
  if (p_home_score is not null and (p_home_score < 0 or p_home_score > 99))
    or (p_away_score is not null and (p_away_score < 0 or p_away_score > 99)) then
    raise exception 'Marcador inválido.';
  end if;
  if p_mvp_player_id is not null and not exists (
    select 1 from public.players p
    where p.id = p_mvp_player_id and p.team_id in (v_match.home_team_id, v_match.away_team_id)
  ) then raise exception 'El MVP debe pertenecer a uno de los equipos del partido.'; end if;

  select exists(
    select 1 from public.match_player_stats where match_id = p_match_id
  ) into v_has_stats;

  if v_has_stats then
    select
      coalesce(sum(s.goals) filter (where p.team_id = v_match.home_team_id), 0),
      coalesce(sum(s.goals) filter (where p.team_id = v_match.away_team_id), 0)
    into v_stats_home, v_stats_away
    from public.match_player_stats s
    join public.players p on p.id = s.player_id
    where s.match_id = p_match_id;

    if p_home_score is distinct from v_stats_home or p_away_score is distinct from v_stats_away or p_mvp_player_id is distinct from v_match.mvp_player_id then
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

      delete from public.match_player_stats where match_id = p_match_id;
    end if;
  end if;

  v_new_status := case
    when p_home_score is null or p_away_score is null then 'scheduled'
    else 'finished'
  end;

  update public.matches
  set
    round = p_round,
    date = p_date,
    venue = coalesce(p_venue, ''),
    home_score = p_home_score,
    away_score = p_away_score,
    status = v_new_status,
    mvp_player_id = p_mvp_player_id,
    went_to_overtime = coalesce(p_went_to_overtime, false),
    is_forfeit = case
      when p_home_score is distinct from v_match.home_score
        or p_away_score is distinct from v_match.away_score
        or v_new_status is distinct from v_match.status
      then false
      else v_match.is_forfeit
    end
  where id = p_match_id
  returning * into v_match;

  return v_match;
end;
$function$;
