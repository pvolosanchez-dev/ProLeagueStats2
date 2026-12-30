-- Allow the league owner to explicitly confirm a repeated matchup while editing a match round.
-- The existing owner_edit_match RPC remains unchanged and continues to reject duplicates by default.

create or replace function private._owner_edit_match_allow_repeat(
  p_match_id text,
  p_round integer,
  p_date timestamptz,
  p_venue text,
  p_home_score integer,
  p_away_score integer,
  p_mvp_player_id text,
  p_went_to_overtime boolean,
  p_allow_repeated_matchup boolean
)
returns public.matches
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_match public.matches%rowtype;
  v_duplicate_id text;
  v_duplicate_round integer;
  v_temp_round integer;
  v_result public.matches%rowtype;
begin
  if not p_allow_repeated_matchup then
    return private._owner_edit_match(
      p_match_id, p_round, p_date, p_venue,
      p_home_score, p_away_score, p_mvp_player_id, p_went_to_overtime
    );
  end if;

  select * into v_match
  from public.matches
  where id = p_match_id
  for update;

  if not found then
    raise exception 'Partido no encontrado.';
  end if;

  -- Temporarily move the conflicting fixture inside this transaction. The original
  -- owner-edit function still performs all authorization, validation and stat cleanup.
  select m.id, m.round
    into v_duplicate_id, v_duplicate_round
  from public.matches m
  where m.league_id = v_match.league_id
    and m.season_id is not distinct from v_match.season_id
    and m.phase = v_match.phase
    and m.round = p_round
    and m.id <> p_match_id
    and (
      (m.home_team_id = v_match.home_team_id and m.away_team_id = v_match.away_team_id)
      or (m.home_team_id = v_match.away_team_id and m.away_team_id = v_match.home_team_id)
    )
  order by m.id
  limit 1
  for update;

  if v_duplicate_id is not null then
    select coalesce(max(round), 0) + 1000
      into v_temp_round
    from public.matches
    where league_id = v_match.league_id
      and season_id is not distinct from v_match.season_id
      and phase = v_match.phase;

    update public.matches set round = v_temp_round where id = v_duplicate_id;
  end if;

  begin
    v_result := private._owner_edit_match(
      p_match_id, p_round, p_date, p_venue,
      p_home_score, p_away_score, p_mvp_player_id, p_went_to_overtime
    );
  exception when others then
    if v_duplicate_id is not null then
      update public.matches set round = v_duplicate_round where id = v_duplicate_id;
    end if;
    raise;
  end;

  if v_duplicate_id is not null then
    update public.matches set round = v_duplicate_round where id = v_duplicate_id;
  end if;

  return v_result;
end;
$function$;

create or replace function public.owner_edit_match_allow_repeat(
  p_match_id text,
  p_round integer,
  p_date timestamptz,
  p_venue text,
  p_home_score integer,
  p_away_score integer,
  p_mvp_player_id text,
  p_went_to_overtime boolean,
  p_allow_repeated_matchup boolean
)
returns public.matches
language sql
security invoker
set search_path = ''
as $function$
  select private._owner_edit_match_allow_repeat(
    p_match_id, p_round, p_date, p_venue,
    p_home_score, p_away_score, p_mvp_player_id,
    p_went_to_overtime, p_allow_repeated_matchup
  );
$function$;

revoke all on function private._owner_edit_match_allow_repeat(text, integer, timestamptz, text, integer, integer, text, boolean, boolean) from public, anon;
grant execute on function private._owner_edit_match_allow_repeat(text, integer, timestamptz, text, integer, integer, text, boolean, boolean) to authenticated;
revoke all on function public.owner_edit_match_allow_repeat(text, integer, timestamptz, text, integer, integer, text, boolean, boolean) from public, anon;
grant execute on function public.owner_edit_match_allow_repeat(text, integer, timestamptz, text, integer, integer, text, boolean, boolean) to authenticated;
