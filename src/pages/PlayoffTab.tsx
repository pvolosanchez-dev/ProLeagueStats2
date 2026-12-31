import { Match, Standing, Team } from '@/types';

interface PlayoffTabProps {
  teams: Team[];
  standings: Standing[];
  matches: Match[];
  isAdmin: boolean;
  onEditScore: (match: Match) => void;
  onGeneratePlayIn: () => void;
  seasonId: string | null;
  regularPhaseClosed?: boolean;
}

const rounds = [
  { key: 'quarterfinal', label: 'Cuartos de final', shortLabel: 'CUARTOS', count: '04 SERIES' },
  { key: 'semifinal', label: 'Semifinales', shortLabel: 'SEMIFINALES', count: '02 SERIES' },
  { key: 'final', label: 'Gran final', shortLabel: 'FINAL', count: '01 SERIE' },
] as const;

export function PlayoffTab({ teams, standings, matches, isAdmin, onEditScore, onGeneratePlayIn, seasonId, regularPhaseClosed = false }: PlayoffTabProps) {
  const teamById = new Map(teams.map((team) => [team.id, team]));
  const playoffMatches = matches.filter((match) => match.phase === 'playoff' && match.seasonId === seasonId);
  const playInMatches = playoffMatches.filter((match) => match.playoffRound === 'play-in');
  const officialPlayoffMatches = playoffMatches.filter((match) => match.playoffRound !== 'play-in');
  const regularMatches = matches.filter((match) => match.phase === 'regular' && match.seasonId === seasonId);
  const regularComplete = regularPhaseClosed || (regularMatches.length > 0 && regularMatches.every((match) =>
    match.status === 'finished' && match.homeScore !== null && match.awayScore !== null
  ));

  const seedFor = (teamId: string) => {
    const index = standings.findIndex((standing) => standing.teamId === teamId);
    return index >= 0 ? index + 1 : undefined;
  };

  const renderTeam = (teamId: string, emphasize = false) => {
    const team = teamById.get(teamId);
    if (!team) return <span className="text-sm text-slate-500">Equipo pendiente</span>;
    const seed = seedFor(teamId);
    return (
      <span className="flex min-w-0 items-center gap-2.5">
        {seed ? <span className="w-5 shrink-0 text-center text-[10px] font-bold tabular-nums text-slate-500">{seed}</span> : null}
        {team.logoUrl
          ? <img src={team.logoUrl} alt="" className="h-8 w-8 shrink-0 rounded-lg bg-white/[.06] object-contain p-1" />
          : <span className="h-8 w-8 shrink-0 rounded-lg border border-white/10" style={{ backgroundColor: team.color || '#334155' }} />}
        <span className={`truncate ${emphasize ? 'text-sm font-bold text-white' : 'text-[13px] font-semibold text-slate-200'}`}>{team.name}</span>
      </span>
    );
  };

  const renderSeries = (seriesId: string, roundMatches: Match[]) => {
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
    const teamsInSeries = [first.homeTeamId, first.awayTeamId];

    return (
      <article key={seriesId} className="group relative overflow-hidden rounded-2xl border border-white/[.09] bg-[#0b1420] shadow-[0_12px_32px_rgba(0,0,0,.16)] transition-colors hover:border-blue-400/30">
        <div className="flex items-center justify-between border-b border-white/[.07] px-3.5 py-2.5">
          <span className="text-[9px] font-extrabold uppercase tracking-[.16em] text-slate-500">{legs.length > 1 ? 'IDA Y VUELTA' : 'PARTIDO ÚNICO'}</span>
          <span className={`rounded-full px-2 py-1 text-[9px] font-bold uppercase tracking-wider ${finished ? 'bg-emerald-400/10 text-emerald-300' : 'bg-blue-400/10 text-blue-200'}`}>
            {finished ? 'Finalizada' : 'Pendiente'}
          </span>
        </div>
        <div className="space-y-3 px-3.5 py-3.5">
          {teamsInSeries.map((teamId) => (
            <div key={teamId} className="flex min-w-0 items-center justify-between gap-2">
              <div className="min-w-0 flex-1">{renderTeam(teamId, true)}</div>
              <strong className={`min-w-6 text-right text-xl font-extrabold tabular-nums ${aggregate.has(teamId) ? 'text-white' : 'text-slate-600'}`}>
                {aggregate.has(teamId) ? aggregate.get(teamId) : '–'}
              </strong>
            </div>
          ))}
        </div>
        <div className="border-t border-white/[.07] bg-white/[.02] p-2">
          {legs.map((match) => (
            <button
              key={match.id}
              type="button"
              disabled={!isAdmin}
              onClick={() => onEditScore(match)}
              className="flex w-full items-center justify-between rounded-lg px-2.5 py-2 text-left text-[11px] text-slate-400 transition-colors hover:bg-white/[.06] disabled:cursor-default"
            >
              <span className="font-semibold">{match.playoffLeg === 2 ? 'Vuelta' : legs.length > 1 ? 'Ida' : 'Partido'}</span>
              <span className="font-bold tabular-nums text-slate-200">
                {match.homeScore ?? '–'} : {match.awayScore ?? '–'}
                {isAdmin ? <span className="ml-2 text-blue-300">{match.status === 'finished' ? 'Editar' : 'Registrar'}</span> : null}
              </span>
            </button>
          ))}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {playInMatches.length > 0 ? (
        <section className="overflow-hidden rounded-3xl border border-amber-400/20 bg-[#101a28] shadow-[0_18px_48px_rgba(0,0,0,.2)]">
          <header className="border-b border-white/[.08] bg-gradient-to-r from-[#382b16] via-[#1d2430] to-[#101a28] px-5 py-5 sm:px-7">
            <p className="text-[10px] font-extrabold uppercase tracking-[.22em] text-amber-300">Clasificación · Repechaje</p>
            <h2 className="mt-1 text-2xl font-black text-white">Play-In</h2>
            <div className="mt-1 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-400">Tres series a ida y vuelta. En empate global avanza el equipo mejor ubicado en la tabla general.</p>
              {isAdmin && playInMatches.every((match) =>
                match.status !== 'finished' && match.homeScore === null && match.awayScore === null
              ) ? (
                <button
                  type="button"
                  onClick={onGeneratePlayIn}
                  className="rounded-lg border border-amber-300/30 bg-amber-400/10 px-3 py-2 text-[10px] font-extrabold uppercase tracking-wider text-amber-200 transition hover:bg-amber-400/20"
                >
                  Actualizar cruces con la tabla
                </button>
              ) : null}
            </div>
          </header>
          <div className="grid gap-4 p-4 sm:grid-cols-2 lg:grid-cols-3">
            {[
              { seed: 7, label: 'Partido A · Boleto directo' },
              { seed: 9, label: 'Partido B · Primera oportunidad' },
              { seed: -1, label: 'Partido C · Último boleto' },
            ].map((item) => {
              const seriesMatch = item.seed === -1
                ? playInMatches.find((match) => match.playoffSeriesId?.startsWith('play-in-3-') && match.playoffLeg === 1)
                : playInMatches.find((match) => match.playoffSeedHome === item.seed && match.playoffLeg === 1);
              const seriesId = seriesMatch?.playoffSeriesId;
              const seriesMatches = seriesId ? playInMatches.filter((match) => match.playoffSeriesId === seriesId) : [];
              return (
                <div key={item.label} className="rounded-2xl border border-white/[.09] bg-[#0b1420] p-4">
                  <p className="mb-3 text-[10px] font-extrabold uppercase tracking-[.14em] text-amber-300">{item.label}</p>
                  {seriesMatch ? renderSeries(seriesId!, seriesMatches) : (
                    <p className="rounded-xl border border-dashed border-white/10 p-4 text-xs leading-relaxed text-slate-500">
                      {item.seed === -1 ? 'Se habilita cuando terminen A y B.' : 'Esperando resultados de la serie anterior.'}
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      <section className="overflow-hidden rounded-3xl border border-blue-400/15 bg-[#101a28] shadow-[0_20px_60px_rgba(0,0,0,.22)]">
        <header className="relative overflow-hidden border-b border-white/[.08] bg-gradient-to-r from-[#102b50] via-[#13243a] to-[#101a28] px-5 py-6 sm:px-7">
          <div className="pointer-events-none absolute -right-12 -top-24 h-56 w-56 rounded-full bg-blue-500/10 blur-3xl" />
          <div className="relative flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="mb-2 flex items-center gap-2">
                <span className="h-1.5 w-1.5 rounded-full bg-blue-400 shadow-[0_0_12px_rgba(96,165,250,.9)]" />
                <p className="text-[10px] font-extrabold uppercase tracking-[.24em] text-blue-300">Fase final · Campeonato</p>
              </div>
              <h2 className="text-3xl font-black tracking-tight text-white sm:text-4xl">Liguilla</h2>
              <p className="mt-1.5 max-w-xl text-sm text-slate-400">El camino al título. Ocho equipos, tres rondas y un solo campeón.</p>
            </div>
            <div className={`rounded-xl border px-3.5 py-2.5 text-right ${regularComplete || officialPlayoffMatches.length ? 'border-emerald-400/20 bg-emerald-400/[.07]' : 'border-blue-300/20 bg-blue-300/[.07]'}`}>
              <p className="text-[9px] font-bold uppercase tracking-[.16em] text-slate-500">Estado del torneo</p>
              <p className={`mt-1 text-xs font-extrabold ${regularComplete || officialPlayoffMatches.length ? 'text-emerald-300' : 'text-blue-200'}`}>
                {regularComplete || officialPlayoffMatches.length ? 'Fase final habilitada' : 'Clasificación provisional'}
              </p>
            </div>
          </div>
        </header>

        {officialPlayoffMatches.length === 0 ? (
          <div className="p-5 sm:p-7">
            <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-blue-300">Tabla general</p>
                <h3 className="mt-1 text-lg font-extrabold text-white">Camino a cuartos</h3>
              </div>
              <span className="rounded-lg border border-white/10 bg-white/[.04] px-3 py-1.5 text-[10px] font-bold uppercase tracking-wider text-slate-400">Top 10 actual</span>
            {isAdmin && regularComplete && standings.length >= 10 && playInMatches.length === 0 && officialPlayoffMatches.length === 0 ? (
              <button type="button" onClick={onGeneratePlayIn} className="rounded-xl border border-amber-300/30 bg-amber-400/10 px-4 py-2.5 text-xs font-extrabold uppercase tracking-wider text-amber-200 transition hover:bg-amber-400/20">
                Generar Play-In
              </button>
            ) : null}

            </div>
            {standings.length < 10 ? (
              <p className="rounded-xl border border-dashed border-white/10 bg-white/[.02] p-5 text-sm text-slate-400">Se necesitan al menos diez equipos para disputar el Play-In.</p>
            ) : (
              <div className="grid gap-2 sm:grid-cols-2">
                {standings.slice(0, 10).map((standing, index) => (
                  <div key={standing.teamId} className="flex items-center justify-between gap-3 rounded-xl border border-white/[.08] bg-[#0b1420] px-4 py-3">
                    <div className="min-w-0 flex-1">{renderTeam(standing.teamId, true)}</div>
                    <span className={`shrink-0 rounded-md px-2 py-1 text-[9px] font-extrabold uppercase tracking-wider ${index < 6 ? 'bg-emerald-400/10 text-emerald-300' : 'bg-amber-400/10 text-amber-300'}`}>
                      {index < 6 ? 'Cuartos directos' : 'Play-In'}
                    </span>
                  </div>
                ))}
              </div>
            )}
            <p className="mt-5 rounded-xl bg-blue-400/[.06] px-4 py-3 text-xs leading-relaxed text-slate-400">
              Los seis primeros avanzan directamente a cuartos. Los puestos 7.º al 10.º disputan el Play-In cuando termina la fase regular.
            </p>
          </div>
        ) : (
          <div className="p-4 sm:p-6">
            <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
              <div>
                <p className="text-[10px] font-extrabold uppercase tracking-[.2em] text-blue-300">Cuadro de eliminación</p>
                <h3 className="mt-1 text-lg font-extrabold text-white">La ruta hacia el campeonato</h3>
              </div>
              <span className="text-[10px] font-semibold text-slate-500">Marcador global por serie</span>
            </div>
            <div className="overflow-x-auto pb-3">
              <div className="grid min-w-[930px] grid-cols-[1.15fr_1fr_1fr] gap-5">
                {rounds.map((round) => {
                  const roundMatches = officialPlayoffMatches.filter((match) => match.playoffRound === round.key);
                  const series = [...new Set(roundMatches.map((match) => match.playoffSeriesId).filter(Boolean))] as string[];
                  const placement = round.key === 'quarterfinal'
                    ? 'justify-around'
                    : round.key === 'semifinal'
                      ? 'justify-evenly py-10'
                      : 'justify-center py-24';

                  return (
                    <section key={round.key} className="relative flex min-w-0 flex-col">
                      <div className="mb-4 flex items-center justify-between border-b border-blue-400/20 pb-3">
                        <div>
                          <p className="text-[9px] font-extrabold uppercase tracking-[.2em] text-blue-300">{round.shortLabel}</p>
                          <h4 className="mt-1 text-sm font-extrabold text-white">{round.label}</h4>
                        </div>
                        <span className="rounded-md bg-white/[.04] px-2 py-1 text-[9px] font-bold tracking-wider text-slate-500">{round.count}</span>
                      </div>
                      <div className={`relative flex flex-1 flex-col gap-4 ${placement}`}>
                        {series.length === 0 ? (
                          <div className="rounded-2xl border border-dashed border-white/10 bg-white/[.02] p-5 text-center text-xs leading-relaxed text-slate-500">
                            Los clasificados de la ronda anterior definirán estos cruces.
                          </div>
                        ) : series.map((seriesId) => renderSeries(seriesId, roundMatches))}
                      </div>
                    </section>
                  );
                })}
              </div>
            </div>
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3 border-t border-white/[.07] pt-4">
              <p className="text-[11px] text-slate-500">Desliza horizontalmente para recorrer todas las rondas.</p>
              <p className="text-[11px] font-semibold text-slate-400">{isAdmin ? 'Selecciona un marcador para registrar o editar resultados.' : 'Resultados y marcadores de cada serie.'}</p>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
