import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Bookmark, Check, Copy, Download, FolderPlus, GitFork, Heart, Plus } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import { api, ApiError, downloadFile } from '@/lib/api';
import { cn } from '@/lib/cn';
import { compactNumber } from '@/lib/format';
import type { Snippet } from '@/lib/types';

/** Redirects anonymous users to the login page, remembering where they were. */
function useRequireAuth() {
  const { user } = useAuth();
  const navigate = useNavigate();
  return (): boolean => {
    if (user) return true;
    navigate(`/login?next=${encodeURIComponent(location.pathname)}`);
    return false;
  };
}

/**
 * Copies text with the async Clipboard API and shows a check mark for 1.6 s.
 * Falls back to a hidden textarea + `execCommand` on insecure origins (plain http on a LAN IP).
 */
export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  const [copied, setCopied] = useState(false);
  const toast = useToast();
  const copy = async () => {
    try {
      if (navigator.clipboard && window.isSecureContext) await navigator.clipboard.writeText(text);
      else {
        const ta = Object.assign(document.createElement('textarea'), { value: text });
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
      }
      setCopied(true);
      toast('Copied to clipboard');
      setTimeout(() => setCopied(false), 1600);
    } catch {
      toast('Could not copy', 'error');
    }
  };
  return (
    <Button size="sm" onClick={copy} aria-label="Copy code">
      {copied ? <Check className="h-3.5 w-3.5 text-success" /> : <Copy className="h-3.5 w-3.5" />}
      {copied ? 'Copied' : label}
    </Button>
  );
}

/**
 * Downloads the snippet as a real file (`.cpp`, `.ts`, `.html`...). The file is produced by the API
 * (`Content-Disposition: attachment`); fetching it with the Bearer token (instead of a plain link)
 * also works for private snippets.
 */
export function DownloadButton({ snippet }: { snippet: Snippet }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const download = async () => {
    setBusy(true);
    try {
      const { blob, fileName } = await downloadFile(api.snippets.downloadUrl(snippet.id));
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement('a'), { href: url, download: fileName });
      a.click();
      URL.revokeObjectURL(url);
      toast(`Downloaded ${fileName}`);
    } catch {
      toast('Download failed', 'error');
    } finally {
      setBusy(false);
    }
  };
  return (
    <Button size="sm" onClick={download} loading={busy}>
      {!busy && <Download className="h-3.5 w-3.5" />} Download
    </Button>
  );
}

/** Optimistic like toggle: the UI flips instantly and rolls back if the request fails. */
export function LikeButton({ snippet }: { snippet: Snippet }) {
  const queryClient = useQueryClient();
  const requireAuth = useRequireAuth();
  const key = ['snippet', snippet.id];

  const mutation = useMutation({
    mutationFn: () =>
      snippet.likedByMe ? api.snippets.unlike(snippet.id) : api.snippets.like(snippet.id),
    onMutate: async () => {
      await queryClient.cancelQueries({ queryKey: key });
      const previous = queryClient.getQueryData<Snippet>(key);
      queryClient.setQueryData<Snippet>(key, (s) =>
        s ? { ...s, likedByMe: !s.likedByMe, likeCount: s.likeCount + (s.likedByMe ? -1 : 1) } : s,
      );
      return { previous };
    },
    onError: (_e, _v, ctx) => queryClient.setQueryData(key, ctx?.previous),
    onSuccess: (state) =>
      queryClient.setQueryData<Snippet>(key, (s) =>
        s ? { ...s, ...{ likedByMe: state.liked, likeCount: state.likeCount } } : s,
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: ['feed'] }),
  });

  return (
    <Button
      size="sm"
      onClick={() => requireAuth() && mutation.mutate()}
      className={cn(snippet.likedByMe && 'border-pink/40 bg-pink/10 text-pink hover:bg-pink/15')}
      aria-pressed={snippet.likedByMe}
    >
      <Heart
        className={cn(
          'h-3.5 w-3.5 transition-transform',
          snippet.likedByMe && 'scale-110 fill-current',
        )}
      />
      {compactNumber(snippet.likeCount)}
    </Button>
  );
}

