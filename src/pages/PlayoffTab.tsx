import { Match, Standing, Team } from '@/types';

interface PlayoffTabProps {
  teams: Team[];
  standings: Standing[];
  matches: Match[];
  isAdmin: boolean;
  onEditScore: (match: Match) => void;
}

const rounds = [
  { key: 'quarterfinal', label: 'Cuartos de final', shortLabel: 'CUARTOS', hint: '8 clasificados · 4 series' },
  { key: 'semifinal', label: 'Semifinales', shortLabel: 'SEMIFINALES', hint: 'Reclasificación · 2 series' },
  { key: 'final', label: 'Final', shortLabel: 'FINAL', hint: 'Por el campeonato' },
] as const;

const provisionalPairs = [[0, 7], [1, 6], [2, 5], [3, 4]] as const;

export function PlayoffTab({ teams, standings, matches, isAdmin, onEditScore }: PlayoffTabProps) {
  const teamById = new Map(teams.map((team) => [team.id, team]));
  const top8 = standings.slice(0, 8);
  const playoffMatches = matches.filter((match) => match.phase === 'playoff');
  const regularMatches = matches.filter((match) => match.phase === 'regular');
  const regularComplete = regularMatches.length > 0 && regularMatches.every((match) =>
    match.status === 'finished' && match.homeScore !== null && match.awayScore !== null
  );

  const renderTeam = (teamId: string, seed?: number | null, score?: number | null) => {
    const team = teamById.get(teamId);
    if (!team) return <div className="flex min-w-0 items-center gap-2 text-sm text-slate-500"><span className="h-8 w-8 rounded-xl bg-white/[.04]" />Equipo pendiente</div>;
    return <div className="flex min-w-0 items-center gap-2.5">
      {seed ? <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-white/[.06] text-[10px] font-black tabular-nums text-slate-400">{seed}</span> : null}
      {team.logoUrl
        ? <img src={team.logoUrl} alt="" className="h-9 w-9 shrink-0 rounded-xl border border-white/10 bg-white p-1 object-contain" />
        : <span className="h-9 w-9 shrink-0 rounded-xl border border-white/10" style={{ backgroundColor: team.color || '#334155' }} />}
      <span className="min-w-0 truncate text-sm font-bold text-slate-100">{team.name}</span>
      {score !== undefined ? <strong className="ml-auto pl-2 text-lg font-black tabular-nums text-white">{score ?? '–'}</strong> : null}
    </div>;
  };

  const renderSeries = (roundMatches: Match[], seriesId: string) => {
    const legs = roundMatches
      .filter((match) => match.playoffSeriesId === seriesId)
      .sort((a, b) => (a.playoffLeg ?? 0) - (b.playoffLeg ?? 0));
    const first = legs[0];
    if (!first) return null;

    const aggregate = legs.reduce((acc, match) => {
      if (match.homeScore !== null && match.awayScore !== null) {
        acc.set(match.homeTeamId, (acc.get(match.homeTeamId) ?? 0) + match.homeScore);
        acc.set(match.awayTeamId, (acc.get(match.awayTeamId) ?? 0) + match.awayScore);
      }
      return acc;
    }, new Map<string, number>());
    const finished = legs.every((match) => match.status === 'finished');
    const homeSeed = first.playoffSeedHome;
    const awaySeed = first.playoffSeedAway;

    return <article key={seriesId} className="group overflow-hidden rounded-2xl border border-white/[.09] bg-[#0b1420]/90 shadow-[0_12px_32px_rgba(0,0,0,.18)] transition-all duration-200 hover:border-blue-400/30 hover:bg-[#0e1928]">
      <div className="flex items-center justify-between border-b border-white/[.06] px-3.5 py-2.5">
        <span className="text-[9px] font-black uppercase tracking-[.18em] text-blue-300">Serie {String(roundMatches.filter((m) => m.playoffSeriesId === seriesId).length > 0 ? Math.max(1, [...new Set(roundMatches.map((m) => m.playoffSeriesId))].indexOf(seriesId) + 1) : 1).padStart(2, '0')}</span>
        <span className={`rounded-full border px-2 py-1 text-[9px] font-bold uppercase tracking-wider ${finished ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300' : 'border-white/10 bg-white/[.04] text-slate-400'}`}>{finished ? 'Finalizada' : legs.length > 1 ? 'Ida y vuelta' : 'Partido único'}</span>
      </div>
      <div className="space-y-3 p-3.5">
        {renderTeam(first.homeTeamId, homeSeed, aggregate.has(first.homeTeamId) ? aggregate.get(first.homeTeamId) : null)}
        <div className="flex items-center gap-2 pl-1">
          <span className="h-px flex-1 bg-white/[.07]" />
          <span className="text-[9px] font-black tracking-[.16em] text-slate-600">VS</span>
          <span className="h-px flex-1 bg-white/[.07]" />
        </div>
        {renderTeam(first.awayTeamId, awaySeed, aggregate.has(first.awayTeamId) ? aggregate.get(first.awayTeamId) : null)}
      </div>
      <div className="border-t border-white/[.06] bg-white/[.02] p-2">
        {legs.map((match) => <button key={match.id} type="button" disabled={!isAdmin} onClick={() => onEditScore(match)} className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left transition-colors hover:bg-white/[.06] disabled:cursor-default">
          <span className="text-[10px] font-semibold text-slate-500">{match.playoffLeg === 2 ? 'Vuelta' : legs.length > 1 ? 'Ida' : 'Resultado'}</span>
          <span className="text-xs font-extrabold tabular-nums text-slate-200">{match.homeScore ?? '–'} <span className="px-1 text-slate-600">:</span> {match.awayScore ?? '–'}{isAdmin ? <span className="ml-2 text-blue-300">{match.status === 'finished' ? 'Editar' : 'Registrar'}</span> : null}</span>
        </button>)}
      </div>
    </article>;
  };

  const renderRoundColumn = (round: typeof rounds[number], index: number) => {
    const roundMatches = playoffMatches.filter((match) => match.playoffRound === round.key);
    const seriesIds = [...new Set(roundMatches.map((match) => match.playoffSeriesId).filter((id): id is string => Boolean(id)))];
    seriesIds.sort((a, b) => {
      const aMatch = roundMatches.find((match) => match.playoffSeriesId === a);
      const bMatch = roundMatches.find((match) => match.playoffSeriesId === b);
      return (aMatch?.playoffSeedHome ?? 99) - (bMatch?.playoffSeedHome ?? 99);
    });

    return <section key={round.key} className="relative flex min-w-[250px] flex-col gap-3">
      <div className="flex min-h-[66px] items-center justify-between rounded-2xl border border-blue-300/15 bg-gradient-to-br from-blue-500/[.12] via-[#14243a] to-[#101a29] px-4 py-3">
        <div>
          <p className="text-[9px] font-black uppercase tracking-[.2em] text-blue-300/80">Etapa 0{index + 1}</p>
          <h3 className="mt-1 text-sm font-extrabold text-white">{round.label}</h3>
          <p className="mt-0.5 text-[10px] text-slate-500">{round.hint}</p>
        </div>
        <span className="flex h-8 min-w-8 items-center justify-center rounded-xl border border-white/10 bg-black/20 px-2 text-xs font-black tabular-nums text-blue-100">{seriesIds.length || (index === 0 ? 4 : index === 1 ? 2 : 1)}</span>
      </div>
      {seriesIds.length ? <div className="flex flex-1 flex-col justify-around gap-3">{seriesIds.map((seriesId) => renderSeries(roundMatches, seriesId))}</div> : <div className="flex min-h-[170px] flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-white/[.10] bg-white/[.015] px-4 py-6 text-center">
        <span className="mb-3 flex h-10 w-10 items-center justify-center rounded-2xl border border-white/10 bg-white/[.04] text-lg text-slate-500">{index === 0 ? '8' : index === 1 ? '4' : '2'}</span>
        <p className="text-xs font-bold text-slate-400">Pendiente de clasificación</p>
        <p className="mt-1 max-w-[190px] text-[10px] leading-relaxed text-slate-600">{index === 1 ? 'Los cuatro ganadores se reordenan por su posición en la tabla.' : index === 2 ? 'Los ganadores de semifinales disputan el título.' : 'Los ocho primeros lugares avanzan a esta ronda.'}</p>
      </div>}
    </section>;
  };

  return <div className="space-y-5">
    <section className="relative isolate overflow-hidden rounded-[26px] border border-blue-300/15 bg-[#101a29] shadow-[0_24px_70px_rgba(0,0,0,.24)]">
      <div className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(ellipse_at_top_left,rgba(37,99,235,.2),transparent_48%),linear-gradient(135deg,rgba(255,255,255,.025),transparent_55%)]" />
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/[.07] px-5 py-5 sm:px-7">
        <div className="flex items-center gap-4">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-300/20 bg-blue-500/10 text-xl font-black text-blue-200 shadow-[0_0_28px_rgba(59,130,246,.12)]">✦</div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-[.24em] text-blue-300">Camino al campeonato</p>
            <h2 className="mt-1 text-2xl font-black tracking-tight text-white sm:text-3xl">Liguilla</h2>
            <p className="mt-1 text-xs text-slate-400">Eliminación directa · Reclasificación estilo Liga MX</p>
          </div>
        </div>
        <span className={`rounded-full border px-3 py-2 text-[10px] font-extrabold uppercase tracking-[.12em] ${regularComplete || playoffMatches.length ? 'border-emerald-400/20 bg-emerald-400/10 text-emerald-300' : 'border-blue-300/20 bg-blue-300/10 text-blue-200'}`}>{regularComplete || playoffMatches.length ? 'Fase final habilitada' : 'Top 8 provisional'}</span>
      </div>

      {playoffMatches.length === 0 ? <div className="p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div><p className="text-[10px] font-black uppercase tracking-[.2em] text-blue-300">Así se jugaría</p><h3 className="mt-1 text-lg font-extrabold text-white">Zona de clasificación</h3></div>
          <span className="rounded-lg border border-white/[.08] bg-white/[.03] px-3 py-1.5 text-[10px] font-bold text-slate-400">Actualizado con la tabla general</span>
        </div>
        {top8.length < 8 ? <div className="rounded-2xl border border-dashed border-white/10 bg-white/[.02] p-6 text-center text-sm text-slate-400">Se necesitan al menos ocho equipos para mostrar los cruces.</div> : <div className="overflow-x-auto pb-2">
          <div className="grid min-w-[760px] grid-cols-[1.2fr_1fr_.8fr] gap-4">
            <div className="space-y-3">
              <div className="flex items-center justify-between px-1"><h4 className="text-[10px] font-black uppercase tracking-[.18em] text-blue-300">Cuartos de final</h4><span className="text-[10px] text-slate-500">4 series</span></div>
              {provisionalPairs.map(([a, b], index) => <div key={index} className="rounded-2xl border border-white/[.08] bg-[#0b1420]/90 p-3">
                <p className="mb-3 text-[9px] font-black uppercase tracking-[.16em] text-slate-600">Cruce 0{index + 1}</p>
                <div className="space-y-3">{renderTeam(top8[a].teamId, a + 1)}<div className="h-px bg-white/[.06]" />{renderTeam(top8[b].teamId, b + 1)}</div>
              </div>)}
            </div>
            <div className="flex flex-col">
              <div className="mb-3 flex items-center justify-between px-1"><h4 className="text-[10px] font-black uppercase tracking-[.18em] text-blue-300">Semifinales</h4><span className="text-[10px] text-slate-500">2 series</span></div>
              <div className="my-auto space-y-4">
                {[0, 1].map((item) => <div key={item} className="flex min-h-[112px] flex-col justify-center rounded-2xl border border-dashed border-blue-300/15 bg-blue-400/[.025] p-3">
                  <span className="mb-2 text-[9px] font-black uppercase tracking-[.16em] text-blue-300/70">Reclasificación</span>
                  <span className="text-xs font-bold text-slate-400">Mejor vs. peor clasificado</span>
                  <span className="mt-1 text-[10px] text-slate-600">{item === 0 ? '1.º vs. último' : '2.º vs. 3.º'}</span>
                </div>)}
              </div>
            </div>
            <div className="flex flex-col">
              <div className="mb-3 px-1"><h4 className="text-[10px] font-black uppercase tracking-[.18em] text-blue-300">Final</h4></div>
              <div className="my-auto rounded-2xl border border-amber-300/15 bg-gradient-to-br from-amber-300/[.07] to-[#0b1420] p-4 text-center">
                <span className="text-2xl">🏆</span>
                <p className="mt-2 text-xs font-extrabold text-slate-200">Gran final</p>
                <p className="mt-1 text-[10px] text-slate-500">Los dos ganadores disputan el título</p>
              </div>
            </div>
          </div>
        </div>}
        <p className="mt-4 rounded-xl border border-blue-300/10 bg-blue-400/[.04] px-4 py-3 text-[11px] leading-relaxed text-slate-400">Los cruces de cuartos son provisionales y cambian con la clasificación. Al terminar la fase regular se habilita el registro de resultados y las rondas posteriores se generan automáticamente.</p>
      </div> : <div className="p-4 sm:p-6">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
          <div><p className="text-[10px] font-black uppercase tracking-[.2em] text-blue-300">Llaves de eliminación</p><h3 className="mt-1 text-lg font-extrabold text-white">Camino a la final</h3></div>
          <span className="rounded-lg border border-white/[.08] bg-white/[.03] px-3 py-1.5 text-[10px] font-bold text-slate-400">Marcadores globales por serie</span>
        </div>
        <div className="overflow-x-auto pb-3">
          <div className="grid min-w-[850px] grid-cols-3 gap-4">
            {rounds.map((round, index) => renderRoundColumn(round, index))}
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/[.07] pt-4 text-[10px] text-slate-500">
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-blue-400" />Posición original en tabla</span>
          <span className="flex items-center gap-2"><span className="h-2 w-2 rounded-full bg-emerald-400" />Serie finalizada</span>
          <span>{isAdmin ? 'Selecciona un marcador para registrar o corregir el resultado.' : 'Los marcadores muestran el avance de cada serie.'}</span>
        </div>
      </div>}
    </section>
  </div>;
}
