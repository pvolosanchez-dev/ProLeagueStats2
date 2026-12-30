import { Match } from '@/types';

function getMatchupKey(
  teamAId: string,
  teamBId: string,
): string {
  return [teamAId, teamBId]
    .sort()
    .join('::');
}

export function isRegularSeasonComplete(
  teamIds: string[],
  matches: Match[],
): boolean {
  const uniqueTeams = [...new Set(teamIds)];
  if (uniqueTeams.length < 2) return false;

  // La fase regular termina cuando TODOS los partidos programados
  // de esta temporada están finalizados, incluso si hay vueltas o
  // enfrentamientos repetidos entre los mismos equipos.
  const scheduledRegularMatches = matches.filter(
    (match) => match.phase === 'regular',
  );

  if (scheduledRegularMatches.length === 0) return false;

  return scheduledRegularMatches.every(
    (match) =>
      match.status === 'finished' &&
      match.homeScore !== null &&
      match.awayScore !== null,
  );
}

export function getRegularSeasonProgress(
  teamIds: string[],
  matches: Match[],
): {
  completed: boolean;
  completedMatchups: number;
  totalMatchups: number;
  remainingMatchups: number;
} {
  const uniqueTeams = [
    ...new Set(teamIds),
  ];

  const totalMatchups =
    uniqueTeams.length >= 2
      ? (uniqueTeams.length *
          (uniqueTeams.length - 1)) /
        2
      : 0;

  const completedMatchups =
    new Set<string>();

  matches
    .filter(
      (match) =>
        match.status === 'finished' &&
        match.homeScore !== null &&
        match.awayScore !== null &&
        uniqueTeams.includes(
          match.homeTeamId,
        ) &&
        uniqueTeams.includes(
          match.awayTeamId,
        ),
    )
    .forEach((match) => {
      completedMatchups.add(
        getMatchupKey(
          match.homeTeamId,
          match.awayTeamId,
        ),
      );
    });

  const completed =
    totalMatchups > 0 &&
    completedMatchups.size >=
      totalMatchups;

  return {
    completed,
    completedMatchups:
      completedMatchups.size,
    totalMatchups,
    remainingMatchups: Math.max(
      0,
      totalMatchups -
        completedMatchups.size,
    ),
  };
}