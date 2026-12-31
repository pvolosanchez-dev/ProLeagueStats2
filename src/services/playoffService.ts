import {
  Match,
  PlayoffRound,
  Standing,
} from '@/types';
import { supabase } from '@/lib/supabaseClient';
import { teamService } from './teamService';
import { auditService } from './auditService';
import { seasonService } from './seasonService';
import { leagueService } from './leagueService';
import { memberService } from './memberService';
import { playoffSeriesService } from './playoffSeriesService';
import { calculateStandings } from '@/utils/standings';

function mapMatch(row: any): Match {
  return {
    id: row.id,
    leagueId: row.league_id,
    seasonId: row.season_id,
    round: row.round,
    date: row.date,
    venue: row.venue ?? '',
    homeTeamId: row.home_team_id,
    awayTeamId: row.away_team_id,
    homeScore: row.home_score,
    awayScore: row.away_score,
    status: row.status,
    mvpPlayerId: row.mvp_player_id,
    wentToOvertime: row.went_to_overtime,
    phase: row.phase,
    playoffRound: row.playoff_round,
    playoffSeriesId: row.playoff_series_id,
    playoffLeg: row.playoff_leg,
    playoffSeedHome: row.playoff_seed_home,
    playoffSeedAway: row.playoff_seed_away,
  };
}

async function readMatches(): Promise<Match[]> {
  const { data, error } = await supabase
    .from('matches')
    .select('*')
    .order('round', { ascending: true })
    .order('date', { ascending: true });

  if (error) throw error;
  return (data ?? []).map(mapMatch);
}

async function insertMatches(matches: Match[]): Promise<Match[]> {
  if (matches.length === 0) return [];

  const rows = matches.map((match) => ({
    id: match.id,
    league_id: match.leagueId,
    season_id: match.seasonId,
    round: match.round,
    date: match.date,
    venue: match.venue,
    home_team_id: match.homeTeamId,
    away_team_id: match.awayTeamId,
    home_score: match.homeScore,
    away_score: match.awayScore,
    status: match.status,
    mvp_player_id: match.mvpPlayerId,
    went_to_overtime: match.wentToOvertime,
    phase: match.phase,
    playoff_round: match.playoffRound,
    playoff_series_id: match.playoffSeriesId,
    playoff_leg: match.playoffLeg,
    playoff_seed_home: match.playoffSeedHome,
    playoff_seed_away: match.playoffSeedAway,
  }));

  const { data, error } = await supabase
    .from('matches')
    .insert(rows)
    .select();

  if (error) throw error;
  return (data ?? []).map(mapMatch);
}

function createId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

async function assertCanManagePlayoffs(leagueId: string, actorId: string): Promise<void> {
  const membership = await memberService.getMemberByUser(leagueId, actorId);

  if (
    !membership ||
    membership.status !== 'active' ||
    (membership.role !== 'owner' && membership.role !== 'admin')
  ) {
    throw new Error('Solo el propietario o administrador puede gestionar la liguilla.');
  }
}

async function getLeagueStandings(
  leagueId: string,
  seasonId: string,
  matches: Match[],
): Promise<Standing[]> {
  const teams = await teamService.getTeamsByLeague(leagueId);

  return calculateStandings(
    teams.map((team) => team.id),
    matches.filter(
      (match) =>
        match.leagueId === leagueId &&
        match.seasonId === seasonId &&
        match.phase === 'regular' &&
        match.status === 'finished',
    ),
  );
}

function getFormatKey(
  round: PlayoffRound,
): 'quarterfinal' | 'semifinal' | 'final' {
  if (round === 'quarterfinal') return 'quarterfinal';
  if (round === 'semifinal') return 'semifinal';
  return 'final';
}

