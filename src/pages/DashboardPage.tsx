import { Link } from 'react-router-dom';
import { Trophy, Users, CalendarDays, TrendingUp, ArrowRight, Swords, Activity, ChevronRight } from 'lucide-react';
import { useAuth, useAsync } from '@/hooks';
import { leagueService, teamService, matchService } from '@/services';
import { LoadingState, ErrorState, TeamBadge } from '@/components';
import { calculateStandings } from '@/utils/standings';
import { formatDate } from '@/utils/date';

export function DashboardPage() {
  const { user } = useAuth();
  const { data: leagues, loading: leaguesLoading, error: leaguesError } = useAsync(() => leagueService.getLeagues(), []);
  const { data: teams, loading: teamsLoading, error: teamsError } = useAsync(() => teamService.getTeams(), []);
  const { data: matches, loading: matchesLoading, error: matchesError } = useAsync(() => matchService.getMatches(), []);

  if (leaguesLoading || teamsLoading || matchesLoading) return <LoadingState />;
  if (leaguesError || teamsError || matchesError) return <ErrorState message={leaguesError || teamsError || matchesError || 'Error'} />;

  const finishedMatches = matches?.filter((m) => m.status === 'finished') ?? [];
  const scheduledMatches = matches?.filter((m) => m.status === 'scheduled') ?? [];
  const upcomingMatches = scheduledMatches.slice(0, 4);
  const firstLeague = leagues?.[0];
  const firstLeagueTeams = teams?.filter((t) => t.leagueId === firstLeague?.id) ?? [];
  const firstLeagueMatches = matches?.filter((m) => m.leagueId === firstLeague?.id) ?? [];
  const standings = firstLeague ? calculateStandings(firstLeagueTeams.map((t) => t.id), firstLeagueMatches) : [];
  const teamMap = new Map(teams?.map((t) => [t.id, t]));

  const stats = [
    { label: 'Ligas activas', value: leagues?.length ?? 0, icon: Trophy, note: 'Competiciones', tone: 'blue' },
    { label: 'Equipos', value: teams?.length ?? 0, icon: Users, note: 'Registrados', tone: 'slate' },
    { label: 'Partidos jugados', value: finishedMatches.length, icon: CalendarDays, note: 'Finalizados', tone: 'green' },
    { label: 'Por jugar', value: scheduledMatches.length, icon: TrendingUp, note: 'Programados', tone: 'gold' },
  ];

  return (
    <div className="animate-fade-in space-y-7">
      <section className="relative isolate overflow-hidden rounded-3xl border border-blue-400/20 bg-[#111d2b] px-6 py-7 shadow-[0_18px_55px_rgba(0,0,0,.22)] sm:px-8 sm:py-9">
        <div className="pls-grid absolute inset-0 -z-10 opacity-50" />
        <div className="absolute -right-16 -top-28 -z-10 h-80 w-80 rounded-full bg-blue-500/15 blur-3xl" />
        <div className="absolute -bottom-28 right-1/3 -z-10 h-64 w-64 rounded-full bg-cyan-500/10 blur-3xl" />
        <div className="relative max-w-2xl">
          <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-300/20 bg-blue-400/10 px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.18em] text-blue-200"><Activity size={13} />Centro de competición</div>
          <h1 className="text-2xl font-extrabold leading-tight text-white sm:text-3xl">Bienvenido, {user?.name?.split(' ')[0] || 'competidor'}</h1>
          <p className="mt-2 max-w-xl text-sm leading-6 text-slate-300">Toda la actividad de tus ligas, equipos y competiciones en un solo lugar.</p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link to="/dashboard/leagues/create" className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-950/40 transition hover:bg-blue-500">Crear competición <ArrowRight size={16} /></Link>
            <Link to="/dashboard/leagues" className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/5 px-4 py-2.5 text-sm font-semibold text-slate-100 transition hover:bg-white/10">Ver mis ligas</Link>
          </div>
        </div>
        <div className="absolute bottom-5 right-7 hidden items-center gap-3 opacity-25 xl:flex"><Trophy size={100} strokeWidth={0.8} /><span className="font-display text-5xl font-extrabold tracking-tighter">PLS</span></div>
      </section>

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {stats.map((stat) => <div key={stat.label} className="card group relative overflow-hidden p-5 transition-all duration-200 hover:-translate-y-0.5 hover:border-blue-400/30">
          <div className="absolute right-0 top-0 h-24 w-24 rounded-full bg-blue-500/[.04] blur-2xl transition group-hover:bg-blue-500/10" />
          <div className="relative flex items-start justify-between"><div><p className="text-xs font-semibold text-neutral-500">{stat.label}</p><p className="mt-2 text-3xl font-extrabold tracking-tight text-neutral-900">{stat.value}</p><p className="mt-1 text-[11px] text-neutral-500">{stat.note}</p></div><span className={`rounded-xl border p-3 ${stat.tone === 'blue' ? 'border-blue-400/20 bg-blue-500/10 text-blue-300' : stat.tone === 'green' ? 'border-emerald-400/20 bg-emerald-500/10 text-emerald-300' : stat.tone === 'gold' ? 'border-amber-400/20 bg-amber-500/10 text-amber-300' : 'border-slate-400/20 bg-slate-500/10 text-slate-300'}`}><stat.icon size={20} /></span></div>
        </div>)}
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-blue-400">Tus competiciones</p><h2 className="mt-1 text-xl font-bold text-neutral-900">Mis ligas</h2></div><Link to="/dashboard/leagues" className="inline-flex items-center gap-1 text-xs font-bold text-blue-400 transition hover:text-blue-300">Ver todas <ArrowRight size={14} /></Link></div>
        {leagues?.length ? <div className="grid gap-4 xl:grid-cols-2">{leagues.map((league) => {
          const leagueTeams = teams?.filter((t) => t.leagueId === league.id) ?? [];
          const leagueMatches = matches?.filter((m) => m.leagueId === league.id) ?? [];
          const played = leagueMatches.filter((m) => m.status === 'finished').length;
          const total = leagueMatches.length;
          const progress = total ? Math.round((played / total) * 100) : 0;
          return <Link key={league.id} to={`/dashboard/leagues/${league.id}`} className="card group relative isolate overflow-hidden p-5 transition-all duration-200 hover:-translate-y-1 hover:border-blue-400/40 hover:shadow-[0_16px_38px_rgba(0,0,0,.25)]">
            <div className="absolute inset-x-0 top-0 -z-10 h-24 bg-gradient-to-br from-blue-600/15 via-slate-500/[.04] to-transparent" />
            <div className="absolute -right-10 -top-16 -z-10 h-44 w-44 rounded-full bg-blue-500/[.08] blur-3xl" />
            <div className="flex items-start gap-4">
              <div className="flex h-[68px] w-[68px] shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/10 shadow-lg" style={{ backgroundColor: league.color || '#1d4ed8' }}>{league.logoUrl ? <img src={league.logoUrl} alt={league.name} className="h-full w-full object-cover" /> : <Trophy size={29} className="text-white" />}</div>
              <div className="min-w-0 flex-1 pt-1"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-base font-bold text-neutral-900 group-hover:text-blue-300">{league.name}</h3><span className="rounded-full border border-blue-400/20 bg-blue-500/10 px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-blue-300">{league.sport}</span></div><p className="mt-1 text-xs text-neutral-500">Competición · {leagueTeams.length} equipos participantes</p></div>
              <span className="rounded-lg border border-neutral-200 p-2 text-neutral-500 transition group-hover:border-blue-400/30 group-hover:text-blue-300"><ChevronRight size={17} /></span>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 border-y border-neutral-200 py-3">
              <div><p className="text-[10px] uppercase tracking-wider text-neutral-500">Equipos</p><p className="mt-1 text-lg font-bold text-neutral-900">{leagueTeams.length}</p></div>
              <div><p className="text-[10px] uppercase tracking-wider text-neutral-500">Jugados</p><p className="mt-1 text-lg font-bold text-neutral-900">{played}<span className="ml-1 text-xs font-medium text-neutral-500">/ {total}</span></p></div>
              <div><p className="text-[10px] uppercase tracking-wider text-neutral-500">Avance</p><p className="mt-1 text-lg font-bold text-neutral-900">{progress}%</p></div>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-neutral-200"><div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all" style={{ width: `${progress}%` }} /></div>
            <div className="mt-4 flex items-center justify-between text-[11px] font-semibold text-neutral-500"><span>{leagueMatches.length ? 'Ver competición y estadísticas' : 'Configura tu competición'}</span><span className="text-blue-400">Abrir liga <ArrowRight size={12} className="ml-1 inline" /></span></div>
          </Link>;
        })}</div> : <div className="card flex flex-col items-center px-6 py-12 text-center"><span className="mb-4 rounded-2xl border border-blue-400/20 bg-blue-500/10 p-4 text-blue-300"><Trophy size={28} /></span><h3 className="text-base font-bold text-neutral-900">Todavía no tienes ligas</h3><p className="mt-1 max-w-sm text-sm text-neutral-500">Crea tu primera competición y empieza a organizar equipos, jornadas y estadísticas.</p><Link to="/dashboard/leagues/create" className="mt-5 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white hover:bg-blue-500">Crear mi primera liga</Link></div>}
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4"><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-blue-400">Clasificación</p><h2 className="mt-1 text-base font-bold text-neutral-900">{firstLeague?.name || 'Tabla de posiciones'}</h2></div><Trophy size={19} className="text-amber-400" /></div>
          {standings.length ? <div className="divide-y divide-slate-700/40">{standings.slice(0, 5).map((row, index) => { const team = teamMap.get(row.teamId); if (!team) return null; return <div key={row.teamId} className="flex items-center gap-3 px-5 py-3 transition hover:bg-white/[.025]"><span className={`w-6 text-center text-xs font-extrabold ${index < 3 ? 'text-blue-300' : 'text-neutral-500'}`}>{String(index + 1).padStart(2, '0')}</span><TeamBadge name={team.name} shortName={team.shortName} color={team.color} logoUrl={team.logoUrl} size="sm" /><span className="min-w-0 flex-1 truncate text-sm font-semibold text-neutral-800">{team.name}</span><span className="text-sm font-extrabold text-blue-300">{row.points} <span className="text-[10px] font-medium text-neutral-500">PTS</span></span></div>; })}</div> : <p className="px-5 py-9 text-center text-sm text-neutral-500">Aún no hay clasificación disponible.</p>}
          <Link to="/dashboard/leagues" className="flex items-center justify-between border-t border-neutral-200 px-5 py-3 text-xs font-bold text-blue-400 hover:bg-white/[.025]">Consultar todas las ligas <ArrowRight size={14} /></Link>
        </div>

        <div className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4"><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-blue-400">Calendario</p><h2 className="mt-1 text-base font-bold text-neutral-900">Próximos partidos</h2></div><Swords size={19} className="text-blue-300" /></div>
          {upcomingMatches.length ? <div className="divide-y divide-slate-700/40">{upcomingMatches.map((match) => { const home = teamMap.get(match.homeTeamId); const away = teamMap.get(match.awayTeamId); if (!home || !away) return null; return <div key={match.id} className="flex items-center justify-between gap-2 px-4 py-4 transition hover:bg-white/[.025]"><div className="flex min-w-0 flex-1 items-center gap-2"><TeamBadge name={home.name} shortName={home.shortName} color={home.color} logoUrl={home.logoUrl} size="sm" /><span className="truncate text-xs font-bold text-neutral-800">{home.shortName}</span></div><div className="shrink-0 rounded-lg border border-neutral-200 bg-neutral-50 px-3 py-1.5 text-center"><p className="text-[9px] font-bold uppercase text-neutral-500">Jornada {match.round}</p><p className="mt-0.5 text-[10px] font-semibold text-neutral-600">{formatDate(match.date)}</p><span className="text-[9px] font-bold text-blue-400">VS</span></div><div className="flex min-w-0 flex-1 items-center justify-end gap-2"><span className="truncate text-xs font-bold text-neutral-800">{away.shortName}</span><TeamBadge name={away.name} shortName={away.shortName} color={away.color} logoUrl={away.logoUrl} size="sm" /></div></div>; })}</div> : <p className="px-5 py-9 text-center text-sm text-neutral-500">No hay partidos programados.</p>}
          <Link to="/dashboard/leagues" className="flex items-center justify-between border-t border-neutral-200 px-5 py-3 text-xs font-bold text-blue-400 hover:bg-white/[.025]">Ver calendario completo <ArrowRight size={14} /></Link>
        </div>
      </section>
    </div>
  );
}
