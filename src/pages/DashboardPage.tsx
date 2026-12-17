import { Link } from 'react-router-dom';
import { Trophy, Users, CalendarDays, TrendingUp, ArrowRight, Swords, Activity, ChevronRight, Plus, ShieldCheck } from 'lucide-react';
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
    { label: 'Ligas activas', value: leagues?.length ?? 0, note: 'Competiciones', icon: Trophy, tone: 'blue' },
    { label: 'Equipos', value: teams?.length ?? 0, note: 'Registrados', icon: Users, tone: 'slate' },
    { label: 'Partidos jugados', value: finishedMatches.length, note: 'Finalizados', icon: CalendarDays, tone: 'green' },
    { label: 'Por jugar', value: scheduledMatches.length, note: 'Programados', icon: TrendingUp, tone: 'amber' },
  ];

  return (
    <div className="mx-auto w-full max-w-[1440px] animate-fade-in space-y-6 sm:space-y-8">
      <section className="relative isolate overflow-hidden rounded-2xl border border-blue-400/15 bg-[#101b2a] shadow-[0_18px_55px_rgba(0,0,0,.22)]">
        <div className="pls-grid absolute inset-0 -z-10 opacity-35" />
        <div className="absolute -right-24 -top-32 -z-10 h-80 w-80 rounded-full bg-blue-500/10 blur-3xl" />
        <div className="absolute bottom-[-130px] right-[22%] -z-10 h-72 w-72 rounded-full bg-cyan-500/[.07] blur-3xl" />
        <div className="grid gap-8 px-5 py-7 sm:px-8 sm:py-9 lg:grid-cols-[minmax(0,1fr)_auto] lg:items-end">
          <div className="max-w-2xl">
            <div className="mb-4 inline-flex items-center gap-2 rounded-full border border-blue-300/15 bg-blue-400/[.08] px-3 py-1.5 text-[10px] font-bold uppercase tracking-[.18em] text-blue-200"><Activity size={13} /> Centro de competición</div>
            <h1 className="text-2xl font-extrabold leading-tight tracking-tight text-white sm:text-3xl">Bienvenido, {user?.name?.split(' ')[0] || 'competidor'}</h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-slate-400">Tus ligas, equipos y actividad competitiva. Todo bajo control desde un solo panel.</p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Link to="/dashboard/leagues/create" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-950/30 transition hover:bg-blue-500"><Plus size={16} /> Crear competición <ArrowRight size={15} /></Link>
              <Link to="/dashboard/leagues" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[.04] px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-white/20 hover:bg-white/[.08]">Explorar mis ligas</Link>
            </div>
          </div>
          <div className="hidden items-center gap-4 rounded-xl border border-white/[.07] bg-black/10 px-5 py-4 lg:flex">
            <div className="rounded-xl border border-blue-300/15 bg-blue-400/[.08] p-3 text-blue-300"><ShieldCheck size={27} /></div>
            <div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-slate-500">Tu centro de mando</p><p className="mt-1 text-sm font-bold text-slate-200">ProLeagueStats</p><p className="mt-1 text-xs text-slate-500">Compite. Organiza. Evoluciona.</p></div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {stats.map((stat) => <article key={stat.label} className="group relative overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b29] p-4 transition hover:border-blue-400/20 sm:p-5">
          <div className="absolute -right-8 -top-8 h-24 w-24 rounded-full bg-blue-500/[.035] blur-2xl transition group-hover:bg-blue-500/[.08]" />
          <div className="relative flex items-start justify-between gap-2">
            <div className="min-w-0"><p className="text-[11px] font-semibold text-slate-400 sm:text-xs">{stat.label}</p><p className="mt-2 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">{stat.value}</p><p className="mt-1 text-[10px] text-slate-500 sm:text-[11px]">{stat.note}</p></div>
            <span className={`shrink-0 rounded-xl border p-2.5 ${stat.tone === 'blue' ? 'border-blue-400/15 bg-blue-500/[.08] text-blue-300' : stat.tone === 'green' ? 'border-emerald-400/15 bg-emerald-500/[.08] text-emerald-300' : stat.tone === 'amber' ? 'border-amber-400/15 bg-amber-500/[.08] text-amber-300' : 'border-slate-400/10 bg-slate-500/[.08] text-slate-300'}`}><stat.icon size={19} /></span>
          </div>
        </article>)}
      </section>

      <section>
        <div className="mb-4 flex items-end justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.18em] text-blue-400">Tus competiciones</p><h2 className="mt-1 text-xl font-bold text-white sm:text-2xl">Mis ligas</h2></div><Link to="/dashboard/leagues" className="inline-flex items-center gap-1 text-xs font-bold text-blue-300 transition hover:text-blue-200">Ver todas <ArrowRight size={14} /></Link></div>
        {leagues?.length ? <div className="grid gap-4 xl:grid-cols-2">{leagues.map((league) => {
          const leagueTeams = teams?.filter((t) => t.leagueId === league.id) ?? [];
          const leagueMatches = matches?.filter((m) => m.leagueId === league.id) ?? [];
          const played = leagueMatches.filter((m) => m.status === 'finished').length;
          const total = leagueMatches.length;
          const progress = total ? Math.round((played / total) * 100) : 0;
          return <Link key={league.id} to={`/dashboard/leagues/${league.id}`} className="group relative isolate overflow-hidden rounded-2xl border border-white/[.08] bg-[#111b29] p-4 transition duration-200 hover:-translate-y-0.5 hover:border-blue-400/30 hover:shadow-[0_16px_38px_rgba(0,0,0,.2)] sm:p-5">
            <div className="absolute inset-x-0 top-0 -z-10 h-28 bg-gradient-to-br from-blue-500/[.10] via-slate-500/[.025] to-transparent" />
            <div className="absolute -right-10 -top-16 -z-10 h-44 w-44 rounded-full bg-blue-500/[.06] blur-3xl" />
            <div className="flex items-start gap-3 sm:gap-4">
              <div className="flex h-[60px] w-[60px] shrink-0 items-center justify-center overflow-hidden rounded-xl border border-white/10 shadow-lg sm:h-[68px] sm:w-[68px]" style={{ backgroundColor: league.color || '#1d4ed8' }}>{league.logoUrl ? <img src={league.logoUrl} alt={league.name} className="h-full w-full object-cover" /> : <Trophy size={27} className="text-white" />}</div>
              <div className="min-w-0 flex-1 pt-0.5"><div className="flex flex-wrap items-center gap-2"><h3 className="truncate text-sm font-bold text-white transition group-hover:text-blue-200 sm:text-base">{league.name}</h3><span className="rounded-full border border-blue-400/15 bg-blue-500/[.08] px-2 py-0.5 text-[9px] font-bold uppercase tracking-wider text-blue-300">{league.sport}</span></div><p className="mt-1 text-xs text-slate-400">{leagueTeams.length} equipos participantes</p><p className="mt-1 truncate text-[10px] text-slate-500">{leagueMatches.length ? 'Competición en seguimiento' : 'Lista para configurar'}</p></div>
              <span className="rounded-lg border border-white/[.08] p-2 text-slate-500 transition group-hover:border-blue-400/20 group-hover:text-blue-300"><ChevronRight size={17} /></span>
            </div>
            <div className="mt-5 grid grid-cols-3 gap-2 border-y border-white/[.07] py-3">
              <div><p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Equipos</p><p className="mt-1 text-lg font-bold text-slate-100">{leagueTeams.length}</p></div>
              <div><p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Jugados</p><p className="mt-1 text-lg font-bold text-slate-100">{played}<span className="ml-1 text-xs font-medium text-slate-500">/ {total}</span></p></div>
              <div><p className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Avance</p><p className="mt-1 text-lg font-bold text-blue-300">{progress}%</p></div>
            </div>
            <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-white/[.07]"><div className="h-full rounded-full bg-gradient-to-r from-blue-600 to-cyan-400 transition-all" style={{ width: `${progress}%` }} /></div>
            <div className="mt-4 flex items-center justify-between gap-2 text-[10px] font-semibold text-slate-500 sm:text-[11px]"><span className="truncate">{leagueMatches.length ? 'Ver competición y estadísticas' : 'Configura tu competición'}</span><span className="shrink-0 text-blue-300">Abrir liga <ArrowRight size={12} className="ml-1 inline" /></span></div>
          </Link>;
        })}</div> : <div className="rounded-2xl border border-dashed border-white/10 bg-[#111b29]/60 px-6 py-12 text-center"><span className="mb-4 inline-flex rounded-2xl border border-blue-400/15 bg-blue-500/[.08] p-4 text-blue-300"><Trophy size={27} /></span><h3 className="text-base font-bold text-white">Todavía no tienes ligas</h3><p className="mx-auto mt-1 max-w-sm text-sm text-slate-400">Crea tu primera competición y empieza a organizar equipos, jornadas y estadísticas.</p><Link to="/dashboard/leagues/create" className="mt-5 inline-flex min-h-10 items-center rounded-xl bg-blue-600 px-4 py-2 text-sm font-bold text-white transition hover:bg-blue-500">Crear mi primera liga</Link></div>}
      </section>

      <section className="grid gap-5 xl:grid-cols-2">
        <div className="overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b29]">
          <div className="flex items-center justify-between border-b border-white/[.07] px-4 py-4 sm:px-5"><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-blue-400">Clasificación</p><h2 className="mt-1 text-base font-bold text-white">{firstLeague?.name || 'Tabla de posiciones'}</h2></div><Trophy size={19} className="text-amber-300" /></div>
          {standings.length ? <div className="divide-y divide-white/[.045]">{standings.slice(0, 5).map((row, index) => { const team = teamMap.get(row.teamId); if (!team) return null; return <div key={row.teamId} className="flex items-center gap-3 px-4 py-3 transition hover:bg-white/[.025] sm:px-5"><span className={`w-6 text-center text-xs font-extrabold ${index < 3 ? 'text-blue-300' : 'text-slate-500'}`}>{String(index + 1).padStart(2, '0')}</span><TeamBadge name={team.name} shortName={team.shortName} color={team.color} logoUrl={team.logoUrl} size="sm" /><span className="min-w-0 flex-1 truncate text-sm font-semibold text-slate-200">{team.name}</span><span className="text-sm font-extrabold text-blue-300">{row.points} <span className="text-[10px] font-medium text-slate-500">PTS</span></span></div>; })}</div> : <p className="px-5 py-9 text-center text-sm text-slate-500">Aún no hay clasificación disponible.</p>}
          <Link to="/dashboard/leagues" className="flex items-center justify-between border-t border-white/[.07] px-4 py-3 text-xs font-bold text-blue-300 transition hover:bg-white/[.025] sm:px-5">Consultar todas las ligas <ArrowRight size={14} /></Link>
        </div>

        <div className="overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b29]">
          <div className="flex items-center justify-between border-b border-white/[.07] px-4 py-4 sm:px-5"><div><p className="text-[10px] font-bold uppercase tracking-[.16em] text-blue-400">Calendario</p><h2 className="mt-1 text-base font-bold text-white">Próximos partidos</h2></div><Swords size={19} className="text-blue-300" /></div>
          {upcomingMatches.length ? <div className="divide-y divide-white/[.045]">{upcomingMatches.map((match) => { const home = teamMap.get(match.homeTeamId); const away = teamMap.get(match.awayTeamId); if (!home || !away) return null; return <div key={match.id} className="flex items-center justify-between gap-2 px-3 py-4 transition hover:bg-white/[.025] sm:px-4"><div className="flex min-w-0 flex-1 items-center gap-2"><TeamBadge name={home.name} shortName={home.shortName} color={home.color} logoUrl={home.logoUrl} size="sm" /><span className="truncate text-xs font-bold text-slate-200">{home.shortName}</span></div><div className="shrink-0 rounded-lg border border-white/[.08] bg-black/10 px-2.5 py-1.5 text-center sm:px-3"><p className="text-[9px] font-bold uppercase text-slate-500">Jornada {match.round}</p><p className="mt-0.5 text-[10px] font-semibold text-slate-300">{formatDate(match.date)}</p><span className="text-[9px] font-bold text-blue-300">VS</span></div><div className="flex min-w-0 flex-1 items-center justify-end gap-2"><span className="truncate text-xs font-bold text-slate-200">{away.shortName}</span><TeamBadge name={away.name} shortName={away.shortName} color={away.color} logoUrl={away.logoUrl} size="sm" /></div></div>; })}</div> : <p className="px-5 py-9 text-center text-sm text-slate-500">No hay partidos programados.</p>}
          <Link to="/dashboard/leagues" className="flex items-center justify-between border-t border-white/[.07] px-4 py-3 text-xs font-bold text-blue-300 transition hover:bg-white/[.025] sm:px-5">Ver calendario completo <ArrowRight size={14} /></Link>
        </div>
      </section>
    </div>
  );
}
