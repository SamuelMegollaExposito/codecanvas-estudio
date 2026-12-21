import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FolderOpen, GitFork, Layers, Trash2 } from 'lucide-react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { SnippetGrid } from '@/components/snippets/SnippetCard';
import { Avatar } from '@/components/ui/Avatar';
import { Button } from '@/components/ui/Button';
import { CardSkeletonGrid, EmptyState } from '@/components/ui/States';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { api, ApiError } from '@/lib/api';
import { timeAgo } from '@/lib/format';

/**
 * Collection detail. Anyone signed in can fork it:
 *  - "Fork" copies the list (same snippets),
 *  - "Deep fork" also clones every snippet into their account — one ACID transaction server-side.
 */
export default function CollectionPage() {
  const { id = '' } = useParams();
  const { user } = useAuth();
  const navigate = useNavigate();
  const toast = useToast();
  const queryClient = useQueryClient();
  const collection = useQuery({
    queryKey: ['collection', id, user?.id],
    queryFn: () => api.collections.get(id),
  });

  const fork = useMutation({
    mutationFn: (deep: boolean) => api.collections.fork(id, deep),
    onSuccess: (c, deep) => {
      toast(
        deep ? `Deep-forked ${c.itemCount} snippets into “${c.name}”` : `Forked into “${c.name}”`,
      );
      navigate(`/c/${c.id}`);
    },
    onError: (e) => toast(e instanceof ApiError ? e.message : 'Fork failed', 'error'),
  });
  const remove = useMutation({
    mutationFn: () => api.collections.remove(id),
    onSuccess: () => {
      toast('Collection deleted');
      navigate(user ? `/u/${user.username}?tab=collections` : '/');
    },
  });
  const removeItem = useMutation({
    mutationFn: (snippetId: string) => api.collections.removeItem(id, snippetId),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['collection', id] }),
  });

  if (collection.isLoading)
    return (
      <div className="mx-auto max-w-7xl px-4 py-10">
        <CardSkeletonGrid />
      </div>
    );
  const c = collection.data;
  if (!c)
    return (
      <div className="mx-auto max-w-3xl px-4 py-20">
        <EmptyState icon={FolderOpen} title="Collection not found" />
      </div>
    );
  const isOwner = user?.id === c.owner.id;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-10">
      <div className="flex flex-col gap-6 rounded-2xl border border-line bg-surface p-6 md:flex-row md:items-center md:justify-between">
        <div className="flex items-start gap-4">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-accent/30 to-cyan/20 text-accent">
            <FolderOpen className="h-7 w-7" />
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight">{c.name}</h1>
            {c.description && <p className="mt-1 text-muted">{c.description}</p>}
            <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-muted">
              <Link to={`/u/${c.owner.username}`} className="flex items-center gap-2 hover:text-fg">
                <Avatar user={c.owner} size="xs" /> {c.owner.displayName}
              </Link>
              <span className="text-subtle">
                · {c.itemCount} snippets · updated {timeAgo(c.updatedAt)}
              </span>
              {c.forkedFrom && (
                <Link
                  to={`/c/${c.forkedFrom.id}`}
                  className="flex items-center gap-1 text-subtle hover:text-accent"
                >
                  <GitFork className="h-3.5 w-3.5" /> forked from @{c.forkedFrom.owner.username}/
                  {c.forkedFrom.name}
                </Link>
              )}
            </div>
          </div>
        </div>
        <div className="flex gap-2">
          {user && (
            <>
              <Button
                loading={fork.isPending && fork.variables === false}
                onClick={() => fork.mutate(false)}
              >
                <GitFork className="h-4 w-4" /> Fork
              </Button>
              <Button
                variant="primary"
                loading={fork.isPending && fork.variables === true}
                onClick={() => fork.mutate(true)}
                title="Also clone every snippet into your account"
              >
                <Layers className="h-4 w-4" /> Deep fork
              </Button>
            </>
          )}
          {isOwner && (
            <Button
              variant="danger"
              size="icon"
              aria-label="Delete collection"
              onClick={() =>
                confirm('Delete this collection? Snippets are kept.') && remove.mutate()
              }
            >
              <Trash2 className="h-4 w-4" />
            </Button>
          )}
        </div>
      </div>

      <div className="mt-8">
        {c.items.length ? (
          <>
            <SnippetGrid snippets={c.items} />
            {isOwner && (
              <div className="mt-2 flex flex-wrap gap-2">
                {c.items.map((s) => (
                  <button
                    key={s.id}
                    onClick={() => removeItem.mutate(s.id)}
                    className="rounded-md border border-line px-2 py-1 text-xs text-muted hover:border-danger/40 hover:text-danger"
                  >
                    Remove “{s.title}”
                  </button>
                ))}
              </div>
            )}
          </>
        ) : (
          <EmptyState
            icon={FolderOpen}
            title="This collection is empty"
            hint="Use the Save button on any snippet to add it here."
          />
        )}
      </div>
    </div>
  );
}
