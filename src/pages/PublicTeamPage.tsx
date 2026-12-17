import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Shield, Trophy, Users } from 'lucide-react';
import { useAsync } from '@/hooks';
import { teamService, playerService, leagueService, matchService } from '@/services';
import { ErrorState, LoadingState, TeamBadge } from '@/components';
import { PublicLayout } from '@/layouts';

export function PublicTeamPage() {
  const { teamId } = useParams<{teamId:string}>();
  const { data: team, loading: teamLoading, error: teamError } = useAsync(() => teamId ? teamService.getPublicTeamById(teamId) : Promise.resolve(null), [teamId]);
  const { data: players, loading: playersLoading, error: playersError } = useAsync(() => teamId ? playerService.getPublicPlayersByTeam(teamId) : Promise.resolve([]), [teamId]);
  const { data: leagueTeams, loading: leagueTeamsLoading } = useAsync(() => team ? teamService.getPublicTeamsByLeague(team.leagueId) : Promise.resolve([]), [team?.leagueId]);
  const { data: league, loading: leagueLoading } = useAsync(() => team ? leagueService.getPublicLeagueById(team.leagueId) : Promise.resolve(null), [team?.leagueId]);
  const { data: matches, loading: matchesLoading } = useAsync(() => team ? matchService.getPublicMatchesByLeague(team.leagueId) : Promise.resolve([]), [team?.leagueId]);
  const loading = teamLoading || playersLoading || leagueLoading || matchesLoading || leagueTeamsLoading;
  const error = teamError || playersError;
  const teamMap = new Map((leagueTeams ?? []).map((item) => [item.id, item]));
  const teamMatches = (matches ?? []).filter((match) => match.homeTeamId === team?.id || match.awayTeamId === team?.id);
  return <PublicLayout><main className="min-h-screen bg-[#0b1018] px-4 pb-16 pt-8 text-white sm:px-6"><div className="mx-auto max-w-6xl">
    <Link to={team ? `/dashboard/leagues/${team.leagueId}` : '/dashboard/leagues'} className="mb-5 inline-flex items-center gap-2 text-sm font-semibold text-slate-400 hover:text-white"><ArrowLeft size={16}/>Volver a la competición</Link>
    {loading && <LoadingState/>}{error && <ErrorState message={error}/>}
    {!loading && !error && (!team || !league?.isPublic) && <div className="rounded-2xl border border-white/[.07] bg-[#111b29] p-10 text-center"><Shield size={32} className="mx-auto text-slate-500"/><h1 className="mt-4 text-xl font-bold">Equipo no disponible</h1><p className="mt-2 text-sm text-slate-400">Este equipo no pertenece a una competición pública.</p></div>}
    {!loading && !error && team && league?.isPublic && <>
      <section className="relative overflow-hidden rounded-3xl border border-blue-300/15 p-6 shadow-[0_20px_55px_rgba(0,0,0,.2)] sm:p-9" style={{background:`linear-gradient(115deg, ${team.color || '#174a88'} 0%, #111a27 55%, #0b1018 100%)`}}>
        {team.bannerUrl && <img src={team.bannerUrl} alt="" className="absolute inset-0 h-full w-full object-cover opacity-20"/>}
        <div className="relative flex items-center gap-5"><TeamBadge name={team.name} shortName={team.shortName} color={team.color} logoUrl={team.logoUrl} size="lg"/><div><p className="text-xs font-bold uppercase tracking-[.2em] text-blue-200">{league.name} · Equipo</p><h1 className="mt-2 text-3xl font-black">{team.name}</h1><p className="mt-1 text-sm text-white/65">{team.city}</p></div></div>
        <p className="relative mt-5 max-w-2xl text-sm text-white/70">{team.description || 'Plantilla y estadísticas públicas del equipo.'}</p>
        <div className="relative mt-6 flex flex-wrap gap-5 text-sm text-white/70"><span className="flex items-center gap-2"><Users size={15}/>{players?.length ?? 0} jugadores</span><span className="flex items-center gap-2"><Trophy size={15}/>{teamMatches.filter(m=>m.status==='finished').length} partidos jugados</span></div>
      </section>
      <section className="mt-6 overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b29]"><div className="border-b border-white/10 px-5 py-4"><p className="text-xs font-bold uppercase tracking-widest text-blue-300">Plantilla</p><h2 className="mt-1 text-lg font-bold">Jugadores y rendimiento</h2></div>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-left text-sm"><thead className="bg-white/[.03] text-[10px] uppercase tracking-wider text-slate-500"><tr><th className="px-4 py-3">Jugador</th><th className="px-4 py-3">Posición</th><th className="px-4 py-3 text-center">PJ</th><th className="px-4 py-3 text-center">Goles</th><th className="px-4 py-3 text-center">Asist.</th><th className="px-4 py-3 text-center">MVP</th></tr></thead><tbody className="divide-y divide-white/5">{(players ?? []).map((player) => <tr key={player.id} className="hover:bg-white/[.025]"><td className="px-4 py-3"><div className="flex items-center gap-3">{player.photoUrl ? <img src={player.photoUrl} alt="" className="h-9 w-9 rounded-full object-cover"/> : <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 font-bold text-blue-200">{player.name.slice(0,1).toUpperCase()}</span>}<span className="font-semibold">{player.name}</span><span className="text-xs text-slate-500">#{player.jerseyNumber}</span></div></td><td className="px-4 py-3 text-slate-400">{player.position}</td><td className="px-4 py-3 text-center tabular-nums">{player.stats.gamesPlayed}</td><td className="px-4 py-3 text-center font-bold text-blue-300 tabular-nums">{player.stats.goals}</td><td className="px-4 py-3 text-center tabular-nums">{player.stats.assists}</td><td className="px-4 py-3 text-center tabular-nums">{player.stats.mvpAwards}</td></tr>)}</tbody></table></div>
        {!players?.length && <p className="p-8 text-center text-sm text-slate-400">Este equipo todavía no tiene jugadores registrados.</p>}
      </section>
      <section className="mt-6 rounded-2xl border border-white/[.07] bg-[#111b29] p-5"><h2 className="mb-4 text-lg font-bold">Partidos del equipo</h2><div className="grid gap-3 md:grid-cols-2">{teamMatches.map((match) => {const home = match.homeTeamId === team.id; return <div key={match.id} className="flex items-center justify-between gap-3 rounded-xl border border-white/5 bg-white/[.025] p-3"><span className="text-xs font-semibold">{home ? team.shortName : (teamMap.get(match.homeTeamId)?.shortName ?? teamMap.get(match.homeTeamId)?.name ?? 'Rival')}</span><div className="text-center"><p className="font-black">{match.status === 'finished' ? `${match.homeScore} - ${match.awayScore}` : 'VS'}</p><p className="text-[10px] text-slate-500">J{match.round}</p></div><span className="text-xs font-semibold">{home ? (teamMap.get(match.awayTeamId)?.shortName ?? teamMap.get(match.awayTeamId)?.name ?? 'Rival') : team.shortName}</span></div>})}</div>{!teamMatches.length && <p className="text-sm text-slate-400">No hay partidos registrados.</p>}</section>
      <div className="mt-6 flex justify-center"><Link to={`/dashboard/leagues/${team.leagueId}`} className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-bold text-white hover:bg-white/5">Ver toda la competición</Link></div>
    </>}
  </div></main></PublicLayout>;
}