function createPlayoffMatch({
  leagueId,
  seasonId,
  round,
  homeTeamId,
  awayTeamId,
  playoffSeriesId,
  playoffLeg,
  seedHome,
  seedAway,
  offsetHours,
}: {
  leagueId: string;
  seasonId: string;
  round: PlayoffRound;
  homeTeamId: string;
  awayTeamId: string;
  playoffSeriesId: string;
  playoffLeg: 1 | 2 | null;
  seedHome: number | null;
  seedAway: number | null;
  offsetHours: number;
}): Match {
  return {
    id: createId('playoff'),
    leagueId,
    seasonId,
    // The database requires round >= 1 even for knockout fixtures.
    // Keep playoff fixtures outside regular matchday numbering without using zero.
    round: 1,
    date: new Date(Date.now() + offsetHours * 60 * 60 * 1000).toISOString(),
    venue: '',
    homeTeamId,
    awayTeamId,
    homeScore: null,
    awayScore: null,
    status: 'scheduled',
    mvpPlayerId: null,
    wentToOvertime: false,
    phase: 'playoff',
    playoffRound: round,
    playoffSeriesId,
    playoffLeg,
    playoffSeedHome: seedHome,
    playoffSeedAway: seedAway,
  };
}

function createSeriesMatches({
  leagueId,
  seasonId,
  round,
  homeTeamId,
  awayTeamId,
  seedHome,
  seedAway,
  seriesIndex,
  playoffFormat,
}: {
  leagueId: string;
  seasonId: string;
  round: PlayoffRound;
  homeTeamId: string;
  awayTeamId: string;
  seedHome: number | null;
  seedAway: number | null;
  seriesIndex: number;
  playoffFormat: 'single-match' | 'home-and-away';
}): Match[] {
  const seriesId = createId(`${round}-${seriesIndex + 1}`);

  if (playoffFormat === 'single-match') {
    return [
      createPlayoffMatch({
        leagueId,
        seasonId,
        round,
        homeTeamId,
        awayTeamId,
        playoffSeriesId: seriesId,
        playoffLeg: 1,
        seedHome,
        seedAway,
        offsetHours: seriesIndex,
      }),
    ];
  }

  return [
    createPlayoffMatch({
      leagueId,
      seasonId,
      round,
      homeTeamId,
      awayTeamId,
      playoffSeriesId: seriesId,
      playoffLeg: 1,
      seedHome,
      seedAway,
      offsetHours: seriesIndex * 2,
    }),
    createPlayoffMatch({
      leagueId,
      seasonId,
      round,
      homeTeamId: awayTeamId,
      awayTeamId: homeTeamId,
      playoffSeriesId: seriesId,
      playoffLeg: 2,
      seedHome: seedAway,
      seedAway: seedHome,
      offsetHours: seriesIndex * 2 + 1,
    }),
  ];
}

function getRoundSeries(matches: Match[], round: PlayoffRound, leagueId: string, seasonId: string): string[] {
  return [
    ...new Set(
      matches
        .filter(
          (match) =>
            match.leagueId === leagueId &&
            match.seasonId === seasonId &&
            match.phase === 'playoff' &&
            match.playoffRound === round &&
            Boolean(match.playoffSeriesId),
        )
        .map((match) => match.playoffSeriesId as string),
    ),
  ];
}

async function areRoundSeriesDecided(seriesIds: string[]): Promise<boolean> {
  for (const seriesId of seriesIds) {
    const result = await playoffSeriesService.getSeriesResult(seriesId);
    if (!result.decided) return false;
  }

  return true;
}

async function getSeriesWinner(seriesId: string): Promise<string> {
  const result = await playoffSeriesService.getSeriesResult(seriesId);

  if (!result.decided || !result.winnerTeamId) {
    throw new Error('La serie todavía no está decidida.');
  }

  return result.winnerTeamId;
}

