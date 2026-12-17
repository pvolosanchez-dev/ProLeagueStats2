import { ReactNode, useState } from 'react';
import { Link, NavLink, useNavigate } from 'react-router-dom';
import { Trophy, Menu, X, LayoutDashboard, LogOut, User as UserIcon, Plus, Bell, ArrowLeft, Compass, Settings, Search } from 'lucide-react';
import { useAuth } from '@/hooks';
import { Avatar, NotificationBell } from '@/components';

interface DashboardLayoutProps { children: ReactNode; }

const navItems = [
  { to: '/dashboard', label: 'Inicio', icon: LayoutDashboard, end: true },
  { to: '/dashboard/leagues', label: 'Competiciones', icon: Trophy, end: true },
];

export function DashboardLayout({ children }: DashboardLayoutProps) {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const handleLogout = async () => { await logout(); navigate('/'); };
  const handleBack = () => { if (window.history.length > 1) navigate(-1); else navigate('/dashboard'); };

  const mobileLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex min-w-0 flex-1 flex-col items-center justify-center gap-1 rounded-xl px-2 py-2 text-[10px] font-semibold transition-colors ${isActive ? 'text-blue-300' : 'text-neutral-500 hover:text-neutral-200'}`;

  return (
    <div className="min-h-screen bg-neutral-50 text-neutral-900">
      <header className="sticky top-0 z-30 flex h-[64px] items-center justify-between border-b border-neutral-200 bg-white/95 px-4 backdrop-blur-xl lg:hidden">
        <Link to="/dashboard" className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary-600 text-white"><Trophy size={19} /></span>
          <span className="font-display text-base font-extrabold tracking-tight">PROLEAGUE<span className="text-primary-600">STATS</span></span>
        </Link>
        <div className="flex items-center gap-2">
          {user && <NotificationBell />}
          <button aria-label={sidebarOpen ? 'Cerrar menú' : 'Abrir menú'} aria-expanded={sidebarOpen} onClick={() => setSidebarOpen(!sidebarOpen)} className="rounded-xl border border-neutral-200 p-2.5 text-neutral-600 hover:bg-neutral-100">
            {sidebarOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
        </div>
      </header>

      <div className="flex min-h-[calc(100vh-64px)] lg:min-h-screen">
        <aside className={`${sidebarOpen ? 'fixed inset-y-0 left-0 z-40 flex w-[278px]' : 'hidden'} shrink-0 border-r border-neutral-200 bg-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-[258px]`}>
          <div className="flex w-full flex-col">
            <div className="flex h-[82px] items-center gap-3 border-b border-neutral-200 px-6">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-blue-500 to-blue-700 text-white"><Trophy size={21} /></span>
              <div className="min-w-0">
                <Link to="/dashboard" className="block font-display text-[15px] font-extrabold tracking-tight text-neutral-900">PROLEAGUE<span className="text-primary-600">STATS</span></Link>
                <span className="text-[10px] font-semibold uppercase tracking-[.2em] text-neutral-500">Competitive hub</span>
              </div>
            </div>

            <div className="px-4 pt-7">
              <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.18em] text-neutral-500">Menú principal</p>
              <nav className="space-y-1.5">
                {navItems.map((item) => <NavLink key={item.to} to={item.to} end={item.end} onClick={() => setSidebarOpen(false)} className={({ isActive }) => `group flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold transition-colors ${isActive ? 'border border-blue-400/20 bg-blue-500/10 text-blue-300 shadow-[inset_3px_0_0_#2675e8]' : 'text-neutral-600 hover:bg-neutral-100 hover:text-neutral-900'}`}><item.icon size={18} className="shrink-0" />{item.label}</NavLink>)}
                {user && <NavLink to="/dashboard/leagues/create" onClick={() => setSidebarOpen(false)} className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold ${isActive ? 'bg-blue-500/10 text-blue-300' : 'text-neutral-600 hover:bg-neutral-100'}`}><Plus size={18} />Crear liga</NavLink>}
              </nav>
            </div>

            {user && <div className="mt-8 px-4">
              <p className="mb-3 px-3 text-[10px] font-bold uppercase tracking-[.18em] text-neutral-500">Tu espacio</p>
              <nav className="space-y-1.5">
                <Link to="/dashboard/profile" onClick={() => setSidebarOpen(false)} className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold text-neutral-600 hover:bg-neutral-100"><UserIcon size={18} />Mi perfil</Link>
                <Link to="/dashboard/notifications" onClick={() => setSidebarOpen(false)} className="flex items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold text-neutral-600 hover:bg-neutral-100"><Bell size={18} />Notificaciones</Link>
                <button type="button" onClick={() => navigate('/dashboard/profile')} className="flex w-full items-center gap-3 rounded-xl px-3.5 py-3 text-sm font-semibold text-neutral-600 hover:bg-neutral-100"><Settings size={18} />Configuración</button>
              </nav>
            </div>}

            <div className="mt-auto border-t border-neutral-200 p-4">
              {user ? <div className="flex items-center gap-3 rounded-xl border border-neutral-200 bg-neutral-50 p-3">
                <Avatar user={user} size="sm" />
                <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-neutral-900">{user.name}</p><p className="truncate text-xs text-neutral-500">{user.email}</p></div>
                <button aria-label="Cerrar sesión" onClick={handleLogout} className="rounded-lg p-2 text-neutral-500 hover:bg-red-500/10 hover:text-red-400"><LogOut size={17} /></button>
              </div> : <div className="rounded-xl border border-blue-400/20 bg-blue-500/5 p-4">
                <p className="text-sm font-bold text-neutral-900">Modo visitante</p>
                <p className="mt-1 text-xs leading-5 text-neutral-600">Consulta competiciones públicas. Para participar necesitas una cuenta.</p>
                <Link to="/register" className="mt-3 block rounded-lg bg-blue-600 px-3 py-2 text-center text-xs font-bold text-white hover:bg-blue-500">Crear cuenta</Link>
                <Link to="/login" className="mt-2 block text-center text-xs font-semibold text-blue-300">Iniciar sesión</Link>
              </div>}
            </div>
          </div>
        </aside>

        {sidebarOpen && <button aria-label="Cerrar menú" className="fixed inset-0 z-30 bg-black/65 backdrop-blur-sm lg:hidden" onClick={() => setSidebarOpen(false)} />}

        <main className="min-w-0 flex-1">
          <div className="hidden h-[68px] items-center justify-between border-b border-neutral-200 bg-white/70 px-8 backdrop-blur-xl lg:flex">
            <div className="flex items-center gap-3 text-sm text-neutral-500"><span className="font-semibold text-neutral-900">Centro de competición</span><span className="text-neutral-700">/</span><span>{user ? 'Panel principal' : 'Exploración pública'}</span></div>
            <div className="flex items-center gap-4">
              <div className="hidden items-center gap-2 rounded-xl border border-neutral-200 bg-neutral-50 px-3 py-2 text-xs text-neutral-500 xl:flex"><Search size={14} />Explora competiciones</div>
              {user ? <><NotificationBell /><div className="flex items-center gap-2.5 border-l border-neutral-200 pl-4"><Avatar user={user} size="sm" /><span className="max-w-[140px] truncate text-sm font-semibold text-neutral-800">{user.name}</span></div></> : <div className="flex items-center gap-3"><span className="text-xs font-semibold text-neutral-500">Navegación de solo lectura</span><Link to="/login" className="text-sm font-bold text-blue-300">Iniciar sesión</Link></div>}
            </div>
          </div>

          <div className="mx-auto w-full max-w-[1500px] px-4 pb-28 pt-5 sm:px-6 lg:px-8 lg:py-8 lg:pb-8">
            <button type="button" onClick={handleBack} className="mb-5 inline-flex items-center gap-2 rounded-lg px-2 py-1.5 text-xs font-semibold text-neutral-500 transition-colors hover:text-neutral-900"><ArrowLeft size={14} />Volver</button>
            {children}
          </div>
        </main>
      </div>

      <nav aria-label="Navegación principal móvil" className="fixed inset-x-0 bottom-0 z-30 border-t border-neutral-200 bg-[#0d141d]/95 px-2 pb-[max(env(safe-area-inset-bottom),8px)] pt-2 backdrop-blur-xl lg:hidden">
        <div className="mx-auto flex max-w-lg items-stretch gap-1">
          <NavLink to="/dashboard" end className={mobileLinkClass}><LayoutDashboard size={19} /><span>Inicio</span></NavLink>
          <NavLink to={user ? '/dashboard/leagues' : '/explore'} className={mobileLinkClass}><Compass size={19} /><span>Explorar</span></NavLink>
          {user && <NavLink to="/dashboard/leagues/create" className={mobileLinkClass}><span className="flex h-7 w-7 items-center justify-center rounded-lg bg-blue-600 text-white"><Plus size={17} /></span><span>Crear</span></NavLink>}
          {user ? <NavLink to="/dashboard/profile" className={mobileLinkClass}><UserIcon size={19} /><span>Perfil</span></NavLink> : <NavLink to="/login" className={mobileLinkClass}><UserIcon size={19} /><span>Entrar</span></NavLink>}
        </div>
      </nav>
    </div>
  );
}
