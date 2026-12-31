import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Trophy, Users, CalendarDays, BarChart3, Shield, Award, Clock3 } from 'lucide-react';
import { useAsync } from '@/hooks';
import { leagueService, teamService, matchService, playerService, awardServiceV2 } from '@/services';
import { LoadingState, ErrorState, StandingsTable, TeamBadge } from '@/components';
import { PublicLayout } from '@/layouts';
import { calculateStandings } from '@/utils/standings';

type PublicTab = 'overview' | 'standings' | 'matches' | 'playoff' | 'teams' | 'players' | 'awards';

export function PublicLeaguePage() {
  const { leagueId } = useParams<{ leagueId: string }>();
  const [tab, setTab] = useState<PublicTab>('overview');
  const { data: league, loading: leagueLoading, error: leagueError } = useAsync(() => leagueId ? leagueService.getPublicLeagueById(leagueId) : Promise.resolve(null), [leagueId]);
  const { data: teams, loading: teamsLoading, error: teamsError } = useAsync(() => leagueId ? teamService.getPublicTeamsByLeague(leagueId) : Promise.resolve([]), [leagueId]);
  const { data: matches, loading: matchesLoading, error: matchesError } = useAsync(() => leagueId ? matchService.getPublicMatchesByLeague(leagueId) : Promise.resolve([]), [leagueId]);
  const { data: players, loading: playersLoading, error: playersError } = useAsync(() => leagueId && teams ? playerService.getPublicPlayersByLeague(leagueId, teams) : Promise.resolve([]), [leagueId, teams]);
  const { data: awards, loading: awardsLoading, error: awardsError } = useAsync(() => leagueId ? awardServiceV2.getPublicAwardsByLeague(leagueId) : Promise.resolve([]), [leagueId]);
  const { data: puskas, loading: puskasLoading, error: puskasError } = useAsync(() => leagueId ? awardServiceV2.getPublicPuskasNominationsByLeague(leagueId) : Promise.resolve([]), [leagueId]);
  const loading = leagueLoading || teamsLoading || matchesLoading || playersLoading || awardsLoading || puskasLoading;
  const error = leagueError || teamsError || matchesError || playersError || awardsError || puskasError;
  const regularSeasonMatches = (matches ?? []).filter((match) => match.phase === 'regular' && match.seasonId === league?.seasonId);
  const standings = useMemo(() => calculateStandings((teams ?? []).map((team) => team.id), regularSeasonMatches), [teams, regularSeasonMatches]);
  const finished = (matches ?? []).filter((match) => match.status === 'finished');
  const scheduled = (matches ?? []).filter((match) => match.status !== 'finished');
  const tabs: { id: PublicTab; label: string; icon: typeof Trophy }[] = [
    { id: 'overview', label: 'Resumen', icon: BarChart3 },
    { id: 'standings', label: 'Clasificación', icon: Trophy },
    { id: 'matches', label: 'Jornadas', icon: CalendarDays },
    ...(league?.format === 'league-playoff' ? [{ id: 'playoff' as const, label: 'Liguilla', icon: Trophy }] : []),
    { id: 'teams', label: 'Equipos', icon: Shield },
    { id: 'players', label: 'Estadísticas', icon: Award },
    { id: 'awards', label: 'Premios', icon: Award },
  ];
  const teamMap = new Map((teams ?? []).map((team) => [team.id, team]));
  const sortedPlayers = [...(players ?? [])].sort((a, b) => b.stats.goals - a.stats.goals || b.stats.assists - a.stats.assists || a.name.localeCompare(b.name));

  return (
    <PublicLayout>
      <main className="min-h-screen bg-[#0b1018] px-4 pb-16 pt-8 text-white sm:px-6">
        <div className="mx-auto max-w-7xl">
          <Link to="/dashboard/leagues" className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-400 hover:text-white"><ArrowLeft size={16}/>Volver a competiciones</Link>
          {loading && <LoadingState/>}
          {error && <ErrorState message={error}/>}
          {!loading && !error && (!league || !league.isPublic) && <div className="rounded-2xl border border-white/[.07] bg-[#111b29] p-10 text-center"><Trophy size={32} className="mx-auto text-slate-500"/><h1 className="mt-4 text-xl font-bold">Competición no disponible públicamente</h1><p className="mt-2 text-sm text-slate-400">Esta liga es privada o no existe. Necesitarás una invitación para acceder.</p><Link to="/login" className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white">Iniciar sesión</Link></div>}
          {!loading && !error && league?.isPublic && <>
            <section className="relative overflow-hidden rounded-3xl border border-blue-300/15 p-6 shadow-[0_20px_55px_rgba(0,0,0,.2)] sm:p-9" style={{background:`linear-gradient(115deg, ${league.color || '#174a88'} 0%, #111a27 50%, #0b1018 100%)`}}>
              <div className="absolute -right-12 -top-24 h-72 w-72 rounded-full border-[32px] border-white/[.04]"/>
              <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center">
                <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-black/20 p-3">{league.logoUrl ? <img src={league.logoUrl} alt={league.name} className="h-full w-full object-contain"/> : <Trophy size={42} className="text-blue-200"/>}</div>
                <div className="min-w-0"><p className="text-xs font-bold uppercase tracking-[.2em] text-blue-200">{league.sport} · Competición pública</p><h1 className="mt-2 text-3xl font-black sm:text-4xl">{league.name}</h1><p className="mt-2 max-w-2xl text-sm text-white/70">{league.description || 'Consulta todos los datos públicos de esta competición.'}</p><p className="mt-3 text-xs font-semibold text-emerald-300">Modo de consulta · Sin cuenta</p></div>
              </div>
              <div className="relative mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
                {[{label:'Equipos',value:teams?.length ?? 0,icon:Users},{label:'Partidos',value:matches?.length ?? 0,icon:CalendarDays},{label:'Finalizados',value:finished.length,icon:Trophy},{label:'Pendientes',value:scheduled.length,icon:Clock3}].map((stat) => <div key={stat.label} className="rounded-xl border border-white/10 bg-black/20 p-3"><div className="flex items-center gap-2 text-xs text-white/60"><stat.icon size={14}/>{stat.label}</div><p className="mt-1 text-2xl font-black">{stat.value}</p></div>)}
              </div>
            </section>
            <nav className="mt-6 flex gap-2 overflow-x-auto rounded-2xl border border-white/[.07] bg-[#111b29] p-2">
              {tabs.map((item) => <button key={item.id} onClick={() => setTab(item.id)} className={`inline-flex shrink-0 items-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition ${tab === item.id ? 'bg-blue-600 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'}`}><item.icon size={16}/>{item.label}</button>)}
            </nav>
            {tab === 'overview' && <div className="mt-6 grid gap-5 lg:grid-cols-2">
              <section className="overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b29]"><div className="border-b border-white/10 px-5 py-4"><p className="text-xs font-bold uppercase tracking-widest text-blue-300">Tabla general</p><h2 className="mt-1 text-lg font-bold">Clasificación</h2></div>{standings.length ? <StandingsTable standings={standings.slice(0,8)} teams={teams ?? []}/> : <p className="p-6 text-sm text-slate-400">Todavía no hay resultados.</p>}<button onClick={() => setTab('standings')} className="w-full border-t border-white/10 px-5 py-3 text-left text-xs font-bold text-blue-300 hover:bg-white/5">Ver clasificación completa →</button></section>
              <section className="rounded-2xl border border-white/[.07] bg-[#111b29] p-5"><h2 className="mb-4 text-lg font-bold">Últimos resultados</h2><div className="space-y-3">{[...finished].sort((a,b)=>new Date(b.date).getTime()-new Date(a.date).getTime()).slice(0,6).map((match) => <MatchRow key={match.id} match={match} teamMap={teamMap}/>)}{!finished.length && <p className="text-sm text-slate-400">Todavía no hay partidos finalizados.</p>}</div><button onClick={() => setTab('matches')} className="mt-4 text-xs font-bold text-blue-300">Ver todas las jornadas →</button></section>
              <section className="rounded-2xl border border-white/[.07] bg-[#111b29] p-5 lg:col-span-2"><h2 className="mb-4 text-lg font-bold">Próximos partidos</h2><div className="grid gap-3 md:grid-cols-2">{scheduled.slice(0,6).map((match) => <MatchRow key={match.id} match={match} teamMap={teamMap}/>)}</div>{!scheduled.length && <p className="text-sm text-slate-400">No hay partidos pendientes.</p>}</section>
            </div>}
            {tab === 'standings' && <section className="mt-6 overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b29]"><div className="border-b border-white/10 px-5 py-4"><p className="text-xs font-bold uppercase tracking-widest text-blue-300">Temporada</p><h2 className="mt-1 text-lg font-bold">Tabla de posiciones completa</h2></div>{standings.length ? <StandingsTable standings={standings} teams={teams ?? []}/> : <p className="p-8 text-center text-sm text-slate-400">Todavía no hay resultados para calcular la clasificación.</p>}</section>}
            {tab === 'matches' && <section className="mt-6 space-y-5">{Array.from(new Set(regularSeasonMatches.map((match) => match.round))).sort((a,b)=>a-b).map((round) => <div key={round} className="overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b29]"><div className="border-b border-white/10 px-5 py-3"><h2 className="font-bold">Jornada {round}</h2></div><div className="grid gap-3 p-4 md:grid-cols-2">{regularSeasonMatches.filter((match)=>match.round===round).map((match)=><MatchRow key={match.id} match={match} teamMap={teamMap}/>)}</div></div>)}{!matches?.length && <p className="rounded-xl border border-white/10 bg-[#131c27] p-8 text-center text-sm text-slate-400">No hay jornadas registradas.</p>}</section>}

            {tab === 'playoff' && <section className="mt-6 space-y-5">
              <div className="rounded-2xl border border-amber-300/15 bg-[#111b29] p-5">
                <p className="text-xs font-bold uppercase tracking-widest text-amber-300">Clasificación · Repechaje</p>
                <h2 className="mt-1 text-xl font-black">Play-In</h2>
                <p className="mt-1 text-sm text-slate-400">Series a ida y vuelta. Si el global termina empatado, avanza el equipo mejor ubicado en la tabla general.</p>
              </div>
              {['play-in', 'quarterfinal', 'semifinal', 'final'].map((roundKey) => {
                const roundMatches = (matches ?? []).filter((match) => match.phase === 'playoff' && match.seasonId === league?.seasonId && match.playoffRound === roundKey);
                const seriesIds = [...new Set(roundMatches.map((match) => match.playoffSeriesId).filter(Boolean))] as string[];
                if (!seriesIds.length) return null;
                const title = roundKey === 'play-in' ? 'Play-In' : roundKey === 'quarterfinal' ? 'Cuartos de final' : roundKey === 'semifinal' ? 'Semifinales' : 'Gran final';
                return <section key={roundKey} className="overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b29]">
                  <div className="border-b border-white/10 px-5 py-4"><h3 className="font-bold">{title}</h3></div>
                  <div className="grid gap-3 p-4 md:grid-cols-2">
                    {seriesIds.map((seriesId, seriesIndex) => {
                      const series = roundMatches.filter((match) => match.playoffSeriesId === seriesId).sort((a,b) => (a.playoffLeg ?? 0) - (b.playoffLeg ?? 0));
                      const first = series[0];
                      const label = roundKey === 'play-in'
                        ? first.playoffSeedHome === 7 ? 'Partido A · Boleto directo' : first.playoffSeedHome === 9 ? 'Partido B · Primera oportunidad' : 'Partido C · Último boleto'
                        : 'Serie ' + (seriesIndex + 1);
                      return <article key={seriesId} className="rounded-xl border border-white/10 bg-black/10 p-4">
                        <p className="mb-3 text-[10px] font-extrabold uppercase tracking-wider text-blue-300">{label}</p>
                        <div className="space-y-3">{series.map((match) => <div key={match.id}>
                          <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-slate-500">{series.length > 1 ? match.playoffLeg === 2 ? 'Vuelta' : 'Ida' : 'Partido'}</p>
                          <MatchRow match={match} teamMap={teamMap}/>
                        </div>)}</div>
                      </article>;
                    })}
                  </div>
                </section>;
              })}
              {!(matches ?? []).some((match) => match.phase === 'playoff') && <p className="rounded-xl border border-dashed border-white/10 bg-[#111b29] p-8 text-center text-sm text-slate-400">El Play-In y la Liguilla aparecerán aquí cuando el administrador los genere.</p>}
            </section>}
            {tab === 'teams' && <section className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{(teams ?? []).map((team) => <Link key={team.id} to={`/dashboard/teams/${team.id}`} className="flex items-center gap-4 rounded-2xl border border-white/[.07] bg-[#111b29] p-4 transition hover:border-blue-400/40 hover:bg-[#172333]"><TeamBadge name={team.name} shortName={team.shortName} color={team.color} logoUrl={team.logoUrl} size="lg"/><div className="min-w-0"><h3 className="truncate font-bold">{team.name}</h3><p className="mt-1 text-xs text-slate-400">{team.city}</p><p className="mt-2 text-xs font-semibold text-blue-300">Ver plantilla →</p></div></Link>)}</section>}
            {tab === 'players' && <section className="mt-6 overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b29]"><div className="border-b border-white/10 px-5 py-4"><p className="text-xs font-bold uppercase tracking-widest text-blue-300">Rendimiento</p><h2 className="mt-1 text-lg font-bold">Estadísticas individuales</h2></div><div className="overflow-x-auto"><table className="w-full min-w-[650px] text-left text-sm"><thead className="bg-white/[.03] text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">Jugador</th><th className="px-4 py-3">Equipo</th><th className="px-4 py-3 text-center">PJ</th><th className="px-4 py-3 text-center">Goles</th><th className="px-4 py-3 text-center">Asist.</th><th className="px-4 py-3 text-center">MVP</th></tr></thead><tbody className="divide-y divide-white/5">{sortedPlayers.map((player) => <tr key={player.id} className="hover:bg-white/[.025]"><td className="px-4 py-3 font-semibold">{player.name}</td><td className="px-4 py-3 text-slate-400">{teamMap.get(player.teamId)?.name ?? '—'}</td><td className="px-4 py-3 text-center tabular-nums">{player.stats.gamesPlayed}</td><td className="px-4 py-3 text-center font-bold text-blue-300 tabular-nums">{player.stats.goals}</td><td className="px-4 py-3 text-center tabular-nums">{player.stats.assists}</td><td className="px-4 py-3 text-center tabular-nums">{player.stats.mvpAwards}</td></tr>)}</tbody></table></div>{!sortedPlayers.length && <p className="p-6 text-sm text-slate-400">Todavía no hay estadísticas individuales.</p>}</section>}

            {tab === 'awards' && <div className="mt-6 space-y-5">
              <section className="overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b29]">
                <div className="border-b border-white/10 px-5 py-4"><p className="text-xs font-bold uppercase tracking-widest text-blue-300">Palmarés</p><h2 className="mt-1 text-lg font-bold">Premios de temporada</h2></div>
                <div className="grid gap-3 p-4 sm:grid-cols-2">{(awards ?? []).map((award) => { const winner = players?.find((player) => player.id === award.winnerPlayerId); const labels: Record<string,string> = { ballon_or:'Balón de Oro', golden_boot:'Bota de Oro', puskas:'Premio Puskás', best_player:'Mejor jugador', top_scorer:'Máximo goleador', top_assister:'Máximo asistente', best_goalkeeper:'Mejor portero' }; return <div key={award.id} className="rounded-xl border border-white/10 bg-white/[.025] p-4"><div className="flex items-center gap-2 text-blue-300"><Award size={16}/><span className="text-xs font-bold uppercase tracking-wider">{labels[award.type] ?? award.type}</span></div><p className="mt-3 font-bold">{winner?.name ?? (award.votingStatus === 'closed' ? 'Ganador no disponible' : 'Premio sin ganador')}</p><p className="mt-1 text-xs text-slate-400">{award.votingStatus === 'closed' ? 'Votación finalizada' : award.votingStatus === 'open' ? 'Votación abierta' : 'Sin votación activa'} · {award.winnerVoteCount} votos</p></div>})}</div>
                {!awards?.length && <p className="px-5 pb-5 text-sm text-slate-400">Todavía no hay premios registrados para esta competición.</p>}
              </section>
              <section className="overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b29]"><div className="border-b border-white/10 px-5 py-4"><p className="text-xs font-bold uppercase tracking-widest text-blue-300">Goles destacados</p><h2 className="mt-1 text-lg font-bold">Nominaciones al Puskás</h2></div><div className="grid gap-3 p-4 sm:grid-cols-2 lg:grid-cols-3">{(puskas ?? []).map((nomination) => <div key={nomination.id} className="rounded-xl border border-white/10 bg-white/[.025] p-4"><p className="font-bold">{nomination.playerName}</p><p className="mt-1 text-xs text-slate-400">{teamMap.get(nomination.teamId)?.name ?? 'Equipo participante'}</p><p className="mt-3 text-xs font-semibold text-blue-300">{nomination.isWinner ? 'Ganador' : nomination.voteCount + ' votos'}</p>{nomination.winningVideoUrl && <a href={nomination.winningVideoUrl} target="_blank" rel="noreferrer" className="mt-3 inline-block text-xs font-semibold text-blue-300 hover:text-blue-200">Ver video destacado ↗</a>}</div>)}</div>{!puskas?.length && <p className="px-5 pb-5 text-sm text-slate-400">Todavía no hay nominaciones al Puskás.</p>}</section>
            </div>}
            <div className="mt-8 rounded-2xl border border-blue-400/20 bg-blue-500/[.06] p-6 text-center"><h2 className="text-lg font-bold">¿Quieres participar en esta liga?</h2><p className="mt-2 text-sm text-slate-400">La consulta es libre. Para solicitar acceso o participar necesitas una cuenta.</p><div className="mt-4 flex flex-wrap justify-center gap-3"><Link to="/register" className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-500">Crear cuenta</Link><Link to="/login" className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5">Iniciar sesión</Link></div></div>
          </>}
        </div>
      </main>
    </PublicLayout>
  );
}

function MatchRow({ match, teamMap }: { match: any; teamMap: Map<string, any> }) {
  const home = teamMap.get(match.homeTeamId);
  const away = teamMap.get(match.awayTeamId);
  return <div className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[.025] p-3"><div className="min-w-0 flex-1 truncate text-xs font-semibold">{home?.shortName ?? home?.name ?? 'Por definir'}</div><div className="shrink-0 text-center"><p className="text-sm font-black tabular-nums">{match.status === 'finished' ? `${match.homeScore} - ${match.awayScore}` : 'VS'}</p><p className="mt-1 text-[10px] text-slate-500">J{match.round} · {new Date(match.date).toLocaleDateString()}</p></div><div className="min-w-0 flex-1 truncate text-right text-xs font-semibold">{away?.shortName ?? away?.name ?? 'Por definir'}</div></div>;
}