export async function generateTop8Playoff(
  leagueId: string,
  seasonId: string,
  actorId: string,
): Promise<Match[]> {
  await assertCanManagePlayoffs(leagueId, actorId);

  const matches = await readMatches();
  const existingPlayoffMatches = matches.filter(
    (match) =>
      match.leagueId === leagueId &&
      match.seasonId === seasonId &&
      match.phase === 'playoff',
  );

  if (existingPlayoffMatches.length > 0) return existingPlayoffMatches;

  const season = await seasonService.getActiveSeason(leagueId);
  if (!season) throw new Error('No existe una temporada activa para esta liga.');
  if (season.id !== seasonId) {
    throw new Error('La temporada indicada no corresponde a la temporada activa de esta liga.');
  }
  if (season.phase !== 'playoff') {
    throw new Error('La temporada todavía no está en fase de liguilla.');
  }

  const league = await leagueService.getLeagueById(leagueId);
  if (!league) throw new Error('Liga no encontrada.');
  if (league.format !== 'league-playoff') {
    throw new Error('Esta liga no utiliza el formato Liga + Liguilla.');
  }

  const teams = await teamService.getTeamsByLeague(leagueId);
  if (teams.length < 8) {
    throw new Error('Se necesitan al menos 8 equipos para generar la liguilla.');
  }

  const standings = await getLeagueStandings(leagueId, seasonId, matches);
  const top8 = standings.slice(0, 8);
  if (top8.length < 8) {
    throw new Error('No hay suficientes equipos clasificados para generar la liguilla.');
  }

  const standingsByPosition = new Map<number, Standing>();
  top8.forEach((standing, index) => standingsByPosition.set(index + 1, standing));

  const pairings: Array<[number, number]> = [
    [1, 8],
    [2, 7],
    [3, 6],
    [4, 5],
  ];

  const newMatches: Match[] = [];
  const playoffFormat = league.playoffFormat.quarterfinal;

  for (let index = 0; index < pairings.length; index += 1) {
    const [seedHome, seedAway] = pairings[index];
    const home = standingsByPosition.get(seedHome);
    const away = standingsByPosition.get(seedAway);

    if (!home || !away) {
      throw new Error('No se pudo construir uno de los cruces de la liguilla.');
    }

    newMatches.push(
      ...createSeriesMatches({
        leagueId,
        seasonId,
        round: 'quarterfinal',
        homeTeamId: home.teamId,
        awayTeamId: away.teamId,
        seedHome,
        seedAway,
        seriesIndex: index,
        playoffFormat,
      }),
    );
  }

  const saved = await insertMatches(newMatches);

  await auditService.log(
    leagueId,
    actorId,
    'playoff_generated',
    playoffFormat === 'home-and-away'
      ? 'Cuartos generados a ida y vuelta: 1-8, 2-7, 3-6 y 4-5.'
      : 'Cuartos generados a partido único: 1-8, 2-7, 3-6 y 4-5.',
  );

  return saved;
}

