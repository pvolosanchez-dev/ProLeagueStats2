import { Match } from '@/types';
import { supabase } from '@/lib/supabaseClient';
import { teamService } from './teamService';
import { leagueService } from './leagueService';
import { seasonService } from './seasonService';
import { memberService } from './memberService';
import { auditService } from './auditService';

function createId(): string {
  return `match-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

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

function createRegularMatch(
  leagueId: string,
  seasonId: string,
  round: number,
  homeTeamId: string,
  awayTeamId: string,
  offsetDays: number,
): Match {
  return {
    id: createId(),
    leagueId,
    seasonId,
    round,
    date: new Date(Date.now() + offsetDays * 86400000).toISOString(),
    venue: '',
    homeTeamId,
    awayTeamId,
    homeScore: null,
    awayScore: null,
    status: 'scheduled',
    mvpPlayerId: null,
    wentToOvertime: false,
    phase: 'regular',
    playoffRound: null,
    playoffSeriesId: null,
    playoffLeg: null,
    playoffSeedHome: null,
    playoffSeedAway: null,
  };
}

const pairKey = (a: string, b: string) => [a, b].sort().join('::');
const fixtureKey = (home: string, away: string) => `${home}::${away}`;

type Fixture = { homeTeamId: string; awayTeamId: string; round: number };

function createRoundRobinFixtures(teamIds: string[], legs: 1 | 2): Fixture[] {
  const rotation = [...teamIds];
  const bye = '__BYE__';
  if (rotation.length % 2 !== 0) rotation.push(bye);

  const roundsPerLeg = rotation.length - 1;
  const matchesPerRound = rotation.length / 2;
  const firstLeg: Fixture[] = [];

  for (let roundIndex = 0; roundIndex < roundsPerLeg; roundIndex += 1) {
    const round = roundIndex + 1;
    for (let pairIndex = 0; pairIndex < matchesPerRound; pairIndex += 1) {
      const first = rotation[pairIndex];
      const second = rotation[rotation.length - 1 - pairIndex];
      if (first === bye || second === bye) continue;

      firstLeg.push({
        homeTeamId: roundIndex % 2 === 0 ? first : second,
        awayTeamId: roundIndex % 2 === 0 ? second : first,
        round,
      });
    }

    const fixed = rotation[0];
    const rest = rotation.slice(1);
    rest.unshift(rest.pop()!);
    rotation.splice(0, rotation.length, fixed, ...rest);
  }

  if (legs === 1) return firstLeg;
  return [
    ...firstLeg,
    ...firstLeg.map((fixture) => ({
      homeTeamId: fixture.awayTeamId,
      awayTeamId: fixture.homeTeamId,
      round: fixture.round + roundsPerLeg,
    })),
  ];
}

async function generateSeasonSchedule(
  leagueId: string,
  seasonId: string,
  actorId: string,
  legs: 1 | 2 = 1,
): Promise<Match[]> {
  const league = await leagueService.getLeagueById(leagueId);
  if (!league) throw new Error('Liga no encontrada.');
  if (league.status === 'paused') throw new Error('La liga está suspendida.');

  const membership = await memberService.getMemberByUser(leagueId, actorId);
  if (!membership || membership.status !== 'active' || membership.role !== 'owner') {
    throw new Error('Solo el dueño de la liga puede generar o ampliar el calendario.');
  }

  const season = await seasonService.getActiveSeason(leagueId);
  if (!season || season.id !== seasonId) {
    throw new Error('La temporada indicada no corresponde a la temporada activa de esta liga.');
  }
  if (season.phase !== 'regular') {
    throw new Error('El calendario de la fase regular solo puede generarse durante la fase regular.');
  }

  const teams = await teamService.getTeamsByLeague(leagueId);
  if (teams.length < 2) throw new Error('Se necesitan al menos 2 equipos para generar el calendario.');

  const { data: existingRows, error: existingError } = await supabase
    .from('matches')
    .select('*')
    .eq('league_id', leagueId)
    .eq('season_id', seasonId)
    .eq('phase', 'regular');
  if (existingError) throw existingError;

  const existing = (existingRows ?? []).map(mapMatch);
  const teamIds = teams.map((team) => team.id);
  const desiredFixtures = createRoundRobinFixtures(teamIds, legs);

  if (existing.length === 0) {
    const generated = desiredFixtures.map((fixture) =>
      createRegularMatch(
        leagueId,
        seasonId,
        fixture.round,
        fixture.homeTeamId,
        fixture.awayTeamId,
        (fixture.round - 1) * 7,
      ),
    );
    const rows = generated.map((match) => ({
      id: match.id,
      league_id: leagueId,
      season_id: seasonId,
      round: match.round,
      date: match.date,
      venue: '',
      home_team_id: match.homeTeamId,
      away_team_id: match.awayTeamId,
      home_score: null,
      away_score: null,
      status: 'scheduled',
      mvp_player_id: null,
      went_to_overtime: false,
      phase: 'regular',
      playoff_round: null,
      playoff_series_id: null,
      playoff_leg: null,
      playoff_seed_home: null,
      playoff_seed_away: null,
    }));
    const { data, error } = await supabase.from('matches').insert(rows).select('*');
    if (error) throw error;
    await auditService.log(leagueId, actorId, 'schedule_generated', `Calendario generado: ${generated.length} partidos.`);
    return (data ?? []).map(mapMatch);
  }

  const existingPairs = new Set(existing.map((match) => pairKey(match.homeTeamId, match.awayTeamId)));
  const existingDirections = new Set(existing.map((match) => fixtureKey(match.homeTeamId, match.awayTeamId)));
  const missing = desiredFixtures.filter((fixture) =>
    legs === 1
      ? !existingPairs.has(pairKey(fixture.homeTeamId, fixture.awayTeamId))
      : !existingDirections.has(fixtureKey(fixture.homeTeamId, fixture.awayTeamId)),
  );

  if (missing.length === 0) {
    throw new Error('El calendario ya contiene todos los enfrentamientos solicitados.');
  }

  // Keep finished results fixed. Pending matches can be rearranged so new teams
  // fit into the same compact round-robin calendar instead of creating dozens
  // of unnecessary extra rounds.
  const fixedMatches = existing.filter((match) => match.status === 'finished');
  const pendingMatches = existing.filter((match) => match.status !== 'finished');
  const preferredFixtures = createRoundRobinFixtures(teamIds, legs);
  const preferredRoundByDirection = new Map(
    preferredFixtures.map((fixture) => [
      fixtureKey(fixture.homeTeamId, fixture.awayTeamId),
      fixture.round,
    ]),
  );
  const preferredRoundByPair = new Map(
    createRoundRobinFixtures(teamIds, 1).map((fixture) => [
      pairKey(fixture.homeTeamId, fixture.awayTeamId),
      fixture.round,
    ]),
  );

  const expectedRounds = teamIds.length % 2 === 0 ? teamIds.length - 1 : teamIds.length;
  const maxExistingRound = existing.reduce((max, match) => Math.max(max, match.round), 0);
  const rounds: Array<Set<string>> = Array.from(
    { length: Math.max(expectedRounds * legs, maxExistingRound) },
    () => new Set<string>(),
  );

  fixedMatches.forEach((match) => {
    if (match.round < 1) return;
    while (rounds.length < match.round) rounds.push(new Set<string>());
    rounds[match.round - 1].add(match.homeTeamId);
    rounds[match.round - 1].add(match.awayTeamId);
  });

  const pending = [
    ...pendingMatches.map((match) => ({
      match,
      fixture: {
        homeTeamId: match.homeTeamId,
        awayTeamId: match.awayTeamId,
      },
      isNew: false,
    })),
    ...missing.map((fixture) => ({
      match: null,
      fixture,
      isNew: true,
    })),
  ];

  pending.sort((a, b) => {
    const getPreferredRound = (fixture: { homeTeamId: string; awayTeamId: string }, match: Match | null) =>
      (legs === 1
        ? preferredRoundByPair.get(pairKey(fixture.homeTeamId, fixture.awayTeamId))
        : preferredRoundByDirection.get(fixtureKey(fixture.homeTeamId, fixture.awayTeamId)))
      ?? match?.round ?? Number.MAX_SAFE_INTEGER;
    const roundA = getPreferredRound(a.fixture, a.match);
    const roundB = getPreferredRound(b.fixture, b.match);
    return roundA - roundB || pairKey(a.fixture.homeTeamId, a.fixture.awayTeamId)
      .localeCompare(pairKey(b.fixture.homeTeamId, b.fixture.awayTeamId));
  });

  const assignments: Array<{ match: Match | null; round: number; fixture: Fixture }> = [];
  for (const item of pending) {
    const preferredRound = (legs === 1
      ? preferredRoundByPair.get(pairKey(item.fixture.homeTeamId, item.fixture.awayTeamId))
      : preferredRoundByDirection.get(fixtureKey(item.fixture.homeTeamId, item.fixture.awayTeamId)))
      ?? item.match?.round ?? 1;

    let roundIndex = -1;
    if (
      preferredRound >= 1 &&
      preferredRound <= rounds.length &&
      !rounds[preferredRound - 1].has(item.fixture.homeTeamId) &&
      !rounds[preferredRound - 1].has(item.fixture.awayTeamId)
    ) {
      roundIndex = preferredRound - 1;
    } else {
      roundIndex = rounds.findIndex(
        (used) => !used.has(item.fixture.homeTeamId) && !used.has(item.fixture.awayTeamId),
      );
    }

    if (roundIndex === -1) {
      roundIndex = rounds.length;
      rounds.push(new Set<string>());
    }

    rounds[roundIndex].add(item.fixture.homeTeamId);
    rounds[roundIndex].add(item.fixture.awayTeamId);
    assignments.push({
      match: item.match,
      round: roundIndex + 1,
      fixture: { ...item.fixture, round: roundIndex + 1 },
    });
  }

  const updatesByRound = new Map<number, string[]>();
  const updatedMatches: Match[] = [];
  const newMatches: Match[] = [];

  assignments.forEach((assignment) => {
    if (assignment.match) {
      if (assignment.match.round !== assignment.round) {
        const ids = updatesByRound.get(assignment.round) ?? [];
        ids.push(assignment.match.id);
        updatesByRound.set(assignment.round, ids);
        updatedMatches.push({ ...assignment.match, round: assignment.round });
      }
      return;
    }

    newMatches.push(
      createRegularMatch(
        leagueId,
        seasonId,
        assignment.round,
        assignment.fixture.homeTeamId,
        assignment.fixture.awayTeamId,
        (assignment.round - 1) * 7,
      ),
    );
  });

  for (const [round, ids] of updatesByRound) {
    const { error } = await supabase
      .from('matches')
      .update({ round })
      .eq('league_id', leagueId)
      .eq('season_id', seasonId)
      .in('id', ids);
    if (error) throw error;
  }

  if (newMatches.length > 0) {
    const rows = newMatches.map((match) => ({
      id: match.id,
      league_id: leagueId,
      season_id: seasonId,
      round: match.round,
      date: match.date,
      venue: '',
      home_team_id: match.homeTeamId,
      away_team_id: match.awayTeamId,
      home_score: null,
      away_score: null,
      status: 'scheduled',
      mvp_player_id: null,
      went_to_overtime: false,
      phase: 'regular',
      playoff_round: null,
      playoff_series_id: null,
      playoff_leg: null,
      playoff_seed_home: null,
      playoff_seed_away: null,
    }));
    const { error } = await supabase.from('matches').insert(rows);
    if (error) throw error;
  }

  await auditService.log(
    leagueId,
    actorId,
    'schedule_extended',
    `Calendario reorganizado: ${updatedMatches.length} partidos pendientes reubicados y ${newMatches.length} enfrentamientos añadidos. Los resultados terminados se conservaron.`,
  );

  return [...updatedMatches, ...newMatches];
}

export const scheduleService = { generateSeasonSchedule };
