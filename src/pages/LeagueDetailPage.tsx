import { useEffect, useState, FormEvent } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  Trophy,
  CalendarDays,
  Users,
  BarChart3,
  ShieldCheck,
  User,
  Settings,
  WandSparkles,
  Award,
} from 'lucide-react';
import { useAsync, useAuth } from '@/hooks';
import {
  leagueService,
  teamService,
  matchService,
  memberService,
  authService,
  joinRequestService,
  playerService,
  matchPlayerStatsService,
} from '@/services';
import {
  LoadingState,
  ErrorState,
  StandingsTable,
  MatchCard,
  TeamBadge,
  Modal,
  Spinner,
  MatchupSwapModal,
} from '@/components';
import { calculateStandings } from '@/utils/standings';
import { isRegularSeasonComplete } from '@/utils/regularSeason';
import { Match, Team, Role, Position } from '@/types';
import { SchedulePage } from './SchedulePage';

type Tab =
  | 'standings'
  | 'matches'
  | 'playoff'
  | 'teams'
  | 'awards'
  | 'schedule-generator'
  | 'admin';

const ROLE_LABELS: Record<Role, string> = {
  owner: 'Propietario',
  admin: 'Administrador',
  captain: 'Capitán',
  player: 'Jugador',
};

export function LeagueDetailPage() {
  const { leagueId } =
    useParams<{ leagueId: string }>();

  const navigate = useNavigate();
  const { user } = useAuth();

  const [tab, setTab] =
    useState<Tab>('standings');

  const [matchListTab, setMatchListTab] =
    useState<'upcoming' | 'played'>('upcoming');

  const [editingMatch, setEditingMatch] =
    useState<Match | null>(null);

  const [editingFixtureMatch, setEditingFixtureMatch] =
    useState<Match | null>(null);

  const [showCreateTeam, setShowCreateTeam] =
    useState(false);

  const [showCreateMatch, setShowCreateMatch] =
    useState(false);

  const [showDeleteConfirm, setShowDeleteConfirm] =
    useState(false);

  const [leagueActionLoading, setLeagueActionLoading] =
    useState(false);

  const [assigningMember, setAssigningMember] =
    useState<{
      userId: string;
      teamId: string;
    } | null>(null);

  const {
    data: league,
    loading: leagueLoading,
    error: leagueError,
  } = useAsync(
    () =>
      leagueService.getLeagueById(
        leagueId!,
      ),
    [leagueId],
  );

  const {
    data: allTeams,
    loading: teamsLoading,
  } = useAsync(
    () => teamService.getTeams(),
    [],
  );

  const {
    data: allMatches,
    loading: matchesLoading,
  } = useAsync(
    () => matchService.getMatches(),
    [],
  );

  const {
    data: membership,
    loading: membershipLoading,
  } = useAsync(
    () =>
      leagueId && user
        ? memberService.getMemberByUser(
            leagueId,
            user.id,
          )
        : Promise.resolve(null),
    [leagueId, user?.id],
  );

  const {
    data: leagueMembers,
    loading: leagueMembersLoading,
  } = useAsync(
    () =>
      leagueId
        ? memberService.getMembersByLeague(
            leagueId,
          )
        : Promise.resolve([]),
    [leagueId],
  );

  const {
    data: leagueUsers,
    loading: leagueUsersLoading,
  } = useAsync(
    () =>
      leagueMembers &&
      leagueMembers.length > 0
        ? authService.getUsersByIds(
            (leagueMembers ?? []).map(
              (member) =>
                member.userId,
            ),
          )
        : Promise.resolve([]),
    [leagueMembers],
  );

  const {
    data: leagueRequests,
    loading: leagueRequestsLoading,
  } = useAsync(
    () =>
      leagueId
        ? joinRequestService.getLeagueRequestsByLeague(
            leagueId,
          )
        : Promise.resolve([]),
    [leagueId],
  );

  if (
    leagueLoading ||
    teamsLoading ||
    matchesLoading ||
    membershipLoading ||
    leagueMembersLoading ||
    leagueUsersLoading ||
    leagueRequestsLoading
  ) {
    return <LoadingState />;
  }

  if (leagueError) {
    return (
      <ErrorState message={leagueError} />
    );
  }

  if (!league) {
    return (
      <ErrorState message="Liga no encontrada" />
    );
  }

  const teams =
    allTeams?.filter(
      (team) =>
        team.leagueId === league.id,
    ) ?? [];

  const matches =
    allMatches?.filter(
      (match) =>
        match.leagueId === league.id,
    ) ?? [];

  const regularSeasonMatches = matches.filter(
    (match) => match.seasonId === league.seasonId && match.phase === 'regular',
  );
  const playoffMatches = matches.filter(
    (match) => match.seasonId === league.seasonId && match.phase === 'playoff',
  );
  const playoffStandings = calculateStandings(
    teams.map((team) => team.id),
    regularSeasonMatches,
  );
  const regularSeasonComplete = isRegularSeasonComplete(
    teams.map((team) => team.id),
    regularSeasonMatches,
  );
  const playoffIsOfficial = playoffMatches.length > 0;

  const standings =
    calculateStandings(
      teams.map(
        (team) => team.id,
      ),
      matches,
    );

  const currentRole: Role | null =
    membership?.status === 'active'
      ? membership.role
      : null;

  const isOwner =
    currentRole === 'owner';

  const isAdmin =
    currentRole === 'owner' ||
    currentRole === 'admin';

  const canEditMatchResult = (match: Match) =>
    isAdmin ||
    (currentRole === 'captain' &&
      !!membership?.teamId &&
      [match.homeTeamId, match.awayTeamId].includes(membership.teamId));

  const pendingLeagueRequests =
    leagueRequests?.filter(
      (request) =>
        request.status === 'pending',
    ) ?? [];
    const myPendingLeagueRequest =
  leagueRequests?.some(
    (request) =>
      request.userId === user?.id &&
      request.status === 'pending',
  ) ?? false;

  /*
   * ==========================================
   * SOLICITUDES DE LIGA
   * ==========================================
   */

  const handleApproveLeagueRequest =
    async (
      requestId: string,
      userId: string,
    ) => {
      try {
        const existingMember =
          await memberService.getMemberByUser(
            league.id,
            userId,
          );

        if (!existingMember) {
          await memberService.createMember(
            league.id,
            userId,
            'player',
            null,
          );
        }

        await joinRequestService.resolveLeagueRequest(
          requestId,
          'approved',
        );

        window.location.reload();
      } catch (err) {
        window.alert(
          err instanceof Error
            ? err.message
            : 'No se pudo aprobar la solicitud.',
        );
      }
    };

  const handleRejectLeagueRequest =
    async (
      requestId: string,
    ) => {
      try {
        await joinRequestService.resolveLeagueRequest(
          requestId,
          'rejected',
        );

        window.location.reload();
      } catch (err) {
        window.alert(
          err instanceof Error
            ? err.message
            : 'No se pudo rechazar la solicitud.',
        );
      }
    };

  /*
   * ==========================================
   * SUSPENDER / REANUDAR
   * ==========================================
   */

  const handleTogglePause =
    async () => {
      if (!user || !isOwner) return;

      try {
        setLeagueActionLoading(true);

        await leagueService.togglePause(
          league.id,
          user.id,
        );

        window.location.reload();
      } catch (err) {
        window.alert(
          err instanceof Error
            ? err.message
            : 'No se pudo cambiar el estado de la liga.',
        );
      } finally {
        setLeagueActionLoading(false);
      }
    };

  /*
   * ==========================================
   * ELIMINAR LIGA
   * ==========================================
   */

  const handleDeleteLeague =
    async () => {
      if (!user || !isOwner) return;

      try {
        setLeagueActionLoading(true);

        await leagueService.deleteLeague(
          league.id,
          user.id,
        );

        navigate(
          '/dashboard/leagues',
        );
      } catch (err) {
        window.alert(
          err instanceof Error
            ? err.message
            : 'No se pudo eliminar la liga.',
        );

        setLeagueActionLoading(false);
      }
    };

  /*
   * ==========================================
   * ASIGNACIÓN DE EQUIPO
   * ==========================================
   */

  const handleAssignMemberTeam =
    async (
      userId: string,
      teamId: string | null,
    ) => {
      try {
        if (!teamId) {
          const existingMember =
            await memberService.getMemberByUser(
              league.id,
              userId,
            );

          if (existingMember?.teamId) {
            const previousPlayers =
              await playerService.getPlayersByTeam(
                existingMember.teamId,
              );

            const existingPlayer =
              previousPlayers.find(
                (player) =>
                  player.userId ===
                  userId,
              );

            if (existingPlayer) {
              await playerService.removePlayer(
                existingPlayer.id,
              );
            }
          }

          await memberService.updateMemberTeam(
            league.id,
            userId,
            null,
          );

          window.location.reload();
          return;
        }

        setAssigningMember({
          userId,
          teamId,
        });
      } catch (err) {
        window.alert(
          err instanceof Error
            ? err.message
            : 'No se pudo actualizar el equipo.',
        );
      }
    };

  const handleConfirmMemberTeam =
    async (
      position: Position,
      jerseyNumber: number,
    ) => {
      if (!assigningMember) return;

      try {
        const {
          userId,
          teamId,
        } = assigningMember;

        const memberUser =
          (leagueUsers ?? []).find(
            (leagueUser) =>
              leagueUser.id ===
              userId,
          );

        if (!memberUser) {
          throw new Error(
            'No se encontró el usuario.',
          );
        }

        const existingPlayers =
          await playerService.getPlayersByTeam(
            teamId,
          );

        const jerseyTaken =
          existingPlayers.some(
            (player) =>
              player.jerseyNumber ===
                jerseyNumber &&
              player.userId !==
                userId,
          );

        if (jerseyTaken) {
          throw new Error(
            `El número ${jerseyNumber} ya está ocupado en este equipo.`,
          );
        }

        const allPlayers =
          await playerService.getPlayers();

        const existingPlayer =
          allPlayers.find(
            (player) =>
              player.userId ===
              userId,
          );

        if (existingPlayer) {
          await playerService.updatePlayer(
            existingPlayer.id,
            {
              teamId,
              position,
              jerseyNumber,
              name: memberUser.name,
              resetStats: true,
            },
          );
        } else {
          await playerService.addPlayer({
            teamId,
            userId,
            name: memberUser.name,
            position,
            jerseyNumber,
          });
        }

        await memberService.updateMemberTeam(
          league.id,
          userId,
          teamId,
        );

        setAssigningMember(null);
        window.location.reload();
      } catch (err) {
        window.alert(
          err instanceof Error
            ? err.message
            : 'No se pudo asignar el equipo.',
        );
      }
    };

  /*
   * ==========================================
   * ROLES
   * ==========================================
   */

  const canEditMemberRole =
    (memberUserId: string) => {
      if (!isOwner) {
        return false;
      }

      if (
        memberUserId === user?.id
      ) {
        return false;
      }

      return true;
    };

  const handleChangeMemberRole =
    async (
      memberUserId: string,
      newRole: Role,
    ) => {
      if (!isOwner) {
        window.alert(
          'Solo el propietario puede cambiar roles.',
        );
        return;
      }

      if (
        memberUserId === user?.id
      ) {
        window.alert(
          'El propietario no puede cambiar su propio rol.',
        );
        return;
      }

      if (newRole === 'owner') {
        window.alert(
          'No se puede asignar el rol de propietario desde aquí.',
        );
        return;
      }

      try {
        const targetMember =
          await memberService.getMemberByUser(
            league.id,
            memberUserId,
          );

        if (!targetMember) {
          throw new Error(
            'Miembro no encontrado.',
          );
        }

        if (
          newRole === 'captain' &&
          !targetMember.teamId
        ) {
          window.alert(
            'Un capitán debe tener un equipo asignado primero.',
          );
          return;
        }

        await memberService.updateMemberRole(
          league.id,
          memberUserId,
          newRole,
        );

        window.location.reload();
      } catch (err) {
        window.alert(
          err instanceof Error
            ? err.message
            : 'No se pudo cambiar el rol.',
        );
      }
    };

  /*
   * ==========================================
   * UNIRSE A LA LIGA
   * ==========================================
   */

  const handleJoinLeague =
    async () => {
      if (!user) {
        window.alert(
          'Debes iniciar sesión.',
        );
        return;
      }

      try {
        await joinRequestService.createLeagueRequest(
          league.id,
          user.id,
          '',
        );

        window.alert(
          'Solicitud enviada. El propietario o administrador debe aprobarla.',
        );

        window.location.reload();
      } catch (err) {
        window.alert(
          err instanceof Error
            ? err.message
            : 'No se pudo enviar la solicitud.',
        );
      }
    };

  /*
   * ==========================================
   * CREAR PARTIDO
   * ==========================================
   */

  const handleCreateMatch =
    async (input: {
      round: number;
      date: string;
      venue: string;
      homeTeamId: string;
      awayTeamId: string;
    }) => {
      if (!user || !isAdmin) {
        return;
      }

      await matchService.createMatch(
        {
          leagueId: league.id,
          seasonId: league.seasonId,
          round: input.round,
          date: input.date,
          venue: input.venue,
          homeTeamId:
            input.homeTeamId,
          awayTeamId:
            input.awayTeamId,
        },
        user.id,
      );

      setShowCreateMatch(false);
      window.location.reload();
    };

  /*
   * ==========================================
   * TABS
   * ==========================================
   */

  const tabs: {
    id: Tab;
    label: string;
    icon: typeof Trophy;
  }[] = [
    {
      id: 'standings',
      label: 'Tabla',
      icon: BarChart3,
    },
    {
      id: 'matches',
      label: 'Partidos',
      icon: CalendarDays,
    },
    ...(league.format === 'league-playoff'
      ? [{
          id: 'playoff' as Tab,
          label: 'Liguilla',
          icon: Trophy,
        }]
      : []),
    {
      id: 'teams',
      label: 'Equipos',
      icon: Users,
    },
    {
      id: 'awards',
      label: 'Premios',
      icon: Award,
    },
    ...(isOwner
      ? [
          {
            id: 'schedule-generator' as Tab,
            label: 'Generar calendario',
            icon: WandSparkles,
          },
        ]
      : []),
    ...(isAdmin
      ? [
          {
            id: 'admin' as Tab,
            label: 'Administración',
            icon: Settings,
          },
        ]
      : []),
  ];

  return (
    <div className="mx-auto max-w-5xl space-y-6 animate-fade-in">
      <button
        type="button"
        onClick={() =>
          navigate(
            '/dashboard/leagues',
          )
        }
        className="flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-700 transition-colors"
      >
        <ArrowLeft size={16} />
        Volver a ligas
      </button>

      {league.status === 'paused' && (
        <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-4">
          <div className="flex items-start gap-3">
            <div className="mt-0.5 text-amber-600">
              ⚠️
            </div>

            <div>
              <p className="text-sm font-semibold text-amber-800">
                Liga suspendida
              </p>

              <p className="mt-1 text-sm text-amber-700">
                Las acciones de la competición están temporalmente bloqueadas.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Competition hero */}
      <section className="relative isolate overflow-hidden rounded-[26px] border border-blue-400/20 bg-[#111b28] shadow-[0_24px_65px_rgba(0,0,0,.28)]">
        <div className="absolute inset-0 -z-10" style={{ background: `linear-gradient(112deg, ${league.color || '#174a88'}55 0%, #111b28 48%, #0b111a 100%)` }} />
        <div className="pls-grid absolute inset-0 -z-10 opacity-40" />
        <div className="absolute -right-16 -top-36 -z-10 h-[430px] w-[430px] rounded-full border-[48px] border-white/[.025]" />
        <div className="absolute -right-8 bottom-[-150px] -z-10 h-[330px] w-[330px] rounded-full bg-blue-500/15 blur-3xl" />
        <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: league.color || '#2675e8' }} />
        <div className="relative flex flex-col gap-6 p-5 sm:p-7 lg:flex-row lg:items-end lg:justify-between lg:p-8">
          <div className="flex min-w-0 items-center gap-5">
            <div className="flex h-24 w-24 shrink-0 items-center justify-center overflow-hidden rounded-[22px] border border-white/20 bg-[#0b121c]/80 p-2 shadow-[0_18px_35px_rgba(0,0,0,.4)] sm:h-28 sm:w-28">
              {league.logoUrl ? <img src={league.logoUrl} alt={league.name} className="h-full w-full object-contain" /> : <Trophy size={48} className="text-blue-300" />}
            </div>
            <div className="min-w-0">
              <div className="mb-2 flex flex-wrap items-center gap-2">
                <span className="rounded-full border border-blue-300/20 bg-blue-400/10 px-3 py-1 text-[9px] font-bold uppercase tracking-[.2em] text-blue-200">{league.sport}</span>
                <span className={`rounded-full border px-3 py-1 text-[9px] font-bold uppercase tracking-[.16em] ${league.status === 'paused' ? 'border-amber-300/20 bg-amber-400/10 text-amber-200' : 'border-emerald-300/20 bg-emerald-400/10 text-emerald-200'}`}>{league.status === 'paused' ? 'Suspendida' : 'Competición activa'}</span>
              </div>
              <h1 className="break-words font-display text-2xl font-extrabold tracking-tight text-white sm:text-3xl lg:text-4xl">{league.name}</h1>
              <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-300">{league.description || 'Centro oficial de competición, equipos y estadísticas.'}</p>
              <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <span>ProLeagueStats</span><span className="text-white/20">•</span><span>Código {league.inviteCode}</span>
              </div>
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-2 lg:justify-end">
            {!membership && user && league.status !== 'paused' && (myPendingLeagueRequest ? (
              <button type="button" disabled className="rounded-xl border border-white/15 bg-[#111b29]/5 px-4 py-2.5 text-sm font-semibold text-slate-300 opacity-80">Solicitud pendiente</button>
            ) : (
              <button type="button" onClick={handleJoinLeague} className="rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-bold text-white shadow-lg shadow-blue-950/40 transition hover:bg-blue-500">Unirse a la liga</button>
            ))}
            {currentRole && <div className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-bold ${isOwner ? 'border-amber-300/20 bg-amber-400/10 text-amber-200' : isAdmin ? 'border-blue-300/20 bg-blue-400/10 text-blue-200' : 'border-white/10 bg-[#111b29]/5 text-slate-300'}`}>{isOwner ? <ShieldCheck size={15}/> : <User size={15}/>} {ROLE_LABELS[currentRole]}</div>}
          </div>
        </div>
        <div className="grid grid-cols-3 border-t border-white/10 bg-black/10 sm:grid-cols-4">
          <div className="px-5 py-4 sm:px-7"><p className="text-[9px] font-bold uppercase tracking-[.18em] text-slate-400">Equipos</p><p className="mt-1 text-2xl font-extrabold text-white">{teams.length}</p></div>
          <div className="border-l border-white/10 px-5 py-4 sm:px-7"><p className="text-[9px] font-bold uppercase tracking-[.18em] text-slate-400">Partidos</p><p className="mt-1 text-2xl font-extrabold text-white">{matches.length}</p></div>
          <div className="border-l border-white/10 px-5 py-4 sm:px-7"><p className="text-[9px] font-bold uppercase tracking-[.18em] text-slate-400">Jugados</p><p className="mt-1 text-2xl font-extrabold text-blue-300">{matches.filter((match) => match.status === 'finished').length}</p></div>
          <div className="hidden border-l border-white/10 px-7 py-4 sm:block"><p className="text-[9px] font-bold uppercase tracking-[.18em] text-slate-400">Miembros</p><p className="mt-1 text-2xl font-extrabold text-white">{leagueMembers?.length ?? 0}</p></div>
        </div>
      </section>

        {/* Gestión */}
        {isAdmin && (
          <div className="border-t border-white/10 bg-neutral-50 px-6 py-4">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <p className="text-sm font-semibold text-neutral-900">
                  Gestión de la liga
                </p>

                <p className="text-xs text-neutral-500">
                  Tienes permisos de administración en esta competición.
                </p>
              </div>

              <button
                type="button"
                onClick={() =>
                  setTab('admin')
                }
                className="btn-secondary"
              >
                <Settings size={16} />
                Administración
              </button>

              {isOwner && (
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={
                      handleTogglePause
                    }
                    className="btn-secondary"
                    disabled={
                      leagueActionLoading
                    }
                  >
                    {leagueActionLoading
                      ? 'Procesando...'
                      : league.status ===
                          'paused'
                        ? 'Reanudar liga'
                        : 'Suspender liga'}
                  </button>

                  <button
                    type="button"
                    onClick={() =>
                      setShowDeleteConfirm(
                        true,
                      )
                    }
                    className="rounded-lg border border-error-200 bg-error-50 px-4 py-2 text-sm font-medium text-error-700 hover:bg-error-100"
                    disabled={
                      leagueActionLoading
                    }
                  >
                    Eliminar liga
                  </button>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Tabs */}
        <div className="flex gap-1 overflow-x-auto border-t border-white/10 px-4">
          {tabs.map(
            (tabItem) => (
              <button
                key={tabItem.id}
                type="button"
                onClick={() => {
                  if (
                    tabItem.id ===
                    'schedule-generator'
                  ) {
                    navigate(
                      `/dashboard/leagues/${league.id}/schedule-generator`,
                    );
                    return;
                  }

                  if (
                    tabItem.id ===
                    'awards'
                  ) {
                    navigate(
                      `/dashboard/leagues/${league.id}/awards`,
                    );
                    return;
                  }

                  setTab(
                    tabItem.id,
                  );
                }}
                className={`flex shrink-0 items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium transition-colors ${
                  tab ===
                  tabItem.id
                    ? 'border-primary-600 text-primary-700'
                    : 'border-transparent text-neutral-500 hover:text-neutral-700'
                }`}
              >
                <tabItem.icon
                  size={16}
                />
                {
                  tabItem.label
                }
              </button>
            ),
          )}
        </div>

      {/* Tabla */}
      {tab === 'standings' && (
        <div className="rounded-2xl border border-white/[.07] bg-[#111b29] overflow-hidden">
          <StandingsTable
            standings={
              standings
            }
            teams={teams}
          />
        </div>
      )}

      {/* Liguilla */}
      {tab === 'playoff' && league.format === 'league-playoff' && (
        <div className="space-y-6 animate-fade-in">
          <section className="relative isolate overflow-hidden rounded-2xl border border-blue-400/20 bg-[#0b1420] p-5 shadow-[0_18px_50px_rgba(0,0,0,.25)] sm:p-7">
            <div className="absolute -right-20 -top-24 -z-10 h-72 w-72 rounded-full bg-blue-500/15 blur-3xl" />
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[.25em] text-blue-300">ProLeagueStats · Fase final</p>
                <h2 className="mt-2 text-3xl font-black tracking-tight text-white">LIGUILLA</h2>
                <p className="mt-1 text-sm text-slate-400">
                  {playoffIsOfficial ? 'Cuadro oficial · Los ocho clasificados ya están definidos.' : 'Clasificación provisional · Los cruces cambian con la tabla.'}
                </p>
              </div>
              <span className={`rounded-full border px-3 py-1.5 text-xs font-bold ${playoffIsOfficial ? 'border-emerald-400/30 bg-emerald-400/10 text-emerald-300' : 'border-blue-400/30 bg-blue-400/10 text-blue-200'}`}>
                {playoffIsOfficial ? 'Liguilla oficial' : regularSeasonComplete ? 'Fase regular completada' : 'Top 8 provisional'}
              </span>
            </div>
          </section>

          <section className="overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b29]">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/[.07] px-5 py-4">
              <div>
                <h3 className="font-bold text-white">{playoffIsOfficial ? 'Equipos clasificados' : 'Así va la zona de Liguilla'}</h3>
                <p className="mt-1 text-xs text-slate-400">Los primeros ocho de la tabla general obtienen su lugar.</p>
              </div>
              <span className="rounded-full bg-blue-500/10 px-3 py-1 text-xs font-bold text-blue-300">TOP 8</span>
            </div>
            {playoffStandings.length >= 8 ? (
              <div className="overflow-x-auto bg-white">
                <StandingsTable standings={playoffStandings.slice(0, 8)} teams={teams} />
              </div>
            ) : (
              <div className="p-8 text-center text-sm text-slate-400">Se necesitan al menos ocho equipos para mostrar la clasificación de Liguilla.</div>
            )}
          </section>

          {playoffIsOfficial ? (
            <section className="space-y-3">
              <div>
                <h3 className="font-bold text-white">Cuadro de eliminación</h3>
                <p className="mt-1 text-xs text-slate-400">Los cruces oficiales se mantienen fijos durante toda la fase final.</p>
              </div>
              <div className="overflow-x-auto rounded-2xl border border-white/[.07] bg-[#0b1420] p-4 sm:p-6">
                <div className="grid min-w-[960px] grid-cols-3 gap-6">
                  {([
                    { key: 'quarterfinal', label: 'CUARTOS DE FINAL', empty: 'Los cuatro cruces iniciales.' },
                    { key: 'semifinal', label: 'SEMIFINALES', empty: 'Se generan cuando terminen los cuartos.' },
                    { key: 'final', label: 'FINAL', empty: 'Se genera cuando terminen las semifinales.' },
                  ] as const).map((round) => {
                    const grouped = new Map<string, Match[]>();
                    playoffMatches.filter((match) => match.playoffRound === round.key && match.playoffSeriesId).forEach((match) => {
                      const key = match.playoffSeriesId as string;
                      grouped.set(key, [...(grouped.get(key) ?? []), match]);
                    });
                    const seriesGroups = [...grouped.values()].map((series) => series.sort((a, b) => (a.playoffLeg ?? 0) - (b.playoffLeg ?? 0)));
                    return (
                      <div key={round.key} className="flex min-h-[360px] flex-col gap-4">
                        <div className="border-b border-blue-400/25 pb-3">
                          <h4 className="text-xs font-black tracking-[.18em] text-blue-200">{round.label}</h4>
                          <p className="mt-1 text-[10px] text-slate-500">{seriesGroups.length ? `${seriesGroups.length} series` : 'Pendiente'}</p>
                        </div>
                        {seriesGroups.length ? seriesGroups.map((series, index) => {
                          const firstLeg = series.find((match) => match.playoffLeg === 1) ?? series[0];
                          const secondLeg = series.find((match) => match.playoffLeg === 2);
                          const homeTeam = teams.find((team) => team.id === firstLeg.homeTeamId);
                          const awayTeam = teams.find((team) => team.id === firstLeg.awayTeamId);
                          if (!homeTeam || !awayTeam) return null;
                          const complete = series.every((match) => match.status === 'finished' && match.homeScore !== null && match.awayScore !== null);
                          const aggregateHome = (firstLeg.homeScore ?? 0) + (secondLeg?.awayScore ?? 0);
                          const aggregateAway = (firstLeg.awayScore ?? 0) + (secondLeg?.homeScore ?? 0);
                          let winnerId: string | null = null;
                          if (complete && aggregateHome !== aggregateAway) winnerId = aggregateHome > aggregateAway ? homeTeam.id : awayTeam.id;
                          else if (complete && secondLeg?.wentToOvertime && secondLeg.homeScore !== secondLeg.awayScore) winnerId = secondLeg.homeScore! > secondLeg.awayScore! ? secondLeg.homeTeamId : secondLeg.awayTeamId;
                          else if (complete && !secondLeg && firstLeg.wentToOvertime && firstLeg.homeScore !== firstLeg.awayScore) winnerId = firstLeg.homeScore! > firstLeg.awayScore! ? firstLeg.homeTeamId : firstLeg.awayTeamId;
                          const renderLeg = (match: Match, label: string) => {
                            const home = teams.find((team) => team.id === match.homeTeamId);
                            const away = teams.find((team) => team.id === match.awayTeamId);
                            if (!home || !away) return null;
                            return (
                              <div key={match.id} className="rounded-lg border border-white/[.06] bg-[#0d1927] p-2.5">
                                <div className="mb-2 flex items-center justify-between">
                                  <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">{label}</span>
                                  <span className={`text-[9px] font-semibold ${match.status === 'finished' ? 'text-emerald-300' : 'text-slate-500'}`}>{match.status === 'finished' ? 'FINALIZADO' : 'PENDIENTE'}</span>
                                </div>
                                <div className="flex items-center gap-2">
                                  <TeamBadge name={home.name} shortName={home.shortName} color={home.color} logoUrl={home.logoUrl} size="sm" />
                                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-200">{home.name}</span>
                                  <strong className="text-sm tabular-nums text-white">{match.status === 'finished' ? match.homeScore : '–'}</strong>
                                </div>
                                <div className="mt-2 flex items-center gap-2">
                                  <TeamBadge name={away.name} shortName={away.shortName} color={away.color} logoUrl={away.logoUrl} size="sm" />
                                  <span className="min-w-0 flex-1 truncate text-xs font-semibold text-slate-200">{away.name}</span>
                                  <strong className="text-sm tabular-nums text-white">{match.status === 'finished' ? match.awayScore : '–'}</strong>
                                </div>
                                {canEditMatchResult(match) && league.status !== 'paused' && (
                                  <button type="button" onClick={() => setEditingMatch(match)} className="mt-2 w-full rounded-md border border-blue-400/20 bg-blue-500/10 px-2 py-1.5 text-[10px] font-bold text-blue-200 transition hover:bg-blue-500/20">
                                    {match.status === 'finished' ? 'Editar resultado' : 'Registrar resultado'}
                                  </button>
                                )}
                              </div>
                            );
                          };
                          return (
                            <div key={firstLeg.playoffSeriesId ?? index} className="rounded-xl border border-blue-400/15 bg-[#111d2c] p-3 shadow-lg shadow-black/10">
                              <div className="mb-3 flex items-center justify-between gap-2">
                                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-400">Serie {index + 1}</span>
                                {firstLeg.playoffSeedHome && firstLeg.playoffSeedAway && <span className="text-[9px] font-bold text-blue-300">#{firstLeg.playoffSeedHome} vs #{firstLeg.playoffSeedAway}</span>}
                              </div>
                              <div className="mb-3 flex items-center justify-between gap-2">
                                <div className="flex min-w-0 items-center gap-2">
                                  <TeamBadge name={homeTeam.name} shortName={homeTeam.shortName} color={homeTeam.color} logoUrl={homeTeam.logoUrl} size="md" />
                                  <span className="truncate text-xs font-bold text-white">{homeTeam.name}</span>
                                </div>
                                <span className="text-[10px] font-black text-blue-300">VS</span>
                                <div className="flex min-w-0 items-center gap-2">
                                  <span className="truncate text-right text-xs font-bold text-white">{awayTeam.name}</span>
                                  <TeamBadge name={awayTeam.name} shortName={awayTeam.shortName} color={awayTeam.color} logoUrl={awayTeam.logoUrl} size="md" />
                                </div>
                              </div>
                              {renderLeg(firstLeg, secondLeg ? 'IDA' : 'PARTIDO ÚNICO')}
                              {secondLeg && <div className="mt-2">{renderLeg(secondLeg, 'VUELTA')}</div>}
                              <div className="mt-3 flex items-center justify-between border-t border-white/[.07] pt-3">
                                <span className="text-[9px] font-bold uppercase tracking-wider text-slate-500">Global</span>
                                <strong className="text-lg tabular-nums text-white">{complete ? `${aggregateHome} - ${aggregateAway}` : '—'}</strong>
                              </div>
                              {winnerId && <div className="mt-2 rounded-lg bg-emerald-400/10 px-3 py-2 text-center text-[10px] font-bold uppercase tracking-wider text-emerald-300">Clasificado: {teams.find((team) => team.id === winnerId)?.name}</div>}
                            </div>
                          );
                        }) : (
                          <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-white/10 p-5 text-center text-xs leading-5 text-slate-500">{round.empty}</div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>
          ) : (
            <section className="space-y-3">
              <div>
                <h3 className="font-bold text-white">Cruces provisionales</h3>
                <p className="mt-1 text-xs text-slate-400">Se actualizan automáticamente según la posición de cada equipo. Todavía no son partidos oficiales.</p>
              </div>
              {playoffStandings.length >= 8 ? (
                <div className="overflow-x-auto rounded-2xl border border-white/[.07] bg-[#0b1420] p-4 sm:p-6">
                  <div className="grid min-w-[850px] grid-cols-3 gap-6">
                    <div className="space-y-4">
                      <h4 className="border-b border-blue-400/25 pb-3 text-xs font-black tracking-[.18em] text-blue-200">CUARTOS DE FINAL</h4>
                      {([[1, 8], [2, 7], [3, 6], [4, 5]] as const).map(([top, bottom]) => {
                        const first = playoffStandings[top - 1];
                        const second = playoffStandings[bottom - 1];
                        const firstTeam = teams.find((team) => team.id === first.teamId);
                        const secondTeam = teams.find((team) => team.id === second.teamId);
                        if (!firstTeam || !secondTeam) return null;
                        return (
                          <div key={top} className="rounded-xl border border-blue-400/15 bg-[#111d2c] p-3">
                            {[{ seed: top, team: firstTeam }, { seed: bottom, team: secondTeam }].map((entry) => (
                              <div key={entry.seed} className="flex items-center gap-2 py-2">
                                <span className="w-5 text-xs font-black text-blue-300">#{entry.seed}</span>
                                <TeamBadge name={entry.team.name} shortName={entry.team.shortName} color={entry.team.color} logoUrl={entry.team.logoUrl} size="sm" />
                                <span className="truncate text-xs font-semibold text-white">{entry.team.name}</span>
                              </div>
                            ))}
                          </div>
                        );
                      })}
                    </div>
                    <div className="flex flex-col gap-4">
                      <h4 className="border-b border-blue-400/25 pb-3 text-xs font-black tracking-[.18em] text-blue-200">SEMIFINALES</h4>
                      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-slate-500">Los cuatro ganadores avanzarán automáticamente.</div>
                      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-slate-500">Cruces por definir.</div>
                    </div>
                    <div className="flex flex-col gap-4">
                      <h4 className="border-b border-blue-400/25 pb-3 text-xs font-black tracking-[.18em] text-blue-200">FINAL</h4>
                      <div className="flex flex-1 items-center justify-center rounded-xl border border-dashed border-white/10 p-5 text-center text-xs text-slate-500">Los dos ganadores de semifinales disputarán el título.</div>
                    </div>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-dashed border-white/10 bg-[#0b1420] p-8 text-center text-sm text-slate-400">La Liguilla aparecerá aquí cuando haya al menos ocho equipos.</div>
              )}
              {regularSeasonComplete && (
                <p className="rounded-xl border border-emerald-400/20 bg-emerald-400/10 px-4 py-3 text-xs text-emerald-200">Todos los partidos programados de la fase regular están finalizados. El cuadro oficial se habilitará automáticamente.</p>
              )}
            </section>
          )}
        </div>
      )}

      {/* Partidos */}
      {tab === 'matches' && (
        <div className="space-y-4">
          {isAdmin &&
            league.status !==
              'paused' && (
              <div className="rounded-2xl border border-white/[.07] bg-[#111b29] border-primary-100 bg-primary-50 p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <CalendarDays
                      size={20}
                      className="text-primary-600"
                    />

                    <div>
                      <p className="text-sm font-semibold text-neutral-900">
                        Organización de partidos
                      </p>

                      <p className="text-xs text-neutral-600">
                        Crea jornadas y programa los enfrentamientos de la liga.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setShowCreateMatch(
                        true,
                      )
                    }
                    className="btn-primary"
                  >
                    Crear partido
                  </button>
                </div>
              </div>
            )}

          <div className="flex flex-wrap items-center gap-2 rounded-2xl border border-white/[.07] bg-[#111b29] p-2">
            <button
              type="button"
              onClick={() => setMatchListTab('upcoming')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${matchListTab === 'upcoming' ? 'bg-blue-600 text-white shadow-lg shadow-blue-950/30' : 'text-slate-400 hover:bg-white/[.05] hover:text-white'}`}
            >
              <CalendarDays size={16} />
              Por jugar
              <span className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${matchListTab === 'upcoming' ? 'bg-white/15 text-white' : 'bg-white/[.07] text-slate-400'}`}>
                {matches.filter((match) => match.status !== 'finished').length}
              </span>
            </button>
            <button
              type="button"
              onClick={() => setMatchListTab('played')}
              className={`inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition ${matchListTab === 'played' ? 'bg-blue-600 text-white shadow-lg shadow-blue-950/30' : 'text-slate-400 hover:bg-white/[.05] hover:text-white'}`}
            >
              <Trophy size={16} />
              Jugados
              <span className={`rounded-full px-2 py-0.5 text-[11px] tabular-nums ${matchListTab === 'played' ? 'bg-white/15 text-white' : 'bg-white/[.07] text-slate-400'}`}>
                {matches.filter((match) => match.status === 'finished').length}
              </span>
            </button>
          </div>

          {(() => {
            const visibleMatches = matches
              .filter((match) => matchListTab === 'played'
                ? match.status === 'finished'
                : match.status !== 'finished')
              .slice()
              .sort((a, b) => {
                if (a.round !== b.round) return a.round - b.round;
                return new Date(a.date).getTime() - new Date(b.date).getTime();
              });

            return visibleMatches.length > 0 ? (
              <div className="grid gap-4 sm:grid-cols-2">
                {visibleMatches.map((match) => (
                  <MatchCard
                    key={match.id}
                    match={match}
                    teams={teams}
                    onEditScore={(matchToEdit) => {
                      if (!isAdmin || league.status === 'paused') return;
                      setEditingMatch(matchToEdit);
                    }}
                    onEditMatchup={isOwner && league.status !== 'paused'
                      ? (matchToEdit) => {
                          if (matchToEdit.status !== 'finished' && matchToEdit.homeScore === null && matchToEdit.awayScore === null) {
                            setEditingFixtureMatch(matchToEdit);
                          }
                        }
                      : undefined}
                  />
                ))}
              </div>
            ) : (
              <div className="rounded-2xl border border-white/[.07] bg-[#111b29] p-8 text-center">
                {matchListTab === 'played' ? (
                  <Trophy size={32} className="mx-auto text-slate-500" />
                ) : (
                  <CalendarDays size={32} className="mx-auto text-slate-500" />
                )}
                <p className="mt-3 text-sm font-semibold text-slate-300">
                  {matchListTab === 'played' ? 'Todavía no hay partidos jugados.' : 'No hay partidos pendientes.'}
                </p>
                <p className="mt-1 text-xs text-slate-500">
                  {matchListTab === 'played' ? 'Los partidos aparecerán aquí cuando tengan un resultado registrado.' : 'Los próximos enfrentamientos aparecerán aquí.'}
                </p>
                {matches.length === 0 && isAdmin && league.status !== 'paused' && (
                  <button
                    type="button"
                    onClick={() => setShowCreateMatch(true)}
                    className="btn-primary mt-4"
                  >
                    Crear primer partido
                  </button>
                )}
              </div>
            );
          })()}
        </div>
      )}

      {/* Equipos */}
      {tab === 'teams' && (
        <div className="space-y-4">
          {isAdmin &&
            league.status !==
              'paused' && (
              <div className="rounded-2xl border border-white/[.07] bg-[#111b29] border-primary-100 bg-primary-50 p-4">
                <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex items-center gap-3">
                    <Users
                      size={20}
                      className="text-primary-600"
                    />

                    <div>
                      <p className="text-sm font-semibold text-neutral-900">
                        Administración de equipos
                      </p>

                      <p className="text-xs text-neutral-600">
                        Puedes crear y gestionar los equipos de esta liga.
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      setShowCreateTeam(
                        true,
                      )
                    }
                    className="btn-primary"
                  >
                    Crear equipo
                  </button>
                </div>
              </div>
            )}

          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {teams.map(
              (team) => (
                <button
                  key={team.id}
                  type="button"
                  onClick={() =>
                    navigate(
                      `/dashboard/teams/${team.id}`,
                    )
                  }
                  className="rounded-2xl border border-white/[.07] bg-[#111b29] p-5 text-left transition-shadow hover:shadow-md"
                >
                  <div className="flex items-center gap-3">
                    <TeamBadge
                      name={team.name}
                      shortName={
                        team.shortName
                      }
                      color={
                        team.color
                      }
                      logoUrl={
                        team.logoUrl
                      }
                      size="lg"
                    />

                    <div className="min-w-0">
                      <h3 className="truncate font-semibold text-neutral-900">
                        {team.name}
                      </h3>

                      <p className="text-sm text-neutral-500">
                        {team.city}
                      </p>
                    </div>
                  </div>
                </button>
              ),
            )}
          </div>

          {teams.length ===
            0 && (
            <div className="rounded-2xl border border-white/[.07] bg-[#111b29] p-8 text-center">
              <Users
                size={34}
                className="mx-auto text-neutral-300"
              />

              <h3 className="mt-3 font-semibold text-neutral-900">
                Esta liga todavía no tiene equipos
              </h3>

              <p className="mt-1 text-sm text-neutral-500">
                El propietario o administrador puede crear el primer equipo.
              </p>
            </div>
          )}
        </div>
      )}

      {/* Generar calendario */}
      {tab === 'schedule-generator' &&
        isAdmin && (
          <div className="rounded-2xl border border-white/[.07] bg-[#111b29] p-1">
            <SchedulePage />
          </div>
        )}

      {/* Administración */}
      {tab === 'admin' &&
        isAdmin && (
          <div className="rounded-2xl border border-white/[.07] bg-[#111b29] overflow-hidden">
            <div className="border-b border-white/10 px-6 py-5">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 items-center justify-center rounded-lg bg-neutral-100">
                  <Settings
                    size={20}
                  />
                </div>

                <div>
                  <h2 className="text-lg font-semibold text-neutral-900">
                    Administración
                  </h2>

                  <p className="text-sm text-neutral-500">
                    Gestiona los miembros, roles y equipos de la liga.
                  </p>
                </div>
              </div>
            </div>

            <div className="space-y-4 p-6">
              {/* Rol */}
              <div className="rounded-lg border border-white/10 p-4">
                <p className="text-sm font-semibold text-neutral-900">
                  Tu rol
                </p>

                <p className="mt-1 text-sm text-neutral-500">
                  {
                    ROLE_LABELS[
                      currentRole ??
                        'admin'
                    ]
                  }
                </p>
              </div>

              {/* Solicitudes */}
              <div className="rounded-lg border border-white/10 overflow-hidden">
                <div className="border-b border-white/10 px-4 py-4">
                  <p className="text-sm font-semibold text-neutral-900">
                    Solicitudes para unirse
                  </p>

                  <p className="text-xs text-neutral-500">
                    Usuarios que quieren entrar a esta liga.
                  </p>
                </div>

                <div className="divide-y divide-white/[.06]">
                  {pendingLeagueRequests.map(
                    (request) => (
                      <div
                        key={
                          request.id
                        }
                        className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div>
                          <p className="font-medium text-neutral-900">
                            Usuario
                          </p>

                          <p className="text-xs text-neutral-500">
                            ID:{' '}
                            {
                              request.userId
                            }
                          </p>

                          {request.message && (
                            <p className="mt-1 text-sm text-neutral-600">
                              {
                                request.message
                              }
                            </p>
                          )}
                        </div>

                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              handleRejectLeagueRequest(
                                request.id,
                              )
                            }
                            className="btn-secondary"
                          >
                            Rechazar
                          </button>

                          <button
                            type="button"
                            onClick={() =>
                              handleApproveLeagueRequest(
                                request.id,
                                request.userId,
                              )
                            }
                            className="btn-primary"
                          >
                            Aceptar
                          </button>
                        </div>
                      </div>
                    ),
                  )}

                  {pendingLeagueRequests.length ===
                    0 && (
                    <div className="p-5 text-sm text-neutral-500">
                      No hay solicitudes pendientes.
                    </div>
                  )}
                </div>
              </div>

              {/* Miembros */}
              <div className="rounded-lg border border-white/10 overflow-hidden">
                <div className="border-b border-white/10 px-4 py-4">
                  <p className="text-sm font-semibold text-neutral-900">
                    Miembros de la liga
                  </p>

                  <p className="text-xs text-neutral-500">
                    Asigna equipos y roles sin modificar el resto de los datos del miembro.
                  </p>
                </div>

                <div className="divide-y divide-white/[.06]">
                  {(leagueMembers ?? []).map(
                    (member) => {
                      const memberUser =
                        (leagueUsers ?? []).find(
                          (
                            leagueUser,
                          ) =>
                            leagueUser.id ===
                            member.userId,
                        );

                      const canEditRole =
                        canEditMemberRole(
                          member.userId,
                        );

                      return (
                        <div
                          key={
                            member.id
                          }
                          className="flex flex-col gap-4 p-4"
                        >
                          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                            <div>
                              <p className="font-medium text-neutral-900">
                                {memberUser?.name ??
                                  'Usuario desconocido'}
                              </p>

                              <p className="text-xs text-neutral-500">
                                ID:{' '}
                                {
                                  member.userId
                                }
                              </p>
                            </div>

                            <span
                              className={`inline-flex w-fit rounded-lg border px-3 py-2 text-sm font-medium ${
                                member.role ===
                                'owner'
                                  ? 'border-amber-200 bg-amber-50 text-amber-700'
                                  : member.role ===
                                      'admin'
                                    ? 'border-blue-200 bg-blue-50 text-blue-700'
                                    : member.role ===
                                        'captain'
                                      ? 'border-primary-200 bg-primary-50 text-primary-700'
                                      : 'border-white/10 bg-neutral-50 text-neutral-600'
                              }`}
                            >
                              {
                                ROLE_LABELS[
                                  member.role
                                ]
                              }
                            </span>
                          </div>

                          <div className="grid gap-3 sm:grid-cols-2">
                            <div>
                              <label
                                className="label"
                                htmlFor={`role-${member.id}`}
                              >
                                Rol
                              </label>

                              {member.role ===
                              'owner' ? (
                                <select
                                  id={`role-${member.id}`}
                                  value="owner"
                                  disabled
                                  className="input w-full"
                                >
                                  <option value="owner">
                                    Propietario
                                  </option>
                                </select>
                              ) : (
                                <select
                                  id={`role-${member.id}`}
                                  value={
                                    member.role
                                  }
                                  onChange={(
                                    event,
                                  ) =>
                                    handleChangeMemberRole(
                                      member.userId,
                                      event
                                        .target
                                        .value as Role,
                                    )
                                  }
                                  disabled={
                                    !canEditRole ||
                                    league.status ===
                                      'paused'
                                  }
                                  className="input w-full"
                                >
                                  <option value="player">
                                    Jugador
                                  </option>

                                  <option
                                    value="captain"
                                    disabled={
                                      !member.teamId
                                    }
                                  >
                                    Capitán
                                  </option>

                                  <option value="admin">
                                    Administrador
                                  </option>
                                </select>
                              )}

                              {!member.teamId &&
                                member.role ===
                                  'player' && (
                                  <p className="mt-1 text-xs text-neutral-400">
                                    Para convertirlo en capitán primero asígnale un equipo.
                                  </p>
                                )}
                            </div>

                            <div>
                              <label
                                className="label"
                                htmlFor={`team-${member.id}`}
                              >
                                Equipo
                              </label>

                              <select
                                id={`team-${member.id}`}
                                value={
                                  member.teamId ??
                                  ''
                                }
                                onChange={(
                                  event,
                                ) =>
                                  handleAssignMemberTeam(
                                    member.userId,
                                    event
                                      .target
                                      .value ||
                                      null,
                                  )
                                }
                                disabled={
                                  league.status ===
                                  'paused'
                                }
                                className="input w-full"
                              >
                                <option value="">
                                  Sin equipo
                                </option>

                                {teams.map(
                                  (
                                    team,
                                  ) => (
                                    <option
                                      key={
                                        team.id
                                      }
                                      value={
                                        team.id
                                      }
                                    >
                                      {
                                        team.name
                                      }
                                    </option>
                                  ),
                                )}
                              </select>
                            </div>
                          </div>
                        </div>
                      );
                    },
                  )}
                </div>
              </div>
            </div>
          </div>
        )}

      {/* Eliminar liga */}
      {showDeleteConfirm &&
        isOwner && (
          <Modal
            open
            onClose={() =>
              setShowDeleteConfirm(
                false,
              )
            }
            title="Eliminar liga"
            footer={
              <>
                <button
                  type="button"
                  onClick={() =>
                    setShowDeleteConfirm(
                      false,
                    )
                  }
                  className="btn-secondary"
                  disabled={
                    leagueActionLoading
                  }
                >
                  Cancelar
                </button>

                <button
                  type="button"
                  onClick={
                    handleDeleteLeague
                  }
                  className="rounded-lg bg-error-600 px-4 py-2 text-sm font-medium text-white hover:bg-error-700"
                  disabled={
                    leagueActionLoading
                  }
                >
                  {leagueActionLoading
                    ? 'Eliminando...'
                    : 'Sí, eliminar liga'}
                </button>
              </>
            }
          >
            <div className="space-y-3">
              <p className="text-sm text-neutral-700">
                Esta acción eliminará la liga de la lista.
              </p>

              <p className="text-sm font-medium text-error-700">
                Esta acción no se puede deshacer.
              </p>

              <p className="text-sm text-neutral-500">
                Liga:{' '}
                <strong>
                  {league.name}
                </strong>
              </p>
            </div>
          </Modal>
        )}

      {/* Crear partido */}
      {showCreateMatch &&
        isAdmin &&
        league.status !== 'paused' && (
          <CreateMatchModal
            teams={teams}
            onClose={() =>
              setShowCreateMatch(false)
            }
            onSave={
              handleCreateMatch
            }
          />
        )}

      {/* Asignar miembro */}
      {assigningMember && (
        <AssignMemberTeamModal
          open
          onClose={() =>
            setAssigningMember(null)
          }
          onSave={
            handleConfirmMemberTeam
          }
          memberName={
            (leagueUsers ?? []).find(
              (leagueUser) =>
                leagueUser.id ===
                assigningMember.userId,
            )?.name ?? 'Usuario'
          }
          teamName={
            teams.find(
              (team) =>
                team.id ===
                assigningMember.teamId,
            )?.name ?? 'Equipo'
          }
        />
      )}

      {/* Crear equipo */}
      {showCreateTeam &&
        isAdmin &&
        user &&
        league.status !==
          'paused' && (
          <CreateTeamModal
            leagueId={league.id}
            actorId={user.id}
            onClose={() =>
              setShowCreateTeam(
                false,
              )
            }
            onCreated={() => {
              setShowCreateTeam(
                false,
              );

              window.location.reload();
            }}
          />
        )}

      {/* Editar enfrentamientos de jornadas no jugadas */}
      {editingFixtureMatch && isOwner && league.status !== 'paused' && (
        <MatchupSwapModal
          match={editingFixtureMatch}
          matches={matches}
          teams={teams}
          onClose={() => setEditingFixtureMatch(null)}
          onSave={async (otherMatchId, firstSlot, secondSlot) => {
            if (!user) throw new Error('Debes iniciar sesión.');
            await matchService.swapUnplayedMatchTeams({
              firstMatchId: editingFixtureMatch.id,
              secondMatchId: otherMatchId,
              firstSlot,
              secondSlot,
            }, user.id);
            setEditingFixtureMatch(null);
            window.location.reload();
          }}
        />
      )}

      {/* Editar resultado */}
      {editingMatch &&
        canEditMatchResult(editingMatch) &&
        league.status !==
          'paused' && (
          <ScoreEditModal
            match={editingMatch}
            teams={teams}
            actorId={user?.id ?? ''}
            onClose={() =>
              setEditingMatch(null)
            }
            onSaved={() => {
              setEditingMatch(null);
              window.location.reload();
            }}
          />
        )}
    </div>
  );
}

function CreateMatchModal({
  teams,
  onClose,
  onSave,
}: {
  teams: Team[];
  onClose: () => void;
  onSave: (input: {
    round: number;
    date: string;
    venue: string;
    homeTeamId: string;
    awayTeamId: string;
  }) => void | Promise<void>;
}) {
  const [round, setRound] =
    useState('1');

  const [date, setDate] =
    useState('');

  const [time, setTime] =
    useState('');

  const [venue, setVenue] =
    useState('');

  const [homeTeamId, setHomeTeamId] =
    useState('');

  const [awayTeamId, setAwayTeamId] =
    useState('');

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const handleSubmit = async (
    event: FormEvent,
  ) => {
    event.preventDefault();

    const roundNumber =
      Number(round);

    if (
      !Number.isInteger(
        roundNumber,
      ) ||
      roundNumber < 1
    ) {
      setError(
        'La jornada debe ser un número mayor que 0.',
      );
      return;
    }

    if (!date || !time) {
      setError(
        'Completa la fecha y la hora.',
      );
      return;
    }

    if (
      !homeTeamId ||
      !awayTeamId
    ) {
      setError(
        'Selecciona los dos equipos.',
      );
      return;
    }

    if (
      homeTeamId ===
      awayTeamId
    ) {
      setError(
        'El equipo local y visitante deben ser diferentes.',
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await onSave({
        round:
          roundNumber,
        date: `${date}T${time}`,
        venue:
          venue.trim(),
        homeTeamId,
        awayTeamId,
      });
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo crear el partido.',
      );
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Crear partido"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary"
            disabled={submitting}
          >
            Cancelar
          </button>

          <button
            type="submit"
            form="create-match-form"
            className="btn-primary"
            disabled={submitting}
          >
            {submitting ? (
              <Spinner />
            ) : (
              'Crear partido'
            )}
          </button>
        </>
      }
    >
      {error && (
        <div className="mb-4 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
          {error}
        </div>
      )}

      <form
        id="create-match-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <div>
          <label
            className="label"
            htmlFor="match-round"
          >
            Jornada
          </label>

          <input
            id="match-round"
            type="number"
            min={1}
            className="input"
            value={round}
            onChange={(event) =>
              setRound(
                event.target.value,
              )
            }
            disabled={submitting}
          />
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label
              className="label"
              htmlFor="match-date"
            >
              Fecha
            </label>

            <input
              id="match-date"
              type="date"
              className="input"
              value={date}
              onChange={(event) =>
                setDate(
                  event.target.value,
                )
              }
              disabled={submitting}
            />
          </div>

          <div>
            <label
              className="label"
              htmlFor="match-time"
            >
              Hora
            </label>

            <input
              id="match-time"
              type="time"
              className="input"
              value={time}
              onChange={(event) =>
                setTime(
                  event.target.value,
                )
              }
              disabled={submitting}
            />
          </div>
        </div>

        <div>
          <label
            className="label"
            htmlFor="match-venue"
          >
            Sede / Estadio
          </label>

          <input
            id="match-venue"
            type="text"
            className="input"
            placeholder="Ej. Arena RL"
            value={venue}
            onChange={(event) =>
              setVenue(
                event.target.value,
              )
            }
            disabled={submitting}
          />
        </div>

        <div>
          <label
            className="label"
            htmlFor="match-home"
          >
            Equipo local
          </label>

          <select
            id="match-home"
            className="input"
            value={homeTeamId}
            onChange={(event) =>
              setHomeTeamId(
                event.target.value,
              )
            }
            disabled={submitting}
          >
            <option value="">
              Selecciona equipo local
            </option>

            {teams.map(
              (team) => (
                <option
                  key={team.id}
                  value={team.id}
                >
                  {team.name}
                </option>
              ),
            )}
          </select>
        </div>

        <div>
          <label
            className="label"
            htmlFor="match-away"
          >
            Equipo visitante
          </label>

          <select
            id="match-away"
            className="input"
            value={awayTeamId}
            onChange={(event) =>
              setAwayTeamId(
                event.target.value,
              )
            }
            disabled={submitting}
          >
            <option value="">
              Selecciona equipo visitante
            </option>

            {teams.map(
              (team) => (
                <option
                  key={team.id}
                  value={team.id}
                >
                  {team.name}
                </option>
              ),
            )}
          </select>
        </div>

        {homeTeamId &&
          awayTeamId && (
            <div className="rounded-lg border border-white/10 bg-neutral-50 p-4">
              <p className="text-center text-sm font-medium text-neutral-500">
                Vista previa
              </p>

              <div className="mt-2 flex items-center justify-center gap-4 text-lg font-semibold text-neutral-900">
                <span>
                  {
                    teams.find(
                      (team) =>
                        team.id ===
                        homeTeamId,
                    )?.shortName
                  }
                </span>

                <span className="text-neutral-400">
                  vs
                </span>

                <span>
                  {
                    teams.find(
                      (team) =>
                        team.id ===
                        awayTeamId,
                    )?.shortName
                  }
                </span>
              </div>
            </div>
          )}
      </form>
    </Modal>
  );
}

/*
 * ==========================================
 * MODAL RESULTADO
 * ==========================================
 */

function ScoreEditModal({
  match,
  teams,
  actorId,
  onClose,
  onSaved,
}: {
  match: Match;
  teams: Team[];
  actorId: string;
  onClose: () => void;
  onSaved: () => void;
}) {
  const home = teams.find(
    (team) => team.id === match.homeTeamId,
  );

  const away = teams.find(
    (team) => team.id === match.awayTeamId,
  );

  const [homeScore, setHomeScore] = useState(
    match.homeScore?.toString() ?? '0',
  );

  const [awayScore, setAwayScore] = useState(
    match.awayScore?.toString() ?? '0',
  );

  const [wentToOvertime, setWentToOvertime] =
    useState(match.wentToOvertime ?? false);
  const [isForfeit, setIsForfeit] = useState(match.isForfeit ?? false);
  const [forfeitWinnerTeamId, setForfeitWinnerTeamId] = useState<string | null>(
    match.isForfeit && match.homeScore !== null && match.awayScore !== null
      ? (match.homeScore > match.awayScore ? match.homeTeamId : match.awayTeamId)
      : null,
  );

  const [players, setPlayers] = useState<
    Array<{
      playerId: string;
      name: string;
      teamId: string;
      goals: number;
      assists: number;
      isMvp: boolean;
    }>
  >([]);

  const [loadingPlayers, setLoadingPlayers] =
    useState(true);

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;

    const loadPlayers = async () => {
      try {
        setLoadingPlayers(true);
        setError(null);

        const [
          homePlayers,
          awayPlayers,
          existingStats,
        ] = await Promise.all([
          playerService.getPlayersByTeam(
            match.homeTeamId,
          ),
          playerService.getPlayersByTeam(
            match.awayTeamId,
          ),
          matchPlayerStatsService.getStatsByMatch(
            match.id,
          ),
        ]);

        if (cancelled) return;

        const allPlayers = [
          ...homePlayers,
          ...awayPlayers,
        ];

        setPlayers(
          allPlayers.map((player) => {
            const existing =
              existingStats.find(
                (stat) =>
                  stat.playerId === player.id,
              );

            return {
              playerId: player.id,
              name: player.name,
              teamId: player.teamId,
              goals: existing?.goals ?? 0,
              assists: existing?.assists ?? 0,
              isMvp: existing?.isMvp ?? false,
            };
          }),
        );
      } catch (err) {
        if (!cancelled) {
          setError(
            err instanceof Error
              ? err.message
              : 'No se pudieron cargar los jugadores.',
          );
        }
      } finally {
        if (!cancelled) {
          setLoadingPlayers(false);
        }
      }
    };

    void loadPlayers();

    return () => {
      cancelled = true;
    };
  }, [
    match.id,
    match.homeTeamId,
    match.awayTeamId,
  ]);

  const updatePlayerStat = (
    playerId: string,
    field: 'goals' | 'assists',
    value: string,
  ) => {
    const parsed = Number(value);

    if (
      !Number.isInteger(parsed) ||
      parsed < 0
    ) {
      return;
    }

    setPlayers((current) =>
      current.map((player) =>
        player.playerId === playerId
          ? {
              ...player,
              [field]: parsed,
            }
          : player,
      ),
    );
  };

  const handleMvpChange = (
    playerId: string,
  ) => {
    setPlayers((current) =>
      current.map((player) => ({
        ...player,
        isMvp:
          player.playerId === playerId,
      })),
    );
  };

  const handleSubmit = async (
    event: FormEvent,
  ) => {
    event.preventDefault();

    if (isForfeit) {
      if (!forfeitWinnerTeamId) {
        setError('Selecciona qué equipo recibirá la victoria por DF.');
        return;
      }
      setSubmitting(true);
      setError(null);
      try {
        const homeWins = forfeitWinnerTeamId === match.homeTeamId;
        await matchService.updateScore({
          matchId: match.id,
          homeScore: homeWins ? 3 : 0,
          awayScore: homeWins ? 0 : 3,
          mvpPlayerId: null,
          wentToOvertime: false,
          isForfeit: true,
          forfeitWinnerTeamId,
        }, actorId);
        onSaved();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'No se pudo registrar el DF.');
      } finally {
        setSubmitting(false);
      }
      return;
    }

    const parsedHomeScore = Number(
      homeScore,
    );

    const parsedAwayScore = Number(
      awayScore,
    );

    if (
      !Number.isInteger(
        parsedHomeScore,
      ) ||
      parsedHomeScore < 0 ||
      parsedHomeScore > 99
    ) {
      setError(
        'El marcador local debe estar entre 0 y 99.',
      );
      return;
    }

    if (
      !Number.isInteger(
        parsedAwayScore,
      ) ||
      parsedAwayScore < 0 ||
      parsedAwayScore > 99
    ) {
      setError(
        'El marcador visitante debe estar entre 0 y 99.',
      );
      return;
    }

    if (parsedHomeScore === parsedAwayScore && (match.phase === 'playoff' || wentToOvertime)) {
      setError(
        match.phase === 'playoff'
          ? 'En la fase de eliminación debe haber un ganador. Registra el resultado definitivo después del tiempo extra.'
          : 'Un partido que se decidió en tiempo extra debe tener un ganador.',
      );
      return;
    }

    let homeGoals = 0;
    let awayGoals = 0;

    for (const player of players) {
      if (
        player.teamId ===
        match.homeTeamId
      ) {
        homeGoals += player.goals;
      }

      if (
        player.teamId ===
        match.awayTeamId
      ) {
        awayGoals += player.goals;
      }
    }

    if (
      homeGoals !== parsedHomeScore ||
      awayGoals !== parsedAwayScore
    ) {
      setError(
        `Los goles individuales deben coincidir con el marcador. Registrados: ${homeGoals}-${awayGoals}. Marcador: ${parsedHomeScore}-${parsedAwayScore}.`,
      );
      return;
    }

    const mvpPlayers = players.filter(
      (player) => player.isMvp,
    );

    if (mvpPlayers.length > 1) {
      setError(
        'Solo puede haber un MVP por partido.',
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      const mvpPlayerId =
        mvpPlayers[0]?.playerId ?? null;

      await matchService.updateScore(
        {
          matchId: match.id,
          homeScore: parsedHomeScore,
          awayScore: parsedAwayScore,
          mvpPlayerId,
          wentToOvertime,
        },
        actorId,
      );

      await matchPlayerStatsService.saveMatchStats(
        match.id,
        players.map((player) => ({
          playerId: player.playerId,
          goals: player.goals,
          assists: player.assists,
          isMvp: player.isMvp,
        })),
      );

      onSaved();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar el partido.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Registrar resultado y estadísticas"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary"
            disabled={submitting}
          >
            Cancelar
          </button>

          <button
            type="submit"
            form="score-edit-form"
            className="btn-primary"
            disabled={
              submitting ||
              (!isForfeit && loadingPlayers)
            }
          >
            {submitting ? (
              <Spinner />
            ) : (
              'Guardar partido'
            )}
          </button>
        </>
      }
    >
      {error && (
        <div className="mb-4 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
          {error}
        </div>
      )}

      <form
        id="score-edit-form"
        onSubmit={handleSubmit}
        className="space-y-6"
      >
        <div className="rounded-xl border border-amber-300/30 bg-amber-50 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-amber-900">Resultado por default (DF)</p>
              <p className="mt-1 text-xs text-amber-800">El equipo ganador recibe 3 puntos y el marcador administrativo será 3-0. No se registran goles, asistencias, MVP ni participaciones individuales.</p>
            </div>
            <button type="button" onClick={() => { setIsForfeit((value) => !value); setForfeitWinnerTeamId(null); }} disabled={submitting} className={`rounded-lg px-4 py-2 text-sm font-semibold ${isForfeit ? 'bg-amber-700 text-white' : 'border border-amber-400 text-amber-900 hover:bg-amber-100'}`}>
              {isForfeit ? 'Cancelar DF' : 'Registrar DF'}
            </button>
          </div>
          {isForfeit && (
            <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button type="button" onClick={() => setForfeitWinnerTeamId(match.homeTeamId)} disabled={submitting} className={`rounded-lg border px-3 py-3 text-sm font-semibold ${forfeitWinnerTeamId === match.homeTeamId ? 'border-amber-700 bg-amber-100 text-amber-950' : 'border-amber-200 bg-white text-neutral-700'}`}>
                Victoria por DF para {home?.name ?? 'Local'}
              </button>
              <button type="button" onClick={() => setForfeitWinnerTeamId(match.awayTeamId)} disabled={submitting} className={`rounded-lg border px-3 py-3 text-sm font-semibold ${forfeitWinnerTeamId === match.awayTeamId ? 'border-amber-700 bg-amber-100 text-amber-950' : 'border-amber-200 bg-white text-neutral-700'}`}>
                Victoria por DF para {away?.name ?? 'Visitante'}
              </button>
            </div>
          )}
        </div>
        {!isForfeit && (
        <>
        {/* Marcador */}
        <div className="rounded-xl border border-white/10 bg-neutral-50 p-4">
          <div className="mb-4 text-center">
            <p className="text-xs font-medium uppercase tracking-wide text-neutral-400">
              Jornada {match.round}
            </p>

            <p className="mt-1 text-sm text-neutral-500">
              {match.status === 'finished'
                ? 'Editar resultado'
                : 'Registrar resultado'}
            </p>
          </div>

          <div className="flex items-center justify-around gap-4">
            <div className="flex min-w-0 flex-1 flex-col items-center gap-2">
              {home && (
                <TeamBadge
                  name={home.name}
                  shortName={home.shortName}
                  color={home.color}
                  logoUrl={home.logoUrl}
                  size="lg"
                />
              )}

              <span className="max-w-32 truncate text-center text-sm font-semibold text-neutral-800">
                {home?.name}
              </span>

              <input
                type="number"
                min={0}
                max={99}
                value={homeScore}
                onChange={(event) =>
                  setHomeScore(
                    event.target.value,
                  )
                }
                className="input w-20 text-center text-2xl font-bold"
                disabled={submitting}
              />
            </div>

            <span className="text-lg font-bold text-neutral-300">
              -
            </span>

            <div className="flex min-w-0 flex-1 flex-col items-center gap-2">
              {away && (
                <TeamBadge
                  name={away.name}
                  shortName={away.shortName}
                  color={away.color}
                  logoUrl={away.logoUrl}
                  size="lg"
                />
              )}

              <span className="max-w-32 truncate text-center text-sm font-semibold text-neutral-800">
                {away?.name}
              </span>

              <input
                type="number"
                min={0}
                max={99}
                value={awayScore}
                onChange={(event) =>
                  setAwayScore(
                    event.target.value,
                  )
                }
                className="input w-20 text-center text-2xl font-bold"
                disabled={submitting}
              />
            </div>
          </div>
        </div>

        {/* Tiempo extra */}
        <div className="rounded-xl border border-white/10 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-neutral-900">
                Tiempo extra
              </p>

              <p className="text-xs text-neutral-500">
                Marca esta opción si el partido se decidió después del tiempo reglamentario.
              </p>
            </div>

            <label className="flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={wentToOvertime}
                onChange={(event) =>
                  setWentToOvertime(
                    event.target.checked,
                  )
                }
                className="h-4 w-4"
                disabled={submitting}
              />

              <span className="text-sm font-medium text-neutral-800">
                Se decidió en tiempo extra
              </span>
            </label>
          </div>

          {wentToOvertime && (
            <div className="mt-3 rounded-lg bg-primary-50 px-3 py-2 text-xs text-primary-700">
              El ganador recibirá 2 puntos y el perdedor 1 punto.
            </div>
          )}
          {homeScore === awayScore && match.phase !== 'playoff' && !wentToOvertime && (
            <div className="mt-3 rounded-lg bg-blue-50 px-3 py-2 text-xs text-blue-700">
              Empate: cada equipo recibirá 1 punto. Los empates no cuentan como tiempo extra.
            </div>
          )}
        </div>

        {/* Estadísticas */}
        <div>
          <div className="mb-3">
            <h3 className="text-base font-semibold text-neutral-900">
              Estadísticas de jugadores
            </h3>

            <p className="mt-1 text-xs text-neutral-500">
              Registra únicamente goles, asistencias y MVP.
            </p>
          </div>

          {loadingPlayers ? (
            <div className="rounded-lg border border-white/10 p-6 text-center">
              <Spinner />

              <p className="mt-2 text-sm text-neutral-500">
                Cargando jugadores...
              </p>
            </div>
          ) : players.length === 0 ? (
            <div className="rounded-lg border border-white/10 p-6 text-center">
              <p className="text-sm text-neutral-500">
                No hay jugadores registrados en estos equipos.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-lg border border-white/10">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="border-b border-white/10 bg-neutral-50">
                  <tr>
                    <th className="px-3 py-3 text-left font-medium text-neutral-500">
                      Jugador
                    </th>

                    <th className="px-2 py-3 text-center font-medium text-neutral-500">
                      Goles
                    </th>

                    <th className="px-2 py-3 text-center font-medium text-neutral-500">
                      Asistencias
                    </th>

                    <th className="px-3 py-3 text-center font-medium text-neutral-500">
                      MVP
                    </th>
                  </tr>
                </thead>

                <tbody className="divide-y divide-white/[.06]">
                  {players.map((player) => {
                    const team = teams.find(
                      (candidate) =>
                        candidate.id ===
                        player.teamId,
                    );

                    return (
                      <tr
                        key={player.playerId}
                        className="hover:bg-neutral-50"
                      >
                        <td className="px-3 py-3">
                          <div className="flex items-center gap-2">
                            <span
                              className="h-2.5 w-2.5 rounded-full"
                              style={{
                                backgroundColor:
                                  team?.color ??
                                  '#64748b',
                              }}
                            />

                            <div>
                              <span className="font-medium text-neutral-900">
                                {player.name}
                              </span>

                              <p className="text-xs text-neutral-400">
                                {team?.shortName ??
                                  ''}
                              </p>
                            </div>
                          </div>
                        </td>

                        <td className="px-2 py-3">
                          <input
                            type="number"
                            min={0}
                            max={99}
                            value={player.goals}
                            onChange={(event) =>
                              updatePlayerStat(
                                player.playerId,
                                'goals',
                                event.target.value,
                              )
                            }
                            className="input w-20 px-2 text-center"
                            disabled={submitting}
                          />
                        </td>

                        <td className="px-2 py-3">
                          <input
                            type="number"
                            min={0}
                            max={99}
                            value={player.assists}
                            onChange={(event) =>
                              updatePlayerStat(
                                player.playerId,
                                'assists',
                                event.target.value,
                              )
                            }
                            className="input w-20 px-2 text-center"
                            disabled={submitting}
                          />
                        </td>

                        <td className="px-3 py-3 text-center">
                          <input
                            type="radio"
                            name="match-mvp"
                            checked={player.isMvp}
                            onChange={() =>
                              handleMvpChange(
                                player.playerId,
                              )
                            }
                            disabled={submitting}
                            className="h-4 w-4"
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
        </>
        )}
      </form>
    </Modal>
  );
}

function AssignMemberTeamModal({
  open,
  onClose,
  onSave,
  memberName,
  teamName,
}: {
  open: boolean;
  onClose: () => void;
  onSave: (
    position: Position,
    jerseyNumber: number,
  ) => void | Promise<void>;
  memberName: string;
  teamName: string;
}) {
  const [position, setPosition] =
    useState<Position>(
      'Delantero',
    );

  const [jerseyNumber, setJerseyNumber] =
    useState('10');

  const [submitting, setSubmitting] =
    useState(false);

  const [error, setError] =
    useState<string | null>(null);

  const handleSubmit = async (
    event: FormEvent,
  ) => {
    event.preventDefault();

    const number =
      Number(jerseyNumber);

    if (
      !Number.isInteger(number) ||
      number < 1 ||
      number > 99
    ) {
      setError(
        'El número debe estar entre 1 y 99.',
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await onSave(
        position,
        number,
      );
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo guardar la asignación.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Asignar jugador al equipo"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary"
            disabled={submitting}
          >
            Cancelar
          </button>

          <button
            type="submit"
            form="assign-member-team-form"
            className="btn-primary"
            disabled={submitting}
          >
            {submitting ? (
              <Spinner />
            ) : (
              'Asignar'
            )}
          </button>
        </>
      }
    >
      {error && (
        <div className="mb-4 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
          {error}
        </div>
      )}

      <form
        id="assign-member-team-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <div>
          <p className="text-sm text-neutral-500">
            Jugador
          </p>

          <p className="font-semibold text-neutral-900">
            {memberName}
          </p>
        </div>

        <div>
          <p className="text-sm text-neutral-500">
            Equipo
          </p>

          <p className="font-semibold text-neutral-900">
            {teamName}
          </p>
        </div>

        <div>
          <label
            className="label"
            htmlFor="assign-position"
          >
            Posición
          </label>

          <select
            id="assign-position"
            className="input"
            value={position}
            onChange={(event) =>
              setPosition(
                event.target
                  .value as Position,
              )
            }
            disabled={submitting}
          >
            <option value="Portero">
              Portero
            </option>

            <option value="Defensa">
              Defensa
            </option>

            <option value="Mediocampista">
              Mediocampista
            </option>

            <option value="Delantero">
              Delantero
            </option>
          </select>
        </div>

        <div>
          <label
            className="label"
            htmlFor="assign-jersey"
          >
            Número de camiseta
          </label>

          <input
            id="assign-jersey"
            type="number"
            min={1}
            max={99}
            className="input"
            value={jerseyNumber}
            onChange={(event) =>
              setJerseyNumber(
                event.target.value,
              )
            }
            disabled={submitting}
          />
        </div>
      </form>
    </Modal>
  );
}

function CreateTeamModal({
  leagueId,
  actorId,
  onClose,
  onCreated,
}: {
  leagueId: string;
  actorId: string;
  onClose: () => void;
  onCreated: () => void;
}) {
  const [name, setName] = useState('');
  const [shortName, setShortName] = useState('');
  const [city, setCity] = useState('');
  const [color, setColor] = useState('#2563eb');
  const [description, setDescription] = useState('');
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (
    event: FormEvent,
  ) => {
    event.preventDefault();

    if (
      !name.trim() ||
      !shortName.trim() ||
      !city.trim()
    ) {
      setError(
        'Completa nombre, nombre corto y ciudad.',
      );
      return;
    }

    setSubmitting(true);
    setError(null);

    try {
      await teamService.createTeam(
        {
          leagueId,
          name: name.trim(),
          shortName: shortName.trim(),
          city: city.trim(),
          color,
          logoUrl,
          description: description.trim(),
        },
        actorId,
      );

      onCreated();
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'No se pudo crear el equipo.',
      );
      setSubmitting(false);
    }
  };

  const handleLogoChange = (
    event: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const file = event.target.files?.[0];

    if (!file) {
      setLogoUrl(null);
      return;
    }

    if (!file.type.startsWith('image/')) {
      setError(
        'El archivo seleccionado no es una imagen válida.',
      );
      event.target.value = '';
      return;
    }

    if (file.size > 2 * 1024 * 1024) {
      setError(
        'El escudo no puede superar 2 MB.',
      );
      event.target.value = '';
      return;
    }

    setError(null);

    const reader = new FileReader();

    reader.onload = () => {
      setLogoUrl(
        typeof reader.result === 'string'
          ? reader.result
          : null,
      );
    };

    reader.onerror = () => {
      setError(
        'No se pudo leer el archivo seleccionado.',
      );
      setLogoUrl(null);
    };

    reader.readAsDataURL(file);
  };

  return (
    <Modal
      open
      onClose={onClose}
      title="Crear equipo"
      footer={
        <>
          <button
            type="button"
            onClick={onClose}
            className="btn-secondary"
            disabled={submitting}
          >
            Cancelar
          </button>

          <button
            type="submit"
            form="create-team-form"
            className="btn-primary"
            disabled={submitting}
          >
            {submitting ? (
              <Spinner />
            ) : (
              'Crear equipo'
            )}
          </button>
        </>
      }
    >
      {error && (
        <div className="mb-4 rounded-lg border border-error-200 bg-error-50 px-4 py-3 text-sm text-error-700">
          {error}
        </div>
      )}

      <form
        id="create-team-form"
        onSubmit={handleSubmit}
        className="space-y-4"
      >
        <div>
          <label
            className="label"
            htmlFor="team-name"
          >
            Nombre del equipo
          </label>

          <input
            id="team-name"
            className="input"
            value={name}
            onChange={(event) =>
              setName(event.target.value)
            }
            placeholder="Ej. América"
            maxLength={80}
            disabled={submitting}
          />
        </div>

        <div>
          <label
            className="label"
            htmlFor="team-short-name"
          >
            Nombre corto
          </label>

          <input
            id="team-short-name"
            className="input"
            value={shortName}
            onChange={(event) =>
              setShortName(
                event.target.value.slice(0, 4),
              )
            }
            placeholder="AME"
            maxLength={4}
            disabled={submitting}
          />
        </div>

        <div>
          <label
            className="label"
            htmlFor="team-city"
          >
            Ciudad
          </label>

          <input
            id="team-city"
            className="input"
            value={city}
            onChange={(event) =>
              setCity(event.target.value)
            }
            placeholder="Ciudad de México"
            maxLength={80}
            disabled={submitting}
          />
        </div>

        <div>
          <label
            className="label"
            htmlFor="team-color"
          >
            Color
          </label>

          <input
            id="team-color"
            type="color"
            value={color}
            onChange={(event) =>
              setColor(event.target.value)
            }
            className="h-10 w-16 cursor-pointer rounded border border-neutral-300"
            disabled={submitting}
          />
        </div>

        <div>
          <label
            className="label"
            htmlFor="team-logo"
          >
            Escudo del equipo
          </label>

          <input
            id="team-logo"
            type="file"
            accept="image/png,image/jpeg,image/webp,image/gif"
            className="input"
            disabled={submitting}
            onChange={handleLogoChange}
          />

          <p className="mt-1 text-xs text-neutral-400">
            PNG, JPG, WEBP o GIF. Máximo 2 MB.
          </p>

          {logoUrl && (
            <div className="mt-3 flex items-center gap-3">
              <img
                src={logoUrl}
                alt="Vista previa del escudo"
                className="h-16 w-16 rounded-lg border border-white/10 object-cover"
              />

              <button
                type="button"
                onClick={() =>
                  setLogoUrl(null)
                }
                className="text-sm text-red-600 hover:text-red-700"
              >
                Quitar escudo
              </button>
            </div>
          )}
        </div>

        <div>
          <label
            className="label"
            htmlFor="team-description"
          >
            Descripción
          </label>

          <textarea
            id="team-description"
            className="input min-h-24"
            value={description}
            onChange={(event) =>
              setDescription(
                event.target.value,
              )
            }
            placeholder="Descripción del equipo..."
            disabled={submitting}
          />
        </div>
      </form>
    </Modal>
  );
}