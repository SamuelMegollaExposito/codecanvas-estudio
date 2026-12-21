import { useQuery } from '@tanstack/react-query';
import { Search } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { SnippetGrid } from '@/components/snippets/SnippetCard';
import { CardSkeletonGrid, EmptyState } from '@/components/ui/States';
import { useDebounce } from '@/hooks/useUtils';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import type { SnippetKind } from '@/lib/types';

/** Full-text search page: instant results while typing (debounced), kind filter in the URL. */
export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const [text, setText] = useState(params.get('q') ?? '');
  const kind = (params.get('kind') as SnippetKind) ?? undefined;
  const q = useDebounce(text.trim(), 250);

  useEffect(() => {
    const next = new URLSearchParams(params);
    if (q) next.set('q', q);
    else next.delete('q');
    setParams(next, { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const results = useQuery({
    queryKey: ['search', q, kind],
    queryFn: () => api.search({ q, kind, limit: 30 }),
    enabled: q.length > 0,
    placeholderData: (prev) => prev,
  });

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
      <h1 className="text-2xl font-semibold tracking-tight">Search</h1>
      <p className="mt-1 text-sm text-muted">
        Ranked PostgreSQL full-text search over titles, tags, descriptions and code.
      </p>
      <div className="relative mt-6">
        <Search className="absolute left-4 top-3.5 h-5 w-5 text-subtle" />
        <input
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Try “neon”, “useDebounce”, “window functions”…"
          className="input h-12 rounded-xl pl-12 text-[15px]"
        />
      </div>
      <div className="mt-4 flex items-center gap-2">
        {[undefined, 'COMPONENT', 'SNIPPET'].map((k) => (
          <button
            key={k ?? 'all'}
            onClick={() => {
              const next = new URLSearchParams(params);
              if (k) next.set('kind', k);
              else next.delete('kind');
              setParams(next, { replace: true });
            }}
            className={cn(
              'h-7 rounded-full border px-3 text-xs font-medium',
              kind === k ? 'border-accent/50 bg-accent/10 text-accent' : 'border-line text-muted',
            )}
          >
            {k === 'COMPONENT' ? 'Components' : k === 'SNIPPET' ? 'Snippets' : 'All'}
          </button>
        ))}
        {results.data && q && (
          <span className="ml-auto text-xs text-subtle">
            {results.data.total} result{results.data.total === 1 ? '' : 's'} for “
            {results.data.query}”
          </span>
        )}
      </div>
      <div className="mt-6">
        {!q ? (
          <EmptyState
            icon={Search}
            title="Start typing to search"
            hint="Prefix matching, stemming and typo tolerance included."
          />
        ) : results.isLoading ? (
          <CardSkeletonGrid />
        ) : results.data?.items.length ? (
          <SnippetGrid snippets={results.data.items} />
        ) : (
          <EmptyState icon={Search} title="No matches" hint="Try fewer or different words." />
        )}
      </div>
    </div>
  );
}
