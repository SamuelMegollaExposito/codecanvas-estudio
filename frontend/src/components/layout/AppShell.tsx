import {
  Compass,
  Flame,
  LayoutTemplate,
  LogOut,
  Moon,
  Plus,
  Search,
  Sun,
  User,
  Users,
  Code2,
  Bookmark,
} from 'lucide-react';
import { useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { CommandPalette } from '@/components/CommandPalette';
import { Avatar } from '@/components/ui/Avatar';
import { buttonClasses } from '@/components/ui/Button';
import { Kbd } from '@/components/ui/States';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';
import { useHotkey } from '@/hooks/useUtils';
import { cn } from '@/lib/cn';

/** Brand mark: gradient bracket logo + wordmark. */
export function Logo() {
  return (
    <Link to="/" className="flex items-center gap-2.5 font-semibold tracking-tight">
      <img src="/favicon.svg" alt="" className="h-7 w-7" />
      <span className="text-[15px]">
        Code<span className="text-gradient">Canvas</span>
      </span>
    </Link>
  );
}

/**
 * Application frame: fixed sidebar (navigation, create buttons, account), sticky top bar with the
 * command palette trigger, and the routed page in `<Outlet />`.
 */
export function AppShell() {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [paletteOpen, setPaletteOpen] = useState(false);
  const navigate = useNavigate();
  const location = useLocation();
  useHotkey('mod+k', () => setPaletteOpen((o) => !o));

  const feed = new URLSearchParams(location.search).get('feed');
  const nav = [
    { to: '/', label: 'Explore', icon: Compass, active: location.pathname === '/' && !feed },
    { to: '/?feed=trending', label: 'Trending', icon: Flame, active: feed === 'trending' },
    { to: '/?feed=following', label: 'Following', icon: Users, active: feed === 'following' },
  ];

  return (
    <div className="flex min-h-full">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 flex-col border-r border-line bg-surface/60 px-3 py-4 backdrop-blur-xl lg:flex">
        <div className="px-2">
          <Logo />
        </div>

        <button
          onClick={() => setPaletteOpen(true)}
          className="mt-6 flex h-9 items-center gap-2 rounded-lg border border-line bg-canvas/60 px-3 text-sm text-subtle transition-colors hover:border-subtle/40 hover:text-muted"
        >
          <Search className="h-4 w-4" />
          <span className="flex-1 text-left">Search…</span>
          <Kbd>Ctrl</Kbd>
          <Kbd>K</Kbd>
        </button>

        <nav className="mt-6 space-y-0.5">
          <p className="px-3 pb-2 text-[11px] font-medium uppercase tracking-wider text-subtle">
            Discover
          </p>
          {nav.map(({ to, label, icon: Icon, active }) => (
            <Link
              key={label}
              to={to}
              className={cn(
                'flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted transition-colors hover:bg-elevated hover:text-fg',
                active && 'bg-elevated text-fg',
              )}
            >
              <Icon className={cn('h-4 w-4', active && 'text-accent')} />
              {label}
            </Link>
          ))}
          {user && (
            <NavLink
              to={`/u/${user.username}?tab=collections`}
              className="flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted hover:bg-elevated hover:text-fg"
            >
              <Bookmark className="h-4 w-4" /> Collections
            </NavLink>
          )}
        </nav>

        <div className="mt-6 space-y-0.5">
          <p className="px-3 pb-2 text-[11px] font-medium uppercase tracking-wider text-subtle">
            Create
          </p>
          <Link
            to="/new?kind=COMPONENT"
            className="flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted hover:bg-elevated hover:text-fg"
          >
            <LayoutTemplate className="h-4 w-4 text-pink" /> UI Component
          </Link>
          <Link
            to="/new?kind=SNIPPET"
            className="flex h-9 items-center gap-3 rounded-lg px-3 text-sm font-medium text-muted hover:bg-elevated hover:text-fg"
          >
            <Code2 className="h-4 w-4 text-cyan" /> Code Snippet
          </Link>
        </div>

        <div className="mt-auto space-y-2">
          <button
            onClick={toggle}
            className="flex h-9 w-full items-center gap-3 rounded-lg px-3 text-sm text-muted hover:bg-elevated hover:text-fg"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            {theme === 'dark' ? 'Light mode' : 'Dark mode'}
          </button>
          {user ? (
            <div className="flex items-center gap-2.5 rounded-xl border border-line bg-canvas/50 p-2">
              <Link to={`/u/${user.username}`} className="flex min-w-0 flex-1 items-center gap-2.5">
                <Avatar user={user} size="md" />
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium">{user.displayName}</p>
                  <p className="truncate text-xs text-subtle">@{user.username}</p>
                </div>
              </Link>
              <button
                onClick={() => {
                  logout();
                  navigate('/');
                }}
                className="rounded-md p-1.5 text-subtle hover:bg-elevated hover:text-fg"
                aria-label="Sign out"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Link to="/login" className={buttonClasses('primary', 'md', 'w-full justify-center')}>
              <User className="h-4 w-4" /> Sign in
            </Link>
          )}
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-line bg-canvas/75 px-4 backdrop-blur-xl lg:hidden">
          <Logo />
          <button
            onClick={() => setPaletteOpen(true)}
            className="ml-auto rounded-lg p-2 text-muted hover:bg-elevated"
            aria-label="Search"
          >
            <Search className="h-4 w-4" />
          </button>
          <Link to="/new?kind=COMPONENT" className={buttonClasses('primary', 'sm')}>
            <Plus className="h-4 w-4" /> New
          </Link>
        </header>
        <main className="flex-1">
          <Outlet />
        </main>
      </div>

      <CommandPalette open={paletteOpen} onClose={() => setPaletteOpen(false)} />
    </div>
  );
}
