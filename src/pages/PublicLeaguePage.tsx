import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Trophy, Users, CalendarDays, LockKeyhole } from 'lucide-react';
import { useAsync } from '@/hooks';
import { leagueService, teamService, matchService } from '@/services';
import { LoadingState, ErrorState, StandingsTable, TeamBadge } from '@/components';
import { PublicLayout } from '@/layouts';
import { calculateStandings } from '@/utils/standings';

export function PublicLeaguePage() {
  const { leagueId } = useParams<{ leagueId: string }>();
  const { data: league, loading: leagueLoading, error: leagueError } = useAsync(() => leagueId ? leagueService.getPublicLeagueById(leagueId) : Promise.resolve(null), [leagueId]);
  const { data: teams, loading: teamsLoading, error: teamsError } = useAsync(() => leagueId ? teamService.getPublicTeamsByLeague(leagueId) : Promise.resolve([]), [leagueId]);
  const { data: matches, loading: matchesLoading, error: matchesError } = useAsync(() => leagueId ? matchService.getPublicMatchesByLeague(leagueId) : Promise.resolve([]), [leagueId]);
  const loading = leagueLoading || teamsLoading || matchesLoading;
  const error = leagueError || teamsError || matchesError;
  const standings = calculateStandings((teams ?? []).map((team) => team.id), matches ?? []);

  return (
    <PublicLayout>
      <main className="min-h-screen bg-[#0b1018] px-5 pb-16 pt-28 text-white">
        <div className="mx-auto max-w-6xl">
          <Link to="/explore" className="mb-6 inline-flex items-center gap-2 text-sm font-semibold text-slate-400 hover:text-white"><ArrowLeft size={16} />Volver a competiciones</Link>
          {loading && <LoadingState />}
          {error && <ErrorState message={error} />}
          {!loading && !error && (!league || !league.isPublic) && (
            <div className="rounded-2xl border border-white/10 bg-[#131c27] p-10 text-center"><LockKeyhole size={32} className="mx-auto text-slate-500" /><h1 className="mt-4 text-xl font-bold">Competición no disponible públicamente</h1><p className="mt-2 text-sm text-slate-400">Esta liga es privada o no existe. Necesitarás una invitación para acceder.</p><Link to="/login" className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white">Iniciar sesión</Link></div>
          )}
          {!loading && !error && league?.isPublic && (
            <>
              <section className="relative overflow-hidden rounded-3xl border border-white/10 p-7 sm:p-10" style={{ background: `linear-gradient(115deg, ${league.color || '#174a88'} 0%, #111a27 50%, #0b1018 100%)` }}>
                <div className="absolute -right-10 -top-20 h-64 w-64 rounded-full border-[30px] border-white/[.04]" />
                <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
                  <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-black/20 p-3">{league.logoUrl ? <img src={league.logoUrl} alt={league.name} className="h-full w-full object-contain" /> : <Trophy size={42} className="text-blue-200" />}</div>
                  <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.2em] text-blue-200">{league.sport} · Competición pública</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">{league.name}</h1><p className="mt-2 max-w-2xl text-sm text-white/70">{league.description || 'Consulta la clasificación, los equipos y los resultados de esta competición.'}</p></div>
                </div>
                <div className="relative mt-8 flex flex-wrap gap-5 text-sm text-white/75"><span className="flex items-center gap-2"><Users size={16} />{teams?.length ?? 0} equipos</span><span className="flex items-center gap-2"><CalendarDays size={16} />{matches?.filter((match) => match.status === 'finished').length ?? 0} partidos jugados</span></div>
              </section>
              <section className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-[#131c27]">
                <div className="border-b border-white/10 px-5 py-4"><p className="text-xs font-bold uppercase tracking-[.18em] text-blue-300">Clasificación</p><h2 className="mt-1 text-lg font-bold">Tabla de posiciones</h2></div>
                {standings.length ? <StandingsTable standings={standings} teams={teams ?? []} /> : <p className="p-8 text-center text-sm text-slate-400">Todavía no hay resultados para calcular la clasificación.</p>}
              </section>
              <section className="mt-8 grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-white/10 bg-[#131c27] p-5"><h2 className="mb-4 text-lg font-bold">Equipos participantes</h2><div className="space-y-3">{teams?.length ? teams.map((team) => <div key={team.id} className="flex items-center gap-3 rounded-xl border border-white/5 bg-white/[.02] p-3"><TeamBadge name={team.name} shortName={team.shortName} color={team.color} logoUrl={team.logoUrl} size="sm" /><span className="text-sm font-semibold">{team.name}</span></div>) : <p className="text-sm text-slate-400">Aún no hay equipos registrados.</p>}</div></div>
                <div className="rounded-2xl border border-white/10 bg-[#131c27] p-5"><h2 className="mb-4 text-lg font-bold">Últimos resultados y calendario</h2><div className="space-y-3">{matches?.length ? [...matches].sort((a,b) => new Date(b.date).getTime()-new Date(a.date).getTime()).slice(0,10).map((match) => { const home=teams?.find((team)=>team.id===match.homeTeamId); const away=teams?.find((team)=>team.id===match.awayTeamId); return <div key={match.id} className="flex items-center justify-between gap-2 rounded-xl border border-white/5 bg-white/[.02] p-3"><div className="min-w-0 flex-1 truncate text-xs font-semibold">{home?.shortName ?? 'TBD'}</div><div className="shrink-0 text-center"><p className="text-sm font-black">{match.status === 'finished' ? `${match.homeScore} - ${match.awayScore}` : 'VS'}</p><p className="text-[10px] text-slate-500">Jornada {match.round}</p></div><div className="min-w-0 flex-1 truncate text-right text-xs font-semibold">{away?.shortName ?? 'TBD'}</div></div>; }) : <p className="text-sm text-slate-400">No hay partidos registrados.</p>}</div></div>
              </section>
              <div className="mt-8 rounded-2xl border border-blue-400/20 bg-blue-500/[.06] p-6 text-center"><h2 className="text-lg font-bold">¿Quieres formar parte de esta liga?</h2><p className="mt-2 text-sm text-slate-400">Puedes explorar libremente. Para solicitar acceso o participar necesitas una cuenta.</p><div className="mt-5 flex flex-wrap justify-center gap-3"><Link to="/register" className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-500">Crear cuenta</Link><Link to="/login" className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5">Iniciar sesión</Link></div></div>
            </>
          )}
        </div>
      </main>
    </PublicLayout>
  );
}
