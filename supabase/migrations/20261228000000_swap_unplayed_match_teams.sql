-- Safely exchange one team slot between two unplayed regular-season fixtures.
create or replace function private._swap_unplayed_match_teams(
  p_first_match_id text,
  p_second_match_id text,
  p_first_slot text,
  p_second_slot text
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_first public.matches%rowtype;
  v_second public.matches%rowtype;
  v_first_team text;
  v_second_team text;
  v_first_home text;
  v_first_away text;
  v_second_home text;
  v_second_away text;
  v_actor uuid := auth.uid();
begin
  if v_actor is null then raise exception 'Debes iniciar sesión.'; end if;
  if p_first_match_id = p_second_match_id then
    raise exception 'Selecciona dos partidos diferentes.';
  end if;
  if p_first_slot is null or p_second_slot is null
    or p_first_slot not in ('home', 'away')
    or p_second_slot not in ('home', 'away') then
    raise exception 'La posición del equipo no es válida.';
  end if;

  -- Lock both rows in a stable order to avoid concurrent swaps deadlocking.
  if p_first_match_id < p_second_match_id then
    select * into v_first from public.matches where id = p_first_match_id for update;
    select * into v_second from public.matches where id = p_second_match_id for update;
  else
    select * into v_second from public.matches where id = p_second_match_id for update;
    select * into v_first from public.matches where id = p_first_match_id for update;
  end if;
    if v_first.id is null or v_second.id is null then raise exception 'Uno de los partidos no existe.'; end if;

  if v_first.league_id <> v_second.league_id
    or v_first.season_id is distinct from v_second.season_id
    or v_first.phase <> 'regular'
    or v_second.phase <> 'regular' then
    raise exception 'Solo puedes intercambiar partidos de la misma temporada y fase regular.';
  end if;
  if exists (
    select 1 from public.leagues l
    where l.id = v_first.league_id and l.status = 'paused'
  ) then raise exception 'La liga está suspendida.'; end if;
  if not exists (
    select 1 from public.league_members lm
    where lm.league_id = v_first.league_id
      and lm.user_id = v_actor
      and lm.status = 'active'
      and lm.role = 'owner'
  ) then raise exception 'Solo el propietario puede editar los enfrentamientos.'; end if;

  if v_first.status <> 'scheduled' or v_second.status <> 'scheduled'
    or v_first.home_score is not null or v_first.away_score is not null
    or v_second.home_score is not null or v_second.away_score is not null then
    raise exception 'Solo se pueden editar partidos que todavía no se han jugado.';
  end if;

  v_first_team := case when p_first_slot = 'home' then v_first.home_team_id else v_first.away_team_id end;
  v_second_team := case when p_second_slot = 'home' then v_second.home_team_id else v_second.away_team_id end;
  if v_first_team = v_second_team then
    raise exception 'Selecciona dos equipos diferentes para intercambiar.';
  end if;

  v_first_home := case when p_first_slot = 'home' then v_second_team else v_first.home_team_id end;
  v_first_away := case when p_first_slot = 'away' then v_second_team else v_first.away_team_id end;
  v_second_home := case when p_second_slot = 'home' then v_first_team else v_second.home_team_id end;
  v_second_away := case when p_second_slot = 'away' then v_first_team else v_second.away_team_id end;

  if v_first_home = v_first_away or v_second_home = v_second_away then
    raise exception 'Un equipo no puede enfrentarse a sí mismo.';
  end if;

  -- If both fixtures are in the same round, all four team slots must remain distinct.
  if v_first.round = v_second.round
    and (
      v_first_home in (v_second_home, v_second_away)
      or v_first_away in (v_second_home, v_second_away)
    ) then
    raise exception 'Un equipo no puede jugar dos partidos en la misma jornada.';
  end if;
  if (v_first_home = v_second_home and v_first_away = v_second_away)
    or (v_first_home = v_second_away and v_first_away = v_second_home) then
    raise exception 'El intercambio dejaría el mismo enfrentamiento en dos jornadas.';
  end if;

  if exists (
    select 1 from public.matches m
    where m.league_id = v_first.league_id
      and m.season_id is not distinct from v_first.season_id
      and m.phase = 'regular'
      and m.id not in (v_first.id, v_second.id)
      and (
        (m.home_team_id = v_first_home and m.away_team_id = v_first_away)
        or (m.home_team_id = v_first_away and m.away_team_id = v_first_home)
        or (m.home_team_id = v_second_home and m.away_team_id = v_second_away)
        or (m.home_team_id = v_second_away and m.away_team_id = v_second_home)
      )
  ) then raise exception 'El intercambio repetiría un enfrentamiento que ya existe en otra jornada.'; end if;

  -- Each team must still have at most one fixture in each affected round.
  if exists (
    select 1 from public.matches m
    where m.league_id = v_first.league_id
      and m.season_id is not distinct from v_first.season_id
      and m.phase = 'regular'
      and m.round = v_first.round
      and m.id not in (v_first.id, v_second.id)
      and (m.home_team_id in (v_first_home, v_first_away) or m.away_team_id in (v_first_home, v_first_away))
  ) or exists (
    select 1 from public.matches m
    where m.league_id = v_second.league_id
      and m.season_id is not distinct from v_second.season_id
      and m.phase = 'regular'
      and m.round = v_second.round
      and m.id not in (v_first.id, v_second.id)
      and (m.home_team_id in (v_second_home, v_second_away) or m.away_team_id in (v_second_home, v_second_away))
  ) then raise exception 'El intercambio haría que un equipo juegue dos partidos en la misma jornada.'; end if;

  update public.matches
  set home_team_id = v_first_home, away_team_id = v_first_away
  where id = v_first.id;
  update public.matches
  set home_team_id = v_second_home, away_team_id = v_second_away
  where id = v_second.id;

  return true;
end;
$function$;

create or replace function public.swap_unplayed_match_teams(
  p_first_match_id text,
  p_second_match_id text,
  p_first_slot text,
  p_second_slot text
)
returns boolean
language sql
security invoker
set search_path = ''
as $function$
  select private._swap_unplayed_match_teams(
    p_first_match_id, p_second_match_id, p_first_slot, p_second_slot
  );
$function$;

revoke all on function private._swap_unplayed_match_teams(text, text, text, text) from public, anon;
grant execute on function private._swap_unplayed_match_teams(text, text, text, text) to authenticated;
revoke all on function public.swap_unplayed_match_teams(text, text, text, text) from public, anon;
grant execute on function public.swap_unplayed_match_teams(text, text, text, text) to authenticated;
