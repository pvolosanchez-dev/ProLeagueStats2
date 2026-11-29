import { supabase } from '@/lib/supabaseClient';
import { playerService } from './playerService';
import { matchService } from './matchService';
import { memberService } from './memberService';

export interface MatchPlayerStat {
  id: string;
  matchId: string;
  playerId: string;
  goals: number;
  assists: number;
  isMvp: boolean;
}

function mapStat(row: any): MatchPlayerStat {
  return {
    id: row.id,
    matchId: row.match_id,
    playerId: row.player_id,
    goals: row.goals ?? 0,
    assists: row.assists ?? 0,
    isMvp: row.is_mvp ?? false,
  };
}

async function getStatsByMatch(matchId: string): Promise<MatchPlayerStat[]> {
  const { data, error } = await supabase
    .from('match_player_stats')
    .select('*')
    .eq('match_id', matchId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapStat);
}

async function getStatsByPlayer(playerId: string): Promise<MatchPlayerStat[]> {
  const { data, error } = await supabase
    .from('match_player_stats')
    .select('*')
    .eq('player_id', playerId)
    .order('created_at', { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapStat);
}

function validateNumber(value: number, field: string): void {
  if (!Number.isInteger(value) || value < 0) {
    throw new Error(`${field} debe ser un número entero mayor o igual a 0.`);
  }
}

export interface SaveMatchPlayerStatInput {
  playerId: string;
  goals: number;
  assists: number;
  isMvp: boolean;
}

async function saveMatchStats(
  matchId: string,
  statsInput: SaveMatchPlayerStatInput[],
): Promise<MatchPlayerStat[]> {
  const match = await matchService.getMatchById(matchId);
  if (!match) throw new Error('Partido no encontrado.');
  if (match.status !== 'finished') {
    throw new Error('Primero debes registrar el resultado del partido.');
  }

  const [homePlayers, awayPlayers] = await Promise.all([
    playerService.getPlayersByTeam(match.homeTeamId),
    playerService.getPlayersByTeam(match.awayTeamId),
  ]);
  const validPlayers = [...homePlayers, ...awayPlayers];
  const playersById = new Map(validPlayers.map((player) => [player.id, player]));
  const uniquePlayerIds = new Set<string>();
  let mvpCount = 0;
  let homeGoals = 0;
  let awayGoals = 0;

  for (const input of statsInput) {
    if (uniquePlayerIds.has(input.playerId)) {
      throw new Error('Un jugador no puede aparecer dos veces en el mismo partido.');
    }
    uniquePlayerIds.add(input.playerId);

    const player = playersById.get(input.playerId);
    if (!player) {
      throw new Error('Uno de los jugadores no pertenece a los equipos de este partido.');
    }

    validateNumber(input.goals, 'Los goles');
    validateNumber(input.assists, 'Las asistencias');

    if (player.teamId === match.homeTeamId) homeGoals += input.goals;
    if (player.teamId === match.awayTeamId) awayGoals += input.goals;
    if (input.isMvp) mvpCount += 1;
  }

  if (mvpCount > 1) throw new Error('Solo puede haber un MVP por partido.');
  if (homeGoals !== (match.homeScore ?? 0) || awayGoals !== (match.awayScore ?? 0)) {
    throw new Error(
      `Los goles registrados por jugador (${homeGoals}-${awayGoals}) deben coincidir con el resultado (${match.homeScore}-${match.awayScore}).`,
    );
  }

  // The database function replaces match rows and player aggregates in one
  // transaction, and stores zero-stat appearances as rows too.
  const { data, error } = await supabase.rpc('replace_match_player_stats', {
    p_match_id: matchId,
    p_stats: statsInput.map((input) => ({
      player_id: input.playerId,
      goals: input.goals,
      assists: input.assists,
      is_mvp: input.isMvp,
    })),
  });

  if (error) throw new Error(error.message);
  return (data ?? []).map(mapStat);
}

// Manual statistics correction is owner-only; the database function also
// verifies the authenticated user and the league membership.
async function ownerSaveMatchStats(
  matchId: string,
  statsInput: SaveMatchPlayerStatInput[],
  actorId: string,
): Promise<MatchPlayerStat[]> {
  const match = await matchService.getMatchById(matchId);
  if (!match) throw new Error('Partido no encontrado.');

  const membership = await memberService.getMemberByUser(match.leagueId, actorId);
  if (!membership || membership.status !== 'active' || membership.role !== 'owner') {
    throw new Error('Solo el dueño de la liga puede editar manualmente las estadísticas.');
  }

  return saveMatchStats(matchId, statsInput);
}

async function deleteMatchStats(matchId: string): Promise<void> {
  const existing = await getStatsByMatch(matchId);
  for (const stat of existing) {
    const player = await playerService.getPlayerById(stat.playerId);
    if (!player) continue;
    await playerService.updatePlayer(player.id, {
      stats: {
        ...player.stats,
        gamesPlayed: Math.max(0, player.stats.gamesPlayed - 1),
        goals: Math.max(0, player.stats.goals - stat.goals),
        assists: Math.max(0, player.stats.assists - stat.assists),
        mvpAwards: Math.max(0, player.stats.mvpAwards - (stat.isMvp ? 1 : 0)),
      },
    });
  }

  const { error } = await supabase.from('match_player_stats').delete().eq('match_id', matchId);
  if (error) throw error;
}

export const matchPlayerStatsService = {
  getStatsByMatch,
  getStatsByPlayer,
  saveMatchStats,
  ownerSaveMatchStats,
  deleteMatchStats,
};
