import { Match, Standing, Team } from '@/types';

interface PlayoffTabProps {
  teams: Team[];
  standings: Standing[];
  matches: Match[];
  isAdmin: boolean;
  onEditScore: (match: Match) => void;
}

const rounds = [
  { key: 'quarterfinal', label: 'Cuartos de final' },
  { key: 'semifinal', label: 'Semifinales' },
  { key: 'final', label: 'Final' },
] as const;

export function PlayoffTab({ teams, standings, matches, isAdmin, onEditScore }: PlayoffTabProps) {
  const teamById = new Map(teams.map((team) => [team.id, team]));
  const top8 = standings.slice(0, 8);
  const playoffMatches = matches.filter((match) => match.phase === 'playoff');
  const regularMatches = matches.filter((match) => match.phase === 'regular');
  const regularComplete = regularMatches.length > 0 && regularMatches.every((match) =>
    match.status === 'finished' && match.homeScore !== null && match.awayScore !== null
  );

  const renderTeam = (teamId: string, seed?: number | null) => {
    const team = teamById.get(teamId);
    if (!team) return <span className="text-slate-400">Equipo pendiente</span>;
    return <span className="flex min-w-0 items-center gap-2">
      {seed ? <span className="w-5 text-xs text-slate-500">{seed}.</span> : null}
      {team.logoUrl ? <img src={team.logoUrl} alt="" className="h-7 w-7 rounded-full object-contain bg-white/5" /> : <span className="h-7 w-7 rounded-full" style={{ backgroundColor: team.color || '#334155' }} />}
      <span className="truncate font-semibold text-white">{team.name}</span>
    </span>;
  };

  const provisionalPairs = [[0, 7], [1, 6], [2, 5], [3, 4]] as const;

  return <div className="space-y-5">
    <section className="overflow-hidden rounded-2xl border border-blue-400/15 bg-[#111b29]">
      <div className="border-b border-white/10 bg-gradient-to-r from-blue-950/70 to-[#111b29] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><p className="text-xs font-bold uppercase tracking-[.2em] text-blue-300">Fase final</p><h2 className="mt-1 text-2xl font-extrabold text-white">Liguilla</h2><p className="mt-1 text-sm text-slate-400">Los ocho mejores de la temporada compiten por el campeonato.</p></div>
          <span className={`rounded-full border px-3 py-1.5 text-xs font-bold ${regularComplete || playoffMatches.length ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300' : 'border-blue-300/20 bg-blue-300/10 text-blue-200'}`}>{regularComplete || playoffMatches.length ? 'Fase final habilitada' : 'Clasificación provisional'}</span>
        </div>
      </div>
      {playoffMatches.length === 0 ? <div className="p-5">
        <div className="mb-4 flex items-center justify-between"><h3 className="font-bold text-white">Clasificación a Liguilla</h3><span className="text-xs text-slate-400">Top 8 actual</span></div>
        {top8.length < 8 ? <p className="rounded-xl bg-white/[.04] p-4 text-sm text-slate-400">Se necesitan al menos ocho equipos para mostrar los cruces.</p> : <div className="grid gap-3 md:grid-cols-2">
          {provisionalPairs.map(([a, b], index) => <div key={index} className="rounded-xl border border-white/[.08] bg-[#0b1420] p-3">
            <p className="mb-3 text-[10px] font-bold uppercase tracking-[.16em] text-blue-300">Cuartos · Cruce provisional {index + 1}</p>
            <div className="flex items-center justify-between gap-2">{renderTeam(top8[a].teamId, a + 1)}<span className="text-xs font-bold text-slate-500">VS</span>{renderTeam(top8[b].teamId, b + 1)}</div>
          </div>)}
        </div>}
        <p className="mt-4 text-xs text-slate-500">Los cruces son provisionales y se actualizan con la tabla. No se pueden registrar resultados hasta que termine toda la fase regular.</p>
      </div> : <div className="overflow-x-auto p-5">
        <div className="grid min-w-[850px] grid-cols-3 gap-5">
          {rounds.map((round) => {
            const roundMatches = playoffMatches.filter((match) => match.playoffRound === round.key);
            const series = [...new Set(roundMatches.map((match) => match.playoffSeriesId).filter(Boolean))];
            return <section key={round.key} className="space-y-3"><h3 className="border-b border-blue-400/20 pb-2 text-xs font-extrabold uppercase tracking-[.18em] text-blue-300">{round.label}</h3>
              {series.length === 0 ? <div className="rounded-xl border border-dashed border-white/10 p-4 text-xs text-slate-500">Pendiente de clasificación</div> : series.map((seriesId) => {
                const legs = roundMatches.filter((match) => match.playoffSeriesId === seriesId).sort((a, b) => (a.playoffLeg ?? 0) - (b.playoffLeg ?? 0));
                const first = legs[0];
                if (!first) return null;
                const aggregate = legs.reduce((acc, match) => {
                  if (match.homeScore !== null && match.awayScore !== null) {
                    acc.set(match.homeTeamId, (acc.get(match.homeTeamId) ?? 0) + match.homeScore);
                    acc.set(match.awayTeamId, (acc.get(match.awayTeamId) ?? 0) + match.awayScore);
                  }
                  return acc;
                }, new Map<string, number>());
                return <div key={seriesId} className="rounded-xl border border-white/[.09] bg-[#0b1420] p-3">
                  <div className="mb-2 flex justify-between text-[10px] font-bold uppercase tracking-wider text-slate-500"><span>{legs.length > 1 ? 'Ida y vuelta' : 'Partido único'}</span><span>{legs.every((m) => m.status === 'finished') ? 'Serie finalizada' : 'En curso'}</span></div>
                  <div className="space-y-2">{[first.homeTeamId, first.awayTeamId].map((teamId) => <div key={teamId} className="flex items-center justify-between gap-2">{renderTeam(teamId)}<strong className="tabular-nums text-white">{aggregate.has(teamId) ? aggregate.get(teamId) : '–'}</strong></div>)}</div>
                  <div className="mt-3 space-y-1 border-t border-white/[.07] pt-2">{legs.map((match) => <button key={match.id} type="button" disabled={!isAdmin} onClick={() => onEditScore(match)} className="flex w-full items-center justify-between rounded-md px-2 py-1 text-left text-[11px] text-slate-400 hover:bg-white/[.05] disabled:cursor-default"><span>{match.playoffLeg === 2 ? 'Vuelta' : legs.length > 1 ? 'Ida' : 'Partido'}</span><span className="font-bold tabular-nums text-slate-200">{match.homeScore ?? '–'} : {match.awayScore ?? '–'} {isAdmin ? ' · Editar' : ''}</span></button>)}</div>
                </div>;
              })}
            </section>;
          })}
        </div>
        <p className="mt-4 text-xs text-slate-500">Selecciona un partido para registrar o corregir su resultado (administradores).</p>
      </div>}
    </section>
  </div>;
}
