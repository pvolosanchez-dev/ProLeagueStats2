-- Keep member-only group-stage policies away from anon requests.
-- Public visitors get the dedicated public-league read policies; signed-in members
-- retain their previous member/admin access.

drop policy if exists season_groups_manage_admin on public.season_groups;
create policy season_groups_manage_admin
  on public.season_groups for all to authenticated
  using (exists (
    select 1 from public.seasons s
    where s.id = season_groups.season_id
      and private.is_league_admin(s.league_id)
  ))
  with check (exists (
    select 1 from public.seasons s
    where s.id = season_groups.season_id
      and private.is_league_admin(s.league_id)
  ));

drop policy if exists season_groups_read_active_member on public.season_groups;
create policy season_groups_read_active_member
  on public.season_groups for select to authenticated
  using (exists (
    select 1
    from public.seasons s
    join public.league_members lm on lm.league_id = s.league_id
    where s.id = season_groups.season_id
      and lm.user_id = (select auth.uid())
      and lm.status = 'active'
  ));

drop policy if exists season_group_teams_manage_admin on public.season_group_teams;
create policy season_group_teams_manage_admin
  on public.season_group_teams for all to authenticated
  using (exists (
    select 1
    from public.season_groups sg
    join public.seasons s on s.id = sg.season_id
    where sg.id = season_group_teams.group_id
      and private.is_league_admin(s.league_id)
  ))
  with check (exists (
    select 1
    from public.season_groups sg
    join public.seasons s on s.id = sg.season_id
    where sg.id = season_group_teams.group_id
      and private.is_league_admin(s.league_id)
  ));

drop policy if exists season_group_teams_read_active_member on public.season_group_teams;
create policy season_group_teams_read_active_member
  on public.season_group_teams for select to authenticated
  using (exists (
    select 1
    from public.season_groups sg
    join public.seasons s on s.id = sg.season_id
    join public.league_members lm on lm.league_id = s.league_id
    where sg.id = season_group_teams.group_id
      and lm.user_id = (select auth.uid())
      and lm.status = 'active'
  ));
