import { FormEvent, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Trophy, ArrowRight, Plus, UserPlus, Search } from 'lucide-react';
import { useAsync, useAuth } from '@/hooks';
import {
  leagueService,
  teamService,
  matchService,
  memberService,
} from '@/services';
import { LoadingState, ErrorState } from '@/components';

export function LeaguesPage() {
  const navigate = useNavigate();
  const { user } = useAuth();

  const {
    data: leagues,
    loading,
    error,
  } = useAsync(() => leagueService.getLeagues(), []);

  const { data: teams } = useAsync(() => teamService.getTeams(), []);
  const { data: matches } = useAsync(() => matchService.getMatches(), []);

  const [inviteCode, setInviteCode] = useState('');
  const [joinMessage, setJoinMessage] = useState<string | null>(null);
  const [joinError, setJoinError] = useState<string | null>(null);
  const [searching, setSearching] = useState(false);

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} />;

  const handleFindLeague = async (event: FormEvent) => {
    event.preventDefault();

    setJoinMessage(null);
    setJoinError(null);

    const code = inviteCode.trim().toUpperCase();

    if (!user) {
      setJoinError('Debes iniciar sesión.');
      return;
    }

    if (!code) {
      setJoinError('Escribe un código de invitación.');
      return;
    }

    try {
      setSearching(true);

      const league = await leagueService.getLeagueByInviteCode(code);

      if (!league) {
        setJoinError('No encontramos ninguna liga con ese código.');
        return;
      }

      const membership = await memberService.getMemberByUser(
        league.id,
        user.id,
      );

      if (membership?.status === 'active') {
        navigate(`/dashboard/leagues/${league.id}`);
        return;
      }

      setJoinMessage(
        `Liga encontrada: ${league.name}. El sistema de solicitudes se conectará en el siguiente paso.`,
      );
    } catch (err) {
      setJoinError(
        err instanceof Error
          ? err.message
          : 'No se pudo buscar la liga.',
      );
    } finally {
      setSearching(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-7xl space-y-8 animate-fade-in">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="mb-2 text-[10px] font-bold uppercase tracking-[.2em] text-blue-400">Centro de competiciones</p><h1 className="text-3xl font-extrabold tracking-tight text-neutral-900 sm:text-4xl">Mis ligas</h1>
          <p className="mt-1 text-sm text-neutral-500">
            Administra tus competiciones y únete a nuevas ligas.
          </p>
        </div>

        <Link
          to="/dashboard/leagues/create"
          className="btn-primary inline-flex items-center justify-center gap-2"
        >
          <Plus size={17} />
          Crear liga
        </Link>
      </div>

      <section className="relative overflow-hidden rounded-2xl border border-white/[.07] bg-[#111b29] p-5 shadow-[0_16px_40px_rgba(0,0,0,.16)] sm:p-6">
        <div className="mb-4 flex items-center gap-2">
          <UserPlus size={18} className="text-primary-600" />
          <div>
            <h2 className="font-semibold text-neutral-900">
              Unirse a una liga
            </h2>
            <p className="text-sm text-neutral-500">
              Introduce el código de invitación de la liga.
            </p>
          </div>
        </div>

        <form
          onSubmit={handleFindLeague}
          className="flex flex-col gap-3 sm:flex-row"
        >
          <div className="relative flex-1">
            <Search
              size={17}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-neutral-400"
            />

            <input
              className="input pl-10 uppercase"
              value={inviteCode}
              onChange={(event) =>
                setInviteCode(
                  event.target.value
                    .toUpperCase()
                    .replace(/\s/g, ''),
                )
              }
              placeholder="Ej. ABC123"
              maxLength={12}
            />
          </div>

          <button
            type="submit"
            className="btn-secondary"
            disabled={searching}
          >
            {searching ? 'Buscando...' : 'Buscar liga'}
          </button>
        </form>

        {joinError && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
            {joinError}
          </div>
        )}

        {joinMessage && (
          <div className="mt-3 rounded-lg border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-700">
            {joinMessage}
          </div>
        )}
      </section>

      <div>
        <div className="mb-4">
          <h2 className="text-lg font-semibold text-neutral-900">
            Ligas disponibles
          </h2>
          <p className="text-sm text-neutral-500">
            Selecciona una competición para ver sus detalles.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {leagues?.map((league) => {
            const leagueTeams =
              teams?.filter((t) => t.leagueId === league.id) ?? [];

            const leagueMatches =
              matches?.filter((m) => m.leagueId === league.id) ?? [];

            const played = leagueMatches.filter(
              (m) => m.status === 'finished',
            ).length;

            const total = leagueMatches.length;

            return (
              <Link
                key={league.id}
                to={`/dashboard/leagues/${league.id}`}
                className="group relative isolate overflow-hidden rounded-2xl border border-white/[.08] bg-[#111b29] shadow-[0_18px_45px_rgba(0,0,0,.18)] transition-all duration-300 hover:-translate-y-1 hover:border-blue-400/40 hover:shadow-[0_24px_55px_rgba(0,0,0,.3)]"
              >
                <div className="relative h-36 overflow-hidden" style={{ background: `linear-gradient(115deg, ${league.color || '#174a88'} 0%, #111a27 48%, #0b1018 100%)` }}>
                  <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'linear-gradient(135deg, transparent 35%, rgba(255,255,255,.12) 35.2%, transparent 35.8%), repeating-linear-gradient(0deg, transparent 0 23px, rgba(255,255,255,.06) 24px)' }} />
                  <div className="absolute -right-5 -top-20 h-56 w-56 rounded-full border-[24px] border-white/[.035]" />
                  <div className="absolute -right-2 bottom-[-76px] h-48 w-48 rounded-full bg-blue-400/20 blur-3xl" />
                  <div className="absolute left-5 top-4 flex items-center gap-2">
                    <span className="rounded-full border border-white/15 bg-black/20 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[.18em] text-white/80 backdrop-blur">Competición</span>
                    <span className="rounded-full border border-white/15 bg-black/20 px-2.5 py-1 text-[9px] font-bold uppercase tracking-[.14em] text-white/80 backdrop-blur">{league.sport}</span>
                  </div>
                  <div className="absolute bottom-[-1px] left-5 flex h-[94px] w-[94px] items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-[#101722] p-2 shadow-[0_12px_30px_rgba(0,0,0,.4)]">
                    {league.logoUrl ? <img src={league.logoUrl} alt={league.name} className="h-full w-full object-contain" /> : <Trophy size={38} className="text-blue-300" />}
                  </div>
                  <div className="absolute bottom-5 right-5 text-right">
                    <p className="font-display text-[10px] font-bold uppercase tracking-[.2em] text-white/50">ProLeagueStats</p>
                    <p className="mt-1 text-2xl font-black tracking-tight text-white/90">{String(league.name).slice(0, 3).toUpperCase()}</p>
                  </div>
                </div>
                <div className="px-5 pb-5 pt-4">
                  <div className="flex items-start justify-between gap-3 pl-[108px]">
                    <div className="min-w-0">
                      <h3 className="truncate text-lg font-extrabold text-neutral-900 transition-colors group-hover:text-blue-300">{league.name}</h3>
                      <p className="mt-1 truncate text-xs text-neutral-500">{league.description || 'Competición organizada en ProLeagueStats'}</p>
                    </div>
                    <ArrowRight size={18} className="mt-1 shrink-0 text-neutral-500 transition group-hover:translate-x-1 group-hover:text-blue-300" />
                  </div>
                  <div className="mt-5 grid grid-cols-3 divide-x divide-white/[.08] rounded-xl border border-white/[.08] bg-black/10 py-3">
                    <div className="px-3"><p className="text-[9px] font-bold uppercase tracking-wider text-neutral-500">Equipos</p><p className="mt-1 text-xl font-extrabold text-neutral-900">{leagueTeams.length}</p></div>
                    <div className="px-3"><p className="text-[9px] font-bold uppercase tracking-wider text-neutral-500">Jugados</p><p className="mt-1 text-xl font-extrabold text-neutral-900">{played}<span className="text-xs font-medium text-neutral-500">/{total}</span></p></div>
                    <div className="px-3"><p className="text-[9px] font-bold uppercase tracking-wider text-neutral-500">Avance</p><p className="mt-1 text-xl font-extrabold text-blue-300">{total ? Math.round(played / total * 100) : 0}%</p></div>
                  </div>
                  <div className="mt-4 h-1 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full transition-all" style={{ width: `${total ? Math.round(played / total * 100) : 0}%`, backgroundColor: league.color || '#2675e8' }} /></div>
                  <div className="mt-3 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-neutral-500"><span>Código: {league.inviteCode}</span><span className="text-blue-300">Ver competición</span></div>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      {leagues?.length === 0 && (
        <div className="rounded-2xl border border-dashed border-white/10 bg-[#111b29] p-10 text-center">
          <Trophy
            size={36}
            className="mx-auto text-neutral-300"
          />

          <h3 className="mt-3 font-semibold text-neutral-900">
            Todavía no tienes ligas
          </h3>

          <p className="mt-1 text-sm text-neutral-500">
            Crea tu primera competición o únete mediante un código.
          </p>

          <Link
            to="/dashboard/leagues/create"
            className="btn-primary mt-5 inline-flex"
          >
            Crear mi primera liga
          </Link>
        </div>
      )}
    </div>
  );
}