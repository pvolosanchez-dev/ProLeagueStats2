import { Link, useLocation } from 'react-router-dom';
import { ArrowRight, Trophy, Users, CalendarDays, Compass } from 'lucide-react';
import { useAsync } from '@/hooks';
import { leagueService, teamService, matchService } from '@/services';
import { LoadingState, ErrorState } from '@/components';
import { PublicLayout } from '@/layouts';

export function PublicLeaguesPage() {
  const { pathname } = useLocation();
  const dashboardMode = pathname.startsWith('/dashboard');
  const leaguePath = (id: string) => dashboardMode ? `/dashboard/leagues/${id}` : `/explore/${id}`;
  const { data: leagues, loading, error } = useAsync(() => leagueService.getPublicLeagues(), []);
  const { data: teams } = useAsync(() => teamService.getPublicTeams(), []);
  const { data: matches } = useAsync(() => matchService.getPublicMatches(), []);

  return (
    <PublicLayout>
      <main className={`min-h-screen bg-[#0b1018] px-5 pb-16 ${dashboardMode ? "pt-8" : "pt-28"} text-white`}>
        <div className="mx-auto max-w-7xl">
          <div className="mb-9 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-[.2em] text-blue-300"><Compass size={14} />Explorar</p>
              <h1 className="font-display text-3xl font-extrabold sm:text-4xl">Competiciones públicas</h1>
              <p className="mt-3 max-w-2xl text-sm text-slate-400">Consulta ligas, equipos, calendarios y resultados sin crear una cuenta.</p>
            </div>
            <Link to="/login" className="text-sm font-semibold text-blue-300 hover:text-blue-200">¿Ya tienes cuenta? Inicia sesión <ArrowRight className="ml-1 inline" size={15} /></Link>
          </div>
          {loading && <LoadingState />}
          {error && <ErrorState message={error} />}
          {!loading && !error && (leagues?.length ? (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
              {leagues.map((league) => {
                const leagueTeams = teams?.filter((team) => team.leagueId === league.id) ?? [];
                const leagueMatches = matches?.filter((match) => match.leagueId === league.id) ?? [];
                const played = leagueMatches.filter((match) => match.status === 'finished').length;
                const progress = leagueMatches.length ? Math.round(played / leagueMatches.length * 100) : 0;
                return (
                  <Link key={league.id} to={leaguePath(league.id)} className="group overflow-hidden rounded-2xl border border-white/[.08] bg-[#111b29] shadow-[0_16px_42px_rgba(0,0,0,.2)] transition hover:-translate-y-1 hover:border-blue-400/40">
                    <div className="relative h-36 overflow-hidden" style={{ background: `linear-gradient(115deg, ${league.color || '#174a88'} 0%, #111a27 48%, #0b1018 100%)` }}>
                      <div className="absolute inset-0 opacity-30" style={{ backgroundImage: 'repeating-linear-gradient(0deg, transparent 0 23px, rgba(255,255,255,.06) 24px)' }} />
                      <span className="absolute left-5 top-4 rounded-full border border-white/15 bg-black/20 px-3 py-1 text-[9px] font-bold uppercase tracking-widest text-white/80">{league.sport}</span>
                      <div className="absolute bottom-[-1px] left-5 flex h-20 w-20 items-center justify-center overflow-hidden rounded-2xl border border-white/20 bg-[#101722] p-2 shadow-xl">{league.logoUrl ? <img src={league.logoUrl} alt={league.name} className="h-full w-full object-contain" /> : <Trophy size={34} className="text-blue-300" />}</div>
                      <span className="absolute bottom-5 right-5 text-xs font-bold uppercase tracking-[.2em] text-white/60">ProLeagueStats</span>
                    </div>
                    <div className="p-5">
                      <div className="flex items-start justify-between gap-3 pl-24">
                        <div className="min-w-0"><h2 className="truncate text-lg font-extrabold">{league.name}</h2><p className="mt-1 line-clamp-2 text-xs text-slate-400">{league.description || 'Competición pública'}</p></div>
                        <ArrowRight size={18} className="mt-1 shrink-0 text-slate-500 transition group-hover:translate-x-1 group-hover:text-blue-300" />
                      </div>
                      <div className="mt-5 grid grid-cols-3 gap-2 border-y border-white/10 py-3">
                        <div><p className="text-[9px] uppercase tracking-wider text-slate-500">Equipos</p><p className="mt-1 flex items-center gap-1 text-lg font-bold"><Users size={13} className="text-blue-300" />{leagueTeams.length}</p></div>
                        <div><p className="text-[9px] uppercase tracking-wider text-slate-500">Jugados</p><p className="mt-1 text-lg font-bold">{played}/{leagueMatches.length}</p></div>
                        <div><p className="text-[9px] uppercase tracking-wider text-slate-500">Avance</p><p className="mt-1 text-lg font-bold text-blue-300">{progress}%</p></div>
                      </div>
                      <div className="mt-4 flex items-center justify-between text-xs text-slate-400"><span className="flex items-center gap-1"><CalendarDays size={13} />Ver competición</span><span className="font-bold text-blue-300">Explorar <ArrowRight className="ml-1 inline" size={13} /></span></div>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="rounded-2xl border border-white/10 bg-[#131c27] px-6 py-16 text-center"><Trophy size={34} className="mx-auto text-slate-500" /><h2 className="mt-4 text-lg font-bold">Todavía no hay ligas públicas</h2><p className="mt-2 text-sm text-slate-400">Las competiciones que sus propietarios hagan públicas aparecerán aquí.</p></div>
          ))}
          <div className="mt-10 rounded-2xl border border-blue-400/20 bg-blue-500/[.06] p-6 text-center">
            <h2 className="text-lg font-bold">¿Quieres participar en una competición?</h2>
            <p className="mt-2 text-sm text-slate-400">Crea una cuenta gratuita para unirte a ligas, formar parte de equipos o administrar tu propia competición.</p>
            <div className="mt-5 flex flex-wrap justify-center gap-3"><Link to="/register" className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-blue-500">Crear cuenta</Link><Link to="/login" className="rounded-xl border border-white/15 px-5 py-2.5 text-sm font-semibold text-white hover:bg-white/5">Iniciar sesión</Link></div>
          </div>
        </div>
      </main>
    </PublicLayout>
  );
}
