import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { History, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useToast } from '@/hooks/useToast';
import { api } from '@/lib/api';
import { cn } from '@/lib/cn';
import { timeAgo } from '@/lib/format';
import type { Snippet, SnippetVersion } from '@/lib/types';

interface Props {
  snippet: Snippet;
  isOwner: boolean;
  selected: number | null;
  onSelect: (version: SnippetVersion | null) => void;
}

/**
 * Timeline of version snapshots. Selecting one previews its content in the page; the owner can
 * restore it, which the API applies as a *new* version (history is append-only).
 */
export function VersionHistory({ snippet, isOwner, selected, onSelect }: Props) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const versions = useQuery({
    queryKey: ['versions', snippet.id, snippet.currentVersion],
    queryFn: () => api.snippets.versions(snippet.id),
  });

  const restore = useMutation({
    mutationFn: (v: number) => api.snippets.restore(snippet.id, v),
    onSuccess: (updated, v) => {
      queryClient.setQueryData(['snippet', snippet.id], updated);
      onSelect(null);
      toast(`Restored v${v} as v${updated.currentVersion}`);
    },
  });

  return (
    <section className="rounded-2xl border border-line bg-surface">
      <header className="flex items-center gap-2 border-b border-line px-4 py-3 text-sm font-semibold">
        <History className="h-4 w-4 text-accent" /> Version history
        <span className="ml-auto text-xs font-normal text-subtle">
          {versions.data?.length ?? '…'} versions
        </span>
      </header>
      <ol className="max-h-80 overflow-y-auto p-2">
        {versions.data?.map((v) => {
          const isCurrent = v.version === snippet.currentVersion;
          const isSelected = selected === v.version || (selected === null && isCurrent);
          return (
            <li key={v.id}>
              <button
                onClick={() => onSelect(isCurrent ? null : v)}
                className={cn(
                  'relative flex w-full gap-3 rounded-lg px-3 py-2.5 text-left transition-colors hover:bg-elevated',
                  isSelected && 'bg-elevated',
                )}
              >
                <span
                  className={cn(
                    'mt-0.5 grid h-6 min-w-9 place-items-center rounded-md border font-mono text-[11px]',
                    isCurrent
                      ? 'border-accent/40 bg-accent/10 text-accent'
                      : 'border-line text-muted',
                  )}
                >
                  v{v.version}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-[13px] font-medium">
                    {v.message || 'Update'}
                  </span>
                  <span className="text-xs text-subtle">
                    {timeAgo(v.createdAt)}
                    {isCurrent && ' · current'}
                  </span>
                </span>
              </button>
              {isOwner && isSelected && !isCurrent && (
                <div className="px-3 pb-2">
                  <Button
                    size="sm"
                    variant="primary"
                    className="w-full justify-center"
                    loading={restore.isPending}
                    onClick={() => restore.mutate(v.version)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" /> Restore this version
                  </Button>
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </section>
  );
}
