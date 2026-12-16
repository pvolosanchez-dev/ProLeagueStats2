-- Allow active captains to register results only for matches involving their own team.
-- The security-definer function keeps the permission check inside the database,
-- because direct UPDATE on matches remains restricted to league owners/admins.

create or replace function private._register_match_result(
  p_match_id text,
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
  v_is_admin boolean;
  v_is_match_captain boolean;
begin
  if v_actor is null then
    raise exception 'Debes iniciar sesión.';
  end if;

  select * into v_match
  from public.matches
  where id = p_match_id
  for update;

  if not found then
    raise exception 'Partido no encontrado.';
  end if;

  if exists (
    select 1 from public.leagues l
    where l.id = v_match.league_id and l.status = 'paused'
  ) then
    raise exception 'La liga está suspendida. No se pueden modificar resultados mientras esté pausada.';
  end if;

  select exists (
    select 1 from public.league_members lm
    where lm.league_id = v_match.league_id
      and lm.user_id = v_actor
      and lm.status = 'active'
      and lm.role in ('owner', 'admin')
  ) into v_is_admin;

  select exists (
    select 1 from public.league_members lm
    where lm.league_id = v_match.league_id
      and lm.user_id = v_actor
      and lm.status = 'active'
      and lm.role = 'captain'
      and lm.team_id in (v_match.home_team_id, v_match.away_team_id)
  ) into v_is_match_captain;

  if not v_is_admin and not v_is_match_captain then
    raise exception 'Solo el propietario, administrador o capitán de uno de los equipos puede registrar resultados.';
  end if;

  if p_home_score is null or p_away_score is null
    or p_home_score < 0 or p_away_score < 0
    or p_home_score > 99 or p_away_score > 99 then
    raise exception 'Los resultados deben ser números enteros entre 0 y 99.';
  end if;

  if p_mvp_player_id is not null and not exists (
    select 1 from public.players p
    where p.id = p_mvp_player_id
      and p.team_id in (v_match.home_team_id, v_match.away_team_id)
  ) then
    raise exception 'El MVP debe pertenecer a uno de los equipos del partido.';
  end if;

  update public.matches
  set
    home_score = p_home_score,
    away_score = p_away_score,
    status = 'finished',
    mvp_player_id = p_mvp_player_id,
    went_to_overtime = coalesce(p_went_to_overtime, false)
  where id = p_match_id
  returning * into v_match;

  return v_match;
end;
$function$;

create or replace function public.register_match_result(
  p_match_id text,
  p_home_score integer,
  p_away_score integer,
  p_mvp_player_id text,
  p_went_to_overtime boolean
)
returns public.matches
language sql
security invoker
set search_path = ''
as $function$
  select private._register_match_result(
    p_match_id,
    p_home_score,
    p_away_score,
    p_mvp_player_id,
    p_went_to_overtime
  );
$function$;

grant usage on schema private to authenticated;
revoke all on function private._register_match_result(text, integer, integer, text, boolean) from public, anon;
grant execute on function private._register_match_result(text, integer, integer, text, boolean) to authenticated;

revoke all on function public.register_match_result(text, integer, integer, text, boolean) from public, anon;
grant execute on function public.register_match_result(text, integer, integer, text, boolean) to authenticated;
