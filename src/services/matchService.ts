import { Match } from '@/types';
import { supabase } from '@/lib/supabaseClient';
import { leagueService } from './leagueService';
import { teamService } from './teamService';
import { memberService } from './memberService';
import { seasonService } from './seasonService';
import { isRegularSeasonComplete } from '@/utils/regularSeason';
import { playoffService } from './playoffService';
import { groupStageService } from './groupStageService';
import { auditService } from './auditService';

function mapMatch(row: any): Match { return { id: row.id, leagueId: row.league_id, seasonId: row.season_id ?? null, round: row.round, date: row.date, venue: row.venue ?? '', homeTeamId: row.home_team_id, awayTeamId: row.away_team_id, homeScore: row.home_score, awayScore: row.away_score, status: row.status, mvpPlayerId: row.mvp_player_id ?? null, wentToOvertime: row.went_to_overtime, isForfeit: row.is_forfeit ?? false, phase: row.phase, playoffRound: row.playoff_round, playoffSeriesId: row.playoff_series_id, playoffLeg: row.playoff_leg, playoffSeedHome: row.playoff_seed_home, playoffSeedAway: row.playoff_seed_away }; }
async function getMatches(): Promise<Match[]> { const { data, error } = await supabase.from('matches').select('*').order('round', { ascending: true }).order('date', { ascending: true }); if (error) throw error; return (data ?? []).map(mapMatch); }
async function getPublicMatches(): Promise<Match[]> {
  const { data, error } = await supabase.from('matches')
     .select('id,league_id,season_id,round,date,venue,home_team_id,away_team_id,home_score,away_score,status,went_to_overtime,phase,playoff_round,playoff_series_id,playoff_leg,playoff_seed_home,playoff_seed_away,is_forfeit')
    .order('round', { ascending: true }).order('date', { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapMatch);
}

async function getPublicMatchesByLeague(leagueId: string): Promise<Match[]> {
  const { data, error } = await supabase.from('matches')
    .select('id,league_id,season_id,round,date,venue,home_team_id,away_team_id,home_score,away_score,status,went_to_overtime,phase,playoff_round,playoff_series_id,playoff_leg,playoff_seed_home,playoff_seed_away,is_forfeit')
    .eq('league_id', leagueId).order('round', { ascending: true }).order('date', { ascending: true });
  if (error) throw error;
  return (data ?? []).map(mapMatch);
}

async function getMatchesByLeague(leagueId: string): Promise<Match[]> { const { data, error } = await supabase.from('matches').select('*').eq('league_id', leagueId).order('round', { ascending: true }).order('date', { ascending: true }); if (error) throw error; return (data ?? []).map(mapMatch); }
async function getMatchesByTeam(teamId: string): Promise<Match[]> { const { data, error } = await supabase.from('matches').select('*').or(`home_team_id.eq.${teamId},away_team_id.eq.${teamId}`).order('date', { ascending: true }); if (error) throw error; return (data ?? []).map(mapMatch); }
async function getMatchById(id: string): Promise<Match | null> { const { data, error } = await supabase.from('matches').select('*').eq('id', id).maybeSingle(); if (error) throw error; return data ? mapMatch(data) : null; }

interface CreateMatchInput { leagueId: string; seasonId: string | null; round: number; date: string; venue: string; homeTeamId: string; awayTeamId: string; }
async function createMatch(input: CreateMatchInput, actorId: string): Promise<Match> {
  const league = await leagueService.getLeagueById(input.leagueId); if (!league) throw new Error('Liga no encontrada.');
  if (league.status === 'paused') throw new Error('La liga está suspendida. No se pueden crear partidos.');
  const membership = await memberService.getMemberByUser(input.leagueId, actorId); if (!membership || membership.status !== 'active' || (membership.role !== 'owner' && membership.role !== 'admin')) throw new Error('Solo el propietario o administrador puede crear partidos.');
  if (!Number.isInteger(input.round) || input.round < 1) throw new Error('La jornada debe ser un número válido mayor que 0.'); if (!input.date.trim()) throw new Error('Debes indicar la fecha y hora del partido.'); if (!input.homeTeamId || !input.awayTeamId) throw new Error('Debes seleccionar ambos equipos.'); if (input.homeTeamId === input.awayTeamId) throw new Error('Un equipo no puede jugar contra sí mismo.');
  const [homeTeam, awayTeam] = await Promise.all([teamService.getTeamById(input.homeTeamId), teamService.getTeamById(input.awayTeamId)]); if (!homeTeam || !awayTeam) throw new Error('Uno de los equipos no existe.'); if (homeTeam.leagueId !== input.leagueId || awayTeam.leagueId !== input.leagueId) throw new Error('Los dos equipos deben pertenecer a esta liga.');
  const id = `match-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`; const { data, error } = await supabase.from('matches').insert({ id, league_id: input.leagueId, season_id: input.seasonId ?? league.seasonId ?? null, round: input.round, date: input.date, venue: input.venue.trim(), home_team_id: input.homeTeamId, away_team_id: input.awayTeamId, home_score: null, away_score: null, status: 'scheduled', mvp_player_id: null, went_to_overtime: false, phase: 'regular', playoff_round: null, playoff_series_id: null, playoff_leg: null, playoff_seed_home: null, playoff_seed_away: null }).select().single();
  if (error) throw error; await auditService.log(input.leagueId, actorId, 'match_created', `Partido J${input.round} creado: ${homeTeam.name} vs ${awayTeam.name}.`); return mapMatch(data);
}

async function assertNoPlayedDownstreamRound(match: Match): Promise<void> {
  if (match.phase !== 'playoff' || match.status !== 'finished' || !match.playoffRound) return;

  const matches = await getMatchesByLeague(match.leagueId);
  if (match.playoffRound === 'play-in') {
    const downstreamPlayInExists = matches.some((candidate) =>
      candidate.seasonId === match.seasonId &&
      candidate.phase === 'playoff' &&
      candidate.playoffRound === 'play-in' &&
      candidate.playoffSeriesId?.startsWith('play-in-3-') &&
      candidate.playoffSeriesId !== match.playoffSeriesId,
    );
    const quarterfinalsExist = matches.some((candidate) =>
      candidate.seasonId === match.seasonId &&
      candidate.phase === 'playoff' &&
      candidate.playoffRound === 'quarterfinal',
    );
    if (downstreamPlayInExists || quarterfinalsExist) {
      throw new Error('No se puede corregir esta serie porque la siguiente fase del Play-In o los cuartos ya fueron generados.');
    }
    return;
  }

  const nextRound = match.playoffRound === 'quarterfinal'
    ? 'semifinal'
    : match.playoffRound === 'semifinal'
      ? 'final'
      : null;
  if (!nextRound) return;

  const downstreamHasResults = matches.some((candidate) =>
    candidate.seasonId === match.seasonId &&
    candidate.phase === 'playoff' &&
    candidate.playoffRound === nextRound &&
    (candidate.status === 'finished' || candidate.homeScore !== null || candidate.awayScore !== null),
  );

  if (downstreamHasResults) {
    throw new Error(
      'No se puede corregir esta ronda porque la siguiente ya tiene resultados registrados. La corrección podría invalidar partidos ya disputados.',
    );
  }
}

interface UpdateScoreInput { matchId: string; homeScore: number; awayScore: number; mvpPlayerId?: string | null; wentToOvertime: boolean; isForfeit?: boolean; forfeitWinnerTeamId?: string | null; }
async function updateScore(input: UpdateScoreInput, actorId: string): Promise<Match> {
  const match = await getMatchById(input.matchId); if (!match) throw new Error('Partido no encontrado.'); const league = await leagueService.getLeagueById(match.leagueId); if (!league) throw new Error('Liga no encontrada.');
  if (league.status === 'paused') throw new Error('La liga está suspendida. No se pueden modificar resultados mientras esté pausada.'); const membership = await memberService.getMemberByUser(match.leagueId, actorId); const isLeagueAdmin = membership?.status === 'active' && (membership.role === 'owner' || membership.role === 'admin'); const isMatchCaptain = membership?.status === 'active' && membership.role === 'captain' && !!membership.teamId && [match.homeTeamId, match.awayTeamId].includes(membership.teamId); if (!isLeagueAdmin && !isMatchCaptain) throw new Error('Solo el propietario, administrador o capitán de uno de los equipos puede registrar resultados.');
  if (!Number.isInteger(input.homeScore) || !Number.isInteger(input.awayScore) || input.homeScore < 0 || input.awayScore < 0) throw new Error('Los resultados deben ser números enteros mayores o iguales a 0.'); if (input.homeScore > 99 || input.awayScore > 99) throw new Error('El resultado no puede superar 99.');
  if (input.mvpPlayerId) { const { playerService } = await import('./playerService'); const mvp = await playerService.getPlayerById(input.mvpPlayerId); if (!mvp || (mvp.teamId !== match.homeTeamId && mvp.teamId !== match.awayTeamId)) throw new Error('El MVP debe pertenecer a uno de los equipos del partido.'); }
  const wasFinished = match.status === 'finished';
  if (wasFinished) await assertNoPlayedDownstreamRound(match);
  let data: any;
  let error: any;
  if (input.isForfeit) {
    if (!input.forfeitWinnerTeamId || ![match.homeTeamId, match.awayTeamId].includes(input.forfeitWinnerTeamId)) {
      throw new Error('Selecciona el equipo que recibirá la victoria por DF.');
    }
    ({ data, error } = await supabase.rpc('register_match_forfeit', {
      p_match_id: input.matchId,
      p_winner_team_id: input.forfeitWinnerTeamId,
    }));
  } else {
    ({ data, error } = await supabase.rpc('register_match_result', { p_match_id: input.matchId, p_home_score: input.homeScore, p_away_score: input.awayScore, p_mvp_player_id: input.mvpPlayerId ?? match.mvpPlayerId, p_went_to_overtime: input.wentToOvertime }));
  }
  if (error) throw new Error(error.message); if (!data) throw new Error('No se pudo registrar el resultado.'); const updatedMatch = mapMatch(data);
  if (!wasFinished) {
    await auditService.log(match.leagueId, actorId, input.isForfeit ? 'match_forfeit_registered' : 'match_registered', input.isForfeit ? 'Partido resuelto por default (DF), marcador administrativo 3-0.' : `Resultado registrado: ${input.homeScore}-${input.awayScore}.`);
    if (updatedMatch.phase === 'group' && updatedMatch.seasonId) { const complete = await groupStageService.groupStageComplete(updatedMatch.seasonId); if (complete) { await seasonService.setPhase(updatedMatch.seasonId, 'playoff'); await groupStageService.generateKnockout(match.leagueId, updatedMatch.seasonId, actorId); await auditService.log(match.leagueId, actorId, 'group_stage_finished', 'Todos los grupos terminaron. Se calculó la clasificación y se generó automáticamente la eliminación.'); } }
    if (league.seasonId && updatedMatch.phase === 'regular') { const season = await seasonService.getActiveSeason(league.id); if (season && season.phase === 'regular') { const leagueTeams = await teamService.getTeamsByLeague(league.id); const allLeagueMatches = await getMatchesByLeague(league.id); if (isRegularSeasonComplete(leagueTeams.map((team) => team.id), allLeagueMatches, season.id)) { if (league.format === 'league-playoff') { await seasonService.setPhase(season.id, 'playoff'); await auditService.log(league.id, actorId, 'regular_season_finished', 'La fase regular terminó. El administrador puede generar manualmente el Play-In desde la pestaña Liguilla.'); } else if (league.format === 'league-knockout') { await seasonService.setPhase(season.id, 'knockout'); await auditService.log(league.id, actorId, 'regular_season_finished', 'La fase regular terminó. La liga pasó a fase de eliminación.'); } else if (league.format === 'league') { await seasonService.finish(season.id); await auditService.log(league.id, actorId, 'season_finished', 'La fase regular terminó y la temporada fue finalizada.'); } } } }
  }
  if (updatedMatch.phase === 'playoff' && updatedMatch.seasonId) {
    // Re-evaluate progression after both first-time score entry and score corrections.
    if (league.format === 'group-knockout') {
      await groupStageService.advanceKnockoutIfReady(league.id, updatedMatch.seasonId, actorId);
      if (updatedMatch.playoffRound === 'final' && updatedMatch.homeScore !== null && updatedMatch.awayScore !== null && updatedMatch.homeScore !== updatedMatch.awayScore) {
        const championTeamId = updatedMatch.homeScore > updatedMatch.awayScore ? updatedMatch.homeTeamId : updatedMatch.awayTeamId;
        await seasonService.finish(updatedMatch.seasonId, championTeamId);
        await auditService.log(league.id, actorId, 'champion_declared', `Campeón de la temporada: ${championTeamId}.`);
      }
    } else {
      await playoffService.advancePlayoffRound(league.id, updatedMatch.seasonId, actorId);
    }
  }
  return updatedMatch;
}

export interface OwnerEditMatchInput { matchId: string; round: number; date: string; venue: string; homeScore: number | null; awayScore: number | null; mvpPlayerId: string | null; wentToOvertime: boolean; allowRepeatedMatchup?: boolean; }
async function ownerEditMatch(input: OwnerEditMatchInput, actorId: string): Promise<Match> {
  const match = await getMatchById(input.matchId);
  if (!match) throw new Error('Partido no encontrado.');

  const membership = await memberService.getMemberByUser(match.leagueId, actorId);
  if (!membership || membership.status !== 'active' || membership.role !== 'owner') {
    throw new Error('Solo el dueño de la liga puede editar manualmente las jornadas.');
  }
  if (!Number.isInteger(input.round) || input.round < 1) {
    throw new Error('La jornada debe ser un entero mayor que 0.');
  }
  if (!input.date.trim() || Number.isNaN(Date.parse(input.date))) {
    throw new Error('La fecha del partido no es válida.');
  }
  if (input.homeScore !== null &&
      (!Number.isInteger(input.homeScore) || input.homeScore < 0 || input.homeScore > 99)) {
    throw new Error('Marcador local inválido.');
  }
  if (input.awayScore !== null &&
      (!Number.isInteger(input.awayScore) || input.awayScore < 0 || input.awayScore > 99)) {
    throw new Error('Marcador visitante inválido.');
  }

  if (input.mvpPlayerId) {
    const { playerService } = await import('./playerService');
    const mvp = await playerService.getPlayerById(input.mvpPlayerId);
    if (!mvp || (mvp.teamId !== match.homeTeamId && mvp.teamId !== match.awayTeamId)) {
      throw new Error('El MVP debe pertenecer a uno de los equipos del partido.');
    }
  }

  const { data, error } = await supabase.rpc('owner_edit_match_allow_repeat', {
    p_match_id: input.matchId,
    p_round: input.round,
    p_date: input.date,
    p_venue: input.venue.trim(),
    p_home_score: input.homeScore,
    p_away_score: input.awayScore,
    p_mvp_player_id:
      input.homeScore === null ||
      input.awayScore === null ||
      input.homeScore !== match.homeScore ||
      input.awayScore !== match.awayScore
        ? null
        : input.mvpPlayerId,
    p_went_to_overtime: input.wentToOvertime,
    p_allow_repeated_matchup: true,
  });
  if (error) throw new Error(error.message);
  if (!data) throw new Error('No se pudo actualizar el partido.');

  await auditService.log(
    match.leagueId,
    actorId,
    'match_manually_edited',
    `Partido ${match.id} corregido por el dueño. Jornada ${match.round} → ${input.round}. Si cambió el marcador, revisa las estadísticas del partido.`,
  );
  return mapMatch(data);
}


export interface SwapUnplayedMatchTeamsInput {
  firstMatchId: string;
  secondMatchId: string;
  firstSlot: 'home' | 'away';
  secondSlot: 'home' | 'away';
}

async function swapUnplayedMatchTeams(
  input: SwapUnplayedMatchTeamsInput,
  actorId: string,
): Promise<void> {
  if (input.firstMatchId === input.secondMatchId) {
    throw new Error('Selecciona dos partidos diferentes.');
  }
  const { error } = await supabase.rpc('swap_unplayed_match_teams', {
    p_first_match_id: input.firstMatchId,
    p_second_match_id: input.secondMatchId,
    p_first_slot: input.firstSlot,
    p_second_slot: input.secondSlot,
  });
  if (error) throw new Error(error.message);
  const [firstMatch, secondMatch] = await Promise.all([
    getMatchById(input.firstMatchId),
    getMatchById(input.secondMatchId),
  ]);
  if (firstMatch && secondMatch) {
    await auditService.log(
      firstMatch.leagueId,
      actorId,
      'matchups_swapped',
      `Intercambio de equipos entre J${firstMatch.round} y J${secondMatch.round}.`,
    );
  }
}

async function deleteMatch(id: string, actorId: string): Promise<void> { const match = await getMatchById(id); if (!match) return; const league = await leagueService.getLeagueById(match.leagueId); if (league?.status === 'paused') throw new Error('La liga está suspendida.'); const membership = await memberService.getMemberByUser(match.leagueId, actorId); if (!membership || membership.status !== 'active' || (membership.role !== 'owner' && membership.role !== 'admin')) throw new Error('Solo el propietario o administrador puede eliminar partidos.'); const { error } = await supabase.from('matches').delete().eq('id', id); if (error) throw error; await auditService.log(match.leagueId, actorId, 'match_deleted', `Partido J${match.round} eliminado.`); }
export const matchService = { getMatches, getPublicMatches, getPublicMatchesByLeague, getMatchesByLeague, getMatchesByTeam, getMatchById, createMatch, updateScore, ownerEditMatch, swapUnplayedMatchTeams, deleteMatch };