export async function generatePlayIn(
  leagueId: string,
  seasonId: string,
  actorId: string,
): Promise<Match[]> {
  await assertCanManagePlayoffs(leagueId, actorId);
  const matches = await readMatches();
  const existingPlayIn = matches.filter((match) =>
    match.leagueId === leagueId && match.seasonId === seasonId &&
    match.phase === 'playoff' && match.playoffRound === 'play-in'
  );
  if (existingPlayIn.length) {
    // Refresh the two opening Play-In series from the latest regular-season table
    // while they are still completely unplayed. This prevents stale pairings
    // after regular-season results or standings have been corrected.
    const standings = await getLeagueStandings(leagueId, seasonId, matches);
    if (standings.length >= 10) {
      const openingSeries = [
        { seriesPrefix: 'play-in-1-', homeSeed: 7, awaySeed: 8 },
        { seriesPrefix: 'play-in-2-', homeSeed: 9, awaySeed: 10 },
      ];
      for (const item of openingSeries) {
        const firstLeg = existingPlayIn.find((match) =>
          match.playoffLeg === 1 &&
          (match.playoffSeedHome === item.homeSeed ||
            match.playoffSeriesId?.startsWith(item.seriesPrefix))
        );
        if (!firstLeg?.playoffSeriesId) continue;
        const seriesMatches = existingPlayIn.filter((match) =>
          match.playoffSeriesId === firstLeg.playoffSeriesId
        );
        // Never rewrite a series once either leg has a result or is marked finished.
        if (seriesMatches.some((match) =>
          match.status === 'finished' || match.homeScore !== null || match.awayScore !== null
        )) continue;
        const home = standings[item.homeSeed - 1];
        const away = standings[item.awaySeed - 1];
        if (!home || !away) continue;
        const secondLeg = seriesMatches.find((match) => match.playoffLeg === 2);
        const { data: updatedFirst, error: firstError } = await supabase.from('matches').update({
          home_team_id: home.teamId,
          away_team_id: away.teamId,
          playoff_seed_home: item.homeSeed,
          playoff_seed_away: item.awaySeed,
        }).eq('id', firstLeg.id).select('id').maybeSingle();
        if (firstError) throw firstError;
        if (!updatedFirst) {
          throw new Error('No se pudo actualizar la ida del Play-In. Verifica los permisos de escritura de la base de datos (RLS).');
        }
        if (secondLeg) {
          const { data: updatedSecond, error: secondError } = await supabase.from('matches').update({
            home_team_id: away.teamId,
            away_team_id: home.teamId,
            playoff_seed_home: item.awaySeed,
            playoff_seed_away: item.homeSeed,
          }).eq('id', secondLeg.id).select('id').maybeSingle();
          if (secondError) throw secondError;
          if (!updatedSecond) {
            throw new Error('No se pudo actualizar la vuelta del Play-In. Verifica los permisos de escritura de la base de datos (RLS).');
          }
        }
      }
    }
    return readMatches().then((allMatches) => allMatches.filter((match) =>
      match.leagueId === leagueId && match.seasonId === seasonId &&
      match.phase === 'playoff' && match.playoffRound === 'play-in'
    ));
  }
  if (matches.some((match) => match.leagueId === leagueId && match.seasonId === seasonId && match.phase === 'playoff')) {
    throw new Error('La liguilla de esta temporada ya fue generada.');
  }

  const season = await seasonService.getActiveSeason(leagueId);
  if (!season || season.id !== seasonId || season.phase !== 'playoff') {
    throw new Error('La fase regular debe haber terminado para generar el Play-In.');
  }
  const league = await leagueService.getLeagueById(leagueId);
  if (!league || league.format !== 'league-playoff') {
    throw new Error('Esta liga no utiliza el formato Liga + Liguilla.');
  }
  const standings = await getLeagueStandings(leagueId, seasonId, matches);
  if (standings.length < 10) {
    throw new Error('Se necesitan al menos 10 equipos para disputar el Play-In.');
  }
  const newMatches: Match[] = [];
  [[7, 8], [9, 10]].forEach(([homeSeed, awaySeed], index) => {
    const home = standings[homeSeed - 1];
    const away = standings[awaySeed - 1];
    if (!home || !away) throw new Error('No se pudieron determinar los equipos del Play-In.');
    newMatches.push(...createSeriesMatches({
      leagueId, seasonId, round: 'play-in',
      homeTeamId: home.teamId, awayTeamId: away.teamId,
      seedHome: homeSeed, seedAway: awaySeed,
      seriesIndex: index, playoffFormat: 'home-and-away',
    }));
  });
  const saved = await insertMatches(newMatches);
  await auditService.log(leagueId, actorId, 'play_in_generated',
    'Play-In generado a ida y vuelta: 7.º vs 8.º y 9.º vs 10.º.');
  return saved;
}

