import { Match } from '@/types';

/** Completion is based on the actual scheduled regular-season fixtures for this season,
 * not unique team pairings. This supports repeated matchups and multiple games per round.
 */
export function isRegularSeasonComplete(
  teamIds: string[],
  matches: Match[],
  seasonId?: string | null,
): boolean {
  const validTeams = new Set(teamIds);
  if (validTeams.size < 2) return false;

  const scheduledFixtures = matches.filter((match) =>
    match.phase === 'regular' &&
    (!seasonId || match.seasonId === seasonId) &&
    validTeams.has(match.homeTeamId) &&
    validTeams.has(match.awayTeamId) &&
    match.homeTeamId !== match.awayTeamId
  );

  return scheduledFixtures.length > 0 && scheduledFixtures.every((match) =>
    match.status === 'finished' &&
    match.homeScore !== null &&
    match.awayScore !== null
  );
}

export function getRegularSeasonProgress(
  teamIds: string[],
  matches: Match[],
  seasonId?: string | null,
): { completed: boolean; completedMatchups: number; totalMatchups: number; remainingMatchups: number } {
  const validTeams = new Set(teamIds);
  const scheduledFixtures = matches.filter((match) =>
    match.phase === 'regular' &&
    (!seasonId || match.seasonId === seasonId) &&
    validTeams.has(match.homeTeamId) &&
    validTeams.has(match.awayTeamId) &&
    match.homeTeamId !== match.awayTeamId
  );
  const completedMatchups = scheduledFixtures.filter((match) =>
    match.status === 'finished' && match.homeScore !== null && match.awayScore !== null
  ).length;
  const totalMatchups = scheduledFixtures.length;
  return {
    completed: totalMatchups > 0 && completedMatchups === totalMatchups,
    completedMatchups,
    totalMatchups,
    remainingMatchups: Math.max(0, totalMatchups - completedMatchups),
  };
}
