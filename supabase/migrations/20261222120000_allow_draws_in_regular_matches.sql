-- Regular-season and group-stage matches may finish tied.
-- Knockout matches and overtime results must still have a winner.
create or replace function public.prevent_tied_decisive_matches()
returns trigger
language plpgsql
set search_path = ''
as $function$
begin
  if new.status = 'finished'
    and new.home_score is not null
    and new.away_score is not null
    and new.home_score = new.away_score
    and (new.phase = 'playoff' or coalesce(new.went_to_overtime, false)) then
    raise exception 'Los partidos de eliminación y los decididos en tiempo extra deben tener un ganador.';
  end if;

  return new;
end;
$function$;

drop trigger if exists prevent_tied_decisive_matches on public.matches;

create trigger prevent_tied_decisive_matches
before insert or update of home_score, away_score, status, phase, went_to_overtime
on public.matches
for each row
execute function public.prevent_tied_decisive_matches();