async function advancePlayInRound(
  leagueId: string,
  seasonId: string,
  actorId: string,
): Promise<Match[]> {
  const matches = await readMatches();
  const playInMatches = matches.filter((match) =>
    match.leagueId === leagueId && match.seasonId === seasonId &&
    match.phase === 'playoff' && match.playoffRound === 'play-in'
  );
  if (!playInMatches.length) return [];

  const firstLegs = playInMatches.filter((match) => match.playoffLeg === 1);
  const firstSeries = firstLegs.find((match) => match.playoffSeedHome === 7);
  const secondSeries = firstLegs.find((match) => match.playoffSeedHome === 9);
  if (!firstSeries || !secondSeries) return [];

  const firstResult = await playoffSeriesService.getSeriesResult(firstSeries.playoffSeriesId!);
  const secondResult = await playoffSeriesService.getSeriesResult(secondSeries.playoffSeriesId!);

  const thirdSeries = firstLegs.find((match) =>
    match.playoffSeriesId?.startsWith('play-in-3-')
  );

  if (firstResult.decided && secondResult.decided && !thirdSeries) {
    const firstLoserSeed = firstResult.loserTeamId === firstSeries.homeTeamId
      ? firstSeries.playoffSeedHome! : firstSeries.playoffSeedAway!;
    const secondWinnerSeed = secondResult.winnerTeamId === secondSeries.homeTeamId
      ? secondSeries.playoffSeedHome! : secondSeries.playoffSeedAway!;
    const generated = createSeriesMatches({
      leagueId, seasonId, round: 'play-in',
      homeTeamId: firstResult.loserTeamId!,
      awayTeamId: secondResult.winnerTeamId!,
      seedHome: firstLoserSeed, seedAway: secondWinnerSeed,
      seriesIndex: 2, playoffFormat: 'home-and-away',
    });
    const saved = await insertMatches(generated);
    await auditService.log(leagueId, actorId, 'play_in_final_generated',
      'Se generó el último enfrentamiento del Play-In a ida y vuelta.');
    return saved;
  }

  if (!thirdSeries) return [];
  const thirdResult = await playoffSeriesService.getSeriesResult(thirdSeries.playoffSeriesId!);
  if (!thirdResult.decided) return [];

  const existingQuarterfinals = matches.filter((match) =>
    match.leagueId === leagueId && match.seasonId === seasonId &&
    match.phase === 'playoff' && match.playoffRound === 'quarterfinal'
  );
  if (existingQuarterfinals.length) return [];

  const standings = await getLeagueStandings(leagueId, seasonId, matches);
  const firstWinnerSeed = firstResult.winnerTeamId === firstSeries.homeTeamId
    ? firstSeries.playoffSeedHome! : firstSeries.playoffSeedAway!;
  const lastWinnerSeed = thirdResult.winnerTeamId === thirdSeries.homeTeamId
    ? thirdSeries.playoffSeedHome! : thirdSeries.playoffSeedAway!;
  const qualified = new Map<number, string>();
  standings.slice(0, 6).forEach((standing, index) => qualified.set(index + 1, standing.teamId));
  qualified.set(firstWinnerSeed, firstResult.winnerTeamId!);
  qualified.set(lastWinnerSeed, thirdResult.winnerTeamId!);

  const pairings: Array<[number, number]> = [
    [1, lastWinnerSeed], [2, firstWinnerSeed], [3, 6], [4, 5],
  ];
  const league = await leagueService.getLeagueById(leagueId);
  if (!league) throw new Error('Liga no encontrada.');
  const generated: Match[] = [];
  pairings.forEach(([seedHome, seedAway], index) => {
    const homeTeamId = qualified.get(seedHome);
    const awayTeamId = qualified.get(seedAway);
    if (!homeTeamId || !awayTeamId) throw new Error('No se pudieron construir los cuartos de final.');
    generated.push(...createSeriesMatches({
      leagueId, seasonId, round: 'quarterfinal',
      homeTeamId, awayTeamId, seedHome, seedAway,
      seriesIndex: index, playoffFormat: league.playoffFormat.quarterfinal,
    }));
  });
  const saved = await insertMatches(generated);
  await auditService.log(leagueId, actorId, 'playoff_generated',
    'Cuartos generados tras el Play-In: 1.º vs ganador C, 2.º vs ganador A, 3.º vs 6.º y 4.º vs 5.º.');
  return saved;
}

