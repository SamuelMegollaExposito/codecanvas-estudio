import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  Code2,
  Compass,
  CornerDownLeft,
  Flame,
  LayoutTemplate,
  LogIn,
  Moon,
  Search,
  Sun,
  User,
  Users,
  type LucideIcon,
} from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Dialog } from '@/components/ui/Dialog';
import { Kbd } from '@/components/ui/States';
import { useAuth } from '@/hooks/useAuth';
import { useTheme } from '@/hooks/useTheme';
import { useDebounce } from '@/hooks/useUtils';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { languageUi } from '@/lib/languages';

interface PaletteItem {
  id: string;
  group: 'Snippets' | 'Navigation' | 'Languages' | 'Actions';
  label: string;
  hint?: string;
  icon: LucideIcon;
  color?: string;
  run: () => void;
}

/**
 * Global command palette (Ctrl/Cmd + K).
 *
 * @description Combines three sources into one keyboard-driven list:
 *  - static navigation/actions filtered locally,
 *  - languages (from `/api/meta/languages`) to filter the explore feed,
 *  - live full-text results from `/api/search` (debounced 180 ms).
 * Arrow keys move the active item, Enter runs it, Escape closes.
 */
export function CommandPalette({ open, onClose }: { open: boolean; onClose: () => void }) {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { theme, toggle } = useTheme();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const listRef = useRef<HTMLDivElement>(null);
  const debounced = useDebounce(query.trim(), 180);

  useEffect(() => {
    if (open) {
      setQuery('');
      setActive(0);
    }
  }, [open]);

  const languages = useQuery({
    queryKey: ['languages'],
    queryFn: api.meta.languages,
    enabled: open,
    staleTime: 300_000,
  });
  const results = useQuery({
    queryKey: ['palette-search', debounced],
    queryFn: () => api.search({ q: debounced, limit: 6 }),
    enabled: open && debounced.length > 1,
  });

  const items = useMemo<PaletteItem[]>(() => {
    const go = (to: string) => () => {
      navigate(to);
      onClose();
    };
    const q = query.toLowerCase();
    const statics: PaletteItem[] = [
      { id: 'explore', group: 'Navigation', label: 'Explore gallery', icon: Compass, run: go('/') },
      {
        id: 'trending',
        group: 'Navigation',
        label: 'Trending snippets',
        icon: Flame,
        run: go('/?feed=trending'),
      },
      {
        id: 'following',
        group: 'Navigation',
        label: 'Following feed',
        icon: Users,
        run: go('/?feed=following'),
      },
      {
        id: 'new-component',
        group: 'Actions',
        label: 'New UI component',
        hint: 'HTML · CSS · JS',
        icon: LayoutTemplate,
        run: go('/new?kind=COMPONENT'),
      },
      {
        id: 'new-snippet',
        group: 'Actions',
        label: 'New code snippet',
        icon: Code2,
        run: go('/new?kind=SNIPPET'),
      },
      {
        id: 'theme',
        group: 'Actions',
        label: `Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`,
        icon: theme === 'dark' ? Sun : Moon,
        run: () => {
          toggle();
          onClose();
        },
      },
      user
        ? {
            id: 'profile',
            group: 'Navigation',
            label: 'My profile',
            hint: `@${user.username}`,
            icon: User,
            run: go(`/u/${user.username}`),
          }
        : { id: 'login', group: 'Navigation', label: 'Sign in', icon: LogIn, run: go('/login') },
    ];
    const langItems: PaletteItem[] = (languages.data ?? [])
      .filter((l) => l.count > 0)
      .map((l) => ({
        id: `lang-${l.id}`,
        group: 'Languages',
        label: `${l.label} snippets`,
        hint: `${l.count}`,
        icon: Code2,
        color: languageUi(l.id).color,
        run: go(`/?language=${l.id}`),
      }));
    const found: PaletteItem[] = (results.data?.items ?? []).map((s) => ({
      id: `s-${s.id}`,
      group: 'Snippets',
      label: s.title,
      hint: `@${s.author.username} · ${languageUi(s.language).label}`,
      icon: s.kind === 'COMPONENT' ? LayoutTemplate : Code2,
      color: languageUi(s.language).color,
      run: go(`/s/${s.id}`),
    }));
    const local = [...statics, ...langItems].filter((i) => !q || i.label.toLowerCase().includes(q));
    const searchAll: PaletteItem[] = q
      ? [
          {
            id: 'search-all',
            group: 'Actions',
            label: `Search “${query}” everywhere`,
            icon: Search,
            run: go(`/search?q=${encodeURIComponent(query)}`),
          },
        ]
      : [];
    return [...found, ...local, ...searchAll];
  }, [query, results.data, languages.data, user, theme, toggle, navigate, onClose]);

  useEffect(() => setActive(0), [items.length]);
  useEffect(() => {
    listRef.current
      ?.querySelector(`[data-index="${active}"]`)
      ?.scrollIntoView({ block: 'nearest' });
  }, [active]);

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((a) => Math.min(a + 1, items.length - 1));
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((a) => Math.max(a - 1, 0));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      items[active]?.run();
    }
  };

  let lastGroup = '';
  return (
    <Dialog open={open} onClose={onClose} bare title="Command palette" className="max-w-xl">
      <div className="flex items-center gap-3 border-b border-line px-4">
        <Search className="h-4 w-4 text-subtle" />
        <input
          autoFocus
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={onKeyDown}
          placeholder="Search snippets, languages or jump to…"
          className="h-14 flex-1 bg-transparent text-[15px] outline-none placeholder:text-subtle focus-visible:ring-0 focus-visible:ring-offset-0"
          role="combobox"
          aria-expanded="true"
          aria-controls="palette-list"
        />
        {results.isFetching && (
          <span className="h-3 w-3 animate-spin rounded-full border-2 border-accent border-t-transparent" />
        )}
        <Kbd>Esc</Kbd>
      </div>
      <div
        ref={listRef}
        id="palette-list"
        role="listbox"
        className="max-h-[52vh] overflow-y-auto p-2"
      >
        {items.length === 0 && (
          <p className="py-10 text-center text-sm text-muted">No results for “{query}”.</p>
        )}
        {items.map((item, index) => {
          const header = item.group !== lastGroup ? item.group : null;
          lastGroup = item.group;
          const Icon = item.icon;
          return (
            <div key={item.id}>
              {header && (
                <div className="px-3 pb-1 pt-3 text-[11px] font-medium uppercase tracking-wider text-subtle">
                  {header}
                </div>
              )}
              <button
                data-index={index}
                role="option"
                aria-selected={index === active}
                onMouseMove={() => setActive(index)}
                onClick={item.run}
                className={cn(
                  'flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-sm',
                  index === active ? 'bg-elevated text-fg' : 'text-muted',
                )}
              >
                <span className="grid h-7 w-7 place-items-center rounded-md border border-line bg-surface">
                  <Icon
                    className="h-3.5 w-3.5"
                    style={item.color ? { color: item.color } : undefined}
                  />
                </span>
                <span className="flex-1 truncate font-medium text-fg">{item.label}</span>
                {item.hint && <span className="text-xs text-subtle">{item.hint}</span>}
                {index === active && <CornerDownLeft className="h-3.5 w-3.5 text-subtle" />}
              </button>
            </div>
          );
        })}
      </div>
      <div className="flex items-center gap-4 border-t border-line px-4 py-2.5 text-[11px] text-subtle">
        <span className="flex items-center gap-1">
          <Kbd>↑</Kbd>
          <Kbd>↓</Kbd> navigate
        </span>
        <span className="flex items-center gap-1">
          <Kbd>↵</Kbd> open
        </span>
        <span className="ml-auto flex items-center gap-1">
          Full-text search powered by PostgreSQL <ArrowRight className="h-3 w-3" />
        </span>
      </div>
    </Dialog>
  );
}