/** Forks the snippet (transactional on the server) and navigates to the copy. */
export function ForkButton({ snippet }: { snippet: Snippet }) {
  const navigate = useNavigate();
  const toast = useToast();
  const requireAuth = useRequireAuth();
  const queryClient = useQueryClient();
  const mutation = useMutation({
    mutationFn: () => api.snippets.fork(snippet.id),
    onSuccess: (fork) => {
      toast('Forked! This copy is yours now.');
      void queryClient.invalidateQueries({ queryKey: ['feed'] });
      navigate(`/s/${fork.id}`);
    },
    onError: (e) => toast(e instanceof ApiError ? e.message : 'Fork failed', 'error'),
  });
  return (
    <Button
      size="sm"
      loading={mutation.isPending}
      onClick={() => requireAuth() && mutation.mutate()}
    >
      {!mutation.isPending && <GitFork className="h-3.5 w-3.5" />} Fork
      <span className="text-subtle">{compactNumber(snippet.forkCount)}</span>
    </Button>
  );
}

/** Opens a dialog to add/remove the snippet from the user's collections (or create one). */
export function BookmarkButton({ snippet }: { snippet: Snippet }) {
  const [open, setOpen] = useState(false);
  const requireAuth = useRequireAuth();
  return (
    <>
      <Button
        size="sm"
        onClick={() => requireAuth() && setOpen(true)}
        className={cn(snippet.bookmarkedByMe && 'border-accent/40 bg-accent/10 text-accent')}
      >
        <Bookmark className={cn('h-3.5 w-3.5', snippet.bookmarkedByMe && 'fill-current')} /> Save
      </Button>
      {open && <BookmarkDialog snippet={snippet} onClose={() => setOpen(false)} />}
    </>
  );
}

function BookmarkDialog({ snippet, onClose }: { snippet: Snippet; onClose: () => void }) {
  const queryClient = useQueryClient();
  const toast = useToast();
  const [name, setName] = useState('');
  const collections = useQuery({
    queryKey: ['my-collections', snippet.id],
    queryFn: () => api.collections.mine(snippet.id),
  });

  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['my-collections'] });
    void queryClient.invalidateQueries({ queryKey: ['snippet', snippet.id] });
  };

  const toggle = useMutation({
    mutationFn: async ({ id, inside }: { id: string; inside: boolean }) => {
      if (inside) await api.collections.removeItem(id, snippet.id);
      else await api.collections.addItem(id, snippet.id);
    },
    onSuccess: refresh,
  });

  const create = useMutation({
    mutationFn: async () => {
      const col = await api.collections.create({ name });
      await api.collections.addItem(col.id, snippet.id);
    },
    onSuccess: () => {
      setName('');
      toast('Collection created');
      refresh();
    },
    onError: (e) =>
      toast(e instanceof ApiError ? e.message : 'Could not create collection', 'error'),
  });

  return (
    <Dialog open onClose={onClose} title="Save to collection">
      <div className="max-h-72 space-y-1 overflow-y-auto p-3">
        {collections.isLoading && <div className="skeleton h-10" />}
        {collections.data?.length === 0 && (
          <p className="px-2 py-4 text-center text-sm text-muted">No collections yet.</p>
        )}
        {collections.data?.map((c) => (
          <button
            key={c.id}
            onClick={() => toggle.mutate({ id: c.id, inside: Boolean(c.containsSnippet) })}
            className="flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left hover:bg-elevated"
          >
            <span
              className={cn(
                'grid h-5 w-5 place-items-center rounded-md border border-line',
                c.containsSnippet && 'border-accent bg-accent text-white',
              )}
            >
              {c.containsSnippet && <Check className="h-3.5 w-3.5" />}
            </span>
            <span className="flex-1 text-sm font-medium">{c.name}</span>
            <span className="text-xs text-subtle">{c.itemCount}</span>
          </button>
        ))}
      </div>
      <form
        className="flex gap-2 border-t border-line p-3"
        onSubmit={(e) => {
          e.preventDefault();
          if (name.trim()) create.mutate();
        }}
      >
        <div className="relative flex-1">
          <FolderPlus className="absolute left-2.5 top-2.5 h-4 w-4 text-subtle" />
          <input
            className="input pl-8"
            placeholder="New collection name"
            value={name}
            onChange={(e) => setName(e.target.value)}
          />
        </div>
        <Button type="submit" variant="primary" loading={create.isPending} disabled={!name.trim()}>
          <Plus className="h-4 w-4" />
        </Button>
      </form>
    </Dialog>
  );
}