async function generateNextRound(
  leagueId: string,
  seasonId: string,
  actorId: string,
  round: 'semifinal' | 'final',
  sourceRound: 'quarterfinal' | 'semifinal',
): Promise<Match[]> {
  await assertCanManagePlayoffs(leagueId, actorId);

  const matches = await readMatches();
  const existing = matches.filter(
    (match) =>
      match.leagueId === leagueId &&
      match.seasonId === seasonId &&
      match.phase === 'playoff' &&
      match.playoffRound === round,
  );

  if (existing.length > 0) return existing;

  const sourceSeriesIds = getRoundSeries(matches, sourceRound, leagueId, seasonId);
  if (sourceSeriesIds.length === 0) return [];

  if (!(await areRoundSeriesDecided(sourceSeriesIds))) return [];

  const orderedSeries = matches
    .filter(
      (match) =>
        match.leagueId === leagueId &&
        match.seasonId === seasonId &&
        match.phase === 'playoff' &&
        match.playoffRound === sourceRound &&
        Boolean(match.playoffSeriesId) &&
        match.playoffLeg === 1,
    )
    .sort((a, b) => (a.playoffSeedHome ?? 99) - (b.playoffSeedHome ?? 99));

  const uniqueSeries = [
    ...new Map(orderedSeries.map((match) => [match.playoffSeriesId, match])).values(),
  ];

  if (round === 'semifinal' && uniqueSeries.length !== 4) return [];
  if (round === 'final' && uniqueSeries.length !== 2) return [];

  const seededWinners: Array<{ teamId: string; seed: number }> = [];
  for (const series of uniqueSeries) {
    if (!series.playoffSeriesId) return [];
    const teamId = await getSeriesWinner(series.playoffSeriesId);
    const seed = teamId === series.homeTeamId
      ? series.playoffSeedHome
      : series.playoffSeedAway;
    if (seed === null || seed === undefined) {
      throw new Error('No se pudo recuperar la posición original de un equipo clasificado.');
    }
    seededWinners.push({ teamId, seed });
  }

  // Liga MX: los cuatro semifinalistas se reordenan por su posición en la tabla general.
  seededWinners.sort((a, b) => a.seed - b.seed);
  const winners = seededWinners.map((winner) => winner.teamId);

  const league = await leagueService.getLeagueById(leagueId);
  if (!league) throw new Error('Liga no encontrada.');

  const format = league.playoffFormat[getFormatKey(round)];
  const generated: Match[] = [];

  if (round === 'semifinal') {
    generated.push(
      ...createSeriesMatches({
        leagueId,
        seasonId,
        round,
        homeTeamId: seededWinners[0].teamId,
        awayTeamId: seededWinners[3].teamId,
        seedHome: seededWinners[0].seed,
        seedAway: seededWinners[3].seed,
        seriesIndex: 0,
        playoffFormat: format,
      }),
      ...createSeriesMatches({
        leagueId,
        seasonId,
        round,
        homeTeamId: seededWinners[1].teamId,
        awayTeamId: seededWinners[2].teamId,
        seedHome: seededWinners[1].seed,
        seedAway: seededWinners[2].seed,
        seriesIndex: 1,
        playoffFormat: format,
      }),
    );
  } else {
    generated.push(
      ...createSeriesMatches({
        leagueId,
        seasonId,
        round,
        homeTeamId: seededWinners[0].teamId,
        awayTeamId: seededWinners[1].teamId,
        seedHome: seededWinners[0].seed,
        seedAway: seededWinners[1].seed,
        seriesIndex: 0,
        playoffFormat: format,
      }),
    );
  }

  const saved = await insertMatches(generated);

  await auditService.log(
    leagueId,
    actorId,
    `${round}_generated`,
    round === 'semifinal'
      ? 'Semifinales generadas automáticamente.'
      : 'Final generada automáticamente.',
  );

  return saved;
}

