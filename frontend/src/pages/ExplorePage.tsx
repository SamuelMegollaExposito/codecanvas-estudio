import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { Compass, Flame, LayoutTemplate, Sparkles, Users, Code2, Layers } from 'lucide-react';
import { useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { SnippetGrid } from '@/components/snippets/SnippetCard';
import { buttonClasses } from '@/components/ui/Button';
import { CardSkeletonGrid, EmptyState, Kbd } from '@/components/ui/States';
import { useAuth } from '@/hooks/useAuth';
import { useInView } from '@/hooks/useUtils';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { languageUi } from '@/lib/languages';
import type { Feed, SnippetKind } from '@/lib/types';

const FEEDS: Array<{ id: Feed; label: string; icon: typeof Compass }> = [
  { id: 'explore', label: 'Latest', icon: Compass },
  { id: 'trending', label: 'Trending', icon: Flame },
  { id: 'following', label: 'Following', icon: Users },
];

const KINDS: Array<{ id: SnippetKind | undefined; label: string; icon: typeof Layers }> = [
  { id: undefined, label: 'All', icon: Layers },
  { id: 'COMPONENT', label: 'Components', icon: LayoutTemplate },
  { id: 'SNIPPET', label: 'Snippets', icon: Code2 },
];

/**
 * Explore gallery. Filters live in the URL (`?feed=&kind=&language=`) so every view is shareable
 * and the back button works. Pages are loaded with `useInfiniteQuery` + cursor pagination; a
 * sentinel element at the bottom triggers the next page when it scrolls into view.
 */
export default function ExplorePage() {
  const { user } = useAuth();
  const [params, setParams] = useSearchParams();
  const feed = (params.get('feed') as Feed) ?? 'explore';
  const kind = (params.get('kind') as SnippetKind) ?? undefined;
  const language = params.get('language') ?? undefined;

  const set = (key: string, value: string | undefined) => {
    const next = new URLSearchParams(params);
    if (value) next.set(key, value);
    else next.delete(key);
    setParams(next, { replace: true });
  };

  const languages = useQuery({
    queryKey: ['languages'],
    queryFn: api.meta.languages,
    staleTime: 300_000,
  });
  const query = useInfiniteQuery({
    queryKey: ['feed', feed, kind, language, user?.id],
    queryFn: ({ pageParam }) =>
      api.snippets.list({ feed, kind, language, cursor: pageParam, limit: 12 }),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (last) => last.nextCursor ?? undefined,
    enabled: feed !== 'following' || Boolean(user),
  });

  const [sentinel, atBottom] = useInView<HTMLDivElement>('600px', false);
  useEffect(() => {
    if (atBottom && query.hasNextPage && !query.isFetchingNextPage) void query.fetchNextPage();
  }, [atBottom, query]);

  const snippets = query.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="mx-auto max-w-7xl px-4 pb-20 sm:px-6 lg:px-10">
      {/* Hero */}
      <section className="bg-grid relative -mx-4 overflow-hidden border-b border-line px-4 pb-10 pt-12 sm:-mx-6 sm:px-6 lg:-mx-10 lg:px-10">
        <div className="pointer-events-none absolute -top-24 left-1/3 h-72 w-72 rounded-full bg-accent/20 blur-[90px]" />
        <div className="pointer-events-none absolute -top-10 right-10 h-56 w-56 rounded-full bg-cyan/15 blur-[90px]" />
        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-line bg-surface/70 px-3 py-1 text-xs text-muted backdrop-blur">
            <Sparkles className="h-3.5 w-3.5 text-accent" /> Live previews · Version history ·
            One-click forks
          </span>
          <h1 className="mt-4 max-w-3xl text-4xl font-semibold tracking-tight sm:text-5xl">
            Share code. <span className="text-gradient">Preview it live.</span>
          </h1>
          <p className="mt-3 max-w-xl text-[15px] text-muted">
            Discover UI components and snippets from developers, run them in an isolated sandbox,
            fork them and make them yours.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <Link to="/new?kind=COMPONENT" className={buttonClasses('primary')}>
              <LayoutTemplate className="h-4 w-4" /> Create component
            </Link>
            <Link to="/new?kind=SNIPPET" className={buttonClasses('secondary')}>
              <Code2 className="h-4 w-4" /> Share a snippet
            </Link>
            <span className="hidden items-center gap-1.5 text-xs text-subtle sm:flex">
              or press <Kbd>Ctrl</Kbd> <Kbd>K</Kbd>
            </span>
          </div>
        </div>
      </section>

      {/* Filters */}
      <div className="sticky top-14 z-10 -mx-4 flex flex-wrap items-center gap-3 border-b border-line bg-canvas/80 px-4 py-3 backdrop-blur-xl sm:-mx-6 sm:px-6 lg:top-0 lg:-mx-10 lg:px-10">
        <div className="flex rounded-lg border border-line bg-surface p-0.5">
          {FEEDS.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => set('feed', id === 'explore' ? undefined : id)}
              className={cn(
                'flex h-7 items-center gap-1.5 rounded-md px-3 text-[13px] font-medium text-muted transition-colors',
                feed === id && 'bg-elevated text-fg shadow-sm',
              )}
            >
              <Icon className={cn('h-3.5 w-3.5', feed === id && 'text-accent')} /> {label}
            </button>
          ))}
        </div>
        <div className="flex gap-1">
          {KINDS.map(({ id, label, icon: Icon }) => (
            <button
              key={label}
              onClick={() => set('kind', id)}
              className={cn(
                'flex h-7 items-center gap-1.5 rounded-full border px-3 text-[12px] font-medium transition-colors',
                kind === id
                  ? 'border-accent/50 bg-accent/10 text-accent'
                  : 'border-line text-muted hover:text-fg',
              )}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
        <div className="flex flex-1 gap-1 overflow-x-auto">
          {languages.data
            ?.filter((l) => l.count > 0)
            .map((l) => (
              <button
                key={l.id}
                onClick={() => set('language', language === l.id ? undefined : l.id)}
                className={cn(
                  'flex h-7 shrink-0 items-center gap-1.5 rounded-full border px-2.5 text-[12px] transition-colors',
                  language === l.id
                    ? 'border-fg/40 bg-elevated text-fg'
                    : 'border-transparent text-muted hover:text-fg',
                )}
              >
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ background: languageUi(l.id).color }}
                />
                {l.label}
                <span className="text-subtle">{l.count}</span>
              </button>
            ))}
        </div>
      </div>

      <div className="pt-6">
        {feed === 'following' && !user ? (
          <EmptyState
            icon={Users}
            title="Follow developers to build your feed"
            hint="Sign in and follow people to see their latest snippets here."
            action={
              <Link to="/login" className={buttonClasses('primary')}>
                Sign in
              </Link>
            }
          />
        ) : query.isLoading ? (
          <CardSkeletonGrid />
        ) : query.error ? (
          <EmptyState icon={Compass} title="Could not load the feed" hint={query.error.message} />
        ) : snippets.length === 0 ? (
          <EmptyState
            icon={Compass}
            title="Nothing here yet"
            hint="Try another filter or be the first to publish one."
          />
        ) : (
          <SnippetGrid snippets={snippets} />
        )}
        <div ref={sentinel} className="h-10" />
        {query.isFetchingNextPage && <CardSkeletonGrid count={3} />}
      </div>
    </div>
  );
}
