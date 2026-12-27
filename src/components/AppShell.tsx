import type { ReactNode } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { CalendarDays, Grid3x3, Home, Trophy } from 'lucide-react';
import { BrandMark } from './BrandMark';
import type { PiUser } from '../utils/piSdk';

const NAV_ITEMS = [
  { to: '/', label: 'Home', icon: Home },
  { to: '/daily', label: 'Daily', icon: CalendarDays },
  { to: '/practice', label: 'Practice', icon: Grid3x3 },
  { to: '/stats', label: 'Streaks', icon: Trophy },
];

export function AppShell({ user, onSignOut, children }: { user: PiUser | null; onSignOut: () => void; children: ReactNode }) {
  const { pathname } = useLocation();
  return (
    <div className="min-h-dvh bg-[#E9E2F2] sm:py-4">
      <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col bg-[#FBF7F0] text-[#1E1B3A] shadow-[0_10px_40px_rgba(30,27,58,0.10)] sm:min-h-[calc(100dvh-2rem)] sm:rounded-[32px] sm:border sm:border-[#E3DACA]">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-[#E3DACA] bg-[#FBF7F0]/95 px-4 py-3 backdrop-blur-md sm:rounded-t-[32px]">
          <Link to="/" className="inline-flex min-h-[44px] items-center gap-2.5 rounded-xl pr-2">
            <BrandMark size={34} />
            <div className="leading-tight">
              <span className="block text-base font-bold tracking-tight">InkGrid</span>
              <span className="block text-xs font-semibold text-[#4B4768]">Daily picture puzzle</span>
            </div>
          </Link>
          {user ? (
            <div className="flex min-w-0 items-center gap-1.5">
              <span className="inline-flex min-h-[36px] max-w-[96px] items-center truncate rounded-full border border-[#D6D1F0] bg-[#EEEBFA] px-3 text-xs font-bold text-[#2B2A6B]">
                @{user.username}
              </span>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-[#D6D1F0] bg-white px-2.5 text-xs font-bold text-[#2B2A6B]"
              >
                Sign out
              </button>
            </div>
          ) : null}
        </header>
        <main className="flex-1 px-4 pb-28 pt-4">{children}</main>
        <nav
          aria-label="Primary navigation"
          className="fixed bottom-0 left-1/2 z-30 w-full max-w-[430px] -translate-x-1/2 border-t border-[#E3DACA] bg-[#FBF7F0]/95 px-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-1.5 backdrop-blur-md sm:sticky sm:left-0 sm:translate-x-0 sm:rounded-b-[32px]"
        >
          <ul className="grid grid-cols-4 gap-1">
            {NAV_ITEMS.map(({ to, label, icon: Icon }) => {
              const active = to === '/' ? pathname === '/' : pathname.startsWith(to) || (to === '/daily' && pathname.startsWith('/challenge'));
              return (
                <li key={to}>
                  <Link
                    to={to}
                    aria-current={active ? 'page' : undefined}
                    className={`flex min-h-[48px] flex-col items-center justify-center gap-0.5 rounded-2xl text-xs font-bold ${
                      active ? 'bg-[#2B2A6B]/10 text-[#2B2A6B]' : 'text-[#4B4768]'
                    }`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                    <span>{label}</span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
      </div>
    </div>
  );
}