async function syncExistingNextRound(
  leagueId: string,
  seasonId: string,
  sourceRound: 'quarterfinal' | 'semifinal',
  targetRound: 'semifinal' | 'final',
): Promise<void> {
  const matches = await readMatches();
  const sourceMatches = matches
    .filter((match) =>
      match.leagueId === leagueId &&
      match.seasonId === seasonId &&
      match.phase === 'playoff' &&
      match.playoffRound === sourceRound &&
      match.playoffLeg === 1 &&
      Boolean(match.playoffSeriesId),
    )
    .sort((a, b) =>
      (a.playoffSeedHome ?? 99) - (b.playoffSeedHome ?? 99) ||
      new Date(a.date).getTime() - new Date(b.date).getTime(),
    );

  const sourceSeriesIds = [...new Set(sourceMatches.map((match) => match.playoffSeriesId as string))];
  if (!sourceSeriesIds.length || !(await areRoundSeriesDecided(sourceSeriesIds))) return;

  const seededWinners = await Promise.all(sourceSeriesIds.map(async (seriesId) => {
    const source = sourceMatches.find((match) => match.playoffSeriesId === seriesId);
    if (!source) return null;
    const teamId = await getSeriesWinner(seriesId);
    const seed = teamId === source.homeTeamId
      ? source.playoffSeedHome
      : source.playoffSeedAway;
    return seed === null || seed === undefined ? null : { teamId, seed };
  }));
  if (seededWinners.some((winner) => winner === null)) return;

  const orderedWinners = (seededWinners as Array<{ teamId: string; seed: number }>)
    .sort((a, b) => a.seed - b.seed);
  const expectedPairs: Array<[string, string, number, number]> = targetRound === 'semifinal'
    ? [
        [orderedWinners[0].teamId, orderedWinners[3].teamId, orderedWinners[0].seed, orderedWinners[3].seed],
        [orderedWinners[1].teamId, orderedWinners[2].teamId, orderedWinners[1].seed, orderedWinners[2].seed],
      ]
    : [[orderedWinners[0].teamId, orderedWinners[1].teamId, orderedWinners[0].seed, orderedWinners[1].seed]];

  const targetMatches = matches.filter((match) =>
    match.leagueId === leagueId &&
    match.seasonId === seasonId &&
    match.phase === 'playoff' &&
    match.playoffRound === targetRound &&
    Boolean(match.playoffSeriesId),
  );
  const targetRepresentatives = targetMatches
    .filter((match) => match.playoffLeg === 1)
    .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

  if (targetRepresentatives.length !== expectedPairs.length) return;

  for (let index = 0; index < targetRepresentatives.length; index += 1) {
    const representative = targetRepresentatives[index];
    const seriesMatches = targetMatches.filter((match) => match.playoffSeriesId === representative.playoffSeriesId);
    if (seriesMatches.some((match) =>
      match.status === 'finished' || match.homeScore !== null || match.awayScore !== null
    )) return;

    const [homeTeamId, awayTeamId, seedHome, seedAway] = expectedPairs[index];
    const firstLeg = seriesMatches.find((match) => match.playoffLeg === 1);
    const secondLeg = seriesMatches.find((match) => match.playoffLeg === 2);
    if (!firstLeg) return;

    const { error: firstError } = await supabase.from('matches').update({
      home_team_id: homeTeamId,
      away_team_id: awayTeamId,
      playoff_seed_home: seedHome,
      playoff_seed_away: seedAway,
    }).eq('id', firstLeg.id);
    if (firstError) throw firstError;

    if (secondLeg) {
      const { error: secondError } = await supabase.from('matches').update({
        home_team_id: awayTeamId,
        away_team_id: homeTeamId,
        playoff_seed_home: seedAway,
        playoff_seed_away: seedHome,
      }).eq('id', secondLeg.id);
      if (secondError) throw secondError;
    }
  }
}

export async function advancePlayoffRound(
  leagueId: string,
  seasonId: string,
  actorId: string,
): Promise<Match[]> {
  await assertCanManagePlayoffs(leagueId, actorId);
  await advancePlayInRound(leagueId, seasonId, actorId);

  const matches = await readMatches();
  const quarterfinals = getRoundSeries(matches, 'quarterfinal', leagueId, seasonId);
  const semifinals = getRoundSeries(matches, 'semifinal', leagueId, seasonId);
  const finals = getRoundSeries(matches, 'final', leagueId, seasonId);

  // If an earlier score is corrected before the next round begins, refresh its scheduled pairings.
  if (quarterfinals.length > 0 && semifinals.length > 0) {
    await syncExistingNextRound(leagueId, seasonId, 'quarterfinal', 'semifinal');
  }
  if (semifinals.length > 0 && finals.length > 0) {
    await syncExistingNextRound(leagueId, seasonId, 'semifinal', 'final');
  }

  // Advance only when the current round is complete and the next round does not exist.
  if (quarterfinals.length > 0 && semifinals.length === 0) {
    if (!(await areRoundSeriesDecided(quarterfinals))) return [];
    return generateNextRound(leagueId, seasonId, actorId, 'semifinal', 'quarterfinal');
  }

  if (semifinals.length > 0 && finals.length === 0) {
    if (!(await areRoundSeriesDecided(semifinals))) return [];
    return generateNextRound(leagueId, seasonId, actorId, 'final', 'semifinal');
  }

  if (finals.length > 0 && await areRoundSeriesDecided(finals)) {
    // A corrected final result must also update the champion of an already-finished season.
    const season = (await seasonService.getByLeague(leagueId)).find((item) => item.id === seasonId);
    if (season) {
      const championTeamId = await getSeriesWinner(finals[0]);
      if (season.status !== 'finished' || season.championTeamId !== championTeamId) {
        await seasonService.finish(season.id, championTeamId);
        await auditService.log(
          leagueId,
          actorId,
          'season_finished',
          `La final terminó. Campeón: ${championTeamId}. La temporada ha finalizado oficialmente.`,
        );
      }
    }
  }

  return [];
}

export const playoffService = {
  generateTop8Playoff,
  generatePlayIn,
  advancePlayoffRound,
};